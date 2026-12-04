import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { env } from "./config/env.js";
import { migrate } from "./database/client.js";

migrate();
const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.APP_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/status", (_req, res) => {
  res.json({ data: { name: "思辨学伴", version: "2.0.0", status: "ok", aiConfigured: Boolean(env.DEEPSEEK_API_KEY) } });
});

app.listen(env.PORT, env.HOST, () => {
  console.info(`思辨学伴 API listening on http://${env.HOST}:${env.PORT}`);
});
