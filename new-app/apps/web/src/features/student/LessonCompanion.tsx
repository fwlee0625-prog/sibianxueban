import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { BrainCircuit, Check, ClipboardList, Loader2, Lock, PanelRight, Send, Sparkles, UserRound } from "lucide-react";
import { BrandMark } from "../../components/BrandMark";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { ScrollArea } from "../../components/ui/scroll-area";
import { Textarea } from "../../components/ui/textarea";
import type { ChatRequest, LearningMessage, LearningRecord } from "../../lib/api";
import type { LessonDefinition } from "../../lib/lessons";

type ChatStage = ChatRequest["stage"];
const stageNames: Record<ChatStage, string> = { explore: "探究", revise: "修改", reflect: "反思" };
const stageKeys: ChatStage[] = ["explore", "revise", "reflect"];
/** 分层提示名称，与 PRD 4.6 的四级提示一致。 */
const levelNames = ["自主思考", "启发提问", "关键线索", "相似示例"];
function messageLabel(message: LearningMessage) {
  if (message.source === "control") return "学习操作";
  if (message.source === "starter") return "思辨学伴 · 任务开场";
  if (message.source === "ai") return `思辨学伴 · ${levelNames[message.level ?? 0]}`;
  if (message.source === "student") return "我的想法";
  return message.role === "assistant" ? "导入/旧版未核验回复" : "旧版未分类发言";
}

type Props = {
  lesson: LessonDefinition;
  record: LearningRecord;
  aiConfigured: boolean;
  busy: boolean;
  /** 窄栏（第三步）用更紧凑的对话区高度。 */
  initialKind: "answer" | "difficulty";
  setInitialKind: Dispatch<SetStateAction<"answer" | "difficulty">>;
  initialText: string;
  setInitialText: (value: string) => void;
  confirmInitial: () => void;
  chatStage: ChatStage;
  setChatStage: Dispatch<SetStateAction<ChatStage>>;
  chatText: string;
  setChatText: (value: string) => void;
  sending: boolean;
  sendMessage: (action?: "message" | "increase" | "fade") => void;
  stopChat: () => void;
  retryChat: (() => void) | undefined;
  fadeReason: string;
  setFadeReason: Dispatch<SetStateAction<string>>;
};

/**
 * 学伴工作区：对话区顶部是独立初答卡片，之后是任务开场与历史对话，底部是输入区。
 * 第 1 步时输入区保持可见但禁用，并提示先保存独立初答。
 */
export function LessonCompanion(props: Props) {
  const { lesson, record, aiConfigured, busy, initialKind, setInitialKind, initialText, setInitialText, confirmInitial, chatStage, setChatStage, chatText, setChatText, sending, sendMessage, stopChat, retryChat, fadeReason, setFadeReason } = props;
  const hasInitial = Boolean(record.initialAttempt);
  const submitted = record.status === "submitted";
  const historical = record.messages.some(message => message.role === "assistant" && message.source !== "starter");
  const [fadeOpen, setFadeOpen] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hasInitial && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [hasInitial, record.messages.length, sending]);
  useEffect(() => {
    if (record.level === 0) setFadeOpen(false);
  }, [record.level]);
  const canWrite = hasInitial && !submitted && !busy;
  const canSend = aiConfigured && canWrite;
  return (
    <Card className="lesson-panel">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
        <div className="flex items-center gap-3">
          <BrandMark className="size-9" />
          <span>
            <strong className="block text-sm">思辨学伴</strong>
            <span className="block text-xs text-muted-foreground">{aiConfigured ? "准备好陪你想一想" : "课程任务已就绪"}</span>
          </span>
        </div>
        <Badge variant="outline">{levelNames[record.level] ?? "自主思考"}</Badge>
      </div>
      {!aiConfigured && (
        <div className="shrink-0 border-b bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
          AI 服务尚未配置。你仍可以完成任务单，配置 DeepSeek Key 后即可启用对话。
        </div>
      )}
      <ScrollArea ref={scroll} role="region" aria-label="学伴对话区" className="lesson-chat space-y-4 bg-muted/40 p-4">
        {hasInitial
          ? <details className="app-inset group p-4">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-700">
                <Lock size={15} className="text-emerald-700" />
                {record.initialAttempt?.provenance === "legacy" ? "已保留历史补记" : "已保留独立初答"}
                <span className="text-xs font-normal text-muted-foreground">{record.initialAttempt ? new Date(record.initialAttempt.time).toLocaleString() : ""}</span>
              </summary>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{record.initialAttempt?.text}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {record.initialAttempt?.provenance === "legacy"
                  ? "旧记录已有学伴回复，本次补记不计作获得帮助前的独立表现。"
                  : "这份原文会保留。后续修改请写入任务单中的完善方案。"}
              </p>
            </details>
          : <section className="app-inset p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg app-icon-tile"><ClipboardList size={16} /></span>
                <div>
                  <strong className="block text-sm text-foreground">{historical ? "补记这次的初步想法" : "先留下自己的第一步"}</strong>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{historical ? "这份旧记录还没有初答快照，补记后可继续学习。" : "独立尝试，再与学伴交流。还没有思路也可以具体说明卡在哪里。"}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                  <input type="radio" name="initial-kind" disabled={busy || submitted} checked={initialKind === "answer"} onChange={() => setInitialKind("answer")} className="accent-primary" />
                  我的初步想法
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                  <input type="radio" name="initial-kind" disabled={busy || submitted} checked={initialKind === "difficulty"} onChange={() => setInitialKind("difficulty")} className="accent-primary" />
                  我具体遇到的困难
                </label>
              </div>
              <Textarea
                rows={4}
                className="mt-3"
                aria-label="独立初答或具体困难"
                disabled={busy || submitted}
                maxLength={5000}
                value={initialText}
                onChange={event => setInitialText(event.target.value)}
                placeholder={initialKind === "answer"
                  ? lesson.fields[0].placeholder
                  : "我已经尝试了什么？具体卡在哪一步？请不要只写“不会”。"}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">至少写清一项尝试或具体困难，保存后保留原文。</span>
                <Button size="sm" onClick={confirmInitial} disabled={busy || submitted || !initialText.trim()}>
                  <Check size={14} />保存初答，开始交流
                </Button>
              </div>
            </section>}
        {!record.messages.some(message => message.source === "starter") && <div className="flex gap-2">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm"><BrainCircuit size={15} /></span>
          <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-white/90 bg-white/80 px-3.5 py-3">
            <div className="text-[10px] text-muted-foreground">思辨学伴 · 任务开场</div>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{lesson.starter}</p>
          </div>
        </div>}
        {record.messages.map(message => (
          <div key={message.id} className={`flex gap-2 ${message.role === "user" ? "justify-end" : ""}`}>
            {message.role === "assistant" && <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm"><BrainCircuit size={15} /></span>}
            <div className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-sm leading-6 ${message.role === "user" ? "rounded-tr-sm bg-primary text-primary-foreground" : "rounded-tl-sm border border-white/90 bg-white/80 text-slate-700"}`}>
              <p className="whitespace-pre-wrap">{message.content}</p>
              <div className={`mt-2 text-[10px] ${message.role === "user" ? "text-slate-300" : "text-muted-foreground"}`}>
                {messageLabel(message)} · {new Date(message.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
            {message.role === "user" && <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600"><UserRound size={15} /></span>}
          </div>
        ))}
        {sending && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 size={14} className="animate-spin" />学伴正在整理思路…</div>}
      </ScrollArea>
      <div className="shrink-0 space-y-3 border-t p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 rounded-full bg-secondary p-1">
            {stageKeys.map(stage => (
              <button key={stage} type="button" disabled={!canWrite} aria-pressed={chatStage === stage} onClick={() => setChatStage(stage)} className={`rounded-full px-2.5 py-1.5 text-xs ${chatStage === stage ? "bg-primary font-medium text-primary-foreground shadow-sm" : "text-slate-500"}`}>{stageNames[stage]}</button>
            ))}
          </div>
          <span className="text-[11px] text-muted-foreground">当前提示等级 {record.level}</span>
        </div>
        <Textarea
          rows={3}
          aria-label="输入你的想法"
          maxLength={4000}
          disabled={!canWrite}
          value={chatText}
          onChange={event => setChatText(event.target.value)}
          onKeyDown={event => {
            if (canSend && event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              sendMessage();
            }
          }}
          placeholder={!hasInitial
            ? "请先在上方写下并保存独立初答或具体困难。"
            : submitted
              ? "本课已提交，继续修改后可恢复对话"
              : "写下你的想法或具体遇到的困难…"}
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={!canSend || record.level >= 3} onClick={() => sendMessage("increase")}><Sparkles size={13} />我需要提示</Button>
            <Button size="sm" variant="ghost" disabled={!canSend || record.level === 0} onClick={() => setFadeOpen(true)}>减少提示，自己试试</Button>
          </div>
          <Button size="sm" disabled={!canSend || !chatText.trim()} onClick={() => sendMessage()}>
            {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}发送
          </Button>
        </div>
        {sending && <Button size="sm" variant="outline" onClick={stopChat}>停止生成</Button>}
        {retryChat && !submitted && <Button size="sm" variant="outline" disabled={!canSend} onClick={retryChat}>重试上条消息</Button>}
        {fadeOpen && record.level > 0 && !submitted && (
          <div className="space-y-2">
            <label htmlFor="fade-reason" className="text-sm">说说你现在能独立做什么，以及你的判断依据。</label>
            <Textarea id="fade-reason" rows={2} maxLength={1000} disabled={busy} value={fadeReason} onChange={event => setFadeReason(event.target.value)} placeholder="例如：我已经能按发布者和证据比较两份资料，接下来准备自己核查……" />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setFadeOpen(false)}>暂不调整</Button>
              <Button size="sm" variant="outline" disabled={!canSend || !fadeReason.trim()} onClick={() => sendMessage("fade")}>确认减少提示</Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>{aiConfigured ? "Enter 发送 · Shift + Enter 换行" : "学伴对话尚未连接，请老师在设置中配置 API。任务单可继续填写。"}</span>
          <span>提示之后，尝试一次再问一遍</span>
        </div>
      </div>
      <div className="flex shrink-0 items-start gap-2 border-t px-5 py-3 text-xs leading-5 text-muted-foreground"><PanelRight size={14} className="mt-0.5 shrink-0" />AI 学伴不会替你核验网页，也不会自动评分。请把实际检索到的资料和证据带进讨论。</div>
    </Card>
  );
}
