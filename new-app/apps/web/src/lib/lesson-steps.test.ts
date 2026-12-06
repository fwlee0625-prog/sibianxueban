import { describe, expect, it } from "vitest";
import { canEnterStep, initialStep, lessonSteps, stepGuide, stepState, type StepRecord } from "./lesson-steps";

const draftWithoutAttempt: StepRecord = { status: "draft" };
const draftWithAttempt: StepRecord = { status: "draft", initialAttempt: { text: "我想弄清楚同学对 AI 的误解" } };
const submitted: StepRecord = { status: "submitted", initialAttempt: { text: "我想弄清楚同学对 AI 的误解" } };

describe("student lesson steps", () => {
  it("keeps the three fixed steps in order", () => {
    expect(lessonSteps.map(step => step.id)).toEqual([1, 2, 3]);
    expect(lessonSteps.map(step => step.label)).toEqual(["写下独立初答", "交流并完善想法", "提交任务单"]);
  });

  it("opens a fresh lesson on the first step", () => {
    expect(initialStep(draftWithoutAttempt)).toBe(1);
    expect(initialStep(null)).toBe(1);
  });

  it("resumes a draft with an initial attempt on the discussion step", () => {
    expect(initialStep(draftWithAttempt)).toBe(2);
  });

  it("opens a submitted lesson on the task sheet step", () => {
    expect(initialStep(submitted)).toBe(3);
  });

  it("locks the discussion and task sheet steps until the initial attempt is confirmed", () => {
    expect(canEnterStep(1, draftWithoutAttempt)).toBe(true);
    expect(canEnterStep(2, draftWithoutAttempt)).toBe(false);
    expect(canEnterStep(3, draftWithoutAttempt)).toBe(false);
    expect(canEnterStep(2, draftWithAttempt)).toBe(true);
    expect(canEnterStep(3, draftWithAttempt)).toBe(true);
  });

  it("marks finished steps as done and the current step as active", () => {
    expect(stepState(1, 2, draftWithAttempt)).toBe("done");
    expect(stepState(2, 2, draftWithAttempt)).toBe("active");
    expect(stepState(3, 2, draftWithAttempt)).toBe("pending");
    expect(stepState(2, 1, draftWithoutAttempt)).toBe("locked");
  });

  it("guides each step with the action expected right now", () => {
    expect(stepGuide(1, draftWithoutAttempt).hint).toContain("第 1 步");
    expect(stepGuide(2, draftWithAttempt).hint).toContain("第 2 步");
    expect(stepGuide(3, draftWithAttempt).hint).toContain("第 3 步");
    expect(stepGuide(3, submitted).hint).toContain("已提交");
  });
});
