import Database from "better-sqlite3";
import { dirname, resolve } from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { env } from "../config/env.js";

const databasePath = resolve(env.DATABASE_PATH);
mkdirSync(dirname(databasePath), { recursive: true });
export const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function migrate() {
  const migrationId = "0001_initial";
  const sql = readFileSync(new URL("./migrations/0001_initial.sql", import.meta.url), "utf8");
  const checksum = createHash("sha256").update(sql).digest("hex");
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (migration_id TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)");
  const existing = db.prepare("SELECT checksum FROM schema_migrations WHERE migration_id = ?").get(migrationId) as { checksum: string } | undefined;
  if (existing) {
    if (existing.checksum !== checksum) throw new Error(`Migration checksum mismatch: ${migrationId}`);
    return;
  }
  const apply = db.transaction(() => {
    db.exec(sql);
    db.prepare("INSERT INTO schema_migrations (migration_id, checksum, applied_at) VALUES (?, ?, ?)").run(migrationId, checksum, new Date().toISOString());
  });
  apply();
}
