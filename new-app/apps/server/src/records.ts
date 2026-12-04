import { createHash, randomBytes, randomUUID } from "node:crypto";
import { db } from "./database/client.js";
import { AppError } from "./errors.js";
import { learnerIdFor } from "./auth.js";
import { lessonRules, meaningfulAttempt, validLessonId, validStudentCode, type LessonId } from "./lesson-rules.js";

export type MessageRole = "user" | "assistant";
export type MessageSource = "student" | "control" | "ai" | "starter" | "imported";
export type LearningMessage = {
  id: string; role: MessageRole; content: string; time: string; source: MessageSource;
  level?: number; replyTo?: string; model?: string; appVersion?: string; promptVersion?: string; policyVersion?: string;
};
export type LearningRecord = {
  id: string; studentCode: string; lessonId: LessonId; fields: Record<string,string>;
  messages: LearningMessage[]; level: 0 | 1 | 2 | 3; status: "draft" | "submitted";
  createdAt: string; updatedAt: string; version: "1.0.0"; learnerId: string;
  initialAttempt?: { text: string; kind: "answer" | "difficulty"; time: string; provenance: "before_ai" | "legacy" };
  events: Array<{id:string;type:string;time:string;detail?:string;fromLevel?:number;toLevel?:number;attemptCount?:number}>;
  revisions: Array<{id:string;time:string;fields:Record<string,string>;status:"draft"|"submitted";reason:string;context: LearningContext[]}>;
  context: LearningContext[]; metadata: {appVersion:string;promptVersion:string;policyVersion:string;model?:string;importSourceId?:string};
  submittedAt?: string;
};
export type LearningContext = { lessonId: LessonId; recordId: string; summary: string; confirmedAt: string; sourceUpdatedAt: string };
type Row = { owner_id:string; id:string; student_code:string; lesson_id:number; status:string; payload_json:string; revision:number; created_at:string; updated_at:string };

const now = () => new Date().toISOString();
const id = () => randomUUID();
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const recordLimit = 25;
const maxPayloadBytes = 800_000;

function parseRow(row: Row): LearningRecord {
  const value = JSON.parse(row.payload_json) as LearningRecord;
  if (!value || typeof value.id !== "string" || !Array.isArray(value.messages) || !value.fields) {
    throw new AppError(500, "CORRUPT_RECORD", "学习记录暂时无法读取，请联系教师保留数据库备份。");
  }
  return value;
}
function resolveOwner(viewerOwner: string, studentCode: string): string {
  const row = db.prepare("SELECT source_owner FROM learner_bindings WHERE viewer_owner=? AND student_code=?").get(viewerOwner, studentCode) as {source_owner:string} | undefined;
  return row?.source_owner ?? viewerOwner;
}
function readOwned(owner: string, recordId: string): {record:LearningRecord;revision:number} | null {
  const row = db.prepare("SELECT * FROM learning_records WHERE owner_id=? AND id=?").get(owner,recordId) as Row | undefined;
  return row ? {record:parseRow(row),revision:row.revision} : null;
}
function writeRecord(owner: string, record: LearningRecord, expectedRevision: number): LearningRecord {
  const updatedAt = now();
  const next = { ...record, updatedAt };
  const payload = JSON.stringify(next);
  if (Buffer.byteLength(payload,"utf8") > maxPayloadBytes || next.messages.length > 250 || next.events.length > 1000 || next.revisions.length > 200) {
    throw new AppError(413,"PROCESS_LIMIT","本条任务的过程记录已达到保存容量，请先导出备份并联系教师。历史没有被截断或删除。");
  }
  const result = db.prepare("UPDATE learning_records SET payload_json=?,updated_at=?,revision=revision+1 WHERE owner_id=? AND id=? AND revision=?")
    .run(payload,updatedAt,owner,next.id,expectedRevision);
  if (result.changes !== 1) throw new AppError(409,"RECORD_BUSY","记录刚刚发生更新，请刷新后再保存。已有历史保持完整。");
  return next;
}
export function getScopedRecordForStudent(viewerOwner:string,studentCode:string,recordId:string) {
  if (!validStudentCode(studentCode)) throw new AppError(400,"INVALID_STUDENT_CODE","学习编号格式不正确。");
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
  if (!validStudentCode(studentCode)) throw new AppError(400,"INVALID_STUDENT_CODE","学习编号请使用2–20位大写字母、数字、下划线或连字符。");
  if (!validLessonId(lessonId)) throw new AppError(400,"INVALID_LESSON","课时编号不正确。");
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
    metadata:{appVersion:"2.0.0",promptVersion:"2026-12-04.1",policyVersion:"2.0.0"},
  };
  db.prepare("INSERT INTO learning_records(owner_id,id,student_code,lesson_id,status,payload_json,revision,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)")
    .run(owner,record.id,studentCode,lessonId,"draft",JSON.stringify(record),stamp,stamp);
  return record;
}
function getWritable(viewerOwner:string, recordId:string, studentCode:string) {
  const owner=resolveOwner(viewerOwner,studentCode);
  const found=readOwned(owner,recordId);
  if(!found || found.record.studentCode!==studentCode) throw new AppError(404,"RECORD_NOT_FOUND","没有找到当前学习记录。");
  if(found.record.status==="submitted") throw new AppError(409,"RECORD_SUBMITTED","本课已经提交，请先选择继续修改。");
  return {owner,...found};
}
function normalizeFields(lessonId:LessonId, fields:unknown, previous:Record<string,string>) {
  if(!fields || typeof fields!=="object" || Array.isArray(fields)) throw new AppError(400,"INVALID_FIELDS","任务单内容格式不正确。");
  const input=fields as Record<string,unknown>;
  const allowed=new Set(lessonRules.find(x=>x.id===lessonId)!.fields.map(x=>x.key));
  const next={...previous};
  for(const [key,value] of Object.entries(input)) {
    if(!allowed.has(key) || typeof value!=="string" || value.length>12_000) throw new AppError(400,"INVALID_FIELDS","任务单字段不正确或内容过长。");
    next[key]=value;
  }
  return next;
}
export function saveDraft(viewerOwner:string, recordId:string, studentCode:string, fields:unknown):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  const nextFields=normalizeFields(record.lessonId,fields,record.fields);
  if(same(nextFields,record.fields)) return record;
  const next=clone(record);
  next.fields=nextFields;
  const latestRevision=next.revisions[next.revisions.length-1];
  if(next.revisions.length>=200) throw new AppError(413,"REVISION_LIMIT","历史版本已达到保存上限，请导出并联系教师。");
  if(!latestRevision || Date.now()-Date.parse(latestRevision.time)>=30_000) next.revisions.push({id:id(),time:now(),fields:clone(nextFields),status:"draft",reason:"edited",context:clone(next.context)});
  return writeRecord(owner,next,revision);
}
export function saveInitialAttempt(viewerOwner:string,recordId:string,studentCode:string,text:unknown,kind:unknown):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  if(record.initialAttempt) {
    if(record.initialAttempt.text===text && record.initialAttempt.kind===kind) return record;
    throw new AppError(409,"INITIAL_IMMUTABLE","独立初答已经确认，不能覆盖。可以在任务单中继续完善你的想法。");
  }
  if(typeof text!=="string" || text.length>12_000 || !meaningfulAttempt(text) || (kind!=="answer" && kind!=="difficulty")) {
    throw new AppError(400,"INITIAL_ATTEMPT_REQUIRED","请写出至少8个有效字的初步想法，或具体说明遇到的困难。");
  }
  const next=clone(record), stamp=now();
  next.initialAttempt={text:text.trim(),kind,time:stamp,provenance:record.messages.some(m=>m.source==="ai")?"legacy":"before_ai"};
  next.events.push({id:"server:"+id(),type:"initial_confirmed",time:stamp,detail:next.initialAttempt.provenance==="legacy"?"升级后补记初答，不能作为AI介入前独立作答证据":"首次AI反馈前确认独立初答"});
  return writeRecord(owner,next,revision);
}
function outcomeSummary(record:LearningRecord):string {
  const lines=[`第${record.lessonId}课已确认成果`];
  const main=record.fields.revised?.trim() || record.initialAttempt?.text.trim() || record.fields.initial?.trim();
  if(main) lines.push(`方案或成果：${main.slice(0,1600)}`);
  if(record.lessonId===4) {
    if(record.fields.ideaOne?.trim()) lines.push(`构想一：${record.fields.ideaOne.trim().slice(0,160)}`);
    if(record.fields.ideaTwo?.trim()) lines.push(`构想二：${record.fields.ideaTwo.trim().slice(0,160)}`);
  }
  if(record.fields.reason?.trim()) lines.push(`选择与修改依据：${record.fields.reason.trim().slice(0,700)}`);
  if(record.fields.reflection?.trim()) lines.push(`反思：${record.fields.reflection.trim().slice(0,400)}`);
  return lines.join("\n").slice(0,2800);
}
export function confirmContext(viewerOwner:string,recordId:string,studentCode:string,sourceRecordIds:unknown):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  if(!Array.isArray(sourceRecordIds) || sourceRecordIds.length>4) throw new AppError(400,"INVALID_CONTEXT","前课成果选择不正确。");
  const contexts:LearningContext[]=[];
  const learnerId=learnerIdFor(owner,studentCode);
  for(const sourceId of sourceRecordIds) {
    if(typeof sourceId!=="string") throw new AppError(400,"INVALID_CONTEXT","前课成果编号不正确。");
    const previous=getRecordForStudent(viewerOwner,studentCode,sourceId);
    if(previous.learnerId!==learnerId || previous.lessonId>=record.lessonId || contexts.some(x=>x.lessonId===previous.lessonId)) {
      throw new AppError(403,"INVALID_CONTEXT","只能选择同一学习者更早课时的成果，每课最多选择一份。");
    }
    if(!previous.fields.revised?.trim() && !previous.initialAttempt?.text.trim() && !previous.fields.initial?.trim()) {
      throw new AppError(409,"CONTEXT_NOT_READY","前课尚无可衔接成果，请先填写并保存前课任务单。");
    }
    contexts.push({lessonId:previous.lessonId,recordId:previous.id,summary:outcomeSummary(previous),confirmedAt:now(),sourceUpdatedAt:previous.updatedAt});
  }
  const next=clone(record);
  if(same(next.context,contexts)) return record;
  next.context=contexts;
  next.events.push({id:"server:"+id(),type:"context_confirmed",time:now(),detail:contexts.length?`确认${contexts.length}份前课成果`:"取消前课成果衔接"});
  return writeRecord(owner,next,revision);
}
export function submitLearningRecord(viewerOwner:string,recordId:string,studentCode:string):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  if(!record.initialAttempt || !meaningfulAttempt(record.initialAttempt.text)) throw new AppError(400,"INITIAL_REQUIRED","请先保存独立初答。");
  const rule=lessonRules.find(x=>x.id===record.lessonId)!;
  const missing=rule.fields.find(field=>!record.fields[field.key]?.trim());
  if(missing) throw new AppError(400,"REQUIRED_FIELD_MISSING",`请先完成“${missing.label}”。`);
  if(record.lessonId===4) {
    const first=(record.fields.ideaOne??"").normalize("NFKC").replace(/\s+/gu,"").toLowerCase();
    const second=(record.fields.ideaTwo??"").normalize("NFKC").replace(/\s+/gu,"").toLowerCase();
    if(first===second) throw new AppError(400,"POSTER_IDEAS_NOT_DISTINCT","两种海报构想需要有实际区别，请重新完善第二种构想。");
  }
  if(record.revisions.length>=200) throw new AppError(413,"REVISION_LIMIT","历史版本已达到保存上限，请导出并联系教师。");
  const next=clone(record),stamp=now();
  next.status="submitted"; next.submittedAt=stamp;
  next.revisions.push({id:id(),time:stamp,fields:clone(next.fields),status:"submitted",reason:"submitted",context:clone(next.context)});
  next.events.push({id:"server:"+id(),type:"submitted",time:stamp,detail:"提交学习任务单"});
  return writeRecord(owner,next,revision);
}
export function reopenLearningRecord(viewerOwner:string,recordId:string,studentCode:string):LearningRecord {
  const owner=resolveOwner(viewerOwner,studentCode),found=readOwned(owner,recordId);
  if(!found || found.record.studentCode!==studentCode) throw new AppError(404,"RECORD_NOT_FOUND","没有找到当前学习记录。");
  if(found.record.status!=="submitted") return found.record;
  if(found.record.revisions.length>=200) throw new AppError(413,"REVISION_LIMIT","历史版本已达到保存上限，请导出并联系教师。");
  const next=clone(found.record),stamp=now();
  next.status="draft"; delete next.submittedAt;
  next.revisions.push({id:id(),time:stamp,fields:clone(next.fields),status:"draft",reason:"reopened",context:clone(next.context)});
  next.events.push({id:"server:"+id(),type:"reopened",time:stamp,detail:"学生主动选择重新修改"});
  return writeRecord(owner,next,found.revision);
}
export function persistChatRecord(owner:string,record:LearningRecord,expectedRevision:number):LearningRecord {
  return writeRecord(owner,record,expectedRevision);
}
export function getRecordForOwner(owner:string,recordId:string) {
  const found=readOwned(owner,recordId);
  return found;
}
export function listTeacherRecords(options:{studentCode?:string|undefined;lessonId?:number|undefined;status?:string|undefined;query?:string|undefined;page:number;limit:number}) {
  const conditions:string[]=[]; const values:(string|number)[]=[];
  if(options.studentCode){conditions.push("student_code=?");values.push(options.studentCode);}
  if(options.lessonId){conditions.push("lesson_id=?");values.push(options.lessonId);}
  if(options.status==="draft"||options.status==="submitted"){conditions.push("status=?");values.push(options.status);}
  if(options.query){conditions.push("payload_json LIKE ?");values.push(`%${options.query.slice(0,80)}%`);}
  const where=conditions.length?`WHERE ${conditions.join(" AND ")} `:"";
  const total=(db.prepare(`SELECT COUNT(*) AS total FROM learning_records ${where}`).get(...values) as {total:number}).total;
  const rows=db.prepare(`SELECT * FROM learning_records ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`).all(...values,options.limit,(options.page-1)*options.limit) as Row[];
  return {records:rows.map(row=>({...parseRow(row),learnerId:learnerIdFor(row.owner_id,row.student_code)})),total,page:options.page,limit:options.limit,totalPages:Math.ceil(total/options.limit)};
}
export type TeacherRecordSummary={
  id:string;studentCode:string;lessonId:LessonId;status:"draft"|"submitted";level:0|1|2|3;
  updatedAt:string;learnerId:string;initialAttempt?:LearningRecord["initialAttempt"];
  messageCount:number;revisionCount:number;eventCount:number;submittedAt?:string;
};
export function listTeacherRecordSummaries(options:{studentCode?:string|undefined;lessonId?:number|undefined;status?:string|undefined;query?:string|undefined;page:number;limit:number}) {
  const conditions:string[]=[]; const values:(string|number)[]=[];
  if(options.studentCode){conditions.push("student_code=?");values.push(options.studentCode);}
  if(options.lessonId){conditions.push("lesson_id=?");values.push(options.lessonId);}
  if(options.status==="draft"||options.status==="submitted"){conditions.push("status=?");values.push(options.status);}
  if(options.query){conditions.push("payload_json LIKE ?");values.push(`%${options.query.slice(0,80)}%`);}
  const where=conditions.length?`WHERE ${conditions.join(" AND ")} `:"";
  const total=(db.prepare(`SELECT COUNT(*) AS total FROM learning_records ${where}`).get(...values) as {total:number}).total;
  type SummaryRow={
    owner_id:string;id:string;student_code:string;lesson_id:number;status:string;updated_at:string;
    level:number|null;initial_attempt_text:string|null;initial_attempt_kind:string|null;
    initial_attempt_time:string|null;initial_attempt_provenance:string|null;
    message_count:number|null;revision_count:number|null;event_count:number|null;submitted_at:string|null;
  };
  const rows=db.prepare(`SELECT owner_id,id,student_code,lesson_id,status,updated_at,
      json_extract(payload_json,'$.level') AS level,
      json_extract(payload_json,'$.initialAttempt.text') AS initial_attempt_text,
      json_extract(payload_json,'$.initialAttempt.kind') AS initial_attempt_kind,
      json_extract(payload_json,'$.initialAttempt.time') AS initial_attempt_time,
      json_extract(payload_json,'$.initialAttempt.provenance') AS initial_attempt_provenance,
      COALESCE(json_array_length(payload_json,'$.messages'),0) AS message_count,
      COALESCE(json_array_length(payload_json,'$.revisions'),0) AS revision_count,
      COALESCE(json_array_length(payload_json,'$.events'),0) AS event_count,
      json_extract(payload_json,'$.submittedAt') AS submitted_at
    FROM learning_records ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`)
    .all(...values,options.limit,(options.page-1)*options.limit) as SummaryRow[];
  const records:TeacherRecordSummary[]=rows.map(row=>({
    id:row.id,studentCode:row.student_code,lessonId:row.lesson_id as LessonId,
    status:row.status==="submitted"?"submitted":"draft",
    level:row.level===1||row.level===2||row.level===3?row.level:0,
    updatedAt:row.updated_at,learnerId:learnerIdFor(row.owner_id,row.student_code),
    ...(typeof row.initial_attempt_text==="string"?{initialAttempt:{
      text:row.initial_attempt_text,
      kind:row.initial_attempt_kind==="difficulty"?"difficulty":"answer",
      time:row.initial_attempt_time??row.updated_at,
      provenance:row.initial_attempt_provenance==="legacy"?"legacy":"before_ai",
    }}:{}),
    messageCount:row.message_count??0,revisionCount:row.revision_count??0,eventCount:row.event_count??0,
    ...(row.submitted_at?{submittedAt:row.submitted_at}:{}),
  }));
  return {records,total,page:options.page,limit:options.limit,totalPages:Math.ceil(total/options.limit)};
}
export function getTeacherRecord(recordId:string) {
  const row=db.prepare("SELECT * FROM learning_records WHERE id=? ORDER BY updated_at DESC LIMIT 1").get(recordId) as Row|undefined;
  return row?{...parseRow(row),learnerId:learnerIdFor(row.owner_id,row.student_code)}:null;
}
export function importTaskCopies(viewerOwner:string,studentCode:string,sourceRecords:unknown) {
  if(!Array.isArray(sourceRecords)||sourceRecords.length>500) throw new AppError(400,"INVALID_IMPORT","一次最多导入500条任务记录。");
  const owner=resolveOwner(viewerOwner,studentCode);
  let imported=0,skipped=0;
  const transaction=db.transaction(()=>{
    for(const raw of sourceRecords) {
      if(!raw||typeof raw!=="object"||Array.isArray(raw)) throw new AppError(400,"INVALID_IMPORT","导入文件中包含格式不正确的记录。");
      const source=raw as Record<string,unknown>;
      if(!validLessonId(source.lessonId)||typeof source.id!=="string"||!source.id.trim()) throw new AppError(400,"INVALID_IMPORT","导入记录缺少原始编号或有效课时。");
      const sourceMetadata=source.metadata&&typeof source.metadata==="object"&&!Array.isArray(source.metadata)?source.metadata as Record<string,unknown>:{};
      const sourceId=(typeof sourceMetadata.importSourceId==="string"?sourceMetadata.importSourceId:source.id).slice(0,120);
      const duplicate=db.prepare("SELECT 1 FROM learning_records WHERE owner_id=? AND student_code=? AND payload_json LIKE ? LIMIT 1").get(owner,studentCode,`%"importSourceId":"${sourceId.replace(/[%_]/g,"")}"%`);
      if(duplicate){skipped++;continue;}
      const count=(db.prepare("SELECT COUNT(*) AS total FROM learning_records WHERE owner_id=? AND student_code=?").get(owner,studentCode) as {total:number}).total;
      if(count>=recordLimit) throw new AppError(429,"RECORD_LIMIT","这个学习编号已达到25条记录上限，请先导出并联系教师整理。");
      const rawFields=source.fields;
      if(!rawFields||typeof rawFields!=="object"||Array.isArray(rawFields)) throw new AppError(400,"INVALID_IMPORT","导入任务单字段格式不正确。");
      const fields=normalizeFields(source.lessonId,rawFields,{});
      const rawMessages=Array.isArray(source.messages)?source.messages:[];
      if(rawMessages.length>250) throw new AppError(400,"INVALID_IMPORT","单条记录的历史对话超过250条。");
      const stamp=now();
      const messages:LearningMessage[]=rawMessages.map((item)=>{
        if(!item||typeof item!=="object"||Array.isArray(item)) throw new AppError(400,"INVALID_IMPORT","历史消息格式不正确。");
        const message=item as Record<string,unknown>;
        if((message.role!=="user"&&message.role!=="assistant")||typeof message.content!=="string"||message.content.length>8000) throw new AppError(400,"INVALID_IMPORT","历史消息角色或内容不正确。");
        const time=typeof message.time==="string"&&Number.isFinite(Date.parse(message.time))?message.time:stamp;
        return {id:id(),role:message.role,content:message.content,time,source:"imported"};
      });
      const record:LearningRecord={
        id:id(),studentCode,lessonId:source.lessonId,fields,messages,level:0,status:"draft",
        createdAt:stamp,updatedAt:stamp,version:"1.0.0",learnerId:learnerIdFor(owner,studentCode),
        events:[],revisions:[],context:[],
        metadata:{appVersion:"2.0.0",promptVersion:"2026-12-04.1",policyVersion:"2.0.0",importSourceId:sourceId},
      };
      db.prepare("INSERT INTO learning_records(owner_id,id,student_code,lesson_id,status,payload_json,revision,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)")
        .run(owner,record.id,studentCode,record.lessonId,"draft",JSON.stringify(record),stamp,stamp);
      imported++;
    }
  });
  transaction();
  return {imported,skipped};
}
export function createRecoveryCode(learnerId:string,studentCode:string) {
  const rows=db.prepare("SELECT DISTINCT owner_id FROM learning_records WHERE student_code=?").all(studentCode) as Array<{owner_id:string}>;
  const source=rows.find(row=>learnerIdFor(row.owner_id,studentCode)===learnerId);
  if(!source) throw new AppError(404,"LEARNER_NOT_FOUND","未找到这个学习者的已保存记录，请刷新教师页面后重试。");
  const code=randomBytes(16).toString("hex"),created=now(),expires=new Date(Date.now()+30*60_000).toISOString();
  db.prepare("INSERT INTO recovery_codes(code_hash,source_owner,student_code,expires_at,used_by,created_at) VALUES(?,?,?,?,NULL,?)").run(digest(code),source.owner_id,studentCode,expires,created);
  return {code,studentCode,expiresAt:expires};
}
export function redeemRecoveryCode(viewerOwner:string,codeValue:unknown) {
  if(typeof codeValue!=="string") throw new AppError(400,"INVALID_RECOVERY_CODE","请输入教师提供的恢复码。");
  const code=codeValue.replace(/[\s-]/g,"").toLowerCase();
  if(!/^[a-f0-9]{32}$/.test(code)) throw new AppError(400,"INVALID_RECOVERY_CODE","恢复码格式不正确，请核对教师提供的完整恢复码。");
  const codeHash=digest(code);
  const transaction=db.transaction(()=>{
    const row=db.prepare("SELECT * FROM recovery_codes WHERE code_hash=?").get(codeHash) as {source_owner:string;student_code:string;expires_at:string;used_by:string|null}|undefined;
    if(!row) throw new AppError(400,"INVALID_RECOVERY_CODE","恢复码不正确，请核对后重试。");
    if(row.used_by || row.expires_at<=now()) throw new AppError(410,"RECOVERY_CODE_EXPIRED","恢复码已过期或已使用，请教师重新生成。");
    const update=db.prepare("UPDATE recovery_codes SET used_by=? WHERE code_hash=? AND used_by IS NULL AND expires_at>?").run(viewerOwner,codeHash,now());
    if(update.changes!==1) throw new AppError(410,"RECOVERY_CODE_EXPIRED","恢复码已被使用，请教师重新生成。");
    db.prepare("INSERT INTO learner_bindings(viewer_owner,student_code,source_owner,updated_at) VALUES(?,?,?,?) ON CONFLICT(viewer_owner,student_code) DO UPDATE SET source_owner=excluded.source_owner,updated_at=excluded.updated_at").run(viewerOwner,row.student_code,row.source_owner,now());
    return {studentCode:row.student_code,learnerId:learnerIdFor(row.source_owner,row.student_code)};
  });
  return transaction();
}
