# 思辨学伴 · sibian-study-companion

使用 Node.js 24 或更新版本。在项目根目录运行：

```sh
npm run dev
```

首次启动会打开本机配置页。选择本机模式并点击“保存并启动”。可以留空 DeepSeek 密钥体验课程和任务单。学习页面默认运行在端口 3000，实际地址以终端输出为准。

`npm run configure` 打开设置页，`npm stop` 停止服务。项目使用 Node 内置模块，无需安装额外依赖。

- `app/frontend/` 包含 React 界面、课程、API 客户端、HTML 和 CSS 源码。
- `app/server.mjs` 是后端入口，`app/lib/` 包含业务模块、HTTP 和 SQLite。
- `app/desktop/` 包含本机设置页和学习服务进程管理。
- `settings/`、`data/` 和 `logs/` 由启动器在本项目内按需创建。

运行 `npm test` 检查任务单状态和从源码生成的资源。

配置 DeepSeek 后，可运行 `npm run check:guidance` 复测教学引导，模型调用按账户计费。

离线 API 回归和重启检查见 `tests/backend-baseline.txt`。
