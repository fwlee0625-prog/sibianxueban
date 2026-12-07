import type { ActiveLessonId, LessonId } from "../../../packages/api-contracts/index.js";
import { AppError } from "./errors.js";
export type { ActiveLessonId, LessonId } from "../../../packages/api-contracts/index.js";
export type LessonField = { key: string; label: string; required: boolean };
export type LessonRule = { id: LessonId; title: string; fields: LessonField[] };
const f = (key: string, label: string): LessonField => ({ key, label, required: true });
export const lessonRules: (LessonRule & { id: ActiveLessonId })[] = [
  { id: 1, title: "信息检索的模型", fields: [f("initial","我的初步想法"),f("revised","我要查什么"),f("reason","我为什么这样改"),f("reflection","下次我会怎么做")] },
  { id: 2, title: "搜索引擎与在线数据库", fields: [f("initial","我想找什么，挑工具时看什么"),f("revised","我怎么比，选哪个"),f("reason","试搜后我怎么想"),f("reflection","下次我会怎么选")] },
  { id: 3, title: "信息检索的方法", fields: [f("initial","我第一次怎么搜"),f("revised","我第二次怎么搜"),f("reason","这样搜有没有更好"),f("reflection","下次搜不到时我会怎么做")] },
  { id: 4, title: "制作和改进校园海报", fields: [
    f("initial","我想告诉同学什么"), f("revised","资料能说明什么"), f("reflection","资料怎样影响了我的说法"),
    f("ideaOne","海报做法一"), f("ideaTwo","海报做法二"), f("reason","我选哪种做法"),
    f("feedback","初稿里有哪些地方要改"), f("improvements","我先改了哪两处"),
    f("finalPoster","我的海报终稿"), f("unitReflection","我学到的办法"),
  ] },
];
const archivedLessonRule: LessonRule = {
  id: 5, title: "单元综合实践（旧版第 5 课）",
  fields: [f("initial","我检查初稿时发现了什么"),f("revised","海报改前和改后"),f("reason","为什么先改这两处"),f("reflection","我学到的办法")],
};
export function getLessonRule(id: LessonId): LessonRule {
  if (id === 5) return archivedLessonRule;
  const rule = lessonRules.find(lesson => lesson.id === id);
  if (!rule) throw new AppError(400, "INVALID_LESSON", "课时编号不正确。");
  return rule;
}
export const validActiveLessonId = (value: unknown): value is ActiveLessonId =>
  lessonRules.some(lesson => lesson.id === value);
export function requireActiveLesson(id: LessonId): asserts id is ActiveLessonId {
  if (id === 5) throw new AppError(409, "LESSON_ARCHIVED", "这是旧版第 5 课，记录可以回看和导出。");
}
export const validStudentCode = (value: unknown): value is string =>
  typeof value === "string" && /^(?:[0-9]|[A-Z0-9_-]{2,20})$/.test(value);
export const validLegacyStudentCode = (value: unknown): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9_一-鿿-]{1,24}$/.test(value);
export const validAccessibleStudentCode = (value: unknown): value is string =>
  validStudentCode(value) || validLegacyStudentCode(value);
export const validLessonId = (value: unknown): value is LessonId =>
  value === 5 || validActiveLessonId(value);
export function meaningfulAttempt(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const chars = Array.from(value.normalize("NFKC").match(/[\p{L}\p{N}]/gu) ?? []).join("");
  if (chars.length < 8 || !/[\p{L}]/u.test(chars) || new Set(chars).size < 3) return false;
  const requestOnly = chars.replace(/启发提问|相似示例|关键线索|下一层|下一级|给我|需要|继续|更多|一个|一些|一点|提示|帮助|线索|示例|请|想|要|再|给|我|多|吧|啊|呀|呢|了/gu, "");
  if (!requestOnly) return false;
  const substance = chars.replace(/我|还|也|真的|完全|不会|不知道|不懂|没思路|没有思路|没有想法|帮帮我|请|给我|提示|直接|答案|怎么做|怎么办|这道题|这个题|了|啊|呀|吧|呢/gu, "");
  return Array.from(substance).length >= 4;
}
