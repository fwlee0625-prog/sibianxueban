# 架构设计（V2）

## 1. 总体结构

```
Browser
  └─ React + TypeScript + Vite + Tailwind + shadcn/ui
       ├─ app（页面状态与组合）
       ├─ features/student
       ├─ features/teacher
       ├─ components/ui
       └─ lib/api + lessons
             │ HTTP JSON
             ▼
Node.js + Express + TypeScript
  ├─ routes（student / teacher / shared）
  ├─ services（learning / teacher / import / recovery）
  ├─ repositories（learning / teacher record）
  ├─ domain（records / lesson-rules / prompt）
  ├─ integrations（DeepSeek client）
  ├─ auth / errors
  └─ database（SQLite + migrations）
```

本文件描述当前 V2 已落地结构，不把尚未实现的目标目录当成现状。

## 2. 当前目录

```
new-app/
  scripts/
    setup.mjs
    migrate-legacy.mjs
  apps/
    web/
      src/
        app/
        components/ui/
        features/student/
        features/teacher/
        lib/
        styles/
    server/
      src/
        config/env.ts
        routes/
          index.ts
          student.ts
          teacher.ts
          shared.ts
        services/
          teacher-record-service.ts
        repositories/
          teacher-record-repository.ts
        integrations/
          deepseek-client.ts
        database/
          client.ts
          schema.ts
          migrations/
        auth.ts
        chat.ts
        errors.ts
        lesson-rules.ts
        prompt.ts
        records.ts
  package.json
  pnpm-workspace.yaml
```

## 3. 前端边界

- `app/App.tsx` 管理页面级状态、流程和 feature 组件组合，不直接访问数据库或拼接 SQL。
- `features/student` 管理学生首页与课程工作区。
- `features/teacher` 管理教师登录、列表、详情、版本对比和导出入口。
- 所有 HTTP 请求统一通过 `lib/api.ts`。
- 固定五课内容来自 `lib/lessons.ts`，不提供课程 CMS。
- 基础控件位于 `components/ui`，沿用 shadcn/ui 风格和 Radix primitives。
- 当前表单以受控 React 组件为主，尚未引入 React Hook Form。

## 4. 后端边界

### Routes
- `routes/index.ts` 组合学生和教师路由，并统一挂载 Origin 检查。
- `routes/student.ts` 处理学生会话、学习记录、初答、对话、提交、恢复、导入导出。
- `routes/teacher.ts` 处理教师登录、分页、详情、恢复码和导出。
- `routes/shared.ts` 统一请求体、记录编号、学习编号和 CSV 编码。

### Services / Repositories
- `services/learning-record-service.ts` 负责任务单保存、初答、前课成果快照、提交和重新修改等领域用例。
- `services/teacher-record-service.ts` 暴露教师记录查询用例。\n- `services/task-import-service.ts` 负责校验并创建 JSON 任务副本。\n- `services/learner-recovery-service.ts` 负责恢复码签发、哈希校验、一次性消费和设备绑定。
- `repositories/learning-record-repository.ts` 负责学习记录读取、创建、乐观锁更新和学习者访问范围 SQL。
- `repositories/teacher-record-repository.ts` 负责教师记录分页、摘要、详情 SQL 查询。
- `records.ts` 现在只保留领域类型和兼容导出，作为内部模块的门面。恢复码与任务副本导入分别位于独立 Service。

### Domain / Integrations
- `lesson-rules.ts` 是五课字段、编号和初答有效性规则。
- `prompt.ts` 负责教学角色、课程指导和阶段提示词。
- `chat.ts` 负责聊天幂等、提示等级、上下文校验、消息持久化和调用编排。
- `integrations/deepseek-client.ts` 只负责 DeepSeek HTTP 调用、超时和上游错误映射。
- `auth.ts` 管理访客与教师签名 Cookie、登录校验和 Origin 防护。
- `errors.ts` 统一 API 错误结构，避免向客户端泄露内部错误细节。

## 5. 数据边界

- SQLite 使用 better-sqlite3、WAL、busy_timeout 和外键检查。
- `database/client.ts` 负责连接与版本化 Migration。
- 学习记录以 JSON payload 保留初答、消息、版本、事件和前课快照；外层列用于身份、筛选、分页和乐观锁。
- 写操作通过 revision 乐观锁避免并发覆盖。
- 教师列表使用 JSON1 字段摘要查询，不加载整段对话和版本历史。
- 旧库迁移先创建一致性备份，保留原始 ID 和历史语义；无法解析的行进入 quarantine，并生成迁移报告。

## 6. 安全边界

- 学生数据以访客会话 owner 和学习编号范围共同授权；学习编号不是身份凭据。
- 教师 API 必须经过 `requireTeacher`。
- 教师密码采用 PBKDF2-SHA256；Cookie 使用 HMAC 签名和 HttpOnly。
- 恢复码只存哈希，30 分钟有效且一次性消费。
- 写接口校验 Origin；生产环境 Cookie 启用 Secure。
- AI Key 只从服务端环境变量读取。
- CSV 对公式前缀进行转义，防止表格软件执行用户输入。
- 未知服务错误只记录错误类型，不记录原始消息、密钥或请求正文。

## 7. 当前技术约束

- Node.js 22 LTS、pnpm 9。
- Web：React、TypeScript strict、Vite、Tailwind、shadcn/ui。
- Server：Express、TypeScript strict、better-sqlite3、Zod（环境配置校验）。
- AI：DeepSeek Chat Completions，非流式，45 秒超时。
- 当前 API 请求校验由路由边界显式校验；后续可以按需要引入 Zod request schemas。
- 不引入 RAG、Agent、向量数据库、CMS、Electron/Tauri 或多租户。

## 8. 下一步架构工作

1. 为关键 HTTP 路由补充权限、Origin、错误响应和导出集成测试。
2. 增加 API schema / shared contracts，减少前后端重复类型定义。
3. 继续检查 Service / Repository 边界，确保 Service 不直接访问数据库。
4. 补充本机启动、LAN 访问、备份恢复和真实旧库迁移验收。
