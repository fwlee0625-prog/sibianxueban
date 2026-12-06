export type LessonId = 1 | 2 | 3 | 4 | 5;

export type MessageRole = "user" | "assistant";
export type MessageSource = "student" | "control" | "ai" | "starter" | "imported";
export type LearningMessage = {
  id: string; role: MessageRole; content: string; time: string; source: MessageSource;
  level?: number; replyTo?: string; model?: string; appVersion?: string; promptVersion?: string; policyVersion?: string;
};
export type LearningRecord = {
  id: string; studentCode: string; lessonId: LessonId; fields: Record<string,string>;
  messages: LearningMessage[]; level: 0 | 1 | 2 | 3; status: "draft" | "submitted";
  createdAt: string; updatedAt: string; version: "1.0.0"; learnerId: string;
  initialAttempt?: { text: string; kind: "answer" | "difficulty"; time: string; provenance: "before_ai" | "legacy" };
  events: Array<{id:string;type:string;time:string;detail?:string;fromLevel?:number;toLevel?:number;attemptCount?:number;previousContext?:LearningContext[]}>;
  revisions: Array<{id:string;time:string;fields:Record<string,string>;status:"draft"|"submitted";reason:string;context: LearningContext[]}>;
  context: LearningContext[]; metadata: {appVersion:string;promptVersion:string;policyVersion:string;model?:string;importSourceId?:string};
  submittedAt?: string;
};
export type LearningContext = { lessonId: LessonId; recordId: string; summary: string; confirmedAt: string; sourceUpdatedAt: string };

export type TeacherRecordSummary={
  id:string;studentCode:string;lessonId:LessonId;status:"draft"|"submitted";level:0|1|2|3;
  updatedAt:string;learnerId:string;initialAttempt?:LearningRecord["initialAttempt"];
  messageCount:number;revisionCount:number;eventCount:number;submittedAt?:string;
};

export type TeacherPage = {
  records: TeacherRecordSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};
export type ApiFailure = { error: { code: string; message: string } };

export type AccountRole = "student" | "teacher";
export type AccountStatus = "pending" | "approved" | "rejected";
export type Account = {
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
export type AuthMeResponse = { account: Account | null; teacherConfigured: boolean };
export type LoginRequest = { role: AccountRole; username: string; password: string };
export type RegisterRequest = { username: string; displayName: string; password: string };
export type AccountPage = {
  accounts: Account[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  pendingTotal: number;
};
export type AccountReviewRequest = { decision: "approve" | "reject"; reason?: string };

export type StudentRequest = { studentCode: string };
export type ChatRequest = StudentRequest & {
  message: string;
  messageId: string;
  stage: "explore" | "revise" | "reflect";
  action?: "message" | "increase" | "fade";
  reason?: string;
};
export type ChatResponse = { record: LearningRecord; reply: LearningMessage };
export type TaskImportRequest = StudentRequest & {
  product: "sibianxueban";
  schemaVersion: 1;
  records: unknown[];
};
/** 教师重置密码后的响应：明文密码只在这一次返回中出现。 */
export type PasswordResetResponse = { account: Account; password: string };
export type DeepSeekSettings = {
  source: "none" | "environment" | "teacher";
};

