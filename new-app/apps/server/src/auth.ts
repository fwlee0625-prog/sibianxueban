import { createHmac, createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { Request, Response, RequestHandler } from "express";
import { env } from "./config/env.js";
import { AppError } from "./errors.js";
import { findAccountById, type AccountRole, type AccountRow } from "./repositories/account-repository.js";

const VISITOR_COOKIE = "sibian_visitor";
const ACCOUNT_COOKIE = "sibian_account";
const signature = (value: string) => createHmac("sha256", env.SESSION_SECRET).update(value).digest("hex");
const safeEqual = (left: string, right: string) => {
  const a = Buffer.from(left), b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};
function cookieValue(req: Request, name: string): string {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) { try { return decodeURIComponent(rest.join("=")); } catch { return ""; } }
  }
  return "";
}
function verifyToken(value: string, kind: "visitor" | "account"): string | null {
  const [prefix, id, expiresText, mac, extra] = value.split(".");
  if (extra !== undefined || prefix !== kind || !id || !expiresText || !mac) return null;
  if (!/^[a-f0-9-]{36}$/.test(id) || !/^\d{10}$/.test(expiresText)) return null;
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires <= Math.floor(Date.now() / 1000)) return null;
  if (!safeEqual(mac, signature(`${prefix}.${id}.${expiresText}`))) return null;
  return id;
}
function setSignedCookie(res: Response, req: Request, kind: "visitor" | "account", id: string, ttl: number) {
  const expires = String(Math.floor(Date.now() / 1000) + ttl);
  const payload = `${kind}.${id}.${expires}`;
  res.cookie(kind === "visitor" ? VISITOR_COOKIE : ACCOUNT_COOKIE, `${payload}.${signature(payload)}`, {
    httpOnly: true, sameSite: "lax", secure: req.secure || env.NODE_ENV === "production", path: "/", maxAge: ttl * 1000,
  });
}
function clearCookie(res: Response, name: string) {
  res.clearCookie(name, { httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production", path: "/" });
}

/** 旧版匿名访客会话，仅用于兼容旧库迁移来的数据，不再用于新登录。 */
export function getVisitorOwner(req: Request, res: Response): string {
  const existing = verifyToken(cookieValue(req, VISITOR_COOKIE), "visitor");
  if (existing) return `visitor:${existing}`;
  const id = randomUUID();
  setSignedCookie(res, req, "visitor", id, 60 * 60 * 24 * 90);
  return `visitor:${id}`;
}

export const STUDENT_SESSION_TTL = 60 * 60 * 24 * 30;
export const TEACHER_SESSION_TTL = 60 * 60 * 8;

export function startAccountSession(req: Request, res: Response, account: AccountRow) {
  const ttl = account.role === "teacher" ? TEACHER_SESSION_TTL : STUDENT_SESSION_TTL;
  setSignedCookie(res, req, "account", account.id, ttl);
}

export function endAccountSession(res: Response) {
  clearCookie(res, ACCOUNT_COOKIE);
}

/** 读取当前登录账号；会话失效、账号被驳回或角色不符时返回 null。 */
export function currentAccount(req: Request): AccountRow | null {
  const id = verifyToken(cookieValue(req, ACCOUNT_COOKIE), "account");
  if (!id) return null;
  const row = findAccountById(id);
  if (!row || row.status !== "approved") return null;
  return row;
}

export function isTeacher(req: Request): boolean {
  return currentAccount(req)?.role === "teacher";
}

function requireRole(role: AccountRole, message: string): RequestHandler {
  return (req, res, next) => {
    const account = currentAccount(req);
    if (!account) return next(new AppError(401, "AUTH_REQUIRED", message));
    if (account.role !== role) {
      return next(new AppError(403, "FORBIDDEN_ROLE", role === "teacher" ? "当前账号没有教师管理权限。" : "当前账号没有学生端权限。"));
    }
    if (role === "student" && !account.student_code) {
      return next(new AppError(403, "STUDENT_CODE_MISSING", "账号尚未分配学习编号，请联系教师。"));
    }
    res.locals.account = account;
    next();
  };
}

export const requireStudent = requireRole("student", "请先登录学生账号。");
export const requireTeacher = requireRole("teacher", "请先登录教师账号。");

/** 学生端数据归属：账号维度的稳定 owner，跨设备登录后仍能读到自己的记录。 */
export function studentOwner(res: Response): string {
  const account = res.locals.account as AccountRow | undefined;
  if (!account) throw new AppError(401, "AUTH_REQUIRED", "请先登录学生账号。");
  return `account:${account.id}`;
}

export function studentCode(res: Response): string {
  const account = res.locals.account as AccountRow | undefined;
  if (!account?.student_code) throw new AppError(403, "STUDENT_CODE_MISSING", "账号尚未分配学习编号，请联系教师。");
  return account.student_code;
}

export function teacherUsername(res: Response): string {
  const account = res.locals.account as AccountRow | undefined;
  return account?.username ?? "teacher";
}

export const originGuard: RequestHandler = (req, _res, next) => {
  const origin = req.get("origin");
  if (origin) {
    let allowed = false;
    try {
      const parsed = new URL(origin);
      allowed = parsed.origin === env.APP_ORIGIN || parsed.host === req.get("host");
    } catch { allowed = false; }
    if (!allowed) return next(new AppError(403, "INVALID_ORIGIN", "请求来源不正确，请从本网站重新操作。"));
  }
  next();
};
export function learnerIdFor(sourceOwner: string, studentCode: string): string {
  return createHash("sha256").update(`learner:${sourceOwner}:${studentCode}`).digest("hex").slice(0, 24);
}
