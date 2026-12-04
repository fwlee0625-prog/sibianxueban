# V2 重构进度

当前开发分支：`refactor/shadcn-v2`

## 已完成

- 新版工程独立放在 `new-app/`，旧版完整保留在 `legacy/`。
- 学生端和教师端 React 页面拆分为 feature 组件，`App.tsx` 负责状态和流程组合。
- Express 路由拆分为 student、teacher、shared 和统一入口。
- 教师列表、摘要、详情 SQL 拆入 Repository，并通过 Service 暴露。
- 任务副本导入、学习者恢复码拆为独立 Service。
- DeepSeek HTTP 请求拆入 Integration，聊天编排留在 chat service。
- 教师列表摘要使用 SQLite JSON1 直接读取必要字段，避免加载完整对话和版本内容。
- 学生支持完整 JSON / CSV 导出，教师支持筛选 JSON / CSV 导出。
- CSV 对公式前缀做安全转义。
- 旧 SQLite 迁移包含一致性备份、目标库备份、源指纹防重复、坏数据隔离、完整性检查和迁移报告。
- 数据库、备份、迁移报告使用私有文件权限。
- 保留旧版小写/中文学习编号的历史访问；新建学习者仍必须使用新编号格式。
- 增加初答门槛、提交校验、恢复码、权限隔离、任务副本幂等、DeepSeek 错误映射和迁移行为测试。

## CI 验证

最近一次完整 CI 验证对应代码提交：`e025811c441b335b5301815cc6ae578b37c54a0e`

- Node.js 22
- TypeScript：通过
- Vitest：通过，6 个测试文件、23 个测试
- Web / Server production build：通过

后续仅修改文档时没有重新触发代码 CI；任何新的代码修改都应重新验证。

## 仍需完成

1. 将 `records.ts` 中学生学习记录的 SQL 和业务规则继续拆为 Repository 与 Service。目前教师查询、恢复码、任务导入和 DeepSeek 已拆分，学生核心记录模块仍较集中。
2. 增加真实 HTTP 层测试，覆盖 Cookie、Origin、学生/教师权限、分页筛选、CSV/JSON 响应和错误状态码。
3. 建立前后端共享 API contracts / request schemas，减少重复类型和手工校验。
4. 本机执行完整启动与浏览器验收：新学生首次使用、五课流程、AI 多轮、打断/失败重试、教师只读查看、版本对比、恢复码、导入导出。
5. 使用真实旧库副本执行迁移，抽样核对记录、绑定、恢复码和历史消息；确认备份可恢复后再切换生产数据。
6. 验证局域网访问、HTTPS、反向代理和生产 Cookie 配置。

## 发布判断

当前状态是“代码结构和 CI 基线已建立”，不是“已完成生产切换”。没有在真实旧数据库副本上完成迁移验收前，不应覆盖或删除旧库。
