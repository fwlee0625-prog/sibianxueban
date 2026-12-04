# API 契约（V1）

统一前缀 /api；JSON；错误结构见 ARCHITECTURE.md。所有写接口校验 Content-Type、body size、Origin 和会话权限。

## 学生
- GET /status：服务状态、访客会话状态、AI 是否配置（不返回密钥）。
- POST /student/session：创建/恢复访客会话。
- GET /student/profile：当前匿名编号及绑定状态。
- PUT /student/profile：设置/切换学习编号，服务端验证。
- GET /student/records：当前学习者记录，支持课时过滤。
- POST /student/records：创建学习记录。
- GET /student/records/:recordId：获取单条记录。
- PUT /student/records/:recordId：乐观锁更新草稿/任务单。
- POST /student/records/:recordId/initial-attempt：确认独立初答。
- POST /student/records/:recordId/chat：发送 AI 消息，要求 idempotency key。
- POST /student/records/:recordId/chat/:messageId/retry：重试未完成请求。
- POST /student/records/:recordId/scaffold/increase：申请提高提示等级。
- POST /student/records/:recordId/scaffold/fade：申请降低提示等级。
- PUT /student/records/:recordId/context：确认前课成果快照。
- POST /student/records/:recordId/revisions：保存显式版本。
- POST /student/records/:recordId/submit：服务端完整校验并提交。
- POST /student/records/:recordId/reopen：重新修改。
- POST /student/recovery/redeem：兑换恢复码。
- POST /student/import：导入任务副本。
- GET /student/export：导出当前学习者数据。

## 教师
- POST /teacher/auth/login：登录。
- POST /teacher/auth/logout：退出。
- GET /teacher/me：会话状态。
- GET /teacher/records：筛选、排序、分页（cursor/limit）。
- GET /teacher/records/:recordId：学习详情。
- GET /teacher/records/:recordId/export：导出单条 JSON。
- POST /teacher/recovery-codes：生成指定学习者恢复码。
- GET /teacher/export：按当前筛选导出 CSV/JSON。

教师接口统一 requireTeacher；记录详情访问需要教师授权范围。

## 配置（本机管理）
- GET /admin/setup/status：是否完成首次设置。
- POST /admin/setup：首次配置教师凭据、AI Key 和模型。
- PUT /admin/config/ai：更新 AI 配置（本机管理权限）。
配置 API 仅绑定本机或由本机管理凭据保护，不对学生局域网开放。

## 兼容说明
重构内部可以调整路由，但旧版业务语义不得丢失。若最终接口与本契约有差异，更新本文档并保留兼容映射。
