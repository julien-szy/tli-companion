// Transforme une session de farm terminée en « fiche stratégie » autonome :
// c'est ce document qui est sauvegardé localement et, si le joueur accepte, partagé.
// Il ne contient aucun identifiant de joueur.
const crypto = require('crypto');
const { isHardcoreSeason, cleanLine } = require('./tracker');
const { FE_ID } = require('./parser');

const REPORT_VERSION = 1;

// La session est déjà fermée dans le tracker : on la remet le temps du calcul, pour garder les prix choisis pour elle.
function buildReport(sess, tracker, opts) {
  const cur = tracker.session;
  tracker.session = sess;
  try { return makeReport(sess, tracker, opts); } finally { tracker.session = cur; }
}
function makeReport(sess, tracker, { appVersion, title = '' } = {}) {
  const runs = sess.runs.slice().reverse(); // ordre chronologique
  const added = tracker.addedLines(sess);
  const lootV = tracker.lootValueOf(sess.loot) + tracker.addedValue(added) + tracker.copiesGap(tracker.copies(sess));
  const costV = tracker.valueOf(sess.cost);
  const otherV = tracker.gainValueOf(sess.other);
  const profit = lootV + costV;
  // Les pauses (bouton ou AFK automatique) ne comptent pas dans la durée de la session.
  const realMs = Math.max(0, sess.endedAt - sess.startedAt - (sess.pausedMs || 0));
  const mapMs = runs.reduce((a, r) => a + tracker.runMs(r), 0); // sans les pauses
  const perHour = (ms) => (ms > 60000 ? profit / (ms / 3600000) : 0);
  // Temps par mode à part (Tartarus, Vorax, Arcana…), pour la fiche de la session.
  const modeTimes = {};
  for (const r of runs) tracker.runModes(r, sess.endedAt, modeTimes);

  // Héros le plus joué pendant la session
  const heroCount = {};
  for (const r of runs) if (r.heroId != null) heroCount[r.heroId] = (heroCount[r.heroId] || 0) + 1;
  const heroId = Object.keys(heroCount).sort((a, b) => heroCount[b] - heroCount[a])[0] ?? tracker.heroId;

  // Cartes regroupées par nom (balise) : combien, profit moyen
  const maps = {};
  for (const r of runs) {
    const sum = tracker.runSummary(r);
    const m = (maps[r.name] = maps[r.name] || { name: r.name, runs: 0, profit: 0, durationMs: 0, areaIds: {}, zones: {} });
    m.runs++; m.profit += sum.profit; m.durationMs += sum.durationMs;
    // Carte précise : 1re zone de la run (« Glacial Abyss - Singing Sand » -> « Singing Sand »).
    const z = r.zones && r.zones[0];
    if (z && z !== r.name && z.includes(' - ')) { const place = z.split(' - ').slice(1).join(' - '); m.zones[place] = (m.zones[place] || 0) + 1; }
    if (r.node) m.areaIds[r.node.areaId] = (m.areaIds[r.node.areaId] || 0) + 1;
  }

  // Modificateurs : fréquence moyenne par carte (talents Netherrealm, compas, sondes...)
  const modTotals = {};
  let runsWithMods = 0;
  for (const r of runs) {
    if (!r.modifiers || !Object.keys(r.modifiers).length) continue;
    runsWithMods++;
    for (const id in r.modifiers) modTotals[id] = (modTotals[id] || 0) + r.modifiers[id];
  }
  const descs = tracker.meta.data.affixDesc || {};
  const modifiers = Object.keys(modTotals).map((id) => ({
    id: +id,
    desc: descs[id] || null,
    perMap: runsWithMods ? modTotals[id] / runsWithMods : 0,
  })).sort((a, b) => b.perMap - a.perMap);

  const usedIds = new Set([...Object.keys(sess.loot), ...Object.keys(sess.cost)]);
  const prices = {};
  // Envoyés avec une session publiée : prix du marché, jamais un prix tapé par le joueur.
  tracker.withMarket(() => { for (const id of usedIds) prices[id] = tracker.unitPrice(+id); });

  // Mode de jeu : Hardcore si la plupart des cartes ont été jouées avec un perso de la saison Hardcore
  // (null = inconnu, sessions d'avant la 1.1.16 ou saison pas encore lue dans le log).
  const seasons = runs.map((r) => r.seasonId).filter((v) => v != null);
  const hcRuns = seasons.filter(isHardcoreSeason).length;
  const hardcore = seasons.length ? hcRuns * 2 > seasons.length : (tracker.seasonId != null ? isHardcoreSeason(tracker.seasonId) : null);

  return {
    version: REPORT_VERSION,
    id: crypto.randomUUID(),
    hardcore,
    seasonId: seasons[0] ?? tracker.seasonId ?? null,
    appVersion,
    title,
    startedAt: sess.startedAt,
    endedAt: sess.endedAt,
    hero: heroId != null ? { id: +heroId, name: tracker.heroName(+heroId) } : null,
    totals: {
      profit, loot: lootV, cost: costV, other: otherV,
      realMs, mapMs, runs: runs.length,
      perHourReal: perHour(realMs), perHourMap: perHour(mapMs),
      avgPerMap: runs.length ? profit / runs.length : 0,
      avgMapMs: runs.length ? mapMs / runs.length : 0,
      netWorthStart: sess.netWorthStart, netWorthEnd: sess.netWorthEnd,
      // Temps hors carte : actif (entre les cartes) / AFK (pauses > 3 min sans activité).
      afkMs: Math.min(Math.max(0, realMs - mapMs), sess.afkMs || 0),
      hubMs: Math.max(0, realMs - mapMs - Math.min(Math.max(0, realMs - mapMs), sess.afkMs || 0)),
      minLootValue: +tracker.settings.minLootValue || 0,
      maxLootValue: +tracker.settings.maxLootValue || 0,
      taxRate: tracker.taxRate(), // valeurs après taxe de l'hôtel des ventes (0 = prix plein)
      pausedMs: sess.pausedMs || 0,
      modes: Object.entries(modeTimes).map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms),
    },
    strategy: {
      maps: Object.values(maps).sort((a, b) => b.runs - a.runs),
      consumables: tracker.itemList(sess.cost).filter((i) => i.qty < 0)
        .map((i) => ({ ...i, perMap: runs.length ? -i.qty / runs.length : 0 })),
      modifiers: modifiers.slice(0, 80),
    },
    loot: slateLoot(tracker, marketLoot(tracker, sess.loot)).concat(addedLoot(tracker, sess)).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)), // tout le loot (liste et export CSV de la fiche ; le site n'en garde que 120)
    runs: runs.map((r) => {
      const s = tracker.runSummary(r);
      return {
        name: s.name, node: s.node, startedAt: s.startedAt, durationMs: s.durationMs,
        loot: s.loot, cost: s.cost, profit: s.profit,
        top: s.items.filter((i) => i.qty > 0).slice(0, 5).map((i) => ({ id: i.id, qty: i.qty, value: i.value, ...(i.added ? { added: true } : {}), ...(i.copy ? { copy: true } : {}) })),
        items: Object.fromEntries(Object.entries(r.loot).filter(([, q]) => q > 0)), // pour recalculer après un prix modifié
        modifiers: r.modifiers || {},
      };
    }),
    copies: tracker.copyList().map((c) => ({ key: c.key, id: c.id, ts: c.ts, run: c.run, zone: c.zone })),
    prices,
  };
}

// Loot de la fiche. Objet dont le prix vient du joueur (prix manuel, prix de la session) ou est un prix ancien : on garde aussi sa
// valeur au prix du marché (mUnit, mValue), seule utilisée dans les stats partagées.
function marketLoot(tracker, loot) {
  const list = tracker.itemList(loot);
  const market = new Map(tracker.withMarket(() => tracker.itemList(loot)).map((i) => [i.id, i]));
  for (const i of list) {
    if (i.source !== 'manuel' && i.source !== 'session' && i.source !== 'ancien') continue;
    const m = market.get(i.id);
    i.mUnit = m ? m.unit : 0; i.mValue = m ? m.value : 0;
    // Prix choisi pendant la session : « Revenir au prix auto » dans la fiche reprend le prix du marché.
    if (i.source === 'session') { i.edited = true; i.price = i.sp; i.oUnit = i.mUnit; i.oValue = i.mValue; i.oIgnored = !!(m && m.ignored); }
    delete i.sp;
  }
  return list;
}

// Ardoises qui ont leur propre prix : une ligne chacune (copy), sorties de la ligne commune. Celle-ci reste avec une
// quantité 0 si elles en ont toutes un : elle garde le prix normal, pour pouvoir y revenir.
function slateLoot(tracker, list) {
  const own = tracker.copyList().filter((c) => c.own);
  for (const c of own) {
    const row = list.find((i) => i.id === c.id && !i.copy && i.qty > 0);
    if (row) list.push(takeCopy(row, c, { price: c.price, unit: c.unit, value: c.value, ignored: c.ignored }));
  }
  return list;
}
// Valeur d'un exemplaire de la ligne commune, au prix de la fiche et au prix du marché.
const eachOf = (i) => (i.ignored ? 0 : i.unit);
const marketEach = (i) => (i.mValue == null ? eachOf(i) : i.qty > 0 ? i.mValue / i.qty : i.mEach || 0);
function resize(i, d) {
  const m = marketEach(i);
  i.qty += d; i.value = i.qty * eachOf(i);
  if (i.mValue != null) { i.mValue = i.qty * m; i.mEach = m; }
  if (i.oValue != null) i.oValue = i.oIgnored ? 0 : i.qty * i.oUnit;
}
function takeCopy(row, c, v) {
  const line = { id: row.id, name: row.name, img: row.img, qty: 1, copy: true, edited: true, key: c.key, run: c.run,
    mUnit: row.mUnit != null ? row.mUnit : row.unit, mValue: marketEach(row), ...v };
  if (!line.ignored) delete line.ignored;
  resize(row, -1);
  return line;
}

// Lignes ajoutées pendant la session (à la main, ou légendaire choisi par le joueur) : mêmes entrées « added » que
// l'ajout après coup, avec la carte où elles comptent (run = heure de début de la carte).
function addedLoot(tracker, sess) {
  const line = (e, run) => {
    const { id, name, img, qty, unit, price, value, ignored, key, oldDays } = tracker.addedItem(e);
    return { id, name, img, qty, unit, price, value, added: true, key, ...(ignored ? { ignored } : {}), ...(oldDays ? { oldDays } : {}), ...(run ? { run: run.startedAt } : {}) };
  };
  return (sess.added || []).map((e) => line(e)).concat(...sess.runs.map((r) => (r.added || []).map((e) => line(e, r))));
}

// ---------- Modifications après coup (prix d'un drop, loot ajouté à la main) ----------
// Le prix tapé est un prix de vente : la taxe de l'hôtel des ventes s'applique comme pour le reste du loot.
const sellUnit = (r, price, id) => (+id === FE_ID ? price : price * (1 - ((r.totals && r.totals.taxRate) || 0)));
// Ligne ajoutée pendant une carte : sa valeur est aussi dans cette carte.
const inRun = (i, delta) => (i.run ? (run) => (run.startedAt === i.run ? delta : 0) : null);

// Quantité de la ligne commune dans une carte (sans les ardoises qui ont leur propre prix).
const commonIn = (r, run, id) => ((run.items && run.items[id]) || 0) - (r.loot || []).filter((x) => x.copy && x.id === +id && x.run === run.startedAt).length;

function applyDelta(r, delta, perRun) {
  const t = r.totals;
  t.loot += delta; t.profit += delta;
  t.perHourReal = t.realMs > 60000 ? t.profit / (t.realMs / 3600000) : 0;
  t.perHourMap = t.mapMs > 60000 ? t.profit / (t.mapMs / 3600000) : 0;
  t.avgPerMap = t.runs ? t.profit / t.runs : 0;
  if (!perRun) return;
  const byMap = {};
  for (const run of r.runs || []) {
    const d = perRun(run);
    if (!d) continue;
    run.loot += d; run.profit += d;
    byMap[run.name] = (byMap[run.name] || 0) + d;
  }
  for (const m of (r.strategy && r.strategy.maps) || []) if (byMap[m.name]) m.profit += byMap[m.name];
}

// Prix d'un objet du loot pour cette session seulement (null = prix d'origine).
function setReportPrice(r, id, price) {
  const reset = price == null || price === '' || !Number.isFinite(+price) || +price < 0;
  // « Appliquer à toutes » remplace aussi les prix donnés un par un.
  if (!reset) for (const c of (r.loot || []).filter((x) => x.copy && x.id === +id)) setReportCopyPrice(r, c.key, null);
  const i = commonRow(r, id);
  if (!i) return false;
  if (i.oUnit == null) {
    i.oUnit = i.unit; i.oValue = i.value; i.oIgnored = !!i.ignored;
    if (i.mValue == null) { i.mEach = eachOf(i); i.mUnit = i.unit; i.mValue = i.value; }
  }
  const oldUnit = i.ignored ? 0 : i.unit, oldValue = i.value;
  if (reset) {
    i.unit = i.oUnit; i.value = i.oValue;
    if (i.oIgnored) i.ignored = true; else delete i.ignored;
    delete i.edited; delete i.oUnit; delete i.oValue; delete i.oIgnored;
  } else {
    i.unit = sellUnit(r, +price, i.id); i.value = i.qty * i.unit; i.edited = true; i.price = +price;
    delete i.ignored;
  }
  if (!i.edited) delete i.price;
  const newUnit = i.ignored ? 0 : i.unit;
  applyDelta(r, i.value - oldValue, (run) => commonIn(r, run, i.id) * (newUnit - oldUnit));
  r.loot.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return true;
}
// Ligne d'un objet au prix commun (quantité 0 : toutes ses ardoises ont leur propre prix).
function commonRow(r, id) {
  const copies = (r.loot || []).some((x) => x.copy && x.id === +id);
  return (r.loot || []).find((x) => x.id === +id && !x.added && !x.copy && (x.qty > 0 || (copies && x.qty === 0)));
}

// Ardoises d'une session enregistrée, avec le prix de chacune (null = prix commun). Fiche d'une version d'avant :
// exemplaires retrouvés d'après le loot de chaque carte.
function reportCopies(r, id) {
  const row = commonRow(r, id);
  if (!row || !isSlateRow(row)) return [];
  let list = (r.copies || []).filter((c) => c.id === +id);
  if (!r.copies) {
    for (const run of r.runs || []) for (let k = 0; k < ((run.items && run.items[id]) || 0); k++) list.push({ key: `${run.startedAt}-${id}-${k}`, id: +id, ts: run.startedAt, run: run.startedAt, zone: run.name });
  }
  const own = new Map(r.loot.filter((x) => x.copy).map((x) => [x.key, x]));
  return list.map((c) => ({ ...c, price: own.has(c.key) ? own.get(c.key).price : null })).sort((a, b) => b.ts - a.ts);
}
// Numéros des ardoises : 26xxxx, et les légendaires sans base d'équipement en 1xxx (les bases n'ont pas de nom, donc
// jamais de ligne dans une fiche).
const isSlateRow = (i) => (i.id >= 1000 && i.id < 2000) || (i.id >= 260000 && i.id < 270000);
// Prix d'un seul exemplaire (null = retour au prix commun).
function setReportCopyPrice(r, key, price) {
  const cur = (r.loot || []).find((x) => x.copy && x.key === key);
  const ids = new Set((r.loot || []).filter((x) => !x.added).map((x) => x.id));
  const c = cur || [].concat(...[...ids].map((id) => reportCopies(r, id))).find((x) => x.key === key);
  if (!c) return false;
  const row = commonRow(r, c.id), none = price == null || price === '', p = none ? null : cleanLine(1, price).price;
  if (!row || (!none && p == null) || (!cur && (none || row.qty < 1))) return none && !cur;
  let delta;
  if (none) {
    r.loot.splice(r.loot.indexOf(cur), 1);
    resize(row, 1);
    delta = eachOf(row) - cur.value;
  } else {
    const unit = sellUnit(r, p, c.id);
    delta = unit - (cur ? cur.value : eachOf(row));
    if (cur) { Object.assign(cur, { price: p, unit, value: unit }); delete cur.ignored; }
    else r.loot.push(takeCopy(row, c, { price: p, unit, value: unit }));
  }
  applyDelta(r, delta, inRun(c, delta));
  r.loot.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return true;
}

// Loot ajouté à la main (objet que le log n'a pas vu, légendaire…). Il ne compte jamais dans les stats partagées.
function addReportLoot(r, it) {
  const qty = Math.max(1, Math.round(+it.qty || 1));
  const price = Math.max(0, +it.price || 0);
  const unit = sellUnit(r, price, it.id);
  r.loot = r.loot || [];
  r.loot.push({ id: +it.id, name: it.name, img: it.img || null, qty, unit, price, value: qty * unit, added: true, key: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) });
  applyDelta(r, qty * unit);
  r.loot.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}
function removeReportLoot(r, key) {
  const k = (r.loot || []).findIndex((x) => x.added && x.key === key);
  if (k < 0) return false;
  const [i] = r.loot.splice(k, 1);
  applyDelta(r, -i.value, inRun(i, -i.value));
  return true;
}
// Quantité et prix d'un loot ajouté à la main.
function editReportLoot(r, key, patch = {}) {
  const i = (r.loot || []).find((x) => x.added && x.key === key);
  const v = cleanLine(patch.qty, patch.price);
  if (!i || (v.qty == null && v.price == null)) return false;
  const old = i.value;
  if (v.qty != null) i.qty = v.qty;
  if (v.price != null) { i.price = v.price; i.unit = sellUnit(r, v.price, i.id); delete i.ignored; delete i.oldDays; }
  i.value = i.ignored ? 0 : i.qty * i.unit;
  applyDelta(r, i.value - old, inRun(i, i.value - old));
  r.loot.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return true;
}

// Ardoises qui ont leur propre prix, remises dans la ligne commune au prix du marché.
function mergeCopies(loot) {
  for (const c of loot.filter((x) => x.copy)) {
    const row = loot.find((x) => x.id === c.id && !x.copy);
    if (!row) { delete c.copy; continue; }
    if (row.mValue == null) { row.mEach = eachOf(row); row.mUnit = row.unit; row.mValue = row.value; }
    loot.splice(loot.indexOf(c), 1);
    resize(row, 1);
  }
  return loot;
}

// Chiffres envoyés dans les stats partagées : prix du marché seulement, sans les loots ajoutés à la main.
function sharedView(r) {
  const loot = mergeCopies((r.loot || []).filter((i) => !i.added).map((i) => ({ ...i })));
  let diff = 0;
  for (const i of r.loot || []) diff += i.added ? i.value : (i.mValue != null ? i.value - i.mValue : 0);
  const profit = r.totals.profit - diff;
  return {
    profit, perHour: r.totals.realMs > 60000 ? profit / (r.totals.realMs / 3600000) : 0,
    loot: loot.map((i) => ({ ...i, unit: i.mUnit != null ? i.mUnit : i.unit, value: i.mValue != null ? i.mValue : i.value })),
  };
}

// Session publiée sur le site : même règle que les stats partagées (prix du marché, sans le loot ajouté à la
// main), cartes et totaux recalculés en conséquence.
function publicView(r) {
  const c = JSON.parse(JSON.stringify(r));
  const slates = {}; // ardoises qui ont leur propre prix : id -> valeur au prix du marché
  const unitOf = {}; // prix du marché des objets dont le joueur a changé le prix
  for (const i of c.loot || []) {
    if (i.added) { applyDelta(c, -i.value, inRun(i, -i.value)); continue; }
    if (i.copy) { slates[i.id] = i.mValue; applyDelta(c, i.mValue - i.value, inRun(i, i.mValue - i.value)); continue; }
    if (i.mValue == null) continue;
    const oldUnit = eachOf(i), newUnit = marketEach(i);
    applyDelta(c, i.mValue - i.value, (run) => commonIn(c, run, i.id) * (newUnit - oldUnit));
    unitOf[i.id] = newUnit;
  }
  for (const run of c.runs || []) if (run.top) run.top = run.top.filter((x) => !x.added).map((x) => (x.id in unitOf ? { ...x, value: x.qty * unitOf[x.id] } : x));
  // Meilleurs drops d'une carte : ses ardoises en une seule ligne, au prix du marché.
  for (const run of c.runs || []) for (const x of run.top || []) {
    const row = x.copy && !(x.id in slates) && commonRow(c, x.id);
    if (row) slates[x.id] = marketEach(row);
  }
  for (const run of c.runs || []) for (const id in slates) {
    if (!run.top || !run.top.some((x) => x.id === +id)) continue;
    const qty = (run.items && run.items[id]) || 0;
    run.top = run.top.filter((x) => x.id !== +id).concat({ id: +id, qty, value: qty * slates[id] }).sort((a, b) => b.value - a.value);
  }
  c.loot = mergeCopies((c.loot || []).filter((i) => !i.added));
  for (const i of c.loot) {
    if (i.mValue == null) continue;
    i.unit = i.mUnit; i.value = i.mValue;
    if (i.qty && !i.mValue && i.mUnit) i.ignored = true; else delete i.ignored;
    for (const k of ['mUnit', 'mValue', 'mEach', 'oUnit', 'oValue', 'oIgnored', 'edited', 'price', 'oldDays']) delete i[k];
  }
  delete c.copies;
  c.loot.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  return c;
}

module.exports = { buildReport, REPORT_VERSION, setReportPrice, setReportCopyPrice, reportCopies, addReportLoot, removeReportLoot, editReportLoot, sharedView, publicView };
