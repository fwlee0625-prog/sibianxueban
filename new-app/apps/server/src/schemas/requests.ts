import { z } from "zod";
import type { ChatRequest, TaskImportRequest } from "../../../../packages/api-contracts/index.js";
import { validAccessibleStudentCode } from "../lesson-rules.js";

export const studentCodeSchema = z.string().refine(validAccessibleStudentCode);
export const deepSeekApiKeySchema = z.string().trim().min(1).max(512).regex(/^[\x21-\x7e]+$/);

export const chatRequestSchema = z.object({
  studentCode: studentCodeSchema,
  message: z.unknown().transform(value => typeof value === "string" ? value : ""),
  messageId: z.string(),
  stage: z.enum(["explore", "revise", "reflect"]),
  action: z.enum(["message", "increase", "fade"]).optional(),
  reason: z.string().max(1000).optional(),
}).transform(({ action, reason, ...body }): ChatRequest => ({
  ...body,
  ...(action !== undefined ? { action } : {}),
  ...(reason !== undefined ? { reason } : {}),
}));

export const taskImportRequestSchema = z.object({
  product: z.literal("sibianxueban"),
  schemaVersion: z.literal(1),
  records: z.array(z.unknown()),
  studentCode: studentCodeSchema,
}) satisfies z.ZodType<TaskImportRequest>;
