# 架构设计（V2）

## 1. 总体结构

```
Browser
  └─ React + TypeScript + Vite + Tailwind + shadcn/ui
       ├─ app（路由表、跨路由状态与 feature 组合）
       ├─ features/student
       ├─ features/teacher
       ├─ components/ui
       └─ lib/api + lessons
             │ HTTP JSON
             ▼
Node.js + Express + TypeScript
  ├─ routes（student / teacher / shared）
  ├─ services（learning / teacher / import / account）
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
  packages/api-contracts/
  scripts/
    setup.mjs
    migrate-legacy.mjs
  apps/
    web/
      src/
        app/
          App.tsx（Provider 装配与 RouterProvider）
          router.tsx
          route-table.tsx
          providers/
          routes/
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

### 路由

- `app/route-table.tsx` 是唯一的路由表，`app/router.tsx` 用 `createBrowserRouter` 装配，`app/App.tsx` 负责 Provider 装配。路由表单独成文件，便于在没有 DOM 的环境里校验 URL 约定。
- 浏览器端使用 `react-router-dom` 的 `BrowserRouter` 语义，URL 约定如下：

  | URL | 页面 | 说明 |
  | --- | --- | --- |
  | `/` | 学生首页 | 学习编号、进度、五课入口 |
  | `/lesson/:lessonId` | 课程工作区 | `lessonId` 取 1–5，非法值退回首页 |
  | `/teacher` | 教师端工作台 | 教师布局路由，左侧功能菜单 + 右侧内容区 |
  | `/teacher/accounts` | 学生账号审核 | 审核状态筛选、通过与驳回 |
  | `/teacher/records` | 学习记录列表 | 只读列表、筛选、分页、导出 |
  | `/teacher/records/:recordId` | 教师端记录详情 | 可直接分享的记录深链 |
  | 其他 | 404 兜底页 | 提供返回首页与教师管理的入口 |

- 教师端是带子路由的布局路由：`app/routes/teacher-layout-route.tsx` 渲染 `features/teacher/TeacherShell.tsx`（左侧功能菜单 + 右侧内容出口），菜单项与激活态由该路由按 URL 判定，feature 组件本身不读取 URL。
- 教师区域不再使用 `RootLayout` 的顶栏，品牌、教师账号与退出登录入口都在左侧菜单外壳中；学生端外壳只保留顶栏与内容区，顶栏仅含品牌与账号区（原「学习首页」导航胶囊与底部信息条已于 2026-12-04 移除）。

- `app/routes/` 下每个模块是一个路由页面，负责把 URL 参数、共享状态和 feature 组件接起来；feature 组件本身保持纯展示，不直接读取 URL。
- 服务端 `apps/server/src/app.ts` 在 `web/dist` 存在时用 `app.get("*")` 回落到 `index.html`，生产环境刷新深链不会 404；Vite 开发服务器同样启用 history 回落。

### 状态层

- `app/providers/` 存放跨路由共享的状态，Provider 放在 `RouterProvider` 之外，切换路由不会重置：
  - `notice-provider.tsx`：应用级消息提示，普通回执（info）5 秒后自动消失，出错提示（error）保留到用户手动关闭；同一时刻只显示一条。
  - `auth-provider.tsx`：登录态（当前账号、登录、注册、退出），进入系统时先确认账号，未登录一律跳转 `/login`。
  - `app-status-provider.tsx`：一次性读取 `/api/status`，提供 `aiConfigured`。
  - `student-session-provider.tsx`：学习编号（来自登录账号）、学习记录、课时进度与任务副本导入。
  - `teacher-session-provider.tsx`：筛选、分页、只读记录详情、版本对比、学生账号审核与密码重置；记录已加载的记录筛选签名与账号筛选值，教师端各模块按需取数，切换模块不会重复请求。
- 课时内的任务单、初答、AI 对话等状态属于单个路由，放在 `app/routes/lesson-route.tsx`，离开该路由即销毁。
- 消息提示渲染为右上角浮层 `components/ui/toast.tsx`，不占用页面布局高度，不会把主体内容整体下推。
- `app/App.tsx` 不再直接访问数据库或拼接 SQL，只负责装配 Provider 与路由。

### Feature 与基础层

- `features/student` 管理学生首页与课程工作区。课程工作区在桌面宽屏（≥1280px）下，学伴面板吸顶固定且高度不超过一屏（`100dvh - 5rem`），对话内容超出时只在面板内部滚动；工作区行高固定为 `100dvh + 6rem`，保证面板始终有吸顶余量，不会被内容撑开后失效。相关尺寸规则写在 `styles/globals.css` 的普通 CSS 中（工具类输出顺序晚于普通 CSS，写在工具类里的响应式尺寸无法覆盖），顶栏高度由 `--app-shell-header-h` 变量提供。
- `features/teacher` 管理教师端外壳与各功能页面：`TeacherShell.tsx`（左侧功能菜单外壳）、`TeacherPageHeader.tsx`（统一标题区）、`TeacherOverview.tsx`（工作台）、`TeacherAccountReview.tsx`（账号审核与密码重置）、`TeacherRecordList.tsx`（记录列表）、`TeacherRecordDetail.tsx`（记录详情与版本对比）。
- `app/routes/login-route.tsx` 提供登录页：上方切换学生/教师登录，学生标签下方进入注册页；注册成功跳回时自动回填账号密码并提示等待审核。
- `app/routes/register-route.tsx` 提供独立的学生注册页 `/register`：注册成功后提示等待教师审核，随后返回登录页。
- 所有 HTTP 请求统一通过 `lib/api.ts`。
- 固定五课内容来自 `lib/lessons.ts`，`parseLessonId` 负责把 URL 课时号解析成固定五课之一，不提供课程 CMS。
- 基础控件位于 `components/ui`，沿用 shadcn/ui 风格和 Radix primitives。学生端课时页的学伴对话区与任务单弹窗共用 `components/ui/scroll-area.tsx` 的 `ScrollArea`（统一细滚动条样式并 `forwardRef`，供对话区在新消息到达时滚到底）。
- 当前表单以受控 React 组件为主，尚未引入 React Hook Form。

## 4. 后端边界

### Routes
- `routes/index.ts` 组合登录、学生和教师路由，统一挂载 Origin 检查，并提供公开的 `/status`。
- `routes/auth.ts` 处理登录态查询、学生注册、登录和登出。
- `routes/student.ts` 处理学习记录、初答、对话、提交、导入导出，全部要求已登录学生账号。
- `routes/teacher.ts` 处理学生账号审核、密码重置、分页、详情和导出，全部要求已登录教师账号。
- `routes/shared.ts` 统一请求体、记录编号、学习编号和 CSV 编码。

### Services / Repositories
- `services/learning-record-service.ts` 负责任务单保存、初答、前课成果同步和快照、提交和重新修改等领域用例。被替换的前课快照随同步事件保留，已有历史版本继续保留当时的上下文。
- `services/teacher-record-service.ts` 暴露教师记录查询用例。
- `services/task-import-service.ts` 负责校验并创建 JSON 任务副本。
- `services/account-service.ts` 负责学生注册、登录校验、审核、教师账号初始化和教师重置学生密码（生成一次性初始密码，只落哈希）。
- `services/auth-rate-limit.ts` 负责登录与注册的按 IP 限流。
- `repositories/account-repository.ts` 负责账号表的读写与分页查询。
- `repositories/learning-record-repository.ts` 负责学习记录读取、创建、乐观锁更新和学习者访问范围 SQL。
- `repositories/teacher-record-repository.ts` 负责教师记录分页、摘要、详情 SQL 查询。
- `records.ts` 现在只保留领域类型和兼容导出，作为内部模块的门面。任务副本导入位于独立 Service。

### Domain / Integrations
- `lesson-rules.ts` 是五课字段、编号和初答有效性规则。
- `prompt.ts` 负责教学角色、课程指导和阶段提示词。
- `chat.ts` 负责聊天幂等、提示等级、上下文校验、消息持久化和调用编排。
- `integrations/deepseek-client.ts` 只负责 DeepSeek HTTP 调用、超时和上游错误映射。
- `auth.ts` 管理账号签名 Cookie、角色守卫（requireStudent / requireTeacher）、学生数据归属和 Origin 防护。
- `errors.ts` 统一 API 错误结构，避免向客户端泄露内部错误细节。

## 5. 数据边界

- SQLite 使用 better-sqlite3、WAL、busy_timeout 和外键检查。
- `database/client.ts` 负责连接与版本化 Migration。
- 学习记录以 JSON payload 保留初答、消息、版本、事件和前课快照；外层列用于身份、筛选、分页和乐观锁。
- 写操作通过 revision 乐观锁避免并发覆盖。
- 教师列表使用 JSON1 字段摘要查询，不加载整段对话和版本历史。
- 旧库迁移先创建一致性备份，保留原始 ID 和历史语义；无法解析的行进入 quarantine，并生成迁移报告。

## 6. 安全边界

- 进入系统必须登录；学生 API 必须经过 `requireStudent`，教师 API 必须经过 `requireTeacher`，角色不符返回 403。
- 学生数据以账号 owner（`account:<账号ID>`）和学习编号范围共同授权；请求中的学习编号只能是本账号编号或旧库迁移遗留的已绑定编号。
- 学生注册后为待审核状态，未通过审核的账号不能登录；账号状态每次请求都会重新校验。
- 教师密码采用 PBKDF2-SHA256；Cookie 使用 HMAC 签名和 HttpOnly。
- 教师重置学生密码时明文只在这一次响应中返回，服务端仅保存哈希并记录重置时间与操作人，明文不写日志。
- 写接口校验 Origin；生产环境 Cookie 启用 Secure。
- 教师通过受角色和 Origin 校验保护的接口管理 AI Key。服务端加密存入系统设置表，设置接口仅返回配置来源。首次管理前兼容已有环境密钥。
- CSV 对公式前缀进行转义，防止表格软件执行用户输入。
- 未知服务错误只记录错误类型，不记录原始消息、密钥或请求正文。

## 7. 当前技术约束

- Node.js 22 LTS、pnpm 9。
- Web：React、TypeScript strict、Vite、Tailwind、shadcn/ui、react-router-dom（浏览器端路由）。
- Server：Express、TypeScript strict、better-sqlite3、Zod（环境配置校验）。
- AI：DeepSeek Chat Completions，非流式，45 秒超时。
- 学习记录、教师分页和对话类型由 `packages/api-contracts` 共享。服务端 `schemas/requests.ts` 校验学习编号、对话和任务副本导入，业务规则仍由对应 Service 校验。
- 不引入 RAG、Agent、向量数据库、CMS、Electron/Tauri 或多租户。

## 8. 验收

`createApp` 供正式入口和 HTTP 集成测试共用。AI 测试替换模型上游，测试仍通过 Express 和 SQLite 执行。浏览器、旧库副本和部署验收范围见 [V2 重构进度](REFACTOR_STATUS.md)。
