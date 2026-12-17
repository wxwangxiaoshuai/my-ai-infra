# my-format

项目格式化 Hook 的唯一分发源。`run.mjs` 同时提供只读检测和宿主执行入口，初始化器复用该检测实现。

- 根目录存在格式化配置时，初始化器按已选工具安装并注册。
- 主 Agent 一轮结束时，只调用仓库已有的 format / fmt 脚本。
- 缺配置、缺脚本或缺执行工具时跳过，不创建格式化配置。
- 全局 setup 不安装；脚本执行范围由仓库已有脚本决定。

完整安装与运行契约见发行包的 `docs/format-hooks.md`。此目录安装到目标项目后，不依赖源仓库文件或额外 npm 包。

Qoder CLI / CN 共用项目 Stop 注册；Antigravity 注册在 `.agents/hooks.json` 的 `my-ai-infra-format.Stop`；WorkBuddy 同时注册在 `.codebuddy/settings.json` 与 `.workbuddy/settings.json` 的 `Stop`；DeepSeek Harness 当前不自动注册格式化 Hook，能力摘要会显示限制。
