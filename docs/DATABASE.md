# 数据库设计与迁移

## 1. 原则
SQLite；数据访问封装在 Repository/领域服务；结构变更使用版本化 Migration；写操作使用事务和乐观锁；运行数据与源码分离。记录主体保留兼容 JSON 载荷，外层索引列负责分页、过滤和访问范围。

## 2. V2 表结构
- `schema_migrations`：migration_id、checksum、applied_at。
- `learning_records`：owner_id、id、student_code、lesson_id、status、payload_json、revision、created_at、updated_at；主键 (owner_id,id)。
- `learner_bindings`：viewer_owner、student_code、source_owner、updated_at；旧版恢复码兑换留下的学习者关联。账号制下不再产生新绑定，读取逻辑保留以兼容旧库迁移数据。
- `recovery_codes`：code_hash、source_owner、student_code、expires_at、used_by、created_at；恢复码已下线，表与历史行保留不删，不再签发也不再兑换。
- `chat_usage`：owner_id、window_type、window_start、count；保存 AI 互动及登录/注册限流计数。
- `accounts`：id、username（唯一）、display_name、role（student/teacher）、status（pending/approved/rejected）、password_hash、password_salt、student_code（唯一，学生账号的学习编号）、created_at、updated_at、reviewed_at、reviewed_by、reject_reason、password_updated_at、password_reset_by。
- `system_settings`：name（主键）、encrypted_value。DeepSeek Key 使用 AES-256-GCM 加密，密钥由 `SESSION_SECRET` 派生。配置项不存在时兼容环境变量，空值表示教师已移除密钥。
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
6. 在事务中迁移学习记录、学习者绑定、恢复码哈希及限流计数；恢复码哈希仅作历史留存，新版不再签发或兑换。
7. 保留旧记录 ID、owner、学习编号（包括旧版小写或中文编号）、课时、payload、初答来源、消息、事件、版本和 context；仅补齐运行所需的缺省容器字段。
8. 新建学习编号统一使用2–20位大写字母、数字、下划线或连字符；迁移来的旧编号保持原样，仅当该编号已有历史记录时允许继续访问和创建后续课时，不允许将旧格式用于新学习者。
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
- 密码使用 PBKDF2-SHA256；会话 Cookie 使用 HMAC 签名。
- 教师重置密码后只写哈希与盐，明文仅在接口响应中出现一次，不入库、不写日志；重置时间与操作人写入 `password_updated_at` / `password_reset_by`。
- API Key、密码明文不得写入数据库日志或应用日志。
- 记录达到消息/事件/版本/载荷上限时显式报错，不静默截断历史。

## 6. 账号与登录
- 学生注册时直接以 `approved` 状态创建账号，并建立登录会话。数据库结构保持兼容。历史已启用账号可继续登录，历史未启用账号与审核字段原样保留。
- 学生使用座位号注册（如 `07`），系统用账号作为显示名、用账号大写作为唯一的学习编号，并保留前导零。
- 学习记录归属改为账号维度：`owner_id = account:<账号ID>`，换设备用同一账号登录即可读到自己的记录；旧库迁移来的匿名记录保留 `visitor:` 归属，只能由教师在后台查看或另行迁移。
- 教师可在后台重置学生密码：服务端生成一次性初始密码，只保存 PBKDF2 哈希，并写入 `password_updated_at` 与 `password_reset_by` 供追溯。
- `.env` 中配置的教师账号在服务启动时同步为 `accounts` 表中已启用的教师账号，密码使用 PBKDF2-SHA256（210000 次迭代）。
- 会话 Cookie 为 HttpOnly、SameSite=Lax 的 HMAC 签名令牌，账号状态每次请求都会重新校验，未启用账号无法建立或使用会话。

## 7. 已有 V2 数据库升级

`0005_system_settings` 仅新增系统设置表。更换 `SESSION_SECRET` 后，教师需要重新保存 DeepSeek Key。

`0004_password_reset_audit` 给 `accounts` 增加 `password_updated_at` 与 `password_reset_by` 两列，不修改任何既有学习记录或账号数据；`0003_accounts` 新增账号表，不修改任何既有学习记录；`0002_sync_record_status` 在服务首次启动时校正学习记录的索引状态，数据来源是任务单 JSON 中已有的提交状态。迁移只修改状态列，保留历史内容、修订号和时间。部署前停止写入并创建 SQLite 一致性备份。需要回滚时，停止新版服务，保留当前数据库以便核对升级后的写入，再用备份启动原版本。旧版本使用 `DEEPSEEK_API_KEY` 读取服务端配置。

## 8. 五课调整为四课

- 保留现有表结构、课时编号和全部历史行。课程 1–3 继续使用原编号。新第 4 课沿用编号 4 和原来的字段键，新增 `feedback`、`improvements`、`finalPoster`、`unitReflection`，用于记录初稿检查、两处修改、终稿和单元反思。
- 已提交的旧第 4 课仍保留提交状态与版本。学生可主动重新修改，在下一次提交前按新任务单补齐。原草稿可直接续写。升级时不把旧第 5 课的字段合并到第 4 课。
- 旧第 5 课仍可由学生本人回看和导出，教师可筛选、查看详情及导出。第 5 课的 JSON 任务副本仍可导入为历史记录。编号 5 不再用于新开课、对话、提交或进度计算。
- 上线无需执行数据迁移或重写 payload。部署前做 SQLite 一致性备份，核对 4、5 课的记录数，并抽样检查旧第 4 课的提交版本与旧第 5 课的初答、对话和前课快照。回滚时先保全当前数据库，再切换应用版本。旧应用可读取旧字段，但只有新版展示新增字段，需保留升级期间产生的数据。
