import type { ChatRequest, LearningRecord } from "./api";
import { lessons, type LessonDefinition } from "./lessons";

export function getLessonProgress(records: Pick<LearningRecord, "lessonId" | "status">[]) {
  const completed = lessons.filter(lesson =>
    records.some(record => record.lessonId === lesson.id && record.status === "submitted"),
  );
  return {
    submittedCount: completed.length,
    nextLesson: lessons.find(lesson => !completed.includes(lesson)) ?? lessons[lessons.length - 1],
  };
}

export function getSubmissionIssue(lesson: LessonDefinition, fields: Record<string, string>) {
  if (lesson.id === 4) {
    if (!fields.ideaOne?.trim()) return { key: "ideaOne", message: "请先写下第一种做海报的办法。" };
    if (!fields.ideaTwo?.trim()) return { key: "ideaTwo", message: "再想一种不同的讲法，写在“海报做法二”。" };
    const normalize = (value: string) => value.normalize("NFKC").replace(/\s+/gu, "").toLowerCase();
    if (normalize(fields.ideaOne) === normalize(fields.ideaTwo)) {
      return { key: "ideaTwo", message: "请写清第二种做法和第一种哪里不一样。" };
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
