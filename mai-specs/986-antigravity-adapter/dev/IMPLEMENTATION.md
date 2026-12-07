# 实施与验收记录 — 986

[返回需求](../BRIEF.md)

实施日期：2026-12-04。依据用户最小扩展原则（现有规范已可直接使用则保持原样，仅对不支持的专属能力做最小扩展）完成实现并随 `0.0.16` 正式版发布。

## 变更范围

- **工具适配与能力摘要**：[src/tool-adapters.mjs](../../../src/tool-adapters.mjs) 新增 `antigravity`（别名 `agy`），`roots` 为 `.agents`，`skills`（项目/全局）与 `agents`（项目）均为 `mode: 'source'`，`cleanup: []`；[src/rules.mjs](../../../src/rules.mjs)、[src/discovery.mjs](../../../src/discovery.mjs)、[src/cli.mjs](../../../src/cli.mjs) 补齐规则绑定、调用提示与帮助信息。
- **项目角色源文件兼容**：[assets/agents/architecture-review.md](../../../assets/agents/architecture-review.md) 与 [assets/agents/code-review.md](../../../assets/agents/code-review.md) 改用标准相对链接 `../skills/<name>/SKILL.md`；[src/agents.mjs](../../../src/agents.mjs) 兼容解析新链接与旧版 `{{SKILL:<name>}}`，新增 `renderAgentSource()` 并由 [src/project.mjs](../../../src/project.mjs) 与 [src/store.mjs](../../../src/store.mjs) 写出解析后的 `.agents/agents/*.md`；[src/assets.mjs](../../../src/assets.mjs) 避免 `mode: 'source'` 角色误映射派生路径、避免同源扩展自链接，并禁止扩展资产写入 `rules/` 与 `.generated/`。
- **Antigravity 格式化 Hook**：[src/format-hook.mjs](../../../src/format-hook.mjs) 支持 `.agents/hooks.json` 的命名顶层对象（`my-ai-infra-format`）与扁平 `Stop` 数组，保留用户其他命名 Hook 及 `enabled` 开关；[assets/hooks/my-format/asset.json](../../../assets/hooks/my-format/asset.json) 登记 `antigravity` 目标；[assets/hooks/my-format/run.mjs](../../../assets/hooks/my-format/run.mjs) 增加 `continuationActive`、`executionNum > 0`、`fullyIdle === false`、非空 `error` 与非 `NO_TOOL_CALL` 的 `terminationReason` 守卫。
- **测试与文档**：新增 [test/antigravity.test.mjs](../../../test/antigravity.test.mjs)，更新 [test/agents.test.mjs](../../../test/agents.test.mjs)、[test/format-hook.test.mjs](../../../test/format-hook.test.mjs)、[test/qoder-dsh.test.mjs](../../../test/qoder-dsh.test.mjs)、[scripts/check-web.mjs](../../../scripts/check-web.mjs)、[scripts/release-check.mjs](../../../scripts/release-check.mjs) 及 `README.md`、`docs/`、`manifest.yml`、`CHANGELOG.md`。

## 验收结果

- `npm run verify`：通过（`build:skill` 16 个 Skill、`lint` 81 个文件、`validate`、`npm test` 304/304 通过）。
- `npm run test:web`（使用本机 Chrome）：通过（9/9 组浏览器回归通过，含 Antigravity 工具选择与能力摘要验证）。
- `MAI_CODEX_BIN=... MAI_CLAUDE_BIN=... npm run release:check`：通过（17/17 组安装包验收通过，含 Codex 16 个 Skill 与 Claude SDK 项目 Skill/角色真实发现）。

## 未验证项与剩余风险

- Antigravity App / CLI 真实会话中的 `.agents/hooks.json` `Stop` 事件调度（含子代理结束时是否触发工作区 Stop Hook）尚未在宿主事件循环中实测，保持 `hostVerified: false`。
- 全局 `~/.gemini/config/agents/` 角色未纳入本次最小扩展；旧版 Antigravity（App `< v2.36.0` / CLI `< v1.5.16`）或 IDE 未读取 `~/.agents/skills/` 时需以宿主文档目录为准。
- 独立代码评审尚未执行。
