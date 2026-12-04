import type { ErrorRequestHandler, RequestHandler } from "express";

export class AppError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
    this.name = "AppError";
  }
}
export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "请求的资源不存在。" } });
};
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  const parserError=typeof error==="object"&&error!==null?error as {status?:unknown;type?:unknown}:{};
  if(error instanceof SyntaxError&&parserError.status===400){
    res.status(400).json({error:{code:"INVALID_JSON",message:"请求 JSON 格式不正确。"}});
    return;
  }
  if(parserError.type==="entity.too.large"){
    res.status(413).json({error:{code:"REQUEST_TOO_LARGE",message:"请求内容超过8MB限制。"}});
    return;
  }
  console.error("request_failed",{name:error instanceof Error?error.name:"UnknownError"});
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "服务暂时不可用，请稍后重试。" } });
};
