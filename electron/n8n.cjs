// n8n no trama: as automações são desenhadas no quadro e rodam no n8n da própria pessoa
// (n8n Cloud ou instalado no computador dela). O trama não embute o n8n: conversa com ele pela
// API pública oficial (https://docs.n8n.io/api/).
//
// Como é seguro:
// - Endereço e chave da API (n8n → Settings → n8n API) ficam só no cofre criptografado do trama
//   (chaves.bin, safeStorage). A chave nunca volta para a tela e só vai para o endereço do n8n.
// - Endereço só https, ou http no próprio computador (localhost / 127.0.0.1).
// - "Executar agora" chama a URL de webhook do próprio fluxo, e só no mesmo endereço do n8n.
const { fetchRede } = require('./rede.cjs');
const { conferirChave, quantos } = require('./conferir-chave.cjs');
const { ipcMain } = require('electron');

const ID = /^[A-Za-z0-9_-]{1,64}$/;

function normBase(u) {
  let url;
  try { url = new URL(String(u || '').trim()); } catch { throw new Error('Endereço do n8n inválido. Exemplo: https://minhaempresa.app.n8n.cloud'); }
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new Error('Use https (ou http só no próprio computador, como http://localhost:5678).');
  if (url.username || url.password) throw new Error('O endereço não pode ter usuário e senha.');
  return url.origin + url.pathname.replace(/\/+$/, '').replace(/\/(api\/v1|rest|home\/workflows|workflows?)$/i, '');
}

function setup({ getMain, readSecrets, writeSecrets }) {
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const conf = () => readSecrets().n8n || null;

  async function api(path, { method = 'GET', body, query, c = conf() } = {}) {
    if (!c?.url || !c?.key) throw new Error('Conecte o n8n em Ajustes → Automações (n8n).');
    const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])) : '';
    const r = await fetchRede(`${c.url}/api/v1${path}${qs}`, {
      method,
      headers: { 'X-N8N-API-KEY': c.key, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(20000),
    }).catch((err) => { throw new Error(`Não consegui falar com o n8n em ${c.url} (${err.cause?.code || err.message || err.name}). Ele está ligado?`); });
    if (r.status === 401) throw new Error('A chave do n8n não vale mais. Crie outra em n8n → Settings → n8n API.');
    if (r.status === 403) throw new Error('Este n8n não liberou a API (no n8n Cloud, a API exige plano pago).');
    if (r.status === 404) throw new Error('Não encontrado no n8n.');
    if (!r.ok) {
      let msg = '';
      try { msg = (await r.json()).message || ''; } catch { /* sem corpo */ }
      throw new Error(`O n8n respondeu ${r.status}${msg ? `: ${msg}` : ''}.`);
    }
    return r.status === 204 ? null : r.json();
  }

  const slim = (w) => ({
    id: String(w.id), name: w.name || 'Sem nome', active: !!w.active, updatedAt: w.updatedAt || '',
    tags: (w.tags || []).map((t) => t.name).filter(Boolean),
    nodes: (w.nodes || []).length,
    types: [...new Set((w.nodes || []).map((n) => n.type))].slice(0, 12),
  });
  /** Só o que o n8n aceita ao criar/atualizar um fluxo. */
  const clean = (wf) => ({
    name: String(wf?.name || 'Automação do trama').slice(0, 120),
    nodes: Array.isArray(wf?.nodes) ? wf.nodes.slice(0, 200).map((n) => ({
      ...(n.id ? { id: String(n.id) } : {}), name: String(n.name).slice(0, 120), type: String(n.type), typeVersion: Number(n.typeVersion) || 1,
      position: Array.isArray(n.position) ? [Number(n.position[0]) || 0, Number(n.position[1]) || 0] : [0, 0],
      parameters: n.parameters && typeof n.parameters === 'object' ? n.parameters : {},
      ...(n.webhookId ? { webhookId: String(n.webhookId) } : {}),
      ...(n.credentials ? { credentials: n.credentials } : {}),
      ...(n.disabled ? { disabled: true } : {}), ...(n.notes ? { notes: String(n.notes).slice(0, 2000) } : {}),
    })) : [],
    connections: wf?.connections && typeof wf.connections === 'object' ? wf.connections : {},
    settings: { executionOrder: 'v1', ...(wf?.settings && typeof wf.settings === 'object' ? wf.settings : {}) },
  });

  ipcMain.handle('n8n:status', async (e) => {
    trusted(e);
    const c = conf();
    if (!c?.url) return { connected: false, url: '' };
    try { const r = await api('/workflows', { query: { limit: 1 } }); return { connected: true, url: c.url, total: r?.data?.length ?? 0 }; } catch (err) { return { connected: false, url: c.url, error: err.message }; }
  });
  ipcMain.handle('n8n:setKey', async (e, url, key, conferir) => {
    trusted(e);
    const k = readSecrets();
    if (!url && !key) { delete k.n8n; writeSecrets(k); return true; }
    const base = normBase(url);
    const kk = String(key || '').trim() || (k.n8n?.url === base ? k.n8n.key : '');
    if (!kk) throw new Error('Cole a chave da API do n8n.');
    const novo = { url: base, key: kk };
    const achou = conferir ? await conferirChave('n8n', async () => { const r = await api('/workflows', { query: { limit: 100 }, c: novo }); return quantos(r?.data?.length ?? 0, 'automação encontrada', 'automações encontradas'); }, () => {}) : true;
    const s = readSecrets();
    s.n8n = novo;
    writeSecrets(s);
    return achou;
  });
  ipcMain.handle('n8n:workflows', async (e) => {
    trusted(e);
    const out = [];
    let cursor;
    for (let i = 0; i < 5; i++) {
      const r = await api('/workflows', { query: { limit: 100, cursor } });
      out.push(...(r.data || []).map(slim));
      cursor = r.nextCursor;
      if (!cursor) break;
    }
    return out;
  });
  ipcMain.handle('n8n:workflow', async (e, id) => {
    trusted(e);
    if (!ID.test(String(id))) throw new Error('Fluxo inválido.');
    const w = await api(`/workflows/${id}`);
    return { ...clean(w), id: String(w.id), active: !!w.active, url: `${conf().url}/workflow/${w.id}` };
  });
  ipcMain.handle('n8n:save', async (e, wf, id) => {
    trusted(e);
    const body = clean(wf);
    if (!body.nodes.length) throw new Error('A automação está vazia.');
    const w = id ? await api(`/workflows/${String(id).replace(/[^A-Za-z0-9_-]/g, '')}`, { method: 'PUT', body }) : await api('/workflows', { method: 'POST', body });
    return { id: String(w.id), url: `${conf().url}/workflow/${w.id}`, active: !!w.active };
  });
  ipcMain.handle('n8n:activate', async (e, id, on) => {
    trusted(e);
    if (!ID.test(String(id))) throw new Error('Fluxo inválido.');
    try { const w = await api(`/workflows/${id}/${on ? 'activate' : 'deactivate'}`, { method: 'POST' }); return !!w?.active; } catch (err) {
      if (on && /trigger|gatilho|poll/i.test(err.message)) throw new Error('Para ligar, o fluxo precisa começar por um gatilho (Webhook, Agendamento, Formulário…).');
      throw err;
    }
  });
  ipcMain.handle('n8n:executions', async (e, id, limit = 10) => {
    trusted(e);
    if (id && !ID.test(String(id))) throw new Error('Fluxo inválido.');
    const r = await api('/executions', { query: { workflowId: id || undefined, limit: Math.min(50, Number(limit) || 10) } });
    return (r.data || []).map((x) => ({
      id: String(x.id), workflowId: String(x.workflowId ?? ''), status: x.status || (x.finished ? 'success' : 'running'),
      mode: x.mode || '', startedAt: x.startedAt || '', stoppedAt: x.stoppedAt || '',
    }));
  });
  /** Dispara o fluxo pelo webhook dele (só no mesmo endereço do n8n conectado). */
  ipcMain.handle('n8n:run', async (e, path, payload, test) => {
    trusted(e);
    const c = conf();
    if (!c?.url) throw new Error('Conecte o n8n primeiro.');
    const p = String(path || '').replace(/^\/+/, '');
    if (!/^[A-Za-z0-9/_:.-]{1,200}$/.test(p) || p.split('/').some((x) => x === '..' || x === '.')) throw new Error('Caminho do webhook inválido.');
    const r = await fetchRede(`${c.url}/${test ? 'webhook-test' : 'webhook'}/${p}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload ?? { origem: 'trama' }), signal: AbortSignal.timeout(30000),
    });
    const txt = (await r.text()).slice(0, 4000);
    if (r.status === 404) throw new Error(test ? 'No n8n, clique em "Test workflow" (ou "Listen for test event") e tente de novo.' : 'O fluxo está desligado ou o caminho do webhook mudou. Ligue o fluxo no card.');
    if (!r.ok) throw new Error(`O webhook respondeu ${r.status}.`);
    return { status: r.status, body: txt };
  });
}

module.exports = { setup, normBase };
