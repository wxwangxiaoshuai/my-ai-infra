import fs from 'node:fs/promises';
import path from 'node:path';
import { safe } from './fs.mjs';
import { scanOpenSpec } from './migrations/openspec-scan.mjs';
import { SOURCE_ID, SOURCE_VERSION } from './migrations/openspec.mjs';
import { moveRoadmapRow, readWorkspace, renderFeature, reserveFeature, table } from './migrations/workspace.mjs';
import { conflict as blocked, digest, inspectPending, publicPlan, quoteArgument, revisionOf, submitTransaction } from './feature-transaction.mjs';
import { alignChange, defaultTargets, titleFromProposal } from './openspec-align.mjs';
import { maskMarkdownLines, splitInlineCode } from './spec-delta.mjs';
import { inspectMetadata } from './migrations/openspec-metadata.mjs';

const statePath = 'mai-specs/.mai-migration/state.json';
const ignorePath = 'mai-specs/.mai-migration/.gitignore';
const doneTask = '该 change 在 OpenSpec 已归档。BRIEF Phase 记为 done，ROADMAP 记在已完成。材料已对齐；迁移不重新评审。';
const emptyState = () => ({ version: 1, authority: { owner: 'external', sourceId: null }, cutover: null, imports: {} });

async function readBytes(root, relative) {
  let file;
  try { file = await safe(root, relative); }
  catch (error) {
    if (/^Symlink (?:path|root):/.test(error.message)) {
      const target = error.message.replace(/^Symlink (?:path|root):\s*/, '');
      const rel = path.relative(path.resolve(root), target).split(path.sep).join('/') || relative;
      throw blocked(`不支持软链接路径：${rel}（${error.message}）。请将该路径换成项目内普通目录或文件后重新预览。`);
    }
    throw error;
  }
  const info = await fs.lstat(file);
  if (!info.isFile() || info.isSymbolicLink()) throw blocked(`不是普通文件：${relative}`);
  return { bytes: await fs.readFile(file), mode: info.mode & 0o777 };
}
async function maybeBytes(root, relative) {
  try { return await readBytes(root, relative); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

export async function loadMigrationState(root) {
  const current = await maybeBytes(root, statePath);
  if (!current) return { state: emptyState(), bytes: null };
  let state;
  try { state = JSON.parse(current.bytes.toString('utf8')); }
  catch { throw blocked(`迁移状态无法解析：${statePath}`); }
  if (state?.version !== 1 || !state.authority || !state.imports) throw blocked(`迁移状态与 Feature 记录不一致：${statePath}`);
  const features = new Set();
  for (const entry of Object.values(state.imports[SOURCE_ID] || {})) {
    if (!entry || !/^mai-specs\/\d{3}-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(entry.featurePath) ||
      !entry.files || Object.values(entry.files).some(file => !file || typeof file.sourceDigest !== 'string') ||
      features.has(entry.featurePath)) {
      throw blocked(`迁移状态中的 OpenSpec 映射无效或重复：${statePath}`);
    }
    features.add(entry.featurePath);
  }
  return { state, bytes: current.bytes, mode: current.mode };
}

function recognizedChangeMaterial(relative) {
  return relative === 'proposal.md' || relative === 'design.md' || relative === 'tasks.md' || /^specs\/.+\/spec\.md$/.test(relative);
}
function containsChangeMaterial(relative) {
  if (recognizedChangeMaterial(relative)) return true;
  const slash = relative.indexOf('/');
  return slash > 0 && containsChangeMaterial(relative.slice(slash + 1));
}
function nestedChangeOnly(sourceFiles, sourcePath) {
  const relatives = sourceFiles.map(file => file.path.slice(sourcePath.length + 1));
  if (relatives.some(recognizedChangeMaterial)) return false;
  return relatives.some(containsChangeMaterial);
}
function strayBlock(entry) {
  const file = `openspec/changes/${entry.name}`;
  if (entry.kind === 'symlink') return { severity: 'block', path: file, message: '整仓迁移无法读取软链接 change', hint: '核对该目录的来源后换成普通目录' };
  if (entry.kind === 'file') return { severity: 'block', path: file, message: '该条目不是 change 目录', hint: '将该条目移出 changes 目录' };
  return { severity: 'block', path: file, message: '不支持的文件类型', hint: '将该条目移出 changes 目录' };
}
function slugFor(id) {
  const slug = id.normalize('NFC').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64).replace(/-+$/, '');
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(slug) ? slug : null;
}
function modeName(mode) {
  return mode === 'all' ? '整仓切换' : mode === 'change' ? '单变更导入' : '批量变更导入';
}
function blockMessage(item) {
  const hint = item.hint || '处理阻塞项';
  const advice = item.permanent || /重新预览\s*$/.test(hint) ? hint : `${hint}后重新预览`;
  return `无法继续迁移：${item.path || item.id || '项目'}（${item.message}）。请${advice}。`;
}
function commandFor(options, revision) {
  const select = options.change ? `--change ${quoteArgument(options.change)}` : options.changes ? `--changes ${quoteArgument(options.changes)}` : options.active ? '--active' : '--all';
  const project = options.project ? ` --project ${quoteArgument(options.project)}` : '';
  return `mai migrate openspec ${select} --revision ${revision}${project}`;
}
function fileAction(file, role, before, after, mode = 0o644) {
  return { path: file, role, before: before && { sha256: digest(before.bytes), mode: before.mode }, beforeBytes: before?.bytes || null, after, mode };
}
function addText(actions, file, before, text, role) {
  actions.push(fileAction(file, role, before, Buffer.from(text), before?.mode || 0o644));
}

export async function planMigration(project, options) {
  const workspace = await readWorkspace(project);
  const root = workspace.root;
  const scan = await scanOpenSpec(root, options);
  let loaded;
  try { loaded = await loadMigrationState(root); }
  catch (error) { loaded = { error, state: emptyState(), bytes: null }; }
  const findings = [];
  if (loaded.error) findings.push({ severity: 'block', path: statePath, message: loaded.error.message, hint: '核对状态、Feature 目录和 ROADMAP 后重新预览' });
  const state = loaded.state;
  const mode = scan.selection.mode;
  const active = scan.members.filter(entry => entry.kind === 'directory' && entry.name !== 'archive').map(entry => entry.name);
  const specs = specsDigest(scan);
  const pending = await inspectPending(root);
  if (pending) {
    const message = pending.committed
      ? '存在已提交但尚未清理的迁移日志'
      : '存在未完成的迁移事务，当前迁移状态尚未提交';
    const hint = pending.committed
      ? '先执行 mai migrate recover --dry-run，确认后用本次 revision 清理日志，再重新预览'
      : '先执行 mai migrate recover --dry-run，确认后用本次 revision 恢复，再重新预览';
    return finish(root, options, {
      operation: mode === 'all' ? 'cutover' : mode === 'change' ? 'import' : 'batch',
      mode, selection: scan.selection.ids, created: 0, reused: 0,
      authority: pending.committed && !loaded.error && state.authority.owner === 'mai' ? 'mai' : 'openspec',
      members: scan.members, items: [], actions: [],
      findings: [{ severity: 'block', path: 'mai-specs/.mai-migration/pending', message, hint }],
      specs,
    });
  }
  const noActiveChange = !scan.selection.ids.length;
  const noArchiveChange = !archiveEntries(scan).length;
  const strayMembers = scan.members.filter(member => member.name !== 'archive' && member.kind !== 'directory');
  const hasImported = Object.keys(state.imports[SOURCE_ID] || {}).length > 0;
  if (!loaded.error && state.authority.owner !== 'mai' && noActiveChange && (mode === 'active' || (mode === 'all' && noArchiveChange && !hasImported))) {
    const emptyFindings = mode === 'all' ? strayMembers.map(strayBlock) : [];
    if (!emptyFindings.length) emptyFindings.push({ severity: 'info', message: '无可迁移项' });
    return finish(root, options, { operation: mode === 'all' ? 'cutover' : 'batch', mode, selection: [], created: 0, reused: 0, authority: 'openspec', members: scan.members, items: [], actions: [], findings: emptyFindings, specs });
  }
  if (state.authority.owner === 'mai' && mode !== 'all') {
    findings.push({ severity: 'block', path: statePath, message: 'MAI 已接管现行规格，不能再从 OpenSpec 增量导入', hint: '后续变更直接在 MAI 工作区维护', permanent: true });
    return finish(root, options, { operation: mode === 'change' ? 'import' : 'batch', mode, selection: scan.selection.ids, created: 0, reused: 0, authority: 'mai', members: scan.members, items: [], actions: [], findings, specs });
  }
  if (mode === 'all' && state.authority.owner === 'mai' && state.authority.sourceId === SOURCE_ID) {
    const digestNow = digest(Buffer.from(scan.files.map(file => `${file.path}:${file.sha256}`).sort().join('\n')));
    const drift = state.cutover?.sourceDigest !== digestNow;
    return finish(root, options, {
      operation: 'cutover', mode, selection: scan.selection.ids, created: 0, reused: new Set(Object.values(state.imports[SOURCE_ID] || {}).map(entry => entry.featurePath)).size, authority: 'mai', members: scan.members, items: [], actions: [],
      findings: drift ? [{ severity: 'warning', message: 'OpenSpec 源快照已漂移，本次不改写已迁入的 Feature' }] : [], specs,
    });
  }
  if (state.authority.sourceId && state.authority.sourceId !== SOURCE_ID) findings.push({ severity: 'block', path: statePath, message: `现行规格维护权属于 ${state.authority.sourceId}`, hint: '先解决维护权冲突' });
  if (mode === 'all') {
    for (const entry of scan.members.filter(member => member.kind === 'symlink' || member.kind === 'other')) findings.push(strayBlock(entry));
  }
  for (const id of scan.selection.ids) noteMetadata(scan, id, mode, findings);
  const names = workspace.names.filter(name => !name.startsWith('.'));
  const snapshot = { names, roadmap: workspace.roadmap, reserved: [] };
  const actions = [];
  const imports = structuredClone(state.imports);
  imports[SOURCE_ID] ||= {};
  const items = [];
  for (const id of scan.selection.ids) items.push(await planChange({ root, workspace, imports, snapshot, scan, id, findings, actions, names }));
  if (mode === 'all') {
    const seenArchive = new Set();
    const matchedFormer = new Set();
    for (const archive of archiveEntries(scan)) {
      if (seenArchive.has(archive.id)) {
        findings.push({ severity: 'block', id: archive.id, path: archive.folder, message: '多个归档目录对应同一个 change ID', hint: '保留一个归档目录，或改成可区分的 ID' });
        items.push({ id: archive.id, sourcePath: archive.folder, decision: 'conflict', feature: null, missing: [], nextTask: '沿用已导入任务，继续前核对当前代码。' });
        continue;
      }
      seenArchive.add(archive.id);
      const activePath = `openspec/changes/${archive.id}`;
      const hasActive = active.includes(archive.id);
      items.push(await planChange({
        root, workspace, imports, snapshot, scan, id: archive.id, sourcePath: archive.folder, fromArchive: true,
        formerPath: hasActive ? null : activePath, matchedFormer,
        slugId: hasActive ? `archive-${archive.folder.split('/').at(-1)}` : archive.id,
        findings, actions, names,
      }));
    }
    planCutover({ scan, findings, imports, matchedFormer });
  }
  const hasBlock = findings.some(item => item.severity === 'block');
  if (hasBlock) actions.length = 0;
  if (!hasBlock) {
    const next = structuredClone(state);
    next.imports = imports;
    if (mode === 'all') {
      next.authority = { owner: 'mai', sourceId: SOURCE_ID };
      next.cutover = { sourceId: SOURCE_ID, sourceDigest: digest(Buffer.from(scan.files.map(file => `${file.path}:${file.sha256}`).sort().join('\n'))) };
    }
    const serialized = `${JSON.stringify(next, null, 2)}\n`;
    if (!loaded.bytes || loaded.bytes.toString('utf8') !== serialized) addText(actions, statePath, loaded.bytes ? { bytes: loaded.bytes, mode: loaded.mode || 0o644 } : null, serialized, 'state');
    if (!(await maybeBytes(root, ignorePath))) addText(actions, ignorePath, null, 'pending/\n', 'index');
    if (snapshot.roadmap !== workspace.roadmap) addText(actions, 'mai-specs/ROADMAP.md', workspace.roadmapExists ? await readBytes(root, 'mai-specs/ROADMAP.md') : null, snapshot.roadmap, 'index');
  }
  const created = items.filter(item => item.decision === 'create').length;
  const reused = items.filter(item => ['keep-target', 'update', 'adopt-equal'].includes(item.decision)).length;
  return finish(root, options, { operation: mode === 'all' ? 'cutover' : mode === 'change' ? 'import' : 'batch', mode, selection: scan.selection.ids, created, reused, authority: mode === 'all' && !hasBlock ? 'mai' : state.authority.owner === 'mai' ? 'mai' : 'openspec', members: scan.members, items, actions, findings, specs });
}

function noteMetadata(scan, id, mode, findings, metadata = scan.metadata[id], fromArchive = false, base = `openspec/changes/${id}`) {
  if (!metadata.supported) {
    findings.push(fromArchive
      ? { severity: 'warning', id, path: base, message: `该 change 的元数据未按 spec-driven 核对（${metadata.reason}）。仍按可读文档对齐。` }
      : { severity: mode === 'all' ? 'block' : 'warning', id, path: `${base}/.openspec.yaml`, message: metadata.reason, hint: '改为受支持的 spec-driven 元数据，或移出本次范围' });
    return;
  }
  for (const key of metadata.unknown) findings.push({ severity: 'warning', id, message: `未解释的元数据字段：${key}` });
  if (metadata.skipSpecs && scan.files.some(file => file.path.startsWith(`${base}/specs/`))) {
    findings.push(fromArchive
      ? { severity: 'warning', id, path: base, message: '该 change 标记 skip_specs，差量要求仍写入 Feature 的 PRD' }
      : { severity: 'block', id, path: base, message: 'skip_specs 为 true，但存在差量文件', hint: '删除差量或关闭 skip_specs' });
  }
  if (metadata.retireCapabilities) findings.push({ severity: 'warning', id, message: '迁移保留能力文件，不因 retire_capabilities 删除规格' });
}

async function planChange({ root, workspace, imports, snapshot, scan, id, findings, actions, names, sourcePath = `openspec/changes/${id}`, fromArchive = false, formerPath, matchedFormer, slugId = id }) {
  if (fromArchive) noteMetadata(scan, id, 'all', findings, await archiveMetadata(root, scan, sourcePath), true, sourcePath);
  const group = imports[SOURCE_ID];
  const previous = group[sourcePath] || (formerPath && group[formerPath]);
  const sourceFiles = scan.files.filter(file => file.path.startsWith(`${sourcePath}/`));
  const item = { id, sourcePath, decision: 'conflict', feature: previous?.featurePath || null, missing: [], nextTask: '沿用已导入任务，继续前核对当前代码。' };
  if (nestedChangeOnly(sourceFiles, sourcePath)) {
    findings.push({ severity: 'block', id, path: sourcePath, message: '该目录没有顶层提案、设计、任务或差量，只包含嵌套 change', hint: '把每个 change 放到 openspec/changes 的直接子目录' });
    return item;
  }
  const slug = slugFor(slugId);
  if (!slug) {
    findings.push({ severity: 'block', id, path: sourcePath, message: 'change ID 不能转换成 Feature slug', hint: '使用只含小写字母、数字和连字符的目录名' });
    return item;
  }
  if (previous) {
    if (fromArchive && formerPath && group[formerPath] === previous) matchedFormer?.add(formerPath);
    const reused = await reuseChange({ root, workspace, previous, sourceFiles, sourcePath, item, findings, actions, imports, names });
    if (fromArchive && reused.decision !== 'conflict') {
      if (formerPath && group[formerPath] === previous) delete group[formerPath];
      await settleDone(root, snapshot, reused.feature, actions);
    }
    return reused;
  }
  let reserved;
  try { reserved = reserveFeature(snapshot, slug, { title: id, priority: 'P1', profile: workspace.profile, summary: `导入 OpenSpec 变更 ${id}` }); }
  catch (error) { findings.push({ severity: 'block', id, path: sourcePath, message: error.message, hint: '处理编号或 slug 冲突后重新预览' }); return item; }
  item.feature = reserved.featurePath;
  const featureName = item.feature.split('/').at(-1);
  const inputs = await loadInputs(root, sourceFiles, sourcePath);
  const targets = targetsOf(workspace.layout);
  let aligned;
  try { aligned = alignChange({ id, featureName, profile: workspace.profile, sourcePath, files: inputs, targets }); }
  catch (error) {
    if (error.exitCode === 2) {
      findings.push({ severity: 'block', id, path: sourcePath, message: error.message, hint: '调整冲突的文件名或项目布局后重新预览' });
      return item;
    }
    throw error;
  }
  for (const message of aligned.warnings) findings.push({ severity: 'warning', code: 'capability', id, message });
  const occupied = [];
  for (const output of aligned.outputs) occupied.push(await maybeBytes(root, `${item.feature}/${output.targetRel}`));
  if (occupied.some(Boolean) || names.includes(featureName)) {
    findings.push({ severity: 'block', id, path: item.feature, message: '目标已有其他来源的同名内容', hint: '更换目录或先移开无关内容' });
    return item;
  }
  item.decision = 'create';
  const linkNotes = await externalLinks(root, inputs, sourcePath);
  recordLinkFindings(findings, id, sourcePath, linkNotes);
  for (const output of aligned.outputs) actions.push(fileAction(`${item.feature}/${output.targetRel}`, 'content', null, output.bytes));
  item.missing = aligned.missing;
  item.nextTask = aligned.nextTask;
  const proposalText = inputs.find(file => file.relative === 'proposal.md')?.bytes.toString('utf8') || null;
  const rendered = await renderFeature({
    FEATURE_ID: reserved.id, TITLE: table(titleFromProposal(proposalText).slice(0, 80) || id), PRIORITY: 'P1', PROFILE: workspace.profile,
    OWNER: '待填', TARGET_DATE: '待填', MODULES: table(sourcePath),
    SUMMARY: `从 OpenSpec 变更 ${id} 导入。`,
    BACKGROUND: `原路径 \`${sourcePath}\`。提案、设计和任务已对齐到 MAI 产物；差量保持待生效。`,
    MATERIAL_ROWS: materialRows(aligned.entries, sourcePath),
    FINDINGS: item.missing.map(name => `- 缺少 ${name}`).join('\n'), QUESTIONS: '- 旧证据和勾选状态需要对照当前代码核对',
  });
  let brief = rendered.find(([name]) => name === 'BRIEF.md')[1] + briefLinks(sourcePath, item, targets);
  if (fromArchive) {
    brief = markDone(brief);
    snapshot.roadmap = moveRoadmapRow(snapshot.roadmap, reserved.id, '已完成');
  }
  actions.push(fileAction(`${item.feature}/BRIEF.md`, 'index', null, Buffer.from(brief)));
  actions.push(fileAction(`${item.feature}/context/_INDEX.md`, 'index', null, Buffer.from(rendered.find(([name]) => name === 'context/_INDEX.md')[1] + linkSection(linkNotes))));
  imports[SOURCE_ID][sourcePath] = mappedFrom(item.feature, inputs, aligned);
  return item;
}

async function reuseChange({ root, workspace, previous, sourceFiles, sourcePath, item, findings, actions, imports, names }) {
  item.feature = previous.featurePath;
  const featureName = item.feature.split('/').at(-1);
  if (!names.includes(featureName) || !workspace.roadmap.includes(`${featureName}/BRIEF.md`)) {
    findings.push({ severity: 'block', id: item.id, path: item.feature, message: '导入映射与 Feature 目录或 ROADMAP 不一致', hint: '恢复目录和索引，或在备份后修正状态文件' });
    return item;
  }
  const targets = targetsOf(workspace.layout);
  const inputs = await loadInputs(root, sourceFiles, sourcePath);
  let aligned;
  try { aligned = alignChange({ id: item.id, featureName, profile: workspace.profile, sourcePath, files: inputs, targets }); }
  catch (error) {
    if (error.exitCode === 2) {
      findings.push({ severity: 'block', id: item.id, path: sourcePath, message: error.message, hint: '调整冲突的文件名或项目布局后重新预览' });
      return item;
    }
    throw error;
  }
  const { decision, writes } = await decideImport(root, previous, sourceFiles, sourcePath, aligned);
  item.decision = decision;
  if (decision === 'conflict') {
    const changed = sourceFiles.filter(file => previous.files[file.path.slice(sourcePath.length + 1)]?.sourceDigest !== file.sha256).map(file => file.path.slice(sourcePath.length + 1));
    const missing = Object.keys(previous.files).filter(relative => !sourceFiles.some(file => file.path === `${sourcePath}/${relative}`));
    const detail = [changed.length && `源已修改或新增：${changed.join('、')}`, missing.length && `源已删除：${missing.join('、')}`].filter(Boolean).join('；');
    findings.push({ severity: 'block', id: item.id, path: sourcePath, message: `源和目标都有独立修改，或已导入文件从源消失${detail ? `（${detail}）` : ''}`, hint: '若源的改动只是重复勾选或编辑，用 git 把这些源文件恢复到导入时的内容（进度保留在 MAI Feature 中），再重新预览；其他情况备份后把受管副本调成一致' });
    return item;
  }
  item.missing = aligned.missing;
  item.nextTask = aligned.nextTask;
  for (const message of aligned.warnings) findings.push({ severity: 'warning', code: 'capability', id: item.id, message });
  if (decision === 'update') {
    actions.push(...writes);
    const briefPath = `${previous.featurePath}/BRIEF.md`;
    const brief = await maybeBytes(root, briefPath);
    if (brief && previous.files['tasks.md']?.sourceDigest !== sourceFiles.find(file => file.path === `${sourcePath}/tasks.md`)?.sha256) {
      const refreshed = refreshCurrentTask(brief.bytes.toString('utf8'), aligned.nextTask);
      if (refreshed !== brief.bytes.toString('utf8')) actions.push(fileAction(briefPath, 'index', brief, Buffer.from(refreshed), brief.mode));
    }
  }
  if (decision !== 'keep-target') {
    await indexNewMaterials(root, previous, aligned, sourcePath, actions);
    await refreshExternalLinks(root, previous, inputs, sourcePath, actions, findings, item.id);
  }
  imports[SOURCE_ID][sourcePath] = decision === 'keep-target' ? previous : mappedFrom(item.feature, inputs, aligned);
  return item;
}

async function loadInputs(root, sourceFiles, sourcePath) {
  const inputs = [];
  for (const file of sourceFiles) {
    const { bytes } = await readBytes(root, file.path);
    if (digest(bytes) !== file.sha256) throw blocked(`源文件在扫描后发生变化：${file.path}。请重新预览。`);
    inputs.push({ relative: file.path.slice(sourcePath.length + 1), bytes });
  }
  return inputs;
}
function materialRows(entries, sourcePath) {
  const seen = new Set();
  return entries.filter(entry => entry.targetRel && !seen.has(entry.targetRel) && seen.add(entry.targetRel)).map(entry => {
    const href = `../${entry.targetRel.split('/').map(encodeURIComponent).join('/')}`;
    return `| [${table(entry.targetRel)}](${href}) | ${table(path.posix.extname(entry.targetRel).slice(1) || 'file')} | ${table(`${sourcePath}/${entry.sourceRel}`)} | 已对齐到 MAI 路径 | — | OpenSpec |`;
  }).join('\n');
}
async function indexNewMaterials(root, previous, aligned, sourcePath, actions) {
  const registered = new Set(Object.values(previous.files).map(entry => entry.targetRel));
  const indexPath = `${previous.featurePath}/context/_INDEX.md`;
  const added = aligned.entries.filter(entry => entry.targetRel && !registered.has(entry.targetRel));
  if (!added.length) return;
  const before = await maybeBytes(root, indexPath);
  const source = before?.bytes.toString('utf8') ?? '';
  const rows = materialRows(added, sourcePath);
  const tableEnd = source.match(/^\| 文件 \| 类型 \| 来源与原名 \|[^\r\n]*\r?\n(?:\|[^\r\n]*\r?\n)+/m);
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const newRows = rows.replaceAll('\n', newline) + newline;
  const end = tableEnd && tableEnd.index + tableEnd[0].length;
  const next = end
    ? source.slice(0, end) + newRows + source.slice(end)
    : source + (source ? newline.repeat(2) : '') + ['## 本次补充的 OpenSpec 素材', '', '| 文件 | 类型 | 来源与原名 | 关键内容摘要 | 收集日期 | 派生自 |', '|---|---|---|---|---|---|', newRows].join(newline);
  addText(actions, indexPath, before, next, 'index');
}
const currentTaskPattern = /(?<=^|\r?\n)## 当前任务\r?\n[\s\S]*?(?=\r?\n## |$)/;
function refreshCurrentTask(brief, nextTask) {
  const newline = brief.includes('\r\n') ? '\r\n' : '\n';
  return brief.replace(currentTaskPattern, section => migratedTaskSection(section)
    ? `## 当前任务\n\n${currentTaskText(nextTask)}`.replaceAll('\n', newline)
    : section);
}
// 产物位置取自项目 Feature 布局契约（mai-specs/FEATURE_LAYOUT.json 或随包默认）。
function targetsOf(layout) {
  const path = id => layout?.artifacts?.find(item => item.id === id)?.path;
  return { proposal: path('prd') || defaultTargets.proposal, design: path('design') || defaultTargets.design };
}
const snapshotMark = '迁移时快照';
function currentTaskText(nextTask) {
  return `${nextTask}（${snapshotMark}；之后以技术方案任务分解中的勾选为准，从第一项未勾选且前置条件已满足的任务接续）\n\n旧评审、旧测试和已勾选任务均保留原样，适用性待核对。迁移没有把本变更标为完成。\n`;
}
const migratedTaskSection = section => section.includes(snapshotMark) || section.includes('迁移没有把本变更标为完成');
function markDone(brief) {
  const newline = brief.includes('\r\n') ? '\r\n' : '\n';
  const phase = brief.replace(/^(\|\s*Phase\s*\|\s*)[A-Za-z][\w-]*(\s*\|)/m, '$1done$2');
  const section = `## 当前任务\n\n${doneTask}\n`.replaceAll('\n', newline);
  const existing = phase.match(currentTaskPattern);
  if (!existing) return `${phase.trimEnd()}${newline}${newline}${section}`;
  return migratedTaskSection(existing[0]) ? phase.replace(existing[0], section) : phase;
}
function roadmapSectionOf(source, id) {
  let section = '';
  for (const line of source.split('\n')) {
    const heading = line.replace(/\r$/, '').match(/^##\s+(.+?)\s*$/);
    if (heading) section = heading[1];
    if (/^\s*\|/.test(line)) {
      const cells = line.replace(/\r$/, '').trim().replace(/^\|/, '').split('|').map(cell => cell.trim());
      if (cells[0] === id) return section;
    }
  }
  return '';
}
async function settleDone(root, snapshot, featurePath, actions) {
  const number = featurePath.split('/').at(-1).match(/^(\d+)-/)?.[1];
  if (number && roadmapSectionOf(snapshot.roadmap, number) !== '已完成') snapshot.roadmap = moveRoadmapRow(snapshot.roadmap, number, '已完成');
  const briefPath = `${featurePath}/BRIEF.md`;
  const pending = actions.find(action => action.path === briefPath);
  const before = pending?.beforeBytes ? { bytes: pending.beforeBytes, mode: pending.mode } : await maybeBytes(root, briefPath);
  const current = pending ? pending.after.toString('utf8') : before?.bytes.toString('utf8');
  if (!current) return;
  const next = markDone(current);
  if (next === current) return;
  if (pending) pending.after = Buffer.from(next);
  else actions.push(fileAction(briefPath, 'index', before, Buffer.from(next), before.mode));
}
function briefLinks(sourcePath, item, targets) {
  return `\n## 有效来源\n\n- 需求：[PRD](${encodeURI(targets.proposal)})\n- 任务：[技术方案中的任务分解](${encodeURI(targets.design)})\n- 设计：[技术方案](${encodeURI(targets.design)})\n- 来源：\`${sourcePath}\`（迁入后只读；任务勾选和设计变更只改 MAI Feature，不要同时修改该目录下的原文件）\n\n## 当前任务\n\n${currentTaskText(item.nextTask)}`;
}
function archiveEntries(scan) {
  const folders = scan.directories.filter(dir => /^openspec\/changes\/archive\/[^/]+$/.test(dir)).sort();
  return folders.map(folder => {
    const name = folder.split('/').at(-1);
    return { folder, id: name.match(/^\d{4}-\d{2}-\d{2}-(.+)$/)?.[1] || name };
  });
}
async function archiveMetadata(root, scan, folder) {
  const metadataPath = `${folder}/.openspec.yaml`;
  if (!scan.files.some(file => file.path === metadataPath)) return inspectMetadata(null);
  return inspectMetadata((await readBytes(root, metadataPath)).bytes);
}
function mappedFrom(feature, inputs, aligned) {
  const bySource = new Map(aligned.entries.map(entry => [entry.sourceRel, entry]));
  const mappedFiles = Object.create(null);
  for (const input of inputs) {
    const entry = bySource.get(input.relative);
    mappedFiles[input.relative] = { targetRel: entry?.targetRel || null, sourceDigest: digest(input.bytes), targetDigest: entry?.bytes ? digest(entry.bytes) : null };
  }
  const outputs = Object.fromEntries(aligned.outputs.map(output => [output.targetRel, digest(output.bytes)]));
  return { featurePath: feature, files: mappedFiles, outputs };
}
function markdownLinks(text) {
  const lines = text.split(/\r?\n/);
  const mask = maskMarkdownLines(lines);
  const found = [];
  for (const [index, line] of lines.entries()) {
    if (mask[index]) continue;
    for (const segment of splitInlineCode(line)) {
      if (segment.code) continue;
      for (const match of segment.text.matchAll(/!?\[[^\]]*]\(([^)]+)\)/g)) {
        let target = match[1].trim();
        if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1).trim();
        target = target.replace(/\s+["'][^"']*["']$/, '');
        const href = target.split(/[?#]/)[0].trim();
        if (!href || /^[a-z][a-z0-9+.-]*:/i.test(href)) continue;
        found.push({ href, snippet: line.trim().slice(0, 160) });
      }
    }
  }
  return found;
}
function locateLink(fromFile, href) {
  let decoded = href;
  try { decoded = decodeURI(href); } catch { return { broken: true, reason: '链接编码无效' }; }
  if (decoded.startsWith('/')) return { broken: true, reason: '绝对路径不能映射到项目内文件' };
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), decoded));
  if (resolved.startsWith('../') || resolved === '..' || resolved.startsWith('/')) return { broken: true, resolved, reason: '链接超出项目根' };
  return { resolved };
}
async function inspectLinks(root, filePath, text, sourcePath) {
  const notes = [];
  for (const link of markdownLinks(text)) {
    const located = locateLink(filePath, link.href);
    if (located.resolved?.startsWith(`${sourcePath}/`) || located.resolved === sourcePath) continue;
    let hint;
    if (!located.resolved) hint = `${located.reason}。原文：${link.snippet}`;
    else {
      let exists = null;
      try { exists = await maybeBytes(root, located.resolved); }
      catch (error) { hint = `指向 \`${located.resolved}\`，但无法按普通文件读取（${error.message}）。原文：${link.snippet}`; }
      if (hint) { notes.push({ from: filePath.slice(sourcePath.length + 1), href: link.href, snippet: link.snippet, hint }); continue; }
      if (!exists) hint = `失效。原文指向 \`${located.resolved}\`，项目内没有这个文件。原文：${link.snippet}`;
      else if (located.resolved.startsWith('openspec/specs/')) hint = `指向现行规格 \`${located.resolved}\`。迁移保留该 OpenSpec 文件，不复制到 mai-specs`;
      else if (located.resolved.startsWith('openspec/changes/archive/')) hint = `指向 OpenSpec 归档 \`${located.resolved}\`。迁移按 Feature 对齐该 change，不复制归档目录`;
      else hint = `指向项目内 \`${located.resolved}\`。复制到 Feature 后，原文的相对位置不再指向该文件`;
    }
    notes.push({ from: filePath.slice(sourcePath.length + 1), href: link.href, snippet: link.snippet, hint });
  }
  return notes;
}
function linkSection(notes) {
  if (!notes.length) return '';
  return `\n## 相对引用\n\n${notes.map(linkLine).join('\n')}\n`;
}
function linkLine(note) {
  return `- \`${note.from}\` 中的 \`${note.href}\`：${note.hint}`;
}
async function externalLinks(root, inputs, sourcePath) {
  const notes = [];
  for (const file of inputs) {
    if (!file.relative.endsWith('.md') || file.bytes.includes(0)) continue;
    notes.push(...await inspectLinks(root, `${sourcePath}/${file.relative}`, file.bytes.toString('utf8'), sourcePath));
  }
  return notes;
}
function recordLinkFindings(findings, id, sourcePath, notes) {
  for (const note of notes) findings.push({ severity: 'warning', code: 'link', id, path: `${sourcePath}/${note.from}`, message: `${note.from} 的相对引用 \`${note.href}\`：${note.hint}`, snippet: note.snippet });
}
function withLinkSection(source, notes) {
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const lines = source.split('\n');
  const heading = lines.findIndex(line => line.replace(/\r$/, '') === '## 相对引用');
  const cr = newline === '\r\n' ? '\r' : '';
  const rendered = notes.map(note => linkLine(note) + cr);
  if (heading < 0) {
    if (!rendered.length) return source;
    const base = source.replace(/(?:\r?\n)*$/, '');
    return `${base}${newline}${newline}## 相对引用${newline}${newline}${notes.map(linkLine).join(newline)}${newline}`;
  }
  let end = heading + 1;
  if ((lines[end] || '').replace(/\r$/, '') === '') end += 1;
  while (end < lines.length && (lines[end] || '').replace(/\r$/, '').startsWith('- ')) end += 1;
  const prefix = lines.slice(0, heading);
  const suffix = lines.slice(end);
  if (!rendered.length) {
    while (prefix.length && prefix.at(-1).replace(/\r$/, '') === '') prefix.pop();
    const next = [...prefix, ...suffix].join('\n');
    return source.endsWith('\n') && !next.endsWith('\n') ? `${next}\n` : next;
  }
  const next = [...prefix, `## 相对引用${cr}`, cr, ...rendered, ...suffix].join('\n');
  return source.endsWith('\n') && !next.endsWith('\n') ? `${next}\n` : next;
}
async function refreshExternalLinks(root, previous, inputs, sourcePath, actions, findings, id) {
  const notes = await externalLinks(root, inputs, sourcePath);
  recordLinkFindings(findings, id, sourcePath, notes);
  const indexPath = `${previous.featurePath}/context/_INDEX.md`;
  const pending = actions.find(action => action.path === indexPath);
  const before = pending?.beforeBytes ? { bytes: pending.beforeBytes, mode: pending.mode } : await maybeBytes(root, indexPath);
  const current = pending ? pending.after.toString('utf8') : before?.bytes.toString('utf8') || '';
  const next = withLinkSection(current, notes);
  if (next === current) return;
  if (pending) pending.after = Buffer.from(next);
  else if (before || notes.length) addText(actions, indexPath, before, next, 'index');
}
async function decideImport(root, previous, sourceFiles, sourcePath, aligned) {
  const bySource = new Map(sourceFiles.map(file => [file.path.slice(sourcePath.length + 1), file]));
  if (Object.keys(previous.files).some(relative => !bySource.has(relative))) return { decision: 'conflict' };
  if ([...bySource].every(([relative, file]) => previous.files[relative]?.sourceDigest === file.sha256)) return { decision: 'keep-target' };
  // Version 1 records from earlier builds only have per-source baselines.
  const baselines = new Map(Object.entries(previous.outputs || {}));
  for (const entry of Object.values(previous.files)) {
    if (entry.targetDigest && !baselines.has(entry.targetRel)) baselines.set(entry.targetRel, entry.targetDigest);
  }
  const writes = [];
  for (const output of aligned.outputs) {
    const target = `${previous.featurePath}/${output.targetRel}`;
    const before = await maybeBytes(root, target);
    const baseline = baselines.get(output.targetRel);
    if (baseline && (!before || digest(before.bytes) !== baseline)) return { decision: 'conflict' };
    if (before?.bytes.equals(output.bytes)) continue;
    if (!baseline && before) return { decision: 'conflict' };
    writes.push(fileAction(target, 'content', before, output.bytes, before?.mode || 0o644));
  }
  return { decision: writes.length ? 'update' : 'adopt-equal', writes };
}

function specsDigest(scan) {
  return digest(Buffer.from((scan.specs || []).map(file => `${file.path}:${file.sha256}`).sort().join('\n')));
}
function planCutover({ scan, findings, imports, matchedFormer = new Set() }) {
  const directories = new Set(scan.directories);
  for (const sourcePath of Object.keys(imports[SOURCE_ID] || {})) {
    if (directories.has(sourcePath) || matchedFormer.has(sourcePath)) continue;
    findings.push({ severity: 'block', path: sourcePath, message: '活动映射对应的 change 已不在活动目录或归档历史中', hint: '确认本地改动后处置旧活动记录，再重新预览' });
  }
}
function finish(root, options, plan) {
  const blocking = plan.findings.filter(item => item.severity === 'block');
  const empty = plan.findings.some(item => item.message === '无可迁移项');
  const canApply = !blocking.length && !empty;
  const revision = revisionOf({
    root: path.resolve(root), members: plan.members || [],
    source: SOURCE_ID, sourceVersion: SOURCE_VERSION, operation: plan.operation, selection: plan.selection, authority: plan.authority, specs: plan.specs,
    findings: plan.findings.map(item => `${item.severity}:${item.message}`),
    actions: plan.actions.map(item => ({ path: item.path, role: item.role, before: item.before?.sha256 || null, after: item.after ? digest(item.after) : null })),
  });
  const messages = [];
  if (empty) messages.push('无可迁移项');
  else if (canApply && !plan.actions.length) {
    messages.push(`已预览迁移（只读，未写入）：${modeName(plan.mode)}。没有需要写入的变更，已迁入的 ${plan.reused} 个 Feature 保持不变。`);
  } else if (canApply) {
    messages.push(`已预览迁移（只读，未写入）：${modeName(plan.mode)}，预计新增 ${plan.created} 个 Feature，复用 ${plan.reused} 个 Feature。核对清单后，执行下方命令提交：`);
    if (plan.actions.length) messages.push('执行期间请暂停编辑预览列出的受影响文件，完成后即可继续编辑。');
    const links = plan.findings.filter(item => item.code === 'link');
    if (links.length) messages.push(`有 ${links.length} 条指向变更目录之外的相对引用，已写入预览 findings 和 Feature 索引。`);
    if (plan.mode !== 'change') messages.push('请人工核对所选变更与其他 change 之间的依赖关系及开发顺序。');
  } else messages.push(...blocking.map(blockMessage));
  const submit = canApply && plan.actions.length ? commandFor(options, revision) : null;
  if (submit) messages.push(submit);
  return {
    ...plan, root, source: SOURCE_ID, sourceVersion: SOURCE_VERSION, revision, canApply, messages,
    submit, affected: plan.actions.map(item => item.path),
  };
}

export async function submitMigration(project, options, revision, hooks = {}) {
  const plan = await planMigration(project, options);
  const result = await submitTransaction(plan.root, plan, revision, { ...hooks, replan: () => planMigration(project, options) });
  result.items = plan.items;
  result.submit = null;
  result.completion = plan.operation === 'cutover'
    ? '已切换到 my-ai-infra。活动 change 与已归档 change 已按 Feature 布局对齐。已归档 change 的 Phase 为 done，列在 ROADMAP 已完成。原 OpenSpec 文件已保留。'
    : plan.operation === 'import'
      ? `已将 ${plan.selection[0]} 导入 Feature ${plan.items[0]?.feature?.split('/').at(-1) || ''}。OpenSpec 继续维护现行规格和归档。`
      : `已导入 ${plan.selection.length} 个 OpenSpec 变更。OpenSpec 继续维护现行规格和归档。`;
  if (result.applied) {
    result.messages = result.cleanupPending
      ? [result.completion, '事务已提交，但临时日志尚未清理；请执行 mai migrate recover --dry-run 清理日志。']
      : [result.completion];
  } else if (result.unchanged) {
    result.messages = [`没有需要写入的变更，已迁入的 ${plan.reused} 个 Feature 保持不变。`];
  } else {
    result.messages = plan.messages;
  }
  return result;
}

export function presentMigration(plan) {
  if (plan.applied !== undefined) return plan;
  return { ...publicPlan(plan), messages: plan.messages, submit: plan.submit, items: plan.items };
}
