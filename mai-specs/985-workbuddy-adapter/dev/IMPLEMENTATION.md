# 实施与验收记录 — 985

[返回需求](../BRIEF.md)

实施日期：2026-12-08。依据用户确认的统一入口与最小扩展原则（以单一 `workbuddy` 工具同时装配 `.codebuddy` 与 `.workbuddy` 双目录入口，覆盖 WorkBuddy Code CLI / IDE 与桌面端）完成实现与验证。

## 变更范围

- **双目录适配基础设施**：[src/tool-adapters.mjs](../../../src/tool-adapters.mjs) 新增 `adapterPaths()` 与 `allToolPaths()`，登记 `workbuddy`（别名 `codebuddy`、`codebuddy-code`、`workbuddy-code`，`family: 'workbuddy'`，`cleanup: []`），项目与全局同时声明 `.codebuddy` 与 `.workbuddy` 的 `roots`、`skills`（`mode: 'directory'`）和 `agents`（`mode: 'mirror'`），同时保持现有单字符串映射（`TOOLS`、`AGENT_TOOLS` 等）向后兼容。
- **资产与角色镜像装配**：[src/assets.mjs](../../../src/assets.mjs) 与 [src/agents.mjs](../../../src/agents.mjs) 迭代全部目标目录，将项目与全局 Skill 软链接至 `.codebuddy/skills/` 与 `.workbuddy/skills/`（全局为 `~/.codebuddy/skills/` 与 `~/.workbuddy/skills/`），为 `workbuddy` 生成单一派生源 `.agents/.generated/workbuddy/agents/<name>.md`（`model: inherit` + `skills` 数组）并镜像为受管普通文件至 `.codebuddy/agents/` 与 `.workbuddy/agents/`（全局亦同），避开宿主对外部软链接的拦截。
- **规则、格式化 Hook 与诊断**：[src/rules.mjs](../../../src/rules.mjs) 将 `workbuddy` 接入根 `AGENTS.md`；[src/format-hook.mjs](../../../src/format-hook.mjs) 新增 `formatConfigPaths()` 支持多配置文件合并与撤回，为 `workbuddy` 同步注册 `.codebuddy/settings.json` 与 `.workbuddy/settings.json` 的 `Stop` 分组 Hook（`timeout: 30`）；[assets/hooks/my-format/asset.json](../../../assets/hooks/my-format/asset.json) 登记 `workbuddy` 目标；[src/discovery.mjs](../../../src/discovery.mjs)、[src/project.mjs](../../../src/project.mjs)、[src/conflicts.mjs](../../../src/conflicts.mjs) 与 [src/cli.mjs](../../../src/cli.mjs) 补齐双目录状态聚合、`doctor` 漂移检测、`.gitignore` 忽略项、已有目录软链接复用与帮助文本。
- **测试与文档**：新增 [test/workbuddy.test.mjs](../../../test/workbuddy.test.mjs)，更新 [test/agents.test.mjs](../../../test/agents.test.mjs)、[test/debt-assets.test.mjs](../../../test/debt-assets.test.mjs)、[test/format-hook.test.mjs](../../../test/format-hook.test.mjs)、[test/qoder-dsh.test.mjs](../../../test/qoder-dsh.test.mjs)、[scripts/check-web.mjs](../../../scripts/check-web.mjs)、[scripts/release-check.mjs](../../../scripts/release-check.mjs) 及 `README.md`、`docs/`、`assets/hooks/my-format/README.md`。

## 验收结果

- `npm run verify`：通过（`build:skill` 16 个 Skill、`lint` 82 个文件、`validate`、`npm test` 309/309 通过）。
- `npm run test:web`（本机 Chrome）：通过（9/9 组浏览器回归通过，含 WorkBuddy 工具选择、能力摘要与 `.codebuddy`/`.workbuddy` 双目录 Skill 及角色镜像核对）。
- `MAI_CODEX_BIN=... MAI_CLAUDE_BIN=... npm run release:check`：通过（17/17 组打包与隔离安装验收通过，含 Codex 16 个 Skill 发现、Claude SDK 项目 Skill 与角色发现，以及安装包内的 WorkBuddy 双目录 Skill、角色镜像与双 `settings.json` `Stop` Hook 校验）。

## 未验证项与剩余风险

- 本机未安装 WorkBuddy AI Desktop 与 `@tencent-ai/codebuddy-code` CLI，真实宿主内的 Skill 菜单发现、`/agents` 子代理委派、`.workbuddy/` 桌面端编程模式项目目录实际读取路径及 `Stop` Hook 真实事件触发待在真机客户端中复核（保持 `hostVerified: false`）。
- 独立代码评审尚未执行。
