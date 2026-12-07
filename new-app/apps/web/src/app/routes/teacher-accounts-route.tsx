import { useEffect } from "react";
import { TeacherAccounts } from "../../features/teacher/TeacherAccounts";
import { useTeacherSession } from "../providers/teacher-session-provider";

export function TeacherAccountsRoute() {
  const teacher = useTeacherSession();

  useEffect(() => {
    if (teacher.authenticated) void teacher.loadAccounts();
  }, [teacher.authenticated, teacher.loadAccounts]);

  return (
    <TeacherAccounts
      error={teacher.error}
      accounts={teacher.accounts}
      onPageChange={page => void teacher.loadAccounts(page)}
      busyId={teacher.accountBusyId}
      onRefresh={() => void teacher.loadAccounts(teacher.accounts?.page)}
      passwordReset={teacher.passwordReset}
      onResetPassword={accountId => void teacher.resetPassword(accountId)}
      onClearPasswordReset={teacher.clearPasswordReset}
    />
  );
}
