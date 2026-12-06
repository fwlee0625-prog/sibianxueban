PRAGMA foreign_keys = ON;

-- 账号制下的教师重置密码审计：只记录重置时间与操作人，不保存任何明文。
ALTER TABLE accounts ADD COLUMN password_updated_at TEXT;
ALTER TABLE accounts ADD COLUMN password_reset_by TEXT;
