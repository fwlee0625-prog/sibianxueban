import type { Dispatch, SetStateAction } from "react";
import { ArrowLeft, ArrowRight, BookOpen, BrainCircuit, Check, CheckCircle2, CircleHelp, Clock3, FileClock, Loader2, PanelRight, Send, Sparkles, UserRound } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Textarea } from "../../components/ui/textarea";
import type { LearningRecord } from "../../lib/api";
import { lessons, type LessonDefinition } from "../../lib/lessons";

type SaveState = "idle" | "saving" | "saved" | "error";
type Stage = "explore" | "revise" | "reflect";
const stageNames:Record<Stage,string>={explore:"探究",revise:"修改",reflect:"反思"};
const stageKeys:Stage[]=["explore","revise","reflect"];
type Props = {
  activeRecord:LearningRecord; lesson:LessonDefinition; saveState:SaveState;
  initialText:string; setInitialText:Dispatch<SetStateAction<string>>;
  initialKind:"answer"|"difficulty"; setInitialKind:Dispatch<SetStateAction<"answer"|"difficulty">>;
  confirmInitial:()=>void; fields:Record<string,string>; setFields:Dispatch<SetStateAction<Record<string,string>>>;
  showHistory:boolean; setShowHistory:Dispatch<SetStateAction<boolean>>;
  continueEditing:()=>void; finishLesson:()=>void;
  priorRecords:LearningRecord[]; selectedContextIds:string[]; setSelectedContextIds:Dispatch<SetStateAction<string[]>>;
  contextSaving:boolean; confirmPreviousContext:()=>void;
  aiConfigured:boolean; chatStage:Stage; setChatStage:Dispatch<SetStateAction<Stage>>;
  chatText:string; setChatText:Dispatch<SetStateAction<string>>;
  sending:boolean; sendMessage:(action?:"message"|"increase"|"fade")=>void;
  fadeReason:string; setFadeReason:Dispatch<SetStateAction<string>>;
  onBack:()=>void;
};

export function LessonWorkspace(props:Props){
  const {activeRecord,lesson,saveState,initialText,setInitialText,initialKind,setInitialKind,confirmInitial,fields,setFields,showHistory,setShowHistory,continueEditing,finishLesson,priorRecords,selectedContextIds,setSelectedContextIds,contextSaving,confirmPreviousContext,aiConfigured,chatStage,setChatStage,chatText,setChatText,sending,sendMessage,fadeReason,setFadeReason,onBack}=props;
  return (<main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Button variant="ghost" size="icon" onClick={onBack} aria-label="返回课程列表"><ArrowLeft size={18}/></Button><div><div className="text-xs text-slate-400">互联网信息检索 / 第 {lesson.id} 课</div><h1 className="mt-1 text-xl font-semibold">{lesson.title}</h1></div></div>
        <div className="flex items-center gap-2 text-xs text-slate-500"><span className="flex items-center gap-1">{saveState==="saving"?<Loader2 size={13} className="animate-spin"/>:saveState==="saved"?<Check size={13} className="text-emerald-600"/>:<Clock3 size={13}/>} {saveState==="saving"?"保存中":saveState==="saved"?"已同步":saveState==="error"?"保存失败":"自动保存已开启"}</span><Badge variant={activeRecord.status==="submitted"?"success":"muted"}>{activeRecord.status==="submitted"?"已提交":"草稿"}</Badge></div>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]">
        <section className="space-y-5">
          <Card><CardContent className="space-y-4 pt-6">
            <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">本课重点 · {lesson.dimension}</Badge><Badge variant="secondary">成果 · {lesson.outcome}</Badge></div>
            <h2 className="text-lg font-semibold">本课任务</h2><p className="text-sm leading-7 text-slate-600">{lesson.task}</p>
            <div className="rounded-xl bg-slate-50 p-4"><div className="mb-2 flex items-center gap-2 text-sm font-semibold"><CircleHelp size={16} className="text-slate-500"/>学习提示</div><p className="text-sm leading-6 text-slate-600">{lesson.overview}</p></div>
          </CardContent></Card>
          {!activeRecord.initialAttempt&&<Card className="border-slate-300"><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Sparkles size={17}/>先完成独立初答</CardTitle><p className="text-sm text-slate-500">在获得 AI 帮助前，先留下自己的想法或具体困难。至少8个有效字，确认后不能覆盖。</p></CardHeader><CardContent className="space-y-3">
            <div className="flex gap-2"><Button size="sm" variant={initialKind==="answer"?"secondary":"outline"} onClick={()=>setInitialKind("answer")}>我的初步想法</Button><Button size="sm" variant={initialKind==="difficulty"?"secondary":"outline"} onClick={()=>setInitialKind("difficulty")}>我遇到的困难</Button></div>
            <Textarea rows={4} value={initialText} onChange={event=>setInitialText(event.target.value)} placeholder="先写下你现在的理解、判断，或者具体卡住的地方……"/>
            <div className="flex justify-end"><Button onClick={()=>void confirmInitial()} disabled={initialText.trim().length<8}>确认并保存初答</Button></div>
          </CardContent></Card>}
          {activeRecord.initialAttempt&&<Card><CardContent className="pt-5"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm font-semibold"><CheckCircle2 size={16} className="text-emerald-600"/>独立初答已确认</div><Badge variant="outline">{activeRecord.initialAttempt.provenance==="legacy"?"历史补录":"AI介入前"}</Badge></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{activeRecord.initialAttempt.text}</p></CardContent></Card>}
          <Card><CardHeader className="pb-3"><CardTitle className="flex items-center justify-between text-base"><span className="flex items-center gap-2"><BookOpen size={17}/>学习任务单</span><span className="text-xs font-normal text-slate-400">填写过程自动保存</span></CardTitle></CardHeader><CardContent className="space-y-5">
            {lesson.fields.map((field,index)=><div key={field.key} className="space-y-2"><label htmlFor={`field-${field.key}`} className="flex items-center gap-2 text-sm font-medium"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">{index+1}</span>{field.label}<span className="text-xs font-normal text-slate-400">必填</span></label><Textarea id={`field-${field.key}`} rows={field.key==="initial"?3:4} disabled={activeRecord.status==="submitted"} value={fields[field.key]??""} onChange={event=>setFields(current=>({...current,[field.key]:event.target.value}))} placeholder={field.placeholder}/></div>)}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><Button variant="outline" onClick={()=>setShowHistory(value=>!value)}><FileClock size={15}/>{showHistory?"收起历史版本":"查看历史版本"}</Button>{activeRecord.status==="submitted"?<Button onClick={()=>void continueEditing()}>继续修改</Button>:<Button onClick={()=>void finishLesson()}>检查并提交任务单<ArrowRight size={15}/></Button>}</div>
            {showHistory&&<div className="space-y-3 rounded-xl bg-slate-50 p-4"><div className="text-sm font-semibold">任务单历史版本</div>{activeRecord.revisions.length===0?<p className="text-xs text-slate-500">尚无历史版本。提交、修改和重新提交会保留版本快照。</p>:activeRecord.revisions.slice().reverse().map(revision=><div key={revision.id} className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 last:border-0 last:pb-0"><div><div className="text-xs font-medium">{revision.reason==="submitted"?"提交版本":revision.reason==="reopened"?"重新修改前版本":"任务单修改"}</div><div className="mt-1 text-xs text-slate-500">{new Date(revision.time).toLocaleString()}</div></div><Badge variant="outline">{revision.status==="submitted"?"已提交":"草稿"}</Badge></div>)}</div>}
          </CardContent></Card>
          {priorRecords.length>0&&<Card><CardHeader className="pb-3"><CardTitle className="text-base">衔接前课成果</CardTitle><p className="text-sm text-slate-500">可选择同一学习编号下更早课时的成果，确认后作为本课 AI 对话参考。</p></CardHeader><CardContent className="space-y-3">
            {priorRecords.map(record=><label key={record.id} className="flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-3"><input type="checkbox" className="mt-1 accent-slate-800" checked={selectedContextIds.includes(record.id)} disabled={activeRecord.status==="submitted"} onChange={event=>setSelectedContextIds(current=>event.target.checked?[...current,record.id].slice(-4):current.filter(id=>id!==record.id))}/><span className="min-w-0 flex-1"><span className="block text-sm font-medium">第 {record.lessonId} 课 · {lessons[record.lessonId-1].title}</span><span className="mt-1 block line-clamp-2 text-xs leading-5 text-slate-500">{record.fields.revised||record.initialAttempt?.text||record.fields.initial}</span></span><Badge variant={record.status==="submitted"?"success":"muted"}>{record.status==="submitted"?"已提交":"草稿"}</Badge></label>)}
            <div className="flex justify-end"><Button variant="outline" size="sm" disabled={activeRecord.status==="submitted"||contextSaving} onClick={()=>void confirmPreviousContext()}>{contextSaving&&<Loader2 size={14} className="animate-spin"/>}确认衔接选择</Button></div>
            {activeRecord.context.length>0&&<p className="text-xs text-emerald-700">已确认 {activeRecord.context.length} 份前课成果快照。</p>}
          </CardContent></Card>}
        </section>

        <aside className="xl:sticky xl:top-24">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b bg-white px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white"><BrainCircuit size={19}/></span><span><strong className="block text-sm">AI 学伴</strong><span className="block text-xs text-slate-400">陪你想清楚，而不是替你完成</span></span></div><Badge variant="outline">提示 {activeRecord.level}/3</Badge></div>
            {!aiConfigured&&<div className="border-b bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">AI 服务尚未配置。你仍可以完成任务单，配置 DeepSeek Key 后即可启用对话。</div>}
            <div className="chat-scroll h-[420px] space-y-4 overflow-y-auto bg-slate-50/70 p-4">
              <div className="flex gap-2"><span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm"><Sparkles size={15}/></span><div className="max-w-[88%] rounded-2xl rounded-tl-sm border bg-white px-3.5 py-3 text-sm leading-6 text-slate-600">你好！我们先从你的想法开始。我会通过提问和线索帮助你一步步完成本课任务。</div></div>
              {activeRecord.messages.map(message=><div key={message.id} className={`flex gap-2 ${message.role==="user"?"justify-end":""}`}>{message.role==="assistant"&&<span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm"><BrainCircuit size={15}/></span>}<div className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-sm leading-6 ${message.role==="user"?"rounded-tr-sm bg-slate-800 text-white":"rounded-tl-sm border bg-white text-slate-700"}`}><p className="whitespace-pre-wrap">{message.content}</p><div className={`mt-2 text-[10px] ${message.role==="user"?"text-slate-300":"text-slate-400"}`}>{message.role==="user"?"你":"AI 学伴"} · {new Date(message.time).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</div></div>{message.role==="user"&&<span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600"><UserRound size={15}/></span>}</div>)}
              {sending&&<div className="flex items-center gap-2 text-xs text-slate-400"><Loader2 size={14} className="animate-spin"/>学伴正在整理思路…</div>}
            </div>
            <div className="space-y-3 border-t bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex gap-1 rounded-lg bg-slate-100 p-1">{stageKeys.map(stage=><button key={stage} onClick={()=>setChatStage(stage)} className={`rounded-md px-2.5 py-1 text-xs ${chatStage===stage?"bg-white font-medium text-slate-800 shadow-sm":"text-slate-500"}`}>{stageNames[stage]}</button>)}</div><span className="text-[11px] text-slate-400">当前提示等级 {activeRecord.level}</span></div>
              <Textarea rows={3} disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending} value={chatText} onChange={event=>setChatText(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void sendMessage();}}} placeholder={!activeRecord.initialAttempt?"请先完成独立初答，再开始对话":activeRecord.status==="submitted"?"本课已提交，继续修改后可恢复对话":"写下你的想法或具体遇到的困难…"} />
              <div className="flex items-center justify-between gap-2"><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending||activeRecord.level>=3} onClick={()=>void sendMessage("increase")}><Sparkles size={13}/>需要提示</Button><Button size="sm" variant="ghost" disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending||activeRecord.level===0} onClick={()=>setFadeReason(value=>value?"": " ")}>减少提示</Button></div><Button size="sm" disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending||!chatText.trim()} onClick={()=>void sendMessage()}>{sending?<Loader2 size={14} className="animate-spin"/>:<Send size={14}/>}发送</Button></div>
              {fadeReason!==""&&<div className="space-y-2"><Textarea rows={2} value={fadeReason.trimStart()} onChange={event=>setFadeReason(event.target.value)} placeholder="说明你已经能独立完成哪一步…"/><div className="flex justify-end"><Button size="sm" variant="outline" disabled={sending||!fadeReason.trim()} onClick={()=>void sendMessage("fade")}>确认减少提示</Button></div></div>}
            </div>
          </Card>
          <div className="mt-3 flex items-start gap-2 px-1 text-xs leading-5 text-slate-400"><PanelRight size={14} className="mt-0.5 shrink-0"/>AI 学伴不会替你核验网页，也不会自动评分。请把实际检索到的资料和证据带进讨论。</div>
        </aside>
      </div>
    </main>);
}
