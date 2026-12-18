# Feature 984 实施记录

> 状态：维护者反馈已整改，真实项目样本已完成命令行验收。Codex 宿主续接待验，Feature 保持 review。

## 产物

- 迁移自带工作区：`src/migrations/workspace.mjs`。编号、ROADMAP、模板渲染和 `mai-specs/.feature-init.lock` 与初始化器规则一致，`init-feature.mjs` 不改动，`test/migration-workspace-parity.test.mjs` 约束一致性。
- 迁移：`src/migrations/openspec.mjs`、`openspec-selection.mjs`、`openspec-scan.mjs`、`openspec-metadata.mjs`，以及 `src/feature-migration.mjs`。
- 事务与差量：`src/feature-transaction.mjs`、`src/spec-delta.mjs`。
- 入口：`src/cli.mjs` 增加 `migrate openspec` 和 `migrate recover`，不改动 `src/project.mjs`。本次不提供 `mai feature archive`。
- 接续说明：阶段 Skill 和 `stage-contracts.md` 保持原流程。BRIEF 登记有效需求来源、技术方案和当前任务。用法与文件映射写在 `docs/usage.md`。

## 已核对的行为

- 预览只读。`--change`、`--changes`、`--active`、`--all` 互斥；空活动范围退出 0。提交必须携带当前 revision，过期 revision 退出 2。`--changes` 接受空格分隔的多个 ID，也接受原来的逗号形式。预览 JSON 把 `revision` 和提交命令放在末尾，终端摘要的最后一行给出可复制命令。
- 在途材料按 MAI 布局对齐：提案和差量要求进入 `spec/PRD.md`，设计和任务进入 `design/TECH_DESIGN.md`。`context/` 只收无法归入这些产物的附件。`.openspec.yaml` 不写入 Feature。OpenSpec 的 Why、What Changes、Capabilities、Impact 和设计的 Context、Goals、Decisions、Risks、Migration Plan 分别进入 PRD 与技术方案的对应章节。提案能力与差量不一致时给出警告。源任务变化后更新 BRIEF 的当前任务。
- 单变更、批量和整仓切换按一次事务写入。批量任一项阻塞则不写。索引阶段注入失败后，已复制内容回滚。
- 整仓切换把活动 change 和已归档 change 对齐为 Feature。已归档 change 的 Phase 为 done。不创建 `mai-specs/specs/` 或 `mai-specs/history/`，不重放差量。切换后增量导入被阻塞。
- 相同相对路径在不同来源下不复用已有 Feature。slug 已被占用时阻塞。
- 提交标记已写、日志未清理时，恢复只删除日志并保留结果。链接前出现的外部文件保留。没有事务的已退出锁不被迁移删除。
- `retire_capabilities: true` 时迁移保留能力文件，并在预览中警告。

## 上轮验证

| 命令或场景 | 结果 |
|---|---|
| `npm run verify` | 通过。合入 main 的 MiniMax Code 适配后 322 项测试，0 失败，16 个 Skill；其中迁移 29 个用例、工作区一致性 10 个用例 |
| `npm run release:check` | 通过。需求负责人在 0.0.14 基线的最终代码上执行过一次；分支随后变基到 0.0.15 主线（`fd83050`）并合入 main（`151cb1f`），在合并后的代码上再执行，退出码 0。安装包 `dist/easyuseai-my-ai-infra-0.0.15.tgz`，报告 `dist/release-report.json` |
| `npm run test:web` | 本轮未运行。早先通过；`src/project.mjs` 已还原为 0.0.14，Web 写入路径未改 |
| Cursor 宿主续接 | 通过。从迁入 Feature 的 2.1 接续，对照代码确认 1.1、1.2，完成实现并更新任务。该次同时改了 OpenSpec 源，触发整仓切换阻塞，已用只读说明与可操作提示处理 |
| Claude Code 宿主续接 | 通过。重建隔离项目并整仓切换后，从 997 的 2.1 接续，勾选只写 MAI 一侧，未改 `openspec/`，`npm test` 6 项通过；之后再预览整仓切换，复用 4 个 Feature，无阻塞、无写入 |

## 代码评审修复

对照 `review/code_review.md` 的 P1-1 至 P1-4：

- 源未变化时保留上次共同基线。源和目标之后都偏离该基线时，预览阻塞且不覆盖本地副本。
- 归档差量只重放仍需应用的操作。已等价的新增、已核实的删除留在原地；同名内容不一致仍阻塞。
- 已导入 change 出现在 `openspec/changes/archive/` 时，整仓切换复用原 Feature。活动目录和归档里都没有该 change 时继续阻塞。
- 变更 Markdown 中指向该变更目录之外的相对引用写入预览 findings 和 `context/_INDEX.md`。原文字节不改。

首轮修复后 `npm run verify` 为 299 通过。

## 复审修复（2026-11-12）

详见 `review/code_review.md` 的复审一节：产物路径读取项目布局；Phase 一律标为 done 并保留用户写的当前任务；当前任务标注为迁移时快照；导入后新增的源文件不再误报冲突；来源标注为只读，阻塞提示列出被改文件；重复预览的复用数和提示更正；删除无调用方代码。

## 编号

main 合入 MiniMax Code 适配后，`991` 已被 `991-minimax-code-adapter` 占用，本 Feature 由 `991-openspec-migration` 改号为 `990-openspec-migration`，ROADMAP 与记录内的引用同步更新。

合入 `origin/main` 的 `c5fd4a2` 时，上游已登记 `986-antigravity-adapter`，降序分配器返回 `985`。在只有当时上游占号与 ROADMAP 的隔离目录对迁移 slug 执行 `init-feature.mjs --check`，返回 `ready: true`。材料随后放在 `985-openspec-migration`，`validate-feature.mjs` 无问题和警告。

维护者复审时 main 最低号为 987，建议从当时的 `990` 改为 `986-openspec-migration`。合入 `origin/main` 的 `d05f718` 后，`986` 仍是 Antigravity，`985` 被 `985-workbuddy-adapter` 占用。降序分配器的下一空号是 `984`。本 Feature 由 `985-openspec-migration` 改为 `984-openspec-migration`。隔离目录只放上游占号与 ROADMAP 时，对 slug `openspec-migration` 执行 `init-feature.mjs` 得到 `984-openspec-migration`；`--check` 返回 `ready: true`。对改号后的目录运行 `validate-feature.mjs`，无问题和警告。

## 本轮边界复测

| 场景 | 验证结果 |
|---|---|
| 初次导入缺提案或设计及任务，随后双方改动 | 两个生成产物均登记摘要。已有产物的人工改动、旧版状态中缺失摘要的人工改动均使更新阻塞。恢复目标基线后可更新。 |
| 活动和归档的 change ID 相同 | 首次整仓切换和先单导入再切换均建立独立 Feature。活动项保留 draft 与原编号，归档项登记 done。单独移入归档的已导入项复用原编号。 |
| 源索引、附件和软链接 | 源索引另存并重写引用，预览目标唯一。增量添加附件时索引保留团队批注。无 NUL 的二进制附件按原字节复制。备用文件名碰撞和指向缺失目录的父级软链接均阻塞。 |
| CLI 与恢复 | 子命令拒绝额外选项。对路径含空格的项目，从另一个目录预览并提交恢复，保留已提交内容并清除日志。 |
| Markdown | 带一级标题的 Purpose、提案和设计中的围栏代码、场景各阶段的 AND 条件均保留。 |

## 真实项目端到端验收（2026-12-07）

使用 Fission-AI/OpenSpec 公开项目提交 `7413e4142d8e1639f03dd718f654b771cc2b874d`。在隔离目录只复制 OpenSpec 工作区，裁出一个在途 change、一个归档 change 及现行规格，两个 change 的目录 ID 分别替换为 `active-sample` 与 `2025-08-11-archive-sample`。保留公开规格正文和任务内容。另用同一提交的完整公开工作区运行整仓验证。仓库仅登记验收结果。 [公开样本版本](https://github.com/Fission-AI/OpenSpec/tree/7413e4142d8e1639f03dd718f654b771cc2b874d/openspec)

| 场景 | 核对结果 |
|---|---|
| 去标识样本单导入 | 从其他目录带 `--project` 运行只读预览及 revision 提交。BRIEF 指向实际 PRD、技术方案和第一条未完成任务 0.1，原任务条目和勾选逐行一致。 |
| 去标识样本整仓切换 | 在 MAI 技术方案加入团队批注后提交。复用活动 Feature，保留批注，归档 Feature 在 BRIEF 与 ROADMAP 同步标为 done。55 个 OpenSpec 源文件的 SHA-256 前后一致。重复预览和提交无写入。 |
| 完整公开工作区 | 迁入 5 个活动项、112 个归档项。逐项核对 BRIEF、ROADMAP、PRD 和设计摘要。693 个 OpenSpec 源文件的 SHA-256 前后一致，重复切换无写入。预览有 6 条外部引用提示及 116 条其他诊断，整仓预览无阻塞。 |
| 隔离安装包复测 | 从通过分发检查的 tarball 离线安装，再跑去标识样本的单导入、整仓切换和重复提交，结果一致。 |

## 合入 0.0.17-beta.1 后的复核（2026-12-17）

合入 `d05f718` 并改号为 `984-openspec-migration` 后，迁移专项 51 项再次通过，覆盖产物基线、同名归档、源索引、子命令白名单、围栏标题、Purpose、AND 条件与父目录软链接。隔离目录只含上游占号与 ROADMAP 时，`init-feature.mjs --check` 返回 `ready: true`，去掉 `--check` 实际创建的目录是 `984-openspec-migration`。`validate-feature.mjs` 对改号后的目录返回 `valid: true`。本轮未重跑 `npm run release:check` 与浏览器回归。

## 本轮回归结果

| 检查 | 结果 |
|---|---|
| `npm run release:check` | 355 项自动化测试通过，14 项分发检查通过。报告为 `dist/release-report.json`。 |
| 迁移专项 | 51 项通过，覆盖产物基线、同名归档、索引和链接、异常状态、软链接、过期 revision、回滚及恢复。 |
| `npm run test:web` | 9 组浏览器回归通过，含 1440、1280、390、375 四种宽度。 |
| 规格与差异检查 | 新 Feature 路径和本地文档链接有效。相对最新 main 的 PR 差异通过 `git diff --check`，清理了无调用的预览模块及其测试。 |

## P1-7 与 P1-8（2026-12-18）

- `changes/` 没有活动 change 和归档 change 时，`.DS_Store`、README 或其他非目录条目使 `--all` 列出路径并阻塞，不写 `state.json`，维护权保持 OpenSpec。同一目录里已有可迁移 change 时，`.DS_Store` 不单独阻断；软链接和特殊文件仍然阻断。
- 目录自身没有提案、设计、任务或 `specs/*/spec.md`，材料只在子目录中时，单变更导入和整仓切换都阻塞，不建立 Feature。补上顶层提案后可以继续导入。
- 用法说明已改为上述预览结果。`npm run verify` 退出码 0，367 项测试通过。本段不关闭代码评审，Codex 宿主接续仍待验证。

## 偏差与未验证

- revision 含解析后的项目根、`openspec/changes` 的直接成员、发现项和动作前后摘要。嵌套空目录、布局 `initialFiles` 没有单独字段；已选文件的内容变化仍会改变动作摘要。
- 不使用工作区锁的编辑器，在最后一次复核和替换已有文件之间的窗口不检测、不承诺保留外部写入。
- 同一 slug 被占用时直接阻塞，不为该来源另分配编号。
- 上轮已在 Cursor 和 Claude Code 中验证接续。本轮运行了真实样本的 CLI 迁移和任务入口核对，Codex 宿主中的模型接续仍待验证。
- 装配（`mai sync`）不参与工作区锁，迁移期间应避免同时运行；迁移写入前逐文件核对状态，发现改动会拒绝提交。
- 迁移后的 BRIEF 当前任务只是迁移时快照，不随勾选自动更新。
- 没有迁移操作界面。Web 回归只证明现有装配 apply 仍可完成。
