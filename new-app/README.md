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
`pnpm setup` 创建随机 `SESSION_SECRET` 和教师账号密码哈希，生成 `.env`（权限 600）。AI Key 可以之后配置。

## 生产构建
```bash
pnpm typecheck
pnpm test
pnpm build
pnpm start
```
构建后 Express 会在存在 `apps/web/dist` 时托管前端静态资源。默认 API 端口 8787；设置 `HOST=0.0.0.0` 可供局域网访问，生产环境需配置正确的 `APP_ORIGIN` 与 HTTPS 反向代理。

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
- 学生端：固定五课、匿名学习编号、独立初答、任务单自动保存、提交/重新修改、历史快照、前课成果确认、JSON 导入导出。
- AI：DeepSeek 服务端代理、四级提示、阶段化提示词、幂等消息 ID、错误后保留学生消息、对话限流。
- 教师端：密码哈希登录、HttpOnly 签名会话、登录限流、服务端分页筛选、只读详情、恢复码和导出。
- 数据：SQLite Repository、乐观锁、版本化 schema、旧库备份/迁移/隔离报告。

当前代码已通过 GitHub Actions 的 TypeScript 检查、23 项测试和生产构建。真实旧库迁移、本机浏览器验收和生产切换仍需单独完成。
