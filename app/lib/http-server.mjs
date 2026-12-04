import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { isIP } from "node:net";
import { extname, resolve, sep } from "node:path";

const loopback = (address) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address);
const mime = {
  ".mjs": "text/javascript; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};
function respond(res, code, body) {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify({ error: body }));
}
function originFor(req, { host, port, publicOrigin, localTeacherOnly }) {
  const remote = req.socket.remoteAddress || "",
    trusted = process.env.TRUST_PROXY === "true" && loopback(remote);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  const realIp =
    trusted && typeof req.headers["x-real-ip"] === "string" && isIP(req.headers["x-real-ip"])
      ? req.headers["x-real-ip"]
      : remote;
  headers.set("cf-connecting-ip", realIp);
  const forwarded = trusted ? req.headers["x-forwarded-proto"] : undefined;
  const protocol = forwarded === "https" ? "https" : "http";
  const rawHost = req.headers.host || `${host}:${port}`;
  const parsed = new URL(`${protocol}://${rawHost}`);
  if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash)
    throw Error("Invalid host");
  if (
    localTeacherOnly &&
    parsed.hostname !== "localhost" &&
    !isIP(parsed.hostname.replace(/^\[|\]$/g, ""))
  )
    throw Error("Unexpected desktop host");
  if (publicOrigin && new URL(publicOrigin).host !== parsed.host) throw Error("Unexpected host");
  headers.delete("x-forwarded-host");
  headers.delete("x-forwarded-for");
  headers.delete("x-real-ip");
  headers.delete("x-forwarded-proto");
  return { headers, origin: publicOrigin || parsed.origin };
}
async function sendResponse(res, response, head = false) {
  res.statusCode = response.status;
  for (const [key, value] of response.headers) {
    if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
  }
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("Set-Cookie", cookies);
  if (head) {
    res.end();
    return;
  }
  res.end(Buffer.from(await response.arrayBuffer()));
}
async function handle(req, res, options) {
  const { handlers, localTeacherOnly, root } = options;
  let requestOrigin;
  try {
    requestOrigin = originFor(req, options);
  } catch {
    respond(res, 400, "请求地址不正确。");
    return;
  }
  let url;
  try {
    url = new URL(req.url || "/", requestOrigin.origin);
  } catch {
    respond(res, 400, "请求地址不正确。");
    return;
  }
  const method = req.method || "GET";
  if (
    localTeacherOnly &&
    (["/api/auth/login", "/api/auth/logout"].includes(url.pathname) ||
      url.pathname.startsWith("/api/teacher/")) &&
    !loopback(req.socket.remoteAddress || "")
  ) {
    respond(res, 403, "教师管理请在运行此软件的教师电脑上打开。");
    return;
  }
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    const route = handlers[url.pathname],
      handler = route?.[method];
    if (!handler) {
      if (route) {
        res.setHeader("Allow", Object.keys(route).join(", "));
        respond(res, 405, "不支持此请求方法。");
      } else respond(res, 404, "接口不存在。");
      return;
    }
    const declared = Number(req.headers["content-length"] || 0);
    if (!Number.isFinite(declared) || declared > 1048576) {
      respond(res, 413, "本次提交内容过长。");
      req.resume();
      return;
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > 1048576) {
        respond(res, 413, "本次提交内容过长。");
        req.resume();
        return;
      }
      chunks.push(bytes);
    }
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const request = new Request(new URL(url.pathname + url.search, requestOrigin.origin), {
      method,
      headers: requestOrigin.headers,
      ...(method !== "GET" && method !== "HEAD" && body ? { body } : {}),
    });
    let response = await handler(request);
    if (localTeacherOnly && url.pathname === "/api/status" && response.ok) {
      const statusBody = await response.json();
      response = new Response(
        JSON.stringify({
          ...statusBody,
          teacherAvailable: loopback(req.socket.remoteAddress || ""),
        }),
        { status: response.status, headers: response.headers },
      );
    }
    await sendResponse(res, response);
    return;
  }
  if (method !== "GET" && method !== "HEAD") {
    respond(res, 405, "不支持此请求方法。");
    return;
  }
  let decoded;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    respond(res, 400, "请求地址不正确。");
    return;
  }
  const candidate = resolve(root, "." + decoded);
  if (candidate !== root && !candidate.startsWith(root + sep)) {
    respond(res, 404, "文件不存在。");
    return;
  }
  let file = candidate;
  try {
    const info = await stat(file);
    if (!info.isFile()) file = resolve(root, "index.html");
  } catch {
    if (extname(decoded)) {
      respond(res, 404, "文件不存在。");
      return;
    }
    file = resolve(root, "index.html");
  }
  const content = await readFile(file);
  res.writeHead(200, {
    "Content-Type": mime[extname(file)] || "application/octet-stream",
    "Content-Length": content.length,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    "Cache-Control": extname(file) === ".html" ? "no-cache" : "public, max-age=3600",
  });
  res.end(method === "HEAD" ? undefined : content);
}

export function createHttpServer(options) {
  const server = createServer((req, res) => {
    void handle(req, res, options).catch(() => {
      if (!res.headersSent) respond(res, 500, "服务暂时不可用，请稍后重试。");
      else res.end();
    });
  });
  server.requestTimeout = 60_000;
  server.headersTimeout = 15_000;
  return server;
}
