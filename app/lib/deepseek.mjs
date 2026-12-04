import { ApiError } from "./api-error.mjs";

export async function callDeepSeek(options) {
  if (!options.apiKey) {
    throw new ApiError(503, "API_NOT_CONFIGURED", "智能体尚未配置 API，请联系教师完成配置。");
  }

  let response;
  try {
    response = await (options.fetcher ?? fetch)("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages: [{ role: "system", content: options.system }, ...options.messages],
        thinking: { type: "disabled" },
        max_tokens: 700,
        temperature: 0.6,
        stream: false,
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 45_000),
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new ApiError(504, "UPSTREAM_TIMEOUT", "学伴这次响应较慢，请稍后重新发送。你的回答已保留。");
    }
    throw new ApiError(502, "UPSTREAM_UNAVAILABLE", "暂时无法连接学伴服务，请稍后重试。");
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    switch (response.status) {
      case 401:
      case 403:
        throw new ApiError(503, "API_KEY_INVALID", "API 认证未通过，请联系教师检查密钥。");
      case 402:
        throw new ApiError(503, "API_BALANCE_INSUFFICIENT", "API 账户余额不足，请联系教师处理。");
      case 429:
        throw new ApiError(429, "UPSTREAM_BUSY", "当前请求较多，请稍等片刻后重试。");
      default:
        throw new ApiError(502, "UPSTREAM_ERROR", "学伴服务暂时没有完成响应，请稍后重试。");
    }
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(502, "INVALID_UPSTREAM_RESPONSE", "学伴响应异常，请重新发送。");
  }
  const rawContent = data.choices?.[0]?.message?.content;
  const content = typeof rawContent === "string" ? rawContent.trim() : "";
  if (!content || content.length > 12_000) {
    throw new ApiError(502, "EMPTY_UPSTREAM_RESPONSE", "学伴未返回完整内容，请重新发送。");
  }

  const usage = data.usage &&
    Object.fromEntries(Object.entries(data.usage).filter(([, value]) => typeof value === "number"));
  return { content, ...(usage ? { usage } : {}) };
}
