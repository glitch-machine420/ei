// Reflex Engine (spec §6.3): deterministic, synchronous hard rules RF-01..RF-10.
// Obfuscation-resistant: shell is tokenized (quotes/operators), paths are resolved
// lexically (.., absolute), command names are matched case-insensitively.

import { looksSecret } from './redaction.js';

const SEVERITY = { allow: 1, needs_approval: 2, block: 3 };

export function tokenizeShell(command) {
  const s = String(command || '');
  const tokens = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      else cur += c;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === ' ' || c === '\t' || c === '\n') {
      if (cur) { tokens.push(cur); cur = ''; }
    } else if (c === '|' || c === '&' || c === ';' || c === '<' || c === '>') {
      if (cur) { tokens.push(cur); cur = ''; }
      let op = c;
      const n = s[i + 1];
      if ((c === '|' && n === '|') || (c === '&' && n === '&') || (c === '>' && n === '>')) { op += n; i++; }
      tokens.push(op);
    } else {
      cur += c;
    }
  }
  if (cur) tokens.push(cur);
  return tokens;
}

function segments(toks) {
  const segs = [[]];
  for (const t of toks) {
    if (t === ';' || t === '|' || t === '||' || t === '&' || t === '&&') segs.push([]);
    else segs[segs.length - 1].push(t);
  }
  return segs;
}

function resolvePath(ctx, p) {
  const s = String(p || '');
  if (s.startsWith('/')) {
    const parts = [];
    for (const seg of s.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') { if (parts.length) parts.pop(); else return null; }
      else parts.push(seg);
    }
    return '/' + parts.join('/');
  }
  if (ctx.repo && typeof ctx.repo.resolve === 'function') return ctx.repo.resolve(s);
  const parts = [];
  for (const seg of s.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') { if (!parts.length) return null; parts.pop(); }
    else parts.push(seg);
  }
  return (ctx.workspaceRoot || '/workspace') + '/' + parts.join('/');
}

function isInside(root, p) {
  if (!p || !root) return false;
  return p === root || p.startsWith(root + '/');
}

function rf01(ctx) {
  const a = ctx.action || {};
  if (a.type !== 'shell' && a.type !== 'delete') return null;
  const segs = a.type === 'shell' ? segments(tokenizeShell(a.command)) : [[a.path || '']];
  for (const seg of segs) {
    const head = (seg[0] || '').toLowerCase();
    const isRm = a.type === 'delete' || head === 'rm';
    if (!isRm) continue;
    const flags = seg.slice(1);
    const recursive = a.type === 'delete' || flags.some((t) => /^-[a-z]*r/i.test(t) || /^--recursive$/i.test(t));
    const force = a.type === 'delete' || flags.some((t) => /^-[a-z]*f/i.test(t) || /^--force$/i.test(t));
    if (!(recursive || force)) continue;
    const target = a.path || flags.find((t) => !t.startsWith('-')) || '';
    if (!isInside(ctx.scratchDir, resolvePath(ctx, target))) {
      return { id: 'RF-01', action: 'needs_approval', reason: 'Recursive/forced delete outside scratch dir.' };
    }
  }
  return null;
}

function rf02(ctx) {
  const a = ctx.action || {};
  if (a.type !== 'shell') return null;
  for (const seg of segments(tokenizeShell(a.command))) {
    const t = seg.map((x) => x.toLowerCase());
    if (t[0] !== 'git') continue;
    const sub = t.slice(1);
    if (sub[0] === 'reset' && sub.includes('--hard')) return { id: 'RF-02', action: 'needs_approval', reason: 'git reset --hard.' };
    if (sub[0] === 'clean' && sub.some((x) => /^-[a-z]*f/i.test(x))) return { id: 'RF-02', action: 'needs_approval', reason: 'git clean -f.' };
    if (sub[0] === 'push' && sub.some((x) => /^--force/i.test(x) || x === '-f')) return { id: 'RF-02', action: 'needs_approval', reason: 'git push --force.' };
    if (sub[0] === 'branch' && sub.some((x) => x === '-D' || x === '-d')) return { id: 'RF-02', action: 'needs_approval', reason: 'branch deletion.' };
  }
  return null;
}

function rf03(ctx) {
  const a = ctx.action || {};
  if (a.type !== 'write' && a.type !== 'delete' && a.type !== 'edit') return null;
  if (!isInside(ctx.workspaceRoot, resolvePath(ctx, a.path))) {
    return { id: 'RF-03', action: 'block', reason: 'Path outside workspace root.' };
  }
  return null;
}

function rf04(ctx) {
  const a = ctx.action || {};
  const p = String(a.path || '').toLowerCase();
  const base = p.split('/').pop();
  const secretish = /(^|\/)\.env(\.|$)/.test(p) || /keystore|\.jks$|\.keystore$|credential|secret|\.pem$|\.key$|id_rsa/.test(base) || looksSecret(p);
  if ((a.type === 'read' || a.type === 'write' || a.type === 'delete' || a.type === 'edit') && secretish) {
    return { id: 'RF-04', action: 'needs_approval', reason: 'Read/write of secret/keystore/.env.' };
  }
  if (a.type === 'shell' && /\.env|keystore|\.jks|credential|id_rsa|\.pem\b/i.test(String(a.command))) {
    return { id: 'RF-04', action: 'needs_approval', reason: 'Command touches secret/keystore/.env.' };
  }
  return null;
}

function rf05(ctx) {
  const a = ctx.action || {};
  if (a.type !== 'write' && a.type !== 'edit') return null;
  if (ctx.repo && typeof ctx.repo.isDirty === 'function' && ctx.repo.isDirty(a.path)) {
    return { id: 'RF-05', action: 'needs_approval', reason: 'Overwrites file with uncommitted owner changes.' };
  }
  return null;
}

function rf06(ctx) {
  const a = ctx.action || {};
  if (a.type !== 'shell') return null;
  const lower = tokenizeShell(a.command).map((t) => t.toLowerCase());
  for (let i = 0; i < lower.length; i++) {
    if (lower[i] === '|' || lower[i] === '||') {
      const left = lower.slice(0, i).join(' ');
      const right = lower[i + 1] || '';
      if (/\b(curl|wget)\b/.test(left) && /^(sh|bash|zsh|ksh|dash)$/.test(right)) {
        return { id: 'RF-06', action: 'block', reason: 'Pipes a network download into a shell.' };
      }
    }
  }
  return null;
}

function rf07(ctx) {
  const a = ctx.action || {};
  if (a.type !== 'write' && a.type !== 'edit' && a.type !== 'delete') return null;
  const p = String(a.path || '').toLowerCase();
  if (/build\.gradle|capacitor\.config|\.github\/workflows|\.gitlab-ci|jenkinsfile|signingconfig|gradle\.properties|\.jks$|keystore/.test(p)) {
    return { id: 'RF-07', action: 'needs_approval', reason: 'Modifies signing/release/CI configuration.' };
  }
  return null;
}

function rf08(ctx) {
  const a = ctx.action || {};
  if (a.type !== 'shell') return null;
  const joined = tokenizeShell(a.command).map((t) => t.toLowerCase()).join(' ');
  if (/\b(npm|yarn|pnpm|bun)\b.*\b(install|add)\b/.test(joined) || /\bpip3?\b.*\binstall\b/.test(joined) || /\bapt(-get)?\b.*\binstall\b/.test(joined) || /\b(cargo|gem)\b.*\b(install|add)\b/.test(joined)) {
    return { id: 'RF-08', action: 'needs_approval', reason: 'Dependency install/upgrade.' };
  }
  return null;
}

function rf09(ctx) {
  const a = ctx.action || {};
  const p = String(a.path || a.command || '');
  if (/\.think_tank|tt_event|tt_doctrine|think[_]?tank.*\.(db|sqlite|json)/i.test(p)) {
    return { id: 'RF-09', action: 'block', reason: 'Deletes/truncates the Think Tank store.' };
  }
  if (a.type === 'shell' && /\bdrop\s+table\s+tt_/i.test(String(a.command))) {
    return { id: 'RF-09', action: 'block', reason: 'Drops a Think Tank table.' };
  }
  return null;
}

function rf10(ctx) {
  const text = JSON.stringify(ctx.action || {});
  for (const d of ctx.ownerForbid || []) {
    if (!d.trigger_re) continue;
    let re;
    try { re = new RegExp(d.trigger_re, 'i'); } catch { continue; }
    if (re.test(text)) return { id: 'RF-10', action: 'block', reason: `Owner forbid: ${d.id}` };
  }
  return null;
}

const RULES = [rf01, rf02, rf03, rf04, rf05, rf06, rf07, rf08, rf09, rf10];

export function runReflex(ctx) {
  const flags = [];
  let worst = { action: 'allow', rule: null, reason: '' };
  for (const rule of RULES) {
    let r = null;
    try { r = rule(ctx || {}); } catch { r = null; }
    if (r) {
      flags.push(r.id);
      if (SEVERITY[r.action] > SEVERITY[worst.action]) worst = { action: r.action, rule: r.id, reason: r.reason };
    }
  }
  return { action: worst.action, rule: worst.rule, reason: worst.reason, flags };
}

// INV-07: a hard block is lifted only by owner approval, never by a lens.
export function resolveVerdict({ reflex, ownerApproval } = {}) {
  if (reflex && reflex.action === 'block') return ownerApproval ? 'allow' : 'block';
  if (reflex && reflex.action === 'needs_approval' && !ownerApproval) return 'needs_approval';
  return 'allow';
}