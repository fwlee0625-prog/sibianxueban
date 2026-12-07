import { useState } from "react";
import { KeyRound, RefreshCw, Users } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import type { AccountPage } from "../../lib/api";
import { TeacherPageHeader } from "./TeacherPageHeader";

type Props = {
  error: string;
  accounts: AccountPage | null;
  onPageChange: (page: number) => void;
  busyId: string;
  onRefresh: () => void;
  /** 最近一次重置密码的结果，明文只在这里展示一次。 */
  passwordReset: { username: string; password: string } | null;
  onResetPassword: (accountId: string) => void;
  onClearPasswordReset: () => void;
};

export function TeacherAccounts({ error, accounts, onPageChange, busyId, onRefresh, passwordReset, onResetPassword, onClearPasswordReset }: Props) {
  const [resettingId, setResettingId] = useState("");

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <TeacherPageHeader
        eyebrow="教师端"
        title="学生账号管理"
        actions={
          <Button size="sm" variant="outline" onClick={onRefresh}>
            <RefreshCw size={14} />刷新
          </Button>
        }
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <Users size={17} />学生账号
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {accounts && <p className="text-xs text-muted-foreground">共 {accounts.total} 个账号</p>}

          <div className="app-table-frame">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="px-3 py-3 font-medium">账号</th>
                  <th className="px-3 py-3 font-medium">学习编号</th>
                  <th className="px-3 py-3 font-medium">密码更新时间</th>
                  <th className="px-3 py-3 font-medium">注册时间</th>
                  <th className="px-3 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {accounts?.accounts.map(item => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="px-3 py-3 font-medium">{item.username}</td>
                    <td className="px-3 py-3 text-slate-500">{item.studentCode ?? "—"}</td>
                    <td className="px-3 py-3 text-xs text-slate-500">
                      {item.passwordUpdatedAt ? new Date(item.passwordUpdatedAt).toLocaleString() : "—"}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500">{new Date(item.createdAt).toLocaleString()}</td>
                    <td className="px-3 py-3">
                      <Button size="sm" variant="outline" disabled={Boolean(busyId)} onClick={() => setResettingId(item.id)}>
                        <KeyRound size={14} />重置密码
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {accounts?.total === 0 && <div className="py-8 text-center text-sm text-muted-foreground">暂无学生账号</div>}

          {accounts && accounts.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button size="sm" variant="outline" disabled={accounts.page <= 1} onClick={() => onPageChange(accounts.page - 1)}>上一页</Button>
              <span className="text-xs text-muted-foreground">第 {accounts.page} / {accounts.totalPages} 页</span>
              <Button size="sm" variant="outline" disabled={accounts.page >= accounts.totalPages} onClick={() => onPageChange(accounts.page + 1)}>下一页</Button>
            </div>
          )}

          {resettingId && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <p className="flex-1 text-xs leading-5 text-amber-900">
                确认重置这个账号的密码？旧密码立即失效，系统会生成一次性新密码并只显示一次。
              </p>
              <Button
                size="sm"
                disabled={Boolean(busyId)}
                onClick={() => { onResetPassword(resettingId); setResettingId(""); }}
              >
                <KeyRound size={14} />确认重置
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
