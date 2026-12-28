-- Emails to the owners of projects: written by both workers, sent by the cron round in apps/edge.
CREATE TABLE mails (
  -- What it is about, where the same news could be written twice.
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  -- `Mail` in apps/edge/src/mail.rs, as JSON.
  mail TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  -- When to try next.
  next_at INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER
);
CREATE INDEX mails_unsent ON mails (created_at) WHERE sent_at IS NULL;

-- Whether the owner gets an email when a service goes down or comes back.
ALTER TABLE projects ADD COLUMN alert_email INTEGER NOT NULL DEFAULT 1 CHECK (alert_email IN (0, 1));
