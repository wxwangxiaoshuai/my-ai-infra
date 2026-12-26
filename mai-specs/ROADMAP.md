# 需求路线图

## 规划中

| 需求 | 标题 | 优先级 | 说明 |
|---|---|---|---|

## 进行中

| 需求 | 标题 | 优先级 | 说明 |
|---|---|---|---|
| 984 | [存量 OpenSpec 项目迁移](984-openspec-migration/BRIEF.md) | P1 | 规格：standard；review，两轮维护者复审阻塞项、383 项自动化测试、20 项端到端场景及 Antigravity 宿主 Skill 接续（`my-implement-code`、`my-review-code`）全部通过；Codex 等其余宿主按需补验。 |
| 985 | [接入腾讯 WorkBuddy 工程规范](985-workbuddy-adapter/BRIEF.md) | P1 | 单一 `workbuddy` 工具同时装配 `.codebuddy` 与 `.workbuddy`（含全局），复用 `AGENTS.md`，接入目录软链 Skill、受管镜像角色与双 `settings.json` 自动格式化；309 项测试、9 组浏览器与 17 组安装包检查（含 Codex/Claude 发现）通过；dev，WorkBuddy 真机宿主发现与独立代码评审待办。 |
| 986 | [接入 Google Antigravity 工程规范](986-antigravity-adapter/BRIEF.md) | P1 | 按最小扩展原则复用 .agents/ 规则、Skill 与项目角色，接入 .agents/hooks.json 自动格式化及 Stop 负载守卫；304 项测试、9 组浏览器与 17 组安装包检查（含 Codex/Claude 发现）通过；dev，Antigravity 真实 Stop Hook 事件触发与独立代码评审待办。 |
| 987 | [Windows 链接与共享规则兼容](987-windows-link-compat/BRIEF.md) | P1 | 规格：simple；Windows 上 init/doctor 正确识别 mai 自建链接与已有 CLAUDE.md→AGENTS.md 共享关系；review，Windows 11 与 macOS 全量 `npm run verify` 及安装包验收通过。 |
| 988 | [项目规则正文纳入版本管理](988-rules-source-tracking/BRIEF.md) | P1 | 规格：standard；装配的 .gitignore 受管区块不再忽略 .agents/rules/，已有项目同步时移除旧规则；review，macOS 全量 `npm run verify`（296 项）通过。 |
| 989 | [技术方案 HTML 审阅版宿主样式自适应与组件基座固化](989-adaptive-design-html/BRIEF.md) | P1 | 规格：standard；实现与本仓自举完成，含渐进式披露与视口懒渲染优化；294 项测试、9 组浏览器、14 组安装包检查通过；dev，独立代码评审及跨宿主模型行为评测待办。 |
| 990 | [Qoder 与 DeepSeek Harness 工程规范兼容](990-qoder-deepseek-harness/BRIEF.md) | P1 | 规格：standard；第二方案实现完成，保留 .agents 唯一源；291 项测试、9 组浏览器、14 组安装包检查通过；dev，独立代码评审及认证宿主验收待办。 |
| 991 | [接入 MiniMax Code 工具](991-minimax-code-adapter/BRIEF.md) | P1 | 规格：standard；按原生目录接入 Skill、规则、格式化 Hook 与用户级角色；实现与自动化验证完成，278 项测试及安装包验收通过；宿主真实发现待验。 |
| 992 | [统一快捷指令为 Skill](992-prompt-skills/BRIEF.md) | P1 | 规格：simple；review，四个工作流已统一为 Skill；276 项自动化、8 组浏览器、安装包及 Codex/Claude 发现通过，模型行为回归待验。 |
| 993 | [复用项目既有格式化规范的 Hook](993-project-format-hook/BRIEF.md) | P1 | 规格：standard；实现与自检完成，review；277 项自动化、7 组浏览器回归及安装包验收通过；真实宿主触发与独立代码评审待验。 |
| 994 | [技术债治理贯穿 SDD 与独立债务分析 Skill](994-technical-debt-governance/BRIEF.md) | P1 | 规格：standard；my-analyze-debt 与阶段短约束已实现，追加全局最优/MVP比较及用户选择；review，保留前次宿主限制与报告质量问题。 |
| 998 | [原子 Skill 与场景 Prompt 的自适应 SDD 流程](998-adaptive-sdd-workflows/BRIEF.md) | P1 | 规格：standard；按需求组合原子能力与模板，新增 simple Prompt，支持分阶段交付；实现与代码评审完成；242 项回归及安装包检查通过；30 个 Codex 场景与 W-01 复查通过，其余宿主待验。 |
| 999 | [初始化后四工具全部资产的斜杠入口发现与调用](999-cross-agent-slash-discovery/BRIEF.md) | P1 | 按四工具原生入口发现与调用；实现及自动化验证完成，Claude 调用与 Copilot 宿主验收待补。 |

## 已完成

| 需求 | 标题 | 优先级 | 说明 |
|---|---|---|---|
| 997 | [内置 Skill 只读与个人 Skill 独立存储](997-personal-skill-library/BRIEF.md) | P1 | 实现完成；226 项测试、浏览器及实际 npm 卸载重装验收通过。 |
| 996 | [取消 Coding 工具时清理专属目录](996-tool-directory-cleanup/BRIEF.md) | P1 | 实现完成；231 项测试与浏览器回归通过，目录整体归档清理，保留 .agents 真源。 |
| 995 | [统一内置资产初始化来源](995-unified-builtin-assets/BRIEF.md) | P1 | 实现与验证完成；全部内置资产使用当前包来源，个人定制保留，发布验收见发行记录。 |
