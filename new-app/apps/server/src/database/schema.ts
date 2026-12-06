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

export const accountsSql = `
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
`;

/** 0004：教师重置密码的审计字段；明文密码不落库。 */
export const passwordResetAuditSql = `
ALTER TABLE accounts ADD COLUMN password_updated_at TEXT;
ALTER TABLE accounts ADD COLUMN password_reset_by TEXT;
`;

export const syncRecordStatusSql = `
WITH payload_status AS (
  SELECT owner_id, id,
    CASE WHEN json_valid(payload_json) THEN json_extract(payload_json, '$.status') END AS status
  FROM learning_records
)
UPDATE learning_records AS record
SET status = payload_status.status
FROM payload_status
WHERE record.owner_id = payload_status.owner_id
  AND record.id = payload_status.id
  AND payload_status.status IN ('draft', 'submitted')
  AND record.status <> payload_status.status;
`;

export const systemSettingsSql = `
CREATE TABLE system_settings (
  name TEXT PRIMARY KEY,
  encrypted_value BLOB
);
`;
