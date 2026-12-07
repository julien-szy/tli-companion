#!/usr/bin/env node
'use strict';
// Lit le patch note officiel d'une saison (torchlight.xd.com/ssNNpn) et liste ce qui change, pour mettre /data à
// jour le jour du patch. Ne modifie aucune donnée : écrit un JSON structuré et un rapport markdown (en français).
//
//   node scripts/patchnotes.js ss14                    un seul GET sur https://torchlight.xd.com/ss14pn?lang=en
//   node scripts/patchnotes.js --file page.html        copie locale de la page
//   options : --out <dossier>  (défaut data/patchnotes/, non committé)
//             --seed <dossier> (tables de /data, défaut server/datahub-seed ou celui du dépôt principal)
//             --season ss14    (nom des fichiers quand on lit --file ; sinon tiré de la page)
//
// La page est en chinois ; l'anglais est appliqué dans le navigateur par un dictionnaire JSON intégré
// (#i18n-data-en, clé = texte chinois sans espaces). On applique ce dictionnaire ici. Format : docs/patch-notes-format.md.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const https = require('https');
const H = require('./lib/minihtml');

const ROOT = path.join(__dirname, '..');

// ---------- Traduction (même règle que la page) ----------
const compact = s => String(s == null ? '' : s).replace(/（/g, '(').replace(/）/g, ')').replace(/　/g, ' ').replace(/\s+/g, '');
const CJK = /[㐀-鿿]/;
const ARROW = /\s*(?:→|->|⇒)\s*/;

function makeTranslator(dict) {
  const tr = zh => {
    if (!dict) return null;
    const v = dict[compact(zh)];
    return v == null || v === '' ? null : String(v).replace(/\s+/g, ' ').trim();
  };
  return tr;
}

// ---------- Lecture de la page ----------
function scriptJson(root, id) {
  const el = H.find(root, H.byId(id));
  if (!el || !el.raw) return null;
  try { return JSON.parse(el.raw); } catch { return null; }
}

const iconName = src => {
  if (!src) return null;
  const b = String(src).split(/[?#]/)[0].split('/').pop();
  return b ? b.replace(/\.(png|webp|jpe?g|gif)$/i, '') : null;
};
const imgOf = el => { const i = el && H.find(el, H.byTag('img')); return i ? iconName(i.attrs.src) : null; };
const textOf = el => (el ? H.clean(H.text(el)) : '');

// « avant → après » : les côtés entiers (une seule flèche) et, pour chaque flèche, ce qui change vraiment :
// 1. ce qui reste quand on retire le début et la fin communs aux deux côtés (mots) ;
// 2. sinon le morceau entre la flèche et le séparateur le plus proche (« , », « ; », « ， », « ； »), réduit au
//    nombre de mots de l'autre côté quand celui-ci n'est qu'une valeur (« Cooldown 5s → 3s » donne 5s / 3s).
const SEP = /[;；，]|,\s|。/;
const loose = w => w.replace(/^["“'(]+|[,.;:!?"”')]+$/g, '').toLowerCase();
function diffWords(L, R) {
  if (CJK.test(L + R)) return null;
  const a = L.split(/\s+/).filter(Boolean), b = R.split(/\s+/).filter(Boolean);
  let p = 0;
  while (p < a.length && p < b.length && loose(a[p]) === loose(b[p])) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && loose(a[a.length - 1 - s]) === loose(b[b.length - 1 - s])) s++;
  if (!p && !s) return null;
  const before = a.slice(p, a.length - s).join(' '), after = b.slice(p, b.length - s).join(' ');
  if (!before || !after) return null;
  return { before, after };
}
const isValue = s => /\d/.test(s) && s.split(/\s+/).length <= 3;
// Quand un côté n'est qu'une valeur, l'autre est réduit au même nombre de mots, côté flèche.
function tighten(d) {
  const bw = d.before.split(/\s+/), aw = d.after.split(/\s+/);
  if (isValue(d.after) && bw.length > aw.length) return { before: bw.slice(-aw.length).join(' '), after: d.after };
  if (isValue(d.before) && aw.length > bw.length) return { before: d.before, after: aw.slice(0, bw.length).join(' ') };
  return d;
}
function chunk(left, right) {
  const lseg = left.split(SEP), rseg = right.split(SEP);
  return tighten({ before: lseg[lseg.length - 1].trim(), after: rseg[0].trim().replace(/[;；。]+$/, '') });
}
function splitChange(s) {
  if (!s || !ARROW.test(s)) return null;
  const parts = s.split(ARROW);
  const changes = [];
  const out = {};
  if (parts.length === 2) { out.before = parts[0].trim(); out.after = parts[1].trim().replace(/[;；]+$/, ''); }
  for (let k = 0; k < parts.length - 1; k++) {
    const c = chunk(parts[k], parts[k + 1]);
    let d;
    if (out.before != null) {
      const full = diffWords(out.before, out.after);
      // Une seule flèche : la différence des deux phrases, sinon la valeur autour de la flèche, sinon les phrases entières.
      d = full ? tighten(full) : (isValue(c.before) || isValue(c.after)) ? c : { before: out.before, after: out.after };
    } else {
      const dc = diffWords(c.before, c.after);
      d = dc ? tighten(dc) : c;
    }
    const clip = x => x.replace(/[.;；。]+$/, '');
    changes.push({ before: clip(d.before), after: clip(d.after), beforeNums: nums(d.before), afterNums: nums(d.after) });
  }
  out.changes = changes;
  return out;
}
function nums(s) { return (String(s).match(/[+\-−]?\d+(?:\.\d+)?%?/g) || []).map(x => x.replace('−', '-')); }

function lineObj(zh, tr, label) {
  zh = H.clean(zh);
  const en = tr(zh);
  const o = { en: en || null, zh };
  if (label) o.label = label;
  const ch = splitChange(en || zh);
  if (ch) Object.assign(o, ch);
  return o;
}

// Lignes d'une liste : chaque <li> ; un <li> qui contient une sous-liste donne son intitulé comme « label ».
function linesFromList(list, tr, label0) {
  const out = [];
  let label = label0 || null;
  for (const li of list.children.filter(c => H.isEl(c) && c.tag === 'li')) {
    const sub = li.children.find(c => H.isEl(c) && (c.tag === 'ul' || c.tag === 'ol'));
    if (sub) {
      const head = H.clean(li.children.filter(c => c !== sub).map(H.text).join(''));
      const hl = head ? (tr(head) || head) : label;
      out.push(...linesFromList(sub, tr, hl));
      continue;
    }
    const t = textOf(li);
    if (!t) continue;
    if (H.hasClass(li, 'plain-label')) { label = tr(t) || t; continue; }
    out.push(lineObj(t, tr, label));
  }
  return out;
}

// « Nom (Emplacement) » → { name, slot }
function nameSlot(s) {
  const m = /^(.*?)\s*[(（]([^()（）]+)[)）]\s*$/.exec(s || '');
  return m ? { name: m[1].trim(), slot: m[2].trim() } : { name: (s || '').trim(), slot: null };
}

function makeItem(el, tr, ctx) {
  const T = zh => ({ en: zh ? tr(zh) : null, zh: zh || null });
  const base = { kind: null, group: ctx.group || null, parent: ctx.parent || null };
  if (H.hasClass(el, 'st-row')) {
    const name = textOf(H.find(el, H.byClass('st-name')));
    const tagsZh = textOf(H.find(el, H.byClass('st-tags')));
    const tagsEn = tagsZh ? (tr(tagsZh) || null) : null;
    const eff = H.find(el, H.byClass('st-effect'));
    const lists = eff ? H.findAll(eff, e => e.tag === 'ul' || e.tag === 'ol').filter(u => !H.closest(u.parent, x => x.tag === 'li')) : [];
    let lines = lists.flatMap(u => linesFromList(u, tr));
    if (!lines.length && eff && textOf(eff)) lines = [lineObj(textOf(eff), tr)];
    return { ...base, kind: 'skill', name: T(name), icon: imgOf(H.find(el, H.byClass('st-icon-wrap')) || el),
      tags: { en: tagsEn ? tagsEn.split(/\s*[·•]\s*/).filter(Boolean) : null, zh: tagsZh ? tagsZh.split(/\s*[·•]\s*/).filter(Boolean) : [] }, lines };
  }
  if (H.hasClass(el, 'change')) {
    const h4 = H.find(el, e => /^h[3-5]$/.test(e.tag));
    const titleZh = textOf(h4);
    const titleEn = tr(titleZh);
    const z = nameSlot(titleZh), e = nameSlot(titleEn || '');
    const body = H.find(el, H.byClass('body')) || el;
    const lines = H.findAll(body, x => x.tag === 'ul' && !H.closest(x.parent, y => y.tag === 'li')).flatMap(u => linesFromList(u, tr));
    return { ...base, kind: H.hasClass(el, 'is-legendary') ? 'legendary' : 'change', state: el.attrs['data-kind'] || null,
      name: { en: titleEn ? e.name : null, zh: z.name }, slot: { en: titleEn ? e.slot : null, zh: z.slot }, title: { en: titleEn, zh: titleZh },
      icon: imgOf(H.find(el, H.byClass('icon')) || el), lines };
  }
  if (H.hasClass(el, 'ht-trait')) {
    const block = H.closest(el, x => H.hasClass(x, 'hero-trait-block'));
    const hero = textOf(block && H.find(block, H.byClass('ht-kicker')));
    const branch = textOf(block && H.find(block, H.byClass('ht-branch-name')));
    const name = textOf(H.find(el, H.byClass('ht-trait-name')));
    const ul = H.find(el, H.byClass('ht-trait-bullets'));
    return { ...base, kind: 'hero-trait', name: T(name), hero: T(hero), branch: T(branch), icon: imgOf(H.find(el, H.byClass('ht-trait-icon')) || el),
      lines: ul ? linesFromList(ul, tr) : [] };
  }
  if (H.hasClass(el, 'servant-card')) {
    const ul = H.find(el, H.byClass('sv-tiers'));
    return { ...base, kind: 'pactspirit', name: T(textOf(H.find(el, H.byClass('sv-name')))), type: T(textOf(H.find(el, H.byClass('sv-kicker')))),
      icon: imgOf(H.find(el, H.byClass('sv-portrait')) || el), lines: ul ? linesFromList(ul, tr) : [] };
  }
  if (H.hasClass(el, 'moon-affix-item')) {
    const g = H.closest(el, x => H.hasClass(x, 'moon-affix-group'));
    const nm = textOf(H.find(el, H.byClass('moon-affix-name')));
    const desc = textOf(H.find(el, H.byClass('moon-affix-desc'))) || (nm ? '' : textOf(el));
    const owner = g ? [textOf(H.find(g, H.byClass('moon-affix-hero'))), textOf(H.find(g, H.byClass('moon-affix-branch')))].filter(Boolean) : [];
    return { ...base, kind: 'memory-affix', name: T(nm || desc), owner: owner.map(T), lines: desc ? [lineObj(desc, tr)] : [] };
  }
  return null;
}
const ITEM_CLASSES = ['st-row', 'change', 'ht-trait', 'servant-card', 'moon-affix-item'];
const SKIP_CLASSES = ['gw-module', 'final-one-module', 'section-head', 'subch-head', 'rule'];

// Parcourt un conteneur dans l'ordre : éléments reconnus, puis « intitulé h4 + listes » ; le reste est fouillé.
function collectItems(container, tr, ctx) {
  const items = [];
  let cur = null;
  let group = ctx.group || null;
  let deflt = null;
  const attach = lines => {
    if (!lines.length) return;
    if (!cur) {
      if (!deflt) { deflt = { kind: 'note', group, parent: ctx.parent || null, name: ctx.parentName || ctx.sectionName, lines: [] }; items.push(deflt); }
      deflt.lines.push(...lines);
    } else cur.lines.push(...lines);
  };
  for (const c of container.children) {
    if (!H.isEl(c)) continue;
    if (c.tag === 'script' || c.tag === 'style' || c.tag === 'header' || c.tag === 'nav') continue;
    if (SKIP_CLASSES.some(k => H.hasClass(c, k))) continue;
    if (ITEM_CLASSES.some(k => H.hasClass(c, k))) {
      const it = makeItem(c, tr, { ...ctx, group, parent: cur ? cur.name.zh : ctx.parent });
      if (it) items.push(it);
      continue;
    }
    if (c.tag === 'h2' || c.tag === 'h3' || H.hasClass(c, 'plain-subtitle')) { group = tr(textOf(c)) || textOf(c); cur = null; continue; }
    if (/^h[4-6]$/.test(c.tag)) {
      const zh = textOf(c);
      cur = { kind: 'section-item', group, parent: ctx.parent || null, name: { en: tr(zh), zh }, lines: [] };
      items.push(cur);
      continue;
    }
    if (c.tag === 'ul' || c.tag === 'ol') { attach(linesFromList(c, tr)); continue; }
    if (c.tag === 'li') { const t = textOf(c); if (t) attach([lineObj(t, tr)]); continue; }
    if (c.tag === 'p') continue; // texte d'introduction
    const sub = collectItems(c, tr, { ...ctx, group, parent: cur ? cur.name.zh : ctx.parent, parentName: cur ? cur.name : ctx.parentName });
    items.push(...sub);
  }
  // Un intitulé sans ligne qui ne sert que de titre aux éléments suivants : on le garde comme « parent » seulement.
  return items.filter(it => (it.lines && it.lines.length) || it.icon || it.kind === 'memory-affix');
}

// ---------- Nouveau héros (décrit en JavaScript dans la page, lu sans l'exécuter) ----------
function jsStrings(s) {
  const out = [];
  const re = /`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(s))) out.push({ src: m[1], optional: /\(l\s*\?\s*\[\s*$/.test(s.slice(Math.max(0, m.index - 12), m.index)) });
  return out;
}
function splitTop(expr) {
  const parts = []; let depth = 0, q = null, cur = '';
  for (const ch of expr) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
    if (ch === '[' || ch === '(') depth++;
    if (ch === ']' || ch === ')') depth--;
    if (ch === '+' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  return parts.map(p => p.trim()).filter(p => p !== '');
}
// n(...) : chaînes, nombres et tableaux par niveau [a,b,c][l] → « (a/b/c) » (ou la valeur du niveau lv).
function evalN(expr, lv) {
  return splitTop(expr).map(t => {
    let m;
    if ((m = /^'([^']*)'$/.exec(t)) || (m = /^"([^"]*)"$/.exec(t))) return m[1];
    if ((m = /^\[([^\]]*)\]\s*\[\s*l\s*\]$/.exec(t))) {
      const arr = m[1].split(',').map(x => x.trim());
      if (lv != null) return arr[Math.min(lv, arr.length - 1)];
      return new Set(arr).size === 1 ? arr[0] : '(' + arr.join('/') + ')';
    }
    return t;
  }).join('');
}
function renderJs(src, helpers, lv) {
  return src
    .replace(/\$\{(\w+)\(\)\}/g, (m, f) => (helpers[f] ? helpers[f].name : ''))
    .replace(/\$\{ref\('([^']*)',\s*'([^']*)'\)\}/g, (m, id, name) => name)
    .replace(/\$\{n\(([^)]*)\)\}/g, (m, e) => evalN(e, lv))
    .replace(/\$\{[^}]*\}/g, '')
    .replace(/\s+/g, ' ').trim();
}
function jsLines(block, helpers, tr) {
  return jsStrings(block).map(({ src, optional }) => {
    const zh = renderJs(src, helpers, null);
    let en = tr(zh);
    let enLevel = null;
    if (!en) for (let lv = 4; lv >= 0 && !en; lv--) { const t = tr(renderJs(src, helpers, lv)); if (t) { en = t; enLevel = lv + 1; } }
    const o = { en: en || null, zh };
    if (enLevel) o.enAtTraitLevel = enLevel;
    if (optional) o.fromTraitLevel = 2;
    return o;
  });
}
function parseHeroScript(src, tr) {
  if (!/const\s+nodes\s*=\s*\[/.test(src)) return null;
  const helpers = {};
  for (const m of src.matchAll(/const\s+(\w+)\s*=\s*\(\)\s*=>\s*ref\('([^']+)',\s*'([^']+)'\)/g)) helpers[m[1]] = { id: m[2], name: m[3] };
  const T = zh => ({ en: tr(zh), zh });
  const section = name => {
    const i = src.search(new RegExp('const\\s+' + name + '\\s*=\\s*[\\[{]'));
    if (i < 0) return '';
    const rest = src.slice(i);
    const end = rest.search(/\n\s*[\]}]\s*;/);
    return end < 0 ? rest : rest.slice(0, end);
  };
  const splitObjs = (txt, startRe) => {
    const idx = [];
    for (const m of txt.matchAll(startRe)) idx.push(m.index);
    return idx.map((p, k) => txt.slice(p, idx[k + 1] == null ? txt.length : idx[k + 1]));
  };
  const nodes = splitObjs(section('nodes'), /\{\s*id:\s*'/g).map(o => {
    const h = /id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*icon:\s*'([^']*)'[\s\S]*?unlock:\s*(\d+),\s*parent:\s*(null|'[^']*')/.exec(o);
    if (!h) return null;
    const li = o.indexOf('lines:');
    return { id: h[1], name: T(h[2]), icon: h[3], unlockLevel: +h[4], parent: h[5] === 'null' ? null : h[5].replace(/'/g, ''),
      lines: li < 0 ? [] : jsLines(o.slice(li), helpers, tr) };
  }).filter(Boolean);
  const terms = splitObjs(section('terms'), /'[\w-]+'\s*:\s*\{/g).map(o => {
    const h = /'([\w-]+)'\s*:\s*\{\s*name:\s*'([^']+)'(?:,\s*kind:\s*'([^']*)')?(?:,\s*icon:\s*'([^']*)')?/.exec(o);
    if (!h) return null;
    const tg = /tags:\s*\[([^\]]*)\]/.exec(o);
    const li = o.indexOf('lines:');
    return { id: h[1], name: T(h[2]), kind: h[3] ? T(h[3]) : null, icon: h[4] || null,
      tags: tg ? tg[1].split(',').map(x => x.trim().replace(/^'|'$/g, '')).filter(Boolean).map(T) : [],
      lines: li < 0 ? [] : jsLines(o.slice(li), helpers, tr) };
  }).filter(Boolean);
  const effects = splitObjs(section('effects'), /\{\s*id:\s*'?\w/g).map(o => {
    const h = /id:\s*'?([\w-]+)'?,\s*name:\s*'([^']+)',\s*icon:\s*'([^']*)'/.exec(o);
    if (!h) return null;
    const li = o.indexOf('lines:');
    return { skillId: h[1], name: T(h[2]), icon: h[3], lines: li < 0 ? [] : jsLines(o.slice(li), helpers, tr) };
  }).filter(Boolean);
  const refs = {};
  for (const m of src.matchAll(/ref\('([^'$]+)',\s*'([^']+)'\)/g)) refs[m[1]] = m[2];
  return { nodes, terms, effects, refs };
}

// ---------- Arbre de traits #gw-data ----------
function heroTree(gw, tr) {
  if (!gw) return null;
  const T = zh => (zh == null ? null : { en: tr(zh), zh });
  const affix = a => ({ classId: a.classId, params: a.params || {}, template: T(a.template), deprecated: !!a.deprecated });
  const meta = gw.meta || {};
  return {
    meta: { ...meta, traitNameEn: tr(meta.traitName), purchaseNameEn: tr(meta.purchaseName) },
    nodes: (gw.nodes || []).map(n => ({
      id: n.id, name: T(n.name), icon: n.icon || null, level: n.level, beforeId: n.beforeId == null ? null : n.beforeId,
      group: n.group, position: n.position, affixes: (n.nodeAffix || []).map(affix),
      tiers: (n.tiers || []).map(t => ({ tier: t.tier, tierId: t.tierId, affixes: (t.affix || []).map(affix) })),
    })),
    edges: gw.edges || [],
    links: Object.values(gw.links || {}).map(l => ({ id: String(l.id), name: T(l.name), desc: T(l.desc) })),
  };
}

// ---------- Analyse complète ----------
function analyze(html) {
  const root = H.parse(html);
  const dict = scriptJson(root, 'i18n-data-en');
  const bodyText = textOf(H.find(root, H.byTag('body')) || root);
  const cjk = (bodyText.match(/[㐀-鿿]/g) || []).length;
  const latin = (bodyText.match(/[A-Za-z]/g) || []).length;
  const chineseSource = cjk > latin / 2;
  const tr0 = makeTranslator(chineseSource ? dict : null);
  // Texte déjà en anglais (page rendue) : on le garde tel quel.
  const tr = zh => (zh && !CJK.test(zh) ? zh : tr0(zh));

  const titleEl = H.find(root, H.byTag('title'));
  const season = (/\bSS\s*(\d+)/i.exec(textOf(titleEl) + ' ' + bodyText.slice(0, 400)) || [])[1];

  const out = {
    source: { season: season ? 'ss' + season : null, title: { zh: textOf(titleEl), en: tr(textOf(titleEl)) }, chineseSource,
      dictionary: dict ? Object.keys(dict).length : 0, generatedAt: new Date().toISOString() },
    newSkills: [], newSupports: [], newOtherSkills: [],
    legendaries: { new: [], changed: [] },
    newHero: null, heroTraitTree: null, pactspirits: [],
    balance: [], supplements: [], otherSections: [], terms: [],
    stats: { lines: 0, translated: 0 },
  };

  const chapters = H.findAll(root, el => el.tag === 'article' && H.hasClass(el, 'chapter'));
  const allScripts = H.findAll(root, e => e.tag === 'script' && !e.attrs.type && e.raw);
  for (const ch of chapters) {
    const id = ch.attrs.id || '';
    const chTitle = textOf(H.find(ch, H.byClass('section-title')));
    if (/^ch-supplement-/.test(id)) {
      const d = /(\d{4})(\d{2})(\d{2})/.exec(id);
      const items = collectItems(ch, tr, { sectionName: { en: tr(chTitle), zh: chTitle } });
      out.supplements.push({ id, date: d ? `${d[1]}-${d[2]}-${d[3]}` : null, title: { en: tr(chTitle), zh: chTitle }, items });
      continue;
    }
    const subs = ch.children.filter(c => H.isEl(c) && c.tag === 'section' && H.hasClass(c, 'subch'));
    if (!subs.length) continue;
    subs.forEach((sub, k) => {
      const tzh = textOf(H.find(sub, H.byClass('subch-title')));
      const sec = { id: `${id}-sub-${k + 1}`, chapter: id, title: { en: tr(tzh), zh: tzh } };
      const items = collectItems(sub, tr, { sectionName: sec.title });
      // Nouveau héros (JS de la page) et arbre #gw-data.
      // Le script qui décrit le nouveau héros peut être n'importe où dans la page (souvent en fin de <body>).
      const heroScripts = H.find(sub, H.byClass('final-one-module')) ? allScripts : H.findAll(sub, e => e.tag === 'script' && !e.attrs.type && e.raw);
      for (const s of heroScripts) {
        const hero = parseHeroScript(s.raw, tr);
        if (hero && !out.newHero) {
          const mod = H.find(sub, H.byClass('final-one-module')) || sub;
          const eyebrow = textOf(H.find(mod, H.byClass('eyebrow')));
          const h1 = textOf(H.find(mod, H.byTag('h1')));
          const p = textOf(H.find(H.find(mod, H.byClass('intro')) || mod, H.byTag('p')));
          out.newHero = { section: sec.id, hero: { en: tr(eyebrow), zh: eyebrow }, trait: { en: tr(h1), zh: h1 }, intro: { en: tr(p), zh: p },
            portrait: imgOf(H.find(mod, H.byClass('intro'))), ...hero };
        }
      }
      const gwEl = H.find(sub, H.byId('gw-data'));
      if (gwEl && !out.heroTraitTree) {
        try { out.heroTraitTree = { section: sec.id, ...heroTree(JSON.parse(gwEl.raw), tr) }; } catch { /* JSON illisible */ }
      }
      const isNew = id === 'ch-1';
      for (const it of items) {
        if (it.kind === 'pactspirit') out.pactspirits.push({ section: sec.id, ...it });
        if (it.kind === 'legendary') (it.state === 'new' || isNew ? out.legendaries.new : out.legendaries.changed).push({ section: sec.id, ...it });
        if (isNew && it.kind === 'skill') {
          if (/辅助/.test(tzh)) out.newSupports.push({ section: sec.id, ...it });
          else if (/主动/.test(tzh)) out.newSkills.push({ section: sec.id, ...it });
          else out.newOtherSkills.push({ section: sec.id, sectionTitle: sec.title, ...it });
        }
      }
      sec.items = items;
      if (id === 'ch-1') out.newContent = (out.newContent || []).concat([sec]);
      else if (id === 'ch-2') out.balance.push(sec);
      else out.otherSections.push(sec);
    });
  }

  // Termes data-ref / data-link : boutons dans le HTML, appels ref('id','nom') dans les scripts, liens de #gw-data.
  const terms = new Map();
  const addTerm = (id, zh, source) => { if (id && zh && !terms.has(String(id))) terms.set(String(id), { id: String(id), zh, en: tr(zh), source }); };
  for (const b of H.findAll(root, e => e.attrs['data-ref'] || e.attrs['data-link'])) {
    const v = b.attrs['data-ref'] || b.attrs['data-link'];
    if (!/[$'+{]/.test(v)) addTerm(v, textOf(b), 'html');
  }
  for (const s of H.findAll(root, e => e.tag === 'script' && e.raw && !e.attrs.type)) {
    for (const m of s.raw.matchAll(/ref\('([^'$]+)',\s*'([^']+)'\)/g)) addTerm(m[1], m[2], 'script');
  }
  if (out.newHero) {
    for (const t of out.newHero.terms) addTerm(t.id, t.name.zh, 'script');
    for (const e of out.newHero.effects) addTerm('skill-' + e.skillId, e.name.zh, 'script');
  }
  if (out.heroTraitTree) for (const l of out.heroTraitTree.links) addTerm(l.id, l.name.zh, 'gw-data');
  out.terms = [...terms.values()];

  // Statistiques de traduction
  const count = o => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(count); return; }
    if ('zh' in o && 'en' in o && typeof o.zh === 'string' && CJK.test(o.zh)) { out.stats.lines++; if (o.en) out.stats.translated++; }
    for (const v of Object.values(o)) if (v && typeof v === 'object') count(v);
  };
  count({ a: out.newContent, b: out.balance, c: out.supplements, d: out.otherSections, e: out.newHero, f: out.heroTraitTree });
  return out;
}

// ---------- Rapprochement avec /data ----------
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/['’‘`]/g, '').replace(/[^a-z0-9㐀-鿿]+/g, '');
const iconKey = s => { const b = iconName(s); return b ? b.toLowerCase().replace(/_(?:64|96|112|128|256)$/, '') : null; };

function loadSeed(dir) {
  try { return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, 'names.json.gz'))).toString('utf8')); } catch { return null; }
}
function findSeedDir(arg) {
  const cands = [arg, process.env.DATAHUB_SEED, path.join(ROOT, 'server', 'datahub-seed')];
  // Dans un worktree git, la graine (non committée) est dans le dépôt principal.
  try {
    const common = require('child_process').execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (common) cands.push(path.join(path.dirname(common), 'server', 'datahub-seed'));
  } catch { /* pas de git */ }
  return cands.filter(Boolean).find(d => fs.existsSync(path.join(d, 'names.json.gz'))) || null;
}

// Tables cherchées en premier selon la section (titre chinois) ; puis toutes les tables « entités ».
const ENTITY_TABLES = ['skill-stones', 'supports', 'skill-damage', 'skillprog', 'legendaries', 'hero-traits', 'talents', 'pactspirits', 'slates', 'memories', 'item-bases'];
function tablesFor(kind, sectionZh) {
  const s = sectionZh || '';
  if (kind === 'legendary' || /传奇/.test(s)) return ['legendaries', 'item-bases'];
  if (kind === 'pactspirit' || /契灵/.test(s)) return ['pactspirits'];
  if (kind === 'hero-trait' || /英雄|特性/.test(s)) return ['hero-traits'];
  if (kind === 'skill' || /技能/.test(s)) return ['skill-stones', 'supports', 'skillprog', 'skill-damage'];
  if (/天赋|神格|石板/.test(s)) return ['talents', 'slates'];
  if (/装备/.test(s)) return ['item-bases', 'legendaries'];
  if (/追忆/.test(s)) return ['memories'];
  return [];
}

function buildIndex(seed, skillprogDir) {
  const byName = new Map(), byZh = new Map(), byIcon = new Map();
  const add = (map, key, e) => { if (!key) return; if (!map.has(key)) map.set(key, []); const l = map.get(key); if (!l.some(x => x.table === e.table && x.id === e.id)) l.push(e); };
  const tables = (seed && seed.tables) || {};
  for (const t of ENTITY_TABLES) {
    for (const [id, v] of Object.entries(tables[t] || {})) {
      const e = { table: t, id, name: v.en || null, sub: v.sub || null };
      add(byName, norm(v.en), e);
      if (v.zh) add(byZh, norm(v.zh), e);
      if (v.icon) add(byIcon, iconKey(v.icon), e);
    }
  }
  if (skillprogDir && fs.existsSync(skillprogDir)) {
    for (const f of fs.readdirSync(skillprogDir).filter(f => f.endsWith('.json'))) {
      const slug = f.replace(/\.json$/, '');
      let name = slug.replace(/_/g, ' ');
      try { name = JSON.parse(fs.readFileSync(path.join(skillprogDir, f), 'utf8')).name || name; } catch { /* nom tiré du fichier */ }
      add(byName, norm(name), { table: 'skillprog', id: slug, name });
    }
  }
  return { byName, byZh, byIcon, size: { names: byName.size, zh: byZh.size, icons: byIcon.size } };
}

// Noms à essayer : le nom, sans « (Emplacement) », la partie après « · » ou « : » d'un intitulé (« Skill Adjustment · X »).
function nameCandidates(s) {
  if (!s) return [];
  const c = [s];
  const ns = nameSlot(s).name; if (ns !== s) c.push(ns);
  for (const sep of [/\s*[·•｜|]\s*/, /\s*[-–—]\s+/]) {
    const parts = s.split(sep); if (parts.length > 1) { c.push(parts[parts.length - 1]); c.push(nameSlot(parts[parts.length - 1]).name); }
  }
  const orig = /^(.*?)\s*[(（](?:formerly|原)\s*([^)）]+)[)）]$/i.exec(s); if (orig) c.push(orig[1], orig[2]);
  return [...new Set(c.map(x => x.trim()).filter(Boolean))];
}

// Rareté souvent omise dans les intitulés (« Ice Lances: Rebound » pour « Ice Lances: Rebound (Magnificent) »).
const RARITY = { en: ['magnificent', 'noble'], zh: ['华贵', '崇高'] };
function matchItem(index, item, sectionZh, owner) {
  const prefer = tablesFor(item.kind, sectionZh);
  const own = norm(owner);
  const pick = list => {
    if (!list || !list.length) return null;
    let pref = list.filter(e => prefer.includes(e.table)).sort((a, b) => prefer.indexOf(a.table) - prefer.indexOf(b.table));
    if (!pref.length) pref = prefer.length ? list.filter(e => ENTITY_TABLES.includes(e.table)) : list;
    // Même nom dans plusieurs arbres (talents) : on préfère celui dont le « sub » est le titre de l'élément.
    if (own && pref.some(e => norm(e.sub) === own)) pref = pref.filter(e => norm(e.sub) === own);
    return pref;
  };
  const tryMap = (map, keys, how, rar) => {
    for (const k of keys) { const r = pick(map.get(norm(k))); if (r && r.length) return { how, key: k, hits: r.slice(0, 5) }; }
    for (const k of keys) for (const x of rar) { const r = pick(map.get(norm(k) + x)); if (r && r.length) return { how: how + ' + rareté', key: k, hits: r.slice(0, 5) }; }
    return null;
  };
  return tryMap(index.byName, nameCandidates(item.name && item.name.en), 'nom anglais', RARITY.en)
    || (item.icon ? (() => { const r = pick(index.byIcon.get(iconKey(item.icon))); return r && r.length ? { how: "nom d'icône", key: item.icon, hits: r.slice(0, 5) } : null; })() : null)
    || tryMap(index.byZh, nameCandidates(item.name && item.name.zh), 'nom chinois', RARITY.zh)
    || null;
}

// Sujet d'une ligne : « Master Escapist — Added: … », « Tradeoff: "…" » → le nom avant « — » ou le premier « : ».
function lineSubject(l) {
  const t = l.en || '';
  const m = /^([^:—"“]{2,60}?)\s*(?:—|:)\s/.exec(t);
  if (!m) return null;
  const s = m[1].trim();
  if (s.split(/\s+/).length > 6 || !/^[A-Z0-9]/.test(s)) return null;
  const zm = /^([^：:—]{1,20}?)\s*(?:—|：|:)/.exec(l.zh || '');
  return { en: s, zh: zm ? zm[1].trim() : null };
}

// ---------- Rapport ----------
function classify(res, index) {
  const groups = { nouveau: [], modifie: [], introuvable: [], dejaPresent: [] };
  const push = (g, entry) => groups[g].push(entry);
  const label = it => (it.name && (it.name.en || it.name.zh)) || '?';
  const isNewSection = (res.newContent || []);
  // 1. Nouveautés (ch-1)
  const newOnes = [
    ...res.newSkills.map(i => ['Skill actif', i]), ...res.newSupports.map(i => ['Support', i]),
    ...res.legendaries.new.map(i => ['Légendaire', i]), ...res.pactspirits.map(i => ['Pactspirit', i]),
    ...(res.newHero ? res.newHero.nodes.map(n => ['Trait du nouveau héros', { kind: 'hero-trait', name: n.name, icon: n.icon, lines: n.lines }]) : []),
  ];
  for (const [what, it] of newOnes) {
    const m = matchItem(index, it, it.section && (isNewSection.find(s => s.id === it.section) || {}).title?.zh);
    push(m ? 'dejaPresent' : 'nouveau', { what, name: label(it), zh: it.name && it.name.zh, icon: it.icon || null, match: m, item: it });
  }
  // 2. Changements (ch-2 et patchs complémentaires)
  const changed = [];
  for (const s of res.balance) for (const it of s.items) changed.push({ where: s.title.en || s.title.zh, sectionZh: s.title.zh, it });
  for (const s of res.supplements) for (const it of s.items) changed.push({ where: `Patch complémentaire ${s.date || s.id}${it.group ? ' · ' + it.group : ''}`, sectionZh: (it.name && it.name.zh) || '', it });
  for (const { where, sectionZh, it } of changed) {
    const m = matchItem(index, it, sectionZh);
    if (m) { push('modifie', { what: where, name: label(it), zh: it.name && it.name.zh, icon: it.icon || null, match: m, item: it }); continue; }
    // L'élément lui-même est introuvable (ex. un arbre de talents) : on essaie le sujet de chaque ligne.
    const rest = [];
    const bySubject = new Map();
    for (const l of it.lines) {
      const subj = lineSubject(l);
      const sm = subj && matchItem(index, { kind: it.kind, name: subj }, sectionZh, it.name && it.name.en);
      if (!sm) { rest.push(l); continue; }
      const k = sm.hits[0].table + '#' + sm.hits[0].id;
      if (!bySubject.has(k)) bySubject.set(k, { what: `${where} · ${label(it)}`, name: subj.en, zh: subj.zh, icon: null, match: sm, item: { ...it, name: subj, lines: [] } });
      bySubject.get(k).item.lines.push(l);
    }
    for (const e of bySubject.values()) push('modifie', e);
    if (rest.length) push('introuvable', { what: where, name: label(it), zh: it.name && it.name.zh, icon: it.icon || null, match: null, item: { ...it, lines: rest } });
  }
  return groups;
}

const esc = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
function report(res, groups, opts) {
  const L = [];
  const season = (res.source.season || 'saison').toUpperCase();
  L.push(`# Patch note ${season} : ce qui change pour /data`, '');
  L.push(`Source : ${opts.source}. Généré le ${res.source.generatedAt.slice(0, 10)}. Ce rapport ne modifie rien : il liste.`, '');
  L.push(`Page en chinois traduite avec son dictionnaire anglais intégré : ${res.source.chineseSource ? 'oui' : 'non'} ` +
    `(${res.source.dictionary} entrées ; ${res.stats.translated}/${res.stats.lines} textes traduits, le reste est laissé en chinois).`, '');
  L.push('## Comptes', '');
  L.push('| | Nombre |', '| --- | ---: |');
  L.push(`| Nouveaux skills actifs | ${res.newSkills.length} |`);
  L.push(`| Nouveaux supports | ${res.newSupports.length} |`);
  L.push(`| Autres nouveaux skills (${[...new Set(res.newOtherSkills.map(s => s.sectionTitle.en || s.sectionTitle.zh))].join(', ') || '—'}) | ${res.newOtherSkills.length} |`);
  L.push(`| Nouveaux légendaires | ${res.legendaries.new.length} |`);
  L.push(`| Légendaires modifiés | ${res.legendaries.changed.length} |`);
  L.push(`| Pactspirits | ${res.pactspirits.length} |`);
  L.push(`| Nouveau héros : traits | ${res.newHero ? res.newHero.nodes.length : 0} |`);
  L.push(`| Arbre #gw-data : nœuds | ${res.heroTraitTree ? res.heroTraitTree.nodes.length : 0} |`);
  L.push(`| Éléments d'équilibrage (ch-2) | ${res.balance.reduce((a, s) => a + s.items.length, 0)} |`);
  L.push(`| Patchs complémentaires | ${res.supplements.length} (${res.supplements.reduce((a, s) => a + s.items.length, 0)} éléments) |`);
  L.push(`| Termes data-ref | ${res.terms.length} |`);
  L.push('', '| Rapprochement avec /data | Nombre |', '| --- | ---: |');
  L.push(`| **Nouveau, absent de /data** | ${groups.nouveau.length} |`);
  L.push(`| Annoncé nouveau mais déjà dans /data | ${groups.dejaPresent.length} |`);
  L.push(`| **Existant et modifié** (à revérifier) | ${groups.modifie.length} |`);
  L.push(`| **Introuvable** | ${groups.introuvable.length} |`);
  if (!opts.seedDir) L.push('', '> Tables de /data introuvables (server/datahub-seed) : rapprochement fait sur server/public/skillprog seulement. Lancer `node scripts/datahub-seed.js` ou passer `--seed`.');
  L.push('');
  const mt = m => (m ? `${m.hits.map(h => `${h.table} #${h.id}${h.name ? ' « ' + h.name + ' »' : ''}`).join(', ')} (par ${m.how})` : '—');

  L.push(`## Nouveau, absent de /data (${groups.nouveau.length})`, '');
  if (groups.nouveau.length) {
    L.push('| Type | Nom | Chinois | Icône |', '| --- | --- | --- | --- |');
    for (const e of groups.nouveau) L.push(`| ${e.what} | ${esc(e.name)} | ${esc(e.zh)} | ${esc(e.icon || '')} |`);
  } else L.push('Rien.');
  L.push('');
  if (groups.dejaPresent.length) {
    L.push(`### Annoncé nouveau mais déjà dans /data (${groups.dejaPresent.length})`, '', 'À vérifier : même nom qu\'une entité existante, ou entité déjà ajoutée.', '');
    L.push('| Type | Nom | Trouvé |', '| --- | --- | --- |');
    for (const e of groups.dejaPresent) L.push(`| ${e.what} | ${esc(e.name)} | ${esc(mt(e.match))} |`);
    L.push('');
  }

  L.push(`## Existant et modifié : à revérifier (${groups.modifie.length})`, '');
  for (const e of groups.modifie) {
    L.push(`### ${e.name}${e.zh && e.zh !== e.name ? ` (${e.zh})` : ''}`, '');
    L.push(`- Section : ${e.what}`);
    L.push(`- Dans /data : ${mt(e.match)}`);
    for (const l of e.item.lines) {
      const t = l.en || l.zh;
      if (l.changes && l.changes.length) {
        const ch = l.changes.map(c => `\`${c.before}\` → \`${c.after}\``).join(' ; ');
        const whole = l.changes.length === 1 && l.before === l.changes[0].before;
        L.push(`- ${l.label ? '*' + esc(l.label) + '* — ' : ''}${whole ? t : `${ch}  \n  ${t}`}`);
      } else L.push(`- ${l.label ? '*' + esc(l.label) + '* — ' : ''}${t}`);
    }
    L.push('');
  }

  L.push(`## Introuvable (${groups.introuvable.length})`, '', 'Aucune entité de /data du même nom (anglais, icône ou chinois). Souvent des mécaniques générales ou des noms non traduits.', '');
  if (groups.introuvable.length) {
    L.push('| Section | Nom | Chinois | Lignes | Avant → après |', '| --- | --- | --- | ---: | --- |');
    for (const e of groups.introuvable) {
      const chs = e.item.lines.flatMap(l => l.changes || []).slice(0, 3).map(c => `${c.before} → ${c.after}`).join(' ; ');
      L.push(`| ${esc(e.what)} | ${esc(e.name)} | ${esc(e.zh)} | ${e.item.lines.length} | ${esc(chs)} |`);
    }
  }
  L.push('');
  if (res.supplements.length) {
    L.push('## Patchs complémentaires', '');
    for (const s of res.supplements) L.push(`- ${s.date || s.id} : ${s.title.en || s.title.zh} (${s.items.length} éléments)`);
    L.push('');
  }
  if (res.newHero) {
    L.push(`## Nouveau héros : ${res.newHero.hero.en || res.newHero.hero.zh} / ${res.newHero.trait.en || res.newHero.trait.zh}`, '');
    L.push('| Id | Trait | Niveau | Icône |', '| --- | --- | ---: | --- |');
    for (const n of res.newHero.nodes) L.push(`| ${n.id} | ${esc(n.name.en || n.name.zh)} | ${n.unlockLevel} | ${n.icon} |`);
    L.push('');
  }
  if (res.heroTraitTree) {
    const m = res.heroTraitTree.meta;
    L.push(`## Arbre de traits #gw-data : ${m.purchaseNameEn || m.purchaseName || ''} (héros ${m.heroId || '?'})`, '');
    L.push('| Id | Nœud | Niveau | Affixes (classId) |', '| --- | --- | ---: | --- |');
    for (const n of res.heroTraitTree.nodes) L.push(`| ${n.id} | ${esc(n.name.en || n.name.zh)} | ${n.level} | ${n.affixes.map(a => a.classId).join(', ')} |`);
    L.push('');
  }
  return L.join('\n') + '\n';
}

// ---------- Entrée ----------
function get(url, depth = 0) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (patch notes reader)', 'Accept-Language': 'en' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && depth < 5) {
        res.resume();
        return resolve(get(new URL(res.headers.location, url).toString(), depth + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode} sur ${url}`)); }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    }).on('error', reject);
  });
}

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v.startsWith('--')) { const k = v.slice(2); const n = argv[i + 1]; if (n != null && !n.startsWith('--')) { a[k] = n; i++; } else a[k] = true; }
    else a._.push(v);
  }
  return a;
}

async function main(argv) {
  const a = parseArgs(argv);
  let html, source, season = a.season || null;
  if (a.file) {
    html = fs.readFileSync(a.file, 'utf8');
    source = `fichier ${path.basename(a.file)}`;
  } else {
    const s = /^(?:ss)?(\d+)(?:pn)?$/i.exec(a._[0] || '');
    if (!s) { console.error('Usage : node scripts/patchnotes.js ss14 | --file page.html [--out dossier] [--seed dossier]'); return 2; }
    season = season || 'ss' + s[1];
    const url = `https://torchlight.xd.com/ss${s[1]}pn?lang=en`;
    html = await get(url);
    source = url;
  }
  const res = analyze(html);
  season = (season || res.source.season || 'patchnotes').toLowerCase();
  res.source.season = season;
  res.source.from = source;
  const seedDir = findSeedDir(a.seed);
  const index = buildIndex(seedDir ? loadSeed(seedDir) : null, a.skillprog || path.join(ROOT, 'server', 'public', 'skillprog'));
  const groups = classify(res, index);
  res.match = {
    seed: seedDir ? path.relative(ROOT, seedDir) || '.' : null,
    counts: { nouveau: groups.nouveau.length, dejaPresent: groups.dejaPresent.length, modifie: groups.modifie.length, introuvable: groups.introuvable.length },
    nouveau: groups.nouveau.map(e => ({ what: e.what, name: e.name, zh: e.zh, icon: e.icon })),
    dejaPresent: groups.dejaPresent.map(e => ({ what: e.what, name: e.name, zh: e.zh, match: e.match })),
    modifie: groups.modifie.map(e => ({ what: e.what, name: e.name, zh: e.zh, match: e.match })),
    introuvable: groups.introuvable.map(e => ({ what: e.what, name: e.name, zh: e.zh })),
  };
  const outDir = path.resolve(a.out || path.join(ROOT, 'data', 'patchnotes'));
  fs.mkdirSync(outDir, { recursive: true });
  const jf = path.join(outDir, season + '.json'), mf = path.join(outDir, season + '.md');
  fs.writeFileSync(jf, JSON.stringify(res, null, 2));
  fs.writeFileSync(mf, report(res, groups, { source, seedDir }));
  if (!a.quiet) {
    console.log(`${season} : ${res.newSkills.length} skills actifs, ${res.newSupports.length} supports, ${res.legendaries.new.length} légendaires nouveaux, ` +
      `${res.legendaries.changed.length} modifiés, ${res.pactspirits.length} pactspirits, ${res.balance.reduce((x, s) => x + s.items.length, 0)} éléments d'équilibrage, ` +
      `${res.supplements.length} patch(s) complémentaire(s), ${res.terms.length} termes.`);
    console.log(`Rapprochement : ${groups.nouveau.length} nouveaux absents, ${groups.dejaPresent.length} annoncés nouveaux déjà présents, ` +
      `${groups.modifie.length} existants modifiés, ${groups.introuvable.length} introuvables.`);
    console.log(`Traduction : ${res.stats.translated}/${res.stats.lines} textes. Écrit ${path.relative(process.cwd(), jf)} et ${path.relative(process.cwd(), mf)}`);
  }
  return 0;
}

module.exports = { analyze, buildIndex, classify, matchItem, report, splitChange, parseHeroScript, main };

if (require.main === module) main(process.argv.slice(2)).then(c => { process.exitCode = c; }, e => { console.error(e.message || e); process.exitCode = 1; });
