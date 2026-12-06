import { useState } from "react";
import { Check, KeyRound, Loader2, RefreshCw, UserCheck, X } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import type { Account, AccountPage } from "../../lib/api";
import { TeacherPageHeader } from "./TeacherPageHeader";

type Props = {
  error: string;
  accounts: AccountPage | null;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  busyId: string;
  onRefresh: () => void;
  onReview: (accountId: string, decision: "approve" | "reject", reason?: string) => void;
  /** 最近一次重置密码的结果，明文只在这里展示一次。 */
  passwordReset: { username: string; password: string } | null;
  onResetPassword: (accountId: string) => void;
  onClearPasswordReset: () => void;
};

const STATUS_LABEL: Record<Account["status"], string> = { pending: "待审核", approved: "已通过", rejected: "已驳回" };
const STATUS_VARIANT: Record<Account["status"], "muted" | "success" | "outline"> = { pending: "outline", approved: "success", rejected: "muted" };

/** 学生账号审核：学生注册后需在此通过审核才能登录，驳回必须填写原因；同时可重置学生密码。 */
export function TeacherAccountReview({ error, accounts, statusFilter, onStatusFilterChange, busyId, onRefresh, onReview, passwordReset, onResetPassword, onClearPasswordReset }: Props) {
  const [rejectingId, setRejectingId] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [resettingId, setResettingId] = useState("");
  const pendingTotal = accounts?.pendingTotal ?? 0;

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <TeacherPageHeader
        eyebrow="教师端"
        title="学生账号审核"
        actions={
          <>
            {pendingTotal > 0 ? <Badge variant="outline">{pendingTotal} 个待审核</Badge> : null}
            <Button size="sm" variant="outline" onClick={onRefresh}>
              <RefreshCw size={14} />刷新
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <UserCheck size={17} />注册申请
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onValueChange={onStatusFilterChange}>
              <SelectTrigger size="sm" className="w-[124px]" aria-label="按审核状态筛选账号">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">待审核</SelectItem>
                <SelectItem value="approved">已通过</SelectItem>
                <SelectItem value="rejected">已驳回</SelectItem>
                <SelectItem value="all">全部</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">共 {accounts?.total ?? 0} 个账号</span>
          </div>

          <div className="app-table-frame">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="px-3 py-3 font-medium">账号</th>
                  <th className="px-3 py-3 font-medium">姓名/昵称</th>
                  <th className="px-3 py-3 font-medium">学习编号</th>
                  <th className="px-3 py-3 font-medium">状态</th>
                  <th className="px-3 py-3 font-medium">申请时间</th>
                  <th className="px-3 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {accounts?.accounts.map(item => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="px-3 py-3 font-medium">{item.username}</td>
                    <td className="px-3 py-3">{item.displayName}</td>
                    <td className="px-3 py-3 text-slate-500">{item.studentCode ?? "—"}</td>
                    <td className="px-3 py-3">
                      <Badge variant={STATUS_VARIANT[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                      {item.rejectReason && <span className="ml-2 text-xs text-muted-foreground">原因：{item.rejectReason}</span>}
                      {item.passwordUpdatedAt && (
                        <div className="mt-1 text-[11px] text-muted-foreground">密码更新于 {new Date(item.passwordUpdatedAt).toLocaleString()}</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.status === "pending" ? (
                          <>
                            <Button size="sm" disabled={busyId === item.id} onClick={() => onReview(item.id, "approve")}>
                              {busyId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}通过
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === item.id}
                              onClick={() => { setRejectingId(item.id); setRejectReason(""); }}
                            >
                              <X size={14} />驳回
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {item.reviewedAt ? `审核于 ${new Date(item.reviewedAt).toLocaleString()}` : "—"}
                          </span>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() => { setResettingId(item.id); setRejectingId(""); }}
                        >
                          <KeyRound size={14} />重置密码
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!accounts?.accounts.length && <div className="py-8 text-center text-sm text-muted-foreground">当前筛选下没有学生账号</div>}

          {rejectingId && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
              <Input
                className="min-w-0 basis-full sm:basis-52 sm:flex-1"
                value={rejectReason}
                onChange={event => setRejectReason(event.target.value)}
                placeholder="填写驳回原因（不超过100字）"
                maxLength={100}
              />
              <Button
                size="sm"
                variant="destructive"
                disabled={!rejectReason.trim() || busyId === rejectingId}
                onClick={() => { onReview(rejectingId, "reject", rejectReason.trim()); setRejectingId(""); setRejectReason(""); }}
              >
                确认驳回
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setRejectingId(""); setRejectReason(""); }}>取消</Button>
            </div>
          )}

          {resettingId && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <p className="flex-1 text-xs leading-5 text-amber-900">
                确认重置这个账号的密码？旧密码立即失效，系统会生成一次性新密码并只显示一次。
              </p>
              <Button
                size="sm"
                disabled={busyId === resettingId}
                onClick={() => { onResetPassword(resettingId); setResettingId(""); }}
              >
                {busyId === resettingId ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}确认重置
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setResettingId("")}>取消</Button>
            </div>
          )}

          {passwordReset && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <div className="text-xs font-semibold text-amber-900">账号 {passwordReset.username} 的新密码（只显示一次）</div>
              <div className="my-2 break-all font-mono text-lg tracking-wider text-amber-950">{passwordReset.password}</div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] leading-5 text-amber-800">
                  请当面告知学生，旧密码已失效。系统不保存明文密码，关闭本提示后无法再次查看。
                </p>
                <Button size="sm" variant="outline" onClick={onClearPasswordReset}>我已记录</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
