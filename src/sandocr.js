// Lecture d'une commande Sandlord à l'écran (Réglages › Alertes et sons, désactivée par défaut).
// À l'entrée d'une commande et au reroll, une image de la fenêtre du jeu (jamais de l'écran entier) est prise dans
// une fenêtre cachée ; seules les zones choisies par le joueur y sont découpées et lues, puis l'image est fermée.
// Confidentialité : tout reste en mémoire. Pas de fichier (même temporaire), pas de cache (session Electron en
// mémoire, aucune <img> ni data-URL, pas d'IndexedDB), rien dans les logs, rien sur le réseau. Les pixels passent au
// worker OCR (PowerShell, Windows.Media.Ocr) par son entrée standard, en binaire ; chaque tampon est mis à zéro juste
// après usage. Ne ressortent que le besoin, la marchandise et la durée lue. Le worker et la fenêtre cachée se ferment
// après une minute sans lecture.
const { BrowserWindow, desktopCapturer, ipcMain, screen } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Core = require('./sandocr-core');

const GAME_TITLE = /^Torchlight\s*:?\s*Infinite$/i;
const IDLE_MS = 60000;
const PARTITION = 'sandocr'; // sans « persist: » : session gardée en mémoire seulement
// Le script du worker est hors de l'archive asar (voir build.asarUnpack) : PowerShell lit un vrai fichier.
const WORKER = path.join(__dirname, 'sandocr-worker.ps1').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');

class SandOcr {
  // goods : marchandises (data/sandlord_goods.json) ; iconDir : icônes intégrées (src/ui/icons/cache).
  constructor({ goods, iconDir, lang }) {
    this.goods = goods;
    this.iconDir = iconDir;
    this.lang = lang || (() => 'en');
    this.goodKeys = new Set(goods.map((g) => g.key));
    this.worker = null; this.workerReady = null; this.pending = [];
    this.win = null; this.winReady = null; this.jobs = new Map(); this.jobId = 0;
    this.picker = null; this.onPicked = null;
    this.sourceId = null;
    this.idle = null;
    this.chain = Promise.resolve();
    ipcMain.handle('sandocr:ocr', (e, px, w, h) => (this._own(e) ? this._ocr(px, w, h) : null));
    ipcMain.handle('sandocr:icons', (e) => (this._own(e) ? this._icons() : null));
    ipcMain.handle('sandocr:source', async (e) => (this._own(e) ? this._source() : null));
    ipcMain.handle('sandocr:lang', (e) => (this._own(e) ? this.lang() : 'en'));
    ipcMain.on('sandocr:done', (e, id, res) => {
      if (!this._own(e)) return;
      const j = this.jobs.get(id);
      if (j) { this.jobs.delete(id); j(res); }
    });
    ipcMain.handle('sandocr:pickSave', (e, zones) => {
      if (!this.picker || e.sender !== this.picker.webContents) return false;
      if (this.onPicked) this.onPicked(zones);
      this.picker.close();
      return true;
    });
    ipcMain.handle('sandocr:pickClose', (e) => { if (this.picker && e.sender === this.picker.webContents) this.picker.close(); });
  }

  _own(e) {
    return (this.win && !this.win.isDestroyed() && e.sender === this.win.webContents)
      || (this.picker && !this.picker.isDestroyed() && e.sender === this.picker.webContents);
  }

  // Fenêtre du jeu (identifiant de capture), gardée tant qu'elle marche. Liste sans vignettes : aucune image.
  async _source(fresh) {
    if (this.sourceId && !fresh) return this.sourceId;
    const list = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false });
    const s = list.find((x) => GAME_TITLE.test(x.name.trim()));
    this.sourceId = s ? s.id : null;
    return this.sourceId;
  }

  // ---------- Worker OCR ----------
  _startWorker() {
    if (this.worker) return this.workerReady;
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const w = spawn(ps, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', WORKER], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    this.worker = w;
    let buf = '';
    this.workerReady = new Promise((ok) => {
      const fail = () => { ok(false); };
      w.on('error', fail);
      w.on('exit', () => {
        if (this.worker === w) { this.worker = null; this.workerReady = null; }
        fail();
        for (const p of this.pending.splice(0)) p(null);
      });
      w.stdout.setEncoding('utf8');
      w.stdout.on('data', (d) => {
        buf += d;
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line) continue;
          let msg = null; try { msg = JSON.parse(line); } catch { /* ligne illisible */ }
          if (msg && msg.ready) { ok(true); continue; }
          const p = this.pending.shift();
          if (p) p(msg);
        }
      });
    });
    w.stdin.on('error', () => {});
    return this.workerReady;
  }

  // Une image BGRA (Uint8Array) au worker ; renvoie les mots lus. Le tampon est mis à zéro ici aussi.
  async _ocr(px, w, h) {
    const bytes = px instanceof Uint8Array ? px : null;
    try {
      if (!bytes || !(w > 0) || !(h > 0) || bytes.length !== w * h * 4) return { ok: false };
      if (!(await this._startWorker()) || !this.worker) return { ok: false };
      const hdr = Buffer.alloc(8); hdr.writeInt32LE(w, 0); hdr.writeInt32LE(h, 4);
      const res = new Promise((ok) => this.pending.push(ok));
      this.worker.stdin.write(hdr);
      // Vue sur le même tampon (pas de copie) : il est mis à zéro une fois la réponse reçue, donc après l'envoi.
      this.worker.stdin.write(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length));
      return (await res) || { ok: false };
    } finally {
      if (bytes) bytes.fill(0);
    }
  }

  // Icônes des marchandises, lues dans l'app (jamais téléchargées) : nom du fichier = sha1 de l'adresse.
  _icons() {
    return this.goods.map((g) => {
      const f = path.join(this.iconDir, crypto.createHash('sha1').update(g.img).digest('hex') + '.webp');
      try { return { key: g.key, bytes: new Uint8Array(fs.readFileSync(f)) }; } catch { return null; }
    }).filter(Boolean);
  }

  // ---------- Fenêtre cachée de capture ----------
  _ensureWin() {
    if (this.win && !this.win.isDestroyed()) return this.winReady;
    this.win = new BrowserWindow({
      show: false, focusable: false, skipTaskbar: true, width: 200, height: 100,
      webPreferences: { preload: path.join(__dirname, 'sandocr-preload.js'), partition: PARTITION, backgroundThrottling: false, spellcheck: false },
    });
    this.win.on('closed', () => { this.win = null; this.winReady = null; for (const j of this.jobs.values()) j(null); this.jobs.clear(); });
    this.winReady = this.win.loadFile(path.join(__dirname, 'ui', 'sandocr-capture.html')).then(() => true, () => false);
    return this.winReady;
  }

  _touch() {
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.release(), IDLE_MS);
  }

  // Une lecture des zones choisies. Les lectures se suivent (jamais deux images en même temps).
  // Renvoie { status: 'ok' | 'noGame' | 'noRead' | 'error', need, have, key, timeMs }.
  read(zones, opts = {}) {
    const run = async () => {
      const z = { need: Core.normZone(zones && zones.need), time: Core.normZone(zones && zones.time) };
      if (!z.need && !z.time) return { status: 'error' };
      this._touch();
      let src = opts.fixture ? null : await this._source();
      if (!src && !opts.fixture) return { status: 'noGame' };
      if (!(await this._ensureWin()) || !this.win) return { status: 'error' };
      const ask = (id) => new Promise((ok) => {
        const n = ++this.jobId;
        const t = setTimeout(() => { this.jobs.delete(n); ok(null); }, 20000);
        this.jobs.set(n, (r) => { clearTimeout(t); ok(r); });
        this.win.webContents.send('sandocr:job', { id: n, sourceId: id, zones: z, fixture: opts.fixture || null });
      });
      let r = await ask(src);
      // Fenêtre du jeu rouverte depuis (identifiant périmé) : on la cherche à nouveau, une fois.
      if (r && r.noFrame && !opts.fixture) { src = await this._source(true); r = src ? await ask(src) : r; }
      this._touch();
      if (!r) return { status: 'error' };
      if (r.noFrame) return { status: 'noGame' };
      const d = Core.decide(r, this.goodKeys);
      const ok = d.need != null || d.timeMs != null;
      return { status: ok ? 'ok' : 'noRead', ...d, iconDist: r.good ? r.good.dist : null, ms: r.ms };
    };
    const p = this.chain.then(run, run).catch(() => ({ status: 'error' }));
    this.chain = p;
    return p;
  }

  // ---------- Choix des zones (fenêtre visible, ouverte par le joueur) ----------
  // Une image figée de la fenêtre du jeu, dessinée dans un canvas de la fenêtre (en mémoire) ; le joueur y trace
  // un rectangle par zone. Renvoie les zones (proportions) à onPicked.
  pick(current, onPicked, parent) {
    this.onPicked = (zones) => onPicked({ need: Core.normZone(zones && zones.need), time: Core.normZone(zones && zones.time) });
    if (this.picker && !this.picker.isDestroyed()) { this.picker.show(); this.picker.focus(); return; }
    const wa = screen.getPrimaryDisplay().workArea;
    const w = Math.round(wa.width * 0.8), h = Math.round(wa.height * 0.85);
    this.picker = new BrowserWindow({
      width: w, height: h, x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2),
      minWidth: 640, minHeight: 420, show: false, autoHideMenuBar: true, backgroundColor: '#0e1015', title: 'TLI Companion',
      parent: parent && !parent.isDestroyed() ? parent : undefined,
      webPreferences: { preload: path.join(__dirname, 'sandocr-preload.js'), partition: PARTITION, spellcheck: false },
    });
    this.picker.setMenu(null);
    this.picker.loadFile(path.join(__dirname, 'ui', 'sandocr-pick.html'), { query: { zones: JSON.stringify(Core.normalize({ zones: current }).zones) } });
    this.picker.once('ready-to-show', () => { if (this.picker) { this.picker.show(); this.picker.focus(); } });
    this.picker.on('closed', () => { this.picker = null; this.onPicked = null; });
  }

  // Ferme tout : worker, fenêtre cachée (la fenêtre de choix des zones reste, si elle est ouverte).
  release() {
    clearTimeout(this.idle); this.idle = null;
    if (this.worker) { try { this.worker.stdin.end(); this.worker.kill(); } catch { /* déjà fermé */ } this.worker = null; this.workerReady = null; }
    for (const p of this.pending.splice(0)) p(null);
    if (this.win && !this.win.isDestroyed()) this.win.destroy();
    this.win = null; this.winReady = null;
  }

  dispose() {
    this.release();
    if (this.picker && !this.picker.isDestroyed()) this.picker.destroy();
  }
}

module.exports = { SandOcr, GAME_TITLE };
