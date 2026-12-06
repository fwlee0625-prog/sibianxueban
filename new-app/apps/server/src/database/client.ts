import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chmodSync, mkdirSync } from "node:fs";
import { env } from "../config/env.js";
import { accountsSql, passwordResetAuditSql, schemaSql, syncRecordStatusSql, systemSettingsSql } from "./schema.js";

process.umask(0o077);
const workspaceRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const databasePath = resolve(workspaceRoot, env.DATABASE_PATH);
mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
export const db = new Database(databasePath);
chmodSync(databasePath,0o600);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");
db.pragma("synchronous = NORMAL");

const migrations = [
  ["0001_initial", schemaSql],
  ["0002_sync_record_status", syncRecordStatusSql],
  ["0003_accounts", accountsSql],
  ["0004_password_reset_audit", passwordResetAuditSql],
  ["0005_system_settings", systemSettingsSql],
] as const;

export function migrate() {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (migration_id TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)");
  const getChecksum = db.prepare("SELECT checksum FROM schema_migrations WHERE migration_id = ?");
  const markApplied = db.prepare("INSERT INTO schema_migrations (migration_id, checksum, applied_at) VALUES (?, ?, ?)");
  db.transaction(() => {
    for (const [migrationId, sql] of migrations) {
      const checksum = createHash("sha256").update(sql).digest("hex");
      const existing = getChecksum.get(migrationId) as { checksum: string } | undefined;
      if (existing) {
        if (existing.checksum !== checksum) throw new Error(`Migration checksum mismatch: ${migrationId}`);
        continue;
      }
      db.exec(sql);
      markApplied.run(migrationId, checksum, new Date().toISOString());
    }
  }).immediate();
}
