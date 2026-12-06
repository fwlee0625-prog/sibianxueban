import { useEffect } from "react";
import { TeacherAccountReview } from "../../features/teacher/TeacherAccountReview";
import { useTeacherSession } from "../providers/teacher-session-provider";

/** 学生账号审核页：筛选条件变化时自动重新拉取列表，审核动作由会话层提交。 */
export function TeacherAccountsRoute() {
  const teacher = useTeacherSession();

  useEffect(() => {
    if (!teacher.authenticated) return;
    if (teacher.accountsLoadedFilter === teacher.accountStatusFilter) return;
    void teacher.loadAccounts();
  }, [teacher.authenticated, teacher.accountsLoadedFilter, teacher.accountStatusFilter, teacher.loadAccounts]);

  return (
    <TeacherAccountReview
      error={teacher.error}
      accounts={teacher.accounts}
      statusFilter={teacher.accountStatusFilter}
      onStatusFilterChange={teacher.setAccountStatusFilter}
      busyId={teacher.accountBusyId}
      onRefresh={() => void teacher.loadAccounts()}
      onReview={(accountId, decision, reason) => void teacher.review(accountId, decision, reason)}
      passwordReset={teacher.passwordReset}
      onResetPassword={accountId => void teacher.resetPassword(accountId)}
      onClearPasswordReset={teacher.clearPasswordReset}
    />
  );
}
