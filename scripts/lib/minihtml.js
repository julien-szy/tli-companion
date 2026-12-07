'use strict';
// Petit parseur HTML sans dépendance : assez pour lire une page statique bien formée
// (patch notes officiels). Arbre { tag, attrs, children, parent } ; nœuds texte { text }.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
// Balises qui se ferment toutes seules quand une sœur de même nom s'ouvre.
const AUTO_CLOSE = { li: ['li'], p: ['p'], option: ['option'], tr: ['tr'], td: ['td', 'th'], th: ['td', 'th'] };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rarr: '→', middot: '·', mdash: '—', ndash: '–', hellip: '…', times: '×' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    const v = ENT[e.toLowerCase()];
    return v == null ? m : v;
  });
}

function parseAttrs(s) {
  const attrs = {};
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(s))) attrs[m[1].toLowerCase()] = decode(m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : '');
  return attrs;
}

function parse(html) {
  const root = { tag: '#root', attrs: {}, children: [], parent: null };
  let cur = root;
  let i = 0;
  const n = html.length;
  const addText = t => { if (t) cur.children.push({ text: decode(t), parent: cur }); };
  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { addText(html.slice(i)); break; }
    const next = html[lt + 1];
    // « < » qui n'ouvre pas de balise (ex. « <随机一条传奇词缀> ») : c'est du texte.
    if (!(next === '/' || next === '!' || next === '?' || /[a-zA-Z]/.test(next || ''))) {
      addText(html.slice(i, lt + 1));
      i = lt + 1;
      continue;
    }
    addText(html.slice(i, lt));
    if (html.startsWith('<!--', lt)) {
      const e = html.indexOf('-->', lt + 4);
      i = e < 0 ? n : e + 3;
      continue;
    }
    if (next === '!' || next === '?') {
      const e = html.indexOf('>', lt);
      i = e < 0 ? n : e + 1;
      continue;
    }
    // Fin de balise : on cherche le « > » hors guillemets.
    let j = lt + 1, q = null;
    for (; j < n; j++) {
      const c = html[j];
      if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') break;
    }
    const inner = html.slice(lt + 1, j);
    i = j + 1;
    if (inner[0] === '/') {
      const tag = inner.slice(1).trim().toLowerCase();
      let k = cur;
      while (k && k.tag !== tag) k = k.parent;
      if (k && k.parent) cur = k.parent;
      continue;
    }
    const tm = /^([a-zA-Z][\w:-]*)([\s\S]*)$/.exec(inner);
    if (!tm) continue;
    const tag = tm[1].toLowerCase();
    let rest = tm[2];
    const selfClose = /\/\s*$/.test(rest);
    if (selfClose) rest = rest.replace(/\/\s*$/, '');
    const closes = AUTO_CLOSE[tag];
    if (closes && closes.includes(cur.tag)) cur = cur.parent;
    const el = { tag, attrs: parseAttrs(rest), children: [], parent: cur };
    cur.children.push(el);
    if (RAW.has(tag)) {
      const end = html.toLowerCase().indexOf('</' + tag, i);
      const stop = end < 0 ? n : end;
      el.raw = html.slice(i, stop);
      if (el.raw) el.children.push({ text: tag === 'title' || tag === 'textarea' ? decode(el.raw) : el.raw, parent: el });
      const gt = end < 0 ? n : html.indexOf('>', end);
      i = gt < 0 ? n : gt + 1;
      continue;
    }
    if (!VOID.has(tag) && !selfClose) cur = el;
  }
  return root;
}

const isEl = n => n && n.tag != null;
const classes = el => (el && el.attrs && el.attrs.class ? el.attrs.class.split(/\s+/) : []);
const hasClass = (el, c) => isEl(el) && classes(el).includes(c);

function walk(node, fn) {
  if (!node.children) return;
  for (const c of node.children) {
    if (!isEl(c)) continue;
    if (fn(c) === false) continue; // false = ne pas descendre
    walk(c, fn);
  }
}
function findAll(node, pred) {
  const out = [];
  walk(node, el => { if (pred(el)) out.push(el); });
  return out;
}
function find(node, pred) {
  let found = null;
  (function rec(n) {
    if (found || !n.children) return;
    for (const c of n.children) {
      if (found) return;
      if (!isEl(c)) continue;
      if (pred(c)) { found = c; return; }
      rec(c);
    }
  })(node);
  return found;
}
function closest(el, pred) {
  for (let k = el; k && k.tag !== '#root'; k = k.parent) if (pred(k)) return k;
  return null;
}
function text(node) {
  if (node.text != null) return node.tag === 'script' || node.tag === 'style' ? '' : node.text;
  if (node.tag === 'script' || node.tag === 'style') return '';
  if (node.tag === 'br') return '\n';
  return (node.children || []).map(text).join('');
}
const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const byClass = c => el => hasClass(el, c);
const byId = id => el => el.attrs && el.attrs.id === id;
const byTag = t => el => el.tag === t;

module.exports = { parse, decode, walk, find, findAll, closest, text, clean, hasClass, classes, byClass, byId, byTag, isEl };
