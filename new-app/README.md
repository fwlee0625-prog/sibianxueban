# 思辨学伴 V2

## 技术栈
- Web：React 18 + TypeScript strict + Vite + Tailwind CSS + shadcn/ui + lucide-react
- API：Node.js 20+ + TypeScript + Express
- Storage：better-sqlite3 + SQLite WAL + 版本化 Migration
- AI：服务端 DeepSeek Chat Completions（OpenAI 兼容消息结构）

## 首次初始化
```bash
pnpm setup
pnpm install
pnpm dev
```
`pnpm setup` 创建随机 `SESSION_SECRET` 和教师账号密码哈希，生成 `.env`（权限 600）。

教师登录后可以在「系统设置」保存、更换或移除 DeepSeek API Key。变更对新的 AI 请求即时生效，已打开的学生页面刷新后会更新配置状态。已有 `DEEPSEEK_API_KEY` 环境配置会继续使用，直到教师保存或移除密钥。`DEEPSEEK_MODEL` 仍由服务端环境配置。

## 登录与账号
- 进入系统必须登录，登录页上方切换「学生登录 / 教师登录」。
- 学生可在登录页点击「还没有账号？注册」进入独立注册页 `/register`；注册后状态为待审核，页面提示等待审核并自动跳回登录页（账号密码已填好），需要教师在后台「学生账号审核」通过后才能登录。
- 学生账号的学习编号由登录账号大写生成（如 `zhangsan` → `ZHANGSAN`）。
- 教师账号沿用 `pnpm setup` 设置的账号密码，服务启动时自动同步为已通过审核的教师账号。

## 生产构建
```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm start
```
构建后 Express 会在存在 `apps/web/dist` 时托管前端静态资源。默认 API 端口 8787；设置 `HOST=0.0.0.0` 可供局域网访问，生产环境需配置正确的 `APP_ORIGIN` 与 HTTPS 反向代理。

前端使用浏览器路由，地址形如 `/login`、`/`、`/lesson/3`、`/teacher`、`/teacher/records/<记录号>`；未登录访问任何页面都会跳转到 `/login`。Express 对非 API 路径回落到 `index.html`，因此刷新或直接分享这些地址都能正常打开。

## 旧 SQLite 迁移
```bash
pnpm migrate:legacy -- --source ../data/sibian.sqlite
```
可使用 `--target ./data/sibianxueban.sqlite` 覆盖默认目标。脚本创建旧库一致性备份；目标库已有记录时会拒绝合并；无法解析的行保存在 `migration_quarantine` 并写入迁移报告。

## UI 组件
使用 shadcn/ui 风格组件，配置在 `apps/web/components.json`。新增组件优先通过 shadcn CLI：
```bash
pnpm dlx shadcn@latest add dialog tabs table select dropdown-menu
```

## 当前模块
- 学生端：账号登录与学习编号绑定、固定五课、独立初答、任务单自动保存、提交/重新修改、历史快照、前课成果确认、JSON 导入导出。
- AI：DeepSeek 服务端代理、四级提示、阶段化提示词、幂等消息 ID、错误后保留学生消息、对话限流。
- 教师端：密码哈希登录、HttpOnly 签名会话、登录限流、学生账号审核、重置学生密码、服务端分页筛选、只读详情和导出。
- 数据：SQLite Repository、乐观锁、版本化 schema、旧库备份/迁移/隔离报告。

本机检查和剩余发布事项见 [V2 重构进度](../docs/REFACTOR_STATUS.md)。升级已有 V2 实例前，请按 [数据库设计与迁移](../docs/DATABASE.md) 备份现有数据库。
