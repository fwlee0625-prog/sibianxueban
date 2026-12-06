/**
 * 学生端课时的固定三步流程：写独立初答 → 交流并完善想法 → 提交任务单。
 * 这里只放纯逻辑，供界面与测试共用；实际内容渲染在 features/student/LessonWorkspace.tsx。
 */
export type LessonStepId = 1 | 2 | 3;

export type LessonStep = {
  id: LessonStepId;
  label: string;
};

export const lessonSteps: LessonStep[] = [
  { id: 1, label: "写下独立初答" },
  { id: 2, label: "交流并完善想法" },
  { id: 3, label: "提交任务单" },
];

/** 判断步骤所需的最小记录信息。 */
export type StepRecord = {
  status: "draft" | "submitted";
  initialAttempt?: { text: string } | undefined;
};

/**
 * 打开课时时的默认步骤：没有初答从第 1 步开始，已有初答进入第 2 步交流，已提交直接看第 3 步。
 */
export const initialStep = (record: StepRecord | null | undefined): LessonStepId => {
  if (record?.status === "submitted") return 3;
  return record?.initialAttempt ? 2 : 1;
};

/** 第 2、3 步都要先确认独立初答；服务端提交任务单同样要求初答（INITIAL_REQUIRED）。 */
export const canEnterStep = (step: LessonStepId, record: StepRecord | null | undefined): boolean => {
  if (step === 1) return true;
  return Boolean(record?.initialAttempt || record?.status === "submitted");
};

export type StepState = "done" | "active" | "pending" | "locked";

/** 步骤条上的显示状态：已完成 / 当前 / 可前往 / 未解锁。 */
export const stepState = (step: LessonStepId, current: LessonStepId, record: StepRecord | null | undefined): StepState => {
  if (!canEnterStep(step, record)) return "locked";
  if (step < current) return "done";
  if (step === current) return "active";
  return "pending";
};

/** 当前步骤在页面上的引导文案。 */
export const stepGuide = (step: LessonStepId, record: StepRecord | null | undefined): { title: string; hint: string } => {
  const hasInitial = Boolean(record?.initialAttempt);
  const submitted = record?.status === "submitted";
  if (step === 1) {
    return hasInitial
      ? { title: "第 1 步：写独立初答", hint: "独立初答已确认，不能覆盖。你可以回第 2 步继续和学伴交流。" }
      : { title: "第 1 步：写独立初答", hint: "现在做第 1 步：在下方写出自己的想法或具体困难。" };
  }
  if (step === 2) {
    return { title: "第 2 步：交流并完善想法", hint: "现在做第 2 步：与学伴交流，把自己的想法讲清楚，再进入任务单。" };
  }
  return submitted
    ? { title: "第 3 步：提交任务单", hint: "本课任务单已提交，过程与历史版本都已保留。" }
    : { title: "第 3 步：提交任务单", hint: "现在做第 3 步：补全任务单，点击底部“提交任务”。" };
};
