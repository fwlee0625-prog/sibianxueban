import { randomUUID } from "node:crypto";
import { db } from "../database/client.js";
import { AppError } from "../errors.js";
import { learnerIdFor } from "../auth.js";
import { validAccessibleStudentCode, validLegacyStudentCode, validActiveLessonId, validStudentCode } from "../lesson-rules.js";
import { promptVersion } from "../prompt.js";
import type { LearningRecord } from "../records.js";
import type { LessonId } from "../lesson-rules.js";

type Row={owner_id:string;id:string;student_code:string;lesson_id:number;status:string;payload_json:string;revision:number;created_at:string;updated_at:string};
const now=()=>new Date().toISOString();
const id=()=>randomUUID();
const recordLimit=25;
const maxPayloadBytes=800_000;

function parseRow(row: Row): LearningRecord {
  const value = JSON.parse(row.payload_json) as LearningRecord;
  if (!value || typeof value.id !== "string" || !Array.isArray(value.messages) || !value.fields) {
    throw new AppError(500, "CORRUPT_RECORD", "学习记录暂时无法读取，请联系教师保留数据库备份。");
  }
  return value;
}
export function resolveOwner(viewerOwner: string, studentCode: string): string {
  const row = db.prepare("SELECT source_owner FROM learner_bindings WHERE viewer_owner=? AND student_code=?").get(viewerOwner, studentCode) as {source_owner:string} | undefined;
  return row?.source_owner ?? viewerOwner;
}
function readOwned(owner: string, recordId: string): {record:LearningRecord;revision:number} | null {
  const row = db.prepare("SELECT * FROM learning_records WHERE owner_id=? AND id=?").get(owner,recordId) as Row | undefined;
  return row ? {record:parseRow(row),revision:row.revision} : null;
}
export function writeRecord(owner: string, record: LearningRecord, expectedRevision: number): LearningRecord {
  const updatedAt = now();
  const next = { ...record, updatedAt };
  const payload = JSON.stringify(next);
  if (Buffer.byteLength(payload,"utf8") > maxPayloadBytes || next.messages.length > 250 || next.events.length > 1000 || next.revisions.length > 200) {
    throw new AppError(413,"PROCESS_LIMIT","本条任务的过程记录已达到保存容量，请先导出备份并联系教师。历史没有被截断或删除。");
  }
  const result = db.prepare("UPDATE learning_records SET payload_json=?,status=?,updated_at=?,revision=revision+1 WHERE owner_id=? AND id=? AND revision=?")
    .run(payload,next.status,updatedAt,owner,next.id,expectedRevision);
  if (result.changes !== 1) throw new AppError(409,"RECORD_BUSY","记录刚刚发生更新，请刷新后再保存。已有历史保持完整。");
  return next;
}
export function getScopedRecordForStudent(viewerOwner:string,studentCode:string,recordId:string) {
  if (!validAccessibleStudentCode(studentCode)) throw new AppError(400,"INVALID_STUDENT_CODE","学习编号格式不正确。");
  const owner=resolveOwner(viewerOwner,studentCode);
  const found=readOwned(owner,recordId);
  if(!found || found.record.studentCode!==studentCode) throw new AppError(404,"RECORD_NOT_FOUND","没有找到这条学习记录。");
  return {owner,record:{...found.record,learnerId:learnerIdFor(owner,studentCode)},revision:found.revision};
}
export function getRecordForStudent(viewerOwner:string,studentCode:string,recordId:string):LearningRecord {
  return getScopedRecordForStudent(viewerOwner,studentCode,recordId).record;
}
export function listAccessibleRecords(viewerOwner: string,studentCode?:string): {records:LearningRecord[];truncated:boolean} {
  const codeFilter=studentCode?"AND lr.student_code=?":"";
  const rows = db.prepare(`SELECT lr.* FROM learning_records lr
    WHERE ((lr.owner_id=? AND NOT EXISTS (
      SELECT 1 FROM learner_bindings b WHERE b.viewer_owner=? AND b.student_code=lr.student_code
    )) OR EXISTS (
      SELECT 1 FROM learner_bindings b
      WHERE b.viewer_owner=? AND b.source_owner=lr.owner_id AND b.student_code=lr.student_code
    )) ${codeFilter} ORDER BY lr.updated_at DESC LIMIT 5001`).all(viewerOwner,viewerOwner,viewerOwner,...(studentCode?[studentCode]:[])) as Row[];
  const records = rows.slice(0,5000).map((row) => ({
    ...parseRow(row), learnerId: learnerIdFor(row.owner_id,row.student_code),
  }));
  return {records,truncated:rows.length>5000};
}
export function createLearningRecord(viewerOwner:string, studentCode:string, lessonId:number): LearningRecord {
  if (!validStudentCode(studentCode)) {
    const existingLegacy=validLegacyStudentCode(studentCode)&&Boolean(
      db.prepare("SELECT 1 FROM learning_records WHERE owner_id=? AND student_code=? LIMIT 1").get(resolveOwner(viewerOwner,studentCode),studentCode)
    );
    if(!existingLegacy) throw new AppError(400,"INVALID_STUDENT_CODE","新学习编号请使用2–20位大写字母、数字、下划线或连字符；旧版编号仅可继续访问已有学习数据。");
  }
  if (!validActiveLessonId(lessonId)) throw new AppError(400,"INVALID_LESSON","现行课程为第 1 至第 4 课。");
  const owner = resolveOwner(viewerOwner,studentCode);
  const existing = db.prepare("SELECT * FROM learning_records WHERE owner_id=? AND student_code=? AND lesson_id=? ORDER BY updated_at DESC LIMIT 1").get(owner,studentCode,lessonId) as Row | undefined;
  if (existing) return { ...parseRow(existing), learnerId: learnerIdFor(owner,studentCode) };
  const count = db.prepare("SELECT COUNT(*) AS total FROM learning_records WHERE owner_id=? AND student_code=?").get(owner,studentCode) as {total:number};
  if (count.total >= recordLimit) throw new AppError(429,"RECORD_LIMIT","这个学习编号已保存25条记录，请先导出并联系教师整理。");
  const stamp = now();
  const record: LearningRecord = {
    id:id(), studentCode, lessonId, fields:{}, messages:[], level:0, status:"draft",
    createdAt:stamp, updatedAt:stamp, version:"1.0.0", learnerId:learnerIdFor(owner,studentCode),
    events:[], revisions:[], context:[],
    metadata:{appVersion:"2.0.0",promptVersion,policyVersion:"2.0.0"},
  };
  db.prepare("INSERT INTO learning_records(owner_id,id,student_code,lesson_id,status,payload_json,revision,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)")
    .run(owner,record.id,studentCode,lessonId,"draft",JSON.stringify(record),stamp,stamp);
  return record;
}

export function getRecordForOwner(owner:string,recordId:string) {
  const found=readOwned(owner,recordId);
  return found;
}
