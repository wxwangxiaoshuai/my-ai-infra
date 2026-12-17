# 985: 接入腾讯 WorkBuddy 工程规范

| 项 | 值 |
|---|---|
| Phase | dev |
| 优先级 | P1 |
| 负责人 | 待填 |
| 目标日期 | 待填 |
| 涉及子系统 | tool-adapters、assets、agents、format-hook、rules、discovery、project、conflicts、CLI、Web、文档 |

## 一句话描述

以单一 workbuddy 工具同时装配 .codebuddy 与 .workbuddy 双目录入口，按最小扩展原则覆盖 WorkBuddy Code CLI / IDE 与桌面端的规则、Skill、子代理和自动格式化 Hook

## 背景

WorkBuddy 仅在 AGENTS.md 上兼容现有项目规则，Skills、自定义子代理与自动格式化 Hook 均仅读取专属配置目录（CLI/IDE 为 .codebuddy，桌面端为 .workbuddy），且子代理目录拒绝外部软链接。按最小扩展原则新增统一 workbuddy 适配器，一次选择同时支持两端。

## 关键决策

- **统一入口与最小扩展原则（2026-12-08 用户确认）**：以单一 `workbuddy` 工具（别名 `codebuddy`、`codebuddy-code`、`workbuddy-code`）同时装配 `.codebuddy` 与 `.workbuddy` 两套目录（含全局 `~/.codebuddy` 与 `~/.workbuddy`），一次选择覆盖 WorkBuddy Code CLI / IDE 与桌面端。
  - **直接复用现有规范**：项目规则复用根 `AGENTS.md -> .agents/rules/AGENTS.md`（宿主在无 `CODEBUDDY.md` 时自动回退读取 `AGENTS.md`），不另建 `CODEBUDDY.md` 或 `WORKBUDDY.md`；不接管 MCP 与宿主内置记忆。
  - **最小扩展落地范围**：① 扩展 `src/tool-adapters.mjs`、`src/assets.mjs`、`src/agents.mjs`、`src/format-hook.mjs`、`src/discovery.mjs`、`src/project.mjs`、`src/conflicts.mjs` 支持单一工具的多根装配与状态聚合；② Skill 走 `mode: 'directory'` 软链接至 `.codebuddy/skills` 与 `.workbuddy/skills`（全局亦同）；③ Agent 走 `mode: 'mirror'` 生成单一 `.agents/.generated/workbuddy/agents/<name>.md`（`model: inherit` + `skills` 数组）并镜像为受管普通文件，绕开宿主外部软链接拦截；④ `my-format` Hook 合并写入 `.codebuddy/settings.json` 与 `.workbuddy/settings.json` 的 `Stop` 分组条目（`timeout: 30`）；⑤ `cleanup: []`，取消工具仅撤回受管文件与自有 Hook 条目，保留两套目录中的用户配置。

## 交付与状态

- 已完成实现与全量验收：309 项自动化测试、9 组浏览器回归、17 组安装包验收（含 Codex / Claude 真实发现）全部通过。
- Phase 为 `dev`，WorkBuddy 真实客户端发现、桌面端项目目录实测与独立代码评审留作后续核验项；实施记录见 [IMPLEMENTATION.md](dev/IMPLEMENTATION.md)。

## 上下文索引

- [素材索引](context/_INDEX.md)
- [WorkBuddy 规范与差异研究](context/WORKBUDDY_SPEC_RESEARCH.md)
- [固定版本基线](context/UPSTREAM_BASELINE.json)
- [实施与验收记录](dev/IMPLEMENTATION.md)
