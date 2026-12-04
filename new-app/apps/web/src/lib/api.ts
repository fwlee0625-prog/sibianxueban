export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) { super(message); this.name = "ApiError"; }
}
export type LearningMessage = {
  id:string; role:"user"|"assistant"; content:string; time:string; source:"student"|"control"|"ai"|"starter"|"imported";
  level?:number; replyTo?:string; model?:string;
};
export type LearningContext = {lessonId:number;recordId:string;summary:string;confirmedAt:string;sourceUpdatedAt:string};
export type LearningRecord = {
  id:string;studentCode:string;lessonId:1|2|3|4|5;fields:Record<string,string>;messages:LearningMessage[];
  level:0|1|2|3;status:"draft"|"submitted";createdAt:string;updatedAt:string;version:"1.0.0";
  learnerId:string;initialAttempt?:{text:string;kind:"answer"|"difficulty";time:string;provenance:"before_ai"|"legacy"};
  events:Array<{id:string;type:string;time:string;detail?:string;fromLevel?:number;toLevel?:number;attemptCount?:number}>;
  revisions:Array<{id:string;time:string;fields:Record<string,string>;status:"draft"|"submitted";reason:string;context?:LearningContext[]}>;
  context:LearningContext[];metadata:{appVersion:string;promptVersion:string;policyVersion:string;model?:string};submittedAt?:string;
};
export type TeacherRecordSummary={id:string;studentCode:string;lessonId:number;status:"draft"|"submitted";level:number;updatedAt:string;learnerId:string;initialAttempt?:LearningRecord["initialAttempt"];messageCount:number;revisionCount:number;eventCount:number;submittedAt?:string};
export type TeacherPage={records:TeacherRecordSummary[];total:number;page:number;limit:number;totalPages:number};
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init, credentials: "include", cache: init.method ? init.cache : "no-store",
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload as { error?: { message?: string; code?: string } } | null;
    throw new ApiError(error?.error?.message ?? "请求失败，请稍后重试", error?.error?.code ?? "REQUEST_FAILED", response.status);
  }
  return payload as T;
}
const json=(method:string,body:unknown):RequestInit=>({method,body:JSON.stringify(body)});
export const fetchStatus=()=>api<{data:{aiConfigured:boolean;teacherAuthenticated:boolean;model:string}}>("/status");
export const fetchRecords=(studentCode?:string)=>api<{records:LearningRecord[];truncated:boolean}>(studentCode?`/records?studentCode=${encodeURIComponent(studentCode)}`:"/records");
export const createRecord=(studentCode:string,lessonId:number)=>api<{record:LearningRecord}>("/records",json("POST",{studentCode,lessonId}));
export const fetchRecord=(recordId:string,studentCode:string)=>api<{record:LearningRecord}>(`/records/${encodeURIComponent(recordId)}?studentCode=${encodeURIComponent(studentCode)}`);
export const saveRecord=(recordId:string,studentCode:string,fields:Record<string,string>)=>api<{record:LearningRecord;saved:boolean}>(`/records/${encodeURIComponent(recordId)}`,json("PUT",{studentCode,fields}));
export const saveInitialAttempt=(recordId:string,studentCode:string,text:string,kind:"answer"|"difficulty")=>api<{record:LearningRecord;saved:boolean}>(`/records/${encodeURIComponent(recordId)}/initial-attempt`,json("POST",{studentCode,text,kind}));
export const confirmContext=(recordId:string,studentCode:string,sourceRecordIds:string[])=>api<{record:LearningRecord;saved:boolean}>(`/records/${encodeURIComponent(recordId)}/context`,json("POST",{studentCode,sourceRecordIds}));
export const sendChat=(recordId:string,payload:{studentCode:string;message:string;messageId:string;stage:"explore"|"revise"|"reflect";action?:"message"|"increase"|"fade";reason?:string})=>api<{record:LearningRecord;reply:LearningMessage}>(`/records/${encodeURIComponent(recordId)}/chat`,json("POST",payload));
export const submitRecord=(recordId:string,studentCode:string)=>api<{record:LearningRecord;submitted:boolean}>(`/records/${encodeURIComponent(recordId)}/submit`,json("POST",{studentCode}));
export const reopenRecord=(recordId:string,studentCode:string)=>api<{record:LearningRecord}>(`/records/${encodeURIComponent(recordId)}/reopen`,json("POST",{studentCode}));
export const redeemRecovery=(code:string)=>api<{studentCode:string;learnerId:string;records:LearningRecord[]}>("/student/recovery/redeem",json("POST",{code}));
export const teacherLogin=(username:string,password:string)=>api<{ok:boolean}>("/teacher/auth/login",json("POST",{username,password}));
export const teacherLogout=()=>api<{ok:boolean}>("/teacher/auth/logout",json("POST",{}));
export const teacherMe=()=>api<{authenticated:boolean}>("/teacher/me");
export const fetchTeacherRecords=(params:URLSearchParams)=>api<TeacherPage>(`/teacher/records?${params.toString()}`);
export const fetchTeacherRecord=(id:string)=>api<{record:LearningRecord}>(`/teacher/records/${encodeURIComponent(id)}`);
export const createRecovery=(learnerId:string,studentCode:string)=>api<{code:string;studentCode:string;expiresAt:string}>("/teacher/recovery-codes",json("POST",{learnerId,studentCode}));
export const importTaskCopies=(studentCode:string,payload:unknown)=>api<{imported:number;skipped:number}>("/student/import",json("POST",{...(payload as Record<string,unknown>),studentCode}));
