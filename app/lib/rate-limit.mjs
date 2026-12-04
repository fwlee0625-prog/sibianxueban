import { ApiError } from "./api-error.mjs";

export async function checkUsage(db, owner, now = new Date()) {
  const iso = now.toISOString();
  const windows = [
    ["minute", iso.slice(0, 16)],
    ["day", iso.slice(0, 10)],
  ];
  const results = await db.batch(
    windows.map(([type, start]) =>
      db
        .prepare(
          `INSERT INTO chat_usage (owner_id,window_type,window_start,count) VALUES (?,?,?,1) ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`,
        )
        .bind(owner, type, start),
    ),
  );
  if (Number(results[0].results?.[0]?.count) > 20)
    throw new ApiError(429, "MINUTE_LIMIT", "本分钟互动次数较多，请稍等片刻再继续。");
  if (Number(results[1].results?.[0]?.count) > 300)
    throw new ApiError(429, "DAILY_LIMIT", "今日已达到 300 次互动上限，请明天继续。");
}

export async function rateLimit(
  db,
  owner,
  minuteLimit,
  dayLimit,
  now = new Date(),
  message = "请求较多，请稍后再试。",
) {
  const value = now.toISOString();
  const windows = [
    ["minute", value.slice(0, 16)],
    ["day", value.slice(0, 10)],
  ];
  const results = await db.batch(
    windows.map(([kind, start]) =>
      db
        .prepare(
          `INSERT INTO chat_usage (owner_id,window_type,window_start,count) VALUES (?,?,?,1) ON CONFLICT(owner_id,window_type) DO UPDATE SET window_start=excluded.window_start,count=CASE WHEN chat_usage.window_start=excluded.window_start THEN chat_usage.count+1 ELSE 1 END RETURNING count`,
        )
        .bind(owner, kind, start),
    ),
  );
  const count = (i) => Number(results[i].results?.[0]?.count || 0);
  if (count(0) > minuteLimit || count(1) > dayLimit) throw new ApiError(429, "RATE_LIMIT", message);
}
