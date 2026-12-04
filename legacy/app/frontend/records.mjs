import { posterIdeaSummary } from './lesson-guidance-1.2.2.mjs';
import { APP_VERSION, PROMPT_VERSION, POLICY_VERSION } from './courses.mjs';
function createId() {
  let e = globalThis.crypto;
  if (typeof e?.randomUUID == `function`) return e.randomUUID();
  if (typeof e?.getRandomValues != `function`)
    throw Error(`当前浏览器不支持学习记录，请使用新版 Edge 或 Chrome。`);
  let t = e.getRandomValues(new Uint8Array(16));
  t[6] = (t[6] & 15) | 64;
  t[8] = (t[8] & 63) | 128;
  let n = Array.from(t, (e) => e.toString(16).padStart(2, `0`)).join(``);
  return `${n.slice(0, 8)}-${n.slice(8, 12)}-${n.slice(12, 16)}-${n.slice(16, 20)}-${n.slice(20)}`;
}
function isMeaningfulAttempt(e) {
  if (typeof e != `string`) return false;
  let t = Array.from(e.normalize(`NFKC`).match(/[\p{L}\p{N}]/gu) || []).join(
    ``,
  );
  if (
    t.length < 8 ||
    !/[\p{L}]/u.test(t) ||
    new Set(Array.from(t)).size < 3 ||
    !t.replace(
      /启发提问|相似示例|关键线索|下一层|下一级|给我|需要|继续|更多|一个|一些|一点|提示|帮助|线索|示例|请|想|要|再|给|我|多|吧|啊|呀|呢|了/gu,
      ``,
    )
  )
    return false;
  let n = t.replace(
    /我|还|也|真的|完全|不会|不知道|不懂|没思路|没有思路|没有想法|帮帮我|请|给我|提示|直接|答案|怎么做|怎么办|这道题|这个题|了|啊|呀|吧|呢/gu,
    ``,
  );
  return Array.from(n).length >= 4;
}
function isStudentExpression(e) {
  return e.role === `user` && e.source === `student`;
}
function normalizeAttempt(e) {
  return Array.from(
    e
      .normalize(`NFKC`)
      .toLowerCase()
      .match(/[\p{L}\p{N}]/gu) || [],
  ).join(``);
}
function countDistinctAttempts(e) {
  return new Set(
    e.messages
      .filter((e) => isStudentExpression(e) && isMeaningfulAttempt(e.content))
      .map((e) => normalizeAttempt(e.content)),
  ).size;
}
function summarizeOutcome(e) {
  let t = [`第 ${e.lessonId} 课已确认成果`],
    n =
      e.fields.revised?.trim() ||
      e.initialAttempt?.text?.trim() ||
      e.fields.initial?.trim();
  return (
    n && t.push(`方案或成果：${n.slice(0, 1600)}`),
    t.push(...posterIdeaSummary(e)),
    e.fields.reason?.trim() &&
      t.push(`选择与修改依据：${e.fields.reason.trim().slice(0, 700)}`),
    e.fields.reflection?.trim() &&
      t.push(`反思：${e.fields.reflection.trim().slice(0, 400)}`),
    t
      .join(
        `
`,
      )
      .slice(0, 2800)
  );
}
function getScaffoldDecision(e, t, n = ``) {
  let r = Math.max(0, Math.min(3, Math.trunc(e.level || 0))),
    i = countDistinctAttempts(e),
    a = (e) => ({
      allowed: false,
      level: r,
      reason: n.trim(),
      error: e,
      attemptCount: i,
    });
  if (!e.initialAttempt || !isMeaningfulAttempt(e.initialAttempt.text))
    return a(
      `请先保存至少 8 个有效字的初步回答，或说明具体卡在哪里，再获得学伴帮助。`,
    );
  if (t === `fade`)
    return r === 0
      ? a(`当前已经是自主思考，可以直接写下你的下一步尝试。`)
      : isMeaningfulAttempt(n)
        ? {
            allowed: true,
            level: 0,
            reason: n.trim(),
            attemptCount: i,
          }
        : a(
            `请用至少 8 个有效字说明你已经能独立完成哪一步或解释什么理由，再减少提示。`,
          );
  if (r >= 3)
    return a(
      `已经提供相似示例，请先把示例中的方法应用到自己的任务，再说明结果。`,
    );
  if (r === 0)
    return {
      allowed: true,
      level: 1,
      reason: n.trim() || `已保存初答，学生请求一个启发问题。`,
      attemptCount: i,
    };
  let o = [...(e.events || [])]
      .reverse()
      .find((e) => e.type === `scaffold_increase`),
    s = o && typeof o.attemptCount == `number` ? o.attemptCount : void 0,
    c = false;
  if (s !== void 0) c = i > s;
  else {
    let t = e.messages
        .map((e) => e.role === `assistant` && e.source === `ai`)
        .lastIndexOf(true),
      n = new Set(
        e.messages
          .slice(0, t + 1)
          .filter(isStudentExpression)
          .map((e) => normalizeAttempt(e.content)),
      );
    c = e.messages
      .slice(t + 1)
      .some(
        (e) =>
          isStudentExpression(e) &&
          isMeaningfulAttempt(e.content) &&
          !n.has(normalizeAttempt(e.content)),
      );
  }
  return c
    ? {
        allowed: true,
        level: r + 1,
        reason:
          n.trim() || `已新增一次真实尝试，学生仍有困难并请求下一层支持。`,
        attemptCount: i,
      }
    : a(
        `请先写一次新的尝试，或具体说明按上一条提示尝试后仍卡在哪里，再请求下一层提示。`,
      );
}
const recordMetadata = () => ({
  appVersion: APP_VERSION,
  promptVersion: PROMPT_VERSION,
  policyVersion: POLICY_VERSION,
});
const countStudentMessages = (e) =>
  e.messages.filter((e) => e.role === `user` && e.source === `student`).length;
function createEvent(e, t) {
  return {
    id: createId(),
    type: e,
    time: new Date().toISOString(),
    ...(t
      ? {
          detail: t,
        }
      : {}),
  };
}
function mergeById(e = [], t = []) {
  let n = new Set(e.map((e) => e.id));
  return [...e, ...t.filter((e) => !n.has(e.id))];
}
function mergeSavedRecord(e, t, n) {
  return n
    ? {
        ...e,
        ...t,
        learnerId: e.learnerId,
        level: e.level,
        initialAttempt: e.initialAttempt || t.initialAttempt,
        revisions: e.revisions,
        events: mergeById(e.events, t.events),
        messages: mergeById(e.messages, t.messages),
        metadata: {
          ...t.metadata,
          ...e.metadata,
        },
      }
    : e;
}
function readOutcome(e) {
  return !e.fields.revised?.trim() &&
    !e.initialAttempt?.text?.trim() &&
    !e.fields.initial?.trim()
    ? ``
    : summarizeOutcome(e);
}
function priorCourseRecords(e, t) {
  let n = new Map();
  for (let r of e) {
    if (
      r.studentCode !== t.studentCode ||
      r.lessonId >= t.lessonId ||
      !readOutcome(r) ||
      (t.learnerId && r.learnerId !== t.learnerId)
    )
      continue;
    let e = n.get(r.lessonId);
    (!e || r.updatedAt > e.updatedAt) && n.set(r.lessonId, r);
  }
  return [...n.values()].sort((e, t) => e.lessonId - t.lessonId);
}
function getRetryAction(e) {
  return e.source === `control`
    ? e.content.startsWith(`我准备减少提示，自己试试：`)
      ? {
          action: `fade`,
          reason: e.content.slice(13),
        }
      : {
          action: `increase`,
        }
    : {
        action: `message`,
      };
}
const isIdentifier = (e) =>
  typeof e == `string` && /^[a-zA-Z0-9:_-]{1,120}$/.test(e);
const isTimestamp = (e) =>
  typeof e == `string` && e.length < 40 && Number.isFinite(Date.parse(e));
const isScaffoldLevel = (e) =>
  typeof e == `number` && Number.isInteger(e) && e >= 0 && e <= 3;
function isTaskFields(e) {
  return !e ||
    typeof e != `object` ||
    Array.isArray(e) ||
    Object.keys(e).length > 20
    ? false
    : Object.entries(e).every(
        ([e, t]) =>
          /^[a-zA-Z0-9_-]{1,50}$/.test(e) &&
          ![`__proto__`, `constructor`, `prototype`].includes(e) &&
          typeof t == `string` &&
          t.length <= 12e3,
      );
}
function isLearningRecord(e) {
  if (!e || typeof e != `object` || Array.isArray(e)) return false;
  let t = e;
  if (
    !isIdentifier(t.id) ||
    typeof t.studentCode != `string` ||
    !/^[a-zA-Z0-9_\-\u4e00-\u9fff]{1,24}$/.test(t.studentCode) ||
    !Number.isInteger(t.lessonId) ||
    t.lessonId < 1 ||
    t.lessonId > 5 ||
    !isScaffoldLevel(t.level) ||
    ![`draft`, `submitted`].includes(t.status) ||
    t.version !== `1.0.0` ||
    !isTimestamp(t.createdAt) ||
    !isTimestamp(t.updatedAt) ||
    (t.submittedAt !== void 0 && !isTimestamp(t.submittedAt)) ||
    !isTaskFields(t.fields) ||
    !Array.isArray(t.messages) ||
    t.messages.length > 250
  )
    return false;
  let n = 0;
  for (let e of t.messages) {
    if (
      !e ||
      !isIdentifier(e.id) ||
      ![`user`, `assistant`].includes(e.role) ||
      typeof e.content != `string` ||
      e.content.length > 8e3 ||
      !isTimestamp(e.time) ||
      (e.level !== void 0 && !isScaffoldLevel(e.level)) ||
      (e.source !== void 0 &&
        ![`ai`, `starter`, `student`, `control`, `imported`].includes(e.source))
    )
      return false;
    n += e.content.length;
  }
  return !(
    n > 22e4 ||
    (t.initialAttempt &&
      (![`answer`, `difficulty`].includes(t.initialAttempt.kind) ||
        typeof t.initialAttempt.text != `string` ||
        t.initialAttempt.text.length > 12e3 ||
        !isTimestamp(t.initialAttempt.time) ||
        ![`before_ai`, `legacy`].includes(t.initialAttempt.provenance))) ||
    (t.events &&
      (!Array.isArray(t.events) ||
        t.events.length > 1e3 ||
        t.events.some(
          (e) =>
            !isIdentifier(e.id) ||
            !isTimestamp(e.time) ||
            typeof e.type != `string` ||
            (e.detail !== void 0 &&
              (typeof e.detail != `string` || e.detail.length > 2e3)),
        ))) ||
    (t.revisions &&
      (!Array.isArray(t.revisions) ||
        t.revisions.length > 500 ||
        t.revisions.some(
          (e) =>
            !isIdentifier(e.id) ||
            !isTimestamp(e.time) ||
            !isTaskFields(e.fields) ||
            ![`draft`, `submitted`].includes(e.status),
        ))) ||
    (t.context &&
      (!Array.isArray(t.context) ||
        t.context.length > 4 ||
        t.context.some(
          (e) =>
            !Number.isInteger(e.lessonId) ||
            e.lessonId < 1 ||
            e.lessonId >= t.lessonId ||
            !isIdentifier(e.recordId) ||
            typeof e.summary != `string` ||
            e.summary.length > 4e3 ||
            !isTimestamp(e.confirmedAt),
        )))
  );
}
function hasLearningContent(e) {
  return Object.values(e.fields).some((e) => e.trim().length > 0) ||
    e.initialAttempt?.text.trim()
    ? true
    : e.messages.some(
        (e) =>
          e.role === `user` &&
          (e.source === `student` || e.source === void 0) &&
          e.content.trim().length > 0,
      );
}
function getRecordStatus(e) {
  return e.status === `submitted`
    ? `submitted`
    : hasLearningContent(e)
      ? `unsubmitted`
      : `empty`;
}
export {
  readOutcome,
  getRecordStatus,
  priorCourseRecords,
  mergeSavedRecord,
  isLearningRecord,
  hasLearningContent,
  createId,
  recordMetadata,
  createEvent,
  isMeaningfulAttempt,
  getScaffoldDecision,
  getRetryAction,
  countStudentMessages,
};
