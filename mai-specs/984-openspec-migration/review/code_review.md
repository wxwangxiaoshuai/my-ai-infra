# Feature 984 代码评审

| 项 | 值 |
|---|---|
| 日期 | 2026-12-26 修复后复评（验证 P0-1、P1-9 ~ P1-15 与 P2-8 ~ P2-10 关闭）；历史多轮评审记录完整保留在下文 |
| 结论 | 有条件合并。此前全面复审发现的 **1 项 P0（P0-1）与 7 项 P1（P1-9 ~ P1-15）均已修复并通过回归验证**，本轮复评实跑 `npm run verify` 退出码 `0`（383/383 测试通过），无未关闭阻断缺陷。合并前置条件：将当前工作区修改纳入提交（排除未跟踪的 `.idea/`）、同步 `BRIEF.md` 与 `ROADMAP.md` 中的测试数（374 → 383），并按目标发布范围确认是否补跑 `npm run release:check` 与 Windows 回归（P2-7） |
| 比较基线 | merge-base `d05f718a43253bb0e2c63871131775176a7fb590`，HEAD `8a35b9e38152b7e4194119c0ed595b021bbaca0e` + 当前工作区 15 个未暂存修改文件（含 8 个 `src/`、2 个 `test/` 与 5 个 `mai-specs/` 文档；未跟踪 `.idea/` 除外） |
| 需求来源 | `spec/PRD.md`（standard）。方案为 `design/TECH_DESIGN.md`、`design/CODE_DESIGN.md`。方案评审最新结论为有条件通过 |

个人记忆召回：已执行 `memory recall --project /Users/wangxing/Documents/yzw/dev/my-ai-infra --scene code-review`，返回 `bound: false`、条目为空；未写入新记忆。本轮仅增量更新本评审报告，未修改源码、测试、`BRIEF.md`、Phase 或 `ROADMAP.md`。

## 修复后复评（2026-12-26）

### 范围与文件指纹（含工作区未暂存变更）

| 文件 | `git hash-object` |
|---|---|
| `src/cli.mjs` | `ef7ed97c39cdda69dac8bf5eab8bf06531041ea2` |
| `src/feature-migration.mjs` | `09dbb9515441b9ea9a1f9a920e93dbec27bcbc0b` |
| `src/feature-transaction.mjs` | `3b17edf1925144eaf71657b304d9d1191ee9eb27` |
| `src/openspec-align.mjs` | `86c04a834a9dc95274391a78c1cb6f45bbde5cb8` |
| `src/spec-delta.mjs` | `92b72cb94b5cbc2b64b84c80591809276bef3462` |
| `src/migrations/openspec.mjs` | `a6253e0db87c0a61ba34e393d772798e25363dca` |
| `src/migrations/openspec-selection.mjs` | `a66f180975de61d1f061eb54d5247ef6f33ed1d2` |
| `src/migrations/openspec-scan.mjs` | `47de289f30717f40b9251744440e8bbed83e82a0` |
| `src/migrations/openspec-metadata.mjs` | `fd98f954cdb22e1ab71685c8fbeee49b4fc74898` |
| `src/migrations/workspace.mjs` | `595909a18d13cdfac2680bc65781f1ae1780196f` |
| `test/feature-migration.test.mjs` | `a8e14ec7704aec98d4447c48192651d56a11f3bf` |
| `test/openspec-scan.test.mjs` | `a7837c9f38e1a891a568601e559fdd6e098d9c0` |

### 已关闭项复核

| 编号 | 状态 | 修复与复核依据 |
|---|---|---|
| P0-1 | 已关闭 | `src/feature-transaction.mjs`（128–176 行）在锁内独占执行 `fs.mkdir(directory, { mode: 0o700 })` 并以 `createdPending` 守卫 `catch`/`finally`，仅在本次事务实际创建且未进入 `prepared` 时才清理 `directory`；`planMigration` 入口只读调用 `inspectPending(root)`。回归测试 `P0-1` 覆盖 `replan` 抛错与 `mkdir` `EEXIST` 两种竞争场景，确认既有 `pending/journal.json` 完好保留。 |
| P1-9 | 已关闭 | `src/feature-transaction.mjs`（182–191 行）将 `ensureParents` 直接写入 `journal.created`，失败时先 `writeJournal` 再抛错，正常创建父目录后立即持久化 `journal.json`。回归测试 `P1-9` 覆盖 `staging` 碰撞与深层父路径非目录失败，回滚后均无空目录泄漏。 |
| P1-10 | 已关闭 | `src/spec-delta.mjs`（40–66 行）新增 `splitInlineCode`（支持多反引号与转义反引号）；`src/openspec-align.mjs`（395–398 行）与 `src/feature-migration.mjs`（452–461 行）仅对非代码段做链接提取与改写。回归测试 `P1-10` 确认单/双反引号内示例链接原样保留且不触发外链告警。 |
| P1-11 | 已关闭 | `src/feature-migration.mjs` 的 `planChange`（249–257 行）与 `reuseChange`（300–308 行）捕获 `alignChange` 抛出的 `exitCode === 2` 冲突并转为该 item 的 `severity: 'block'` finding。回归测试 `P1-11` 确认 `--all --dry-run` 返回退出码 `2` 且 stdout 输出完整 JSON 预览与其余正常 item。 |
| P1-12 | 已关闭 | `src/openspec-align.mjs`（27、157–159 行）将 `renderDesign` 的参数改为 `hasPrd: Boolean(proposal || deltas.length > 0)`。回归测试 `P1-12` 确认缺 `proposal.md` 但有差量规格时 `TECH_DESIGN.md` 正确链接 `[PRD](../spec/PRD.md)`。 |
| P1-13 | 已关闭 | `src/migrations/openspec-metadata.mjs`（45–52、63–101 行）剥离可选 UTF-8 BOM，校验单引号内部禁止未转义孤立 `'`，并支持任意一致正缩进与 0 缩进块序列、拒绝 Tab 与混合缩进。回归测试 `P1-13` 覆盖四类正负样本。 |
| P1-14 | 已关闭 | `src/cli.mjs`（71–75、118–121 行）移除 `workspaceCommand` 事后拼接多余 `positionals` 的逻辑，改为仅在 `parse()` 紧跟 `--changes` 且首参不含逗号时合并连续非选项值。回归测试 `P1-14` 确认逗号列表后多余位置参数与选项后多余位置参数均退出码 `1`，空格分隔多 ID 仍正常。 |
| P1-15 | 已关闭 | `src/migrations/workspace.mjs`（147–161 行）在 `moveRoadmapRow` 新建分区时统一补齐 `\r` 并保留原末尾换行；`src/feature-migration.mjs`（371–395 行）放宽 `currentTaskPattern` 为单换行并保留 CRLF。回归测试 `P1-15` 覆盖 CRLF ROADMAP 新建「已完成」分区与无空行 `BRIEF.md` 归档更新。 |
| P2-8 ~ P2-10 | 已关闭 | 接管后 `--change` 立即 `return finish(...)` 无多余噪声；`headingBlocks` 保留后续 `# ` 标题为独立分节；`targetFor` 仅重命名顶层 `_index.md`；`state.json` 移除未使用的 `archives` 与 `cutover.planRevision`，`spec-delta.mjs` 移除未使用的 `blocking: true`；`TECH_DESIGN.md` §2.4 与 §4 关于项目装配不参与工作区锁的表述已一致；`mai-specs/984-openspec-migration/.DS_Store` 已确认不存在。 |

### 本轮验证记录与剩余项

- **已执行验证**：
  - 仓库根目录 `npm run verify`：退出码 `0`（`build:skill` 16 个 Skill、`lint` 96 个 JS/JSON 文件、`validate` 通过、`npm test` **383/383 通过**，0 失败、0 跳过）。
  - `node assets/skills/my-create-feature/scripts/validate-feature.mjs --feature mai-specs/984-openspec-migration --artifact code-review`：返回 `valid: true`（0 issues、0 warnings）。
- **非阻断同步提醒**：
  - `mai-specs/984-openspec-migration/BRIEF.md` 第 30 行与 `mai-specs/ROADMAP.md` 第 12 行仍写「374 项自动化测试」，与当前 383 项及 `IMPLEMENTATION.md` 略有滞后；提交前同步为 383 项即可。
- **未执行 / 待核验项**：
  - `npm run release:check`：本轮复评未重新执行（`IMPLEMENTATION.md` 记录 2026-12-26 已通过 383/383 + 14 项分发检查）；若发布或发 PR 前需要最新打包证据，建议重跑一次。
  - P2-7（Windows 兼容）：`src/feature-transaction.mjs` 中 `quoteArgument` 的 POSIX 单引号转义与硬链接/权限位路径尚未在 Windows 环境回归；若交付范围要求 Windows 兼容，合入前补跑 Windows CI/真机测试。
  - Codex 等其余 Coding 宿主接续仍为按需补验项（Antigravity 已在场景 15 实测通过）。
  - 当前工作区 15 个修改文件尚未 `git add / commit`，且存在未跟踪的 `.idea/` 目录，提交时需排除 `.idea/`。

## PR 重提前全面复审（2026-12-26，历史记录）

### 范围与文件指纹（含工作区未暂存变更）

| 文件 | `git hash-object` |
|---|---|
| `src/cli.mjs` | `ccd62a907bed756031fedd303d45931290c8ec70` |
| `src/feature-migration.mjs` | `c3162f46ddf21eaf89a30abe286ced4a5b6199f7` |
| `src/feature-transaction.mjs` | `5389fd8edba5ad426b6ec05d6e2cf1e6ed76f314` |
| `src/openspec-align.mjs` | `dbaf48f0305d8846b5210a2dd48dba67cb` |
| `src/spec-delta.mjs` | `8b5cb8b0420b80096b602bd86e51783fad66144c` |
| `src/migrations/openspec.mjs` | `a6253e0db87c0a61ba34e393d772798e25363dca` |
| `src/migrations/openspec-selection.mjs` | `a66f180975de61d1f061eb54d5247ef6f33ed1d2` |
| `src/migrations/openspec-scan.mjs` | `47de289f30717f40b9251744440e8bbed83e82a0` |
| `src/migrations/openspec-metadata.mjs` | `419b0b4a15c28b2ac81601a117746a3afacb6188` |
| `src/migrations/workspace.mjs` | `fc947f6b7a35422a4db17197a99d581693db2272` |

已执行验证：仓库根目录 `npm run verify` 退出码 `0`（16 Skill、`lint` 96 文件、`validate`、`npm test` 374/374 通过）；隔离临时目录运行 11 组边界探针（退出码 `0`），复现下文 P0/P1 项并排除 `FEATURE_LAYOUT.json` 软链接误报（`loadLayout` 已正确拦截）。未执行项：`npm run release:check`（本轮工作区修改后未重跑）、Windows 真机/CI 回归、Codex 宿主接续。

### 关键发现（P0 / P1 / P2）

| 优先级 | 位置 | 触发条件与问题机制 | 影响 | 归因 | 证据状态 | 阻断 | 最小修复与复验 |
|---|---|---|---|---|---|---|---|
| P0-1 | `src/feature-transaction.mjs:136-169` | `submitTransaction` 在锁外 `assertWritableWorkspace` 检查 `pending/`，取得锁后 `replan()` 或准备阶段在 `prepared === false` 时抛错，`catch` 无条件执行 `fs.rm(directory, { recursive: true, force: true })` | 若在锁外检查与锁内 `replan()` 之间出现未恢复的 `pending/`（或因残留现场进入锁内 `replan` 失败），会将既有 `pending/journal.json` 及全部回滚备份直接删毁，违反 NFR-01 保留恢复现场约束 | 新增 | 已执行（探针 `PROBE1_PENDING_DESTROYED: true`） | 是 | 锁内用独占 `fs.mkdir(directory, { mode: 0o700 })` 创建 `pending/` 并记录 `createdPending = true`；仅当 `createdPending && !prepared` 时才清理 `directory` |
| P1-9 | `src/feature-transaction.mjs:176-178, 240-277` | `publish()` 在 `ensureParents()` 创建父目录后仅推入内存 `journal.created`，未立即写盘；若 `ensureParents` 中途失败或随后 `fs.open(staging, 'wx')` 失败/崩溃，`rollback()` 重读磁盘 `journal.json` 时 `created` 为空 | 回滚后残留空目录 `mai-specs/999-<slug>/`，永久占号并阻塞后续同 slug 迁移 | 新增 | 已执行（探针 `PROBE2_LEAKED_DIR: true`） | 是 | `ensureParents` 每创建一级立即加入 `journal.created`，并在创建完成后立即 `writeJournal`（或用 `try/finally` 确保写盘） |
| P1-10 | `src/openspec-align.mjs:391-401`、`src/feature-migration.mjs:365-378` | `rewriteMarkdown` 与 `markdownLinks` 仅跳过围栏代码块和 HTML 注释，未跳过行内代码反引号 `` `...` `` | 提案或设计中的行内代码示例（如 `` `[example](../../foo.md)` ``）会被直接改写路径并产生误报外链警告，破坏原文代码片段 | 新增 | 已执行（探针 `PROBE8_INLINE_CODE_REWRITTEN: true`） | 是 | 按行内代码反引号分段，仅对非代码正文执行链接识别与改写；补行内代码防误改回归测试 |
| P1-11 | `src/feature-migration.mjs:220, 260`、`src/openspec-align.mjs:32, 61-74` | `alignChange()` 中 `checkOutputPaths()` 遇到路径冲突直接 `throw conflict(...)`，`planChange`/`reuseChange` 未捕获 | `--all --dry-run` 或 `--changes ... --dry-run` 只要任一 change 目标冲突，整条预览命令直接异常中止，stdout 无 JSON 输出，吞掉其余所有 change 的预览与发现，违反 FR-01 | 新增 | 已执行（探针 `PROBE11_EXIT: 2, STDOUT_EMPTY: true`） | 是 | 在 `planChange` 与 `reuseChange` 捕获 `alignChange` 抛出的 `exitCode === 2` 冲突并转为该 item 的 `severity: 'block'` finding，保持完整 JSON 预览 |
| P1-12 | `src/openspec-align.mjs:138` | `renderDesign` 仅判断 `proposal ? '[PRD](...)' : sourcePath` | 无 `proposal.md` 但有 `specs/*/spec.md` 差量时，已生成包含 FR/AC 的 `spec/PRD.md` 且 `BRIEF.md` 指向它，但 `TECH_DESIGN.md` 有效需求来源却写成源目录且下句自相矛盾地写「差量要求已写入该 PRD」 | 新增 | 已执行（探针 `PROBE3_DESIGN_SOURCE`） | 是 | 改为基于是否生成 PRD（或 `proposal || deltas.length > 0`）统一链接 `[PRD](...)` |
| P1-13 | `src/migrations/openspec-metadata.mjs:42, 54, 65-72` | 块序列/映射硬编码 2 空格缩进、不支持可选 UTF-8 BOM；单引号标量只检查首尾为 `'` | 合法的 4 空格缩进、0 空格块序列和 UTF-8 BOM 的 `.openspec.yaml` 均被误判不支持并阻塞 `--all`；同时非法值 `goal: 'foo' 'bar'` 反而通过校验 | 新增 | 已执行（探针 `PROBE5_*`） | 是 | 剥离可选 UTF-8 BOM；支持标准正缩进与 0 缩进序列；校验单引号内部不得出现未转义的孤立 `'` |
| P1-14 | `src/cli.mjs:116-118` | `sub === 'openspec' && typeof options.changes === 'string' && positionals.length > 2` 事后把全部多余位置参数拼进 `options.changes` | `mai migrate openspec --changes a,b extra --dry-run` 会把非法多余位置参数 `extra` 悄悄当成第三个 change ID，破坏 CLI 严格参数校验 | 新增 | 已执行（探针 `PROBE10_EXTRA_POS_SWALLOWED: ['a','b','c']`） | 是 | 在 `parse()` 中仅紧跟 `--changes`（且首参不含逗号）时读取后续连续非选项值，拒绝其余位置参数 |
| P1-15 | `src/migrations/workspace.mjs:131-132, 155`、`src/feature-migration.mjs:303, 323-329` | `moveRoadmapRow` 新建分区未附带 `\r` 且丢失末尾 `\n`；`currentTaskPattern` 强制双换行 `\r?\n\r?\n` | CRLF `ROADMAP.md` 新建 `## 已完成` 混入 LF 且丢末换行；用户手编删掉 `## 当前任务` 下空行后归档切换重复追加第二个 `## 当前任务` | 新增 | 已执行（探针 `PROBE4`、`PROBE9_DUPLICATE_CURRENT_TASK_COUNT: 2`） | 是 | `moveRoadmapRow` 按 `cr` 渲染新建分区并保留末尾换行；`currentTaskPattern` 放宽为 `\r?\n` |
| P2-7 | `src/feature-transaction.mjs:43, 189, 209` | `quoteArgument` 仅用 POSIX 单引号；发布/回滚强依赖 `fs.link` 硬链接、`ino/dev` 与 POSIX `mode` 位比对 | Windows 下路径含 `\` 或空格时推荐命令在 `cmd.exe` 不可直接执行，硬链接/权限位路径在 Windows 上缺少回归验证 | 新增 | 静态阅读 | 否（若目标包含 Windows 兼容则需补验） | 按平台转义提交命令（或说明仅限 POSIX/PowerShell 边界），在 Windows 环境跑通 `test/feature-migration.test.mjs` |
| P2-8 | `src/feature-migration.mjs:107` | `state.authority.owner === 'mai' && mode !== 'all'` 记录阻塞后未提前 `return` | 已接管后再执行 `--change` 会继续执行完整 `planChange`，混入无关的源/目标冲突噪声 | 新增 | 已执行（探针 `PROBE7_NOISY_FINDINGS_COUNT: 2`） | 否 | 记录阻塞后立即 `return finish(...)` |
| P2-9 | `src/openspec-align.mjs:56-57, 220` | `headingBlocks` 跳过后续 `# ` 一级标题行；`targetFor` 改写子目录 `_INDEX.md` 及不会冲突的 `context/BRIEF.md` | 含多个 `#` 标题的提案/设计丢失标题行；子目录 `_INDEX.md` 与 `BRIEF.md` 被不必要重命名 | 新增 | 静态阅读 | 否 | 后续 `# ` 保留为正文/分节；仅对顶层 `_INDEX.md` 改名 |
| P2-10 | `src/migrations/workspace.mjs`、`src/feature-migration.mjs:15, 34, 140`、`src/spec-delta.mjs:73`、`docs/TECH_DESIGN.md` | `workspace.mjs` 复制了 `init-feature.mjs` 258 行逻辑；状态保留永不写入的 `archives: {}` 与永为 `null` 的 `cutover.planRevision`；`spec-delta` 的 `blocking: true` 未被使用；`feature-transaction` 生产路径含测试故障注入钩子；`TECH_DESIGN.md` §2.4 与 §4 关于装配锁表述矛盾；本地残留 `.DS_Store` | 显著抬高开源维护者的理解与长期维护成本（本 PR 新增 2,121 行 `src/`，接近原仓库全部 `src/` 体量） | 新增（延续原 P2-6） | 静态阅读 | 否（建议借本次修改一并收敛） | 清理死字段与文档矛盾、删除 `.DS_Store`，并在 PR 说明中向维护者解释 `workspace.mjs` 零侵入取舍及代码体量分布 |

### 待验证事项

- 修复 P0-1 及 P1-9 ~ P1-15 后，补齐对应自动化回归用例并重跑 `npm run verify` 与 `npm run release:check`。
- 核对 Windows 环境下 `test/feature-migration.test.mjs` 与 `quoteArgument` 行为（与 987 Windows 兼容承诺对齐）。
- 提交前清理工作区未暂存改动与 `mai-specs/984-openspec-migration/.DS_Store`，确保 `.idea/` 不入库。

## 历史记录（2026-12-26 此前结论）

> 原 2026-12-26 记录：响应维护者第二轮复审修复 3 项事务中断/恢复 P1 与 P2 健壮性/编码细节，通过 `npm run verify`（374/374）与 20 项端到端实测。上述新发现的 P0-1 与 P1-9 ~ P1-15 取代原「建议合并」结论，修复后重新复评。

## 复评（2026-12-18）

对照上一节的 P1-7、P1-8。修复仍在 HEAD `4b2fb0e` 之上，尚未提交。

| 文件 | git hash-object |
|---|---|
| `src/feature-migration.mjs` | `bf62ac6e3acdcd605729aed6dc7abd64551f41c0` |
| `test/feature-migration.test.mjs` | `caad46d836330281c08b7077132cf1c7dd48e805` |
| `docs/usage.md` | `26d1e11f0f83685a4a62686603d0c1414f0f0a6e` |

### P1-7 已关闭

- 修复：`planMigration` 106–109 行。没有活动 change、也没有归档 change 时，`--all` 把 `changes/` 下的非目录成员逐条记为阻塞，`authority` 保持 `openspec`，动作为空。真正的空目录仍返回「无可迁移项」。已有可迁移 change 时，121–122 行继续阻断软链接和特殊文件；普通文件不单独阻断。
- 复验：仓库根目录隔离探针。只有 `.DS_Store`、只有 `README.md`、空 `archive/` 加 `.DS_Store`、fifo、只有顶层软链接，五种 `--all` 都是 `canApply: false`、`authority: openspec`、动作为空，`mai-specs/` 为 ENOENT。对 `.DS_Store` 用预览给出的 revision 调用 `submitMigration`，抛出「未执行迁移」，目录仍不存在。CLI `--all --dry-run` 退出码 2，`submit` 为 null。
- 已有差量 change 再加顶层 `.DS_Store` 时，`--all` 仍 `canApply: true`、`created` 为 1、`authority` 为 `mai`。这符合「没有可迁移 change 才不得接管」。不重新打开 P1-7。
- 仓库根目录 `node --test test/feature-migration.test.mjs` 退出码 0，44 项通过。其中包含非 change 条目、特殊文件、空目录和顶层软链接。

### P1-8 已关闭

- 修复：`nestedChangeOnly`（55–59 行）与 `planChange`（193–196 行）。目录自身没有提案、设计、任务或 `specs/*/spec.md`，这些材料只出现在子目录时，记为阻塞并在分配编号前返回，不建立 Feature。
- 复验：同一探针中，`openspec/changes/group/add-login/` 含提案、任务和 ADDED 需求，`group/.openspec.yaml` 为 `schema: spec-driven`。`--all` 与 `--change group` 都是 `canApply: false`、动作为空，消息含「嵌套 change」，`mai-specs/` 为 ENOENT。CLI `--all --dry-run` 退出码 2，`submit` 为 null。再深一层的 `group/team/add-login/proposal.md` 同样阻塞。只有顶层 `specs/auth/spec.md`、没有子目录 change 的目录仍可创建，缺提案、设计和任务按原规则标明。
- 测试 `a directory that only contains nested changes is blocked` 覆盖 `--all`、`--change group`，以及补上顶层提案后可以创建。该用例包含在上面的 44 项里。

### 本轮没有新的阻断缺陷

P2-5、P2-6 仍在，描述见上一节，不阻断。用法说明第 148 行已改为：没有其他条目的 `--all` 报告无可迁移项；非 change 文件、软链接、特殊文件和嵌套 change 阻塞且不接管。

本轮没有重跑 `npm run verify`、`npm run release:check` 和浏览器回归。实施记录里的 `npm run verify` 是修复当时的 367 项通过，不是本轮复评重新执行的。Codex 宿主续接仍未执行。本轮不改 Phase 与 ROADMAP。

下一步：当前工作区可以进入提交。Feature 984 在 Codex 宿主续接完成前不视为验收通过。

## 缺口复查（2026-12-18）

本轮在已关闭项的同一工作区上复查需求缺口、失败路径和技术债。已关闭的修复仍在，没有发现这些修复被回退。

| 文件 | git hash-object |
|---|---|
| `src/feature-migration.mjs` | `98b742f3868acedec04c8286412aa6ca26238493` |
| `src/feature-transaction.mjs` | `eb7c402d882e33e4ef51ebb5c2c5ce5eb1d4e08b` |
| `src/migrations/openspec-scan.mjs` | `25a950415c3ff0acb953e744875f77b662b74bef` |
| `src/openspec-align.mjs` | 与 HEAD 相同，`ac68c76234b2e4a196faf3c0a3226f981dc7b8ea` |
| `src/spec-delta.mjs` | 与 HEAD 相同，`8b5cb8b0420b80096b602bd86e51783fad66144c` |
| `test/feature-migration.test.mjs` | `02ebd255238d7e4f22e4c686d58afbe80bd9bcb3` |
| `docs/usage.md` | `aaadbbba5ef6f2448264d62b6e85c32feaf24387` |

### 总体结论

修改后重新审查。标准夹具上的单导入、批量和整仓主路径仍有测试；本轮没有重跑 `npm test`。新的阻断点是：`changes/` 里只要有一个非目录成员，空的 `--all` 仍会写入 MAI 接管状态；只有嵌套材料的目录会被当成一个可提交 change，提案、任务和差量要求留在 `context/`，PRD 中没有这些需求。

### AC 对照

| AC | 对应实现 | 对应测试或证据 | 结论 |
|---|---|---|---|
| AC-01 | `planMigration` 对空的 `--active` / `--all` 返回无可迁移项 | `cutover with no active or archived change reports nothing to migrate and does not write` 覆盖真正的空目录 | 空目录满足。仅有 `.DS_Store`、`README.md` 或 fifo 时不满足，见 P1-7 |
| AC-02、AC-04、AC-09、AC-10 | 单导入、复用、批量与回滚 | 既有 `test/feature-migration.test.mjs` | 本轮未重跑。静态阅读未发现这些路径的新缺口 |
| AC-03、AC-05、AC-06 | 整仓对齐、BRIEF 当前任务、差量进入 PRD | 既有整仓与任务用例；本轮嵌套探针 | 扁平 change 的既有用例仍指向满足。嵌套 change 不满足，见 P1-8 |
| AC-07 | 无法识别的差量标题写入 PRD 待确认 | 本轮探针：`## CHANGED Requirements` 仍 `canApply: true`，PRD 含该标题和「待确认」 | 满足。`blocking` 标志不参与能否提交 |
| AC-08 | revision 含现行规格；软链接在扫描时拒绝 | P1-5 的代码仍在；`stale revision and symlink input do not write` | 本轮未重跑该用例。顶层 fifo 没有被拒绝，并入 P1-7 |

### 关键发现

| 优先级 | 位置 | 问题与触发条件 | 影响 | 归因 | 证据状态 | 是否阻断 | 最小修复与复验 | 需谁决定 |
|---|---|---|---|---|---|---|---|---|
| P1-7 | `src/feature-migration.mjs:86-88`、`100-104`、`138-141`；`src/migrations/openspec-scan.mjs:42-46` | `changes/` 没有活动 change、也没有归档 change，但有非目录成员时，`--all` 跳过「无可迁移项」。后续只阻断软链接。普通文件和 fifo 会走到接管分支 | 预览 `canApply: true`、新增 0 个 Feature，并给出提交命令。提交后 `authority.owner` 为 `mai`。之后新增的活动 change 不能再增量导入 | 新增。P1-6 的空目录修复没有覆盖它故意留到后面的非目录成员 | 已执行 | 是 | 没有可迁移 change 时不得写入接管状态。软链接、特殊文件和非 change 文件记为阻塞并列出路径。复验：只有 `.DS_Store`、只有 `README.md`、只有 fifo、空 `archive/` 加 `.DS_Store`，四种 `--all` 都不得创建 `state.json` | 实现按此修复即可 |
| P1-8 | `src/feature-migration.mjs` 的 `planChange`；`src/openspec-align.mjs:50-63` | 活动目录本身没有 `proposal.md`、`design.md`、`tasks.md` 或 `specs/*/spec.md`，材料在子目录中，且带有 `schema: spec-driven` | `--all` 新增 1 个 Feature 并接管。探针中的提案、任务和 ADDED 需求都落在 `context/add-login/`，PRD 无 FR，当前任务为「缺少任务清单」 | 新增。代码设计写明仅有嵌套变更、没有可识别顶层产物时报告不支持 | 已执行 | 是 | 这种目录记为阻塞，不建立 Feature，不接管。复验：`changes/group/add-login/` 含提案、任务和差量，`group/.openspec.yaml` 为 spec-driven，`--all` 与 `--change group` 均为 `canApply: false`，且不出现 `mai-specs/` | 实现按代码设计修复即可 |
| P2-5 | `src/feature-migration.mjs:54-57`、`90` | 任何未以「重新预览」结尾的 hint 都会被接上「后重新预览」 | 接管之后再执行 `--change`，文案变成「请后续变更直接在 MAI 工作区维护后重新预览」。再次预览仍会阻塞 | 新增 | 已执行 | 否 | 永久性说明不要追加「后重新预览」 | 实现 |
| P2-6 | `src/feature-migration.mjs:15`、`34`、`140`；`src/spec-delta.mjs:73`；`src/openspec-align.mjs:305` | `archives` 必须存在但从未写入；`cutover.planRevision` 固定为 `null`。差量发现一律 `blocking: true`，对齐时只把 message 放进 PRD 待确认 | 下一次若用 `planRevision` 判断是否同一计划，或用 `archives` 做历史定位，读到的是空值。下一次若让 `blocking` 决定整批停止，现有差量发现不会接到 `canApply` | 新增 | 静态阅读；差量仍可提交已由 AC-07 探针执行 | 否 | 先不扩状态模型。要么写入真实 revision，要么去掉未使用字段；`blocking` 只保留给真正要停止提交的发现 | 实现时顺手，不单独立项 |

P1-7 探针（仓库根目录，隔离临时目录，退出码 0）：

- 只有 `openspec/changes/.DS_Store` 和一份现行规格：`--all` 的 `canApply` 为 true，`created` 为 0，`authority` 为 `mai`。提交后状态为 `{ owner: 'mai', sourceId: 'openspec' }`。再放入 `openspec/changes/later/`，`--change later` 的 `canApply` 为 false，消息含「MAI 已接管现行规格」。
- 只有 `openspec/changes/README.md`：同样 `canApply: true`、`created: 0`、`authority: mai`。
- 空的 `openspec/changes/archive/` 再加 `.DS_Store`：同样可提交。
- `mkfifo openspec/changes/pipe`：`canApply: true`，findings 为空。扫描没有拒绝该特殊文件。

P1-8 探针：`openspec/changes/group/add-login/` 含提案、任务和 `specs/auth/spec.md` 的 ADDED 需求，`group/.openspec.yaml` 为 `schema: spec-driven`。`--all` 的 `canApply` 为 true，Feature 为 `mai-specs/999-group`，findings 为空。提交后的文件是 `context/add-login/proposal.md`、`context/add-login/tasks.md`、`context/add-login/specs/auth/spec.md`。PRD 不含 `FR-01` 和 `Login`。

`test/feature-migration.test.mjs` 的空目录用例在删除整个 `changes` 后再建空目录，没有非目录成员，所以覆盖不到 P1-7。

### 待验证事项

- 修复 P1-7、P1-8 后，至少重跑 `node --test test/feature-migration.test.mjs test/openspec-scan.test.mjs`，并加上上表的复验。
- 本轮没有重跑 `npm test`、`npm run validate`、`npm run release:check`。
- Codex 宿主接续仍未在本轮执行。BRIEF 仍记为待验证。这不代替上面两个代码缺陷。

### 其他建议

- 合入前把已复评的工作区修复和本次缺陷修复放进同一提交。只合并 HEAD `4b2fb0e` 时，P1-5 与 P1-6 会回到已提交代码里。
- 维护权冲突、编号占用和源目标冲突以外的终态说明，不要再统一承诺「重新预览」。

### 下一步

先修复 P1-7 和 P1-8，再对 Feature 984 复评。可直接发送的请求：请修复 `mai-specs/984-openspec-migration` 的 P1-7 与 P1-8：没有可迁移 change 时，`changes/` 下的 `.DS_Store`、README 和特殊文件不得让 `--all` 接管；没有顶层提案、设计、任务或差量、只有子目录材料的 change 应阻塞并说明不支持。修完后重跑迁移测试并更新 `review/code_review.md`。

## 修复后复评（2026-12-17）

比较基线仍是 merge-base `d05f718a43253bb0e2c63871131775176a7fb590`，HEAD `4b2fb0e61fc01b84e75aa87c4c40e1dc5ba4d605`。P1-5 与 P1-6 的修复在该提交之上，尚未提交。本轮 `memory recall --scene code-review` 仍是 `bound: false`、条目为空，未写入新记忆。

| 文件 | git hash-object |
|---|---|
| `src/feature-migration.mjs` | `5e6aafd85c993faaf18d1780643e871f40f428fe` |
| `src/migrations/openspec-scan.mjs` | `25a950415c3ff0acb953e744875f77b662b74bef` |
| `test/feature-migration.test.mjs` | `cfbcf50cad6d93bcc991ffac816c24a99b4270be` |
| `test/openspec-scan.test.mjs` | `94d5ffa8bdbbd49a6575b98cf8c04b37935e9379` |

### P1-5 已关闭

- 修复：`scanOpenSpec` 对每种选择都读取 `openspec/specs/`，结果放在 `scan.specs`，不并入单变更的 `files`。`--all` 仍把同一批规格文件并入 `files`，整仓摘要保持原样。`specsDigest`（437–438 行）按路径与 SHA-256 排序后哈希；规格目录不存在时输入为空。`finish` 的 `revisionOf` 载荷包含 `specs`（453 行）。三处 `finish` 调用都传入该摘要（83、91、144 行）。读取规格不把 `authority` 改成 `mai`。
- 复验：仓库根目录执行 `node --test test/feature-migration.test.mjs test/openspec-scan.test.mjs`，40 项通过，退出码 0。用例 `single import and cutover revisions reject a current spec edit without writing` 对 `--change add-login` 和 `--all` 各做一次：只改 `openspec/specs/auth/spec.md` 后，旧 revision 提交退出 2，stderr 含「已变化」，规格保持 `changed spec\n`，`mai-specs/` 为 ENOENT。随后删除规格目录，单导入 `canApply: true`，`authority` 为 `openspec`。
- `--active` 与 `--changes` 使用同一 `revisionOf` 载荷，本轮没有再单独跑 CLI。未选中 change 的修改仍不进入 revision，沿用下一节的判断，不算 AC-08 缺陷。
- 规格树中的软链接现在会在单导入扫描时被拒绝，与既有扫描规则一致。

### P1-6 已关闭

- 修复：`planMigration` 82–83 行。状态可读、维护权还不是 MAI、没有选中的活动 change 时，`--active`，或 `--all` 且没有归档 change、顶层也没有非目录成员，返回「无可迁移项」，`authority` 保持 `openspec`，没有写入动作。顶层软链接不走这条返回，仍由后面的整仓软链接检查阻断。已有归档 change 时继续导入，无阻塞时接管。
- 复验：同一命令中的 `cutover with no active or archived change reports nothing to migrate and does not write`。清空活动 change 并保留现行规格后，`--all --dry-run` 退出 0，`canApply: false`，`submit` 为 null，输出含「无可迁移项」，`mai-specs/` 为 ENOENT。写入 `openspec/changes/archive/2026-01-01-old/` 后提交成功，对应 Feature 的 BRIEF 为 `| Phase | done |`。
- 空的 `archive/` 目录没有匹配 `openspec/changes/archive/[^/]+` 的归档 change，同样返回无可迁移项，不写状态。

### 本轮检查

- 仓库根目录 `npm test` 退出 0，362 项通过。未重跑 `npm run validate`、`npm run release:check` 和浏览器回归。本次没有改文档链接、Web 或打包入口。
- Codex 宿主续接仍未执行。2026-11-12 的验收条件继续有效。

### P2 已关闭（2026-12-18）

修复仍在 HEAD `4b2fb0e` 之上，尚未提交。

| 文件 | git hash-object |
|---|---|
| `src/feature-migration.mjs` | `98b742f3868acedec04c8286412aa6ca26238493` |
| `src/feature-transaction.mjs` | `eb7c402d882e33e4ef51ebb5c2c5ce5eb1d4e08b` |
| `test/feature-migration.test.mjs` | `02ebd255238d7e4f22e4c686d58afbe80bd9bcb3` |
| `docs/usage.md` | `aaadbbba5ef6f2448264d62b6e85c32feaf24387` |

- 重复的「重新预览」：`blockMessage`（54–57 行）在 hint 已经以「重新预览」结尾时不再追加。`a removed imported change still blocks cutover` 的阻塞文案里「重新预览」只出现一次。
- 使用说明：`docs/usage.md` 第 148 行改为没有活动 change 的 `--active`、以及没有活动 change 和归档 change 的 `--all` 才报告无可迁移项并退出 0。`--changes` 必须带 ID，缺少取值时退出 1。`whitelists apply per migration subcommand` 覆盖了缺少取值的 `--changes`，退出码 1，且不创建 `mai-specs/`。
- 目录外链接：源有变化而决定不是 `keep-target` 时，`refreshExternalLinks`（261、458 行）重算链接说明，只替换 `context/_INDEX.md` 里的「相对引用」列表。`a later proposal edit refreshes external link notes and keeps other index text` 确认新链接写入、旧链接消失，手工批注保留；链接全部去掉后，这一节也删除。
- 恢复互斥：`submitRecovery` 在改文件前用独占创建写入 `mai-specs/.feature-init.lock/recovery.json`（346 行调用 `claimRecovery`）。原进程或另一次恢复仍存活时，预览和提交都拒绝。身份无法核实的记录保持阻塞，不删除公共锁。已退出的恢复记录可以接手。本次恢复复查自己的记录时用 `resumeToken` 放行。`recovery records its owner before changing files and a second recovery waits` 中，第二次恢复在第一次持有记录期间被拒绝，Feature 文件保持不变；第一次完成后日志和锁目录都消失。

仓库根目录 `npm test` 退出 0，364 项通过。`npm run validate` 通过。未重跑 `npm run release:check` 和浏览器回归。Codex 宿主续接仍未执行。本轮不改 Phase 与 ROADMAP。

下一步：这四条 P2 的代码修改已经完成。Feature 984 在 Codex 宿主续接完成前不视为验收通过。

## 复审（2026-12-17）

本节记录修复前的发现。P1-5 与 P1-6 的关闭依据见上一节。

比较范围是 `git diff d05f718 4b2fb0e` 中的迁移实现。当时 HEAD 工作区没有这些文件的未提交修改。本轮个人记忆召回仍为空。阶段契约读取的是仓库内 `assets/skills/my-create-feature/references/stage-contracts.md`。

| 文件 | git hash-object |
|---|---|
| `src/feature-migration.mjs` | `3dbdb826b1ab54954392284d53f2e3f1f26cc004` |
| `src/feature-transaction.mjs` | `16ed019c68508076fda6f94b313ecf82aa1236c1` |
| `src/openspec-align.mjs` | `ac68c76234b2e4a196faf3c0a3226f981dc7b8ea` |
| `src/spec-delta.mjs` | `8b5cb8b0420b80096b602bd86e51783fad66144c` |
| `src/cli.mjs` | `8c2b79e7a34e242bb2a44f5cbfc47d20f8045246` |
| `src/migrations/workspace.mjs` | `fc947f6b7a35422a4db17197a99d581693db2272` |
| `test/feature-migration.test.mjs` | `5cd9d4ee0327e32f66bae66820da460a7d0de0ef` |

维护者上一轮退回项在当前 HEAD 上有对应测试，本轮不重新打开：缺源生成物的手写保护（`source deltas protect generated artifacts`）、活动与归档同名（`cutover separates active and archived copies`）、源 `_INDEX.md`（`a source index remains an attachment`）、子命令白名单、Purpose / 围栏标题 / AND、父目录软链接。编号已按最新 main 落到 `984`，`986` 与 `985` 分别被 Antigravity 和 WorkBuddy 占用。

### P1-5 · 单导入和批量导入的 revision 不含现行规格（已关闭）

- 位置：`src/feature-migration.mjs` 的 `finish`（444–449 行）只哈希目录成员、选择、发现和动作摘要。`src/migrations/openspec-scan.mjs`（60–63 行）只在 `--all` 时收集 `openspec/specs/`。整仓的规格摘要写在 131 行的 `cutover.sourceDigest` 里，所以只有 `--all` 会把现行规格算进 revision。
- 触发：`--change`、`--changes` 或 `--active` 预览之后，修改 `openspec/specs/` 下的文件，再用旧 revision 提交。
- 机制：这些模式的动作和状态文件都不包含现行规格字节。规格变化不改变 revision，提交锁内重算仍与旧 revision 相同。
- 影响：违反 AC-08，以及代码设计对 revision 输入的约定（`design/CODE_DESIGN.md` 第 83 行：输入含现行规格）。探针里规格已从 `v1` 改为 `v2`，旧 revision 仍然 `applied: true`，规格文件保持 `v2`。写入的 Feature 不复制该规格，所以这次没有盖错 Feature 正文；失效的是「预览所依据的现行规格」这一批准条件。`--all` 在同一探针里被拒绝，并留下「项目内容自预览后已变化」。
- 归因：本次新增的 revision 组成。相对 AC-08 阻断合入。
- 证据：仓库根目录隔离探针，HEAD `4b2fb0e`。单导入、`--active` 和 `--changes add-login,add-search` 在改规格后 `revisionChanged: false`，单导入与 `--active` 的旧 revision 提交成功。
- 修复：非 `--all` 的预览也读取 `openspec/specs/` 的路径与 SHA-256，并把稳定摘要放进 `revisionOf` 的载荷。规格目录不存在时摘要为空，不因此写成整仓接管。
- 复验：预览单导入后只改 `openspec/specs/auth/spec.md`，旧 revision 提交退出 2，规格字节不变，`mai-specs/` 不出现。`--all` 的现有拒绝行为保持。

### P1-6 · 没有 change 的 `--all` 会接管维护权并挡住以后的导入（已关闭）

- 位置：`planMigration`（78–80 行）只让空的 `--active` 返回「无可迁移项」。`--all` 没有对应分支，129–135 行仍把 `authority.owner` 写成 `mai` 并提交状态文件。
- 触发：`openspec/changes/` 存在且没有活动 change、也没有归档目录时执行 `--all` 并提交。现行规格可以同时存在。
- 机制：预览 `canApply: true`，动作为状态文件和 `.gitignore`，文案是「将新增 0 个 Feature」。提交后状态记录 MAI 接管。之后在 `openspec/changes/later/` 增加 change，再 `--change later`，被 81 行阻断。
- 影响：违反 AC-01「空目录……明确原因且不写入」。用户没有得到任何 Feature，却不能再做单变更导入。探针提交后的消息是「MAI 已接管现行规格，不能再从 OpenSpec 增量导入」。
- 归因：本次新增逻辑。阻断合入。设计只规定空的 `--active` 不写入，没有授权空的 `--all` 接管。
- 证据：隔离目录实跑。预览 `canApply: true`、`created: 0`；提交 `applied: true`；随后的 `--change` 为 `canApply: false`。
- 修复：`--all` 在活动 change 与归档目录都为空时，与 `--active` 一样返回「无可迁移项」、`canApply: false`、不写状态。已有归档、没有活动 change 时仍按现有规则导入归档并接管。
- 复验：空 `openspec/changes/` 加一份现行规格时，`--all` 退出 0 且不创建 `mai-specs/`。放入 `openspec/changes/archive/2026-01-01-old/` 后，`--all` 仍能建立 done Feature。

## 待验证事项

- P1-5 与 P1-6 已修复并复评，依据见「修复后复评」。
- 合入提交前，同一源码树上的 `npm test` 为 360 项通过，`npm run validate` 通过。本轮评审没有重跑全量，也没有重跑 `npm run release:check` 和浏览器回归。
- Codex 宿主接续仍未在本轮执行。这不重新打开已关闭的实现缺陷。
- 未选中的活动 change 被修改时，单导入的旧 revision 也会提交。代码设计写的是「已选源文件」，本轮不把未选中 change 算作 AC-08 缺陷。

## 其他建议

以下四条已于 2026-12-18 关闭，依据见文首「P2 已关闭」。这里保留发现时的描述。

- P2：`finish`（460 行）在 hint 末尾再加「后重新预览」。74、180、437 行的 hint 已经含有「重新预览」，阻塞文案会连写两次。
- P2：`docs/usage.md` 第 148 行写空的 `--changes` 报告无可迁移项并退出 0。当前 CLI 对缺少取值的 `--changes` 抛出 `Missing value for --changes`。
- P2：树外相对链接只在 `planChange` 首次创建时扫描。再次导入更新了提案或设计后，`context/_INDEX.md` 里的链接说明不重算。
- P2：`submitRecovery` 在确认原进程退出后直接回滚，没有先写下自己的恢复拥有者。两个恢复进程仍可能同时穿过存活检查。

## 下一步

本节提出的修复已经完成，关闭依据见「修复后复评」。维护者上一轮的行为退回项保持关闭。

## 复审（2026-11-12）

本次范围收窄后复审：既有流程文件回到 0.0.14，迁移自带工作区辅助，不提供归档命令。下文「范围与证据」及其后的初评记录对应收窄前的实现，其中 `feature-archive.mjs`、`applyDelta` 等已不在代码中，仅作历史保留。

复审对象与指纹（相对 `9c436d2`）：

| 文件 | git hash-object |
|---|---|
| `src/feature-migration.mjs` | `8f2909b0e031918d0ad1b60469d81dde13b4f437` |
| `src/feature-transaction.mjs` | `bc2142c57e65d97b5ebd573c00a666f8d34364fd` |
| `src/openspec-align.mjs` | `2602badaebde0702051f7071d4324a887830c88b` |
| `src/spec-delta.mjs` | `368e690d11dbe98991982dbb2e6f9636a4f45f4f` |
| `src/migrations/workspace.mjs` | `fc947f6b7a35422a4db17197a99d581693db2272` |
| `src/cli.mjs` | `7336be399a41bc2b5aea078452bd8e9c0337a6a1` |
| `test/feature-migration.test.mjs` | `ae0447e817006eb6f5dfa48a4353775a77614e18` |
| `test/migration-workspace-parity.test.mjs` | `d42c08786de23ec2c130b562fdf1e1593e0459ac` |

发现与处理：

| 发现 | 处理 |
|---|---|
| 产物路径写死为 `spec/PRD.md`、`design/TECH_DESIGN.md`，不读项目 `FEATURE_LAYOUT.json` | 已修复。路径取自项目布局，链接按实际位置计算，自定义布局有回归测试 |
| `markDone` 只替换 `Phase = draft`，推进过的 Feature 归档后 BRIEF 与 ROADMAP 不一致，并覆盖用户写的当前任务 | 已修复。任意 Phase 改为 done，仅在当前任务仍是迁移文字时替换 |
| BRIEF 当前任务是一次性快照，推进后过期 | 已修复。明确标为迁移时快照，之后以技术方案任务分解的勾选为准 |
| 导入后新增源文件检查过期路径，整仓切换一律冲突 | 已修复。目标空闲时带入 `context/`，目标已被本地文件占用时仍冲突 |
| 缺少推进后切换、自定义布局的测试 | 已补 8 个用例；迁移测试共 29 个 |
| `parseSpec` 无生产调用方；`conflict` 辅助重复定义 | 已删除 `parseSpec`；三个模块改用同一个导出。`workspace.mjs` 因循环引用保留自己的定义 |
| 宿主续接中 Cursor 同时改了 OpenSpec 源与 MAI 任务，导致整仓切换阻塞 | 已处理。BRIEF 注明来源迁入后只读；阻塞提示列出被改的源文件并给出恢复办法；Claude Code 复测未再改源 |
| 重复预览整仓切换时复用数漏计归档 Feature，并在无写入时仍提示提交 | 已修复。复用数为全部已迁入 Feature；无写入时不给提交命令 |

未处理：同一文件多次读取与串行 I/O；发布代码中的故障注入钩子与发布后不校验文件权限位；`proposalSections` 与 `headingBlocks` 的重复拆分。均不影响结果的正确性。

结论：有条件合并。条件是 Codex 宿主续接与真实项目样本迁移完成前，Feature 984 不视为验收通过。

## 范围与证据（初评，2026-11-10）

工作区无 staged 变更。实现指纹：

| 文件 | git hash-object |
|---|---|
| `src/feature-migration.mjs` | `1c92ec78e7e4d2594c95d31f8ce10dffd69582df` |
| `src/feature-transaction.mjs` | `1af26bb1f8eccf1500debea0f0159fd0939e1339` |
| `src/feature-archive.mjs` | `4630b0bdbc7d930108fc08be3ea9b9d6edce5770` |
| `src/spec-delta.mjs` | `759655c3b08fc8cef1438d7e6f37dc9b74a71cc5` |
| `src/cli.mjs` | `0722df82f23270ef7f2bdc9d8885b0c113531749` |
| `src/project.mjs` | `7ba7015770af64db81cc332550b6efec80d4ef79` |
| `assets/skills/my-create-feature/scripts/feature-workspace.mjs` | `2225b5df30eda09c3bfac94917365b18c76f8329` |
| `test/feature-migration.test.mjs` | `5e9511505ab010a913bd516106146d2e1763b073` |

初评探针观察到当时的三处失败。复评在仓库根目录执行 `node --test --test-name-pattern 'later source edit|partially synced|archived by OpenSpec|removed imported|links outside' test/feature-migration.test.mjs`，5 项通过，退出码 0。这次没有重跑完整 `npm run verify`。

| 验收 | 实现与证据 | 判断 |
|---|---|---|
| AC-01、AC-02、AC-09 的主路径 | 预览不写盘，单导入保留任务字节和未选 change，批量冲突整批阻塞 | 已有测试覆盖主路径 |
| AC-04 | 重复导入复用编号。两侧先后修改时 `canApply false`，本地副本保留 | 复评关闭 P1-1 |
| AC-03、AC-10 的主路径 | 整仓按字节复制现行规格。标准日期归档目录中的已导入 change 可以切换；源目录消失且归档中也没有时继续阻塞 | 复评关闭 P1-3 |
| AC-05 | BRIEF 链接提案与任务，缺文件写入缺失说明，不生成占位 PRD | 静态符合。宿主接续未执行 |
| AC-06、AC-07 | 已等价 ADDED 与待新增 ADDED 并存时只新增后者。已核实 REMOVED 与待修改 MODIFIED 并存时只改后者。内容不一致的同名块仍冲突 | 复评关闭 P1-2。四种操作的一次归档提交仍只有解析器和单条 MODIFIED 归档测试 |
| AC-08 | 过期 revision、EEXIST、死锁不删除、已提交日志清理有测试 | 主路径有证据。最终复核到替换之间的窗口按已接受的 NFR-01 限制保留 |
| NFR-02 的外部相对引用 | 首次导入把树外链接写入 findings 和 `context/_INDEX.md`，不改原文字节 | 复评关闭 P1-4 |

## 关键发现

### P1-1 · 两侧先后修改会覆盖已保留的本地材料

状态：已关闭。`mappingFor`（247–254 行）在 `keep-target` 时保留上次 `targetDigest`。`decideImport`（327–330 行）在源和目标都偏离该基线时返回 `conflict`，`reuseChange`（206–208 行）不生成覆盖动作。

复核命令：`node --test --test-name-pattern 'later source edit' test/feature-migration.test.mjs`，退出码 0。本地 `# Local edit` 仍在，预览不可提交。

### P1-1 初评记录 · 两侧先后修改会覆盖已保留的本地材料

- 位置：`src/feature-migration.mjs` 的 `decideImport`（268–271 行）和 `currentMapping`（244–250 行），由 `reuseChange` 218 行在保留目标后仍回写映射。
- 触发：导入后只改 Feature 内副本并再次提交；OpenSpec 源随后也改变，再预览同一 `--change`。
- 机制：源未变时判定为 `keep-target`，同时把本地副本摘要写成新的 `targetDigest`。源再变时，目标等于这份新摘要，被当成可更新基线，生成覆盖动作。
- 影响：探针中本地 `# Local edit` 被提交成 `# Source edit`。这违反 BR-02 和 AC-04 的冲突保留。
- 归因：本次新增逻辑。阻断合并。
- 证据：临时目录实跑，`canApply true`，`decision update`，文件内容变为源文本。
- 修复：保留上次共同基线。源和目标都偏离该基线时返回 `conflict`，不生成覆盖动作，也不把单侧本地修改写成新基线。
- 复验：按上述两步修改再预览，预期 `canApply false` 且副本仍为本地文本。

### P1-2 · 部分已同步的差量无法归档

状态：已关闭。`evaluateDelta`（315–323 行）只把状态为 `apply` 的 ADDED、MODIFIED、REMOVED、RENAMED 交给 `applyDelta`。同名内容不一致仍在进入重放前冲突。

复核命令：`node --test --test-name-pattern 'partially synced' test/feature-migration.test.mjs`，退出码 0。已等价的 Audit 保留，Notice 被加入；已核实删除的 Timeout 不再被当成缺失，Retry 改为 5。内容不同的 Audit 仍然冲突。

### P1-2 初评记录 · 部分已同步的差量无法归档

- 位置：`src/spec-delta.mjs` 的 `evaluateDelta`（315–316 行）把整份差量交给 `applyDelta`。`applyDelta` 在 227–231 行把已消失的 REMOVED 判为冲突，在 242–244 行把已存在的 ADDED 判为冲突。
- 触发：同一能力差量中，一项已经与当前规格一致，另一项仍需应用。
- 机制：逐项判定能分出 `satisfied` 和 `apply`。只要不是全部满足，就会重放全部操作；重放不跳过已满足项。
- 影响：探针里已等价的 ADDED 得到「新增需求已存在」；已核实删除的 REMOVED 加上仍需修改的 MODIFIED 得到「找不到待删除需求」。当前规格保持不变，但 AC-06/AC-07 要求的部分同步归档无法提交。
- 归因：本次新增逻辑。阻断归档正确性，不阻断首次全量应用。
- 证据：直接调用 `evaluateDelta`，两次结果都是 `conflict`。
- 修复：应用阶段只重放状态为 `apply` 的操作；已满足项保持现状。内容不一致的同名块继续阻塞。
- 复验：一条已等价 ADDED 加一条缺失 ADDED，预览应只新增缺失需求。一条已核实 REMOVED 加一条匹配前态的 MODIFIED，预览应只改后者。

### P1-3 · OpenSpec 归档后的整仓切换被整批阻塞

状态：已关闭。`planCutover`（334–337 行）遇到活动目录或 `archivedChange`（354–360 行）能认出的归档目录时继续切换。归档目录名等于 change ID，或为 `YYYY-MM-DD-<id>`。源目录消失且归档中也没有对应目录时仍然阻塞。

复核命令：`node --test --test-name-pattern 'archived by OpenSpec|removed imported' test/feature-migration.test.mjs`，退出码 0。`2026-02-02-add-login` 切换后原 Feature 提案仍在，历史索引含该目录，现行规格字节与切换前的源规格一致。直接删除的 change 仍使 `--all` 不可提交。

### P1-3 初评记录 · OpenSpec 归档后的整仓切换被整批阻塞

- 位置：`src/feature-migration.mjs` 的 `planCutover`（275–277 行）。
- 触发：单变更导入成功后，按完成提示把该 change 移入 `openspec/changes/archive/`，再执行 `--all`。
- 机制：状态仍记录 `openspec/changes/<id>`。该目录不再是活动成员时，整份切换产生阻塞发现，动作被清空。
- 影响：探针结果为 `canApply false`，消息要求处置旧活动记录。没有命令可以完成这项处置。US-01 之后的 US-02 因此停住。变更完全消失时继续阻塞是合理的；已经进入 `openspec/changes/archive/` 的映射应复用原 Feature，并让历史副本走现有历史复制。
- 归因：本次新增逻辑。阻断已导入项目的整仓切换。
- 证据：临时目录完成导入、移入归档目录后预览 `--all`。
- 修复：映射源已出现在归档树时复用 Feature 并继续切换。源目录消失且归档中也没有对应 change 时维持阻塞。
- 复验：导入、归档、`--all` 后，原 Feature 编号仍在，现行规格按字节复制，历史索引含该归档目录。

### P1-4 · 指向变更目录之外的相对引用没有提示

状态：已关闭。首次导入在 `planChange`（170–176 行）扫描 Markdown 行内链接，树外目标写入 warning findings 和 `context/_INDEX.md`。提案原文保持原字节。

复核命令：`node --test --test-name-pattern 'links outside' test/feature-migration.test.mjs`，退出码 0。`../../specs/auth/spec.md` 显示现行规格和切换后的 `mai-specs/specs/` 位置；`../../missing.md` 记为失效。

### P1-4 初评记录 · 指向变更目录之外的相对引用没有提示

- 位置：`src/feature-migration.mjs` 的 `planChange`（170–190 行）和 `materialRows`（227–231 行）只复制文件并列出树内路径。
- 触发：提案或设计用相对路径指向 `openspec/specs/`、其他 change 或归档。
- 机制：保形复制后，树外相对路径的解析起点变成 `mai-specs/NNN-slug/context/openspec/`。实现不生成可定位提示，也不在无法定位时列出原文位置。
- 影响：NFR-02 和方案「在途材料」要求这些引用可访问，或明确列为待修复。当前导入可以成功，链接失效要到后续阅读才发现。
- 归因：本次新增逻辑。阻断接续材料完整性，不覆盖文件字节。
- 证据：静态阅读。未用含外链的样本实跑。
- 修复：扫描所选 Markdown 的相对链接。能映射到项目内源或目标的写入索引提示；不能定位的列出文件、原文片段和失效路径。关键需求或任务文件无法读取时维持阻塞。
- 复验：提案含 `../../specs/auth/spec.md` 时，预览或 BRIEF/索引能看到该引用的新位置或失效说明。

## 待验证事项

- 真实脱敏样本上的迁移、链接和任务接续仍未执行。`test/workflow-evals.md` 的宿主场景保持待验。
- AC-06 的四种操作同时归档提交仍未单测。P1-2 的两条混合差量已通过。
- 两个恢复进程同时提交的互斥尚未验证。见下方建议。
- 真实脱敏样本和宿主接续仍未执行。这不重新打开已关闭的四条 P1。

## 其他建议

- P2：`finish`（393 行）在 hint 已含「重新预览」时再追加一次。消失 change 的阻塞文案因此重复该动作。
- P2：`submitRecovery`（`src/feature-transaction.mjs` 278–291 行）确认原进程退出后直接回滚，没有单独的恢复互斥记录。
- P2：链接扫描只在首次创建 Feature 时执行，引用式 `[text][id]` 不在扫描范围内。后续只更新源文件时，索引里的链接说明不会重算。
- 初评要求的三条回归已落在 `test/feature-migration.test.mjs`：两侧分歧、混合差量、归档后切换，以及树外链接。

## 下一步

P1-1 至 P1-4 的复评结束，不再退回实现。真实样本和宿主接续仍待执行；完成前不把 Feature 984 视为验收通过。
