# V2 重构进度

## 2026-12-05 增加浏览器标签页图标（favicon）

- 新增站点图标，浏览器标签页不再显示默认的地球图标：图标与页面内 `BrandMark` 同款——深色圆角方块（`#212731`，即 `--foreground` 配色）+ 白色书本（lucide-react `BookOpen` 图形）。
- 改动范围：`apps/web/index.html` 增加 `link rel="icon"`（SVG + 32px PNG）与 `apple-touch-icon`；`apps/web/src/public/` 新增 `favicon.svg`、`favicon-32.png`、`favicon-180.png`（位图由同一份 SVG 用无头 Chrome 渲染，保证与 SVG 完全一致）。
- 数据与接口未变动：无数据库迁移、无 API 契约变更。

## 2026-12-05 修复学伴面板吸顶失效：改为「面板不超一屏 + 工作区预留吸顶余量」

- 上一版把矮视口下的对话区加高到 540px 后，学伴面板比工作区预留的高度更高，栅格行被面板内容撑开，吸顶元素没有可移动的余量，滚动时右侧面板跟着滚走（左侧任务栏仍正常），出现「右边固定又失效」。
- 改为桌面宽屏统一一套规则：工作区行高固定为 `100dvh + 6rem`（始终比面板高出一截，保证吸顶余量），学伴面板 `position: sticky; top: 1.5rem` 且高度不超过 `100dvh - 5rem`（整块面板始终在一屏内），对话区填满面板剩余空间并在面板内部滚动。这样面板高度与内容多少解耦：无论对话多长、视口多高，吸顶都有效，输入区与页脚也不会被挤出屏幕。
- 同时取消原来按视口高度分的「一屏铺满 / 矮屏回退」两套规则：页面保持可滚动，顶栏与课页头部滚走后，学伴面板与左侧任务栏一起停在视口内，两侧表现一致。
- 改动范围：`apps/web/src/styles/globals.css`（课时页尺寸规则重写）。`LessonWorkspace.tsx` 与 `LessonCompanion.tsx` 的类名与结构不变。
- 数据与接口未变动：无数据库迁移、无 API 契约变更。

## 2026-12-05 学伴对话区改用统一滚动组件并加高

- 学伴对话区的滚动改用项目自有的 `components/ui/scroll-area.tsx`（`ScrollArea`，`ui-scroll-area` 样式：细滚动条、悬停加深、`overscroll-behavior-y: contain` 防止滚到底带动外层页面），与任务单弹窗的滚动区保持一致；原先对话区用的 `chat-scroll` 类名在全项目没有对应样式，已移除。
- `ScrollArea` 改为 `forwardRef`（与 `Card` 写法一致），对话区才能拿到 ref 在新消息到达时自动滚到底。
- 高度调整：窄屏对话区由 440px 提高到 520px；宽屏矮视口（≤860px 高）回退布局的对话区先提到 440px，再按反馈加高到 540px；同时把回退布局里工作区的最小高度从 `+6rem` 提到 `+16rem`，保证学伴面板在页面滚动时仍有吸顶余量。宽屏正常布局仍是一屏铺满、对话区自适应剩余空间。
- 改动范围：`apps/web/src/components/ui/scroll-area.tsx`、`apps/web/src/features/student/LessonCompanion.tsx`、`apps/web/src/styles/globals.css`。
- 数据与接口未变动：无数据库迁移、无 API 契约变更。

## 2026-12-05 课时页改为整屏工作区：学伴面板固定、对话内容内部滚动

- 按用户反馈，课时页右侧「思辨学伴」面板改为像左侧任务栏一样固定：宽屏下整页固定为一屏高度（`100dvh - 顶栏高度`），学伴面板填满剩余空间，面板头部与输入区始终可见，消息过多时只在对话区内部滚动；左侧任务栏原有的吸顶行为保持不变。
- 视口过矮（≤860px 高，如 720p 投影仪）时自动回到常规滚动布局：对话区保持 320px 可读高度，学伴面板随页面滚动吸顶（`position: sticky; top: 1.5rem`），与左侧任务栏表现一致。
- 改动范围：`apps/web/src/features/student/LessonWorkspace.tsx`（课时页主容器、工作区栅格与右侧列的类名改为 `lesson-viewport` / `lesson-grid` / `lesson-panel-cell`）、`apps/web/src/features/student/LessonCompanion.tsx`（学伴卡片与对话区改用 `lesson-panel` / `lesson-chat` 类名，标题、提示条、输入区、页脚加 `shrink-0`）、`apps/web/src/styles/globals.css`（新增课时页尺寸规则与 `--app-shell-header-h` 顶栏高度变量）、`apps/web/src/app/routes/root-layout.tsx`（学生端外壳改为纵向 flex，Outlet 包一层可伸缩容器）、`apps/web/src/features/student/student-home.css`（`.student-home-shell` 改为纵向 flex）。
- 尺寸规则写在普通 CSS 而非 Tailwind 工具类：工具类在构建产物中的输出顺序晚于普通 CSS，写在工具类里的 `xl:` 尺寸会被其覆盖，无法实现矮屏回退。
- 数据与接口未变动：无数据库迁移、无 API 契约变更，初答、任务单、对话与前课快照语义不变。

## 2026-12-04 课时任务栏「查看成果要求与知识提示」增加展开折叠图标

- 左侧任务栏的「查看成果要求与知识提示」原来是纯文字摘要，缺少可展开的视觉提示。现在在该行右端加入 lucide `ChevronDown` 折叠图标：`ml-auto` 贴齐卡片右边缘，折叠时朝下、展开时通过 `group-open:rotate-180` 旋转朝上，配 `transition-transform` 过渡。
- 改动范围：`apps/web/src/features/student/LessonTaskRail.tsx`（`<details>` 加 `group`、`<summary>` 改为 flex 布局并放入图标）。沿用组件库既有图标与写法（与 `LessonContextBlock` 的 `ChevronDown` 一致），未新增样式文件、未改动展开内容与交互逻辑。
- 数据与接口未变动：无数据库迁移、无 API 契约变更。

## 2026-12-04 移除学生端顶栏「学习首页」导航胶囊

- 按用户反馈，学生端顶栏只保留左侧品牌与右侧账号区，去掉中间的「学习首页」导航胶囊：学生端没有第二个页面入口，该胶囊与品牌同指首页，属冗余控件。
- 改动范围：`apps/web/src/app/routes/root-layout.tsx` 删除 `<nav className="student-home-nav">` 与随之失效的 `studentHome` 变量；`apps/web/src/features/student/student-home.css` 删除 `.student-home-nav` 相关规则，并把 `.student-home-account` 的胶囊样式与 `margin-left: auto` 合并为一条。404 页的「返回学习首页」按钮与登录/注册页均未改动。
- 数据与接口未变动：无数据库迁移、无 API 契约变更。

## 2026-12-04 移除学生端底部信息条

- 按用户反馈，删除学生端外壳（`RootLayout`）底部的信息条「思辨学伴 · 七年级《互联网信息检索》／先思考，再检索；有依据地表达。」：首页底部不再出现该横条，品牌与教学口号在顶栏与登录/注册页已有体现，属重复信息。
- 改动范围：`apps/web/src/app/routes/root-layout.tsx` 去掉 `<footer className="student-home-footer">`；`apps/web/src/features/student/student-home.css` 删除 `.student-home-footer` 样式。学生端顶栏、课时工作区内容与交互均未变动，登录页与注册页底部的「思辨学伴 · 七年级《互联网信息检索》」保留。
- 数据与接口未变动：无数据库迁移、无 API 契约变更。

## 2026-12-04 学生端课时页改为三步分步流程（对齐旧版 1.2.2 布局）

- 学生从首页「你的探索路径」点进某一课后，课程工作区按固定三步呈现：**1 写下独立初答 → 2 交流并完善想法 → 3 提交任务单**，每一步只展示该步内容。
- 页面结构对齐旧版：左侧是窄的「本课要做什么」任务栏（任务说明 + 可展开的「查看成果要求与知识提示」，内含成果清单与知识小卡），右侧是宽版「思辨学伴」工作区（学伴面板 + 任务单）。第 3 步为任务单与学伴并排。
- 第 1 步的独立初答表单直接嵌在学伴对话区顶部：类型单选（我的初步想法 / 我具体遇到的困难）、输入框、说明与「保存初答，开始交流」按钮；下方是每课的任务开场白与对话输入区，输入区在初答保存前禁用并提示「请先在上方写下并保存独立初答或具体困难。」，与旧版一致。
- 功能对齐旧版：初答卡片与任务单首字段是同一份内容（写在哪里都同步，保存后原文不可覆盖）；保存初答后自动进入第 2 步，并在已配置 DeepSeek Key 且此前没有学伴回复时把这段初答作为交流的第一句发给学伴；未配置 AI 时输入区仍可书写，发送与提示按钮禁用，任务单照常填写与提交；第 1 课不显示前课成果衔接块。
- 步骤条区分已完成（绿勾）、当前（深色）、可前往和未解锁四种状态。第 2、3 步在独立初答确认前不可点击，与服务端提交校验 `INITIAL_REQUIRED` 一致；切换课时按记录状态回到默认步骤：无初答回到第 1 步，已有初答回到第 2 步，已提交回到第 3 步。
- 步骤条下方原有的「第 X 步：…／现在做第 X 步：…」引导条与步骤卡片信息重复，已整体删除：步骤卡片本身即进度与跳转入口（点任意已解锁的步骤即可切换，可切换的卡片带箭头提示），提交与重新修改等动作放在各自的内容区（第 3 步在任务单卡片底部），不再单独占一行引导条。
- 代码结构：`lib/lesson-steps.ts` 承载步骤定义与状态推导（纯逻辑、可单测）；`lib/lessons.ts` 补齐旧版的 `starter`（任务开场白）、`deliverables`（成果清单）与 `concepts`（知识小卡）教学文案；`features/student/` 下拆出 `LessonWorkspace`（页面组合）、`LessonStepper`、`LessonTaskRail`、`LessonCompanion`、`LessonTaskSheet`、`LessonContextBlock` 六个组件；`app/routes/lesson-route.tsx` 持有步骤状态、初答与任务单字段的同步，以及保存初答后的自动对话。
- 数据与接口未变动：无数据库迁移、无 API 契约变更，初答、任务单、对话、前课快照和版本语义完全沿用既有实现。
- 验收：Web 的 lint、typecheck、test（20 项，含步骤逻辑 7 项、课程文案 6 项）、build 全部通过，服务端 27 项测试通过；浏览器实测第 1 步布局与旧版一致（左侧任务栏 + 右侧学伴面板 + 内嵌初答表单 + 任务开场白 + 禁用输入区），保存初答后自动进入第 2 步且初答原文被保留，第 3 步任务单首字段已自动带入初答内容，刷新后按记录状态回到第 2 步。验收用测试账号与记录已从开发库清理（`integrity_check` 通过）。未验证项：配置真实 DeepSeek Key 后「保存初答自动开始对话」的实际学伴回复。

## 2026-12-04 教师端布局改为左侧功能菜单 + 右侧内容区

- 教师端由单页长滚动看板改为布局路由：`/teacher` 是教师外壳（`features/teacher/TeacherShell.tsx`），左侧固定功能菜单（工作台 / 账号审核 / 学习记录，账号审核带待审核角标），右侧为内容区；窄屏（<768px）下侧栏收起为顶部菜单按钮 + 抽屉。教师区域不再使用全局顶栏与页脚，品牌、教师账号与退出登录入口都在侧栏内；学生端外壳不变。
- 教师端拆成四个模块页面并各自建路由：`/teacher`（工作台概览：待审核账号、记录条数、最近更新、快捷入口、教师操作边界）、`/teacher/accounts`（账号审核）、`/teacher/records`（记录列表）、`/teacher/records/:recordId`（记录详情，仍是可分享深链）。原 `/teacher/records/:recordId` 深链与浏览器前进后退继续可用。
- 记录详情从原先挤在列表右侧 420px 面板，改成内容区双栏：左栏为初答、任务单与完整对话，右栏为过程版本、版本对比、学习事件、前课成果快照与导出 / 恢复码，版本对比、导出与恢复码行为不变。
- 教师会话层改为按模块懒加载：记录已加载的筛选签名与账号筛选值，切换模块不会重复请求；离开记录详情时收起一次性恢复码明文。原 `TeacherDashboard.tsx` 与 `teacher-route.tsx` 已删除，改为 `features/teacher/` 下 6 个组件与 `app/routes/teacher-*.tsx` 五个路由页面。
- 业务能力未增减：账号审核、筛选分页、JSON / CSV 导出、只读详情、版本对比、一次性恢复码全部沿用原有接口与权限边界，统计数字仍只用于过程观察。
- 验收：Web 的 lint、typecheck、test（11 项）、build 全部通过；另起一套隔离实例（临时数据库与 8788 / 5177 端口，不改动日常实例与现有数据库）实测四个页面渲染、菜单高亮、记录行跳转、账号审核通过后列表与角标同步更新，学生端页面无回归。窄屏抽屉未在真实窄视口下实测，只做了代码层检查。

## 代码与自动化验收

- 浏览器端改为 react-router-dom 路由：`/`（学生首页）、`/lesson/:lessonId`（课程工作区）、`/teacher`（教师工作台）、`/teacher/accounts`（账号审核）、`/teacher/records`（记录列表）、`/teacher/records/:recordId`（可分享的记录深链），未知路径走 404 兜底页。路由表集中在 `apps/web/src/app/route-table.tsx`，跨路由状态拆到 `app/providers/`，课时内的任务单、初答与对话状态留在 `app/routes/lesson-route.tsx`。原有行为保持不变：任务单自动保存、初答不可覆盖、前课成果衔接、导入导出、恢复码和教师只读详情都沿用原逻辑；新增浏览器前进后退与记录深链能力。
- 应用级提示改为右上角浮层 toast（`components/ui/toast.tsx`）：普通回执 5 秒自动消失，出错提示常驻到手动关闭，不再以整行横幅把主体内容整体下推。
- 学习记录 Service 负责任务单、独立初答、前课成果、提交和重新修改。Repository 负责读取、访问范围和乐观锁更新。Web 和 API 共用学习记录、教师分页、AI 对话等类型，API 入口使用请求 schema 校验对话、恢复码签发和 JSON 任务副本格式。
- 教师列表和筛选使用与任务单内容同步的状态列。启动时的 `0002_sync_record_status` 会修复已有 V2 记录的状态索引，保留任务单 JSON、历史和修订号。
- AI 对话可以停止生成。失败或停止后，可以使用原消息 ID 重试，已保存的学生消息保留一份。
- 2026-12-04 使用 Node.js 24.12.0 运行本机检查，Web 和 API 的 lint、typecheck、test、build 全部通过。共 27 项测试，其中 3 项通过真实 HTTP 连接覆盖签名 Cookie、Origin、权限隔离、分页筛选、JSON/CSV、恢复码、五课提交，以及模拟的 AI 故障、取消和重试。
- 原 Node.js 22 CI 基线对应提交 `cb46707fb54e130691c80834be4ad7dcc374fb7e`，通过 23 项测试。当前工作区改动以本机验收结果为准。

## 本机和数据验收

- 通过 Spark 启动隔离的验收服务。Chrome 中验证了首次设置学习编号、五课提交、前课成果衔接、教师只读详情、版本差异和独立访客会话兑换恢复码。浏览器 AI 验收使用模拟上游，覆盖故障、停止生成、重试和连续两轮回复。导入导出由 HTTP 测试校验。
- 使用仓库中旧 SQLite 的独立副本迁移。迁移写入 9 条学习记录、12 条限流计数，隔离 0 条。逐条核对记录身份、任务单和已有历史，并从备份恢复旧库，完整性检查通过。样本库无学习者绑定、恢复码或前课快照，绑定和恢复码迁移由测试数据库覆盖。
- 本机通过 Nginx 反代、自签名验收证书和 HTTPS 客户端验证登录及生产 Cookie 属性，并从同一台 Mac 访问了局域网地址。

## 发布前仍需验收

- 配置真实 DeepSeek Key，在目标环境确认对话服务可用。
- 使用课堂设备从另一台机器验收目标局域网、部署域名、正式证书及登录 Cookie。
- 对生产旧库做一致性备份和迁移核对，根据部署窗口执行生产切换。若生产库已有 V2 数据，发布前也应备份，以便回滚状态索引修复。

## 2026-12-04 账号登录与教师审核

- 进入系统必须登录：新增登录页 `/login`，上方切换「学生登录 / 教师登录」，学生标签下方进入独立注册页 `/register`（注册成功后提示等待审核并自动跳回登录页，账号密码自动回填）。未登录访问任何页面都会跳转登录页，学生与教师按角色分流（学生进 `/`，教师进 `/teacher`）。
- 新增 `accounts` 表（migration `0003_accounts`）：账号、姓名、角色、审核状态、密码哈希、学习编号。学生注册后状态为 `pending`，需教师在后台「学生账号审核」通过后才能登录；驳回必须填写原因，驳回账号不能登录。
- 学习记录归属由匿名访客 Cookie 改为账号维度（`owner_id = account:<账号ID>`），换设备登录即可读到自己的记录；恢复码仍可把旧匿名记录绑定到当前账号。学生端请求中的学习编号只能是本账号编号或已绑定编号，越权返回 403。
- 教师账号沿用 `pnpm setup` 设置的账号密码，服务启动时同步为已通过审核的教师账号；登录与注册按 IP 限流。
- 修复开发代理重写 Host 导致同源校验失败的问题（Vite 代理显式 `changeOrigin: false`）。
- 本机检查：lint、typecheck、test、build 全部通过，共 36 项测试（服务端 27、前端 9），覆盖未登录拦截、注册、待审核与驳回拦截、角色隔离、审核通过后登录和跨账号数据隔离。

## 2026-12-04 注册改为独立页面

- 新增 `/register` 独立注册页（`app/routes/register-route.tsx`），登录页「还没有账号？注册」改为跳转该页面，不再在登录页内联展开。
- 注册成功后页面提示「正在等待教师审核」，3 秒后自动跳回 `/login`，并通过路由状态把刚填的账号密码回填到登录表单；回填数据只走内存路由状态，读完立即清空，不写入浏览器历史。
- 浏览器实测：注册 → 待审核提示 → 自动跳回登录页且账号密码已填好 → 直接点登录被拒（提示等待审核）。

## 2026-12-04 切换到全新数据库与新教师账号

- 按用户要求启用全新数据库：旧库（含旧教师账号 `123`、测试学生账号 `ceshi`、无学习记录）整体移入 `new-app/data/archive/`，保留 `sibianxueban.sqlite` / `-shm` / `-wal` 与 `routing-check.*` 全部文件，可随时恢复。
- 教师账号改为 `admin` / `admin123`：更新 `new-app/.env` 的 `TEACHER_USERNAME`、`TEACHER_PASSWORD_HASH`、`TEACHER_PASSWORD_SALT`（PBKDF2-SHA256，210000 次迭代），服务启动时由 `ensureConfiguredTeacher()` 自动同步进新库 `accounts` 表。
- 新库由服务启动时自动跑完 `0001_initial`、`0002_sync_record_status`、`0003_accounts` 三条迁移，`learning_records` 等业务表为空。
- 实测：旧账号 `123` 登录失败、`admin` 错误密码失败、`admin`/`admin123` 登录成功并可访问 `/api/teacher/accounts`（返回空列表）。

## 2026-12-04 下线换设备恢复码，新增教师重置密码

> 本节之前的记录描述的是恢复码仍在时的状态。

- **恢复码下线**：账号制下换设备只需用同一账号登录，记录归属已是 `owner_id = account:<账号ID>`，学生端「换设备？输入教师提供的恢复码」入口、教师端「生成恢复码」按钮与 `POST /teacher/recovery-codes`、`POST /student/recovery/redeem` 两个接口一并移除；`services/learner-recovery-service.ts` 与 `schemas/requests.ts` 的 `recoveryCodeRequestSchema` 删除，`packages/api-contracts` 的 `RecoveryCodeRequest` 类型删除。
- **数据保留**：`recovery_codes`、`learner_bindings` 两张表与历史行不删不迁移；`learner_bindings` 的读取逻辑保留，旧库迁移来的绑定仍然生效；`scripts/migrate-legacy.mjs` 继续导入旧库恢复码哈希作为历史留存，不再有签发与兑换入口。
- **旧匿名数据**：仓库根目录 `data/sibian.sqlite` 里的 9 条 `visitor:` 匿名记录（学习编号 121212 / A01）本次不处理，仍留在旧库留档；当前生产库 `new-app/data/sibianxueban.sqlite` 的 `learning_records`、`learner_bindings`、`recovery_codes` 均为 0，不影响现网账号数据。
- **新增教师重置密码**：`POST /teacher/accounts/:accountId/reset-password`（仅教师）生成一次性初始密码（去易混字符、固定 10 位），明文只在这一次响应中返回，服务端只写 PBKDF2 哈希与盐；新增 migration `0004_password_reset_audit` 给 `accounts` 增加 `password_updated_at`、`password_reset_by` 两个审计字段，不改动既有记录。教师端「学生账号审核」页新增「重置密码」按钮、二次确认与一次性密码展示，列表同时显示密码最近更新时间。
- **文档**：PRD §2/§4.1/§5.4/§5.5/§8/§9/§10、API 契约、ARCHITECTURE、DATABASE 与 AGENTS.md 同步更新为新基线。
- **本机检查**：Node.js 24.12.0 下 Web 与 API 的 lint、typecheck、test 全部通过，共 38 项测试（服务端 27、前端 11），新增用例覆盖教师重置密码、学生越权调用被拒、旧密码失效与新密码可登录。

## 2026-12-04 统一下拉组件，清理页面说明性文案

- **下拉组件化**：新增 `new-app/apps/web/src/components/ui/select.tsx`（shadcn/ui 写法，基于 Radix `Select` 原语，视觉与现有 Input、Button 一致，支持 `size="sm"`），教师端 5 处原生 `<select>` 全部替换为组件：账号审核的状态筛选、学习记录的课时与状态筛选、学习详情的版本对比 A/B。依赖新增 `@radix-ui/react-select@2.1.4`（web 端 dependencies）。
- **说明性文案清理**：`TeacherPageHeader` 去掉 `description` 属性（工作台、账号审核、学习记录、学习详情四个页面）；删除卡片标题下的说明段（注册申请、任务单内容、完整对话、版本对比、快捷入口、教师操作边界）、侧栏底部课程说明句、快捷入口子描述、统计块里的流程说明（保留"暂无待审核的学生账号"等状态提示）；学生端同步删除首屏导语、"五节课，把想法一步步变成作品"与学习进度卡说明段。
- **保留的文案类型**：空状态、错误提示、计数与状态信息、一次性密码与重置确认提示、隐私与安全提醒，以及面向学生的操作指引（学习编号说明、忘记密码找老师、AI 不替代核验与自动评分等），避免影响教学信息层级。
- **本机检查**：Web 与 API 的 lint、typecheck、test 全部通过，共 38 项测试（服务端 27、前端 11）；`pnpm -r build` 构建通过。浏览器实测：账号审核页下拉可正常展开并选中"全部"，筛选生效后列表自动刷新（0 → 1 个账号）；学习记录页两个下拉、工作台与学习详情页均无残留说明文字。
