// Textes ajoutés par le lot 1 de la refonte (accueil et /download), en attendant leur place dans layout.js (lot 0).
// Chargé entre layout.js et common.js. N'écrase rien : une clé déjà présente dans layout.js garde sa valeur.
// Quand ces clés sont dans layout.js, supprimer ce fichier et ses deux <script> (home.html, download.html).
(() => {
  const ADD = {
    en: {
      ledgerLabel: 'Example farm session',
      ledgerSum: '{n} maps in {t}',
      ledgerBest: 'Best drop',
      seePrices: 'Browse prices',
      strAlt: 'The live page in four of its styles: Registre, HUD, Terminal and Minimal',
      dlInstallTitle: 'Install',
      dlTroubleTitle: 'If something goes wrong',
      pnOlder: 'Older versions',
    },
    fr: {
      ledgerLabel: 'Exemple de session de farm',
      ledgerSum: '{n} cartes en {t}',
      ledgerBest: 'Meilleur drop',
      seePrices: 'Voir les prix',
      strAlt: 'La page live dans quatre de ses styles : Registre, HUD, Terminal et Minimal',
      dlInstallTitle: 'Installation',
      dlTroubleTitle: 'En cas de problème',
      pnOlder: 'Versions précédentes',
    },
  };
  const S = window.SITE_STR || (window.SITE_STR = {});
  for (const [lang, keys] of Object.entries(ADD)) {
    const d = S[lang] || (S[lang] = {});
    for (const [k, v] of Object.entries(keys)) if (!(k in d)) d[k] = v;
  }
})();
