// Récupère depuis tlidb.com ce qu'il faut au planificateur de builds : héros (traits par niveau),
// arbres de talents (dieux + professions : grille, nœuds, talents principaux) et listes de compétences.
// Écrit data/builddata.json (app) et server/public/builddata.json (site). Données : tlidb.com (crédité).
// À relancer à chaque nouvelle saison :  node scripts/buildsdata.js
const fs = require('fs');
const path = require('path');

const BASE = 'https://tlidb.com/en/';
const UA = { 'User-Agent': 'TLI Companion (tlicompanion.com) - build planner sync' };
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const text = (h) => decode(String(h || '')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/\s+([%,.)])/g, '$1').replace(/([(+])\s+/g, '$1').trim();
const lines = (h) => decode(String(h || '')).split(/<br\s*\/?>|<\/div>\s*<div[^>]*>/).map(text).filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(slug) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(BASE + slug, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`${slug} : HTTP ${res.status}`);
      const html = await res.text();
      await sleep(400); // pas de rafale sur tlidb
      return html;
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(2000 * i);
    }
  }
}

// Arbre de talents : grille de 7 colonnes (0, 3, 6… 18 points investis dans l'arbre) sur 5 lignes,
// plus les talents principaux (en haut, un choix par palier de points).
function parseTree(slug, html) {
  const i = html.indexOf('<svg');
  const svg = html.slice(i, html.indexOf('</svg>', i));
  const texts = [...svg.matchAll(/<text x="(-?\d+)" y="(-?\d+)"[^>]*class="(\w+)">([^<]*)/g)].map((m) => ({ x: +m[1], y: +m[2], cls: m[3], v: m[4].trim() }));
  const colPts = texts.filter((t) => t.cls === 'points').map((t) => ({ x: t.x, pts: +t.v })).sort((a, b) => a.x - b.x);
  const coreGates = texts.filter((t) => t.cls === 'level_up_time' && t.y < 0).map((t) => ({ x: t.x, pts: +t.v })).sort((a, b) => a.x - b.x);
  const maxAt = new Map(texts.filter((t) => t.cls === 'level_up_time' && t.y > 0).map((t) => [`${t.x},${t.y}`, +t.v]));
  const core = [];
  const nodes = [];
  for (const m of svg.matchAll(/<image x="(-?\d+)" y="(-?\d+)" width="(\d+)"[^>]*xlink:href="([^"]+)"[^>]*data-bs-title="([^"]*)"/g)) {
    const x = +m[1], y = +m[2], tip = decode(m[5]);
    const name = text((/sp-node-name[^>]*>([\s\S]*?)<\/div>/.exec(tip) || [])[1]);
    const body = tip.replace(/^[\s\S]*?sp-node-name[^>]*>[\s\S]*?<\/div>/, '');
    const effects = lines(body.replace(/\(Max Active Divinity[^)]*\)/, ''));
    if (y < 0) {
      // Talent principal : rattaché au palier dont le libellé est à sa gauche.
      const gate = [...coreGates].reverse().find((g) => g.x <= x + 40) || coreGates[0] || { pts: 0 };
      core.push({ id: `c${core.length}`, name, icon: m[4], effects, pts: gate.pts });
    } else {
      const cx = x + 32, cy = y + 32;
      const col = colPts.findIndex((c) => Math.abs(c.x - cx) < 40);
      const row = Math.round((y - 48) / 96);
      nodes.push({ id: `${col}-${row}`, col, row, pts: col >= 0 ? colPts[col].pts : 0, max: maxAt.get(`${cx + 22},${cy + 26}`) || 1,
        name, icon: m[4], effects, kind: /legendary/i.test(name) ? 'legendary' : /medium/i.test(name) ? 'medium' : 'micro', ix: x, iy: y });
    }
  }
  // Liens : un trait va du bord gauche d'un nœud au bord droit du précédent (le nœud de droite demande celui de gauche).
  for (const m of svg.matchAll(/<line x1="(\d+)" y1="(\d+)" x2="(\d+)" y2="(\d+)"/g)) {
    const to = nodes.find((n) => n.ix === +m[1] && Math.abs(n.iy + 32 - +m[2]) < 8);
    const from = nodes.find((n) => n.ix + 64 === +m[3] && Math.abs(n.iy + 32 - +m[2]) < 8);
    if (from && to) to.req = from.id;
  }
  for (const n of nodes) { delete n.ix; delete n.iy; }
  return { core, nodes };
}

function parseTraits(html) {
  const out = [];
  const parts = html.split(/<div class="fw-bold" data-id="/).slice(1);
  for (const p of parts) {
    const id = +p.slice(0, p.indexOf('"'));
    const name = text(p.slice(p.indexOf('>') + 1, p.indexOf('</div>')));
    const lv = +((/Require lv (\d+)/.exec(p) || [])[1] || 1);
    // La dernière vraie image avant le nom (pas les data-src="affix" des paliers du trait d'avant).
    const icon = ([...html.slice(Math.max(0, html.indexOf(`data-id="${id}"`) - 600), html.indexOf(`data-id="${id}"`)).matchAll(/<img src="([^"]+)"/g)].pop() || [])[1] || '';
    // Effet au palier le plus haut quand le trait a des paliers, sinon le texte sous le trait.
    const end = p.search(/<div class="col">|<\/main>|<footer|<script/);
    let body = p.slice(0, end > 0 ? end : 4000);
    const tiers = [...body.matchAll(/data-tier-content="(\d+)"[^>]*>([\s\S]*?)(?=<div[^>]*data-tier-content=|$)/g)];
    const effOf = (b) => lines(b.replace(/<hr[^>]*>/g, '<br>').replace(/Level \d+/g, '')).filter((l) => !/^Require lv/.test(l) && !/\$\(|function\s*\(/.test(l)).map((l) => l.replace(/\s*Skill Shop\s*\/.*$/, '').trim()).filter(Boolean).slice(0, 12);
    // effects : le palier le plus haut (ce que lisent les anciens écrans) ; tiers : chaque palier, du niveau 1 au dernier.
    // Ingrédients (flacons de parfum de Sage) : bloc « herbList » à part, groupe -> [{ name, effect }].
    const herbsOf = (b) => {
      const blk = (/<div class="herbList">([\s\S]*?)<\/div>/.exec(b) || [])[1];
      if (!blk) return null;
      return [...blk.matchAll(/<li>([^<]+)<ul>([\s\S]*?)<\/ul>/g)].map((g) => ({ group: text(g[1]),
        items: [...g[2].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => { const t = text(x[1]); const c = t.indexOf(':'); return c > 0 ? { name: t.slice(0, c).trim(), effect: t.slice(c + 1).replace(/^\s*This skill gains an additional base effect:\s*/i, '').trim() } : { name: t, effect: '' }; }) }));
    };
    const noHerbs = (b) => b.replace(/<div class="herbList">[\s\S]*?<\/div>/, '');
    const byTier = tiers.map((t) => effOf(noHerbs(t[2])));
    const herbTiers = tiers.map((t) => herbsOf(t[2])).filter(Boolean);
    const eff = tiers.length ? byTier[byTier.length - 1] : effOf(noHerbs(body.slice(body.indexOf('<hr'))));
    const herbs = herbTiers.length ? herbTiers[herbTiers.length - 1] : herbsOf(body);
    out.push({ id, name, lv, icon, effects: eff, ...(byTier.length > 1 ? { tiers: byTier } : {}), ...(herbs ? { herbs } : {}), ...(herbTiers.length > 1 ? { herbTiers } : {}) });
  }
  return out;
}

// Lignes de présentation d'un arbre de talents (sans les tags) : « Main Stats: … », « Servant of … », la phrase d'accroche.
const aboutOf = (info) => info.split('|').map((x) => x.trim()).filter((x) => x && !/^Tags:/.test(x));
const TALENT_RE = /<img src="([^"]+)"[^>]*\/><\/div><div class="flex-grow-1 mx-2 my-1"><a href="([A-Za-z_]+)">([^<]+)<\/a><br\/>([\s\S]*?)<\/div><\/div><\/div>/g;
// --talent-info : relit seulement la liste des arbres (lignes de présentation), sans refaire les arbres.
if (process.argv[2] === '--talent-info') {
  (async () => {
    const file = path.join(__dirname, '..', 'data', 'builddata.json');
    const out = JSON.parse(fs.readFileSync(file, 'utf8'));
    const talent = await get('Talent');
    const from = talent.indexOf('filterClick', talent.indexOf('rightside_banner'));
    const blk = talent.slice(from, talent.indexOf('Core Talent Node /', from));
    let n = 0;
    for (const m of blk.matchAll(TALENT_RE)) {
      const t = out.trees.find((x) => x.slug === m[2]);
      if (t) { t.about = aboutOf(text(m[4].replace(/<br\/>/g, ' | '))); n++; }
    }
    const json = JSON.stringify(out);
    for (const f of [file, path.join(__dirname, '..', 'server', 'public', 'builddata.json')]) fs.writeFileSync(f, json);
    console.log('présentations', n, '/', out.trees.length);
  })().catch((e) => { console.error(e.message); process.exit(1); });
}

// Texte de présentation de chaque variante (page « Hero ») : slug -> texte.
function heroDescs(html) {
  const out = {};
  for (const m of html.matchAll(/<a href="([A-Za-z_\-']+)">[^<]*\|[^<]*<\/a><hr[^>]*\/?>([\s\S]*?)<\/div>/g)) out[m[1]] = text(m[2]);
  return out;
}

function parseSkills(html, kind) {
  const out = [];
  for (const m of html.matchAll(/<div class="flex-shrink-0"><a [^>]*href="([^"]+)"><img src="([^"]+)"[^>]*><\/a><\/div><div class="flex-grow-1 mx-2 my-1"><a [^>]*>([^<]+)<\/a><div>([\s\S]*?)<\/div><\/div>/g)) {
    const tags = [...m[4].matchAll(/data-filter="([^"]+)"/g)].map((x) => decode(x[1]));
    out.push({ slug: m[1], name: decode(m[3]).trim(), icon: m[2], tags, kind });
  }
  return out;
}

if (process.argv[2] === '--test-traits') {
  console.log(JSON.stringify(parseTraits(fs.readFileSync(process.argv[3], 'utf8')), null, 1).slice(0, 5000));
  process.exit(0);
}
if (process.argv[2] === '--test') {
  const t = parseTree('x', fs.readFileSync(process.argv[3], 'utf8'));
  console.log(JSON.stringify(t, null, 1).slice(0, 3000), t.nodes.filter((n) => n.req).length);
  process.exit(0);
}
// Relie chaque compétence à l'objet de notre base (même nom) : prix et « possédée » dans l'app.
function linkItems(out) {
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'items_seed_en.json'), 'utf8'));
  const list = Array.isArray(seed) ? seed : Object.entries(seed.items || seed).map(([id, v]) => ({ id, ...v }));
  const byName = new Map(list.map((x) => [String(x.name_en || x.name || '').toLowerCase(), +x.id]));
  for (const s of out.skills) { const id = byName.get(s.name.toLowerCase()); if (id) s.itemId = id; }
}
if (process.argv[2] === '--link') {
  const out = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'builddata.json'), 'utf8'));
  linkItems(out);
  const json = JSON.stringify(out);
  for (const f of [path.join(__dirname, '..', 'data', 'builddata.json'), path.join(__dirname, '..', 'server', 'public', 'builddata.json')]) fs.writeFileSync(f, json);
  console.log('relié', out.skills.filter((x) => x.itemId).length, '/', out.skills.length);
  process.exit(0);
}
// Progression d'une compétence (tlidb, tableau « Progression ») : le texte de chaque niveau. Les nombres qui
// changent (span.text-mod) deviennent {0}, {1}… dans un modèle commun ; on garde leurs valeurs niveau par niveau.
function parseProg(html) {
  const i = html.indexOf('Progression /');
  if (i < 0) return null;
  const t = html.slice(i, html.indexOf('</table>', i));
  let rows = [...t.matchAll(/<tr><td>(\d+)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)];
  if (!rows.length) return null;
  // Niveaux : on s'arrête à 20 (le niveau max d'une compétence en jeu) ; les paliers des soutiens nobles / magnifiques restent tous.
  if (!/<th[^>]*>\s*Tier\s*<\/th>/i.test(t)) rows = rows.slice(0, 20);
  const clean = (h) => decode(h.replace(/&ndash;/g, '–').replace(/&mdash;/g, '—').replace(/&nbsp;/g, ' ').replace(/<e [^>]*>([\s\S]*?)<\/e>/g, '$1').replace(/<span class="text-mod">([\s\S]*?)<\/span>/g, '\u0001$1\u0002').replace(/<[^>]+>/g, '')).replace(/&nbsp;| /g, ' ').replace(/[ \t]+/g, ' ').trim(); // &amp;nbsp; : reste « &nbsp; » après decode
  const levels = rows.map((m) => {
    const cell = m[2];
    const eff = /<div data-source="damage_effective">([\s\S]*?)<\/div>/.exec(cell);
    const des = /<div data-source="des">([\s\S]*)<\/div>/.exec(cell);
    const body = des ? des[1] : cell.replace(/<div data-source="damage_effective">[\s\S]*?<\/div>/, '');
    const blocks = body.split(/<hr[^>]*>/).map((b) => b.split(/<br\s*\/?>|<\/div>\s*<div[^>]*>/).map(clean).filter(Boolean)).filter((b) => b.length);
    return { lv: +m[1], eff: eff ? clean(eff[1]) : null, blocks };
  });
  // Modèle commun : même texte à tous les niveaux une fois les nombres changeants retirés.
  const tplOf = (l) => { const vals = []; const tpl = l.blocks.map((b) => b.map((x) => x.replace(/\u0001([\s\S]*?)\u0002/g, (_, v) => { vals.push(v); return `{${vals.length - 1}}`; }))); return { tpl, vals }; };
  const first = tplOf(levels[0]);
  const same = levels.every((l) => JSON.stringify(tplOf(l).tpl) === JSON.stringify(first.tpl));
  const effs = levels.map((l) => l.eff);
  // Soutiens nobles / magnifiques : des paliers (2, 1, 0 ; 0 = le meilleur) au lieu de niveaux.
  const head = ((/<th[^>]*>\s*([^<]*?)\s*<\/th>/.exec(t) || [])[1] || '').toLowerCase();
  const out = { n: levels.length, eff: effs.some(Boolean) ? effs : null, ...(head === 'tier' ? { tier: true, lvs: levels.map((l) => l.lv) } : {}) };
  if (same) { out.tpl = first.tpl; out.vals = levels.map((l) => tplOf(l).vals); } else out.levels = levels.map((l) => l.blocks.map((b) => b.map((x) => x.replace(/\u0001|\u0002/g, '\u0001'))));
  return out;
}
// Stats de base de la carte d'une compétence (au niveau montré par la carte : 20, ou 5 pour les soutiens nobles /
// magnifiques, dont le palier ne change pas ces valeurs) : coût de mana, vitesse de lancer, temps de recharge,
// efficacité des dégâts ajoutés, multiplicateur de coût (soutiens), mana scellé, attribut principal, armes permises.
// Nombres seuls (Cooldown « 6 s » -> 6, « 110.0% » -> 110) ; un coût de mana en % reste un texte (« 5% »).
const STAT_KEYS = { 'Mana Cost': 'manaCost', 'Cast Speed': 'castSpeed', 'Attack Speed': 'attackSpeed', Cooldown: 'cooldown',
  'Effectiveness of added damage': 'effectiveness', 'Mana Cost Multiplier': 'manaMultiplier', 'Sealed Mana': 'sealedMana',
  'Main Stat': 'mainStat', Duration: 'duration', Charges: 'charges', 'Max Charges': 'charges' };
function parseStats(html) {
  const i = html.indexOf('popupItem');
  if (i < 0) return null;
  const card = html.slice(i, (html.indexOf('data-block="attrs2"', i) + 1 || html.indexOf('detailsNote', i) + 1 || i + 20000) - 1);
  const out = {};
  const lv = /<div class="level">\s*(\d+)\s*<\/div>/.exec(card);
  for (const m of card.matchAll(/<div class="d-flex justify-content-center">\s*<div>([^<]*)<\/div>\s*<div class="ps-2">([^<]*)<\/div>/g)) {
    const label = decode(m[1]).replace(/:\s*$/, '').trim(), v = decode(m[2]).trim();
    const k = STAT_KEYS[label] || label.replace(/[^A-Za-z]+(.)?/g, (x, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toLowerCase());
    if (!v || !k) continue;
    if (k === 'mainStat') out.mainStat = v.split(',').map((x) => x.trim()).filter(Boolean);
    else if (/^-?\d+(?:\.\d+)?\s*(?:s|%)?$/.test(v) && !(k === 'manaCost' && v.endsWith('%'))) out[k] = +parseFloat(v).toFixed(4);
    else out[k] = v;
  }
  const w = /<div class="fst-italic" data-block="weapon_restrict_description">([\s\S]*?)<\/div>/.exec(card);
  if (w) out.weapons = text(w[1]);
  if (!Object.keys(out).length) return null;
  return lv ? { level: +lv[1], ...out } : out;
}
// --skill-stats : ajoute ces stats (champ « stats ») aux fichiers server/public/skillprog/<slug>.json, d'après la copie
// locale des pages (data/tlidb-mirror/en, scripts/tlidb-mirror.js) ; sans requête. Les fichiers sans page gardent leurs stats.
if (process.argv[2] === '--skill-stats') {
  const zlib = require('zlib');
  const dir = path.join(__dirname, '..', 'server', 'public', 'skillprog');
  const mirror = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : path.join(__dirname, '..', 'data', 'tlidb-mirror');
  const pageOf = (slug) => path.join(mirror, 'en', 'pages', slug.replace(/[<>:"/\\|?*%]/g, (c) => '~' + c.charCodeAt(0).toString(16)) + '.html.gz');
  const count = {};
  let ok = 0, none = 0;
  for (const f of fs.readdirSync(dir)) {
    if (f === 'index.json' || !f.endsWith('.json')) continue;
    const file = path.join(dir, f);
    const p = JSON.parse(fs.readFileSync(file, 'utf8'));
    const pg = pageOf(p.slug || f.replace(/\.json$/, ''));
    if (!fs.existsSync(pg)) { none++; continue; }
    const st = parseStats(zlib.gunzipSync(fs.readFileSync(pg)).toString('utf8'));
    // Carte à paliers (tier) sans niveau en jeu (médiums d'activation ; pas les soutiens nobles / magnifiques, qui gardent
    // le niveau de leur carte) : celui de la page n'est pas gardé.
    if (st && p.tier && !/_(Noble|Magnificent)$/.test(String(p.slug || f.replace(/\.json$/, '')))) delete st.level;
    const { stats: old, ...rest } = p;
    const next = st ? { ...rest, stats: st } : rest;
    if (JSON.stringify(next) !== JSON.stringify(p)) fs.writeFileSync(file, JSON.stringify(next));
    if (st) { ok++; for (const k of Object.keys(st)) if (k !== 'level') count[k] = (count[k] || 0) + 1; }
  }
  console.log(`stats : ${ok} compétences, ${none} sans page dans la copie`, count);
  process.exit(0);
}
// --skill-prog : relit la page de chaque compétence et écrit server/public/skillprog/<slug>.json + index.json (nom -> slug).
if (process.argv[2] === '--skill-prog') {
  (async () => {
    const bd = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'server', 'public', 'builddata.json'), 'utf8'));
    const dir = path.join(__dirname, '..', 'server', 'public', 'skillprog');
    fs.mkdirSync(dir, { recursive: true });
    const index = {};
    const only = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : null;
    let ok = 0, miss = 0, mixed = 0;
    // Pages de liste en plus de builddata (soutiens magnifiques / nobles, médiums, modules, Tartare).
    const all = process.argv.includes('--extra') ? [] : bd.skills.map((x) => ({ slug: x.slug, name: x.name }));
    if (process.argv.includes('--extra')) Object.assign(index, fs.existsSync(path.join(dir, 'index.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')) : {});
    if (!only) for (const pg of ['Magnificent_Support_Skill', 'Noble_Support_Skill', 'Activation_Medium_Skill', 'Modularization_Skill', 'Tartarus_Skill', 'Origin_Tartarus_Skill']) {
      const h = await get(pg);
      let n = 0;
      for (const m of h.matchAll(/<div class="flex-grow-1 mx-2 my-1"><a [^>]*href="([^"#/]+)">([^<]+)<\/a>/g)) if (!all.some((x) => x.slug === m[1])) { all.push({ slug: m[1], name: decode(m[2]).trim() }); n++; }
      console.log(pg, n);
    }
    const skip = process.argv.includes('--new') ? new Set(fs.readdirSync(dir).map((f) => f.replace(/\.json$/, ''))) : new Set();
    for (const s of all) {
      if (only && !only.includes(s.slug)) continue;
      if (skip.has(s.slug)) { index[s.name.toLowerCase()] = s.slug; ok++; continue; }
      try {
        const html = await get(s.slug);
        const p = parseProg(html);
        if (!p) { miss++; console.log('sans progression', s.slug); continue; }
        if (!p.tpl) mixed++;
        const st = parseStats(html);
        fs.writeFileSync(path.join(dir, `${s.slug}.json`), JSON.stringify({ slug: s.slug, name: s.name, ...p, ...(st ? { stats: st } : {}) }));
        index[s.name.toLowerCase()] = s.slug;
        ok++;
      } catch (e) { miss++; console.log('erreur', s.slug, e.message); }
    }
    if (!only) fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index));
    console.log(`progression : ${ok} compétences (${mixed} au texte qui change), ${miss} sans`);
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
// Objets du jeu (monnaies, prismes, boussoles, cartes du destin…) : page tlidb de chaque objet du catalogue
// data/items_seed_en.json hors compétences et légendaires (déjà sur /data). Catégorie, lignes, description,
// sources d'obtention, saison, sections en plus (tableaux). Écrit server/public/goods.json (id -> fiche).
function parseGood(html) {
  const h1 = html.indexOf('<h1');
  if (h1 < 0) return null;
  const end = html.indexOf('Show Description', h1);
  const main = html.slice(h1, end > 0 ? end : undefined);
  const card = main.slice(0, Math.max(0, main.indexOf('<div class="col">', main.indexOf('popupItem') + 20)) || undefined);
  const clean = (x) => text(String(x).replace(/&ndash;/g, '–').replace(/&nbsp;/g, ' ')).replace(/%s/g, ' ').replace(/  +/g, ' ').trim();
  const tags = [...card.matchAll(/<span class="border p-1 mb-1 tag tlborder">([\s\S]*?)<\/span>/g)].map((m) => clean(m[1])).filter(Boolean);
  const blocks = [...card.matchAll(/<div data-block="([a-z0-9]+)">([\s\S]*?)<\/div>/g)]
    .map((m) => ({ k: m[1], lines: m[2].split(/<br\s*\/?>|<hr[^>]*>/).map(clean).filter(Boolean) })).filter((b) => b.lines.length);
  const ver = clean((/<div class="item_ver">([\s\S]*?)<\/div>/.exec(card) || [])[1] || '');
  const di = main.indexOf('Func_Tips_DropSource');
  const drops = di < 0 ? [] : [...main.slice(di, main.indexOf('</div>\n</div>', di)).matchAll(/<li>[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/g)].map((m) => clean(m[1])).filter(Boolean);
  // Sections en plus (onglets du bas : recettes, échanges, contenus…) : titre + lignes de tableau, 80 au plus.
  const extra = [];
  for (const m of html.slice(end > 0 ? end : h1).matchAll(/<div class="card-header">([^<]+?)\s*(?:\/\d+)?\s*<\/div>([\s\S]*?)(?=<div class="card-header">|<footer)/g)) {
    const title = clean(m[1]);
    if (!title || /^Info$/i.test(title) || title === clean((/<h1>([\s\S]*?)<\/h1>/.exec(main) || [])[1] || '')) continue;
    const rows = [...m[2].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => clean(c[1])).filter(Boolean).join(' · ')).filter(Boolean);
    const items = rows.length ? rows : [...m[2].matchAll(/<div class="flex-grow-1 mx-2 my-1">([\s\S]*?)<\/div><\/div><\/div>/g)].map((r) => clean(r[1].replace(/<\/div><div>/g, ' · '))).filter(Boolean);
    if (items.length) extra.push({ title, rows: items.slice(0, 80), more: Math.max(0, items.length - 80) });
  }
  return { tags, blocks, ver, drops, extra };
}
if (process.argv[2] === '--goods') {
  (async () => {
    const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'items_seed_en.json'), 'utf8')).items;
    const SKIP = new Set(['主动技能', '辅助技能', '崇高辅助技能', '华贵辅助技能', '被动技能', '触媒技能', '塔罗斯技能', '始源塔罗斯技能', '传奇装备']);
    const file = path.join(__dirname, '..', 'server', 'public', 'goods.json');
    const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    const out = process.argv.includes('--resume') ? { ...prev } : {};
    let ok = 0, miss = 0;
    for (const it of seed) {
      if (SKIP.has(it.type_cn) || !it.name_en || out[it.id]) continue;
      const slugs = [...new Set([it.url_en ? decodeURIComponent(it.url_en.replace(/^.*\/en\//, '')) : null, it.name_en.replace(/[:'’!?,.()\[\]]/g, '').trim().replace(/\s+/g, '_')].filter(Boolean))];
      let g = null, used = null;
      for (const sl of slugs) {
        // D'abord notre copie locale de tlidb (scripts/tlidb-mirror.js) : pas de requête si la page y est.
        const mf = path.join(__dirname, '..', 'data', 'tlidb-mirror', 'en', 'pages', sl.replace(/[<>:"/\\|?*%]/g, (c) => '~' + c.charCodeAt(0).toString(16)) + '.html.gz');
        if (fs.existsSync(mf)) { g = parseGood(require('zlib').gunzipSync(fs.readFileSync(mf)).toString('utf8')); if (g) { used = sl; break; } continue; }
        if (process.argv.includes('--offline')) continue;
        try {
          const res = await fetch(BASE + encodeURIComponent(sl), { headers: UA, signal: AbortSignal.timeout(30000) });
          await sleep(400);
          if (!res.ok) continue;
          g = parseGood(await res.text());
          if (g) { used = sl; break; }
        } catch { await sleep(2000); }
      }
      if (!g) { miss++; console.log('introuvable', it.id, it.name_en); if (prev[it.id]) out[it.id] = prev[it.id]; continue; }
      out[it.id] = { slug: used, ...g };
      ok++;
      if (ok % 50 === 0) { fs.writeFileSync(file, JSON.stringify(out)); console.log(ok, 'objets'); }
    }
    fs.writeFileSync(file, JSON.stringify(out));
    console.log(`objets : ${ok} lus, ${miss} introuvables, ${Object.keys(out).length} dans goods.json`);
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
// --heroes : relit seulement les pages des héros (traits, icônes, effets) et garde le reste de builddata.json.
if (['--talent-info', '--skill-prog', '--skill-stats', '--goods'].includes(process.argv[2])) { /* plus haut */ } else if (process.argv[2] === '--heroes') {
  (async () => {
    const file = path.join(__dirname, '..', 'data', 'builddata.json');
    const out = JSON.parse(fs.readFileSync(file, 'utf8'));
    const descs = heroDescs(await get('Hero'));
    for (const h of out.heroes) {
      if (descs[h.slug]) h.desc = descs[h.slug];
      h.traits = parseTraits(await get(h.slug));
      console.log(`${(h.hero + ' | ' + h.name).padEnd(40)} ${h.traits.length} traits, ${h.traits.filter((t) => !/^https?:/.test(t.icon)).length} sans icône`);
    }
    const json = JSON.stringify(out);
    for (const f of [file, path.join(__dirname, '..', 'server', 'public', 'builddata.json')]) fs.writeFileSync(f, json);
    console.log('écrit builddata.json');
  })().catch((e) => { console.error(e.message); process.exit(1); });
} else (async () => {
  const out = { source: 'tlidb.com', fetchedAt: new Date().toISOString(), heroes: [], trees: [], skills: [] };

  // Arbres : 6 dieux puis les professions.
  const talent = await get('Talent');
  // La liste des professions suit le champ de recherche (le haut de page répète les onglets).
  const from = talent.indexOf('filterClick', talent.indexOf('rightside_banner'));
  const blk = talent.slice(from, talent.indexOf('Core Talent Node /', from));
  for (const m of blk.matchAll(/<img src="([^"]+)"[^>]*\/><\/div><div class="flex-grow-1 mx-2 my-1"><a href="([A-Za-z_]+)">([^<]+)<\/a><br\/>([\s\S]*?)<\/div><\/div><\/div>/g)) {
    const info = text(m[4].replace(/<br\/>/g, ' | '));
    const god = /Main Stats/.test(info);
    const tags = ((/Tags:\s*([^|]+)/.exec(info) || [])[1] || '').split(',').map((x) => x.trim()).filter(Boolean);
    const parent = god ? null : ((/(?:Servant of|^)\s*((?:God|Goddess) of \w+)/.exec(info) || [])[1] || null);
    const tree = { slug: m[2], name: decode(m[3]).trim(), god, parent, tags, about: aboutOf(info), icon: m[1], ...parseTree(m[2], await get(m[2])) };
    out.trees.push(tree);
    console.log(`${tree.name.padEnd(22)} ${tree.nodes.length} nœuds, ${tree.core.length} principaux${parent ? ' (' + parent + ')' : ''}`);
  }

  // Héros : un trait au choix par niveau requis.
  const hero = await get('Hero');
  const hb = hero.slice(hero.indexOf('Hero /'));
  for (const m of hb.matchAll(/<a href="([A-Za-z_\-']+)"[^>]*>([^<]*\|[^<]*)<\/a>/g)) {
    const [who, trait] = decode(m[2]).split('|').map((x) => x.trim());
    const h = { slug: m[1], name: trait, hero: who.replace(/:$/, ''), ...(heroDescs(hero)[m[1]] ? { desc: heroDescs(hero)[m[1]] } : {}), traits: parseTraits(await get(m[1])) };
    out.heroes.push(h);
    console.log(`${(h.hero + ' | ' + h.name).padEnd(40)} ${h.traits.length} traits`);
  }

  // Compétences.
  for (const [page, kind] of [['Active_Skill', 'active'], ['Support_Skill', 'support'], ['Passive_Skill', 'passive']]) {
    const list = parseSkills(await get(page), kind);
    out.skills.push(...list);
    console.log(`${page.padEnd(22)} ${list.length}`);
  }

  linkItems(out);
  const json = JSON.stringify(out);
  for (const f of [path.join(__dirname, '..', 'data', 'builddata.json'), path.join(__dirname, '..', 'server', 'public', 'builddata.json')]) fs.writeFileSync(f, json);
  console.log('écrit builddata.json', Math.round(json.length / 1024), 'Ko');
})().catch((e) => { console.error(e.message); process.exit(1); });
