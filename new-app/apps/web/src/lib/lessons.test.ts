import { describe, expect, it } from "vitest";
import { lessons, parseLessonId } from "./lessons";
import { getLessonProgress, getSubmissionIssue } from "./lesson-workflow";

describe("fixed four-lesson curriculum",()=>{
  it("keeps the four active lessons in order",()=>{
    expect(lessons.map(lesson=>lesson.title)).toEqual([
      "信息检索的模型","搜索引擎与在线数据库","信息检索的方法","制作和改进校园海报",
    ]);
  });
  it("requires two distinct poster concepts",()=>{
    const poster=lessons.find(lesson=>lesson.id===4)!;
    expect(poster.fields.map(field=>field.key)).toContain("ideaOne");
    expect(poster.fields.map(field=>field.key)).toContain("ideaTwo");
  });
  it("gives every lesson a starter prompt, deliverables and knowledge cards",()=>{
    expect(lessons.every(lesson=>lesson.starter.trim().length>8)).toBe(true);
    expect(lessons.every(lesson=>lesson.deliverables.length>=3)).toBe(true);
    expect(lessons.every(lesson=>lesson.concepts.length>=3)).toBe(true);
    expect(new Set(lessons.map(lesson=>lesson.starter)).size).toBe(4);
  });
  it("keeps the initial answer card bound to the first task sheet field",()=>{
    expect(lessons.every(lesson=>lesson.fields[0]?.key==="initial")).toBe(true);
  });
  it("uses a distinct sequence of activities for each of the four lessons", () => {
    expect(lessons.map(lesson => lesson.steps[2])).toEqual([
      "写好查找计划，说说为什么这样改",
      "用选好的工具试搜，说说要不要换",
      "再搜一次，比较两次结果",
      "做初稿，听意见，改好后提交",
    ]);
  });
  it("leads learners back to the second poster idea when both ideas match", () => {
    expect(getSubmissionIssue(lessons[3], { ideaOne: "Ａ 流程图", ideaTwo: "a流程图" })?.key).toBe("ideaTwo");
  });
  it("requires feedback, improvements and a final poster when submitting lesson four", () => {
    const poster = lessons[3];
    const fields = Object.fromEntries(poster.fields.map(field => [field.key, field.label]));
    for (const key of ["feedback", "improvements", "finalPoster", "unitReflection"]) {
      expect(getSubmissionIssue(poster, { ...fields, [key]: "" })?.key).toBe(key);
    }
    expect(getSubmissionIssue(poster, fields)).toBeNull();
  });
  it("excludes the archived fifth lesson from progress and recommendations", () => {
    const archive = { lessonId: 5, status: "submitted" } as const;
    const firstThree = lessons.slice(0, 3).map(lesson => ({ lessonId: lesson.id, status: "submitted" as const }));
    expect(getLessonProgress([archive])).toMatchObject({ submittedCount: 0, nextLesson: { id: 1 } });
    expect(getLessonProgress([...firstThree, archive])).toMatchObject({ submittedCount: 3, nextLesson: { id: 4 } });
    expect(getLessonProgress([...firstThree, archive, { lessonId: 4, status: "submitted" }]))
      .toMatchObject({ submittedCount: 4, nextLesson: { id: 4 } });
  });
});

describe("lesson id in the url",()=>{
  it("accepts the fixed four lessons",()=>{
    expect(lessons.map(lesson=>parseLessonId(String(lesson.id)))).toEqual([1,2,3,4]);
  });
  it("rejects values outside the fixed curriculum",()=>{
    expect(parseLessonId("0")).toBeNull();
    expect(parseLessonId("5")).toBeNull();
    expect(parseLessonId("6")).toBeNull();
    expect(parseLessonId("3.5")).toBeNull();
    expect(parseLessonId("abc")).toBeNull();
    expect(parseLessonId(undefined)).toBeNull();
  });
});
