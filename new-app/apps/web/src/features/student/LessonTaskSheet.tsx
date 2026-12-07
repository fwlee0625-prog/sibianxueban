import { useLayoutEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { BookOpen, Check, FileClock, X } from "lucide-react";
import { useNotice } from "../../app/providers/notice-provider";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { ScrollArea } from "../../components/ui/scroll-area";
import { Textarea } from "../../components/ui/textarea";
import { Toast } from "../../components/ui/toast";
import type { ChatRequest, LearningRecord } from "../../lib/api";
import type { LessonDefinition } from "../../lib/lessons";

type Props = {
  lesson: LessonDefinition;
  record: LearningRecord;
  fields: Record<string, string>;
  setFields: Dispatch<SetStateAction<Record<string, string>>>;
  showHistory: boolean;
  setShowHistory: Dispatch<SetStateAction<boolean>>;
  busy: boolean;
  saveStatus: string;
  setChatStage: (stage: ChatRequest["stage"]) => void;
  saveVersion: () => void;
  finishLesson: () => void;
  continueEditing: () => void;
  onClose: () => void;
};

const versionLabels: Record<string, string> = {
  created: "开始记录", edited: "自动保存", saved: "手动保存", submitted: "提交任务", reopened: "重新修改",
};
const eventLabels: Record<string, string> = {
  initial_confirmed: "确认初答", context_confirmed: "确认前课成果", context_synced: "自动带入前课成果", scaffold_increase: "增加提示",
  scaffold_fade: "减少提示", stage_changed: "切换交流阶段", version_saved: "保存修改版本",
  submitted: "提交任务", reopened: "重新修改",
};

export function LessonTaskSheet({ lesson, record, fields, setFields, showHistory, setShowHistory, busy, saveStatus, setChatStage, saveVersion, finishLesson, continueEditing, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { notice, clearNotice } = useNotice();
  const submitted = record.status === "submitted";

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    titleRef.current?.focus();
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby="lesson-task-title" onClose={onClose}
      className="app-glass-strong lesson-task-dialog m-auto overflow-hidden p-0 text-foreground">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 id="lesson-task-title" ref={titleRef} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold outline-none">
            <BookOpen size={19} aria-hidden="true" />学习任务单
          </h2>
          <p className="mt-1 text-xs text-muted-foreground" role="status">
            第 {lesson.id} 课 · {submitted ? "已提交" : saveStatus}
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label="关闭任务单"
          onClick={() => dialogRef.current?.close()}>
          <X size={19} aria-hidden="true" />
        </Button>
      </header>
      <div>
        {notice && <Toast className="mx-4 mb-1 mt-3 w-auto sm:mx-6" tone={notice.tone} onClose={clearNotice}>{notice.message}</Toast>}
      </div>
      <ScrollArea role="region" aria-label="任务单填写区" className="space-y-5 px-4 py-4 sm:px-6">
        {lesson.fields.map((field, index) => {
          const original = field.key === "initial" ? record.initialAttempt : undefined;
          return (
            <div key={field.key} className="space-y-2">
              <label htmlFor={`field-${field.key}`} className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">{index + 1}</span>
                {field.label}<span className="text-xs font-normal text-slate-500">{original ? "原文已保留" : "必填"}</span>
              </label>
              <Textarea
                id={`field-${field.key}`}
                rows={field.key === "initial" ? 3 : 4}
                readOnly={submitted || Boolean(original)}
                disabled={busy}
                maxLength={5000}
                value={original?.text ?? fields[field.key] ?? ""}
                onFocus={() => setChatStage(index === 0 ? "explore" : index === lesson.fields.length - 1 ? "reflect" : "revise")}
                onChange={event => setFields(current => ({ ...current, [field.key]: event.target.value }))}
                placeholder={field.placeholder}
              />
            </div>
          );
        })}
        <p className="text-xs leading-5 text-slate-600">你第一次写的内容会保留。把后来想到的内容写在任务单对应的栏里。引用资料时，写清标题、是谁发布的、在哪里能找到。交海报时可以写文件名或作品链接。</p>
        <Button variant="outline" size="sm" aria-expanded={showHistory} onClick={() => setShowHistory(value => !value)}>
          <FileClock size={15} />{showHistory ? "收起修改历史" : "查看修改历史"}（{record.revisions.length} 版）
        </Button>
        {showHistory && (
          <div className="app-inset space-y-4 p-4">
            {record.initialAttempt && (
              <section>
                <h3 className="text-sm font-semibold">{record.initialAttempt.provenance === "legacy" ? "历史补记" : "和学伴交流前写下的想法"}</h3>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{record.initialAttempt.text}</p>
              </section>
            )}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">任务单版本</h3>
              {record.revisions.length === 0 && <p className="text-xs text-slate-600">保存任务单后，版本会出现在这里。</p>}
              {record.revisions.slice().reverse().map((revision, index) => (
                <details key={revision.id} className="rounded-xl border border-white/90 bg-white/65 p-3">
                  <summary className="cursor-pointer text-sm">
                    第 {record.revisions.length - index} 版 · {versionLabels[revision.reason] ?? revision.reason}
                    <Badge className="ml-2" variant="outline">{revision.status === "submitted" ? "已提交" : "草稿"}</Badge>
                    <time className="mt-1 block text-xs text-slate-500" dateTime={revision.time}>{new Date(revision.time).toLocaleString()}</time>
                  </summary>
                  <dl className="mt-3 space-y-2">
                    {lesson.fields.map(field => (
                      <div key={field.key}>
                        <dt className="text-xs font-medium">{field.label}</dt>
                        <dd className="whitespace-pre-wrap break-words text-sm text-slate-600">{revision.fields[field.key] || "尚未填写"}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              ))}
            </section>
            <section>
              <h3 className="text-sm font-semibold">学习操作</h3>
              {record.events.length === 0 && <p className="mt-2 text-xs text-slate-600">还没有学习操作记录。</p>}
              <ol className="mt-2 space-y-2">
                {record.events.map(event => (
                  <li key={event.id} className="border-b pb-2 text-xs text-slate-600 last:border-0">
                    <strong className="text-slate-800">{eventLabels[event.type] ?? event.type}</strong>
                    {event.fromLevel !== undefined && event.toLevel !== undefined && <span>（{event.fromLevel} → {event.toLevel} 级）</span>}
                    <time className="ml-2" dateTime={event.time}>{new Date(event.time).toLocaleString()}</time>
                    {event.detail && <p className="mt-1 whitespace-pre-wrap break-words">{event.detail}</p>}
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </ScrollArea>
      <footer className="flex flex-wrap justify-end gap-2 border-t px-4 py-3 sm:px-6">
        {submitted ? <Button type="button" disabled={busy} onClick={continueEditing}>重新修改</Button> : (
          <>
            <Button type="button" variant="outline" disabled={busy} onClick={saveVersion}>保存修改版本</Button>
            <Button type="button" disabled={busy} onClick={finishLesson}><Check size={15} />提交任务</Button>
          </>
        )}
      </footer>
    </dialog>
  );
}
