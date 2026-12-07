# PRD：技术方案 HTML 审阅版宿主样式自适应与组件基座固化

> 状态：草案（待评审） | Profile：standard | 负责人：andy | 日期：2026-11-30
> 模板：`mai-specs/_templates/PRD.tmpl.md`

[返回需求简报](../BRIEF.md) · [素材索引](../context/_INDEX.md) · [交互审阅原型](prototype/index.html)

## 1. 背景与目标（Why）

- **背景/痛点**：
  1. **样式高度同质化**：现有 `assets/skills/my-render-design-html/assets/templates/DESIGN_REVIEW.tmpl.html` 在单文件内硬编码了约 120 行具象 CSS 与固定三节点首屏 SVG，导致本仓库历史产物（如 `mai-specs/990` 与 `994` 的 `TECH_DESIGN.html`）即使在仓库具备完整 `design-system/` 的情况下，仍原样照搬模板布局、灰蓝底色与字体栈，仅替换单色变量。
  2. **样板代码重复消耗生成 Token**：每次生成 HTML 审阅版时，模型均重复输出近 180 行相同的基础 CSS 与 Mermaid/Highlight 运行时脚本，单次消耗约 1,500–2,000 输出 Token。
  3. **缺少宿主设计发现与持久化复用机制**：现有 Skill 缺少检索目标仓库配色、Logo、字体、圆角与排版规范的明确规则，也未将首次识别出的项目视觉规范固化供后续 Feature 直接读取。
  4. **境外静态源存在加载阻塞且缺少定量图表能力**：现有模板依赖 `fonts.googleapis.com` 加载图标字体，在国内网络环境下易超时阻塞图标显示；同时缺少标准化的国内定量图表库接入协议。
- **目标**：
  1. 保持技术方案审阅版核心 7 段式阅读结构固定，采用**纯模型直出语义化 HTML + 外链 `mai-specs/_design/` 公共基座与宿主主题**模式，消除固定 CSS/JS 样板的重复生成。
  2. 支持首次自动探测目标项目的界面设计规范（配色、Logo、字体、圆角与容器质感），优先引用目标仓库既有样式与静态资产，并将映射配置固化至 `mai-specs/_design/` 供后续方案直接复用。
  3. 固化 Mermaid、内联 SVG、代码高亮、内置图标、页面交互及国内定量图表库（Apache ECharts）的技术栈与国内稳定 CDN 引用协议，通过多套预置版式骨架实现同项目与跨项目文档的自适应与多样化。
- **成功指标**：
  - 同一方案转换时，单篇 `TECH_DESIGN.html` 中无需模型手写基础排版 CSS 与运行时 JS，HTML 文件样板行数较旧单文件模板缩减 ≥ 60%。
  - 在包含 `design-system/` 或前端主题变量的目标项目中，首次渲染即自动对齐项目主色、表面/文字色阶、圆角与品牌标识，第二次渲染直接复用 `mai-specs/_design/` 已固化配置，零重复全仓探测。
  - 国内网络及 `file://` 本地直接打开场景下无 Google Fonts 请求阻塞、无跨文件 ES Module CORS 报错；断网状态下正文、首屏 SVG、代码与原始图源完整可读。

## 2. 用户与场景（Who / When）

| 用户故事 ID | 目标用户 | 触发场景 | 用户故事：作为…我希望…以便… | 关联需求 |
|---|---|---|---|---|
| US-01 | 使用 SDD 流程的研发人员 | 在具备前端或设计系统的项目中首次生成技术方案 HTML 审阅版 | 作为研发人员，我希望 `my-render-design-html` 自动识别本项目的品牌配色、Logo、字体与圆角风格并固化到 `mai-specs/_design/`，以便生成的架构审阅页天然贴合宿主项目视觉语言且团队成员可共享该配置。 | FR-01、FR-02、FR-06 |
| US-02 | 频繁编写多个 Feature 方案的开发者 | 在同一项目中连续编写常规功能、复杂数据模型、流水线或性能治理等不同类型方案 | 作为开发者，我希望每次生成 HTML 时直接外链项目内已有的公共基座与主题，并根据方案特征自动选用契合的版式骨架，以便减少等待时间与 Token 消耗，同时让不同架构特征的方案呈现清晰的视觉区分。 | FR-02、FR-03、FR-05 |
| US-03 | 国内网络环境下的技术评审者 | 双击本地 `TECH_DESIGN.html` 审阅含架构流程图、容量测算或性能基准对比的技术方案 | 作为技术评审者，我希望页面通过国内可直连静态源快速渲染 Mermaid 图表、代码高亮与按需加载的 ECharts 定量图表，并支持深浅色切换、宽图放大与离线回退，以便顺畅完成方案走查。 | FR-04、FR-05、FR-07 |
| US-04 | 维护项目品牌或纯后端仓库的开发者 | 目标仓库无前端界面规范，或宿主设计系统升级后需要更新审阅主题 | 作为开发者，我希望无前端规范的仓库能平稳落入克制的工程默认主题，且在项目视觉规范更新时可按指令刷新 `mai-specs/_design/` 主题配置而不破坏手工微调，以便长期低成本维护。 | FR-01、FR-08 |

## 3. 总体业务流程

### BF-01：技术方案 HTML 审阅版生成与宿主主题复用流程

**参与者与起止**：由 `my-create-design` 收尾自动触发或用户显式调用 `my-render-design-html` 开始，读取源 Markdown 方案与 `mai-specs/_design/` 基座状态，至输出同目录同名 `.html` 并完成校验结束。

```mermaid
flowchart LR
    A[定位源 Markdown 与附录] --> B{mai-specs/_design/ 基座与主题已就绪?}
    B -->|未就绪或显式刷新| C[按白名单探测宿主设计规范]
    C --> D{检出前端/设计规范?}
    D -->|是| E[引用现成资源并固化 project-theme]
    D -->|否| F[生成工程默认 fallback 主题]
    E --> G[确保公共 review-base.css 与 review-runtime.js 就位]
    F --> G
    B -->|已就绪| H[直接读取 project-theme 元数据]
    G --> H
    H --> I[按方案特征选择版式骨架与按需图表]
    I --> J[模型直出精简语义化 HTML 外链 _design 基座]
    J --> K[核对相对路径、图表语法与降级可读性后交付]
```

**流程说明**：
1. 定位目标 Markdown 方案及关联代码附录（遵循 `FR-06`）。
2. 检查目标项目的 `mai-specs/_design/` 目录：若缺少公共基座或项目主题，执行受控探测（`FR-01`、`BR-02`）并写入公共基座文件与项目主题文件（`FR-02`）；若已存在且未请求刷新，直接读取复用（`FR-08`）。
3. 模型按固定 7 段式阅读结构裁剪章节，依据方案类型选定版式骨架（`FR-03`），仅在存在真实定量数据时声明 ECharts 图表容器（`FR-04`、`BR-05`），输出外链 `_design/` 的精简 `.html` 文件（`FR-05`）。

## 4. 功能需求（What）

### 4.1 新增需求

| 需求编号 | 触发条件 | 输入 | 预期行为 | 输出/结果 | 关联需求编号 |
|---|---|---|---|---|---|
| FR-01 | 目标项目首次执行 `my-render-design-html`（缺少 `mai-specs/_design/project-theme.json`），或用户显式要求重新提取项目设计规范 | 目标项目根目录下的设计系统文档、CSS Token、前端主题配置、品牌 Logo 与字体声明 | 按优先级白名单（上限 5 个关键文件，遵循 `BR-02`）探测宿主界面设计规范：提取双模色板（品牌色、背景、卡片、文字、边框、状态色）、品牌标识（项目名、Logo 路径或内联标记）、字体栈及圆角/边框风格；宿主已有纯 CSS 变量或静态 Logo 时优先记录相对路径引用；无前端规范时标记 `fallback` 工程默认主题 | 生成或更新 `mai-specs/_design/project-theme.json` 与 `mai-specs/_design/project-theme.css` | FR-02、FR-08 |
| FR-02 | 目标项目首次执行 `my-render-design-html`，或 `mai-specs/_design/` 缺少公共基座文件 | Skill 内置的标准审阅基座资源（样式基座与交互运行时脚本） | 将 Skill 随包维护的公共样式基座 `review-base.css` 与交互脚本 `review-runtime.js` 同步写入目标项目 `mai-specs/_design/`，包含响应式栅格、内置 SVG 图标定义、代码/表格/图表容器样式以及统一运行时逻辑 | `mai-specs/_design/review-base.css` 与 `mai-specs/_design/review-runtime.js` 就位并可被相对路径外链 | FR-01、FR-05 |
| FR-03 | 生成或刷新某篇技术方案的 HTML 审阅版 | 源方案架构特征（常规模块、多表/多接口复杂规格、阶段流水线、量化对比/治理）与 `project-theme.json` | 在保持 7 段式阅读顺序固定的前提下，从基座预置的 4 套版式原型（`editorial`、`sidebar`、`pipeline`、`bento`）中选定最匹配当前方案结构的一套写入 `<body data-layout="...">`，并绘制表达本方案核心技术关系的首屏内联 SVG（禁止直接照搬示例节点文案与固定三框模板） | 同项目不同特征的技术方案呈现差异化版式与专属首屏架构图，同时共享统一宿主品牌色与字体 | FR-02、FR-05 |
| FR-04 | 源方案包含真实容量测算、延迟/吞吐基准对比、复杂度分布或成本量化数据 | 源 Markdown 或附录中的定量指标数据 | 使用 `<figure class="diagram" data-echarts='...'>` 声明式 JSON 容器承载定量图表，并在页面按需引入国内稳定 CDN 的 Apache ECharts 脚本；运行时自动注入宿主主题调色盘、监听窗口尺寸缩放与浅深色重绘，同时附带可折叠的数据摘要表用于离线降级；无真实定量数据时省略 ECharts 脚本与容器 | 定量数据通过 ECharts 交互图表清晰呈现，无定量数据的方案零额外脚本加载 | FR-07 |
| FR-08 | `mai-specs/_design/` 已存在主题文件时再次渲染新方案，或用户要求刷新主题 | 现有 `mai-specs/_design/` 目录文件与用户指令 | 常规调用直接读取现有 `project-theme.json` 并在 HTML 中外链，跳过宿主仓库探测；手工修改过的 `project-theme.css` / `project-theme.json` 默认保留；仅在用户明确要求“刷新/重扫项目设计规范”时重新探测更新，遇到软链接或归属不明冲突时保留现场并提示 | 项目视觉规范一次提取长期复用，兼顾人工微调保护与按需刷新 | FR-01、FR-02 |

### 4.2 变更需求

| 需求编号 | 触发条件 | 输入 | 预期行为 | 输出/结果 | 关联需求编号 |
|---|---|---|---|---|---|
| FR-05 | 输出技术方案 `.html` 文件 | 源 Markdown 技术方案、关联附录及计算出的 `mai-specs/_design/` 相对路径 | 原行为：复制单文件模板并内联全量 CSS、Google Fonts 图标链接与 ES Module 渲染脚本 → 本次行为：模型直出精简语义化 HTML，按目标 HTML 所在目录计算精确相对路径外链 `review-base.css`、`project-theme.css` 与 `review-runtime.js`（经典 `defer` 脚本，兼容 `file://`），不再在单篇 HTML 中重复输出基础样式与运行时逻辑 | 单篇 HTML 体积与生成 Token 显著下降，双击 `file://` 直接打开无 CORS 错误 | FR-02、FR-07 |
| FR-06 | 编写或转换简版/标准版技术方案中的变更文件信息 | `my-create-design` 生成或维护技术方案，并联动调用 `my-render-design-html` | 原行为：简版模板任务表列名为“变更文件/模块”，HTML 阶段遇到仅写模块的方案缺乏文件路径依据；收尾仅报告 Markdown 与 HTML 路径 → 本次行为：简版模板明确优先列出具体变更文件路径与新增/修改/删除标记（确属模块级探索时注明原因）；HTML“变更文件与核心代码”保留 `+ / ! / -` 目录树清单；首次生成 `mai-specs/_design/` 时在收尾一并报告基座与主题路径 | 上下游文件变更粒度对齐，产物写入范围透明可追溯 | FR-01、FR-02 |
| FR-07 | 渲染流程图、代码高亮、章节图标与页面审阅交互 | HTML 中的 Mermaid 图源、代码块、内置图标标记及审阅控件 | 原行为：请求 `fonts.googleapis.com` 图标字体与 `cdn.jsdelivr.net` 脚本，Mermaid 固定 `neutral/dark` 主题，仅支持基础展示 → 本次行为：全部第三方前端库（Mermaid、Highlight.js、按需 ECharts）统一使用国内可稳定直连的固定版本 CDN；图标改用基座内置语义 SVG 图标（零外部字体请求）；Mermaid 自动联动宿主品牌与表面色变量；内置深浅色手动切换、宽图放大预览、代码块一键复制、目录滚动高亮与 CDN 离线回退 | 国内网络秒开无阻塞，图表色调与宿主统一，审阅交互开箱即用 | FR-02、FR-04 |

## 5. UI 视觉与交互（按需）

### UI-01：技术方案 HTML 审阅页与版式体系

**设计依据**：
- 宿主设计系统参考（以本仓库自身作为首个真实适配基准）：`design-system/BXY_DESIGN_SYSTEM.md`、`design-system/bxy-design-tokens.css`、`design-system/bxy-design-tokens.json`、`web/index.html`、`web/assets/logo.png`。
- 存量对照基线：`mai-specs/990-qoder-deepseek-harness/design/TECH_DESIGN.html`、`mai-specs/994-technical-debt-governance/design/TECH_DESIGN.html`。
- 本次高保真可交互原型：[交互审阅原型](prototype/index.html)（内置宿主规范适配态 vs 默认工程主题态、4 套版式原型、浅/深色切换、ECharts + Mermaid + Diff 目录树、CDN 离线降级态与内容缺口态切换）。

| 页面区域/控件 | 新增/变更 | 对照设计的功能与交互说明 | 关联需求 |
|---|---|---|---|
| 顶栏品牌与工具区 | 新增 | 左侧展示宿主项目 Logo（如有）+ 项目名称 + `COPY-01` 分类标识；右侧提供章节导航（`editorial` / `pipeline` / `bento` 模式下吸顶，`sidebar` 模式下移入左侧常驻栏）与浅/深色切换按钮（`COPY-02` / `COPY-03`）。 | FR-01、FR-03、FR-07 |
| 首屏焦点区（Hero） | 变更 | 去除单一固定双栏三框模板，随 `data-layout` 切换构图：`editorial` 为左文右架构焦点图，`sidebar` 为紧凑文档头 + 宽幅主架构图，`pipeline` 为全宽阶段链路图，`bento` 为标题 + 关键取舍/指标网格；首屏内联 SVG 自动继承 `--doc-brand` 与 `--doc-text`。 | FR-03 |
| 章节与内置语义图标 | 变更 | 移除 Google Material Symbols 在线字体依赖，章节标题按需使用内置单色线性 SVG 图标（`architecture`、`database`、`flow`、`module`、`diff`、`summary`），无意义装饰图标省略。 | FR-07 |
| Mermaid 架构/流程容器 | 变更 | 运行时读取当前计算后的宿主主题 CSS 变量生成 `themeVariables` 渲染 SVG；右上角提供 `COPY-07`“放大查看”按钮（点击打开模态预览灯箱，支持 Esc 或 `COPY-08` 关闭），底部保留 `COPY-09`“查看图源”折叠区。 | FR-07 |
| ECharts 定量图表容器 | 新增 | 仅在含定量数据的章节渲染，自动匹配宿主品牌色盘与浅/深背景，随容器宽度自适应重绘；底部提供 `COPY-10`“查看图表数据”折叠表格，供离线或读屏核对精确数值。 | FR-04、FR-07 |
| 变更文件目录树与核心代码 | 变更 | `diff` 代码块按目录层级展示 `+`（新增）、`!`（修改）、`-`（删除）及单句用途；核心代码标明“现有实现 / 拟议代码 / 伪代码”，右上角提供 `COPY-04`“复制代码”按钮，多方案或新旧实现对比支持 `data-tabs` 标签页切换。 | FR-06、FR-07 |
| 离线降级与缺口状态条 | 新增 | 当任一外部 CDN 脚本加载失败时，页首展示非模态单行状态提示 `COPY-11`，并自动展开所有 Mermaid 图源与 ECharts 数据表；源 Markdown 存在设计缺口时在对应章节展示 `COPY-12` 前缀说明。 | FR-07 |

**状态与反馈**：
- **默认态**：跟随系统 `prefers-color-scheme` 初始化浅色或深色主题，渲染宿主 Token、首屏 SVG、Mermaid、代码高亮与按需 ECharts。
- **手动主题切换态**：点击 `COPY-02` / `COPY-03` 即时切换 `data-theme="light|dark"`（当前会话内生效），Mermaid 与 ECharts 同步按新主题色板重绘，按钮文案与 `aria-pressed` 同步更新。
- **图表放大预览态**：点击 `COPY-07` 在原生 `<dialog>` 灯箱中全宽展示对应 SVG，焦点移入 `COPY-08` 关闭按钮，支持横向/纵向滚动查看细节，按 `Esc`、点击遮罩或关闭按钮关闭并回收焦点。
- **代码复制反馈态**：点击 `COPY-04` 写入剪贴板后按钮文案变为 `COPY-05`“已复制”，1.8 秒后恢复 `COPY-04`；浏览器剪贴板受限时显示 `COPY-06`。
- **CDN 离线/加载失败恢复态**：脚本超时或离线时隐藏空白画布容器（`hidden`），显示 `COPY-11` 状态条并自动展开 `<details>` 原始 Mermaid 定义与 ECharts 数据表，不抛出未捕获异常阻塞页面交互。
- **空章节/无定量数据态**：源方案不涉及数据库、类图或定量数据时直接省略对应章节与 ECharts CDN 标签，不渲染空卡片或占位图；权限控制与不可逆高风险确认态在本纯本地只读审阅页面中不适用。

## 6. 业务规则与约束（Rules）

| 规则 ID | 业务规则、状态流转、权限或数据约束 | 关联需求 |
|---|---|---|
| BR-01 | **写入边界约束**：`my-render-design-html` 仅允许写入两处路径：① 与源 Markdown 同目录同名的 `.html` 文件；② 目标项目 `mai-specs/_design/` 目录下的公共基座与项目主题文件。源 Markdown、代码附录、宿主业务源码与 Feature Phase 状态严禁修改。 | FR-01、FR-02、FR-05 |
| BR-02 | **受控探测预算与安全边界**：首次探测宿主设计规范仅在目标项目根目录内按固定候选路径白名单检索（如 `design-system/`、根级样式/主题配置、`web/`、`public/`、`src/` 顶层样式入口），最多读取 5 个文件；跳过 `node_modules/`、`dist/`、`.git/`、二进制大文件与指向仓库外部的软链接。 | FR-01 |
| BR-03 | **引用优先与定制保护**：若宿主仓库已存在浏览器可直接加载的纯 CSS 变量文件或静态 SVG/PNG Logo，`project-theme` 优先采用相对路径引用并补充语义变量映射，不复制整份宿主样式库；若检测到 HTML 目标文件或 `_design/` 下已有非本 Skill 生成的手写文件、软链接或手工定制主题，默认保留现场并说明原因，不静默覆盖。 | FR-01、FR-05、FR-08 |
| BR-04 | **相对路径精确计算**：生成的 HTML 可能位于默认 `mai-specs/NNN-slug/design/TECH_DESIGN.html` 或 `FEATURE_LAYOUT.json` 自定义路径，外链 `mai-specs/_design/` 与宿主静态资源（如 Logo、Token CSS）时必须依据 HTML 实际输出目录计算准确的相对路径。 | FR-01、FR-05 |
| BR-05 | **定量图表真实性硬约束**：仅当源方案或代码基线包含明确的数值指标（容量、延迟、吞吐、文件/行数规模、复杂度对比等）时才允许输出 `data-echarts` 图表并挂载 ECharts CDN；严禁为凑视觉效果编造虚构数值或装饰性图表。 | FR-04 |
| BR-06 | **视觉去模板化与可访问性**：严禁无依据添加渐变巨幅横幅、发光毛玻璃、Emoji 装饰或空洞宣传语；浅色与深色模式下正文与背景对比度须清晰可读，状态表达同时具备文字或形状标识，不单独依赖颜色。 | FR-01、FR-03、FR-07 |
| BR-07 | **包分发与零运行时依赖**：新增的公共基座资源随 `assets/skills/my-render-design-html/` 分发并登记至 `manifest.yml`；`my-ai-infra` 保持零运行时第三方 npm 依赖。 | FR-02 |

| 非功能 ID | 性能、可靠性、安全或可访问性要求 | 适用条件与验证口径 |
|---|---|---|
| NFR-01 | **本地 `file://` 零构建直开**：生成的 `.html` 在桌面浏览器通过 `file://` 协议直接打开时，本地外链 CSS/JS 正常执行，控制台无 CORS 拦截或未捕获脚本错误（禁止对本地外链脚本使用 `<script type="module" src="...">`）。 | macOS / 主流 Chromium 浏览器通过 `file://` 打开生成产物实测 |
| NFR-02 | **国内网络直连与零境外字体阻塞**：页面不得发起 `fonts.googleapis.com`、`fonts.gstatic.com` 请求；Mermaid、Highlight.js 与按需 ECharts 锁定具体稳定版本号并使用国内可直连 HTTPS CDN，设置 `referrerpolicy="no-referrer"` 与 Mermaid `securityLevel: 'strict'`。 | 检查 HTML 网络请求列表与源码引用，确认无境外阻塞域名与 XSS 注入面 |
| NFR-03 | **单篇生成 Token 缩减**：在同等 Markdown 输入规模下，生成的 `.html` 文件不再内联基础组件 CSS 与运行时 JS，纯样式与脚本行数不超过 30 行（仅允许必要的页面级首屏 SVG 局部微调变量）。 | 对比新旧 HTML 产物的 `<style>` / `<script>` 行数与字节数 |
| NFR-04 | **多视口响应式与键盘可访问性**：在桌面端（1440px / 1280px）与窄屏端（390px / 375px）均无整页横向溢出（宽图与宽表在容器内局部横向滚动）；主题切换、代码复制、折叠面板与图表灯箱均支持键盘 `Tab`、`Enter/Space`、`Esc` 操作，且遵循 `prefers-reduced-motion: reduce`。 | Playwright 或 headless 浏览器在 1440px 与 390px 浅/深模式下核验 |

## 7. 范围与边界（Scope）

- **包含**：
  - 重构 `assets/skills/my-render-design-html/SKILL.md` 及其随包基座资源（`review-base.css`、`review-runtime.js`、轻量 HTML 结构骨架说明与宿主探测指南）（`FR-01`～`FR-05`、`FR-07`、`FR-08`）。
  - 定义 `mai-specs/_design/` 下的公共基座与项目级宿主主题（`project-theme.json`、`project-theme.css`）数据结构、探测规则与复用/刷新契约（`FR-01`、`FR-02`、`FR-08`）。
  - 预置 4 套版式原型（`editorial`、`sidebar`、`pipeline`、`bento`）、内置语义 SVG 图标集、Mermaid 宿主配色联动及按需 Apache ECharts 国内 CDN 接入（`FR-03`、`FR-04`、`FR-07`）。
  - 同步优化 `assets/skills/my-create-design/` 简版模板的文件变更列指引与收尾产物说明，更新 `manifest.yml`、相关文档与自动化校验测试（`FR-06`、`BR-07`）。
- **不包含**：
  - 将生成的 HTML 编译打包为带全部离线第三方库源码（数 MB 级 Mermaid + ECharts 内联）的单文件归档工具（如需外发完整目录，连同 `mai-specs/_design/` 或通过静态托管工具一并发布）。
  - 在 `mai init` / `mai sync` 阶段强制为所有未生成技术方案的项目预先扫描前端代码或预建 `mai-specs/_design/` 空目录（保持按需生成原则）。
  - 修改目标宿主项目自身的业务组件、设计系统文件或前端构建配置。
  - 引入服务端渲染服务、Node 构建打包依赖或浏览器端框架（React / Vue）。
- **依赖**：
  - 本地现代浏览器支持 CSS Custom Properties、`color-scheme`、`<dialog>` 与经典 `defer` 脚本。
  - 在线查看完整渲染后的 Mermaid 图表、代码高亮与 ECharts 图表依赖国内静态资源 CDN 可达；离线环境下依赖本地 `mai-specs/_design/` 基座实现优雅降级阅读。

## 8. 研发资源（按需）

| 资源 ID | 类型 | 实际链接/路径或本文位置 | 用途/关联需求 | 确认与核验状态 |
|---|---|---|---|---|
| RES-01 | 交互原型 | [prototype/index.html](prototype/index.html) | 展示宿主主题适配、4 套版式切换、浅深色联动、ECharts + Mermaid + Diff 树与离线/缺口态 | 已生成并通过 headless Chrome 1440px/390px 多状态核验 |
| RES-02 | 宿主规范基准 | `design-system/BXY_DESIGN_SYSTEM.md`、`design-system/bxy-design-tokens.css`、`web/assets/logo.png` | 本仓库自身的设计 Token 与品牌资产，用作原型视觉依据及后续本仓自举验收基准 | 已读取核验 |
| RES-03 | 存量对照样本 | `mai-specs/990-qoder-deepseek-harness/design/TECH_DESIGN.html`、`mai-specs/994-technical-debt-governance/design/TECH_DESIGN.html` | 验证旧模板同质化问题及改造前后的 Token/视觉对比基线 | 已读取核验 |
| RES-04 | 关联上游模板 | `assets/skills/my-create-design/assets/templates/TECH_DESIGN.simple.tmpl.md`、`assets/skills/my-create-design/SKILL.md` | 对齐变更文件清单粒度与 HTML 转换收尾报告口径（`FR-06`） | 已读取核验 |

### 最终文案

以下文案为审阅基座（`review-base.css` / `review-runtime.js` 及生成 HTML 壳层）中用户可见控件与状态提示的唯一真源，静态原型 `prototype/index.html` 与后续实现保持逐字一致：

| 文案 ID | 位置/触发状态 | 最终文字 | 变量与格式规则 |
|---|---|---|---|
| COPY-01 | 顶栏品牌区副标题（默认后缀） | `技术方案审阅` | 前置宿主项目名时格式为 `{项目名} · 技术方案审阅`；无项目名时单独显示 `技术方案审阅` |
| COPY-02 | 顶栏主题切换按钮（当前为浅色模式时） | `切换深色` | 按钮文本及 `aria-label` 一致 |
| COPY-03 | 顶栏主题切换按钮（当前为深色模式时） | `切换浅色` | 按钮文本及 `aria-label` 一致 |
| COPY-04 | 代码块右上角复制按钮（默认态） | `复制代码` | 纯文本按钮 |
| COPY-05 | 代码块右上角复制按钮（复制成功后 1.8s 内） | `已复制` | 1.8 秒后恢复为 `COPY-04` |
| COPY-06 | 代码块右上角复制按钮（剪贴板写入被拒绝时） | `复制失败，请手动选中复制` | 2.5 秒后恢复为 `COPY-04` |
| COPY-07 | 图表容器右上角放大按钮 | `放大查看` | 触发原生 `<dialog>` 预览当前图表 |
| COPY-08 | 图表放大预览弹窗右上角关闭按钮 | `关闭预览` | 支持点击或按 `Esc` 触发 |
| COPY-09 | Mermaid 图表下方原始定义折叠标题 | `查看图源` | 在线渲染成功时默认收起；CDN 离线或语法失败时自动展开 |
| COPY-10 | ECharts 图表下方数据明细折叠标题 | `查看图表数据` | 在线渲染成功时默认收起；CDN 离线或初始化失败时自动展开 |
| COPY-11 | 页面顶部非模态降级提示条（任一外部 CDN 加载失败时） | `外部图表与高亮脚本未加载，已展示原始图源与代码文本。` | 全部 CDN 正常时隐藏（`hidden`） |
| COPY-12 | 章节内源方案缺失关键字段/关系/代码时的说明前缀 | `方案待补齐：` | 后接具体缺失项事实说明，如 `方案待补齐：源文档未列出订单明细表字段类型。` |

### 业务枚举与预置数据

| 枚举/字段 | 值 | 显示名/含义 | 默认、排序、停用或空值规则 |
|---|---|---|---|
| `data-layout`（版式原型） | `editorial` | 通栏审阅式（双栏首屏 + 吸顶导航 + 单列章节） | 常规功能特性默认版式；缺省或未知值回退为 `editorial` |
| `data-layout`（版式原型） | `sidebar` | 侧栏规格式（左侧常驻目录 + 右侧宽幅内容画布） | 适用于章节 ≥ 5 且含多张 ER 图、接口表或长代码附录的系统方案 |
| `data-layout`（版式原型） | `pipeline` | 链路看板式（全宽主链路首屏 + 阶段递进卡片） | 适用于数据管道、CLI 装配流、状态机或异步编排方案 |
| `data-layout`（版式原型） | `bento` | 决策网格式（首屏核心取舍/量化指标网格 + 展开详述） | 适用于性能优化、技术债治理、重构与多方案对比 |
| `project-theme.json#mode` | `detected` | 已从宿主项目提取/关联设计规范 | 检出有效色板、Token 文件或前端主题配置时写入 |
| `project-theme.json#mode` | `fallback` | 未检出前端界面规范，采用工程默认主题 | 纯后端/CLI/脚本仓库无界面规范时写入，后续跳过重复探测 |

## 9. 验收标准（Acceptance Criteria）

### AC-01：宿主设计规范首次自动探测、引用与固化

**关联**：FR-01、FR-02、BR-01、BR-02、BR-03

- **Given**：目标项目包含前端样式或设计规范（如本仓库 `design-system/bxy-design-tokens.css` 与 `web/assets/logo.png`），且 `mai-specs/_design/` 尚未创建。
- **When**：对任一技术方案 Markdown 执行 `my-render-design-html`。
- **Then**：
  1. 自动探测不超过 5 个候选文件，生成 `mai-specs/_design/review-base.css`、`review-runtime.js`、`project-theme.json` 与 `project-theme.css`。
  2. `project-theme` 准确关联宿主品牌色（如 `#ff7918`）、浅/深表面与文字色阶、圆角规范及 Logo 相对路径，不复制整份宿主组件库，宿主业务文件无任何修改。
- **验证方式**：在隔离测试目录及本仓库真实方案上执行转换，检查 `mai-specs/_design/` 产物结构、引用路径与 `git status`。

### AC-02：后续转换直接复用已固化主题与人工定制保护

**关联**：FR-08、BR-01、BR-03

- **Given**：目标项目 `mai-specs/_design/` 下已存在有效的基座文件与 `project-theme.css`（含用户手工调整过某个语义色值或圆角变量）。
- **When**：对新的 Feature 技术方案常规执行 `my-render-design-html`（未要求刷新主题）。
- **Then**：直接读取现有 `project-theme.json` 并生成外链 `_design/` 的新 `.html`，`project-theme.css` 中的用户手工修改完整保留，不重新扫描宿主前端目录。
- **验证方式**：自动化测试与行为核验：修改 `project-theme.css` 标记值后转换新方案，断言该文件未被覆盖。

### AC-03：纯后端/无前端规范仓库的默认主题兜底

**关联**：FR-01、FR-08

- **Given**：目标仓库仅有后端/CLI 代码，无任何 CSS、Tailwind、UI 组件库或 `design-system/`。
- **When**：首次执行 `my-render-design-html`。
- **Then**：`project-theme.json` 记录 `"mode": "fallback"`，生成中性克制的工程默认 `project-theme.css`，HTML 正常渲染且后续调用直接复用该配置。
- **验证方式**：在无前端文件的隔离项目夹具上验证生成产物与 `mode` 字段。

### AC-04：纯模型直出 HTML 外链协议、`file://` 直开与 Token 缩减

**关联**：FR-05、BR-04、NFR-01、NFR-03

- **Given**：源技术方案位于默认路径 `mai-specs/NNN-slug/design/TECH_DESIGN.md` 或 `FEATURE_LAYOUT.json` 自定义子目录。
- **When**：执行 `my-render-design-html` 生成同名 `.html`。
- **Then**：
  1. `.html` 通过精确计算的相对路径 `<link rel="stylesheet">` 与经典 `<script defer src="...">` 引用 `mai-specs/_design/` 基座与主题，不包含 `<script type="module" src="...">` 本地跨文件模块引用。
  2. `.html` 内不再重复内联基础排版 CSS 与 Mermaid/Highlight/ECharts 初始化脚本，页面内联 `<style>` / `<script>` 总行数 ≤ 30 行。
  3. 通过浏览器 `file://` 直接打开时样式完整生效，控制台零 CORS 或脚本异常。
- **验证方式**：静态检查 `.html` 行数与标签结构，并用 headless Chromium 通过 `file://` URL 打开断言计算样式与 `pageerror` 为空。

### AC-05：4 套版式原型差异化与首屏 SVG 定制

**关联**：FR-03、BR-06

- **Given**：分别提供常规模块特性方案、多实体/多接口复杂方案、流水线编排方案与含对比指标的治理方案。
- **When**：通过 `my-render-design-html` 生成对应 HTML，或在浏览器检验 `data-layout="editorial|sidebar|pipeline|bento"`。
- **Then**：4 套版式呈现明确的导航位置与首屏/正文网格差异，首屏内联 SVG 准确表达对应方案的核心模块关系并跟随 `--doc-brand` 与浅/深主题变色，无照搬固定三节点示例文案或装饰性渐变横幅。
- **验证方式**：浏览器视口（1440px / 390px）截图与计算布局结构对比。

### AC-06：国内图表库（ECharts）按需加载与数据真实性边界

**关联**：FR-04、FR-07、BR-05、NFR-02

- **Given**：方案 A 含有明确的容量/延迟对比表，方案 B 仅含定性架构与接口说明。
- **When**：分别生成 HTML 审阅版。
- **Then**：
  1. 方案 A 的 HTML 包含 `data-echarts` 容器、`COPY-10` 数据折叠表及国内稳定 CDN 的 ECharts 脚本引用，图表在浅/深模式下正常绘制且随窗口缩放自适应。
  2. 方案 B 的 HTML 不包含 `data-echarts` 容器，也不输出 ECharts `<script>` 标签，未编造任何虚构数值图表。
- **验证方式**：对比有/无定量数据样本生成的 HTML 标签、网络请求与浏览器渲染结果。

### AC-07：国内静态资源直连、内置图标、交互能力与离线降级

**关联**：FR-07、NFR-02、NFR-04

- **Given**：已生成的 `TECH_DESIGN.html` 在浏览器中打开。
- **When**：分别在正常网络与拦截全部外部 CDN 请求的离线模式下测试浅/深色切换、代码复制、图表放大灯箱及窄屏浏览。
- **Then**：
  1. 全程零 `fonts.googleapis.com` / `fonts.gstatic.com` 请求，内置 SVG 图标正常显示；Mermaid 流程图节点与连线配色融合宿主品牌色。
  2. 浅/深切换、代码复制（`COPY-04` → `COPY-05`）、图表放大灯箱（`COPY-07` / `COPY-08` / `Esc`）及键盘焦点流转均正常可用；1440px 与 390px 视口无整页横向滚动条。
  3. 拦截外部 CDN 时，顶部展示 `COPY-11` 提示条，所有 Mermaid `COPY-09` 图源与 ECharts `COPY-10` 数据表自动展开，正文、首屏 SVG 与本地主题样式保持完好。
- **验证方式**：Playwright / headless 浏览器在线与离线拦截双模式回归测试。

### AC-08：上下游文件清单衔接、冲突保护与仓库分发验收

**关联**：FR-06、BR-01、BR-03、BR-07

- **Given**：更新后的 `my-create-design` 与 `my-render-design-html` 资产及 `manifest.yml`。
- **When**：检查简版技术方案模板、遇到手写/软链同名 `.html` 冲突场景，并执行 `npm run verify`。
- **Then**：
  1. `TECH_DESIGN.simple.tmpl.md` 明确引导输出具体变更文件路径与增删改标记，与 HTML 中的 `+ / ! / -` `diff` 目录树清单无缝衔接。
  2. 目标 `.html` 为非本 Skill 生成的手写文件或软链接时保留现场并报告冲突。
  3. `npm run build:skill`、`npm run lint`、`npm run validate` 与 `npm test` 全部通过。
- **验证方式**：运行 `npm run verify` 及冲突夹具校验。

## 待确认事项

| 问题/假设 | 来源 | 影响的编号/范围 | 是否阻塞 | 决策人/状态 |
|---|---|---|---|---|
| 国内公共 CDN 默认主源拟优先选用字节跳动静态资源库 / BootCDN / ZStatic（Cloudflare/国内双栈镜像）中经实测锁定具体版本号的稳定 HTTPS 地址，技术方案阶段实测连通性与 SRI/回退策略后拍板具体 URL | 研发技术细化 | FR-04、FR-07、NFR-02 | 否（不阻塞 PRD 与技术设计启动，在技术方案中给出实测可达 URL） | 研发/负责人（设计阶段确认） |
| 已有项目存在旧版内联单文件 `TECH_DESIGN.html`（含 `data-generated-by="my-render-design-html"`）时，默认按“仅在对该 Feature 重新执行渲染时升级为外链 `_design/` 新版，不批量改写历史未触达 Feature 的旧 HTML”处理 | 兼容性默认假设 | FR-05、FR-08 | 否 | 默认生效，如有异议可调整 |
