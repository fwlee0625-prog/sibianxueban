import { ArrowRight, ClipboardList, Download, ShieldCheck, UserCheck, type LucideIcon } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import type { AccountPage, TeacherPage } from "../../lib/api";
import { lessons } from "../../lib/lessons";
import { TeacherPageHeader } from "./TeacherPageHeader";

type Props = {
  accounts: AccountPage | null;
  page: TeacherPage | null;
  /** 当前列表筛选说明，用于说明记录条数对应的范围。 */
  filterSummary: string;
  onOpenAccounts: () => void;
  onOpenRecords: () => void;
};

type StatProps = {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone: "blue" | "green" | "violet";
};

/** 概览数字块：左图标、右数值与说明，保持三个数据块视觉一致。 */
function Stat({ label, value, hint, icon: Icon, tone }: StatProps) {
  return (
    <Card className="h-full">
      <CardContent className="flex items-start gap-4 p-5">
        <span className="app-icon-tile flex size-11 shrink-0 items-center justify-center rounded-xl" data-tone={tone}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="text-xs text-slate-500">{label}</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
          {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
        </div>
      </CardContent>
    </Card>
  );
}

/** 教师端工作台概览：待办数量、学习概况与操作边界说明，不做任何内容修改。 */
export function TeacherOverview({ accounts, page, filterSummary, onOpenAccounts, onOpenRecords }: Props) {
  const pendingTotal = accounts?.pendingTotal ?? 0;
  const total = page?.total ?? 0;
  const latest = page?.records?.[0];
  const filtered = filterSummary !== "全部记录";

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <TeacherPageHeader
        eyebrow="教师端"
        title="工作台"
        actions={
          <>
            <Button size="sm" variant="outline" onClick={onOpenAccounts}>
              <UserCheck size={14} />账号审核
            </Button>
            <Button size="sm" onClick={onOpenRecords}>
              <ClipboardList size={14} />学习记录
            </Button>
          </>
        }
      />

      <div className="grid gap-4 min-[560px]:grid-cols-3 md:grid-cols-2 lg:grid-cols-3">
        <Stat
          label="待审核账号"
          value={pendingTotal > 0 ? String(pendingTotal) : "0"}
          hint={pendingTotal > 0 ? undefined : "暂无待审核的学生账号"}
          icon={UserCheck}
          tone="green"
        />
        <Stat
          label={filtered ? "筛选结果条数" : "学习记录总数"}
          value={String(total)}
          hint={filterSummary}
          icon={ClipboardList}
          tone="blue"
        />
        <Stat
          label="最近更新"
          value={latest ? new Date(latest.updatedAt).toLocaleDateString() : "—"}
          hint={latest ? `${latest.studentCode} · 第${latest.lessonId}课 ${lessons[latest.lessonId - 1].title}` : "暂无学习记录"}
          icon={ShieldCheck}
          tone="violet"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">快捷入口</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <button
              type="button"
              onClick={onOpenAccounts}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
            >
              <UserCheck size={17} className="text-slate-400" />
              <span className="flex-1">
                <span className="block text-sm font-medium">学生账号审核</span>
              </span>
              {pendingTotal > 0 ? <Badge variant="outline">{pendingTotal} 个待审核</Badge> : null}
              <ArrowRight size={15} className="text-slate-300" />
            </button>
            <button
              type="button"
              onClick={onOpenRecords}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
            >
              <ClipboardList size={17} className="text-slate-400" />
              <span className="flex-1">
                <span className="block text-sm font-medium">学习记录与详情</span>
              </span>
              <ArrowRight size={15} className="text-slate-300" />
            </button>
            <a
              href="/api/teacher/export?format=csv"
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Download size={17} className="text-slate-400" />
              <span className="flex-1">
                <span className="block text-sm font-medium">导出全部学习记录</span>
              </span>
              <ArrowRight size={15} className="text-slate-300" />
            </a>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">教师操作边界</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm leading-6 text-slate-600">
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />可以查看初答、任务单、完整对话、版本与学习事件</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />可以按学习编号、课时与状态筛选，并导出 JSON / CSV</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />可以为忘记密码的学生重置密码，新密码只显示一次</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />不能修改学生回答、任务单、AI 历史、提示等级或学习事件</li>
              <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />列表中的统计数字只用于过程观察，不作为学生能力评分</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
