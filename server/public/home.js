document.title = t('homeTitle');
const mb = (b) => `${Math.round(b / 1048576)} MB`;
// Signe moins typographique pour les chiffres négatifs du relevé.
const sfe = (v) => fe(v, true).replace(/^-/, '−');

// Relevé de session d'exemple (le héros), présenté comme tel. Totaux repris de l'ancienne capture de l'accueil,
// lignes d'exemple (maquette de la direction A). Les noms de cartes et d'objets restent ceux du jeu, en anglais.
const DEMO = {
  profit: 84.7, perHour: 70.0, maps: 31, timeMs: 72 * 60000,
  rows: [
    ['Thunder Wastes, Timemark 7', 152, -0.9, 'Flame Elementium ×2', 2.7],
    ['Glacial Abyss, Abandoned Mines', 116, -0.6, 'Transcendence Wedge', 4.1],
    ['Tartarus, floor 40', 420, -24.6, 'Netherrealm Resonance', -20.8],
    ['Glacial Abyss, Swirling Mines', 127, -0.6, 'Divinity Stone ×3', 7.0],
    ['Blistering Lava Sea, Timemark 7', 104, -0.9, 'Precious Ember', 1.6],
    ['Thunder Wastes, Defiled Side Chamber', 181, -0.9, 'Elixir of Oblivion ×2', 3.4],
  ],
};
$('lgProfit').textContent = `${sfe(DEMO.profit)} FE`;
$('lgSum').textContent = t('ledgerSum', { n: DEMO.maps, t: dur(DEMO.timeMs) });
$('lgRate').textContent = fe(DEMO.perHour);
$('lgRows').innerHTML = DEMO.rows.map(([map, sec, cost, best, profit]) => `<tr>
  <td>${esc(map)}</td><td class="n hide-sm muted">${dur(sec * 1000)}</td><td class="n neg">${sfe(cost)}</td>
  <td class="hide-sm">${esc(best)}</td><td class="n ${profit >= 0 ? 'pos' : 'neg'}">${sfe(profit)}</td></tr>`).join('');
$('strImg').alt = t('strAlt');

// Version publiée : bouton de téléchargement direct.
api('/api/version').then((v) => {
  if (v && v.version) {
    $('verInfo').textContent = t('versionInfo', { v: v.version, size: mb(v.size) });
    $('dlBtn').href = $('dlBtn2').href = '/download/latest';
  } else $('verInfo').textContent = t('versionSoon');
}).catch(() => { $('verInfo').textContent = t('versionSoon'); });

// La preuve en une ligne : chaque chiffre n'apparaît que s'il est connu (pas de « 0 » ni de tiret).
function proof(id, n) {
  if (!n) return;
  $(id).querySelector('b').textContent = nf0.format(n);
  $(id).hidden = false;
}
api('/api/meta/index').then(({ snapshots }) => {
  proof('pPlayers', snapshots.filter((x) => x.server !== 'global').reduce((a, x) => a + x.total, 0));
}).catch(() => {});
api('/api/stats').then((s) => {
  proof('pMaps', s.totals.farmMaps);
  proof('pPrices', s.totals.pricedItems);
}).catch(() => {});
