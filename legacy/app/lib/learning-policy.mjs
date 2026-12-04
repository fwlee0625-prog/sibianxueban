import { posterIdeaSummary } from "../public/assets/lesson-guidance-1.2.2.mjs";

export function isMeaningfulAttempt(value) {
  if (typeof value !== "string") return false;
  const letters = Array.from(value.normalize("NFKC").match(/[\p{L}\p{N}]/gu) || []).join("");
  if (letters.length < 8 || !/[\p{L}]/u.test(letters) || new Set(Array.from(letters)).size < 3)
    return false;
  const requestOnly = letters.replace(
    /启发提问|相似示例|关键线索|下一层|下一级|给我|需要|继续|更多|一个|一些|一点|提示|帮助|线索|示例|请|想|要|再|给|我|多|吧|啊|呀|呢|了/gu,
    "",
  );
  if (!requestOnly) return false;
  const substance = letters.replace(
    /我|还|也|真的|完全|不会|不知道|不懂|没思路|没有思路|没有想法|帮帮我|请|给我|提示|直接|答案|怎么做|怎么办|这道题|这个题|了|啊|呀|吧|呢/gu,
    "",
  );
  return Array.from(substance).length >= 4;
}
export function isStudentExpression(message) {
  return message.role === "user" && message.source === "student";
}
function attemptKey(content) {
  return Array.from(
    content
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]/gu) || [],
  ).join("");
}
function countAttempts(record) {
  return new Set(
    record.messages
      .filter((message) => isStudentExpression(message) && isMeaningfulAttempt(message.content))
      .map((message) => attemptKey(message.content)),
  ).size;
}
export function buildLessonSummary(record) {
  const result = [`第 ${record.lessonId} 课已确认成果`];
  const main =
    record.fields.revised?.trim() ||
    record.initialAttempt?.text?.trim() ||
    record.fields.initial?.trim();
  if (main) result.push(`方案或成果：${main.slice(0, 1600)}`);
  result.push(...posterIdeaSummary(record));
  if (record.fields.reason?.trim())
    result.push(`选择与修改依据：${record.fields.reason.trim().slice(0, 700)}`);
  if (record.fields.reflection?.trim())
    result.push(`反思：${record.fields.reflection.trim().slice(0, 400)}`);
  return result.join("\n").slice(0, 2800);
}
export function getScaffoldDecision(record, action, reason = "") {
  const current = Math.max(0, Math.min(3, Math.trunc(record.level || 0)));
  const attempts = countAttempts(record);
  const deny = (error) => ({
    allowed: false,
    level: current,
    reason: reason.trim(),
    error,
    attemptCount: attempts,
  });
  if (!record.initialAttempt || !isMeaningfulAttempt(record.initialAttempt.text))
    return deny("请先保存至少 8 个有效字的初步回答，或说明具体卡在哪里，再获得学伴帮助。");
  if (action === "fade") {
    if (current === 0) return deny("当前已经是自主思考，可以直接写下你的下一步尝试。");
    if (!isMeaningfulAttempt(reason))
      return deny("请用至少 8 个有效字说明你已经能独立完成哪一步或解释什么理由，再减少提示。");
    return { allowed: true, level: 0, reason: reason.trim(), attemptCount: attempts };
  }
  if (current >= 3)
    return deny("已经提供相似示例，请先把示例中的方法应用到自己的任务，再说明结果。");
  if (current === 0)
    return {
      allowed: true,
      level: 1,
      reason: reason.trim() || "已保存初答，学生请求一个启发问题。",
      attemptCount: attempts,
    };
  const latest = [...(record.events || [])]
    .reverse()
    .find((event) => event.type === "scaffold_increase");
  const baseline =
    latest && typeof latest.attemptCount === "number" ? latest.attemptCount : undefined;
  let fresh = false;
  if (baseline !== undefined) fresh = attempts > baseline;
  else {
    const lastAI = record.messages
      .map((message) => message.role === "assistant" && message.source === "ai")
      .lastIndexOf(true);
    const prior = new Set(
      record.messages
        .slice(0, lastAI + 1)
        .filter(isStudentExpression)
        .map((message) => attemptKey(message.content)),
    );
    fresh = record.messages
      .slice(lastAI + 1)
      .some(
        (message) =>
          isStudentExpression(message) &&
          isMeaningfulAttempt(message.content) &&
          !prior.has(attemptKey(message.content)),
      );
  }
  if (!fresh)
    return deny("请先写一次新的尝试，或具体说明按上一条提示尝试后仍卡在哪里，再请求下一层提示。");
  return {
    allowed: true,
    level: current + 1,
    reason: reason.trim() || "已新增一次真实尝试，学生仍有困难并请求下一层支持。",
    attemptCount: attempts,
  };
}
