import { ApiError } from "./api-error.mjs";
import { failure, json, readJson, verifyOrigin } from "./api-http.mjs";
import { APP_VERSION } from "./contracts.mjs";
import { submitChat } from "./chat.mjs";
import { createRecovery, redeemRecovery } from "./learner-access.mjs";
import {
  listAccessibleRecords,
  listTeacherRecords,
  persistLearningRecord,
} from "./learning-store.mjs";
import { rateLimit } from "./rate-limit.mjs";
import { validStudentCode, validateChat, validateRecord } from "./request-validation.mjs";
import {
  authConfig,
  checkTeacherCredentials,
  clearTeacherCookie,
  getVisitor,
  isTeacher,
  networkKey,
  requireTeacher,
  scopeFor,
  teacherCookie,
} from "./visitor-auth.mjs";

async function getStatus(env, request) {
  try {
    const config = authConfig(env),
      visitor = await getVisitor(request, config, true);
    const response = json({
      configured: Boolean(env.DEEPSEEK_API_KEY),
      model: env.DEEPSEEK_MODEL || "deepseek-flash",
      storage: Boolean(env.DB),
      authenticated: true,
      teacher: await isTeacher(request, config),
      scope: await scopeFor(visitor.owner),
      version: "1.0.0",
      appVersion: APP_VERSION,
    });
    if (visitor.cookie) response.headers.append("Set-Cookie", visitor.cookie);
    return response;
  } catch (error) {
    return failure(error);
  }
}

async function postChat(env, request) {
  try {
    const { owner } = await getVisitor(request, authConfig(env));
    verifyOrigin(request);
    const input = validateChat(await readJson(request, 250_000));
    if (!env.DB)
      throw new ApiError(503, "STORAGE_UNAVAILABLE", "学习记录服务暂时不可用，请稍后重试。");
    return json(await submitChat(env, owner, input, request));
  } catch (error) {
    return failure(error);
  }
}

async function getRecords(env, request) {
  try {
    const { owner } = await getVisitor(request, authConfig(env));
    if (!env.DB)
      throw new ApiError(
        503,
        "STORAGE_UNAVAILABLE",
        "学习记录暂时不可用，当前内容仍可保存在本机并导出。",
      );
    return json({
      ...(await listAccessibleRecords(env.DB, owner)),
      version: "1.0.0",
      appVersion: APP_VERSION,
    });
  } catch (error) {
    return failure(error);
  }
}

async function putRecord(env, request) {
  try {
    const config = authConfig(env),
      { owner } = await getVisitor(request, config);
    verifyOrigin(request);
    if (!env.DB)
      throw new ApiError(
        503,
        "STORAGE_UNAVAILABLE",
        "学习记录暂时不可用，当前内容仍可保存在本机并导出。",
      );
    await rateLimit(env.DB, "write:" + owner, 120, 3_000);
    await rateLimit(env.DB, "network-write:" + (await networkKey(request, config)), 3_000, 50_000);
    await rateLimit(env.DB, "site-write", 6_000, 100_000);
    const body = await readJson(request, 900_000);
    const record = await persistLearningRecord(env.DB, owner, validateRecord(body?.record));
    return json({ record, saved: true });
  } catch (error) {
    return failure(error);
  }
}

async function loginTeacher(env, request) {
  try {
    verifyOrigin(request);
    const config = authConfig(env);
    if (!env.DB)
      throw new ApiError(503, "STORAGE_UNAVAILABLE", "教师记录服务暂时不可用，请稍后重试。");
    await rateLimit(
      env.DB,
      "teacher-login:" + (await networkKey(request, config)),
      6,
      60,
      undefined,
      "登录尝试较多，请稍后再试。",
    );
    const body = await readJson(request, 2_000);
    if (!(await checkTeacherCredentials(body?.username, body?.password, config)))
      throw new ApiError(401, "INVALID_CREDENTIALS", "账号或密码不正确。");
    const response = json({ ok: true });
    response.headers.append("Set-Cookie", await teacherCookie(request, config));
    return response;
  } catch (error) {
    return failure(error);
  }
}

async function logoutTeacher(request) {
  try {
    verifyOrigin(request);
    const response = json({ ok: true });
    response.headers.append("Set-Cookie", clearTeacherCookie(request));
    return response;
  } catch (error) {
    return failure(error);
  }
}

async function getTeacherRecords(env, request) {
  try {
    await requireTeacher(request, authConfig(env));
    if (!env.DB)
      throw new ApiError(503, "STORAGE_UNAVAILABLE", "教师记录服务暂时不可用，请稍后重试。");
    return json(await listTeacherRecords(env.DB));
  } catch (error) {
    return failure(error);
  }
}

async function redeemLearnerRecovery(env, request) {
  try {
    const config = authConfig(env),
      { owner } = await getVisitor(request, config);
    verifyOrigin(request);
    if (!env.DB)
      throw new ApiError(503, "STORAGE_UNAVAILABLE", "学习记录服务暂时不可用，请稍后重试。");
    await rateLimit(env.DB, "recovery-redeem:" + owner, 8, 40);
    await rateLimit(env.DB, "recovery-network:" + (await networkKey(request, config)), 60, 1_000);
    const input = await readJson(request, 5_000);
    const profile = await redeemRecovery(env.DB, owner, input?.code);
    return json({ ...profile, ...(await listAccessibleRecords(env.DB, owner)) });
  } catch (error) {
    return failure(error);
  }
}

async function createLearnerRecovery(env, request) {
  try {
    const config = authConfig(env);
    await requireTeacher(request, config);
    verifyOrigin(request);
    if (!env.DB)
      throw new ApiError(503, "STORAGE_UNAVAILABLE", "教师记录服务暂时不可用，请稍后重试。");
    await rateLimit(env.DB, "recovery-create:" + (await networkKey(request, config)), 30, 300);
    const input = await readJson(request, 5_000);
    if (
      !input ||
      typeof input.learnerId !== "string" ||
      !/^[a-f0-9]{24}$/.test(input.learnerId) ||
      !validStudentCode(input.studentCode)
    )
      throw new ApiError(400, "INVALID_INPUT", "请选择需要恢复的学习者记录。");
    return json(await createRecovery(env.DB, input.learnerId, input.studentCode));
  } catch (error) {
    return failure(error);
  }
}

export function createRoutes(env) {
  return {
    "/api/status": { GET: (request) => getStatus(env, request) },
    "/api/chat": { POST: (request) => postChat(env, request) },
    "/api/records": {
      GET: (request) => getRecords(env, request),
      PUT: (request) => putRecord(env, request),
    },
    "/api/auth/login": { POST: (request) => loginTeacher(env, request) },
    "/api/auth/logout": { POST: logoutTeacher },
    "/api/teacher/records": { GET: (request) => getTeacherRecords(env, request) },
    "/api/recovery": { POST: (request) => redeemLearnerRecovery(env, request) },
    "/api/teacher/recovery": { POST: (request) => createLearnerRecovery(env, request) },
  };
}
