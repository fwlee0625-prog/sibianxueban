import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchRecords, importTaskCopies, type LearningRecord } from "../../lib/api";
import { lessons, type LessonDefinition } from "../../lib/lessons";
import { useAuth } from "./auth-provider";
import { useNotice } from "./notice-provider";

const errorText = (error: unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";

type StudentSessionValue = {
  studentCode: string;
  records: LearningRecord[];
  studentRecords: LearningRecord[];
  submittedCount: number;
  nextLesson: LessonDefinition;
  ready: boolean;
  importFile: (file: File) => Promise<void>;
  upsertRecord: (record: LearningRecord) => void;
};

const StudentSessionContext = createContext<StudentSessionValue | null>(null);

/** 学生端会话：学习编号来自登录账号，跨路由保持，首页与课时工作区共用。 */
export function StudentSessionProvider({ children }: { children: ReactNode }) {
  const { account } = useAuth();
  const studentCode = account?.role === "student" ? account.studentCode ?? "" : "";
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [ready, setReady] = useState(false);
  const { setNotice, setError } = useNotice();

  const studentRecords = useMemo(() => records.filter(record => record.studentCode === studentCode), [records, studentCode]);
  const submittedCount = useMemo(
    () => new Set(studentRecords.filter(record => record.status === "submitted").map(record => record.lessonId)).size,
    [studentRecords],
  );
  const nextLesson = useMemo(
    () => lessons.find(item => !studentRecords.some(record => record.lessonId === item.id && record.status === "submitted")) ?? lessons[4],
    [studentRecords],
  );

  const upsertRecord = useCallback((record: LearningRecord) => {
    setRecords(current => current.some(item => item.id === record.id)
      ? current.map(item => item.id === record.id ? record : item)
      : [record, ...current]);
  }, []);

  useEffect(() => {
    if (!studentCode) {
      setRecords([]);
      setReady(false);
      return;
    }
    let alive = true;
    setReady(false);
    void (async () => {
      try {
        const result = await fetchRecords(studentCode);
        if (!alive) return;
        setRecords(result.records);
        if (result.truncated) setNotice("当前账号关联的记录超过5000条，列表只显示最近5000条。请使用教师端筛选或导出完整数据。");
      } catch (error) {
        if (alive) setError(errorText(error));
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => { alive = false; };
  }, [studentCode, setNotice, setError]);

  const importFile = useCallback(async (file: File) => {
    if (!studentCode) { setError("当前账号没有学习编号，无法导入任务副本。"); return; }
    if (file.size > 8 * 1024 * 1024) { setError("导入文件不能超过8MB。"); return; }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("JSON文件格式不正确。");
      const result = await importTaskCopies(studentCode, parsed);
      const refreshed = await fetchRecords(studentCode);
      setRecords(refreshed.records);
      if (refreshed.truncated) setNotice("当前学习记录超过5000条，列表已限制显示。请联系教师导出完整数据。");
      setNotice(`导入完成：新增 ${result.imported} 条，跳过重复 ${result.skipped} 条。导入记录会以草稿副本保存，原始初答和历史版本不会冒充本机新记录。`);
    } catch (error) {
      setError(errorText(error));
    }
  }, [studentCode, setNotice, setError]);

  const value = useMemo<StudentSessionValue>(() => ({
    studentCode,
    records, studentRecords, submittedCount, nextLesson, ready,
    importFile, upsertRecord,
  }), [
    studentCode, records, studentRecords, submittedCount, nextLesson, ready,
    importFile, upsertRecord,
  ]);

  return <StudentSessionContext.Provider value={value}>{children}</StudentSessionContext.Provider>;
}

export function useStudentSession(): StudentSessionValue {
  const value = useContext(StudentSessionContext);
  if (!value) throw new Error("useStudentSession 必须在 StudentSessionProvider 内使用。");
  return value;
}
