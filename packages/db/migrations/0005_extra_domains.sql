-- Custom domains an account pays for on top of the one in the plan.
ALTER TABLE plans ADD COLUMN domains INTEGER NOT NULL DEFAULT 0;
