# 989: 技术方案 HTML 审阅版宿主样式自适应与组件基座固化

| 项 | 值 |
|---|---|
| Phase | dev |
| Profile | standard |
| 优先级 | P1 |
| 负责人 | andy |
| 目标日期 | 待填 |
| 涉及子系统 | assets/skills/my-render-design-html、assets/skills/my-create-design、manifest.yml、docs、test |

## 一句话描述

重构 my-render-design-html：固定审阅内容结构，采用纯模型直出 HTML 外链 mai-specs/_design/ 公共基座与固化的宿主设计规范，切换国内图表库与静态资源，降低生成 Token 消耗并实现样式自适应与多样化。

## 背景

现有 my-render-design-html 单文件模板内联固定具象 CSS/JS 与示例 SVG，导致不同项目和方案生成的 HTML 样式千篇一律、每次重复生成样板代码浪费 Token，且缺少对目标项目配色、Logo、字体、布局与排版规范的自动探测与固化复用能力。

## 关键决策

- 采用“纯模型直出语义化 HTML + 相对路径外链 `mai-specs/_design/` 公共基座与宿主主题”架构，使用经典 `defer` 脚本与 `<link rel="stylesheet">` 保证本地 `file://` 零构建直开。
- 宿主界面设计规范首次按白名单（上限 5 个文件）探测并优先引用宿主既有资源，固化为 `mai-specs/_design/project-theme.json` 与 `project-theme.css`；无前端规范仓库自动落入工程默认 `fallback` 主题。
- 保持 7 段式核心阅读结构固定，在公共基座预置 `editorial`、`sidebar`、`pipeline`、`bento` 4 套版式原型；移除境外 Google Fonts 依赖，改用内置语义 SVG 图标与经实测无并发限流的国内稳定双源 CDN（主源阿里云 `registry.npmmirror.com` + 备源 `cdn.bootcdn.net`，覆盖 Mermaid `11.12.0`、Highlight.js `11.11.1` 及按需挂载的 Apache ECharts `5.6.0`）。
- 零侵入 `src/` 装配器源码，直接复用 `src/store.mjs` 现有的 Skill 递归文本文件分发能力，在 [design/TECH_DESIGN.md](design/TECH_DESIGN.md) 拆解为 `T-01`～`T-04` 四项文件级任务。
- 有效需求来源与 AC（`AC-01`～`AC-08`）及界面文案真源（`COPY-01`～`COPY-12`）统一维护在 [spec/PRD.md](spec/PRD.md)。
- 技术方案确定 `project-theme.json`（生成期 Agent 元数据）与 `project-theme.css`（浏览器端 `getComputedStyle` 变量表）分离，避免本地 `file://` 下 `fetch()` CORS 报错。

## 上下文索引

- [素材索引](context/_INDEX.md)
- [产品需求与验收条件](spec/PRD.md)
- [交互审阅原型](spec/prototype/index.html)
- [技术方案](design/TECH_DESIGN.md)
- [供评审的代码设计](design/CODE_DESIGN.md)
- [HTML 审阅版](design/TECH_DESIGN.html)
- [实施记录与 AC 覆盖](dev/IMPLEMENTATION.md)
