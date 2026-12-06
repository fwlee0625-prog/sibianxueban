import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../errors.js";
import { readSystemSetting, writeSystemSetting } from "../repositories/system-settings-repository.js";
import { deepSeekApiKeySchema } from "../schemas/requests.js";
import type { DeepSeekSettings } from "../../../../packages/api-contracts/index.js";

const settingName = "deepseek_api_key";
const ivLength = 12;
const tagLength = 16;
const encryptionKey = createHmac("sha256", env.SESSION_SECRET)
  .update("sibian:deepseek-api-key:v1")
  .digest();

function fallbackKey() {
  return env.DEEPSEEK_API_KEY?.trim() || undefined;
}

export function getDeepSeekSettings(): DeepSeekSettings {
  const stored = readSystemSetting(settingName);
  if (stored === undefined) return { source: fallbackKey() ? "environment" : "none" };
  return { source: stored === null ? "none" : "teacher" };
}

export function getDeepSeekApiKey(): string | undefined {
  const stored = readSystemSetting(settingName);
  if (stored === undefined) return fallbackKey();
  if (stored === null) return undefined;

  try {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey, stored.subarray(0, ivLength));
    decipher.setAuthTag(stored.subarray(ivLength, ivLength + tagLength));
    return Buffer.concat([decipher.update(stored.subarray(ivLength + tagLength)), decipher.final()]).toString("utf8");
  } catch {
    throw new AppError(503, "API_KEY_UNREADABLE", "学伴密钥暂时无法读取，请联系教师重新保存密钥。");
  }
}

export function saveDeepSeekApiKey(input: unknown): DeepSeekSettings {
  const parsed = deepSeekApiKeySchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_API_KEY", "请输入有效的 DeepSeek API Key，密钥中不能包含空格。");

  const iv = randomBytes(ivLength);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(parsed.data, "utf8"), cipher.final()]);
  writeSystemSetting(settingName, Buffer.concat([iv, cipher.getAuthTag(), encrypted]));
  return { source: "teacher" };
}

export function removeDeepSeekApiKey(): DeepSeekSettings {
  // Retain an explicit disabled setting so removal cannot reactivate an older environment key.
  writeSystemSetting(settingName, null);
  return { source: "none" };
}
