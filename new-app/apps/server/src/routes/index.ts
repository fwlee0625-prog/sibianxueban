import { Router } from "express";
import { currentAccount, originGuard } from "../auth.js";
import { env } from "../config/env.js";
import { teacherConfigured } from "../services/account-service.js";
import { getDeepSeekSettings } from "../services/deepseek-settings-service.js";
import authRoutes from "./auth.js";
import studentRoutes from "./student.js";
import teacherRoutes from "./teacher.js";

const router = Router();
router.use((req, _res, next) => ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) ? originGuard(req, _res, next) : next());

/** 公开状态接口：登录页与运行状态检查都会用到，不要求登录。 */
router.get("/status", (req, res) => {
  const account = currentAccount(req);
  res.setHeader("Cache-Control", "no-store");
  res.json({
    data: {
      name: "思辨学伴",
      version: "2.0.0",
      status: "ok",
      aiConfigured: getDeepSeekSettings().source !== "none",
      model: env.DEEPSEEK_MODEL,
      teacherConfigured: teacherConfigured(),
      authenticated: Boolean(account),
      role: account?.role ?? null,
    },
  });
});

router.use(authRoutes);
router.use(studentRoutes);
router.use(teacherRoutes);

export default router;
