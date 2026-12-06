// HUD modulable (src/hud.js) : blocs détachables, réglages (et reprise de l'ancien bloc « Oasis stock » détaché),
// règles d'affichage des fenêtres, état envoyé, aimant et fenêtres ramenées dans l'écran.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Hud = require('../src/hud');
const I18N = require('../src/i18n');

// Chaque info de « Contenu du widget » est dans un seul bloc, et chaque bloc a un élément dans le widget.
const KEYS = ['barPerHour', 'now', 'session', 'perHour', 'maps', 'avg', 'avgTime', 'cost', 'total', 'tartarus', 'sandlord', 'sandgoods', 'drops'];
const all = Hud.PANES.flatMap((p) => p.keys);
assert.deepStrictEqual([...all].sort(), [...KEYS].sort(), 'toutes les infos, chacune une fois');
const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'overlay.html'), 'utf8');
for (const p of Hud.PANES) assert.ok(html.includes(`data-pane="${p.id}"`), 'bloc dans le widget : ' + p.id);
// Textes dans les 4 langues : nom de chaque bloc, boutons, raccourci.
for (const lang of Object.keys(I18N.LANGS)) {
  for (const k of [...Hud.PANES.map((p) => 'hud.p.' + p.id), 'hud.edit', 'hud.editStop', 'hud.done', 'hud.attachAll', 'hud.inWin', 'hud.empty', 'hud.help', 'hud.helpNone', 'sc.E', 'hud.orderTitle', 'hud.orderHint', 'hud.grip', 'hud.tagWin', 'hud.tagHidden', 'hud.up', 'hud.down', 'hud.orderReset', 'hud.orderHelp']) {
    assert.ok(I18N.STR[lang][k], `${lang} : ${k}`);
  }
}
assert.ok(I18N.SC_KEYS.includes('E'), 'raccourci « Disposer le HUD »');

// Réglages : vides par défaut ; ancien bloc « Oasis stock » détaché (2.4.5) repris ; valeurs bornées.
assert.deepStrictEqual(Hud.normalize(undefined), { panes: {} });
assert.deepStrictEqual(Hud.normalize(null, { detached: true, x: 10, y: 20, w: 400 }).panes.sandgoods, { detached: true, x: 10, y: 20, w: 400, h: null });
assert.strictEqual(Hud.normalize({ panes: { sandgoods: { detached: false } } }, { detached: true }).panes.sandgoods.detached, false, 'réglage HUD prioritaire');
let n = Hud.normalize({ panes: { drops: { detached: 1, x: 'a', y: 5.4, w: 5, h: 99999 }, nope: { detached: true } } });
assert.deepStrictEqual(n.panes.drops, { detached: true, x: null, y: 5, w: Hud.MIN_W, h: Hud.MAX_H });
assert.ok(!n.panes.nope, 'bloc inconnu ignoré');
assert.strictEqual(Hud.normalize({ panes: { now: { detached: true, h: 300 } } }).panes.now.h, null, 'hauteur suivant le contenu');
assert.deepStrictEqual(Hud.detachedIds({ panes: { now: { detached: true }, drops: { detached: false }, rate: { detached: true } } }), ['rate', 'now']);

// Affichage : détachée, et montrée avec le widget quand le bloc a quelque chose à montrer ; toujours en mode
// « Disposer le HUD » (même vide, widget caché).
assert.strictEqual(Hud.paneShown({ detached: true, overlayVisible: true, blockVisible: true }), true);
assert.strictEqual(Hud.paneShown({ detached: true, overlayVisible: false, blockVisible: true }), false, 'cachée avec le widget');
assert.strictEqual(Hud.paneShown({ detached: true, overlayVisible: true, blockVisible: false }), false, 'bloc vide (hors Sandlord…)');
assert.strictEqual(Hud.paneShown({ detached: true, edit: true }), true, 'mode édition');
assert.strictEqual(Hud.paneShown({ detached: false, edit: true, overlayVisible: true, blockVisible: true }), false);

// État envoyé : une partie de l'état du widget, listes de drops seulement pour le bloc des drops.
const snap = { settings: { a: 1 }, session: { profit: 5 }, sandPort: { goods: [] }, recent: [1, 2], topDrops: [3], mapDrops: [4], curve: [9], advice: {}, hud: { edit: false, detached: ['drops'] } };
const lite = Hud.paneSnap(snap, 'now');
assert.deepStrictEqual(lite.recent, []);
assert.ok(!('curve' in lite) && !('advice' in lite) && !('topDrops' in lite), 'pas de données lourdes');
assert.strictEqual(lite.session, snap.session, 'même source (pas de copie)');
assert.strictEqual(lite.hud, snap.hud);
assert.deepStrictEqual(Hud.paneSnap(snap, 'drops').topDrops, [3]);

// Aimant : bords de l'écran, puis bords des autres fenêtres ; rien au-delà de la distance.
const screen = { x: 0, y: 0, w: 1920, h: 1040 };
assert.deepStrictEqual(Hud.snapRect({ x: 8, y: 300, w: 200, h: 100 }, [], [screen]), { x: 0, y: 300 }, 'bord gauche');
assert.deepStrictEqual(Hud.snapRect({ x: 1712, y: 935, w: 200, h: 100 }, [], [screen]), { x: 1720, y: 940 }, 'coin bas droit');
assert.deepStrictEqual(Hud.snapRect({ x: 100, y: 300, w: 200, h: 100 }, [], [screen]), { x: 100, y: 300 }, 'loin des bords');
const other = { x: 500, y: 300, w: 300, h: 200 };
assert.deepStrictEqual(Hud.snapRect({ x: 290, y: 310, w: 200, h: 100 }, [other], [screen]), { x: 300, y: 300 }, 'collée à gauche, hauts alignés');
assert.deepStrictEqual(Hud.snapRect({ x: 505, y: 506, w: 200, h: 100 }, [other], [screen]), { x: 500, y: 500 }, 'collée dessous, gauches alignés');
assert.deepStrictEqual(Hud.snapRect({ x: 290, y: 700, w: 200, h: 100 }, [other], [screen]), { x: 290, y: 700 }, 'trop loin en hauteur : pas collée');

// Fenêtre hors de l'écran (2e écran débranché, résolution plus petite) : ramenée dans l'écran le plus proche.
assert.deepStrictEqual(Hud.clampToAreas({ x: 2500, y: 300, w: 300, h: 150 }, [screen]), { x: 1620, y: 300 }, 'à droite');
assert.deepStrictEqual(Hud.clampToAreas({ x: 400, y: -200, w: 300, h: 150 }, [screen]), { x: 400, y: 0 }, 'au-dessus');
assert.deepStrictEqual(Hud.clampToAreas({ x: 1800, y: 300, w: 300, h: 150 }, [screen]), { x: 1800, y: 300 }, 'à moitié dehors, titre atteignable : laissée');
assert.deepStrictEqual(Hud.clampToAreas({ x: 1890, y: 300, w: 300, h: 150 }, [screen]), { x: 1620, y: 300 }, 'titre presque hors écran');
const two = [screen, { x: 1920, y: 0, w: 1280, h: 984 }];
assert.deepStrictEqual(Hud.clampToAreas({ x: 2500, y: 300, w: 300, h: 150 }, two), { x: 2500, y: 300 }, 'sur le 2e écran');
assert.deepStrictEqual(Hud.clampToAreas({ x: 2500, y: 1000, w: 300, h: 150 }, two), { x: 2500, y: 834 }, '2e écran moins haut');
assert.deepStrictEqual(Hud.clampToAreas({ x: 3300, y: 300, w: 300, h: 150 }, two), { x: 2900, y: 300 }, 'au-delà du 2e écran');

// Ordre des blocs du widget : ordre d'origine par défaut (FE/h reste dans la barre) ; ids inconnus et doublons
// ignorés, blocs manquants (nouveaux) remis à leur place d'origine.
const D = ['now', 'stats', 'line', 'tartarus', 'sandlord', 'sandgoods', 'drops'];
assert.deepStrictEqual(Hud.ORDER, D);
assert.deepStrictEqual(Hud.normalizeOrder(undefined), D);
assert.deepStrictEqual(Hud.normalizeOrder(['drops', 'x', 'rate', 'drops', 'now']), ['drops', 'now', 'stats', 'line', 'tartarus', 'sandlord', 'sandgoods']);
assert.deepStrictEqual(Hud.normalizeOrder(['sandgoods', 'now']), ['sandgoods', 'drops', 'now', 'stats', 'line', 'tartarus', 'sandlord'], "manquants après leur voisin d'origine");
// Glisser-déposer : avant un bloc, ou après le dernier ; flèches ↑ / ↓ bornées aux extrémités.
assert.deepStrictEqual(Hud.moveTo(D, 'drops', 'now'), ['drops', 'now', 'stats', 'line', 'tartarus', 'sandlord', 'sandgoods']);
assert.deepStrictEqual(Hud.moveTo(D, 'now', null, 'drops'), ['stats', 'line', 'tartarus', 'sandlord', 'sandgoods', 'drops', 'now']);
assert.deepStrictEqual(Hud.moveTo(D, 'line', 'stats'), ['now', 'line', 'stats', 'tartarus', 'sandlord', 'sandgoods', 'drops']);
assert.deepStrictEqual(Hud.moveTo(D, 'line', 'line'), D, 'sur lui-même : inchangé');
assert.deepStrictEqual(Hud.moveTo(D, 'line', null, null), D);
assert.deepStrictEqual(Hud.moveBy(D, 'stats', -1), ['stats', 'now', 'line', 'tartarus', 'sandlord', 'sandgoods', 'drops']);
assert.deepStrictEqual(Hud.moveBy(D, 'stats', 1), ['now', 'line', 'stats', 'tartarus', 'sandlord', 'sandgoods', 'drops']);
assert.deepStrictEqual(Hud.moveBy(D, 'now', -1), D, 'premier : ne monte pas');
assert.deepStrictEqual(Hud.moveBy(D, 'drops', 1), D, 'dernier : ne descend pas');
// Gardé dans les réglages (seulement s'il a été changé), et « Tout remettre dans le widget » ne le touche pas.
assert.ok(!('order' in Hud.normalize({ panes: {} })), "ordre d'origine : rien d'enregistré");
const saved = Hud.normalize({ panes: { drops: { detached: true } }, order: ['drops', 'now'] });
assert.deepStrictEqual(saved.order, ['drops', 'now', 'stats', 'line', 'tartarus', 'sandlord', 'sandgoods']);
const main = fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8');
const attach = main.slice(main.indexOf('function attachAllPanes'), main.indexOf('function setHudEdit'));
assert.ok(attach.includes('detached = false') && !attach.includes('order'), "tout rattacher garde l'ordre");

console.log('hud OK');
