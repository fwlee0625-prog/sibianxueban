const TEACHER_EVENT_LABELS = {
  initial_confirmed: `确认初答`,
  hint_requested: `请求帮助`,
  support_requested: `申请减少提示`,
  scaffold_changed: `调整提示`,
  scaffold_increase: `增加一层提示`,
  scaffold_fade: `减少提示`,
  support_reduced: `减少提示`,
  stage_changed: `切换学习阶段`,
  submitted: `提交任务`,
  reopened: `重新修改`,
  context_confirmed: `确认前课成果`,
  version_saved: `保存修改版本`,
  message_sent: `发送自主表达`,
};
const REVISION_LABELS = {
  created: `首次保存`,
  edited: `修改保存`,
  submitted: `提交任务`,
  reopened: `重新修改`,
};
const SCAFFOLD_LEVELS = [`自主思考`, `启发提问`, `关键线索`, `相似示例`];
function getLearnerKey(e) {
  return e.learnerId || `legacy:${e.sourceScope || `unknown`}:${e.studentCode}`;
}
function messageSourceLabel(e) {
  return e.source === `control`
    ? `操作按钮`
    : e.role === `user`
      ? e.source === `student`
        ? `学生表达`
        : `旧版未分类发言`
      : e.source === `starter`
        ? `预设开场`
        : e.source === `ai`
          ? `智能体回复`
          : e.source === `imported`
            ? `导入历史回复（未核验）`
            : `导入/旧版未分类回复`;
}
function countMessageSources(e) {
  let t = {
    student: 0,
    control: 0,
    legacy: 0,
  };
  for (let n of e)
    for (let e of n.messages)
      e.source === `control`
        ? t.control++
        : e.role === `user` &&
          (e.source === `student` ? t.student++ : t.legacy++);
  return t;
}
function describeIntervention(e) {
  return [
    e.fromLevel !== void 0 && e.toLevel !== void 0
      ? `${SCAFFOLD_LEVELS[e.fromLevel] || e.fromLevel} → ${SCAFFOLD_LEVELS[e.toLevel] || e.toLevel}`
      : ``,
    e.attemptCount === void 0 ? `` : `当时有效尝试 ${e.attemptCount} 次`,
    e.detail,
  ]
    .filter(Boolean)
    .join(`；`);
}
function exportCourseContext(e) {
  return {
    lessonId: e.lessonId,
    recordId: e.recordId,
    summary: e.summary,
    confirmedAt: e.confirmedAt,
    sourceUpdatedAt: e.sourceUpdatedAt,
  };
}
function exportTeacherRecord(e) {
  return {
    id: e.id,
    learnerId: e.learnerId,
    sourceScope: e.sourceScope,
    studentCode: e.studentCode,
    lessonId: e.lessonId,
    fields: {
      ...e.fields,
    },
    messages: e.messages.map((e) => ({
      id: e.id,
      role: e.role,
      content: e.content,
      time: e.time,
      level: e.level,
      source: e.source,
      replyTo: e.replyTo,
      model: e.model,
      appVersion: e.appVersion,
      promptVersion: e.promptVersion,
      policyVersion: e.policyVersion,
    })),
    level: e.level,
    status: e.status,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    submittedAt: e.submittedAt,
    version: e.version,
    initialAttempt: e.initialAttempt
      ? {
          text: e.initialAttempt.text,
          time: e.initialAttempt.time,
          kind: e.initialAttempt.kind,
          provenance: e.initialAttempt.provenance,
        }
      : void 0,
    revisions: e.revisions?.map((e) => ({
      id: e.id,
      time: e.time,
      fields: {
        ...e.fields,
      },
      status: e.status,
      reason: e.reason,
      context: e.context?.map(exportCourseContext),
    })),
    events: e.events?.map((e) => ({
      id: e.id,
      type: e.type,
      time: e.time,
      detail: e.detail,
      fromLevel: e.fromLevel,
      toLevel: e.toLevel,
      attemptCount: e.attemptCount,
    })),
    context: e.context?.map(exportCourseContext),
    metadata: e.metadata
      ? {
          appVersion: e.metadata.appVersion,
          promptVersion: e.metadata.promptVersion,
          policyVersion: e.metadata.policyVersion,
          model: e.metadata.model,
        }
      : void 0,
  };
}
function createTeacherExport(e, t, n) {
  return {
    app: `思辨学伴`,
    appVersion: t,
    version: `1.0.0`,
    exportedAt: new Date().toISOString(),
    selection: `当前筛选范围`,
    recordLimitReached: n,
    counts: countMessageSources(e),
    records: e.map(exportTeacherRecord),
  };
}
const csvCell = (e) => {
  let t = String(e ?? ``);
  return (
    /^[=+@\-\t\r]/.test(t) && (t = `'` + t),
    `"` + t.replace(/"/g, `""`) + `"`
  );
};
function createTeacherCsv(e, t, n) {
  let r = [
    [
      `学习者ID`,
      `来源标识`,
      `记录编号`,
      `匿名编号`,
      `课时`,
      `课题`,
      `任务状态`,
      `提示等级`,
      `创建时间`,
      `记录时间`,
      `提交时间`,
      `数据类型`,
      `事件代码`,
      `子记录编号`,
      `内容`,
      `原提示等级`,
      `新提示等级`,
      `软件版本`,
      `提示词版本`,
      `支架规则版本`,
      `模型`,
      `数据格式版本`,
      `回应消息编号`,
      `当时有效尝试次数`,
    ],
  ];
  for (let i of e) {
    let e = i.metadata,
      a = (n, a, o, s, c, l = i.level, u, d, f, p) =>
        r.push([
          getLearnerKey(i),
          i.sourceScope || ``,
          i.id,
          i.studentCode,
          i.lessonId,
          t[i.lessonId] || ``,
          i.status,
          l,
          i.createdAt,
          s,
          i.submittedAt || ``,
          n,
          a,
          o,
          c,
          u ?? ``,
          d ?? ``,
          (f ? f.appVersion : e?.appVersion) || ``,
          (f ? f.promptVersion : e?.promptVersion) || ``,
          (f ? f.policyVersion : e?.policyVersion) || ``,
          (f ? f.model : e?.model) || ``,
          i.version,
          f?.replyTo || ``,
          p ?? ``,
        ]);
    a(
      `干预信息`,
      `metadata`,
      ``,
      i.updatedAt,
      e ? JSON.stringify(e) : `旧版记录未保存干预版本`,
    );
    for (let [e, t] of Object.entries(i.fields))
      a(`当前任务单:` + (n[i.lessonId]?.[e] || e), `field`, ``, i.updatedAt, t);
    if (i.initialAttempt) {
      let e = i.initialAttempt;
      a(
        e.provenance === `before_ai` ? `独立初答快照` : `初答历史补记`,
        e.kind,
        ``,
        e.time,
        e.text,
      );
    }
    for (let e of i.messages)
      a(
        messageSourceLabel(e),
        e.source || `legacy`,
        e.id,
        e.time,
        e.content,
        e.source === `imported` ? `` : (e.level ?? ``),
        void 0,
        void 0,
        e,
      );
    for (let e of i.revisions || []) {
      a(
        `任务单版本元信息`,
        e.reason,
        e.id,
        e.time,
        JSON.stringify({
          status: e.status,
          contextCount: e.context?.length || 0,
        }),
      );
      for (let [t, r] of Object.entries(e.fields))
        a(
          `任务单版本:` + (n[i.lessonId]?.[t] || t),
          e.reason,
          e.id,
          e.time,
          JSON.stringify({
            value: r,
            status: e.status,
          }),
        );
      for (let t of e.context || [])
        a(
          `任务单版本:前课成果`,
          e.reason,
          e.id,
          e.time,
          JSON.stringify(exportCourseContext(t)),
        );
    }
    for (let e of i.events || [])
      a(
        `操作事件:` + (TEACHER_EVENT_LABELS[e.type] || e.type),
        e.type,
        e.id,
        e.time,
        describeIntervention(e),
        e.toLevel ?? i.level,
        e.fromLevel,
        e.toLevel,
        void 0,
        e.attemptCount,
      );
    for (let e of i.context || [])
      a(
        `前课确认成果`,
        `context`,
        e.recordId,
        e.confirmedAt,
        JSON.stringify(exportCourseContext(e)),
      );
  }
  return (
    `﻿` +
    r.map((e) => e.map(csvCell).join(`,`)).join(`\r
`)
  );
}
export {
  REVISION_LABELS,
  TEACHER_EVENT_LABELS,
  describeIntervention,
  getLearnerKey,
  countMessageSources,
  createTeacherExport,
  createTeacherCsv,
  SCAFFOLD_LEVELS,
  messageSourceLabel,
};
