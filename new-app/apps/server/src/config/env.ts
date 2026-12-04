import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development","test","production"]).default("development"),
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  APP_ORIGIN: z.string().url().default("http://localhost:5173"),
  DATABASE_PATH: z.string().default("./data/sibianxueban.sqlite"),
  SESSION_SECRET: z.string().min(32).optional(),
  DEEPSEEK_API_KEY: z.string().optional(),
  DEEPSEEK_MODEL: z.string().default("deepseek-chat"),
});
export const env = envSchema.parse(process.env);
