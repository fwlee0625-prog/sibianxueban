import { ApiError } from "./api-error.mjs";

const object = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const validLevel = (value) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 3;
const validLesson = (value) =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
const validId = (value) => typeof value === "string" && /^[a-zA-Z0-9:_-]{1,120}$/.test(value);
const validDate = (value) =>
  typeof value === "string" && value.length < 40 && Number.isFinite(Date.parse(value));
export const invalid = (message = "提交内容格式不正确，请刷新页面后重试。") => {
  throw new ApiError(400, "INVALID_INPUT", message);
};
function stringFields(value, maxEntries = 20) {
  if (!object(value) || Object.keys(value).length > maxEntries) return invalid();
  const result = {};
  for (const [key, text] of Object.entries(value)) {
    if (
      !/^[a-zA-Z0-9_-]{1,50}$/.test(key) ||
      ["__proto__", "constructor", "prototype"].includes(key) ||
      typeof text !== "string" ||
      text.length > 12_000
    )
      invalid();
    result[key] = text;
  }
  return result;
}
export function validStudentCode(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_\-一-鿿]{1,24}$/.test(value);
}
function validateLearnerId(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{24}$/.test(value)) return invalid();
  return value;
}
function validateInitial(value) {
  if (
    !object(value) ||
    typeof value.text !== "string" ||
    value.text.trim().length < 8 ||
    value.text.length > 12_000 ||
    !["answer", "difficulty"].includes(String(value.kind))
  )
    return invalid("请先写下至少8个字的初步想法或具体困难，再确认初答。");
  return {
    text: value.text.trim(),
    kind: value.kind,
    time: validDate(value.time) ? value.time : new Date().toISOString(),
    provenance: value.provenance === "legacy" ? "legacy" : "before_ai",
  };
}
const eventTypes = [
  "initial_confirmed",
  "hint_requested",
  "support_requested",
  "scaffold_changed",
  "scaffold_increase",
  "scaffold_fade",
  "support_reduced",
  "stage_changed",
  "submitted",
  "reopened",
  "context_confirmed",
  "version_saved",
  "message_sent",
];
function validateEvents(value) {
  if (!Array.isArray(value) || value.length > 1_000) return invalid();
  return value.map((e) => {
    if (
      !object(e) ||
      !validId(e.id) ||
      !eventTypes.includes(String(e.type)) ||
      !validDate(e.time) ||
      (e.detail !== undefined && (typeof e.detail !== "string" || e.detail.length > 1500)) ||
      (e.fromLevel !== undefined && !validLevel(e.fromLevel)) ||
      (e.toLevel !== undefined && !validLevel(e.toLevel)) ||
      (e.attemptCount !== undefined &&
        (!Number.isInteger(e.attemptCount) ||
          Number(e.attemptCount) < 0 ||
          Number(e.attemptCount) > 10_000))
    )
      return invalid();
    return {
      id: e.id,
      type: e.type,
      time: e.time,
      ...(e.detail !== undefined ? { detail: e.detail } : {}),
      ...(e.fromLevel !== undefined ? { fromLevel: e.fromLevel } : {}),
      ...(e.toLevel !== undefined ? { toLevel: e.toLevel } : {}),
      ...(e.attemptCount !== undefined ? { attemptCount: e.attemptCount } : {}),
    };
  });
}
function validateContext(value) {
  if (!Array.isArray(value) || value.length > 4) return invalid();
  return value.map((c) => {
    if (
      !object(c) ||
      !validLesson(c.lessonId) ||
      !validId(c.recordId) ||
      typeof c.summary !== "string" ||
      !c.summary.trim() ||
      c.summary.length > 4_000 ||
      !validDate(c.confirmedAt)
    )
      return invalid();
    return {
      lessonId: c.lessonId,
      recordId: c.recordId,
      summary: c.summary.trim(),
      confirmedAt: c.confirmedAt,
      ...(validDate(c.sourceUpdatedAt) ? { sourceUpdatedAt: c.sourceUpdatedAt } : {}),
    };
  });
}
function validateMetadata(value) {
  if (!object(value)) return invalid();
  const result = {};
  for (const key of ["appVersion", "promptVersion", "policyVersion", "model"]) {
    const v = value[key];
    if (v !== undefined) {
      if (typeof v !== "string" || !/^[A-Za-z0-9_.-]{1,100}$/.test(v)) return invalid();
      result[key] = v;
    }
  }
  if (!result.appVersion || !result.promptVersion || !result.policyVersion) return invalid();
  return result;
}
export function validateChat(value) {
  if (!object(value)) return invalid();
  if (!validLesson(value.lessonId) || !validLevel(value.level)) return invalid();
  if (value.stage !== "explore" && value.stage !== "revise" && value.stage !== "reflect")
    return invalid();
  if (!Array.isArray(value.messages) || value.messages.length < 1 || value.messages.length > 50)
    return invalid();
  let length = 0;
  const messages = value.messages.map((message) => {
    if (
      !object(message) ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string" ||
      !message.content.trim() ||
      message.content.length > 8_000
    )
      return invalid();
    length += message.content.length;
    return { role: message.role, content: message.content };
  });
  if (length > 60_000 || messages[messages.length - 1].role !== "user") return invalid();
  if (value.recordId !== undefined && !validId(value.recordId)) return invalid();
  if (value.studentCode !== undefined && !validStudentCode(value.studentCode)) return invalid();
  if (value.action !== undefined && !["message", "increase", "fade"].includes(String(value.action)))
    return invalid();
  if (
    value.reason !== undefined &&
    (typeof value.reason !== "string" || value.reason.length > 1_000)
  )
    return invalid();
  if (value.messageId !== undefined && !validId(value.messageId)) return invalid();
  return {
    lessonId: value.lessonId,
    level: value.level,
    stage: value.stage,
    messages,
    progress: value.progress === undefined ? {} : stringFields(value.progress),
    ...(value.recordId ? { recordId: value.recordId } : {}),
    ...(value.studentCode ? { studentCode: value.studentCode } : {}),
    ...(value.action ? { action: value.action } : {}),
    ...(value.reason !== undefined ? { reason: value.reason } : {}),
    ...(value.messageId ? { messageId: value.messageId } : {}),
    ...(value.context !== undefined ? { context: validateContext(value.context) } : {}),
  };
}
export function validateRecord(value) {
  if (
    !object(value) ||
    !validId(value.id) ||
    !validLesson(value.lessonId) ||
    !validLevel(value.level) ||
    typeof value.studentCode !== "string" ||
    !/^[a-zA-Z0-9_\-一-鿿]{1,24}$/.test(value.studentCode) ||
    (value.status !== "draft" && value.status !== "submitted") ||
    value.version !== "1.0.0" ||
    !validDate(value.createdAt) ||
    !validDate(value.updatedAt) ||
    (value.submittedAt !== undefined && !validDate(value.submittedAt)) ||
    !Array.isArray(value.messages) ||
    value.messages.length > 250
  )
    return invalid();
  let total = 0;
  const messages = value.messages.map((message) => {
    if (
      !object(message) ||
      !validId(message.id) ||
      (message.role !== "user" && message.role !== "assistant") ||
      typeof message.content !== "string" ||
      message.content.length > 8_000 ||
      !validDate(message.time) ||
      (message.level !== undefined && !validLevel(message.level)) ||
      (message.source !== undefined &&
        message.source !== "ai" &&
        message.source !== "starter" &&
        message.source !== "student" &&
        message.source !== "control" &&
        message.source !== "imported")
    )
      return invalid();
    total += message.content.length;
    if (message.replyTo !== undefined && !validId(message.replyTo)) return invalid();
    const meta = {};
    for (const key of ["model", "appVersion", "promptVersion", "policyVersion"]) {
      const v = message[key];
      if (v !== undefined) {
        if (typeof v !== "string" || !/^[A-Za-z0-9_.-]{1,100}$/.test(v)) return invalid();
        meta[key] = v;
      }
    }
    return {
      id: message.id,
      role: message.role,
      content: message.content,
      time: message.time,
      ...(message.level !== undefined ? { level: message.level } : {}),
      ...(message.source !== undefined ? { source: message.source } : {}),
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      ...meta,
    };
  });
  if (total > 220_000) return invalid();
  return {
    id: value.id,
    studentCode: value.studentCode,
    lessonId: value.lessonId,
    fields: stringFields(value.fields),
    messages,
    level: value.level,
    status: value.status,
    createdAt: value.createdAt,
    updatedAt: new Date().toISOString(),
    ...(value.submittedAt ? { submittedAt: value.submittedAt } : {}),
    version: "1.0.0",
    ...(value.learnerId !== undefined ? { learnerId: validateLearnerId(value.learnerId) } : {}),
    ...(value.initialAttempt !== undefined
      ? { initialAttempt: validateInitial(value.initialAttempt) }
      : {}),
    ...(value.events !== undefined ? { events: validateEvents(value.events) } : {}),
    ...(value.context !== undefined ? { context: validateContext(value.context) } : {}),
    ...(value.metadata !== undefined ? { metadata: validateMetadata(value.metadata) } : {}),
  };
}
