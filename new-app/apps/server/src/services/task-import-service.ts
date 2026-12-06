import { randomUUID } from "node:crypto";
import { db } from "../database/client.js";
import { AppError } from "../errors.js";
import { learnerIdFor } from "../auth.js";
import { validLessonId } from "../lesson-rules.js";
import { promptVersion } from "../prompt.js";
import type { LearningMessage, LearningRecord } from "../records.js";
import { resolveOwner } from "../repositories/learning-record-repository.js";
import { normalizeFields } from "./learning-record-service.js";

const id=()=>randomUUID();
const now=()=>new Date().toISOString();
const recordLimit=25;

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
      const duplicate=db.prepare("SELECT 1 FROM learning_records WHERE owner_id=? AND student_code=? AND json_extract(payload_json,'$.metadata.importSourceId')=? LIMIT 1").get(owner,studentCode,sourceId);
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
        metadata:{appVersion:"2.0.0",promptVersion,policyVersion:"2.0.0",importSourceId:sourceId},
      };
      db.prepare("INSERT INTO learning_records(owner_id,id,student_code,lesson_id,status,payload_json,revision,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?)")
        .run(owner,record.id,studentCode,record.lessonId,"draft",JSON.stringify(record),stamp,stamp);
      imported++;
    }
  });
  transaction();
  return {imported,skipped};
}
