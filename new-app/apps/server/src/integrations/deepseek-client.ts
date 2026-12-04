import { env } from "../config/env.js";
import { AppError } from "../errors.js";

export type DeepSeekMessage={role:"system"|"user"|"assistant";content:string};

export async function completeDeepSeekChat(messages:DeepSeekMessage[],model=env.DEEPSEEK_MODEL):Promise<{content:string;model:string}> {
  if(!env.DEEPSEEK_API_KEY) throw new AppError(503,"API_NOT_CONFIGURED","AI 学伴尚未配置 DeepSeek API Key；课程任务单仍可继续使用。");
  let response:Response;
  try {
    response=await fetch("https://api.deepseek.com/chat/completions",{
      method:"POST",
      headers:{"Content-Type":"application/json",Authorization:`Bearer ${env.DEEPSEEK_API_KEY}`},
      body:JSON.stringify({model,messages,thinking:{type:"disabled"},max_tokens:700,temperature:0.6,stream:false}),
      signal:AbortSignal.timeout(45_000),
    });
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
