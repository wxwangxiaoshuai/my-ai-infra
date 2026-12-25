# 使用指南

全局安装 `npm install --global @easyuseai/my-ai-infra@0.0.6` 后，在目标项目目录执行 `mai init` 初始化，执行 `mai web` 启动该项目的本地工作台。`mai` 与 `my-ai-infra` 共用入口，所有命令和选项均可互换。

`init` / `sync` 在终端中按配置选择、冲突检查、备份应用三个阶段展示进度，完成后分别列出文件统计、恢复记录、资产入口与下一步操作。工具菜单支持彩色焦点与选中标记；执行阶段使用等待动画。设置 `NO_COLOR=1` 关闭颜色，`TERM=dumb` 关闭颜色和等待动画；标准输出重定向时保留 JSON，不输出动画。`plan` / `--dry-run` 继续输出完整 JSON 预览。

## Web 首页与变更预览

运行 `mai web` 后，使用终端链接打开首页。点击“配置当前项目”或“进入工作台”开始操作；侧栏“首页”可随时返回介绍页。

在项目页选择工具与 Skill，点击“预览变更”打开独立窗口。顶部可切换冲突策略，摘要显示各类型文件数量；搜索与显示范围用于筛选明细，链接目标可展开查看。更改策略后需重新预览，“应用到项目”始终使用当前预览。应用过程中等待结果，完成后在同一窗口查看后续初始化提示及恢复记录。

Esc、关闭按钮和遮罩可关闭预览，返回配置继续调整；正在应用时暂时禁止关闭。首页使用全宽浅色背景与深浅橙色齿轮动画，鼠标向右移动会明显加速，向左移动可减速并反转，停下后平滑恢复基础转速。动画遵循系统减少动态偏好，离开首屏后暂停。

## 命令与退出码

| 命令 | 作用 | 主要选项 |
|---|---|---|
| `init` | 初始化或同步一个项目 | `--project`、`--tools`、`--yes`、`--dry-run` |
| `plan` | 只读查看差异 | `--project`、`--tools` |
| `sync` | 显式同步一个项目 | `--project`、`--tools`、`--dry-run` |
| `doctor` | 检查安装漂移 | `--project` |
| `config` | 查看项目配置 | `--project` |
| `catalog` / `asset list` | 查看可用资产 | `--home` |
| `defaults` | 查看或修改新项目默认项 | `--tools` |
| `setup` | 安装/更新全局入口 | `--tools`、`--yes` |
| `upgrade` | 更新内置 runtime，保留个人资产 | `--home` |
| `asset import PATH` | 导入文本 Skill 包 | `--home` |
| `asset edit NAME` | 修改正文并备份 | `--file`、`--home` |
| `web` | 启动本地配置器 | `--project`、`--port`、`--home` |
| `migrate openspec` | 预览或提交 OpenSpec 迁移 | `--change`、`--changes`、`--active`、`--all`、`--dry-run`、`--revision` |
| `migrate recover` | 预览或提交中断迁移的恢复 | `--dry-run`、`--revision` |

`init`、`plan`、`sync`、`doctor`、`config`、`catalog`、`defaults`、`setup`、`upgrade`、`asset`、`agents`、`memory` 和 `web` 支持 `--home`。`--help` / `-h` 查看帮助，`--version` / `-v` 查看版本。无效参数和额外位置参数会报错。返回 `0` 表示成功或迁移无操作，`1` 表示参数错误、意外错误或 doctor 发现未初始化/安装漂移；项目内容冲突、迁移阻塞、过期 revision、待恢复和 Feature 初始化冲突返回 `2`。报错包含路径、原因及只读 plan 的处理指引。迁移与恢复都支持 `--project`，并需要在 `--dry-run` 与 `--revision` 中选择一项。迁移额外需要一个范围选项。

路径含空格时加引号。项目目录必须已经存在；无 `--project` 时使用当前目录。个人库和目标项目必须分开，不能互相嵌套。

```bash
my-ai-infra init --project "/path/to/my repo" --home "/path/to/personal assets"
my-ai-infra web --project "/path/to/my repo" --home "/path/to/personal assets" --port 0
```

## 选择工具与 Skill

工具值为 `codex`、`claudecode`、`cursor`、`copilot`、`mcode`、`qoder`、`qodercn`、`dsh`、`antigravity`、`workbuddy`；CLI 也接受 `claude`、`claude-code`、`github-copilot`、`minimax`、`minimax-code`、`qoder-cn`、`deepseek-harness`、`agy`、`codebuddy`、`codebuddy-code`、`workbuddy-code`。

交互式 `init` / `setup` 只展示工具多选菜单：↑/↓ 移动、空格切换选中、`a` 全选/清空、Enter 确认。已有工具偏好默认勾选；至少保留一项。Esc 或 Ctrl+C 取消，取消时不安装资产、不写入项目。未保存固定 Skill 清单时，CLI 与 Web 新项目默认选择所有可用 Skill，包含新增个人 Skill；显式保存过 Skill 清单或已有项目配置时沿用清单，`--skills` 可显式覆盖。标准输入或输出未连接终端时沿用相同规则。项目 `init` / `sync` 的 `--yes` 跳过工具和冲突策略选择，默认按 merge 处理；可通过 `--conflict merge|replace|abort` 明确指定策略。全局 `setup` 仍保护工具入口的同名修改并报告冲突。

配置 `.my-ai-infra.json` 只有三个字段：

```json
{
  "version": 1,
  "tools": ["codex", "copilot"],
  "skills": ["my-create-feature", "my-create-prd", "my-implement-code"]
}
```

工具与 Skill 列表不能为空。名称与兼容别名以 `catalog` 输出为准；`my-create-code` 等旧名解析到 canonical 名，不重复安装。未知配置字段会被拒绝。

仅设置工具偏好时保留自动发现模式，defaults.json 用 `allSkills: true` 记录；显式设置 `--skills` 或在 Web 保存 Skill 选择时固定清单。旧 defaults.json 没有该标记时按固定清单保留。

## 维护个人资产

所有资产（Skill、Agent、Hook、MCP 和扩展类型）统一分为 `builtin`（内置）和 `personal`（个人），独立于 SDD、辅助等 category。来源由工具依据内置清单与存储位置判定，SKILL.md 自报 origin 不改变分类。

| 来源 | 位置 | 维护方式 |
|---|---|---|
| 内置 | 当前 npm 包的 `assets/<类型>/` | CLI / Web 只读，随包版本更新 |
| 个人 | `~/.my-ai-infra/assets/<类型>/` | 从项目导入或 Web 新建，独立持久保存 |
| 项目副本 | 项目 `.agents/<类型>/` | 可按项目定制，显式 sync 更新 |

`--home`、`MY_AI_INFRA_HOME`、默认 `~/.my-ai-infra` 依次确定个人库。稳定 runtime 内的内置资源由工具管理，不作为个人编辑源。内置 Skill 定制如需复用，先复制为新名称，同时修改目录名、frontmatter name 及相关内部引用，再导入个人库。新建 Skill 默认使用中文元信息：

```yaml
---
name: "my-review-api"
description: "对照接口契约审查实现及测试。"
compatibility: "需要目标项目接口规格与当前代码。"
metadata:
  author: "andy"
  source: "assets/skills/my-review-api/SKILL.md"
---
```

名称为 1–64 个小写字母、数字和单连字符，头部 name 与目录名相同。自有资产默认 `my-动作-对象`，第三方资产保留原作者与来源。`metadata.source` 记录源入口，内置资产使用 npm 包根目录的相对路径。

读取器支持 JSON 兼容的双引号字符串、单引号字符串、旧版无引号及折叠/字面量多行说明；它读取必要字符串字段，不提供任意 YAML 对象解析或代码求值。文档产出用 `create`，实现用 `implement`，审查用 `review`。

```bash
mai asset import .agents/skills/my-review-api
my-ai-infra asset edit my-review-api --file /path/to/updated-SKILL.md
```

导入完整目录，包含 scripts、references、模板与 evals。导入与内置名称（含兼容别名）或已有个人 Skill 同名时停止，禁止覆盖。列表自动发现新增个人 Skill，无需修改 catalog/skills.json；导入后新项目按默认清单选择规则装配。个人正文编辑会校验最新摘要并备份旧内容；内置正文保存请求由服务端拒绝。正文编辑不处理附属资源，修改资源时应保留恢复副本。二进制资源和符号链接不在自定义导入范围内。Web 显示“内置 / 个人”来源；内置正文只读，个人 Skill 支持搜索、新建、正文编辑、未保存保护与 Ctrl/⌘+S；在另一页面编辑默认偏好不会同步全部项目。

## 升级与恢复

`0.0.3` 移除 `my-verify-feature`，旧选择会自动剔除该项。项目同步时，未修改的受管文件可安全移除，修改过的副本会报告冲突；个人库原文件、已有路径契约及验收报告保留。若配置中只剩该项，使用 `sync --skills my-review-code` 或在 Web 选择可用 Skill 后应用；工具不会自动替换成其他步骤。

固定版本可重现安装；使用 `@latest` 明确获取后续版本：

```bash
npx --yes @easyuseai/my-ai-infra@latest upgrade --home /path/to/personal
npx --yes @easyuseai/my-ai-infra@latest plan --project /path/to/repo --home /path/to/personal
npx --yes @easyuseai/my-ai-infra@latest sync --project /path/to/repo --home /path/to/personal
npx --yes @easyuseai/my-ai-infra@latest doctor --project /path/to/repo --home /path/to/personal
```

所有内置资产直接使用当前运行的发行包，`init` / `sync` / `setup` 均生效，无需先运行 `upgrade`。个人新增资产不参与 npm 升级。项目中未修改的受管副本自动更新；已定制的项目副本沿用 `merge / replace / abort` 冲突策略，默认 `merge` 保留本地内容并保存候选。新包引入的内置名称与个人资产重名时，报错并保留现场，需要先将个人资产改名。

旧版本可能在个人库 `assets/<类型>/` 或旧 `skills/`、`agents/` 中留下内置副本。工具通过 `bundle-state.json` 识别历史受管副本；只读列表/预览显示 `legacyCopies` 及 `skillMigrations` / `assetMigrations`。写入流程将旧文件或整个目录原样移到 `backups/builtin-skills-*` / `backups/builtin-assets-*`，返回备份绝对路径。定制正文与附属资源完整保留，请改名后重新导入。缺少可信来源记录的同名资产报告冲突，保留原文。

`upgrade` 刷新稳定 runtime 并迁移历史副本，不自动同步项目；`init` / `sync` / `setup` 也会刷新 runtime。runtime 的全部内置资产整体替换，旧资源移入 `backups/runtime-assets-*`，避免已删除资源残留。早期版本的 `backups/bundle-update-*`、`backups/runtime-skills-*` 仍可用于恢复。个人正文修改和命名迁移也有各自备份。项目更改的旧文件与 journal 位于全局存储的 `projects/<项目真实路径的 SHA-256>/backups/`。恢复时先停止相关写入，按具体操作备份核对文件与安装记录，再重新 plan；保留 journal。

安装包降级不会自动回滚个人正文与项目文件；恢复具体资产后，再用所需版本预览并同步。没有一键清空个人库或卸载所有项目文件的命令。`npm uninstall --global @easyuseai/my-ai-infra` 仅移除 npm 包与命令，个人资产、稳定 runtime、工具入口和项目文件保留。重新安装后读取同一个个人库即可恢复个人 Skill 列表；个人库清理需要用户显式执行。

Web 升级后需重启进程。全局入口已经绑定个人 runtime；若需修改全局工具选择，使用相应版本重新 setup。不能将个人 runtime 当源码发布仓库。

## 新建需求的目录编号

my-create-feature 的脚本在 mai-specs/ 下创建 NNN-<slug> 需求目录，编号从 999 递减，低于 000 回到 999，并跳过现有目录与索引占用的编号。AI 无需计算编号，直接使用脚本返回的 ID 和路径。旧命名等冲突由脚本报告，不自动迁移或覆盖已有需求。

脚本评测入口：node --test test/feature-init.test.mjs test/feature-layout.test.mjs，覆盖顺序编号、循环与占号、冲突保留、并发及错误恢复。

## 从 OpenSpec 迁入

在含有 `openspec/` 的项目目录执行 `mai migrate openspec`。命令先只读预览，再用本次预览末尾的 `revision` 提交。`--dry-run` 与 `--revision` 不能同时使用。`--change`、`--changes`、`--active`、`--all` 只能选一个。无 `--project` 时使用当前目录。

| 范围 | 写入结果 |
|---|---|
| `--change ID` | 导入一个活动 change。OpenSpec 继续维护现行规格和 `openspec/changes/archive/`。 |
| `--changes ID ID...` | 一次导入至少两个活动 change。空格或逗号都可以。任一项阻塞则整批不写。 |
| `--active` | 导入当前全部活动 change，不包含 `archive/`。 |
| `--all` | 活动 change 与已归档 change 都按 MAI 布局建立或复用 Feature；已归档 change 的 Phase 为 done。不复制现行规格目录或归档原文目录。 |

```bash
mai migrate openspec --help
mai migrate openspec --change add-login --dry-run
mai migrate openspec --changes add-login add-search --dry-run
mai migrate openspec --changes add-login,add-search --dry-run
mai migrate openspec --active --dry-run
mai migrate openspec --all --dry-run
mai migrate openspec --change add-login --revision HASH
mai migrate recover --dry-run
```

预览 JSON 写到 stdout，`revision` 和可复制的提交命令放在结果末尾。终端还会给出只读预览摘要，最后一行是提交命令；提交成功后 `submit` 为 `null`，仅输出完成摘要。输出被重定向时只保留 JSON。不可提交时不打印提交命令，并退出 2。没有活动 change 的 `--active`，以及 `changes/` 里没有活动 change、归档 change、已有导入映射和其他条目的 `--all`，报告无可迁移项并退出 0。无可迁移 change 时若 `changes/` 下存在非 change 文件，或 `--all` 遇到软链接、特殊文件、没有顶层提案/设计/任务/差量而只包含嵌套 change 的目录时，列出路径并阻塞，不建立 Feature，也不接管维护权。`--changes` 必须带上至少一个 ID，缺少取值时退出 1。找不到指定的活动 change，或提交过期 revision 时退出 2。同时选择两种范围属于参数错误，退出 1。这些情况均不会写入文件。

每个活动 change 按 MAI 布局对齐，原 `openspec/` 保持只读：

| OpenSpec 材料 | MAI 位置 |
|---|---|
| `proposal.md`，以及差量里的 Purpose、ADDED、MODIFIED、REMOVED、RENAMED 和场景 | `mai-specs/NNN-slug/spec/PRD.md` |
| `design.md` 与 `tasks.md` | `mai-specs/NNN-slug/design/TECH_DESIGN.md` |
| 其他附件 | `mai-specs/NNN-slug/context/`，并记入 `context/_INDEX.md`。源 `_INDEX.md` 作为 `_INDEX.openspec.md` 保存 |
| `.openspec.yaml`、`openspec/config.yaml` | 不写入 Feature |

提案的 Why、What Changes、Capabilities、Impact，以及设计的 Context、Goals、Decisions、Risks、Migration Plan，分别进入 PRD 和技术方案的对应章节。任务勾选保持原样。BRIEF 登记三项接续入口：有效需求来源 `spec/PRD.md`、技术方案 `design/TECH_DESIGN.md`、当前任务。当前任务指向第一项未勾选任务；源任务变化并重新提交后，这一节会更新。后续阶段沿用现有 Skill，按 BRIEF 里的这些链接继续，不在阶段 Skill 中增加 OpenSpec 专用说明。提案列出的能力与 `specs/<能力>/spec.md` 不一致时，预览给出警告，仍可提交。

`--all` 把活动 change 和已归档 change 都按上表对齐为 Feature。已归档 change 的 BRIEF Phase 为 `done`，登记在 ROADMAP 的已完成。首次导入的活动 change 为 `draft`，登记在规划中。同 ID 的活动项和归档项分别登记；活动目录已移入归档时复用原 Feature。迁移不创建 `mai-specs/specs/` 或 `mai-specs/history/`。差量只写入对应 Feature 的 PRD，不回放进 `openspec/specs/`。切换完成后，`--change`、`--changes`、`--active` 会退出 2；再次 `--all` 不改写已迁入的 Feature。

Feature 编号从 999 递减，同一次提交内按 change ID 排序占用。实际目录以预览 JSON 的 `feature` 字段为准，例如 `mai-specs/997-add-login/`。重复导入复用原编号。迁移状态记录每个生成产物的摘要，包括源材料缺失时生成的 PRD 和技术方案。源和有基线的目标同时变更时，预览会阻塞。旧状态未记录摘要的已有目标也受保护，只在其与本次生成结果一致时继续。

状态在 `mai-specs/.mai-migration/state.json`，应纳入版本库。同目录的 `.gitignore` 排除 `pending/`。工作区锁是 `mai-specs/.feature-init.lock`，只在写入期间存在。执行期间暂停编辑预览列出的文件。写入中断时先执行 `mai migrate recover --dry-run`；有待恢复事务时，预览末行会给出可直接执行的恢复命令，没有未完成事务时说明无须恢复。常见阻塞见 [故障排查](troubleshooting.md)。

## 单一内容源与已有项目兼容

项目使用 `.agents/<类型>/` 保存资产，`skills/`、`agents/`、`hooks/` 等目录并列。Codex、DeepSeek 与 Antigravity 直接读取 `.agents/skills/` 源文件，其他工具的 Skill 目录使用相对软链接入口。全局 setup 使用用户主目录 `.agents/`（Antigravity App `v2.36.0+` 与 CLI `v1.5.16+` 原生发现 `~/.agents/skills/`）。个人库与分发包采用 `assets/<类型>/`，完整扩展清单见 [统一资产管理](../assets/README.md)。

MiniMax Code 拒绝软链接的 `SKILL.md`，因此它的入口是整个 Skill 目录的相对软链接：项目内为 `.minimax/skills/<名称>` → `../../.agents/skills/<名称>`，全局为 `~/.minimax/skills/<名称>` → `../../.agents/skills/<名称>`，正文仍是 `.agents/skills/<名称>/SKILL.md` 的普通文件，用户修改后各入口立即同步。宿主侧读取项目目录时依赖外部技能根 `workspace-minimax`（默认开启）；该来源关闭时项目内 Skill 不再被发现，可改用全局 setup。MiniMax Code 只在用户数据目录注册自定义 Agent，项目内不装配角色入口。

Qoder 国际/CN 共用项目 `.qoder/skills/<名称>` 目录软链，用户级分别使用 `~/.qoder`、`~/.qoder-cn`。角色采用从 `.agents/agents` 生成的普通文件镜像；DeepSeek 原生读取共享源，命名角色和自动格式化暂未接入。版本、发现开关、自定义目录和刷新方式见 [Qoder / DeepSeek 接入](qoder-deepseek.md)。

WorkBuddy 统一为一个工具选项，同时装配 `.codebuddy` 与 `.workbuddy` 两套目录入口以覆盖 WorkBuddy Code CLI / IDE 与桌面端：项目与全局 Skill 采用目录软链（`.codebuddy/skills/<名称>`、`.workbuddy/skills/<名称>` 及对应 `~/.codebuddy/skills`、`~/.workbuddy/skills`），角色采用从 `.agents/.generated/workbuddy/agents/` 生成的受管普通文件镜像（避开外部软链接拦截），项目规则直接复用根目录 `AGENTS.md`。

项目规则正文由项目作者维护，不注入 SDD 正文或共享流程引用。已有不同正文的 AGENTS.md、CLAUDE.md 和 Copilot 原生规则分别备份、迁移到 .agents/rules/ 下的独立文件，原入口改为相对软链接。已有根规则即使对应工具未选中也迁移。新建 CLAUDE.md 时，AGENTS.md 是唯一内容源，两个根入口都直接链接 .agents/rules/AGENTS.md；已有 CLAUDE.md 软链接到根目录 AGENTS.md，且 AGENTS.md 是普通文件或受管链接时，同样按共享处理；只选 Claude Code 也创建此中心文件和 AGENTS.md 入口，后续新增 Claude Code 同样复用已有 AGENTS.md。未选 Claude Code 时不新建 CLAUDE.md；Copilot 对应 .github/copilot-instructions.md，继续独立管理。切换偏好保留已有规则与入口，删除安装记录后也能识别并保留共享关系。

CLI 输出 JSON 的 nextSteps 记录空规则的初始化提示，成功应用后也在终端单独显示；Web 在预览和成功提示中显示。Codex / Claude Code 在各自会话中执行 /init；Copilot 执行 copilot init；Cursor 使用 Agent 对话补全 AGENTS.md。具体命令及官方说明见 [项目规则入口](#项目规则入口)。安装器不自动运行这些命令；doctor 健康表示安装一致，空规则仍需用户补全。

通过规则软链接编辑内容会更新中心文件，sync 保留这些正文修改。如果外部工具把空规则链接替换成普通文件，sync 会将新正文归入中心文件并恢复链接；中心文件与入口均有不同非空内容时，默认 merge 保留中心正文，把入口原文归档为 local/ 候选，再恢复链接。选择 abort 时保留现场并退出 2。中心文件仍有内容而入口副本为空时，保留中心正文。

CLI 与 Web 在未保存固定清单时默认安装全部可用 Skill；显式默认清单与项目配置优先，sync 保留项目选择。--skills 可指定本次清单，不参与交互选择。

.gitignore 增量补缺并去重，保留已有规则、注释、换行和显式反向规则。受管区块不忽略 .agents/rules/，根目录规则链接与其正文一起进入 Git；同步时会移除旧版写入区块内的 /.agents/rules/，区块外的规则保持原样，旧版为保留正文手动添加的反向规则可按需删除。删除安装记录后留下的旧片段不会仅因没有旧 hash 而阻止安装。项目规格文档只补缺，已有正文保留。CLI 与 Web 默认 merge，交互终端发现冲突时提供 merge / replace / 终止单选。使用 --conflict 显式指定策略；--yes 或非交互环境采用默认 merge。plan 返回 conflicts、review、skipped、complete 与逐项 resolution，链接项包含 target。冲突内容的恢复方式与不同类型处理见 [初始化冲突处理](#初始化冲突处理)。

merge 以本地优先的目录合并补齐资产，同名不同正文保留候选；脚本和结构化文件不盲目拼接。合并后保留的本地资产记录 preserve 标记，普通同步和 doctor 尊重这些项目定制；显式 replace 才重置它们。安装状态无效时备份后重建，不使用未经校验的旧路径删除文件。merge 会备份损坏的忽略标记，再保留其他内容并重建有效标记。目录或二进制占位归档后装配，未知父目录链接保持原状并跳过依赖入口；此时部分配置可应用，但 complete 为 false，CLI 退出 2，doctor 不宣称健康。

旧版 SDD 片段只有与公开 0.0.1/0.0.2 的生成正文摘要相符，或与原安装记录 hash 相符，才会备份后清理。标记不完整、重复或正文有无法确认的修改时保留并提示；不要通过删除整个目录来掩盖差异。已知旧规则共享链接迁移到 .agents/rules/ 下各自的文件，再移除旧共享源。旧生成内容清理后为空时，按所选工具保留空中心文件与有效入口。安装器不扫描或修改任意其他项目规则文件。

项目状态使用 version 4，可读取 version 1/2/3 的旧记录。旧 `.agents/assets/` 布局通过 `mai plan` 预览、`mai sync` 迁移；备份旧内容并保留项目定制，仅删除迁移后为空的旧目录。备份目录 journal 保存 before/after 类型、原文或链接目标；恢复时同步核对安装记录。降级到旧版本不会自动恢复已清理的旧 SDD 片段。

含新工具 ID 的配置在旧版 mai 中会报未知工具；降级前使用新版本撤回新入口并保存兼容配置，或恢复升级前备份。

复制项目时保留符号链接；Windows 需要文件软链接权限。系统拒绝创建链接时，安装器报错并回滚。


`asset list` 列出所有类型，`--type` 可筛选。`asset import PATH --type agents` 导入中立角色文件。Hook、MCP 和新类型通过 `asset import DIR --type TYPE` 导入带 `asset.json` 的目录。`asset edit NAME --type TYPE --file PATH` 和 Web 资产页编辑该资产入口；修改后显式同步目标项目。快捷工作流通过普通 Skill 导入；扩展资产按清单声明安装。旧 Prompt 的丢弃行为见[工作流 Skill](workflow-skills.md#旧-prompt-清理)。

## 同一个测试 Skill 在不同阶段调用

[my-create-test-plan](../assets/skills/my-create-test-plan/SKILL.md) 聚焦业务验收与测试缺口，按用户意图和信息成熟度选择本次工作，增量维护一份 `TEST_PLAN.md`。

| 调用时机 | 示例请求 | 主要产出 |
|---|---|---|
| 需求和设计阶段 | 用 my-create-test-plan 梳理 999-search 的业务验收场景 | 场景、可观察预期与待确认项 |
| 开发中或提测前 | 对照已有测试，为 999-search 补齐 AI 可执行的业务用例 | 已有覆盖引用、待验用例与执行条件 |
| 需求或实现变化后 | 更新 999-search 受本次变更影响的用例 | 局部更新与需要复验的范围 |
| 明确执行验收 | 用 my-create-test-plan 对 999-search 当前版本执行业务验收 | 实际结果、证据与未覆盖部分 |

示例编号替换为实际 Feature 路径。单元、组件、常规接口及必要集成测试由实施流程完成；本 Skill 引用覆盖和结果，缺失时列补测项，不再生成一套同义用例。纯后端的完整业务链路也可单独验收。

只规划时无需额外安装工具；执行 Web 验收复用宿主浏览器能力，缺少时才补一套浏览器适配。只请求方案不启动测试或浏览器。计划完成、测试通过与项目批准分别处理，保持原 Phase。

### 相关环节的提醒与独立执行

`my-create-prd`、`my-create-design`、`my-review-design`、`my-implement-code` 和 `my-review-code` 会在各自流程中检查业务测试缺口。有需要时说明建议动作与理由，已有覆盖或已安排的任务不重复提醒。

确定开展且授权覆盖后，默认通过宿主 SubAgent 独立运行 `my-create-test-plan`，主任务继续无依赖的工作；只有影响当前判断的必要证据保持待办或阻塞。规划授权与实际验收授权分别判断。产物、输入基线、资源隔离、结果回收及能力不足时的处理统一遵循 [独立委派约定](../assets/skills/my-create-test-plan/references/delegation.md)。该约定使用现有 SubAgent 能力，不新增必装角色。

## 个人长期记忆

`0.0.4` 新增 `memory get / recall / bind / put / save / delete` 与 Web“个人记忆”。项目配置可包含稳定 `projectId`，只在首次绑定时生成；普通 sync 保留它。全局偏好配置 defaults.json 继续仅保存工具与 Skill 选择。完整说明见[个人记忆指南](memory.md)。

## 项目规则入口

空规则由项目作者在目标项目中初始化；安装器负责集中存放与软链装配。

- Codex：启动 `codex` 后执行 `/init`，补全 AGENTS.md（[官方命令说明](https://developers.openai.com/codex/cli/slash-commands)）。
- Claude Code：启动 `claude` 后执行 `/init`，补全 CLAUDE.md（[官方命令说明](https://code.claude.com/docs/zh-CN/commands)）。
- Cursor：在 Agent 对话发送“请读取仓库，补全根目录 AGENTS.md 中的项目运行原则、命令和约束”（[规则支持](https://cursor.com/docs/context/rules)）。
- Copilot：执行 `copilot init`，或在 CLI 会话执行 `/init`（[官方命令说明](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference)）。
- MiniMax Code：启动 `mcode` 后执行 `/init`，补全根目录 AGENTS.md（[官方文档](https://agent.minimax.cn/docs/llms.txt)）。

Qoder CLI / CN、DeepSeek Harness、Antigravity 与 WorkBuddy 可在会话中显式请求读取仓库并补全根目录 AGENTS.md（WorkBuddy 项目内存在 `CODEBUDDY.md` 时会优先读取它）。

文件已存在时，可让对应工具补全已有内容。新建的 AGENTS.md 与 CLAUDE.md 共用源，Codex、Cursor、MiniMax Code 可选一个生成原则；原有独立规则保持独立。通过现有链接写入后内容立即集中生效；如果初始化工具将空链接替换成普通文件，执行 `my-ai-infra sync --project .` 重新归入中心目录。已有两份不同的非空内容时，先合并差异后再同步。

## 初始化冲突处理

取消选择 Skill 时，会删除对应受管文件，并从深到浅清理因此变空的资产目录和工具入口目录；重新选择时重建文件与相对软链接。仍在使用的工具目录内，用户自行添加的文件、目录和外部链接保留，修改过的受管文件继续遵循冲突策略。

已初始化项目取消 Coding 工具后，CLI `init` / `sync` 与 Web 应用变更会整体备份并移除未选工具的专属目录：Codex 的 `.codex/`、Claude Code 的 `.claude/`、Cursor 的 `.cursor/`、MiniMax Code 的 `.minimax/`。目录内的本地配置、未登记文件和空目录一并归档；再次同步也会清理旧版本残留。`.agents/` 中仍选用的 Skill、Agent、规则和已安装的扩展源保留，未启用工具的派生 Agent 格式可移除。首次初始化不清理未选工具的已有目录。

Qoder / CN / DeepSeek / Antigravity / WorkBuddy 采用受管文件撤回：用户宿主根目录和未登记文件保留，`.qoder/settings.json`、`.agents/hooks.json`、`.codebuddy/settings.json` 与 `.workbuddy/settings.json` 只撤回框架自己的格式化条目。Qoder 国际/CN 任一端仍被选择时，共享项目入口保持；全局 setup 沿用增量安装语义。

GitHub Copilot 清理 `.copilot/`、`.github/skills/`、`.github/agents/`、`.github/prompts/`、`.github/instructions/` 和专属规则入口；`.github/`、工作流及其他仓库配置保留。共享 `.github` 若为未知目录链接，各策略均保持该路径并报告未完成清理。Claude Code 的 `CLAUDE.md` 入口移除，中心规则正文保留。MiniMax Code 的 `.minimax/` 目录归档移除；AGENTS.md 入口与 Codex、Cursor 共用，取消该工具时保留。目录清理纳入只读预览、revision 校验、备份和失败回滚；工具专属目录的外部软链接仅移除链接本身，目标不变。已停用工具的目录清理适用于所有冲突策略；可在结果的 `recovery/before/` 查找原目录。

`init` / `sync` 会在写入前集中检查计划安装和移除的路径，包括 Skill / Agent、运行规则、父目录类型、文件链接、配置、安装记录与忽略标记。无关文件保持原状。交互终端发现冲突时用方向键选择处理方式，Enter 默认选择 merge；完成后显示简短摘要与恢复目录。`--yes` 和非交互命令直接采用默认策略，非交互输出保持 JSON。Web 提供相同策略，并要求重新预览后应用。

| 策略 | 行为 |
|---|---|
| `merge`（默认） | 补缺，保留同名本地文本；多工具 Skill 副本集中到 `.agents`，优先已有中心内容，否则采用首个本地副本。不同版本保存为合并候选，不直接拼接脚本、YAML 或运行约束。 |
| `replace` | 先备份，再使用待安装内容；目录和二进制占位也会归档，外部链接仅更换链接入口，不修改目标。 |
| `abort` | 有冲突时终止，项目保持原状。 |

```bash
my-ai-infra init --project . --conflict merge
my-ai-infra sync --project . --conflict replace
my-ai-infra plan --project . --conflict abort
```

成功结果的 `recovery` 给出全局项目备份的绝对路径，无变更且无冲突候选时为 null。其中 `before/` 保留原文件、二进制与链接，`incoming/` 和 `local/` 保存不同版本，`journal.json` 记录变更。目录占位整体移入全局备份，支持跨磁盘恢复；失败时回滚。每次成功变更后保留最近 7 天的全部已完成备份，并至少保留最近 3 次；超过 7 天且不属于最近 3 次的记录自动清理。只读预览与无变更同步不触发清理，未完成的恢复记录保留。旧版本留在项目内的备份保持原状，可在确认无需恢复后手动清理。

merge 保留的本地资产继续受到保护，后续普通同步沿用它；需要明确采用分发版本时使用 replace。`review` 列出需要人工核对的差异。不能安全处理的父目录链接或不可读路径保留并列入 `skipped`，其他配置继续装配；此时 `complete: false`、CLI 退出 2，Web 明确显示部分完成。正确指向 `.agents` 的 Skill 目录链接可直接复用。核心 API 保留默认 abort，CLI 与 Web 的默认策略为 merge。

## 环境与支持范围

需要 Node.js 22+ 和 npm；Git worktree 辅助能力另需 Git 与 Bash。当前验证环境为 macOS，Windows / Linux 尚未逐平台完成全部验收；Windows 使用软链需要相应权限。

CLI 与 Web 在本机运行，无遥测。开发偏好保存在本地个人库，项目同步由用户显式发起；团队审批、远程资产市场和跨项目自动升级不在当前功能范围内。

## 检查资产发现

`init`、`sync`、`plan` 与 `doctor` 的 JSON 包含 `discovery`，逐工具列出 Skill、Agent、规则和扩展资产。终端安装结果显示原生调用方式。`doctor.healthy` 检查文件装配一致性；宿主菜单识别和实际调用需独立验证，不能从 `healthy` 或 `ready` 推断。通用 Hook/MCP 扩展需要在宿主配置注册，详见 [工作流与入口说明](workflow-skills.md)。内置 [my-format](format-hooks.md) 在检测到根目录格式化配置时自动合并所选宿主注册，执行时仅复用项目已有脚本。
