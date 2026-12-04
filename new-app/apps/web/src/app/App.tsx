import { useEffect, useMemo, useState } from "react";
import { BrainCircuit, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "../components/ui/button";
import { StudentHome } from "../features/student/StudentHome";
import { LessonWorkspace } from "../features/student/LessonWorkspace";
import { TeacherDashboard } from "../features/teacher/TeacherDashboard";
import {
  confirmContext, createRecord, createRecovery, fetchRecord, fetchRecords,
  fetchStatus, fetchTeacherRecord, fetchTeacherRecords, importTaskCopies, type LearningRecord, redeemRecovery,
  reopenRecord, saveInitialAttempt, saveRecord, sendChat, submitRecord, teacherLogin,
  teacherLogout, teacherMe, type TeacherPage,
} from "../lib/api";
import { lessons } from "../lib/lessons";

type View = "home" | "lesson" | "teacher";
type SaveState = "idle" | "saving" | "saved" | "error";
const errorText = (error:unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";
const newId = () => globalThis.crypto.randomUUID();

export default function App() {
  const [view,setView]=useState<View>("home");
  const [aiConfigured,setAiConfigured]=useState(false);
return localStorage.getItem("sibian.studentCode")??"";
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
  const teacherExportQuery=useMemo(()=>{const params=new URLSearchParams();if(teacherQuery.trim())params.set("q",teacherQuery.trim());if(teacherLesson!=="all")params.set("lessonId",teacherLesson);if(teacherStatus!=="all")params.set("status",teacherStatus);return params.toString();},[teacherQuery,teacherLesson,teacherStatus]);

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
    const raw=codeInput.trim();
    const normalized=raw.toUpperCase();
    const isNewCode=/^[A-Z0-9_-]{2,20}$/.test(normalized);
    const isLegacyCode=/^[a-zA-Z0-9_一-鿿-]{1,24}$/.test(raw);
    if(!isNewCode&&!isLegacyCode){
      setPageError("新学习编号请使用2–20位大写字母、数字、下划线或连字符。");return;
    }
    setPageError("");
    try{
      let selectedCode=normalized;
      let result;
      if(isLegacyCode&&raw!==normalized){
        const legacyResult=await fetchRecords(raw);
        if(legacyResult.records.length>0){selectedCode=raw;result=legacyResult;}
        else result=await fetchRecords(normalized);
      }else result=await fetchRecords(normalized);
      if(!isNewCode&&result.records.length===0){
        setPageError("未找到该旧版编号对应的学习数据。新建编号请使用2–20位大写字母、数字、下划线或连字符。");return;
      }
      setStudentCode(selectedCode);setCodeInput(selectedCode);setRecords(result.records);
      if(result.truncated)setPageError("学习记录超过5000条，已限制显示。");
    }catch(error){setPageError(errorText(error));}
  }
    setStudentCode(normalized);setCodeInput(normalized);setPageError("");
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

    {view==="home"&&<StudentHome
      studentCode={studentCode} codeInput={codeInput} setCodeInput={setCodeInput}
      chooseStudentCode={()=>void chooseStudentCode()} submittedCount={submittedCount}
      nextLesson={nextLesson} openLesson={id=>void openLesson(id)} studentRecords={studentRecords}
      recoveryInput={recoveryInput} setRecoveryInput={setRecoveryInput}
      restoreLearning={()=>void restoreLearning()} importFile={file=>void importFile(file)}
    />}

    {view==="lesson"&&activeRecord&&lesson&&<LessonWorkspace
      activeRecord={activeRecord} lesson={lesson} saveState={saveState}
      initialText={initialText} setInitialText={setInitialText} initialKind={initialKind} setInitialKind={setInitialKind}
      confirmInitial={()=>void confirmInitial()} fields={fields} setFields={setFields}
      showHistory={showHistory} setShowHistory={setShowHistory}
      continueEditing={()=>void continueEditing()} finishLesson={()=>void finishLesson()}
      priorRecords={priorRecords} selectedContextIds={selectedContextIds} setSelectedContextIds={setSelectedContextIds}
      contextSaving={contextSaving} confirmPreviousContext={()=>void confirmPreviousContext()}
      aiConfigured={aiConfigured} chatStage={chatStage} setChatStage={setChatStage}
      chatText={chatText} setChatText={setChatText} sending={sending}
      sendMessage={action=>void sendMessage(action)} fadeReason={fadeReason} setFadeReason={setFadeReason}
      onBack={()=>{setView("home");setActiveRecord(null);}}
    />}

    {view==="teacher"&&<TeacherDashboard
      teacherAuthenticated={teacherAuthenticated} teacherUsername={teacherUsername} setTeacherUsername={setTeacherUsername}
      teacherPassword={teacherPassword} setTeacherPassword={setTeacherPassword} teacherBusy={teacherBusy} teacherError={teacherError}
      teacherPage={teacherPage} teacherQuery={teacherQuery} setTeacherQuery={setTeacherQuery}
      teacherLesson={teacherLesson} setTeacherLesson={setTeacherLesson} teacherStatus={teacherStatus} setTeacherStatus={setTeacherStatus}
      loadTeacherRecords={page=>void loadTeacherRecords(page)} teacherPageNo={teacherPageNo}
      teacherRecord={teacherRecord} openTeacherRecord={id=>void openTeacherRecord(id)}
      compareRevisionA={compareRevisionA} setCompareRevisionA={setCompareRevisionA}
      compareRevisionB={compareRevisionB} setCompareRevisionB={setCompareRevisionB}
      revisionA={revisionA} revisionB={revisionB} changedRevisionFields={changedRevisionFields}
      generateRecovery={record=>void generateRecovery(record)} recoveryResult={recoveryResult}
      teacherExportQuery={teacherExportQuery} login={()=>void login()} logout={()=>void logout()}
    />}
    <footer className="mx-auto mt-10 flex max-w-[1440px] flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-6 text-xs text-slate-400 sm:px-6"><span>思辨学伴 · 七年级《互联网信息检索》</span><span>先思考，再检索；有依据地表达。</span></footer>
  </div>;
}
