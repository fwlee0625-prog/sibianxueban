import { describe, expect, it } from "vitest";
import { lessons, parseLessonId } from "./lessons";
import { getSubmissionIssue } from "./lesson-workflow";

describe("fixed five-lesson curriculum",()=>{
  it("keeps the approved five lesson order",()=>{
    expect(lessons.map(lesson=>lesson.title)).toEqual([
      "信息检索的模型","搜索引擎与在线数据库","信息检索的方法","利用检索素材制作海报","单元综合实践",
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
    expect(new Set(lessons.map(lesson=>lesson.starter)).size).toBe(5);
  });
  it("keeps the initial answer card bound to the first task sheet field",()=>{
    expect(lessons.every(lesson=>lesson.fields[0]?.key==="initial")).toBe(true);
  });
  it("uses a distinct sequence of activities for each of the five lessons", () => {
    expect(lessons.map(lesson => lesson.steps[2])).toEqual([
      "完善需求分析卡并记录修改理由",
      "试搜一次，用具体结果说明是否调整",
      "再次检索并比较改进效果",
      "选择一种做初稿，记下选择或修改的理由",
      "对照前后变化，提交个人反思",
    ]);
  });
  it("leads learners back to the second poster idea when both ideas match", () => {
    expect(getSubmissionIssue(lessons[3], { ideaOne: "Ａ 流程图", ideaTwo: "a流程图" })?.key).toBe("ideaTwo");
  });
});

describe("lesson id in the url",()=>{
  it("accepts the fixed five lessons",()=>{
    expect(lessons.map(lesson=>parseLessonId(String(lesson.id)))).toEqual([1,2,3,4,5]);
  });
  it("rejects values outside the fixed curriculum",()=>{
    expect(parseLessonId("0")).toBeNull();
    expect(parseLessonId("6")).toBeNull();
    expect(parseLessonId("3.5")).toBeNull();
    expect(parseLessonId("abc")).toBeNull();
    expect(parseLessonId(undefined)).toBeNull();
  });
});
