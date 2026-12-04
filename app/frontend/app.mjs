import {
  renderSidebar,
  renderTopbar,
  renderHome,
  renderProfileDialog,
  renderLeaveDialog,
} from './student-views.mjs';
import { renderLesson } from './lesson-view.mjs';
import { renderStudentRecords } from './student-records-view.mjs';
import {
  fetchRecords,
  fetchStatus,
  postChat,
  putRecord,
  redeemRecoveryCode,
} from './api.mjs';
import {
  TargetIcon,
  CompassIcon,
  SearchIcon,
  ShieldCheckIcon,
  FlagIcon,
  CheckIcon,
} from './icons.mjs';
import { React, jsxRuntime } from './vendor/react.mjs';
import {
  COURSES,
  APP_VERSION,
  PROMPT_VERSION,
  POLICY_VERSION,
} from './courses.mjs';
import {
  priorCourseRecords,
  getRecordStatus,
  mergeSavedRecord,
  isLearningRecord,
  hasLearningContent,
  createId,
  recordMetadata,
  createEvent,
  isMeaningfulAttempt,
  getScaffoldDecision,
  getRetryAction,
  readOutcome,
} from './records.mjs';
import {
  loadCachedRecords,
  loadCachedProfile,
  loadComposerDraft,
  saveCachedRecords,
  saveComposerDraft,
} from './storage.mjs';
import { getDraftStatus } from './task-sheet-status.mjs';
import { missingPosterIdea } from './lesson-guidance-1.2.2.mjs';
import { TeacherPage } from './teacher-page.mjs';
import { RevisionHistory } from './student-components.mjs';
const LEVEL_LABELS = [`自主思考`, `启发提问`, `关键线索`, `相似示例`];
const LESSON_ICONS = [
  TargetIcon,
  CompassIcon,
  SearchIcon,
  ShieldCheckIcon,
  FlagIcon,
];
const LESSON_COLORS = [`mint`, `sand`, `lavender`, `peach`, `blue`];
const now = () => new Date().toISOString();
const formatRecordTime = (e) =>
  new Date(e).toLocaleString(`zh-CN`, {
    month: `numeric`,
    day: `numeric`,
    hour: `2-digit`,
    minute: `2-digit`,
  });
function downloadStudentExport(e, t, n) {
  let r = URL.createObjectURL(
      new Blob([t], {
        type: n,
      }),
    ),
    i = document.createElement(`a`);
  i.href = r;
  i.download = e;
  i.click();
  setTimeout(() => URL.revokeObjectURL(r), 1e3);
}
function studentCsvCell(e) {
  let t = String(e ?? ``);
  return (
    /^[=+@\-\t\r]/.test(t) && (t = `'` + t),
    `"` + t.replace(/"/g, `""`) + `"`
  );
}
function App() {
  let [page, setPage] = React.useState(`home`),
    [lessonId, setLessonId] = React.useState(1),
    [studentCode, setStudentCode] = React.useState(`S001`),
    [codeInput, setCodeInput] = React.useState(``),
    [records, setRecords] = React.useState([]),
    [serviceStatus, setServiceStatus] = React.useState(null),
    [ready, setReady] = React.useState(false),
    [syncStatus, setSyncStatus] = React.useState(`加载中`),
    [error, setError] = React.useState(``),
    [toast, setToast] = React.useState(``),
    [dialog, setDialog] = React.useState(null),
    [sidebarOpen, setSidebarOpen] = React.useState(false),
    [taskSheetOpen, setTaskSheetOpen] = React.useState(false),
    [composer, setComposer] = React.useState(``),
    [chatPending, setChatPending] = React.useState(false),
    [stage, setStage] = React.useState(`explore`),
    [recordSearch, setRecordSearch] = React.useState(``),
    [profileConfirmed, setProfileConfirmed] = React.useState(false),
    [operationPending, setOperationPending] = React.useState(false),
    [initialAttemptKind, setInitialAttemptKind] = React.useState(`answer`),
    [historyOpen, setHistoryOpen] = React.useState(false),
    [fadeReasonOpen, setFadeReasonOpen] = React.useState(false),
    [fadeReason, setFadeReason] = React.useState(``),
    [recoveryInput, setRecoveryInput] = React.useState(``),
    [recoveryOpen, setRecoveryOpen] = React.useState(false),
    [leaveDialogOpen, setLeaveDialogOpen] = React.useState(false),
    [leaveError, setLeaveError] = React.useState(``),
    pendingNavigation = React.useRef(null),
    leaving = React.useRef(false),
    composerSaveFailed = React.useRef(false),
    cacheScope = React.useRef(``),
    currentRecords = React.useRef([]),
    localRevisions = React.useRef({}),
    syncedRevisions = React.useRef({}),
    chatEnd = React.useRef(null),
    sending = React.useRef(false),
    initialized = React.useRef(false),
    saveInFlight = React.useRef(null),
    retryRequest = React.useRef(null),
    lesson = COURSES.find((e) => e.id === lessonId),
    currentRecord = records.find(
      (e) => e.studentCode === studentCode && e.lessonId === lessonId,
    ),
    studentRecords = records.filter((e) => e.studentCode === studentCode),
    submittedCount = studentRecords.filter(
      (e) => e.status === `submitted`,
    ).length,
    previousCourses = currentRecord
      ? priorCourseRecords(studentRecords, currentRecord)
      : [],
    filteredRecords = records.filter(
      (e) =>
        e.studentCode === studentCode &&
        (!recordSearch ||
          `${e.studentCode} ${COURSES[e.lessonId - 1]?.title}`
            .toLowerCase()
            .includes(recordSearch.toLowerCase())),
    ),
    busy = chatPending || operationPending,
    recordStatus = currentRecord ? getRecordStatus(currentRecord) : `empty`,
    hasPendingChanges = !!(
      currentRecord &&
      (syncedRevisions.current[currentRecord.id] ?? -1) !==
        (localRevisions.current[currentRecord.id] || 0)
    ),
    draftStatus = getDraftStatus(syncStatus, hasPendingChanges);
  function saveComposer(e, t = currentRecord) {
    if (!t) return !e.trim();
    try {
      saveComposerDraft(cacheScope.current, t, e);
      composerSaveFailed.current = false;
      return true;
    } catch {
      return (
        (composerSaveFailed.current = !!e.trim()),
        composerSaveFailed.current
          ? (setError(
              `输入框文字暂时无法保存在此浏览器，请先发送，或复制备份后再离开。`,
            ),
            false)
          : true
      );
    }
  }
  function updateComposer(e) {
    setComposer(e);
    saveComposer(e);
  }
  function loadComposer(e) {
    if (((composerSaveFailed.current = false), !e)) return ``;
    try {
      return loadComposerDraft(cacheScope.current, e);
    } catch {
      return ``;
    }
  }
  function replaceRecords(e) {
    currentRecords.current = e;
    setRecords(e);
  }
  function editRecord(e, t) {
    let n = currentRecords.current.find((t) => t.id === e);
    if (!n) return;
    localRevisions.current[e] = (localRevisions.current[e] || 0) + 1;
    let r = t({
      ...n,
      updatedAt: now(),
    });
    replaceRecords(currentRecords.current.map((t) => (t.id === e ? r : t)));
  }
  function updateRecord(e, t) {
    editRecord(e, t);
  }
  function applySavedRecord(e, t) {
    let n = currentRecords.current.find((t) => t.id === e.id),
      r = (localRevisions.current[e.id] || 0) > t,
      i = n ? mergeSavedRecord(e, n, r) : e;
    syncedRevisions.current[e.id] = t;
    replaceRecords(
      n
        ? [...currentRecords.current.map((t) => (t.id === e.id ? i : t))]
        : [...currentRecords.current, i],
    );
  }
  React.useEffect(() => {
    let e = false;
    return (
      (async () => {
        try {
          let t = await fetchStatus(),
            n = await t.json();
          if (!t.ok) throw Error(n.error || `服务状态暂时不可用`);
          if (e) return;
          setServiceStatus(n);
          cacheScope.current = n.scope || `current-browser`;
          let i = [];
          try {
            let e = loadCachedRecords(cacheScope.current);
            i = Array.isArray(e) ? e.filter(isLearningRecord) : [];
            let t = loadCachedProfile(cacheScope.current);
            t && /^[A-Z0-9_-]{2,20}$/.test(t)
              ? (setStudentCode(t), setProfileConfirmed(true))
              : (setCodeInput(``), setDialog(`profile`));
          } catch {}
          let o = [];
          try {
            let e = await fetchRecords(),
              t = await e.json();
            if (!e.ok) throw Error(t.error || `记录暂时无法同步`);
            o = t.records || [];
            setSyncStatus(`已同步`);
            t.truncated &&
              setError(
                `记录较多，当前只显示部分内容，请联系教师导出完整记录。`,
              );
          } catch (e) {
            setSyncStatus(`同步失败`);
            setError(e.message);
          }
          let c = new Map();
          for (let e of o) {
            c.set(e.id, e);
            localRevisions.current[e.id] = 0;
            syncedRevisions.current[e.id] = 0;
          }
          for (let e of i) {
            let t = c.get(e.id);
            (t?.learnerId && e.learnerId && t.learnerId !== e.learnerId) ||
              ((!t || t.updatedAt < e.updatedAt) &&
                (c.set(e.id, {
                  ...e,
                  ...(t?.learnerId
                    ? {
                        learnerId: t.learnerId,
                      }
                    : {}),
                }),
                (localRevisions.current[e.id] = 1),
                (syncedRevisions.current[e.id] = 0)));
          }
          if (!e) {
            let e = [...c.values()];
            currentRecords.current = e;
            setRecords(e);
            initialized.current = true;
            setReady(true);
          }
        } catch (t) {
          e ||
            (setError(t.message), setSyncStatus(`连接失败`), setReady(false));
        }
      })(),
      () => {
        e = true;
      }
    );
  }, []);
  async function saveRecords() {
    if (saveInFlight.current) return saveInFlight.current;
    if (!initialized.current) return false;
    let e = (async () => {
      setSyncStatus(`保存中`);
      try {
        for (;;) {
          let e = currentRecords.current.find(
            (e) =>
              (syncedRevisions.current[e.id] ?? -1) !==
              (localRevisions.current[e.id] || 0),
          );
          if (!e) break;
          let t = localRevisions.current[e.id] || 0,
            n = await putRecord({
              record: e,
            }),
            r = await n.json();
          if (!n.ok || !r.record) throw Error(r.error || `记录保存失败`);
          applySavedRecord(r.record, t);
        }
        return (setSyncStatus(`已同步`), true);
      } catch (e) {
        return (setSyncStatus(`同步失败`), setError(e.message), false);
      }
    })();
    saveInFlight.current = e;
    let t = await e;
    return (saveInFlight.current === e && (saveInFlight.current = null), t);
  }
  React.useEffect(() => {
    if (!initialized.current) return;
    try {
      saveCachedRecords(
        cacheScope.current,
        records,
        profileConfirmed ? studentCode : undefined,
      );
    } catch {
      setError(`本机存储空间不足，请导出记录备份。`);
    }
    if (
      !records.some(
        (e) =>
          (syncedRevisions.current[e.id] ?? -1) !==
          (localRevisions.current[e.id] || 0),
      )
    )
      return;
    let t = setTimeout(() => void saveRecords(), 800);
    return () => clearTimeout(t);
  }, [records, studentCode, profileConfirmed]);
  React.useEffect(() => {
    chatEnd.current?.scrollIntoView({
      behavior: `smooth`,
      block: `nearest`,
    });
  }, [currentRecord?.messages.length, chatPending]);
  React.useEffect(() => {
    if (!toast) return;
    let e = setTimeout(() => setToast(``), 4200);
    return () => clearTimeout(e);
  }, [toast]);
  React.useEffect(() => {
    let e = (e) => {
      (chatPending ||
        composerSaveFailed.current ||
        currentRecords.current.some(
          (e) =>
            (syncedRevisions.current[e.id] ?? -1) !==
            (localRevisions.current[e.id] || 0),
        )) &&
        e.preventDefault();
    };
    return (
      window.addEventListener(`beforeunload`, e),
      () => window.removeEventListener(`beforeunload`, e)
    );
  }, [chatPending]);
  async function saveAndNavigate(t) {
    if (!(leaving.current || busy)) {
      leaving.current = true;
      setOperationPending(true);
      setLeaveError(``);
      try {
        if (page === `lesson` && !saveComposer(composer)) {
          setLeaveError(
            `输入框文字尚未保存，请先发送或复制备份，当前仍留在本课。`,
          );
          return;
        }
        if (!(await saveRecords())) {
          setLeaveError(
            `暂时未能同步任务单，请检查连接后重试。当前仍留在本课。`,
          );
          return;
        }
        pendingNavigation.current = null;
        setLeaveDialogOpen(false);
        await t();
      } finally {
        leaving.current = false;
        setOperationPending(false);
      }
    }
  }
  function requestNavigation(t) {
    if (busy || leaving.current) return;
    if (!ready || !initialized.current) {
      t();
      return;
    }
    let r = currentRecords.current.find(
      (e) => e.studentCode === studentCode && e.lessonId === lessonId,
    );
    if (
      page === `lesson` &&
      r?.status !== `submitted` &&
      ((r && hasLearningContent(r)) || composer.trim())
    ) {
      pendingNavigation.current = t;
      setDialog(null);
      setLeaveError(``);
      setLeaveDialogOpen(true);
      return;
    }
    saveAndNavigate(t);
  }
  function openPage(n) {
    page !== n &&
      requestNavigation(() => {
        setPage(n);
        setSidebarOpen(false);
        setHistoryOpen(false);
        setTaskSheetOpen(false);
      });
  }
  function openLesson(t, r = false) {
    if (!(busy || !ready || !initialized.current)) {
      if (!profileConfirmed) {
        setCodeInput(``);
        setDialog(`profile`);
        setToast(`先确认教师分配的匿名编号，再开始五课时学习。`);
        return;
      }
      if (page === `lesson` && lessonId === t) {
        r && setTaskSheetOpen(true);
        return;
      }
      requestNavigation(() => enterLesson(t, r));
    }
  }
  function enterLesson(e, n = false) {
    if (
      (setLessonId(e),
      setComposer(
        loadComposer(
          currentRecords.current.find(
            (t) => t.studentCode === studentCode && t.lessonId === e,
          ),
        ),
      ),
      setStage(`explore`),
      setError(``),
      setPage(`lesson`),
      setTaskSheetOpen(n),
      setSidebarOpen(false),
      setHistoryOpen(false),
      setFadeReasonOpen(false),
      setInitialAttemptKind(`answer`),
      !currentRecords.current.some(
        (t) => t.studentCode === studentCode && t.lessonId === e,
      ))
    ) {
      let t = now(),
        n = COURSES.find((t) => t.id === e),
        r = createId();
      localRevisions.current[r] = 1;
      syncedRevisions.current[r] = 0;
      replaceRecords([
        ...currentRecords.current,
        {
          id: r,
          studentCode: studentCode,
          lessonId: n.id,
          fields: {},
          messages: [
            {
              id: createId(),
              role: `assistant`,
              content: n.starter,
              time: t,
              level: 0,
              source: `starter`,
            },
          ],
          level: 0,
          status: `draft`,
          createdAt: t,
          updatedAt: t,
          version: `1.0.0`,
          events: [],
          context: [],
          metadata: recordMetadata(),
        },
      ]);
    }
  }
  function changeStage(e) {
    e !== stage &&
      (setStage(e),
      currentRecord &&
        currentRecord.status !== `submitted` &&
        updateRecord(currentRecord.id, (t) => ({
          ...t,
          events: [
            ...(t.events || []),
            createEvent(
              `stage_changed`,
              {
                explore: `探究与引导`,
                revise: `修改与说明`,
                reflect: `记录与反思`,
              }[e],
            ),
          ],
        })));
  }
  async function confirmInitialAttempt() {
    if (!currentRecord || busy) return;
    let e = currentRecord.fields.initial?.trim() || ``;
    if (!isMeaningfulAttempt(e)) {
      setToast(
        `请写清自己的尝试或具体卡住的地方，至少8个有效文字，不要只写“不会”。`,
      );
      return;
    }
    setOperationPending(true);
    setError(``);
    try {
      if (!(await saveRecords())) return;
      let t = currentRecords.current.find((e) => e.id === currentRecord.id),
        n = localRevisions.current[t.id] || 0,
        r = await putRecord({
          record: {
            ...t,
            initialAttempt: {
              text: e,
              kind: initialAttemptKind,
            },
          },
        }),
        i = await r.json();
      if (!r.ok || !i.record)
        throw Error(i.error || `初答暂时没有保存成功，请重试。`);
      applySavedRecord(i.record, n);
      setSyncStatus(`已同步`);
      setToast(
        i.record.initialAttempt?.provenance === `legacy`
          ? `已保留历史补记，可以继续交流。`
          : `独立初答已保留，现在可以与学伴交流。`,
      );
      serviceStatus?.configured &&
        !t.messages.some(
          (e) => e.role === `assistant` && e.source !== `starter`,
        ) &&
        (setOperationPending(false), await sendMessage(e));
    } catch (e) {
      setError(e.message);
    } finally {
      setOperationPending(false);
    }
  }
  async function sendChatRequest(e) {
    let t = currentRecords.current.find((t) => t.id === e.recordId);
    if (!t) return;
    let n = localRevisions.current[t.id] || 0,
      r = t.messages.find((t) => t.id === e.messageId);
    if (!r || r.role !== `user`)
      throw Error(`待回应的内容暂时无法找到，请刷新后重试。`);
    let i = {
        lessonId: t.lessonId,
        studentCode: t.studentCode,
        recordId: t.id,
        messageId: e.messageId,
        level: t.level,
        stage: stage,
        messages: [
          {
            role: `user`,
            content: r.content,
          },
        ],
        progress: {},
        action: e.action,
        ...(e.reason
          ? {
              reason: e.reason,
            }
          : {}),
      },
      a = await postChat(i),
      o = await a.json();
    if (!a.ok || !o.record)
      throw Error(o.error || `暂时没有收到完整回复，请重试。`);
    applySavedRecord(o.record, n);
    retryRequest.current = null;
  }
  async function sendMessage(e = composer, t = `message`, n) {
    if (!e.trim() || !currentRecord || sending.current || operationPending)
      return;
    let r = currentRecords.current.find((e) => e.id === currentRecord.id);
    if (r.status === `submitted`) {
      setToast(`这份任务已提交，点击“重新修改”后可以继续交流。`);
      return;
    }
    if (!r.initialAttempt) {
      setToast(`请先保存独立初答或具体困难，再与学伴交流。`);
      return;
    }
    if (!serviceStatus?.configured) {
      setError(`DeepSeek 服务尚未就绪，你的初答和任务单仍可保存。`);
      return;
    }
    if (t !== `message`) {
      let e = getScaffoldDecision(r, t, n || ``);
      if (!e.allowed) {
        setToast(e.error || e.reason);
        return;
      }
    }
    sending.current = true;
    setChatPending(true);
    setError(``);
    t === `message` && updateComposer(``);
    let i = {
      id: createId(),
      role: `user`,
      content: e.trim(),
      time: now(),
      level: r.level,
      source: t === `message` ? `student` : `control`,
      ...recordMetadata(),
    };
    retryRequest.current = {
      recordId: r.id,
      messageId: i.id,
      action: t,
      reason: n,
    };
    updateRecord(r.id, (e) => ({
      ...e,
      messages: [...e.messages, i],
      events: [
        ...(e.events || []),
        createEvent(
          t === `message`
            ? `message_sent`
            : t === `fade`
              ? `support_requested`
              : `hint_requested`,
          t === `message`
            ? `学生自主表达`
            : t === `increase`
              ? `申请增加一层提示`
              : `申请减少提示`,
        ),
      ],
    }));
    try {
      if (!(await saveRecords())) return;
      await sendChatRequest(retryRequest.current);
      setFadeReasonOpen(false);
      setFadeReason(``);
    } catch (e) {
      setError(e.message + ` 你的内容已保留，可点击“继续获得回应”重试。`);
    } finally {
      setChatPending(false);
      sending.current = false;
    }
  }
  async function retryChat() {
    if (!currentRecord || sending.current || busy) return;
    let e = currentRecords.current
      .find((e) => e.id === currentRecord.id)
      ?.messages.at(-1);
    if (e?.role === `user`) {
      sending.current = true;
      setChatPending(true);
      setError(``);
      try {
        if (!(await saveRecords())) return;
        let t = await fetchRecords(),
          n = await t.json();
        if (!t.ok) throw Error(n.error || `暂时无法检查已保存的回复。`);
        let r = n.records?.find((e) => e.id === currentRecord.id);
        if (
          (r &&
            applySavedRecord(r, localRevisions.current[currentRecord.id] || 0),
          r?.messages.some(
            (t) =>
              t.role === `assistant` && t.source === `ai` && t.replyTo === e.id,
          ))
        ) {
          setToast(`上一次回复已恢复，无需重新请求。`);
          retryRequest.current = null;
          return;
        }
        let i =
          retryRequest.current?.recordId === currentRecord.id
            ? retryRequest.current
            : {
                recordId: currentRecord.id,
                messageId: e.id,
                ...getRetryAction(e),
              };
        retryRequest.current = i;
        await sendChatRequest(i);
      } catch (e) {
        setError(e.message);
      } finally {
        sending.current = false;
        setChatPending(false);
      }
    }
  }
  function requestMoreHelp() {
    currentRecord && sendMessage(`我需要下一层提示。`, `increase`);
  }
  function requestLessHelp() {
    if (!currentRecord?.level) {
      setToast(`当前已经是自主思考，可以直接尝试。`);
      return;
    }
    setFadeReasonOpen(true);
  }
  async function confirmPreviousCourses() {
    if (!(!currentRecord || busy)) {
      setOperationPending(true);
      try {
        if (!(await saveRecords())) return;
        let e = currentRecords.current.find((e) => e.id === currentRecord.id),
          t = priorCourseRecords(currentRecords.current, e).map((e) => ({
            lessonId: e.lessonId,
            recordId: e.id,
            summary: readOutcome(e).trim(),
            confirmedAt: now(),
          }));
        if (!t.length) {
          setToast(`请先保存至少一份前课成果。`);
          return;
        }
        updateRecord(e.id, (e) => ({
          ...e,
          context: t,
          events: [
            ...(e.events || []),
            createEvent(
              `context_confirmed`,
              `确认带入第${t.map((e) => e.lessonId).join(`、`)}课成果`,
            ),
          ],
        }));
        (await saveRecords()) &&
          setToast(`前课成果已确认，将作为本课交流的参考。`);
      } finally {
        setOperationPending(false);
      }
    }
  }
  async function saveRevision() {
    if (!(!currentRecord || busy)) {
      setOperationPending(true);
      updateRecord(currentRecord.id, (e) => ({
        ...e,
        events: [
          ...(e.events || []),
          createEvent(
            `version_saved`,
            e.fields.reason?.trim().slice(0, 300) || `保存当前任务单版本`,
          ),
        ],
      }));
      try {
        (await saveRecords()) &&
          setToast(`当前任务单版本已保存，可在修改历史中查看。`);
      } finally {
        setOperationPending(false);
      }
    }
  }
  async function submitTask() {
    if (!currentRecord || busy) return;
    let e = currentRecords.current.find((e) => e.id === currentRecord.id);
    if (!e) return;
    if (!e.initialAttempt) {
      setToast(`请先保存本课初答，再提交任务。`);
      return;
    }
    if (lesson.id === 4) {
      const issue = missingPosterIdea(e.fields);
      if (issue) {
        setToast(issue.message);
        document.getElementById('task-field-' + issue.key)?.focus();
        return;
      }
    }
    let t = lesson.fields.filter((t) => !e.fields[t.key]?.trim());
    if (t.length) {
      setToast(`请先完成：` + t[0].label);
      document.getElementById(`task-field-` + t[0].key)?.focus();
      return;
    }
    setOperationPending(true);
    setError(``);
    try {
      if (!(await saveRecords())) return;
      let e = currentRecords.current.find((e) => e.id === currentRecord.id),
        t = localRevisions.current[e.id] || 0,
        n = await putRecord({
          record: {
            ...e,
            status: `submitted`,
            submittedAt: now(),
            events: [
              ...(e.events || []),
              createEvent(
                `submitted`,
                `完成初答、完善方案、修改理由和反思后提交`,
              ),
            ],
          },
        }),
        r = await n.json();
      if (!n.ok || !r.record)
        throw Error(r.error || `提交暂时没有成功，请重试。`);
      applySavedRecord(r.record, t);
      setSyncStatus(`已同步`);
      setTaskSheetOpen(false);
      setToast(`本课任务已提交。需要继续完善时，请点“重新修改”。`);
    } catch (e) {
      setError(e.message + ` 提交尚未确认，已保存的草稿会保留。`);
    } finally {
      setOperationPending(false);
    }
  }
  function reopenTask() {
    !currentRecord ||
      busy ||
      (updateRecord(currentRecord.id, (e) => ({
        ...e,
        status: `draft`,
        events: [
          ...(e.events || []),
          createEvent(`reopened`, `保留已提交版本，开始新的修改`),
        ],
      })),
      setToast(`已保留提交版本，现在可以继续修改。`));
  }
  function requestRecovery() {
    !recoveryInput.trim() || busy || requestNavigation(() => redeemRecovery());
  }
  async function redeemRecovery() {
    if (recoveryInput.trim()) {
      setOperationPending(true);
      setError(``);
      try {
        if (!(await saveRecords())) return;
        let e = await redeemRecoveryCode({
            code: recoveryInput.trim(),
          }),
          n = await e.json();
        if (!e.ok || !n.studentCode)
          throw Error(n.error || `恢复未成功，请向教师核对恢复码。`);
        let r = await fetchRecords(),
          i = await r.json();
        if (!r.ok || !i.records)
          throw Error(i.error || `恢复后暂时无法读取记录，请刷新重试。`);
        localRevisions.current = {};
        syncedRevisions.current = {};
        for (let e of i.records) {
          localRevisions.current[e.id] = 0;
          syncedRevisions.current[e.id] = 0;
        }
        replaceRecords(i.records);
        setStudentCode(n.studentCode);
        setProfileConfirmed(true);
        setCodeInput(n.studentCode);
        setComposer(``);
        composerSaveFailed.current = false;
        setRecoveryInput(``);
        setRecoveryOpen(false);
        setDialog(null);
        setPage(`home`);
        setSyncStatus(`已同步`);
        setToast(`已恢复学习记录，继续使用原来的匿名编号。`);
      } catch (e) {
        setError(e.message);
        setDialog(`profile`);
        setRecoveryOpen(true);
      } finally {
        setOperationPending(false);
      }
    }
  }
  function confirmProfile() {
    if (!ready || busy) return;
    let e = codeInput.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,20}$/.test(e)) {
      setToast(`请用2至20位字母、数字、下划线或短横线编号。`);
      return;
    }
    if (profileConfirmed && e === studentCode) {
      setDialog(null);
      return;
    }
    requestNavigation(() => {
      setStudentCode(e);
      setProfileConfirmed(true);
      setComposer(``);
      composerSaveFailed.current = false;
      setPage(`home`);
      setDialog(null);
      setError(``);
      setToast(`已切换到学习编号 ` + e);
    });
  }
  async function importRecords(e) {
    try {
      if (e.size > 8 * 1024 * 1024) throw Error(`文件大小不能超过8MB`);
      let t = JSON.parse(await e.text());
      if (
        t.app !== `思辨学伴` ||
        t.version !== `1.0.0` ||
        !Array.isArray(t.records) ||
        t.records.length > 500 ||
        !t.records.every(isLearningRecord)
      )
        throw Error(`请选择思辨学伴导出的有效 JSON 文件`);
      let n = [...currentRecords.current],
        r = 0,
        i = 0;
      for (let e of t.records) {
        if (
          n.some(
            (t) =>
              t.id === e.id ||
              (t.studentCode === e.studentCode && t.lessonId === e.lessonId),
          )
        ) {
          i++;
          continue;
        }
        let t = {
          ...e,
          id: createId(),
          learnerId: void 0,
          initialAttempt: void 0,
          revisions: void 0,
          events: [],
          context: [],
          metadata: recordMetadata(),
          level: 0,
          status: `draft`,
          submittedAt: void 0,
          updatedAt: now(),
          messages: e.messages.map((e) => ({
            ...e,
            source:
              e.role === `assistant`
                ? e.source === `starter`
                  ? `starter`
                  : `imported`
                : void 0,
            model: void 0,
            appVersion: void 0,
            promptVersion: void 0,
            policyVersion: void 0,
            replyTo: void 0,
          })),
        };
        n.push(t);
        localRevisions.current[t.id] = 1;
        syncedRevisions.current[t.id] = 0;
        r++;
      }
      replaceRecords(n);
      setToast(
        `已导入 ${r} 份任务副本${i ? `，跳过 ${i} 份已有课时` : ``}。原始过程历史请使用教师恢复码找回。`,
      );
    } catch (e) {
      setToast(e.message);
    }
  }
  function exportStudentRecords(e, t = filteredRecords) {
    let n = `思辨学伴_${new Date().toISOString().slice(0, 10)}`;
    if (e === `json`)
      downloadStudentExport(
        n + `.json`,
        JSON.stringify(
          {
            app: `思辨学伴`,
            version: `1.0.0`,
            appVersion: APP_VERSION,
            promptVersion: PROMPT_VERSION,
            policyVersion: POLICY_VERSION,
            exportedAt: now(),
            records: t,
          },
          null,
          2,
        ),
        `application/json;charset=utf-8`,
      );
    else {
      let e = [
        [
          `稳定学习者标识`,
          `匿名编号`,
          `课时`,
          `课题`,
          `状态`,
          `提示等级`,
          `记录时间`,
          `类型`,
          `内容`,
        ],
      ];
      for (let n of t) {
        let t = (t, r, i = n.updatedAt, a = n.level) =>
          e.push([
            n.learnerId || ``,
            n.studentCode,
            n.lessonId,
            COURSES[n.lessonId - 1]?.title,
            n.status,
            a,
            i,
            t,
            r,
          ]);
        n.initialAttempt &&
          t(
            n.initialAttempt.provenance === `before_ai`
              ? `独立初答`
              : `历史补记`,
            n.initialAttempt.text,
            n.initialAttempt.time,
            0,
          );
        for (let [e, r] of Object.entries(n.fields)) t(`任务单：` + e, r);
        for (let e of n.messages)
          t(
            e.source === `control`
              ? `操作按钮`
              : e.role === `user`
                ? e.source === `student`
                  ? `学生表达`
                  : `旧版未分类发言`
                : e.source === `starter`
                  ? `预设开场`
                  : e.source === `ai`
                    ? `智能体回复`
                    : `导入/旧版未核验回复`,
            e.content,
            e.time,
            e.level ?? 0,
          );
        for (let e of n.events || [])
          t(`操作：` + e.type, e.detail || ``, e.time, e.toLevel ?? n.level);
        for (let e of n.revisions || [])
          t(`任务单版本：` + e.reason, JSON.stringify(e.fields), e.time);
      }
      downloadStudentExport(
        n + `.csv`,
        `﻿` +
          e.map((e) => e.map(studentCsvCell).join(`,`)).join(`\r
`),
        `text/csv;charset=utf-8`,
      );
    }
    setToast(`学习记录已导出，JSON包含已保存的初答、版本和操作记录。`);
  }
  let nextLesson =
    COURSES.find(
      (e) =>
        !studentRecords.some(
          (t) => t.lessonId === e.id && t.status === `submitted`,
        ),
    ) || COURSES[4];
  return jsxRuntime.jsxs(`div`, {
    className: `app-shell`,
    children: [
      renderSidebar({
        busy,
        lessonId,
        openLesson,
        openPage,
        page,
        profileConfirmed,
        ready,
        serviceStatus,
        setCodeInput,
        setDialog,
        sidebarOpen,
        studentCode,
        studentRecords,
      }),
      sidebarOpen &&
        jsxRuntime.jsx(`button`, {
          className: `nav-shade`,
          'aria-label': `关闭导航`,
          onClick: () => setSidebarOpen(false),
        }),
      jsxRuntime.jsxs(`div`, {
        className: `main-shell`,
        children: [
          renderTopbar({
            setDialog,
            setSidebarOpen,
          }),
          jsxRuntime.jsxs(`main`, {
            className: `main-content ${page === `lesson` ? `lesson-main` : ``}`,
            children: [
              page === `home` &&
                renderHome({
                  LESSON_COLORS,
                  LESSON_ICONS,
                  busy,
                  error,
                  nextLesson,
                  openLesson,
                  ready,
                  studentRecords,
                  submittedCount,
                }),
              page === `lesson` &&
                renderLesson({
                  LESSON_COLORS,
                  LESSON_ICONS,
                  LEVEL_LABELS,
                  busy,
                  changeStage,
                  chatEnd,
                  chatPending,
                  composer,
                  composerSaveFailed,
                  confirmInitialAttempt,
                  confirmPreviousCourses,
                  currentRecord,
                  draftStatus,
                  error,
                  fadeReason,
                  fadeReasonOpen,
                  initialAttemptKind,
                  lesson,
                  lessonId,
                  openPage,
                  previousCourses,
                  recordStatus,
                  reopenTask,
                  requestLessHelp,
                  requestMoreHelp,
                  retryChat,
                  saveRevision,
                  sendMessage,
                  serviceStatus,
                  setError,
                  setFadeReason,
                  setFadeReasonOpen,
                  setHistoryOpen,
                  setInitialAttemptKind,
                  setTaskSheetOpen,
                  submitTask,
                  syncStatus,
                  taskSheetOpen,
                  updateComposer,
                  updateRecord,
                }),
              page === `records` &&
                renderStudentRecords({
                  LEVEL_LABELS,
                  busy,
                  error,
                  exportStudentRecords,
                  filteredRecords,
                  formatRecordTime,
                  importRecords,
                  openLesson,
                  recordSearch,
                  setError,
                  setRecordSearch,
                  syncStatus,
                }),
              page === `teacher` &&
                jsxRuntime.jsx(TeacherPage, {
                  onExit: () => setPage(`home`),
                }),
            ],
          }),
        ],
      }),
      toast &&
        jsxRuntime.jsxs(`div`, {
          role: `status`,
          className: `toast`,
          children: [
            jsxRuntime.jsx(CheckIcon, {
              size: 17,
            }),
            toast,
          ],
        }),
      dialog &&
        renderProfileDialog({
          busy,
          codeInput,
          confirmProfile,
          dialog,
          error,
          operationPending,
          recoveryInput,
          recoveryOpen,
          requestRecovery,
          setCodeInput,
          setDialog,
          setRecoveryInput,
          setRecoveryOpen,
        }),
      leaveDialogOpen &&
        renderLeaveDialog({
          busy,
          changeStage,
          composer,
          composerSaveFailed,
          draftStatus,
          leaveError,
          operationPending,
          pendingNavigation,
          saveAndNavigate,
          setLeaveDialogOpen,
          setTaskSheetOpen,
        }),
      historyOpen &&
        currentRecord &&
        jsxRuntime.jsx(RevisionHistory, {
          record: currentRecord,
          onClose: () => setHistoryOpen(false),
        }),
    ],
  });
}
export { App };
