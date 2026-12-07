import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { apply, doctor } from '../src/project.mjs';
import { defaultConfig, PACKAGE, TOOLS } from '../src/store.mjs';
import { read } from '../src/fs.mjs';

const SKILL_ROOT = 'assets/skills/my-render-design-html';
const CHROME_CANDIDATES = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean);

async function tempFixture(t) {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mai-design-html-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const home = path.join(root, 'home');
  const project = path.join(root, 'repo with spaces 中文');
  await fs.mkdir(project, { recursive: true });
  return { root, home, project };
}

async function launchBrowser() {
  const { chromium } = await import('playwright');
  try {
    return await chromium.launch({ headless: true });
  } catch {
    const executablePath = CHROME_CANDIDATES.find(candidate => existsSync(candidate));
    if (!executablePath) return null;
    return await chromium.launch({ headless: true, executablePath });
  }
}

test('my-render-design-html bundles lean shell, progressive init guide, and syncs across all tool adapters without premature _design directory', async t => {
  const { home, project } = await tempFixture(t);
  const config = { ...defaultConfig(), tools: Object.keys(TOOLS) };
  await apply(home, project, config);
  assert.equal((await doctor(home, project)).healthy, true);

  const expectedFiles = [
    'SKILL.md',
    'references/host-theme-init.md',
    'assets/review-base.css',
    'assets/review-runtime.js',
    'assets/templates/DESIGN_REVIEW.tmpl.html'
  ];

  for (const relative of expectedFiles) {
    const canonical = path.join(project, '.agents/skills/my-render-design-html', relative);
    assert.equal(await fs.readFile(canonical, 'utf8'), await read(PACKAGE, `${SKILL_ROOT}/${relative}`));
    for (const prefix of Object.values(TOOLS)) {
      const adapted = path.join(project, prefix, 'my-render-design-html', relative);
      assert.equal(await fs.realpath(adapted), await fs.realpath(canonical));
    }
  }

  await assert.rejects(fs.lstat(path.join(project, 'mai-specs/_design')), { code: 'ENOENT' });
});

test('Skill, template shell, and runtime satisfy token budget, copy single-source, layout archetypes, and zero foreign font requests', async () => {
  const skillMd = await read(PACKAGE, `${SKILL_ROOT}/SKILL.md`);
  const initMd = await read(PACKAGE, `${SKILL_ROOT}/references/host-theme-init.md`);
  const shellHtml = await read(PACKAGE, `${SKILL_ROOT}/assets/templates/DESIGN_REVIEW.tmpl.html`);
  const baseCss = await read(PACKAGE, `${SKILL_ROOT}/assets/review-base.css`);
  const runtimeJs = await read(PACKAGE, `${SKILL_ROOT}/assets/review-runtime.js`);
  const simpleDesignTmpl = await read(PACKAGE, 'assets/skills/my-create-design/assets/templates/TECH_DESIGN.simple.tmpl.md');

  assert.ok(skillMd.split('\n').length <= 80, 'Main SKILL.md must remain concise via progressive disclosure');
  assert.match(skillMd, /references\/host-theme-init\.md/);
  assert.match(initMd, /project-theme\.json/);
  assert.match(initMd, /fallback/);

  assert.ok(shellHtml.split('\n').length <= 45, 'Shell template must stay ultra-lean');
  assert.doesNotMatch(shellHtml, /<style[\s>]/i);
  assert.doesNotMatch(shellHtml, /type=["']module["']/i);
  assert.match(shellHtml, /href="\{\{design_rel\}\}\/review-base\.css"/);
  assert.match(shellHtml, /href="\{\{design_rel\}\}\/project-theme\.css"/);
  assert.match(shellHtml, /<script defer src="\{\{design_rel\}\}\/review-runtime\.js"><\/script>/);

  for (const content of [skillMd, initMd, shellHtml, baseCss, runtimeJs]) {
    assert.doesNotMatch(content, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  }

  for (const layout of ['sidebar', 'pipeline', 'bento']) {
    assert.match(baseCss, new RegExp(`\\[data-layout="${layout}"\\]`));
  }

  for (const copyText of [
    '技术方案审阅',
    '切换深色',
    '切换浅色',
    '复制代码',
    '已复制',
    '复制失败，请手动选中复制',
    '放大查看',
    '关闭预览',
    '查看图源',
    '查看图表数据',
    '外部图表与高亮脚本未加载，已展示原始图源与代码文本。',
    '方案待补齐：'
  ]) {
    assert.ok(runtimeJs.includes(copyText) || skillMd.includes(copyText), `Missing required PRD copy string: ${copyText}`);
  }

  assert.match(runtimeJs, /securityLevel:\s*'strict'/);
  assert.match(runtimeJs, /registry\.npmmirror\.com/);
  assert.match(runtimeJs, /cdn\.bootcdn\.net/);
  assert.match(simpleDesignTmpl, /变更文件（新增\/修改\/删除）/);
});

test('file:// runtime supports on-demand ECharts gating, host theme bridging, primary-to-backup CDN failover, offline degradation, and responsive layouts', async t => {
  const browser = await launchBrowser();
  if (!browser) {
    t.skip('No local Chromium binary available for file:// browser runtime verification');
    return;
  }
  t.after(() => browser.close());

  const { project } = await tempFixture(t);
  const designDir = path.join(project, 'mai-specs/_design');
  const customDocDir = path.join(project, 'docs/architecture');
  await fs.mkdir(designDir, { recursive: true });
  await fs.mkdir(customDocDir, { recursive: true });

  await fs.writeFile(path.join(designDir, 'review-base.css'), await read(PACKAGE, `${SKILL_ROOT}/assets/review-base.css`));
  await fs.writeFile(path.join(designDir, 'review-runtime.js'), await read(PACKAGE, `${SKILL_ROOT}/assets/review-runtime.js`));
  await fs.writeFile(path.join(designDir, 'project-theme.css'), `
    :root, [data-theme="light"] { --doc-brand: #ff7918; --doc-radius: 14px; }
    [data-theme="dark"] { --doc-brand: #ff9a52; }
  `);

  const withoutChartsPath = path.join(customDocDir, 'qualitative.html');
  await fs.writeFile(withoutChartsPath, `<!doctype html>
<html lang="zh-CN" data-generated-by="my-render-design-html">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Qualitative Spec</title>
  <link rel="stylesheet" href="../../mai-specs/_design/review-base.css">
  <link rel="stylesheet" href="../../mai-specs/_design/project-theme.css">
  <script defer src="../../mai-specs/_design/review-runtime.js"></script>
</head>
<body data-layout="sidebar">
  <header class="doc-topbar"><div class="brand-id"><span>demo · 技术方案审阅</span></div><div class="topbar-right"><nav class="doc-nav" data-toc><a href="#s1">架构</a></nav></div></header>
  <div class="doc-shell"><main><section class="hero"><div><h1>定性方案</h1><p class="hero-lead">无数值图表时不加载 ECharts。</p></div><figure class="hero-graphic"><svg viewBox="0 0 200 80"><rect x="10" y="10" width="180" height="60" rx="8" fill="var(--doc-surface)"/></svg><figcaption>核心关系</figcaption></figure></section>
  <div class="sections-flow"><section id="s1"><h2><span data-icon="architecture"></span>模块边界</h2>
  <figure class="diagram-card" data-diagram><div class="diagram-output" hidden></div><figcaption>流程</figcaption><details><summary>查看图源</summary><pre data-mermaid>flowchart LR\nA--&gt;B</pre></details></figure>
  <pre><code class="language-diff">+ src/index.mjs # 新增入口</code></pre></section></div></main></div>
</body></html>`);

  const withChartsPath = path.join(customDocDir, 'quantitative.html');
  await fs.writeFile(withChartsPath, `<!doctype html>
<html lang="zh-CN" data-generated-by="my-render-design-html">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Quantitative Spec</title>
  <link rel="stylesheet" href="../../mai-specs/_design/review-base.css">
  <link rel="stylesheet" href="../../mai-specs/_design/project-theme.css">
  <script defer src="../../mai-specs/_design/review-runtime.js"></script>
</head>
<body data-layout="bento">
  <header class="doc-topbar"><div class="brand-id"><span></span></div><div class="topbar-right"><nav class="doc-nav" data-toc><a href="#m1">指标</a></nav></div></header>
  <div class="doc-shell"><main><section class="hero"><div><h1>定量方案</h1><p class="hero-lead">含真实基准指标。</p></div><figure class="hero-graphic"><svg viewBox="0 0 200 80"><rect x="10" y="10" width="180" height="60" rx="8" fill="var(--doc-surface)"/></svg><figcaption>链路</figcaption></figure><div class="hero-bento-metrics"><div class="metric-card"><strong>-75%</strong><span>样板开销</span></div></div></section>
  <div class="sections-flow"><section id="m1"><h2><span data-icon="metrics"></span>基准对比</h2>
  <figure class="diagram-card" data-echarts='{"xAxis":{"type":"category","data":["A","B"]},"yAxis":{"type":"value"},"series":[{"type":"bar","data":[100,25]}]}'><figcaption>耗时对比</figcaption><details><summary>查看图表数据</summary><div class="table-wrap"><table><tr><th>项</th><th>值</th></tr><tr><td>A</td><td>100</td></tr></table></div></details></figure>
  </section></div></main></div>
</body></html>`);

  const mockLibs = {
    'highlight.min.js': 'window.hljs={highlightAll(){document.querySelectorAll("pre code").forEach(c=>c.classList.add("hljs"))}};',
    'mermaid.min.js': 'window.__mmdThemes=[];window.mermaid={initialize(cfg){window.__mmdThemes.push(cfg.themeVariables)},async render(id,src){return{svg:`<svg id="${id}" viewBox="0 0 300 100"><text y="40">${src.slice(0,12)}</text></svg>`}}};',
    'echarts.min.js': 'window.__echColors=[];window.echarts={getInstanceByDom(el){return el.__inst||null},init(el){const inst={setOption(opt){window.__echColors.push(opt.color);el.innerHTML=`<svg viewBox="0 0 300 120"><rect width="120" height="60"/></svg>`},resize(){}};el.__inst=inst;return inst}};'
  };

  // Scenario 1: Primary CDN fails -> automatic BootCDN failover; qualitative page makes zero ECharts requests
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    const requestedUrls = [];
    await ctx.route(/^https:\/\//, async route => {
      const url = route.request().url();
      requestedUrls.push(url);
      if (url.includes('registry.npmmirror.com')) return route.abort();
      if (url.endsWith('.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: '.hljs{color:inherit}' });
      const lib = Object.entries(mockLibs).find(([name]) => url.endsWith(name));
      if (lib) return route.fulfill({ status: 200, contentType: 'application/javascript', body: lib[1] });
      return route.abort();
    });

    const page = await ctx.newPage();
    const pageErrors = [];
    page.on('pageerror', err => pageErrors.push(String(err)));
    await page.goto('file://' + withoutChartsPath);
    await page.waitForFunction(() => document.querySelectorAll('.diagram-output > svg').length === 1);

    assert.equal(pageErrors.length, 0);
    assert.ok(!requestedUrls.some(u => u.includes('echarts')), 'Qualitative page must not load ECharts');
    assert.ok(requestedUrls.some(u => u.includes('cdn.bootcdn.net')), 'Must failover to BootCDN when primary fails');
    const state = await page.evaluate(() => ({
      bannerHidden: document.getElementById('offline-banner').hidden,
      sideTocCloned: Boolean(document.querySelector('.side-toc')),
      iconInjected: Boolean(document.querySelector('[data-icon="architecture"] svg')),
      copyBtnInjected: Boolean(document.querySelector('.js-copy')),
      mermaidBrand: window.__mmdThemes[0]?.primaryBorderColor,
      overflow: document.documentElement.scrollWidth > window.innerWidth
    }));
    assert.equal(state.bannerHidden, true);
    assert.equal(state.sideTocCloned, true);
    assert.equal(state.iconInjected, true);
    assert.equal(state.copyBtnInjected, true);
    assert.equal(state.mermaidBrand, '#ff7918');
    assert.equal(state.overflow, false);
    await ctx.close();
  }

  // Scenario 2: Quantitative page with ECharts, theme toggle re-render, lightbox focus, and 390px narrow screen
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    await ctx.route(/^https:\/\//, async route => {
      const url = route.request().url();
      if (url.endsWith('.css')) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      const lib = Object.entries(mockLibs).find(([name]) => url.endsWith(name));
      if (lib) return route.fulfill({ status: 200, contentType: 'application/javascript', body: lib[1] });
      return route.abort();
    });

    const page = await ctx.newPage();
    await page.goto('file://' + withChartsPath);
    await page.waitForFunction(() => document.querySelectorAll('.chart-output > svg').length === 1);

    assert.equal(await page.textContent('.brand-id span:last-child'), '技术方案审阅');
    assert.equal(await page.evaluate(() => window.__echColors[0]?.[0]), '#ff7918');

    await page.click('#theme-toggle');
    assert.equal(await page.textContent('#theme-toggle'), '切换浅色');
    assert.equal(await page.evaluate(() => window.__echColors.at(-1)?.[0]), '#ff9a52');

    await page.click('.js-zoom');
    assert.equal(await page.$eval('dialog.lightbox', d => d.open), true);
    await page.click('.js-lb-close');
    assert.equal(await page.$eval('dialog.lightbox', d => d.open), false);

    await page.setViewportSize({ width: 390, height: 844 });
    for (const layout of ['editorial', 'sidebar', 'pipeline', 'bento']) {
      await page.evaluate(l => { document.body.dataset.layout = l; }, layout);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    }
    await ctx.close();
  }

  // Scenario 3: Both CDNs unreachable -> offline notice banner + auto-expanded details
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.route(/^https:\/\//, route => route.abort());
    const page = await ctx.newPage();
    await page.goto('file://' + withChartsPath);
    await page.waitForFunction(() => !document.getElementById('offline-banner')?.hidden);
    const offlineState = await page.evaluate(() => ({
      bannerText: document.getElementById('offline-banner').textContent,
      detailsOpen: [...document.querySelectorAll('[data-echarts] details')].every(d => d.open)
    }));
    assert.equal(offlineState.bannerText, '外部图表与高亮脚本未加载，已展示原始图源与代码文本。');
    assert.equal(offlineState.detailsOpen, true);
    await ctx.close();
  }
});
