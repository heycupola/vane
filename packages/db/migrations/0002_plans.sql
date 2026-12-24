-- Who has paid, when billing is on. An account without a row is live.
CREATE TABLE plans (
  user_id TEXT PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  paid INTEGER NOT NULL DEFAULT 0 CHECK (paid IN (0, 1)),
  -- Until when an account that has not paid stays live.
  live_until INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
