/* Nexus · regras de tarifas do Mercado Livre e cálculo de margem.
   Valores padrão são estimativas editáveis em Configurações. */
(function (root) {
  const DEFAULTS = {
    imposto: 7,        // % sobre o preço (Simples Nacional típico)
    ads: 5,            // % TACOS
    comClassico: 12,   // % comissão anúncio Clássico (varia por categoria)
    comPremium: 17,    // % comissão anúncio Premium (varia por categoria)
    freteMedio: 18,    // R$ frete pago pelo vendedor em anúncios a partir de R$ 79
    margemAlvo: 15,    // % margem mínima (metodologia Mamba)
    apiBase: '',
    token: '',
    nexusUrl: 'https://claude.ai/artifact/9H9GYi4qdXTqto1yhpG9zH'
  };

  // Tarifa fixa por unidade vendida abaixo de R$ 79 (estimativa; confira a tabela vigente do ML).
  function fixedFee(price) {
    if (!price || price >= 79) return 0;
    if (price < 29) return 6.25;
    if (price < 50) return 6.5;
    return 6.75;
  }
  function freteEst(price, cfg) { return price >= 79 ? Number(cfg.freteMedio || 0) : 0; }

  function calc(i) {
    const price = +i.price || 0;
    const comissao = price * (+i.comPct || 0) / 100;
    const fixed = +i.fixed || 0;
    const frete = +i.frete || 0;
    const imposto = price * (+i.impostoPct || 0) / 100;
    const ads = price * (+i.adsPct || 0) / 100;
    const payout = price - comissao - fixed - frete;
    const lucro = payout - imposto - ads - (+i.cost || 0);
    const margem = price ? lucro / price : 0;
    return { price, comissao, fixed, frete, imposto, ads, payout, lucro, margem, roasMin: margem > 0 ? 1 / margem : null };
  }

  // Preço para uma margem alvo. A tarifa fixa depende do preço, então itera.
  function priceFor(i, cfg, autoFees) {
    const pct = (+i.comPct + +i.impostoPct + +i.adsPct + +i.m) / 100;
    if (pct >= 1) return null;
    let p = ((+i.cost || 0) + (+i.fixed || 0) + (+i.frete || 0)) / (1 - pct);
    if (autoFees) {
      for (let k = 0; k < 4; k++) {
        const f = fixedFee(p), fr = freteEst(p, cfg);
        p = ((+i.cost || 0) + f + fr) / (1 - pct);
      }
    }
    return p;
  }

  function getConfig() {
    return new Promise((res) => {
      try { chrome.storage.sync.get(DEFAULTS, (v) => res(Object.assign({}, DEFAULTS, v || {}))); }
      catch (e) { res(Object.assign({}, DEFAULTS)); }
    });
  }

  // Comissão real pela API pública do ML, quando disponível.
  async function fetchListingFee(price, categoryId, listingType) {
    if (!price || !categoryId) return null;
    const url = `https://api.mercadolibre.com/sites/MLB/listing_prices?price=${encodeURIComponent(price)}&category_id=${encodeURIComponent(categoryId)}`;
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 4000);
      const r = await fetch(url, { signal: ctrl.signal }); clearTimeout(t);
      if (!r.ok) return null;
      const data = await r.json();
      const list = Array.isArray(data) ? data : [data];
      const pick = (id) => list.find((x) => x.listing_type_id === id);
      const cl = pick('gold_special'), pr = pick('gold_pro');
      const pctOf = (x) => x && x.sale_fee_details && x.sale_fee_details.percentage_fee != null ? +x.sale_fee_details.percentage_fee : null;
      const fixOf = (x) => x && x.sale_fee_details && x.sale_fee_details.fixed_fee != null ? +x.sale_fee_details.fixed_fee : null;
      return { classico: pctOf(cl), premium: pctOf(pr), fixedClassico: fixOf(cl), fixedPremium: fixOf(pr), source: 'api' };
    } catch (e) { return null; }
  }

  const brl = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (v, d = 1) => (v > 0.00001 ? '+' : v < -0.00001 ? '−' : '') + Math.abs(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
  const tone = (m) => (m < 0 ? 'red' : m < 0.15 ? 'orange' : m < 0.25 ? 'blue' : 'green');

  root.NexusFees = { DEFAULTS, fixedFee, freteEst, calc, priceFor, getConfig, fetchListingFee, brl, pct, tone };
})(typeof self !== 'undefined' ? self : window);
