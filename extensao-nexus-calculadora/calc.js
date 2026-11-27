/* Nexus · Calculadora MELI — painel completo (gaveta na página e popup da extensão). */
(async function () {
  const F = window.NexusFees, N = window.NexusClient;
  const $ = (s) => document.querySelector(s);
  const q = new URLSearchParams(location.search);
  const mode = q.get('mode') || 'popup';
  if (mode === 'popup') document.body.classList.add('popup');

  const cfg = await F.getConfig();
  const S = { page: null, type: 'classico', calcMode: 'profit', fees: null, product: null, edited: {} };

  // ---- dados da página ----
  if (q.get('price')) {
    S.page = { price: +q.get('price'), title: q.get('title') || '', itemId: q.get('item'), productId: q.get('product'), categoryId: q.get('cat'), seller: q.get('seller'), url: q.get('url'), listingType: q.get('type') || 'classico' };
  } else if (mode === 'popup' && window.chrome && chrome.tabs) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.id != null) {
        S.page = await new Promise((res) => chrome.tabs.sendMessage(tab.id, { type: 'nexus:getPage' }, (r) => { void chrome.runtime.lastError; res(r || null); }));
      }
    } catch (e) { S.page = null; }
  }
  if (S.page) S.type = S.page.listingType || 'classico';

  // ---- dados do anúncio ----
  const fmtInt = (v) => Math.round(v).toLocaleString('pt-BR');
  const brlK = (v) => v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : F.brl(v);
  function setMini(id, value, sub, na) {
    const b = $('#m-' + id); b.textContent = value; b.classList.toggle('na', !!na);
    $('#m-' + id + '-s').innerHTML = sub || '';
  }
  function renderMarket(mk, failed) {
    if (!S.page) { $('#mkt-card').hidden = true; return; }
    $('#mkt-card').hidden = false;
    if (!mk) {
      ['visits', 'sales', 'comp', 'rev'].forEach((k) => { $('#m-' + k).innerHTML = failed ? '—' : '<span class="skel"></span>'; $('#m-' + k + '-s').textContent = failed ? 'não foi possível ler' : 'lendo o anúncio…'; });
      $('#mkt-src').textContent = ''; $('#mkt-extra').innerHTML = ''; $('#mkt-hint').textContent = '';
      return;
    }
    const nx = mk.source && mk.source.traffic === 'nexus';
    $('#mkt-src').textContent = nx ? 'Nexus + Mercado Livre' : 'Mercado Livre';
    $('#mkt-src').className = 'src' + (nx ? ' nx' : '');
    if (mk.visitsDay != null) setMini('visits', '~' + fmtInt(mk.visitsDay), 'por dia, no catálogo');
    else setMini('visits', 'Conecte o Nexus', 'precisa da integração com o JoomPulse', true);
    if (mk.salesDay != null) setMini('sales', '~' + fmtInt(mk.salesDay) + '/dia', '≈ ' + fmtInt(mk.salesDay * 30) + ' por mês');
    else if (mk.soldLabel) setMini('sales', mk.soldLabel.replace(/\s*vendidos?/i, ''), 'vendidos no total');
    else setMini('sales', '—', 'sem dado na página', true);
    if (mk.competitors != null) setMini('comp', fmtInt(mk.competitors), `<span class="full">${mk.competitorsFull || 0} no Full</span> · vendedores no catálogo${mk.offersTruncated ? ' (5 primeiras páginas)' : ''}`);
    else if (!mk.catalog) setMini('comp', 'Fora do catálogo', 'anúncio próprio, sem disputa de buybox', true);
    else setMini('comp', '—', 'não foi possível ler as ofertas', true);
    if (mk.revenueDay != null) setMini('rev', '~' + brlK(mk.revenueDay), 'vendas/dia × preço do anúncio');
    else setMini('rev', 'Conecte o Nexus', 'calculado a partir das vendas/dia', true);
    const ex = [];
    if (mk.minPrice != null) ex.push(`Menor preço do catálogo: ${F.brl(mk.minPrice)}`);
    if (mk.rank != null && mk.competitors) ex.push(mk.rank === 1 ? `Este anúncio é o mais barato de ${mk.competitors}` : `Este anúncio é o ${mk.rank}º mais barato de ${mk.competitors}`);
    if (mk.rating != null) ex.push(`★ ${mk.rating.toLocaleString('pt-BR')}${mk.reviews ? ` (${fmtInt(mk.reviews)} avaliações)` : ''}`);
    if (mk.stock != null) ex.push(`Estoque: ${mk.stock} un.`);
    $('#mkt-extra').innerHTML = ex.map((t) => `<span>${t.replace(/[<>&]/g, '')}</span>`).join('');
    $('#mkt-hint').innerHTML = nx ? '' : 'Visitas e faturamento por dia chegam pela integração do Nexus com o JoomPulse. Conecte em <a href="options.html" target="_blank" id="mkt-opts">Configurações</a>.';
    const lk = document.getElementById('mkt-opts'); if (lk) lk.addEventListener('click', (e) => { if (chrome.runtime && chrome.runtime.openOptionsPage) { e.preventDefault(); chrome.runtime.openOptionsPage(); } });
  }
  let mkInit = null;
  try { mkInit = q.get('mkt') ? JSON.parse(q.get('mkt')) : (S.page && S.page.market) || null; } catch (e) { mkInit = null; }
  renderMarket(mkInit);
  if (S.page) {
    window.addEventListener('message', (e) => {
      let host = ''; try { host = new URL(e.origin).hostname; } catch (x) {}
      if (e.data && e.data.type === 'nexus:market' && /(^|\.)mercadolivre\.com\.br$/.test(host)) renderMarket(e.data.market, !e.data.market);
    });
    if (mode === 'drawer' && window.parent !== window) { try { window.parent.postMessage({ type: 'nexus:needMarket' }, '*'); } catch (x) {} }
    if (!mkInit) setTimeout(() => { if ($('#m-visits .skel')) renderMarket(null, true); }, 20000);
  }

  // ---- status de conexão ----
  const st = await N.status();
  $('#status').classList.toggle('on', st.mode === 'api');
  $('#status span').textContent = st.label;

  // ---- cabeçalho do anúncio ----
  if (S.page) {
    $('#pg-title').textContent = S.page.title;
    $('#pg-meta').hidden = false;
    $('#pg-price').textContent = F.brl(S.page.price);
    $('#pg-seller').textContent = S.page.seller ? 'Vendido por ' + S.page.seller : (S.page.itemId || S.page.productId || '');
    S.fees = await F.fetchListingFee(S.page.price, S.page.categoryId);
  }
  S.fees = S.fees || { source: 'default' };

  // ---- produtos do Nexus ----
  const products = await N.listProducts();
  const sel = $('#sku');
  products.forEach((p, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = `${p.name} · ${p.sku}`; sel.appendChild(o); });
  if (S.page) {
    const m = await N.bestMatch(S.page.title);
    if (m) { const idx = products.indexOf(m.product); if (idx >= 0) { sel.value = String(idx); S.product = m.product; $('#sku-hint').innerHTML = `Sugerido pelo título do anúncio: <b>${m.product.sku}</b>. Troque se não for o mesmo produto.`; } }
  }

  // ---- valores iniciais ----
  const set = (id, v) => { $(id).value = v == null || isNaN(v) ? '' : +(+v).toFixed(2); };
  function comFor(type) { return type === 'premium' ? (S.fees.premium ?? cfg.comPremium) : (S.fees.classico ?? cfg.comClassico); }
  function fixedFor(price, type) { const api = type === 'premium' ? S.fees.fixedPremium : S.fees.fixedClassico; return api != null && S.page && price === S.page.price ? api : F.fixedFee(price); }
  const startPrice = S.page ? S.page.price : (S.product ? S.product.price : 100);
  set('#f-price', startPrice);
  set('#f-m', cfg.margemAlvo);
  set('#f-cost', S.product ? S.product.cost : '');
  set('#f-com', comFor(S.type));
  set('#f-fixed', fixedFor(startPrice, S.type));
  set('#f-frete', F.freteEst(startPrice, cfg));
  set('#f-imp', cfg.imposto);
  set('#f-ads', cfg.ads);
  $('#fee-src').textContent = S.fees.source === 'api' ? 'Comissão e tarifa pela API do Mercado Livre para esta categoria.' : 'Comissão, tarifa fixa e frete são estimativas. Ajuste os padrões em Configurações.';
  document.querySelectorAll('[data-type]').forEach((b) => b.classList.toggle('on', b.dataset.type === S.type));

  // ---- cálculo ----
  const val = (id) => { const v = parseFloat($(id).value); return isNaN(v) ? 0 : v; };
  function inputs(price) {
    return { price, cost: val('#f-cost'), comPct: val('#f-com'), fixed: val('#f-fixed'), frete: val('#f-frete'), impostoPct: val('#f-imp'), adsPct: val('#f-ads') };
  }
  function update() {
    let price = val('#f-price');
    const autoFees = !S.edited.fixed && !S.edited.frete;
    if (S.calcMode === 'price') {
      const p = F.priceFor(Object.assign(inputs(0), { m: val('#f-m') }), cfg, autoFees);
      price = p || 0;
      if (p && autoFees) { set('#f-fixed', F.fixedFee(p)); set('#f-frete', F.freteEst(p, cfg)); }
    }
    const r = F.calc(inputs(price));
    const t = F.tone(r.margem);
    const noCost = !val('#f-cost');
    if (S.calcMode === 'profit') {
      $('#r-label').textContent = noCost ? 'Repasse do Mercado Livre' : 'Lucro por unidade';
      $('#r-big').textContent = F.brl(noCost ? r.payout : r.lucro);
      $('#r-big').className = 'big ' + (noCost ? '' : 't-' + t);
    } else {
      $('#r-label').textContent = 'Preço sugerido';
      $('#r-big').textContent = price ? F.brl(price) : 'Inviável';
      $('#r-big').className = 'big t-pri';
    }
    const badge = $('#r-badge');
    if (noCost && S.calcMode === 'profit') { badge.textContent = 'informe o custo'; badge.className = 'badge b-blue'; }
    else { badge.textContent = F.pct(r.margem) + ' de margem'; badge.className = 'badge b-' + t; }

    const parts = [['Comissão', r.comissao, '#8EA6F0'], ['Tarifa fixa', r.fixed, '#B6C5F5'], ['Frete', r.frete, '#C3B6FA'], ['Imposto', r.imposto, '#A898F2'], ['Ads', r.ads, '#7C4DFF'], ['Custo', +val('#f-cost'), '#5C83E8']];
    $('#r-bars').innerHTML = price ? parts.filter((x) => x[1] > 0).map(([l, v, c]) => `<div class="bar"><span>${l}</span><span class="tr"><i style="width:${Math.min(100, v / price * 100).toFixed(1)}%;background:${c}"></i></span><span class="v">−${F.brl(v)}</span></div>`).join('') +
      `<div class="bar"><b>Sobra</b><span class="tr"><i style="width:${Math.min(100, Math.abs(r.lucro) / price * 100).toFixed(1)}%;background:${r.lucro < 0 ? '#D92D32' : '#06845B'}"></i></span><b class="v t-${t}">${F.brl(r.lucro)}</b></div>` : '';

    $('#k-payout').textContent = F.brl(r.payout);
    $('#k-roas').textContent = r.roasMin ? r.roasMin.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'x' : 'sem margem';
    const be = F.priceFor(Object.assign(inputs(0), { m: 0 }), cfg, autoFees);
    $('#k-be').textContent = be ? F.brl(be) : '—';

    let cmp = '';
    if (S.page && price) {
      const d = price / S.page.price - 1;
      cmp += `<div class="cmp"><span>vs. este anúncio (${F.brl(S.page.price)})</span><b class="${d > 0.001 ? 't-orange' : 't-green'}">${F.pct(d)}</b></div>`;
    }
    if (S.product && price) {
      const d = price / S.product.price - 1;
      cmp += `<div class="cmp"><span>vs. seu preço no Nexus (${F.brl(S.product.price)})</span><b class="t-pri">${F.pct(d)}</b></div>`;
    }
    if (!noCost && r.margem < cfg.margemAlvo / 100 && S.calcMode === 'profit') {
      cmp += `<div class="warn">Este preço não atende a sua margem mínima de ${cfg.margemAlvo}%: a margem fica em ${F.pct(r.margem)}.</div>`;
    }
    $('#r-compare').innerHTML = cmp;
    S.last = { price, r };
  }

  // ---- eventos ----
  document.querySelectorAll('.inp input').forEach((inp) => inp.addEventListener('input', () => {
    const k = inp.id.replace('f-', '');
    if (k === 'fixed' || k === 'frete') { S.edited[k] = true; inp.parentElement.classList.add('edited'); }
    if (k === 'price' && !S.edited.fixed) set('#f-fixed', fixedFor(val('#f-price'), S.type));
    if (k === 'price' && !S.edited.frete) set('#f-frete', F.freteEst(val('#f-price'), cfg));
    update();
  }));
  document.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => {
    S.type = b.dataset.type;
    document.querySelectorAll('[data-type]').forEach((x) => x.classList.toggle('on', x === b));
    set('#f-com', comFor(S.type)); if (!S.edited.fixed) set('#f-fixed', fixedFor(val('#f-price'), S.type));
    update();
  }));
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    S.calcMode = b.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    $('#f-price-wrap').hidden = S.calcMode === 'price';
    $('#f-m-wrap').hidden = S.calcMode !== 'price';
    update();
  }));
  sel.addEventListener('change', () => {
    S.product = sel.value === '' ? null : products[+sel.value];
    set('#f-cost', S.product ? S.product.cost : '');
    $('#sku-hint').textContent = S.product ? `Custo vindo do Nexus: ${F.brl(S.product.cost)}. Seu preço hoje: ${F.brl(S.product.price)}.` : '';
    update();
  });

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2400); }

  $('#save').addEventListener('click', async () => {
    const r = S.last.r;
    const sim = {
      sku: S.product ? S.product.sku : null, productName: S.product ? S.product.name : null,
      listing: S.page ? { title: S.page.title, price: S.page.price, itemId: S.page.itemId, productId: S.page.productId, url: S.page.url, seller: S.page.seller } : null,
      listingType: S.type, mode: S.calcMode, price: +S.last.price.toFixed(2), cost: val('#f-cost'),
      commissionPct: val('#f-com'), fixedFee: val('#f-fixed'), shipping: val('#f-frete'), taxPct: val('#f-imp'), adsPct: val('#f-ads'),
      payout: +r.payout.toFixed(2), profit: +r.lucro.toFixed(2), margin: +r.margem.toFixed(4)
    };
    const res = await N.saveSimulation(sim);
    toast(res.remote ? 'Simulação enviada ao Nexus' : 'Simulação salva. Ela sobe para o Nexus quando a conta estiver conectada.');
    renderHist();
  });
  $('#open-nexus').addEventListener('click', () => window.open(cfg.nexusUrl || 'https://claude.ai', '_blank'));
  $('#opts').addEventListener('click', (e) => { if (window.chrome && chrome.runtime && chrome.runtime.openOptionsPage) { e.preventDefault(); chrome.runtime.openOptionsPage(); } });

  async function renderHist() {
    const list = await N.listSimulations();
    $('#hist-card').hidden = !list.length;
    $('#hist').innerHTML = list.slice(0, 4).map((s) => `<li><span>${(s.productName || (s.listing && s.listing.title) || 'Simulação').replace(/[<>&]/g, '')}</span><b class="t-${F.tone(s.margin)}">${F.brl(s.price)} · ${F.pct(s.margin)}</b></li>`).join('');
  }

  update();
  renderHist();
})();
