// Ligues : chaque donnée communautaire (routes, stats de farm, prix, historiques) appartient à UNE ligue
// (saison + mode). Les lectures ne mélangent jamais deux ligues.
//  - id         identifiant stable, gardé en base (colonne league)
//  - season     numéro de saison affiché (SS14, SS15…)
//  - gameSeason numéro de saison écrit dans le log du jeu (seasonId 1601 -> 16 ; 1631 = 16 Hardcore)
//  - hc         mode Hardcore (économie et classements à part)
//  - enabled    visible dans les sélecteurs (site, app). Une ligue masquée reçoit quand même les données de sa
//               saison (rien ne se mélange) ; on l'active le jour venu avec LEAGUES_ENABLED.
// Configuration (variables d'environnement du serveur) :
//  - LEAGUES_ENABLED=ss15,ss15-hc  ligues masquées à afficher (en plus de celles activées ici)
//  - LEAGUE_DEFAULT=ss15           ligue par défaut (sinon ss14)
const LEAGUES = [
  { id: 'ss14', season: 14, gameSeason: 16, hc: false, name: 'SS14 Tartarus', enabled: true },
  { id: 'ss14-hc', season: 14, gameSeason: 16, hc: true, name: 'SS14 Tartarus HC', enabled: true },
  // Préparées : masquées tant qu'elles ne sont pas activées. gameSeason à vérifier au lancement de la saison.
  { id: 'ss15', season: 15, gameSeason: 17, hc: false, name: 'SS15', enabled: false },
  { id: 'ss15-hc', season: 15, gameSeason: 17, hc: true, name: 'SS15 HC', enabled: false },
];
// Ligue de toutes les données d'avant la séparation (non-HC) et de leurs équivalents Hardcore.
const LEGACY = 'ss14';
const LEGACY_HC = 'ss14-hc';

function configure(env = process.env) {
  const on = new Set(String(env.LEAGUES_ENABLED || '').split(',').map((s) => s.trim()).filter(Boolean));
  const list = LEAGUES.map((l) => ({ ...l, enabled: l.enabled || on.has(l.id) }));
  const byId = new Map(list.map((l) => [l.id, l]));
  const wanted = byId.get(String(env.LEAGUE_DEFAULT || '').trim());
  const def = wanted && wanted.enabled && !wanted.hc ? wanted : byId.get(LEGACY);
  // Même saison que la ligue par défaut, en Hardcore.
  const defHc = list.find((l) => l.hc && l.season === def.season) || byId.get(LEGACY_HC);

  const isId = (id) => typeof id === 'string' && byId.has(id);
  // Ligue d'une lecture (?league=…). Ancien paramètre mode=hc : Hardcore de la saison par défaut.
  // Une ligue masquée se lit quand même par son identifiant (tests), elle n'apparaît juste dans aucun sélecteur.
  function fromQuery(q) {
    const v = q && typeof q.get === 'function' ? q.get('league') : null;
    if (isId(v)) return v;
    if (q && typeof q.get === 'function' && q.get('mode') === 'hc') return defHc.id;
    return def.id;
  }
  // Ligue d'une donnée envoyée par l'app : seasonId du jeu (1601, 1631…) d'abord, sinon l'identifiant envoyé,
  // sinon le drapeau Hardcore, sinon la ligue par défaut. Saison inconnue : la plus proche saison connue d'avant
  // (ou la plus ancienne), même mode : une saison pas encore configurée ne tombe jamais dans l'autre mode.
  function fromWrite({ seasonId, league, hardcore } = {}) {
    const sid = Math.trunc(+seasonId);
    if (sid > 100 && sid < 100000) {
      const game = Math.floor(sid / 100), hc = sid % 100 === 31;
      const same = list.filter((l) => l.hc === hc).sort((a, b) => a.gameSeason - b.gameSeason);
      const pick = same.filter((l) => l.gameSeason <= game).pop() || same[0];
      if (pick) return pick.id;
    }
    if (isId(league)) return league;
    return hardcore === true ? defHc.id : def.id;
  }
  // Prix TITrack (base communautaire extérieure) : économie normale de la saison en cours seulement.
  const usesTitrack = (id) => id === def.id;
  const visible = () => list.filter((l) => l.enabled).map(({ id, season, gameSeason, hc, name }) => ({ id, season, gameSeason, hc, name }));
  // Toutes les ligues (sans nom) : l'app range les prix du perso joué dans sa ligue, même masquée.
  const known = () => list.map(({ id, gameSeason, hc }) => ({ id, gameSeason, hc }));
  return { list, byId, isId, fromQuery, fromWrite, usesTitrack, visible, known, DEFAULT: def.id, DEFAULT_HC: defHc.id, get: (id) => byId.get(id) || def };
}

module.exports = { LEAGUES, LEGACY, LEGACY_HC, configure };
