import type { ChatRequest, LearningRecord } from "./api";
import type { LessonDefinition } from "./lessons";

export function getSubmissionIssue(lesson: LessonDefinition, fields: Record<string, string>) {
  if (lesson.id === 4) {
    if (!fields.ideaOne?.trim()) return { key: "ideaOne", message: "先在“海报构想一”写下自己的第一种表达办法。" };
    if (!fields.ideaTwo?.trim()) return { key: "ideaTwo", message: "已经有第一种构想了。再想一种不同的表达办法，填在“海报构想二”。" };
    const normalize = (value: string) => value.normalize("NFKC").replace(/\s+/gu, "").toLowerCase();
    if (normalize(fields.ideaOne) === normalize(fields.ideaTwo)) {
      return { key: "ideaTwo", message: "请写清第二种表达办法与第一种的区别。" };
    }
  }
  const missing = lesson.fields.find(field => !fields[field.key]?.trim());
  return missing ? { key: missing.key, message: `请先完成“${missing.label}”。` } : null;
}

export function pendingChat(record: LearningRecord): ChatRequest | null {
  const last = record.messages.at(-1);
  if (last?.role !== "user" || !/^[a-f0-9]{32}$/.test(last.id)) return null;
  const base = { studentCode: record.studentCode, messageId: last.id, stage: "explore" as const };
  if (last.source === "student") return { ...base, message: last.content, action: "message" };
  if (last.source !== "control") return null;
  const fadePrefix = "我准备减少提示，自己试试：";
  if (last.content.startsWith(fadePrefix)) return { ...base, message: "", action: "fade", reason: last.content.slice(fadePrefix.length) };
  return { ...base, message: "", action: "increase" };
}
