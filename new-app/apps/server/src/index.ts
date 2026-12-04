import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";

const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.APP_ORIGIN ?? "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/status", (_req, res) => {
  res.json({ data: { name: "思辨学伴", version: "2.0.0", status: "ok", aiConfigured: Boolean(process.env.DEEPSEEK_API_KEY) } });
});

const port = Number(process.env.PORT ?? 8787);
app.listen(port, process.env.HOST ?? "127.0.0.1", () => {
  console.info(`思辨学伴 API listening on http://${process.env.HOST ?? "127.0.0.1"}:${port}`);
});
