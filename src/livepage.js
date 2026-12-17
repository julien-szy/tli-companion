// Page live : la session en cours sur ton téléphone (même réseau Wi-Fi) ou dans OBS (mode streamer).
// Désactivée par défaut. Protégée par une clé secrète dans l'adresse ; sur ce PC seulement (127.0.0.1) tant que
// « téléphone » n'est pas coché. La page ne fait que lire : rien ne peut être modifié depuis le téléphone.
// Elle reprend le style choisi pour le widget (src/ui/skins) et ses options de lisibilité, sans recharger la source OBS.
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');

const PORT = 47700;
const UI = path.join(__dirname, 'ui');
// Fichiers servis sans clé : feuilles de style des styles et polices (rien de personnel).
const STATIC = /^\/(skins\/[a-z0-9]+\.css|fonts\/[a-z0-9-]+\.(?:css|woff2))$/;
const TYPES = { css: 'text/css; charset=utf-8', woff2: 'font/woff2' };

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal && !/^169\.254\./.test(a.address)) return a.address;
  }
  return null;
}

const PAGE = (lang) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TLI Companion — live</title><style>
:root{--bga:1;--bg:#0f1115;--card:#171a21;--page:#0f1115;--line:#262a33;--text:#e8e6e3;--muted:#8b8f98;--pos:#5fd38d;--neg:#ff6b6b;--accent:#ff8a3d}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--text);font:15px/1.4 "Segoe UI",system-ui,sans-serif;padding:14px}
body.obs{background:transparent;padding:6px;--bga:.8}body.obs .hide-obs{display:none}
.lp-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.lp-k{color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.lp-c{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}.lp-v{font-size:24px;font-weight:700;font-variant-numeric:tabular-nums}
body.obs .lp-c{background:var(--bg)}.pos{color:var(--pos)}.neg{color:var(--neg)}.muted{color:var(--muted)}
.lp-title{font-size:16px;margin:0 0 10px;color:var(--accent)}.lp-drops{list-style:none;margin:0;padding:0}.lp-drops li{display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--line);font-size:14px}
.lp-alert{background:rgba(255,138,61,.14);border:1px solid rgba(255,138,61,.45);border-radius:8px;padding:8px 10px;margin-top:6px;font-size:14px}
.lp-sec{margin-top:12px}
</style><link rel="stylesheet" id="skinCss"><link rel="stylesheet" href="skins/a11y.css"></head><body class="lp"><h1 class="lp-title hide-obs">TLI Companion</h1>
<div class="lp-grid"><div class="lp-c"><div class="lp-k" id="lProfitK"></div><div class="lp-v" id="lProfit">–</div></div><div class="lp-c"><div class="lp-k">FE/h</div><div class="lp-v" id="lPh">–</div></div>
<div class="lp-c"><div class="lp-k" id="lMapsK"></div><div class="lp-v" id="lMaps">–</div></div><div class="lp-c"><div class="lp-k" id="lTimeK"></div><div class="lp-v" id="lTime">–</div></div></div>
<section class="lp-c lp-sec"><div class="lp-k" id="lCurK"></div><div id="lCur">–</div></section>
<section class="lp-c lp-sec hide-obs"><div class="lp-k" id="lAlertsK"></div><div id="lAlerts"></div></section>
<section class="lp-c lp-sec"><div class="lp-k" id="lDropsK"></div><ul class="lp-drops" id="lDrops"></ul></section>
<script>
const P=new URLSearchParams(location.search);if(P.get('mode')==='obs')document.body.classList.add('obs');
const LG=document.documentElement.lang;const LS={fr:{p:'Profit de la session',m:'Cartes',t:'Temps',c:'Carte en cours',a:'Alertes',d:'Derniers drops',hub:'Au repaire',off:'Pas de session de farm en cours',lost:'Connexion perdue avec le PC…'},en:{p:'Session profit',m:'Maps',t:'Time',c:'Current map',a:'Alerts',d:'Latest drops',hub:'In the hideout',off:'No farm session running',lost:'Lost connection to the PC…'},ru:{p:'Прибыль за сессию',m:'Карты',t:'Время',c:'Текущая карта',a:'Оповещения',d:'Последний дроп',hub:'В убежище',off:'Сессия фарма не запущена',lost:'Связь с ПК потеряна…'},zh:{p:'本次收益',m:'地图',t:'时间',c:'当前地图',a:'提醒',d:'最新掉落',hub:'在藏身处',off:'当前没有刷图记录',lost:'与电脑的连接已断开…'}};const L=LS[LG]||LS.en;const LOC={fr:'fr-FR',ru:'ru-RU',zh:'zh-CN'}[LG]||'en-US';
for(const[id,k]of[['lProfitK','p'],['lMapsK','m'],['lTimeK','t'],['lCurK','c'],['lAlertsK','a'],['lDropsK','d']])document.getElementById(id).textContent=L[k];
const f=(v,s)=>(v==null?'–':(s&&v>0?'+':'')+(Math.abs(v)<100?(+v).toLocaleString(LOC,{minimumFractionDigits:1,maximumFractionDigits:1}):Math.round(v).toLocaleString(LOC)));const d=(ms)=>{const m=Math.floor(ms/60000);return Math.floor(m/60)+'h'+String(m%60).padStart(2,'0')};
const e=(s)=>String(s??'').replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SKINS=['registre','graphite','reliquaire','atelier','hud','terminal','minimal'];
function look(l){if(!l)return;const sk=SKINS.includes(l.skin)?'skins/'+l.skin+'.css':null;const ln=document.getElementById('skinCss');
if(ln.getAttribute('href')!==sk){if(sk)ln.setAttribute('href',sk);else ln.removeAttribute('href');}
const b=document.body.classList;b.toggle('outline',!!l.outline);b.toggle('hc',!!l.hc);b.toggle('plain',!!(l.outline||l.hc));
const fn=(v)=>(typeof v==='string'&&/^[\\p{L}\\p{N} .'-]{1,48}$/u.test(v)?v:'');const f=l.font||{},tx=fn(f.text),ti=fn(f.title);
let css='';if(tx)css+='html body, html body *{font-family:"'+tx+'",system-ui,sans-serif !important}';if(ti)css+='html body :is(.lp-title,#lProfit){font-family:"'+ti+'",Georgia,serif !important}';
let st=document.getElementById('userFont');if(!st){st=document.createElement('style');st.id='userFont';document.head.appendChild(st);}if(st.textContent!==css)st.textContent=css;}
const K=P.get('k')||location.pathname.replace(/^\\//,'');
async function tick(){try{const r=await fetch('/data?k='+encodeURIComponent(K),{cache:'no-store'});if(!r.ok)throw 0;const s=await r.json();look(s.look);
const pr=document.getElementById('lProfit');pr.textContent=f(s.profit,true);pr.className='lp-v '+(s.profit>=0?'pos':'neg');
document.getElementById('lPh').textContent=f(s.perHour);document.getElementById('lMaps').textContent=s.runs??'–';document.getElementById('lTime').textContent=s.timeMs?d(s.timeMs):'–';
document.getElementById('lCur').innerHTML=!s.recording?'<span class="muted">'+L.off+'</span>':s.current?e(s.current.name)+' <b class="'+(s.current.profit>=0?'pos':'neg')+'">'+f(s.current.profit,true)+' FE</b>':'<span class="muted">'+L.hub+'</span>';
document.getElementById('lAlerts').innerHTML=(s.alerts||[]).map((a)=>'<div class="lp-alert">'+e(a.text)+'</div>').join('')||'<span class="muted">–</span>';
document.getElementById('lDrops').innerHTML=(s.drops||[]).map((x)=>'<li><span>'+e(x.name)+' ×'+x.qty+'</span><b class="'+(x.value>=0?'pos':'neg')+'">'+f(x.value,true)+'</b></li>').join('');
}catch{document.getElementById('lCur').innerHTML='<span class="neg">'+L.lost+'</span>';}}
tick();setInterval(tick,2000);
</script></body></html>`;

// Clé courte pour le téléphone (8 caractères, sans 0/o, 1/l/i ambigus : ~40 bits). Les essais de clé ratés
// sont limités par adresse (le réseau local seulement voit la page) : au-delà de 20 en 10 min, refus pendant 10 min.
const KEY_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
function newKey() {
  const b = require('crypto').randomBytes(8);
  return Array.from(b, (x) => KEY_ALPHABET[x % KEY_ALPHABET.length]).join('');
}
const fails = new Map();
function fail(ip) {
  const now = Date.now(), f = fails.get(ip);
  if (!f || now - f.since > 600000) fails.set(ip, { since: now, n: 1 }); else f.n++;
  if (fails.size > 1000) fails.delete(fails.keys().next().value);
}
// Ce PC lui-même (OBS, navigateur local) n'est jamais bloqué : seul le réseau local peut deviner des clés.
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;
function blocked(ip) { if (LOOPBACK.test(ip)) return false; const f = fails.get(ip); return !!f && f.n >= 20 && Date.now() - f.since < 600000; }

function createLivePage({ getState, getLang, getConfig }) {
  let server = null, boundHost = null;
  function stop() { if (server) { try { server.close(); } catch { /* déjà fermé */ } } server = null; boundHost = null; }
  function apply() {
    const c = getConfig();
    const host = c.enabled ? (c.lan ? '0.0.0.0' : '127.0.0.1') : null;
    if (host === boundHost) return;
    stop();
    if (!host) return;
    server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://x');
      if (STATIC.test(url.pathname)) {
        fs.readFile(path.join(UI, url.pathname), (err, buf) => {
          if (err) { res.writeHead(404); res.end(); return; }
          res.writeHead(200, { 'Content-Type': TYPES[url.pathname.split('.').pop()], 'Cache-Control': 'max-age=3600' });
          res.end(buf);
        });
        return;
      }
      const cfg = getConfig();
      // Clé : ?k=… (adresses d'OBS déjà configurées) ou adresse courte /<clé> (téléphone, QR code).
      const short = /^\/([a-z0-9]{6,40})$/.exec(url.pathname);
      const key = url.searchParams.get('k') || (short ? short[1] : '');
      const ip = req.socket.remoteAddress || '?';
      if (blocked(ip)) { res.writeHead(429); res.end('too many attempts'); return; }
      if (key !== cfg.token) { if (key || short) fail(ip); res.writeHead(403); res.end('forbidden'); return; }
      if (url.pathname === '/data') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(getState()));
        return;
      }
      if (url.pathname === '/' || short) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' });
        res.end(PAGE(getLang()));
        return;
      }
      res.writeHead(404); res.end();
    });
    server.on('error', (e) => { console.error('Page live :', e.message); stop(); });
    server.listen(PORT, host);
    boundHost = host;
  }
  function urls() {
    const c = getConfig();
    if (!c.enabled) return null;
    const lan = c.lan ? lanAddress() : null;
    // Téléphone : adresse courte (/<clé>) si la clé s'y prête, sinon l'ancienne forme ?k=… (clés d'avant 2.0.4).
    const phonePath = /^[a-z0-9]{6,40}$/.test(c.token) ? `/${c.token}` : `/?k=${c.token}`;
    return { local: `http://127.0.0.1:${PORT}/?k=${c.token}`, obs: `http://127.0.0.1:${PORT}/?k=${c.token}&mode=obs`, phone: lan ? `http://${lan}:${PORT}${phonePath}` : null };
  }
  return { apply, stop, urls };
}

module.exports = { createLivePage, newKey };
