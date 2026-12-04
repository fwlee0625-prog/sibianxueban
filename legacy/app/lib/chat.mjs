import { ApiError } from "./api-error.mjs";
import { APP_VERSION, PROMPT_VERSION, POLICY_VERSION } from "./contracts.mjs";
import { callDeepSeek } from "./deepseek.mjs";
import { getAuthorizedRecord, persistLearningRecord } from "./learning-store.mjs";
import { buildSystemPrompt } from "./lessons.mjs";
import {
  getScaffoldDecision,
  isMeaningfulAttempt,
  isStudentExpression,
} from "./learning-policy.mjs";
import { checkUsage, rateLimit } from "./rate-limit.mjs";
import { authConfig, networkKey } from "./visitor-auth.mjs";

const pending = new Map();
const queues = new Map();
const textEncoder = new TextEncoder();
async function digestMessageId(value) {
  const bytes = await crypto.subtle.digest("SHA-256", textEncoder.encode(value));
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
const actionFor = (input) => input.action || "message";
function tailContent(input) {
  const action = actionFor(input);
  if (action === "increase") return "我需要下一层提示。";
  if (action === "fade") return "我准备减少提示，自己试试：" + (input.reason || "").trim();
  return input.messages.at(-1)?.content.trim() || "";
}
function savedReply(record, id, messageId) {
  return record.messages.find(
    (message) =>
      message.role === "assistant" &&
      message.source === "ai" &&
      (message.id === id || message.replyTo === messageId),
  );
}
function validateTail(record, input) {
  const current = record.messages.find((message) => message.id === input.messageId);
  if (!current) return;
  const control = actionFor(input) !== "message";
  if (
    current.role !== "user" ||
    current.content !== tailContent(input) ||
    (current.source === "control") !== control
  )
    throw new ApiError(409, "MESSAGE_CONFLICT", "这条消息已按其他内容保存，请刷新记录后重新发送。");
}
function validateTeaching(record, input) {
  if (record.lessonId !== input.lessonId)
    throw new ApiError(400, "LESSON_MISMATCH", "当前记录与课时不一致，请重新打开课程。");
  if (record.status === "submitted")
    throw new ApiError(409, "RECORD_SUBMITTED", "本课已经提交，请先选择继续修改，再与学伴交流。");
  if (!record.initialAttempt || !isMeaningfulAttempt(record.initialAttempt.text))
    throw new ApiError(
      409,
      "INITIAL_REQUIRED",
      "请先保存至少 8 个有效字的独立初答，或具体说明卡在哪里，再获得学伴帮助。",
    );
  if (input.level !== record.level)
    throw new ApiError(
      409,
      "LEVEL_MISMATCH",
      "提示等级已更新，请同步记录后再继续；不能跳过当前支持步骤。",
    );
  if (input.context && JSON.stringify(input.context) !== JSON.stringify(record.context || []))
    throw new ApiError(
      409,
      "CONTEXT_NOT_CONFIRMED",
      "请先保存并确认要带入的前课成果，再与学伴交流。",
    );
  if (record.messages.length >= 249)
    throw new ApiError(
      429,
      "CHAT_RECORD_FULL",
      "本课对话已较多，请先导出记录并联系教师，任务单仍可继续保存。",
    );
}
async function executeChat(env, db, owner, input, replyId, request, expectedLearnerId) {
  const record = await getAuthorizedRecord(db, owner, input.studentCode, input.recordId);
  if (!record)
    throw new ApiError(404, "RECORD_NOT_FOUND", "没有找到当前学习记录，请先保存任务单。");
  if (record.learnerId !== expectedLearnerId)
    throw new ApiError(
      409,
      "LEARNER_SCOPE_CHANGED",
      "当前学习者已切换，未把原来的对话写入新的学习记录。请同步后再继续。",
    );
  validateTail(record, input);
  const oldReply = savedReply(record, replyId, input.messageId);
  if (oldReply)
    return {
      content: oldReply.content,
      level: record.level,
      model: oldReply.model || record.metadata?.model || env.DEEPSEEK_MODEL || "deepseek-flash",
      record,
    };
  validateTeaching(record, input);
  const action = actionFor(input);
  const decision =
    action === "message"
      ? { allowed: true, level: record.level, reason: "", attemptCount: 0 }
      : getScaffoldDecision(record, action, input.reason || "");
  if (!decision.allowed)
    throw new ApiError(
      409,
      "SCAFFOLD_STEP_REQUIRED",
      decision.error || "请先完成当前尝试，再调整提示。",
    );
  const now = new Date().toISOString();
  const existing = record.messages.some((message) => message.id === input.messageId);
  const user = {
    id: input.messageId,
    role: "user",
    content: tailContent(input),
    time: now,
    source: action === "message" ? "student" : "control",
    level: record.level,
  };
  const prepared = existing
    ? record
    : await persistLearningRecord(
        db,
        owner,
        { ...record, messages: [...record.messages, user] },
        { trustedChat: true },
      );
  if (!env.DEEPSEEK_API_KEY)
    throw new ApiError(503, "API_NOT_CONFIGURED", "智能体尚未配置 API，请联系教师完成配置。");
  const learner = prepared.learnerId || owner;
  await checkUsage(db, "learner:" + learner);
  const config = authConfig(env);
  await rateLimit(
    db,
    "network-chat:" + (await networkKey(request, config)),
    240,
    6_000,
    undefined,
    "当前网络的互动请求较多，请稍后再试。",
  );
  await rateLimit(
    db,
    "site-chat",
    480,
    12_000,
    undefined,
    "本网站当前互动次数已达到上限，请联系教师。",
  );
  const model = env.DEEPSEEK_MODEL || "deepseek-flash";
  const target = prepared.messages.findIndex((message) => message.id === input.messageId);
  const conversation = prepared.messages.slice(0, target + 1);
  const history = conversation
    .filter((message) =>
      message.role === "user"
        ? message.source === "student" || message.source === "control"
        : message.source === "ai" &&
          Boolean(
            message.replyTo &&
            message.model &&
            message.appVersion &&
            message.promptVersion &&
            message.policyVersion,
          ),
    )
    .map((message) => ({ role: message.role, content: message.content }))
    .slice(-40);
  if (!history.length || history.at(-1)?.role !== "user")
    throw new ApiError(
      409,
      "LEGACY_MESSAGE_UNCLASSIFIED",
      "这条旧版消息尚未分类，请在输入框重新发送本次想法。原始历史仍会保留。",
    );
  if (!conversation.some(isStudentExpression))
    history.unshift({ role: "user", content: prepared.initialAttempt.text });
  const progress = {
    initial_snapshot: prepared.initialAttempt.text,
    initial_provenance: prepared.initialAttempt.provenance,
    task: prepared.fields,
  };
  const result = await callDeepSeek({
    apiKey: env.DEEPSEEK_API_KEY,
    model,
    system: buildSystemPrompt(
      prepared.lessonId,
      decision.level,
      input.stage,
      progress,
      prepared.context || [],
    ),
    messages: history,
  });
  const latest = await getAuthorizedRecord(db, owner, input.studentCode, input.recordId);
  if (!latest) throw new ApiError(409, "RECORD_CHANGED", "学习记录已变化，请同步后重试。");
  const originalMessage = prepared.messages.find((message) => message.id === input.messageId),
    latestMessage = latest.messages.find((message) => message.id === input.messageId);
  if (
    latest.learnerId !== prepared.learnerId ||
    !originalMessage ||
    !latestMessage ||
    latestMessage.role !== originalMessage.role ||
    latestMessage.content !== originalMessage.content ||
    latestMessage.source !== originalMessage.source
  )
    throw new ApiError(
      409,
      "LEARNER_SCOPE_CHANGED",
      "等待回复期间学习者或原消息发生变化，未写入这次回复。请同步当前学习记录。",
    );
  const received = new Date().toISOString();
  const assistant = {
    id: replyId,
    replyTo: input.messageId,
    role: "assistant",
    content: result.content,
    time: received,
    source: "ai",
    level: decision.level,
    model,
    appVersion: APP_VERSION,
    promptVersion: PROMPT_VERSION,
    policyVersion: POLICY_VERSION,
  };
  const changes =
    action === "message"
      ? []
      : [
          {
            id: "action:" + replyId,
            type: action === "increase" ? "scaffold_increase" : "scaffold_fade",
            time: received,
            detail: decision.reason,
            fromLevel: record.level,
            toLevel: decision.level,
            attemptCount: decision.attemptCount,
          },
        ];
  const saved = await persistLearningRecord(
    db,
    owner,
    {
      ...latest,
      level: decision.level,
      messages: [...latest.messages, assistant],
      events: [...(latest.events || []), ...changes],
      metadata: {
        appVersion: APP_VERSION,
        promptVersion: PROMPT_VERSION,
        policyVersion: POLICY_VERSION,
        model,
      },
    },
    { trustedChat: true },
  );
  return { ...result, level: decision.level, model, record: saved };
}

export async function submitChat(env, owner, input, request) {
  if (!input.recordId || !input.studentCode || !input.messageId)
    throw new ApiError(400, "LEARNING_RECORD_REQUIRED", "请先保存本课的学习记录，再发送消息。");
  const record = await getAuthorizedRecord(env.DB, owner, input.studentCode, input.recordId);
  if (!record)
    throw new ApiError(404, "RECORD_NOT_FOUND", "没有找到当前学习记录，请先保存任务单。");
  validateTail(record, input);
  const replyId = "reply:" + (await digestMessageId(record.id + ":" + input.messageId));
  const existing = savedReply(record, replyId, input.messageId);
  if (existing)
    return {
      content: existing.content,
      level: record.level,
      model: existing.model || record.metadata?.model || env.DEEPSEEK_MODEL || "deepseek-flash",
      record,
    };
  const recordKey = (record.learnerId || owner) + ":" + record.id,
    key = recordKey + ":" + input.messageId;
  const fingerprint = JSON.stringify({
    action: actionFor(input),
    content: tailContent(input),
    reason: input.reason || "",
    level: input.level,
  });
  const waiting = pending.get(key);
  if (waiting) {
    if (waiting.fingerprint !== fingerprint)
      throw new ApiError(409, "MESSAGE_CONFLICT", "这条消息正在按其他内容处理，请稍后同步记录。");
    return waiting.task;
  }
  const prior = queues.get(recordKey) || Promise.resolve();
  const task = prior
    .catch(() => undefined)
    .then(() => executeChat(env, env.DB, owner, input, replyId, request, record.learnerId));
  queues.set(recordKey, task);
  pending.set(key, { fingerprint, task });
  try {
    return await task;
  } finally {
    if (queues.get(recordKey) === task) queues.delete(recordKey);
    if (pending.get(key)?.task === task) pending.delete(key);
  }
}
