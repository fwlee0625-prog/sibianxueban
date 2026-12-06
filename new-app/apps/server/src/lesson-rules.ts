import type { LessonId } from "../../../packages/api-contracts/index.js";
export type { LessonId } from "../../../packages/api-contracts/index.js";
export type LessonField = { key: string; label: string; required: boolean };
export type LessonRule = { id: LessonId; title: string; fields: LessonField[] };
const f = (key: string, label: string): LessonField => ({ key, label, required: true });
export const lessonRules: LessonRule[] = [
  { id: 1, title: "信息检索的模型", fields: [f("initial","我的初步想法"),f("revised","完善后的信息需求"),f("reason","我的修改依据"),f("reflection","本课反思")] },
  { id: 2, title: "搜索引擎与在线数据库", fields: [f("initial","我的需求与标准"),f("revised","比较与选择"),f("reason","试搜证据"),f("reflection","本课反思")] },
  { id: 3, title: "信息检索的方法", fields: [f("initial","首次检索记录"),f("revised","优化后的检索记录"),f("reason","策略与效果依据"),f("reflection","本课反思")] },
  { id: 4, title: "利用检索素材制作海报", fields: [f("initial","我的说法与依据"),f("revised","核对后的结论与证据"),f("ideaOne","海报构想一"),f("ideaTwo","海报构想二"),f("reason","我的选择与理由"),f("reflection","修改依据")] },
  { id: 5, title: "单元综合实践", fields: [f("initial","初稿评价与修改想法"),f("revised","终稿与修改前后对照"),f("reason","修改决策与依据"),f("reflection","单元学习反思")] },
];
export const validStudentCode = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z0-9_-]{2,20}$/.test(value);
export const validLegacyStudentCode = (value: unknown): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9_一-鿿-]{1,24}$/.test(value);
export const validAccessibleStudentCode = (value: unknown): value is string =>
  validStudentCode(value) || validLegacyStudentCode(value);
export const validLessonId = (value: unknown): value is LessonId =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
export function meaningfulAttempt(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const chars = Array.from(value.normalize("NFKC").match(/[\p{L}\p{N}]/gu) ?? []).join("");
  if (chars.length < 8 || !/[\p{L}]/u.test(chars) || new Set(chars).size < 3) return false;
  const requestOnly = chars.replace(/启发提问|相似示例|关键线索|下一层|下一级|给我|需要|继续|更多|一个|一些|一点|提示|帮助|线索|示例|请|想|要|再|给|我|多|吧|啊|呀|呢|了/gu, "");
  if (!requestOnly) return false;
  const substance = chars.replace(/我|还|也|真的|完全|不会|不知道|不懂|没思路|没有思路|没有想法|帮帮我|请|给我|提示|直接|答案|怎么做|怎么办|这道题|这个题|了|啊|呀|吧|呢/gu, "");
  return Array.from(substance).length >= 4;
}
