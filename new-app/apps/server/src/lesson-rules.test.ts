import { describe, expect, it } from "vitest";
import { getLessonRule, lessonRules, meaningfulAttempt, validAccessibleStudentCode, validActiveLessonId, validLegacyStudentCode, validLessonId, validStudentCode } from "./lesson-rules.js";

describe("lesson domain rules",()=>{
  it("keeps four active lessons and the archived record definition",()=>{
    expect(lessonRules.map(lesson=>lesson.id)).toEqual([1,2,3,4]);
    expect(validActiveLessonId(5)).toBe(false);
    expect(getLessonRule(5).title).toContain("单元综合实践");
  });
  it("uses a separate two-concept field pair for the poster lesson",()=>{
    const poster=lessonRules.find(lesson=>lesson.id===4)!;
    expect(poster.fields.map(field=>field.key)).toContain("ideaOne");
    expect(poster.fields.map(field=>field.key)).toContain("ideaTwo");
  });
  it("validates learner identifiers and lesson ids",()=>{
    expect(validStudentCode("S2026_01")).toBe(true);
    expect(validStudentCode("")).toBe(false);
    expect(validStudentCode("lowercase")).toBe(false);
    expect(validLegacyStudentCode("old_student")).toBe(true);
    expect(validLegacyStudentCode("旧版编号")).toBe(true);
    expect(validAccessibleStudentCode("old_student")).toBe(true);
    expect(validStudentCode("student code")).toBe(false);
    expect(validLessonId(5)).toBe(true);
    expect(validLessonId(6)).toBe(false);
  });
  it("rejects short or request-only initial answers",()=>{
    expect(meaningfulAttempt("不知道")).toBe(false);
    expect(meaningfulAttempt("请给我更多提示")).toBe(false);
    expect(meaningfulAttempt("我想帮助同学辨别网络谣言，先核查信息来源")).toBe(true);
  });
});
