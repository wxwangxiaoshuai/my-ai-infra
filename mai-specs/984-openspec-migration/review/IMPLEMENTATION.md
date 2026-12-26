# Feature 984 实施记录

> 状态：两轮维护者复审阻塞项与建议项已修复，374 项自动化测试、20 项端到端验收场景（含 Antigravity 宿主通过 `my-implement-code`、`my-review-code` 完成迁移后接续）已全部通过；Codex 等其余宿主按需补验。

## 产物

- 迁移自带工作区：`src/migrations/workspace.mjs`。编号、ROADMAP、模板渲染和 `mai-specs/.feature-init.lock` 与初始化器规则一致，`init-feature.mjs` 不改动，`test/migration-workspace-parity.test.mjs` 约束一致性。
- 迁移与对齐：`src/migrations/openspec.mjs`、`openspec-selection.mjs`、`openspec-scan.mjs`、`openspec-metadata.mjs`、`src/feature-migration.mjs`、`src/openspec-align.mjs`。
- 事务与差量：`src/feature-transaction.mjs`、`src/spec-delta.mjs`。
- CLI 入口：`src/cli.mjs` 增加 `migrate openspec` 和 `migrate recover`，按子命令白名单校验参数，不改动 `src/project.mjs` 与 6 个阶段 Skill；不提供 `mai feature archive`。
- 文档：`docs/usage.md`、`docs/troubleshooting.md`。

## 已核对的行为

- 预览与提交分离：预览明确标注「已预览迁移（只读，未写入）」或「已预览恢复（只读，未写入）」，并在末尾给出可复制提交命令；提交成功后 `submit` 置为 `null`，只输出简洁完成提示，不再重复打印预览文案与提交命令。
- 范围与互斥：`--change`、`--changes`、`--active`、`--all` 互斥；`--changes` 支持空格或逗号分隔多个 ID；无迁移项的 `--active` 与真正空的 `--all` 退出 `0`；过期 `revision`、阻塞与冲突退出 `2`；非法选项或缺少参数退出 `1`。
- 产物对齐与保护：提案和差量要求写入项目布局对应的 PRD 路径（默认 `spec/PRD.md`），设计与任务写入技术方案路径（默认 `design/TECH_DESIGN.md`），`.openspec.yaml` 不写入 Feature；`state.json` 记录全部实际生成产物（`outputs`）摘要，缺失源文件时生成的产物同样受保护，不静默覆写人工编辑。
- 活动与归档：`--all` 对齐活动 change（Phase `draft`，ROADMAP「规划中」）和归档 change（Phase `done`，ROADMAP「已完成」）；活动与归档同名时独立建 Feature，已导入项移入归档后复用原编号并更新为 `done`；不创建 `mai-specs/specs/` 或 `mai-specs/history/`，不改写 `openspec/` 原文件。
- 事务与安全：单变更、批量与整仓均为单事务写入；`journal.json` 采用临时文件加 `rename` 原子写，`fs.open` 句柄使用 `try / finally` 释放，损坏日志与缺锁目录均返回退出码 `2`；`rollback()` 每撤回一项即持久化 `phase: 'rolled-back'`，中途遇外部改动失败后修正并重跑 `recover` 可完成闭环；`planMigration()` 在信任 `state.authority` 前只读检查 `pending/`，未提交或已提交未清理事务均阻塞并指引 `mai migrate recover --dry-run`；`assertWritableWorkspace()` 移除无锁自动删除，避免并发破坏现场；父目录或源目录软链接均给出带相对路径和修复指引的中文阻塞报错（退出码 `2`）。

## 编号

合入 `origin/main`（`d05f718`，`0.0.17-beta.1`）后，`986` 为 `986-antigravity-adapter`，`985` 为 `985-workbuddy-adapter`，降序分配器下一可用号为 `984`。隔离目录仅放上游占号与 `ROADMAP.md` 时，`init-feature.mjs --check --slug openspec-migration` 返回 `ready: true`；当前仓库执行 `validate-feature.mjs --feature mai-specs/984-openspec-migration` 返回 `valid: true`（0 issues、0 warnings）。

## 最新端到端与回归验收记录（2026-12-25 ~ 2026-12-26）

基于 `feat/openspec-migration`（基线 `8a35b9e` + 2026-12-26 事务中断/恢复与边界修复，合入基线 `origin/main` `d05f718`），在独立本地验收目录中完成共 **20 项**端到端验收场景（14 组前期 CLI 迁移场景 + 1 项 Antigravity 真实宿主接续实测 + 5 项本轮事务中断/恢复与编码边界实测），并补充 6 项对应自动化回归用例，全部通过：

| 场景 | 验收范围 | 执行步骤与实测结果 |
|---|---|---|
| 1. 仅含 `tasks.md` | 缺源文件时生成产物保护 | 导入生成 `999-partial`，`state.json` 的 `outputs` 同时记录 `spec/PRD.md` 与 `design/TECH_DESIGN.md`；手写 `PRD.md` 后源未变时预览无写入；更新 `tasks.md` 后预览退出码 `2` 并保留手写 `PRD.md`；恢复 `PRD.md` 基线后可重新提交并带入新任务。 |
| 2. 仅含 `proposal.md` | 缺设计/任务时技术方案保护 | 对称验证：手写 `TECH_DESIGN.md` 后更新 `proposal.md`，预览退出码 `2` 并保留手写内容；恢复 `TECH_DESIGN.md` 基线后提交成功，`spec/PRD.md` 同步更新。 |
| 3. 活动与归档同名 | 同名 ID 在 `--all` 不错配 | 直接 `--all` 及先 `--change auth` 再 `--all` 均产出两个独立 Feature：`999-auth`（`draft`，ROADMAP「规划中」）与 `998-archive-2026-01-01-auth`（`done`，ROADMAP「已完成」）；先导入的活动编号被复用。 |
| 4. 源目录含 `_INDEX.md` | 索引重命名、引用改写与冲突拦阻 | 首次预览 `canApply: true` 且目标路径唯一，提交后源索引落盘为 `context/_INDEX.openspec.md` 且 PRD 链接指向该文件；再放入同名 `_INDEX.openspec.md` 后预览退出码 `2`，提示 `迁移目标路径冲突：context/_INDEX.openspec.md`。 |
| 5. 选项白名单与含空格恢复 | 子命令参数拦截与 `recover` | `openspec --port/--scope`、`recover --change/--all`、缺参 `--changes` 均退出码 `1` 且不写盘；含空格路径已提交未清理事务的 `recover --dry-run` 末行直接输出带引号 `--project` 的恢复命令，提交后仅删除 `pending/`、`submit` 为 `null`，`TECH_DESIGN.md` SHA-256 不变。 |
| 6. Markdown 对齐细节 | Purpose、围栏标题与场景 `AND` | 带 `#` 一级标题的 `Purpose`、提案/设计围栏内的 `#`/`##` 标题，以及场景 Given/When/Then 下的 `AND` 条件均正确保留到 `PRD.md` 与 `TECH_DESIGN.md`。 |
| 7. 增量附件与索引 | 后续新增附件保留人工备注 | 在 `context/_INDEX.md` 追加团队备注并在源目录新增 `notes.md` 后再次提交，`context/notes.md` 落盘且索引追加链接行，原有团队备注保留。 |
| 8. 父目录软链接 | 软链接报错不吞错且中文指引清晰 | 将目标 `context/attachments` 设为指向缺失目录的软链接后预览退出码 `2`，报错包含「不支持软链接路径」、项目内相对路径、`Symlink path:` 与修复指引。 |
| 9. 综合工作区迁移 | 单导入 → 人工批注 → 整仓切换 → 幂等与字节校验 | 对含 1 个活动 change（`active-sample`）、1 个归档 change（`2025-08-19-archive-sample`）、`config.yaml` 与 48 份 `openspec/specs/*/spec.md`（共 59 个文件）的隔离测试目录：先单导入 `999-active-sample`，在 `TECH_DESIGN.md` 追加团队批注后执行 `--all`，复用活动 Feature 且批注保留，归档生成 `998-archive-sample`（`done`），未创建 `mai-specs/specs/` 或 `mai-specs/history/`；重复 `--all --dry-run` 无写入且 `submit: null`；接管后再 `--change` 退出码 `2` 且不再追加「后重新预览」；迁移前后 59 个 `openspec/` 文件 SHA-256 完全一致。 |
| 10. 仅有非目录文件 | 空工作区杂项不接管 | `openspec/changes/` 下仅有 `.DS_Store` 时 `--all --dry-run` 退出码 `2`，列出路径并阻塞，不创建 `mai-specs/`。 |
| 11. 仅含嵌套 change | 嵌套目录阻塞 | `openspec/changes/group/add-login/` 仅有嵌套材料时 `--all` 与 `--change group` 均退出码 `2`，提示「嵌套 change」，不创建 `mai-specs/`。 |
| 12. 长 ID 与删除已导入项 | 64 字符尾连字符与全删阻塞 | 68 字符且第 64 位为连字符的 change ID 正常裁剪为 63 字符合法 slug 并导入；随后删除该唯一已导入 change，再执行 `--all` 退出码 `2` 并提示「不在活动目录或归档历史中」。 |
| 13. 批量导入、过期 revision 与归档复用 | `--changes`、`--active`、AC-08 与移入归档后 `--all` | `--changes alpha beta` 仅导入 2 项、保留 `gamma`；预览 `--active` 后修改 `openspec/specs/auth/spec.md`，提交旧 `revision` 退出码 `2` 且不写盘；重预览提交 `--active` 补齐 `gamma`；将已导入 `alpha` 移入 `archive/2026-02-02-alpha` 后 `--all` 复用 `999-alpha` 并将 Phase 更新为 `done`。 |
| 14. 自定义项目布局 | `mai-specs/FEATURE_LAYOUT.json` | 配置 `prd: docs/prd.md`、`design: docs/design.md` 后导入 `custom-flow`，产物按自定义路径落盘且不生成 `spec/PRD.md`，`BRIEF.md` 链接正确指向自定义路径。 |
| 15. Antigravity 真实宿主接续（`15-handover-demo`） | 迁移后在 Antigravity 中按 `BRIEF.md` 与已装配 Skill 接续开发、评审并整仓切换 | 在零依赖 Node.js 项目（含基线单测与在途 change `add-discount`，`1.1` 已完成、`1.2`/`1.3` 待做）中先单导入 `999-add-discount` 并装配 `.agents/skills/`（16 个 Skill）；在 **Antigravity** 宿主中按 `BRIEF.md` 有效来源调用 `my-implement-code` 完成 `src/pricing.mjs`（`applyDiscount`）与 `test/pricing.test.mjs`（`npm test` 5/5 通过，覆盖 `AC-01`~`AC-04`）并勾选 `TECH_DESIGN.md` 的 `1.2`/`1.3`，随后调用 `my-review-code` 产出 `mai-specs/999-add-discount/review/code_review.md`（结论「建议合并」，含 SHA-256 指纹与 AC 核对表）并更新 `BRIEF.md` 为 `done`，全程 `openspec/changes/add-discount/` 保持只读未改；最后执行 `--all` 无冲突复用 `999-add-discount` 并保留进度。 |
| 16. 部分回滚中断续接（P1-1，`16-partial-rollback`） | 多文件发布未提交时中途遇外部改动失败并修正闭环 | 原地篡改首项 `design/TECH_DESIGN.md` 后首次 `recover` 退出码 `2`（提示「内容已变化」），此时 `journal.json` 中后续 6 项已持久化为 `"phase":"rolled-back"`、`state.json` 已撤回、`recovery.json` 已释放；原地还原 `TECH_DESIGN.md` 后重跑 `recover --dry-run` 与提交，退出码 `0`（`applied: true`），跳过已回滚项完成剩余回滚并清理 `pending/` 与 `.feature-init.lock`。 |
| 17. 提交前崩溃预览（P1-2，`17-before-commit-crash`） | `--all` 写入 `state.json`（`authority: mai`）后、写 `commit.json` 前崩溃 | 崩溃现场下 `--all --dry-run` 与 `--change add-login --dry-run` 均退出码 `2`、`canApply: false`、`authority: "openspec"`，明确提示先执行 `mai migrate recover --dry-run`（未误报 `authority: mai` 或永久阻塞）；执行 `recover` 退出码 `0` 后，重新预览 `--all --dry-run` 恢复 `canApply: true`（`created: 2`）。 |
| 18. 已提交未清理拒绝无锁清理（P1-3，`18-committed-uncleaned`） | `before-cleanup` 现场不无锁删日志，缺 `owner.json` 仍可恢复 | 预览 `--all --dry-run` 退出码 `2` 并指引 `recover`，`pending/` 与 `owner.json` 保持原样；删除 `owner.json` 后执行 `recover --dry-run` 与提交，退出码 `0`，仅清理 `pending/` 与锁目录，保留已提交的 `mai-specs/999-add-login/`。 |
| 19. 损坏日志与缺失锁目录（P2-1，`19-corrupt-journal-and-missing-lock`） | `journal.json` 截断与 `.feature-init.lock` 缺失均退出码 `2` | 写入 `{truncated` 后 `recover --dry-run` 退出码 `2` 并报「恢复日志不可读」（未穿透为 `SyntaxError` / 退出码 `1`）；还原日志并删除 `.feature-init.lock` 后提交 `recover`，退出码 `2` 并报「工作区锁目录缺失」。 |
| 20. 空格链接、CRLF `BRIEF.md` 与目录软链（P2-2，`20-encoding-crlf` & `20-dir-symlink`） | 链接 `encodeURI`、CRLF 更新不重复节、目录软链中文阻塞 | 导入含 `my notes.md` 的变更后 `PRD.md` 链接编码为 `[Notes](../context/my%20notes.md)`；将 `BRIEF.md` 转为 CRLF 后刷新 `tasks.md` 并归档切换 `--all`，`grep -c '## 当前任务'` 两次均为 `1` 且 `Phase` 更新为 `done`；`openspec/changes` 为目录软链时 `--all --dry-run` 退出码 `2`，中文报错「不支持软链接路径：openspec/changes」。 |

### 自动化与分发检查

| 检查命令 | 结果 |
|---|---|
| `npm run verify` | 2026-12-26 通过，退出码 `0`（16 个 Skill、`lint` 96 文件、`validate`、`npm test` 383/383 通过，已覆盖 2026-12-26 PR 全面复审 P0-1、P1-9~P1-15 与 P2-8~P2-10 修复及新增 9 项回归用例）。 |
| `npm run release:check` | 2026-12-26 通过，退出码 `0`（383/383 测试 + 14 项打包与隔离安装分发检查，产物 `dist/easyuseai-my-ai-infra-0.0.17-beta.1.tgz`）。 |
| `validate-feature.mjs` | 2026-12-26 对 `mai-specs/984-openspec-migration` 返回 `valid: true`，0 issues / 0 warnings。 |

## 偏差与未验证

- **宿主验证范围**：已在 **Antigravity** 宿主完成迁移后接续（`my-implement-code`、`my-review-code`）全链路实测（见场景 15）；Codex 等其余 Coding 宿主的独立实测尚未另行执行，可按需补验。

- `revision` 含解析后的项目根、`openspec/changes` 的直接成员、现行规格摘要、发现项和动作前后摘要；嵌套空目录与布局 `initialFiles` 无单独字段。
- 不使用工作区锁的编辑器，在最后一次复核和替换已有文件之间的并发窗口不检测、不承诺保留外部写入。
- 同一 slug 被占用时直接阻塞，不为该来源另分配编号。
- 装配（`mai sync`）不参与工作区锁，迁移期间应避免同时运行；迁移写入前逐文件核对状态，发现改动会拒绝提交。
- 迁移后的 BRIEF 当前任务为迁移时快照，不随勾选自动更新。
- 没有迁移 Web 界面。
