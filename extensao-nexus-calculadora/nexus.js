/* Nexus · cliente de conexão.
   Sem API configurada, funciona em modo demonstração com os SKUs da conta do Beto.
   Com API configurada (Configurações), usa:
     GET  {apiBase}/v1/products                -> [{sku, name, price, cost, mlb?}]
     POST {apiBase}/v1/pricing/simulations     -> grava a simulação
   sempre com o cabeçalho Authorization: Bearer {token}. */
(function (root) {
  const DEMO_PRODUCTS = [
    { sku: 'COEL-Y39UQ', name: 'Controlador Digital Coel Y39uq', price: 150, cost: 130 },
    { sku: 'COEL-AEGM', name: 'Relé Temporizador Multi Escala Coel Aegm', price: 116, cost: 100 },
    { sku: 'COEL-Y39', name: 'Controlador de Temperatura Coel Y39', price: 200, cost: 172 },
    { sku: 'COEL-ATT1', name: 'Transmissor de Temperatura Coel Att1', price: 204, cost: 176 },
    { sku: 'COEL-BWT40-48A', name: 'Temporizador Horário Bwt40 48a', price: 151, cost: 130 },
    { sku: 'COEL-BWT40-HR', name: 'Programador Horário Bwt40 Hr 100 A 240vca', price: 151, cost: 130 },
    { sku: 'COEL-Y39UHQR', name: 'Termostato Digital Coel Y39uhqr Triac', price: 150, cost: 130 },
    { sku: 'COEL-TIMER', name: 'Timer Analógico Coel', price: 203, cost: 175 },
    { sku: 'COEL-BWT40-CH', name: 'Temporizador Horário Bwt40 (Chocadeira)', price: 160, cost: 138 },
    { sku: 'COEL-BWT40-RC', name: 'Programador Horário Recarregável Bwt-40hr', price: 160, cost: 138 },
    { sku: 'COEL-KIT-CERV', name: 'Kit Controlador Universal Cervejeira Coel', price: 310, cost: 267 },
    { sku: 'COEL-CN1328A-100', name: 'Controlador de Nível Coel Cn1328/a 100mm', price: 2009, cost: 1730 },
    { sku: 'COEL-CN1328A-80', name: 'Controlador de Nível Coel Cn1328/a 80mm', price: 1852, cost: 1595 },
    { sku: 'COEL-CN1328B-80', name: 'Controlador de Nível Coel Cn1328/b 80mm', price: 1724, cost: 1485 }
  ];

  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9/ ]/g, ' ');
  const tokens = (s) => norm(s).split(/\s+/).filter((t) => t.length > 1 && !['de', 'para', 'com', 'e', 'a', 'o'].includes(t));

  function similarity(a, b) {
    const A = new Set(tokens(a)), B = tokens(b);
    if (!B.length) return 0;
    let hit = 0; B.forEach((t) => { if (A.has(t)) hit++; });
    // modelo (token com letra+número) conta em dobro
    B.forEach((t) => { if (/[a-z]/.test(t) && /\d/.test(t) && A.has(t)) hit++; });
    return hit / (B.length + B.filter((t) => /[a-z]/.test(t) && /\d/.test(t)).length);
  }

  async function cfg() { return root.NexusFees ? root.NexusFees.getConfig() : {}; }

  async function status() {
    const c = await cfg();
    if (c.apiBase && c.token) return { mode: 'api', label: 'Conectado ao Nexus' };
    return { mode: 'demo', label: 'Modo demonstração' };
  }

  async function listProducts() {
    const c = await cfg();
    if (c.apiBase && c.token) {
      try {
        const r = await fetch(c.apiBase.replace(/\/$/, '') + '/v1/products', { headers: { Authorization: 'Bearer ' + c.token } });
        if (r.ok) { const d = await r.json(); if (Array.isArray(d) && d.length) return d; }
      } catch (e) { /* cai para a demonstração */ }
    }
    return DEMO_PRODUCTS;
  }

  async function bestMatch(title) {
    const list = await listProducts();
    let best = null, score = 0;
    list.forEach((p) => { const s = similarity(title, p.name); if (s > score) { score = s; best = p; } });
    return score >= 0.6 ? { product: best, score } : null;
  }

  function storeLocal(sim) {
    return new Promise((res) => {
      try {
        chrome.storage.local.get({ nexusSims: [] }, (v) => {
          const list = [sim].concat(v.nexusSims || []).slice(0, 20);
          chrome.storage.local.set({ nexusSims: list }, () => res(list));
        });
      } catch (e) { res([sim]); }
    });
  }

  async function saveSimulation(sim) {
    const c = await cfg();
    sim.savedAt = new Date().toISOString();
    let remote = false;
    if (c.apiBase && c.token) {
      try {
        const r = await fetch(c.apiBase.replace(/\/$/, '') + '/v1/pricing/simulations', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.token }, body: JSON.stringify(sim)
        });
        remote = r.ok;
      } catch (e) { remote = false; }
    }
    await storeLocal(sim);
    return { remote };
  }

  function listSimulations() {
    return new Promise((res) => {
      try { chrome.storage.local.get({ nexusSims: [] }, (v) => res(v.nexusSims || [])); } catch (e) { res([]); }
    });
  }

  root.NexusClient = { status, listProducts, bestMatch, saveSimulation, listSimulations, similarity };
})(typeof self !== 'undefined' ? self : window);
