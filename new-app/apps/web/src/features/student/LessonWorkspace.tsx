import { useState, type Dispatch, type SetStateAction } from "react";
import { ArrowLeft, Check, ClipboardList, Clock3, Loader2 } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import type { LearningRecord } from "../../lib/api";
import type { LessonStepId } from "../../lib/lesson-steps";
import type { LessonDefinition } from "../../lib/lessons";
import { LessonCompanion } from "./LessonCompanion";
import { LessonContextBlock } from "./LessonContextBlock";
import { LessonStepper } from "./LessonStepper";
import { LessonTaskRail } from "./LessonTaskRail";
import { LessonTaskSheet } from "./LessonTaskSheet";

type SaveState = "idle" | "saving" | "saved" | "error";
const saveLabels: Record<SaveState, string> = {
  idle: "自动保存已开启",
  saving: "保存中",
  saved: "已同步",
  error: "保存失败",
};
type Stage = "explore" | "revise" | "reflect";
type Props = {
  activeRecord: LearningRecord; lesson: LessonDefinition; saveState: SaveState;
  step: LessonStepId; setStep: (step: LessonStepId) => void; busy: boolean;
  initialText: string; setInitialText: (value: string) => void;
  initialKind: "answer" | "difficulty"; setInitialKind: Dispatch<SetStateAction<"answer" | "difficulty">>;
  confirmInitial: () => void; fields: Record<string, string>; setFields: Dispatch<SetStateAction<Record<string, string>>>;
  showHistory: boolean; setShowHistory: Dispatch<SetStateAction<boolean>>;
  continueEditing: () => void; finishLesson: () => void; saveVersion: () => void;
  aiConfigured: boolean; chatStage: Stage; setChatStage: Dispatch<SetStateAction<Stage>>;
  chatText: string; setChatText: (value: string) => void;
  stopChat: () => void; retryChat: (() => void) | undefined;
  sending: boolean; sendMessage: (action?: "message" | "increase" | "fade") => void;
  fadeReason: string; setFadeReason: Dispatch<SetStateAction<string>>;
  onBack: () => void;
};

/**
 * 课程工作区：左侧是本课任务栏，右侧按三步切换工作内容。
 * 第 1 步在学伴面板里写独立初答，第 2 步衔接交流，第 3 步在弹窗中填写任务单。
 */
export function LessonWorkspace(props: Props) {
  const {
    activeRecord, lesson, saveState, busy, step, setStep, initialText, setInitialText, initialKind, setInitialKind,
    confirmInitial, fields, setFields, showHistory, setShowHistory, continueEditing, finishLesson, saveVersion,
    aiConfigured, chatStage, setChatStage, chatText, setChatText, sending, sendMessage, stopChat, retryChat,
    fadeReason, setFadeReason, onBack,
  } = props;
  const [taskSheetOpen, setTaskSheetOpen] = useState(step === 3);
  const submitted = activeRecord.status === "submitted";
  const companion = {
    lesson, record: activeRecord, aiConfigured, busy,
    initialKind, setInitialKind, initialText, setInitialText, confirmInitial,
    chatStage, setChatStage, chatText, setChatText, sending, sendMessage, stopChat, retryChat,
    fadeReason, setFadeReason,
  };
  return (
    <main className="lesson-viewport page-home-width pb-6">
      <div className="app-glass-light mb-5 flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 xl:shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack} disabled={busy} aria-label="返回课程列表"><ArrowLeft size={18} /></Button>
          <div><div className="text-xs text-muted-foreground">互联网信息检索 / 第 {lesson.id} 课</div><h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{lesson.title}</h1></div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            {saveState === "saving" ? <Loader2 size={13} className="animate-spin" /> : saveState === "saved" ? <Check size={13} className="text-emerald-600" /> : <Clock3 size={13} />}
            {saveLabels[saveState]}
          </span>
          <Badge variant={submitted ? "success" : "muted"}>{submitted ? "已提交" : "草稿"}</Badge>
        </div>
      </div>
      <div className="xl:shrink-0">
        <LessonStepper lesson={lesson} record={activeRecord} step={step} setStep={next => {
          setTaskSheetOpen(next === 3);
          setStep(next);
        }} />
      </div>
      {lesson.id > 1 && (
        <div className="mt-5 xl:shrink-0">
          <LessonContextBlock record={activeRecord} />
        </div>
      )}
      <div className="lesson-grid mt-5 grid items-start gap-5">
        <LessonTaskRail lesson={lesson} />
        <div className="lesson-panel-cell min-w-0 space-y-5">
          {step === 3 && (
            <div className="app-glass flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 xl:shrink-0">
              <h2 className="text-sm font-semibold">学习任务单</h2>
              <Button size="sm" aria-haspopup="dialog" onClick={() => setTaskSheetOpen(true)}>
                <ClipboardList size={16} aria-hidden="true" />{submitted ? "查看任务单" : "打开任务单"}
              </Button>
            </div>
          )}
          <LessonCompanion {...companion} />
        </div>
      </div>
      {step === 3 && taskSheetOpen && (
        <LessonTaskSheet
          lesson={lesson}
          record={activeRecord}
          fields={fields}
          setFields={setFields}
          showHistory={showHistory}
          setShowHistory={setShowHistory}
          busy={busy}
          saveStatus={saveLabels[saveState]}
          setChatStage={setChatStage}
          saveVersion={saveVersion}
          finishLesson={finishLesson}
          continueEditing={continueEditing}
          onClose={() => setTaskSheetOpen(false)}
        />
      )}
    </main>
  );
}
