# Format ouvert `tlicompanion-build` : talent de chaque ligne de tablette

Depuis le 09/12/2026, un build importé depuis le log du jeu donne, pour chaque tablette de divinité, sa clé et l'id du
talent de chaque ligne, dans l'ordre des lignes du jeu. Le format reste en **version 1** (`"version": 1`) : on ajoute
des champs, on n'en retire ni n'en renomme aucun.

Code : `companion/import/game-import.ts` (lecture du log), `companion/gameRefs.ts` (type), `companion/openBuild.ts`
(export) dans le TOB (`tli-pob`, branche `slate-line-talent-ids`, commit `b95b28ce`, à fusionner dans `tli-companion`). Test : `companion/slateLines.test.ts`, avec l'extrait de log
`companion/fixtures/slate-lines.log` (deux tablettes).

## Champ `game.slates`

`game` vaut `null` pour un build fait à la main dans le planner. Pour un build importé du log :

```json
{
  "format": "tlicompanion-build",
  "version": 1,
  "game": {
    "source": "UE_game.log",
    "slates": [
      {
        "slateKey": "260302_aaaaaaaa-0000-0000-0000-000000000001",
        "baseId": 260302,
        "talentIds": [33010300, 30030300, 34010300],
        "lines": [{ "talentId": 33010300 }, { "talentId": 30030300 }, { "talentId": 34010300 }]
      }
    ]
  }
}
```

- Une entrée par tablette, dans l'ordre de `talentBlockInfluence` du log (les tablettes actives du personnage).
- `slateKey` : clé de l'objet tablette dans le jeu (`talentBlockInfluence[].key`, la même que `Item.Id` dans
  `bag.dressingTalentBlocks`), de la forme `<baseId>_<uuid>`.
- `baseId` : base de la tablette (`BaseId` de l'objet, sinon le nombre avant `_` de la clé).
- `lines` : une entrée par ligne de la tablette, dans l'ordre du jeu (`EffectTalentIds` +1, +2…). `talentId` est l'id
  du talent (les ids de la table `talents` sur /data). Plusieurs talents ont le même texte (ex. Déesse du Savoir
  `30030300` / `33010300` / `34010300`) : seul cet id dit lequel la ligne donne.
- `talentIds` : les mêmes ids, dans le même ordre (champ d'origine, gardé pour les outils qui le lisent déjà).

Les builds enregistrés ou partagés avant le 09/12/2026 n'ont que `talentIds` : les réimporter depuis l'app (ou le log)
ajoute `slateKey`, `baseId` et `lines`.

## Réponse au développeur (anglais)

> Done: in the open build format (`tlicompanion-build`, still version 1, fields only added), a build imported from the
> game log now has, for each Divinity slate in `game.slates`, `slateKey` (the game item key, `<baseId>_<uuid>`, same as
> `dressingTalentBlocks[].Item.Id`), `baseId`, and `lines: [{ "talentId": 33010300 }, …]` in the game's line order
> (`EffectTalentIds` +1, +2…). `talentIds` stays as before (same ids, same order). Builds saved or shared before this
> change only have `talentIds`; re-importing them from the app or the log adds the new fields. Hand-made builds have
> `game: null`.
