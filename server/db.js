// Base SQLite (module intégré à Node 22+, aucune dépendance à compiler).
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

function openDb(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'tli.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      token_hash  TEXT NOT NULL UNIQUE,
      created_at  INTEGER NOT NULL,
      banned      INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS reports (
      id            TEXT PRIMARY KEY,
      user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      hero_id       INTEGER,
      hero_name     TEXT,
      title         TEXT,
      main_map      TEXT,
      profit        REAL NOT NULL,
      per_hour_real REAL NOT NULL,
      per_hour_map  REAL NOT NULL,
      runs          INTEGER NOT NULL,
      real_ms       INTEGER NOT NULL,
      started_at    INTEGER NOT NULL,
      created_at    INTEGER NOT NULL,
      likes         INTEGER NOT NULL DEFAULT 0,
      json          TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS reports_hero ON reports(hero_id);
    CREATE INDEX IF NOT EXISTS reports_map ON reports(main_map);
    CREATE INDEX IF NOT EXISTS reports_created ON reports(created_at);

    -- Statistiques de farm ANONYMES : aucun pseudo, aucun compte. « contributor » est l'empreinte (sha256)
    -- d'un identifiant aléatoire de l'installation, utilisée seulement pour compter les joueurs distincts.
    CREATE TABLE IF NOT EXISTS farm_stats (
      id            TEXT PRIMARY KEY,
      contributor   TEXT NOT NULL,
      created_at    INTEGER NOT NULL,
      hero_id       INTEGER,
      main_map      TEXT,
      region        TEXT,
      timemark      INTEGER,
      strategy_tag  TEXT,
      server_region TEXT,
      season        INTEGER,
      runs          INTEGER NOT NULL,
      real_ms       INTEGER NOT NULL,
      map_ms        INTEGER NOT NULL,
      afk_ms        INTEGER NOT NULL,
      profit        REAL NOT NULL,
      per_hour      REAL NOT NULL,
      consumables   TEXT,
      json          TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS farm_stats_group ON farm_stats(region, timemark, strategy_tag);
    CREATE INDEX IF NOT EXISTS farm_stats_created ON farm_stats(created_at);

    -- Avis des joueurs (bug, idée, question) : texte brut uniquement, aucune pièce jointe, aucune IP.
    CREATE TABLE IF NOT EXISTS feedback (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at INTEGER NOT NULL,
      type       TEXT NOT NULL,
      message    TEXT NOT NULL,
      contact    TEXT,
      version    TEXT,
      source     TEXT NOT NULL,
      lang       TEXT
    );
    CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created_at);


    CREATE TABLE IF NOT EXISTS builds (
      id          TEXT PRIMARY KEY,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      hero_key    TEXT,
      title       TEXT NOT NULL,
      steps       INTEGER NOT NULL,
      likes       INTEGER NOT NULL DEFAULT 0,
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL,
      json        TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS builds_hero ON builds(hero_key);
    CREATE TABLE IF NOT EXISTS build_likes (
      user_id   TEXT NOT NULL,
      build_id  TEXT NOT NULL,
      PRIMARY KEY (user_id, build_id)
    );

    -- Méta : dernier instantané agrégé du Hero Ranking par serveur / saison / classement.
    CREATE TABLE IF NOT EXISTS meta_snapshots (
      server      TEXT NOT NULL,
      season      INTEGER NOT NULL,
      mode        INTEGER NOT NULL,
      captured_at INTEGER NOT NULL,
      received_at INTEGER NOT NULL,
      uploader    TEXT NOT NULL,
      uploads     INTEGER NOT NULL DEFAULT 1,
      json        TEXT NOT NULL,
      PRIMARY KEY (server, season, mode)
    );

    -- Joueurs du classement (pseudo sauf profil masqué en jeu, build) par serveur / saison / classement.
    CREATE TABLE IF NOT EXISTS meta_players (
      server  TEXT NOT NULL,
      season  INTEGER NOT NULL,
      mode    INTEGER NOT NULL,
      rank    INTEGER NOT NULL,
      hero_id INTEGER NOT NULL,
      name    TEXT,
      level   INTEGER NOT NULL,
      dps     REAL NOT NULL,
      build   TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS meta_players_key ON meta_players(season, mode, hero_id, dps);
    CREATE INDEX IF NOT EXISTS meta_players_srv ON meta_players(server, season, mode, hero_id, rank);

    -- Noms et icônes des objets cités dans la méta (pour l'affichage sur le site).
    CREATE TABLE IF NOT EXISTS item_names (
      id   INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      img  TEXT
    );

    -- Correspondance numéro de héros du jeu -> classe/trait, apprise des joueurs (un vote par joueur).
    CREATE TABLE IF NOT EXISTS hero_map_votes (
      hero_id  INTEGER NOT NULL,
      voter    TEXT NOT NULL,
      hero_key TEXT NOT NULL,
      ts       INTEGER NOT NULL,
      PRIMARY KEY (hero_id, voter)
    );

    CREATE TABLE IF NOT EXISTS likes (
      user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, report_id)
    );

    -- Historique des prix vus à l'hôtel des ventes (courbe de prix), gardé 120 jours.
    CREATE TABLE IF NOT EXISTS price_hist (
      item_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      price   REAL NOT NULL,
      ts      INTEGER NOT NULL,
      PRIMARY KEY (item_id, user_id, ts)
    );

    -- Dernier prix observé à l'hôtel des ventes, par joueur et par objet.
    CREATE TABLE IF NOT EXISTS price_obs (
      user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_id  INTEGER NOT NULL,
      price    REAL NOT NULL,
      ts       INTEGER NOT NULL,
      PRIMARY KEY (user_id, item_id)
    );

    -- Même chose pour les apps sans compte : prix lus dans le log seulement (jamais les prix saisis à la main).
    -- contributor = empreinte de l'identifiant anonyme de l'app.
    CREATE TABLE IF NOT EXISTS price_obs_anon (
      contributor TEXT NOT NULL,
      item_id     INTEGER NOT NULL,
      price       REAL NOT NULL,
      ts          INTEGER NOT NULL,
      PRIMARY KEY (contributor, item_id)
    );

    -- (Ancienne table price_obs_hc des prix Hardcore : fondue dans price_obs / price_obs_anon, ligue ss14-hc,
    -- par migrateLeagues. Les index avec la ligue sont créés par la migration.)

    -- Noms de héros proposés par les joueurs (le jeu ne donne qu'un numéro).
    CREATE TABLE IF NOT EXISTS hero_names (
      hero_id INTEGER NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name    TEXT NOT NULL,
      PRIMARY KEY (hero_id, user_id)
    );
  `);
  // Colonnes ajoutées (filtres des stratégies) : ajoutées si absentes.
  const cols = new Set(db.prepare('PRAGMA table_info(reports)').all().map((c) => c.name));
  for (const [c, type] of [['region', 'TEXT'], ['timemark', 'INTEGER'], ['strategy_tag', 'TEXT'], ['server_region', 'TEXT'], ['season', 'INTEGER'], ['consumables', 'TEXT']]) {
    if (!cols.has(c)) db.exec(`ALTER TABLE reports ADD COLUMN ${c} ${type}`);
  }
  db.exec('CREATE INDEX IF NOT EXISTS reports_region ON reports(region, timemark)');
  // Niveau de la carte (T8-0 / T8-1 / T8-2 / Profound / Deep Space), calculé par le serveur ('' si aucun).
  for (const tbl of ['reports', 'farm_stats']) {
    const c = new Set(db.prepare(`PRAGMA table_info(${tbl})`).all().map((x) => x.name));
    if (!c.has('depth')) db.exec(`ALTER TABLE ${tbl} ADD COLUMN depth TEXT`);
  }
  // Comptes (bêta) : connexion Google (seul l'identifiant Google est gardé), profil et sessions.
  const ucols = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
  for (const [c, type] of [['google_sub', 'TEXT'], ['avatar', 'TEXT'], ['bio', 'TEXT'], ['named', 'INTEGER NOT NULL DEFAULT 1'],
    // Collection de pactes du joueur (JSON [{ name, level }]) et cases cochées du guide de progression (JSON { id: date }).
    ['pacts', 'TEXT'], ['progress', 'TEXT'],
    // Programme bêta (server/beta.js) : date d'entrée et date de l'accord du joueur pour l'envoi de ses données.
    ['beta_at', 'INTEGER'], ['beta_consent_at', 'INTEGER'],
    // Connexion Discord : identifiant Discord et pseudo affiché (jamais l'email ; la liste des serveurs n'est pas gardée).
    ['discord_id', 'TEXT'], ['discord_name', 'TEXT'],
    // Connexion Steam (OpenID) : identifiant Steam (SteamID64) seulement.
    ['steam_id', 'TEXT']]) {
    if (!ucols.has(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} ${type}`);
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users(google_sub) WHERE google_sub IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS users_discord ON users(discord_id) WHERE discord_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS users_steam ON users(steam_id) WHERE steam_id IS NOT NULL;
    -- Sessions : cookie du site (web) ou jeton d'une app connectée avec Google (app). Seule l'empreinte est gardée.
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind       TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  `);
  // Votes (bêta) : les likes deviennent des votes +1 / -1, avec un compteur de « je n'aime pas ».
  for (const t of ['likes', 'build_likes']) {
    const c = new Set(db.prepare(`PRAGMA table_info(${t})`).all().map((x) => x.name));
    if (!c.has('value')) db.exec(`ALTER TABLE ${t} ADD COLUMN value INTEGER NOT NULL DEFAULT 1`);
  }
  for (const t of ['reports', 'builds']) {
    const c = new Set(db.prepare(`PRAGMA table_info(${t})`).all().map((x) => x.name));
    if (!c.has('dislikes')) db.exec(`ALTER TABLE ${t} ADD COLUMN dislikes INTEGER NOT NULL DEFAULT 0`);
  }
  // Commentaires (bêta) sur les builds et les routes : texte seul, un niveau de réponses.
  db.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id         TEXT PRIMARY KEY,
      kind       TEXT NOT NULL,
      target_id  TEXT NOT NULL,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_id  TEXT,
      body       TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      edited_at  INTEGER,
      deleted    INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS comments_target ON comments(kind, target_id, created_at);
    CREATE INDEX IF NOT EXISTS comments_user ON comments(user_id);
  `);
  migrateLeagues(db);
  return db;
}

// ---------------- Ligues (saison + mode) ----------------
// Version 1 du schéma : chaque route, stat de farm et prix porte sa ligue (voir leagues.js). Les données d'avant
// vont dans SS14 Tartarus (ss14), ou SS14 Tartarus HC (ss14-hc) pour ce qui était déjà marqué Hardcore :
// les prix de l'ancienne table price_obs_hc et les routes dont le JSON dit hardcore = 1.
// Les tables « dernier prix par joueur et par objet » changent de clé (ligue, joueur, objet) : elles sont
// recréées. Tout se fait dans une transaction : en cas d'erreur, la base reste comme avant.
const SCHEMA_LEAGUES = 1;
function migrateLeagues(db) {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version >= SCHEMA_LEAGUES) return;
  const has = (tbl) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(tbl);
  const colsOf = (tbl) => new Set(db.prepare(`PRAGMA table_info(${tbl})`).all().map((c) => c.name));
  db.exec('BEGIN');
  try {
    // Colonne avec valeur par défaut : SQLite ne réécrit aucune ligne (rapide même sur une grosse base).
    for (const tbl of ['reports', 'farm_stats']) if (!colsOf(tbl).has('league')) db.exec(`ALTER TABLE ${tbl} ADD COLUMN league TEXT NOT NULL DEFAULT 'ss14'`);
    db.exec(`UPDATE reports SET league = 'ss14-hc' WHERE json_extract(json, '$.hardcore') = 1`);
    // Historique : simple colonne, sans réécrire la table (la plus grosse). Sa clé (objet, joueur, instant) ne peut
    // pas se recouper entre deux ligues : un joueur ne joue qu'un perso à la fois, l'instant vient de la ligne du log.
    if (!colsOf('price_hist').has('league')) db.exec(`ALTER TABLE price_hist ADD COLUMN league TEXT NOT NULL DEFAULT 'ss14'`);
    // Derniers prix (un par joueur et par objet) : nouvelle clé avec la ligue, car un joueur peut avoir un perso
    // normal et un perso Hardcore et voir le même objet dans les deux économies.
    for (const [tbl, col, fk, key] of [
      ['price_obs', 'user_id', ' REFERENCES users(id) ON DELETE CASCADE', `league, user_id, item_id`],
      ['price_obs_anon', 'contributor', '', `league, contributor, item_id`],
    ]) {
      if (colsOf(tbl).has('league')) continue;
      db.exec(`
        CREATE TABLE ${tbl}_new (
          league  TEXT NOT NULL,
          ${col}  TEXT NOT NULL${fk},
          item_id INTEGER NOT NULL,
          price   REAL NOT NULL,
          ts      INTEGER NOT NULL,
          PRIMARY KEY (${key})
        );
        INSERT INTO ${tbl}_new (league, ${col}, item_id, price, ts) SELECT 'ss14', ${col}, item_id, price, ts FROM ${tbl};
        DROP TABLE ${tbl};
        ALTER TABLE ${tbl}_new RENAME TO ${tbl};`);
    }
    if (has('price_obs_hc')) {
      // Contributeur « a:… » = app sans compte ; sinon identifiant de compte (s'il existe encore).
      db.exec(`
        INSERT OR REPLACE INTO price_obs_anon (league, contributor, item_id, price, ts)
          SELECT 'ss14-hc', contributor, item_id, price, ts FROM price_obs_hc WHERE contributor LIKE 'a:%';
        INSERT OR REPLACE INTO price_obs (league, user_id, item_id, price, ts)
          SELECT 'ss14-hc', contributor, item_id, price, ts FROM price_obs_hc WHERE contributor IN (SELECT id FROM users);
        -- Compte supprimé depuis : le prix est gardé, comme celui d'un contributeur anonyme (rien n'est perdu).
        INSERT OR REPLACE INTO price_obs_anon (league, contributor, item_id, price, ts)
          SELECT 'ss14-hc', contributor, item_id, price, ts FROM price_obs_hc
          WHERE contributor NOT LIKE 'a:%' AND contributor NOT IN (SELECT id FROM users);
        DROP TABLE price_obs_hc;`);
    }
    db.exec(`
      DROP INDEX IF EXISTS price_hist_item;
      CREATE INDEX IF NOT EXISTS price_hist_league ON price_hist(league, item_id, ts);
      CREATE INDEX IF NOT EXISTS price_hist_league_ts ON price_hist(league, ts);
      CREATE INDEX IF NOT EXISTS price_obs_item ON price_obs(league, item_id, ts);
      CREATE INDEX IF NOT EXISTS price_obs_anon_item ON price_obs_anon(league, item_id, ts);
      CREATE INDEX IF NOT EXISTS farm_stats_league ON farm_stats(league, created_at);
      CREATE INDEX IF NOT EXISTS farm_stats_league_group ON farm_stats(league, region, timemark, strategy_tag);
      CREATE INDEX IF NOT EXISTS reports_league ON reports(league, created_at);`);
    db.exec(`PRAGMA user_version = ${SCHEMA_LEAGUES}`);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { openDb, migrateLeagues };
