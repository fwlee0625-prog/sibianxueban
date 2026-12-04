import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { env } from "./config/env.js";
import { migrate } from "./database/client.js";
import routes from "./routes.js";
import { errorHandler, notFound } from "./errors.js";

migrate();
const app = express();
app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: env.APP_ORIGIN, credentials: true }));
app.use(express.json({ limit: "8mb" }));
app.use("/api", routes);
app.use("/api", notFound);

const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));
if (existsSync(webDist)) {
  app.use(express.static(webDist, { index: false, maxAge: env.NODE_ENV === "production" ? "1h" : 0 }));
  app.get("*", (_req, res) => res.sendFile(fileURLToPath(new URL("../../web/dist/index.html", import.meta.url))));
}
app.use(notFound);
app.use(errorHandler);

const server = app.listen(env.PORT, env.HOST, () => {
  console.info(`思辨学伴 API listening on http://${env.HOST}:${env.PORT}`);
});
const shutdown = () => server.close(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
