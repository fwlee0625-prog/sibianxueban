import { Router } from "express";
import { getVisitorOwner, isTeacher } from "../auth.js";
import { submitChat } from "../chat.js";
import { AppError } from "../errors.js";
import { lessonRules } from "../lesson-rules.js";
import {
  confirmContext, createLearningRecord, getRecordForStudent,
  listAccessibleRecords, reopenLearningRecord, saveDraft,
  saveInitialAttempt, submitLearningRecord,
} from "../records.js";
import { importTaskCopies } from "../services/task-import-service.js";
import { redeemRecoveryCode } from "../services/learner-recovery-service.js";
import { bodyOf, csvCell, recordIdOf, studentCodeOf, wrap } from "./shared.js";

const router=Router();
router.get("/status",wrap(async(req,res)=>{
  getVisitorOwner(req,res);
  res.setHeader("Cache-Control","no-store");
  res.json({data:{name:"思辨学伴",version:"2.0.0",status:"ok",aiConfigured:Boolean(process.env.DEEPSEEK_API_KEY),model:process.env.DEEPSEEK_MODEL??"deepseek-chat",teacherAuthenticated:isTeacher(req)}});
}));

router.get("/records",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res);
  const studentCode=typeof req.query.studentCode==="string"?studentCodeOf(req.query.studentCode):undefined;
  res.setHeader("Cache-Control","no-store");
  res.json(listAccessibleRecords(owner,studentCode));
}));
router.post("/records",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  const record=createLearningRecord(owner,studentCodeOf(body.studentCode),Number(body.lessonId));
  res.status(201).json({record});
}));
router.get("/records/:recordId",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),studentCode=studentCodeOf(req.query.studentCode);
  res.setHeader("Cache-Control","no-store");
  res.json({record:getRecordForStudent(owner,studentCode,recordIdOf(req))});
}));
router.put("/records/:recordId",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  const record=saveDraft(owner,recordIdOf(req),studentCodeOf(body.studentCode),body.fields);
  res.json({record,saved:true});
}));
router.post("/records/:recordId/initial-attempt",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  const record=saveInitialAttempt(owner,recordIdOf(req),studentCodeOf(body.studentCode),body.text,body.kind);
  res.json({record,saved:true});
}));
router.post("/records/:recordId/context",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  const record=confirmContext(owner,recordIdOf(req),studentCodeOf(body.studentCode),body.sourceRecordIds);
  res.json({record,saved:true});
}));
router.post("/records/:recordId/chat",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  const studentCode=studentCodeOf(body.studentCode);
  if(typeof body.messageId!=="string"||typeof body.stage!=="string"||!["explore","revise","reflect"].includes(body.stage)) throw new AppError(400,"INVALID_CHAT","对话参数不正确。");
  if(body.action!==undefined&&!["message","increase","fade"].includes(String(body.action))) throw new AppError(400,"INVALID_CHAT_ACTION","提示操作不正确。");
  if(body.reason!==undefined&&(typeof body.reason!=="string"||body.reason.length>1000)) throw new AppError(400,"INVALID_CHAT_REASON","提示说明过长。");
  const result=await submitChat(owner,recordIdOf(req),{studentCode,message:typeof body.message==="string"?body.message:"",messageId:body.messageId,stage:body.stage as "explore"|"revise"|"reflect",...(body.action?{action:body.action as "message"|"increase"|"fade"}:{}),...(typeof body.reason==="string"?{reason:body.reason}:{})});
  res.json(result);
}));
router.post("/records/:recordId/submit",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  res.json({record:submitLearningRecord(owner,recordIdOf(req),studentCodeOf(body.studentCode)),submitted:true});
}));
router.post("/records/:recordId/reopen",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  res.json({record:reopenLearningRecord(owner,recordIdOf(req),studentCodeOf(body.studentCode))});
}));

router.post("/student/recovery/redeem",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  const profile=redeemRecoveryCode(owner,body.code);
  res.json({...profile,...listAccessibleRecords(owner,profile.studentCode)});
}));
router.post("/student/import",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),body=bodyOf(req);
  const studentCode=studentCodeOf(body.studentCode);
  if(body.product!=="sibianxueban"||body.schemaVersion!==1||!Array.isArray(body.records)) throw new AppError(400,"INVALID_IMPORT","导入文件格式或产品版本不正确。");
  if(Buffer.byteLength(JSON.stringify(body),"utf8")>8*1024*1024) throw new AppError(413,"IMPORT_TOO_LARGE","导入文件不能超过8MB。");
  res.status(201).json(importTaskCopies(owner,studentCode,body.records));
}));
router.get("/student/export",wrap(async(req,res)=>{
  const owner=getVisitorOwner(req,res),studentCode=studentCodeOf(req.query.studentCode);
  const result=listAccessibleRecords(owner,studentCode);
  if(result.truncated) throw new AppError(413,"EXPORT_TOO_LARGE","当前学习记录超过导出上限，请联系教师协助导出。");
  const records=result.records;
  if(req.query.format==="csv"){
    const headers=["学习编号","课时","课程","状态","提示等级","独立初答","初答类型","初答时间","任务单字段(JSON)","对话历史(JSON)","过程版本(JSON)","学习事件(JSON)","前课成果(JSON)","创建时间","更新时间","提交时间","版本元数据(JSON)"];
    const rows=[headers,...records.map(record=>[
      record.studentCode,record.lessonId,lessonRules.find(lesson=>lesson.id===record.lessonId)?.title??record.lessonId,
      record.status,record.level,record.initialAttempt?.text??"",record.initialAttempt?.kind??"",
      record.initialAttempt?.time??"",JSON.stringify(record.fields),JSON.stringify(record.messages),
      JSON.stringify(record.revisions),JSON.stringify(record.events),JSON.stringify(record.context),
      record.createdAt,record.updatedAt,record.submittedAt??"",JSON.stringify(record.metadata),
    ])];
    res.type("text/csv; charset=utf-8").setHeader("Content-Disposition",`attachment; filename="sibian-${encodeURIComponent(studentCode)}.csv"`);
    res.send("\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n"));
    return;
  }
  res.setHeader("Content-Disposition",`attachment; filename="sibian-${encodeURIComponent(studentCode)}.json"`);
  res.json({product:"sibianxueban",schemaVersion:1,exportedAt:new Date().toISOString(),records});
}));

export default router;
