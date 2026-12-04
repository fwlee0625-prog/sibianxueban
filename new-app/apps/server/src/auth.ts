import { createHmac, createHash, randomUUID, pbkdf2Sync, timingSafeEqual } from "node:crypto";
import type { Request, Response, RequestHandler } from "express";
import { env } from "./config/env.js";
import { AppError } from "./errors.js";

const VISITOR_COOKIE = "sibian_visitor";
const TEACHER_COOKIE = "sibian_teacher";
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
function verifyToken(value: string, kind: "visitor" | "teacher"): string | null {
  const [prefix, id, expiresText, mac, extra] = value.split(".");
  if (extra !== undefined || prefix !== kind || !id || !expiresText || !mac) return null;
  if (!/^[a-f0-9-]{36}$/.test(id) || !/^\d{10}$/.test(expiresText)) return null;
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires <= Math.floor(Date.now() / 1000)) return null;
  if (!safeEqual(mac, signature(`${prefix}.${id}.${expiresText}`))) return null;
  return id;
}
function setSignedCookie(res: Response, req: Request, kind: "visitor" | "teacher", id: string, ttl: number) {
  const expires = String(Math.floor(Date.now() / 1000) + ttl);
  const payload = `${kind}.${id}.${expires}`;
  res.cookie(kind === "visitor" ? VISITOR_COOKIE : TEACHER_COOKIE, `${payload}.${signature(payload)}`, {
    httpOnly: true, sameSite: "lax", secure: req.secure || env.NODE_ENV === "production", path: "/", maxAge: ttl * 1000,
  });
}
export function getVisitorOwner(req: Request, res: Response): string {
  const existing = verifyToken(cookieValue(req, VISITOR_COOKIE), "visitor");
  if (existing) return `visitor:${existing}`;
  const id = randomUUID();
  setSignedCookie(res, req, "visitor", id, 60 * 60 * 24 * 90);
  return `visitor:${id}`;
}
export function isTeacher(req: Request): boolean {
  return Boolean(verifyToken(cookieValue(req, TEACHER_COOKIE), "teacher"));
}
export const requireTeacher: RequestHandler = (req, _res, next) => {
  if (!isTeacher(req)) return next(new AppError(401, "TEACHER_AUTH_REQUIRED", "请先登录教师管理。"));
  next();
};
export function loginTeacher(req: Request, res: Response, username: unknown, password: unknown) {
  if (!env.TEACHER_USERNAME || !env.TEACHER_PASSWORD_HASH || !env.TEACHER_PASSWORD_SALT) {
    throw new AppError(503, "TEACHER_NOT_CONFIGURED", "教师账号尚未初始化，请先运行 pnpm setup。");
  }
  if (typeof username !== "string" || typeof password !== "string" || username.length > 100 || password.length > 200) {
    throw new AppError(400, "INVALID_CREDENTIALS", "请输入账号和密码。");
  }
  const digest = pbkdf2Sync(password, env.TEACHER_PASSWORD_SALT, 210_000, 32, "sha256").toString("hex");
  if (!safeEqual(username, env.TEACHER_USERNAME) || !safeEqual(digest, env.TEACHER_PASSWORD_HASH)) {
    throw new AppError(401, "INVALID_CREDENTIALS", "账号或密码不正确。");
  }
  setSignedCookie(res, req, "teacher", randomUUID(), 60 * 60 * 8);
}
export function logoutTeacher(res: Response) {
  res.clearCookie(TEACHER_COOKIE, { httpOnly: true, sameSite: "lax", secure: env.NODE_ENV === "production", path: "/" });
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
