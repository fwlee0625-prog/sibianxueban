import { Router } from "express";
import { currentAccount, endAccountSession, startAccountSession } from "../auth.js";
import { AppError } from "../errors.js";
import { toPublicAccount } from "../repositories/account-repository.js";
import { authenticate, registerStudent, teacherConfigured } from "../services/account-service.js";
import { checkAuthRateLimit } from "../services/auth-rate-limit.js";
import { bodyOf, wrap } from "./shared.js";

const router = Router();

/** 当前登录账号；未登录时返回 null，前端据此决定是否跳转登录页。 */
router.get("/auth/me", wrap(async (req, res) => {
  const account = currentAccount(req);
  res.setHeader("Cache-Control", "no-store");
  res.json({ account: account ? toPublicAccount(account) : null, teacherConfigured: teacherConfigured() });
}));

/** 学生注册：创建账号并建立登录会话。 */
router.post("/auth/register", wrap(async (req, res) => {
  checkAuthRateLimit(req, "register");
  const body = bodyOf(req);
  const account = registerStudent(body.username, body.password);
  startAccountSession(req, res, account);
  res.status(201).json({ account: toPublicAccount(account) });
}));

router.post("/auth/login", wrap(async (req, res) => {
  checkAuthRateLimit(req, "login");
  const body = bodyOf(req);
  const role = body.role === "teacher" ? "teacher" : body.role === "student" ? "student" : null;
  if (!role) throw new AppError(400, "INVALID_ROLE", "请选择学生登录或教师登录。");
  const account = authenticate(body.username, body.password, role);
  startAccountSession(req, res, account);
  res.json({ account: toPublicAccount(account) });
}));

router.post("/auth/logout", wrap(async (_req, res) => {
  endAccountSession(res);
  res.json({ ok: true });
}));

export default router;
