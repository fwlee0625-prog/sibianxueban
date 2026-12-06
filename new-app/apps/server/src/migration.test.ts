import { describe, expect, it, vi } from "vitest";
import Database from "better-sqlite3";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const migrationScript=fileURLToPath(new URL("../../../scripts/migrate-legacy.mjs",import.meta.url));

describe("legacy SQLite migration",()=>{
  it("backs up before changing the target schema and quarantines malformed records",()=>{
    const directory=mkdtempSync(join(tmpdir(),"sibian-migration-"));
    const sourcePath=join(directory,"legacy.sqlite");
    const targetPath=join(directory,"v2.sqlite");
    try{
      const source=new Database(sourcePath);
      source.exec(`
        CREATE TABLE learning_records(owner_id TEXT,id TEXT,student_code TEXT,lesson_id INTEGER,payload TEXT,updated_at TEXT);
        CREATE TABLE learner_bindings(viewer_owner TEXT,student_code TEXT,source_owner TEXT,updated_at TEXT);
        CREATE TABLE learner_recovery(code_hash TEXT,source_owner TEXT,student_code TEXT,expires_at TEXT,used_by TEXT,created_at TEXT);
        CREATE TABLE chat_usage(owner_id TEXT,window_type TEXT,window_start TEXT,count INTEGER);
      `);
      const stamp="2026-12-04T00:00:00.000Z";
      const validRecord={
        id:"legacy-record-1",studentCode:"S2026_01",lessonId:1,fields:{initial:"先明确要查找的问题"},
        messages:[{id:"legacy-message-1",role:"user",content:"我想了解网络信息如何检索",time:stamp,source:"student"}],
        initialAttempt:{text:"我想了解网络信息如何检索",kind:"answer",time:stamp,provenance:"before_ai"},
        level:1,status:"draft",createdAt:stamp,updatedAt:stamp,version:"1.0.0",
        events:[{id:"legacy-event-1",type:"initial_confirmed",time:stamp}],
        revisions:[],context:[],metadata:{appVersion:"1.0.0",promptVersion:"legacy",policyVersion:"legacy"},
      };
      const insert=source.prepare("INSERT INTO learning_records VALUES(?,?,?,?,?,?)");
      insert.run("visitor:legacy-owner","legacy-record-1","S2026_01",1,JSON.stringify(validRecord),stamp);
      insert.run("visitor:legacy-owner","broken-record","S2026_01",2,"{broken-json",stamp);
      source.prepare("INSERT INTO learner_bindings VALUES(?,?,?,?)").run("visitor:new-device","S2026_01","visitor:legacy-owner",stamp);
      source.prepare("INSERT INTO learner_recovery VALUES(?,?,?,?,?,?)").run("hashed-code","visitor:legacy-owner","S2026_01","2026-12-04T00:30:00.000Z",null,stamp);
      source.prepare("INSERT INTO chat_usage VALUES(?,?,?,?)").run("visitor:legacy-owner","day","2026-12-04",4);
      source.close();

      const existingTarget=new Database(targetPath);
      existingTarget.exec("CREATE TABLE custom_marker(value TEXT); INSERT INTO custom_marker VALUES('keep-me');");
      existingTarget.close();

      const run=spawnSync(process.execPath,[migrationScript,"--source",sourcePath,"--target",targetPath],{
        cwd:directory,encoding:"utf8",env:{...process.env,NODE_ENV:"test"},
      });
      expect(run.status,run.stderr||run.stdout).toBe(0);

      const reportPath=targetPath+".migration-report.json";
      expect(existsSync(reportPath)).toBe(true);
      const report=JSON.parse(readFileSync(reportPath,"utf8")) as {
        sourceHash:string;backupPath:string;targetBackupPath:string|null;
        sourceRecords:number;importedRecords:number;quarantinedRecords:number;
        importedBindings:number;importedRecoveryCodes:number;importedChatUsage:number;
        integrity:string;foreignKeyViolations:number;
      };
      expect(report.sourceRecords).toBe(2);
      expect(report.importedRecords).toBe(1);
      expect(report.quarantinedRecords).toBe(1);
      expect(report.importedBindings).toBe(1);
      expect(report.importedRecoveryCodes).toBe(1);
      expect(report.importedChatUsage).toBe(1);
      expect(report.integrity).toBe("ok");
      expect(report.foreignKeyViolations).toBe(0);
      expect(existsSync(report.backupPath)).toBe(true);
      expect(existsSync(report.targetBackupPath!)).toBe(true);
      expect(statSync(targetPath).mode&0o777).toBe(0o600);
      expect(statSync(report.backupPath).mode&0o777).toBe(0o600);
      expect(statSync(report.targetBackupPath!).mode&0o777).toBe(0o600);
      expect(createHash("sha256").update(readFileSync(report.backupPath)).digest("hex")).toBe(report.sourceHash);

      const migrated=new Database(targetPath,{readonly:true});
      const record=migrated.prepare("SELECT payload_json FROM learning_records WHERE id=?").get("legacy-record-1") as {payload_json:string};
      const payload=JSON.parse(record.payload_json);
      expect(payload.initialAttempt.provenance).toBe("before_ai");
      expect(payload.messages[0].id).toBe("legacy-message-1");
      expect(migrated.prepare("SELECT raw_payload FROM migration_quarantine").get()).toEqual({raw_payload:"{broken-json"});
      expect(migrated.prepare("SELECT value FROM custom_marker").get()).toEqual({value:"keep-me"});
      migrated.close();

      const backup=new Database(report.targetBackupPath!,{readonly:true});
      expect(backup.prepare("SELECT value FROM custom_marker").get()).toEqual({value:"keep-me"});
      expect(backup.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='learning_records'").get()).toBeUndefined();
      backup.close();
    }finally{
      rmSync(directory,{recursive:true,force:true});
    }
  });

  it("refuses to merge into a target that already contains learning records",()=>{
    const directory=mkdtempSync(join(tmpdir(),"sibian-migration-existing-"));
    const sourcePath=join(directory,"legacy.sqlite");
    const targetPath=join(directory,"v2.sqlite");
    try{
      const source=new Database(sourcePath);
      source.exec("CREATE TABLE learning_records(owner_id TEXT,id TEXT,student_code TEXT,lesson_id INTEGER,payload TEXT,updated_at TEXT);");
      source.close();
      const target=new Database(targetPath);
      target.exec("CREATE TABLE learning_records(owner_id TEXT,id TEXT,student_code TEXT,lesson_id INTEGER,status TEXT,payload_json TEXT,revision INTEGER,created_at TEXT,updated_at TEXT); INSERT INTO learning_records VALUES('owner','keep','S2026_01',1,'draft','{}',1,'now','now');");
      target.close();

      const run=spawnSync(process.execPath,[migrationScript,"--source",sourcePath,"--target",targetPath],{
        cwd:directory,encoding:"utf8",env:{...process.env,NODE_ENV:"test"},
      });
      expect(run.status).not.toBe(0);
      expect(run.stderr+run.stdout).toContain("不会合并或覆盖");
      const check=new Database(targetPath,{readonly:true});
      expect(check.prepare("SELECT id FROM learning_records").get()).toEqual({id:"keep"});
      check.close();
      const backupFiles=readdirSync(directory).filter(file=>file.endsWith(".bak"));
      expect(backupFiles.some(file=>file.startsWith("legacy.sqlite.pre-v2-"))).toBe(true);
      expect(backupFiles.some(file=>file.startsWith("v2.sqlite.pre-legacy-migration-"))).toBe(true);
    }finally{
      rmSync(directory,{recursive:true,force:true});
    }
  });
});

describe("V2 record status migration", () => {
  it("repairs the indexed status of existing records without changing their payload or revision", async () => {
    const directory = mkdtempSync(join(tmpdir(), "sibian-status-"));
    const path = join(directory, "v2.sqlite");
    const { schemaSql } = await import("./database/schema.js");
    const existing = new Database(path);
    const payload = JSON.stringify({ status: "submitted", messages: [{ id: "preserve-history" }] });
    existing.exec(schemaSql);
    existing.exec("CREATE TABLE schema_migrations (migration_id TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)");
    existing.prepare("INSERT INTO schema_migrations VALUES (?, ?, ?)").run(
      "0001_initial", createHash("sha256").update(schemaSql).digest("hex"), "old",
    );
    existing.prepare("INSERT INTO learning_records VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      "owner", "record", "STUDENT", 1, "draft", payload, 7, "created", "updated",
    );
    existing.close();

    vi.stubEnv("DATABASE_PATH", path);
    vi.stubEnv("SESSION_SECRET", "migration-test-session-secret-32-characters");
    const { db, migrate } = await import("./database/client.js");
    try {
      migrate();
      migrate();
      expect(db.prepare("SELECT status, payload_json, revision, updated_at FROM learning_records").get()).toEqual({
        status: "submitted", payload_json: payload, revision: 7, updated_at: "updated",
      });
      expect(db.prepare("SELECT migration_id FROM schema_migrations ORDER BY migration_id").all()).toEqual([
        { migration_id: "0001_initial" }, { migration_id: "0002_sync_record_status" },
        { migration_id: "0003_accounts" }, { migration_id: "0004_password_reset_audit" },
        { migration_id: "0005_system_settings" },
      ]);
      expect(db.prepare("SELECT name, encrypted_value FROM system_settings").all()).toEqual([]);
    } finally {
      db.close();
      vi.unstubAllEnvs();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
