// Fenêtre détachée du bloc « Oasis stock » : même bloc et même saisie que dans le widget (sandgoods.js).
const block = SandGoods(document.getElementById('sg'), { detached: true });
let fitH = 0;
// La fenêtre prend la hauteur du contenu (l'app la redimensionne ; la largeur reste au choix du joueur).
const fit = () => {
  const h = Math.ceil(document.getElementById('wrap').getBoundingClientRect().height);
  if (h && h !== fitH) { fitH = h; tli.action('sandFit', h); }
};
new ResizeObserver(fit).observe(document.getElementById('wrap'));
tli.onState((s) => {
  if (typeof applyUserFont === 'function') applyUserFont(s.settings.font);
  setLang(s.settings.lang, s.settings.shortcuts);
  const ov = s.settings.overlay || {}, skin = ov.skin || 'graphite';
  const href = skin === 'classic' ? null : 'skins/' + skin + '.css', css = document.getElementById('skinCss');
  if (css.getAttribute('href') !== href) { if (href) css.setAttribute('href', href); else css.removeAttribute('href'); }
  document.body.classList.toggle('locked', !!ov.locked);
  if (s.sandPort) block.render(s.sandPort);
  fit();
});
