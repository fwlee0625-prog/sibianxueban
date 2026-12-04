import { createHash, randomBytes } from "node:crypto";
import { db } from "../database/client.js";
import { AppError } from "../errors.js";
import { learnerIdFor } from "../auth.js";

const now=()=>new Date().toISOString();
const digest=(value:string)=>createHash("sha256").update(value).digest("hex");

export function createRecoveryCode(learnerId:string,studentCode:string) {
  const rows=db.prepare("SELECT DISTINCT owner_id FROM learning_records WHERE student_code=?").all(studentCode) as Array<{owner_id:string}>;
  const source=rows.find(row=>learnerIdFor(row.owner_id,studentCode)===learnerId);
  if(!source) throw new AppError(404,"LEARNER_NOT_FOUND","未找到这个学习者的已保存记录，请刷新教师页面后重试。");
  const code=randomBytes(16).toString("hex"),created=now(),expires=new Date(Date.now()+30*60_000).toISOString();
  db.prepare("INSERT INTO recovery_codes(code_hash,source_owner,student_code,expires_at,used_by,created_at) VALUES(?,?,?,?,NULL,?)").run(digest(code),source.owner_id,studentCode,expires,created);
  return {code,studentCode,expiresAt:expires};
}
export function redeemRecoveryCode(viewerOwner:string,codeValue:unknown) {
  if(typeof codeValue!=="string") throw new AppError(400,"INVALID_RECOVERY_CODE","请输入教师提供的恢复码。");
  const code=codeValue.replace(/[\s-]/g,"").toLowerCase();
  if(!/^[a-f0-9]{32}$/.test(code)) throw new AppError(400,"INVALID_RECOVERY_CODE","恢复码格式不正确，请核对教师提供的完整恢复码。");
  const codeHash=digest(code);
  const transaction=db.transaction(()=>{
    const row=db.prepare("SELECT * FROM recovery_codes WHERE code_hash=?").get(codeHash) as {source_owner:string;student_code:string;expires_at:string;used_by:string|null}|undefined;
    if(!row) throw new AppError(400,"INVALID_RECOVERY_CODE","恢复码不正确，请核对后重试。");
    if(row.used_by || row.expires_at<=now()) throw new AppError(410,"RECOVERY_CODE_EXPIRED","恢复码已过期或已使用，请教师重新生成。");
    const update=db.prepare("UPDATE recovery_codes SET used_by=? WHERE code_hash=? AND used_by IS NULL AND expires_at>?").run(viewerOwner,codeHash,now());
    if(update.changes!==1) throw new AppError(410,"RECOVERY_CODE_EXPIRED","恢复码已被使用，请教师重新生成。");
    db.prepare("INSERT INTO learner_bindings(viewer_owner,student_code,source_owner,updated_at) VALUES(?,?,?,?) ON CONFLICT(viewer_owner,student_code) DO UPDATE SET source_owner=excluded.source_owner,updated_at=excluded.updated_at").run(viewerOwner,row.student_code,row.source_owner,now());
    return {studentCode:row.student_code,learnerId:learnerIdFor(row.source_owner,row.student_code)};
  });
  return transaction();
}
