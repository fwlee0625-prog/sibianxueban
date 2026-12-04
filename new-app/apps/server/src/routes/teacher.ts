import { createHash } from "node:crypto";
import { Router, type Request } from "express";
import { db } from "../database/client.js";
import { loginTeacher, logoutTeacher, requireTeacher } from "../auth.js";
import { AppError } from "../errors.js";
import { lessonRules, validLessonId } from "../lesson-rules.js";
import { createRecoveryCode } from "../services/learner-recovery-service.js";
import { getTeacherRecord, listTeacherRecordSummaries, listTeacherRecords } from "../services/teacher-record-service.js";
import { bodyOf, csvCell, recordIdOf, studentCodeOf, wrap } from "./shared.js";

function checkTeacherLoginRate(req:Request) {
  const identity=req.socket.remoteAddress??"unknown";
  const key="teacher-login:"+createHash("sha256").update(identity).digest("hex").slice(0,24);
  const stamp=new Date().toISOString(),minute=stamp.slice(0,16),day=stamp.slice(0,10);
  const counts=db.transaction(()=>{
    const m=db.prepare(`INSERT INTO chat_usage(owner_id,window_type,window_start,count) VALUES(?,'minute',?,1)
      ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`).get(key,minute) as {count:number};
    const d=db.prepare(`INSERT INTO chat_usage(owner_id,window_type,window_start,count) VALUES(?,'day',?,1)
      ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`).get(key,day) as {count:number};
    return {minute:m.count,day:d.count};
  })();
  if(counts.minute>6||counts.day>60) throw new AppError(429,"LOGIN_RATE_LIMIT","登录尝试较多，请稍后再试。");
}
const router=Router();
router.post("/teacher/auth/login",wrap(async(req,res)=>{
  checkTeacherLoginRate(req);
  const body=bodyOf(req);
  loginTeacher(req,res,body.username,body.password);
  res.json({ok:true});
}));
router.post("/teacher/auth/logout",wrap(async(_req,res)=>{
  logoutTeacher(res);res.json({ok:true});
}));
router.get("/teacher/me",requireTeacher,(_req,res)=>res.json({authenticated:true}));
router.get("/teacher/records",requireTeacher,wrap(async(req,res)=>{
  const page=Math.max(1,Math.min(100000,Number(req.query.page)||1));
  const limit=Math.max(1,Math.min(100,Number(req.query.limit)||20));
  const lessonId=req.query.lessonId?Number(req.query.lessonId):undefined;
  if(lessonId!==undefined&&!validLessonId(lessonId)) throw new AppError(400,"INVALID_FILTER","课时筛选不正确。");
  const status=typeof req.query.status==="string"?req.query.status:undefined;
  if(status&&status!=="all"&&status!=="draft"&&status!=="submitted") throw new AppError(400,"INVALID_FILTER","状态筛选不正确。");
  const studentCode=typeof req.query.studentCode==="string"?studentCodeOf(req.query.studentCode):undefined;
  const result=listTeacherRecordSummaries({studentCode,lessonId,status:status==="all"?undefined:status,query:typeof req.query.q==="string"?req.query.q:undefined,page,limit});
  res.setHeader("Cache-Control","no-store");res.json(result);
}));
router.get("/teacher/records/:recordId",requireTeacher,wrap(async(req,res)=>{
  const record=getTeacherRecord(recordIdOf(req));
  if(!record) throw new AppError(404,"RECORD_NOT_FOUND","没有找到这条学习记录。");
  res.setHeader("Cache-Control","no-store");res.json({record});
}));
router.post("/teacher/recovery-codes",requireTeacher,wrap(async(req,res)=>{
  const body=bodyOf(req);
  if(typeof body.learnerId!=="string"||!/^[a-f0-9]{24}$/.test(body.learnerId)) throw new AppError(400,"INVALID_LEARNER","请选择需要恢复的学习者。");
  res.status(201).json(createRecoveryCode(body.learnerId,studentCodeOf(body.studentCode)));
}));
router.get("/teacher/records/:recordId/export",requireTeacher,wrap(async(req,res)=>{
  const record=getTeacherRecord(recordIdOf(req));
  if(!record) throw new AppError(404,"RECORD_NOT_FOUND","没有找到这条学习记录。");
  res.setHeader("Content-Disposition",`attachment; filename="learning-record-${record.id}.json"`);
  res.json({product:"sibianxueban",schemaVersion:1,exportedAt:new Date().toISOString(),record});
}));
router.get("/teacher/export",requireTeacher,wrap(async(req,res)=>{
  const lessonId=req.query.lessonId?Number(req.query.lessonId):undefined;
  if(lessonId!==undefined&&!validLessonId(lessonId)) throw new AppError(400,"INVALID_FILTER","课时筛选不正确。");
  const status=typeof req.query.status==="string"?req.query.status:undefined;
  if(status&&status!=="all"&&status!=="draft"&&status!=="submitted") throw new AppError(400,"INVALID_FILTER","状态筛选不正确。");
  const studentCode=typeof req.query.studentCode==="string"?studentCodeOf(req.query.studentCode):undefined;
  const records=listTeacherRecords({page:1,limit:5000,studentCode,lessonId,status:status==="all"?undefined:status,query:typeof req.query.q==="string"?req.query.q:undefined});
  if(records.total>5000) throw new AppError(413,"EXPORT_FILTER_REQUIRED","筛选结果超过5000条，请缩小筛选范围后导出。");
  const format=req.query.format==="csv"?"csv":"json";
  if(format==="csv"){
    const rows=[["学习编号","课时","课程","状态","提示等级","消息数","版本数","事件数","初答","更新时间"],...records.records.map(record=>[record.studentCode,record.lessonId,lessonRules.find(lesson=>lesson.id===record.lessonId)?.title??record.lessonId,record.status,record.level,record.messages.length,record.revisions.length,record.events.length,record.initialAttempt?.text??"",record.updatedAt])];
    res.type("text/csv; charset=utf-8").setHeader("Content-Disposition",'attachment; filename="sibian-records.csv"');
    res.send("\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n"));return;
  }
  res.setHeader("Content-Disposition",'attachment; filename="sibian-records.json"');
  res.json({product:"sibianxueban",schemaVersion:1,exportedAt:new Date().toISOString(),...records});
}));

export default router;
