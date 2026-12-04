# 数据库设计与迁移

## 1. 原则
SQLite；数据访问封装在 Repository/领域服务；结构变更使用版本化 Migration；写操作使用事务和乐观锁；运行数据与源码分离。记录主体保留兼容 JSON 载荷，外层索引列负责分页、过滤和访问范围。

## 2. V2 表结构
- `schema_migrations`：migration_id、checksum、applied_at。
- `learning_records`：owner_id、id、student_code、lesson_id、status、payload_json、revision、created_at、updated_at；主键 (owner_id,id)。
- `learner_bindings`：viewer_owner、student_code、source_owner、updated_at；用于恢复码兑换后关联原学习者。
- `recovery_codes`：code_hash、source_owner、student_code、expires_at、used_by、created_at；仅保存恢复码哈希。
- `chat_usage`：owner_id、window_type、window_start、count；保存 AI 互动及教师登录限流计数。
- 迁移工具额外创建 `migration_quarantine` 与 `legacy_migration_runs`，保存无法解析的原始行及迁移审计。

## 3. 学习记录载荷
保留旧版 JSON 中的全部原字段；重点包括：
- id、studentCode、learnerId、lessonId、status、fields
- initialAttempt（text/kind/time/provenance）
- messages（id/role/content/source/time/replyTo/model/version）
- level、events、revisions、context
- metadata（appVersion/promptVersion/policyVersion/model）
- createdAt、updatedAt、submittedAt

消息、事件、版本和上下文不因重新修改而覆盖。导入任务副本会生成新 ID，清空初答、事件、版本及前课快照；导入消息统一标记为 imported，不冒充当前设备的独立初答或新 AI 对话。

## 4. 旧库迁移
旧版 SQLite 默认位置是仓库根目录 `data/sibian.sqlite`，核心表：
- learning_records(owner_id,id,student_code,lesson_id,payload,updated_at)
- learner_bindings(viewer_owner,student_code,source_owner,updated_at)
- learner_recovery(code_hash,source_owner,student_code,expires_at,used_by,created_at)
- chat_usage(owner_id,window_type,window_start,count)

执行步骤：
1. 在旧项目停止写入，保留旧库原件。
2. 在 `new-app` 执行 `pnpm setup` 和 `pnpm install`。
3. 运行 `pnpm migrate:legacy -- --source ../data/sibian.sqlite`。
4. 工具先通过 SQLite backup 创建一致性备份，再检查旧表字段。
5. 目标库必须没有学习记录；脚本拒绝自动合并或覆盖已有记录。
6. 在事务中迁移学习记录、学习者绑定、恢复码哈希及限流计数。
7. 保留旧记录 ID、owner、学习编号（包括旧版小写或中文编号）、课时、payload、初答来源、消息、事件、版本和 context；仅补齐运行所需的缺省容器字段。\n8. 新建学习编号统一使用2–20位大写字母、数字、下划线或连字符；迁移来的旧编号保持原样，仅当该编号已有历史记录时允许继续访问和创建后续课时，不允许将旧格式用于新学习者。
9. 无法解析或身份字段不一致的行保存到 `migration_quarantine`，原始 payload 不丢弃。
10. 运行 PRAGMA integrity_check 与 foreign_key_check，并生成 `<目标数据库>.migration-report.json`。
11. 检查 imported/quarantined 数量及抽样内容后，再启用新版服务。

迁移命令示例：
```bash
cd new-app
pnpm migrate:legacy -- --source ../data/sibian.sqlite
# 可选：--target ./data/sibianxueban.sqlite
```

迁移脚本通过源数据库 SHA-256 指纹防止重复导入。目标库有记录时必须由管理员先备份并明确处理，不提供静默合并选项。迁移失败应保留旧库和生成的备份，修复原因后使用干净目标库重试。

## 5. 运行期数据保护
- SQLite WAL、busy_timeout、foreign_keys。
- 写操作按 revision 乐观锁更新，冲突返回 409，不覆盖并发修改。
- 恢复码 30 分钟有效、一次性消费，消费与 learner_bindings 写入在同一事务。
- 恢复码只存 SHA-256 哈希；教师密码使用 PBKDF2-SHA256；会话 Cookie 使用 HMAC 签名。
- API Key、密码、恢复码明文不得写入数据库日志或应用日志。
- 记录达到消息/事件/版本/载荷上限时显式报错，不静默截断历史。
