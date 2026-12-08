// Faits simples tirés d'un build, pour la visionneuse (/b/<id>, viewer.js) : rien n'est deviné ni calculé par une IA.
// - skillFacts : ce que disent les tags de la compétence principale (builddata.json) : attaque, sort ou invocation,
//   mêlée ou distance, éléments, projectiles. Ce sont les tags de la compétence, pas les conversions du build.
// - strengths : points forts lus dans le panneau de stats que TorchOfBuilding écrit dans le code (reported), avec des
//   seuils fixes et les valeurs elles-mêmes (résistances toutes au max, blocage, esquive).
// - gearCost : coût estimé de l'équipement porté avec les prix du site (/api/prices/table, catégorie gear) : seuls les
//   objets légendaires (nom unique) sont cotés, au prix médian de l'objet (affixes et corrosion non comptés). Le reste
//   (objets rares aux affixes variables, membres de Vorax…) est « prix inconnu », jamais inventé.
// Chargé dans la page avant viewer.js (window.BuildFacts) et par les tests (require).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BuildFacts = api;
}(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const ELEMENTS = ['Physical', 'Fire', 'Cold', 'Lightning', 'Erosion'];
  const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const norm = (s) => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

  // Compétence principale d'une variante : skills.main, sinon la première active nommée.
  function mainSkillOf(v) {
    const sk = obj(v && v.skills);
    if (typeof sk.main === 'string' && sk.main) return sk.main;
    return ((Array.isArray(sk.active) ? sk.active : []).find((s) => s && s.name) || {}).name || '';
  }

  // { skill, kind: 'attack'|'spell'|'summon'|null, delivery: 'melee'|'ranged'|null, elements: [...], projectile }
  // ou null si la compétence n'est pas dans skills (builddata.json). kind et delivery restent null quand les tags ne
  // tranchent pas (ex. Attack et Spell ensemble).
  function skillFacts(name, skills) {
    if (!name) return null;
    const s = (Array.isArray(skills) ? skills : []).find((x) => x && norm(x.name) === norm(name));
    if (!s || !Array.isArray(s.tags)) return null;
    const has = (t) => s.tags.includes(t);
    const kinds = [has('Attack') && 'attack', has('Spell') && 'spell', has('Summon') && 'summon'].filter(Boolean);
    const melee = has('Melee'), ranged = has('Ranged');
    return {
      skill: s.name,
      kind: kinds.length === 1 ? kinds[0] : null,
      delivery: melee && !ranged ? 'melee' : ranged && !melee ? 'ranged' : null,
      elements: ELEMENTS.filter(has).map((e) => e.toLowerCase()),
      projectile: has('Projectile'),
    };
  }

  // Points forts lus dans reported.loadouts[i].summary (TorchOfBuilding 0.12+). [{ key, value? }] :
  //   resCapped : feu, froid, foudre et érosion toutes à leur maximum ;
  //   block : blocage des attaques et/ou des sorts d'au moins 50 % (value : { attack, spell }) ;
  //   evade : chance d'esquive d'au moins 50 % (value).
  function strengths(summary) {
    const s = obj(summary), df = obj(s.defence), rs = obj(df.resistances);
    const out = [];
    const res = ['fire', 'cold', 'lightning', 'erosion'].map((k) => obj(rs[k]));
    if (res.every((r) => isNum(r.value) && isNum(r.max) && r.max > 0 && r.value >= r.max)) out.push({ key: 'resCapped' });
    const ab = isNum(df.attack_block) ? df.attack_block : 0, sb = isNum(df.spell_block) ? df.spell_block : 0;
    if (ab >= 50 || sb >= 50) out.push({ key: 'block', value: { attack: ab, spell: sb } });
    if (isNum(df.evade_chance) && df.evade_chance >= 50) out.push({ key: 'evade', value: df.evade_chance });
    return out;
  }

  // Coût de l'équipement porté. items : objets portés ({ slot, name, craft }) ; prices : items de /api/prices/table
  // ({ id, name, price, cat, stale }) ; isLegendary(item) : objet légendaire (nom unique). Rend
  // { total, rows: [{ slot, name, id?, price?, stale?, unknown? }], priced, unknown, stale } ; total = somme des prix
  // connus (null si aucun).
  function gearCost(items, prices, isLegendary = (it) => !!(it && it.craft && it.craft.kind === 'legendary')) {
    const byName = new Map();
    for (const p of Array.isArray(prices) ? prices : []) {
      if (!p || p.cat !== 'gear' || !isNum(p.price) || p.price < 0 || !p.name) continue;
      const k = norm(p.name);
      // Même nom deux fois : le prix frais avant l'ancien.
      const had = byName.get(k);
      if (!had || (had.stale && !p.stale)) byName.set(k, p);
    }
    const rows = [];
    let total = 0, priced = 0, unknown = 0, stale = 0;
    for (const it of Array.isArray(items) ? items : []) {
      if (!it || !it.name) continue;
      const p = isLegendary(it) ? byName.get(norm(it.name)) : null;
      if (p) {
        rows.push({ slot: it.slot || '', name: it.name, id: p.id, price: p.price, stale: !!p.stale });
        total += p.price; priced++;
        if (p.stale) stale++;
      } else {
        rows.push({ slot: it.slot || '', name: it.name, unknown: true });
        unknown++;
      }
    }
    // Objets cotés d'abord, du plus cher au moins cher ; puis ceux sans prix, dans leur ordre.
    rows.sort((a, b) => (a.unknown ? 1 : 0) - (b.unknown ? 1 : 0) || (b.price || 0) - (a.price || 0));
    return { total: priced ? total : null, rows, priced, unknown, stale };
  }

  // Lien vers la page de prix d'un objet (/prices/<id>), ou null.
  const priceHref = (id) => (Number.isInteger(id) && id > 0 ? `/prices/${id}` : null);

  return { mainSkillOf, skillFacts, strengths, gearCost, priceHref, ELEMENTS };
}));
