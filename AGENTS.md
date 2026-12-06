# AGENTS.md — 思辨学伴重构协作规范

## 产品边界（最高优先级）
- 本项目是七年级《互联网信息检索》固定五课时 AI 学习辅助应用，不是通用课程平台。
- 固定五课时：信息检索的模型、搜索引擎与在线数据库、信息检索的方法、利用检索素材制作海报、单元综合实践。
- 学生端、教师端、AI 学伴、学习任务单、初答、分层提示、前课成果衔接、历史版本、导入导出均属于既有核心能力。换设备恢复码已在账号制下下线，改为教师重置学生密码，数据表与历史行保留不删。
- 不得擅自新增课程 CMS、多学科、多租户、自动评分、RAG、Agent、在线搜索或海报自动生成。
- 重构优先保持现有业务行为与数据语义；任何不兼容变更必须先更新 docs 并给出迁移策略。

## 目录约定
- `legacy/`：旧版项目归档，只读，不在此继续开发。
- `docs/`：PRD、架构、数据库、接口、迁移和验收文档。
- `new-app/`：全新重构实现，所有新代码只放这里。
- 根目录只保留仓库级说明、AGENTS.md、旧版归档目录、新版目录和必要的项目入口说明。

## 技术栈约定
- 前端：React + TypeScript + Vite。
- UI：**shadcn/ui**（Radix UI primitives + Tailwind CSS），图标优先 lucide-react。
- 后端：Node.js + TypeScript + Express。
- 数据库：SQLite；通过 Repository 隔离数据库访问，必须有版本化 Migration。
- AI：服务端封装 DeepSeek 调用；密钥只能存在服务端配置中。
- 不引入 Electron/Tauri，不引入向量数据库，不引入不必要的框架。

## 工程规范
- TypeScript strict；禁止用 any 逃避类型设计，边界层未知数据用 unknown 并校验。
- 前端按 features、components、lib 分层；页面组件不得直接访问数据库或拼接 AI 提示词。
- 后端按 routes/controllers/services/repositories/schemas 分层；路由只负责协议编排。
- 所有外部输入必须服务端校验；学生数据必须按访客会话及学习者范围授权。
- 所有写操作考虑重复提交、并发更新和幂等性。
- 统一错误响应、日志、环境配置和 API 类型契约。
- 不得把 API Key、密码明文或敏感会话数据写入日志。
- 历史初答、对话、事件、版本和前课快照不得静默删除或伪造。
- 组件优先使用 shadcn/ui 已有组件；避免重复造 Button、Dialog、Input、Select、Tabs、Table 等基础组件。
- 页面视觉保持清晰、克制、适合课堂使用；不要自行引入重度动效或改变教学信息层级。
- 开发学生端、教师端或账号页面时，参考 [设计规范与学生主页设计稿](docs/design/student-home.md)，优先复用全站主题和共享组件。

## 数据迁移
- 迁移前必须备份原 SQLite。
- 保留旧记录 ID、学生编号、初答 provenance、消息来源、revisions、events、context、learner_bindings 和恢复凭据语义。
- 导入任务副本与完整恢复是两种不同流程，不能混淆。
- 迁移必须有数量核对、关键字段抽样核对和失败回滚方案。

## 开发与验收
- 先按 docs/ARCHITECTURE.md、docs/DATABASE.md、docs/API.md 实现。
- 每个功能至少覆盖关键业务单测；权限、提交校验、密码重置和迁移必须有集成测试。
- 完成后运行 lint、typecheck、test、build；不得声称未实际运行的检查已通过。
- 用户会在本地做最终验证；交付时列出启动命令、环境变量、测试结果和未完成事项。
- 本次按完整交付目标连续实现，不要每完成一个阶段就停下来等待确认；遇到缺失的必要凭据（如 API Key）时提供明确配置占位，不阻断非 AI 功能开发。
