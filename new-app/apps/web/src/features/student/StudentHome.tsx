import type { Dispatch, SetStateAction } from "react";
import { ArrowRight, BookOpen, CheckCircle2, ChevronRight, Download, GraduationCap, LayoutDashboard, ShieldCheck, Upload, UserRound } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import type { LearningRecord } from "../../lib/api";
import { lessons, type LessonDefinition } from "../../lib/lessons";

type Props = {
  studentCode:string;
  codeInput:string;
  setCodeInput:Dispatch<SetStateAction<string>>;
  chooseStudentCode:()=>void;
  submittedCount:number;
  nextLesson:LessonDefinition;
  openLesson:(lessonId:number)=>void;
  studentRecords:LearningRecord[];
  recoveryInput:string;
  setRecoveryInput:Dispatch<SetStateAction<string>>;
  restoreLearning:()=>void;
  importFile:(file:File)=>void;
};

export function StudentHome({studentCode,codeInput,setCodeInput,chooseStudentCode,submittedCount,nextLesson,openLesson,studentRecords,recoveryInput,setRecoveryInput,restoreLearning,importFile}:Props){
  return (<main className="mx-auto grid max-w-[1440px] gap-7 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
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
          <div className="flex gap-2"><Input value={codeInput} onChange={event=>setCodeInput(event.target.value)} placeholder="新编号2–20位大写；旧版编号可继续使用" maxLength={20}/><Button onClick={()=>void chooseStudentCode()} size="sm">保存</Button></div>
          {studentCode&&<Badge variant="success">当前编号：{studentCode}</Badge>}
          <div className="border-t pt-3"><label className="text-xs font-medium text-slate-600">换设备？输入教师提供的恢复码</label><div className="mt-2 flex gap-2"><Input value={recoveryInput} onChange={event=>setRecoveryInput(event.target.value)} placeholder="32位恢复码"/><Button variant="outline" size="sm" onClick={()=>void restoreLearning()}>恢复</Button></div></div>
          {studentCode&&<div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-500"><a className="inline-flex items-center gap-2 hover:text-slate-900" href={`/api/student/export?studentCode=${encodeURIComponent(studentCode)}`}><Download size={14}/>导出 JSON</a><a className="inline-flex items-center gap-2 hover:text-slate-900" href={`/api/student/export?studentCode=${encodeURIComponent(studentCode)}&format=csv`}>导出 CSV</a></div>}
          {studentCode&&<label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-500 hover:text-slate-900"><Upload size={14}/>导入 JSON 任务副本<input type="file" accept="application/json,.json" className="hidden" onChange={event=>{const file=event.target.files?.[0];if(file)void importFile(file);event.target.value="";}}/></label>}
        </CardContent></Card>
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-xs leading-5 text-slate-500"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-slate-400"/>学习过程以匿名编号保存。请勿在任务单中填写真实姓名、电话或家庭住址。</div>
      </aside>
    </main>);
}
