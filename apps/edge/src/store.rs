use worker::{D1Database, D1PreparedStatement, D1Type, Result};

use crate::check::{Check, Checked};
use crate::host::Target;
use crate::model::{HISTORY_DAYS, Logo, Page, Project, Receiver, Status};

#[derive(serde::Deserialize)]
struct Heartbeat {
    checked_at: Option<i64>,
}

/// Whether a project's owner has paid, or has nothing to pay. Takes the time as its parameter.
const LIVE: &str = "NOT EXISTS (SELECT 1 FROM plans
    WHERE plans.user_id = projects.user_id AND paid = 0 AND live_until <= ?)";

/// Whether a domain is among those its owner pays for: the one in the plan and those bought on top
/// of it, oldest first. The others wait until they are paid for. The one in the plan is
/// `PLAN.domains` in `apps/web/lib/plan.ts`, and `apps/web/lib/db.ts` asks the same.
const COVERED: &str = "NOT EXISTS (SELECT 1 FROM projects AS mine
    JOIN plans ON plans.user_id = mine.user_id
    WHERE mine.id = domains.project_id AND plans.paid = 1 AND 1 + plans.domains < (
        SELECT count(*) FROM domains AS other JOIN projects AS theirs ON theirs.id = other.project_id
        WHERE theirs.user_id = mine.user_id
          AND (other.created_at, other.domain) <= (domains.created_at, domains.domain)))";

fn int(value: i64) -> D1Type<'static> {
    // D1 takes numbers as doubles; Unix seconds fit exactly.
    D1Type::Real(value as f64)
}

pub async fn page(db: &D1Database, target: &Target, root: &str, now: i64) -> Result<Option<Page>> {
    let (named, key) = match target {
        Target::Slug(slug) => ("slug = ?".to_owned(), slug),
        Target::Domain(domain) => (
            format!(
                "id = (SELECT project_id FROM domains
                 WHERE domain = ? AND status = 'active' AND {COVERED})"
            ),
            domain,
        ),
    };
    let Some(project) = db
        .prepare(format!(
            "SELECT id, name, description, link, design, logo_at FROM projects WHERE {named} AND {LIVE}"
        ))
        .bind_refs(&[D1Type::Text(key), int(now)])?
        .first::<Project>(None)
        .await?
    else {
        return Ok(None);
    };

    let id = D1Type::Text(&project.id);
    let since = now - HISTORY_DAYS * 86_400;
    let mut results = db
        .batch(vec![
            db.prepare("SELECT id, name, override, status FROM services WHERE project_id = ? ORDER BY created_at, id")
                .bind_refs(&id)?,
            db.prepare(
                "SELECT days.* FROM services JOIN days ON days.service_id = services.id
                 WHERE services.project_id = ? AND days.day > ?",
            )
            .bind_refs(&[D1Type::Text(&project.id), int(since.div_euclid(86_400))])?,
            db.prepare(
                "SELECT incidents.id, services.name, incidents.status, started_at, ended_at
                 FROM services JOIN incidents ON incidents.service_id = services.id
                 WHERE services.project_id = ? AND (ended_at IS NULL OR ended_at > ?)
                 ORDER BY ended_at IS NULL DESC, started_at DESC LIMIT 10",
            )
            .bind_refs(&[D1Type::Text(&project.id), int(since)])?,
            db.prepare(
                "SELECT id, text, starts_at, ends_at, created_at FROM notices
                 WHERE project_id = ? AND (ends_at IS NULL OR ends_at > ?)
                 ORDER BY starts_at, created_at",
            )
            .bind_refs(&[D1Type::Text(&project.id), int(now)])?,
            db.prepare("SELECT checked_at FROM heartbeat"),
        ])
        .await?
        .into_iter();
    let mut next = || {
        results
            .next()
            .ok_or_else(|| worker::Error::from("missing batch result"))
    };

    Ok(Some(Page {
        url: target.url(root),
        services: next()?.results()?,
        days: next()?.results()?,
        incidents: next()?.results()?,
        notices: next()?.results()?,
        checked_at: next()?
            .results::<Heartbeat>()?
            .first()
            .and_then(|row| row.checked_at),
        project,
    }))
}

/// Served even when the project is not live: the dashboard shows it while a page is set up.
pub async fn logo(db: &D1Database, project: &str) -> Result<Option<Logo>> {
    db.prepare(
        "SELECT logos.type, logos.image, projects.logo_at
         FROM logos JOIN projects ON projects.id = logos.project_id
         WHERE logos.project_id = ?",
    )
    .bind_refs(&D1Type::Text(project))?
    .first(None)
    .await
}

pub async fn checks(db: &D1Database, now: i64) -> Result<Vec<Check>> {
    // Services that are down answer slowest, so they wait until everyone else has had a turn.
    db.prepare(format!(
        "SELECT services.id, project_id, services.name, url, override, status
         FROM services JOIN projects ON projects.id = services.project_id
         WHERE {LIVE} ORDER BY status = 'down'"
    ))
    .bind_refs(&int(now))?
    .all()
    .await?
    .results()
}

/// Which of these projects gave a webhook, and what a message to it needs.
pub async fn receivers(db: &D1Database, projects: &[&str]) -> Result<Vec<Receiver>> {
    // One JSON list, because D1 takes at most 100 values in a query.
    let ids = serde_json::to_string(projects)?;
    db.prepare(format!(
        "SELECT id, name, slug, alert_url,
                (SELECT domain FROM domains
                 WHERE project_id = projects.id AND status = 'active' AND {COVERED}
                 ORDER BY created_at, domain LIMIT 1) AS domain
         FROM projects WHERE alert_url IS NOT NULL AND id IN (SELECT value FROM json_each(?))"
    ))
    .bind_refs(&D1Type::Text(&ids))?
    .all()
    .await?
    .results()
}

/// Counts each result towards today and, when a status changed, closes the open incident and
/// starts a new one. Every insert re-reads the service, so one deleted mid-round is skipped.
pub async fn record(db: &D1Database, results: &[Checked], now: i64) -> Result<()> {
    let mut statements: Vec<D1PreparedStatement> = Vec::new();
    for Checked { check, status } in results {
        let id = D1Type::Text(&check.id);
        let column = status.as_str();
        statements.push(
            db.prepare(format!(
                "INSERT INTO days (service_id, day, {column}) SELECT id, ?, 1 FROM services WHERE id = ?
                 ON CONFLICT DO UPDATE SET {column} = {column} + 1"
            ))
            .bind_refs(&[int(now.div_euclid(86_400)), D1Type::Text(&check.id)])?,
        );
        if *status == check.status {
            continue;
        }
        statements.push(
            db.prepare("UPDATE services SET status = ? WHERE id = ?")
                .bind_refs(&[D1Type::Text(column), D1Type::Text(&check.id)])?,
        );
        statements.push(
            db.prepare(
                "UPDATE incidents SET ended_at = ? WHERE service_id = ? AND ended_at IS NULL",
            )
            .bind_refs(&[int(now), D1Type::Text(&check.id)])?,
        );
        if *status != Status::Up {
            statements.push(
                db.prepare(
                    "INSERT INTO incidents (service_id, status, started_at)
                     SELECT id, status, ? FROM services WHERE id = ?",
                )
                .bind_refs(&[int(now), id])?,
            );
        }
    }
    if !statements.is_empty() {
        db.batch(statements).await?;
    }
    Ok(())
}

/// Claims the round, unless an earlier one is still running. Two at once would both see the same
/// change and record it twice.
pub async fn lock(db: &D1Database, now: i64, until: i64) -> Result<bool> {
    let claimed: Option<i64> = db
        .prepare(
            "INSERT INTO heartbeat (id, locked_until) VALUES (1, ?)
             ON CONFLICT DO UPDATE SET locked_until = excluded.locked_until WHERE locked_until <= ?
             RETURNING id",
        )
        .bind_refs(&[int(until), int(now)])?
        .first(Some("id"))
        .await?;
    Ok(claimed.is_some())
}

/// Lets the next round start and notes when this one was.
pub async fn unlock(db: &D1Database, now: i64) -> Result<()> {
    db.prepare("UPDATE heartbeat SET checked_at = ?, locked_until = 0")
        .bind_refs(&int(now))?
        .run()
        .await?;
    Ok(())
}

pub async fn prune(db: &D1Database, now: i64) -> Result<()> {
    let since = now - HISTORY_DAYS * 86_400;
    db.batch(vec![
        db.prepare("DELETE FROM days WHERE day <= ?")
            .bind_refs(&int(since.div_euclid(86_400)))?,
        db.prepare("DELETE FROM incidents WHERE ended_at < ?")
            .bind_refs(&int(since))?,
        db.prepare("DELETE FROM notices WHERE ends_at < ?")
            .bind_refs(&int(now))?,
    ])
    .await?;
    Ok(())
}
