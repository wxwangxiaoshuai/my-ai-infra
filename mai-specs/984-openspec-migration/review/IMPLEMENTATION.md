# Feature 984 实施记录

> 状态：维护者复审项、提示优化、14 组端到端 CLI 场景及可运行项目宿主接续验收均已完成。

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
- 事务与安全：单变更、批量与整仓均为单事务写入；父目录或目标软链接给出带相对路径和修复指引的中文阻塞报错（退出码 `2`）；已提交未清理事务支持 `mai migrate recover` 清理日志并保留已写产物。

## 编号

合入 `origin/main`（`d05f718`，`0.0.17-beta.1`）后，`986` 为 `986-antigravity-adapter`，`985` 为 `985-workbuddy-adapter`，降序分配器下一可用号为 `984`。隔离目录仅放上游占号与 `ROADMAP.md` 时，`init-feature.mjs --check --slug openspec-migration` 返回 `ready: true`；当前仓库执行 `validate-feature.mjs --feature mai-specs/984-openspec-migration` 返回 `valid: true`（0 issues、0 warnings）。

## 最新端到端验收记录（2026-12-25）

基于最新代码（`feat/openspec-migration` @ `142babd` + 本轮提示与边界打磨，合入基线 `origin/main` `d05f718`），在独立本地测试环境（14 组隔离场景目录）中通过 CLI 逐项执行端到端迁移验收，全部通过：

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
| 15. 可运行项目宿主接续 | 迁移后按 `BRIEF.md` 接续开发与整仓切换 | 在含基线单测与在途 change `add-discount`（`1.1` 已完成、`1.2`/`1.3` 待做）的 Node.js 演练项目中，先单导入并装配 MAI Skill，由人工在宿主中按 `BRIEF.md` 的有效来源与当前任务接续完成代码实现、单测及 MAI 侧勾选，`npm test` 全通过且 `openspec/` 源目录未改；随后执行 `--all` 无冲突复用并保留进度。 |

### 自动化与分发检查

| 检查命令 | 结果 |
|---|---|
| `npm run verify` | 通过，退出码 `0`（16 个 Skill、`lint` 96 文件、`validate`、`npm test` 368/368 通过）。 |
| `npm run release:check` | 通过，退出码 `0`（368 项测试 + 14 项打包与隔离安装分发检查通过，产物 `dist/easyuseai-my-ai-infra-0.0.17-beta.1.tgz`）。 |
| `validate-feature.mjs` | 对 `mai-specs/984-openspec-migration` 返回 `valid: true`，0 issues / 0 warnings。 |

## 偏差与未验证

- `revision` 含解析后的项目根、`openspec/changes` 的直接成员、现行规格摘要、发现项和动作前后摘要；嵌套空目录与布局 `initialFiles` 无单独字段。
- 不使用工作区锁的编辑器，在最后一次复核和替换已有文件之间的并发窗口不检测、不承诺保留外部写入。
- 同一 slug 被占用时直接阻塞，不为该来源另分配编号。
- 装配（`mai sync`）不参与工作区锁，迁移期间应避免同时运行；迁移写入前逐文件核对状态，发现改动会拒绝提交。
- 迁移后的 BRIEF 当前任务为迁移时快照，不随勾选自动更新。
- 没有迁移 Web 界面。
