export type {
  LearningContext, LearningMessage, LearningRecord, MessageRole, MessageSource, TeacherRecordSummary,
} from "../../../packages/api-contracts/index.js";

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
  reopenLearningRecord,
  saveDraft,
  saveInitialAttempt,
  submitLearningRecord,
} from "./services/learning-record-service.js";
