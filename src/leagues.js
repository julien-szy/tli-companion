// Ligues (saison + mode) côté app : les données communautaires (prix, stratégies, conseiller de farm, marché)
// sont séparées par ligue sur tlicompanion.com. La liste vient du serveur (/api/leagues) ; celle-ci sert hors ligne.
//  - leagues : ligues proposées dans le réglage (les ligues masquées, ex. SS15 avant son lancement, n'y sont pas)
//  - known   : toutes les ligues connues (id, saison du jeu, Hardcore), pour ranger les prix du perso joué
// Même règle que server/leagues.js : seasonId du jeu 1601 = saison 16 normale, 1631 = saison 16 Hardcore.
const FALLBACK = {
  leagues: [
    { id: 'ss14', name: 'SS14 Tartarus', season: 14, gameSeason: 16, hc: false },
    { id: 'ss14-hc', name: 'SS14 Tartarus HC', season: 14, gameSeason: 16, hc: true },
  ],
  known: [
    { id: 'ss14', gameSeason: 16, hc: false }, { id: 'ss14-hc', gameSeason: 16, hc: true },
    { id: 'ss15', gameSeason: 17, hc: false }, { id: 'ss15-hc', gameSeason: 17, hc: true },
  ],
  default: 'ss14',
  defaultHc: 'ss14-hc',
};
const isHcSeason = (id) => id != null && id % 100 === 31;

// Réponse du serveur nettoyée (null si inutilisable).
function cleanInfo(d) {
  const okId = (v) => typeof v === 'string' && /^[a-z0-9-]{2,20}$/.test(v);
  if (!d || !Array.isArray(d.leagues)) return null;
  const leagues = d.leagues.filter((l) => l && okId(l.id)).slice(0, 20).map((l) => ({
    id: l.id, name: String(l.name || l.id).slice(0, 40), season: +l.season || null, gameSeason: +l.gameSeason || null, hc: !!l.hc,
  }));
  if (!leagues.length) return null;
  const known = (Array.isArray(d.known) ? d.known : leagues).filter((l) => l && okId(l.id)).slice(0, 40)
    .map((l) => ({ id: l.id, gameSeason: +l.gameSeason || null, hc: !!l.hc }));
  return {
    leagues, known,
    default: okId(d.default) ? d.default : leagues[0].id,
    defaultHc: okId(d.defaultHc) ? d.defaultHc : (leagues.find((l) => l.hc) || leagues[0]).id,
  };
}

// Ligue d'une saison du jeu (perso connecté, ou saison d'une session) : la ligue connue de cette saison et de ce
// mode, sinon la plus proche d'avant. Sans saison : hardcore dit le mode, sinon la ligue par défaut.
function leagueOfSeason(seasonId, info = FALLBACK, hardcore = null) {
  const sid = Math.trunc(+seasonId);
  if (sid > 100 && sid < 100000) {
    const game = Math.floor(sid / 100), hc = isHcSeason(sid);
    const same = info.known.filter((l) => l.hc === hc && l.gameSeason).sort((a, b) => a.gameSeason - b.gameSeason);
    const pick = same.filter((l) => l.gameSeason <= game).pop() || same[0];
    if (pick) return pick.id;
  }
  return hardcore === true ? info.defaultHc : info.default;
}

// Ligue affichée : celle choisie dans les réglages si elle est proposée, sinon (« automatique ») celle du perso
// joué si elle est proposée, sinon la ligue par défaut du même mode.
function viewLeague(setting, playing, info = FALLBACK) {
  const shown = (id) => info.leagues.some((l) => l.id === id);
  if (setting && shown(setting)) return setting;
  if (playing && shown(playing)) return playing;
  const k = info.known.find((l) => l.id === playing);
  return k && k.hc ? info.defaultHc : info.default;
}

module.exports = { FALLBACK, cleanInfo, leagueOfSeason, viewLeague, isHcSeason };
