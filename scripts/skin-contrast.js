// Contrôle de lisibilité des styles du widget (src/ui/skins) : contraste de chaque couleur de texte sur le fond du widget.
// Le fond est semi-transparent : on le compose sur une scène claire du jeu (cas le plus défavorable) et sur une scène sombre,
// à l'opacité par défaut et en contraste renforcé. Seuil : 4,5:1 (WCAG AA, texte normal).
// Usage : node scripts/skin-contrast.js   (code de sortie 1 si un style échoue)
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'src', 'ui', 'skins');
const SCENES = { claire: [224, 214, 196], sombre: [20, 20, 24] };
const TEXTS = ['--text', '--muted', '--accent', '--pos', '--neg'];
const MIN = 4.5;

function tokens(css) {
  const root = (css.match(/:root\s*{([\s\S]*?)}/) || [])[1] || '';
  const out = {};
  for (const m of root.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
function rgba(v, bga) {
  let m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), 1];
  m = v.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*(.+))?\)/);
  if (!m) return null;
  let a = 1;
  if (m[4]) { const c = m[4].match(/calc\(\s*([\d.]+)\s*\*\s*var\(--bga\)\s*\)/); a = c ? +c[1] * bga : +m[4]; }
  return [+m[1], +m[2], +m[3], a];
}
const over = (fg, bg) => fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3]));
const lum = (c) => { const l = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// Le style Classique n'a pas de fichier : ses couleurs sont celles de overlay.html.
const classic = tokens(fs.readFileSync(path.join(DIR, '..', 'overlay.html'), 'utf8'));
const skins = { classic, ...Object.fromEntries(fs.readdirSync(DIR).filter((f) => f.endsWith('.css') && f !== 'a11y.css').map((f) => [f.replace('.css', ''), tokens(fs.readFileSync(path.join(DIR, f), 'utf8'))])) };
const HC = { '--text': '#ffffff', '--muted': '#dedede', '--accent': '#ffc070', '--pos': '#7dffb0', '--neg': '#ffa090' };

let fail = 0;
for (const [name, t] of Object.entries(skins)) {
  for (const [mode, bga, over_] of [['défaut', 1, {}], ['contraste renforcé', 0.9, HC]]) {
    const row = [];
    for (const [scene, sc] of Object.entries(SCENES)) {
      const bg = over(rgba(t['--bg'], bga), sc);
      for (const k of TEXTS) {
        const v = over_[k] || t[k];
        if (!v) continue;
        // Style à contour noir permanent (--outline: 1) : chaque lettre est détourée de noir, le contraste se mesure contre ce contour.
        const r = t['--outline'] === '1' ? ratio(rgba(v, 1), [0, 0, 0]) : ratio(rgba(v, 1), bg);
        if (r < MIN) { fail++; row.push(`${k} sur scène ${scene} : ${r.toFixed(2)}`); }
      }
    }
    console.log(`${row.length ? '✗' : '✓'} ${name.padEnd(11)} ${mode}${row.length ? '\n    ' + row.join('\n    ') : ''}`);
  }
}
if (fail) { console.log(`\n${fail} couleur(s) sous ${MIN}:1`); process.exit(1); }
console.log(`\nTous les styles passent ${MIN}:1.`);
