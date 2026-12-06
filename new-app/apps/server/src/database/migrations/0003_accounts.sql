PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','teacher')),
  status TEXT NOT NULL CHECK (status IN ('pending','approved','rejected')),
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  student_code TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT,
  reject_reason TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_username ON accounts(username);
CREATE INDEX IF NOT EXISTS idx_accounts_status ON accounts(status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_student_code ON accounts(student_code) WHERE student_code IS NOT NULL;
