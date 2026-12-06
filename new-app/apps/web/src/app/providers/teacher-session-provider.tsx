import { createContext, useCallback, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { fetchTeacherAccounts, fetchTeacherRecord, fetchTeacherRecords, resetStudentPassword, reviewAccount, type AccountPage, type LearningRecord, type TeacherPage } from "../../lib/api";
import { useAuth } from "./auth-provider";

const errorText = (error: unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";
type Revision = LearningRecord["revisions"][number];

type TeacherSessionValue = {
  authenticated: boolean;
  error: string;
  clearError: () => void;
  page: TeacherPage | null;
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  lessonFilter: string;
  setLessonFilter: Dispatch<SetStateAction<string>>;
  statusFilter: string;
  setStatusFilter: Dispatch<SetStateAction<string>>;
  pageNo: number;
  record: LearningRecord | null;
  compareRevisionA: string;
  setCompareRevisionA: Dispatch<SetStateAction<string>>;
  compareRevisionB: string;
  setCompareRevisionB: Dispatch<SetStateAction<string>>;
  revisionA: Revision | undefined;
  revisionB: Revision | undefined;
  changedRevisionFields: string[];
  /** 最近一次重置密码的结果，明文只在界面上显示一次。 */
  passwordReset: { username: string; password: string } | null;
  exportQuery: string;
  accounts: AccountPage | null;
  accountStatusFilter: string;
  setAccountStatusFilter: Dispatch<SetStateAction<string>>;
  accountBusyId: string;
  /** 已加载的账号列表对应的筛选值，用于避免各模块重复请求。 */
  accountsLoadedFilter: string;
  /** 已加载的学习记录列表对应的筛选签名，用于避免各模块重复请求。 */
  recordsLoadedKey: string;
  loadRecords: (page?: number) => Promise<void>;
  openRecord: (id: string) => Promise<void>;
  loadAccounts: () => Promise<void>;
  review: (accountId: string, decision: "approve" | "reject", reason?: string) => Promise<void>;
  resetPassword: (accountId: string) => Promise<void>;
  clearPasswordReset: () => void;
};

const TeacherSessionContext = createContext<TeacherSessionValue | null>(null);

/** 教师端会话：筛选、分页、只读记录详情与学生账号审核。登录态由 AuthProvider 统一管理。 */
export function TeacherSessionProvider({ children }: { children: ReactNode }) {
  const { account } = useAuth();
  const authenticated = account?.role === "teacher";
  const [error, setError] = useState("");
  const [page, setPage] = useState<TeacherPage | null>(null);
  const [query, setQuery] = useState("");
  const [lessonFilter, setLessonFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [pageNo, setPageNo] = useState(1);
  const [record, setRecord] = useState<LearningRecord | null>(null);
  const [compareRevisionA, setCompareRevisionA] = useState("");
  const [compareRevisionB, setCompareRevisionB] = useState("");
  const [passwordReset, setPasswordReset] = useState<{ username: string; password: string } | null>(null);
  const [accounts, setAccounts] = useState<AccountPage | null>(null);
  const [accountStatusFilter, setAccountStatusFilter] = useState("pending");
  const [accountBusyId, setAccountBusyId] = useState("");
  const [accountsLoadedFilter, setAccountsLoadedFilter] = useState("");
  const [recordsLoadedKey, setRecordsLoadedKey] = useState("");

  const clearError = useCallback(() => { setError(""); }, []);

  const loadRecords = useCallback(async (pageNumber = 1) => {
    const params = new URLSearchParams({ page: String(pageNumber), limit: "20" });
    if (query.trim()) params.set("q", query.trim());
    if (lessonFilter !== "all") params.set("lessonId", lessonFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    try {
      const result = await fetchTeacherRecords(params);
      setPage(result);
      setPageNo(result.page);
      setRecordsLoadedKey(`${query.trim()}|${lessonFilter}|${statusFilter}`);
    } catch (loadError) {
      setError(errorText(loadError));
    }
  }, [query, lessonFilter, statusFilter]);

  const openRecord = useCallback(async (id: string) => {
    try {
      const result = await fetchTeacherRecord(id);
      setRecord(result.record);
      const versions = result.record.revisions;
      setCompareRevisionA(versions[versions.length - 2]?.id ?? versions[0]?.id ?? "");
      setCompareRevisionB(versions[versions.length - 1]?.id ?? "");
    } catch (openError) {
      setError(errorText(openError));
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    const params = new URLSearchParams({ page: "1", limit: "50" });
    if (accountStatusFilter !== "all") params.set("status", accountStatusFilter);
    try {
      setAccounts(await fetchTeacherAccounts(params));
      setAccountsLoadedFilter(accountStatusFilter);
    } catch (loadError) {
      setError(errorText(loadError));
    }
  }, [accountStatusFilter]);

  const review = useCallback(async (accountId: string, decision: "approve" | "reject", reason?: string) => {
    setAccountBusyId(accountId);
    try {
      await reviewAccount(accountId, decision, reason);
      await loadAccounts();
    } catch (reviewError) {
      setError(errorText(reviewError));
    } finally {
      setAccountBusyId("");
    }
  }, [loadAccounts]);

  /** 教师重置学生密码：明文密码只在这里取一次，界面关闭后不再保留。 */
  const resetPassword = useCallback(async (accountId: string) => {
    setAccountBusyId(accountId);
    try {
      const result = await resetStudentPassword(accountId);
      setPasswordReset({ username: result.account.username, password: result.password });
      await loadAccounts();
    } catch (resetError) {
      setError(errorText(resetError));
    } finally {
      setAccountBusyId("");
    }
  }, [loadAccounts]);

  const clearPasswordReset = useCallback(() => { setPasswordReset(null); }, []);

  useEffect(() => {
    if (!authenticated) {
      setPage(null);
      setRecord(null);
      setPasswordReset(null);
      setAccounts(null);
      setPageNo(1);
      setAccountsLoadedFilter("");
      setRecordsLoadedKey("");
    }
  }, [authenticated]);

  const revisionA = useMemo(() => record?.revisions.find(revision => revision.id === compareRevisionA), [record, compareRevisionA]);
  const revisionB = useMemo(() => record?.revisions.find(revision => revision.id === compareRevisionB), [record, compareRevisionB]);
  const changedRevisionFields = useMemo(
    () => Array.from(new Set([...Object.keys(revisionA?.fields ?? {}), ...Object.keys(revisionB?.fields ?? {})]))
      .filter(key => (revisionA?.fields[key] ?? "") !== (revisionB?.fields[key] ?? "")),
    [revisionA, revisionB],
  );
  const exportQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (lessonFilter !== "all") params.set("lessonId", lessonFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    return params.toString();
  }, [query, lessonFilter, statusFilter]);

  const value = useMemo<TeacherSessionValue>(() => ({
    authenticated, error, clearError,
    page, query, setQuery, lessonFilter, setLessonFilter, statusFilter, setStatusFilter, pageNo,
    record, compareRevisionA, setCompareRevisionA, compareRevisionB, setCompareRevisionB,
    revisionA, revisionB, changedRevisionFields, passwordReset, exportQuery,
    accounts, accountStatusFilter, setAccountStatusFilter, accountBusyId, accountsLoadedFilter, recordsLoadedKey,
    loadRecords, openRecord, loadAccounts, review, resetPassword, clearPasswordReset,
  }), [
    authenticated, error, clearError, page, query, lessonFilter, statusFilter, pageNo,
    record, compareRevisionA, compareRevisionB, revisionA, revisionB, changedRevisionFields, passwordReset, exportQuery,
    accounts, accountStatusFilter, accountBusyId, accountsLoadedFilter, recordsLoadedKey,
    loadRecords, openRecord, loadAccounts, review, resetPassword, clearPasswordReset,
  ]);

  return <TeacherSessionContext.Provider value={value}>{children}</TeacherSessionContext.Provider>;
}

export function useTeacherSession(): TeacherSessionValue {
  const value = useContext(TeacherSessionContext);
  if (!value) throw new Error("useTeacherSession 必须在 TeacherSessionProvider 内使用。");
  return value;
}
