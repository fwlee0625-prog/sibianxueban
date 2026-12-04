import dotenv from "dotenv";
import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

process.umask(0o077);
const workspaceRoot=fileURLToPath(new URL("../",import.meta.url));
dotenv.config({path:resolve(workspaceRoot,".env")});

function arg(name,fallback){
  const direct=process.argv.find(value=>value.startsWith(`--${name}=`));
  if(direct)return direct.slice(name.length+3);
  const index=process.argv.indexOf(`--${name}`);
  return index>=0?process.argv[index+1]??fallback:fallback;
}
const sourcePath=resolve(process.cwd(),arg("source",resolve(workspaceRoot,"../data/sibian.sqlite")));
const targetPath=resolve(workspaceRoot,arg("target",process.env.DATABASE_PATH??"./data/sibianxueban.sqlite"));
if(sourcePath===targetPath)throw new Error("旧库与新库路径不能相同。");
if(!existsSync(sourcePath))throw new Error(`找不到旧数据库：${sourcePath}。可通过 --source 指定旧库路径。`);

let sourceHash="";
const source=new Database(sourcePath,{readonly:true,fileMustExist:true});
const targetDirectory=dirname(targetPath);
mkdirSync(targetDirectory,{recursive:true,mode:0o700});
const targetExists=existsSync(targetPath);
const target=new Database(targetPath);
chmodSync(targetPath,0o600);
source.pragma("busy_timeout=5000");
target.pragma("journal_mode=WAL");
target.pragma("foreign_keys=ON");
target.pragma("busy_timeout=5000");

const timestamp=new Date().toISOString().replace(/[:.]/g,"-");
const backupPath=`${sourcePath}.pre-v2-${timestamp}.bak`;
const targetBackupPath=targetExists&&statSync(targetPath).size>0?`${targetPath}.pre-legacy-migration-${timestamp}.bak`:null;
console.log("正在创建一致性备份…");
await source.backup(backupPath);
chmodSync(backupPath,0o600);
sourceHash=createHash("sha256").update(readFileSync(backupPath)).digest("hex");
if(targetBackupPath){
  await target.backup(targetBackupPath);
  chmodSync(targetBackupPath,0o600);
}

function hasTable(database,name){
  return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
}
const existingRecords=hasTable(target,"learning_records")
  ?(target.prepare("SELECT COUNT(*) AS total FROM learning_records").get()).total
  :0;
if(existingRecords>0)throw new Error(`新数据库已有${existingRecords}条记录。迁移脚本不会合并或覆盖现有数据，请先备份并使用一个空的新数据库。`);

const schemaPath=new URL("../apps/server/src/database/migrations/0001_initial.sql",import.meta.url);
target.exec(readFileSync(schemaPath,"utf8"));
target.exec(`CREATE TABLE IF NOT EXISTS migration_quarantine (
  id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, record_id TEXT, student_code TEXT,
  lesson_id INTEGER, raw_payload TEXT NOT NULL, reason TEXT NOT NULL, quarantined_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS legacy_migration_runs (
  source_hash TEXT PRIMARY KEY, source_path TEXT NOT NULL, backup_path TEXT NOT NULL,
  imported_records INTEGER NOT NULL, quarantined_records INTEGER NOT NULL,
  imported_bindings INTEGER NOT NULL, imported_recovery_codes INTEGER NOT NULL,
  imported_chat_usage INTEGER NOT NULL, completed_at TEXT NOT NULL
);`);
const previousRun=target.prepare("SELECT source_hash FROM legacy_migration_runs WHERE source_hash=?").get(sourceHash);
if(previousRun)throw new Error("这个旧数据库已经迁移过，检测到相同一致性备份指纹；为避免重复导入，本次停止。")
function sha256(text){
  return createHash("sha256").update(text).digest("hex").slice(0,24);
}
const required=["owner_id","id","student_code","lesson_id","payload","updated_at"];
const columns=source.prepare("PRAGMA table_info(learning_records)").all().map(column=>column.name);
for(const column of required)if(!columns.includes(column))throw new Error(`旧库 learning_records 缺少字段：${column}`);
const sourceRows=source.prepare("SELECT owner_id,id,student_code,lesson_id,payload,updated_at FROM learning_records ORDER BY updated_at").all();

let importedRecords=0,quarantinedRecords=0,importedBindings=0,importedRecoveryCodes=0,importedChatUsage=0;
const run=target.transaction(()=>{
  const insertRecord=target.prepare("INSERT INTO learning_records(owner_id,id,student_code,lesson_id,status,payload_json,revision,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)");
  const quarantine=target.prepare("INSERT INTO migration_quarantine(owner_id,record_id,student_code,lesson_id,raw_payload,reason,quarantined_at) VALUES(?,?,?,?,?,?,?)");
  for(const row of sourceRows){
    try{
      const record=JSON.parse(row.payload);
      if(!record||typeof record!=="object"||Array.isArray(record))throw new Error("载荷不是对象");
      if(record.id!==row.id||record.studentCode!==row.student_code||record.lessonId!==row.lesson_id)throw new Error("载荷身份字段与旧库索引列不一致");
      if(!Number.isInteger(record.lessonId)||record.lessonId<1||record.lessonId>5)throw new Error("课时编号不在1至5范围内");
      if(!record.fields||typeof record.fields!=="object"||Array.isArray(record.fields))throw new Error("任务单字段缺失或格式不正确");
      if(!Array.isArray(record.messages))throw new Error("消息历史缺失或格式不正确");
      record.events=Array.isArray(record.events)?record.events:[];
      record.revisions=Array.isArray(record.revisions)?record.revisions:[];
      record.context=Array.isArray(record.context)?record.context:[];
      record.level=Number.isInteger(record.level)&&record.level>=0&&record.level<=3?record.level:0;
      record.status=record.status==="submitted"?"submitted":"draft";
      record.version=typeof record.version==="string"?record.version:"1.0.0";
      record.createdAt=typeof record.createdAt==="string"?record.createdAt:row.updated_at;
      record.updatedAt=typeof record.updatedAt==="string"?record.updatedAt:row.updated_at;
      record.learnerId=typeof record.learnerId==="string"?record.learnerId:sha256(`learner:${row.owner_id}:${row.student_code}`);
      record.metadata=record.metadata&&typeof record.metadata==="object"&&!Array.isArray(record.metadata)?record.metadata:{appVersion:"1.0.0",promptVersion:"legacy",policyVersion:"legacy"};
      const payload=JSON.stringify(record);
      insertRecord.run(row.owner_id,row.id,row.student_code,row.lesson_id,record.status,payload,record.createdAt,record.updatedAt);
      importedRecords++;
    }catch(error){
      quarantine.run(row.owner_id,row.id,row.student_code,row.lesson_id,String(row.payload),error instanceof Error?error.message:"无法解析旧记录",new Date().toISOString());
      quarantinedRecords++;
    }
  }
  if(hasTable(source,"learner_bindings")){
    const rows=source.prepare("SELECT viewer_owner,student_code,source_owner,updated_at FROM learner_bindings").all();
    const insert=target.prepare("INSERT OR IGNORE INTO learner_bindings(viewer_owner,student_code,source_owner,updated_at) VALUES(?,?,?,?)");
    for(const row of rows)importedBindings+=insert.run(row.viewer_owner,row.student_code,row.source_owner,row.updated_at).changes;
  }
  if(hasTable(source,"learner_recovery")){
    const rows=source.prepare("SELECT code_hash,source_owner,student_code,expires_at,used_by,created_at FROM learner_recovery").all();
    const insert=target.prepare("INSERT OR IGNORE INTO recovery_codes(code_hash,source_owner,student_code,expires_at,used_by,created_at) VALUES(?,?,?,?,?,?)");
    for(const row of rows)importedRecoveryCodes+=insert.run(row.code_hash,row.source_owner,row.student_code,row.expires_at,row.used_by,row.created_at).changes;
  }
  if(hasTable(source,"chat_usage")){
    const rows=source.prepare("SELECT owner_id,window_type,window_start,count FROM chat_usage").all();
    const insert=target.prepare("INSERT OR IGNORE INTO chat_usage(owner_id,window_type,window_start,count) VALUES(?,?,?,?)");
    for(const row of rows)importedChatUsage+=insert.run(row.owner_id,row.window_type,row.window_start,row.count).changes;
  }
  target.prepare(`INSERT INTO legacy_migration_runs(source_hash,source_path,backup_path,imported_records,quarantined_records,imported_bindings,imported_recovery_codes,imported_chat_usage,completed_at) VALUES(?,?,?,?,?,?,?,?,?)`)
    .run(sourceHash,sourcePath,backupPath,importedRecords,quarantinedRecords,importedBindings,importedRecoveryCodes,importedChatUsage,new Date().toISOString());
});
run();

const integrity=target.prepare("PRAGMA integrity_check").get();
const foreignKeys=target.prepare("PRAGMA foreign_key_check").all();
const report={
  sourcePath,sourceHash,backupPath,targetPath,targetBackupPath,
  sourceRecords:sourceRows.length,importedRecords,quarantinedRecords,
  importedBindings,importedRecoveryCodes,importedChatUsage,
  integrity:integrity?.integrity_check??"unknown",foreignKeyViolations:foreignKeys.length,
  completedAt:new Date().toISOString(),
};
const reportPath=`${targetPath}.migration-report.json`;
writeFileSync(reportPath,JSON.stringify(report,null,2),{mode:0o600});
chmodSync(reportPath,0o600);
source.close();target.close();
console.log(JSON.stringify(report,null,2));
if(report.integrity!=="ok"||report.foreignKeyViolations>0)process.exitCode=1;
