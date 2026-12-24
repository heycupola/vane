-- What the owner tells visitors: planned maintenance, or word on an incident. It shows until
-- `ends_at`, or until it is removed.
CREATE TABLE notices (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX notices_project ON notices (project_id);

-- Where to post when a service changes status: a Slack, Discord or other webhook.
ALTER TABLE projects ADD COLUMN alert_url TEXT;
