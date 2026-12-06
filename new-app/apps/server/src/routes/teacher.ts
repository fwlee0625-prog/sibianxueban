import { Router } from "express";
import { requireTeacher, teacherUsername } from "../auth.js";
import { AppError } from "../errors.js";
import { lessonRules, validLessonId } from "../lesson-rules.js";
import type { AccountStatus } from "../repositories/account-repository.js";
import { listStudentAccounts, pendingAccountCount, resetStudentPassword, reviewStudentAccount } from "../services/account-service.js";
import { getDeepSeekSettings, removeDeepSeekApiKey, saveDeepSeekApiKey } from "../services/deepseek-settings-service.js";
import { getTeacherRecord, listTeacherRecordSummaries, listTeacherRecords } from "../services/teacher-record-service.js";
import { bodyOf, csvCell, recordIdOf, studentCodeOf, wrap } from "./shared.js";

const router = Router();

/** 教师端所有接口都要求已登录的教师账号。 */
router.use("/teacher", requireTeacher);

router.get("/teacher/settings/deepseek", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(getDeepSeekSettings());
});

router.put("/teacher/settings/deepseek", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(saveDeepSeekApiKey(bodyOf(req).apiKey));
});

router.delete("/teacher/settings/deepseek", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(removeDeepSeekApiKey());
});

router.get("/teacher/accounts", wrap(async (req, res) => {
  const page = Math.max(1, Math.min(100000, Number(req.query.page) || 1));
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 20));
  const status = typeof req.query.status === "string" ? req.query.status : "all";
  if (status !== "all" && status !== "pending" && status !== "approved" && status !== "rejected") {
    throw new AppError(400, "INVALID_FILTER", "审核状态筛选不正确。");
  }
  const result = listStudentAccounts({ status: status === "all" ? undefined : status as AccountStatus, page, limit });
  res.setHeader("Cache-Control", "no-store");
  res.json({ ...result, pendingTotal: pendingAccountCount() });
}));

router.post("/teacher/accounts/:accountId/review", wrap(async (req, res) => {
  const body = bodyOf(req);
  const account = reviewStudentAccount(req.params.accountId, body.decision, teacherUsername(res), body.reason);
  res.json({ account });
}));

router.post("/teacher/accounts/:accountId/reset-password", wrap(async (req, res) => {
  const result = resetStudentPassword(req.params.accountId, teacherUsername(res));
  res.setHeader("Cache-Control", "no-store");
  res.json(result);
}));

router.get("/teacher/records", wrap(async (req, res) => {
  const page = Math.max(1, Math.min(100000, Number(req.query.page) || 1));
  const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 20));
  const lessonId = req.query.lessonId ? Number(req.query.lessonId) : undefined;
  if (lessonId !== undefined && !validLessonId(lessonId)) throw new AppError(400, "INVALID_FILTER", "课时筛选不正确。");
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  if (status && status !== "all" && status !== "draft" && status !== "submitted") throw new AppError(400, "INVALID_FILTER", "状态筛选不正确。");
  const studentCode = typeof req.query.studentCode === "string" ? studentCodeOf(req.query.studentCode) : undefined;
  const result = listTeacherRecordSummaries({ studentCode, lessonId, status: status === "all" ? undefined : status, query: typeof req.query.q === "string" ? req.query.q : undefined, page, limit });
  res.setHeader("Cache-Control", "no-store"); res.json(result);
}));
router.get("/teacher/records/:recordId", wrap(async (req, res) => {
  const record = getTeacherRecord(recordIdOf(req));
  if (!record) throw new AppError(404, "RECORD_NOT_FOUND", "没有找到这条学习记录。");
  res.setHeader("Cache-Control", "no-store"); res.json({ record });
}));
router.get("/teacher/records/:recordId/export", wrap(async (req, res) => {
  const record = getTeacherRecord(recordIdOf(req));
  if (!record) throw new AppError(404, "RECORD_NOT_FOUND", "没有找到这条学习记录。");
  res.setHeader("Content-Disposition", `attachment; filename="learning-record-${record.id}.json"`);
  res.json({ product: "sibianxueban", schemaVersion: 1, exportedAt: new Date().toISOString(), record });
}));
router.get("/teacher/export", wrap(async (req, res) => {
  const lessonId = req.query.lessonId ? Number(req.query.lessonId) : undefined;
  if (lessonId !== undefined && !validLessonId(lessonId)) throw new AppError(400, "INVALID_FILTER", "课时筛选不正确。");
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  if (status && status !== "all" && status !== "draft" && status !== "submitted") throw new AppError(400, "INVALID_FILTER", "状态筛选不正确。");
  const studentCode = typeof req.query.studentCode === "string" ? studentCodeOf(req.query.studentCode) : undefined;
  const records = listTeacherRecords({ page: 1, limit: 5000, studentCode, lessonId, status: status === "all" ? undefined : status, query: typeof req.query.q === "string" ? req.query.q : undefined });
  if (records.total > 5000) throw new AppError(413, "EXPORT_FILTER_REQUIRED", "筛选结果超过5000条，请缩小筛选范围后导出。");
  const format = req.query.format === "csv" ? "csv" : "json";
  if (format === "csv") {
    const rows = [["学习编号", "课时", "课程", "状态", "提示等级", "消息数", "版本数", "事件数", "初答", "更新时间"], ...records.records.map(record => [record.studentCode, record.lessonId, lessonRules.find(lesson => lesson.id === record.lessonId)?.title ?? record.lessonId, record.status, record.level, record.messages.length, record.revisions.length, record.events.length, record.initialAttempt?.text ?? "", record.updatedAt])];
    res.type("text/csv; charset=utf-8").setHeader("Content-Disposition", 'attachment; filename="sibian-records.csv"');
    res.send("\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n")); return;
  }
  res.setHeader("Content-Disposition", 'attachment; filename="sibian-records.json"');
  res.json({ product: "sibianxueban", schemaVersion: 1, exportedAt: new Date().toISOString(), ...records });
}));

export default router;
