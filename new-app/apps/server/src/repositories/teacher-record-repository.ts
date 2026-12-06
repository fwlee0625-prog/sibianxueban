import type { TeacherPage } from "../../../../packages/api-contracts/index.js";
import { db } from "../database/client.js";
import { AppError } from "../errors.js";
import { learnerIdFor } from "../auth.js";
import type { LearningRecord, TeacherRecordSummary } from "../records.js";
import type { LessonId } from "../lesson-rules.js";

type Row={owner_id:string;id:string;student_code:string;lesson_id:number;status:string;payload_json:string;revision:number;created_at:string;updated_at:string};
function parseRow(row:Row):LearningRecord {
  const value=JSON.parse(row.payload_json) as LearningRecord;
  if(!value||typeof value.id!=="string"||!Array.isArray(value.messages)||!value.fields){
    throw new AppError(500,"CORRUPT_RECORD","学习记录暂时无法读取，请联系教师保留数据库备份。");
  }
  return value;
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

export function listTeacherRecordSummaries(options:{studentCode?:string|undefined;lessonId?:number|undefined;status?:string|undefined;query?:string|undefined;page:number;limit:number}): TeacherPage {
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
      provenance:row.initial_attempt_provenance==="before_ai"?"before_ai":"legacy",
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
