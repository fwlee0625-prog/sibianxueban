import { BookOpen, BrainCircuit, ChevronRight, GraduationCap, LayoutDashboard, MessageCircle, ShieldCheck } from "lucide-react";

const lessons = [
  ["信息检索的模型", "明确需求 · 把大问题拆解成可检索的小问题", "信息需求分析卡", "问题解决"],
  ["搜索引擎与在线数据库", "选择工具 · 让信息需求决定工具选择", "检索工具选择表", "决策"],
  ["信息检索的方法", "优化检索 · 用证据验证检索策略", "检索策略优化记录", "问题解决 · 决策"],
  ["利用检索素材制作海报", "判断与创作 · 让可靠资料变成清楚表达", "资料评价表与海报初稿", "批判性思维 · 创造性思维"],
  ["单元综合实践", "评价与改进 · 完成海报终稿与学习反思", "海报终稿与修改反思", "综合应用"],
];

export default function App() {
  return <div className="min-h-screen">
    <header className="border-b bg-white/85 backdrop-blur"><div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-slate-800 p-2 text-white"><BrainCircuit size={22}/></div><div><div className="font-semibold">思辨学伴</div><div className="text-xs tracking-widest text-slate-400">SIBIAN LEARNING COMPANION</div></div></div>
      <div className="flex items-center gap-2 rounded-full border bg-slate-50 px-3 py-1.5 text-sm text-slate-600"><span className="h-2 w-2 rounded-full bg-emerald-500"/>学习空间 · 七年级信息科技</div>
    </div></header>
    <main className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="space-y-7">
        <div className="rounded-3xl bg-slate-900 p-8 text-white shadow-sm md:p-10"><div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs text-slate-200"><GraduationCap size={14}/>单元任务 · 5 课时</div><h1 className="text-3xl font-semibold tracking-tight md:text-4xl">制作一张校园科普海报</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">从发现问题、检索资料到判断证据与创意表达，让自己的想法一步步成为作品。</p><div className="mt-8 flex flex-wrap items-center gap-4"><button className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100">开启第一课 <ChevronRight size={16}/></button><span className="text-xs text-slate-400">先独立思考，再与 AI 学伴一起探索</span></div></div>
        <div className="flex items-end justify-between"><div><h2 className="text-xl font-semibold">你的探索路径</h2><p className="mt-1 text-sm text-slate-500">五节课，把想法一步步变成作品</p></div><span className="text-xs text-slate-400">0 / 5 已完成</span></div>
        <div className="grid gap-3">{lessons.map(([title,subtitle,output,dimension],i)=><button key={title} className="group flex w-full items-center gap-4 rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><BookOpen size={22}/></div><div className="min-w-0 flex-1"><div className="mb-1 flex flex-wrap items-center gap-2"><span className="text-xs font-medium text-slate-500">第 {i+1} 课</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{dimension}</span></div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm text-slate-500">{subtitle}</p><p className="mt-2 text-xs text-slate-400">学习成果：{output}</p></div><ChevronRight size={20} className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-slate-700"/></button>)}</div>
      </section>
      <aside className="space-y-4"><div className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h3 className="font-semibold">我的学习进度</h3><LayoutDashboard size={17} className="text-slate-400"/></div><div className="my-6 flex items-center justify-center"><div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-[10px] border-slate-100"><strong className="text-3xl">0<span className="text-base text-slate-400">/5</span></strong><span className="mt-1 text-xs text-slate-500">课时已完成</span></div></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"/><p className="mt-4 text-sm text-slate-500">不急着找答案，先试着找方向。</p></div><div className="rounded-2xl border bg-white p-5"><div className="flex items-center gap-2 font-semibold"><MessageCircle size={17}/>AI 学伴</div><p className="mt-2 text-sm leading-6 text-slate-500">先写下你的初步想法或遇到的困难，学伴会通过提问帮助你继续思考。</p></div><div className="flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-xs text-slate-500"><ShieldCheck size={16}/>使用匿名编号，记录自己的思考</div></aside>
    </main></div>;
}
