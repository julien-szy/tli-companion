// Choix des zones à lire (src/sandocr.js) : une image figée de la fenêtre du jeu, dessinée dans un canvas (en
// mémoire seulement, effacée à la fermeture), sur laquelle le joueur trace un rectangle par zone : la ressource
// demandée (icône + « 0/5764 ») puis le temps (« Time Taken », facultatif). Les zones sont gardées en proportions.
const $ = (id) => document.getElementById(id);
const canvas = $('shot'), wrap = $('wrap'), msg = $('msg');
let t = I18N.make('en');
let zones = { need: null, time: null };
try { const q = JSON.parse(new URLSearchParams(location.search).get('zones') || '{}'); zones = { need: q.need || null, time: q.time || null }; } catch { /* zones vides */ }
let step = zones.need ? 'done' : 'need';
let drag = null, hasShot = false;

function wipe() {
  const x = canvas.getContext('2d');
  if (canvas.width && canvas.height) x.clearRect(0, 0, canvas.width, canvas.height);
  canvas.width = canvas.height = 0;
  hasShot = false;
}

async function capture() {
  wipe();
  wrap.hidden = true; msg.hidden = false; msg.textContent = '…';
  let frame = null;
  try {
    const id = await window.sandocr.source();
    if (id) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: 7680, maxHeight: 4320, maxFrameRate: 5 } } });
      const track = stream.getVideoTracks()[0];
      try { frame = await new ImageCapture(track).grabFrame(); } finally { stream.getTracks().forEach((k) => k.stop()); }
    }
    if (!frame || frame.width < 64 || frame.height < 64) { msg.textContent = t('oc.noGame'); return; }
    canvas.width = frame.width; canvas.height = frame.height;
    canvas.getContext('2d').drawImage(frame, 0, 0);
    hasShot = true; wrap.hidden = false; msg.hidden = true;
  } catch {
    msg.textContent = t('oc.noGame');
  } finally {
    if (frame) frame.close();
    render();
  }
}

// Rectangles des zones, au-dessus du canvas (en proportions, donc à la taille affichée).
function render() {
  wrap.querySelectorAll('.box').forEach((b) => b.remove());
  const add = (z, cls, label) => {
    if (!z) return;
    const b = document.createElement('div');
    b.className = 'box ' + cls;
    b.style.left = z.x * 100 + '%'; b.style.top = z.y * 100 + '%'; b.style.width = z.w * 100 + '%'; b.style.height = z.h * 100 + '%';
    const s = document.createElement('span'); s.textContent = label; b.appendChild(s);
    wrap.appendChild(b);
  };
  add(zones.need, 'need', t('oc.zNeed'));
  add(zones.time, 'time', t('oc.zTime'));
  if (drag && drag.z) add(drag.z, step === 'time' ? 'time' : 'need', t(step === 'time' ? 'oc.zTime' : 'oc.zNeed'));
  const st = $('step');
  st.className = step === 'time' ? 'time' : '';
  st.innerHTML = '';
  const b = document.createElement('b'); b.textContent = t(step === 'need' ? 'oc.stepNeed' : step === 'time' ? 'oc.stepTime' : 'oc.stepDone');
  st.appendChild(b);
  if (!hasShot) { const h = document.createElement('div'); h.className = 'priv'; h.textContent = t('oc.hint'); st.appendChild(h); }
  $('bSkip').hidden = step !== 'time';
  $('bSave').disabled = !zones.need;
}

const pos = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
};
canvas.addEventListener('pointerdown', (e) => {
  if (!hasShot) return;
  if (step === 'done') { step = 'need'; zones = { need: null, time: null }; }
  canvas.setPointerCapture(e.pointerId);
  drag = { a: pos(e), z: null };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const b = pos(e);
  drag.z = { x: Math.min(drag.a.x, b.x), y: Math.min(drag.a.y, b.y), w: Math.abs(b.x - drag.a.x), h: Math.abs(b.y - drag.a.y) };
  render();
});
canvas.addEventListener('pointerup', () => {
  if (!drag) return;
  const z = drag.z; drag = null;
  if (z && z.w > 0.005 && z.h > 0.005) {
    if (step === 'need') { zones.need = z; step = 'time'; } else if (step === 'time') { zones.time = z; step = 'done'; }
  }
  render();
});

$('bCap').onclick = capture;
$('bRedo').onclick = () => { zones = { need: null, time: null }; step = 'need'; render(); };
$('bSkip').onclick = () => { zones.time = null; step = 'done'; render(); };
$('bCancel').onclick = () => { wipe(); window.sandocr.pickClose(); };
$('bSave').onclick = () => { if (!zones.need) return; wipe(); window.sandocr.pickSave(zones); };
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('bCancel').click(); });
window.addEventListener('pagehide', wipe);

(async () => {
  try { const lang = await window.sandocr.lang(); t = I18N.make(lang); document.documentElement.lang = lang; } catch { /* anglais */ }
  I18N.apply(document, t);
  render();
  capture();
})();
