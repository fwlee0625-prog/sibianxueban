import { Router, type Request, type Response, type RequestHandler } from "express";
import { createHash } from "node:crypto";
import { db } from "./database/client.js";
import { getVisitorOwner, isTeacher, loginTeacher, logoutTeacher, originGuard, requireTeacher } from "./auth.js";
import { submitChat } from "./chat.js";
import { AppError } from "./errors.js";
import { lessonRules, validLessonId, validStudentCode } from "./lesson-rules.js";
import {
  confirmContext, createLearningRecord, createRecoveryCode, getRecordForStudent, getTeacherRecord, importTaskCopies,
  listAccessibleRecords, listTeacherRecordSummaries, listTeacherRecords, redeemRecoveryCode, reopenLearningRecord,
  saveDraft, saveInitialAttempt, submitLearningRecord,
} from "./records.js";

type AsyncRoute=(req:Request,res:Response)=>Promise<void>;
const wrap=(handler:AsyncRoute):RequestHandler=>(req,res,next)=>{void handler(req,res).catch(next);};
const isObject=(value:unknown):value is Record<string,unknown>=>typeof value==="object"&&value!==null&&!Array.isArray(value);
const bodyOf=(req:Request):Record<string,unknown>=>{
  if(!isObject(req.body)) throw new AppError(400,"INVALID_BODY","请求内容格式不正确。");
  return req.body;
};
const recordIdOf=(req:Request):string=>{
  const value=req.params.recordId;
  if(typeof value!=="string"||!value) throw new AppError(400,"INVALID_RECORD_ID","学习记录编号不正确。");
  return value;
};
const studentCodeOf=(value:unknown):string=>{
  if(!validStudentCode(value)) throw new AppError(400,"INVALID_STUDENT_CODE","学习编号格式不正确，请使用2–20位大写字母、数字、下划线或连字符。");
  return value;
};
const csvCell=(value:unknown)=>`"${String(value??"").replace(/"/g,'""')}"`;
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
router.use((req,_res,next)=>["POST","PUT","PATCH","DELETE"].includes(req.method)?originGuard(req,_res,next):next());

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
  res.setHeader("Content-Disposition",`attachment; filename="sibian-${encodeURIComponent(studentCode)}.json"`);
  res.json({product:"sibianxueban",schemaVersion:1,exportedAt:new Date().toISOString(),records});
}));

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
    const rows=[["学习编号","课时","课程","状态","提示等级","初答","更新时间"],...records.records.map(record=>[record.studentCode,record.lessonId,lessonRules.find(lesson=>lesson.id===record.lessonId)?.title??record.lessonId,record.status,record.level,record.initialAttempt?.text??"",record.updatedAt])];
    res.type("text/csv; charset=utf-8").setHeader("Content-Disposition",'attachment; filename="sibian-records.csv"');
    res.send("\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n"));return;
  }
  res.setHeader("Content-Disposition",'attachment; filename="sibian-records.json"');
  res.json({product:"sibianxueban",schemaVersion:1,exportedAt:new Date().toISOString(),...records});
}));

export default router;
