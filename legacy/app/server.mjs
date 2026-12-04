import { fileURLToPath } from "node:url";
import { createHttpServer } from "./lib/http-server.mjs";
import { createRoutes } from "./lib/routes.mjs";
import { DB, closeDatabase } from "./lib/sqlite-runtime.mjs";

const env = { ...process.env, DB };
const host = env.HOST || "127.0.0.1";
const port = Number(env.PORT || 3000);
if (!Number.isInteger(port) || port < 0 || port > 65_535) {
  throw new Error("PORT must be a valid port");
}
if (!env.SB_SESSION_SECRET || env.SB_SESSION_SECRET.length < 32) {
  throw new Error("SB_SESSION_SECRET is required. Run npm run configure first.");
}

const server = createHttpServer({
  handlers: createRoutes(env),
  root: fileURLToPath(new URL("./public", import.meta.url)),
  host,
  port,
  publicOrigin: env.PUBLIC_ORIGIN ? new URL(env.PUBLIC_ORIGIN).origin : null,
  localTeacherOnly: env.SIBIAN_LOCAL_TEACHER_ONLY === "true",
});

server.listen(port, host, () => {
  const address = server.address();
  const number = typeof address === "object" && address ? address.port : port;
  console.log(JSON.stringify({ ready: true, host, port: number }));
});
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
process.on("message", (message) => {
  if (
    message &&
    typeof message === "object" &&
    "type" in message &&
    message.type === "sibian-shutdown"
  )
    shutdown();
});
if (process.connected) process.on("disconnect", shutdown);
