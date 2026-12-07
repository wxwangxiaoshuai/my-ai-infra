# 素材索引 — 986

| 文件 | 类型 | 来源与原名 | 关键内容摘要 | 收集日期 | 派生自 |
|---|---|---|---|---|---|
| [ANTIGRAVITY_SPEC_RESEARCH.md](./ANTIGRAVITY_SPEC_RESEARCH.md) | md | Antigravity 官方文档、内置指南、本仓库源码及当前会话实测 | Antigravity 规范全览、16 个内置 Skill 体积合规审计、14 项工程差异（G-01~G-14）与三种接入方案对比 | 2026-12-04 | — |
| [UPSTREAM_BASELINE.json](./UPSTREAM_BASELINE.json) | json | antigravity.google/docs/changelog.md 与本地 git/资产审计 | 2026-12-04 固定版本基线快照（App v2.38.0 / CLI v1.5.16 / IDE v2.9.0 / 扩展 v1.14.0 / SDK v0.1.24 与本仓 0.0.16-beta.2） | 2026-12-04 | — |

## 关键发现

- Antigravity 四大端（App v2.38.0、CLI v1.5.16、IDE v2.9.0、IDE 扩展 v1.14.0）共用工作区 .agents/ 与全局 ~/.gemini/config/ 规范；App v2.36.0+ 与 CLI v1.5.16+ 额外发现 ~/.agents/skills/（同名时 ~/.gemini/ 优先）。
- 根软链 AGENTS.md -> .agents/rules/AGENTS.md 与 .agents/skills/*/SKILL.md 已在当前 Antigravity App 会话中实测自动加载；全部 16 个内置 Skill 体积均低于 24 KB / 800 行限制，4 个工作流 Skill 的 disable-model-invocation: true 字段与 Antigravity 原生对齐。
- 关键碰撞：Antigravity 原生直接扫描 .agents/agents/<name>.md，当前会话已将本仓含 {{SKILL:...}} 占位符的中立角色源误加载为子代理，且缺失 tools 白名单与 mainAgent/subagent 声明。
- Hook 差异：Antigravity 使用 .agents/hooks.json（顶层按命名 Hook 对象组织、Stop 为扁平数组），Stop 负载使用 continuationActive、executionNum、terminationReason、error、fullyIdle，现有 format-hook.mjs 与 my-format/run.mjs 均需适配。
- 基础设施边界：全局根 ~/.gemini/config 为两段路径，需适配 src/assets.mjs 的目录修剪边界并保持 cleanup: [] 以保护 .agents/ 唯一源与用户 ~/.gemini/config/ 配置。

## 开放问题

- 工具 ID 与别名定名：采用 antigravity（别名 agy），或采用 agy（别名 antigravity）？
- 项目级 .agents/agents/ 中立源碰撞处理策略：采用兼容改造让 .agents/agents/<name>.md 直接可供 Antigravity 执行，或将中立源迁移至独立源路径并由派生层输出原生角色，或在首批先限定全局角色？
- Antigravity 自定义子代理的权限边界：architecture-review 与 code-review 的 mainAgent 默认 true 或 false，tools 白名单如何设定（纯只读或允许写入评审报告），以及 skills 字段路径格式需在真实宿主验证。
- 全局 Skill 安装位置：统一链接到 ~/.gemini/config/skills（兼容 IDE 与旧版），或直接复用 ~/.agents/skills（依赖 App v2.36.0+ / CLI v1.5.16+）？
- 支持范围与分发形态：首批覆盖标准 .agents/ + ~/.gemini/config/ 文件装配并明确各端（App/CLI/IDE）支持边界，Antigravity Plugin（plugin.json）打包留作后续独立需求，还是纳入本 Feature？
- Hook 跨平台与子代理行为：Windows cmd /c 下 format-hook.mjs 的命令引号转义是否纳入本 Feature 一并处理；Antigravity 子代理结束时是否触发工作区 Stop Hook 需在真实宿主验证。
