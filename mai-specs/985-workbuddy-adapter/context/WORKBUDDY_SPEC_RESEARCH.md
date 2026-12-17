# WorkBuddy 官方自定义规范与差异研究

调研日期：2026-12-08。依据 WorkBuddy AI 桌面端（`workbuddy.ai` v5.11.4）、WorkBuddy Code CLI（`@tencent-ai/codebuddy-code@2.190.0`）及 WorkBuddy Code IDE（5.0+）官方文档与发行包静态源码分析整理。

## 1. 产品形态与双目录基线

| 形态 | 官方基线 | 项目级目录 | 用户级目录 | 关键依据 |
|---|---|---|---|---|
| WorkBuddy Code CLI / IDE | `@tencent-ai/codebuddy-code@2.190.0` / IDE 5.0+ | `.codebuddy/` | `~/.codebuddy/`（可由 `CODEBUDDY_CONFIG_DIR` 覆盖） | `codebuddy.ai/docs/zh/` 官方文档 + 包内 `PathUtils` |
| WorkBuddy AI Desktop | `workbuddy.ai` v5.11.4（办公 + 编程模式） | 由宿主注入 `CODEBUDDY_PROJECT_CONFIG_DIR` / `dataLayout.configDir.projectDirName` 决定（v2.48.0 变更日志记录与 `.codebuddy/` 分离为 `.workbuddy/`） | `~/.workbuddy/`（受 `WORKBUDDY_CONFIG_DIR` / `CODEBUDDY_CONFIG_DIR` 控制） | `workbuddy.ai` 文档 + 包内 `CHANGELOG.md`、`codebuddy-lite-wb.mjs` |

## 2. 核心自定义规范与源码核查结论

1. **项目规则（Rules / Memory）**：
   - 主指令文件优先级：`CODEBUDDY.md` / `CODEBUDDY.mdc`（或 `.codebuddy/CODEBUDDY.md`），不存在时自动回退读取 `AGENTS.md` / `AGENTS.mdc`。不读取 `CLAUDE.md`。
   - 规则目录 `.codebuddy/rules/**/*.md` 支持递归与软链接；向上递归查找默认开启（可通过 `memory.parentDiscovery: false` 关闭）。
2. **Skills**：
   - `loadSkills()` 仅扫描 `<projectConfigDir>/skills/`、`<userConfigDir>/skills/`、`<userConfigDir>/connectors/skills/` 及 `CODEBUDDY_SESSION_SKILL_DIRS`，**不自动扫描 `.agents/skills/`、`~/.agents/skills/`、`.claude/skills/`、`~/.claude/skills/`**。
   - `scanSkillsDirectory()` 经 `stat` 原生跟随目录与文件软链接；`SKILL.md` frontmatter 兼容 `name`、`description`、`allowed-tools`、`disable-model-invocation`、`user-invocable`、`context: fork`、`agent`、`model`、`hooks`。
3. **自定义子代理（Subagents）**：
   - `discoverAgents()` 仅扫描 `<projectConfigDir>/agents/*.md` 与 `<userConfigDir>/agents/*.md`，**不自动扫描 `.agents/agents/` 或 `.claude/agents/`**。
   - **硬约束**：`inspectAgentFile()` 校验软链接 `realpath` 必须仍在 `agents/` 目录内，指向外部目录（如 `../../.agents/.generated/...`）的软链接会被跳过并报错 `"Agent path resolves outside its agents directory"`。因此必须使用受管普通文件镜像（`mode: 'mirror'`）。
   - `parseAgentFile()` 经 `MarkdownUtils.parseListField()` 同时接受 JSON/YAML 数组和逗号分隔列表用于 `skills`；支持 `model: inherit`；省略 `tools` 默认继承全部工具及 MCP。
4. **Hooks**：
   - 读取 `<projectConfigDir>/settings.json`、`settings.local.json` 及用户级 `settings.json`，**不读取 `.claude/settings.json` 或 `.agents/hooks.json`**。
   - Schema 与 Claude Code / Qoder 的分组格式一致：`hooks.Stop: [{ hooks: [{ type: "command", command, timeout }] }]`，超时单位为秒（默认 60 秒）。
   - `Stop` stdin JSON 包含 `permission_mode`、`stop_hook_active`、`session_id`、`cwd`；CLI 外部修改 `settings.json` 需经 `/hooks` 面板审核或新会话生效；Agent / Skill frontmatter 内的 `hooks` 默认被 `allowUntrustedFrontmatterHooks` 闸门拦截。
5. **MCP 与内置记忆**：
   - CLI 支持项目级 `.mcp.json` 与用户级 `~/.codebuddy/.mcp.json`；IDE 使用 `~/.codebuddy/mcp.json`；桌面端通过连接器管理。内置记忆保存在本机用户目录，与 `my-ai-infra` 资产边界正交。

## 3. 最小扩展策略（用户确认）

- 统一注册为单一工具 **`workbuddy`**（展示名 `WorkBuddy`，别名 `codebuddy`、`codebuddy-code`、`workbuddy-code`），选中后同时装配 `.codebuddy` 与 `.workbuddy`（以及全局 `~/.codebuddy` 与 `~/.workbuddy`），一站式覆盖 WorkBuddy Code CLI / IDE 与桌面端。
- **项目规则**：直接复用根 `AGENTS.md -> .agents/rules/AGENTS.md`，不新增 `CODEBUDDY.md` 或 `WORKBUDDY.md`。
- **Skills**：复用 `mode: 'directory'` 软链接至 `.codebuddy/skills/<name>` 与 `.workbuddy/skills/<name>`（全局至 `~/.codebuddy/skills/<name>` 与 `~/.workbuddy/skills/<name>`）。
- **Agents**：复用 `mode: 'mirror'`，在 `.agents/.generated/workbuddy/agents/<name>.md` 生成单一派生文件（`model: inherit` + `skills` 数组），镜像为受管普通文件至 `.codebuddy/agents/<name>.md` 与 `.workbuddy/agents/<name>.md`（全局至 `~/.codebuddy/agents/` 与 `~/.workbuddy/agents/`）。
- **自动格式化 Hook**：在 `.codebuddy/settings.json` 与 `.workbuddy/settings.json` 同步合并 `Stop` 分组 Hook（`timeout: 30`），执行 `.agents/hooks/my-format/run.mjs`。
- **安全边界**：`cleanup: []`，取消 `workbuddy` 时仅撤回受管 Skill 链接、Agent 镜像、扩展链接与 `settings.json` 中的本工具 Hook 条目，完整保留 `.codebuddy/` 与 `.workbuddy/` 中的用户配置与本地数据。
