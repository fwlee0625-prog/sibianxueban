import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { existsSync, writeFileSync } from "node:fs";
import { randomBytes, pbkdf2Sync } from "node:crypto";

const target = new URL("../.env", import.meta.url);
if (existsSync(target)) {
  console.error("检测到 new-app/.env 已存在。为避免覆盖现有密钥，初始化已停止。");
  process.exit(1);
}
const terminal = createInterface({ input: stdin, output: stdout });
try {
  const username = (await terminal.question("设置教师账号 [teacher]: ")).trim() || "teacher";
  const password = await terminal.question("设置教师密码（至少10位）: ");
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username) || password.length < 10 || password.length > 200) {
    throw new Error("教师账号需为3–32位字母、数字、点、下划线或连字符，密码必须为10–200位。");
  }
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(password, salt, 210_000, 32, "sha256").toString("hex");
  const sessionSecret = randomBytes(32).toString("hex");
  const lines = [
    "NODE_ENV=development",
    "HOST=127.0.0.1",
    "PORT=8787",
    "APP_ORIGIN=http://localhost:5173",
    "DATABASE_PATH=./data/sibianxueban.sqlite",
    `SESSION_SECRET=${sessionSecret}`,
    "DEEPSEEK_API_KEY=",
    "DEEPSEEK_MODEL=deepseek-chat",
    `TEACHER_USERNAME=${username}`,
    `TEACHER_PASSWORD_HASH=${hash}`,
    `TEACHER_PASSWORD_SALT=${salt}`,
    "",
  ];
  writeFileSync(target, lines.join("\n"), { flag: "wx", mode: 0o600 });
  console.log("初始化完成：已创建 new-app/.env（权限 600）。");
  console.log("如需启用 AI，请在 .env 中填写 DEEPSEEK_API_KEY。");
} finally {
  terminal.close();
}
