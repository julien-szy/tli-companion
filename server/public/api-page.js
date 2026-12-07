// Page /api : une seule clé d'outil pour les deux API (prix, données du jeu). Demande (compte connecté) avec ce dont
// l'outil a besoin, suivi des demandes, génération de la clé (affichée une seule fois). Côté serveur : priceTools.js.
// Ancres #prices, #data, #keys : la page a une version par langue, l'ancre suit la langue affichée.
const AK = {
  en: {
    title: 'Request a key', signin: 'Sign in to request a key', tool: 'Tool name', url: 'Link to the tool', contact: 'Discord contact',
    scope: 'What your tool needs', sc: { prices: 'Send prices', data: 'Game data (higher rate limit)', both: 'Both' },
    sends: 'What will your tool do? (which items or tables, how often, where your prices come from)', send: 'Send the request', sent: 'Request sent: an admin will review it.',
    mine: 'Your requests', st: { pending: 'waiting for review', active: 'accepted', refused: 'refused', revoked: 'revoked' },
    gen: 'Generate my key', regen: 'Generate a new key', regenConfirm: 'Generate a new key? The current one will stop working at once.',
    once: 'Your key, shown only once: copy it now and keep it secret.', current: 'Current key', lastUsed: 'last price sent', never: 'never',
  },
  fr: {
    title: 'Demander une clé', signin: 'Connecte-toi pour demander une clé', tool: "Nom de l'outil", url: "Lien vers l'outil", contact: 'Contact Discord',
    scope: 'Ce dont ton outil a besoin', sc: { prices: 'Envoyer des prix', data: 'Données du jeu (limite plus haute)', both: 'Les deux' },
    sends: "Que fera ton outil ? (quels objets ou tables, à quelle fréquence, d'où viennent tes prix)", send: 'Envoyer la demande', sent: 'Demande envoyée : un admin va la regarder.',
    mine: 'Tes demandes', st: { pending: 'en attente', active: 'acceptée', refused: 'refusée', revoked: 'révoquée' },
    gen: 'Générer ma clé', regen: 'Générer une nouvelle clé', regenConfirm: "Générer une nouvelle clé ? L'actuelle ne marchera plus tout de suite.",
    once: 'Ta clé, affichée une seule fois : copie-la maintenant et garde-la secrète.', current: 'Clé actuelle', lastUsed: 'dernier envoi de prix', never: 'jamais',
  },
  ru: {
    title: 'Запросить ключ', signin: 'Войдите, чтобы запросить ключ', tool: 'Название инструмента', url: 'Ссылка на инструмент', contact: 'Контакт в Discord',
    scope: 'Что нужно вашему инструменту', sc: { prices: 'Отправлять цены', data: 'Игровые данные (выше лимит запросов)', both: 'И то, и другое' },
    sends: 'Что будет делать ваш инструмент? (какие предметы или таблицы, как часто, откуда берутся цены)', send: 'Отправить запрос', sent: 'Запрос отправлен: администратор его рассмотрит.',
    mine: 'Ваши запросы', st: { pending: 'на рассмотрении', active: 'принят', refused: 'отклонён', revoked: 'отозван' },
    gen: 'Создать ключ', regen: 'Создать новый ключ', regenConfirm: 'Создать новый ключ? Текущий сразу перестанет работать.',
    once: 'Ваш ключ показывается только один раз: скопируйте его сейчас и храните в секрете.', current: 'Текущий ключ', lastUsed: 'последняя отправка цен', never: 'никогда',
  },
  zh: {
    title: '申请密钥', signin: '登录后申请密钥', tool: '工具名称', url: '工具链接', contact: 'Discord 联系方式',
    scope: '你的工具需要', sc: { prices: '发送价格', data: '游戏数据（更高的请求上限）', both: '两者都要' },
    sends: '你的工具会做什么？（哪些物品或数据表、多久一次、价格从哪里来）', send: '提交申请', sent: '申请已提交：管理员会进行审核。',
    mine: '你的申请', st: { pending: '等待审核', active: '已通过', refused: '已拒绝', revoked: '已撤销' },
    gen: '生成我的密钥', regen: '生成新密钥', regenConfirm: '生成新密钥？当前密钥会立即失效。',
    once: '你的密钥只显示一次：请立即复制并妥善保密。', current: '当前密钥', lastUsed: '最近发送价格', never: '从未',
  },
};
const ak = (k) => (AK[LANG] || AK.en)[k] ?? AK.en[k];
async function akCall(method, url, body) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
}
function akRender(box, requests, flash) {
  const day = (ts) => (ts ? new Date(ts).toLocaleDateString(LOCALE) : ak('never'));
  const sc = ak('sc');
  box.innerHTML = `<h2>${esc(ak('title'))}</h2>
    ${requests.length ? `<h3 style="margin-top:10px">${esc(ak('mine'))}</h3><div class="tbl"><table>${requests.map((r) => `<tr>
      <td><b>${esc(r.tool)}</b><div class="muted">${esc(r.url)}</div><div class="muted">${esc((r.rights || []).map((x) => sc[x] || x).join(' + '))}</div></td>
      <td>${esc(ak('st')[r.status] || r.status)}${r.hasKey ? `<div class="muted">${esc(ak('current'))} : <code>${esc(r.keyHint)}…</code> · ${esc(ak('lastUsed'))} : ${esc(day(r.lastUsed))}</div>` : ''}</td>
      <td>${r.status === 'active' ? `<button class="btn" data-gen="${r.id}" data-has="${r.hasKey ? 1 : 0}">${esc(r.hasKey ? ak('regen') : ak('gen'))}</button>` : ''}</td></tr>`).join('')}</table></div>` : ''}
    <div id="akKey"></div>
    <form id="akForm" class="ak-form">
      <label>${esc(ak('tool'))}<input name="tool" maxlength="60" required></label>
      <label>${esc(ak('url'))}<input name="url" type="url" maxlength="200" required placeholder="https://"></label>
      <label>${esc(ak('contact'))}<input name="contact" maxlength="60" required></label>
      <fieldset class="ak-scope"><legend>${esc(ak('scope'))}</legend>
        ${['prices', 'data', 'both'].map((s) => `<label><input type="radio" name="scope" value="${s}"${s === 'both' ? ' checked' : ''}> ${esc(sc[s])}</label>`).join('')}
      </fieldset>
      <label>${esc(ak('sends'))}<textarea name="sends" maxlength="1000" rows="3" required></textarea></label>
      <div><button class="btn" type="submit">${esc(ak('send'))}</button> <span id="akMsg" class="muted">${esc(flash || '')}</span></div>
    </form>`;
  box.querySelector('#akForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const d = await akCall('POST', '/api/apikeys', Object.fromEntries(f.entries()));
      akRender(box, d.requests, ak('sent'));
    } catch (err) { box.querySelector('#akMsg').textContent = err.message; }
  };
  for (const b of box.querySelectorAll('[data-gen]')) b.onclick = async () => {
    if (b.dataset.has === '1' && !confirm(ak('regenConfirm'))) return;
    try {
      const { key } = await akCall('POST', `/api/apikeys/${b.dataset.gen}/key`);
      const d = await akCall('GET', '/api/apikeys');
      akRender(box, d.requests);
      box.querySelector('#akKey').innerHTML = `<p class="credit">${esc(ak('once'))}<br><code style="user-select:all;word-break:break-all">${esc(key)}</code></p>`;
    } catch (err) { alert(err.message); }
  };
}
// Ancre dans la langue affichée : /api#data mène à #data-fr quand la page est en français.
function akJump() {
  const id = location.hash.slice(1);
  if (!/^(prices|data|data-fix|keys|send|rules)$/.test(id)) return;
  const el = (LANG === 'fr' && document.getElementById(id + '-fr')) || document.getElementById(id);
  if (el) el.scrollIntoView();
}
window.addEventListener('hashchange', akJump);
(async () => {
  const box = $('apiKeys');
  if (!box) return;
  try {
    const d = await akCall('GET', '/api/apikeys');
    akRender(box, d.requests);
  } catch (e) {
    box.innerHTML = `<h2>${esc(ak('title'))}</h2><p><a class="btn" href="/login?next=${encodeURIComponent('/api#keys')}">${esc(ak('signin'))}</a></p>`;
  }
  akJump();
})();

// Menu des API (en haut de page, reste visible) : collé sous l'en-tête du site, et la section lue est surlignée.
(() => {
  const root = document.documentElement;
  const setHdr = () => {
    const h = document.querySelector('header.site');
    if (h) root.style.setProperty('--hdr', h.offsetHeight + 'px');
  };
  setHdr();
  addEventListener('resize', setHdr);
  addEventListener('load', setHdr);
  const mark = () => {
    for (const nav of document.querySelectorAll('.legal .toc')) {
      if (!nav.offsetParent) continue; // menu de l'autre langue, caché
      const links = [...nav.querySelectorAll('a[href^="#"]')];
      const line = nav.getBoundingClientRect().bottom + 24;
      let cur = null;
      for (const a of links) {
        const el = document.getElementById(a.getAttribute('href').slice(1));
        if (el && el.getBoundingClientRect().top <= line) cur = a;
      }
      for (const a of links) a.classList.toggle('on', a === cur);
    }
  };
  addEventListener('scroll', mark, { passive: true });
  addEventListener('load', mark);
  mark();
})();
