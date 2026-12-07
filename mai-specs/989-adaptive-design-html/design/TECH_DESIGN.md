# 技术方案 HTML 审阅版宿主样式自适应与组件基座固化 技术方案

> Feature：989 | 有效需求来源：[spec/PRD.md](../spec/PRD.md) | Profile：standard | 模板：`mai-specs/_templates/TECH_DESIGN.tmpl.md` | 代码基线：`main@817c4dd`（含 989 规格工作区改动） | 状态：草案（待评审）

[返回需求简报](../BRIEF.md) · [产品需求规格](../spec/PRD.md) · [供评审的代码设计](CODE_DESIGN.md)

## 1. 方案概述

### 1.1 设计目标和设计原则

本方案将 [PRD](../spec/PRD.md) 确认的 `FR-01`～`FR-08` 与 `AC-01`～`AC-08` 转化为最小可行且零新增运行时 npm 依赖的实现设计：

1. **必做范围**：
   - 将公共排版/版式/组件样式与交互脚本收敛为随 `assets/skills/my-render-design-html/` 分发的静态基座（`review-base.css`、`review-runtime.js`），在目标项目首次渲染时按需同步至 `mai-specs/_design/`。
   - 定义受控白名单（≤ 5 文件）的宿主设计规范探测协议，首次生成 `mai-specs/_design/project-theme.json` 与 `project-theme.css`，后续渲染直接复用并保护手工定制；纯后端仓落入 `fallback` 默认工程主题。
   - 采用**纯模型直出语义化 HTML + 相对路径经典外链**，内置 4 套版式原型（`editorial`、`sidebar`、`pipeline`、`bento`）与线性 SVG 图标，按需动态挂载经国内实测可达的 Mermaid、Highlight.js 与 Apache ECharts 静态资源。
   - 同步修正 `my-create-design` 简版模板的文件变更列指引、`manifest.yml`、`scripts/release-check.mjs` 与自动化测试。
2. **不做范围**：
   - 保持 `src/project.mjs`、`src/store.mjs` 等 CLI/Web 装配器源码不变：现有 `files()` 递归分发机制已天然支持拷贝 Skill 附属 `.css`/`.js`/`.html` 文件，且不在 `mai init` 阶段为未生成方案的项目预建 `mai-specs/_design/` 空目录。
   - 不引入离线单文件打包器、前端构建工具或第三方 npm 运行时依赖。
3. **核心工程原则**：
   - **状态职责分离（规避 `file://` CORS 陷阱）**：浏览器在 `file://` 协议下禁止 `fetch()` 本地 JSON 和加载本地 ES Module；因此 `project-theme.json` 仅由 Coding Agent 在生成阶段读取元数据，浏览器端通过 `<link rel="stylesheet">` 加载 `project-theme.css` 并由经典脚本 `review-runtime.js` 使用 `getComputedStyle` 读取计算后的 CSS 变量。
   - **单一维护源**：国内 CDN 版本锁、备用源切换与界面交互文案（`COPY-01`～`COPY-12`）集中维护于 `review-runtime.js`，单篇 `.html` 零硬编码第三方 CDN 地址。

### 1.2 整体架构

```mermaid
flowchart LR
    subgraph Package["my-ai-infra 发行包（只读唯一源）"]
        SkillMD["assets/skills/my-render-design-html/SKILL.md"]
        ShellTmpl["assets/templates/DESIGN_REVIEW.tmpl.html<br/>轻量外链壳层"]
        PkgBase["assets/review-base.css<br/>4 套版式 · 内置图标 · 组件样式"]
        PkgRuntime["assets/review-runtime.js<br/>主题桥接 · 按需图表 · 灯箱/复制"]
    end

    subgraph TargetRepo["目标宿主项目工作区"]
        HostTokens["宿主既有设计源<br/>design-system / CSS 变量 / Logo"]
        SpecMD["mai-specs/NNN-slug/design/<br/>TECH_DESIGN.md + 代码附录"]
        subgraph DesignBase["mai-specs/_design/（Git 共享）"]
            ThemeJSON["project-theme.json<br/>Agent 元数据清单"]
            ThemeCSS["project-theme.css<br/>--doc-* 语义变量桥接"]
            ProjBase["review-base.css + review-runtime.js"]
        end
        OutHTML["mai-specs/NNN-slug/design/<br/>TECH_DESIGN.html（精简外链）"]
    end

    subgraph DomesticCDN["国内静态 CDN（按需挂载 + 离线回退）"]
        NpmMirror["主源：registry.npmmirror.com<br/>Mermaid 11.12 / Highlight 11.11 / ECharts 5.6"]
        BootCDN["备源：cdn.bootcdn.net"]
    end

    HostTokens -->|"首次探测 ≤5 文件 / 相对引用"| ThemeJSON
    HostTokens -.->|"@import 或提炼色阶"| ThemeCSS
    PkgBase -->|"首次缺失时同步"| ProjBase
    PkgRuntime -->|"首次缺失时同步"| ProjBase
    SkillMD --> OutHTML
    ShellTmpl --> OutHTML
    SpecMD --> OutHTML
    ThemeJSON -->|"二次调用直接读取"| OutHTML
    OutHTML -->|"<link> / <script defer>"| ThemeCSS
    OutHTML -->|"<link> / <script defer>"| ProjBase
    ProjBase -->|"DOM 存在对应容器时按需注入"| NpmMirror
    NpmMirror -.->|"onerror 自动回退"| BootCDN
```

### 1.3 关键决策与 Review 索引

| 决策 | 推荐及理由 | 代价与备选 | 待判断事项/确认状态 | 详情 |
| ---- | ---------- | ---------- | ------------------- | ---- |
| **D-01：`file://` 宿主主题读取协议** | 拆分为 Agent 读 `project-theme.json` + 浏览器 `<link>` `project-theme.css` 并经 `getComputedStyle` 提取变量。Chromium 在 `file://` 下拦截本地 `fetch()` 与 `<script type="module" src="...">`，经典样式表与经典 `defer` 脚本 100% 放行。 | 维护 `.json` 与 `.css` 两个轻量文件；备选将 JSON 包装成 `project-theme.js` 全局对象会妨碍纯 CSS `@import` 桥接与开发者直观改色。 | 已通过本机 headless Chrome `file://` 实测确认 | [CODE_DESIGN #1](CODE_DESIGN.md#1-宿主主题契约设计project-themejson-与-project-themecss) |
| **D-02：国内 CDN 选型与运行时按需注入** | 由 `review-runtime.js` 检测页面实际存在的 `pre code`、`[data-diagram]`、`[data-echarts]` 节点，动态挂载 `registry.npmmirror.com` 锁定版本脚本，失败自动切换 `cdn.bootcdn.net`，全败触发 `COPY-11` 离线回退。实测 `registry.npmmirror.com` 三库均 ~200ms 返回 `200` 且 MIME 正确；备选 `s4.zstatic.net` 并发请求实测出现 HTTP `429` 限流故排除。 | 页面首次打开多一次本地脚本执行后再并发拉取 CDN（毫秒级差异）；换来单篇 HTML 零 CDN 样板代码、无 ECharts 数据时零脚本标签（满足 `AC-06`），且日后升级镜像只需改一处基座文件。 | 已完成国内网络连通性与 UMD 全局符号实测 | [CODE_DESIGN #3](CODE_DESIGN.md#3-交互运行时与按需加载设计review-runtimejs) |
| **D-03：保留 `DESIGN_REVIEW.tmpl.html` 为约 42 行外链壳层** | 将原 233 行内联具象模板裁剪为仅含外链头、顶栏、`<body data-layout>` 与组件声明注释的超薄骨架。既彻底消除 180 行 CSS/JS 惰性拷贝（满足 `NFR-03`），又给模型提供精确的 `class` / `data-*` 契约，避免类名拼写漂移。 | 相比彻底删除模板多保留一个 42 行文件；持续维护成本极低，且保持 `manifest.yml` 既有路径语义连续。 | 已确认 | [CODE_DESIGN #2](CODE_DESIGN.md#2-轻量外链-html-壳层模板design_reviewtmplhtml) |
| **D-04：`mai-specs/_design/` 按需落地，零侵入 `src/` 装配器** | 由 `my-render-design-html` 在执行时检查并同步 `_design/`，无需修改 `src/project.mjs` 或提升 `managed_state_version`。避免给不使用 HTML 审阅版的项目生成多余目录，也保证全局 `mai setup` 场景下未运行 `mai init` 的仓库同样可用。 | Skill 需遵守明确的软链检查与手工定制保护规则；已在 `SKILL.md` 与行为测试中固化该边界。 | 符合 PRD §7 范围约束 | [CODE_DESIGN #5](CODE_DESIGN.md#5-skill-探测预算与冲突保护契约skillmd-核心规则片段) |

---

## 2. 详细设计方案

### 2.1 核心结构设计

#### 2.1.1 数据结构设计

1. **宿主主题元数据 `mai-specs/_design/project-theme.json`**（供 Agent 读取与冲突归属识别）：

| 字段 | 类型 | 必填 | 约束与含义 |
|---|---|---|---|
| `version` | `1` | 是 | 固定契约版本号 `1` |
| `generatedBy` | `"my-render-design-html"` | 是 | 归属标记；缺少该字段的同名文件视为用户手写文件，禁止覆盖 |
| `mode` | `"detected" \| "fallback"` | 是 | `detected` 表示检出宿主设计规范；`fallback` 表示采用默认工程主题 |
| `brandName` | `string` | 是 | 宿主项目展示名（用于拼装 `{brandName} · 技术方案审阅`），未知时为空串 `""` |
| `logoPath` | `string \| null` | 是 | 相对目标项目根目录的静态 Logo 文件路径（如 `"web/assets/logo.png"`），无则为 `null` |
| `defaultLayout` | `"editorial" \| "sidebar" \| "pipeline" \| "bento"` | 是 | 项目推荐默认版式，缺省 `"editorial"` |
| `sources` | `string[]` | 是 | 首次探测实际读取的项目内相对路径数组，长度 `0`～`5` |
| `bridgedStylesheets` | `string[]` | 否 | `project-theme.css` 通过 `@import` 引用的宿主纯变量样式表相对路径列表 |

2. **宿主语义变量表 `mai-specs/_design/project-theme.css`**（供浏览器与图表运行时读取）：
   - 统一定义 `:root, [data-theme="light"]` 与 `[data-theme="dark"]` 下的 14 个核心语义变量：`--doc-brand`、`--doc-brand-strong`、`--doc-brand-soft`、`--doc-bg`、`--doc-surface`、`--doc-surface-muted`、`--doc-text`、`--doc-text-secondary`、`--doc-border`、`--doc-border-strong`、`--doc-success`、`--doc-danger`、`--doc-radius`、`--doc-radius-sm`、`--doc-font-sans`、`--doc-font-mono`。
   - `review-base.css` 内置全套同名中性回退值，即使户主手工删减 `project-theme.css` 中部分变量，页面与暗色对比度依然完好。

3. **HTML 声明式组件 DOM 契约**：
   - 页面根节点：`<html lang="zh-CN" data-generated-by="my-render-design-html">` + `<body data-layout="editorial|sidebar|pipeline|bento">`
   - 章节内置图标：`<span class="sec-icon" data-icon="architecture|database|flow|module|code|metrics|summary" aria-hidden="true"></span>`
   - Mermaid 容器：`<figure class="diagram-card" data-diagram><div class="diagram-output" tabindex="0" hidden></div><figcaption>...</figcaption><details><summary>查看图源</summary><pre data-mermaid>...</pre></details></figure>`
   - ECharts 定量图表容器（按需）：`<figure class="diagram-card" data-echarts='{"tooltip":...,"xAxis":...,"yAxis":...,"series":...}'><figcaption>...</figcaption><details><summary>查看图表数据</summary><div class="table-wrap"><table>...</table></div></details></figure>`
   - 多代码块切换：`<div class="code-panel" data-tabs>...</div>`

#### 2.1.2 数据流设计

1. **生成阶段数据流（Agent 执行 `my-render-design-html`）**：

```mermaid
sequenceDiagram
    participant Caller as my-create-design / 用户
    participant Skill as my-render-design-html
    participant DesignDir as mai-specs/_design/
    participant HostRepo as 目标项目设计源（只读）
    participant OutHTML as 同目录 TECH_DESIGN.html

    Caller->>Skill: 传入 TECH_DESIGN.md 路径（及刷新意图）
    Skill->>Skill: 校验目标 .html 非手写冲突/非软链接
    Skill->>DesignDir: 检查 review-base.css / review-runtime.js / project-theme.*
    alt 缺少公共基座文件
        Skill->>DesignDir: 从本 Skill assets/ 复制 review-base.css 与 review-runtime.js
    end
    alt 缺少 project-theme 或用户显式要求刷新主题
        Skill->>HostRepo: 按白名单读取 ≤5 个设计/Token/Logo 入口
        Skill->>DesignDir: 写入 project-theme.json 与 project-theme.css（detected 或 fallback）
    else 已存在有效 project-theme
        DesignDir-->>Skill: 读取 project-theme.json（保留手工定制 .css）
    end
    Skill->>Skill: 计算 HTML 到 _design/ 与 logoPath 的相对路径，选定 data-layout
    Skill->>OutHTML: 直出精简外链 HTML（零内联基础 CSS/JS）
    Skill-->>Caller: 返回 HTML 路径、_design 状态与源方案内容缺口
```

2. **浏览器 `file://` 打开与异常回退控制流（`review-runtime.js`）**：

```mermaid
flowchart TD
    Open["浏览器 file:// 打开 TECH_DESIGN.html"] --> LoadCSS["加载本地 review-base.css + project-theme.css"]
    LoadCSS --> Boot["执行 defer review-runtime.js"]
    Boot --> InitUI["初始化浅/深主题、注入内置 SVG 图标、<br/>克隆 sidebar 目录、绑定复制与 Tab 事件"]
    InitUI --> ScanDOM["扫描 DOM：是否存在 pre code / data-diagram / data-echarts"]
    ScanDOM --> LoadCDN["仅对存在的组件并发加载 npmmirror 主源"]
    LoadCDN --> CheckOK{主源加载成功?}
    CheckOK -->|是| Render["读取 getComputedStyle(--doc-*)<br/>渲染 Highlight / Mermaid / ECharts + 绑定灯箱与 ResizeObserver"]
    CheckOK -->|否| RetryBoot["自动切换 cdn.bootcdn.net 备源重试"]
    RetryBoot --> CheckBackup{备源加载成功?}
    CheckBackup -->|是| Render
    CheckBackup -->|否| Degrade["显示 COPY-11 离线状态条<br/>自动展开全部 details 原始图源与数据表"]
```

#### 2.1.3 接口与协议设计

1. **国内稳定 CDN 锁定清单（经 2026-11-30 本机实测验证）**：

| 组件 | 触发条件 | 主源（阿里云 npmmirror，实测 ~200ms） | 备源（BootCDN） |
|---|---|---|---|
| Highlight.js 样式（浅/深） | 存在 `pre code` | `https://registry.npmmirror.com/@highlightjs/cdn-assets/11.11.1/files/styles/github.min.css`（及 `github-dark.min.css`） | `https://cdn.bootcdn.net/ajax/libs/highlight.js/11.11.1/styles/github.min.css`（及 `github-dark.min.css`） |
| Highlight.js 核心（含 `diff`） | 存在 `pre code` | `https://registry.npmmirror.com/@highlightjs/cdn-assets/11.11.1/files/highlight.min.js` | `https://cdn.bootcdn.net/ajax/libs/highlight.js/11.11.1/highlight.min.js` |
| Mermaid 经典包 | 存在 `[data-diagram]` | `https://registry.npmmirror.com/mermaid/11.12.0/files/dist/mermaid.min.js` | `https://cdn.bootcdn.net/ajax/libs/mermaid/11.12.0/mermaid.min.js` |
| Apache ECharts 经典包 | 存在 `[data-echarts]` | `https://registry.npmmirror.com/echarts/5.6.0/files/dist/echarts.min.js` | `https://cdn.bootcdn.net/ajax/libs/echarts/5.6.0/echarts.min.js` |

2. **相对路径计算协议（满足 `BR-04`）**：
   - 设目标项目根目录为 `P`，目标 HTML 输出目录为 `D = dirname(htmlPath)`，基座目录为 `B = join(P, 'mai-specs/_design')`：
     - `design_rel = posix.relative(D, B)`：默认路径 `mai-specs/989-xxx/design/TECH_DESIGN.html` 计算得 `../../_design`；若自定义布局为 `docs/arch/order.html`，计算得 `../../mai-specs/_design`。
     - `logo_rel = posix.relative(D, join(P, logoPath))`：默认路径引用 `web/assets/logo.png` 计算得 `../../../web/assets/logo.png`。
     - `project-theme.css` 内的 `@import` 相对其自身所在目录 `mai-specs/_design/` 计算（如 `@import url("../../design-system/bxy-design-tokens.css");`）。

### 2.2 分模块详细设计

#### 2.2.1 宿主规范探测与固化模块（`assets/skills/my-render-design-html/SKILL.md`）

- **白名单探测顺序与硬上限**：严格限制单次最多读取 **5 个普通文本文件**（单文件 > 128KB 时仅读前 200 行变量定义区），跳过软链接、`node_modules`、`dist`、`build`、`.git`、`.agents`：
  1. `design-system/` 或 `tokens/` 目录下的规范文档、`*tokens*.css`、`*tokens*.json`；
  2. 项目根或 `web/`、`src/`、`app/` 顶层的全局样式入口（含 `:root` 自定义属性）、`tailwind.config.*`、`theme.ts/js/json`；
  3. 根目录 `package.json`（仅提取项目显示名与 UI 组件库线索）及 `web/assets/`、`public/`、`src/assets/` 下的 Logo 文件存在性核对。
- **桥接安全规则**：仅当宿主 CSS 文件为纯 `:root` / `[data-*]` 变量定义表时才使用 `@import` 直接引用；若宿主全局 CSS 含有针对 `body`、`table`、`pre` 的破坏性重置规则（如 `overflow: hidden`），则只提炼其中的颜色、圆角、字体变量值写入 `project-theme.css`。
- **幂等与冲突处理**：
  - 输出 `.html` 已存在时，检查首屏 `<html ... data-generated-by="my-render-design-html">` 标记：有标记则允许刷新，无标记或为软链接时保留原文件并报告冲突。
  - `_design/` 下已有 `project-theme.json` 且含 `"generatedBy": "my-render-design-html"` 时，常规运行只读复用；缺少该标记或遇软链接时保留现场并提示。

#### 2.2.2 公共样式基座与 4 套版式骨架（`assets/skills/my-render-design-html/assets/review-base.css`）

- **4 套版式选择准则与 CSS 映射**：
  - `editorial`（默认）：左文右 SVG 双栏 `.hero` + 顶栏吸顶章节导航 + 单列卡片流，适合常规功能与中小模块设计。
  - `sidebar`：左侧 `14.5rem` `sticky` 目录栏 + 右侧 `84rem` 宽幅画布 + 全宽 `.hero`，适合章节多、ER 图与接口表密集的复杂规格。
  - `pipeline`：顶边强调线全宽链路 `.hero` + 双列阶段卡片网格（宽图/代码自动 `.span-full` 跨双列），适合构建/同步/异步流水线方案。
  - `bento`：双栏 `.hero` 底部内嵌 3 列 `.hero-bento-metrics` 核心指标/决策摘要网格，适合性能优化、技术债治理与多方案对比。
- **可访问性与窄屏收敛**：`≤ 52rem`（含 `390px` 手机视口）下全部多列栅格自动退化为 `1fr` 单列，`sidebar` 收起侧栏恢复顶栏导航；`prefers-reduced-motion: reduce` 关闭平滑滚动与过渡动画。

#### 2.2.3 交互运行时与图表联动（`assets/skills/my-render-design-html/assets/review-runtime.js`）

- **Mermaid 宿主配色融合**：使用 `theme: 'base'` 并从 `getComputedStyle(document.documentElement)` 实时读取 `--doc-brand`、`--doc-surface`、`--doc-surface-muted`、`--doc-text` 注入 `themeVariables`，保持 `securityLevel: 'strict'` 与 `htmlLabels: false` 防范 XSS。
- **Apache ECharts 安全声明与自适应**：解析 `data-echarts` 属性中的严格 JSON（使用 `JSON.parse`，禁止 `eval` / `new Function`），默认使用 `{ renderer: 'svg' }` 保持高清缩放与灯箱放大清晰度，注入宿主品牌色首位的调色盘并挂载 `ResizeObserver`。单张图 JSON 解析失败仅将该图退回展开 `COPY-10` 数据表，不影响其余图表。
- **交互控件文案**：严格内建 PRD `COPY-02`～`COPY-11` 常量字典，保证切换深浅色、代码复制成功/失败、灯箱放大/关闭与离线横幅文案 100% 匹配单一真源。

#### 2.2.4 上游模板衔接与仓库分发验收

- **`my-create-design` 协同微调**：
  - 修改 `assets/skills/my-create-design/assets/templates/TECH_DESIGN.simple.tmpl.md` 第 24 行任务表列头为 `变更文件（新增/修改/删除）`（并在注释注明探索性模块级任务无确定文件时写明模块范围），与标准版模板及下游 `diff` 目录树保持一致。
  - 在 `assets/skills/my-create-design/SKILL.md` Step 4 补充一句：首次初始化 `mai-specs/_design/` 时，收尾一并报告该基座与主题路径。
- **分发清单与自动化回归**：
  - `manifest.yml` 的 `deliverables` 新增 `assets/skills/my-render-design-html/assets/review-base.css` 与 `assets/skills/my-render-design-html/assets/review-runtime.js`。
  - `scripts/release-check.mjs` 打包白名单断言同步加入上述两个基座文件及 `DESIGN_REVIEW.tmpl.html`。
  - 新增 `test/design-html-runtime.test.mjs`：使用 Node 测试与隔离夹具校验基座文件完整性、零 Google Fonts 域名、零本地 ES Module 外链、`COPY-01`～`COPY-12` 文案一致性、4 套版式选择器覆盖，并在本机可用 Chromium 时通过 Playwright 执行 `file://` 在线/离线拦截、浅/深切换、按需 ECharts 挂载与 `1440px`/`390px` 零横向溢出测试。
  - 更新 `docs/workflow-skills.md` 与 `test/workflow-evals.md` 中关于 `my-render-design-html` 外链 `_design/` 基座、4 套版式与按需 ECharts 的说明及行为评测用例。

### 2.3 供评审的代码设计（for review check）

本次改造的核心契约集中在 **`project-theme` 双文件结构、超薄 HTML 壳层模板、`review-runtime.js` 按需加载与主题联动状态机、`review-base.css` 4 套版式栅格以及 `SKILL.md` 探测/冲突边界** 5 个部分。完整代码骨架、关键异常分支与审查问题已拆入同目录附录：

- 详见 **[供评审的代码设计附录](CODE_DESIGN.md)**：
  1. [宿主主题契约设计（`project-theme.json` 与 `project-theme.css`）](CODE_DESIGN.md#1-宿主主题契约设计project-themejson-与-project-themecss)
  2. [轻量外链 HTML 壳层模板（`DESIGN_REVIEW.tmpl.html`）](CODE_DESIGN.md#2-轻量外链-html-壳层模板design_reviewtmplhtml)
  3. [交互运行时与按需加载设计（`review-runtime.js`）](CODE_DESIGN.md#3-交互运行时与按需加载设计review-runtimejs)
  4. [公共样式基座与版式骨架关键结构（`review-base.css`）](CODE_DESIGN.md#4-公共样式基座与版式骨架关键结构review-basecss)
  5. [Skill 探测预算与冲突保护契约（`SKILL.md` 核心规则片段）](CODE_DESIGN.md#5-skill-探测预算与冲突保护契约skillmd-核心规则片段)

---

## 3. 风险评估

| 风险与触发条件 | 影响 | 缓解措施 | 验证方式 |
| -------------- | ---- | -------- | -------- |
| 宿主全局 CSS 含破坏性标签样式（如 `body { height: 100vh; overflow: hidden }`），被 `project-theme.css` 直接 `@import` | 审阅页无法纵向滚动或代码块排版错乱 | `SKILL.md` 与 `CODE_DESIGN #1` 明确约束：仅对纯 `:root` 变量表文件使用 `@import`；混合业务样式表只提取变量值写入 `project-theme.css` | `test/workflow-evals.md` 宿主探测场景核验 + 本仓 `bxy-design-tokens.css` 实测 |
| 单一国内 CDN 节点偶发限流或不可达（如实测中发现 `s4.zstatic.net` 并发 `429`） | 图表或代码高亮未能渲染 | 锁定实测无并发限流的 `registry.npmmirror.com` 为主源，`cdn.bootcdn.net` 为自动重试备源；双源均不可达时触发 `COPY-11` 并自动展开全部图源与数据表 | Playwright 模拟主源失败切备源、双源全断降级两类用例验证 |
| 模型生成 `data-echarts` 时输出非法 JSON 或含函数表达式 | 图表白屏或存在代码执行隐患 | `SKILL.md` 约束 `data-echarts` 仅限严格 JSON 数据配置；`review-runtime.js` 仅使用 `JSON.parse` 解析，捕获异常后隐藏空画布并自动展开 `COPY-10` 数据明细表 | 单元测试注入损坏 JSON 断言错误隔离与数据表展开 |
| 自定义 `FEATURE_LAYOUT.json` 将方案输出到非默认层级（如 `docs/specs/design.md`）导致外链断链 | 打开 HTML 时样式与脚本 404 | `SKILL.md` 明确按 HTML 实际父目录到 `mai-specs/_design` 的精确相对路径填充 `{{design_rel}}`，禁止硬编码 `../../_design` | 自定义布局夹具验证相对路径解析 |

---

## 4. 兼容性考量

| 端与版本/协议组合 | 是否兼容及依据 | breaking change / 旧端行为 | 是否需配套发版与上线顺序 |
| ----------------- | -------------- | -------------------------- | ------------------------ |
| 历史已生成的单文件 `TECH_DESIGN.html`（如本仓 `990`、`994`） | **完全兼容**；历史 HTML 为自包含内联文件，不依赖 `_design/` | 未重新执行渲染的历史 HTML 保持原样可读；仅当对该 Feature 重新执行转换时升级为外链 `_design/` 新版（含 `data-generated-by` 标记识别） | 否 |
| 八款受支持 Coding 工具（Codex / Claude / Cursor / Copilot / MiniMax / Qoder 国际&CN / DeepSeek） | **完全兼容**；`src/store.mjs` 递归同步 `assets/skills/my-render-design-html/` 下全部普通文本文件，目录软链与文件软链均能正常访问 `assets/review-base.css` 与 `review-runtime.js` | 旧项目执行 `mai sync` 后自动获得新版 Skill 与基座资源；已定制本地 `SKILL.md` 的项目沿用既有 `merge` 保留策略 | 随新版本 npm 包常规 `mai sync` / `mai setup` 生效 |
| 桌面主流浏览器 `file://` 与 HTTP 静态托管（Chrome / Edge / Safari / Firefox） | **完全兼容**；全部本地引用均为经典 `<link>` 与 `<script defer>`，零本地 `fetch()` 与零本地 ES Module | 单独转发单个 `.html` 文件而未附带 `mai-specs/_design/` 时，浏览器仍可读完整语义化正文、首屏内联 SVG、表格与代码纯文本 | 否 |

---

## 5. 任务分解

| 任务 | 关联模块/决策 | 变更文件（新增/修改/删除） | 前置依赖 | 交付物与验收条件 |
| ---- | ------------- | -------------------------- | -------- | ---------------- |
| **T-01：实现公共样式基座与交互运行时** | D-01、D-02、`AC-04`～`AC-07` | `+ assets/skills/my-render-design-html/assets/review-base.css`<br/>`+ assets/skills/my-render-design-html/assets/review-runtime.js`<br/>`! assets/skills/my-render-design-html/assets/templates/DESIGN_REVIEW.tmpl.html` | 无 | 完成 4 套 `data-layout` 骨架、内置线性 SVG 图标、`npmmirror` + `bootcdn` 按需加载器、Mermaid/ECharts 主题联动、灯箱/复制/Tab 与离线回退；模板缩减为 ~42 行外链壳层 |
| **T-02：重写 `my-render-design-html`（渐进式披露）与上游 `my-create-design` 衔接** | D-03、D-04、`AC-01`～`AC-03`、`AC-08` | `! assets/skills/my-render-design-html/SKILL.md`<br/>`+ assets/skills/my-render-design-html/references/host-theme-init.md`<br/>`! assets/skills/my-create-design/SKILL.md`<br/>`! assets/skills/my-create-design/assets/templates/TECH_DESIGN.simple.tmpl.md` | T-01 | 将首次宿主探测与 `_design/` 初始化细则拆分至 `references/host-theme-init.md` 按需延迟读取，使常规调用仅加载 ~60 行主规则与 `project-theme.json`；对齐简版模板文件变更列 |
| **T-03：更新分发登记、文档与评测清单** | `BR-07`、`AC-08` | `! manifest.yml`<br/>`! scripts/release-check.mjs`<br/>`! docs/workflow-skills.md`<br/>`! test/workflow-evals.md` | T-01、T-02 | 新基座文件纳入 `manifest.yml` 与 `release-check.mjs` 打包白名单；文档与宿主行为评测矩阵同步覆盖外链基座、宿主主题复用、4 套版式与按需 ECharts |
| **T-04：编写自动化回归与浏览器 `file://` 验证并完成本仓自举体验收** | 全部 AC（`AC-01`～`AC-08`） | `+ test/design-html-runtime.test.mjs`<br/>`+ mai-specs/_design/review-base.css`（自举验证）<br/>`+ mai-specs/_design/review-runtime.js`（自举验证）<br/>`+ mai-specs/_design/project-theme.json`（自举验证）<br/>`+ mai-specs/_design/project-theme.css`（自举验证）<br/>`! mai-specs/989-adaptive-design-html/design/TECH_DESIGN.html`（自举刷新） | T-01～T-03 | `npm run verify` 与 `npm run release:check` 全部通过；使用新版 Skill 在本仓库真实生成 `mai-specs/_design/` 并刷新 989 `TECH_DESIGN.html`，通过 headless Chrome 在线/离线与 1440px/390px 验收 |

> **业务验证与测试规划说明**：`PRD.md` 中的 `AC-01`～`AC-08` 与本文 `T-03`/`T-04` 已覆盖文件契约、冲突保护、主备 CDN 回退及浏览器多视口验证；如需在编码前单独建立一份可追溯的 `test/TEST_PLAN.md`，可在方案评审后调用 `my-create-test-plan`。
