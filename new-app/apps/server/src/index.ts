import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { migrate } from "./database/client.js";
import { ensureConfiguredTeacher } from "./services/account-service.js";

migrate();
ensureConfiguredTeacher();
const app = createApp();
const server = app.listen(env.PORT, env.HOST, () => {
  console.info(`思辨学伴 API listening on http://${env.HOST}:${env.PORT}`);
});
const shutdown = () => server.close(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
