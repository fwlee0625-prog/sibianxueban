import { ApiError } from "./api-error.mjs";
import { scopeFor } from "./visitor-auth.mjs";

const initialized = new WeakMap();
export async function ensureLearningSchema(db) {
  let schemaReady = initialized.get(db);
  if (!schemaReady) {
    schemaReady = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS learner_bindings(viewer_owner TEXT NOT NULL,student_code TEXT NOT NULL,source_owner TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(viewer_owner,student_code))`,
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS learner_recovery(code_hash TEXT PRIMARY KEY,source_owner TEXT NOT NULL,student_code TEXT NOT NULL,expires_at TEXT NOT NULL,used_by TEXT,created_at TEXT NOT NULL)`,
        )
        .run();
    })();
    initialized.set(db, schemaReady);
  }
  try {
    await schemaReady;
  } catch (e) {
    initialized.delete(db);
    throw e;
  }
}
export async function learnerIdFor(sourceOwner, studentCode) {
  return scopeFor("learner:" + sourceOwner + ":" + studentCode);
}
export async function resolveRecordOwner(db, viewerOwner, studentCode) {
  await ensureLearningSchema(db);
  const binding = await db
    .prepare("SELECT source_owner FROM learner_bindings WHERE viewer_owner=? AND student_code=?")
    .bind(viewerOwner, studentCode)
    .first();
  return binding?.source_owner || viewerOwner;
}
async function digest(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export async function createRecovery(db, learnerId, studentCode, now = new Date()) {
  await ensureLearningSchema(db);
  const found = await db
    .prepare("SELECT DISTINCT owner_id FROM learning_records WHERE student_code=? LIMIT 5001")
    .bind(studentCode)
    .all();
  let sourceOwner;
  for (const row of found.results || []) {
    if ((await learnerIdFor(row.owner_id, studentCode)) === learnerId) {
      sourceOwner = row.owner_id;
      break;
    }
  }
  if (!sourceOwner)
    throw new ApiError(
      404,
      "LEARNER_NOT_FOUND",
      "未找到这个学生的已保存记录，请刷新教师页面后重试。",
    );
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const code = [...bytes].map((n) => n.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1_000).toISOString();
  await db
    .prepare(
      "INSERT INTO learner_recovery(code_hash,source_owner,student_code,expires_at,used_by,created_at) VALUES(?,?,?,?,NULL,?)",
    )
    .bind(await digest(code), sourceOwner, studentCode, expiresAt, now.toISOString())
    .run();
  return { code, expiresAt, studentCode };
}
export async function redeemRecovery(db, viewerOwner, input, now = new Date()) {
  await ensureLearningSchema(db);
  if (typeof input !== "string")
    throw new ApiError(400, "INVALID_RECOVERY_CODE", "请输入教师提供的恢复码。");
  const code = input.replace(/[\s-]/g, "").toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(code))
    throw new ApiError(
      400,
      "INVALID_RECOVERY_CODE",
      "恢复码格式不正确，请核对教师提供的完整恢复码。",
    );
  const hash = await digest(code),
    row = await db
      .prepare(
        "SELECT source_owner,student_code,expires_at,used_by FROM learner_recovery WHERE code_hash=?",
      )
      .bind(hash)
      .first();
  if (!row) throw new ApiError(400, "INVALID_RECOVERY_CODE", "恢复码不正确，请核对后重试。");
  if (row.used_by || row.expires_at <= now.toISOString())
    throw new ApiError(410, "RECOVERY_CODE_EXPIRED", "恢复码已过期或已使用，请教师重新生成。");
  const result = await db.batch([
    db
      .prepare(
        "UPDATE learner_recovery SET used_by=? WHERE code_hash=? AND used_by IS NULL AND expires_at>? RETURNING student_code",
      )
      .bind(viewerOwner, hash, now.toISOString()),
    db
      .prepare(
        "INSERT INTO learner_bindings(viewer_owner,student_code,source_owner,updated_at) SELECT ?,student_code,source_owner,? FROM learner_recovery WHERE code_hash=? AND used_by=? AND changes()=1 ON CONFLICT(viewer_owner,student_code) DO UPDATE SET source_owner=excluded.source_owner,updated_at=excluded.updated_at",
      )
      .bind(viewerOwner, now.toISOString(), hash, viewerOwner),
  ]);
  if (!result[0].results?.length)
    throw new ApiError(410, "RECOVERY_CODE_EXPIRED", "恢复码已被使用，请教师重新生成。");
  return {
    studentCode: row.student_code,
    learnerId: await learnerIdFor(row.source_owner, row.student_code),
  };
}
