import type {
  Account, AccountPage, ApiFailure, AuthMeResponse, ChatRequest, ChatResponse, DeepSeekSettings, LearningRecord, PasswordResetResponse, TeacherPage,
} from "../../../../packages/api-contracts/index.js";
export type {
  Account, AccountPage, AccountRole, AccountStatus, ChatRequest, DeepSeekSettings, LearningContext, LearningMessage, LearningRecord,
  TeacherRecordSummary, TeacherPage,
} from "../../../../packages/api-contracts/index.js";

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) { super(message); this.name = "ApiError"; }
}
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init, credentials: "include", cache: init.method ? init.cache : "no-store",
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload as Partial<ApiFailure> | null;
    throw new ApiError(error?.error?.message ?? "请求失败，请稍后重试", error?.error?.code ?? "REQUEST_FAILED", response.status);
  }
  return payload as T;
}
const json=(method:string,body:unknown):RequestInit=>({method,body:JSON.stringify(body)});
export const fetchStatus=()=>api<{data:{aiConfigured:boolean;teacherConfigured:boolean;authenticated:boolean;role:"student"|"teacher"|null;model:string}}>("/status");
export const fetchAuthMe=()=>api<AuthMeResponse>("/auth/me");
export const loginAccount=(role:"student"|"teacher",username:string,password:string)=>api<{account:Account}>("/auth/login",json("POST",{role,username,password}));
export const registerStudent=(username:string,displayName:string,password:string)=>api<{account:Account;pending:boolean}>("/auth/register",json("POST",{username,displayName,password}));
export const logoutAccount=()=>api<{ok:boolean}>("/auth/logout",json("POST",{}));
export const fetchTeacherAccounts=(params:URLSearchParams)=>api<AccountPage>(`/teacher/accounts?${params.toString()}`);
const deepSeekSettingsPath = "/teacher/settings/deepseek";
export const fetchDeepSeekSettings = (signal?: AbortSignal) => api<DeepSeekSettings>(deepSeekSettingsPath, { signal });
export const saveDeepSeekSettings = (apiKey: string) => api<DeepSeekSettings>(deepSeekSettingsPath, json("PUT", { apiKey }));
export const removeDeepSeekSettings = () => api<DeepSeekSettings>(deepSeekSettingsPath, { method: "DELETE" });
export const reviewAccount=(accountId:string,decision:"approve"|"reject",reason?:string)=>api<{account:Account}>(`/teacher/accounts/${encodeURIComponent(accountId)}/review`,json("POST",reason?{decision,reason}:{decision}));
/** 教师重置学生密码：明文密码只在这一次响应中返回。 */
export const resetStudentPassword=(accountId:string)=>api<PasswordResetResponse>(`/teacher/accounts/${encodeURIComponent(accountId)}/reset-password`,json("POST",{}));
export const fetchRecords=(studentCode?:string)=>api<{records:LearningRecord[];truncated:boolean}>(studentCode?`/records?studentCode=${encodeURIComponent(studentCode)}`:"/records");
export const createRecord=(studentCode:string,lessonId:number)=>api<{record:LearningRecord}>("/records",json("POST",{studentCode,lessonId}));
export const fetchRecord=(recordId:string,studentCode:string)=>api<{record:LearningRecord}>(`/records/${encodeURIComponent(recordId)}?studentCode=${encodeURIComponent(studentCode)}`);
export const saveRecord=(recordId:string,studentCode:string,fields:Record<string,string>,saveVersion=false)=>api<{record:LearningRecord;saved:boolean}>(`/records/${encodeURIComponent(recordId)}`,json("PUT",{studentCode,fields,...(saveVersion?{saveVersion}:{})}));
export const saveInitialAttempt=(recordId:string,studentCode:string,text:string,kind:"answer"|"difficulty")=>api<{record:LearningRecord;saved:boolean}>(`/records/${encodeURIComponent(recordId)}/initial-attempt`,json("POST",{studentCode,text,kind}));
export const syncPriorContext=(recordId:string,studentCode:string)=>api<{record:LearningRecord;saved:boolean}>(`/records/${encodeURIComponent(recordId)}/context`,json("POST",{studentCode}));
export const sendChat=(recordId:string,payload:ChatRequest,signal?:AbortSignal)=>api<ChatResponse>(`/records/${encodeURIComponent(recordId)}/chat`,{...json("POST",payload),signal});
export const submitRecord=(recordId:string,studentCode:string)=>api<{record:LearningRecord;submitted:boolean}>(`/records/${encodeURIComponent(recordId)}/submit`,json("POST",{studentCode}));
export const reopenRecord=(recordId:string,studentCode:string)=>api<{record:LearningRecord}>(`/records/${encodeURIComponent(recordId)}/reopen`,json("POST",{studentCode}));
export const fetchTeacherRecords=(params:URLSearchParams)=>api<TeacherPage>(`/teacher/records?${params.toString()}`);
export const fetchTeacherRecord=(id:string)=>api<{record:LearningRecord}>(`/teacher/records/${encodeURIComponent(id)}`);
export const importTaskCopies=(studentCode:string,payload:unknown)=>api<{imported:number;skipped:number}>("/student/import",json("POST",{...(payload as Record<string,unknown>),studentCode}));
