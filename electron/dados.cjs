// Dados conectados: os gráficos do quadro mostram números reais do Meta Ads, Google Ads, ClickUp
// ou de uma planilha publicada (CSV) quando a conta está conectada.
//
// Como é seguro:
// - As chaves ficam só no cofre criptografado do trama (chaves.bin, safeStorage). A tela nunca vê o
//   valor de volta, só "conectado / não conectado".
// - Cada chave só é enviada para o endereço oficial do próprio serviço (graph.facebook.com,
//   googleads.googleapis.com / oauth2.googleapis.com, api.clickup.com).
// - CRM (HubSpot em api.hubapi.com, Pipedrive em api.pipedrive.com): só LEITURA dos negócios.
// - Anúncios: só LEITURA (relatórios). ClickUp: leitura e, quando a pessoa pede no card, mudar o
//   status de uma tarefa ou criar uma tarefa.
const { fetchRede } = require('./rede.cjs');
const { conferirChave, quantos } = require('./conferir-chave.cjs');
const { ipcMain } = require('electron');

const META = 'https://graph.facebook.com/v23.0';
const GADS_VERSIONS = ['v23', 'v22', 'v24', 'v21'];
const CLICKUP = 'https://api.clickup.com/api/v2';
const DIA = 864e5;

const iso = (t) => new Date(t).toISOString().slice(0, 10);
const br = (s) => s.slice(8, 10) + '/' + s.slice(5, 7);
const num = (v) => (v == null || v === '' || !isFinite(Number(v)) ? 0 : Number(v));
const sum = (a) => a.reduce((x, y) => x + y, 0);

async function req(url, opts = {}) {
  const r = await fetchRede(url, { ...opts, signal: AbortSignal.timeout(25000) });
  const text = await r.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = text; }
  return { ok: r.ok, status: r.status, body };
}

/** Lista de dias do período (o atual e o anterior, para a tendência). */
function periodo(dias) {
  const n = Math.max(1, Math.min(90, Number(dias) || 30));
  const fim = Date.now() - DIA; // até ontem (dia fechado)
  const ini = fim - (n - 1) * DIA;
  return { n, since: iso(ini), until: iso(fim), prevSince: iso(ini - n * DIA), prevUntil: iso(ini - DIA), days: Array.from({ length: n }, (_, i) => iso(ini + i * DIA)) };
}

function parseCsv(text) {
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; continue; }
    if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
const toNum = (s) => num(String(s || '').replace(/[R$%\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));

function setup({ getMain, readSecrets, writeSecrets }) {
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const keys = () => readSecrets().dados || {};

  /* ---------------- Meta Ads (Marketing API, só leitura) ---------------- */
  async function meta(path, params = {}) {
    const token = keys().meta?.token;
    if (!token) throw new Error('Conecte o Meta Ads em Ajustes → Conexões.');
    const q = new URLSearchParams({ ...params, access_token: token });
    const r = await req(`${META}${path}?${q}`);
    if (!r.ok) {
      const m = r.body?.error?.message || `Meta respondeu ${r.status}.`;
      if (r.status === 401 || r.body?.error?.code === 190) throw new Error('O token do Meta venceu. Gere outro e cole em Ajustes → Conexões.');
      throw new Error(m);
    }
    return r.body;
  }
  const act = (id) => { const s = String(id || '').replace(/^act_/, ''); if (!/^\d{3,25}$/.test(s)) throw new Error('Escolha a conta de anúncios do Meta.'); return `act_${s}`; };
  const metaAction = (row, types) => sum((row.actions || []).filter((a) => types.includes(a.action_type)).map((a) => num(a.value)));
  const META_LEADS = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead'];
  const META_BUY = ['purchase', 'offsite_conversion.fb_pixel_purchase', 'omni_purchase'];
  const metaValue = (row, m) => {
    switch (m) {
      case 'investimento': return num(row.spend);
      case 'impressoes': return num(row.impressions);
      case 'alcance': return num(row.reach);
      case 'cliques': return num(row.clicks);
      case 'ctr': return num(row.ctr);
      case 'cpc': return num(row.cpc);
      case 'leads': return metaAction(row, META_LEADS);
      case 'compras': return metaAction(row, META_BUY);
      case 'roas': return num((row.purchase_roas || [])[0]?.value);
      default: return num(row.spend);
    }
  };
  const FIELDS = 'spend,impressions,reach,clicks,ctr,cpc,actions,purchase_roas';
  async function metaSerie(src) {
    const p = periodo(src.dias);
    const id = act(src.conta);
    const [daily, prev, camp, status] = await Promise.all([
      meta(`/${id}/insights`, { fields: FIELDS, time_increment: '1', time_range: JSON.stringify({ since: p.since, until: p.until }), limit: '100' }),
      meta(`/${id}/insights`, { fields: FIELDS, time_range: JSON.stringify({ since: p.prevSince, until: p.prevUntil }) }),
      meta(`/${id}/insights`, { fields: `campaign_name,${FIELDS}`, level: 'campaign', time_range: JSON.stringify({ since: p.since, until: p.until }), limit: '50' }),
      meta(`/${id}/campaigns`, { fields: 'name,effective_status', limit: '50' }).catch(() => ({ data: [] })),
    ]);
    const byDay = new Map((daily.data || []).map((r) => [r.date_start, r]));
    const serie = p.days.map((d) => metaValue(byDay.get(d) || {}, src.metrica));
    const ratio = ['ctr', 'cpc', 'roas'].includes(src.metrica);
    const tot = (rows) => {
      if (!ratio) return sum(rows.map((r) => metaValue(r, src.metrica)));
      const sp = sum(rows.map((r) => num(r.spend))), cl = sum(rows.map((r) => num(r.clicks))), im = sum(rows.map((r) => num(r.impressions)));
      if (src.metrica === 'ctr') return im ? (cl / im) * 100 : 0;
      if (src.metrica === 'cpc') return cl ? sp / cl : 0;
      const val = sum(rows.map((r) => metaValue(r, 'roas') * num(r.spend)));
      return sp ? val / sp : 0;
    };
    const st = new Map((status.data || []).map((c) => [c.name, c.effective_status]));
    const all = daily.data || [];
    return {
      fonte: 'Meta Ads', total: tot(all), prev: tot(prev.data || []), serie, rotulos: p.days.map(br),
      itens: (camp.data || []).map((r) => ({ nome: r.campaign_name, valor: metaValue(r, src.metrica), status: st.get(r.campaign_name) })).sort((a, b) => b.valor - a.valor).slice(0, 12),
      funil: [
        { nome: 'Impressões', valor: sum(all.map((r) => num(r.impressions))) },
        { nome: 'Cliques', valor: sum(all.map((r) => num(r.clicks))) },
        { nome: 'Leads', valor: sum(all.map((r) => metaAction(r, META_LEADS))) },
        { nome: 'Compras', valor: sum(all.map((r) => metaAction(r, META_BUY))) },
      ],
    };
  }
  async function metaContas() {
    const r = await meta('/me/adaccounts', { fields: 'name,account_id,currency,account_status', limit: '100' });
    return (r.data || []).map((a) => ({ id: a.account_id, nome: `${a.name} (${a.currency})` }));
  }

  /* ---------------- Google Ads (API oficial, só leitura) ---------------- */
  let gadsAccess = null; // { token, until }
  let gadsVersion = null;
  async function gadsToken() {
    const g = keys().gads || {};
    if (!g.devToken || !g.clientId || !g.clientSecret || !g.refreshToken) throw new Error('Conecte o Google Ads em Ajustes → Conexões.');
    if (gadsAccess && gadsAccess.until > Date.now()) return gadsAccess.token;
    const r = await req('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', client_id: g.clientId, client_secret: g.clientSecret, refresh_token: g.refreshToken }),
    });
    if (!r.ok) throw new Error('O Google não aceitou o login do Google Ads (refresh token, client id ou secret). Gere de novo e cole em Ajustes → Conexões.');
    gadsAccess = { token: r.body.access_token, until: Date.now() + (num(r.body.expires_in) - 60) * 1000 };
    return gadsAccess.token;
  }
  async function gads(path, body) {
    const g = keys().gads || {};
    const token = await gadsToken();
    const headers = { Authorization: `Bearer ${token}`, 'developer-token': g.devToken, 'Content-Type': 'application/json', ...(g.loginCustomerId ? { 'login-customer-id': String(g.loginCustomerId).replace(/\D/g, '') } : {}) };
    const list = gadsVersion ? [gadsVersion] : GADS_VERSIONS;
    let last = null;
    for (const v of list) {
      const r = await req(`https://googleads.googleapis.com/${v}${path}`, { method: body ? 'POST' : 'GET', headers, ...(body ? { body: JSON.stringify(body) } : {}) });
      if (r.status === 404 && !gadsVersion) { last = r; continue; } // versão da API desligada: tenta a próxima
      if (!r.ok) {
        const m = r.body?.error?.details?.[0]?.errors?.[0]?.message || r.body?.error?.message || (Array.isArray(r.body) && r.body[0]?.error?.message) || `Google Ads respondeu ${r.status}.`;
        throw new Error(m);
      }
      gadsVersion = v;
      return r.body;
    }
    throw new Error(`Google Ads respondeu ${last?.status ?? 'erro'}.`);
  }
  const cid = (id) => { const s = String(id || '').replace(/\D/g, ''); if (!/^\d{10}$/.test(s)) throw new Error('Escolha a conta do Google Ads (10 dígitos).'); return s; };
  const gadsValue = (m, met) => {
    switch (m) {
      case 'investimento': return num(met.costMicros) / 1e6;
      case 'impressoes': return num(met.impressions);
      case 'cliques': return num(met.clicks);
      case 'ctr': return num(met.ctr) * 100;
      case 'cpc': return num(met.averageCpc) / 1e6;
      case 'conversoes': case 'leads': case 'compras': return num(met.conversions);
      case 'roas': return num(met.costMicros) ? num(met.conversionsValue) / (num(met.costMicros) / 1e6) : 0;
      default: return num(met.costMicros) / 1e6;
    }
  };
  const rowsOf = (body) => (Array.isArray(body) ? body : [body]).flatMap((b) => b.results || []);
  async function gadsSerie(src) {
    const p = periodo(src.dias);
    const id = cid(src.conta);
    const M = 'metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.ctr, metrics.average_cpc, metrics.conversions, metrics.conversions_value';
    const range = (a, b) => `segments.date BETWEEN '${a}' AND '${b}'`;
    const [daily, prev, camp] = await Promise.all([
      gads(`/customers/${id}/googleAds:searchStream`, { query: `SELECT segments.date, ${M} FROM customer WHERE ${range(p.since, p.until)}` }),
      gads(`/customers/${id}/googleAds:searchStream`, { query: `SELECT ${M} FROM customer WHERE ${range(p.prevSince, p.prevUntil)}` }),
      gads(`/customers/${id}/googleAds:searchStream`, { query: `SELECT campaign.name, campaign.status, ${M} FROM campaign WHERE ${range(p.since, p.until)} ORDER BY metrics.cost_micros DESC LIMIT 12` }),
    ]);
    const d = rowsOf(daily);
    const byDay = new Map(d.map((r) => [r.segments?.date, r.metrics || {}]));
    const agg = (rows) => {
      const m = { costMicros: 0, impressions: 0, clicks: 0, conversions: 0, conversionsValue: 0 };
      for (const r of rows) for (const k of Object.keys(m)) m[k] += num(r.metrics?.[k]);
      m.ctr = m.impressions ? m.clicks / m.impressions : 0;
      m.averageCpc = m.clicks ? m.costMicros / m.clicks : 0;
      return m;
    };
    const all = agg(d);
    return {
      fonte: 'Google Ads', total: gadsValue(src.metrica, all), prev: gadsValue(src.metrica, agg(rowsOf(prev))),
      serie: p.days.map((day) => gadsValue(src.metrica, byDay.get(day) || {})), rotulos: p.days.map(br),
      itens: rowsOf(camp).map((r) => ({ nome: r.campaign?.name || 'Campanha', valor: gadsValue(src.metrica, r.metrics || {}), status: r.campaign?.status === 'ENABLED' ? 'ACTIVE' : r.campaign?.status })),
      funil: [{ nome: 'Impressões', valor: all.impressions }, { nome: 'Cliques', valor: all.clicks }, { nome: 'Conversões', valor: all.conversions }],
    };
  }
  async function gadsContas() {
    const r = await gads('/customers:listAccessibleCustomers');
    return (r.resourceNames || []).map((n) => { const id = n.split('/')[1]; return { id, nome: id.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3') }; });
  }

  /* ---------------- ClickUp (token pessoal) ---------------- */
  async function clickup(path, opts = {}) {
    const token = keys().clickup?.token;
    if (!token) throw new Error('Conecte o ClickUp em Ajustes → Conexões.');
    const r = await req(CLICKUP + path, { ...opts, headers: { Authorization: token, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
    if (r.status === 401) throw new Error('O token do ClickUp não vale mais. Gere outro em ClickUp → Configurações → Apps.');
    if (!r.ok) throw new Error(r.body?.err || `ClickUp respondeu ${r.status}.`);
    return r.body;
  }
  const LIST = /^[\w-]{1,40}$/;
  async function clickupListas() {
    const teams = (await clickup('/team')).teams || [];
    const out = [];
    for (const t of teams.slice(0, 3)) {
      const spaces = (await clickup(`/team/${t.id}/space?archived=false`)).spaces || [];
      for (const s of spaces.slice(0, 12)) {
        const [folders, loose] = await Promise.all([clickup(`/space/${s.id}/folder?archived=false`).catch(() => ({ folders: [] })), clickup(`/space/${s.id}/list?archived=false`).catch(() => ({ lists: [] }))]);
        for (const l of loose.lists || []) out.push({ id: l.id, nome: `${s.name} › ${l.name}` });
        for (const f of folders.folders || []) for (const l of f.lists || []) out.push({ id: l.id, nome: `${s.name} › ${f.name} › ${l.name}` });
      }
    }
    return out.slice(0, 200);
  }
  async function clickupTarefas(listId) {
    if (!LIST.test(String(listId))) throw new Error('Lista inválida.');
    const [list, ...pages] = await Promise.all([
      clickup(`/list/${listId}`),
      ...[0, 1].map((page) => clickup(`/list/${listId}/task?include_closed=true&subtasks=true&page=${page}`).catch(() => ({ tasks: [] }))),
    ]);
    const tasks = pages.flatMap((p) => p.tasks || []);
    return { list, tasks };
  }
  const COLORS = ['gray', 'blue', 'purple', 'yellow', 'orange', 'green', 'red', 'pink', 'brown'];
  /** Cor hexadecimal do ClickUp → nome de cor do card (mais próxima). */
  function colorName(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return 'gray';
    const n = parseInt(m[1], 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const ref = { gray: [135, 144, 158], blue: [64, 120, 230], purple: [140, 90, 220], yellow: [240, 200, 40], orange: [240, 130, 40], green: [40, 180, 100], red: [220, 60, 60], pink: [230, 90, 170], brown: [150, 100, 60] };
    let best = 'gray', bd = Infinity;
    for (const c of COLORS) { const [R, G, B] = ref[c]; const d = (r - R) ** 2 + (g - G) ** 2 + (b - B) ** 2; if (d < bd) { bd = d; best = c; } }
    return best;
  }
  const PRIO = { 1: 'Urgente', 2: 'Alta', 3: 'Normal', 4: 'Baixa' };
  const day = (ms) => (ms ? new Date(Number(ms)).toLocaleDateString('pt-BR') : '');
  async function clickupTabela(listId) {
    const { list, tasks } = await clickupTarefas(listId);
    const statuses = (list.statuses || []).map((s) => ({ name: s.status, color: colorName(s.color) }));
    const props = [
      { name: 'Tarefa', type: 'title' },
      { name: 'Status', type: 'status', options: statuses },
      { name: 'Responsável', type: 'people' },
      { name: 'Prazo', type: 'date' },
      { name: 'Prioridade', type: 'select', options: [{ name: 'Urgente', color: 'red' }, { name: 'Alta', color: 'orange' }, { name: 'Normal', color: 'blue' }, { name: 'Baixa', color: 'gray' }] },
      { name: 'Etiquetas', type: 'multi_select', options: [] },
    ];
    const rows = tasks.slice(0, 300).map((t) => ({
      id: t.id, url: t.url,
      cells: {
        Tarefa: t.name || '', Status: t.status?.status || '', 'Responsável': (t.assignees || []).map((a) => a.username || a.email || '').filter(Boolean).join(', '),
        Prazo: day(t.due_date), Prioridade: PRIO[t.priority?.id] || '', Etiquetas: (t.tags || []).map((g) => g.name).join(', '),
      },
    }));
    return { id: String(listId), title: list.name || 'Lista do ClickUp', url: 'https://app.clickup.com/', props, rows, at: Date.now(), more: tasks.length > 300 };
  }
  async function clickupSerie(src) {
    const { list, tasks } = await clickupTarefas(src.conta);
    const closed = (t) => t.status?.type === 'closed' || t.status?.type === 'done';
    const p = periodo(src.dias);
    const done = tasks.filter(closed);
    const byStatus = new Map();
    for (const t of tasks) byStatus.set(t.status?.status || '—', (byStatus.get(t.status?.status || '—') || 0) + 1);
    const byPerson = new Map();
    for (const t of tasks.filter((x) => !closed(x))) for (const a of t.assignees?.length ? t.assignees : [{ username: 'Sem responsável' }]) byPerson.set(a.username || 'Sem nome', (byPerson.get(a.username || 'Sem nome') || 0) + 1);
    const closedOn = (t) => iso(Number(t.date_done || t.date_closed || t.date_updated || 0));
    const serie = p.days.map((d) => done.filter((t) => closedOn(t) === d).length);
    const prevDone = done.filter((t) => { const d = closedOn(t); return d >= p.prevSince && d <= p.prevUntil; }).length;
    const total = {
      abertas: tasks.length - done.length, concluidas: sum(serie), progresso: tasks.length ? (done.length / tasks.length) * 100 : 0,
      atrasadas: tasks.filter((t) => !closed(t) && t.due_date && Number(t.due_date) < Date.now()).length,
    }[src.metrica] ?? tasks.length - done.length;
    const statusOrder = (list.statuses || []).map((s) => s.status);
    return {
      fonte: 'ClickUp', total, prev: src.metrica === 'concluidas' ? prevDone : undefined, serie, rotulos: p.days.map(br),
      itens: src.metrica === 'porResponsavel' || src.metrica === 'abertas'
        ? [...byPerson].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
        : [...byStatus].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => statusOrder.indexOf(a.nome) - statusOrder.indexOf(b.nome)),
      funil: [...byStatus].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => statusOrder.indexOf(a.nome) - statusOrder.indexOf(b.nome)),
    };
  }

  /* ---------------- Planilha publicada (CSV) ---------------- */
  /**
   * O gráfico busca a planilha sozinho, a cada cinco minutos. Por isso só vai a um endereço que a pessoa colou ou liberou
   * (0.47.1): um card feito pela IA, ou que veio num arquivo, nasce parado. A lista mora no cofre, porque o link é meio segredo.
   */
  const planilha = (v) => { let u; try { u = new URL(String(v || '').trim()); } catch { u = null; } if (!u || u.protocol !== 'https:' || u.username || u.password) throw new Error('Cole o link https da planilha publicada como CSV.'); return u.href; };
  async function csvSerie(src) {
    const url = planilha(src.conta);
    if (!(readSecrets().planilhas || []).includes(url)) throw new Error('PLANILHA_PARADA');
    const r = await req(url);
    if (!r.ok || typeof r.body !== 'string') throw new Error(`A planilha respondeu ${r.status}. No Google Planilhas: Arquivo → Compartilhar → Publicar na Web → CSV.`);
    const rows = parseCsv(r.body);
    const head = rows[0] || []; const body = rows.slice(1, 400);
    const col = Math.max(1, head.findIndex((h) => h.trim().toLowerCase() === String(src.metrica || '').toLowerCase()));
    const itens = body.map((x) => ({ nome: x[0], valor: toNum(x[col]), status: x[col + 1] && isNaN(toNum(x[col + 1])) ? x[col + 1] : undefined }));
    const serie = itens.map((i) => i.valor);
    return { fonte: 'Planilha', total: sum(serie), serie: serie.slice(-60), rotulos: itens.map((i) => i.nome).slice(-60), itens: itens.slice(0, 30), funil: itens.slice(0, 6), colunas: head };
  }

  /* ---------------- CRM: HubSpot e Pipedrive (só leitura dos negócios) ---------------- */
  const CRM_COLORS = ['gray', 'blue', 'purple', 'yellow', 'orange', 'pink', 'green', 'red'];
  const money = (v) => (num(v) ? num(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : '');
  async function crmGet(url, headers, nome) {
    const r = await req(url, { headers });
    if (r.status === 401 || r.status === 403) throw new Error(`O ${nome} recusou a chave. Confira em Ajustes → Dados conectados.`);
    if (r.status === 429) throw new Error(`O ${nome} pediu uma pausa. Tente de novo em instantes.`);
    if (!r.ok) throw new Error(`O ${nome} respondeu ${r.status}.`);
    return r.body;
  }
  async function hubspotTabela() {
    const token = keys().hubspot?.token;
    if (!token) throw new Error('Conecte o HubSpot em Ajustes → Dados conectados.');
    const h = { Authorization: `Bearer ${token}` };
    const base = 'https://api.hubapi.com';
    const [pipes, owners] = await Promise.all([
      crmGet(`${base}/crm/v3/pipelines/deals`, h, 'HubSpot'),
      crmGet(`${base}/crm/v3/owners?limit=200`, h, 'HubSpot').catch(() => ({ results: [] })),
    ]);
    const stages = new Map(); const order = [];
    for (const p of pipes.results || []) for (const s of (p.stages || []).sort((a, b) => num(a.displayOrder) - num(b.displayOrder))) { if (!stages.has(s.id)) { stages.set(s.id, s.label); order.push(s.label); } }
    const who = new Map((owners.results || []).map((o) => [String(o.id), [o.firstName, o.lastName].filter(Boolean).join(' ') || o.email || '']));
    const deals = []; let after = '';
    for (let page = 0; page < 3; page++) {
      const d = await crmGet(`${base}/crm/v3/objects/deals?limit=100&properties=dealname,amount,dealstage,closedate,hubspot_owner_id${after ? `&after=${encodeURIComponent(after)}` : ''}`, h, 'HubSpot');
      deals.push(...(d.results || []));
      after = d.paging?.next?.after || '';
      if (!after) break;
    }
    const names = [...new Set(order)];
    const props = [
      { name: 'Negócio', type: 'title' },
      { name: 'Etapa', type: 'status', options: names.map((n, i) => ({ name: n, color: /ganh|won|fechado e ganho/i.test(n) ? 'green' : /perd|lost/i.test(n) ? 'red' : CRM_COLORS[i % 6] })) },
      { name: 'Valor', type: 'number' }, { name: 'Responsável', type: 'people' }, { name: 'Fechamento', type: 'date' },
    ];
    const rows = deals.map((d) => ({
      id: String(d.id), url: '',
      cells: { 'Negócio': d.properties?.dealname || 'Sem nome', Etapa: stages.get(d.properties?.dealstage) || '', Valor: money(d.properties?.amount), 'Responsável': who.get(String(d.properties?.hubspot_owner_id || '')) || '', Fechamento: d.properties?.closedate ? br(String(d.properties.closedate).slice(0, 10)) + '/' + String(d.properties.closedate).slice(0, 4) : '' },
    }));
    return { id: 'hubspot', title: 'Negócios do HubSpot', url: 'https://app.hubspot.com/', props, rows, at: Date.now(), more: !!after };
  }
  async function pipedriveTabela() {
    const token = keys().pipedrive?.token;
    if (!token) throw new Error('Conecte o Pipedrive em Ajustes → Dados conectados.');
    const h = { 'x-api-token': token };
    const base = 'https://api.pipedrive.com/v1';
    const [st, dl] = await Promise.all([crmGet(`${base}/stages`, h, 'Pipedrive'), crmGet(`${base}/deals?status=all_not_deleted&limit=300`, h, 'Pipedrive')]);
    const stages = new Map((st.data || []).sort((a, b) => num(a.order_nr) - num(b.order_nr)).map((s) => [s.id, s.name]));
    const names = [...new Set(stages.values()), 'Ganho', 'Perdido'];
    const props = [
      { name: 'Negócio', type: 'title' },
      { name: 'Etapa', type: 'status', options: names.map((n, i) => ({ name: n, color: n === 'Ganho' ? 'green' : n === 'Perdido' ? 'red' : CRM_COLORS[i % 6] })) },
      { name: 'Valor', type: 'number' }, { name: 'Empresa', type: 'rich_text' }, { name: 'Responsável', type: 'people' }, { name: 'Fechamento', type: 'date' },
    ];
    const rows = (dl.data || []).map((d) => ({
      id: String(d.id), url: '',
      cells: { 'Negócio': d.title || 'Sem nome', Etapa: d.status === 'won' ? 'Ganho' : d.status === 'lost' ? 'Perdido' : stages.get(d.stage_id) || '', Valor: money(d.value), Empresa: d.org_name || (d.org_id && d.org_id.name) || '', 'Responsável': d.owner_name || (d.user_id && d.user_id.name) || '', Fechamento: d.expected_close_date ? String(d.expected_close_date).split('-').reverse().join('/') : '' },
    }));
    return { id: 'pipedrive', title: 'Negócios do Pipedrive', url: 'https://app.pipedrive.com/', props, rows, at: Date.now(), more: !!dl.additional_data?.pagination?.more_items_in_collection };
  }

  /* ---------------- IPC ---------------- */
  ipcMain.handle('dados:status', (e) => {
    trusted(e);
    const k = keys();
    return { meta: !!k.meta?.token, gads: !!(k.gads?.devToken && k.gads?.refreshToken), clickup: !!k.clickup?.token, hubspot: !!k.hubspot?.token, pipedrive: !!k.pipedrive?.token, csv: true };
  });
  ipcMain.handle('dados:setKey', async (e, provider, value, conferir) => {
    trusted(e);
    const all = readSecrets();
    const d = all.dados || {}, antes = d[provider];
    const v = value && typeof value === 'object' ? value : null;
    const s = (x) => String(x || '').trim();
    if (provider === 'meta') { if (v && s(v.token)) d.meta = { token: s(v.token) }; else delete d.meta; }
    else if (provider === 'clickup') {
      if (v && s(v.token)) { if (!/^pk_[\w-]{10,}$/.test(s(v.token))) throw new Error('O token pessoal do ClickUp começa com pk_.'); d.clickup = { token: s(v.token) }; } else delete d.clickup;
    } else if (provider === 'hubspot' || provider === 'pipedrive') {
      if (v && s(v.token)) { if (s(v.token).length < 16 || /\s/.test(s(v.token))) throw new Error('Essa chave parece incompleta.'); d[provider] = { token: s(v.token) }; } else delete d[provider];
    } else if (provider === 'gads') {
      if (v) {
        const old = d.gads || {};
        const keep = (k) => (s(v[k]) === '••••' || !s(v[k]) ? old[k] : s(v[k]));
        d.gads = { devToken: keep('devToken'), clientId: keep('clientId'), clientSecret: keep('clientSecret'), refreshToken: keep('refreshToken'), loginCustomerId: keep('loginCustomerId') };
      } else delete d.gads;
      gadsAccess = null; gadsVersion = null;
    } else throw new Error('Fonte desconhecida.');
    all.dados = d;
    writeSecrets(all);
    const NOME = { meta: 'Meta', clickup: 'ClickUp', hubspot: 'HubSpot', pipedrive: 'Pipedrive' }[provider];
    if (!d[provider] || !conferir || !NOME) return true;
    return conferirChave(NOME, async () => (provider === 'meta' ? quantos((await metaContas()).length, 'conta de anúncios encontrada', 'contas de anúncios encontradas')
      : provider === 'clickup' ? quantos((await clickupListas()).length, 'lista encontrada', 'listas encontradas')
        : quantos((await (provider === 'hubspot' ? hubspotTabela() : pipedriveTabela())).rows.length, 'negócio encontrado', 'negócios encontrados')),
    () => { const s = readSecrets(), x = s.dados || {}; if (antes) x[provider] = antes; else delete x[provider]; s.dados = x; writeSecrets(s); });
  });
  ipcMain.handle('dados:contas', async (e, provider) => {
    trusted(e);
    if (provider === 'meta') return metaContas();
    if (provider === 'gads') return gadsContas();
    if (provider === 'clickup') return clickupListas();
    return [];
  });
  ipcMain.handle('dados:serie', async (e, src) => {
    trusted(e);
    const p = src?.p;
    const out = p === 'meta' ? await metaSerie(src) : p === 'gads' ? await gadsSerie(src) : p === 'clickup' ? await clickupSerie(src) : p === 'csv' ? await csvSerie(src) : null;
    if (!out) throw new Error('Fonte desconhecida.');
    return { ...out, at: Date.now() };
  });
  ipcMain.handle('dados:liberarPlanilha', (e, v) => {
    trusted(e);
    const url = planilha(v), all = readSecrets(), l = (all.planilhas || []).filter((x) => x !== url);
    all.planilhas = [...l, url].slice(-500); writeSecrets(all); return url;
  });
  ipcMain.handle('dados:crmTabela', (e, provider) => { trusted(e); if (provider === 'hubspot') return hubspotTabela(); if (provider === 'pipedrive') return pipedriveTabela(); throw new Error('CRM desconhecido.'); });
  ipcMain.handle('dados:clickupTabela', (e, listId) => { trusted(e); return clickupTabela(String(listId)); });
  ipcMain.handle('dados:clickupStatus', async (e, taskId, status) => {
    trusted(e);
    if (!LIST.test(String(taskId))) throw new Error('Tarefa inválida.');
    await clickup(`/task/${taskId}`, { method: 'PUT', body: JSON.stringify({ status: String(status).slice(0, 60) }) });
    return true;
  });
  ipcMain.handle('dados:clickupCriar', async (e, listId, name) => {
    trusted(e);
    if (!LIST.test(String(listId))) throw new Error('Lista inválida.');
    const t = await clickup(`/list/${listId}/task`, { method: 'POST', body: JSON.stringify({ name: String(name || '').slice(0, 200) }) });
    return { id: t.id, url: t.url };
  });
}

module.exports = { setup, parseCsv };
