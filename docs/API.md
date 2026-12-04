# API 契约（V2）

统一前缀 `/api`；JSON 请求与响应；错误结构：

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "请求内容不正确" } }
```

所有写接口校验请求来源（Origin）；学习者 API 使用 HttpOnly 访客 Cookie 和匿名学习编号组合授权；教师 API 强制 requireTeacher。AI Key 仅由服务端读取。

## 学生
- GET /status：建立/检查访客会话，返回 AI 是否配置及教师会话状态（不返回密钥）。
- GET /records?studentCode=：当前访客可访问的学习记录，可按学习编号过滤；返回 truncated 标记。
- POST /records：创建或取得指定学习编号的课时记录（studentCode、lessonId）。
- GET /records/:recordId?studentCode=：获取当前学习者记录。
- PUT /records/:recordId：自动保存任务单字段，乐观锁冲突返回 409。
- POST /records/:recordId/initial-attempt：确认独立初答，首次确认后不可覆盖。
- POST /records/:recordId/context：确认前课成果 ID，服务端校验同一学习者和较早课时，并生成内容快照。
- POST /records/:recordId/chat：发送 AI 消息或申请升/降提示；必须带稳定 messageId、studentCode 和阶段。
- POST /records/:recordId/submit：服务端校验初答、必填字段及第四课两种构想差异后提交。
- POST /records/:recordId/reopen：学生主动重新修改，保留已提交版本。
- POST /student/recovery/redeem：兑换一次性恢复码并绑定原学习者。
- POST /student/import：导入 JSON 任务副本；限制 8MB、最多500条，清空初答、事件、版本和前课快照。
- GET /student/export?studentCode=：导出当前学习者完整 JSON；`format=csv` 导出含初答、任务单、对话、版本、事件、上下文及元数据的 CSV。

## 教师
- POST /teacher/auth/login：教师账号密码登录，登录尝试限流。
- POST /teacher/auth/logout：退出教师会话。
- GET /teacher/me：检查教师会话。
- GET /teacher/records：服务端分页筛选（page、limit、studentCode、lessonId、status、q），只返回列表摘要。
- GET /teacher/records/:recordId：完整学习详情（初答、任务单、消息、版本、事件、context）。
- GET /teacher/records/:recordId/export：导出单条 JSON。
- POST /teacher/recovery-codes：为指定 learnerId/studentCode 生成30分钟有效的一次性恢复码。
- GET /teacher/export：按筛选条件导出 JSON；`format=csv` 导出 CSV；超过5000条要求缩小筛选范围。

## 本机配置
教师账号与随机 SESSION_SECRET 由首次初始化脚本 `pnpm setup` 写入本机 `.env`。DeepSeek Key 由服务端环境变量 `DEEPSEEK_API_KEY` 提供。当前不提供对学生局域网开放的在线密钥管理 API。

## 运行地址
- Web 开发服务器：Vite 5173，代理 `/api` 到 8787。
- API：Express 8787。
- 生产构建后 Express 同时托管 `apps/web/dist`。
- `HOST=0.0.0.0` 可绑定局域网；生产环境需设置 APP_ORIGIN 和 HTTPS。
