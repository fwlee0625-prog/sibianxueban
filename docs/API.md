# API 契约（V2）

统一前缀 `/api`；JSON 请求与响应；错误结构：

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "请求内容不正确" } }
```

所有写接口校验请求来源（Origin）；进入系统必须先登录：学生 API 要求已登录且通过审核的学生账号，教师 API 要求已登录的教师账号，会话使用 HttpOnly 签名 Cookie `sibian_account`。AI Key 仅用于服务端调用 DeepSeek。

## 登录与账号
- GET /status：公开状态接口，返回 AI 是否配置、教师账号是否已初始化、当前是否登录及角色（不返回密钥）。
- GET /auth/me：当前登录账号；未登录返回 `account: null`。
- POST /auth/register：学生注册（username、displayName、password）。账号立即创建，状态为 `pending`，需教师审核通过后才能登录；学习编号取账号大写。
- POST /auth/login：登录（role=student|teacher、username、password）。角色不符返回 403 ROLE_MISMATCH；待审核返回 403 ACCOUNT_PENDING；已驳回返回 403 ACCOUNT_REJECTED。登录与注册按 IP 限流。
- POST /auth/logout：退出登录。

## 学生
以下接口均要求已登录的学生账号，数据按账号隔离；请求中的 studentCode 只能是本账号的学习编号或旧库迁移遗留的已绑定编号。
- GET /records?studentCode=：当前账号可访问的学习记录，可按学习编号过滤；返回 truncated 标记。
- POST /records：创建或取得指定学习编号的课时记录（studentCode、lessonId）。
- GET /records/:recordId?studentCode=：获取当前学习者记录。
- PUT /records/:recordId：自动保存任务单字段，乐观锁冲突返回 409。传入 `saveVersion: true` 可同时保存当前字段与前课成果的版本快照，并记录一次手动保存操作。重复保存相同内容与前课成果时复用最新手动版本。
- POST /records/:recordId/initial-attempt：确认独立初答，首次确认后不可覆盖。
- POST /records/:recordId/context：省略 `sourceRecordIds` 时，自动同步本人的前课成果快照，重复请求且内容相同时复用已保存的快照，已提交记录返回提交时的快照。兼容旧客户端显式传入 `sourceRecordIds` 的手动确认请求，服务端依然校验同一学习者和较早课时；后续自动同步时会按最新可用成果更新。
- POST /records/:recordId/chat：发送 AI 消息或申请升/降提示；必须带稳定 messageId、studentCode 和阶段。生成新回复前自动更新前课快照。连接中断会停止进行中的生成。用同一个 messageId 重试会复用已保存的学生消息。
- POST /records/:recordId/submit：服务端校验初答、必填字段及第四课两种构想差异后提交。
- POST /records/:recordId/reopen：学生主动重新修改，保留已提交版本。
- POST /student/import：导入 JSON 任务副本；限制 8MB、最多500条，清空初答、事件、版本和前课快照。
- GET /student/export?studentCode=：导出当前学习者完整 JSON；`format=csv` 导出含初答、任务单、对话、版本、事件、上下文及元数据的 CSV。

## 教师
以下接口均要求已登录的教师账号。
- GET /teacher/settings/deepseek：读取配置来源 `{ source }`，取值为 `none`、`environment` 或 `teacher`。
- PUT /teacher/settings/deepseek：接收 `{ apiKey }` 并加密保存，返回 `{ source: "teacher" }`。格式错误返回 400 INVALID_API_KEY。
- DELETE /teacher/settings/deepseek：移除当前密钥并禁用旧环境变量回退，返回 `{ source: "none" }`。三个设置接口均禁止缓存，响应只返回配置来源。
- GET /teacher/accounts?status=pending|approved|rejected|all&page&limit：学生账号列表与待审核数量，不返回密码哈希。
- POST /teacher/accounts/:accountId/review：审核学生账号（decision=approve|reject，驳回需填 reason）。
- POST /teacher/accounts/:accountId/reset-password：教师重置学生密码，返回 `{ account, password }`；password 为一次性初始密码，仅本次响应出现，服务端只保存哈希。账号不存在返回 404 ACCOUNT_NOT_FOUND，学生账号调用返回 403 FORBIDDEN_ROLE。
- GET /teacher/records：服务端分页筛选（page、limit、studentCode、lessonId、status、q），只返回列表摘要。
- GET /teacher/records/:recordId：完整学习详情（初答、任务单、消息、版本、事件、context）。
- GET /teacher/records/:recordId/export：导出单条 JSON。
- GET /teacher/export：按筛选条件导出 JSON；`format=csv` 导出 CSV；超过5000条要求缩小筛选范围。

## 本机配置
教师账号与随机 SESSION_SECRET 由首次初始化脚本 `pnpm setup` 写入本机 `.env`。教师首次保存或移除 Key 前，系统兼容已有的 `DEEPSEEK_API_KEY` 环境变量。

## 运行地址
- Web 开发服务器：Vite 5173（端口被占用时自动顺延），代理 `/api` 到 8787。
- API：Express 8787。
- 生产构建后 Express 同时托管 `apps/web/dist`。
- `HOST=0.0.0.0` 可绑定局域网；生产环境需设置 APP_ORIGIN 和 HTTPS。
