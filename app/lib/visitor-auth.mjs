import { ApiError } from "./api-error.mjs";

export function authConfig(env) {
  return {
    secret: env.SB_SESSION_SECRET || undefined,
    username: env.TEACHER_USERNAME,
    passwordHash: env.TEACHER_PASSWORD_HASH,
    passwordSalt: env.TEACHER_PASSWORD_SALT,
  };
}

const GUEST_COOKIE = "sibian_visitor";
const TEACHER_COOKIE = "sibian_teacher";
const encoder = new TextEncoder();
const hex = (value) =>
  Array.from(new Uint8Array(value))
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
function secret(config) {
  if (!config.secret || config.secret.length < 32)
    throw new ApiError(503, "SESSION_NOT_CONFIGURED", "学习空间尚未准备好，请联系教师。");
  return config.secret;
}
async function signature(value, key) {
  const k = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", k, encoder.encode(value)));
}
function equal(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function cookieValue(request, name) {
  return (
    request.headers
      .get("cookie")
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(name + "="))
      ?.slice(name.length + 1) || ""
  );
}
async function token(kind, key, now) {
  const id = crypto.randomUUID(),
    ttl = kind === "visitor" ? 60 * 60 * 24 * 90 : 60 * 60 * 8;
  const payload = `${kind}.${id}.${now}.${now + ttl}`;
  return { id, value: payload + "." + (await signature(payload, key)) };
}
async function verify(value, kind, key, now) {
  const parts = value.split(".");
  if (
    parts.length !== 5 ||
    parts[0] !== kind ||
    !/^[a-f0-9-]{36}$/.test(parts[1]) ||
    !/^[0-9]{10}$/.test(parts[2]) ||
    !/^[0-9]{10}$/.test(parts[3]) ||
    !/^[a-f0-9]{64}$/.test(parts[4])
  )
    return null;
  const issued = Number(parts[2]),
    exp = Number(parts[3]);
  if (
    exp <= now ||
    issued > now + 60 ||
    exp - issued > (kind === "visitor" ? 7_776_000 : 28800) ||
    exp <= issued
  )
    return null;
  return equal(parts[4], await signature(parts.slice(0, 4).join("."), key)) ? parts[1] : null;
}
function setCookie(request, name, value, maxAge) {
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(request.url).protocol === "https:" ? "; Secure" : ""}`;
}
export async function getVisitor(
  request,
  config,
  create = false,
  now = Math.floor(Date.now() / 1_000),
) {
  const key = secret(config),
    id = await verify(cookieValue(request, GUEST_COOKIE), "visitor", key, now);
  if (id) return { owner: `visitor:${id}`, cookie: null };
  if (!create)
    throw new ApiError(
      401,
      "VISITOR_SESSION_EXPIRED",
      "学习会话已过期，请刷新页面后继续。不会要求注册或登录。",
    );
  const fresh = await token("visitor", key, now);
  return {
    owner: `visitor:${fresh.id}`,
    cookie: setCookie(request, GUEST_COOKIE, fresh.value, 7_776_000),
  };
}
export async function isTeacher(request, config, now = Math.floor(Date.now() / 1_000)) {
  return Boolean(
    await verify(cookieValue(request, TEACHER_COOKIE), "teacher", secret(config), now),
  );
}
export async function requireTeacher(request, config) {
  if (!(await isTeacher(request, config)))
    throw new ApiError(401, "TEACHER_AUTH_REQUIRED", "请先登录教师管理。");
}
export async function teacherCookie(request, config, now = Math.floor(Date.now() / 1_000)) {
  const t = await token("teacher", secret(config), now);
  return setCookie(request, TEACHER_COOKIE, t.value, 28800);
}
export function clearTeacherCookie(request) {
  return setCookie(request, TEACHER_COOKIE, "", 0);
}
async function passwordDigest(password, salt) {
  const k = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  return hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: encoder.encode(salt), iterations: 100_000, hash: "SHA-256" },
      k,
      256,
    ),
  );
}
export async function checkTeacherCredentials(username, password, config) {
  if (!config.username || !config.passwordHash || !config.passwordSalt)
    throw new ApiError(503, "TEACHER_NOT_CONFIGURED", "教师管理尚未配置，请稍后重试。");
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.length > 100 ||
    password.length > 200
  )
    throw new ApiError(400, "INVALID_CREDENTIALS", "请输入账号和密码。");
  const digest3 = await passwordDigest(password, config.passwordSalt);
  return equal(username, config.username) && equal(digest3, config.passwordHash);
}
export async function scopeFor(owner) {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(owner))).slice(0, 24);
}
export async function networkKey(request, config) {
  const ip = request.headers.get("cf-connecting-ip") || "development-or-proxy";
  return (await signature("network:" + ip, secret(config))).slice(0, 32);
}
