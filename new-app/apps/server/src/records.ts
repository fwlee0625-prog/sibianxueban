import type { LessonId } from "./lesson-rules.js";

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
  events: Array<{id:string;type:string;time:string;detail?:string;fromLevel?:number;toLevel?:number;attemptCount?:number}>;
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

export {
  createLearningRecord,
  getRecordForOwner,
  getRecordForStudent,
  getScopedRecordForStudent,
  listAccessibleRecords,
  resolveOwner,
} from "./repositories/learning-record-repository.js";
export {
  confirmContext,
  normalizeFields,
  persistChatRecord,
  reopenLearningRecord,
  saveDraft,
  saveInitialAttempt,
  submitLearningRecord,
} from "./services/learning-record-service.js";
