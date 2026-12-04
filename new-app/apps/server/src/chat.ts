import { createHash, randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { db } from "./database/client.js";
import { AppError } from "./errors.js";
import { meaningfulAttempt } from "./lesson-rules.js";
import { getScopedRecordForStudent, persistChatRecord, type LearningMessage, type LearningRecord } from "./records.js";
import { buildSystemPrompt } from "./prompt.js";

type ChatInput={studentCode:string;message:string;messageId:string;stage:"explore"|"revise"|"reflect";action?:"message"|"increase"|"fade";reason?:string};
type ChatResult={record:LearningRecord;reply:LearningMessage};
const pending=new Map<string,Promise<ChatResult>>();
const keyFor=(owner:string,recordId:string,messageId:string)=>`${owner}:${recordId}:${messageId}`;
const attemptKey=(text:string)=>text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
function distinctAttempts(record:LearningRecord) {
  return new Set(record.messages.filter(m=>m.role==="user"&&m.source==="student"&&meaningfulAttempt(m.content)).map(m=>attemptKey(m.content))).size;
}
function nextLevel(record:LearningRecord,input:ChatInput) {
  const action=input.action??"message";
  if(action==="message") return {level:record.level,reason:""};
  if(!record.initialAttempt||!meaningfulAttempt(record.initialAttempt.text)) throw new AppError(409,"INITIAL_REQUIRED","请先保存独立初答，再申请提示。");
  if(action==="fade") {
    if(record.level===0) throw new AppError(409,"ALREADY_INDEPENDENT","当前已经是自主思考，可以直接写下下一步尝试。");
    if(!meaningfulAttempt(input.reason)) throw new AppError(400,"FADE_REASON_REQUIRED","请具体说明已经能独立完成哪一步，再减少提示。");
    return {level:0 as const,reason:input.reason!.trim()};
  }
  if(record.level>=3) throw new AppError(409,"MAX_SCAFFOLD_LEVEL","已经提供相似示例，请先把方法应用到自己的任务。");
  if(record.level===0) return {level:1 as const,reason:"学生请求一个启发问题。"};
  const latest=[...record.events].reverse().find(event=>event.type==="scaffold_increase");
  const baseline=latest?.attemptCount;
  const attempts=distinctAttempts(record);
  if(typeof baseline==="number" ? attempts<=baseline : !record.messages.slice((()=>{let last=-1;record.messages.forEach((message,index)=>{if(message.role==="assistant"&&message.source==="ai")last=index;});return last+1;})()).some(m=>m.role==="user"&&m.source==="student"&&meaningfulAttempt(m.content))) {
    throw new AppError(409,"SCAFFOLD_STEP_REQUIRED","请先写一次新的尝试，或具体说明按上一条提示尝试后仍卡在哪里。");
  }
  return {level:(record.level+1) as 1|2|3,reason:"学生完成新的尝试后仍请求进一步支持。"};
}
function checkUsage(owner:string) {
  const stamp=new Date().toISOString();
  const minute=stamp.slice(0,16),day=stamp.slice(0,10);
  const result=db.transaction(()=>{
    const minuteRow=db.prepare(`INSERT INTO chat_usage(owner_id,window_type,window_start,count) VALUES(?,'minute',?,1)
      ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`).get(owner,minute) as {count:number};
    const dayRow=db.prepare(`INSERT INTO chat_usage(owner_id,window_type,window_start,count) VALUES(?,'day',?,1)
      ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`).get(owner,day) as {count:number};
    return {minute:minuteRow.count,day:dayRow.count};
  })();
  if(result.minute>20) throw new AppError(429,"MINUTE_LIMIT","本分钟互动次数较多，请稍等片刻再继续。");
  if(result.day>300) throw new AppError(429,"DAILY_LIMIT","今日已达到300次互动上限，请明天继续。");
}
async function callModel(record:LearningRecord,stage:string):Promise<{content:string;model:string}> {
  if(!env.DEEPSEEK_API_KEY) throw new AppError(503,"API_NOT_CONFIGURED","AI 学伴尚未配置 DeepSeek API Key；课程任务单仍可继续使用。");
  const model=env.DEEPSEEK_MODEL;
  const messages=record.messages.filter(m=>(m.role==="user"&&(m.source==="student"||m.source==="control"))||(m.role==="assistant"&&m.source==="ai"))
    .slice(-40).map(m=>({role:m.role,content:m.content}));
  if(!messages.length||messages[messages.length-1]?.role!=="user") throw new AppError(409,"CHAT_HISTORY_INVALID","对话状态不完整，请刷新后重试。");
  if(!record.messages.some(m=>m.role==="user"&&m.source==="student")) messages.unshift({role:"user",content:record.initialAttempt!.text});
  let response:Response;
  try {
    response=await fetch("https://api.deepseek.com/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${env.DEEPSEEK_API_KEY}`},body:JSON.stringify({model,messages:[{role:"system",content:buildSystemPrompt(record,stage)},...messages],thinking:{type:"disabled"},max_tokens:700,temperature:0.6,stream:false}),signal:AbortSignal.timeout(45_000)});
  } catch(error) {
    if(error instanceof Error&&(error.name==="TimeoutError"||error.name==="AbortError")) throw new AppError(504,"UPSTREAM_TIMEOUT","学伴响应较慢，请稍后重试。你的消息已保留。");
    throw new AppError(502,"UPSTREAM_UNAVAILABLE","暂时无法连接学伴服务，请稍后重试。");
  }
  if(!response.ok) {
    await response.body?.cancel().catch(()=>undefined);
    if(response.status===401||response.status===403) throw new AppError(503,"API_KEY_INVALID","API 认证未通过，请检查服务端密钥。");
    if(response.status===402) throw new AppError(503,"API_BALANCE_INSUFFICIENT","API 账户余额不足，请联系管理员。");
    if(response.status===429) throw new AppError(429,"UPSTREAM_BUSY","当前请求较多，请稍后重试。");
    throw new AppError(502,"UPSTREAM_ERROR","学伴服务暂时没有完成响应，请稍后重试。");
  }
  const data:unknown=await response.json().catch(()=>null);
  const content=(data as {choices?:Array<{message?:{content?:unknown}}>}|null)?.choices?.[0]?.message?.content;
  if(typeof content!=="string"||!content.trim()||content.length>12_000) throw new AppError(502,"INVALID_UPSTREAM_RESPONSE","学伴未返回有效内容，请重新发送。");
  return {content:content.trim(),model};
}
async function execute(owner:string,recordId:string,input:ChatInput):Promise<ChatResult> {
  const scoped=getScopedRecordForStudent(owner,input.studentCode,recordId);
  let record=scoped.record;
  const existing=record.messages.find(message=>message.id===input.messageId);
  const replyId=`reply:${createHash("sha256").update(record.id+":"+input.messageId).digest("hex").slice(0,48)}`;
  const priorReply=record.messages.find(message=>message.id===replyId);
  if(priorReply) return {record,reply:priorReply};
  if(record.status==="submitted") throw new AppError(409,"RECORD_SUBMITTED","本课已经提交，请先选择继续修改。");
  for(const context of record.context){
    const source=getScopedRecordForStudent(owner,input.studentCode,context.recordId);
    if(source.record.updatedAt!==context.sourceUpdatedAt) throw new AppError(409,"CONTEXT_STALE","前课成果在确认后发生了变化，请重新选择并确认前课成果。");
  }
  if(!record.initialAttempt||!meaningfulAttempt(record.initialAttempt.text)) throw new AppError(409,"INITIAL_REQUIRED","请先保存至少8个有效字的独立初答，再与学伴交流。");
  if(existing&&(existing.role!=="user"||existing.content!==(input.action==="increase"?"我需要下一层提示。":input.action==="fade"?`我准备减少提示，自己试试：${input.reason??""}`:input.message))) {
    throw new AppError(409,"MESSAGE_CONFLICT","这条消息已按其他内容保存，请刷新记录后重新发送。");
  }
  const decision=nextLevel(record,input);
  let expectedRevision=scoped.revision;
  if(!existing) {
    const stamp=new Date().toISOString();
    const userMessage:LearningMessage={id:input.messageId,role:"user",content:input.action==="increase"?"我需要下一层提示。":input.action==="fade"?`我准备减少提示，自己试试：${input.reason??""}`:input.message,time:stamp,source:input.action==="message"||!input.action?"student":"control",level:record.level};
    const prepared={...record,messages:[...record.messages,userMessage]};
    record=persistChatRecord(scoped.owner,prepared,scoped.revision);
    expectedRevision+=1;
  }
  if(record.messages[record.messages.length-1]?.id!==input.messageId) throw new AppError(409,"CHAT_ORDER_CONFLICT","已有另一条消息正在处理，请等待回复后再继续。");
  checkUsage(record.learnerId);
  const modelResult=await callModel(record,input.stage);
  const latest=getScopedRecordForStudent(owner,input.studentCode,recordId);
  const latestUser=latest.record.messages.find(message=>message.id===input.messageId);
  if(latest.revision!==expectedRevision||!latestUser||latestUser.content!==record.messages.find(message=>message.id===input.messageId)?.content||latest.record.status!=="draft") throw new AppError(409,"RECORD_CHANGED","等待回复期间学习记录发生变化，未写入本次回复。请同步后重试。");
  const stamp=new Date().toISOString();
  const reply:LearningMessage={id:replyId,replyTo:input.messageId,role:"assistant",content:modelResult.content,time:stamp,source:"ai",level:decision.level,model:modelResult.model,appVersion:"2.0.0",promptVersion:"2026-12-04.1",policyVersion:"2.0.0"};
  const events=decision.level===latest.record.level?latest.record.events:[...latest.record.events,{id:"server:"+randomUUID(),type:input.action==="increase"?"scaffold_increase":"scaffold_fade",time:stamp,detail:decision.reason,fromLevel:latest.record.level,toLevel:decision.level,attemptCount:distinctAttempts(latest.record)}];
  const updated={...latest.record,level:decision.level,messages:[...latest.record.messages,reply],events,metadata:{...latest.record.metadata,model:modelResult.model}};
  const saved=persistChatRecord(latest.owner,updated,latest.revision);
  return {record:saved,reply};
}
export async function submitChat(owner:string,recordId:string,input:ChatInput):Promise<ChatResult> {
  if(!/^[a-zA-Z0-9:_-]{1,120}$/.test(input.messageId)) throw new AppError(400,"INVALID_MESSAGE_ID","消息编号不正确。");
  if(input.action!=="increase"&&input.action!=="fade"&&(!input.message.trim()||input.message.length>8000)) throw new AppError(400,"INVALID_MESSAGE","消息不能为空且不能超过8000字。");
  const key=keyFor(owner,recordId,input.messageId);
  const running=pending.get(key);
  if(running) return running;
  const task=execute(owner,recordId,input);
  pending.set(key,task);
  try{return await task;}finally{if(pending.get(key)===task)pending.delete(key);}
}
