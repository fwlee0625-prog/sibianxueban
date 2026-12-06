import { randomUUID } from "node:crypto";
import { db } from "../database/client.js";
import { AppError } from "../errors.js";

export type AccountRole = "student" | "teacher";
export type AccountStatus = "pending" | "approved" | "rejected";

export type AccountRow = {
  id: string;
  username: string;
  display_name: string;
  role: AccountRole;
  status: AccountStatus;
  password_hash: string;
  password_salt: string;
  student_code: string | null;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  reject_reason: string | null;
  /** 最近一次设置密码的时间；教师重置时同时记录操作人。 */
  password_updated_at: string | null;
  password_reset_by: string | null;
};

/** 对外可见的账号信息，不包含密码哈希与盐。 */
export type PublicAccount = {
  id: string;
  username: string;
  displayName: string;
  role: AccountRole;
  status: AccountStatus;
  studentCode: string | null;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  rejectReason: string | null;
  passwordUpdatedAt: string | null;
};

const now = () => new Date().toISOString();

export function toPublicAccount(row: AccountRow): PublicAccount {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    studentCode: row.student_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    reviewedAt: row.reviewed_at,
    rejectReason: row.reject_reason,
    passwordUpdatedAt: row.password_updated_at ?? null,
  };
}

export function findAccountByUsername(username: string): AccountRow | null {
  const row = db.prepare("SELECT * FROM accounts WHERE username = ?").get(username) as AccountRow | undefined;
  return row ?? null;
}

export function findAccountById(id: string): AccountRow | null {
  const row = db.prepare("SELECT * FROM accounts WHERE id = ?").get(id) as AccountRow | undefined;
  return row ?? null;
}

export function usernameTaken(username: string): boolean {
  return Boolean(db.prepare("SELECT 1 FROM accounts WHERE username = ? LIMIT 1").get(username));
}

export function studentCodeTaken(studentCode: string): boolean {
  return Boolean(db.prepare("SELECT 1 FROM accounts WHERE student_code = ? LIMIT 1").get(studentCode));
}

export function insertAccount(input: {
  username: string;
  displayName: string;
  role: AccountRole;
  status: AccountStatus;
  passwordHash: string;
  passwordSalt: string;
  studentCode: string | null;
}): AccountRow {
  const id = randomUUID();
  const stamp = now();
  db.prepare(`INSERT INTO accounts(id,username,display_name,role,status,password_hash,password_salt,student_code,created_at,updated_at,reviewed_at,reviewed_by,reject_reason)
    VALUES(?,?,?,?,?,?,?,?,?,?,NULL,NULL,NULL)`)
    .run(id, input.username, input.displayName, input.role, input.status, input.passwordHash, input.passwordSalt, input.studentCode, stamp, stamp);
  const created = findAccountById(id);
  if (!created) throw new AppError(500, "ACCOUNT_CREATE_FAILED", "账号创建失败，请稍后重试。");
  return created;
}

/** 幂等写入环境变量中配置的管理员账号，已存在时只同步密码与显示名。 */
export function upsertConfiguredTeacher(username: string, displayName: string, passwordHash: string, passwordSalt: string): void {
  const stamp = now();
  db.prepare(`INSERT INTO accounts(id,username,display_name,role,status,password_hash,password_salt,student_code,created_at,updated_at,reviewed_at,reviewed_by,reject_reason)
    VALUES(?,?,?,'teacher','approved',?,?,NULL,?,?,?,NULL,NULL)
    ON CONFLICT(username) DO UPDATE SET display_name=excluded.display_name,password_hash=excluded.password_hash,
      password_salt=excluded.password_salt,role='teacher',status='approved',updated_at=excluded.updated_at`)
    .run(randomUUID(), username, displayName, passwordHash, passwordSalt, stamp, stamp, stamp);
}

export function updateAccountReview(id: string, status: AccountStatus, reviewedBy: string, rejectReason: string | null): AccountRow {
  const result = db.prepare("UPDATE accounts SET status=?,reviewed_at=?,reviewed_by=?,reject_reason=?,updated_at=? WHERE id=? AND role='student'")
    .run(status, now(), reviewedBy, rejectReason, now(), id);
  if (result.changes !== 1) throw new AppError(404, "ACCOUNT_NOT_FOUND", "没有找到这个学生账号。");
  const row = findAccountById(id);
  if (!row) throw new AppError(404, "ACCOUNT_NOT_FOUND", "没有找到这个学生账号。");
  return row;
}

export function updateAccountStudentCode(id: string, studentCode: string): void {
  db.prepare("UPDATE accounts SET student_code=?,updated_at=? WHERE id=?").run(studentCode, now(), id);
}

/** 教师重置学生密码：只写入新的哈希与盐，同时记录重置时间与操作人。 */
export function updateAccountPassword(id: string, passwordHash: string, passwordSalt: string, reviewer: string): AccountRow {
  const stamp = now();
  const result = db.prepare("UPDATE accounts SET password_hash=?,password_salt=?,password_updated_at=?,password_reset_by=?,updated_at=? WHERE id=? AND role='student'")
    .run(passwordHash, passwordSalt, stamp, reviewer, stamp, id);
  if (result.changes !== 1) throw new AppError(404, "ACCOUNT_NOT_FOUND", "没有找到这个学生账号。");
  const row = findAccountById(id);
  if (!row) throw new AppError(404, "ACCOUNT_NOT_FOUND", "没有找到这个学生账号。");
  return row;
}

export function listAccounts(options: { status?: AccountStatus | undefined; page: number; limit: number }): {
  accounts: PublicAccount[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
} {
  const conditions = ["role='student'"];
  const values: string[] = [];
  if (options.status) { conditions.push("status=?"); values.push(options.status); }
  const where = `WHERE ${conditions.join(" AND ")}`;
  const total = (db.prepare(`SELECT COUNT(*) AS total FROM accounts ${where}`).get(...values) as { total: number }).total;
  const rows = db.prepare(`SELECT * FROM accounts ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .all(...values, options.limit, (options.page - 1) * options.limit) as AccountRow[];
  return {
    accounts: rows.map(toPublicAccount),
    total,
    page: options.page,
    limit: options.limit,
    totalPages: Math.max(1, Math.ceil(total / options.limit)),
  };
}

export function countPendingAccounts(): number {
  return (db.prepare("SELECT COUNT(*) AS total FROM accounts WHERE role='student' AND status='pending'").get() as { total: number }).total;
}
