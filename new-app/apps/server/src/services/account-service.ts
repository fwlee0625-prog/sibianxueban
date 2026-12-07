import { pbkdf2Sync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../errors.js";
import {
  findAccountById,
  findAccountByUsername,
  insertAccount,
  listAccounts,
  toPublicAccount,
  updateAccountPassword,
  upsertConfiguredTeacher,
  type AccountRole,
  type AccountRow,
  type PublicAccount,
} from "../repositories/account-repository.js";

const ITERATIONS = 210_000;
const KEY_LENGTH = 32;
const DIGEST = "sha256";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

function hashPassword(password: string, salt: string): string {
  return pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, DIGEST).toString("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** 学习编号直接由登录账号大写得到，因此账号字符集必须落在合法学习编号范围内。 */
export function studentCodeFor(username: string): string {
  return username.toUpperCase();
}

export function validateCredentials(username: unknown, password: unknown): { username: string; password: string } {
  if (typeof username !== "string" || typeof password !== "string") {
    throw new AppError(400, "INVALID_CREDENTIALS", "请输入账号和密码。");
  }
  const normalized = username.trim();
  if (!/^(?:[0-9]{1,2}|[A-Za-z0-9_-]{3,20})$/.test(normalized)) {
    throw new AppError(400, "INVALID_USERNAME", "请输入座位号，例如 07。也可填写 3–20 位字母、数字、下划线或连字符。");
  }
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    throw new AppError(400, "INVALID_PASSWORD", `密码长度需在${PASSWORD_MIN}–${PASSWORD_MAX}位之间。`);
  }
  return { username: normalized, password };
}

/** 学生自助注册：账号创建后立即启用。 */
export function registerStudent(username: unknown, password: unknown): AccountRow {
  const credentials = validateCredentials(username, password);
  const salt = randomBytes(16).toString("hex");
  return insertAccount({
    username: credentials.username,
    displayName: credentials.username,
    role: "student",
    status: "approved",
    passwordHash: hashPassword(credentials.password, salt),
    passwordSalt: salt,
    studentCode: studentCodeFor(credentials.username),
  });
}

/** 校验账号密码、角色和启用状态。 */
export function authenticate(username: unknown, password: unknown, expectedRole: AccountRole): AccountRow {
  if (typeof username !== "string" || typeof password !== "string" || username.length > 100 || password.length > PASSWORD_MAX) {
    throw new AppError(400, "INVALID_CREDENTIALS", "请输入账号和密码。");
  }
  const row = findAccountByUsername(username.trim());
  if (!row || !safeEqual(hashPassword(password, row.password_salt), row.password_hash)) {
    throw new AppError(401, "INVALID_CREDENTIALS", "账号或密码不正确。");
  }
  if (row.role !== expectedRole) {
    throw new AppError(403, "ROLE_MISMATCH", expectedRole === "teacher" ? "这个账号不是教师账号，请切换到学生登录。" : "这个账号不是学生账号，请切换到教师登录。");
  }
  if (row.status !== "approved") {
    throw new AppError(403, "ACCOUNT_INACTIVE", "这个账号尚未启用，请联系教师。");
  }
  return row;
}

export function listStudentAccounts(options: { page: number; limit: number }) {
  return listAccounts(options);
}

/** 教师重置密码后生成的一次性初始密码：去掉易混字符，长度固定 10 位。 */
const INITIAL_PASSWORD_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function generateInitialPassword(length = 10): string {
  const chars: string[] = [];
  for (let index = 0; index < length; index += 1) {
    chars.push(INITIAL_PASSWORD_ALPHABET[randomInt(INITIAL_PASSWORD_ALPHABET.length)] ?? "k");
  }
  if (!chars.some(char => /\d/.test(char))) chars[0] = "7";
  if (!chars.some(char => /[A-Za-z]/.test(char))) chars[1] = "k";
  return chars.join("");
}

export type StudentPasswordReset = { account: PublicAccount; password: string };

/**
 * 教师重置学生密码：生成一次性初始密码并覆盖旧密码哈希。
 * 明文只在本函数的返回值中出现一次，服务端不保存明文，也不写日志。
 */
export function resetStudentPassword(id: unknown, reviewer: string): StudentPasswordReset {
  if (typeof id !== "string" || !id.trim()) throw new AppError(400, "INVALID_ACCOUNT_ID", "账号编号不正确。");
  const account = findAccountById(id.trim());
  if (!account || account.role !== "student") throw new AppError(404, "ACCOUNT_NOT_FOUND", "没有找到这个学生账号。");
  const password = generateInitialPassword();
  const salt = randomBytes(16).toString("hex");
  const updated = updateAccountPassword(account.id, hashPassword(password, salt), salt, reviewer);
  return { account: toPublicAccount(updated), password };
}

/** 启动时把 .env 中配置的管理员账号同步为已启用的教师账号。 */
export function ensureConfiguredTeacher(): void {
  if (!env.TEACHER_USERNAME || !env.TEACHER_PASSWORD_HASH || !env.TEACHER_PASSWORD_SALT) return;
  upsertConfiguredTeacher(env.TEACHER_USERNAME, env.TEACHER_USERNAME, env.TEACHER_PASSWORD_HASH, env.TEACHER_PASSWORD_SALT);
}

export function teacherConfigured(): boolean {
  return Boolean(env.TEACHER_USERNAME && env.TEACHER_PASSWORD_HASH && env.TEACHER_PASSWORD_SALT);
}
