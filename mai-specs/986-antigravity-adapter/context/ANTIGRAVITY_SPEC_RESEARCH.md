# Google Antigravity 工程规范与差异研究

[返回需求](../BRIEF.md)

研究日期：2026-12-04（Asia/Shanghai）。范围：当前 `my-ai-infra` 源码与资产、Google Antigravity 官方在线 Markdown 文档（`antigravity.google/docs/*.md`）、本机内置 `agy-customizations` / `antigravity-guide` / `plugin` / `migrate-agent-settings` 指南，以及当前 Antigravity App 工作区会话的实测发现。

## 1. 结论与建议

保留 `.agents/` 作为项目资产唯一源，新增 Antigravity 工具适配器即可复用现有事务、预览、冲突、备份与回滚机制。Antigravity 与 `my-ai-infra` 共享 `.agents/` 工作区根目录，在规则和 Skill 维度高度一致；实际工程难点集中在四个方面：

1. **中立角色源与宿主原生扫描碰撞**：Antigravity 默认直接扫描项目 `.agents/agents/<name>.md` 与 `.agents/agents/<name>/agent.md`。本框架把 `.agents/agents/<name>.md` 用作含 `{{SKILL:...}}` 占位符的中立源，当前会话中 Antigravity 已将其直接加载为子代理，导致未渲染占位符暴露且缺少 Antigravity 专属字段（`tools`、`mainAgent`、`subagent`、`commandExecutionPolicy`）。
2. **Hook 配置结构与负载字段差异**：Antigravity 使用 `.agents/hooks.json`，顶层按命名 Hook 对象组织（无顶层 `hooks` 包装），且 `Stop` 为扁平 handler 数组；其 `Stop` 负载采用 `continuationActive`、`executionNum`、`terminationReason`、`error`、`fullyIdle`，与当前 `my-format/run.mjs` 检查的 `stop_hook_active`、`loop_count`、`status`、`agent_id` 不同。
3. **全局多段根路径与双发现目录**：Antigravity 跨端（App / CLI / IDE）全局配置根为 `~/.gemini/config/`（两段路径），同时 App v2.36.0+ 与 CLI v1.5.16+ 新增 `~/.agents/skills/` 全局 Skill 发现（同名时 `~/.gemini/` 优先）。现有 `src/assets.mjs` 的目录修剪与 Skill 入口策略假设单段根目录且项目/全局共用同一 `mode`，需要调整。
4. **共享 `.agents/` 根目录保护**：取消选择 Antigravity 时必须仅按受管记录撤回专属入口（`cleanup: []`），保护 `.agents/` 真源与 `.gemini/config/` 下的用户配置。

## 2. 固定版本基线

| 对象 | 核对版本 | 发布日期 / 来源 | 研究范围 |
|---|---|---|---|
| my-ai-infra | `0.0.16-beta.2`（`d7ee441c062ddf1b2e80796d189fe23ab554304d`） | 本地 `main`，2026-12-04 | `src/`、`assets/`、`web/`、`scripts/`、`manifest.yml` |
| Antigravity App | `v2.38.0`（`v2.36.0` 引入 `~/.agents/skills`） | 2026-12-03（官方 Changelog） | 官方 `.md` 文档 + 当前工作区实测会话 |
| Antigravity CLI (`agy`) | `v1.5.16`（同版引入 `~/.agents/skills`） | 2026-11-24（官方 Changelog） | 官方 CLI / `/agents` / `hooks` / `skills` / `plugins` 文档（本机未安装 `agy`） |
| Antigravity IDE | `v2.9.0` | 2026-11-25（官方 Changelog） | 官方文档与内置指南 |
| IDE Extensions | `v1.14.0`（VS Code / VS / Eclipse / JetBrains / Zed / Xcode） | 2026-11-30（官方 Changelog） | 官方文档 |
| Antigravity SDK (Python) | `v0.1.24` | 2026-11-16（官方 Changelog） | 官方 MCP 与自定义发现说明 |

详细基线快照见 [UPSTREAM_BASELINE.json](UPSTREAM_BASELINE.json)。

## 3. Antigravity 官方自定义规范全览

Antigravity 统一通过两层作用域发现自定义资产，App、CLI、IDE 与 IDE 扩展共用同一目录规范：

- **工作区级**：`<workspace>/.agents/`（兼容 `.agent/`、`_agents/`、`_agent/`），连同根目录 `AGENTS.md` / `GEMINI.md`。从当前工作目录向上遍历至仓库根（`.git` 所在目录），不向下扫描子目录；各类型子目录仅扫描一层深度。
- **全局级**：`~/.gemini/config/`，连同 `~/.gemini/AGENTS.md` 与 `~/.gemini/GEMINI.md`。App v2.36.0+ 与 CLI v1.5.16+ 额外发现 `~/.agents/skills/`；CLI 额外发现 `~/.gemini/antigravity-cli/skills/` 与 `~/.gemini/skills/`（App 不读取这两处，且 CLI 中它们优先级最高、不受 manifest `exclude` 隐藏）。

| 维度 | 工作区路径 | 全局路径 | 格式与关键约束 |
|---|---|---|---|
| **规则 (Rules)** | `AGENTS.md`、`GEMINI.md`、`.agents/AGENTS.md`、`.agents/GEMINI.md`、`.agents/rules/*.md`、`.agents/rules.json` | `~/.gemini/AGENTS.md`、`~/.gemini/GEMINI.md`、`~/.gemini/config/AGENTS.md`、`~/.gemini/config/GEMINI.md`、`~/.gemini/config/rules/*.md`、`~/.gemini/config/rules.json` | `AGENTS.md`/`GEMINI.md` 为纯 Markdown 且无 frontmatter（始终激活）；`rules/*.md` 必须带 YAML frontmatter 且含合法 `trigger`（`always_on` / `model_decision` / `glob` / `manual`），缺失或无效会被静默丢弃。单文件上限 **24 KB（24,000 字节）**，常驻规则总预算 **20,000 tokens**，按解析后真实路径去重。支持 `@[label](path)` 内联与 `@filename` 路径重写。 |
| **Skill** | `.agents/skills/<name>/SKILL.md`、`.agents/skills.json` | `~/.gemini/config/skills/<name>/SKILL.md`、`~/.gemini/config/skills.json`；App v2.36.0+ / CLI v1.5.16+ 额外支持 `~/.agents/skills/<name>/SKILL.md` | 遵循 Agent Skills 开放标准。frontmatter `name`（kebab-case，1–64 字符，须与目录名一致）与 `description`（1–1,024 字符）必填；支持 `disable-model-invocation: true`、`license`、`compatibility`。自动注册为 `/<name>` 斜杠命令。单次读取上限 **800 行或 45 KiB（46,080 字节）**，预载正文截断上限 **24 KB**，与 subagent/MCP 共享 **20,000 tokens** 发现预算。 |
| **自定义子代理 (Subagents)** | `.agents/agents/<name>.md` 或 `.agents/agents/<name>/agent.md`、`.agents/agents.json` | `~/.gemini/config/agents/<name>.md` 或 `.../agents/<name>/agent.md`、`~/.gemini/config/agents.json` | YAML frontmatter + Markdown 系统提示正文。字段：`name`、`description`（必填），`tools`（白名单数组，如 `read_file`、`edit_file`、`write_file`、`run_command`、`manage_task`、`search_web`、`send_message`；官方标注已知问题：拼错或未映射工具名可能导致子代理挂起），`mainAgent`（默认 `true`），`subagent`（默认 `true`），`model`（`inherit`/`flash_lite`/`flash`/`pro`），`commandExecutionPolicy`（`off`/`auto`/`eager`/`sandbox`，默认 `sandbox`），`skills`（路径数组如 `skills/my-skill`），`mcpServers`，`inheritMcp`、`inheritCustomizations`。 |
| **生命周期 Hook** | `.agents/hooks.json` | `~/.gemini/config/hooks.json`（CLI `settings.json` 中的 hooks 不生效） | JSON 顶层为 `<hookName>: { enabled?, SessionStart?, PreToolUse?, PostToolUse?, PreInvocation?, PostInvocation?, Stop? }`。`PreToolUse`/`PostToolUse` 需 `{ matcher, hooks: [...] }` 分组；`SessionStart`/`PreInvocation`/`PostInvocation`/`Stop` 为扁平 handler 数组 `[{ type?, command, timeout? }]`。`type` 仅支持 `"command"`，默认 `timeout: 30` 秒；进程 `cwd` 为 `hooks.json` 所在目录，Unix 经 `sh -c`、Windows 经 `cmd /c` 执行。同步阻塞，stdin/stdout 均为 camelCase JSON；非 0 退出码记录错误并 fail-open。 |
| **MCP Servers** | `.agents/mcp_config.json` | `~/.gemini/config/mcp_config.json` | `{ "mcpServers": { "<id>": { command/args/env/cwd | serverUrl/url/headers/oauth/authProviderType, disabled, enabledTools, disabledTools, tools, timeoutSeconds } } }`。远程仅支持 Streamable HTTP（不支持旧版 HTTP+SSE）。默认惰性加载工具 Schema。 |
| **插件 (Plugins)** | `.agents/plugins/<dir>/`、`.agents/plugins.json` | `~/.gemini/config/plugins/<dir>/`、`~/.gemini/config/plugins.json` | 含 `plugin.json`（或 `.antigravity-plugin/plugin.json`）与可选 `skills/`、`agents/`、`rules/`、`hooks.json`、`mcp_config.json`。`agy plugin validate` 可做静态校验。插件开关状态保存在 `~/.gemini/config/config.json`（受保护，禁止外部工具手写）。 |
| **共享仓库个人目录** | `<repo>/.gemini/config.json` | — | `personal_customization_dir`（如 `people/{user}`），读取其下 `.agents/` 且优先级高于项目 `.agents/`。未受信任仓库默认不加载 `.agents/skills.json` 与 `.agents/plugins.json`。 |

### 优先级与刷新机制

- **同名冲突优先级（高 → 低）**：CLI 专属全局 Skill（`~/.gemini/antigravity-cli/skills/`、`~/.gemini/skills/`，仅 CLI） → 仓库个人目录（`.gemini/config.json`） → 工作区 `.agents/` 及 manifest → 全局 `~/.gemini/config/` 及 manifest → 全局 `~/.agents/skills/`（App v2.36.0+ / CLI v1.5.16+） → 内置资产。
- **规则不覆盖**：多处发现的规则累计注入，按解析后真实文件路径去重。
- **变更生效**：规则与 Skill 在每轮对话前重新读取；CLI 刷新 `/skills` 与斜杠命令补全需执行 `/skills reload` 或开启新会话；App 打开 Settings / Customizations 面板时刷新列表。

## 4. 本仓库现状核查（`0.0.16-beta.2`）

### 4.1 内置 Skill 兼容性审计

核查当前全部 16 个内置 Skill（`assets/skills/*/SKILL.md`）：

- **命名与 Frontmatter**：全部满足 `name` 与目录名一致、kebab-case 且长度远低于 64 字符，`description` 非空。
- **显式调用约束**：4 个工作流 Skill（`my-auto-feature`、`my-auto-design`、`my-simple-feature`、`my-init-repo-memory`）已声明 `disable-model-invocation: true`，直接对齐 Antigravity 规范。
- **体积与行数**：最大文件为 `my-init-repo-memory/SKILL.md`（12,305 字节、221 行），次大为 `my-create-design/SKILL.md`（10,785 字节、92 行），全部远低于 Antigravity 的 24 KB 预载上限与 800 行 / 45 KiB 单次读取上限。

### 4.2 当前 Antigravity App 会话实测发现

当前会话本身运行在 Antigravity App 中打开本仓库，已直接观察到以下运行事实：

1. **规则加载**：根软链 `AGENTS.md -> .agents/rules/AGENTS.md` 被自动加载，注入路径解析为 `<RULE[.../.agents/rules/AGENTS.md]>`，说明软链加载与真路径解析有效。
2. **Skill 加载**：项目 `.agents/skills/*` 与全局 `~/.agents/skills/*` 均被自动发现并注入 `<skills>` 列表；输入 `/my-create-feature` 已正确解析为工作区 Skill 斜杠命令。
3. **中立角色误加载（关键问题）**：本仓库 `.agents/agents/architecture-review.md` 与 `.agents/agents/code-review.md` 被 Antigravity 自动识别并注入 `<subagents>` 列表，但内容仍为未渲染的中立模板（含 `{{SKILL:my-review-design}}` / `{{SKILL:my-review-code}}` 占位符，且缺少 Antigravity 所需的 `tools` 与 `mainAgent` 配置）。

## 5. 工程差异（Gap）清单

| ID | 差异点 | 影响与代码位置 | 处理方向 |
|---|---|---|---|
| G-01 | 尚未注册 Antigravity 工具适配器 | [src/tool-adapters.mjs](../../../src/tool-adapters.mjs)、[src/cli.mjs](../../../src/cli.mjs)、[manifest.yml](../../../manifest.yml)、[package.json](../../../package.json)、[README.md](../../../README.md) | 确定 canonical ID（如 `antigravity` 含别名 `agy`）并统一纳入静态适配表、帮助文案与文档。 |
| G-02 | `toolCapabilities` 写死 Qoder 与 DeepSeek 二元判断 | [src/tool-adapters.mjs](../../../src/tool-adapters.mjs) 第 68–73 行 | 改为从每个适配器声明读取项目/全局能力说明，避免新工具显示错误文案。 |
| G-03 | 项目级 `.agents/agents/<name>.md` 中立源与 Antigravity 原生扫描直接碰撞 | [src/agents.mjs](../../../src/agents.mjs)、[src/project.mjs](../../../src/project.mjs)、[assets/agents/](../../../assets/agents/) | 需在 PRD/设计阶段拍板：方案 1 保持 `.agents/agents/` 中立源不变、将 Antigravity 原生渲染另放并在宿主侧隔离；方案 2 升级中立源或拆分中立源目录，使 `.agents/agents/` 直接可被 Antigravity 正确运行；方案 3 在 `.agents/agents/<name>/agent.md` 或插件中承载。必须评估对现有 8 个工具与已初始化项目的向后兼容。 |
| G-04 | Antigravity 自定义子代理 frontmatter 字段差异 | [src/agents.mjs](../../../src/agents.mjs) `renderAgent` | 需支持输出 Antigravity 原生 frontmatter（`name`、`description`、`subagent`、`mainAgent`、`model`、`tools`、`commandExecutionPolicy`、`skills` 路径格式）；明确 `architecture-review` 与 `code-review` 的 `tools` 白名单以避免未映射工具名导致子代理挂起。 |
| G-05 | 全局 Skill 路径在跨面兼容与去重间的取舍 | [src/tool-adapters.mjs](../../../src/tool-adapters.mjs)、[src/assets.mjs](../../../src/assets.mjs) 第 150–170 行、[src/store.mjs](../../../src/store.mjs) | 若项目复用 `.agents/skills`（`mode: 'source'`），而全局装配到 `~/.gemini/config/skills`（兼顾 IDE v2.9.0 与旧版 App/CLI），需要 `addSkillEntries` 支持按 scope 区分模式；若全局同样使用 `~/.agents/skills`，则需在能力说明中标注最低版本要求（App v2.36.0+ / CLI v1.5.16+，不含 IDE 旧发现路径）。 |
| G-06 | 两段全局根目录 `.gemini/config` 超出当前目录修剪边界假设 | [src/assets.mjs](../../../src/assets.mjs) 第 15–28 行 `pruneAssetDirectories` | 当前按 `relative.split('/')[0]` 匹配单段根目录；两段路径 `.gemini/config` 会导致修剪跳过或误判边界。需改为按完整根前缀匹配，严禁删除 `.gemini` 或 `.gemini/config` 根目录。 |
| G-07 | `.agents/hooks.json` 采用命名顶层对象 + 扁平 `Stop` 数组，与现有格式化 Hook 合并器不兼容 | [src/format-hook.mjs](../../../src/format-hook.mjs) | 现有合并器假设顶层存在 `hooks` 对象（可选 `version`）。接入 Antigravity 需新增命名顶层模式（如 `named: 'my-ai-infra-format'` + 扁平 `Stop` 数组），严格保留用户的其他命名 Hook，并在取消 Antigravity 时仅撤回受管项。 |
| G-08 | `my-format/run.mjs` 缺少 Antigravity `Stop` 负载守卫 | [assets/hooks/my-format/run.mjs](../../../assets/hooks/my-format/run.mjs) 第 133–134 行 | 需补充处理 Antigravity 字段：`continuationActive === true`、`executionNum > 0`、`Boolean(error)`、`terminationReason` 非正常完成（如 `ERROR`、`USER_CANCELED`、`MAX_INVOCATIONS` 等）以及 `fullyIdle === false` 场景；并验证子代理结束时是否触发工作区 `Stop` Hook 及 `{}` 输出行为。 |
| G-09 | `my-format` 扩展资产目标路径与 `.agents/` 源目录重合 | [assets/hooks/my-format/asset.json](../../../assets/hooks/my-format/asset.json)、[src/assets.mjs](../../../src/assets.mjs) 第 134–143 行、[src/discovery.mjs](../../../src/discovery.mjs) 第 52–67 行 | `.agents/hooks/my-format/run.mjs` 已是源路径；若在 `targets` 声明相同路径会触发 `Duplicate asset target`，声明 `.agents/hooks/my-format.mjs` 则会在 `.agents/hooks/` 下产生多余软链。需设计直接引用源文件的扩展目标模式或合理的目标路径。 |
| G-10 | 共享根规则与空规则引导缺失 | [src/rules.mjs](../../../src/rules.mjs) | 将 Antigravity 绑定到 `AGENTS.md`（共用 `.agents/rules/AGENTS.md`），补充初始化引导文案；明确 `.agents/rules/` 下其他工具的纯 Markdown 规则（无 frontmatter）会被 Antigravity 忽略，不会误叠加，同时提示 24 KB 单文件截断限制。 |
| G-11 | `discovery.mjs` 调用提示与能力限制存在硬编码分支 | [src/discovery.mjs](../../../src/discovery.mjs) 第 11、36–41、58 行 | 补充 Antigravity 的 Skill 调用方式（`/<name>` 或自然语言自动触发）、角色调用方式（主 Agent `invoke_subagent` 委派或 `/agents`）及 Hook/能力说明，解除 `dsh` / `mcode` 硬编码二选一。 |
| G-12 | 共享 `.agents/` 根目录的清理与状态校验边界 | [src/project.mjs](../../../src/project.mjs) `validateManaged` / `cleanupDirectories`、[src/agents.mjs](../../../src/agents.mjs) `isManagedAgentPath` | `cleanup` 必须保持 `[]`，防止取消工具时归档整个 `.agents/`；核对 `state.json` v4 校验逻辑，确保 `.agents/hooks.json` 与 Antigravity 角色路径合法通过校验且不影响既有工具。 |
| G-13 | Windows `cmd /c` 下 Hook 命令单引号兼容风险 | [src/format-hook.mjs](../../../src/format-hook.mjs) 第 20–24 行 | Antigravity 文档注明 Windows 通过 `cmd /c` 执行 Hook 命令；现有 `quote()` 仅做 POSIX 单引号转义，需结合 `987-windows-link-compat` 的跨平台原则评估是否同批修复或单列已知限制。 |
| G-14 | Antigravity Plugin 打包形态定位 | 官方 `plugins.md` / `build-plugins.md` | Antigravity 支持独立 Plugin 包（`plugin.json` + `skills/` + `agents/` + `rules/` + `hooks.json` + `mcp_config.json`）。首批聚焦 `.agents/` 与 `~/.gemini/config/` 标准文件装配以复用现有统一架构，Plugin 导出或 Marketplace 分发可独立评估为后续切片。 |

## 6. 方案方向初判（供 PRD 讨论）

| 方向 | 范围与核心设计 | 优点 | 需决断问题 |
|---|---|---|---|
| **方案 A（推荐基线）：标准目录装配 + 完整能力闭环** | 新增 `antigravity`（别名 `agy`）适配器；项目复用 `AGENTS.md` 与 `.agents/skills`；解决 `.agents/agents` 渲染兼容；接入 `.agents/hooks.json` 格式化 Hook 及 `run.mjs` 守卫；全局接入 `~/.gemini/config/`（Skill + Agent）。 | 与现有 8 工具共用同一事务/冲突/回滚模型，覆盖 App、CLI、IDE 及扩展四大端，无需额外运行时依赖。 | 需敲定 G-03（项目角色源碰撞解法）与 G-05（全局 Skill 路径选择）。 |
| **方案 B：渐进分批（先规则/Skill/Hook，后角色）** | 首批支持规则、Skill 与 `.agents/hooks.json` 格式化 Hook；项目角色暂标记受限或仅做全局 `~/.gemini/config/agents/`，后续单独重构中立角色源目录。 | 首批改动面更小，零迁移风险。 | 无法消除当前 `.agents/agents/*.md` 已被 Antigravity 原生误加载含 `{{SKILL:...}}` 占位符的现存问题。 |
| **方案 C：额外生成 Antigravity Plugin** | 在 `.agents/plugins/my-ai-infra/` 或全局 `~/.gemini/config/plugins/my-ai-infra/` 生成标准插件包。 | 可用 `agy plugin validate` 校验并在 App 插件页统一开关。 | 与 `.agents/skills`、`AGENTS.md` 同时存在会产生重复或命名空间差异，且仍须解决 `.agents/agents/*.md` 扫描冲突，更适合作为独立分发形态评估。 |

## 7. 官方资料索引

- 索引：[llms.txt](https://antigravity.google/llms.txt)、[Changelog](https://antigravity.google/docs/changelog.md)
- 自定义体系：[Customization discovery](https://antigravity.google/docs/customization-discovery.md)、[Rules](https://antigravity.google/docs/rules.md)、[Agent skills](https://antigravity.google/docs/skills.md)、[Custom subagents](https://antigravity.google/docs/subagents.md)、[Hooks](https://antigravity.google/docs/hooks.md)、[MCP](https://antigravity.google/docs/mcp.md)、[Plugins](https://antigravity.google/docs/plugins.md)、[Build plugins](https://antigravity.google/docs/build-plugins.md)
- CLI 与命令：[Slash commands](https://antigravity.google/docs/slash-commands.md)、[CLI settings](https://antigravity.google/docs/cli/using.md)、[CLI /agents](https://antigravity.google/docs/cli/commands/agents.md)
