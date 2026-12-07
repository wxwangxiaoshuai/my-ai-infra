# 供评审的代码设计：技术方案 HTML 宿主样式自适应与组件基座固化

> Feature：989 | 关联主文：[TECH_DESIGN.md](TECH_DESIGN.md) | 状态：设计示意（国内 CDN 与 `file://` 动态加载核心链路已做最小浏览器验证，尚未写入生产 `assets/`）

[返回技术方案主文](TECH_DESIGN.md) · [返回需求简报](../BRIEF.md)

---

## 1. 宿主主题契约设计（`project-theme.json` 与 `project-theme.css`）

- **目标路径**：目标项目 `mai-specs/_design/project-theme.json`、`mai-specs/_design/project-theme.css`（拟新增运行时目标项目规格产物）
- **变更语义**：将宿主设计发现结果拆分为 Agent 读取的 JSON 元数据与浏览器读取的语义 CSS 变量表，避免在 `file://` 下 `fetch` 本地 JSON。
- **审查问题**：`bridgedStylesheets` 使用 `@import` 桥接宿主 CSS 时，是否会污染审阅页基础标签样式？
  - **设计约束**：仅允许 `@import` 纯 CSS 自定义属性文件（如 `*tokens*.css`、`variables.css`）；若宿主样式文件包含全局标签重置（如 `body { overflow: hidden }`），则提取其中的 `:root` 变量值直接写入 `project-theme.css`，避免破坏审阅页滚动与排版。

```json
{
  "version": 1,
  "generatedBy": "my-render-design-html",
  "mode": "detected",
  "brandName": "my-ai-infra",
  "logoPath": "web/assets/logo.png",
  "defaultLayout": "editorial",
  "sources": [
    "design-system/BXY_DESIGN_SYSTEM.md",
    "design-system/bxy-design-tokens.css",
    "web/index.html"
  ],
  "bridgedStylesheets": [
    "../../design-system/bxy-design-tokens.css"
  ]
}
```

```css
/* mai-specs/_design/project-theme.css（本仓库 BXY 设计系统桥接示例） */
@import url("../../design-system/bxy-design-tokens.css");

:root,
[data-theme="light"] {
  --doc-brand: var(--bxy-color-brand, #ff7918);
  --doc-brand-strong: #9a4000;
  --doc-brand-soft: var(--bxy-color-brand-bg, #fff1e7);
  --doc-bg: var(--bxy-color-page, #f5f5f5);
  --doc-surface: var(--bxy-color-card, #ffffff);
  --doc-surface-muted: var(--bxy-color-pressed, #f6f6f6);
  --doc-text: var(--bxy-color-text, #262626);
  --doc-text-secondary: var(--bxy-color-text-secondary, #606265);
  --doc-border: var(--bxy-color-border, #efefef);
  --doc-border-strong: var(--bxy-color-progress, #d7d7d7);
  --doc-success: #176b33;
  --doc-danger: #af241a;
  --doc-radius: var(--bxy-radius-lg, 12px);
  --doc-radius-sm: var(--bxy-radius-md, 8px);
  --doc-font-sans: var(--bxy-font-product);
  --doc-font-mono: var(--bxy-font-mono);
}

[data-theme="dark"] {
  --doc-brand: #ff7918;
  --doc-brand-strong: #ffb076;
  --doc-brand-soft: rgba(255, 121, 24, 0.14);
  --doc-bg: #181818;
  --doc-surface: #101010;
  --doc-surface-muted: #1f1f1f;
  --doc-text: #dbdbdb;
  --doc-text-secondary: #9b9b9b;
  --doc-border: #262626;
  --doc-border-strong: #383838;
  --doc-success: #4ade80;
  --doc-danger: #f87171;
}
```

---

## 2. 轻量外链 HTML 壳层模板（`DESIGN_REVIEW.tmpl.html`）

- **目标文件**：`assets/skills/my-render-design-html/assets/templates/DESIGN_REVIEW.tmpl.html`（修改既有 233 行内联模板 → 约 42 行外链壳层）
- **变更语义**：移除全部具象 `<style>`、Google Fonts `<link>`、固定三节点 SVG 与内联 `<script type="module">`，仅保留外链锚点与组件声明结构契约。
- **审查问题**：当 `sidebar` 版式激活时导航目录如何避免维护两份 HTML？
  - **设计约束**：HTML 仅在顶栏输出一份 `<nav class="doc-nav" data-toc>`，`review-runtime.js` 在 `data-layout="sidebar"` 下自动克隆该导航至 `.doc-shell` 侧栏位，消除模型重复输出两份目录链接的 Token 开销与不一致风险。

```html
<!doctype html>
<html lang="zh-CN" data-generated-by="my-render-design-html">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>{{title}}</title>
  <link rel="stylesheet" href="{{design_rel}}/review-base.css">
  <link rel="stylesheet" href="{{design_rel}}/project-theme.css">
  <script defer src="{{design_rel}}/review-runtime.js"></script>
</head>
<body data-layout="{{layout}}">
  <div id="offline-banner" class="status-banner" role="status" hidden>外部图表与高亮脚本未加载，已展示原始图源与代码文本。</div>
  <header class="doc-topbar">
    <div class="brand-id">
      <!-- 有 logoPath 时输出：<img class="brand-logo" src="{{logo_rel}}" alt="{{brand_name}}" onerror="this.hidden=true"> -->
      {{brand_logo}}
      <span>{{brand_heading}}</span>
    </div>
    <div class="topbar-right">
      <nav class="doc-nav" data-toc aria-label="章节导航">{{navigation}}</nav>
      <button id="theme-toggle" type="button" class="btn-ghost" aria-label="切换深色" aria-pressed="false">切换深色</button>
    </div>
  </header>
  <div class="doc-shell">
    <main id="main-content">
      <section class="hero" aria-labelledby="doc-title">
        <div>
          <h1 id="doc-title">{{title}}</h1>
          <p class="hero-lead">{{lead}}</p>
        </div>
        <figure class="hero-graphic">
          <div class="svg-stage">{{hero_svg}}</div>
          <figcaption>{{hero_caption}}</figcaption>
        </figure>
        {{bento_metrics}}
      </section>
      <div class="sections-flow">
        {{sections}}
      </div>
    </main>
  </div>
</body>
</html>
```

---

## 3. 交互运行时与按需加载设计（`review-runtime.js`）

- **目标文件**：`assets/skills/my-render-design-html/assets/review-runtime.js`（拟新增，随包分发并按需同步至 `mai-specs/_design/review-runtime.js`）
- **变更语义**：封装全部浏览器端交互、内置图标、国内 CDN 按需加载与主备回退、宿主 CSS 变量联动重绘以及离线降级。
- **省略边界**：下方完整展开核心配置、资源加载器、主题联动渲染、ECharts 安全挂载、代码复制与灯箱状态机；`ICONS` 字典仅展示 2 个代表性 SVG 路径，实现时补齐全部 7 个章节图标路径。

```javascript
/* mai-specs/_design/review-runtime.js — 经典脚本（兼容 file:// 直开，零 ES Module 跨源依赖） */
(function () {
  'use strict';

  const COPY = Object.freeze({
    toggleDark: '切换深色',
    toggleLight: '切换浅色',
    copyCode: '复制代码',
    copied: '已复制',
    copyFailed: '复制失败，请手动选中复制',
    zoomIn: '放大查看',
    zoomClose: '关闭预览',
    mermaidSource: '查看图源',
    chartData: '查看图表数据',
    offlineNotice: '外部图表与高亮脚本未加载，已展示原始图源与代码文本。'
  });

  const CDN_MANIFEST = Object.freeze({
    hljsLightCss: [
      'https://registry.npmmirror.com/@highlightjs/cdn-assets/11.11.1/files/styles/github.min.css',
      'https://cdn.bootcdn.net/ajax/libs/highlight.js/11.11.1/styles/github.min.css'
    ],
    hljsDarkCss: [
      'https://registry.npmmirror.com/@highlightjs/cdn-assets/11.11.1/files/styles/github-dark.min.css',
      'https://cdn.bootcdn.net/ajax/libs/highlight.js/11.11.1/styles/github-dark.min.css'
    ],
    hljsScript: [
      'https://registry.npmmirror.com/@highlightjs/cdn-assets/11.11.1/files/highlight.min.js',
      'https://cdn.bootcdn.net/ajax/libs/highlight.js/11.11.1/highlight.min.js'
    ],
    mermaidScript: [
      'https://registry.npmmirror.com/mermaid/11.12.0/files/dist/mermaid.min.js',
      'https://cdn.bootcdn.net/ajax/libs/mermaid/11.12.0/mermaid.min.js'
    ],
    echartsScript: [
      'https://registry.npmmirror.com/echarts/5.6.0/files/dist/echarts.min.js',
      'https://cdn.bootcdn.net/ajax/libs/echarts/5.6.0/echarts.min.js'
    ]
  });

  const ICONS = Object.freeze({
    architecture: '<path d="M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/>'
    /* 其余 flow / module / code / metrics / summary 同构线性路径在实现中补齐 */
  });

  const root = document.documentElement;
  const chartInstances = [];
  let hljsLightLink = null;
  let hljsDarkLink = null;

  function loadWithFallback(urls, createNode) {
    let index = 0;
    function attempt() {
      if (index >= urls.length) return Promise.reject(new Error('All CDN mirrors unreachable'));
      const url = urls[index++];
      return new Promise((resolve, reject) => {
        const el = createNode(url);
        el.referrerPolicy = 'no-referrer';
        el.onload = () => resolve(el);
        el.onerror = () => { el.remove(); attempt().then(resolve, reject); };
        document.head.appendChild(el);
      });
    }
    return attempt();
  }

  function loadScript(urls, kind) {
    return loadWithFallback(urls, (url) => {
      const s = document.createElement('script');
      s.src = url;
      s.dataset.cdn = kind;
      return s;
    });
  }

  function loadStyle(urls, kind) {
    return loadWithFallback(urls, (url) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = url;
      l.dataset.cdn = kind;
      return l;
    });
  }

  function readThemeTokens() {
    const cs = getComputedStyle(root);
    const pick = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
    return {
      isDark: root.dataset.theme === 'dark',
      brand: pick('--doc-brand', '#2563eb'),
      surface: pick('--doc-surface', '#ffffff'),
      surfaceMuted: pick('--doc-surface-muted', '#f1f5f9'),
      text: pick('--doc-text', '#0f172a'),
      textSecondary: pick('--doc-text-secondary', '#475569'),
      border: pick('--doc-border', '#e2e8f0'),
      borderStrong: pick('--doc-border-strong', '#cbd5e1'),
      success: pick('--doc-success', '#15803d'),
      danger: pick('--doc-danger', '#b91c1c'),
      fontSans: pick('--doc-font-sans', 'system-ui, sans-serif')
    };
  }

  function markOfflineDegraded() {
    const banner = document.getElementById('offline-banner');
    if (banner) {
      banner.textContent = COPY.offlineNotice;
      banner.hidden = false;
    }
    document.querySelectorAll('[data-diagram] details, [data-echarts] details').forEach((d) => {
      d.hidden = false;
      d.open = true;
    });
  }

  async function renderMermaidAll() {
    if (!window.mermaid) return;
    const tokens = readThemeTokens();
    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      htmlLabels: false,
      theme: 'base',
      fontFamily: tokens.fontSans,
      themeVariables: {
        darkMode: tokens.isDark,
        background: tokens.surface,
        primaryColor: tokens.surfaceMuted,
        primaryBorderColor: tokens.brand,
        primaryTextColor: tokens.text,
        secondaryColor: tokens.surface,
        tertiaryColor: tokens.surfaceMuted,
        lineColor: tokens.brand,
        textColor: tokens.text,
        noteBkgColor: tokens.surfaceMuted,
        noteTextColor: tokens.text
      }
    });

    const figures = [...document.querySelectorAll('[data-diagram]')];
    for (const [idx, fig] of figures.entries()) {
      const stage = fig.querySelector('.diagram-output');
      const source = fig.querySelector('[data-mermaid]');
      const details = source?.closest('details');
      if (!stage || !source) continue;
      try {
        const id = `mmd-${tokens.isDark ? 'd' : 'l'}-${Date.now()}-${idx}`;
        const { svg } = await window.mermaid.render(id, source.textContent.trim());
        stage.innerHTML = svg;
        stage.hidden = false;
        if (details) details.open = false;
        ensureZoomButton(fig, stage);
      } catch {
        stage.hidden = true;
        if (details) { details.hidden = false; details.open = true; }
      }
    }
  }

  function renderEChartsAll() {
    if (!window.echarts) return;
    const tokens = readThemeTokens();
    const palette = [tokens.brand, tokens.success, '#3b82f6', '#8b5cf6', '#eab308', tokens.danger];
    const figures = [...document.querySelectorAll('[data-echarts]')];

    for (const fig of figures) {
      let stage = fig.querySelector('.chart-output');
      if (!stage) {
        stage = document.createElement('div');
        stage.className = 'chart-output';
        fig.prepend(stage);
      }
      const details = fig.querySelector('details');
      try {
        const rawOption = JSON.parse(fig.getAttribute('data-echarts') || '{}');
        let chart = window.echarts.getInstanceByDom(stage);
        if (!chart) {
          chart = window.echarts.init(stage, null, { renderer: 'svg' });
          chartInstances.push(chart);
        }
        chart.setOption(Object.assign({
          color: palette,
          backgroundColor: 'transparent',
          textStyle: { color: tokens.text, fontFamily: tokens.fontSans }
        }, rawOption), true);
        stage.hidden = false;
        ensureZoomButton(fig, stage);
      } catch {
        stage.hidden = true;
        if (details) { details.hidden = false; details.open = true; }
      }
    }
  }

  function syncHljsTheme() {
    const isDark = root.dataset.theme === 'dark';
    if (hljsLightLink) hljsLightLink.disabled = isDark;
    if (hljsDarkLink) hljsDarkLink.disabled = !isDark;
  }

  /* 灯箱、主题切换、侧栏目录克隆、Tabs、剪贴板复制与 ResizeObserver 初始化 */
  let lightbox = null;
  let lastZoomTrigger = null;

  function ensureLightbox() {
    if (lightbox) return lightbox;
    lightbox = document.createElement('dialog');
    lightbox.className = 'lightbox';
    lightbox.innerHTML = `<div class="lightbox-head"><strong>图表预览</strong><button type="button" class="btn-ghost js-lb-close">${COPY.zoomClose}</button></div><div class="lightbox-body"></div>`;
    document.body.appendChild(lightbox);
    const closeBtn = lightbox.querySelector('.js-lb-close');
    closeBtn.addEventListener('click', () => lightbox.close());
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener('close', () => { if (lastZoomTrigger) lastZoomTrigger.focus(); });
    return lightbox;
  }

  function ensureZoomButton(fig, stage) {
    if (fig.querySelector('.js-zoom')) return;
    let bar = fig.querySelector('.card-toolbar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'card-toolbar';
      fig.prepend(bar);
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-ghost js-zoom';
    btn.textContent = COPY.zoomIn;
    btn.addEventListener('click', () => {
      const dlg = ensureLightbox();
      lastZoomTrigger = btn;
      dlg.querySelector('.lightbox-body').innerHTML = stage.innerHTML;
      dlg.showModal();
      dlg.querySelector('.js-lb-close').focus();
    });
    bar.appendChild(btn);
  }

  async function boot() {
    /* 1. 初始化系统主题与切换按钮 */
    if (!root.dataset.theme) {
      root.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    const themeBtn = document.getElementById('theme-toggle');
    const updateThemeBtn = () => {
      if (!themeBtn) return;
      const isDark = root.dataset.theme === 'dark';
      const label = isDark ? COPY.toggleLight : COPY.toggleDark;
      themeBtn.textContent = label;
      themeBtn.setAttribute('aria-label', label);
      themeBtn.setAttribute('aria-pressed', String(isDark));
    };
    updateThemeBtn();
    themeBtn?.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      updateThemeBtn();
      syncHljsTheme();
      renderMermaidAll();
      renderEChartsAll();
    });

    /* 2. 注入内置线性 SVG 图标与侧栏目录克隆 */
    document.querySelectorAll('[data-icon]').forEach((el) => {
      const path = ICONS[el.dataset.icon];
      if (path) el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
    });
    const topNav = document.querySelector('[data-toc]');
    const shell = document.querySelector('.doc-shell');
    if (topNav && shell && !shell.querySelector('.side-toc')) {
      const side = topNav.cloneNode(true);
      side.className = 'side-toc';
      side.removeAttribute('data-toc');
      side.setAttribute('aria-label', '侧栏目录');
      shell.prepend(side);
    }

    /* 3. 初始化 Tabs 与代码复制按钮 */
    document.querySelectorAll('[data-tabs]').forEach((panel) => {
      const tabs = panel.querySelectorAll('[role="tab"]');
      tabs.forEach((tab) => tab.addEventListener('click', () => {
        tabs.forEach((t) => {
          const active = t === tab;
          t.setAttribute('aria-selected', String(active));
          const pane = document.getElementById(t.dataset.tabTarget);
          if (pane) pane.hidden = !active;
        });
      }));
    });
    document.querySelectorAll('.code-panel').forEach((panel) => {
      let head = panel.querySelector('.code-head');
      if (!head) {
        head = document.createElement('div');
        head.className = 'code-head';
        panel.prepend(head);
      }
      if (!head.querySelector('.js-copy')) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-ghost js-copy';
        copyBtn.textContent = COPY.copyCode;
        copyBtn.addEventListener('click', async () => {
          const pre = [...panel.querySelectorAll('pre')].find((p) => !p.hidden);
          if (!pre) return;
          try {
            await navigator.clipboard.writeText(pre.innerText);
            copyBtn.textContent = COPY.copied;
            setTimeout(() => { copyBtn.textContent = COPY.copyCode; }, 1800);
          } catch {
            copyBtn.textContent = COPY.copyFailed;
            setTimeout(() => { copyBtn.textContent = COPY.copyCode; }, 2500);
          }
        });
        head.appendChild(copyBtn);
      }
    });

    /* 4. 按页面实际节点按需加载国内 CDN（无 data-echarts 则零 ECharts 请求） */
    const tasks = [];
    if (document.querySelector('pre code')) {
      tasks.push(
        Promise.all([
          loadStyle(CDN_MANIFEST.hljsLightCss, 'hljs-light'),
          loadStyle(CDN_MANIFEST.hljsDarkCss, 'hljs-dark'),
          loadScript(CDN_MANIFEST.hljsScript, 'hljs')
        ]).then(([l, d]) => {
          hljsLightLink = l;
          hljsDarkLink = d;
          syncHljsTheme();
          window.hljs?.highlightAll();
        })
      );
    }
    if (document.querySelector('[data-diagram]')) {
      tasks.push(loadScript(CDN_MANIFEST.mermaidScript, 'mermaid').then(() => renderMermaidAll()));
    }
    if (document.querySelector('[data-echarts]')) {
      tasks.push(loadScript(CDN_MANIFEST.echartsScript, 'echarts').then(() => {
        renderEChartsAll();
        if (window.ResizeObserver) {
          const ro = new ResizeObserver(() => chartInstances.forEach((c) => c.resize()));
          document.querySelectorAll('.chart-output').forEach((el) => ro.observe(el));
        }
      }));
    }

    const settled = await Promise.allSettled(tasks);
    if (settled.some((r) => r.status === 'rejected')) {
      markOfflineDegraded();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
```

---

## 4. 公共样式基座与版式骨架关键结构（`review-base.css`）

- **目标文件**：`assets/skills/my-render-design-html/assets/review-base.css`（拟新增）
- **变更语义**：统一承载默认中性 Token、4 套 `data-layout` 栅格、图表/表格局部横向滚动与窄屏自适应退化。
- **审查问题**：`echarts` 容器高度与窄屏下双列网格如何避免挤压或高度塌陷？
  - **设计约束**：`.chart-output` 固定最小高度 `min-height: 18rem; width: 100%` 保证 ECharts SVG 渲染器首帧具备非零宽高；视口 `≤ 52rem` 时 `sidebar`、`pipeline`、`bento` 统一退化为单列栅格，`html, body { overflow-x: clip }` 配合 `.diagram-output, .table-wrap, pre { overflow-x: auto }` 确保整页零横向溢出。

```css
/* 默认中性工程回退变量（当 project-theme.css 为 fallback 或缺省某项时兜底） */
:root,
[data-theme="light"] {
  color-scheme: light;
  --doc-brand: #2563eb;
  --doc-brand-strong: #1d4ed8;
  --doc-brand-soft: #eff6ff;
  --doc-bg: #f8fafc;
  --doc-surface: #ffffff;
  --doc-surface-muted: #f1f5f9;
  --doc-text: #0f172a;
  --doc-text-secondary: #475569;
  --doc-border: #e2e8f0;
  --doc-border-strong: #cbd5e1;
  --doc-success: #15803d;
  --doc-danger: #b91c1c;
  --doc-radius: 10px;
  --doc-radius-sm: 6px;
  --doc-font-sans: system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
  --doc-font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

[data-theme="dark"] {
  color-scheme: dark;
  --doc-brand: #60a5fa;
  --doc-brand-strong: #93c5fd;
  --doc-brand-soft: rgba(96, 165, 250, 0.14);
  --doc-bg: #0f172a;
  --doc-surface: #1e293b;
  --doc-surface-muted: #0b1120;
  --doc-text: #f1f5f9;
  --doc-text-secondary: #94a3b8;
  --doc-border: #334155;
  --doc-border-strong: #475569;
  --doc-success: #4ade80;
  --doc-danger: #f87171;
}

/* 4 套版式原型核心布局差异 */
body .hero { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); gap: 1.5rem; align-items: center; }
body .side-toc { display: none; }

body[data-layout="sidebar"] .doc-topbar [data-toc] { display: none; }
body[data-layout="sidebar"] .doc-shell { max-width: 84rem; display: grid; grid-template-columns: 14.5rem minmax(0, 1fr); gap: 1.75rem; align-items: start; }
body[data-layout="sidebar"] .side-toc { display: flex; flex-direction: column; position: sticky; top: 4.25rem; }
body[data-layout="sidebar"] .hero { grid-template-columns: 1fr; }

body[data-layout="pipeline"] .hero { grid-template-columns: 1fr; border-top: 3px solid var(--doc-brand); }
body[data-layout="pipeline"] .sections-flow { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.25rem; }
body[data-layout="pipeline"] .sections-flow > .span-full { grid-column: 1 / -1; }

body[data-layout="bento"] .hero-bento-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; grid-column: 1 / -1; }

.chart-output { width: 100%; min-height: 18rem; }

@media (max-width: 52rem) {
  body .hero,
  body[data-layout="sidebar"] .doc-shell,
  body[data-layout="pipeline"] .sections-flow,
  body[data-layout="bento"] .hero-bento-metrics { grid-template-columns: 1fr; }
  body[data-layout="sidebar"] .doc-topbar [data-toc] { display: flex; }
  body[data-layout="sidebar"] .side-toc { display: none; }
}
```

---

## 5. Skill 探测预算与冲突保护契约（`SKILL.md` 核心规则片段）

- **目标文件**：`assets/skills/my-render-design-html/SKILL.md`（重写）
- **审查问题**：如何确保 Coding Agent 在常规二次调用时不浪费上下文重扫前端仓库，同时又能处理基座版本升级或手工定制保护？

```markdown
## 准备 `mai-specs/_design/` 基座与宿主主题

1. **检查与复用**：
   - 检查目标项目的 `mai-specs/_design/` 目录。若目标路径或其中文件为软链接，停止写入并报告冲突。
   - 若 `review-base.css` 或 `review-runtime.js` 缺失，将本 Skill 目录下的 [review-base.css](assets/review-base.css) 与 [review-runtime.js](assets/review-runtime.js) 原样复制到 `mai-specs/_design/`。
   - 若 `project-theme.json` 与 `project-theme.css` 已存在且用户未明确要求“刷新/重新提取项目设计规范”，直接读取 `project-theme.json` 获取 `brandName`、`logoPath` 与 `defaultLayout`，保留现有 `project-theme.css` 中的人工定制，跳过仓库探测。
2. **首次探测与固化（最多读取 5 个候选文件）**：
   - 若 `project-theme.json` 存在但缺少 `"generatedBy": "my-render-design-html"`，保留现场并提示冲突。
   - 按优先级检索目标项目根目录内的设计源（跳过 `node_modules`、`dist`、`build`、`.git`、`.agents` 及 >128KB 文件）：
     ① `design-system/`、`tokens/` 下的 `*tokens*.css`、`*tokens*.json` 与规范说明；
     ② 根目录或 `src/`、`web/`、`app/` 顶层的 `tailwind.config.*`、含 `:root` 变量的全局 CSS、主题配置文件；
     ③ `package.json`（项目名）及 `web/assets/`、`public/`、`assets/` 下的静态 `logo.svg|png`、`favicon.svg`（仅记相对路径，不读二进制内容）。
   - 检出有效设计规范时写入 `"mode": "detected"`：宿主已有纯 CSS 变量文件时优先通过 `@import url("...")` 桥接至 `--doc-*` 语义变量；编译态主题则提炼浅/深色值写入 `project-theme.css`。
   - 未检出前端或设计规范时写入 `"mode": "fallback"`，`project-theme.css` 仅保留注释说明沿用 `review-base.css` 默认工程主题，后续不再重复探测。
```
