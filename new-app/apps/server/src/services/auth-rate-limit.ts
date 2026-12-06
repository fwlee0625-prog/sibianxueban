import { createHash } from "node:crypto";
import type { Request } from "express";
import { db } from "../database/client.js";
import { env } from "../config/env.js";
import { AppError } from "../errors.js";

/**
 * 基于 IP 的登录/注册限流，复用 chat_usage 表保存分钟与天级计数。
 * 计数只在窗口内累加，窗口切换时自动归零。
 */
export function checkAuthRateLimit(req: Request, scope: string) {
  const identity = req.socket.remoteAddress ?? "unknown";
  const key = `${scope}:${createHash("sha256").update(identity).digest("hex").slice(0, 24)}`;
  const stamp = new Date().toISOString();
  const minute = stamp.slice(0, 16);
  const day = stamp.slice(0, 10);
  const counts = db.transaction(() => {
    const m = db.prepare(`INSERT INTO chat_usage(owner_id,window_type,window_start,count) VALUES(?,'minute',?,1)
      ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`).get(key, minute) as { count: number };
    const d = db.prepare(`INSERT INTO chat_usage(owner_id,window_type,window_start,count) VALUES(?,'day',?,1)
      ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`).get(key, day) as { count: number };
    return { minute: m.count, day: d.count };
  })();
  if (counts.minute > env.AUTH_RATE_LIMIT_PER_MINUTE || counts.day > env.AUTH_RATE_LIMIT_PER_DAY) {
    throw new AppError(429, "AUTH_RATE_LIMIT", "登录或注册尝试过于频繁，请稍后再试。");
  }
}
