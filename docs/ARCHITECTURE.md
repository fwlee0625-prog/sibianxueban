# 架构设计

## 1. 总体结构
```
Browser
  └─ React + TypeScript + Vite + shadcn/ui
       ├─ features/student
       ├─ features/teacher
       ├─ features/learning
       ├─ components/ui (shadcn)
       └─ lib/api + schemas + shared types
             │ HTTP JSON
             ▼
Node.js + Express + TypeScript
  ├─ routes
  ├─ controllers
  ├─ middleware (session/auth/validation/error)
  ├─ services (learning/chat/teacher/recovery/export)
  ├─ policies (lesson rules/scaffold/context)
  ├─ repositories
  ├─ database (SQLite + migrations)
  └─ integrations (DeepSeek)
```

## 2. 目录
```
new-app/
  package.json
  pnpm-workspace.yaml
  apps/
    web/
      src/
        app/
        components/ui/
        features/student/
        features/teacher/
        features/learning/
        lib/
        styles/
    server/
      src/
        config/
        routes/
        controllers/
        middleware/
        services/
        policies/
        repositories/
        database/migrations/
        integrations/
        types/
  packages/
    contracts/src/
  docs/
  .env.example
```

## 3. 前端边界
React 页面只组合 feature 组件；API 调用统一经 lib/api；表单使用 React Hook Form + Zod；基础 UI 使用 shadcn/ui，样式由 Tailwind CSS 管理。课程配置为固定 TypeScript 常量。业务规则不得藏在展示组件中。

## 4. 后端边界
- Route：HTTP 路由声明。
- Controller：解析请求、调用服务、映射响应。
- Middleware：会话、教师权限、请求校验、限流、错误处理。
- Service：编排用例和事务边界。
- Policy：五课字段规则、初答有效性、提示等级、前课衔接、提交规则。
- Repository：SQLite 查询和持久化。
- Integration：DeepSeek 外部调用。
数据库 SQL 不得出现在 Controller/Route。

## 5. 安全边界
访客会话与教师会话分离。所有学习记录访问由服务端基于 owner/session 和 learner binding 授权。教师接口必须 requireTeacher。AI Key 仅服务端读取。Cookie 写操作使用 Origin/CSRF 防护。恢复码只保存哈希并原子消费。

## 6. 并发与幂等
记录更新使用 revision/version 或 updatedAt 乐观锁；聊天请求使用 idempotency key；消息 ID 不可变；提交操作事务化；恢复码消费使用单条条件更新，保证一次性。

## 7. 错误结构
统一返回：
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "请求内容不正确", "details": [] } }
```
不得向客户端返回堆栈、SQL、密钥或内部环境信息。

## 8. 运行模式
同一 Express 服务托管 API 和 Vite build 产物。开发时 Vite dev server 代理 /api。SQLite 文件和备份放在运行数据目录，不放在源码目录。支持 localhost 与 LAN bind 配置。

## 9. 决策
采用 pnpm workspace；shadcn/ui；Zod 作为前后端边界校验；Drizzle ORM 或轻量 SQL Repository 二选一，优先 SQLite migration 可控、查询透明的实现；不引入不必要的微服务、队列或向量库。
