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
const stageNames: Record<ChatStage, string> = { explore: "想一想", revise: "改一改", reflect: "回头看看" };
const stageKeys: ChatStage[] = ["explore", "revise", "reflect"];
/** 按提示级别显示学生易懂的名称。 */
const levelNames = ["自己先想", "问个问题", "给点线索", "看个例子"];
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
        <Badge variant="outline">{levelNames[record.level] ?? "自己先想"}</Badge>
      </div>
      {!aiConfigured && (
        <div className="shrink-0 border-b bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
          学伴暂时不能聊天。你可以先做任务单，请老师开启对话。
        </div>
      )}
      <ScrollArea ref={scroll} role="region" aria-label="学伴对话区" className="lesson-chat space-y-4 bg-muted/40 p-4">
        {hasInitial
          ? <details className="app-inset group p-4">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-700">
                <Lock size={15} className="text-emerald-700" />
                {record.initialAttempt?.provenance === "legacy" ? "已保留历史补记" : "已保存第一次的想法"}
                <span className="text-xs font-normal text-muted-foreground">{record.initialAttempt ? new Date(record.initialAttempt.time).toLocaleString() : ""}</span>
              </summary>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{record.initialAttempt?.text}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {record.initialAttempt?.provenance === "legacy"
                  ? "这段话是在已有学伴回复后补写的。"
                  : "第一次写的内容会保留。后来想到的内容可以写进任务单。"}
              </p>
            </details>
          : <section className="app-inset p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg app-icon-tile"><ClipboardList size={16} /></span>
                <div>
                  <strong className="block text-sm text-foreground">{historical ? "补记这次的初步想法" : "先留下自己的第一步"}</strong>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{historical ? "这份旧记录里还没有你第一次写的想法。补写后就能继续。" : "先自己试一试，再和学伴聊。想不出来时，可以写清楚卡在哪一步。"}</p>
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
                aria-label="我的初步想法或遇到的困难"
                disabled={busy || submitted}
                maxLength={5000}
                value={initialText}
                onChange={event => setInitialText(event.target.value)}
                placeholder={initialKind === "answer"
                  ? lesson.fields[0].placeholder
                  : "我试过……，做到……这一步时卡住了，因为……"}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">写清你试过什么，或卡在哪一步。保存后，原文会保留。</span>
                <Button size="sm" onClick={confirmInitial} disabled={busy || submitted || !initialText.trim()}>
                  <Check size={14} />保存我的想法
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
          <span className="text-[11px] text-muted-foreground">提示级别 {record.level}</span>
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
            ? "先在上面写下并保存你的想法，或说清卡在哪里。"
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
        {sending && <Button size="sm" variant="outline" onClick={stopChat}>停止回复</Button>}
        {retryChat && !submitted && <Button size="sm" variant="outline" disabled={!canSend} onClick={retryChat}>重试上条消息</Button>}
        {fadeOpen && record.level > 0 && !submitted && (
          <div className="space-y-2">
            <label htmlFor="fade-reason" className="text-sm">你现在能自己做哪一步？怎么知道自己能做了？</label>
            <Textarea id="fade-reason" rows={2} maxLength={1000} disabled={busy} value={fadeReason} onChange={event => setFadeReason(event.target.value)} placeholder="例如：我已经能找到两份资料是谁发的，接下来想自己找原文。" />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setFadeOpen(false)}>暂不调整</Button>
              <Button size="sm" variant="outline" disabled={!canSend || !fadeReason.trim()} onClick={() => sendMessage("fade")}>确认减少提示</Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          {aiConfigured && <span>Enter 发送 · Shift + Enter 换行</span>}
          <span>看完提示，先试一试。有困难再问。</span>
        </div>
      </div>
      <div className="flex shrink-0 items-start gap-2 border-t px-5 py-3 text-xs leading-5 text-muted-foreground"><PanelRight size={14} className="mt-0.5 shrink-0" />想聊一条资料时，把你实际搜到的标题、出处或相关内容发给学伴，一起看看它能说明什么。网页需要你自己打开查看。</div>
    </Card>
  );
}
