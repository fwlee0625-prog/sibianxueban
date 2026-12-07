import { createServer } from "node:http";
import { pbkdf2Sync } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Account, AccountPage, ApiFailure, ChatResponse, LearningRecord, PasswordResetResponse, TeacherPage } from "../../../packages/api-contracts/index.js";
import { lessonRules } from "./lesson-rules.js";

vi.mock("./database/client.js", async () => {
  const { default: Database } = await import("better-sqlite3");
  const { schemaSql, accountsSql, passwordResetAuditSql, systemSettingsSql } = await import("./database/schema.js");
  const db = new Database(":memory:");
  db.exec(schemaSql);
  db.exec(accountsSql);
  db.exec(passwordResetAuditSql);
  db.exec(systemSettingsSql);
  return { db, migrate: () => undefined };
});

vi.mock("./integrations/deepseek-client.js", async () => {
  const { AppError } = await import("./errors.js");
  const completeDeepSeekChat = vi.fn()
    .mockRejectedValueOnce(new AppError(502, "DEEPSEEK_UNAVAILABLE", "服务暂时不可用。"))
    .mockResolvedValue({ content: "试着按对象和用途拆分检索主题。", model: "test-model" });
  return { completeDeepSeekChat };
});

const origin = "https://classroom.example";
const teacherPassword = "test-teacher-password";
const studentPassword = "student-password-1";
let baseUrl: string;
let server: ReturnType<typeof createServer>;

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("SESSION_SECRET", "a-local-test-secret-with-at-least-32-characters");
  vi.stubEnv("TEACHER_USERNAME", "teacher");
  vi.stubEnv("TEACHER_PASSWORD_SALT", "test-salt");
  vi.stubEnv("TEACHER_PASSWORD_HASH", pbkdf2Sync(teacherPassword, "test-salt", 210_000, 32, "sha256").toString("hex"));
  vi.stubEnv("AUTH_RATE_LIMIT_PER_MINUTE", "1000");
  vi.stubEnv("AUTH_RATE_LIMIT_PER_DAY", "10000");
  vi.stubEnv("DEEPSEEK_API_KEY", "legacy-test-key");

  const { createApp } = await import("./app.js");
  const { ensureConfiguredTeacher } = await import("./services/account-service.js");
  ensureConfiguredTeacher();
  server = createServer(createApp());
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("HTTP server has no TCP address");
  baseUrl = `http://127.0.0.1:${address.port}/api`;
});

afterAll(async () => {
  if (server?.listening) {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
  const { db } = await import("./database/client.js");
  db.close();
  vi.unstubAllEnvs();
});

function client() {
  const cookies = new Map<string, string>();
  return {
    async request(path: string, init?: RequestInit) {
      const headers = new Headers(init?.headers);
      headers.set("Cookie", [...cookies.values()].join("; "));
      const res = await fetch(baseUrl + path, { ...init, headers });
      for (const value of res.headers.getSetCookie()) {
        const pair = value.split(";", 1)[0] ?? "";
        const key = pair.split("=", 1)[0] ?? "";
        if (pair.endsWith("=")) cookies.delete(key);
        else cookies.set(key, pair);
      }
      return res;
    },
  };
}

const json = (method: string, body: unknown, requestOrigin = origin): RequestInit => ({
  method, headers: { Origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify(body),
});

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  const data: ApiFailure = await res.json();
  expect(data.error).toEqual({ code, message: expect.any(String) });
}

async function loginTeacher() {
  const teacher = client();
  const login = await teacher.request("/auth/login", json("POST", { role: "teacher", username: "teacher", password: teacherPassword }));
  expect(login.status).toBe(200);
  return teacher;
}

async function registeredStudent(username: string) {
  const student = client();
  const registered = await student.request("/auth/register", json("POST", { username, password: studentPassword }));
  expect(registered.status).toBe(201);
  return student;
}

describe("教师端 AI 设置", () => {
  it("restricts access, replaces the fallback key, and disables AI on removal", async () => {
    const path = "/teacher/settings/deepseek";
    const anonymous = client();
    const teacher = await loginTeacher();
    const student = await registeredStudent("ai_settings_student");
    const update = json("PUT", { apiKey: "new-test-key" });
    const remove = json("DELETE", {});
    for (const init of [undefined, update, remove]) {
      await expectError(await anonymous.request(path, init), 401, "AUTH_REQUIRED");
      await expectError(await student.request(path, init), 403, "FORBIDDEN_ROLE");
    }
    await expectError(await teacher.request(path, json("PUT", { apiKey: "test-key" }, "https://other.example")), 403, "INVALID_ORIGIN");
    await expectError(await teacher.request(path, json("PUT", { apiKey: "invalid key" })), 400, "INVALID_API_KEY");

    const { getDeepSeekApiKey } = await import("./services/deepseek-settings-service.js");
    const { readSystemSetting } = await import("./repositories/system-settings-repository.js");
    expect(getDeepSeekApiKey()).toBe("legacy-test-key");
    expect(await (await teacher.request(path)).json()).toEqual({ source: "environment" });

    const saved = await teacher.request(path, update);
    expect(saved.status).toBe(200);
    expect(saved.headers.get("Cache-Control")).toBe("no-store");
    expect(await saved.json()).toEqual({ source: "teacher" });
    expect(await (await teacher.request(path)).json()).toEqual({ source: "teacher" });
    expect(getDeepSeekApiKey()).toBe("new-test-key");
    expect(readSystemSetting("deepseek_api_key")).toBeInstanceOf(Buffer);
    expect(readSystemSetting("deepseek_api_key")?.includes("new-test-key")).toBe(false);
    expect(await (await anonymous.request("/status")).json()).toMatchObject({ data: { aiConfigured: true } });

    expect(await (await teacher.request(path, json("PUT", { apiKey: "replacement-test-key" }))).json()).toEqual({ source: "teacher" });
    expect(getDeepSeekApiKey()).toBe("replacement-test-key");
    expect(await (await teacher.request(path, remove)).json()).toEqual({ source: "none" });
    expect(await (await teacher.request(path, remove)).json()).toEqual({ source: "none" });
    expect(getDeepSeekApiKey()).toBeUndefined();
    expect(await (await anonymous.request("/status")).json()).toMatchObject({ data: { aiConfigured: false } });
  });
});

describe("学生注册与账号登录", () => {
  it("creates and signs in a student directly with their seat number", async () => {
    const anonymous = client();
    const status = await anonymous.request("/status");
    expect(status.status).toBe(200);
    expect(await status.json()).toMatchObject({ data: { authenticated: false, role: null, teacherConfigured: true } });
    await expectError(await anonymous.request("/records"), 401, "AUTH_REQUIRED");
    await expectError(await anonymous.request("/teacher/accounts"), 401, "AUTH_REQUIRED");

    const student = client();
    await expectError(await student.request("/auth/register", json("POST", { username: "ab", password: studentPassword })), 400, "INVALID_USERNAME");
    await expectError(await student.request("/auth/register", json("POST", { username: "07", password: "short" })), 400, "INVALID_PASSWORD");
    await expectError(await student.request("/auth/register", json("POST", { username: "07", password: studentPassword }, "https://other.example")), 403, "INVALID_ORIGIN");

    const registered = await student.request("/auth/register", json("POST", { username: "07", password: studentPassword }));
    expect(registered.status).toBe(201);
    expect(registered.headers.getSetCookie()[0]).toMatch(/sibian_account=.*HttpOnly; Secure; SameSite=Lax/i);
    const { account }: { account: Account } = await registered.json();
    expect(account).toMatchObject({ username: "07", displayName: "07", role: "student", status: "approved", studentCode: "07" });
    expect(account).not.toHaveProperty("passwordHash");
    expect(await (await student.request("/auth/me")).json()).toMatchObject({ account: { id: account.id, studentCode: "07" } });
    expect((await student.request("/records", json("POST", { studentCode: "07", lessonId: 1 }))).status).toBe(201);
    await expectError(await student.request("/teacher/records"), 403, "FORBIDDEN_ROLE");

    await expectError(await anonymous.request("/auth/register", json("POST", { username: "07", password: studentPassword })), 409, "USERNAME_TAKEN");
    await registeredStudent("seat_08");
    await expectError(await anonymous.request("/auth/register", json("POST", { username: "SEAT_08", password: studentPassword })), 409, "USERNAME_TAKEN");

    await expectError(await anonymous.request("/auth/login", json("POST", { role: "student", username: "teacher", password: teacherPassword })), 403, "ROLE_MISMATCH");
    await expectError(await anonymous.request("/auth/login", json("POST", { role: "teacher", username: "07", password: studentPassword })), 403, "ROLE_MISMATCH");
    await expectError(await anonymous.request("/auth/login", json("POST", { role: "student", username: "07", password: "wrong-password" })), 401, "INVALID_CREDENTIALS");
    await expectError(await anonymous.request("/auth/login", json("POST", { role: "admin", username: "07", password: studentPassword })), 400, "INVALID_ROLE");

    const teacher = await loginTeacher();
    const list = await teacher.request("/teacher/accounts");
    expect(list.status).toBe(200);
    const page: AccountPage = await list.json();
    expect(page.accounts).toContainEqual(account);

    const logout = await student.request("/auth/logout", json("POST", {}));
    expect(logout.headers.getSetCookie()[0]).toMatch(/sibian_account=;.*HttpOnly; Secure; SameSite=Lax/i);
    expect(await (await student.request("/auth/me")).json()).toMatchObject({ account: null });
    await expectError(await student.request("/records"), 401, "AUTH_REQUIRED");
    expect((await student.request("/auth/login", json("POST", { role: "student", username: "07", password: studentPassword }))).status).toBe(200);
  });

  it("accepts a single-digit seat number for registration and learning records", async () => {
    const student = await registeredStudent("7");
    const result = await student.request("/records", json("POST", { studentCode: "7", lessonId: 1 }));
    expect(result.status).toBe(201);
    expect(await result.json()).toMatchObject({ record: { studentCode: "7" } });
  });

  it("lets a teacher reset a student password once and invalidates the old one", async () => {
    const teacher = await loginTeacher();
    const student = await registeredStudent("reset_pwd");
    const page: AccountPage = await (await teacher.request("/teacher/accounts")).json();
    const target = page.accounts.find(item => item.username === "reset_pwd");
    expect(target).toBeDefined();

    // 学生账号不能调用教师接口，不存在的账号返回 404。
    await expectError(await student.request(`/teacher/accounts/${target!.id}/reset-password`, json("POST", {})), 403, "FORBIDDEN_ROLE");
    await expectError(await teacher.request("/teacher/accounts/nonexistent/reset-password", json("POST", {})), 404, "ACCOUNT_NOT_FOUND");

    const reset = await teacher.request(`/teacher/accounts/${target!.id}/reset-password`, json("POST", {}));
    expect(reset.status).toBe(200);
    expect(reset.headers.get("cache-control")).toBe("no-store");
    const result: PasswordResetResponse = await reset.json();
    expect(result.password).toMatch(/^[A-Za-z0-9]{10}$/);
    expect(result.account).toMatchObject({ username: "reset_pwd", passwordUpdatedAt: expect.any(String) });

    // 旧密码立即失效，新密码可以登录；服务端只保存哈希。
    await expectError(await client().request("/auth/login", json("POST", { role: "student", username: "reset_pwd", password: studentPassword })), 401, "INVALID_CREDENTIALS");
    const fresh = client();
    const login = await fresh.request("/auth/login", json("POST", { role: "student", username: "reset_pwd", password: result.password }));
    expect(login.status).toBe(200);
  });
});

describe("HTTP API", () => {
  it("scopes learner data to the signed account session", async () => {
    const student = await registeredStudent("scope_01");
    const other = await registeredStudent("scope_02");

    await expectError(await student.request("/records", json("POST", { studentCode: "S_01", lessonId: 1 }, "https://other.example")), 403, "INVALID_ORIGIN");
    await expectError(await student.request("/records", { ...json("POST", {}), body: "{" }), 400, "INVALID_JSON");
    // 只能操作自己账号的学习编号。
    await expectError(await student.request("/records", json("POST", { studentCode: "OTHER_01", lessonId: 1 })), 403, "STUDENT_CODE_FORBIDDEN");

    const res = await student.request("/records", json("POST", { studentCode: "SCOPE_01", lessonId: 1 }));
    expect(res.status).toBe(201);
    expect(res.headers.get("access-control-allow-origin")).toBe(origin);
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
    const { record }: { record: LearningRecord } = await res.json();
    expect(record.studentCode).toBe("SCOPE_01");
    const path = `/records/${record.id}?studentCode=SCOPE_01`;
    expect((await student.request(path)).status).toBe(200);
    // 其他账号既不能用这个编号，也不能读这条记录。
    await expectError(await other.request(path), 403, "STUDENT_CODE_FORBIDDEN");
    expect((await other.request("/records")).status).toBe(200);
    expect(await (await other.request("/records")).json()).toMatchObject({ records: [] });
    await expectError(await student.request("/missing"), 404, "NOT_FOUND");
  });

  it("serves authenticated teacher summaries, filters and downloads", async () => {
    const teacher = await loginTeacher();
    const student = await registeredStudent("export_01");
    const studentCode = "EXPORT_01";
    const create = (lessonId: number) => student.request("/records", json("POST", { studentCode, lessonId }));
    const { record }: { record: LearningRecord } = await (await create(1)).json();
    expect((await create(2)).status).toBe(201);
    expect((await student.request(`/records/${record.id}/initial-attempt`, json("POST", {
      studentCode, kind: "answer", text: "=我先尝试按对象和用途拆分检索主题",
    }))).status).toBe(200);

    const paged = (page: number) => teacher.request(`/teacher/records?studentCode=${studentCode}&limit=1&page=${page}`);
    const first: TeacherPage = await (await paged(1)).json();
    const second: TeacherPage = await (await paged(2)).json();
    expect(first).toMatchObject({ total: 2, page: 1, limit: 1, totalPages: 2 });
    expect(second).toMatchObject({ total: 2, page: 2 });
    expect(first.records[0]?.id).not.toBe(second.records[0]?.id);
    const filtered = await teacher.request(`/teacher/records?studentCode=${studentCode}&lessonId=1&status=draft&q=检索主题`);
    expect(await filtered.json()).toMatchObject({ total: 1, records: [{ id: record.id }] });
    expect(first.records[0]).not.toHaveProperty("messages");
    expect(first.records[0]).not.toHaveProperty("fields");
    await expectError(await teacher.request("/teacher/records?status=bogus"), 400, "INVALID_FILTER");
    expect((await teacher.request(`/teacher/records/${record.id}`, json("PUT", {}))).status).toBe(404);
    expect(await (await teacher.request(`/teacher/records/${record.id}`)).json()).toMatchObject({
      record: { id: record.id, messages: [], events: expect.any(Array), revisions: expect.any(Array) },
    });

    for (const [user, path] of [[teacher, "/teacher/export"], [student, "/student/export"]] as const) {
      const exported = await user.request(`${path}?studentCode=${studentCode}`);
      expect(exported.status).toBe(200);
      expect(exported.headers.get("content-type")).toContain("application/json");
      expect(exported.headers.get("content-disposition")).toMatch(/^attachment;.*\.json/);
      const payload = await exported.json();
      expect(payload).toMatchObject({ product: "sibianxueban", schemaVersion: 1 });
      expect(payload.records).toHaveLength(2);

      const csv = await user.request(`${path}?studentCode=${studentCode}&format=csv`);
      expect(csv.status).toBe(200);
      expect(csv.headers.get("content-type")).toContain("text/csv");
      expect(csv.headers.get("content-disposition")).toMatch(/^attachment;.*\.csv/);
      expect(await csv.text()).toContain("'=我先尝试");
      if (user === student) {
        const importer = await registeredStudent("copies_01");
        const imported = await importer.request("/student/import", json("POST", { ...payload, studentCode: "COPIES_01" }));
        expect(imported.status).toBe(201);
        expect(await imported.json()).toMatchObject({ imported: 2 });
      }
    }
  });

  it("submits all four lessons and retries an AI reply through the same HTTP message ID", async () => {
    const { completeDeepSeekChat } = await import("./integrations/deepseek-client.js");
    const teacher = await loginTeacher();
    const student = await registeredStudent("four_lessons");
    const studentCode = "FOUR_LESSONS";
    const expectedIndicators = {
      1: ["PS1", "PS2"],
      2: ["DM1", "DM2", "DM3"],
      3: ["PS1", "PS2", "PS3", "DM2", "DM3"],
      4: ["CT1", "CT2", "CT3", "CR1", "CR2", "PS3", "DM1", "DM2", "DM3", "CR3"],
    };
    const coveredIndicators = new Set<string>();
    let previousId: string | undefined;
    for (const lesson of lessonRules) {
      const create = await student.request("/records", json("POST", { studentCode, lessonId: lesson.id }));
      expect(create.status).toBe(201);
      const { record }: { record: LearningRecord } = await create.json();
      const path = `/records/${record.id}`;
      const post = (endpoint: string, body = {}) => student.request(path + endpoint, json("POST", { studentCode, ...body }));
      await expectError(await post("/submit"), 400, "INITIAL_REQUIRED");
      if (previousId) {
        const response = await post("/context");
        expect(response.status).toBe(200);
        const confirmed: { record: LearningRecord } = await response.json();
        expect(confirmed.record.context.map(item => item.lessonId)).toEqual(
          lessonRules.filter(item => item.id < lesson.id).map(item => item.id),
        );
        const repeated = await post("/context");
        expect(await repeated.json()).toMatchObject({ record: { context: confirmed.record.context, events: confirmed.record.events } });
      }
      const attempt = "我先试着拆分任务的主题和用途";
      const firstAnswer = await post("/initial-attempt", { kind: "answer", text: attempt });
      expect(await firstAnswer.json()).toMatchObject({ record: { initialAttempt: { text: attempt }, fields: { initial: attempt } } });
      if (lesson.id === 1) {
        const message = { messageId: "first", message: "我准备按用途拆分主题", stage: "explore" };
        await expectError(await post("/chat", { ...message, action: ["increase"] }), 400, "INVALID_CHAT_ACTION");
        await expectError(await post("/chat", message), 502, "DEEPSEEK_UNAVAILABLE");
        const retry = await post("/chat", message);
        expect(retry.status).toBe(200);
        const result: ChatResponse = await retry.json();
        expect(result.record.messages.filter(item => item.id === message.messageId)).toHaveLength(1);
        let startModel!: () => void;
        const modelStarted = new Promise<void>(resolve => { startModel = resolve; });
        let stopModel!: () => void;
        const modelStopped = new Promise<void>(resolve => { stopModel = resolve; });
        vi.mocked(completeDeepSeekChat).mockImplementationOnce((_messages, _model, signal) => new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => { stopModel(); reject(signal.reason); }, { once: true });
          startModel();
        }));
        const nextMessage = { ...message, messageId: "second", message: "我选校园海报作为用途" };
        const controller = new AbortController();
        const interrupted = student.request(path + "/chat", {
          ...json("POST", { studentCode, ...nextMessage }), signal: controller.signal,
        });
        await modelStarted;
        controller.abort();
        await expect(interrupted).rejects.toMatchObject({ name: "AbortError" });
        await modelStopped;
        const second = await post("/chat", nextMessage);
        expect(second.status).toBe(200);
        const afterRetry: ChatResponse = await second.json();
        expect(afterRetry.record.messages.filter(item => item.source === "ai")).toHaveLength(2);
        expect(afterRetry.record.messages.filter(item => item.id === nextMessage.messageId)).toHaveLength(1);
        const raised = await post("/chat", { messageId: "hint", stage: "revise", action: "increase" });
        expect(await raised.json()).toMatchObject({ record: { level: 1 }, reply: { level: 1 } });
        expect(vi.mocked(completeDeepSeekChat).mock.lastCall?.[0][0]?.content).toContain("【当前支持级别】1级");
        const reduced = await post("/chat", { messageId: "independent", stage: "reflect", action: "fade", reason: "我已经能按主题和用途拆分检索任务" });
        expect(await reduced.json()).toMatchObject({ record: { level: 0 }, reply: { level: 0 } });
        expect(vi.mocked(completeDeepSeekChat).mock.lastCall?.[0][0]?.content).toContain("【当前支持级别】0级");
      } else {
        const response = await post("/chat", { messageId: `lesson-${lesson.id}`, message: attempt, stage: "explore" });
        expect(response.status).toBe(200);
      }

      const systemMessage = vi.mocked(completeDeepSeekChat).mock.lastCall?.[0][0];
      expect(systemMessage?.role).toBe("system");
      const indicatorIds = Array.from(
        (systemMessage?.content ?? "").matchAll(/^(?:PS|DM|CT|CR)[1-3] .+：学生能够.+$/gm),
        match => match[0].slice(0, 3),
      );
      expect(indicatorIds).toEqual(expectedIndicators[lesson.id]);
      indicatorIds.forEach(id => coveredIndicators.add(id));

      const fields = { ...Object.fromEntries(lesson.fields.map(field => [field.key, `我已完成任务单的${field.label}部分`])), initial: attempt };
      expect((await student.request(path, json("PUT", { studentCode, fields }))).status).toBe(200);
      const saveVersion = () => student.request(path, json("PUT", { studentCode, fields, saveVersion: true }));
      const saved: { record: LearningRecord } = await (await saveVersion()).json();
      expect(saved.record.revisions.at(-1)).toMatchObject({ reason: "saved", fields });
      expect(saved.record.events.at(-1)?.type).toBe("version_saved");
      const repeated: { record: LearningRecord } = await (await saveVersion()).json();
      expect(repeated.record.revisions).toEqual(saved.record.revisions);
      if (lesson.id === 4) {
        await student.request(path, json("PUT", { studentCode, fields: { improvements: "" } }));
        await expectError(await post("/submit"), 400, "REQUIRED_FIELD_MISSING");
        expect((await student.request(path, json("PUT", { studentCode, fields }))).status).toBe(200);
        await student.request(path, json("PUT", { studentCode, fields: { ideaOne: "Ａ 流程图", ideaTwo: "a流程图" } }));
        await expectError(await post("/submit"), 400, "POSTER_IDEAS_NOT_DISTINCT");
        expect((await student.request(path, json("PUT", { studentCode, fields }))).status).toBe(200);
      }
      const submitted = await post("/submit");
      expect(submitted.status).toBe(200);
      expect(await submitted.json()).toMatchObject({ submitted: true, record: { status: "submitted" } });
      previousId = record.id;
    }
    expect(coveredIndicators.size).toBe(12);
    const submitted = await teacher.request(`/teacher/records?studentCode=${studentCode}&status=submitted`);
    expect(await submitted.json()).toMatchObject({
      total: 4, records: expect.arrayContaining([expect.objectContaining({ status: "submitted", lessonId: 4 })]),
    });
    const reopened = await student.request(`/records/${previousId}/reopen`, json("POST", { studentCode }));
    expect(await reopened.json()).toMatchObject({ record: { status: "draft", revisions: expect.arrayContaining([
      expect.objectContaining({ reason: "submitted" }), expect.objectContaining({ reason: "reopened" }),
    ]) } });
    const draft = await teacher.request(`/teacher/records?studentCode=${studentCode}&status=draft`);
    expect(await draft.json()).toMatchObject({ total: 1, records: [{ id: previousId, status: "draft" }] });
  });

  it("keeps old fourth-lesson submissions and fifth-lesson archives accessible without rewriting them", async () => {
    const teacher = await loginTeacher();
    const student = await registeredStudent("archived_lessons");
    const other = await registeredStudent("another_archive");
    const studentCode = "ARCHIVED_LESSONS";
    const { account }: { account: Account } = await (await student.request("/auth/me")).json();
    const { db } = await import("./database/client.js");
    const created = await student.request("/records", json("POST", { lessonId: 4 }));
    const { record: fresh }: { record: LearningRecord } = await created.json();
    const stamp = fresh.updatedAt;
    const initialAttempt = { text: "我想帮助同学核对网上消息的出处", kind: "answer", time: stamp, provenance: "before_ai" } as const;
    const fields = { initial: initialAttempt.text, revised: "核对原出处", reason: "选流程图", reflection: "缩小结论范围", ideaOne: "流程图", ideaTwo: "小故事" };
    const oldFourth: LearningRecord = {
      ...fresh, initialAttempt, fields, status: "submitted", submittedAt: stamp,
      revisions: [{ id: "old-fourth-version", time: stamp, fields, status: "submitted", reason: "submitted", context: [] }],
    };
    const archive: LearningRecord = {
      ...fresh, id: "lesson-five-archive", lessonId: 5, initialAttempt,
      fields: { initial: initialAttempt.text, revised: "我改好了海报", reason: "同学提出意见", reflection: "以后注意出处" },
      messages: [{ id: "old-message", role: "assistant", content: "旧版学伴回复", source: "ai", time: stamp }],
      context: [{ lessonId: 4, recordId: oldFourth.id, summary: "海报初稿", confirmedAt: stamp, sourceUpdatedAt: stamp }],
    };
    const owner = `account:${account.id}`;
    db.prepare("UPDATE learning_records SET status = 'submitted', payload_json = ? WHERE owner_id = ? AND id = ?")
      .run(JSON.stringify(oldFourth), owner, oldFourth.id);
    db.prepare("INSERT INTO learning_records(owner_id,id,student_code,lesson_id,status,payload_json,created_at,updated_at) VALUES(?,?,?,5,'draft',?,?,?)")
      .run(owner, archive.id, studentCode, JSON.stringify(archive), stamp, stamp);

    const archivePath = `/records/${archive.id}`;
    await expectError(await student.request("/records", json("POST", { lessonId: 5 })), 400, "INVALID_LESSON");
    await expectError(await other.request(archivePath), 404, "RECORD_NOT_FOUND");
    await expectError(await student.request(archivePath, json("PUT", { fields: { revised: "尝试改写" } })), 409, "LESSON_ARCHIVED");
    for (const endpoint of ["reopen", "submit", "context", "initial-attempt", "chat"]) {
      await expectError(await student.request(`${archivePath}/${endpoint}`, json("POST", {
        messageId: "archive-chat", stage: "explore", message: "可以继续修改吗",
      })), 409, "LESSON_ARCHIVED");
    }
    expect(await (await student.request(archivePath)).json()).toEqual({ record: archive });
    expect(await (await student.request("/student/export")).json()).toMatchObject({
      records: expect.arrayContaining([archive, oldFourth]),
    });
    expect(await (await teacher.request(`/teacher/records?studentCode=${studentCode}&lessonId=5`)).json()).toMatchObject({
      total: 1, records: [{ id: archive.id, lessonId: 5 }],
    });
    const imported = await student.request("/student/import", json("POST", { product: "sibianxueban", schemaVersion: 1, records: [archive] }));
    expect(await imported.json()).toMatchObject({ imported: 1 });

    const fourthPath = `/records/${oldFourth.id}`;
    expect(await (await student.request(fourthPath)).json()).toEqual({ record: oldFourth });
    const reopened = await student.request(`${fourthPath}/reopen`, json("POST", {}));
    expect(await reopened.json()).toMatchObject({ record: { fields, status: "draft", revisions: expect.arrayContaining(oldFourth.revisions) } });
    await expectError(await student.request(`${fourthPath}/submit`, json("POST", {})), 400, "REQUIRED_FIELD_MISSING");
  });

  it("uses updated earlier drafts in the AI prompt and preserves superseded and submitted snapshots", async () => {
    const student = await registeredStudent("context_auto");
    const other = await registeredStudent("context_other");

    async function create(learner: Awaited<ReturnType<typeof registeredStudent>>, lessonId: number) {
      const { record }: { record: LearningRecord } = await (await learner.request("/records", json("POST", { lessonId }))).json();
      return record;
    }

    const earlier = await create(student, 1);
    const current = await create(student, 2);
    const unrelated = await create(other, 1);
    const path = `/records/${current.id}`;
    const sync = () => student.request(path + "/context", json("POST", {}));
    const saveOutcome = (learner: typeof student, id: string, revised: string) =>
      learner.request(`/records/${id}`, json("PUT", { fields: { revised } }));
    expect((await saveOutcome(other, unrelated.id, "另一个学生的独立成果")).status).toBe(200);
    expect(await (await sync()).json()).toMatchObject({ record: { context: [], events: [] } });
    expect((await saveOutcome(student, earlier.id, "最初任务单围绕校园科普")).status).toBe(200);
    const synced: { record: LearningRecord } = await (await sync()).json();
    expect(synced.record.context).toMatchObject([{ recordId: earlier.id, summary: expect.stringContaining("最初任务单围绕校园科普") }]);
    expect((await saveOutcome(student, earlier.id, "更新后关注如何核查网络信息")).status).toBe(200);
    expect((await student.request(path + "/initial-attempt", json("POST", {
      kind: "answer", text: "我打算按照主题选择合适的检索工具",
    }))).status).toBe(200);

    const chat = await student.request(path + "/chat", json("POST", {
      messageId: "auto-context", stage: "explore", message: "我需要比较哪些检索工具",
    }));
    expect(chat.status).toBe(200);
    const result: ChatResponse = await chat.json();
    expect(result.record.context[0]?.summary).toContain("更新后关注如何核查网络信息");
    expect(result.record.events.at(-1)).toMatchObject({ type: "context_synced", previousContext: synced.record.context });
    const { completeDeepSeekChat } = await import("./integrations/deepseek-client.js");
    const prompt = vi.mocked(completeDeepSeekChat).mock.lastCall?.[0][0]?.content;
    expect(prompt).toContain("更新后关注如何核查网络信息");
    expect(prompt).not.toContain("另一个学生的独立成果");

    await student.request(path, json("PUT", { fields: { revised: "搜索引擎适合比较多个网页", reason: "对照试搜结果", reflection: "继续核对信息来源" } }));
    const submittedResponse = await student.request(path + "/submit", json("POST", {}));
    expect(submittedResponse.status).toBe(200);
    const submitted: { record: LearningRecord } = await submittedResponse.json();
    expect(submitted.record.revisions.at(-1)?.context).toEqual(result.record.context);
    expect((await saveOutcome(student, earlier.id, "提交后前课继续修改的成果")).status).toBe(200);
    expect(await (await sync()).json()).toMatchObject({ record: { context: submitted.record.context } });
  });
});
