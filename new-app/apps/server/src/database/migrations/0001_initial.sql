PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  migration_id TEXT PRIMARY KEY,
  checksum TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS learners (
  id TEXT PRIMARY KEY,
  student_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS learning_records (
  id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  learner_id TEXT NOT NULL,
  student_code TEXT NOT NULL,
  lesson_id INTEGER NOT NULL CHECK (lesson_id BETWEEN 1 AND 5),
  status TEXT NOT NULL CHECK (status IN ('draft','submitted')),
  payload_json TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, id),
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE INDEX IF NOT EXISTS idx_records_learner_lesson ON learning_records(learner_id, lesson_id);
CREATE INDEX IF NOT EXISTS idx_records_status_updated ON learning_records(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_records_student_code ON learning_records(student_code);

CREATE TABLE IF NOT EXISTS learner_bindings (
  viewer_owner TEXT NOT NULL,
  source_owner TEXT NOT NULL,
  learner_id TEXT NOT NULL,
  student_code TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (viewer_owner, student_code),
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS recovery_codes (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (learner_id) REFERENCES learners(id)
);

CREATE TABLE IF NOT EXISTS chat_usage (
  scope_key TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0
);
