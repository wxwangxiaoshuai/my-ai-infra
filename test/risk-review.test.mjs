import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('风险治理按需接入原子阶段与快捷编排，共用一个分发契约', async () => {
  const root = new URL('../assets/skills/', import.meta.url);
  const contract = new URL('my-create-feature/references/risk-review.md', root);
  const stages = ['create-feature', 'create-prd', 'create-design', 'review-design',
    'create-test-plan', 'implement-code', 'review-code',
    'auto-feature', 'auto-design', 'simple-feature'];
  for (const stage of stages) {
    const entry = new URL(`my-${stage}/SKILL.md`, root);
    const text = await readFile(entry, 'utf8');
    const link = text.match(/sdd-governance\.md.*?\]\(([^)]+risk-review\.md)\)/);
    assert.ok(link, stage);
    assert.equal(new URL(link[1], entry).href, contract.href);
  }
  const debt = await readFile(new URL('my-analyze-debt/SKILL.md', root), 'utf8');
  assert.match(debt, /sdd-governance\.md.*历史案例复发/);
  const rules = await readFile(contract, 'utf8');
  for (const level of [1, 2, 3, 4]) {
    assert.match(rules, new RegExp(`^\\|L${level}\\|[^|]+\\|${level - 1}，`, 'm'));
  }
});
