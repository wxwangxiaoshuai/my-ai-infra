# 986: 接入 Google Antigravity 工程规范

| 项 | 值 |
|---|---|
| Phase | dev |
| 优先级 | P1 |
| 负责人 | 待填 |
| 目标日期 | 待填 |
| 涉及子系统 | tool-adapters、project、store、assets、rules、agents、format-hook、discovery、CLI、Web、文档 |

## 一句话描述

研究 Google Antigravity 官方自定义规范（规则、Skill、自定义子代理、Hook、MCP 与插件），在保留 .agents 唯一资产源的前提下支持 Antigravity 工具接入

## 背景

当前 my-ai-infra 已支持 Codex、Claude Code、Cursor、GitHub Copilot、MiniMax Code、Qoder CLI/CN 与 DeepSeek Harness。Antigravity 原生采用 .agents/ 作为工作区目录、~/.gemini/config/（及 App v2.36.0+/CLI v1.5.16+ 的 ~/.agents/skills/）作为全局目录，与本框架在规则与 Skill 上高度对齐，但在中立角色源碰撞、.agents/hooks.json 独立结构、Stop Hook 负载字段以及多段全局根路径上存在差异，需要先完成规范研究并接入。

## 关键决策

- **最小扩展原则（2026-12-04 用户确认）**：现有 `my-ai-infra` 规范已经足以满足 Antigravity 直接使用的能力保持原样，仅针对 Antigravity 专属且现有规范无法支持的能力做最小扩展。
  - **直接复用现有规范**：项目规则（`AGENTS.md -> .agents/rules/AGENTS.md`）、项目 Skill（`.agents/skills/`）、全局 Skill（`~/.agents/skills/`，App `v2.36.0+` / CLI `v1.5.16+` 原生发现）、MCP 独立文件装配边界；不新增 Antigravity Plugin 打包，也不额外在 `~/.gemini/config/skills/` 建软链。
  - **已落地最小扩展范围（2026-12-04 用户确认并授权随 `0.0.16` 正式版发布）**：① 登记 `antigravity`（别名 `agy`），`cleanup: []`；② 内置角色源 `assets/agents/*.md` 改用标准相对路径 `../skills/<name>/SKILL.md`（兼容旧版 `{{SKILL:name}}` 个人角色源），消除 `.agents/agents/` 占位符泄漏并直接复用于 Antigravity，全局 `~/.gemini/config/agents/` 暂不接入；③ 扩展 `src/format-hook.mjs` 支持 `.agents/hooks.json` 命名顶层对象 + 扁平 `Stop` 数组，并在 `assets/hooks/my-format/run.mjs` 补齐 Antigravity `Stop` 负载守卫。

## 交付与状态

- 已完成实现与全量验收：304 项自动化测试、9 组浏览器回归、17 组安装包验收（含 Codex / Claude 真实发现）全部通过。
- Phase 为 `dev`，Antigravity `Stop` Hook 真实事件触发与独立代码评审留作后续宿主核验项；实施记录见 [IMPLEMENTATION.md](dev/IMPLEMENTATION.md)。

## 上下文索引

- [素材索引](context/_INDEX.md)
- [Antigravity 规范与差异研究](context/ANTIGRAVITY_SPEC_RESEARCH.md)
- [固定版本基线](context/UPSTREAM_BASELINE.json)
- [实施与验收记录](dev/IMPLEMENTATION.md)
