document.title = `TLI Companion — ${t('navDownload')}`;
api('/api/version').then((v) => {
  if (!v || !v.version) {
    $('dl').classList.remove('primary');
    $('dl').removeAttribute('href');
    $('dl').setAttribute('aria-disabled', 'true');
    $('ver').textContent = t('dlPortable');
    return;
  }
  // La date de sortie est dans les notes de version juste en dessous.
  $('ver').textContent = t('versionInfo', { v: v.version, size: `${Math.round(v.size / 1048576)} MB` });
  if (v.sha256) { $('shaVal').textContent = v.sha256; $('sha').hidden = false; }
}).catch(() => { $('ver').textContent = t('dlPortable'); });

// Copier le dossier des logs (pas de gestionnaire en ligne : la CSP n'autorise que les scripts du site).
$('copyDir').addEventListener('click', (e) => {
  const b = e.currentTarget;
  navigator.clipboard.writeText($('logDir').textContent).then(() => {
    b.textContent = '✓';
    setTimeout(() => { b.textContent = t('copyBtn'); }, 1500);
  }, () => {});
});

// Notes de version (seulement les versions publiées) : les 4 dernières, les suivantes repliées.
const SHOWN = 4, MAX = 20;
const release = (r) => `<article class="d-rel"><h3><span class="num">v${esc(r.version)}</span> <time datetime="${esc(r.date)}">${esc(new Date(r.date + 'T12:00:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }))}</time></h3>
  <ul>${(r[LANG] || r.en).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></article>`;
api('/changelog.json').then((log) => {
  const rs = log.releases.slice(0, MAX);
  const older = rs.slice(SHOWN);
  $('pnList').innerHTML = rs.slice(0, SHOWN).map(release).join('')
    + (older.length ? `<details class="d-older"><summary>${esc(t('pnOlder'))}</summary>${older.map(release).join('')}</details>` : '');
}).catch(() => { $('patch-notes').hidden = true; });
