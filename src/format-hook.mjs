import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { hash, json } from './fs.mjs';

export const FORMAT_ASSET = 'my-format';
export const FORMAT_SOURCE = '.agents/hooks/my-format/run.mjs';
export const FORMAT_CONFIGS = {
  qoder: { path: '.qoder/settings.json', event: 'Stop', grouped: true, timeout: 30 },
  qodercn: { path: '.qoder/settings.json', event: 'Stop', grouped: true, timeout: 30 },
  workbuddy: { path: '.codebuddy/settings.json', extraPaths: ['.workbuddy/settings.json'], event: 'Stop', grouped: true, timeout: 30 },
  codex: { path: '.codex/hooks.json', event: 'Stop', grouped: true },
  claudecode: { path: '.claude/settings.json', event: 'Stop', grouped: true },
  cursor: { path: '.cursor/hooks.json', event: 'stop', version: 1 },
  copilot: { path: '.github/hooks/my-ai-infra-format.json', event: 'Stop', version: 1 },
  mcode: { path: '.minimax/hooks.json', event: 'Stop', grouped: true, timeout: 10 },
  antigravity: { path: '.agents/hooks.json', event: 'Stop', named: 'my-ai-infra-format' },
};
export const formatConfigPaths = spec => [spec.path, ...(spec.extraPaths || [])];
// MiniMax Code accepts a handler timeout of 1 to 10 seconds; other hosts allow 30.
const DEFAULT_TIMEOUT = 30;
const marker = ' --my-ai-infra-format';
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const quote = value => "'" + value.replaceAll("'", "'\"'\"'") + "'";
const owned = item => object(item) && typeof item.command === 'string' && item.command.endsWith(marker);

function handler(root, timeout = DEFAULT_TIMEOUT) {
  return { type: 'command', command: `node ${quote(path.join(root, FORMAT_SOURCE))}${marker}`, timeout };
}

export function validFormatState(relative, entry) {
  const spec = Object.values(FORMAT_CONFIGS).find(item => formatConfigPaths(item).includes(relative));
  if (!spec) return false;
  return entry?.kind === 'file' && object(entry.formatHook) && owned(entry.formatHook) && entry.formatHook.type === 'command' && entry.formatHook.timeout === (spec.timeout ?? DEFAULT_TIMEOUT);
}

// Shared host files are semantically patched. Their other settings and hooks
// remain user-owned even though normal backup/revision/rollback covers the file.
export async function formatHookActions(root, tools, enabled, previous, inspect) {
  const actions = [], nextFiles = {}, registrations = {};
  const recordRegistration = (tool, filePath) => {
    registrations[tool] = registrations[tool]
      ? [...(Array.isArray(registrations[tool]) ? registrations[tool] : [registrations[tool]]), filePath]
      : filePath;
  };
  const grouped = new Map();
  for (const [tool, rawSpec] of Object.entries(FORMAT_CONFIGS)) {
    const { extraPaths, ...baseSpec } = rawSpec;
    for (const filePath of formatConfigPaths(rawSpec)) {
      const spec = { ...baseSpec, path: filePath };
      const group = grouped.get(spec.path);
      if (group && !isDeepStrictEqual(group.spec, spec)) throw Error(`Conflicting Hook schemas: ${spec.path}`);
      if (group) group.tools.push(tool);
      else grouped.set(spec.path, { spec, tools: [tool] });
    }
  }
  for (const { spec, tools: members } of grouped.values()) {
    const selected = members.filter(tool => tools.includes(tool));
    const active = enabled && selected.length > 0, old = previous[spec.path];
    if (!active && !old?.formatHook) continue;
    const before = await inspect(spec.path), wanted = handler(root, spec.timeout);
    try {
      if (before !== null && before.kind !== 'file') throw Error('宿主 Hook 配置必须是普通 JSON 文件；保留原路径');
      let document;
      try { document = before ? JSON.parse(before.text) : {}; }
      catch { throw Error('当前配置含注释或无法解析，已保留原文件。请使用宿主设置注册格式化 Hook，或将配置整理为有效 JSON 后重新预览。'); }
      if (!object(document) || (!spec.named && document.hooks !== undefined && !object(document.hooks))) throw Error('宿主 Hook 配置结构无效');
      if (spec.version && document.version !== undefined && document.version !== spec.version) throw Error('宿主 Hook 配置版本不受支持');
      const updated = structuredClone(document);
      if (spec.named) {
        const container = Object.hasOwn(document, spec.named) ? document[spec.named] : {};
        if (!object(container) || (container.enabled !== undefined && typeof container.enabled !== 'boolean')) throw Error('宿主 Hook 配置结构无效');
        const groups = Object.hasOwn(container, spec.event) ? container[spec.event] : [];
        if (!Array.isArray(groups)) throw Error(`${spec.event} 必须为数组`);
        const existing = [];
        for (const item of groups) {
          if (!object(item)) throw Error(`${spec.event} Hook 条目结构无效`);
          if (owned(item)) existing.push(item);
        }
        if (existing.some(item => !isDeepStrictEqual(item, old?.formatHook || wanted))) throw Error('格式化 Hook 已被用户修改，请核对后同步');
        const kept = groups.filter(item => !owned(item));
        if (active) kept.push(wanted);
        if (kept.length) updated[spec.named] = { ...container, [spec.event]: kept };
        else if (Object.hasOwn(updated, spec.named)) {
          delete updated[spec.named][spec.event];
          if (!Object.keys(updated[spec.named]).length) delete updated[spec.named];
        }
      } else {
        const groups = Object.hasOwn(document.hooks || {}, spec.event) ? document.hooks[spec.event] : [];
        if (!Array.isArray(groups)) throw Error(`${spec.event} 必须为数组`);
        const existing = [];
        for (const group of groups) {
          if (!object(group) || spec.grouped && !Array.isArray(group.hooks)) throw Error(`${spec.event} Hook 条目结构无效`);
          if (spec.grouped && group.hooks.some(owned) && Object.keys(group).some(key => key !== 'hooks')) throw Error('格式化 Hook 的匹配条件已被用户修改，请核对后同步');
          for (const item of spec.grouped ? group.hooks : [group]) if (owned(item)) existing.push(item);
        }
        if (existing.some(item => !isDeepStrictEqual(item, old?.formatHook || wanted))) throw Error('格式化 Hook 已被用户修改，请核对后同步');
        const kept = [];
        for (const group of groups) {
          if (spec.grouped) {
            const hooks = group.hooks.filter(item => !owned(item));
            if (hooks.length || !group.hooks.some(owned)) kept.push({ ...group, hooks });
          } else if (!owned(group)) kept.push(group);
        }
        if (active) kept.push(spec.grouped ? { hooks: [wanted] } : wanted);
        if (kept.length) { updated.hooks ||= {}; updated.hooks[spec.event] = kept; }
        else if (updated.hooks) { delete updated.hooks[spec.event]; if (!Object.keys(updated.hooks).length) delete updated.hooks; }
        if (active && spec.version) updated.version = spec.version;
      }
      // Keep even empty user files; removal only withdraws this registration.
      const after = before === null && !active ? null : { kind: 'file', text: isDeepStrictEqual(document, updated) && before ? before.text : json(updated) };
      const action = { path: spec.path, before, after, action: after?.text === before?.text ? 'noop' : before === null ? 'create' : 'update', note: active ? '合并项目格式化 Hook，保留其他宿主设置' : '撤回项目格式化 Hook，保留其他宿主设置' };
      if (active) {
        action.requires = FORMAT_SOURCE;
        for (const tool of selected) recordRegistration(tool, spec.path);
        nextFiles[spec.path] = { kind: 'file', hash: hash(after.text), formatHook: wanted };
      }
      actions.push(action);
    } catch (error) {
      actions.push({ path: spec.path, action: 'conflict', before, after: before, unreadable: true, reason: `格式化 Hook 未注册：${error.message}` });
      if (active) for (const tool of selected) recordRegistration(tool, spec.path);
    }
  }
  return { actions, nextFiles, registrations };
}
