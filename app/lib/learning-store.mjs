import { ApiError } from "./api-error.mjs";
import { APP_VERSION, PROMPT_VERSION, POLICY_VERSION } from "./contracts.mjs";
import { posterLesson, missingPosterIdea } from "../public/assets/lesson-guidance-1.2.2.mjs";
import { ensureLearningSchema, learnerIdFor, resolveRecordOwner } from "./learner-access.mjs";
import { buildLessonSummary, isMeaningfulAttempt } from "./learning-policy.mjs";
import { scopeFor } from "./visitor-auth.mjs";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const event = (type, time, detail) => ({
  id: "server:" + crypto.randomUUID(),
  type,
  time,
  ...(detail ? { detail } : {}),
});
const hasAI = (record) =>
  record.messages.some((m) => m.role === "assistant" && m.source !== "starter");
const serverEvents = new Set([
  "initial_confirmed",
  "submitted",
  "reopened",
  "scaffold_changed",
  "scaffold_increase",
  "scaffold_fade",
  "message_sent",
  "context_confirmed",
]);
export async function getAuthorizedRecord(db, viewerOwner, studentCode, recordId) {
  const owner = await resolveRecordOwner(db, viewerOwner, studentCode);
  const row = await db
    .prepare("SELECT payload FROM learning_records WHERE owner_id=? AND id=? AND student_code=?")
    .bind(owner, recordId, studentCode)
    .first();
  if (!row) return null;
  try {
    const record = JSON.parse(row.payload);
    return { ...record, learnerId: await learnerIdFor(owner, studentCode) };
  } catch {
    return null;
  }
}
export async function listAccessibleRecords(db, viewerOwner) {
  await ensureLearningSchema(db);
  const result = await db
    .prepare(
      `SELECT lr.owner_id,lr.payload FROM learning_records lr WHERE (lr.owner_id=? AND NOT EXISTS(SELECT 1 FROM learner_bindings b WHERE b.viewer_owner=? AND b.student_code=lr.student_code)) OR EXISTS(SELECT 1 FROM learner_bindings b WHERE b.viewer_owner=? AND b.source_owner=lr.owner_id AND b.student_code=lr.student_code) ORDER BY lr.updated_at DESC LIMIT 5001`,
    )
    .bind(viewerOwner, viewerOwner, viewerOwner)
    .all();
  const rows = result.results || [],
    records = [];
  for (const row of rows.slice(0, 5_000)) {
    try {
      const r = JSON.parse(row.payload);
      if (r && typeof r.id === "string" && typeof r.studentCode === "string")
        records.push({ ...r, learnerId: await learnerIdFor(row.owner_id, r.studentCode) });
    } catch {}
  }
  return { records, truncated: rows.length > 5_000 };
}
async function verifiedContext(db, viewerOwner, record, context, oldContext = []) {
  const contexts = [];
  for (const item of context) {
    if (item.lessonId >= record.lessonId)
      throw new ApiError(403, "INVALID_CONTEXT", "只能衔接当前学生已经保存的前课成果。");
    const previous = await getAuthorizedRecord(db, viewerOwner, record.studentCode, item.recordId);
    if (!previous || previous.lessonId !== item.lessonId || previous.learnerId !== record.learnerId)
      throw new ApiError(
        403,
        "INVALID_CONTEXT",
        "无法确认这份前课成果属于当前学习者，请刷新后重新选择。",
      );
    if (contexts.some((c) => c.lessonId === item.lessonId))
      throw new ApiError(400, "INVALID_CONTEXT", "同一课时只需确认一份前课成果。");
    const existing = oldContext.find(
      (c) =>
        c.lessonId === item.lessonId && c.recordId === item.recordId && c.summary === item.summary,
    );
    if (existing) {
      contexts.push({ ...existing });
      continue;
    }
    if (
      !previous.fields.revised?.trim() &&
      !previous.fields.initial?.trim() &&
      !previous.initialAttempt?.text.trim()
    )
      throw new ApiError(
        409,
        "CONTEXT_NOT_READY",
        "前课尚无可衔接的成果，请先完成并保存前课内容。",
      );
    const summary = buildLessonSummary(previous);
    if (item.summary !== summary)
      throw new ApiError(
        409,
        "CONTEXT_CHANGED",
        "前课成果已更新，请重新查看并确认后再衔接。尚未替换原来的成果快照。",
      );
    contexts.push({
      lessonId: item.lessonId,
      recordId: item.recordId,
      summary,
      confirmedAt: new Date().toISOString(),
      sourceUpdatedAt: previous.updatedAt,
    });
  }
  return contexts;
}
function mergeMessages(old, incoming, trusted, existing) {
  const messages = old.map((m) => ({ ...m })),
    byId = new Map(messages.map((m) => [m.id, m]));
  for (const m of incoming) {
    const previous = byId.get(m.id);
    if (previous) {
      if (
        previous.role !== m.role ||
        previous.content !== m.content ||
        previous.source !== m.source
      )
        throw new ApiError(
          409,
          "MESSAGE_IMMUTABLE",
          "已保存的对话不可改写，请刷新后继续。旧对话会完整保留。",
        );
      continue;
    }
    if (existing && !trusted && m.role === "assistant" && m.source !== "starter")
      throw new ApiError(
        409,
        "UNVERIFIED_MESSAGE",
        "新的学伴回复须通过真实对话保存，请刷新后重试。",
      );
    const added = { ...m };
    if (!trusted) {
      delete added.model;
      delete added.appVersion;
      delete added.promptVersion;
      delete added.policyVersion;
      delete added.replyTo;
      if (!existing && added.role === "assistant" && added.source !== "starter")
        added.source = "imported";
    }
    messages.push(added);
    byId.set(m.id, added);
  }
  return messages;
}
export async function persistLearningRecord(db, viewerOwner, input, options = {}) {
  await ensureLearningSchema(db);
  const sourceOwner = await resolveRecordOwner(db, viewerOwner, input.studentCode),
    learnerId = await learnerIdFor(sourceOwner, input.studentCode);
  if (input.learnerId && input.learnerId !== learnerId)
    throw new ApiError(
      409,
      "LEARNER_SCOPE_CHANGED",
      "当前学习者已变更，请刷新页面后继续。未覆盖其他学习者的记录。",
    );
  for (let retry = 0; retry < 5; retry++) {
    const row = await db
      .prepare("SELECT payload FROM learning_records WHERE owner_id=? AND id=?")
      .bind(sourceOwner, input.id)
      .first();
    const old = row ? JSON.parse(row.payload) : undefined;
    if (old && (old.studentCode !== input.studentCode || old.lessonId !== input.lessonId))
      throw new ApiError(
        409,
        "RECORD_IDENTITY_IMMUTABLE",
        "已保存记录的学习者和课时不可更换，请新建对应课程记录。",
      );
    if (!old) {
      const count = await db
        .prepare(
          "SELECT COUNT(*) AS total FROM learning_records WHERE owner_id=? AND student_code=?",
        )
        .bind(sourceOwner, input.studentCode)
        .first();
      if (Number(count?.total || 0) >= 25)
        throw new ApiError(
          429,
          "RECORD_LIMIT",
          "这个学习者已保存25条课时记录，请先导出并联系教师整理。",
        );
    }
    const now = new Date().toISOString(),
      trusted = Boolean(options.trustedChat);
    const record = {
      ...input,
      learnerId,
      createdAt: old?.createdAt || input.createdAt,
      updatedAt: now,
      fields: trusted && old ? { ...old.fields } : input.fields,
      status: trusted && old ? old.status : input.status,
      messages: mergeMessages(old?.messages || [], input.messages, trusted, Boolean(old)),
      level: trusted ? input.level : (old?.level ?? 0),
      metadata: {
        appVersion: APP_VERSION,
        promptVersion: PROMPT_VERSION,
        policyVersion: POLICY_VERSION,
        ...(old?.metadata?.model ? { model: old.metadata.model } : {}),
        ...(trusted && input.metadata?.model ? { model: input.metadata.model } : {}),
      },
      revisions: (old?.revisions || []).map((r) => ({ ...r, fields: { ...r.fields } })),
      events: (old?.events || []).map((e) => ({ ...e })),
      context: [],
    };
    if (
      input.initialAttempt &&
      !old?.initialAttempt &&
      !isMeaningfulAttempt(input.initialAttempt.text)
    )
      throw new ApiError(
        400,
        "INITIAL_ATTEMPT_REQUIRED",
        "请具体写出你的初步想法或卡住的地方，再确认初答。",
      );
    if (old?.initialAttempt) record.initialAttempt = { ...old.initialAttempt };
    else if (input.initialAttempt) {
      record.initialAttempt = {
        text: input.initialAttempt.text.trim(),
        kind: input.initialAttempt.kind,
        time: now,
        provenance: (old && hasAI(old)) || hasAI(input) ? "legacy" : "before_ai",
      };
      record.events.push(
        event(
          "initial_confirmed",
          now,
          record.initialAttempt.provenance === "legacy"
            ? "升级后补记初答，不能作为获得AI帮助前的独立作答证据"
            : "在首次AI反馈前确认初步想法或具体困难",
        ),
      );
    } else delete record.initialAttempt;
    // A saved submission from an older version remains readable and replayable.
    if (
      record.lessonId === 4 &&
      record.status === "submitted" &&
      (old?.status !== "submitted" || !same(old.fields, record.fields))
    ) {
      if (!record.initialAttempt) throw new ApiError(400, "INITIAL_REQUIRED", "请先保存独立初答。");
      const idea = missingPosterIdea(record.fields);
      if (idea) throw new ApiError(400, "POSTER_IDEAS_REQUIRED", idea.message);
      const missing = posterLesson.fields.find(
        (field) => field.key !== "initial" && !record.fields[field.key]?.trim(),
      );
      if (missing)
        throw new ApiError(400, "POSTER_FIELD_REQUIRED", "请先完成“" + missing.label + "”。");
    }
    record.context = await verifiedContext(
      db,
      viewerOwner,
      record,
      trusted && old ? old.context || [] : (input.context ?? old?.context ?? []),
      old?.context || [],
    );
    const contextChanged = !same(old?.context || [], record.context);
    if (contextChanged)
      record.events.push(
        event(
          "context_confirmed",
          now,
          record.context.length
            ? "确认前课成果：" +
                record.context.map((c) => `第${c.lessonId}课 ${c.recordId}`).join("；")
            : "取消本课使用的前课成果",
        ),
      );
    const oldMessageIds = new Set((old?.messages || []).map((m) => m.id));
    for (const message of record.messages) {
      if (!oldMessageIds.has(message.id) && message.role === "user" && message.source === "student")
        record.events.push(event("message_sent", now, message.id));
    }
    const existingEvents = new Map(record.events.map((e) => [e.id, e]));
    let explicitVersion = false;
    for (const incoming of input.events || []) {
      const previous = existingEvents.get(incoming.id);
      if (previous) {
        if (!same(previous, incoming))
          throw new ApiError(409, "EVENT_IMMUTABLE", "已保存的操作记录不可改写，请刷新后继续。");
        continue;
      }
      if (!trusted && serverEvents.has(incoming.type)) continue;
      if (incoming.type === "version_saved") explicitVersion = true;
      const added = { ...incoming };
      record.events.push(added);
      existingEvents.set(added.id, added);
    }
    const revisions = record.revisions;
    if (!old || !old.revisions?.length)
      revisions.push({
        id: crypto.randomUUID(),
        time: old?.updatedAt || now,
        fields: { ...(old?.fields || input.fields) },
        status: old?.status || input.status,
        reason: "created",
        context: old?.context || record.context,
      });
    const changed = old && !same(old.fields, record.fields),
      statusChanged = old && old.status !== record.status;
    if (changed || statusChanged || explicitVersion || contextChanged) {
      const reason = statusChanged
        ? record.status === "submitted"
          ? "submitted"
          : "reopened"
        : "edited";
      revisions.push({
        id: crypto.randomUUID(),
        time: now,
        fields: { ...record.fields },
        status: record.status,
        reason,
        context: record.context,
      });
    }
    if (statusChanged)
      record.events.push(
        event(
          record.status === "submitted" ? "submitted" : "reopened",
          now,
          record.status === "submitted" ? "提交学习任务单" : "提交后重新修改任务单",
        ),
      );
    if (!old && record.status === "submitted")
      record.events.push(event("submitted", now, "提交学习任务单"));
    if (record.status === "submitted")
      record.submittedAt = old?.status === "submitted" ? old.submittedAt || now : now;
    else delete record.submittedAt;
    if (
      record.messages.length > 250 ||
      record.events.length > 1_000 ||
      revisions.length > 200 ||
      new TextEncoder().encode(JSON.stringify(record)).byteLength > 800_000
    )
      throw new ApiError(
        413,
        "PROCESS_LIMIT",
        "本条任务的过程记录已达到保存容量，请保留当前页面并联系教师导出备份。历史没有被截断或删除。",
      );
    const payload = JSON.stringify(record);
    const result = old
      ? await db
          .prepare(
            "UPDATE learning_records SET payload=?,updated_at=? WHERE owner_id=? AND id=? AND payload=?",
          )
          .bind(payload, now, sourceOwner, input.id, row.payload)
          .run()
      : await db
          .prepare(
            "INSERT OR IGNORE INTO learning_records(owner_id,id,student_code,lesson_id,payload,updated_at) VALUES(?,?,?,?,?,?)",
          )
          .bind(sourceOwner, input.id, input.studentCode, input.lessonId, payload, now)
          .run();
    if (Number(result.meta?.changes || 0) > 0) return record;
  }
  throw new ApiError(409, "RECORD_BUSY", "记录刚刚发生更新，请刷新后再保存。已有历史保持完整。");
}

export async function listTeacherRecords(db) {
  const result = await db
    .prepare("SELECT owner_id,payload FROM learning_records ORDER BY updated_at DESC LIMIT 5001")
    .all();
  const rows = result.results || [],
    records = [];
  const scopes = new Map();
  for (const row of rows.slice(0, 5_000)) {
    try {
      const r = JSON.parse(row.payload);
      if (
        r &&
        typeof r.id === "string" &&
        typeof r.studentCode === "string" &&
        Array.isArray(r.messages)
      ) {
        if (!scopes.has(row.owner_id)) scopes.set(row.owner_id, await scopeFor(row.owner_id));
        records.push({
          ...r,
          sourceScope: scopes.get(row.owner_id),
          learnerId: await learnerIdFor(row.owner_id, r.studentCode),
        });
      }
    } catch {}
  }
  return { records, truncated: rows.length > 5_000 };
}
