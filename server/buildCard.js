// Image d'aperçu d'un lien de build (/b/<id>/card.png, balise og:image) : une carte 1200×630 au style sombre du site,
// avec le portrait du héros, le titre, le héros et son trait, la compétence principale, le DPS et l'auteur.
// La carte est écrite en SVG puis convertie en PNG (Discord ne lit pas le SVG) par deux modules WebAssembly, sans
// binaire natif : @resvg/resvg-wasm (SVG → PNG) et @jsquash/webp (portraits du jeu, en WebP, que resvg ne lit pas).
// Polices : Barlow et Barlow Condensed (OFL, public/fonts/*.ttf). Sans ces modules (pas encore installés sur le
// serveur), available() est faux et la page garde l'icône du héros comme image.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const W = 1200, H = 630;
const C = { bg: '#0b0d11', panel: '#13161e', panel2: '#191d27', line: '#232937', text: '#e8e6e3', muted: '#8b8f98', accent: '#ff8a3d', accent2: '#ffb36b' };
const FONT_FILES = { sans: 'Barlow-SemiBold.ttf', cond: 'BarlowCondensed-Bold.ttf', condSemi: 'BarlowCondensed-SemiBold.ttf' };
const FAMILY = { sans: 'Barlow', cond: 'Barlow Condensed' };

const has = (m) => { try { require.resolve(m); return true; } catch { return false; } };
const DEPS = has('@resvg/resvg-wasm') && has('@jsquash/webp/package.json');

// ---- Largeur d'un texte (cmap + hmtx de la police TTF), pour couper ou réduire les textes trop longs ----
function fontMetrics(buf) {
  const tables = {};
  for (let i = 0, n = buf.readUInt16BE(4); i < n; i++) {
    const o = 12 + i * 16;
    tables[buf.toString('latin1', o, o + 4)] = buf.readUInt32BE(o + 8);
  }
  const upm = buf.readUInt16BE(tables.head + 18);
  const nh = buf.readUInt16BE(tables.hhea + 34);
  const adv = (g) => buf.readUInt16BE(tables.hmtx + 4 * Math.min(g, nh - 1));
  // cmap : table Unicode au format 4 (BMP) ; caractère absent = glyphe 0.
  const cm = tables.cmap;
  let sub = null;
  for (let i = 0, n = buf.readUInt16BE(cm + 2); i < n; i++) {
    const o = cm + 4 + i * 8;
    const pid = buf.readUInt16BE(o), eid = buf.readUInt16BE(o + 2), off = cm + buf.readUInt32BE(o + 4);
    if (buf.readUInt16BE(off) === 4 && ((pid === 3 && eid === 1) || pid === 0)) { sub = off; break; }
  }
  const glyph = (cp) => {
    if (sub == null || cp > 0xffff) return 0;
    const segX2 = buf.readUInt16BE(sub + 6), ends = sub + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
    for (let s = 0; s < segX2; s += 2) {
      if (buf.readUInt16BE(ends + s) < cp) continue;
      const start = buf.readUInt16BE(starts + s);
      if (start > cp) return 0;
      const delta = buf.readInt16BE(deltas + s), ro = buf.readUInt16BE(ranges + s);
      if (!ro) return (cp + delta) & 0xffff;
      const g = buf.readUInt16BE(ranges + s + ro + 2 * (cp - start));
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  const cache = new Map();
  return (text, size, spacing = 0) => {
    let u = 0, n = 0;
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (!cache.has(cp)) cache.set(cp, adv(glyph(cp)));
      u += cache.get(cp); n++;
    }
    return (u * size) / upm + spacing * n;
  };
}

// ---- PNG minimal (RGBA), pour passer un portrait décodé à resvg ----
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function encodePng(rgba, w, h) {
  const chunk = (type, data) => {
    const t = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(t));
    return Buffer.concat([len, t, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// Texte sûr pour du XML : caractères interdits retirés, puis &<>"' échappés.
const xml = (s) => String(s ?? '').toWellFormed().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f￾￿]/g, '')
  .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const compact = (n) => {
  if (!Number.isFinite(n)) return '';
  const u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']].find(([x]) => n >= x);
  return u ? `${(n / u[0]).toFixed(n / u[0] >= 100 ? 0 : 2).replace(/\.?0+$/, '')}${u[1]}` : String(Math.round(n));
};

module.exports = function createCard({ PUBLIC_DIR, remotePortraits = process.env.TLI_CARD_REMOTE !== '0' } = {}) {
  const fontDir = path.join(PUBLIC_DIR, 'fonts');
  let fonts = null;
  const loadFonts = () => {
    if (!fonts) {
      fonts = {};
      for (const [k, f] of Object.entries(FONT_FILES)) {
        const buf = fs.readFileSync(path.join(fontDir, f));
        fonts[k] = { buf, width: fontMetrics(buf) };
      }
    }
    return fonts;
  };
  const fontsOk = Object.values(FONT_FILES).every((f) => fs.existsSync(path.join(fontDir, f)));

  // Héros : arbre de traits du build (traits.tree, ex. « Wind_Stalker ») → { hero, trait, portrait } de heroes.json.
  let heroes = null;
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/[\s_]+/g, '_');
  function heroInfo(tree) {
    if (!heroes) {
      heroes = new Map();
      try {
        for (const h of JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'heroes.json'), 'utf8')).heroes || []) {
          heroes.set(norm(h.key), h);
          heroes.set(norm(h.trait), h);
        }
      } catch { /* pas de liste */ }
    }
    const h = heroes.get(norm(tree));
    return h ? { hero: h.hero || '', trait: h.trait || '', portrait: h.portrait || '' } : { hero: '', trait: String(tree || '').replace(/_/g, ' ').trim(), portrait: '' };
  }

  // ---- Modules WebAssembly, chargés au premier rendu ----
  let wasm = null;
  const ready = () => wasm || (wasm = (async () => {
    const resvg = require('@resvg/resvg-wasm');
    await resvg.initWasm(fs.readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')));
    // @jsquash/webp rend un ImageData, absent de Node.
    if (typeof globalThis.ImageData === 'undefined') globalThis.ImageData = class ImageData { constructor(data, width, height) { this.data = data; this.width = width; this.height = height; } };
    const dec = await import('@jsquash/webp/decode.js');
    const dir = path.dirname(require.resolve('@jsquash/webp/package.json'));
    await dec.init(await WebAssembly.compile(fs.readFileSync(path.join(dir, 'codec', 'dec', 'webp_dec.wasm'))));
    return { Resvg: resvg.Resvg, decodeWebp: dec.default };
  })().catch((e) => { wasm = null; throw e; }));

  // Portrait du héros en PNG (data URI) : notre copie /tlidb/ si elle l'a, sinon l'image d'origine (gardée en
  // mémoire ; un échec n'est retenté qu'au bout de 10 minutes).
  const portraits = new Map();
  async function portrait(url) {
    const m = /^https:\/\/cdn\.tlidb\.com\/([\w./-]+\.(webp|png))$/.exec(url || '');
    if (!m || m[1].includes('..')) return null;
    const hit = portraits.get(url);
    if (hit && (hit.uri || Date.now() - hit.at < 600000)) return hit.uri;
    let uri = null;
    try {
      let data = null;
      try { data = fs.readFileSync(path.join(PUBLIC_DIR, 'tlidb', m[1])); } catch { /* pas dans la copie */ }
      if (!data && remotePortraits) {
        const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (r.ok) data = Buffer.from(await r.arrayBuffer());
      }
      if (data && data.length < 2e6) {
        if (m[2] === 'png') uri = 'data:image/png;base64,' + data.toString('base64');
        else {
          const img = await (await ready()).decodeWebp(data);
          uri = 'data:image/png;base64,' + encodePng(img.data, img.width, img.height).toString('base64');
        }
      }
    } catch { uri = null; }
    portraits.set(url, { uri, at: Date.now() });
    return uri;
  }

  let logo = null;
  const logoUri = () => logo || (logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(PUBLIC_DIR, 'logo.svg')).toString('base64'));

  // Texte qui tient en largeur : taille réduite jusqu'à min, puis coupé avec « … ».
  function fit(text, font, size, min, max, spacing = 0) {
    const width = loadFonts()[font].width;
    text = String(text || '').trim();
    let s = size;
    while (s > min && width(text, s, spacing) > max) s -= 2;
    if (width(text, s, spacing) <= max) return { text, size: s };
    const chars = [...text];
    while (chars.length > 1 && width(chars.join('') + '…', s, spacing) > max) chars.pop();
    return { text: chars.join('').trimEnd() + '…', size: s };
  }
  // Titre sur deux lignes au plus (coupé aux espaces), police réduite d'abord.
  function wrapTitle(text, max) {
    const width = loadFonts().cond.width;
    for (let size = 78; size >= 56; size -= 4) {
      if (width(text, size) <= max) return { lines: [text], size };
    }
    const size = 60;
    const words = text.split(/\s+/);
    let first = '';
    for (let i = 0; i < words.length; i++) {
      const next = first ? `${first} ${words[i]}` : words[i];
      if (width(next, size) > max && first) {
        const rest = words.slice(i).join(' ');
        return { lines: [first, fit(rest, 'cond', size, size, max).text], size };
      }
      first = next;
    }
    return { lines: [fit(text, 'cond', size, size, max).text], size };
  }

  // SVG de la carte. info : { title, hero, trait, level, skill, dps, author, portrait (data URI ou null) } ;
  // generic : carte du site, sans build.
  function svg(info, generic = false) {
    const X = 420, MAXW = W - X - 72;
    const t = (x, y, font, size, fill, text, extra = '') => `<text x="${x}" y="${y}" font-family="${FAMILY[font === 'sans' ? 'sans' : 'cond']}" font-weight="${font === 'cond' ? 700 : 600}" font-size="${size}" fill="${fill}"${extra}>${xml(text)}</text>`;
    const parts = [];
    parts.push(`<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10131a"/><stop offset="1" stop-color="${C.bg}"/></linearGradient>
<radialGradient id="glow" cx="0.18" cy="0.42" r="0.5"><stop offset="0" stop-color="${C.accent}" stop-opacity="0.22"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></radialGradient>
<radialGradient id="glow2" cx="0.95" cy="-0.1" r="0.7"><stop offset="0" stop-color="${C.accent}" stop-opacity="0.12"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></radialGradient>
<linearGradient id="ring" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c2410c"/><stop offset="0.55" stop-color="${C.accent}"/><stop offset="1" stop-color="${C.accent2}"/></linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.accent}"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></linearGradient>
<clipPath id="pc"><rect x="72" y="140" width="300" height="300" rx="28"/></clipPath>
</defs>`);
    parts.push(`<rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#glow)"/><rect width="${W}" height="${H}" fill="url(#glow2)"/>`);
    parts.push(`<rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="22" fill="none" stroke="${C.line}" stroke-width="3"/>`);
    parts.push(`<rect x="0" y="0" width="${W}" height="6" fill="url(#bar)"/>`);
    // Portrait (ou le logo en grand).
    parts.push(`<rect x="72" y="140" width="300" height="300" rx="28" fill="${C.panel2}"/>`);
    if (info.portrait) parts.push(`<image href="${info.portrait}" x="72" y="140" width="300" height="300" preserveAspectRatio="xMidYMid slice" clip-path="url(#pc)"/>`);
    else parts.push(`<image href="${logoUri()}" x="80" y="148" width="284" height="284" clip-path="url(#pc)"/>`);
    parts.push(`<rect x="72" y="140" width="300" height="300" rx="28" fill="none" stroke="url(#ring)" stroke-width="5"/>`);
    // Colonne de droite.
    let y = 168;
    const kicker = generic ? 'TORCHLIGHT: INFINITE' : ['TORCHLIGHT: INFINITE BUILD', info.level ? `LV ${info.level}` : ''].filter(Boolean).join('  ·  ');
    parts.push(t(X, y, 'sans', 22, C.muted, kicker, ' letter-spacing="3"'));
    const title = wrapTitle(String(info.title || 'Torchlight: Infinite build'), MAXW);
    y += 10;
    for (const line of title.lines) { y += Math.round(title.size * 0.98); parts.push(t(X, y, 'cond', title.size, C.text, line)); }
    const heroLine = [info.hero, info.trait].filter(Boolean).join('  ·  ');
    if (heroLine) { y += 54; const f = fit(heroLine, 'sans', 34, 26, MAXW); parts.push(t(X, y, 'sans', f.size, C.accent2, f.text)); }
    // Compétence et DPS, côte à côte.
    const statY = Math.max(y + 70, 420);
    const dpsText = info.dps ? compact(info.dps) : '';
    const dpsW = dpsText ? Math.ceil(loadFonts().cond.width(dpsText, 72)) + 70 : 0;
    const skillMax = MAXW - (dpsW ? dpsW + 40 : 0);
    if (info.skill) {
      parts.push(t(X, statY, 'sans', 18, C.muted, 'MAIN SKILL', ' letter-spacing="2.5"'));
      const f = fit(info.skill, 'condSemi', 48, 34, skillMax);
      parts.push(`<text x="${X}" y="${statY + 56}" font-family="${FAMILY.cond}" font-weight="600" font-size="${f.size}" fill="${C.text}">${xml(f.text)}</text>`);
    }
    if (dpsText) {
      // À droite quand il y a une compétence, sinon à sa place.
      const [sx, anchor] = info.skill ? [W - 72, ' text-anchor="end"'] : [X, ''];
      parts.push(t(sx, statY, 'sans', 18, C.muted, 'DPS', ' letter-spacing="2.5"' + anchor));
      parts.push(t(sx, statY + 64, 'cond', 72, C.accent, dpsText, anchor));
    }
    if (generic) {
      parts.push(t(X, y + 56, 'sans', 28, C.muted, 'Share and browse builds: gear, skills, talents and DPS.'));
    }
    // Pied : logo et nom du site, auteur à droite.
    parts.push(`<line x1="72" y1="520" x2="${W - 72}" y2="520" stroke="${C.line}" stroke-width="2"/>`);
    parts.push(`<image href="${logoUri()}" x="72" y="546" width="48" height="48"/>`);
    parts.push(`<text x="136" y="583" font-family="${FAMILY.cond}" font-weight="700" font-size="34" fill="${C.text}">TLI <tspan fill="${C.accent}">Companion</tspan></text>`);
    const right = info.author ? `by ${info.author}` : 'tlicompanion.com';
    const fr = fit(right, 'sans', 28, 20, 560);
    parts.push(t(W - 72, 581, 'sans', fr.size, info.author ? C.accent2 : C.muted, fr.text, ' text-anchor="end"'));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('\n')}</svg>`;
  }

  async function render(info, generic = false) {
    const { Resvg } = await ready();
    const f = loadFonts();
    const data = { ...info, portrait: info.portraitUrl ? await portrait(info.portraitUrl) : null };
    const r = new Resvg(svg(data, generic), {
      fitTo: { mode: 'original' },
      font: { fontBuffers: Object.values(f).map((x) => x.buf), loadSystemFonts: false, defaultFontFamily: FAMILY.sans, sansSerifFamily: FAMILY.sans },
    });
    return Buffer.from(r.render().asPng());
  }

  return { available: () => DEPS && fontsOk, heroInfo, render, svg, W, H };
};
module.exports.fontMetrics = fontMetrics;
module.exports.encodePng = encodePng;
