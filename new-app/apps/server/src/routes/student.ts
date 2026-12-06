import { Router, type Response } from "express";
import { requireStudent, studentOwner } from "../auth.js";
import { db } from "../database/client.js";
import { submitChat } from "../chat.js";
import { AppError } from "../errors.js";
import { lessonRules } from "../lesson-rules.js";
import type { AccountRow } from "../repositories/account-repository.js";
import { createLearningRecord, getRecordForStudent, listAccessibleRecords } from "../repositories/learning-record-repository.js";
import { confirmContext, reopenLearningRecord, saveDraft, saveInitialAttempt, submitLearningRecord, syncAutomaticContext } from "../services/learning-record-service.js";
import { chatRequestSchema, taskImportRequestSchema } from "../schemas/requests.js";
import { importTaskCopies } from "../services/task-import-service.js";
import { bodyOf, csvCell, recordIdOf, wrap } from "./shared.js";

const router = Router();

/** 学生端接口都要求已登录且通过审核的学生账号；只作用于 /records 与 /student 前缀。 */
router.use(["/records", "/student"], requireStudent);

function accountOf(res: Response): AccountRow {
  const account = res.locals.account as AccountRow | undefined;
  if (!account) throw new AppError(401, "AUTH_REQUIRED", "请先登录学生账号。");
  return account;
}

/**
 * 学生只能操作自己账号名下的学习编号，以及旧库迁移遗留的已绑定编号。
 * 请求未带编号时默认使用账号自己的学习编号。
 */
function resolveStudentCode(res: Response, requested: unknown): string {
  const account = accountOf(res);
  const own = account.student_code;
  if (!own) throw new AppError(403, "STUDENT_CODE_MISSING", "账号尚未分配学习编号，请联系教师。");
  if (requested === undefined || requested === null || requested === "") return own;
  if (typeof requested !== "string") throw new AppError(400, "INVALID_STUDENT_CODE", "学习编号格式不正确。");
  if (requested === own) return own;
  const bound = db.prepare("SELECT 1 FROM learner_bindings WHERE viewer_owner=? AND student_code=? LIMIT 1")
    .get(`account:${account.id}`, requested);
  if (!bound) throw new AppError(403, "STUDENT_CODE_FORBIDDEN", "这个学习编号不属于当前账号。");
  return requested;
}

router.get("/records", wrap(async (req, res) => {
  const owner = studentOwner(res);
  const studentCode = req.query.studentCode === undefined ? undefined : resolveStudentCode(res, req.query.studentCode);
  res.setHeader("Cache-Control", "no-store");
  res.json(listAccessibleRecords(owner, studentCode));
}));
router.post("/records", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  const record = createLearningRecord(owner, resolveStudentCode(res, body.studentCode), Number(body.lessonId));
  res.status(201).json({ record });
}));
router.get("/records/:recordId", wrap(async (req, res) => {
  const owner = studentOwner(res);
  res.setHeader("Cache-Control", "no-store");
  res.json({ record: getRecordForStudent(owner, resolveStudentCode(res, req.query.studentCode), recordIdOf(req)) });
}));
router.put("/records/:recordId", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  if (body.saveVersion !== undefined && typeof body.saveVersion !== "boolean") {
    throw new AppError(400, "INVALID_SAVE_VERSION", "保存版本参数不正确。");
  }
  const record = saveDraft(owner, recordIdOf(req), resolveStudentCode(res, body.studentCode), body.fields, body.saveVersion === true);
  res.json({ record, saved: true });
}));
router.post("/records/:recordId/initial-attempt", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  const record = saveInitialAttempt(owner, recordIdOf(req), resolveStudentCode(res, body.studentCode), body.text, body.kind);
  res.json({ record, saved: true });
}));
router.post("/records/:recordId/context", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  const recordId = recordIdOf(req);
  const studentCode = resolveStudentCode(res, body.studentCode);
  const record = body.sourceRecordIds === undefined
    ? syncAutomaticContext(owner, recordId, studentCode)
    : confirmContext(owner, recordId, studentCode, body.sourceRecordIds);
  res.json({ record, saved: true });
}));
router.post("/records/:recordId/chat", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  const studentCode = resolveStudentCode(res, body.studentCode);
  const parsed = chatRequestSchema.safeParse({ ...body, studentCode });
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors;
    if (fields.messageId || fields.stage) throw new AppError(400, "INVALID_CHAT", "对话参数不正确。");
    if (fields.action) throw new AppError(400, "INVALID_CHAT_ACTION", "提示操作不正确。");
    throw new AppError(400, "INVALID_CHAT_REASON", "提示说明过长。");
  }
  const controller = new AbortController();
  const disconnect = () => controller.abort();
  res.once("close", disconnect);
  try {
    const result = await submitChat(owner, recordIdOf(req), parsed.data, controller.signal);
    if (!controller.signal.aborted) res.json(result);
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  } finally {
    res.off("close", disconnect);
  }
}));
router.post("/records/:recordId/submit", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  res.json({ record: submitLearningRecord(owner, recordIdOf(req), resolveStudentCode(res, body.studentCode)), submitted: true });
}));
router.post("/records/:recordId/reopen", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  res.json({ record: reopenLearningRecord(owner, recordIdOf(req), resolveStudentCode(res, body.studentCode)) });
}));

router.post("/student/import", wrap(async (req, res) => {
  const owner = studentOwner(res), body = bodyOf(req);
  const studentCode = resolveStudentCode(res, body.studentCode);
  const parsed = taskImportRequestSchema.safeParse({ ...body, studentCode });
  if (!parsed.success) throw new AppError(400, "INVALID_IMPORT", "导入文件格式或产品版本不正确。");
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > 8 * 1024 * 1024) throw new AppError(413, "IMPORT_TOO_LARGE", "导入文件不能超过8MB。");
  res.status(201).json(importTaskCopies(owner, studentCode, parsed.data.records));
}));
router.get("/student/export", wrap(async (req, res) => {
  const owner = studentOwner(res);
  const studentCode = resolveStudentCode(res, req.query.studentCode);
  const result = listAccessibleRecords(owner, studentCode);
  if (result.truncated) throw new AppError(413, "EXPORT_TOO_LARGE", "当前学习记录超过导出上限，请联系教师协助导出。");
  const records = result.records;
  if (req.query.format === "csv") {
    const headers = ["学习编号", "课时", "课程", "状态", "提示等级", "独立初答", "初答类型", "初答时间", "任务单字段(JSON)", "对话历史(JSON)", "过程版本(JSON)", "学习事件(JSON)", "前课成果(JSON)", "创建时间", "更新时间", "提交时间", "版本元数据(JSON)"];
    const rows = [headers, ...records.map(record => [
      record.studentCode, record.lessonId, lessonRules.find(lesson => lesson.id === record.lessonId)?.title ?? record.lessonId,
      record.status, record.level, record.initialAttempt?.text ?? "", record.initialAttempt?.kind ?? "",
      record.initialAttempt?.time ?? "", JSON.stringify(record.fields), JSON.stringify(record.messages),
      JSON.stringify(record.revisions), JSON.stringify(record.events), JSON.stringify(record.context),
      record.createdAt, record.updatedAt, record.submittedAt ?? "", JSON.stringify(record.metadata),
    ])];
    res.type("text/csv; charset=utf-8").setHeader("Content-Disposition", `attachment; filename="sibian-${encodeURIComponent(studentCode)}.csv"`);
    res.send("\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n"));
    return;
  }
  res.setHeader("Content-Disposition", `attachment; filename="sibian-${encodeURIComponent(studentCode)}.json"`);
  res.json({ product: "sibianxueban", schemaVersion: 1, exportedAt: new Date().toISOString(), records });
}));

export default router;
