// Parses OpenSpec delta headings so migration can place requirements into the MAI PRD.
const OPS = ['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED'];

function requirementKey(name) {
  return name.normalize('NFC').trim();
}
function requirementFold(name) {
  return requirementKey(name).replace(/\s+/g, ' ').toLowerCase();
}

export function maskMarkdownLines(lines) {
  const mask = Array(lines.length).fill('');
  let fence = null, comment = false;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (fence) {
      mask[index] = 'code';
      const closing = line.match(/^ {0,3}(`+|~+)[ \t]*$/);
      if (closing && closing[1][0] === fence[0] && closing[1].length >= fence.length) fence = null;
      continue;
    }
    if (!comment && /^ {0,3}(`{3,}|~{3,})/.test(line)) {
      fence = line.match(/^ {0,3}(`{3,}|~{3,})/)[1];
      mask[index] = 'code';
      continue;
    }
    let cursor = 0, hidden = comment;
    while (cursor < line.length) {
      const marker = line.indexOf(hidden ? '-->' : '<!--', cursor);
      if (marker < 0) break;
      hidden = !hidden;
      cursor = marker + (hidden ? 4 : 3);
    }
    if (comment || hidden) mask[index] = 'comment';
    comment = hidden;
  }
  return mask;
}

export function splitInlineCode(line) {
  const segments = [];
  let proseStart = 0;
  let i = 0;
  while (i < line.length) {
    if (line[i] === '\\' && line[i + 1] === '`') { i += 2; continue; }
    if (line[i] !== '`') { i++; continue; }
    let ticks = 0;
    while (i + ticks < line.length && line[i + ticks] === '`') ticks++;
    let close = -1;
    let j = i + ticks;
    while (j < line.length) {
      if (line[j] !== '`') { j++; continue; }
      let count = 0;
      while (j + count < line.length && line[j + count] === '`') count++;
      if (count === ticks) { close = j; break; }
      j += count;
    }
    if (close < 0) { i += ticks; continue; }
    if (i > proseStart) segments.push({ code: false, text: line.slice(proseStart, i) });
    segments.push({ code: true, text: line.slice(i, close + ticks) });
    i = close + ticks;
    proseStart = i;
  }
  if (proseStart < line.length) segments.push({ code: false, text: line.slice(proseStart) });
  return segments;
}

function splitLines(text) {
  return text.split(/\r\n|\r|\n/);
}

function visibleHeading(line) {
  const section = line.match(/^ {0,3}##\s+(.+?)\s*$/);
  if (section) return { level: 2, title: section[1] };
  const requirement = line.match(/^ {0,3}### Requirement:\s*(.+?)\s*$/);
  if (requirement) return { level: 3, title: requirement[1] };
  return null;
}

export function parseDelta(text, capability = 'spec') {
  const lines = splitLines(text);
  const mask = maskMarkdownLines(lines);
  const sections = { ADDED: [], MODIFIED: [], REMOVED: [], RENAMED: [] };
  const findings = [];
  let section = null, block = null;
  const finish = () => {
    if (!block || !section) return;
    if (section === 'REMOVED') sections.REMOVED.push(block.name);
    else if (section === 'RENAMED') sections.RENAMED.push(block);
    else sections[section].push(block);
    block = null;
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (mask[index]) continue;
    const heading = visibleHeading(line);
    if (heading?.level === 2) {
      finish();
      const operation = heading.title.match(/^(ADDED|MODIFIED|REMOVED|RENAMED) Requirements$/);
      if (!operation) {
        if (/Requirements$/.test(heading.title)) findings.push({ message: `${capability} 含未支持的差量标题：${heading.title}` });
        section = null;
        continue;
      }
      section = operation[1];
      continue;
    }
    if (heading?.level === 3) {
      finish();
      if (!section) {
        findings.push({ message: `${capability} 的需求「${heading.title}」不在差量章节中` });
        continue;
      }
      block = { name: heading.title, raw: line, renames: [] };
      continue;
    }
    if (!block) {
      const rename = line.match(/^\s*(?:[-*+]\s+)?(FROM|TO):\s*`?(.+?)`?\s*$/);
      if (rename && section === 'RENAMED') {
        const last = sections.RENAMED.at(-1);
        if (rename[1] === 'FROM') sections.RENAMED.push({ name: rename[2], raw: '', renames: [rename[2]], to: null });
        else if (last && last.to === null) last.to = rename[2];
        else findings.push({ message: `${capability} 的 RENAMED 条目 TO 没有紧随的 FROM` });
      }
      continue;
    }
    block.raw += `\n${line}`;
    const rename = line.match(/^\s*(?:[-*+]\s+)?(FROM|TO):\s*`?(.+?)`?\s*$/);
    if (rename && section === 'RENAMED') {
      if (rename[1] === 'FROM') block.renames.push(rename[2]);
      else block.to = rename[2];
    }
  }
  finish();
  for (const item of sections.RENAMED) {
    const from = item.renames?.[0] || item.name;
    if (!item.to || item.renames?.length > 1) findings.push({ message: `${capability} 的改名必须是紧邻的 FROM 与 TO：${from}` });
    item.from = requirementKey(from);
    item.to = item.to ? requirementKey(item.to) : '';
  }
  for (const operation of OPS) {
    const names = operation === 'RENAMED' ? sections.RENAMED.flatMap(item => [item.from, item.to]) : sections[operation].map(item => requirementKey(item.name || item));
    const seen = new Set();
    for (const name of names) {
      const fold = requirementFold(name);
      if (seen.has(fold)) findings.push({ message: `${capability} 的 ${operation} 存在重复或仅空白/大小写不同的需求：${name}` });
      seen.add(fold);
    }
  }
  const added = new Set(sections.ADDED.map(item => requirementKey(item.name)));
  const modified = new Set(sections.MODIFIED.map(item => requirementKey(item.name)));
  const removed = new Set(sections.REMOVED.map(requirementKey));
  for (const name of modified) {
    if (removed.has(name) || added.has(name)) findings.push({ message: `${capability} 的需求「${name}」同时出现在多个操作中` });
  }
  for (const name of added) if (removed.has(name)) findings.push({ message: `${capability} 的需求「${name}」同时新增和删除` });
  for (const item of sections.RENAMED) {
    if (removed.has(item.from)) findings.push({ message: `${capability} 不能同时改名并删除「${item.from}」` });
    if (modified.has(item.from)) findings.push({ message: `${capability} 改名后的修改必须使用新名称「${item.to}」` });
    if (added.has(item.to)) findings.push({ message: `${capability} 的新名称「${item.to}」与新增需求冲突` });
  }
  if (!sections.ADDED.length && !sections.MODIFIED.length && !sections.REMOVED.length && !sections.RENAMED.length) {
    findings.push({ message: `${capability} 没有可识别的 ADDED、MODIFIED、REMOVED 或 RENAMED 操作` });
  }
  return { ...sections, findings, purpose: purposeOf(lines, mask) };
}

function purposeOf(lines, mask) {
  let capture = false, body = [];
  for (let index = 0; index < lines.length; index++) {
    if (!mask[index] && /^ {0,3}##\s+Purpose\s*$/.test(lines[index])) { capture = true; continue; }
    if (capture && !mask[index] && /^ {0,3}##\s+/.test(lines[index])) break;
    if (capture) body.push(lines[index]);
  }
  return body.join('\n').trim();
}
