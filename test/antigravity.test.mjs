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
const selected = (tools = ['antigravity'], skills = ['my-review-code']) => ({ version: 1, tools, skills });
const hookFile = '.agents/hooks.json';
const text = (root, relative) => fs.readFile(path.join(root, relative), 'utf8');
const absent = file => assert.rejects(fs.lstat(file), { code: 'ENOENT' });

async function fixture(t) {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'mai-antigravity-')));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const project = path.join(root, 'antigravity 项目'), home = path.join(root, 'library'), toolHome = path.join(root, 'user');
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

test('Antigravity reuses .agents rules, skills and resolved project agents cleanly via alias agy', async t => {
  const { home, project } = await fixture(t);
  const { stdout } = await exec(process.execPath, [cli, 'init', '--home', home, '--project', project, '--tools', 'agy', '--skills', 'my-review-code,my-review-design', '--yes']);
  const result = JSON.parse(stdout);
  assert.equal(result.complete, true);
  assert.deepEqual(result.config.tools, ['antigravity']);
  assert.equal(await fs.readlink(path.join(project, 'AGENTS.md')), '.agents/rules/AGENTS.md');
  assert.equal(result.nextSteps[0].tool, 'antigravity');
  assert.match(result.nextSteps[0].message, /Antigravity/);
  for (const [role, skill] of [['code-review', 'my-review-code'], ['architecture-review', 'my-review-design']]) {
    const file = path.join(project, '.agents/agents', `${role}.md`);
    const body = await fs.readFile(file, 'utf8');
    assert.ok(!body.includes('{{SKILL:'), `Unresolved placeholder in ${role}`);
    assert.ok(body.includes(`[${skill}](../skills/${skill}/SKILL.md)`));
    assert.equal(
      await fs.realpath(path.resolve(path.dirname(file), `../skills/${skill}/SKILL.md`)),
      await fs.realpath(path.join(project, '.agents/skills', skill, 'SKILL.md')),
    );
  }
  await absent(path.join(project, '.agents/.generated/antigravity'));
  await absent(path.join(project, '.agents/hooks.json'));
  const agentDiscovery = result.discovery.find(entry => entry.tool === 'antigravity' && entry.type === 'agents' && entry.name === 'code-review');
  assert.equal(agentDiscovery.status, 'ready');
  assert.equal(agentDiscovery.path, '.agents/agents/code-review.md');
  assert.equal((await apply(home, project)).recovery, null);
  assert.equal((await doctor(home, project)).healthy, true);
});

test('legacy personal agent templates resolve relative skill links for Antigravity and other tools', async t => {
  const { home, project } = await fixture(t);
  await write(home, 'assets/agents/team-reviewer.md', '---\nname: "team-reviewer"\ndescription: "Legacy template role"\nskills: ["my-review-code"]\n---\n\n请执行 [my-review-code]({{SKILL:my-review-code}})。\n');
  const result = await apply(home, project, selected(['antigravity', 'codex']));
  assert.equal(result.complete, true);
  const canonical = await text(project, '.agents/agents/team-reviewer.md');
  assert.ok(!canonical.includes('{{SKILL:'));
  assert.ok(canonical.includes('[my-review-code](../skills/my-review-code/SKILL.md)'));
  const codex = await text(project, '.codex/agents/team-reviewer.toml');
  assert.ok(codex.includes('../../.agents/skills/my-review-code/SKILL.md'));
  assert.equal((await doctor(home, project)).healthy, true);
});

test('Antigravity patches .agents/hooks.json with named Stop group, honors payloads, and withdraws safely', async t => {
  const { root, home, project } = await fixture(t);
  await formatting(project);
  const userHooks = {
    'lint-checker': { PostToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: './scripts/lint.sh' }] }] },
    'team-stop': { Stop: [{ type: 'command', command: 'echo team-stop' }] },
  };
  await write(project, hookFile, json(userHooks));
  const preview = await plan(home, project, selected(['antigravity', 'codex']));
  assert.equal(preview.complete, true);
  const installed = await apply(home, project, selected(['antigravity', 'codex']), preview.revision);
  assert.equal(installed.complete, true);
  const doc = await readJSON(project, hookFile);
  assert.deepEqual(doc['lint-checker'], userHooks['lint-checker']);
  assert.deepEqual(doc['team-stop'], userHooks['team-stop']);
  assert.equal(doc['my-ai-infra-format'].Stop.length, 1);
  const handler = doc['my-ai-infra-format'].Stop[0];
  assert.equal(handler.type, 'command');
  assert.equal(handler.timeout, 30);
  assert.ok(handler.command.endsWith(' --my-ai-infra-format'));

  // Respect user's enabled: false toggle on our named hook group.
  doc['my-ai-infra-format'].enabled = false;
  await write(project, hookFile, json(doc));
  const synced = await apply(home, project);
  assert.equal(synced.complete, true);
  assert.equal((await readJSON(project, hookFile))['my-ai-infra-format'].enabled, false);

  // Antigravity Stop payloads: skip non-normal/continuation/non-idle turns, run on normal completion.
  for (const skipEvent of [
    { hookEventName: 'Stop', executionNum: 0, terminationReason: 'USER_CANCELED', error: '', fullyIdle: true, continuationActive: false },
    { hookEventName: 'Stop', executionNum: 0, terminationReason: 'MAX_INVOCATIONS', error: '', fullyIdle: true, continuationActive: false },
    { hookEventName: 'Stop', executionNum: 0, terminationReason: 'NO_TOOL_CALL', error: 'runtime err', fullyIdle: true, continuationActive: false },
    { hookEventName: 'Stop', executionNum: 0, terminationReason: 'NO_TOOL_CALL', error: '', fullyIdle: false, continuationActive: false },
    { hookEventName: 'Stop', executionNum: 1, terminationReason: 'NO_TOOL_CALL', error: '', fullyIdle: true, continuationActive: true },
  ]) {
    const skipped = await runHook(handler.command, root, skipEvent);
    assert.deepEqual(skipped, { code: 0, stdout: '{}\n', stderr: '' });
    await absent(path.join(project, 'formatted.txt'));
  }
  const normal = await runHook(handler.command, root, {
    hookEventName: 'Stop',
    executionNum: 0,
    terminationReason: 'NO_TOOL_CALL',
    error: '',
    fullyIdle: true,
    continuationActive: false,
    cwd: '/untrusted',
  });
  assert.deepEqual(normal, { code: 0, stdout: '{}\n', stderr: '' });
  assert.equal(await text(project, 'formatted.txt'), project);

  // Deselecting Antigravity withdraws only our Stop entry and keeps .agents/ and user hooks intact.
  const withdrawn = await apply(home, project, selected(['codex']));
  assert.equal(withdrawn.complete, true);
  const after = await readJSON(project, hookFile);
  assert.deepEqual(after['lint-checker'], userHooks['lint-checker']);
  assert.deepEqual(after['team-stop'], userHooks['team-stop']);
  assert.equal(after['my-ai-infra-format']?.Stop, undefined);
  assert.ok((await fs.lstat(path.join(project, '.agents/skills/my-review-code/SKILL.md'))).isFile());
  assert.ok((await fs.lstat(path.join(project, '.agents/agents/code-review.md'))).isFile());
  assert.equal((await doctor(home, project)).healthy, true);
});

test('malformed, modified, or symlinked .agents/hooks.json stays intact even under replace', async t => {
  const { root, home, project } = await fixture(t);
  await formatting(project);
  for (const broken of ['{ // comment\n}\n', '{"my-ai-infra-format": null}\n', '{"my-ai-infra-format":{"Stop":"bad"}}\n', '{"my-ai-infra-format":{"enabled":"yes"}}\n']) {
    await write(project, hookFile, broken);
    const result = await apply(home, project, selected(['antigravity']), undefined, { conflict: 'replace' });
    assert.equal(result.complete, false);
    assert.equal(await text(project, hookFile), broken);
    assert.equal(result.discovery.find(entry => entry.tool === 'antigravity' && entry.name === 'my-format').status, 'needs-sync');
  }
  await fs.unlink(path.join(project, hookFile));
  const outside = path.join(root, 'outside-hooks.json');
  await fs.writeFile(outside, '{"keep":true}\n');
  await fs.mkdir(path.join(project, '.agents'), { recursive: true });
  await fs.symlink(outside, path.join(project, hookFile));
  const linked = await apply(home, project, selected(['antigravity']), undefined, { conflict: 'replace' });
  assert.equal(linked.complete, false);
  assert.equal(await fs.readlink(path.join(project, hookFile)), outside);
  assert.equal(await fs.readFile(outside, 'utf8'), '{"keep":true}\n');
});

test('global setup for Antigravity reuses ~/.agents/skills once without touching ~/.gemini or hooks', async t => {
  const { home, toolHome } = await fixture(t);
  const result = await setup(home, ['antigravity'], toolHome, ['my-review-code']);
  assert.ok((await fs.lstat(path.join(toolHome, '.agents/skills/my-ai-infra/SKILL.md'))).isFile());
  assert.ok((await fs.lstat(path.join(toolHome, '.agents/skills/my-review-code/SKILL.md'))).isFile());
  assert.match(result.capabilities[0].description, /~\/\.agents\/skills/);
  await absent(path.join(toolHome, '.gemini'));
  await absent(path.join(toolHome, '.agents/hooks.json'));
  const stateBefore = await text(home, 'global-state.json');
  await setup(home, ['antigravity'], toolHome, ['my-review-code']);
  assert.equal(await text(home, 'global-state.json'), stateBefore);
});

test('Antigravity extension boundary rejects shared .agents config and reserved directories', () => {
  const manifest = target => json({ name: 'demo', description: '示例', entry: 'config.json', targets: { antigravity: target } });
  for (const forbidden of [
    '.agents/hooks.json',
    '.agents/mcp_config.json',
    '.agents/skills.json',
    '.agents/skills/demo/SKILL.md',
    '.agents/agents/demo.md',
    '.agents/rules/demo.md',
    '.agents/.generated/demo.md',
  ]) assert.throws(() => parseExtension(manifest(forbidden), 'mcp', 'demo'), /Invalid asset target/);
  assert.ok(parseExtension(manifest('.agents/mcp/demo/config.json'), 'mcp', 'demo'));
});
