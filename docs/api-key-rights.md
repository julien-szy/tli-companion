# Droits des clés API (tlicompanion.com)

Depuis le 07/12/2026, une clé d'outil n'a plus une « portée » unique figée à la demande, mais une liste de droits
qu'un admin coche sur `/admin/api-keys`. L'outil garde sa clé : un droit coché marche dès sa requête suivante.

- Droits possibles : `RIGHTS` dans `server/priceTools.js` (aujourd'hui `prices` et `data`). Ajouter un droit =
  l'ajouter à cette liste ; sa case apparaît sur la page admin (traduction dans `rt` de
  `server/public/admin-api-keys.js`, facultative : sinon son identifiant s'affiche). Le contrôle se fait avec
  `keyOf(req, '<droit>')`.
- Stockage : colonne `api_keys.rights` (« prices,data », dans l'ordre de `RIGHTS`). La colonne `scope` reste tenue à
  jour (`prices`, `data`, `both`, `none`) pour un retour en arrière.
- Migration au démarrage (`schema`) : les clés sans droits les reçoivent de leur portée : `prices` → [prices],
  `data` → [data], `both` → [prices, data]. Les droits déjà réglés ne sont jamais écrasés.
- Demande de clé (`POST /api/apikeys`) : `scope` (`prices`, `data`, `both`) reste accepté ; `rights` (liste) aussi.
  `GET /api/apikeys` et `GET /api/admin/apikeys` rendent `rights` et, pour compatibilité, `scope`.
- Admin : `POST /api/admin/apikeys/<id>` avec `{ "action": "right", "value": { "right": "data", "on": true } }`.
  Chaque action admin réussie sur une clé (accepter, refuser, révoquer, mettre de côté, poids, droit) est écrite dans
  `api_keys_log` (date, admin, clé, action, détail en JSON).
- Sans le droit : `403 this key is not for prices` (ou `game data`), avec l'indication qu'un admin peut l'ajouter à
  la clé existante.
- Le poids d'une clé (médiane des prix) se règle quand elle a le droit `prices`.
