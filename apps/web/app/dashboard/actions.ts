"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { DESIGNS, type Domain, type Project } from "@repo/db";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { parseAlertUrl, sendAlert } from "@/lib/alerts";
import { getAuth, requireUser } from "@/lib/auth";
import { billingUrl, setDomains } from "@/lib/autumn";
import { getPlan, paymentsOpen, type Plan, refreshPlan } from "@/lib/billing";
import { countDomains, db, now } from "@/lib/db";
import {
  createHostname,
  deleteHostname,
  domainsEnabled,
  domainTarget,
  hostnameStatus,
  pointsAt,
} from "@/lib/domains";
import { parseDomain, parseUrl, slugify, text } from "@/lib/input";
import { readNotice } from "@/lib/notices";
import { PICTURE_BYTES, pictureType } from "@/lib/picture";
import { BILLING, EXTRA_DOMAIN, PLAN } from "@/lib/plan";
import { SITE_URL } from "@/lib/site";

export type FormState = { error?: string } | null;

const MAX_PROJECTS = PLAN.projects;
/** Per account, so nobody can fill a round of checks on their own. */
const MAX_SERVICES = BILLING ? PLAN.services : 100;
/** Per account. Each is a hostname on our Cloudflare zone. */
const MAX_DOMAINS = 20;
/** Shown at once, so the services are never far down the page. */
const MAX_NOTICES = 5;
/** How long someone may hold a domain without pointing it at us before others can claim it. */
const CLAIM_SECONDS = 86_400;

const TAKEN = "That domain is already connected to a project.";

const isUnique = (error: unknown) => String(error).includes("UNIQUE constraint failed");

async function ownProject(form: FormData): Promise<Project> {
  const user = await requireUser();
  const project = await db()
    .prepare("SELECT * FROM projects WHERE id = ? AND user_id = ?")
    .bind(String(form.get("project")), user.id)
    .first<Project>();
  return project ?? redirect("/dashboard");
}

/**
 * What an action changed may show on any page of the dashboard: a project has several, and the
 * list of projects shows the sky of each. So all of them are fetched again when next opened.
 */
const refresh = () => revalidatePath("/dashboard", "layout");

export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}

/** To checkout, or to the billing portal for someone who already has the plan. */
export async function openBilling(): Promise<FormState> {
  const user = await requireUser();
  if (!paymentsOpen()) return { error: "Payment is not available yet." };
  let url: string;
  try {
    url = await billingUrl(user, SITE_URL);
  } catch (error) {
    console.error(error);
    return { error: "We could not open billing. Try again in a moment." };
  }
  redirect(url);
}

/**
 * Whether the payment someone just made has arrived: for the plan, or for as many domains on top
 * of it. The dashboard asks this until it has.
 */
export async function confirmPayment(domains = 0): Promise<boolean> {
  const user = await requireUser();
  const account = await refreshPlan(user.id);
  const arrived = account.paid && account.domains >= domains;
  if (arrived) refresh();
  return arrived;
}

export async function createProject(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  // Makes sure the account has a plan on record before it has anything to show.
  await getPlan(user.id);
  const name = text(form.get("name"), 60);
  if (!name) return { error: "Give it a name of up to 60 characters." };

  const base = slugify(name);
  const suffix = crypto.randomUUID().slice(0, 4);
  const slugs = base ? [base, `${base}-${suffix}`] : [`page-${suffix}`];
  for (const slug of slugs) {
    try {
      const { meta } = await db()
        .prepare(
          `INSERT INTO projects (id, user_id, name, slug, created_at)
           SELECT ?1, ?2, ?3, ?4, ?5
           WHERE (SELECT count(*) FROM projects WHERE user_id = ?2) < ?6`,
        )
        .bind(crypto.randomUUID(), user.id, name, slug, now(), MAX_PROJECTS)
        .run();
      if (meta.changes === 0) return { error: `You can have up to ${MAX_PROJECTS} projects.` };
    } catch (error) {
      if (isUnique(error)) continue;
      throw error;
    }
    refresh();
    redirect(`/dashboard/${slug}`);
  }
  return { error: "That address is taken. Try a slightly different name." };
}

export async function deleteProject(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const { results: domains } = await db()
    .prepare("SELECT * FROM domains WHERE project_id = ?")
    .bind(project.id)
    .all<Domain>();
  try {
    for (const { hostname_id: id } of domains) if (id) await deleteHostname(id);
  } catch (error) {
    console.error(error);
    return { error: "We could not disconnect its domains. Try again in a moment." };
  }
  await db().prepare("DELETE FROM projects WHERE id = ?").bind(project.id).run();
  await dropDomains(project.user_id, domains.length).catch(console.error);
  refresh();
  redirect("/dashboard");
}

function readService(form: FormData): { name: string; url: string | null } | { error: string } {
  const name = text(form.get("name"), 60);
  if (!name) return { error: "Give the service a name of up to 60 characters." };
  const input = String(form.get("url") ?? "").trim();
  if (!input) return { name, url: null };
  const url = input.length <= 2048 ? parseUrl(input) : null;
  return url ? { name, url } : { error: "Enter a public URL, like https://acme.com/health." };
}

export async function addService(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const service = readService(form);
  if ("error" in service) return service;
  const { meta } = await db()
    .prepare(
      `INSERT INTO services (id, project_id, name, url, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5
       WHERE (SELECT count(*) FROM services JOIN projects ON projects.id = services.project_id
              WHERE projects.user_id = ?7) < ?6`,
    )
    .bind(
      crypto.randomUUID(),
      project.id,
      service.name,
      service.url,
      now(),
      MAX_SERVICES,
      project.user_id,
    )
    .run();
  if (meta.changes === 0) {
    return {
      error: BILLING
        ? `The plan includes ${MAX_SERVICES} services, in all your projects together. Delete one to add another.`
        : `You can have up to ${MAX_SERVICES} services in total.`,
    };
  }
  refresh();
  return null;
}

export async function updateService(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const service = readService(form);
  if ("error" in service) return service;
  await db()
    .prepare("UPDATE services SET name = ?, url = ? WHERE id = ? AND project_id = ?")
    .bind(service.name, service.url, String(form.get("service")), project.id)
    .run();
  refresh();
  return null;
}

export async function setOverride(form: FormData): Promise<void> {
  const project = await ownProject(form);
  const value = String(form.get("override"));
  const override = ["up", "degraded", "down"].includes(value) ? value : null;
  await db()
    .prepare("UPDATE services SET override = ? WHERE id = ? AND project_id = ?")
    .bind(override, String(form.get("service")), project.id)
    .run();
  refresh();
}

export async function deleteService(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  await db()
    .prepare("DELETE FROM services WHERE id = ? AND project_id = ?")
    .bind(String(form.get("service")), project.id)
    .run();
  refresh();
  return null;
}

/**
 * How the status page looks and what it says about the project: its design, a line, a link and a
 * picture. They are tried out together on the design page and saved together, so a page never
 * shows half of a change.
 */
export async function saveLook(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const description = String(form.get("description") ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (description.length > 160) return { error: "Keep the description to 160 characters." };
  const input = String(form.get("link") ?? "").trim();
  const link = input && input.length <= 2048 ? parseUrl(input) : null;
  if (input && !link) return { error: "Enter a public link, like https://acme.com." };
  const design = DESIGNS.find((key) => key === form.get("design")) ?? null;

  const statements = [
    db()
      .prepare("UPDATE projects SET design = ?, description = ?, link = ? WHERE id = ?")
      .bind(design, description || null, link, project.id),
  ];
  const file = form.get("picture");
  if (file instanceof File && file.size > 0) {
    // The dashboard draws every picture down to a small PNG or WebP before it sends it.
    const bytes = file.size <= PICTURE_BYTES ? new Uint8Array(await file.arrayBuffer()) : null;
    const type = bytes && pictureType(bytes);
    if (!bytes || !type) return { error: "Choose a picture again. That one could not be kept." };
    statements.push(
      db()
        .prepare(
          `INSERT INTO logos (project_id, type, image) VALUES (?1, ?2, ?3)
           ON CONFLICT (project_id) DO UPDATE SET type = ?2, image = ?3`,
        )
        .bind(project.id, type, bytes.buffer),
      // Never the same second twice, so the picture's address changes whenever the picture does.
      db()
        .prepare("UPDATE projects SET logo_at = max(?, coalesce(logo_at, 0) + 1) WHERE id = ?")
        .bind(now(), project.id),
    );
  } else if (form.get("remove") === "picture") {
    statements.push(
      db().prepare("DELETE FROM logos WHERE project_id = ?").bind(project.id),
      db().prepare("UPDATE projects SET logo_at = NULL WHERE id = ?").bind(project.id),
    );
  }
  await db().batch(statements);
  refresh();
  return null;
}

/** The plan of an account as Autumn has it now. A page that is out of date must not buy twice. */
const currentPlan = async (userId: string): Promise<Plan> => ({
  ...(await getPlan(userId)),
  ...(await refreshPlan(userId)),
});

/** How many more domains an account can connect before it has to pay for another. */
const domainsLeft = async (plan: Plan, userId: string) =>
  (BILLING ? PLAN.domains + plan.domains : MAX_DOMAINS) - (await countDomains(userId));

/**
 * Buys one more domain. Sends someone to checkout if they have to go there; `then` is what the
 * settings of the project need to know when they are back.
 */
async function buyDomain(project: Project, plan: Plan, then = ""): Promise<FormState> {
  if (!paymentsOpen()) return { error: "Payment is not available yet." };
  const slug = encodeURIComponent(project.slug);
  const domains = plan.domains + 1;
  let url: string | null;
  try {
    url = await setDomains(project.user_id, domains, {
      paid: `${SITE_URL}/api/autumn/return?project=${slug}&domains=${domains}${then}`,
      cancelled: `${SITE_URL}/dashboard/${slug}/settings?checkout=cancelled${then}`,
    });
    if (!url && (await refreshPlan(project.user_id)).domains < domains) {
      return { error: "The payment did not go through. Check your card under Billing below." };
    }
  } catch (error) {
    console.error(error);
    return { error: "We could not take the payment. Try again in a moment." };
  }
  if (url) redirect(url);
  return null;
}

/** Back to the settings of a project after a payment, which say that it was received. */
const thank = (project: Project) =>
  redirect(`/dashboard/${encodeURIComponent(project.slug)}/settings?checkout=received`);

/** Stops paying for domains that nothing uses, but for no more than `most` of them. */
async function dropDomains(userId: string, most: number) {
  if (!BILLING || !paymentsOpen() || (await getPlan(userId)).domains === 0) return;
  const plan = await currentPlan(userId);
  const drop = Math.min(plan.domains, most, await domainsLeft(plan, userId));
  if (!plan.paid || drop <= 0) return;
  await setDomains(userId, plan.domains - drop, { paid: SITE_URL, cancelled: SITE_URL });
  await refreshPlan(userId);
}

/** Pays again for a domain that is connected but not paid for. */
export async function payDomain(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const plan = await currentPlan(project.user_id);
  if (!plan.paid) return { error: "Go live first." };
  if ((await domainsLeft(plan, project.user_id)) >= 0) {
    refresh();
    return null;
  }
  const refused = await buyDomain(project, plan);
  if (refused) return refused;
  refresh();
  thank(project);
  return null;
}

export async function dropDomain(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  try {
    await dropDomains(project.user_id, 1);
  } catch (error) {
    console.error(error);
    return { error: "We could not change your plan. Try again in a moment." };
  }
  refresh();
  return null;
}

export async function connectDomain(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  let plan = await getPlan(project.user_id);
  /** Whether someone paid for this one, here or at the checkout they are back from. */
  let bought = form.get("bought") === "yes";
  if (!plan.paid) return { error: "Go live first." };
  // Before anyone pays for one.
  if (!domainsEnabled()) return { error: "Custom domains are not set up on this server yet." };
  const zone = getCloudflareContext().env.ZONE_NAME;
  const domain = parseDomain(String(form.get("domain") ?? "").trim(), zone);
  if (!domain) return { error: "Enter a domain you own, like status.acme.com." };
  const [, taken] = await db().batch([
    db()
      .prepare("DELETE FROM domains WHERE domain = ? AND status = 'pending' AND created_at < ?")
      .bind(domain, now() - CLAIM_SECONDS),
    db().prepare("SELECT 1 FROM domains WHERE domain = ?").bind(domain),
  ]);
  if (taken?.results.length) return { error: TAKEN };
  if ((await countDomains(project.user_id)) >= MAX_DOMAINS) {
    return { error: `You can have up to ${MAX_DOMAINS} domains.` };
  }

  if (BILLING && (await domainsLeft(plan, project.user_id)) <= 0) {
    plan = await currentPlan(project.user_id);
    if (!plan.paid) return { error: "Go live first." };
    if ((await domainsLeft(plan, project.user_id)) <= 0) {
      // Only someone whose page asked them about the price has agreed to it.
      if (form.get("extra") !== "yes") {
        refresh();
        return { error: `An extra domain is $${EXTRA_DOMAIN.price} a year. Connect it again.` };
      }
      const refused = await buyDomain(project, plan, `&domain=${encodeURIComponent(domain)}`);
      if (refused) return refused;
      plan = { ...plan, domains: plan.domains + 1 };
      bought = true;
    }
  }

  // Reserve it in our database first, so two projects never share one hostname.
  try {
    const { meta } = await db()
      .prepare(
        `INSERT INTO domains (domain, project_id, status, created_at)
         SELECT ?1, ?2, 'pending', ?3
         WHERE (SELECT count(*) FROM domains JOIN projects ON projects.id = project_id
                WHERE user_id = ?4) < ?5`,
      )
      .bind(
        domain,
        project.id,
        now(),
        project.user_id,
        BILLING ? PLAN.domains + plan.domains : MAX_DOMAINS,
      )
      .run();
    if (!meta.changes) return { error: "You already use all the domains you have." };
  } catch (error) {
    if (isUnique(error)) return { error: TAKEN };
    throw error;
  }

  try {
    const id = await createHostname(domain);
    const { meta } = await db()
      .prepare("UPDATE domains SET hostname_id = ? WHERE domain = ? AND project_id = ?")
      .bind(id, domain, project.id)
      .run();
    // Removed while Cloudflare was busy: leave nothing behind.
    if (!meta.changes) await deleteHostname(id);
  } catch (error) {
    console.error(error);
    await clearDomain(project.id, domain);
    refresh();
    return { error: "Cloudflare did not accept that domain. Check the spelling and try again." };
  }
  refresh();
  if (bought) thank(project);
  return null;
}

const ownDomain = (project: Project, form: FormData) =>
  db()
    .prepare("SELECT * FROM domains WHERE domain = ? AND project_id = ?")
    .bind(String(form.get("domain")), project.id)
    .first<Domain>();

export async function checkDomain(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const found = await ownDomain(project, form);
  if (!found?.hostname_id) return { error: "Remove the domain and connect it again." };
  const { domain, hostname_id: id } = found;
  try {
    if (!(await pointsAt(domain, domainTarget(project)))) {
      return { error: "We cannot see the record yet. DNS changes can take a few minutes." };
    }
    if ((await hostnameStatus(id)) === "pending") {
      return { error: "The record is right. The certificate is still on its way." };
    }
    await db()
      .prepare("UPDATE domains SET status = 'active' WHERE domain = ? AND hostname_id = ?")
      .bind(domain, id)
      .run();
  } catch (error) {
    console.error(error);
    return { error: "We could not reach Cloudflare. Try again in a moment." };
  }
  refresh();
  return null;
}

/** Disconnects a domain and, if it was one on top of the plan, stops the payment for it. */
export async function removeDomain(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const found = await ownDomain(project, form);
  if (found) {
    try {
      if (found.hostname_id) await deleteHostname(found.hostname_id);
    } catch (error) {
      console.error(error);
      return { error: "We could not reach Cloudflare. Try again in a moment." };
    }
    await clearDomain(project.id, found.domain);
    // If this fails, the settings page says that a domain is paid for and not used.
    await dropDomains(project.user_id, 1).catch(console.error);
  }
  refresh();
  return null;
}

async function clearDomain(projectId: string, domain: string) {
  await db()
    .prepare("DELETE FROM domains WHERE domain = ? AND project_id = ?")
    .bind(domain, projectId)
    .run();
}

export async function postNotice(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const notice = readNotice(form, now());
  if ("error" in notice) return notice;
  const { meta } = await db()
    .prepare(
      `INSERT INTO notices (id, project_id, text, starts_at, ends_at, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6
       WHERE (SELECT count(*) FROM notices
              WHERE project_id = ?2 AND (ends_at IS NULL OR ends_at > ?6)) < ?7`,
    )
    .bind(
      crypto.randomUUID(),
      project.id,
      notice.text,
      notice.starts_at,
      notice.ends_at,
      now(),
      MAX_NOTICES,
    )
    .run();
  if (meta.changes === 0) return { error: `Remove a notice first. A page shows ${MAX_NOTICES}.` };
  refresh();
  return null;
}

export async function removeNotice(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  await db()
    .prepare("DELETE FROM notices WHERE id = ? AND project_id = ?")
    .bind(String(form.get("notice")), project.id)
    .run();
  refresh();
  return null;
}

/** Turns emails about the services of a project on or off. */
export async function setAlertEmail(form: FormData): Promise<void> {
  const project = await ownProject(form);
  await db()
    .prepare("UPDATE projects SET alert_email = ? WHERE id = ?")
    .bind(form.get("email") === "on" ? 1 : 0, project.id)
    .run();
  refresh();
}

/** Keeps a webhook only once it has taken a message, so a wrong one is not found out in an outage. */
export async function setAlerts(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  const url = parseAlertUrl(String(form.get("url") ?? "").trim());
  if (!url) return { error: "Enter the https address of a webhook." };
  if (
    !(await sendAlert(url, `Vane posts here when a service in ${project.name} changes status.`))
  ) {
    return { error: "That webhook did not take our test message. Check the address." };
  }
  await db().prepare("UPDATE projects SET alert_url = ? WHERE id = ?").bind(url, project.id).run();
  refresh();
  return null;
}

export async function removeAlerts(_: FormState, form: FormData): Promise<FormState> {
  const project = await ownProject(form);
  await db().prepare("UPDATE projects SET alert_url = NULL WHERE id = ?").bind(project.id).run();
  refresh();
  return null;
}
