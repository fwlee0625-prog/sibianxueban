import { randomUUID } from "node:crypto";
import { AppError } from "../errors.js";
import { learnerIdFor } from "../auth.js";
import { getLessonRule, meaningfulAttempt, requireActiveLesson, type LessonId } from "../lesson-rules.js";
import { getRecordForStudent, getScopedRecordForStudent, listAccessibleRecords, writeRecord } from "../repositories/learning-record-repository.js";
import type { LearningContext, LearningRecord } from "../records.js";

const now=()=>new Date().toISOString();
const id=()=>randomUUID();
const clone=<T,>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

function getWritable(viewerOwner:string, recordId:string, studentCode:string) {
  const scoped=getScopedRecordForStudent(viewerOwner,studentCode,recordId);
  requireActiveLesson(scoped.record.lessonId);
  if(scoped.record.status==="submitted") throw new AppError(409,"RECORD_SUBMITTED","本课已经提交，请先选择继续修改。");
  return {owner:scoped.owner,record:scoped.record,revision:scoped.revision};
}
export function normalizeFields(lessonId:LessonId, fields:unknown, previous:Record<string,string>) {
  if(!fields || typeof fields!=="object" || Array.isArray(fields)) throw new AppError(400,"INVALID_FIELDS","任务单内容格式不正确。");
  const input=fields as Record<string,unknown>;
  const allowed=new Set(getLessonRule(lessonId).fields.map(x=>x.key));
  const next={...previous};
  for(const [key,value] of Object.entries(input)) {
    if(!allowed.has(key) || typeof value!=="string" || value.length>12_000) throw new AppError(400,"INVALID_FIELDS","任务单字段不正确或内容过长。");
    next[key]=value;
  }
  return next;
}
export function saveDraft(viewerOwner:string, recordId:string, studentCode:string, fields:unknown, saveVersion = false):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  const nextFields=normalizeFields(record.lessonId,fields,record.fields);
  const latestRevision=record.revisions.at(-1);
  if(!saveVersion && same(nextFields,record.fields)) return record;
  if(saveVersion && latestRevision?.reason==="saved" && same(latestRevision.fields,nextFields)
    && same(latestRevision.context,record.context) && same(nextFields,record.fields)) return record;
  const next=clone(record);
  next.fields=nextFields;
  const stamp=now();
  if(next.revisions.length>=200) throw new AppError(413,"REVISION_LIMIT","历史版本已达到保存上限，请导出并联系教师。");
  if(saveVersion || !latestRevision || Date.now()-Date.parse(latestRevision.time)>=30_000) {
    next.revisions.push({id:id(),time:stamp,fields:clone(nextFields),status:"draft",reason:saveVersion?"saved":"edited",context:clone(next.context)});
  }
  if(saveVersion) next.events.push({id:"server:"+id(),type:"version_saved",time:stamp,detail:nextFields.reason?.trim().slice(0,300)||"保存当前任务单版本"});
  return writeRecord(owner,next,revision);
}
export function saveInitialAttempt(viewerOwner:string,recordId:string,studentCode:string,text:unknown,kind:unknown):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  if(record.initialAttempt) {
    if(record.initialAttempt.text===text && record.initialAttempt.kind===kind) return record;
    throw new AppError(409,"INITIAL_IMMUTABLE","独立初答已经确认，不能覆盖。可以在任务单中继续完善你的想法。");
  }
  if(typeof text!=="string" || text.length>12_000 || !meaningfulAttempt(text) || (kind!=="answer" && kind!=="difficulty")) {
    throw new AppError(400,"INITIAL_ATTEMPT_REQUIRED","请用至少 8 个字写清你的想法、试过什么，或卡在哪一步。");
  }
  const next=clone(record), stamp=now();
  next.initialAttempt={text:text.trim(),kind,time:stamp,provenance:record.messages.some(m=>m.role==="assistant"&&m.source!=="starter")?"legacy":"before_ai"};
  next.fields.initial=next.initialAttempt.text;
  next.events.push({id:"server:"+id(),type:"initial_confirmed",time:stamp,detail:next.initialAttempt.provenance==="legacy"?"升级后补记初答，不能作为AI介入前独立作答证据":"首次AI反馈前确认独立初答"});
  return writeRecord(owner,next,revision);
}
function primaryOutcome(record: LearningRecord) {
  return record.fields.revised?.trim() || record.initialAttempt?.text.trim() || record.fields.initial?.trim();
}

function outcomeSummary(record:LearningRecord):string {
  const lines=[`第${record.lessonId}课成果`];
  const main=primaryOutcome(record);
  if(main) lines.push(`方案或成果：${main.slice(0,1600)}`);
  if(record.lessonId===4) {
    if(record.fields.ideaOne?.trim()) lines.push(`构想一：${record.fields.ideaOne.trim().slice(0,160)}`);
    if(record.fields.ideaTwo?.trim()) lines.push(`构想二：${record.fields.ideaTwo.trim().slice(0,160)}`);
  }
  if(record.fields.reason?.trim()) lines.push(`选择与修改依据：${record.fields.reason.trim().slice(0,700)}`);
  if(record.fields.reflection?.trim()) lines.push(`反思：${record.fields.reflection.trim().slice(0,400)}`);
  return lines.join("\n").slice(0,2800);
}

export function withAutomaticContext(viewerOwner: string, record: LearningRecord): LearningRecord {
  if (record.lessonId === 1 || record.status === "submitted") return record;
  const sources = new Map<LessonId, LearningRecord>();
  for (const source of listAccessibleRecords(viewerOwner, record.studentCode).records) {
    if (source.learnerId === record.learnerId && source.lessonId < record.lessonId &&
        !sources.has(source.lessonId) && primaryOutcome(source)) {
      sources.set(source.lessonId, source);
    }
  }
  const stamp = now();
  const context = [...sources.values()].sort((a, b) => a.lessonId - b.lessonId).map(source => {
    const summary = outcomeSummary(source);
    const existing = record.context.find(item => item.recordId === source.id && item.summary === summary);
    return existing ?? { lessonId: source.lessonId, recordId: source.id, summary, confirmedAt: stamp, sourceUpdatedAt: source.updatedAt };
  });
  if (context.length === record.context.length && context.every((item, index) => item === record.context[index])) return record;

  const previousContext = record.context.filter(item => !context.includes(item));
  return {
    ...record,
    context,
    events: [...record.events, {
      id: "server:" + id(), type: "context_synced", time: stamp,
      detail: context.length ? `自动带入${context.length}份前课成果` : "当前没有可带入的前课成果",
      ...(previousContext.length ? { previousContext } : {}),
    }],
  };
}

export function syncAutomaticContext(viewerOwner: string, recordId: string, studentCode: string): LearningRecord {
  const { owner, record, revision } = getScopedRecordForStudent(viewerOwner, studentCode, recordId);
  requireActiveLesson(record.lessonId);
  const updated = withAutomaticContext(viewerOwner, record);
  return updated === record ? record : writeRecord(owner, updated, revision);
}

export function confirmContext(viewerOwner:string,recordId:string,studentCode:string,sourceRecordIds:unknown):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  if(!Array.isArray(sourceRecordIds) || sourceRecordIds.length>3) throw new AppError(400,"INVALID_CONTEXT","前课成果选择不正确。");
  const contexts:LearningContext[]=[];
  const learnerId=learnerIdFor(owner,studentCode);
  for(const sourceId of sourceRecordIds) {
    if(typeof sourceId!=="string") throw new AppError(400,"INVALID_CONTEXT","前课成果编号不正确。");
    const previous=getRecordForStudent(viewerOwner,studentCode,sourceId);
    if(previous.learnerId!==learnerId || previous.lessonId>=record.lessonId || contexts.some(x=>x.lessonId===previous.lessonId)) {
      throw new AppError(403,"INVALID_CONTEXT","只能选择同一学习者更早课时的成果，每课最多选择一份。");
    }
    if(!primaryOutcome(previous)) {
      throw new AppError(409,"CONTEXT_NOT_READY","前课尚无可衔接成果，请先填写并保存前课任务单。");
    }
    contexts.push({lessonId:previous.lessonId,recordId:previous.id,summary:outcomeSummary(previous),confirmedAt:now(),sourceUpdatedAt:previous.updatedAt});
  }
  const next=clone(record);
  if(next.context.length===contexts.length && contexts.every((item,index)=>{
    const existing=next.context[index];
    return existing?.recordId===item.recordId && existing.sourceUpdatedAt===item.sourceUpdatedAt && existing.summary===item.summary;
  })) return record;
  next.context=contexts;
  next.events.push({id:"server:"+id(),type:"context_confirmed",time:now(),detail:contexts.length?`确认${contexts.length}份前课成果`:"取消前课成果衔接",
    ...(record.context.length ? { previousContext: record.context } : {}),
  });
  return writeRecord(owner,next,revision);
}
export function submitLearningRecord(viewerOwner:string,recordId:string,studentCode:string):LearningRecord {
  const {owner,record,revision}=getWritable(viewerOwner,recordId,studentCode);
  if(!record.initialAttempt || !meaningfulAttempt(record.initialAttempt.text)) throw new AppError(400,"INITIAL_REQUIRED","请先写下并保存你自己的想法。");
  const rule=getLessonRule(record.lessonId);
  const missing=rule.fields.find(field=>field.key!=="initial"&&!record.fields[field.key]?.trim());
  if(missing) throw new AppError(400,"REQUIRED_FIELD_MISSING",`请先完成“${missing.label}”。`);
  if(record.lessonId===4) {
    const first=(record.fields.ideaOne??"").normalize("NFKC").replace(/\s+/gu,"").toLowerCase();
    const second=(record.fields.ideaTwo??"").normalize("NFKC").replace(/\s+/gu,"").toLowerCase();
    if(first===second) throw new AppError(400,"POSTER_IDEAS_NOT_DISTINCT","请写清第二种海报做法和第一种哪里不一样。");
  }
  if(record.revisions.length>=200) throw new AppError(413,"REVISION_LIMIT","历史版本已达到保存上限，请导出并联系教师。");
  const next=withAutomaticContext(viewerOwner, clone(record)),stamp=now();
  next.status="submitted"; next.submittedAt=stamp;
  next.revisions.push({id:id(),time:stamp,fields:clone(next.fields),status:"submitted",reason:"submitted",context:clone(next.context)});
  next.events.push({id:"server:"+id(),type:"submitted",time:stamp,detail:"提交学习任务单"});
  return writeRecord(owner,next,revision);
}
export function reopenLearningRecord(viewerOwner:string,recordId:string,studentCode:string):LearningRecord {
  const scoped=getScopedRecordForStudent(viewerOwner,studentCode,recordId);
  requireActiveLesson(scoped.record.lessonId);
  if(scoped.record.status!=="submitted") return scoped.record;
  if(scoped.record.revisions.length>=200) throw new AppError(413,"REVISION_LIMIT","历史版本已达到保存上限，请导出并联系教师。");
  const draft=clone(scoped.record);
  draft.status="draft"; delete draft.submittedAt;
  const next=withAutomaticContext(viewerOwner,draft),stamp=now();
  next.revisions.push({id:id(),time:stamp,fields:clone(next.fields),status:"draft",reason:"reopened",context:clone(next.context)});
  next.events.push({id:"server:"+id(),type:"reopened",time:stamp,detail:"学生主动选择重新修改"});
  return writeRecord(scoped.owner,next,scoped.revision);
}
