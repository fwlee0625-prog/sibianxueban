import { ApiError } from "./api-error.mjs";
import { invalid } from "./request-validation.mjs";

export function verifyOrigin(request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ApiError(403, "INVALID_ORIGIN", "请求来源不正确，请从本网站重新操作。");
}
export async function readJson(request, limit) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > limit) throw new ApiError(413, "BODY_TOO_LARGE", "本次内容过长，请分成几次提交。");
  if (!request.headers.get("content-type")?.includes("application/json")) invalid();
  const reader = request.body?.getReader();
  if (!reader) return invalid();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new ApiError(413, "BODY_TOO_LARGE", "本次内容过长，请分成几次提交。");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return invalid();
  }
}
export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
export function failure(error) {
  if (error instanceof ApiError)
    return json({ error: error.message, code: error.code }, error.status);
  return json(
    { error: "服务暂时不可用，请稍后重试。你的本机学习记录仍会保留。", code: "SERVICE_ERROR" },
    503,
  );
}
