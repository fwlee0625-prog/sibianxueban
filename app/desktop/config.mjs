import { randomBytes, pbkdf2Sync } from "node:crypto";
import { readFile, writeFile, unlink, rename } from "node:fs/promises";

export async function readDesktopConfig(configPath) {
  try {
    const text = await readFile(configPath, "utf8"),
      values = {};
    for (const line of text.split(/\r?\n/)) {
      const i = line.indexOf("=");
      if (i > 0) values[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    if (
      !values.SB_SESSION_SECRET ||
      values.SB_SESSION_SECRET.length < 32 ||
      !values.TEACHER_PASSWORD_HASH ||
      !values.TEACHER_PASSWORD_SALT
    )
      throw Error("本机设置不完整，请先安全备份 settings 文件夹后重新配置。");
    return values;
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}
export async function writeDesktopConfig(configPath, input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("配置格式不正确。");
  const current = await readDesktopConfig(configPath);
  if (typeof input.apiKey !== "string") throw Error("API 密钥格式不正确。");
  if (typeof input.model !== "string") throw Error("模型名称格式不正确。");
  const apiKey = input.apiKey.trim(),
    model = (input.model || "deepseek-flash").trim();
  if (apiKey && !/^[A-Za-z0-9_.-]{1,300}$/.test(apiKey))
    throw Error("API 密钥格式不正确。");
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(model))
    throw Error("模型名称格式不正确。");
  if (!["local", "lan"].includes(input.mode)) throw Error("请选择使用方式。");
  const salt =
    current?.TEACHER_PASSWORD_SALT || randomBytes(24).toString("hex");
  const values = {
    HOST: input.mode === "lan" ? "0.0.0.0" : "127.0.0.1",
    PORT: "3000",
    DATA_DIR: "./data",
    TRUST_PROXY: "false",
    DESKTOP_MODE: input.mode,
    DEEPSEEK_API_KEY: apiKey || current?.DEEPSEEK_API_KEY || "",
    DEEPSEEK_MODEL: model,
    SB_SESSION_SECRET:
      current?.SB_SESSION_SECRET || randomBytes(48).toString("hex"),
    TEACHER_USERNAME: current?.TEACHER_USERNAME || "123",
    TEACHER_PASSWORD_HASH:
      current?.TEACHER_PASSWORD_HASH ||
      pbkdf2Sync("123456", salt, 100000, 32, "sha256").toString("hex"),
    TEACHER_PASSWORD_SALT: salt,
  };
  const temporary = configPath + "." + randomBytes(8).toString("hex") + ".tmp";
  await writeFile(
    temporary,
    Object.entries(values)
      .map(([k, v]) => `${k}=${v}`)
      .join("\n") + "\n",
    { mode: 0o600, flag: "wx" },
  );
  try {
    await rename(temporary, configPath);
  } catch (e) {
    await unlink(temporary).catch(() => {});
    throw e;
  }
  return values;
}
