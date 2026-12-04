export const schemaSql = `
CREATE TABLE IF NOT EXISTS learning_records (
  owner_id TEXT NOT NULL,
  id TEXT NOT NULL,
  student_code TEXT NOT NULL,
  lesson_id INTEGER NOT NULL CHECK (lesson_id BETWEEN 1 AND 5),
  status TEXT NOT NULL CHECK (status IN ('draft','submitted')),
  payload_json TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, id)
);
CREATE INDEX IF NOT EXISTS idx_records_owner_student ON learning_records(owner_id, student_code, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_records_lesson_status ON learning_records(lesson_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_records_updated ON learning_records(updated_at DESC);

CREATE TABLE IF NOT EXISTS learner_bindings (
  viewer_owner TEXT NOT NULL,
  student_code TEXT NOT NULL,
  source_owner TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (viewer_owner, student_code)
);
CREATE INDEX IF NOT EXISTS idx_bindings_source ON learner_bindings(source_owner, student_code);

CREATE TABLE IF NOT EXISTS recovery_codes (
  code_hash TEXT PRIMARY KEY,
  source_owner TEXT NOT NULL,
  student_code TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_usage (
  owner_id TEXT NOT NULL,
  window_type TEXT NOT NULL,
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_id, window_type)
);
`;
