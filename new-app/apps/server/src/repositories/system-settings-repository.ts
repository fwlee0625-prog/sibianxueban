import { db } from "../database/client.js";

export function readSystemSetting(name: string): Buffer | null | undefined {
  const row = db.prepare("SELECT encrypted_value FROM system_settings WHERE name = ?")
    .get(name) as { encrypted_value: Buffer | null } | undefined;
  return row?.encrypted_value;
}

export function writeSystemSetting(name: string, value: Buffer | null) {
  db.prepare(`
    INSERT INTO system_settings (name, encrypted_value) VALUES (?, ?)
    ON CONFLICT(name) DO UPDATE SET encrypted_value = excluded.encrypted_value
  `).run(name, value);
}
