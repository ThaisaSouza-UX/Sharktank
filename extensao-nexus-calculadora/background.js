/* Nexus · Calculadora MELI — service worker. */
importScripts('fees.js');

chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg) return;
  if (msg.type === 'nexus:openOptions') { chrome.runtime.openOptionsPage(); return; }
  if (msg.type === 'nexus:market') {
    (async () => {
      const cfg = await self.NexusFees.getConfig();
      if (!cfg.apiBase || !cfg.token) return reply(null);
      try {
        const u = new URL(cfg.apiBase.replace(/\/$/, '') + '/v1/market/listing');
        if (msg.item) u.searchParams.set('item', msg.item);
        if (msg.product) u.searchParams.set('product', msg.product);
        const r = await fetch(u.toString(), { headers: { Authorization: 'Bearer ' + cfg.token } });
        reply(r.ok ? await r.json() : null);
      } catch (e) { reply(null); }
    })();
    return true;
  }
});
