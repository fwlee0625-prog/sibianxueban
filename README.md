# 思辨学伴（Sibianxueban）

本仓库正在进行 V2 工程重构。旧版完整归档在 `legacy/`，新版独立实现放在 `new-app/`，业务基线与工程约束见 `docs/` 和 `AGENTS.md`。

## 目录
- `legacy/`：原始 Node.js 项目完整快照，只读归档，包含旧版学生端、教师端、服务端、课程提示词、脚本及原依赖清单。
- `new-app/`：V2 新工程，React + TypeScript + Vite + shadcn/ui；Node.js + TypeScript + Express；SQLite。
- `docs/`：产品需求、架构、数据库和 API 契约。
- `AGENTS.md`：AI/开发协作规则、产品边界、迁移与验收要求。

## 启动 V2
需要 Node.js 20+ 与 pnpm 9+：

```bash
cd new-app
pnpm setup
pnpm install
pnpm dev
```

首次执行 `pnpm setup` 会生成本机 `.env`、随机会话密钥及教师账号密码哈希。请妥善保管教师密码。需要启用 AI 学伴时，用教师账号登录，进入「系统设置」保存 DeepSeek API Key。

Web 默认运行于 `http://localhost:5173`，API 默认运行于 `http://127.0.0.1:8787`。后端状态检查：`/api/status`。

## 旧数据迁移
旧数据库默认位于仓库根目录 `data/sibian.sqlite`。在 V2 初始化并安装依赖后运行：

```bash
cd new-app
pnpm migrate:legacy -- --source ../data/sibian.sqlite
```

迁移工具会先创建一致性备份；新库已有学习记录时拒绝合并；无法解析的旧记录进入隔离表并在报告中列出，不会静默丢弃。迁移报告写入新数据库旁的 `.migration-report.json`。

## 开发原则
- 以 `docs/PRD.md` 为产品验收基线，不擅自扩展成通用课程平台。
- 所有新版代码只放 `new-app/`。
- UI 组件库统一使用 shadcn/ui。
- 学生主页的设计稿、视觉参数和交互说明见 [学生主页设计规范](docs/design/student-home.md)。
- 迁移旧数据前必须备份，并保留初答来源、对话、事件、版本、上下文和学习者绑定语义。
- 旧版目录只读；不得直接在归档目录中继续开发。

## 当前状态
V2 已通过本机 lint、类型检查、测试和生产构建。Chrome 已验证五课流程、教师工作台、账号审核与密码重置，以及使用模拟上游的多轮对话。仓库中的旧库副本已完成迁移与备份恢复演练。发布前仍需真实 DeepSeek、课堂设备和生产切换验收。详见 [V2 重构进度](docs/REFACTOR_STATUS.md)。
