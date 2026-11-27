/* Nexus · dados do anúncio.
   Fontes, em ordem:
   1) API do Nexus (quando conectada): GET {api}/v1/market/listing?item=&product=
      -> { visitsDay, salesDay, revenueDay, competitors, competitorsFull }
   2) A própria página do Mercado Livre: vendidos (total), avaliações, estoque
      e as ofertas do catálogo (página /p/{id}/s), lidas no navegador do usuário. */
(function (root) {
  const toNum = (s) => { const v = parseFloat(String(s).replace(/\./g, '').replace(',', '.')); return isNaN(v) ? null : v; };

  function fromPage() {
    const html = document.documentElement.innerHTML;
    const sold = (html.match(/"sold_quantity":(\d+)/) || [])[1];
    const sub = document.querySelector('.ui-pdp-subtitle, .ui-pdp-header__subtitle');
    const soldTxt = sub ? ((sub.textContent.match(/\+?\s?[\d.]+(?:\s?mil)?\s+vendidos?/i) || [])[0] || '').trim() : '';
    const revEl = document.querySelector('.ui-pdp-review__amount');
    const rateEl = document.querySelector('.ui-pdp-review__rating');
    const stock = (html.match(/"available_quantity":(\d+)/) || [])[1];
    return {
      soldTotal: sold ? +sold : null,
      soldLabel: soldTxt || (sold ? '+' + Number(sold).toLocaleString('pt-BR') + ' vendidos' : null),
      reviews: revEl ? toNum(revEl.textContent.replace(/[()]/g, '')) : null,
      rating: rateEl ? (parseFloat(rateEl.textContent.replace(',', '.')) || null) : null,
      stock: stock ? +stock : null
    };
  }

  function parseOffers(doc) {
    return [...doc.querySelectorAll('form.ui-pdp-buybox')].map((f) => {
      const amt = f.querySelector('.ui-pdp-price__second-line .andes-money-amount') || f.querySelector('.andes-money-amount');
      let price = null;
      if (amt) {
        const fr = amt.querySelector('.andes-money-amount__fraction'), ce = amt.querySelector('.andes-money-amount__cents');
        price = toNum((fr ? fr.textContent : '0') + ',' + (ce ? ce.textContent : '00'));
      }
      const full = !!f.querySelector('[class*="full" i], [aria-label*="full" i], [data-testid*="full" i]') || /\bFULL\b/.test(f.textContent);
      return { price, full };
    }).filter((o) => o.price);
  }

  async function offers(productId) {
    if (!productId || location.hostname !== 'www.mercadolivre.com.br') return null;
    const get = async (page) => {
      const r = await fetch(`/p/${productId}/s${page > 1 ? '?page=' + page : ''}`, { credentials: 'include' });
      if (!r.ok) throw new Error('status ' + r.status);
      return new DOMParser().parseFromString(await r.text(), 'text/html');
    };
    const d1 = await get(1);
    let list = parseOffers(d1);
    const pages = Math.max(1, ...[...d1.querySelectorAll('.andes-pagination a, .andes-pagination li')].map((a) => parseInt(a.textContent, 10)).filter((n) => !isNaN(n)));
    for (let p = 2; p <= Math.min(pages, 5); p++) {
      try { list = list.concat(parseOffers(await get(p))); } catch (e) { break; }
    }
    if (!list.length) return null;
    const prices = list.map((o) => o.price).sort((a, b) => a - b);
    return { count: list.length, full: list.filter((o) => o.full).length, min: prices[0], max: prices[prices.length - 1], prices, truncated: pages > 5 };
  }

  function nexusMarket(page) {
    return new Promise((res) => {
      try { chrome.runtime.sendMessage({ type: 'nexus:market', item: page.itemId, product: page.productId }, (r) => { void chrome.runtime.lastError; res(r || null); }); }
      catch (e) { res(null); }
    });
  }

  async function get(page) {
    const [o, nx] = await Promise.all([offers(page.productId).catch(() => null), nexusMarket(page)]);
    const base = fromPage();
    let rank = null;
    if (o && page.price) rank = o.prices.filter((p) => p < page.price - 0.009).length + 1;
    return {
      ...base,
      competitors: nx && nx.competitors != null ? nx.competitors : (o ? o.count : null),
      competitorsFull: nx && nx.competitorsFull != null ? nx.competitorsFull : (o ? o.full : null),
      minPrice: o ? o.min : null, maxPrice: o ? o.max : null, rank, offersTruncated: o ? o.truncated : false,
      catalog: !!page.productId,
      visitsDay: nx ? nx.visitsDay ?? null : null,
      salesDay: nx ? nx.salesDay ?? null : null,
      revenueDay: nx ? nx.revenueDay ?? (nx.salesDay != null ? nx.salesDay * page.price : null) : null,
      source: { offers: nx && nx.competitors != null ? 'nexus' : (o ? 'ml' : null), traffic: nx ? 'nexus' : null },
      at: Date.now()
    };
  }

  root.NexusMarket = { get };
})(typeof self !== 'undefined' ? self : window);
