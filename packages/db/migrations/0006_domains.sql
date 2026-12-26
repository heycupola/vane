-- A project can have several domains. The oldest that works is the address the dashboard shows.
CREATE TABLE domains (
  domain TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  -- Cloudflare custom hostname id.
  hostname_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active')),
  created_at INTEGER NOT NULL
);

CREATE INDEX domains_project ON domains (project_id);

-- The domain columns of projects are not read any more. SQLite cannot drop a UNIQUE one.
INSERT INTO domains (domain, project_id, hostname_id, status, created_at)
SELECT domain, id, domain_id, coalesce(domain_status, 'pending'), coalesce(domain_at, created_at)
FROM projects WHERE domain IS NOT NULL;
