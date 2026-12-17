# 素材索引 — 985

| 文件 | 类型 | 来源与原名 | 关键内容摘要 | 收集日期 | 派生自 |
|---|---|---|---|---|---|
| [WORKBUDDY_SPEC_RESEARCH.md](./WORKBUDDY_SPEC_RESEARCH.md) | md | workbuddy.ai、codebuddy.ai 官方文档及 @tencent-ai/codebuddy-code@2.190.0 源码分析 | WorkBuddy Desktop / Code CLI / IDE 双目录配置规范、软链限制、Hook 契约与最小扩展方案 | 2026-12-08 | — |
| [UPSTREAM_BASELINE.json](./UPSTREAM_BASELINE.json) | json | workbuddy.ai 变更日志与 npm @tencent-ai/codebuddy-code@2.190.0 快照 | 2026-12-08 固定版本基线快照（Desktop v5.11.4、CLI v2.190.0、IDE 5.0+ 与本仓 0.0.16） | 2026-12-08 | — |

## 关键发现

- WorkBuddy Code CLI / IDE 默认使用 .codebuddy/ 与 ~/.codebuddy/，WorkBuddy Desktop 用户级使用 ~/.workbuddy/ 且 CLI v2.48.0 起支持 .workbuddy/ 目录分离；用户确认统一为单一 workbuddy 工具，选中后同时装配双目录以覆盖两端。
- 项目规则直接复用根 AGENTS.md（CODEBUDDY.md 不存在时自动回退读取 AGENTS.md），无需另建 CODEBUDDY.md 或 WORKBUDDY.md。
- loadSkills() 不自动扫描 .agents/skills/ 或 .claude/skills/，但原生跟随目录软链接，适合 mode: directory 软链至 .codebuddy/skills 与 .workbuddy/skills（全局亦同）。
- discoverAgents() 仅扫描 <configDir>/agents/*.md，且 inspectAgentFile() 拒绝指向外部目录的软链接；parseListField() 同时兼容 JSON/YAML 数组和逗号分隔列表，支持 model: inherit，适合复用 mode: mirror 生成单一派生源并镜像到两套目录。
- Stop Hook 在 .codebuddy/settings.json 与 .workbuddy/settings.json 采用 Claude Code / Qoder 同款分组 schema（timeout 单位秒），my-format/run.mjs 已处理 permission_mode=plan 与 stop_hook_active。

## 开放问题

- WorkBuddy Desktop 真实客户端在编程（CE）模式下打开本地仓库时实际读取 .workbuddy/ 或 .codebuddy/ 以及 Stop Hook 调度，待在真机客户端中补充实测核验（保持 hostVerified: false）。
