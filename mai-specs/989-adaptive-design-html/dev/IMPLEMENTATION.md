# 989 实施记录与验收覆盖

[返回需求简报](../BRIEF.md) · [产品需求规格](../spec/PRD.md) · [技术方案](../design/TECH_DESIGN.md)

## 1. 实现变更清单

| 任务 | 变更文件 | 说明 |
|---|---|---|
| T-01 | `assets/skills/my-render-design-html/assets/review-base.css`（新增） | 4 套版式骨架（`editorial / sidebar / pipeline / bento`）、内置组件样式、响应式窄屏与中性回退变量 |
| T-01 | `assets/skills/my-render-design-html/assets/review-runtime.js`（新增） | 内置 7 类线性 SVG 图标、`npmmirror + BootCDN` 双源回退、DOM 按需加载、视口优先 + 空闲分片懒渲染、Mermaid/ECharts 主题联动、灯箱与复制控件 |
| T-01 | `assets/skills/my-render-design-html/assets/templates/DESIGN_REVIEW.tmpl.html`（修改） | 从 233 行内联具象模板裁剪为 40 行纯外链结构壳层 |
| T-02 | `assets/skills/my-render-design-html/SKILL.md`（重写） | 精炼至 61 行核心规则，常规路径仅读取 `project-theme.json` |
| T-02 | `assets/skills/my-render-design-html/references/host-theme-init.md`（新增） | 渐进式延迟加载的首次 5 文件白名单探测与 `_design/` 初始化规范 |
| T-02 | `assets/skills/my-create-design/SKILL.md`、`assets/templates/TECH_DESIGN.simple.tmpl.md`（修改） | 对齐具体变更文件列指引及首次生成 `_design/` 的收尾报告 |
| T-03 | `manifest.yml`、`scripts/release-check.mjs`、`docs/workflow-skills.md`、`README.md`、`test/workflow-evals.md`（修改） | 登记随包基座资源、打包白名单断言、使用说明与行为评测矩阵 |
| T-04 | `test/design-html-runtime.test.mjs`（新增）、`mai-specs/_design/*`（自举新增）、`mai-specs/989-adaptive-design-html/design/TECH_DESIGN.html`（自举刷新） | 8 工具适配器同步、文案真源、浏览器主备源/离线/按需 ECharts 回归及本仓真实自举 |

## 2. Token 优化与延迟加载落地记录

1. **输入上下文渐进式披露**：首次探测指南拆至 `references/host-theme-init.md`，常规二次调用仅需读取 61 行 `SKILL.md` 与 `project-theme.json`，无需读取初始化指南或基座源码。
2. **输出 HTML 零样板重复**：离线提示条、主题切换按钮、侧栏目录克隆、图表放大按钮与代码复制按钮均由 `review-runtime.js` 自动补齐，本仓自举刷新的 `TECH_DESIGN.html` 内联 CSS/JS 为 0 行。
3. **运行期双层懒加载**：仅在存在对应 DOM 容器时请求 Highlight.js、Mermaid 或 ECharts；多图表页面通过 `IntersectionObserver`（`320px` 预取边距）优先绘制视口内图表，其余在 `requestIdleCallback` 空闲分片完成渲染。

## 3. 已执行验证与结果（2026-11-30）

| 命令 / 检查项 | 结果 | 覆盖 AC |
|---|---|---|
| `node --test test/design-html-runtime.test.mjs` | 3 组全通过（8 工具适配器同步、文案/版式/零境外字体契约、`file://` 按需 ECharts 门控、主源失败切 BootCDN、双源离线展开、浅深重绘与 1440px/390px 零溢出） | `AC-04`～`AC-08` |
| 本机 headless Chrome 实网核验自举 `mai-specs/989-adaptive-design-html/design/TECH_DESIGN.html` | 通过（桥接 `bxy-design-tokens.css` `#ff7918` 品牌色，全页仅请求 `registry.npmmirror.com`，2 张 Mermaid 图 + 1 张 ECharts 对比图 + 3 段高亮代码渲染正常，1440px/390px 零横向溢出） | `AC-01`、`AC-04`～`AC-07` |
| `npm run verify`（`build:skill` + `lint` + `validate` + `test`） | 通过（16 Skills、80 个 JS/JSON 语法与空白检查、294 项测试全绿） | `AC-08` |
| `npm run release:check` | 通过（14 组隔离 tarball 打包、白名单、离线安装、同步与 `doctor` 检查通过） | `AC-08`、`BR-07` |
| `npm run test:web` | 通过（9 组本地工作台浏览器回归通过） | 回归基线 |

## 4. 待验项与剩余说明

- **独立代码评审**：等待执行 `my-review-code` 对照 PRD 与技术方案复核本次变更。
- **跨宿主模型行为评测**：自动化测试与本仓自举已验证基座与契约；不同商业 Coding Agent 宿主按 [test/workflow-evals.md](../../../test/workflow-evals.md) 独立触发首次探测、纯后端 `fallback` 与冲突保留的模型生成行为属于可选宿主侧评测。
