import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, BrainCircuit, Check, CheckCircle2, ChevronRight,
  CircleHelp, Clock3, Download, FileClock, GraduationCap, LayoutDashboard, Loader2, Upload,
  LogOut, PanelRight, RefreshCw, Send, ShieldCheck, Sparkles, UserRound,
} from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import {
  confirmContext, createRecord, createRecovery, fetchRecord, fetchRecords,
  fetchStatus, fetchTeacherRecord, fetchTeacherRecords, importTaskCopies, LearningRecord, redeemRecovery,
  reopenRecord, saveInitialAttempt, saveRecord, sendChat, submitRecord, teacherLogin,
  teacherLogout, teacherMe, type TeacherPage,
} from "../lib/api";
import { lessons } from "../lib/lessons";

type View = "home" | "lesson" | "teacher";
type SaveState = "idle" | "saving" | "saved" | "error";
const stageNames = { explore:"探究", revise:"修改", reflect:"反思" } as const;
const errorText = (error:unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";
const newId = () => globalThis.crypto.randomUUID();

export default function App() {
  const [view,setView]=useState<View>("home");
  const [aiConfigured,setAiConfigured]=useState(false);
  const [studentCode,setStudentCode]=useState(()=>{try{return localStorage.getItem("sibian.studentCode")??"";}catch{return "";}});
  const [codeInput,setCodeInput]=useState(studentCode);
  const [recoveryInput,setRecoveryInput]=useState("");
  const [records,setRecords]=useState<LearningRecord[]>([]);
  const [activeRecord,setActiveRecord]=useState<LearningRecord|null>(null);
  const [fields,setFields]=useState<Record<string,string>>({});
  const [initialText,setInitialText]=useState("");
  const [initialKind,setInitialKind]=useState<"answer"|"difficulty">("answer");
  const [saveState,setSaveState]=useState<SaveState>("idle");
  const [pageError,setPageError]=useState("");
  const [chatText,setChatText]=useState("");
  const [chatStage,setChatStage]=useState<"explore"|"revise"|"reflect">("explore");
  const [sending,setSending]=useState(false);
  const [pendingMessageId,setPendingMessageId]=useState("");
  const [fadeReason,setFadeReason]=useState("");
  const [selectedContextIds,setSelectedContextIds]=useState<string[]>([]);
  const [contextSaving,setContextSaving]=useState(false);
  const [showHistory,setShowHistory]=useState(false);
  const [teacherAuthenticated,setTeacherAuthenticated]=useState(false);
  const [teacherUsername,setTeacherUsername]=useState("teacher");
  const [teacherPassword,setTeacherPassword]=useState("");
  const [teacherBusy,setTeacherBusy]=useState(false);
  const [teacherError,setTeacherError]=useState("");
  const [teacherPage,setTeacherPage]=useState<TeacherPage|null>(null);
  const [teacherQuery,setTeacherQuery]=useState("");
  const [teacherLesson,setTeacherLesson]=useState("all");
  const [teacherStatus,setTeacherStatus]=useState("all");
  const [teacherPageNo,setTeacherPageNo]=useState(1);
  const [teacherRecord,setTeacherRecord]=useState<LearningRecord|null>(null);
  const [compareRevisionA,setCompareRevisionA]=useState("");
  const [compareRevisionB,setCompareRevisionB]=useState("");
  const [recoveryResult,setRecoveryResult]=useState<{code:string;expiresAt:string}|null>(null);

  const lesson=activeRecord?lessons.find(item=>item.id===activeRecord.lessonId):undefined;
  const studentRecords=useMemo(()=>records.filter(record=>record.studentCode===studentCode),[records,studentCode]);
  const submittedCount=useMemo(()=>new Set(studentRecords.filter(record=>record.status==="submitted").map(record=>record.lessonId)).size,[studentRecords]);
  const nextLesson=lessons.find(item=>!studentRecords.some(record=>record.lessonId===item.id&&record.status==="submitted"))??lessons[4];
  const priorRecords=useMemo(()=>studentRecords.filter(record=>activeRecord&&record.lessonId<activeRecord.lessonId&&(record.fields.revised?.trim()||record.fields.initial?.trim()||record.initialAttempt?.text)),[studentRecords,activeRecord]);
  const revisionA=useMemo(()=>teacherRecord?.revisions.find(revision=>revision.id===compareRevisionA),[teacherRecord,compareRevisionA]);
  const revisionB=useMemo(()=>teacherRecord?.revisions.find(revision=>revision.id===compareRevisionB),[teacherRecord,compareRevisionB]);
  const changedRevisionFields=useMemo(()=>Array.from(new Set([...Object.keys(revisionA?.fields??{}),...Object.keys(revisionB?.fields??{})])).filter(key=>(revisionA?.fields[key]??"")!==(revisionB?.fields[key]??"")),[revisionA,revisionB]);
  const teacherExportQuery=useMemo(()=>{const params=new URLSearchParams({format:"json"});if(teacherQuery.trim())params.set("q",teacherQuery.trim());if(teacherLesson!=="all")params.set("lessonId",teacherLesson);if(teacherStatus!=="all")params.set("status",teacherStatus);return params.toString();},[teacherQuery,teacherLesson,teacherStatus]);

  useEffect(()=>{
    let alive=true;
    void (async()=>{
      try{
        const status=await fetchStatus();
        const data=await fetchRecords(studentCode||undefined);
        if(!alive)return;
        setAiConfigured(status.data.aiConfigured);
        setTeacherAuthenticated(status.data.teacherAuthenticated);
        setRecords(data.records);
        if(data.truncated)setPageError("当前访客会话关联的记录超过5000条，列表只显示最近5000条。请使用教师端筛选或导出完整数据。");
      }catch(error){if(alive)setPageError(errorText(error));}
    })();
    return ()=>{alive=false;};
  },[]);
  useEffect(()=>{try{if(studentCode)localStorage.setItem("sibian.studentCode",studentCode);else localStorage.removeItem("sibian.studentCode");}catch{}},[studentCode]);

  useEffect(()=>{
    if(!activeRecord||activeRecord.status!=="draft"||!studentCode)return;
    if(JSON.stringify(fields)===JSON.stringify(activeRecord.fields))return;
    const recordId=activeRecord.id;
    const timer=window.setTimeout(()=>{
      setSaveState("saving");
      void saveRecord(recordId,studentCode,fields).then(result=>{
        setActiveRecord(current=>current?.id===recordId?result.record:current);
        setRecords(current=>current.map(item=>item.id===recordId?result.record:item));
        setSaveState("saved");
      }).catch(error=>{
        setSaveState("error");
        setPageError(errorText(error));
      });
    },700);
    return ()=>window.clearTimeout(timer);
  },[fields,activeRecord,studentCode]);

  async function refreshRecords(){
    const result=await fetchRecords(studentCode||undefined);
    setRecords(result.records);
    if(result.truncated)setPageError("当前学习记录超过5000条，列表已限制显示。请联系教师导出完整数据。");
    return result.records;
  }
  function useRecord(record:LearningRecord){
    setActiveRecord(record);setFields(record.fields??{});setInitialText(record.initialAttempt?.text??"");
    setInitialKind(record.initialAttempt?.kind??"answer");setSelectedContextIds(record.context?.map(item=>item.recordId)??[]);
    setSaveState("idle");setPageError("");setChatText("");setPendingMessageId("");setShowHistory(false);
  }
  async function chooseStudentCode(){
    const normalized=codeInput.trim();
    if(!/^[A-Za-z0-9_\-\u4e00-\u9fff]{1,24}$/.test(normalized)){
      setPageError("学习编号请使用1–24位字母、数字、中文、下划线或连字符。");return;
    }
    setStudentCode(normalized);setPageError("");
    try{const result=await fetchRecords(normalized);setRecords(result.records);if(result.truncated)setPageError("学习记录超过5000条，已限制显示。");}catch(error){setPageError(errorText(error));}
  }
  async function openLesson(lessonId:number){
    if(!studentCode){setPageError("请先设置学习编号，再开始课程。");return;}
    setPageError("");
    try{
      const found=records.filter(record=>record.studentCode===studentCode&&record.lessonId===lessonId).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
      const record=found??(await createRecord(studentCode,lessonId)).record;
      useRecord(record);setView("lesson");
      if(!found)setRecords(current=>[record,...current]);
    }catch(error){setPageError(errorText(error));}
  }
  function updateRecord(record:LearningRecord){
    setActiveRecord(record);setRecords(current=>current.map(item=>item.id===record.id?record:item));
  }
  async function confirmInitial(){
    if(!activeRecord||!studentCode)return;
    try{
      const result=await saveInitialAttempt(activeRecord.id,studentCode,initialText,initialKind);
      updateRecord(result.record);setPageError("");
    }catch(error){setPageError(errorText(error));}
  }
  async function confirmPreviousContext(){
    if(!activeRecord||!studentCode)return;
    setContextSaving(true);
    try{
      const result=await confirmContext(activeRecord.id,studentCode,selectedContextIds);
      updateRecord(result.record);setPageError("");
    }catch(error){setPageError(errorText(error));}
    finally{setContextSaving(false);}
  }
  async function sendMessage(action:"message"|"increase"|"fade"="message"){
    if(!activeRecord||!studentCode||sending)return;
    if(action==="message"&&!chatText.trim())return;
    if(action==="fade"&&!fadeReason.trim()){setPageError("请先说明自己已经能独立完成哪一步。");return;}
    const messageId=pendingMessageId||newId();
    setPendingMessageId(messageId);setSending(true);setPageError("");
    try{
      const result=await sendChat(activeRecord.id,{
        studentCode,message:action==="message"?chatText.trim():"",messageId,stage:chatStage,action,
        ...(action==="fade"?{reason:fadeReason.trim()}:{}),
      });
      updateRecord(result.record);setChatText("");setFadeReason("");setPendingMessageId("");
    }catch(error){
      setPageError(errorText(error));
      try{const latest=await fetchRecord(activeRecord.id,studentCode);updateRecord(latest.record);}catch{}
    }finally{setSending(false);}
  }
  async function finishLesson(){
    if(!activeRecord||!studentCode)return;
    try{
      const saved=await saveRecord(activeRecord.id,studentCode,fields);
      updateRecord(saved.record);
      const result=await submitRecord(activeRecord.id,studentCode);
      updateRecord(result.record);setPageError("任务单已提交，历史过程已保留。");
    }catch(error){setPageError(errorText(error));}
  }
  async function continueEditing(){
    if(!activeRecord||!studentCode)return;
    try{const result=await reopenRecord(activeRecord.id,studentCode);updateRecord(result.record);setPageError("");}
    catch(error){setPageError(errorText(error));}
  }
  async function importFile(file:File){
    if(!studentCode){setPageError("请先设置学习编号，再导入任务副本。");return;}
    if(file.size>8*1024*1024){setPageError("导入文件不能超过8MB。");return;}
    try{
      const parsed:unknown=JSON.parse(await file.text());
      if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("JSON文件格式不正确。");
      const result=await importTaskCopies(studentCode,parsed);
      await refreshRecords();
      setPageError(`导入完成：新增 ${result.imported} 条，跳过重复 ${result.skipped} 条。导入记录会以草稿副本保存，原始初答和历史版本不会冒充本机新记录。`);
    }catch(error){setPageError(errorText(error));}
  }
  async function restoreLearning(){
    if(!recoveryInput.trim())return;
    try{
      const result=await redeemRecovery(recoveryInput.trim());
      setStudentCode(result.studentCode);setCodeInput(result.studentCode);setRecords(result.records);setRecoveryInput("");setPageError("学习记录已恢复到当前设备。");
    }catch(error){setPageError(errorText(error));}
  }
  async function enterTeacher(){
    setView("teacher");setTeacherError("");setTeacherRecord(null);
    try{await teacherMe();setTeacherAuthenticated(true);await loadTeacherRecords(1);}
    catch{setTeacherAuthenticated(false);}
  }
  async function loadTeacherRecords(page=teacherPageNo){
    const params=new URLSearchParams({page:String(page),limit:"20"});
    if(teacherQuery.trim())params.set("q",teacherQuery.trim());
    if(teacherLesson!=="all")params.set("lessonId",teacherLesson);
    if(teacherStatus!=="all")params.set("status",teacherStatus);
    try{const result=await fetchTeacherRecords(params);setTeacherPage(result);setTeacherPageNo(page);}
    catch(error){setTeacherError(errorText(error));}
  }
  async function login(){
    setTeacherBusy(true);setTeacherError("");
    try{await teacherLogin(teacherUsername,teacherPassword);setTeacherAuthenticated(true);setTeacherPassword("");await loadTeacherRecords(1);}
    catch(error){setTeacherError(errorText(error));}
    finally{setTeacherBusy(false);}
  }
  async function logout(){
    await teacherLogout().catch(()=>undefined);setTeacherAuthenticated(false);setTeacherPage(null);setTeacherRecord(null);
  }
  async function openTeacherRecord(id:string){
    try{const result=await fetchTeacherRecord(id);setTeacherRecord(result.record);const versions=result.record.revisions;setCompareRevisionA(versions[versions.length-2]?.id??versions[0]?.id??"");setCompareRevisionB(versions[versions.length-1]?.id??"");setRecoveryResult(null);}
    catch(error){setTeacherError(errorText(error));}
  }
  async function generateRecovery(record:LearningRecord){
    try{const result=await createRecovery(record.learnerId,record.studentCode);setRecoveryResult({code:result.code,expiresAt:result.expiresAt});}
    catch(error){setTeacherError(errorText(error));}
  }

  return <div className="min-h-screen bg-[#f6f7f9] text-slate-900">
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <button className="flex items-center gap-3 text-left" onClick={()=>{setView("home");setActiveRecord(null);}}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white"><BrainCircuit size={20}/></span>
          <span><span className="block text-sm font-semibold tracking-tight">思辨学伴</span><span className="block text-[10px] tracking-[.18em] text-slate-400">SIBIAN LEARNING COMPANION</span></span>
        </button>
        <div className="flex items-center gap-2">
          <Button variant={view==="home"||view==="lesson"?"secondary":"ghost"} size="sm" onClick={()=>{setView("home");setActiveRecord(null);}}>学生学习</Button>
          <Button variant={view==="teacher"?"secondary":"ghost"} size="sm" onClick={()=>void enterTeacher()}><ShieldCheck size={15}/>教师管理</Button>
          <span className="ml-2 hidden h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 sm:flex"><UserRound size={16}/></span>
        </div>
      </div>
    </header>

    {pageError&&<div className="mx-auto mt-4 flex max-w-[1440px] items-start justify-between gap-3 px-4 sm:px-6"><div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">{pageError}</div><button className="text-xs text-slate-400" onClick={()=>setPageError("")}>关闭</button></div>}

    {view==="home"&&<main className="mx-auto grid max-w-[1440px] gap-7 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="space-y-7">
        <div className="relative overflow-hidden rounded-[28px] bg-[#202735] px-7 py-9 text-white shadow-sm sm:px-10 sm:py-11">
          <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full border border-white/10"/><div className="absolute -right-2 -top-12 h-52 w-52 rounded-full border border-white/10"/>
          <Badge variant="outline" className="border-white/20 bg-white/10 text-slate-200"><GraduationCap size={13} className="mr-1"/>七年级信息科技 · 固定五课时</Badge>
          <h1 className="mt-6 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-[40px]">把一个问题，变成一张<br className="hidden sm:block"/>有依据的校园科普海报。</h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300">从明确需求、选择工具，到核查证据与创意表达。先写下自己的想法，再与 AI 学伴一起推进。</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button size="lg" variant="secondary" onClick={()=>void openLesson(nextLesson.id)}>{submittedCount===5?"回看学习成果":studentRecords.length?"继续学习":"开启第一课"}<ArrowRight size={16}/></Button>
            <span className="text-xs text-slate-400">当前建议：第 {nextLesson.id} 课 · {nextLesson.title}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold tracking-tight">你的探索路径</h2><p className="mt-1 text-sm text-slate-500">五节课，把想法一步步变成作品</p></div><div className="text-sm text-slate-500">{submittedCount} / 5 课时已提交</div></div>
        <div className="grid gap-3">
          {lessons.map(item=>{
            const record=studentRecords.filter(entry=>entry.lessonId===item.id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
            const done=record?.status==="submitted";
            return <button key={item.id} onClick={()=>void openLesson(item.id)} className="group flex w-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,.03)] transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${done?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-700"}`}>{done?<CheckCircle2 size={22}/>:<BookOpen size={21}/>}</span>
              <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 text-xs text-slate-400"><span>第 {item.id} 课</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{item.dimension}</span>{done&&<Badge variant="success">已提交</Badge>}{record&&!done&&<Badge variant="muted">草稿</Badge>}</span><strong className="mt-1 block text-[15px] font-semibold">{item.title}</strong><span className="mt-1 block text-sm text-slate-500">{item.subtitle}</span><span className="mt-2 block text-xs text-slate-400">学习成果：{item.outcome}</span></span>
              <ChevronRight className="shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-slate-600" size={20}/>
            </button>;
          })}
        </div>
      </section>
      <aside className="space-y-4">
        <Card><CardHeader className="pb-2"><CardTitle className="flex items-center justify-between text-base">我的学习进度<LayoutDashboard size={17} className="text-slate-400"/></CardTitle></CardHeader><CardContent>
          <div className="my-5 flex items-center justify-center"><div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-[10px] border-slate-100" style={{background:`conic-gradient(#525f75 ${submittedCount*20}%, #f1f5f9 0)`}}><div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white"><strong className="text-3xl tabular-nums">{submittedCount}<span className="text-base text-slate-400">/5</span></strong><span className="mt-1 text-xs text-slate-500">课时已提交</span></div></div></div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-700 transition-all" style={{width:`${submittedCount*20}%`}}/></div><p className="mt-4 text-sm leading-6 text-slate-500">不急着找答案，先试着找方向。每一次修改，都留下自己的思考依据。</p>
        </CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><UserRound size={17}/>学习编号</CardTitle></CardHeader><CardContent className="space-y-3">
          <p className="text-xs leading-5 text-slate-500">同一位学习者的五课记录使用同一个编号。编号不是登录密码。</p>
          <div className="flex gap-2"><Input value={codeInput} onChange={event=>setCodeInput(event.target.value)} placeholder="输入学习编号" maxLength={24}/><Button onClick={()=>void chooseStudentCode()} size="sm">保存</Button></div>
          {studentCode&&<Badge variant="success">当前编号：{studentCode}</Badge>}
          <div className="border-t pt-3"><label className="text-xs font-medium text-slate-600">换设备？输入教师提供的恢复码</label><div className="mt-2 flex gap-2"><Input value={recoveryInput} onChange={event=>setRecoveryInput(event.target.value)} placeholder="32位恢复码"/><Button variant="outline" size="sm" onClick={()=>void restoreLearning()}>恢复</Button></div></div>
          {studentCode&&<a className="inline-flex items-center gap-2 pt-1 text-xs text-slate-500 hover:text-slate-900" href={`/api/student/export?studentCode=${encodeURIComponent(studentCode)}`}><Download size={14}/>导出我的学习记录</a>}
          {studentCode&&<label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-500 hover:text-slate-900"><Upload size={14}/>导入 JSON 任务副本<input type="file" accept="application/json,.json" className="hidden" onChange={event=>{const file=event.target.files?.[0];if(file)void importFile(file);event.target.value="";}}/></label>}
        </CardContent></Card>
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-xs leading-5 text-slate-500"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-slate-400"/>学习过程以匿名编号保存。请勿在任务单中填写真实姓名、电话或家庭住址。</div>
      </aside>
    </main>}

    {view==="lesson"&&activeRecord&&lesson&&<main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Button variant="ghost" size="icon" onClick={()=>{setView("home");setActiveRecord(null);}} aria-label="返回课程列表"><ArrowLeft size={18}/></Button><div><div className="text-xs text-slate-400">互联网信息检索 / 第 {lesson.id} 课</div><h1 className="mt-1 text-xl font-semibold">{lesson.title}</h1></div></div>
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
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex gap-1 rounded-lg bg-slate-100 p-1">{(Object.keys(stageNames) as Array<keyof typeof stageNames>).map(stage=><button key={stage} onClick={()=>setChatStage(stage)} className={`rounded-md px-2.5 py-1 text-xs ${chatStage===stage?"bg-white font-medium text-slate-800 shadow-sm":"text-slate-500"}`}>{stageNames[stage]}</button>)}</div><span className="text-[11px] text-slate-400">当前提示等级 {activeRecord.level}</span></div>
              <Textarea rows={3} disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending} value={chatText} onChange={event=>setChatText(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void sendMessage();}}} placeholder={!activeRecord.initialAttempt?"请先完成独立初答，再开始对话":activeRecord.status==="submitted"?"本课已提交，继续修改后可恢复对话":"写下你的想法或具体遇到的困难…"} />
              <div className="flex items-center justify-between gap-2"><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending||activeRecord.level>=3} onClick={()=>void sendMessage("increase")}><Sparkles size={13}/>需要提示</Button><Button size="sm" variant="ghost" disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending||activeRecord.level===0} onClick={()=>setFadeReason(value=>value?"": " ")}>减少提示</Button></div><Button size="sm" disabled={!aiConfigured||!activeRecord.initialAttempt||activeRecord.status==="submitted"||sending||!chatText.trim()} onClick={()=>void sendMessage()}>{sending?<Loader2 size={14} className="animate-spin"/>:<Send size={14}/>}发送</Button></div>
              {fadeReason!==""&&<div className="space-y-2"><Textarea rows={2} value={fadeReason.trimStart()} onChange={event=>setFadeReason(event.target.value)} placeholder="说明你已经能独立完成哪一步…"/><div className="flex justify-end"><Button size="sm" variant="outline" disabled={sending||!fadeReason.trim()} onClick={()=>void sendMessage("fade")}>确认减少提示</Button></div></div>}
            </div>
          </Card>
          <div className="mt-3 flex items-start gap-2 px-1 text-xs leading-5 text-slate-400"><PanelRight size={14} className="mt-0.5 shrink-0"/>AI 学伴不会替你核验网页，也不会自动评分。请把实际检索到的资料和证据带进讨论。</div>
        </aside>
      </div>
    </main>}

    {view==="teacher"&&<main className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-[.18em] text-slate-400">Teacher workspace</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">学习过程管理</h1><p className="mt-2 text-sm text-slate-500">查看学生的初答、对话、任务单版本与学习事件，不修改学生内容。</p></div>{teacherAuthenticated&&<Button variant="outline" onClick={()=>void logout()}><LogOut size={15}/>退出教师管理</Button>}</div>
      {!teacherAuthenticated?<Card className="mx-auto max-w-md"><CardHeader><CardTitle className="text-lg">教师登录</CardTitle><p className="text-sm text-slate-500">使用首次初始化时设置的教师账号。</p></CardHeader><CardContent className="space-y-3"><div><label className="mb-1.5 block text-sm font-medium">账号</label><Input value={teacherUsername} onChange={event=>setTeacherUsername(event.target.value)} autoComplete="username"/></div><div><label className="mb-1.5 block text-sm font-medium">密码</label><Input type="password" value={teacherPassword} onChange={event=>setTeacherPassword(event.target.value)} autoComplete="current-password" onKeyDown={event=>{if(event.key==="Enter")void login();}}/></div>{teacherError&&<p className="text-sm text-rose-600">{teacherError}</p>}<Button className="w-full" disabled={teacherBusy||!teacherPassword} onClick={()=>void login()}>{teacherBusy&&<Loader2 size={15} className="animate-spin"/>}登录管理端</Button></CardContent></Card>
      :<div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card><CardContent className="space-y-4 pt-6">
          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_160px_140px_auto]"><Input value={teacherQuery} onChange={event=>setTeacherQuery(event.target.value)} placeholder="搜索学习编号或记录内容"/><select className="h-10 rounded-lg border bg-white px-3 text-sm" value={teacherLesson} onChange={event=>setTeacherLesson(event.target.value)}><option value="all">全部课时</option>{lessons.map(item=><option key={item.id} value={item.id}>第{item.id}课</option>)}</select><select className="h-10 rounded-lg border bg-white px-3 text-sm" value={teacherStatus} onChange={event=>setTeacherStatus(event.target.value)}><option value="all">全部状态</option><option value="draft">草稿</option><option value="submitted">已提交</option></select><Button variant="outline" onClick={()=>void loadTeacherRecords(1)}><RefreshCw size={14}/>筛选</Button></div>
          <div className="flex items-center justify-between text-xs text-slate-400"><span>共 {teacherPage?.total??0} 条学习记录</span><span className="flex gap-3"><a className="inline-flex items-center gap-1 hover:text-slate-800" href={`/api/teacher/export?${teacherExportQuery}`}><Download size={13}/>导出筛选记录（JSON）</a><a className="inline-flex items-center gap-1 hover:text-slate-800" href={`/api/teacher/export?${teacherExportQuery}&format=csv`}>CSV</a></span></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-400"><th className="px-3 py-3 font-medium">学习编号</th><th className="px-3 py-3 font-medium">课程</th><th className="px-3 py-3 font-medium">初答</th><th className="px-3 py-3 font-medium">提示</th><th className="px-3 py-3 font-medium">状态</th><th className="px-3 py-3 font-medium">更新时间</th></tr></thead><tbody>{teacherPage?.records.map(record=><tr key={record.id} onClick={()=>void openTeacherRecord(record.id)} className={`cursor-pointer border-b last:border-0 hover:bg-slate-50 ${teacherRecord?.id===record.id?"bg-slate-50":""}`}><td className="px-3 py-3 font-medium">{record.studentCode}</td><td className="px-3 py-3">第{record.lessonId}课</td><td className="px-3 py-3">{record.initialAttempt?"已确认":"未确认"}</td><td className="px-3 py-3">{record.level}/3</td><td className="px-3 py-3"><Badge variant={record.status==="submitted"?"success":"muted"}>{record.status==="submitted"?"已提交":"草稿"}</Badge></td><td className="px-3 py-3 text-xs text-slate-500">{new Date(record.updatedAt).toLocaleString()}</td></tr>)}</tbody></table></div>
          {!teacherPage?.records.length&&<div className="py-12 text-center text-sm text-slate-400">没有符合条件的学习记录</div>}
          <div className="flex items-center justify-between border-t pt-3"><span className="text-xs text-slate-400">第 {teacherPage?.page??1} / {teacherPage?.totalPages??1} 页</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!teacherPage||teacherPage.page<=1} onClick={()=>void loadTeacherRecords(teacherPageNo-1)}>上一页</Button><Button size="sm" variant="outline" disabled={!teacherPage||teacherPage.page>=teacherPage.totalPages} onClick={()=>void loadTeacherRecords(teacherPageNo+1)}>下一页</Button></div></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">学习详情</CardTitle><p className="text-sm text-slate-500">选择左侧记录查看完整学习过程。</p></CardHeader><CardContent>
          {!teacherRecord?<div className="py-12 text-center text-sm text-slate-400">尚未选择记录</div>:<div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-lg font-semibold">{teacherRecord.studentCode}</div><div className="mt-1 text-xs text-slate-500">第{teacherRecord.lessonId}课 · {lessons[teacherRecord.lessonId-1].title}</div></div><Badge variant={teacherRecord.status==="submitted"?"success":"muted"}>{teacherRecord.status==="submitted"?"已提交":"草稿"}</Badge></div>
            <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs font-semibold text-slate-500">独立初答</div><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{teacherRecord.initialAttempt?.text??"尚未确认"}</p></div>
            <div className="space-y-2"><div className="text-xs font-semibold text-slate-500">任务单内容</div>{Object.entries(teacherRecord.fields).map(([key,value])=><div key={key} className="border-b pb-2 last:border-0"><div className="text-xs text-slate-400">{key}</div><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{value||"—"}</p></div>)}</div>
            <div className="space-y-2"><div className="text-xs font-semibold text-slate-500">完整对话（{teacherRecord.messages.length}条）</div><div className="max-h-64 space-y-2 overflow-y-auto">{teacherRecord.messages.map(message=><div key={message.id} className="rounded-lg bg-slate-50 p-3"><div className="flex justify-between text-[10px] text-slate-400"><span>{message.role==="user"?"学生":"AI学伴"} · {message.source}</span><span>{new Date(message.time).toLocaleString()}</span></div><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{message.content}</p></div>)}</div></div>
            <div className="space-y-2"><div className="text-xs font-semibold text-slate-500">过程版本（{teacherRecord.revisions.length}）</div>{teacherRecord.revisions.slice().reverse().map(revision=><div key={revision.id} className="flex justify-between border-b pb-2 text-xs last:border-0"><span>{revision.reason==="submitted"?"提交":revision.reason==="reopened"?"重新修改":"内容修改"}</span><span className="text-slate-400">{new Date(revision.time).toLocaleString()}</span></div>)}</div>
            <div className="space-y-3 rounded-xl border p-3"><div className="text-xs font-semibold text-slate-500">版本对比</div>{teacherRecord.revisions.length<2?<p className="text-xs text-slate-400">至少有两个历史版本后才能进行对比。</p>:<><div className="grid grid-cols-2 gap-2"><select className="h-9 min-w-0 rounded-lg border bg-white px-2 text-xs" value={compareRevisionA} onChange={event=>setCompareRevisionA(event.target.value)}>{teacherRecord.revisions.map((revision,index)=><option key={revision.id} value={revision.id}>版本 {index+1} · {new Date(revision.time).toLocaleDateString()}</option>)}</select><select className="h-9 min-w-0 rounded-lg border bg-white px-2 text-xs" value={compareRevisionB} onChange={event=>setCompareRevisionB(event.target.value)}>{teacherRecord.revisions.map((revision,index)=><option key={revision.id} value={revision.id}>版本 {index+1} · {new Date(revision.time).toLocaleDateString()}</option>)}</select></div>{changedRevisionFields.length===0?<p className="text-xs text-slate-400">所选版本的任务单字段没有差异。</p>:changedRevisionFields.map(key=><div key={key} className="space-y-2 border-t pt-2"><div className="text-xs font-medium text-slate-600">{key}</div><div className="grid grid-cols-2 gap-2"><p className="whitespace-pre-wrap rounded-lg bg-rose-50 p-2 text-xs leading-5 text-slate-600">{revisionA?.fields[key]||"（空）"}</p><p className="whitespace-pre-wrap rounded-lg bg-emerald-50 p-2 text-xs leading-5 text-slate-600">{revisionB?.fields[key]||"（空）"}</p></div></div>)}</>}</div>
            <div className="space-y-2"><div className="text-xs font-semibold text-slate-500">学习事件（{teacherRecord.events.length}）</div>{teacherRecord.events.slice().reverse().map(event=><div key={event.id} className="flex items-start justify-between gap-3 border-b pb-2 text-xs last:border-0"><span>{event.detail||event.type}</span><span className="shrink-0 text-slate-400">{new Date(event.time).toLocaleString()}</span></div>)}</div>
            <div className="space-y-2"><div className="text-xs font-semibold text-slate-500">前课成果快照（{teacherRecord.context.length}）</div>{teacherRecord.context.length===0?<p className="text-xs text-slate-400">本课没有引用前课成果。</p>:teacherRecord.context.map(context=><div key={context.recordId} className="rounded-lg bg-slate-50 p-3"><div className="text-xs font-medium">第 {context.lessonId} 课</div><p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{context.summary}</p><div className="mt-2 text-[10px] text-slate-400">确认时间：{new Date(context.confirmedAt).toLocaleString()}</div></div>)}</div>
            <div className="border-t pt-3 text-[11px] text-slate-400">应用版本 {teacherRecord.metadata.appVersion} · Prompt {teacherRecord.metadata.promptVersion} · Policy {teacherRecord.metadata.policyVersion} · Model {teacherRecord.metadata.model??"未记录"}</div>
            <div className="flex flex-wrap gap-2 border-t pt-3"><Button size="sm" variant="outline" onClick={()=>void generateRecovery(teacherRecord)}>生成恢复码</Button><a className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs hover:bg-slate-50" href={`/api/teacher/records/${teacherRecord.id}/export`}><Download size={13}/>导出此记录</a></div>
            {recoveryResult&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-3"><div className="text-xs font-semibold text-amber-900">一次性恢复码（30分钟有效）</div><div className="my-2 break-all font-mono text-lg tracking-wider text-amber-950">{recoveryResult.code}</div><div className="text-[11px] text-amber-800">请当面交给对应学习者。此码只显示一次，不能通过记录详情再次查看。</div></div>}
          </div>}
        </CardContent></Card>
      </div>}
      {teacherError&&<p className="text-sm text-rose-600">{teacherError}</p>}
    </main>}
    <footer className="mx-auto mt-10 flex max-w-[1440px] flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-6 text-xs text-slate-400 sm:px-6"><span>思辨学伴 · 七年级《互联网信息检索》</span><span>先思考，再检索；有依据地表达。</span></footer>
  </div>;
}
