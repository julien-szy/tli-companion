// Ligues (saison + mode) : règles communes au serveur et à l'app, et carnets de prix de l'app par ligue.
// Lancé par npm test après run-on-log.js. Sort en erreur au premier écart.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Server = require('../server/leagues');
const App = require('../src/leagues');
const { PriceBook } = require('../src/prices');

// ---------- Serveur ----------
const L = Server.configure({});
assert.deepStrictEqual(L.visible().map((l) => l.id), ['ss14', 'ss14-hc'], 'SS15 masquée par défaut');
assert.strictEqual(L.DEFAULT, 'ss14');
assert.strictEqual(L.DEFAULT_HC, 'ss14-hc');
const q = (s) => new URLSearchParams(s);
assert.strictEqual(L.fromQuery(q('')), 'ss14', 'lecture sans ligue = défaut');
assert.strictEqual(L.fromQuery(q('league=ss14-hc')), 'ss14-hc');
assert.strictEqual(L.fromQuery(q('mode=hc')), 'ss14-hc', 'ancien paramètre mode=hc');
assert.strictEqual(L.fromQuery(q('league=nope')), 'ss14', 'ligue inconnue = défaut');
assert.strictEqual(L.fromWrite({ seasonId: 1601 }), 'ss14');
assert.strictEqual(L.fromWrite({ seasonId: 1631 }), 'ss14-hc');
assert.strictEqual(L.fromWrite({ seasonId: 1621 }), 'ss14', 'SSF = économie normale de la saison');
assert.strictEqual(L.fromWrite({ seasonId: 1701 }), 'ss15', 'saison suivante rangée à part, même masquée');
assert.strictEqual(L.fromWrite({ seasonId: 1731 }), 'ss15-hc');
assert.strictEqual(L.fromWrite({ seasonId: 1901 }), 'ss15', 'saison pas encore configurée : la plus proche d avant, même mode');
assert.strictEqual(L.fromWrite({ seasonId: 1501 }), 'ss14', 'saison plus ancienne : la plus ancienne connue');
assert.strictEqual(L.fromWrite({ hardcore: true }), 'ss14-hc', 'apps 1.1.16 à 2.0 (hc: true)');
assert.strictEqual(L.fromWrite({}), 'ss14');
assert.strictEqual(L.fromWrite({ seasonId: 1631, league: 'ss14' }), 'ss14-hc', 'la saison du log prime sur l identifiant envoyé');
assert.ok(L.usesTitrack('ss14') && !L.usesTitrack('ss14-hc'), 'TITrack : ligue normale en cours seulement');
const L15 = Server.configure({ LEAGUES_ENABLED: 'ss15,ss15-hc', LEAGUE_DEFAULT: 'ss15' });
assert.deepStrictEqual(L15.visible().map((l) => l.id), ['ss14', 'ss14-hc', 'ss15', 'ss15-hc']);
assert.strictEqual(L15.DEFAULT, 'ss15');
assert.strictEqual(L15.DEFAULT_HC, 'ss15-hc');
assert.ok(L15.usesTitrack('ss15') && !L15.usesTitrack('ss14'));
assert.strictEqual(Server.configure({ LEAGUE_DEFAULT: 'ss15' }).DEFAULT, 'ss14', 'une ligue masquée ne peut pas être la ligue par défaut');

// ---------- App : même règle que le serveur ----------
const info = App.cleanInfo({ leagues: L.visible(), known: L.known(), default: L.DEFAULT, defaultHc: L.DEFAULT_HC });
for (const sid of [1601, 1621, 1631, 1701, 1731, 1901, 1501]) assert.strictEqual(App.leagueOfSeason(sid, info), L.fromWrite({ seasonId: sid }), 'app = serveur pour ' + sid);
assert.strictEqual(App.leagueOfSeason(null, info), 'ss14');
assert.strictEqual(App.leagueOfSeason(null, info, true), 'ss14-hc');
assert.strictEqual(App.viewLeague('', 'ss14-hc', info), 'ss14-hc', 'automatique = ligue du perso');
assert.strictEqual(App.viewLeague('ss14', 'ss14-hc', info), 'ss14', 'choix des réglages');
assert.strictEqual(App.viewLeague('ss15', 'ss14', info), 'ss14', 'ligue masquée choisie : ignorée');
assert.strictEqual(App.viewLeague('', 'ss15-hc', info), 'ss14-hc', 'perso dans une ligue masquée : défaut du même mode');
assert.strictEqual(App.cleanInfo({ leagues: [] }), null);

// ---------- App : carnets de prix par ligue, fichier lisible par les versions 1.1.16 à 2.0 ----------
const file = path.join(os.tmpdir(), `tli-test-leagues-${process.pid}.json`);
fs.writeFileSync(file, JSON.stringify({ exchange: { 1: { price: 10, ts: 1 } }, manual: { 2: 5 }, hc: { exchange: { 1: { price: 99, ts: 1 } } }, community: { 3: { price: 7, ts: Date.now() } } }));
const pb = new PriceBook(file);
assert.strictEqual(pb.league, 'ss14');
assert.strictEqual(pb.exchange[1].price, 10, 'ancien carnet normal -> ss14');
assert.ok(pb.setLeague('ss14-hc', true));
assert.strictEqual(pb.hardcore, true);
assert.strictEqual(pb.exchange[1].price, 99, 'ancien carnet hc -> ss14-hc');
assert.strictEqual(pb.get(3).source, 'inconnu', 'pas de TITrack en Hardcore');
assert.ok(pb.setLeague('ss15', false));
assert.strictEqual(pb.exchange[1], undefined, 'nouvelle ligue : carnet vide');
pb.exchange[4] = { price: 42, ts: 2 };
assert.strictEqual(pb.get(3).source, 'inconnu', 'TITrack réservé à la ligue normale en cours');
pb.titrackLeague = 'ss15';
assert.strictEqual(pb.get(3).source, 'communauté');
assert.strictEqual(pb.setLeague('ss15', false), false, 'même ligue : rien ne change');
pb.save();
const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.strictEqual(saved.exchange[1].price, 10, 'ss14 gardé en haut du fichier');
assert.strictEqual(saved.hc.exchange[1].price, 99, 'ss14-hc gardé sous hc');
assert.strictEqual(saved.leagues.ss15.exchange[4].price, 42, 'autres ligues sous leagues');
const again = new PriceBook(file);
again.setLeague('ss15', false);
assert.strictEqual(again.exchange[4].price, 42, 'relu après redémarrage');
fs.unlinkSync(file);
console.log('Ligues : OK');
