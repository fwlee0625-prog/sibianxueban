import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

dotenv.config({path:fileURLToPath(new URL("../../../../.env",import.meta.url))});

const envSchema = z.object({
  NODE_ENV: z.enum(["development","test","production"]).default("development"),
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  APP_ORIGIN: z.string().url().default("http://localhost:5173"),
  DATABASE_PATH: z.string().default("./data/sibianxueban.sqlite"),
  SESSION_SECRET: z.string().min(32,"SESSION_SECRET 至少需要32个字符"),
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_MODEL: z.string().default("deepseek-chat"),
  TEACHER_USERNAME: z.string().optional(),
  TEACHER_PASSWORD_HASH: z.string().optional(),
  TEACHER_PASSWORD_SALT: z.string().optional(),
  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(1000).default(10),
  AUTH_RATE_LIMIT_PER_DAY: z.coerce.number().int().min(1).max(10000).default(120),
});
export const env = envSchema.parse(process.env);
