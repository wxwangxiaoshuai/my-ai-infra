import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { apply, plan, doctor } from '../src/project.mjs';
import { setup } from '../src/store.mjs';
import { parseExtension } from '../src/assets.mjs';
import { write, readJSON, json } from '../src/fs.mjs';

const exec = promisify(execFile);
const cli = fileURLToPath(new URL('../bin/my-ai-infra.mjs', import.meta.url));
const selected = (tools = ['workbuddy'], skills = ['my-review-code']) => ({ version: 1, tools, skills });
const roots = ['.codebuddy', '.workbuddy'];
const generated = '.agents/.generated/workbuddy/agents/code-review.md';
const text = (root, relative) => fs.readFile(path.join(root, relative), 'utf8');
const absent = file => assert.rejects(fs.lstat(file), { code: 'ENOENT' });
const ownedHooks = doc => (doc.hooks?.Stop || []).flatMap(group => group.hooks).filter(item => item.command?.endsWith(' --my-ai-infra-format'));

async function fixture(t) {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mai-workbuddy-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const project = path.join(root, 'workbuddy 项目'), home = path.join(root, 'library'), toolHome = path.join(root, 'user');
  await fs.mkdir(project); await fs.mkdir(toolHome);
  return { root, project, home, toolHome };
}

async function formatting(project, body = "import fs from 'node:fs'; fs.writeFileSync('formatted.txt', process.cwd());\n") {
  await write(project, '.prettierrc.json', '{}\n');
  await write(project, 'scripts/format.mjs', body);
}

function runHook(command, cwd, event) {
  return new Promise((resolve, reject) => {
    const child = spawn('/bin/sh', ['-c', command], { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', reject);
    child.once('close', code => resolve({ code, stdout, stderr }));
    child.stdin.end(JSON.stringify(event));
  });
}

test('WorkBuddy aliases canonicalize to workbuddy and install dual .codebuddy and .workbuddy entries', async t => {
  const { root, home, project } = await fixture(t);
  const { stdout } = await exec(process.execPath, [cli, 'init', '--home', home, '--project', project, '--tools', 'codebuddy,codebuddy-code,workbuddy-code', '--skills', 'my-review-code,my-review-design', '--yes']);
  const result = JSON.parse(stdout);
  assert.equal(result.complete, true);
  assert.deepEqual(result.config.tools, ['workbuddy']);
  assert.equal(await fs.readlink(path.join(project, 'AGENTS.md')), '.agents/rules/AGENTS.md');
  await absent(path.join(project, 'CODEBUDDY.md'));
  await absent(path.join(project, 'WORKBUDDY.md'));
  assert.equal(result.nextSteps[0].tool, 'workbuddy');
  assert.match(result.nextSteps[0].message, /WorkBuddy/);

  for (const dir of roots) {
    for (const skill of ['my-review-code', 'my-review-design']) {
      const entry = path.join(project, dir, 'skills', skill);
      assert.ok((await fs.lstat(entry)).isSymbolicLink());
      assert.equal(await fs.realpath(entry), await fs.realpath(path.join(project, '.agents/skills', skill)));
      assert.ok((await fs.lstat(path.join(entry, 'SKILL.md'))).isFile());
    }
    for (const [role, skill] of [['code-review', 'my-review-code'], ['architecture-review', 'my-review-design']]) {
      const mirror = path.join(project, dir, 'agents', `${role}.md`);
      assert.ok((await fs.lstat(mirror)).isFile());
      const content = await fs.readFile(mirror, 'utf8');
      assert.equal(content, await text(project, `.agents/.generated/workbuddy/agents/${role}.md`));
      assert.match(content, /^model: inherit$/m);
      assert.ok(content.includes(`skills: ["${skill}"]`));
      assert.ok(!content.includes('{{SKILL:'));
      const dependency = path.resolve(path.dirname(mirror), `../../.agents/skills/${skill}/SKILL.md`);
      assert.equal(await fs.realpath(dependency), await fs.realpath(path.join(project, '.agents/skills', skill, 'SKILL.md')));
    }
    await absent(path.join(project, dir, 'settings.json'));
  }

  const skillDiscovery = result.discovery.find(entry => entry.tool === 'workbuddy' && entry.type === 'skills' && entry.name === 'my-review-code');
  assert.equal(skillDiscovery.status, 'ready');
  assert.deepEqual(skillDiscovery.paths, ['.codebuddy/skills/my-review-code', '.workbuddy/skills/my-review-code']);
  const agentDiscovery = result.discovery.find(entry => entry.tool === 'workbuddy' && entry.type === 'agents' && entry.name === 'code-review');
  assert.equal(agentDiscovery.status, 'ready');
  assert.deepEqual(agentDiscovery.paths, ['.codebuddy/agents/code-review.md', '.workbuddy/agents/code-review.md']);
  assert.match(agentDiscovery.invocation, /\/agents/);
  assert.ok(result.discovery.every(entry => entry.hostVerified === false));

  const gitignore = await text(project, '.gitignore');
  assert.ok(gitignore.includes('/.codebuddy/skills/my-review-code/'));
  assert.ok(gitignore.includes('/.workbuddy/skills/my-review-code/'));
  assert.equal((await apply(home, project)).recovery, null);
  assert.equal((await doctor(home, project)).healthy, true);

  // Relocated project keeps relative skill links and mirrors healthy.
  const relocated = path.join(root, 'moved workbuddy');
  await fs.rename(project, relocated);
  for (const dir of roots) {
    assert.equal(await fs.realpath(path.join(relocated, dir, 'skills/my-review-code')), await fs.realpath(path.join(relocated, '.agents/skills/my-review-code')));
  }
  assert.equal((await doctor(home, relocated)).healthy, true);
});

test('WorkBuddy merges Stop hooks in both .codebuddy and .workbuddy settings, honors payloads and withdraws cleanly', async t => {
  const { root, home, project } = await fixture(t);
  await formatting(project);
  for (const dir of roots) {
    await write(project, `${dir}/settings.json`, json({
      customSetting: dir,
      hooks: { Stop: [{ hooks: [{ type: 'command', command: `echo keep-${dir}` }] }] },
    }));
  }

  const preview = await plan(home, project, selected());
  assert.equal(preview.complete, true);
  const installed = await apply(home, project, selected(), preview.revision);
  assert.equal(installed.complete, true);
  const hookEntry = installed.discovery.find(entry => entry.tool === 'workbuddy' && entry.name === 'my-format');
  assert.equal(hookEntry.status, 'ready');
  assert.deepEqual(hookEntry.registration, ['.codebuddy/settings.json', '.workbuddy/settings.json']);

  for (const dir of roots) {
    const doc = await readJSON(project, `${dir}/settings.json`);
    assert.equal(doc.customSetting, dir);
    assert.equal(ownedHooks(doc).length, 1);
    assert.equal(doc.hooks.Stop.flatMap(g => g.hooks).filter(h => h.command === `echo keep-${dir}`).length, 1);
    const handler = ownedHooks(doc)[0];
    assert.equal(handler.timeout, 30);

    // WorkBuddy Stop payloads: skip plan mode & recursive stop_hook_active, run on normal completion.
    for (const skipEvent of [
      { hook_event_name: 'Stop', permission_mode: 'plan', stop_hook_active: false },
      { hook_event_name: 'Stop', permission_mode: 'default', stop_hook_active: true },
    ]) {
      const skipped = await runHook(handler.command, root, skipEvent);
      assert.deepEqual(skipped, { code: 0, stdout: '{}\n', stderr: '' });
      await absent(path.join(project, 'formatted.txt'));
    }
    const executed = await runHook(handler.command, root, { hook_event_name: 'Stop', permission_mode: 'default', stop_hook_active: false });
    assert.deepEqual(executed, { code: 0, stdout: '{}\n', stderr: '' });
    assert.equal(await text(project, 'formatted.txt'), project);
    await fs.unlink(path.join(project, 'formatted.txt'));
  }

  // Malformed secondary .workbuddy/settings.json alone blocks complete & marks discovery needs-sync.
  await write(project, '.workbuddy/settings.json', '{ invalid json');
  const broken = await apply(home, project, selected(), undefined, { conflict: 'merge' });
  assert.equal(broken.complete, false);
  assert.equal(await text(project, '.workbuddy/settings.json'), '{ invalid json');
  assert.equal(broken.discovery.find(entry => entry.tool === 'workbuddy' && entry.name === 'my-format').status, 'needs-sync');
  assert.equal((await doctor(home, project)).healthy, false);

  // Restore valid JSON and verify formatter removal withdraws from both settings files.
  await write(project, '.workbuddy/settings.json', json({ customSetting: '.workbuddy', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo keep-.workbuddy' }] }] } }));
  assert.equal((await apply(home, project, selected())).complete, true);
  await fs.unlink(path.join(project, '.prettierrc.json'));
  assert.equal((await apply(home, project, selected())).complete, true);
  for (const dir of roots) {
    const doc = await readJSON(project, `${dir}/settings.json`);
    assert.equal(doc.customSetting, dir);
    assert.equal(ownedHooks(doc).length, 0);
    assert.equal(doc.hooks.Stop.length, 1);
  }
});

test('WorkBuddy detects partial drift in .workbuddy, protects modified mirrors, and withdraws safely without touching user files', async t => {
  const { home, project } = await fixture(t);
  await formatting(project);
  await write(project, '.codebuddy/agents/mine.md', '# user codebuddy agent\n');
  await write(project, '.codebuddy/settings.local.json', '{"local":true}\n');
  await write(project, '.workbuddy/skills/mine/SKILL.md', '# user workbuddy skill\n');
  await write(project, '.workbuddy/workbuddy.db', 'local-data\n');
  await apply(home, project, selected(['workbuddy', 'codex']));
  assert.equal((await doctor(home, project)).healthy, true);

  // Deleting only .workbuddy skill entry makes doctor fail.
  await fs.unlink(path.join(project, '.workbuddy/skills/my-review-code'));
  const drift = await doctor(home, project);
  assert.equal(drift.healthy, false);
  assert.equal(drift.discovery.find(entry => entry.tool === 'workbuddy' && entry.type === 'skills' && entry.name === 'my-review-code').status, 'needs-sync');
  await apply(home, project);
  assert.equal((await doctor(home, project)).healthy, true);

  // Editing .workbuddy mirror keeps user edit under merge and flags needs-sync.
  await write(project, '.workbuddy/agents/code-review.md', '# customized mirror\n');
  const conflicted = await apply(home, project, undefined, undefined, { conflict: 'merge' });
  assert.equal(conflicted.complete, false);
  assert.equal(await text(project, '.workbuddy/agents/code-review.md'), '# customized mirror\n');
  assert.equal(conflicted.discovery.find(entry => entry.tool === 'workbuddy' && entry.type === 'agents').status, 'needs-sync');
  // Replace restores mirror cleanly.
  assert.equal((await apply(home, project, undefined, undefined, { conflict: 'replace' })).complete, true);
  assert.equal(await text(project, '.workbuddy/agents/code-review.md'), await text(project, generated));

  // Unselecting workbuddy withdraws only managed entries and preserves all user files in both roots.
  const withdrawn = await apply(home, project, selected(['codex']));
  assert.equal(withdrawn.complete, true);
  for (const dir of roots) {
    await absent(path.join(project, dir, 'skills/my-review-code'));
    await absent(path.join(project, dir, 'agents/code-review.md'));
    assert.equal(ownedHooks(await readJSON(project, `${dir}/settings.json`)).length, 0);
  }
  await absent(path.join(project, generated));
  await absent(path.join(project, '.codebuddy/hooks/my-format.mjs'));
  assert.equal(await text(project, '.codebuddy/agents/mine.md'), '# user codebuddy agent\n');
  assert.equal(await text(project, '.codebuddy/settings.local.json'), '{"local":true}\n');
  assert.equal(await text(project, '.workbuddy/skills/mine/SKILL.md'), '# user workbuddy skill\n');
  assert.equal(await text(project, '.workbuddy/workbuddy.db'), 'local-data\n');
  assert.equal((await doctor(home, project)).healthy, true);
});

test('WorkBuddy global setup installs both ~/.codebuddy and ~/.workbuddy homes and rejects divergent mirrors atomically', async t => {
  const { home, toolHome } = await fixture(t);
  const result = await setup(home, ['workbuddy'], toolHome, ['my-review-code']);
  assert.deepEqual(result.installed, ['workbuddy']);
  assert.match(result.capabilities[0].description, /~\/\.codebuddy 与 ~\/\.workbuddy/);
  for (const dir of roots) {
    for (const skill of ['my-ai-infra', 'my-review-code']) {
      const entry = path.join(toolHome, dir, 'skills', skill);
      assert.ok((await fs.lstat(entry)).isSymbolicLink());
      assert.equal(await fs.realpath(entry), path.join(toolHome, '.agents/skills', skill));
    }
    const mirror = path.join(toolHome, dir, 'agents/code-review.md');
    assert.ok((await fs.lstat(mirror)).isFile());
    assert.equal(await fs.readFile(mirror, 'utf8'), await text(toolHome, generated));
  }
  const before = await text(home, 'global-state.json');
  await setup(home, ['workbuddy'], toolHome, ['my-review-code']);
  assert.equal(await text(home, 'global-state.json'), before);

  await write(toolHome, '.workbuddy/agents/code-review.md', '# user global role\n');
  await assert.rejects(setup(home, ['workbuddy'], toolHome, ['my-review-code']), /Global Agent conflict/);
  assert.equal(await text(toolHome, '.workbuddy/agents/code-review.md'), '# user global role\n');
  assert.equal(await text(home, 'global-state.json'), before);
});

test('WorkBuddy extension boundary and existing skill symlink reuse work across both roots', async t => {
  const { home, project } = await fixture(t);
  const manifest = target => json({ name: 'demo', description: '示例', entry: 'config.json', targets: { workbuddy: target } });
  for (const invalid of ['.codebuddy/settings.json', '.workbuddy/settings.json', '.codebuddy/skills/demo/config.json', '.workbuddy/agents/demo/config.json', '.agents/hooks/demo/config.json']) {
    assert.throws(() => parseExtension(manifest(invalid), 'mcp', 'demo'), /Invalid asset target/);
  }
  assert.ok(parseExtension(manifest('.codebuddy/mcp/demo/config.json'), 'mcp', 'demo'));
  assert.ok(parseExtension(manifest('.workbuddy/mcp/demo/config.json'), 'mcp', 'demo'));

  // Reuse an existing .workbuddy/skills symlink pointing to .agents/skills.
  await fs.mkdir(path.join(project, '.agents/skills'), { recursive: true });
  await fs.mkdir(path.join(project, '.workbuddy'), { recursive: true });
  await fs.symlink('../.agents/skills', path.join(project, '.workbuddy/skills'));
  const result = await apply(home, project, selected());
  assert.equal(result.complete, true);
  assert.ok((await fs.lstat(path.join(project, '.workbuddy/skills'))).isSymbolicLink());
  assert.equal(await fs.realpath(path.join(project, '.workbuddy/skills/my-review-code')), await fs.realpath(path.join(project, '.agents/skills/my-review-code')));
  assert.equal((await doctor(home, project)).healthy, true);
});
