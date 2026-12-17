# 版本记录

## 0.0.17-beta.1 — 2026-12-08

- 本次为 patch beta 预发布，使用 npm `beta` 标签；稳定版 `latest` 保持 `0.0.16`。WorkBuddy 真机客户端内的实际发现与事件调度待用户在本地环境测试验证。
- 新增腾讯 WorkBuddy 统一工具适配（工具 ID `workbuddy`，别名 `codebuddy`、`codebuddy-code`、`workbuddy-code`），选中后同时装配 `.codebuddy` 与 `.workbuddy` 两套目录（含全局 `~/.codebuddy` 与 `~/.workbuddy`），一次选择覆盖 WorkBuddy Code CLI / IDE 与桌面端。
- 项目规则直接复用根目录 `AGENTS.md -> .agents/rules/AGENTS.md`；项目与全局 Skill 采用目录软链接；自定义子代理从单一 `.agents/.generated/workbuddy/agents/<名称>.md`（`model: inherit` + `skills` 数组）镜像为受管普通文件至两套目录，绕开宿主对外部软链接的拦截。
- 新增 WorkBuddy 自动格式化 Hook 支持：在 `.codebuddy/settings.json` 与 `.workbuddy/settings.json` 同步合并 `Stop` 分组条目（`timeout: 30`），保留两套目录的用户配置与其他 Hook；取消工具时采用受管文件撤回（`cleanup: []`），完整保留用户文件。
- 已发布到 npm `beta` 与 GitHub prerelease。309 项自动化测试、9 组浏览器回归、17 组实际安装包验收（含 Codex / Claude 真实发现）及发布后固定版本隔离 `npx` 验收全部通过；稳定版 `latest` 保持 `0.0.16`。

## 0.0.16 — 2026-12-04

- 新增 Google Antigravity 工具适配（工具 ID `antigravity`，别名 `agy`），按最小扩展原则直接复用 `.agents/` 规则、`skills/` 与 `agents/` 项目源文件，以及 `~/.agents/skills/` 全局 Skill（需 App `v2.36.0+` 或 CLI `v1.5.16+`）；取消选择时仅撤回受管记录，保留共享 `.agents/` 目录。
- 内置角色源（`assets/agents/*.md`）改用标准相对 Skill 链接 `../skills/<名称>/SKILL.md`（继续兼容旧版 `{{SKILL:名称}}` 个人角色源），消除 `.agents/agents/` 中未渲染占位符并使 Antigravity 直接可用。
- 新增 Antigravity 自动格式化 Hook 支持：按命名顶层对象与扁平 `Stop` 数组语义合并 `.agents/hooks.json`（保留用户其他命名 Hook 及 `enabled` 开关），并在 `my-format/run.mjs` 补充 `continuationActive`、`executionNum`、`fullyIdle`、`error` 与 `terminationReason` 守卫。
- 合入 `0.0.16-beta.1`、`0.0.16-beta.2` 与后续修复：MiniMax Code / Qoder CLI / Qoder CLI CN / DeepSeek Harness 适配、`my-render-design-html` 外链基座与 `my-create-prd` 零构建原型增强、Windows 链接与共享规则兼容、以及 `.gitignore` 受管区块保留 `.agents/rules/` 版本追踪。
- 已发布到 npm `latest` 与 GitHub Release。304 项自动化测试、9 组浏览器回归、17 组实际安装包验收（含 Codex / Claude 真实发现）及发布后固定版本隔离 `npx` 验收全部通过。

## 0.0.16-beta.2 — 2026-12-01

- 本次为 patch beta，使用 npm `beta` 标签；稳定版 `latest` 保持 `0.0.15`。
- 重构 `my-render-design-html`：将公共审阅样式（`review-base.css`）与交互运行时（`review-runtime.js`）及首次探测固化的宿主设计规范（`project-theme.json` / `project-theme.css`）收敛至目标项目 `mai-specs/_design/`，单篇 HTML 改为经典 `<link>` + `<script defer>` 精简外链，支持本地 `file://` 零构建直开。
- `my-render-design-html` 引入渐进式上下文披露（首次 5 文件白名单探测与 `_design/` 初始化拆分至 `references/host-theme-init.md` 按需读取），主规则精炼至 61 行、壳层模板缩减至 40 行；支持 `editorial`、`sidebar`、`pipeline`、`bento` 4 套版式原型、内置线性 SVG 图标（移除境外 Google Fonts 依赖）及按需加载的国内双源 CDN（主源 `registry.npmmirror.com` + 备源 `cdn.bootcdn.net`，覆盖 Mermaid、Highlight.js 与按需 Apache ECharts，附视口优先分片懒渲染与离线图源/数据表自动展开）。
- 同步优化 `my-create-design` 简版模板文件变更列指引与首次初始化 `_design/` 收尾报告。
- 增强 `my-create-prd` 及 PRD 模板：涉及页面布局或多状态交互时，默认在 `prototype/` 下产出贴合宿主设计规范的零构建静态 HTML 高保真原型与逐字一致的克制文案契约。
- 已发布到 npm `beta` 与 GitHub prerelease。294 项测试、9 组浏览器回归、14 组实际安装包检查及发布后固定版本隔离 `npx` 安装验证通过；稳定版 `latest` 保持 `0.0.15`。

## 0.0.16-beta.1 — 2026-11-25

- 本次为 patch beta，使用 npm `beta` 标签；稳定版 `latest` 保持 `0.0.15`。Qoder / DeepSeek 认证会话中的实际发现与事件调度继续单独验收。
- 包含此前合入的 MiniMax Code 适配：项目 Skill 目录软链、全局角色和格式化 Hook。
- 新增 Qoder CLI、Qoder CLI CN 与 DeepSeek Harness 工具选择，继续以项目 `.agents` 为唯一源。Qoder Skill 使用目录软链，角色使用受管普通镜像；DeepSeek 原生读取规则与共享 Skill。
- Qoder 国际/CN 项目入口与 Stop 注册去重，用户级目录分别装配；新工具取消时仅撤回受管文件，保留用户宿主目录和共享配置。
- CLI/Web 展示能力范围与宿主发现状态。DeepSeek 命名角色、自动 Hook 和 MCP 自动注册保持后续范围；Qoder 注释配置保留原文并提示处理。

- 已发布到 npm `beta` 与 GitHub prerelease。291 项测试、9 组浏览器回归、17 组实际安装包检查及 7 组发布后固定版本检查通过；稳定版 `latest` 保持 `0.0.15`。

## 0.0.15 — 2026-11-10

- 新增 `my-render-design-html`，将已有 Markdown 技术方案转成同目录同名的 HTML 审阅版，展示架构、数据模型、请求流程、变更文件和核心代码。
- `my-create-design` 写完方案及关联附录后默认生成或刷新 HTML。简版、标准版和方案修订均适用。明确只要 Markdown 时可跳过转换。
- 工作台的 SDD 主流程快捷选择同时选中设计和 HTML 渲染。已有固定 Skill 清单的项目可勾选渲染 Skill 后同步。
- 单文件模板提供图表、代码高亮和浅深主题支持，配色、字体、布局与首屏 SVG 可按方案调整。

- 已发布到 npm latest 和 GitHub Release。276 项自动化测试、8 组浏览器回归、17 组安装包检查及 8 组固定版本检查通过。

## 0.0.14 — 2026-10-25

- 四个快捷工作流统一为原生 Skill，移除 Prompt 资产类型与转接入口；init / sync 丢弃旧 Prompt 正文和入口，直接安装当前包的同名 Skill。

- 新增 `my-format` Hook：init / sync 检测项目根目录既有格式化配置，按所选工具合并主任务结束事件注册，复用仓库已有 format / fmt 脚本；缺配置、脚本或运行工具时跳过，不生成格式化配置。
- 原生 Hook 注册保留其他宿主设置，支持预览 revision、备份回滚和重复同步；执行脚本限制超时与并发，宿主信任和真实事件调用单独验收。

- 升级后在项目目录执行 `mai init`，旧 Prompt 正文与入口会被丢弃；四个同名快捷工作流以当前包的 Skill 为准。
- 宿主模型行为评测与格式化 Hook 的真实宿主事件调用继续单独验收。

- 已发布到 npm latest 与 GitHub Release；276 项自动化测试、8 组浏览器回归、17 组安装包及 7 组发布后固定版本检查通过。

## 0.0.13 — 2026-10-19

- 新增 my-simple-feature，按需求选择原子阶段、简版 PRD / 技术方案及分阶段交付；统一 simple / standard 档位、有效需求来源和阶段衔接。
- Feature 初始化支持 Profile 注册表及新旧 ROADMAP 表格，保留并发与回滚保护；修复注释/代码示例冒充有效 Profile 元数据及渲染后档位失效的问题。
- 技术方案增加供评审代码与按需附录；附录避让主文、登记产物和无关文件，并优先维护已有合法附录。
- 新增 my-analyze-debt 辅助 Skill，按证据分析持续成本，比较全局最优与 MVP 方案，依据用户选择推进；治理约束接入各阶段，支持独立安装和四工具适配。
- 验证范围与剩余行为缺口见发布说明：AC-21 全组、部分跨宿主场景和 994 R-05 尚未全部验收，不随发行标记完成。
- 已发布到 npm latest 与 GitHub Release；249 项自动化、7 组浏览器、16 组安装包及 5 组发布后固定版本检查通过。

## 0.0.12 — 2026-10-17

- 所有内置资产统一从当前发行包读取，init / sync 无需先 upgrade 即可使用最新 Prompt、Agent、Skill、Hook 与扩展资源；CLI / Web 统一标记来源并限制内置资产编辑。
- 旧个人库受管副本完整备份后退出生效目录，个人新增资产保持独立；runtime 整体刷新内置资产并备份旧目录，项目定制继续按冲突策略处理。

- my-ai-infra Skill 聚焦全局个人库与目标项目的资产维护，统一使用全局 mai 命令，明确内容创作、记忆及业务开发边界，补充项目定制、入库与装配验证用例。
- 同步本仓库的工具配置、规格工作区和开发规则，保留 AGENTS.md 共享链接并登记规则正文，确保独立克隆可用。

## 0.0.11 — 2026-10-17

- 更新仓库记忆初始化 Prompt，明确仓库级稳定参考与需求材料的边界，排除 SDD 需求文档清单，并移除子代理编排要求。
- CLI init/sync 与 Web 取消 Coding 工具后，整体备份并移除专属目录和旧版本残留；保留 `.agents` 真源与 GitHub 共享仓库配置，目录清理支持预览校验与失败回滚。

## 0.0.10 — 2026-10-17

- 区分内置 builtin 与个人 personal Skill，CLI / Web 标记来源，内置正文只读并拒绝同名导入；个人 Skill 完整导入独立个人库，升级和卸载均保留。
- 旧受管内置副本完整备份后退出个人目录；未知来源同名冲突保留现场。稳定 runtime 更新完整内置目录，避免旧资源残留。
- CLI / Web 初始化统一尊重显式清单；未配置时自动包含新增个人 Skill。
- 项目取消选择 Skill 或移除资产入口后，清理相应空目录；重新选择可重建文件和软链接，保留用户内容及工具根目录，清理失败时回滚。

## 0.0.9 — 2026-10-15

- Prompt 自动生成共享 Skill 入口供 ChatGPT/Codex、Cursor、VS Code Copilot 发现，Claude Code 使用同名 Skill 入口；安全迁移受管旧入口，保留唯一正文。
- init/sync/plan/doctor 增加逐工具资产发现清单，明确原生调用方式、配置缺口与宿主验证边界。
- 修复本仓库安装工具入口后 lint 误扫软链接的问题，保留分发源码的语法与链接检查。

## 0.0.8 — 2026-10-15

- 项目与全局安装统一使用 `.agents/skills`、`.agents/agents`、`.agents/prompts`、`.agents/hooks` 等同级目录，移除安装布局中额外的 `assets` 层。
- Codex/ChatGPT 的 `SKILL.md` 使用普通文件，修复项目 Skill 无法被宿主发现的问题；其他工具继续复用相对链接。
- `sync` 安全迁移旧目录，保留定制内容与未知文件，并维持冲突预览、备份和失败回滚。
- 增加当前目录、显式目标目录、中文和空格路径的初始化回归；发布验收可调用真实 Codex 引擎检查 Skill 发现。
- 增加仓库知识初始化 Prompt，完善项目备份管理和工作区使用说明。

## 0.0.7 — 2026-10-15

- 新增 `my-init-repo-memory` Prompt，按调研、核实筛选、编写、检查差异和交付五步生成或优化根目录 AGENTS.md。
- 提供中文七节成品示例，使用概况与命令表格、关键目录树及分组约束；保留有效项目规则和现有软链接。
- 补充调用说明、四工具装配回归及待执行的模型行为评测场景。


## 0.0.6 — 2026-10-15

### Changed

- README 补充 SDD 理念、中文开发者调优说明和 10 个内置 Skill 的用途索引。

- 首页主标语更新为“你的企业级AI Coding基建。”，围绕轻量、高效、深入优化、自进化、可定制扩展与经过真实场景检验展示产品卖点。
- 移除首页齿轮动画的暂停按钮，按指定参数提高密度与线宽；增强鼠标跟随的加速、反转和平滑恢复，保留离屏暂停与系统减少动态效果。

## 0.0.5 — 2026-10-15

- 补全 npm 的 GitHub 源码仓库、主页与问题反馈链接；仓库当前为 private。
- 更新产品定位与首页文案，增加可暂停的齿轮动画及离屏暂停。
- 增加全局命令别名 `mai`，与 `my-ai-infra` 共用入口；在目标目录执行 `mai init` 或 `mai web` 即使用当前目录，也可通过 `--project` 指定其他目录。
- 优化终端初始化与同步：彩色选择菜单、分阶段等待动画、文件统计、恢复记录和后续操作分层展示；重定向保留 JSON，支持 NO_COLOR 与静态进度降级。

- 独立维护于私有 GitHub 仓库，课程通过 submodule 引用；所有 Skill 唯一源统一为 `assets/skills/`，课程侧使用软链，构建不再复制外层 Skill。

- Web 默认进入产品首页，新增 100% 宽度的浅色橙色齿轮首屏动画（支持暂停、鼠标转速反馈和减少动态效果）、SDD 路径介绍及工作台入口；复用百小医设计 tokens 与自托管 Material Symbols 图标。
- 变更预览迁入宽屏弹窗，支持摘要、文件搜索、状态筛选、链接展开、冲突策略与固定操作栏；应用结果和后续提示留在弹窗内。
- 增加浏览器交互、响应式布局与 reduced motion 回归检查。


- 新增 my-auto-feature 与 my-auto-design 两条连续开发 Prompt，覆盖方案和代码评审、修复及测试验收；各工具通过相对软链复用 `.agents/assets/prompts/` 中的唯一正文。
- 补充快捷指令调用、Codex 全局入口限制、装配回归和行为评测场景。
- Prompt 简化为 `assets/prompts/<名称>.md`，正文用一句话编排 Skill；名称取文件名、描述放 frontmatter，安装器统一映射工具入口，无需逐条目录和 asset.json。

## 0.0.4 — 2026-10-14

- 增加 my-create-memory，按明确用户依据审慎提炼；弱信号跳过，重复偏好修订，推断候选等待确认。
- 增加 Markdown 全局/项目记忆、稳定项目绑定、worktree 复用、场景检索、并发写入与增长上限。
- 增加 Web 记忆编辑、确认、停用、删除和命中预览；7 个 SDD Skill 条件触发并发抽取，按宿主能力降级。

- 所有 AI 资产统一迁入 `assets/<类型>/`，项目和全局以 `.agents/assets/` 为唯一实体源；Codex 与其他工具均使用相对链接。
- Agent 中立源与派生格式集中管理，支持旧安装迁移和项目定制后重新生成。
- Prompt、Hook、MCP 和扩展类型通过 asset.json 共用导入、清单、编辑、安装、备份与冲突流程；CLI / Web 可编辑各类型入口。

## 0.0.3 — 2026-10-14

- 项目初始化与同步增加全面冲突预检，CLI 提供 merge / replace / 终止单选，默认 merge，支持 --conflict；Web 同步提供策略与逐项预览。
- 本地优先合并保留不同版本候选；replace 先备份，二进制与目录占位可恢复，正确的目录链接可复用，无法安全处理的路径明确报告部分完成。
- 配置及安装记录损坏、忽略标记异常可备份恢复；策略与文件内容共同参与预览校验，失败回滚文件类型和链接。

- 移除 my-verify-feature，保留 9 个内置 Skill、7 个 SDD 主流程步骤；验证证据纳入实现与代码审查，模板不再声明独立验收产物。
- 升级剔除旧配置中的该项，项目同步安全清理未修改的受管副本；保留个人修改、已有 Feature 路径契约和验收报告。仅选择退役项的配置可通过 CLI / Web 重新选择。

- my-review-code 按 Step 工作流重构，覆盖需求契约、系统影响、失败推演、证据核验与 P0/P1/P2 合并决策，支持 Feature、PR 和独立代码审查。
- 新增独立 code-review Agent，引用 my-review-code；随 setup、init、sync 为 Codex、Claude Code、Cursor 和 Copilot 安装对应原生格式及所需 Skill。
- 项目运行规则归入 .agents/rules/，原入口改为相对软链接；新建 AGENTS.md / CLAUDE.md 共用 AGENTS.md 唯一源，已有不同正文分别保留，不注入 SDD 流程。
- 缺失规则只为所选工具创建空文件；CLI 与 Web 提供对应工具初始化提示，支持初始化后的重新集中管理与不同正文的冲突保护。
- 旧版确认未修改的生成片段备份后清理，未知或修改过的内容保留并提示；旧共享源迁移后保留有效入口。
- .gitignore 改为增量补缺，支持缺失安装记录、已有标记、注释、CRLF 与显式反向规则。
- 冲突诊断包含逐项原因和处理指引，真实内容冲突退出 2；规范文档仍只补缺。

## 0.0.2 — 2026-10-14

- 重构方案评审为问题审视、风险识别、假设挑战、证据核验与结论收敛；新增独立 architecture-review Agent，引用 my-review-design Skill。
- setup、init、sync 按所选 Skill 装配关联 Agent，为四种工具生成原生格式，纳入资产升级、冲突保护与 doctor 检查。
- 初始化及全局 setup 的工具选择改为键盘多选菜单，方向键移动、空格切换、Enter 确认。
- 默认勾选已有工具偏好，支持全选/清空；Skill 默认全部装配，CLI 不再逐项询问。取消时恢复终端并停止安装。
- 项目规则与 Skill 实体统一存放在 .agents；其他工具逐文件建立相对软链接，全局入口也遵循同一规则。
- 旧版未修改受管副本备份后迁移，保留用户规则；修改冲突停止应用，失败时恢复原始文件与链接。
- 保留 --tools、--skills、--yes 和非交互调用方式。

## 0.0.1 — 首次发布

已公开发布为 `@easyuseai/my-ai-infra@0.0.1`，dist-tag 为 `latest`。

- 个人 Skill 库、项目偏好、四种 AI Coding 工具适配及本地配置工作台。
- 10 个内置 Skill，8 个可调整的 SDD 默认步骤；中文元信息和可追溯资源。
- SDD 工作区统一为 `mai-specs/`，安装器、Feature 初始化、路径检查及全部流程 Skill 使用同一目录规范。
- Feature 初始化由脚本计算三位编号：999 起逐次减一，低于 000 回到 999 并跳过占号，去掉 Feature- 前缀；冲突保留现场并等待用户选择。
- Feature 创建收敛为输入准备、只读预检和脚本执行；新增 `--check` 与 `--context`，由脚本完成素材归档、上下文索引和发布 ROADMAP 前的结果校验。
- 移除每个 Skill 必须包含 Eval 的校验要求及相应测试依赖，保留入口、脚本、模板与引用资源检查。
- Feature 初始化、项目冲突检查、备份、失败恢复和稳定全局 runtime。
- adaptive 橙色界面、透明 Logo、自托管图标、搜索与编辑保护。
- 版本查询、严格参数检查、交互式 Skill 选择与显式个人库升级。
- 发布前验证实际安装包，核对文档链接、资源、CLI 与 Web；分发文件采用白名单。

升级不会覆盖个人修改或自动同步全部项目。此前的 0.1–0.3 本地原型未在此项目的发布流程中登记为 npm 正式版本。
