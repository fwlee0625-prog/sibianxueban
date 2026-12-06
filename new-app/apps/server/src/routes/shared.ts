import type { Request, Response, RequestHandler } from "express";
import { AppError } from "../errors.js";
import { studentCodeSchema } from "../schemas/requests.js";

type AsyncRoute=(req:Request,res:Response)=>Promise<void>;
export const wrap=(handler:AsyncRoute):RequestHandler=>(req,res,next)=>{void handler(req,res).catch(next);};
const isObject=(value:unknown):value is Record<string,unknown>=>typeof value==="object"&&value!==null&&!Array.isArray(value);
export const bodyOf=(req:Request):Record<string,unknown>=>{
  if(!isObject(req.body)) throw new AppError(400,"INVALID_BODY","请求内容格式不正确。");
  return req.body;
};
export const recordIdOf=(req:Request):string=>{
  const value=req.params.recordId;
  if(typeof value!=="string"||!value) throw new AppError(400,"INVALID_RECORD_ID","学习记录编号不正确。");
  return value;
};
export const studentCodeOf=(value:unknown):string=>{
  const parsed=studentCodeSchema.safeParse(value);
  if(!parsed.success) throw new AppError(400,"INVALID_STUDENT_CODE","学习编号格式不正确。新编号使用2–20位大写字母、数字、下划线或连字符；旧版编号仅用于访问已有数据。");
  return parsed.data;
};
export const csvCell=(value:unknown)=>{
  const raw=String(value??"");
  const safe=typeof value==="string"&&/^[\x00-\x20]*[=+\-@]/u.test(raw)?"'"+raw:raw;
  return `"${safe.replace(/"/g,'""')}"`;
};
