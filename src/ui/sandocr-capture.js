// Fenêtre cachée (jamais affichée) de la lecture de commande Sandlord, voir src/sandocr.js.
// Tout reste en mémoire : flux vidéo -> ImageBitmap -> OffscreenCanvas -> Uint8Array. Pas de <img>, pas de data-URL,
// pas de blob d'image capturée, pas d'IndexedDB. Seules les zones choisies sont découpées ; chaque tampon est mis à
// zéro juste après usage et l'image est fermée dans un finally. Rien n'est écrit dans la console.
const N = 24; // taille de comparaison des icônes
let refs = null;

async function grab(id) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: 7680, maxHeight: 4320, maxFrameRate: 5 } } });
  const track = stream.getVideoTracks()[0];
  try { return await new ImageCapture(track).grabFrame(); } finally { stream.getTracks().forEach((t) => t.stop()); }
}

// Découpe b (pixels de l'image) agrandie de « scale », éventuellement en gris inversé contrasté ; BGRA pour WinRT.
function cut(src, b, scale, boost) {
  const k = Math.min(scale, 3000 / Math.max(b.w, b.h)); // reste sous la taille maximale de l'OCR
  const W = Math.max(1, Math.round(b.w * k)), H = Math.max(1, Math.round(b.h * k));
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, W, H);
  const id = x.getImageData(0, 0, W, H), p = id.data;
  for (let i = 0; i < p.length; i += 4) {
    if (boost) { let l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; l = 255 - Math.min(255, Math.max(0, (l - 60) * 1.8)); p[i] = p[i + 1] = p[i + 2] = l; }
    else { const r = p[i]; p[i] = p[i + 2]; p[i + 2] = r; }
  }
  const px = new Uint8Array(p.length); px.set(p); p.fill(0);
  x.clearRect(0, 0, W, H); c.width = c.height = 0;
  return { px, W, H, k };
}
async function ocr(src, b, scale, boost) {
  const { px, W, H, k } = cut(src, b, scale, boost);
  try {
    const r = await window.sandocr.ocr(px, W, H);
    return { words: (r && r.ok && r.words) || [], k };
  } finally { px.fill(0); }
}

function vec(img, b, bg) {
  const c = new OffscreenCanvas(N, N), x = c.getContext('2d', { willReadFrequently: true });
  if (bg) { x.fillStyle = `rgb(${bg})`; x.fillRect(0, 0, N, N); }
  if (b) x.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, N, N); else x.drawImage(img, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, out = new Uint8ClampedArray(d);
  d.fill(0); c.width = c.height = 0;
  return out;
}
async function loadRefs() {
  if (refs) return refs;
  const list = await window.sandocr.icons();
  refs = [];
  for (const g of list || []) { try { refs.push({ key: g.key, img: await createImageBitmap(new Blob([g.bytes], { type: 'image/webp' })) }); } catch { /* icône illisible */ } }
  return refs;
}

const clampBox = (b, z) => {
  const x = Math.max(z.x, b.x), y = Math.max(z.y, b.y);
  return { x, y, w: Math.min(z.x + z.w, b.x + b.w) - x, h: Math.min(z.y + z.h, b.y + b.h) - y };
};
const NUM = /\d\s*\/\s*\d/;

// Zone du besoin : repérage du « n/m » à x2, relecture serrée en 6 variantes (vote dans sandocr-core.js),
// puis l'icône juste à gauche du nombre, comparée aux icônes de l'app.
async function readNeed(frame, zr) {
  const needTexts = [];
  const r1 = await ocr(frame, zr, 2, false);
  needTexts.push(r1.words.map((w) => w.t).join(''));
  const hit = r1.words.filter((w) => NUM.test(w.t)).sort((a, b) => a.y - b.y)[0];
  const nb0 = hit ? { x: zr.x + hit.x / r1.k, y: zr.y + hit.y / r1.k, w: hit.w / r1.k, h: hit.h / r1.k } : null;
  const nb = nb0;
  const box = nb ? clampBox({ x: nb.x - nb.h * 0.6, y: nb.y - nb.h * 0.6, w: nb.w + nb.h * 3, h: nb.h * 2.2 }, zr) : zr;
  let fine = null; // position du nombre relue de plus près (sert à placer l'icône)
  for (const sc of [4, 5, 6]) for (const boost of [false, true]) {
    const r = await ocr(frame, box, nb ? sc : sc - 1, boost);
    needTexts.push(r.words.map((w) => w.t).join(''));
    const h = !fine && !boost && r.words.find((w) => NUM.test(w.t));
    if (h) fine = { x: box.x + h.x / r.k, y: box.y + h.y / r.k, w: h.w / r.k, h: h.h / r.k };
  }
  let good = null;
  if (fine || nb) {
    const nb = fine || nb0;
    const s = nb.h * 2.5;
    const ib = clampBox({ x: nb.x - s - nb.h * 0.25, y: nb.y + nb.h / 2 - s / 2, w: s, h: s }, zr);
    if (ib.w > 4 && ib.h > 4) good = await matchIcon(frame, ib, zr);
  }
  return { needTexts, good };
}

async function matchIcon(frame, ib, zr) {
  const list = await loadRefs();
  if (!list.length) return null;
  // Couleur du fond juste à gauche de l'icône (dans la zone), pour poser les icônes de l'app dessus.
  const px = { x: Math.max(zr.x, Math.round(ib.x - 4)), y: Math.round(ib.y + ib.h / 2) };
  const c1 = new OffscreenCanvas(1, 1), x1 = c1.getContext('2d', { willReadFrequently: true });
  x1.drawImage(frame, px.x, px.y, 1, 1, 0, 0, 1, 1);
  const bgp = x1.getImageData(0, 0, 1, 1).data, bg = [bgp[0], bgp[1], bgp[2]];
  bgp.fill(0); c1.width = c1.height = 0;
  const caps = [];
  for (const dx of [-6, -4, -2, 0, 2, 4, 6]) for (const dy of [-6, -4, -2, 0, 2, 4, 6]) for (const ds of [-4, -2, 0, 2]) {
    const b = clampBox({ x: ib.x + dx - ds / 2, y: ib.y + dy - ds / 2, w: ib.w + ds, h: ib.h + ds }, zr);
    if (b.w > 4 && b.h > 4) caps.push(vec(frame, b));
  }
  let top = null, second = Infinity;
  try {
    for (const g of list) {
      const rv = vec(g.img, null, bg), ra = vec(g.img, null, null);
      let d = Infinity;
      for (const cp of caps) {
        let a = 0, wt = 0;
        for (let i = 0; i < cp.length; i += 4) { const k = 0.25 + ra[i + 3] / 255; a += k * (Math.abs(cp[i] - rv[i]) + Math.abs(cp[i + 1] - rv[i + 1]) + Math.abs(cp[i + 2] - rv[i + 2])); wt += 3 * k; }
        d = Math.min(d, a / wt);
      }
      if (!top || d < top.dist) { if (top) second = top.dist; top = { key: g.key, dist: d }; } else if (d < second) second = d;
    }
  } finally { for (const cp of caps) cp.fill(0); }
  return top && { key: top.key, dist: Math.round(top.dist * 10) / 10, next: Math.round(second * 10) / 10 };
}

async function readTime(frame, zr) {
  const timeTexts = [];
  for (const sc of [2, 3, 4]) for (const boost of [false, true]) {
    const r = await ocr(frame, zr, sc, boost);
    timeTexts.push(r.words.map((w) => w.t).join(' '));
  }
  return timeTexts;
}

const rect = (z, W, H) => {
  const x = Math.round(z.x * W), y = Math.round(z.y * H);
  return { x, y, w: Math.max(1, Math.min(W - x, Math.round(z.w * W))), h: Math.max(1, Math.min(H - y, Math.round(z.h * H))) };
};

window.sandocr.onJob(async (job) => {
  let frame = null, res = null;
  const t0 = performance.now();
  try {
    try {
      frame = job.fixture ? await createImageBitmap(new Blob([job.fixture])) : await grab(job.sourceId);
    } catch { frame = null; }
    if (job.fixture) job.fixture.fill(0);
    // Fenêtre réduite ou introuvable : pas d'image (ou une image vide).
    if (!frame || frame.width < 64 || frame.height < 64) { res = { noFrame: true }; return; }
    const W = frame.width, H = frame.height;
    res = { needTexts: [], timeTexts: [], good: null };
    if (job.zones.need) Object.assign(res, await readNeed(frame, rect(job.zones.need, W, H)));
    if (job.zones.time) res.timeTexts = await readTime(frame, rect(job.zones.time, W, H));
    res.ms = Math.round(performance.now() - t0);
  } catch {
    res = null;
  } finally {
    if (frame) frame.close(); // libère l'image capturée
    frame = null;
    window.sandocr.done(job.id, res);
  }
});
