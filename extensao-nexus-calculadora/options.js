(async function () {
  const F = window.NexusFees, N = window.NexusClient;
  const keys = ['apiBase', 'token', 'nexusUrl', 'comClassico', 'comPremium', 'freteMedio', 'imposto', 'ads', 'margemAlvo'];
  const $ = (id) => document.getElementById(id);
  function fill(c) { keys.forEach((k) => { $(k).value = c[k] ?? ''; }); }
  async function status() { const s = await N.status(); $('status').classList.toggle('on', s.mode === 'api'); $('status').querySelector('span').textContent = s.label; }
  function toast(m) { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2400); }

  fill(await F.getConfig());
  status();

  $('save').addEventListener('click', async () => {
    const v = {};
    keys.forEach((k) => { const x = $(k).value.trim(); v[k] = ['apiBase', 'token', 'nexusUrl'].includes(k) ? x : (x === '' ? F.DEFAULTS[k] : +x); });
    if (v.apiBase) {
      try {
        const origin = new URL(v.apiBase).origin + '/*';
        const ok = await chrome.permissions.request({ origins: [origin] });
        if (!ok) { toast('Permissão negada para acessar a API do Nexus'); return; }
      } catch (e) { toast('Endereço da API inválido'); return; }
    }
    chrome.storage.sync.set(v, () => { toast('Configurações salvas'); status(); });
  });
  $('reset').addEventListener('click', () => { const d = Object.assign({}, F.DEFAULTS); chrome.storage.sync.set(d, () => { fill(d); status(); toast('Padrões restaurados'); }); });
})();
