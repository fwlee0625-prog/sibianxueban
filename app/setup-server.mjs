#!/usr/bin/env node
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile, unlink, open } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createLearningService } from "./desktop/learning-service.mjs";
import { readDesktopConfig, writeDesktopConfig } from "./desktop/config.mjs";
import { renderSetupPage } from "./desktop/setup-page.mjs";

process.umask(0o077);
const appDirectory = dirname(fileURLToPath(import.meta.url));
const root = resolve(appDirectory, "..");
const settings = join(root, "settings"),
  dataDirectory = join(root, "data"),
  logs = join(root, "logs");
const configPath = join(settings, ".env"),
  statePath = join(settings, "desktop-state.json"),
  lockPath = join(settings, "desktop.lock");
const identity = createHash("sha256").update(root).digest("hex");
const noOpen = process.env.SIBIAN_NO_OPEN === "1";
const command = process.argv[2] || "start";
if (!["start", "--lan", "--stop", "--configure"].includes(command)) {
  console.error("不支持此启动参数。");
  process.exit(1);
}
const equal = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  /^[a-f0-9]{64}$/.test(a) &&
  a.length === b.length &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
let control,
  controlOrigin,
  controlToken,
  setupToken,
  setupUrl,
  closing = false,
  lockOwned = false,
  logStream,
  configuring = false;
const learningService = createLearningService({
  root,
  appDirectory,
  dataDirectory,
  writeLog: (chunk) => logStream?.write(chunk),
  isClosing: () => closing,
});

function launchBrowser(url) {
  if (noOpen || !url) return;
  const executable =
    process.platform === "win32"
      ? "cmd.exe"
      : process.platform === "darwin"
        ? "open"
        : "xdg-open";
  const args =
    process.platform === "win32"
      ? ["/d", "/c", "start", '""', `"${url}"`]
      : [url];
  const opener = spawn(executable, args, {
    stdio: "ignore",
    windowsHide: true,
    windowsVerbatimArguments: process.platform === "win32",
  });
  opener.on("error", () => console.log("请在浏览器中打开：" + url));
  opener.once("exit", (code) => {
    if (code) console.log("请在浏览器中打开：" + url);
  });
  opener.unref();
}
async function readState() {
  try {
    return JSON.parse(await readFile(statePath, "utf8"));
  } catch {
    return null;
  }
}
async function requestExisting(path, method = "GET") {
  const s = await readState();
  if (
    !s ||
    s.identity !== identity ||
    !Number.isInteger(s.port) ||
    s.port < 1 ||
    s.port > 65535 ||
    !/^[a-f0-9]{64}$/.test(s.token || "")
  )
    return null;
  try {
    const response = await fetch(`http://127.0.0.1:${s.port}${path}`, {
      method,
      headers: { "X-Sibian-Control": s.token },
      signal: AbortSignal.timeout(2000),
    });
    const value = await response.json();
    return response.ok && value.identity === identity ? value : null;
  } catch {
    return null;
  }
}
function json(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(value));
}
async function readJson(req) {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    throw Error("请求格式不正确。");
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 5000) throw Error("配置内容过长。");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function openSetup() {
  setupToken = randomBytes(32).toString("hex");
  setupUrl = controlOrigin + "/#" + setupToken;
  console.log("本机配置页面：" + setupUrl);
  return setupUrl;
}
async function saveState() {
  await writeFile(
    statePath,
    JSON.stringify({
      identity,
      pid: process.pid,
      port: control.address().port,
      token: controlToken,
    }),
    { mode: 0o600 },
  );
}
async function shutdown() {
  if (closing) return;
  closing = true;
  await learningService.stop();
  control?.close();
  logStream?.end();
  if (lockOwned) {
    await unlink(statePath).catch(() => {});
    await unlink(lockPath).catch(() => {});
  }
  process.exit(0);
}
async function handle(req, res) {
  if (
    req.socket.remoteAddress !== "127.0.0.1" ||
    req.headers.host !== new URL(controlOrigin).host
  ) {
    json(res, 403, { error: "仅允许从本机配置页面访问。" });
    return;
  }
  if (req.headers.origin && req.headers.origin !== controlOrigin) {
    json(res, 403, { error: "请求来源不正确。" });
    return;
  }
  const url = new URL(req.url, controlOrigin);
  if (url.pathname.startsWith("/__desktop/")) {
    if (!equal(req.headers["x-sibian-control"], controlToken)) {
      json(res, 403, { error: "本机控制验证失败。" });
      return;
    }
    if (url.pathname === "/__desktop/ping" && req.method === "GET") {
      json(res, 200, { identity, appUrl: learningService.url, setupUrl });
      return;
    }
    if (url.pathname === "/__desktop/stop" && req.method === "POST") {
      json(res, 200, { identity, ok: true });
      setTimeout(() => void shutdown(), 50);
      return;
    }
    if (url.pathname === "/__desktop/configure" && req.method === "POST") {
      const url = await openSetup();
      json(res, 200, { identity, setupUrl: url });
      return;
    }
    json(res, 404, { error: "接口不存在。" });
    return;
  }
  if (url.pathname === "/" && req.method === "GET") {
    const { html, nonce } = await renderSetupPage();
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    });
    res.end(html);
    return;
  }
  if (url.pathname === "/api/config") {
    if (!setupToken || !equal(req.headers["x-sibian-setup"], setupToken)) {
      json(res, 403, { error: "配置页面已失效，请运行 npm run configure 重新打开。" });
      return;
    }
    if (req.method === "GET") {
      const current = await readDesktopConfig(configPath);
      json(res, 200, {
        hasKey: Boolean(current?.DEEPSEEK_API_KEY),
        model: current?.DEEPSEEK_MODEL || "deepseek-flash",
        mode: current?.DESKTOP_MODE === "lan" ? "lan" : "local",
      });
      return;
    }
    if (req.method === "POST") {
      if (configuring) {
        json(res, 409, { error: "配置正在保存，请稍候。" });
        return;
      }
      configuring = true;
      try {
        const input = await readJson(req);
        const values = await writeDesktopConfig(configPath, input);
        const urls = await learningService.start(values);
        setupToken = null;
        setupUrl = null;
        json(res, 200, { ok: true, url: learningService.url, urls });
      } catch (e) {
        json(res, 400, {
          error:
            e instanceof SyntaxError
              ? "配置格式不正确。"
              : e.message || "配置失败。",
        });
      } finally {
        configuring = false;
      }
      return;
    }
  }
  json(res, 404, { error: "页面不存在。" });
}

async function acquireLock() {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const file = await open(lockPath, "wx", 0o600);
      await file.writeFile(JSON.stringify({ pid: process.pid, identity }));
      await file.close();
      lockOwned = true;
      return true;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      const running = await requestExisting("/__desktop/ping");
      if (running) {
        launchBrowser(running.appUrl || running.setupUrl);
        console.log("思辨学伴已经运行，已打开现有页面。");
        return false;
      }
      let lock;
      try {
        lock = JSON.parse(await readFile(lockPath, "utf8"));
      } catch {}
      if (lock?.pid) {
        let alive = true;
        try {
          process.kill(lock.pid, 0);
        } catch (error) {
          if (error.code === "ESRCH") alive = false;
        }
        if (!alive) {
          await unlink(lockPath).catch(() => {});
          continue;
        }
      }
      await new Promise((resolveWait) => setTimeout(resolveWait, 250));
    }
  }
  throw Error(
    "软件正在启动或已有本机窗口运行。请稍后重试；若上次异常退出，请确认相关窗口关闭后再重新启动。",
  );
}
async function main() {
  await mkdir(settings, { recursive: true, mode: 0o700 });
  if (command === "--stop") {
    const result = await requestExisting("/__desktop/stop", "POST");
    if (!result) {
      console.log("本文件夹中的思辨学伴未在运行。");
      return;
    }
    for (let i = 0; i < 50; i++) {
      if (!(await requestExisting("/__desktop/ping"))) {
        console.log("已停止思辨学伴。");
        return;
      }
      await new Promise((resolveWait) => setTimeout(resolveWait, 250));
    }
    throw Error("停止服务仍在进行，请保留启动窗口并稍后再检查。");
  }
  if (command === "--configure") {
    const existing = await requestExisting("/__desktop/configure", "POST");
    if (existing) {
      launchBrowser(existing.setupUrl);
      console.log("已打开本机设置页面。");
      return;
    }
  }
  if (!(await acquireLock())) return;
  await mkdir(dataDirectory, { recursive: true, mode: 0o700 });
  await mkdir(logs, { recursive: true, mode: 0o700 });
  logStream = createWriteStream(join(logs, "desktop.log"), {
    flags: "a",
    mode: 0o600,
  });
  controlToken = randomBytes(32).toString("hex");
  control = createServer((req, res) => {
    void handle(req, res).catch(() =>
      json(res, 500, { error: "本机设置服务暂时不可用，请重新启动。" }),
    );
  });
  control.requestTimeout = 10000;
  control.headersTimeout = 5000;
  await new Promise((accept, reject) => {
    control.once("error", reject);
    control.listen(0, "127.0.0.1", accept);
  });
  controlOrigin = `http://127.0.0.1:${control.address().port}`;
  await saveState();
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
  const current = await readDesktopConfig(configPath);
  if (!current || command === "--configure") {
    launchBrowser(await openSetup());
    return;
  }
  await learningService.start(
    command === "--lan"
      ? { ...current, HOST: "0.0.0.0", PORT: "3000", DESKTOP_MODE: "lan" }
      : current,
  );
  launchBrowser(learningService.url);
}
main().catch(async (e) => {
  console.error(e.message || "启动失败。");
  await learningService.stop();
  control?.close();
  logStream?.end();
  if (lockOwned) {
    await unlink(statePath).catch(() => {});
    await unlink(lockPath).catch(() => {});
  }
  process.exitCode = 1;
});
