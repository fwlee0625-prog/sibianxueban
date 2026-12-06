import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useBlocker, useNavigate, useParams } from "react-router-dom";
import { LessonWorkspace } from "../../features/student/LessonWorkspace";
import {
  createRecord, fetchRecord, reopenRecord, saveInitialAttempt, saveRecord, sendChat, submitRecord, syncPriorContext,
  type ChatRequest, type LearningRecord,
} from "../../lib/api";
import { initialStep, type LessonStepId } from "../../lib/lesson-steps";
import { getSubmissionIssue, pendingChat } from "../../lib/lesson-workflow";
import { lessons, parseLessonId, type LessonDefinition } from "../../lib/lessons";
import { useAppStatus } from "../providers/app-status-provider";
import { useNotice } from "../providers/notice-provider";
import { useStudentSession } from "../providers/student-session-provider";

type SaveState = "idle" | "saving" | "saved" | "error";
const errorText = (error: unknown) => error instanceof Error ? error.message : "操作失败，请稍后重试。";
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
const draftKey = (record: LearningRecord) => `sibian:composer:${record.id}`;

export function LessonRoute() {
  const { lessonId } = useParams();
  const { studentCode, ready } = useStudentSession();
  const id = parseLessonId(lessonId);
  if (!id || (ready && !studentCode)) return <Navigate to="/" replace />;
  if (!ready) return <LessonLoading />;
  return <LessonSession key={`${studentCode}:${id}`} lesson={lessons[id - 1]} studentCode={studentCode} />;
}

function LessonLoading() {
  return <main className="page-home-width py-8"><p className="app-glass px-4 py-14 text-center text-sm text-muted-foreground" role="status">正在打开本课任务单……</p></main>;
}

function LessonSession({ lesson, studentCode }: { lesson: LessonDefinition; studentCode: string }) {
  const navigate = useNavigate();
  const { aiConfigured } = useAppStatus();
  const { studentRecords, upsertRecord } = useStudentSession();
  const { setNotice, setError, clearNotice } = useNotice();

  const [activeRecord, setActiveRecord] = useState<LearningRecord | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [initialKind, setInitialKind] = useState<"answer" | "difficulty">("answer");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [chatText, setChatText] = useState("");
  const [chatStage, setChatStage] = useState<ChatRequest["stage"]>("explore");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retryChat, setRetryChat] = useState<ChatRequest | null>(null);
  const chatRequest = useRef<AbortController | null>(null);
  const writing = useRef(false);
  const autoSave = useRef<Promise<LearningRecord> | null>(null);
  const [fadeReason, setFadeReason] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [step, setStep] = useState<LessonStepId>(1);

  const updateRecord = useCallback((record: LearningRecord) => {
    setActiveRecord(record);
    upsertRecord(record);
  }, [upsertRecord]);

  const [existingId] = useState(() => studentRecords
    .filter(record => record.lessonId === lesson.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.id);

  useEffect(() => {
    let alive = true;
    const opening = existingId ? fetchRecord(existingId, studentCode) : createRecord(studentCode, lesson.id);
    void opening.then(async ({ record: opened }) => {
      let record = opened;
      let syncError = "";
      if (alive && opened.status === "draft" && opened.lessonId > 1) {
        try {
          ({ record } = await syncPriorContext(opened.id, studentCode));
        } catch (error) {
          syncError = `暂时无法更新前课成果。${errorText(error)}`;
        }
      }
      if (!alive) return;
      updateRecord(record);
      setFields(record.fields);
      setStep(initialStep(record));
      setInitialKind(record.initialAttempt?.kind ?? "answer");
      setRetryChat(pendingChat(record));
      try { setChatText(window.sessionStorage.getItem(draftKey(record)) ?? ""); } catch { /* Storage may be unavailable. */ }
      clearNotice();
      if (syncError) setError(syncError);
    }).catch(error => {
      if (!alive) return;
      setError(errorText(error));
      navigate("/", { replace: true });
    });
    return () => {
      alive = false;
      chatRequest.current?.abort();
      chatRequest.current = null;
    };
  }, [existingId, lesson.id, studentCode, updateRecord, clearNotice, setError, navigate]);

  const dirty = Boolean(activeRecord?.status === "draft" && JSON.stringify(fields) !== JSON.stringify(activeRecord.fields));
  const navigation = useBlocker(({ currentLocation, nextLocation }) =>
    (dirty || busy) && currentLocation.pathname !== nextLocation.pathname);
  const saveFields = useCallback(async (record: LearningRecord, nextFields: Record<string, string>, saveVersion = false) => {
    if (!saveVersion && JSON.stringify(record.fields) === JSON.stringify(nextFields)) return record;
    setSaveState("saving");
    try {
      const { record: saved } = await saveRecord(record.id, studentCode, nextFields, saveVersion);
      updateRecord(saved);
      setSaveState("saved");
      return saved;
    } catch (error) {
      setSaveState("error");
      throw error;
    }
  }, [studentCode, updateRecord]);

  useEffect(() => {
    if (!activeRecord || !dirty || busy || sending) return;
    const timer = window.setTimeout(() => {
      if (writing.current || autoSave.current) return;
      const request = saveFields(activeRecord, fields);
      autoSave.current = request;
      void request.catch(error => setError(errorText(error))).finally(() => { autoSave.current = null; });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [activeRecord, fields, dirty, busy, sending, saveFields, setError]);

  useEffect(() => {
    if (!dirty) return;
    const warnUnsaved = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warnUnsaved);
    return () => window.removeEventListener("beforeunload", warnUnsaved);
  }, [dirty]);

  const runWrite = useCallback(async (operation: (record: LearningRecord) => Promise<void>) => {
    if (!activeRecord || writing.current) return;
    writing.current = true;
    setBusy(true);
    clearNotice();
    try {
      const latest = await autoSave.current?.catch(() => null);
      await operation(latest ?? activeRecord);
    } catch (error) {
      setError(errorText(error));
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }, [activeRecord, clearNotice, setError]);

  useEffect(() => {
    if (navigation.state !== "blocked" || busy) return;
    if (!dirty) {
      navigation.proceed();
      return;
    }
    void runWrite(async record => {
      try {
        await saveFields(record, fields);
        navigation.proceed();
      } catch (error) {
        navigation.reset();
        throw error;
      }
    });
  }, [navigation, busy, dirty, fields, runWrite, saveFields]);

  function updateChatText(value: string) {
    setChatText(value);
    if (!activeRecord) return;
    try {
      if (value) window.sessionStorage.setItem(draftKey(activeRecord), value);
      else window.sessionStorage.removeItem(draftKey(activeRecord));
    } catch { /* Storage may be unavailable. */ }
  }

  async function exchange(record: LearningRecord, payload: ChatRequest, clearComposer: boolean) {
    const request = new AbortController();
    chatRequest.current = request;
    setRetryChat(null);
    setSending(true);
    try {
      const result = await sendChat(record.id, payload, request.signal);
      if (chatRequest.current !== request) return;
      updateRecord(result.record);
      if (clearComposer) updateChatText("");
      if (payload.action === "fade") setFadeReason("");
    } catch (error) {
      if (chatRequest.current !== request) return;
      setRetryChat(payload);
      setError(request.signal.aborted ? "已停止生成，可以重试这条消息。" : errorText(error));
      try {
        const latest = await fetchRecord(record.id, studentCode);
        if (chatRequest.current === request) updateRecord(latest.record);
      } catch { /* Keep the current error and retry action. */ }
    } finally {
      if (chatRequest.current === request) {
        chatRequest.current = null;
        setSending(false);
      }
    }
  }

  function confirmInitial() {
    const text = fields.initial?.trim() ?? "";
    void runWrite(async record => {
      const { record: saved } = await saveInitialAttempt(record.id, studentCode, text, initialKind);
      setFields(saved.fields);
      updateRecord(saved);
      setSaveState("saved");
      setStep(2);
      setChatStage("explore");
      if (aiConfigured && saved.initialAttempt?.provenance === "before_ai") {
        await exchange(saved, { studentCode, message: text, messageId: newId(), stage: "explore", action: "message" }, false);
      }
    });
  }

  function sendMessage(action: NonNullable<ChatRequest["action"]> = "message", retry?: ChatRequest) {
    if (!aiConfigured || !activeRecord?.initialAttempt || activeRecord.status === "submitted") return;
    const message = action === "message" ? chatText.trim() : "";
    const reason = action === "fade" ? fadeReason.trim() : undefined;
    if (!retry && ((action === "message" && !message) || (action === "fade" && !reason))) return;
    const matchingRetry = retryChat?.message === message && retryChat.action === action && retryChat.reason === reason;
    const payload = retry ?? (matchingRetry ? retryChat : null) ?? {
      studentCode, message, messageId: newId(), stage: chatStage, action, ...(reason ? { reason } : {}),
    };
    void runWrite(async record => {
      const saved = await saveFields(record, fields);
      await exchange(saved, payload, payload.action === "message" && payload.message === chatText.trim());
    });
  }

  function finishLesson() {
    const issue = getSubmissionIssue(lesson, { ...fields, initial: activeRecord?.initialAttempt?.text ?? fields.initial });
    if (issue) {
      setError(issue.message);
      document.getElementById(`field-${issue.key}`)?.focus();
      return;
    }
    void runWrite(async record => {
      await saveFields(record, fields);
      const result = await submitRecord(record.id, studentCode);
      updateRecord(result.record);
      setNotice("任务单已提交，历史过程已保留。");
    });
  }

  function continueEditing() {
    void runWrite(async record => {
      const result = await reopenRecord(record.id, studentCode);
      updateRecord(result.record);
      setStep(result.record.initialAttempt ? 3 : 1);
      setChatStage(result.record.initialAttempt ? "reflect" : "explore");
      setNotice("已保留提交版本，现在可以继续修改。");
    });
  }

  function changeStep(next: LessonStepId) {
    setStep(next);
    if (next === 2) setChatStage("explore");
    if (next === 3) setChatStage("reflect");
  }

  if (!activeRecord) return <LessonLoading />;

  return <LessonWorkspace
    activeRecord={activeRecord} lesson={lesson} saveState={saveState} busy={busy}
    step={step} setStep={changeStep}
    initialText={fields.initial ?? ""} setInitialText={value => setFields(current => ({ ...current, initial: value }))}
    initialKind={initialKind} setInitialKind={setInitialKind} confirmInitial={confirmInitial}
    fields={fields} setFields={setFields} showHistory={showHistory} setShowHistory={setShowHistory}
    saveVersion={() => void runWrite(async record => {
      await saveFields(record, fields, true);
      setNotice("当前任务单版本已保存，可在修改历史中查看。");
    })}
    continueEditing={continueEditing} finishLesson={finishLesson}
    aiConfigured={aiConfigured} chatStage={chatStage} setChatStage={setChatStage}
    chatText={chatText} setChatText={updateChatText} sending={sending} sendMessage={sendMessage}
    stopChat={() => chatRequest.current?.abort()}
    retryChat={retryChat ? () => sendMessage(retryChat.action, retryChat) : undefined}
    fadeReason={fadeReason} setFadeReason={setFadeReason}
    onBack={() => navigate("/")}
  />;
}
