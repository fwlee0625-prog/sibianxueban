# 数据库设计与迁移

## 1. 原则
SQLite；数据库访问封装在 Repository；所有结构变更使用有序 Migration；写操作使用事务；运行数据与源码分离。保留旧版聚合 JSON 语义，先建立可查询的结构化索引列，不为了范式化破坏历史数据。

## 2. 核心表
- learners：内部学习者主键、匿名编号、创建时间。
- visitor_sessions：访客会话 ID 哈希、owner、过期时间、创建时间。
- learner_bindings：viewer_owner、source_owner、student_code、learner_id、created_at；复合唯一约束。
- learning_records：id、owner_id、learner_id、student_code、lesson_id、status、payload_json、revision、created_at、updated_at；(owner_id,id) 唯一；按 student_code/lesson_id/status/updated_at 建索引。
- recovery_codes：id、learner_id、code_hash、expires_at、consumed_at、created_at；code_hash 唯一。
- chat_usage：scope_key、window_started_at、request_count。
- schema_migrations：migration_id、applied_at、checksum。

初期可以将 messages/events/revisions/context 放在 learning_records.payload_json 中，以保持旧数据兼容；后续只有在分页、分析或并发需要时才拆表。

## 3. 学习记录载荷
必须保留：
- id、studentCode、learnerId、lessonId、status
- fields、initialAttempt（text/kind/time/provenance）
- messages（id/role/content/source/time/replyTo/model/version）
- level
- events
- revisions（fields/status/reason/context/time）
- context（lessonId/recordId/summary/confirmedAt/sourceUpdatedAt）
- metadata（appVersion/promptVersion/policyVersion/model）
- createdAt、updatedAt、submittedAt

## 4. 迁移流程
1. 进入维护模式，停止写入。
2. 对 SQLite 执行一致性备份。
3. 检查旧表及 schema。
4. 创建新 schema。
5. 流式读取旧 learning_records，解析 payload。
6. 校验记录结构；无法解析的原始行进入 quarantine 表/备份，不可静默丢弃。
7. 迁移 learner_bindings、learner_recovery、chat_usage。
8. 保留 ID、时间戳和载荷字段原值。
9. 校验记录数量、学生数量、五课分布、submitted 数、消息数、事件数、版本数和 context 数。
10. 执行 PRAGMA integrity_check 与 foreign_key_check。
11. 生成迁移报告。
12. 失败时回滚并恢复备份。

迁移必须幂等；schema_migrations 记录版本和校验和；不允许启动时自动执行破坏性迁移。

## 5. 数据保护
备份文件采用时间戳命名；不覆盖唯一备份。恢复码迁移时只保留 hash、有效期和消费状态。Cookie/session secret 不迁移为客户端可读内容。任何字段映射不确定时保留原始 payload 并在报告中标记。
