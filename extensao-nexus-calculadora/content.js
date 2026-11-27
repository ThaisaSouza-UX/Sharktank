/* Nexus · Calculadora MELI — card injetado na página de produto do Mercado Livre. */
(function () {
  if (window.__nexusCalcLoaded) return;
  window.__nexusCalcLoaded = true;
  const F = window.NexusFees, N = window.NexusClient;

  function num(s) { if (s == null) return null; const v = parseFloat(String(s).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isNaN(v) ? null : v; }

  function parsePage() {
    const url = location.href;
    const html = document.documentElement.innerHTML;
    const m = (re) => { const r = html.match(re); return r ? r[1] : null; };
    const productId = (url.match(/\/p\/(MLB\d+)/) || [])[1] || null;
    const urlItem = (location.pathname.match(/MLB-?(\d{6,})/) || [])[1];
    const itemId = m(/"item_id":"(MLB\d+)"/) || (urlItem ? 'MLB' + urlItem : null);
    if (!productId && !itemId) return null;
    const h1 = document.querySelector('h1.ui-pdp-title, h1');
    let price = null;
    const meta = document.querySelector('meta[itemprop="price"]');
    if (meta) price = num(meta.getAttribute('content'));
    if (!price) {
      const amt = document.querySelector('.ui-pdp-price__second-line .andes-money-amount, .ui-pdp-price .andes-money-amount');
      if (amt) {
        const fr = amt.querySelector('.andes-money-amount__fraction'), ce = amt.querySelector('.andes-money-amount__cents');
        price = num((fr ? fr.textContent : '0') + ',' + (ce ? ce.textContent : '00'));
      }
    }
    if (!price) return null;
    const lt = m(/"listing_type_id":"(gold_pro|gold_special)"/);
    const sellerEl = document.querySelector('.ui-pdp-seller__link-trigger-button, .ui-pdp-seller__header__title, [data-testid="seller-info"] a');
    return {
      url, productId, itemId, price,
      title: h1 ? h1.textContent.trim() : document.title,
      categoryId: m(/"category_id":"(MLB\d+)"/),
      listingType: lt === 'gold_pro' ? 'premium' : 'classico',
      seller: sellerEl ? sellerEl.textContent.replace(/^Vendido por/i, '').trim() : '',
      full: /FULL/.test((document.querySelector('.ui-pdp-container--column-right, .ui-pdp-buybox') || document.body).innerText || '')
    };
  }

  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:'Poppins',system-ui,-apple-system,'Segoe UI',sans-serif}
  .card{background:#fff;border:1px solid #E2DEF8;border-radius:16px;box-shadow:0 2px 10px rgba(41,4,205,.08);color:#1B1B1F;overflow:hidden;margin:14px 0;font-size:13px}
  .hd{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-bottom:1px solid #EFEDFA;background:linear-gradient(180deg,#F7F5FF,#fff)}
  .brand{display:flex;align-items:center;gap:8px;font-weight:700;color:#2904CD;font-size:14px}
  .brand img{width:22px;height:22px;border-radius:6px}
  .brand small{font-weight:500;color:#77777E;font-size:12px;white-space:nowrap}
  .seg{display:inline-flex;background:#F0F0F4;border-radius:10px;padding:3px;gap:2px}
  .seg button{border:0;background:transparent;border-radius:8px;padding:5px 9px;font-size:12px;font-weight:500;color:#4A4A52;cursor:pointer}
  .seg button.on{background:#fff;color:#2904CD;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.08)}
  .bd{padding:12px 14px;display:grid;grid-template-columns:1fr;gap:10px}
  .lab{font-size:11px;color:#77777E;margin:0}
  .big{font-size:22px;font-weight:700;color:#24108F;margin:2px 0 0}
  .rows{font-size:12px;color:#4A4A52;display:flex;flex-direction:column;gap:4px;border-top:1px solid #EFEDFA;padding-top:10px}
  .rows div{display:flex;justify-content:space-between;gap:8px;white-space:nowrap}
  .sku{margin:0 14px 12px;border:1px solid #EFEDFA;border-radius:12px;padding:10px 12px;background:#FCFBFF}
  .sku p{margin:0}
  .sku .nm{font-weight:600;font-size:12px;margin-top:2px}
  .kp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px}
  .kp .lab{font-size:10.5px;line-height:1.3;min-height:28px;display:block}
  .kp b{display:block;font-size:15px}
  .red{color:#D92D32}.orange{color:#C46A00}.blue{color:#3E63DD}.green{color:#06845B}
  .ft{display:flex;gap:8px;padding:0 14px 14px}
  .btn{flex:1;border:1px solid #D7D7DE;background:#fff;border-radius:10px;padding:9px 12px;font-size:13px;font-weight:500;cursor:pointer;color:#1B1B1F}
  .btn.pri{background:#2904CD;border-color:#2904CD;color:#fff;font-weight:600}
  .btn.pri:hover{background:#1F0399}
  .ic{flex:0 0 40px;padding:0;display:flex;align-items:center;justify-content:center}
  .note{font-size:11px;color:#9A9AA2;padding:0 14px 12px;margin:0}
  `;

  let state = null, host = null;

  async function compute() {
    const cfg = await F.getConfig();
    const p = state.page;
    if (!state.fees) state.fees = (await F.fetchListingFee(p.price, p.categoryId)) || { source: 'default' };
    const comPct = state.type === 'premium' ? (state.fees.premium ?? cfg.comPremium) : (state.fees.classico ?? cfg.comClassico);
    const apiFixed = state.type === 'premium' ? state.fees.fixedPremium : state.fees.fixedClassico;
    const fixed = apiFixed != null ? apiFixed : F.fixedFee(p.price);
    const frete = F.freteEst(p.price, cfg);
    const base = { price: p.price, comPct, fixed, frete, impostoPct: 0, adsPct: 0, cost: 0 };
    const r = F.calc(base);
    let mine = null;
    if (state.match) {
      const pr = state.match.product;
      const mm = F.calc({ price: p.price, comPct, fixed, frete, impostoPct: cfg.imposto, adsPct: cfg.ads, cost: pr.cost });
      const target = F.priceFor({ cost: pr.cost, comPct, fixed, frete, impostoPct: cfg.imposto, adsPct: cfg.ads, m: cfg.margemAlvo }, cfg, true);
      mine = { pr, mm, target, alvo: cfg.margemAlvo };
    }
    return { cfg, comPct, fixed, frete, r, mine };
  }

  async function render() {
    const c = await compute();
    const p = state.page;
    const sr = host.shadowRoot;
    sr.innerHTML = `<style>${CSS}</style>
    <section class="card" aria-label="Nexus Calculadora MELI">
      <div class="hd">
        <span class="brand"><img src="${chrome.runtime.getURL('icons/icon48.png')}" alt="">Nexus <small>Calculadora MELI</small></span>
        <span class="seg" role="group" aria-label="Tipo de anúncio">
          <button class="${state.type === 'classico' ? 'on' : ''}" data-type="classico">Clássico</button>
          <button class="${state.type === 'premium' ? 'on' : ''}" data-type="premium">Premium</button>
        </span>
      </div>
      <div class="bd">
        <div><p class="lab">Repasse do Mercado Livre</p><p class="big">${F.brl(c.r.payout)}</p><p class="lab">vendendo a ${F.brl(p.price)}</p></div>
        <div class="rows">
          <div><span>Comissão ${c.comPct.toLocaleString('pt-BR')}%</span><span>−${F.brl(c.r.comissao)}</span></div>
          <div><span>Tarifa fixa</span><span>${c.fixed ? '−' + F.brl(c.fixed) : '—'}</span></div>
          <div><span>Frete estimado</span><span>${c.frete ? '−' + F.brl(c.frete) : 'comprador'}</span></div>
        </div>
      </div>
      ${c.mine ? `<div class="sku">
        <p class="lab">Seu SKU no Nexus · ${c.mine.pr.sku}</p>
        <p class="nm">${escapeHtml(c.mine.pr.name)}</p>
        <div class="kp">
          <span><span class="lab">Margem a este preço</span><b class="${F.tone(c.mine.mm.margem)}">${F.pct(c.mine.mm.margem)}</b></span>
          <span><span class="lab">Lucro/un.</span><b class="${F.tone(c.mine.mm.margem)}">${F.brl(c.mine.mm.lucro)}</b></span>
          <span><span class="lab">Preço p/ ${c.mine.alvo}%</span><b>${c.mine.target ? F.brl(c.mine.target) : '—'}</b></span>
        </div>
      </div>` : `<div class="sku"><p class="lab">Nenhum SKU parecido no Nexus</p><p class="nm" style="font-weight:500;color:#4A4A52">Abra a calculadora para vincular um produto e ver sua margem.</p></div>`}
      <div class="ft">
        <button class="btn pri" data-act="open">Abrir calculadora</button>
        <button class="btn ic" data-act="opts" aria-label="Configurações do Nexus" title="Configurações"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg></button>
      </div>
      <p class="note">${state.fees.source === 'api' ? 'Comissão pela API do Mercado Livre.' : 'Comissão e frete estimados. Ajuste em Configurações.'}</p>
    </section>`;
    sr.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { state.type = b.dataset.type; render(); }));
    sr.querySelector('[data-act=open]').addEventListener('click', openDrawer);
    sr.querySelector('[data-act=opts]').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'nexus:openOptions' }));
  }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function openDrawer() {
    closeDrawer();
    const p = state.page;
    const q = new URLSearchParams({ mode: 'drawer', price: p.price, title: p.title, item: p.itemId || '', product: p.productId || '', cat: p.categoryId || '', type: state.type, seller: p.seller || '', url: p.url });
    if (state.market) { const mk = Object.assign({}, state.market); q.set('mkt', JSON.stringify(mk)); }
    const wrap = document.createElement('div');
    wrap.id = 'nexus-calc-drawer';
    wrap.attachShadow({ mode: 'open' }).innerHTML = `<style>
      .back{position:fixed;inset:0;background:rgba(20,20,30,.28);z-index:2147483646}
      .pan{position:fixed;top:0;right:0;bottom:0;width:440px;max-width:100vw;background:#fff;z-index:2147483647;box-shadow:-16px 0 40px rgba(17,17,26,.18);border-top-left-radius:18px;border-bottom-left-radius:18px;overflow:hidden;animation:in .22s ease}
      @keyframes in{from{transform:translateX(30px);opacity:0}to{transform:none;opacity:1}}
      iframe{border:0;width:100%;height:100%}
      .x{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:10px;border:1px solid #E7E7EC;background:#fff;cursor:pointer;font-size:18px;line-height:1;color:#1B1B1F}
    </style><div class="back"></div><div class="pan" role="dialog" aria-label="Nexus Calculadora"><iframe title="Nexus Calculadora" src="${chrome.runtime.getURL('calc.html')}?${q.toString()}"></iframe><button class="x" aria-label="Fechar">×</button></div>`;
    document.documentElement.appendChild(wrap);
    const ifr = wrap.shadowRoot.querySelector('iframe');
    const sendMk = () => {
      const pm = state.marketP || window.NexusMarket.get(state.page).catch(() => null);
      state.marketP = pm;
      pm.then((mk) => { if (mk) state.market = mk; try { ifr.contentWindow.postMessage({ type: 'nexus:market', market: mk || null }, '*'); } catch (e) {} });
    };
    state.drawerFrame = ifr;
    ifr.addEventListener('load', sendMk);
    wrap.shadowRoot.querySelector('.back').addEventListener('click', closeDrawer);
    wrap.shadowRoot.querySelector('.x').addEventListener('click', closeDrawer);
  }
  function closeDrawer() { const d = document.getElementById('nexus-calc-drawer'); if (d) d.remove(); }
  window.addEventListener('message', (e) => {
    if (!e.data) return;
    if (e.data.type === 'nexus:close') closeDrawer();
    if (e.data.type === 'nexus:needMarket' && state && state.drawerFrame && e.source === state.drawerFrame.contentWindow) {
      const pm = state.marketP || window.NexusMarket.get(state.page).catch(() => null);
      state.marketP = pm;
      pm.then((mk) => { try { state.drawerFrame.contentWindow.postMessage({ type: 'nexus:market', market: mk || null }, '*'); } catch (x) {} });
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  function anchor() {
    return document.querySelector('.ui-pdp-container__row--price') ||
      (document.querySelector('.ui-pdp-price') && document.querySelector('.ui-pdp-price').closest('.ui-pdp-container__row')) ||
      document.querySelector('.ui-pdp-price');
  }

  async function mount() {
    const page = parsePage();
    if (!page) return false;
    const key = (page.itemId || page.productId) + '|' + page.price;
    if (state && state.key === key && document.contains(host)) return true;
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'nexus-calc-card';
    host.attachShadow({ mode: 'open' });
    const a = anchor();
    if (a && a.parentNode) a.parentNode.insertBefore(host, a.nextSibling);
    else { host.style.cssText = 'position:fixed;right:16px;bottom:16px;width:360px;z-index:2147483000'; document.body.appendChild(host); }
    state = { key, page, type: page.listingType, fees: null, match: await N.bestMatch(page.title), market: null };
    await render();
    state.marketP = window.NexusMarket.get(page).then((mk) => { if (state && state.key === key) state.market = mk; return mk; }).catch(() => null);
    return true;
  }

  // Responde ao popup da extensão com os dados desta página.
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (msg && msg.type === 'nexus:getPage') {
      const pg = parsePage();
      if (!pg) { reply(null); return true; }
      const done = (mk) => reply(Object.assign({}, pg, { market: mk || null }));
      if (state && state.marketP && state.page && state.page.url === pg.url) state.marketP.then(done); else window.NexusMarket.get(pg).then(done).catch(() => done(null));
      return true;
    }
    if (msg && msg.type === 'nexus:getMarket') {
      if (state && state.marketP) state.marketP.then((mk) => reply(mk)); else reply(null);
      return true;
    }
  });

  let tries = 0, lastUrl = location.href;
  const boot = () => mount().then((ok) => { if (!ok && tries++ < 10) setTimeout(boot, 800); });
  boot();
  setInterval(() => { if (location.href !== lastUrl) { lastUrl = location.href; tries = 0; state = null; boot(); } }, 1500);
})();
