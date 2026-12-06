import { Check, ChevronRight } from "lucide-react";
import { lessonSteps, stepState, type LessonStepId } from "../../lib/lesson-steps";
import type { LearningRecord } from "../../lib/api";
import type { LessonDefinition } from "../../lib/lessons";

type Props = {
  record: LearningRecord;
  lesson: LessonDefinition;
  step: LessonStepId;
  setStep: (step: LessonStepId) => void;
};

/**
 * 三步导航，副标题显示每课的具体学习活动。
 * 点任意已解锁的步骤即可切换，第三步同时打开任务单。
 */
export function LessonStepper({ lesson, record, step, setStep }: Props) {
  return (
    <ol className="grid gap-2 sm:grid-cols-3" aria-label="本课学习步骤">
      {lessonSteps.map(item => {
        const state = stepState(item.id, step, record);
        const switchable = state !== "locked" && (state !== "active" || item.id === 3);
        return (
          <li key={item.id} className="min-w-0">
            <button
              type="button"
              onClick={() => setStep(item.id)}
              disabled={state === "locked"}
              aria-current={state === "active" ? "step" : undefined}
              aria-haspopup={item.id === 3 ? "dialog" : undefined}
              className={`flex h-full w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left motion-safe:transition-colors ${
                state === "active" ? "border-transparent bg-primary text-primary-foreground shadow-sm"
                  : state === "done" ? "border-white/90 bg-white/75 text-foreground hover:bg-accent"
                    : state === "pending" ? "border-white/90 bg-white/65 text-foreground hover:bg-accent"
                      : "border-white/70 bg-muted/65 text-muted-foreground"}`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                state === "active" ? "bg-[var(--app-highlight)] text-[var(--app-highlight-ink)]"
                  : state === "done" ? "bg-[var(--app-icon-green)] text-[var(--app-icon-green-ink)]"
                    : state === "pending" ? "bg-secondary text-foreground"
                      : "bg-secondary text-muted-foreground"}`}>
                {state === "done" ? <Check size={14} /> : item.id}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium leading-5">{item.label}</span>
                <span className="block text-xs leading-5 opacity-80">{lesson.steps[item.id - 1]}</span>
              </span>
              {switchable && <ChevronRight size={16} className={state === "active" ? "shrink-0 text-primary-foreground" : "shrink-0 text-muted-foreground"} />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
