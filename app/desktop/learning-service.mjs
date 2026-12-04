import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { join } from "node:path";

function urlsFor(port, mode) {
  const urls = [`http://127.0.0.1:${port}/`];
  if (mode === "lan") {
    try {
      for (const interfaces of Object.values(networkInterfaces()))
        for (const entry of interfaces || []) {
          if (
            entry.family === "IPv4" &&
            !entry.internal &&
            !entry.address.startsWith("169.254.")
          )
            urls.push(`http://${entry.address}:${port}/`);
        }
    } catch {
      console.log(
        "未能自动读取局域网地址，请联系机房管理员查找教师机 IPv4 地址。",
      );
    }
  }
  return [...new Set(urls)];
}
export function createLearningService({
  root,
  appDirectory,
  dataDirectory,
  writeLog,
  isClosing,
}) {
  let child = null;
  let appUrl = null;
  async function stopApp() {
    const running = child;
    child = null;
    appUrl = null;
    if (!running || running.exitCode !== null) return;
    await new Promise((resolveStop) => {
      const timer = setTimeout(() => {
        running.kill();
        resolveStop();
      }, 10000);
      timer.unref();
      running.once("exit", () => {
        clearTimeout(timer);
        resolveStop();
      });
      try {
        if (running.connected) running.send({ type: "sibian-shutdown" });
        else running.kill();
      } catch {
        running.kill();
      }
    });
  }
  async function startApp(values) {
    await stopApp();
    const mode =
      values.DESKTOP_MODE === "lan" || values.HOST === "0.0.0.0"
        ? "lan"
        : "local";
    let lastError;
    for (let port = 3000; port <= 3010; port++) {
      const candidate = spawn(
        process.execPath,
        [join(appDirectory, "server.mjs")],
        {
          cwd: root,
          windowsHide: true,
          env: {
            ...process.env,
            ...values,
            HOST: mode === "lan" ? "0.0.0.0" : "127.0.0.1",
            PORT: String(port),
            DATA_DIR: dataDirectory,
            TRUST_PROXY: "false",
            PUBLIC_ORIGIN: "",
            SIBIAN_LOCAL_TEACHER_ONLY: "true",
          },
          stdio: ["ignore", "pipe", "pipe", "ipc"],
        },
      );
      child = candidate;
      let stderr = "";
      candidate.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
        if (stderr.length > 20000) stderr = stderr.slice(-20000);
      });
      const result = await new Promise((resolveStart) => {
        let pending = "",
          settled = false;
        const finish = (value) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolveStart(value);
        };
        const timer = setTimeout(() => finish({ error: "启动超时。" }), 15000);
        candidate.once("error", (error) => finish({ error: error.message }));
        candidate.once("exit", () =>
          finish({ error: stderr || "程序未能启动。" }),
        );
        candidate.stdout.on("data", (chunk) => {
          const text = chunk.toString();
          writeLog(text);
          pending += text;
          const lines = pending.split("\n");
          pending = lines.pop() || "";
          for (const line of lines) {
            try {
              const event = JSON.parse(line);
              if (event.ready && event.port === port) finish({ ready: true });
            } catch {}
          }
        });
      });
      if (result.ready) {
        appUrl = `http://127.0.0.1:${port}/`;
        candidate.stderr.on("data", (chunk) => writeLog(chunk));
        candidate.once("exit", () => {
          if (child === candidate && !isClosing()) {
            child = null;
            appUrl = null;
            console.error("学习服务已停止，请关闭此窗口后重新启动。");
          }
        });
        const urls = urlsFor(port, mode);
        await writeFile(
          join(root, "访问地址.txt"),
          [
            "思辨学伴访问地址",
            ...urls,
            "",
            ...(mode === "lan" && urls.length === 1
              ? [
                  `未能自动读取局域网地址。请联系机房管理员查找教师机 IPv4 地址；学生地址格式：http://教师机IPv4地址:${port}/`,
                ]
              : []),
            "本机地址仅这台电脑可用。局域网地址供同一网络的学生电脑访问。",
            "教师电脑需保持软件运行，AI 对话需要联网。",
          ].join("\r\n"),
          { mode: 0o600 },
        );
        console.log("思辨学伴已启动：" + appUrl);
        if (mode === "lan")
          for (const url of urls.slice(1))
            console.log("课堂局域网地址：" + url);
        console.log("使用期间请保持此窗口打开。另开终端运行 npm stop 可停止服务。");
        return urls;
      }
      lastError = result.error;
      await stopApp();
      if (!lastError.includes("EADDRINUSE")) break;
    }
    throw Error(
      lastError?.includes("EADDRINUSE")
        ? "3000 至 3010 端口已被占用，请关闭占用程序后重试。"
        : "学习服务启动失败，请查看 logs 文件夹。",
    );
  }
  return {
    start: startApp,
    stop: stopApp,
    get url() {
      return appUrl;
    },
  };
}
