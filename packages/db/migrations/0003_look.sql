-- How a project's status page looks: a line about the project, a link to it, one of the designs
-- in packages/ui (none is the first one), and when its picture was last set.
ALTER TABLE projects ADD COLUMN description TEXT;
ALTER TABLE projects ADD COLUMN link TEXT;
ALTER TABLE projects ADD COLUMN design TEXT;
ALTER TABLE projects ADD COLUMN logo_at INTEGER;

-- The picture itself, kept out of the row that every query reads.
CREATE TABLE logos (
  project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('image/png', 'image/webp')),
  image BLOB NOT NULL
);
