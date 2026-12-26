import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseDelta } from '../src/spec-delta.mjs';
import { planMigration, submitMigration } from '../src/feature-migration.mjs';
import { alignChange } from '../src/openspec-align.mjs';
import { planRecovery, submitRecovery, submitTransaction } from '../src/feature-transaction.mjs';
import { inspectMetadata } from '../src/migrations/openspec-metadata.mjs';
import { moveRoadmapRow } from '../src/migrations/workspace.mjs';

const exec = promisify(execFile);
const cli = path.join(import.meta.dirname, '../bin/my-ai-infra.mjs');
const current = `# Session

## Purpose

Sessions expire.

## Requirements

### Requirement: Timeout

The timeout is 15 minutes.

#### Scenario: Expired

- GIVEN an old session
- THEN access is refused

### Requirement: Retry

The retry limit is 3.
`;
const modified = `## MODIFIED Requirements

### Requirement: Timeout

The timeout is 30 minutes.

#### Scenario: Expired

- GIVEN an old session
- THEN access is refused
`;

async function project(t, prefix = 'mai-migrate-') {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), prefix)));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'openspec/changes/add-login'), { recursive: true });
  await fs.mkdir(path.join(root, 'openspec/changes/add-search'), { recursive: true });
  await fs.mkdir(path.join(root, 'openspec/changes/archive/2026-01-02-old/specs/auth'), { recursive: true });
  await fs.mkdir(path.join(root, 'openspec/specs/auth'), { recursive: true });
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/proposal.md'), '# Add login\n');
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/design.md'), '# Design\n');
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/tasks.md'), '- [x] done\n- [ ] next step\n');
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/.openspec.yaml'), 'schema: spec-driven\n');
  await fs.mkdir(path.join(root, 'openspec/changes/add-login/specs/auth'), { recursive: true });
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/specs/auth/spec.md'), modified);
  await fs.writeFile(path.join(root, 'openspec/changes/add-search/proposal.md'), '# Search\n');
  await fs.writeFile(path.join(root, 'openspec/changes/add-search/tasks.md'), '- [ ] search\n');
  await fs.writeFile(path.join(root, 'openspec/changes/add-search/.openspec.yaml'), 'schema: spec-driven\n');
  await fs.writeFile(path.join(root, 'openspec/specs/auth/spec.md'), current);
  await fs.writeFile(path.join(root, 'openspec/changes/archive/2026-01-02-old/proposal.md'), 'old');
  await fs.writeFile(path.join(root, 'openspec/changes/archive/2026-01-02-old/specs/auth/spec.md'), 'historical delta\n');
  return root;
}
async function run(root, args) {
  try { return { ...await exec(process.execPath, [cli, ...args, '--project', root], { cwd: root }), code: 0 }; }
  catch (error) { if (typeof error.code !== 'number') throw error; return error; }
}

test('delta parser recognizes four operations and ignores fenced headings', () => {
  const renamed = `${modified}\n## RENAMED Requirements\n\n### Requirement: Retry\nFROM: Retry\nTO: Attempt Limit\n\n## ADDED Requirements\n\n### Requirement: Audit\n\nRecords are kept.\n\n#### Scenario: Recorded\n\n- THEN an audit entry exists\n`;
  const delta = parseDelta(renamed, 'auth');
  assert.equal(delta.findings.length, 0);
  assert.equal(delta.MODIFIED[0].name, 'Timeout');
  assert.equal(delta.RENAMED[0].from, 'Retry');
  assert.equal(delta.RENAMED[0].to, 'Attempt Limit');
  assert.equal(delta.ADDED[0].name, 'Audit');
  const fenced = parseDelta('## ADDED Requirements\n\n```\n## REMOVED Requirements\n### Requirement: Hidden\n```\n\n### Requirement: Visible\n\nShown.\n', 'auth');
  assert.deepEqual(fenced.ADDED.map(item => item.name), ['Visible']);
  assert.equal(fenced.REMOVED.length, 0);
});

test('preview is read-only and single import keeps the sibling change and source specs', async t => {
  const root = await project(t);
  const before = await fs.readFile(path.join(root, 'openspec/specs/auth/spec.md'));
  const preview = await planMigration(root, { change: 'add-login' });
  assert.equal(preview.canApply, true);
  assert.equal(preview.created, 1);
  assert.match(preview.messages[0], /单变更导入/);
  assert.deepEqual(await fs.readFile(path.join(root, 'openspec/specs/auth/spec.md')), before);
  const submitted = await submitMigration(root, { change: 'add-login' }, preview.revision);
  assert.equal(submitted.applied, true);
  assert.equal(submitted.submit, null);
  assert.deepEqual(submitted.messages, [submitted.completion]);
  assert.ok(!submitted.messages.some(message => message.includes('已预览迁移') || message.includes('--revision')));
  const feature = preview.items[0].feature;
  const tasks = await fs.readFile(path.join(root, feature, 'design/TECH_DESIGN.md'), 'utf8');
  assert.match(tasks, /- \[x\] done\n- \[ \] next step/);
  const prd = await fs.readFile(path.join(root, feature, 'spec/PRD.md'), 'utf8');
  assert.match(prd, /验收标准/);
  assert.match(prd, /### AC-01：Expired/);
  assert.equal(await fs.lstat(path.join(root, feature, 'context/openspec')).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(path.join(root, feature, 'spec/deltas')).then(() => 'present', error => error.code), 'ENOENT');
  const brief = await fs.readFile(path.join(root, feature, 'BRIEF.md'), 'utf8');
  assert.match(brief, /## 有效来源/);
  assert.match(brief, /需求：\[PRD\]\(spec\/PRD.md\)/);
  assert.match(brief, /设计：\[技术方案\]\(design\/TECH_DESIGN.md\)/);
  assert.match(brief, /## 当前任务/);
  assert.match(brief, /下一项可执行任务：next step/);
  assert.equal(await fs.readFile(path.join(root, 'openspec/changes/add-search/proposal.md'), 'utf8'), '# Search\n');
  assert.deepEqual(await fs.readFile(path.join(root, 'openspec/specs/auth/spec.md')), before);
  const again = await planMigration(root, { change: 'add-login' });
  assert.equal(again.reused, 1);
  assert.equal(again.created, 0);
  assert.equal(again.items[0].feature, feature);
  const roadmap = await fs.readFile(path.join(root, 'mai-specs/ROADMAP.md'), 'utf8');
  assert.equal(roadmap.split(feature.split('/').at(-1)).length - 1, 1);
});

test('batch import is one revision and a conflicting item blocks the whole batch', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { changes: 'add-search,add-login' });
  assert.equal(preview.canApply, true);
  assert.equal(preview.created, 2);
  assert.match(preview.messages.join('\n'), /依赖关系/);
  const submitted = await submitMigration(root, { changes: 'add-search,add-login' }, preview.revision);
  assert.equal(submitted.applied, true);
  assert.equal(new Set(preview.items.map(item => item.feature)).size, 2);
  const feature = preview.items.find(item => item.id === 'add-login').feature;
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/proposal.md'), '# Diverged source\n');
  await fs.writeFile(path.join(root, feature, 'spec/PRD.md'), '# Diverged target\n');
  const blocked = await planMigration(root, { changes: 'add-login,add-search' });
  assert.equal(blocked.canApply, false);
  assert.match(blocked.messages.join('\n'), /无法继续迁移/);
});

test('single import and cutover revisions reject a current spec edit without writing', async t => {
  const root = await project(t);
  const spec = path.join(root, 'openspec/specs/auth/spec.md');
  const original = await fs.readFile(spec);
  for (const args of [['--change', 'add-login'], ['--all']]) {
    await fs.writeFile(spec, original);
    const preview = await run(root, ['migrate', 'openspec', ...args, '--dry-run']);
    assert.equal(preview.code, 0, preview.stderr);
    const revision = JSON.parse(preview.stdout).revision;
    await fs.writeFile(spec, 'changed spec\n');
    const submitted = await run(root, ['migrate', 'openspec', ...args, '--revision', revision]);
    assert.equal(submitted.code, 2);
    assert.match(submitted.stderr, /已变化/);
    assert.equal(await fs.readFile(spec, 'utf8'), 'changed spec\n');
    assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
  }
  await fs.rm(path.join(root, 'openspec/specs'), { recursive: true });
  const withoutSpecs = await planMigration(root, { change: 'add-login' });
  assert.equal(withoutSpecs.canApply, true, withoutSpecs.messages.join('\n'));
  assert.equal(withoutSpecs.authority, 'openspec');
});

test('cutover with no active or archived change reports nothing to migrate and does not write', async t => {
  const root = await project(t);
  await fs.rm(path.join(root, 'openspec/changes'), { recursive: true });
  await fs.mkdir(path.join(root, 'openspec/changes'));
  const preview = await run(root, ['migrate', 'openspec', '--all', '--dry-run']);
  assert.equal(preview.code, 0, preview.stderr);
  const body = JSON.parse(preview.stdout);
  assert.equal(body.canApply, false);
  assert.equal(body.submit, null);
  assert.match(preview.stdout, /无可迁移项/);
  assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
  await fs.mkdir(path.join(root, 'openspec/changes/archive/2026-01-01-old'), { recursive: true });
  await fs.writeFile(path.join(root, 'openspec/changes/archive/2026-01-01-old/proposal.md'), '# Old\n');
  await fs.writeFile(path.join(root, 'openspec/changes/archive/2026-01-01-old/.openspec.yaml'), 'schema: spec-driven\n');
  const archived = await planMigration(root, { all: true });
  assert.equal(archived.canApply, true, archived.messages.join('\n'));
  assert.equal((await submitMigration(root, { all: true }, archived.revision)).applied, true);
  const feature = archived.items.find(item => item.sourcePath === 'openspec/changes/archive/2026-01-01-old').feature;
  assert.match(await fs.readFile(path.join(root, feature, 'BRIEF.md'), 'utf8'), /\| Phase \| done \|/);
});

test('cutover does not take ownership when changes only has non-change entries', async t => {
  const setups = [
    async root => fs.writeFile(path.join(root, 'openspec/changes/.DS_Store'), 'finder\n'),
    async root => fs.writeFile(path.join(root, 'openspec/changes/README.md'), 'notes\n'),
    async root => {
      await fs.mkdir(path.join(root, 'openspec/changes/archive'));
      await fs.writeFile(path.join(root, 'openspec/changes/.DS_Store'), 'finder\n');
    },
  ];
  for (const setup of setups) {
    const root = await project(t);
    await fs.rm(path.join(root, 'openspec/changes'), { recursive: true });
    await fs.mkdir(path.join(root, 'openspec/changes'));
    await setup(root);
    const preview = await planMigration(root, { all: true });
    assert.equal(preview.canApply, false, preview.messages.join('\n'));
    assert.equal(preview.authority, 'openspec');
    assert.equal(preview.submit, null);
    assert.deepEqual(preview.actions, []);
    assert.match(preview.messages.join('\n'), /openspec\/changes\//);
    assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
  }
  const alongside = await project(t);
  await fs.writeFile(path.join(alongside, 'openspec/changes/.DS_Store'), 'finder\n');
  const kept = await planMigration(alongside, { all: true });
  assert.equal(kept.canApply, true, kept.messages.join('\n'));
  assert.equal(kept.created > 0, true);
});

test('cutover blocks a top-level special file without taking ownership', { skip: process.platform === 'win32' }, async t => {
  const root = await project(t);
  await fs.rm(path.join(root, 'openspec/changes'), { recursive: true });
  await fs.mkdir(path.join(root, 'openspec/changes'));
  await exec('mkfifo', [path.join(root, 'openspec/changes/pipe')]);
  const preview = await planMigration(root, { all: true });
  assert.equal(preview.canApply, false, preview.messages.join('\n'));
  assert.equal(preview.authority, 'openspec');
  assert.deepEqual(preview.actions, []);
  assert.match(preview.messages.join('\n'), /openspec\/changes\/pipe/);
  assert.match(preview.messages.join('\n'), /不支持的文件类型/);
  assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
});

test('a directory that only contains nested changes is blocked', async t => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mai-migrate-nested-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const change = path.join(root, 'openspec/changes/group');
  await fs.mkdir(path.join(change, 'add-login/specs/auth'), { recursive: true });
  await fs.writeFile(path.join(change, '.openspec.yaml'), 'schema: spec-driven\n');
  await fs.writeFile(path.join(change, 'add-login/proposal.md'), '# Nested login\n\n## Why\n\nNeed it.\n');
  await fs.writeFile(path.join(change, 'add-login/tasks.md'), '- [ ] do work\n');
  await fs.writeFile(path.join(change, 'add-login/specs/auth/spec.md'), '## ADDED Requirements\n\n### Requirement: Login\n\nUsers can log in.\n');
  for (const options of [{ all: true }, { change: 'group' }]) {
    const preview = await planMigration(root, options);
    assert.equal(preview.canApply, false, preview.messages.join('\n'));
    assert.equal(preview.submit, null);
    assert.deepEqual(preview.actions, []);
    assert.match(preview.messages.join('\n'), /嵌套 change/);
    assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
  }
  await fs.writeFile(path.join(change, 'proposal.md'), '# Group\n');
  const flat = await planMigration(root, { change: 'group' });
  assert.equal(flat.canApply, true, flat.messages.join('\n'));
  assert.equal(flat.items[0].decision, 'create');
});

test('stale revision and symlink input do not write', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { active: true });
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/tasks.md'), '- [ ] changed\n');
  await assert.rejects(submitMigration(root, { active: true }, preview.revision), /已变化/);
  assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
  await fs.symlink(root, path.join(root, 'openspec/changes/add-login/external'));
  await assert.rejects(planMigration(root, { change: 'add-login' }), /软链接/);
});

test('cutover aligns changes without copying specs or history directories', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { all: true });
  assert.equal(preview.authority, 'mai');
  assert.equal(preview.actions.some(item => item.path.startsWith('mai-specs/specs/') || item.path.startsWith('mai-specs/history/')), false);
  const submitted = await submitMigration(root, { all: true }, preview.revision);
  assert.equal(submitted.applied, true);
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/specs')).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/history')).then(() => 'present', error => error.code), 'ENOENT');
  const state = JSON.parse(await fs.readFile(path.join(root, 'mai-specs/.mai-migration/state.json'), 'utf8'));
  assert.equal(state.authority.owner, 'mai');
  const archived = submitted.items.find(item => item.id === 'old');
  assert.ok(archived.feature);
  const archivedName = archived.feature.split('/').at(-1);
  assert.match(await fs.readFile(path.join(root, archived.feature, 'spec/PRD.md'), 'utf8'), /PRD/);
  const brief = await fs.readFile(path.join(root, archived.feature, 'BRIEF.md'), 'utf8');
  assert.match(brief, /\| Phase \| done \|/);
  assert.match(brief, /ROADMAP 记在已完成/);
  assert.match(await fs.readFile(path.join(root, archived.feature, 'context/_INDEX.md'), 'utf8'), /spec\/PRD\.md/);
  assert.equal(await fs.lstat(path.join(root, archived.feature, 'spec/deltas')).then(() => 'present', error => error.code), 'ENOENT');
  const roadmap = await fs.readFile(path.join(root, 'mai-specs/ROADMAP.md'), 'utf8');
  assert.match(roadmap.split('## 已完成')[1], new RegExp(archivedName));
  assert.match(roadmap.split('## 进行中')[0], /add-login\/BRIEF\.md/);
  assert.equal(await fs.readFile(path.join(root, 'openspec/specs/auth/spec.md'), 'utf8'), current);
  const repeated = await planMigration(root, { all: true });
  assert.equal(repeated.actions.length, 0);
  const incremental = await planMigration(root, { change: 'add-login' });
  assert.equal(incremental.canApply, false);
  assert.match(incremental.messages.join('\n'), /不能再从 OpenSpec 增量导入/);
});

test('different source identities do not reuse a feature for the same relative path', async t => {
  const root = await project(t);
  await fs.mkdir(path.join(root, 'mai-specs/998-add-login'), { recursive: true });
  await fs.mkdir(path.join(root, 'mai-specs/.mai-migration'), { recursive: true });
  await fs.writeFile(path.join(root, 'mai-specs/998-add-login/BRIEF.md'), '# 998\n');
  const roadmap = await fs.readFile(new URL('../assets/skills/my-create-feature/template/ROADMAP.md', import.meta.url), 'utf8');
  await fs.writeFile(path.join(root, 'mai-specs/ROADMAP.md'), roadmap.replace('## 规划中\n\n| 需求 | 标题 | 规格 | 优先级 | 说明 |\n|---|---|---|---|---|', '## 规划中\n\n| 需求 | 标题 | 规格 | 优先级 | 说明 |\n|---|---|---|---|---|\n| 998 | [登录](998-add-login/BRIEF.md) | standard | P1 | 其他来源 |'));
  await fs.writeFile(path.join(root, 'mai-specs/.mai-migration/state.json'), JSON.stringify({ version: 1, authority: { owner: 'external', sourceId: null }, cutover: null, imports: { other: { 'openspec/changes/add-login': { featurePath: 'mai-specs/998-add-login', files: {} } } }, archives: {} }, null, 2) + '\n');
  const preview = await planMigration(root, { change: 'add-login' });
  assert.notEqual(preview.items[0]?.feature, 'mai-specs/998-add-login');
  assert.match(JSON.stringify(preview.findings), /add-login/);
});

test('CLI rejects mixed selectors and reports an empty active migration without writing', async t => {
  const root = await project(t);
  await fs.rm(path.join(root, 'openspec/changes/add-login'), { recursive: true });
  await fs.rm(path.join(root, 'openspec/changes/add-search'), { recursive: true });
  const empty = await run(root, ['migrate', 'openspec', '--active', '--dry-run']);
  assert.equal(empty.code, 0);
  assert.match(empty.stdout, /无可迁移项/);
  assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
  const mixed = await run(root, ['migrate', 'openspec', '--active', '--all', '--dry-run']);
  assert.equal(mixed.code, 1);
  const recover = await run(root, ['migrate', 'recover']);
  assert.equal(recover.code, 1);
  assert.match(recover.stderr, /dry-run/);
});

test('CLI accepts space-separated changes and places revision at the end', async t => {
  const root = await project(t);
  const preview = await run(root, ['migrate', 'openspec', '--changes', 'add-login', 'add-search', '--dry-run']);
  assert.equal(preview.code, 0, preview.stderr);
  const body = JSON.parse(preview.stdout);
  assert.deepEqual(body.selection, ['add-login', 'add-search']);
  assert.deepEqual(Object.keys(body).slice(-2), ['revision', 'submit']);
  assert.match(body.submit, /--changes add-login,add-search --revision [a-f0-9]{64}/);
  assert.match(body.messages.at(-1), new RegExp(body.revision));
  const comma = await run(root, ['migrate', 'openspec', '--changes', 'add-search,add-login', '--dry-run']);
  assert.equal(comma.code, 0, comma.stderr);
  assert.equal(JSON.parse(comma.stdout).revision, body.revision);
});

test('an injected index failure rolls the copied change back', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await assert.rejects(submitMigration(root, { change: 'add-login' }, preview.revision, { failAfter: 'before:index' }), /注入失败/);
  assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
  assert.equal(await fs.readFile(path.join(root, 'openspec/changes/add-login/tasks.md'), 'utf8'), '- [x] done\n- [ ] next step\n');
});

test('archive command is not part of migration', async t => {
  const root = await project(t);
  const result = await run(root, ['feature', 'archive', '999-add-login', '--dry-run']);
  assert.equal(result.code, 1);
  assert.match(`${result.stderr}`, /Unknown command/);
});

test('a committed transaction keeps its files and recovery only removes the journal', async t => {
  const root = await project(t, 'mai recovery ');
  const preview = await planMigration(root, { change: 'add-login' });
  const submitted = await submitMigration(root, { change: 'add-login' }, preview.revision, { failAfter: 'before-cleanup' });
  assert.equal(submitted.cleanupPending, true);
  const feature = preview.items[0].feature;
  const tasks = await fs.readFile(path.join(root, feature, 'design/TECH_DESIGN.md'), 'utf8');
  const ownerFile = path.join(root, 'mai-specs/.feature-init.lock/owner.json');
  const owner = JSON.parse(await fs.readFile(ownerFile, 'utf8'));
  owner.pid = 2147483647;
  await fs.writeFile(ownerFile, JSON.stringify(owner));
  const recovery = await planRecovery(root);
  assert.match(recovery.messages[0], /只会清理日志/);
  assert.equal(recovery.messages.at(-1), recovery.submit);
  const fromCli = JSON.parse((await run(root, ['migrate', 'recover', '--dry-run'])).stdout);
  assert.ok(fromCli.submit.endsWith(`--project '${root}'`));
  assert.equal(fromCli.messages.at(-1), fromCli.submit);
  const recovered = JSON.parse((await exec(process.execPath, [cli, 'migrate', 'recover', '--revision', fromCli.revision, '--project', root], { cwd: os.tmpdir() })).stdout);
  assert.equal(recovered.submit, null);
  assert.match(recovered.messages[0], /已完成恢复/);
  assert.equal(await fs.readFile(path.join(root, feature, 'design/TECH_DESIGN.md'), 'utf8'), tasks);
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/.mai-migration/pending')).then(() => 'present', error => error.code), 'ENOENT');
});

test('recovery records its owner before changing files and a second recovery waits', async t => {
  const root = await project(t, 'mai recovery ');
  const preview = await planMigration(root, { change: 'add-login' });
  const submitted = await submitMigration(root, { change: 'add-login' }, preview.revision, { failAfter: 'before-cleanup' });
  assert.equal(submitted.cleanupPending, true);
  const feature = preview.items[0].feature;
  const tasks = await fs.readFile(path.join(root, feature, 'design/TECH_DESIGN.md'), 'utf8');
  const lock = path.join(root, 'mai-specs/.feature-init.lock');
  const owner = JSON.parse(await fs.readFile(path.join(lock, 'owner.json'), 'utf8'));
  owner.pid = 2147483647;
  await fs.writeFile(path.join(lock, 'owner.json'), JSON.stringify(owner));
  await fs.writeFile(path.join(lock, 'recovery.json'), JSON.stringify({ token: 'live', pid: process.pid }) + '\n');
  await assert.rejects(planRecovery(root), /恢复正在进行/);
  assert.equal(await fs.readFile(path.join(root, feature, 'design/TECH_DESIGN.md'), 'utf8'), tasks);
  await fs.writeFile(path.join(lock, 'recovery.json'), JSON.stringify({ token: 'stale', pid: 2147483647 }) + '\n');
  const recovery = await planRecovery(root);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  let started;
  const gate = new Promise(resolve => { started = resolve; });
  const first = submitRecovery(root, recovery.revision, { async afterClaim() { started(); await held; } });
  await gate;
  await assert.rejects(submitRecovery(root, recovery.revision), /恢复正在进行/);
  assert.equal(await fs.readFile(path.join(root, feature, 'design/TECH_DESIGN.md'), 'utf8'), tasks);
  release();
  assert.equal((await first).applied, true);
  assert.equal(await fs.readFile(path.join(root, feature, 'design/TECH_DESIGN.md'), 'utf8'), tasks);
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/.mai-migration/pending')).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(lock).then(() => 'present', error => error.code), 'ENOENT');
});

test('an external file created before linking is kept and a dead lock is not removed', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  let kept;
  await assert.rejects(submitMigration(root, { change: 'add-login' }, preview.revision, {
    async beforeLink(entry) {
      if (kept) return;
      kept = entry.path;
      await fs.writeFile(path.join(root, entry.path), 'external-keep\n');
    },
  }), /目标已存在/);
  assert.equal(await fs.readFile(path.join(root, kept), 'utf8'), 'external-keep\n');
  const lock = path.join(root, 'mai-specs/.feature-init.lock');
  await fs.rm(path.join(root, 'mai-specs'), { recursive: true, force: true });
  await fs.mkdir(lock, { recursive: true });
  const owner = JSON.stringify({ token: 'dead', pid: 2147483647 }) + '\n';
  await fs.writeFile(path.join(lock, 'owner.json'), owner);
  await assert.rejects(submitMigration(root, { change: 'add-login' }, preview.revision), /进程已退出/);
  assert.equal(await fs.readFile(path.join(lock, 'owner.json'), 'utf8'), owner);
});

test('a later source edit keeps a previously retained local copy', async t => {
  const root = await project(t);
  let preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const proposal = path.join(root, preview.items[0].feature, 'spec/PRD.md');
  await fs.writeFile(proposal, '# Local edit\n');
  preview = await planMigration(root, { change: 'add-login' });
  assert.equal(preview.canApply, true);
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/proposal.md'), '# Source edit\n');
  preview = await planMigration(root, { change: 'add-login' });
  assert.equal(preview.canApply, false);
  assert.match(preview.messages.join('\n'), /独立修改/);
  assert.equal(await fs.readFile(proposal, 'utf8'), '# Local edit\n');
});

test('an imported change archived by OpenSpec can still be cut over', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const feature = preview.items[0].feature;
  await fs.rename(path.join(root, 'openspec/changes/add-login'), path.join(root, 'openspec/changes/archive/2026-02-02-add-login'));
  const cutover = await planMigration(root, { all: true });
  assert.equal(cutover.canApply, true, cutover.messages.join('\n'));
  await submitMigration(root, { all: true }, cutover.revision);
  assert.match(await fs.readFile(path.join(root, feature, 'spec/PRD.md'), 'utf8'), /Add login/);
  assert.equal(await fs.lstat(path.join(root, feature, 'context/openspec')).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/specs')).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/history')).then(() => 'present', error => error.code), 'ENOENT');
  const featureName = feature.split('/').at(-1);
  const roadmap = await fs.readFile(path.join(root, 'mai-specs/ROADMAP.md'), 'utf8');
  assert.match(roadmap.split('## 已完成')[1], new RegExp(featureName));
  assert.match(await fs.readFile(path.join(root, feature, 'BRIEF.md'), 'utf8'), /\| Phase \| done \|/);
  assert.equal(roadmap.split(featureName).length - 1, 1);
  assert.equal(await fs.readFile(path.join(root, 'openspec/specs/auth/spec.md'), 'utf8'), current);
});

test('a removed imported change still blocks cutover', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  await fs.rm(path.join(root, 'openspec/changes/add-login'), { recursive: true });
  const cutover = await planMigration(root, { all: true });
  assert.equal(cutover.canApply, false);
  const message = cutover.messages.join('\n');
  assert.match(message, /不在活动目录或归档历史中/);
  assert.equal(message.split('重新预览').length - 1, 1);
});

test('links outside the change are recorded without rewriting the source', async t => {
  const root = await project(t);
  const proposal = path.join(root, 'openspec/changes/add-login/proposal.md');
  const body = '# Add login\n\n[规格](../../specs/auth/spec.md)\n\n[缺失](../../missing.md)\n';
  await fs.writeFile(proposal, body);
  const preview = await planMigration(root, { change: 'add-login' });
  assert.equal(preview.canApply, true);
  const notes = preview.findings.filter(item => item.code === 'link').map(item => item.message).join('\n');
  assert.match(notes, /openspec\/specs\/auth\/spec.md/);
  assert.match(notes, /missing.md/);
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const index = await fs.readFile(path.join(root, preview.items[0].feature, 'context/_INDEX.md'), 'utf8');
  assert.match(index, /openspec\/specs\/auth\/spec.md/);
  assert.doesNotMatch(index, /mai-specs\/specs/);
  assert.match(index, /失效/);
  assert.equal(await fs.readFile(proposal, 'utf8'), body);
  const aligned = await fs.readFile(path.join(root, preview.items[0].feature, 'spec/PRD.md'), 'utf8');
  assert.match(aligned, /openspec\/specs\/auth\/spec.md/);
  assert.equal(await fs.lstat(path.join(root, preview.items[0].feature, 'context/openspec')).then(() => 'present', error => error.code), 'ENOENT');
});

test('a later proposal edit refreshes external link notes and keeps other index text', async t => {
  const root = await project(t);
  const proposal = path.join(root, 'openspec/changes/add-login/proposal.md');
  await fs.writeFile(proposal, '# Add login\n\n[规格](../../specs/auth/spec.md)\n');
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const indexPath = path.join(root, preview.items[0].feature, 'context/_INDEX.md');
  await fs.appendFile(indexPath, '手工批注：保留\n');
  await fs.writeFile(proposal, '# Add login\n\n[说明](../../missing.md)\n');
  const again = await planMigration(root, { change: 'add-login' });
  assert.equal(again.canApply, true, again.messages.join('\n'));
  assert.match(again.findings.filter(item => item.code === 'link').map(item => item.message).join('\n'), /missing\.md/);
  await submitMigration(root, { change: 'add-login' }, again.revision);
  const index = await fs.readFile(indexPath, 'utf8');
  assert.match(index, /missing\.md/);
  assert.match(index, /失效/);
  assert.doesNotMatch(index, /openspec\/specs\/auth\/spec.md/);
  assert.match(index, /手工批注：保留/);
  await fs.writeFile(proposal, '# Add login\n\n没有外部链接。\n');
  const cleared = await planMigration(root, { change: 'add-login' });
  assert.equal(cleared.canApply, true, cleared.messages.join('\n'));
  await submitMigration(root, { change: 'add-login' }, cleared.revision);
  const removed = await fs.readFile(indexPath, 'utf8');
  assert.doesNotMatch(removed, /## 相对引用/);
  assert.match(removed, /手工批注：保留/);
});

test('OpenSpec proposal, design and capability sections align into MAI artifacts', () => {
  const proposal = '## Why\n\n需要预约页。\n\n## What Changes\n\n- 新增预约页\n\n## Capabilities\n\n### New Capabilities\n\n- `checkup/booking-page`: 预约页\n\n## Impact\n\n- 新增 web/\n';
  const design = '## Context\n\n没有前端。\n\n## Goals / Non-Goals\n\n**Goals:**\n\n- 完成预约页\n\n**Non-Goals:**\n\n- 不做支付\n\n## Decisions\n\n使用 React。\n\n## Risks / Trade-offs\n\n- [刷新丢失] → 接受\n\n## Migration Plan\n\n新增前端。\n';
  const delta = '## Purpose\n\n完成预约。\n\n## ADDED Requirements\n\n### Requirement: Show packages\n\n系统 SHALL 展示套餐。\n\n#### Scenario: Available\n\n- **WHEN** 打开页面\n- **THEN** 展示套餐\n';
  const aligned = alignChange({
    id: 'add-checkup-booking-page', featureName: '999-add-checkup-booking-page', profile: 'standard',
    sourcePath: 'openspec/changes/add-checkup-booking-page',
    files: [
      { relative: 'proposal.md', bytes: Buffer.from(proposal) },
      { relative: 'design.md', bytes: Buffer.from(design) },
      { relative: 'tasks.md', bytes: Buffer.from('- [ ] 1.1 创建应用\n') },
      { relative: 'specs/checkup/booking-page/spec.md', bytes: Buffer.from(delta) },
      { relative: '.openspec.yaml', bytes: Buffer.from('schema: spec-driven\n') },
    ],
  });
  const prd = aligned.outputs.find(item => item.targetRel === 'spec/PRD.md').bytes.toString('utf8');
  assert.match(prd, /需要预约页/);
  assert.match(prd, /新增预约页/);
  assert.match(prd, /checkup\/booking-page/);
  assert.match(prd, /新增 web/);
  assert.match(prd, /完成预约/);
  assert.match(prd, /系统 SHALL 展示套餐/);
  assert.match(prd, /### AC-01：Available/);
  assert.match(prd, /\*\*When\*\*：打开页面/);
  assert.match(prd, /不做支付/);
  assert.doesNotMatch(prd, /没有单独的范围段落|没有 What Changes/);
  assert.deepEqual(aligned.warnings, []);
  const tech = aligned.outputs.find(item => item.targetRel === 'design/TECH_DESIGN.md').bytes.toString('utf8');
  assert.match(tech, /没有前端/);
  assert.match(tech, /使用 React/);
  assert.match(tech, /刷新丢失/);
  assert.match(tech, /新增前端/);
  assert.match(tech, /- \[ \] 1\.1 创建应用/);
  assert.equal(aligned.outputs.some(item => item.targetRel === '.openspec.yaml' || item.targetRel.startsWith('spec/deltas/')), false);
  const mismatched = alignChange({
    id: 'add-checkup-booking-page', featureName: '999-add-checkup-booking-page', profile: 'standard',
    sourcePath: 'openspec/changes/add-checkup-booking-page',
    files: [
      { relative: 'proposal.md', bytes: Buffer.from(proposal) },
      { relative: 'tasks.md', bytes: Buffer.from('- [ ] 1.1 创建应用\n') },
      { relative: 'specs/checkup/report/spec.md', bytes: Buffer.from(delta) },
    ],
  });
  assert.match(mismatched.warnings.join('\n'), /checkup\/booking-page/);
  assert.match(mismatched.warnings.join('\n'), /checkup\/report/);
});

test('a later task edit refreshes the BRIEF current task', async t => {
  const root = await project(t);
  let preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/tasks.md'), '- [x] done\n- [x] next step\n- [ ] third\n');
  preview = await planMigration(root, { change: 'add-login' });
  assert.equal(preview.canApply, true, preview.messages.join('\n'));
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const brief = await fs.readFile(path.join(root, preview.items[0].feature, 'BRIEF.md'), 'utf8');
  assert.match(brief, /下一项可执行任务：third/);
});

test('delta parsing supports CRLF and reports an unsupported heading', () => {
  assert.deepEqual(parseDelta(modified.replaceAll('\n', '\r\n')), parseDelta(modified));
  const blocked = parseDelta('## CHANGED Requirements\n\n### Requirement: Timeout\n\nNo.\n', 'auth');
  assert.equal(blocked.findings.length > 0, true);
});

test('artifacts follow the project FEATURE_LAYOUT.json and BRIEF links point at them', async t => {
  const root = await project(t);
  await fs.mkdir(path.join(root, 'mai-specs'), { recursive: true });
  await fs.writeFile(path.join(root, 'mai-specs/FEATURE_LAYOUT.json'), JSON.stringify({ version: 1, initialFiles: ['BRIEF.md', 'context/_INDEX.md'], artifacts: [
    { id: 'prd', path: 'docs/需求.md', skill: 'my-create-prd' }, { id: 'design', path: 'docs/方案.md', skill: 'my-create-design' }] }));
  const preview = await planMigration(root, { change: 'add-login' });
  assert.equal(preview.canApply, true, preview.messages.join('\n'));
  assert.ok(preview.affected.some(file => file.endsWith('/docs/需求.md')) && preview.affected.some(file => file.endsWith('/docs/方案.md')));
  assert.ok(!preview.affected.some(file => file.endsWith('/spec/PRD.md') || file.endsWith('/design/TECH_DESIGN.md')));
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const feature = path.join(root, preview.items[0].feature);
  const brief = await fs.readFile(path.join(feature, 'BRIEF.md'), 'utf8');
  assert.match(brief, /\[PRD\]\(docs\/%E9%9C%80%E6%B1%82\.md\)/);
  assert.match(brief, /\[技术方案\]\(docs\/%E6%96%B9%E6%A1%88\.md\)/);
  assert.match(await fs.readFile(path.join(feature, 'docs/方案.md'), 'utf8'), /\[PRD\]\(\.\/%E9%9C%80%E6%B1%82\.md\)/);
  assert.match(await fs.readFile(path.join(feature, 'docs/需求.md'), 'utf8'), /\]\(\.\.\/BRIEF\.md\)/);
});

test('BRIEF current task states it is a migration-time snapshot', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const brief = await fs.readFile(path.join(root, preview.items[0].feature, 'BRIEF.md'), 'utf8');
  assert.match(brief, /下一项可执行任务：next step（迁移时快照；之后以技术方案任务分解中的勾选为准/);
});

test('cutover after OpenSpec archive marks an advanced Feature done in BRIEF and ROADMAP', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const feature = preview.items[0].feature;
  const briefFile = path.join(root, feature, 'BRIEF.md');
  const advanced = (await fs.readFile(briefFile, 'utf8')).replace('| Phase | draft |', '| Phase | dev |');
  await fs.writeFile(briefFile, advanced);
  await fs.rename(path.join(root, 'openspec/changes/add-login'), path.join(root, 'openspec/changes/archive/2026-02-02-add-login'));
  const cutover = await planMigration(root, { all: true });
  assert.equal(cutover.canApply, true, cutover.messages.join('\n'));
  await submitMigration(root, { all: true }, cutover.revision);
  assert.match(await fs.readFile(briefFile, 'utf8'), /\| Phase \| done \|/);
  const roadmap = await fs.readFile(path.join(root, 'mai-specs/ROADMAP.md'), 'utf8');
  assert.match(roadmap.split('## 已完成')[1], new RegExp(feature.split('/').at(-1)));
});

test('a user-written current-task section survives the done marking', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const briefFile = path.join(root, preview.items[0].feature, 'BRIEF.md');
  const brief = await fs.readFile(briefFile, 'utf8');
  const edited = brief.replace(/## 当前任务\n\n[\s\S]*$/, '## 当前任务\n\n团队自己记录：正在做第三项。\n');
  await fs.writeFile(briefFile, edited);
  await fs.rename(path.join(root, 'openspec/changes/add-login'), path.join(root, 'openspec/changes/archive/2026-02-02-add-login'));
  const cutover = await planMigration(root, { all: true });
  await submitMigration(root, { all: true }, cutover.revision);
  const after = await fs.readFile(briefFile, 'utf8');
  assert.match(after, /团队自己记录：正在做第三项。/);
  assert.match(after, /\| Phase \| done \|/);
});

test('a file added to an imported change after import is picked up instead of conflicting', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const indexPath = path.join(root, preview.items[0].feature, 'context/_INDEX.md');
  await fs.appendFile(indexPath, '\n团队备注：保留。\n');
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/notes.md'), '# 补充说明\n');
  const next = await planMigration(root, { all: true });
  assert.equal(next.canApply, true, next.messages.join('\n'));
  await submitMigration(root, { all: true }, next.revision);
  assert.equal(await fs.readFile(path.join(root, preview.items[0].feature, 'context/notes.md'), 'utf8'), '# 补充说明\n');
  const index = await fs.readFile(indexPath, 'utf8');
  assert.match(index, /\[context\/notes\.md\]\(\.\.\/context\/notes\.md\)/);
  assert.match(index, /团队备注：保留。/);
});

test('a new source file whose target already exists still conflicts', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  await fs.writeFile(path.join(root, preview.items[0].feature, 'context/notes.md'), '本地文件\n');
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/notes.md'), '# 补充说明\n');
  const next = await planMigration(root, { all: true });
  assert.equal(next.canApply, false);
  assert.equal(await fs.readFile(path.join(root, preview.items[0].feature, 'context/notes.md'), 'utf8'), '本地文件\n');
});

test('BRIEF marks the OpenSpec source read-only after import', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const brief = await fs.readFile(path.join(root, preview.items[0].feature, 'BRIEF.md'), 'utf8');
  assert.match(brief, /迁入后只读；任务勾选和设计变更只改 MAI Feature/);
});

test('editing both the source and the Feature blocks cutover with the changed source files named', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const design = path.join(root, preview.items[0].feature, 'design/TECH_DESIGN.md');
  await fs.writeFile(design, (await fs.readFile(design, 'utf8')).replace('- [ ] next step', '- [x] next step'));
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/tasks.md'), '- [x] done\n- [x] next step\n');
  const cutover = await planMigration(root, { all: true });
  assert.equal(cutover.canApply, false);
  const block = cutover.findings.find(item => item.severity === 'block');
  assert.match(block.message, /源已修改或新增：tasks\.md/);
  assert.match(block.hint, /git 把这些源文件恢复到导入时的内容/);
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/tasks.md'), '- [x] done\n- [ ] next step\n');
  const retry = await planMigration(root, { all: true });
  assert.equal(retry.canApply, true, retry.messages.join('\n'));
});

test('a repeated cutover preview counts every migrated Feature and gives no submit command', async t => {
  const root = await project(t);
  const first = await planMigration(root, { all: true });
  assert.equal(first.created, 3);
  assert.ok(first.submit);
  await submitMigration(root, { all: true }, first.revision);
  const again = await planMigration(root, { all: true });
  assert.equal(again.canApply, true);
  assert.equal(again.created, 0);
  assert.equal(again.reused, 3);
  assert.deepEqual(again.actions, []);
  assert.equal(again.submit, null);
  assert.ok(again.messages.some(message => message.includes('没有需要写入的变更，已迁入的 3 个 Feature 保持不变')));
  assert.ok(!again.messages.some(message => message.includes('使用本次 revision 提交') || message.includes('mai migrate')));
});

test('a repeated single import with nothing to write gives no submit command', async t => {
  const root = await project(t);
  const first = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, first.revision);
  const again = await planMigration(root, { change: 'add-login' });
  assert.deepEqual(again.actions, []);
  assert.equal(again.submit, null);
  assert.ok(again.messages.some(message => message.includes('没有需要写入的变更')));
});

test('source deltas protect generated artifacts with missing source documents, including legacy mappings', async t => {
  for (const { sourceName, artifact, legacy } of [
    { sourceName: 'tasks.md', artifact: 'spec/PRD.md', legacy: false },
    { sourceName: 'proposal.md', artifact: 'design/TECH_DESIGN.md', legacy: false },
    { sourceName: 'tasks.md', artifact: 'spec/PRD.md', legacy: true },
  ]) {
    const root = await project(t);
    const source = path.join(root, 'openspec/changes/partial');
    await fs.mkdir(source);
    await fs.writeFile(path.join(source, sourceName), '# Initial source\n');
    const options = { change: 'partial' };
    const preview = await planMigration(root, options);
    await submitMigration(root, options, preview.revision);
    const target = path.join(root, preview.items[0].feature, artifact);
    const statePath = path.join(root, 'mai-specs/.mai-migration/state.json');
    const state = JSON.parse(await fs.readFile(statePath, 'utf8'));
    const record = state.imports.openspec['openspec/changes/partial'];
    assert.match(record.outputs[artifact], /^[a-f0-9]{64}$/);
    if (legacy) {
      delete record.outputs;
      await fs.writeFile(statePath, JSON.stringify(state, null, 2) + '\n');
    }
    const generated = await fs.readFile(target);
    const teamEdit = '# Team-owned artifact\n';
    await fs.writeFile(target, teamEdit);
    assert.equal((await planMigration(root, options)).actions.length, 0);
    await fs.writeFile(path.join(source, sourceName), '# Updated source\n- [ ] later\n');
    const conflict = await planMigration(root, options);
    assert.equal(conflict.canApply, false);
    assert.deepEqual(conflict.actions, []);
    await assert.rejects(submitMigration(root, options, conflict.revision));
    assert.equal(await fs.readFile(target, 'utf8'), teamEdit);
    if (!legacy) {
      await fs.writeFile(target, generated);
      const safeUpdate = await planMigration(root, options);
      assert.equal(safeUpdate.canApply, true, safeUpdate.messages.join('\n'));
      assert.equal((await submitMigration(root, options, safeUpdate.revision)).applied, true);
    }
  }
});

test('cutover separates active and archived copies of the same ID with or without a prior import', async t => {
  for (const preimport of [false, true]) {
    const root = await project(t);
    let original;
    if (preimport) {
      const options = { change: 'add-login' };
      const preview = await planMigration(root, options);
      await submitMigration(root, options, preview.revision);
      original = preview.items[0].feature;
    }
    const archived = 'openspec/changes/archive/2026-01-01-add-login';
    await fs.mkdir(path.join(root, archived));
    await fs.writeFile(path.join(root, archived, 'proposal.md'), '# Earlier login\n');
    const options = { all: true };
    const preview = await planMigration(root, options);
    assert.equal(preview.canApply, true, preview.messages.join('\n'));
    await submitMigration(root, options, preview.revision);
    const activeFeature = preview.items.find(item => item.sourcePath === 'openspec/changes/add-login').feature;
    const archivedFeature = preview.items.find(item => item.sourcePath === archived).feature;
    if (original) assert.equal(activeFeature, original);
    assert.notEqual(activeFeature, archivedFeature);
    assert.match(await fs.readFile(path.join(root, activeFeature, 'BRIEF.md'), 'utf8'), /\| Phase \| draft \|/);
    assert.match(await fs.readFile(path.join(root, archivedFeature, 'BRIEF.md'), 'utf8'), /\| Phase \| done \|/);
    const roadmap = await fs.readFile(path.join(root, 'mai-specs/ROADMAP.md'), 'utf8');
    const [open, done] = roadmap.split('## 已完成');
    assert.ok(open.includes(path.basename(activeFeature)));
    assert.ok(!done.includes(path.basename(activeFeature)));
    assert.ok(done.includes(path.basename(archivedFeature)));
  }
});

test('a source index remains an attachment and arbitrary binary bytes survive the copy', async t => {
  const root = await project(t);
  const source = path.join(root, 'openspec/changes/add-login');
  await fs.writeFile(path.join(source, '_INDEX.md'), '# OpenSpec index\n');
  await fs.writeFile(path.join(source, 'proposal.md'), '# Login\n\n[Source index](_INDEX.md)\n');
  const binary = Buffer.from([0xff, 0x80, 0x01]);
  await fs.writeFile(path.join(source, 'attachment.bin'), binary);
  const options = { change: 'add-login' };
  const preview = await planMigration(root, options);
  assert.equal(preview.canApply, true);
  assert.equal(new Set(preview.affected).size, preview.affected.length);
  await submitMigration(root, options, preview.revision);
  const feature = path.join(root, preview.items[0].feature);
  assert.match(await fs.readFile(path.join(feature, 'context/_INDEX.md'), 'utf8'), /_INDEX\.openspec\.md/);
  assert.match(await fs.readFile(path.join(feature, 'spec/PRD.md'), 'utf8'), /context\/_INDEX\.openspec\.md/);
  assert.equal(await fs.readFile(path.join(feature, 'context/_INDEX.openspec.md'), 'utf8'), '# OpenSpec index\n');
  assert.deepEqual(await fs.readFile(path.join(feature, 'context/attachment.bin')), binary);
  await fs.writeFile(path.join(source, '_INDEX.openspec.md'), '# Collision\n');
  const collided = await planMigration(root, options);
  assert.equal(collided.canApply, false);
  assert.ok(collided.findings.some(item => item.severity === 'block' && /迁移目标路径冲突/.test(item.message)));
});

test('whitelists apply per migration subcommand', async t => {
  const root = await project(t);
  for (const [sub, args, rejected] of [
    ['openspec', ['--active', '--port', '9999', '--scope', 'global'], 'port'],
    ['openspec', ['--active', '--scope', 'global'], 'scope'],
    ['recover', ['--change', 'add-login'], 'change'],
    ['recover', ['--all'], 'all'],
  ]) {
    const result = await run(root, ['migrate', sub, '--dry-run', ...args]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, new RegExp('--' + rejected));
  }
  const missing = await run(root, ['migrate', 'openspec', '--changes']);
  assert.equal(missing.code, 1);
  assert.match(missing.stderr, /Missing value for --changes/);
  assert.equal(await fs.readdir(path.join(root, 'mai-specs')).catch(error => error.code), 'ENOENT');
});

test('a symlink in the parent of a missing target remains a preview error', { skip: process.platform === 'win32' }, async t => {
  const root = await project(t);
  const source = path.join(root, 'openspec/changes/add-login');
  const options = { change: 'add-login' };
  const preview = await planMigration(root, options);
  await submitMigration(root, options, preview.revision);
  const target = path.join(root, preview.items[0].feature, 'context/attachments');
  await fs.symlink(path.join(root, 'absent'), target);
  await fs.mkdir(path.join(source, 'attachments'));
  await fs.writeFile(path.join(source, 'attachments/notes.md'), 'notes');
  await assert.rejects(planMigration(root, options), error => {
    assert.equal(error.exitCode, 2);
    assert.match(error.message, /不支持软链接路径：.*attachments.*Symlink path:.*attachments.*重新预览/);
    return true;
  });
});

test('Markdown alignment preserves fenced headings, titled Purpose and scenario conjunctions', () => {
  const proposal = '# Real title\n\n## Why\n\n~~~sh\n# Comment\n## Capabilities\n~~~\n';
  const design = '## Decisions\n\n~~~sh\n## Risks\n~~~\n\nDecision outside code.\n';
  const delta = '# Capability\n\n## Purpose\n\nRetain the capability purpose.\n\n## ADDED Requirements\n\n### Requirement: Run\n\nA user can run the job.\n\n#### Scenario: Runs\n\n- GIVEN a valid user\n- **AND** an active account\n- **WHEN** the user starts\n- AND confirms\n- **THEN** the job runs\n- **AND** the result is shown\n';
  const result = alignChange({
    id: 'job', featureName: '999-job', profile: 'standard', sourcePath: 'openspec/changes/job',
    files: Object.entries({ 'proposal.md': proposal, 'design.md': design, 'specs/job/spec.md': delta })
      .map(([relative, source]) => ({ relative, bytes: Buffer.from(source) })),
  });
  const outputs = new Map(result.outputs.map(output => [output.targetRel, output.bytes.toString('utf8')]));
  const prd = outputs.get('spec/PRD.md');
  assert.match(prd, /~~~sh\n# Comment\n## Capabilities\n~~~/);
  assert.match(prd, /Retain the capability purpose/);
  assert.match(prd, /Given\*\*：a valid user；并且 an active account/);
  assert.match(prd, /When\*\*：the user starts；并且 confirms/);
  assert.match(prd, /Then\*\*：the job runs；并且 the result is shown/);
  assert.match(outputs.get('design/TECH_DESIGN.md'), /~~~sh\n## Risks\n~~~\n\nDecision outside code/);
  assert.deepEqual(result.warnings, []);
});

test('cutover blocks an unscanned top-level change symlink', { skip: process.platform === 'win32' }, async t => {
  const root = await project(t);
  await fs.symlink(path.join(root, 'missing-change'), path.join(root, 'openspec/changes/unseen'));
  const preview = await planMigration(root, { all: true });
  assert.equal(preview.canApply, false);
  assert.deepEqual(preview.actions, []);
  assert.ok(preview.findings.some(item => item.path === 'openspec/changes/unseen' && item.severity === 'block'));
});

test('a mapping outside the Feature directory is rejected before generating updates', async t => {
  const root = await project(t);
  const options = { change: 'add-login' };
  const preview = await planMigration(root, options);
  await submitMigration(root, options, preview.revision);
  const stateFile = path.join(root, 'mai-specs/.mai-migration/state.json');
  const state = JSON.parse(await fs.readFile(stateFile, 'utf8'));
  state.imports.openspec['openspec/changes/add-login'].featurePath = 'elsewhere/' + path.basename(preview.items[0].feature);
  await fs.writeFile(stateFile, JSON.stringify(state, null, 2) + '\n');
  const rejected = await planMigration(root, options);
  assert.equal(rejected.canApply, false);
  assert.deepEqual(rejected.actions, []);
  assert.match(rejected.messages.join('\n'), /OpenSpec 映射无效/);
});

test('cutover edge polishes: permanent hint, deleted-all-imported block, archived conflict without phantom missing, and 64-char hyphen slug', async t => {
  // 1) Long change ID where character 64 is a hyphen still trims to a valid slug
  const longRoot = await project(t);
  const longId = `${'a'.repeat(63)}-tail`;
  await fs.mkdir(path.join(longRoot, 'openspec/changes', longId), { recursive: true });
  await fs.writeFile(path.join(longRoot, 'openspec/changes', longId, '.openspec.yaml'), 'schema: spec-driven\n');
  await fs.writeFile(path.join(longRoot, 'openspec/changes', longId, 'proposal.md'), '# Long ID\n');
  const longPlan = await planMigration(longRoot, { change: longId });
  assert.equal(longPlan.canApply, true, longPlan.messages.join('\n'));
  assert.equal(longPlan.items[0].feature, `mai-specs/999-${'a'.repeat(63)}`);

  // 2) Permanent authority block does not append 后重新预览
  const permRoot = await project(t);
  const cut = await planMigration(permRoot, { all: true });
  await submitMigration(permRoot, { all: true }, cut.revision);
  const after = await planMigration(permRoot, { change: 'add-login' });
  assert.equal(after.canApply, false);
  assert.match(after.messages.join('\n'), /后续变更直接在 MAI 工作区维护。$/);
  assert.doesNotMatch(after.messages.join('\n'), /维护后重新预览/);

  // 3) Deleting the only imported change so changes/ is empty still blocks cutover
  const emptyRoot = await project(t);
  await fs.rm(path.join(emptyRoot, 'openspec/changes/add-search'), { recursive: true });
  await fs.rm(path.join(emptyRoot, 'openspec/changes/archive'), { recursive: true });
  const first = await planMigration(emptyRoot, { change: 'add-login' });
  await submitMigration(emptyRoot, { change: 'add-login' }, first.revision);
  await fs.rm(path.join(emptyRoot, 'openspec/changes/add-login'), { recursive: true });
  const missingCut = await planMigration(emptyRoot, { all: true });
  assert.equal(missingCut.canApply, false);
  assert.match(missingCut.messages.join('\n'), /不在活动目录或归档历史中/);

  // 4) Archived imported change with dual-side conflict does not emit phantom missing-from-archive block
  const conflictRoot = await project(t);
  const pre = await planMigration(conflictRoot, { change: 'add-login' });
  await submitMigration(conflictRoot, { change: 'add-login' }, pre.revision);
  const feature = pre.items[0].feature;
  await fs.writeFile(path.join(conflictRoot, feature, 'design/TECH_DESIGN.md'), '# Team edit\n');
  await fs.rename(path.join(conflictRoot, 'openspec/changes/add-login'), path.join(conflictRoot, 'openspec/changes/archive/2026-02-02-add-login'));
  await fs.writeFile(path.join(conflictRoot, 'openspec/changes/archive/2026-02-02-add-login/tasks.md'), '- [x] done\n- [x] next step\n');
  const dual = await planMigration(conflictRoot, { all: true });
  assert.equal(dual.canApply, false);
  assert.match(dual.messages.join('\n'), /源和目标都有独立修改/);
  assert.doesNotMatch(dual.messages.join('\n'), /不在活动目录或归档历史中/);
});

test('partial rollback persists rolled-back entries so recovery can resume after fixing an external edit', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  const submitted = await submitMigration(root, { change: 'add-login' }, preview.revision, { failAfter: 'before-cleanup' });
  assert.equal(submitted.cleanupPending, true);
  // Simulate a hard crash before commit.json was written.
  const pendingDir = path.join(root, 'mai-specs/.mai-migration/pending');
  await fs.rm(path.join(pendingDir, 'commit.json'));
  const ownerFile = path.join(root, 'mai-specs/.feature-init.lock/owner.json');
  const owner = JSON.parse(await fs.readFile(ownerFile, 'utf8'));
  owner.pid = 2147483647;
  await fs.writeFile(ownerFile, JSON.stringify(owner));

  const journalFile = path.join(pendingDir, 'journal.json');
  const journalBefore = JSON.parse(await fs.readFile(journalFile, 'utf8'));
  assert.ok(journalBefore.actions.length >= 2);
  const firstEntry = journalBefore.actions[0];
  const lastEntry = journalBefore.actions.at(-1);
  const firstFile = path.join(root, firstEntry.path);
  const originalPublished = await fs.readFile(firstFile);

  // Externally edit the first published file in-place (same inode, different sha256) so rollback fails after rolling back later entries.
  await fs.writeFile(firstFile, 'external-tamper\n');
  const rec1 = await planRecovery(root);
  assert.equal(rec1.canApply, true);
  await assert.rejects(submitRecovery(root, rec1.revision), error => {
    assert.equal(error.exitCode, 2);
    assert.match(error.message, /内容已变化/);
    return true;
  });

  // Later entry is rolled back and persisted in journal.json; recovery.json lock is released.
  const journalMid = JSON.parse(await fs.readFile(journalFile, 'utf8'));
  assert.equal(journalMid.actions.at(-1).phase, 'rolled-back');
  assert.equal(journalMid.actions[0].phase, 'published');
  assert.equal(await fs.lstat(path.join(root, lastEntry.path)).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/.feature-init.lock/recovery.json')).then(() => 'present', error => error.code), 'ENOENT');

  // Restore the first file to its published bytes and re-run recovery to close the loop.
  await fs.writeFile(firstFile, originalPublished);
  const rec2 = await planRecovery(root);
  assert.equal(rec2.canApply, true);
  const finished = await submitRecovery(root, rec2.revision);
  assert.equal(finished.applied, true);
  assert.equal(await fs.lstat(pendingDir).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(path.join(root, 'mai-specs/.feature-init.lock')).then(() => 'present', error => error.code), 'ENOENT');
  assert.equal(await fs.lstat(firstFile).then(() => 'present', error => error.code), 'ENOENT');
});

test('planMigration blocks both --all and --change when pending transaction exists before commit or before cleanup', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { all: true });
  const submitted = await submitMigration(root, { all: true }, preview.revision, { failAfter: 'before-cleanup' });
  assert.equal(submitted.cleanupPending, true);
  const ownerFile = path.join(root, 'mai-specs/.feature-init.lock/owner.json');
  const owner = JSON.parse(await fs.readFile(ownerFile, 'utf8'));
  owner.pid = 2147483647;
  await fs.writeFile(ownerFile, JSON.stringify(owner));

  // Committed but uncleaned pending/ blocks preview and instructs recover.
  for (const options of [{ all: true }, { change: 'add-login' }]) {
    const blocked = await planMigration(root, options);
    assert.equal(blocked.canApply, false);
    assert.deepEqual(blocked.actions, []);
    assert.match(blocked.messages.join('\n'), /mai migrate recover --dry-run/);
  }

  // Remove commit.json to simulate a before-commit crash after state.json (authority.owner = 'mai') was written.
  await fs.rm(path.join(root, 'mai-specs/.mai-migration/pending/commit.json'));
  const allPreview = await planMigration(root, { all: true });
  assert.equal(allPreview.canApply, false);
  assert.equal(allPreview.authority, 'openspec');
  assert.deepEqual(allPreview.actions, []);
  assert.match(allPreview.messages.join('\n'), /mai migrate recover --dry-run/);

  const changePreview = await planMigration(root, { change: 'add-login' });
  assert.equal(changePreview.canApply, false);
  assert.equal(changePreview.authority, 'openspec');
  assert.match(changePreview.messages.join('\n'), /mai migrate recover --dry-run/);
  assert.doesNotMatch(changePreview.messages.join('\n'), /MAI 已接管现行规格/);

  const cliPreview = await run(root, ['migrate', 'openspec', '--all', '--dry-run']);
  assert.equal(cliPreview.code, 2);
});

test('assertWritableWorkspace refuses lockless cleanup of committed pending and handles missing owner accurately', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  const submitted = await submitMigration(root, { change: 'add-login' }, preview.revision, { failAfter: 'before-cleanup' });
  assert.equal(submitted.cleanupPending, true);
  const pendingDir = path.join(root, 'mai-specs/.mai-migration/pending');
  const ownerFile = path.join(root, 'mai-specs/.feature-init.lock/owner.json');
  const owner = JSON.parse(await fs.readFile(ownerFile, 'utf8'));
  owner.pid = 2147483647;
  await fs.writeFile(ownerFile, JSON.stringify(owner));

  // Attempting a new transaction must NOT silently delete pending/ or owner.json.
  const dummyPlan = { ...preview, canApply: true, actions: [{ path: 'mai-specs/dummy.md', role: 'content', before: null, after: Buffer.from('x') }] };
  await assert.rejects(submitTransaction(root, dummyPlan, preview.revision, { replan: async () => dummyPlan }), error => {
    assert.equal(error.exitCode, 2);
    assert.match(error.message, /mai migrate recover --dry-run/);
    return true;
  });
  assert.ok(await fs.lstat(pendingDir));
  assert.ok(await fs.lstat(ownerFile));

  // Missing owner.json with committed pending/ should not claim the original process is still running.
  await fs.rm(ownerFile);
  await assert.rejects(submitTransaction(root, dummyPlan, preview.revision, { replan: async () => dummyPlan }), error => {
    assert.equal(error.exitCode, 2);
    assert.match(error.message, /mai migrate recover --dry-run/);
    assert.doesNotMatch(error.message, /原操作仍在进行/);
    return true;
  });
});

test('recovery handles corrupted journal.json and missing lock directory with exit code 2', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision, { failAfter: 'before-cleanup' });
  const pendingDir = path.join(root, 'mai-specs/.mai-migration/pending');
  const lockDir = path.join(root, 'mai-specs/.feature-init.lock');
  const ownerFile = path.join(lockDir, 'owner.json');
  const owner = JSON.parse(await fs.readFile(ownerFile, 'utf8'));
  owner.pid = 2147483647;
  await fs.writeFile(ownerFile, JSON.stringify(owner));

  const journalFile = path.join(pendingDir, 'journal.json');
  const validJournal = await fs.readFile(journalFile, 'utf8');
  await fs.writeFile(journalFile, '{truncated');
  await assert.rejects(planRecovery(root), error => {
    assert.equal(error.exitCode, 2);
    assert.match(error.message, /恢复日志不可读/);
    return true;
  });

  await fs.writeFile(journalFile, validJournal);
  const rec = await planRecovery(root);
  await fs.rm(lockDir, { recursive: true, force: true });
  await assert.rejects(submitRecovery(root, rec.revision), error => {
    assert.equal(error.exitCode, 2);
    assert.match(error.message, /工作区锁目录缺失/);
    return true;
  });
});

test('rewriteDestination encodes spaces in relative links and CRLF BRIEF updates without duplicating current task', async t => {
  const root = await project(t);
  const source = path.join(root, 'openspec/changes/add-login');
  await fs.writeFile(path.join(source, 'my notes.md'), '# Notes\n');
  await fs.writeFile(path.join(source, 'proposal.md'), '# Add login\n\n[Notes](my%20notes.md)\n');
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const feature = preview.items[0].feature;
  const prd = await fs.readFile(path.join(root, feature, 'spec/PRD.md'), 'utf8');
  assert.match(prd, /\[Notes\]\(\.\.\/context\/my%20notes\.md\)/);

  // Convert BRIEF.md to CRLF, update tasks.md, then archive and cutover.
  const briefPath = path.join(root, feature, 'BRIEF.md');
  const briefCrLf = (await fs.readFile(briefPath, 'utf8')).replace(/\r?\n/g, '\r\n');
  await fs.writeFile(briefPath, briefCrLf);
  await fs.writeFile(path.join(source, 'tasks.md'), '- [x] done\n- [x] next step\n- [ ] third step\n');
  const updated = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, updated.revision);
  const afterRefresh = await fs.readFile(briefPath, 'utf8');
  assert.equal(afterRefresh.split('## 当前任务').length - 1, 1);
  assert.match(afterRefresh, /下一项可执行任务：third step/);

  await fs.rename(source, path.join(root, 'openspec/changes/archive/2026-02-02-add-login'));
  const cutover = await planMigration(root, { all: true });
  await submitMigration(root, { all: true }, cutover.revision);
  const afterDone = await fs.readFile(briefPath, 'utf8');
  assert.equal(afterDone.split('## 当前任务').length - 1, 1);
  assert.match(afterDone, /\| Phase \| done \|/);
  assert.match(afterDone, /ROADMAP 记在已完成/);
});

test('P0-1: submitTransaction preserves pre-existing pending directory when replan fails or mkdir collides', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  const pendingDir = path.join(root, 'mai-specs/.mai-migration/pending');
  const sentinel = path.join(pendingDir, 'journal.json');

  // Case 1: pending/ appears before replan throws — must not be deleted.
  await assert.rejects(submitTransaction(root, preview, preview.revision, {
    replan: async () => {
      await fs.mkdir(pendingDir, { recursive: true });
      await fs.writeFile(sentinel, '{"sentinel":true}');
      throw Object.assign(Error('replan failed'), { exitCode: 2 });
    },
  }), /replan failed/);
  assert.equal(await fs.readFile(sentinel, 'utf8'), '{"sentinel":true}');

  // Clean up sentinel and test Case 2: pending/ appears right before exclusive mkdir.
  await fs.rm(pendingDir, { recursive: true, force: true });
  await assert.rejects(submitTransaction(root, preview, preview.revision, {
    replan: async () => {
      await fs.mkdir(pendingDir, { recursive: true });
      await fs.writeFile(sentinel, '{"sentinel":"eexist"}');
      return preview;
    },
  }), error => error.exitCode === 2 && /未完成的迁移/.test(error.message));
  assert.equal(await fs.readFile(sentinel, 'utf8'), '{"sentinel":"eexist"}');
});

test('P1-9: rollback cleans up directories created by ensureParents when publish fails before writeJournal', async t => {
  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  const featureDir = path.join(root, preview.items[0].feature);
  const pendingDir = path.join(root, 'mai-specs/.mai-migration/pending');

  // Case 1: ensureParents creates mai-specs/999-add-login and its subdir, then fs.open(staging, 'wx') fails with EEXIST.
  await assert.rejects(submitMigration(root, { change: 'add-login' }, preview.revision, {
    afterStart: async entry => {
      await fs.writeFile(path.join(pendingDir, `${entry.index}.staging`), 'collision');
    },
  }), error => error.code === 'EEXIST');
  assert.equal(await fs.lstat(featureDir).catch(e => e.code), 'ENOENT');

  // Case 2: ensureParents fails partway through nested dirs — created parent dirs are still persisted and rolled back.
  await fs.mkdir(path.join(root, 'openspec/changes/add-login/sub/deep'), { recursive: true });
  await fs.writeFile(path.join(root, 'openspec/changes/add-login/sub/deep/note.md'), '# Note\n');
  const preview2 = await planMigration(root, { change: 'add-login' });
  const featureDir2 = path.join(root, preview2.items[0].feature);
  await assert.rejects(submitMigration(root, { change: 'add-login' }, preview2.revision, {
    afterStart: async entry => {
      if (entry.path.endsWith('/context/sub/deep/note.md')) {
        const subDir = path.join(featureDir2, 'context/sub');
        await fs.mkdir(subDir, { recursive: true });
        await fs.writeFile(path.join(subDir, 'deep'), 'not-a-dir');
      }
    },
  }), error => error.exitCode === 2 && /父路径不是普通目录/.test(error.message));
  assert.equal(await fs.lstat(path.join(featureDir2, 'spec')).catch(e => e.code), 'ENOENT');
  assert.equal(await fs.lstat(path.join(featureDir2, 'design')).catch(e => e.code), 'ENOENT');
});

test('P1-10: inline code backticks are skipped by markdown link detection and rewriting', async t => {
  const root = await project(t);
  const source = path.join(root, 'openspec/changes/add-login');
  await fs.writeFile(path.join(source, 'proposal.md'), [
    '# Add login',
    '',
    'Example ``[double](../../missing-double.md)`` and `[single](../../missing-single.md)` stay untouched.',
    'Real link: [Auth Spec](../../specs/auth/spec.md).',
    '',
  ].join('\n'));
  const preview = await planMigration(root, { change: 'add-login' });
  const linkFindings = preview.findings.filter(item => item.code === 'link');
  assert.equal(linkFindings.length, 1);
  assert.match(linkFindings[0].message, /specs\/auth\/spec\.md/);
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const prd = await fs.readFile(path.join(root, preview.items[0].feature, 'spec/PRD.md'), 'utf8');
  assert.match(prd, /``\[double\]\(\.\.\/\.\.\/missing-double\.md\)``/);
  assert.match(prd, /`\[single\]\(\.\.\/\.\.\/missing-single\.md\)`/);
  assert.match(prd, /\[Auth Spec\]\(\.\.\/\.\.\/\.\.\/openspec\/specs\/auth\/spec\.md\)/);
});

test('P1-11: batch dry-run converts alignChange path conflicts into block findings with full JSON output', async t => {
  const root = await project(t);
  const source = path.join(root, 'openspec/changes/add-login');
  await fs.writeFile(path.join(source, '_INDEX.md'), '# Index\n');
  await fs.writeFile(path.join(source, '_INDEX.openspec.md'), '# Collision\n');
  const result = await run(root, ['migrate', 'openspec', '--all', '--dry-run']);
  assert.equal(result.code, 2);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.canApply, false);
  assert.ok(parsed.findings.some(item => item.severity === 'block' && item.id === 'add-login' && /迁移目标路径冲突/.test(item.message)));
  assert.ok(parsed.items.some(item => item.id === 'add-search' && item.decision === 'create'));
});

test('P1-12: change without proposal.md but with delta specs links PRD in TECH_DESIGN.md', async t => {
  const root = await project(t);
  await fs.rm(path.join(root, 'openspec/changes/add-login/proposal.md'));
  const preview = await planMigration(root, { change: 'add-login' });
  assert.equal(preview.canApply, true);
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const design = await fs.readFile(path.join(root, preview.items[0].feature, 'design/TECH_DESIGN.md'), 'utf8');
  assert.match(design, /有效需求来源：\[PRD\]\(\.\.\/spec\/PRD\.md\)/);
  assert.match(design, /行为与验收以 \[PRD\]\(\.\.\/spec\/PRD\.md\) 为准/);
});

test('P1-13: metadata parser accepts UTF-8 BOM, 4-space indent, 0-indent sequences and rejects malformed single quotes', () => {
  const withBomAnd4Space = Buffer.from('\uFEFFschema: spec-driven\ngoal: \'it\'\'s fine\'\naffected_areas:\n    - auth\n    - billing\ninitiative:\n    store: core\n    id: auth-v2\n');
  assert.equal(inspectMetadata(withBomAnd4Space).supported, true);

  const zeroIndentSeq = Buffer.from('schema: spec-driven\naffected_areas:\n- auth\n- billing\n');
  assert.equal(inspectMetadata(zeroIndentSeq).supported, true);

  const badSingleQuote = Buffer.from("schema: spec-driven\ngoal: 'foo' 'bar'\n");
  assert.equal(inspectMetadata(badSingleQuote).supported, false);

  const mixedIndent = Buffer.from('schema: spec-driven\naffected_areas:\n  - auth\n    - billing\n');
  assert.equal(inspectMetadata(mixedIndent).supported, false);
});

test('P1-14: CLI --changes rejects trailing extra positionals instead of swallowing them', async t => {
  const root = await project(t);
  const extraAfterCsv = await run(root, ['migrate', 'openspec', '--changes', 'add-login,add-search', 'extra', '--dry-run']);
  assert.equal(extraAfterCsv.code, 1);
  assert.match(extraAfterCsv.stderr, /迁移命令只接受一个来源/);

  const extraAfterFlag = await run(root, ['migrate', 'openspec', '--changes', 'add-login', '--dry-run', 'extra']);
  assert.equal(extraAfterFlag.code, 1);
  assert.match(extraAfterFlag.stderr, /迁移命令只接受一个来源/);

  const spaced = await run(root, ['migrate', 'openspec', '--changes', 'add-login', 'add-search', '--dry-run']);
  assert.equal(spaced.code, 0);
  const parsed = JSON.parse(spaced.stdout);
  assert.deepEqual(parsed.selection, ['add-login', 'add-search']);
});

test('P1-15: moveRoadmapRow preserves CRLF and trailing newline; markDone avoids duplicate current task without blank line', async t => {
  const crlfRoadmap = [
    '# ROADMAP',
    '',
    '## 规划中',
    '',
    '| 需求 | 标题 | 规格 | 优先级 | 说明 |',
    '|---|---|---|---|---|',
    '| 999 | [Add login](999-add-login/BRIEF.md) | standard | P1 | 导入 |',
    '',
  ].join('\r\n');
  const moved = moveRoadmapRow(crlfRoadmap, '999', '已完成');
  assert.equal(moved.endsWith('\r\n'), true);
  assert.equal(/(^|[^\r])\n/.test(moved), false);
  assert.match(moved, /## 已完成\r\n\r\n\| 需求 \|/);

  const root = await project(t);
  const preview = await planMigration(root, { change: 'add-login' });
  await submitMigration(root, { change: 'add-login' }, preview.revision);
  const briefPath = path.join(root, preview.items[0].feature, 'BRIEF.md');
  const compactBrief = (await fs.readFile(briefPath, 'utf8')).replace('## 当前任务\n\n', '## 当前任务\n');
  await fs.writeFile(briefPath, compactBrief);
  await fs.rename(path.join(root, 'openspec/changes/add-login'), path.join(root, 'openspec/changes/archive/2026-02-02-add-login'));
  const cutover = await planMigration(root, { all: true });
  await submitMigration(root, { all: true }, cutover.revision);
  const afterDone = await fs.readFile(briefPath, 'utf8');
  assert.equal(afterDone.split('## 当前任务').length - 1, 1);
  assert.match(afterDone, /\| Phase \| done \|/);
});

test('P2-8, P2-9, P2-10: post-cutover early return, multiple H1 headings, subdir index/BRIEF preservation, and clean state schema', async t => {
  const root = await project(t);
  const source = path.join(root, 'openspec/changes/add-login');
  await fs.mkdir(path.join(source, 'notes'), { recursive: true });
  await fs.writeFile(path.join(source, 'notes/_INDEX.md'), '# Subdir index\n');
  await fs.writeFile(path.join(source, 'BRIEF.md'), '# Source brief\n');
  await fs.writeFile(path.join(source, 'proposal.md'), '# Add login\n\n## Why\n\nReason.\n\n# Appendix\n\nExtra detail.\n');

  const cutover = await planMigration(root, { all: true });
  assert.equal(cutover.canApply, true, cutover.messages.join('\n'));
  await submitMigration(root, { all: true }, cutover.revision);

  const feature = path.join(root, cutover.items.find(item => item.id === 'add-login').feature);
  assert.equal(await fs.readFile(path.join(feature, 'context/notes/_INDEX.md'), 'utf8'), '# Subdir index\n');
  assert.equal(await fs.readFile(path.join(feature, 'context/BRIEF.md'), 'utf8'), '# Source brief\n');
  const prd = await fs.readFile(path.join(feature, 'spec/PRD.md'), 'utf8');
  assert.match(prd, /Appendix/);
  assert.match(prd, /Extra detail\./);

  // P2-10: state.json omits dead archives and cutover.planRevision fields.
  const state = JSON.parse(await fs.readFile(path.join(root, 'mai-specs/.mai-migration/state.json'), 'utf8'));
  assert.equal(Object.hasOwn(state, 'archives'), false);
  assert.equal(Object.hasOwn(state.cutover, 'planRevision'), false);

  // P2-8: post-cutover --change returns immediately with only the single authority block finding.
  const afterCutover = await planMigration(root, { change: 'add-login' });
  assert.equal(afterCutover.canApply, false);
  assert.equal(afterCutover.findings.length, 1);
  assert.match(afterCutover.findings[0].message, /MAI 已接管现行规格/);
});
