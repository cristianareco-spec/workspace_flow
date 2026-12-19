// Conector de CRM (0.18) contra respostas falsas do HubSpot e do Pipedrive, sem rede nem Electron.
// Confere: só GET, chave no cabeçalho certo, só nos hosts oficiais, tabela montada e bloqueio de remetente estranho.
// Uso: node tests/crm-0.18.cjs
const Module = require('node:module');
const handlers = {};
const load = Module._load;
Module._load = (id, ...a) => (id === 'electron' ? { ipcMain: { handle: (n, f) => { handlers[n] = f; } }, dialog: {}, shell: {}, app: {} } : load(id, ...a));
const calls = [];
const json = (b, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(b) });
global.fetch = async (url, opts = {}) => {
  const u = new URL(url); calls.push({ host: u.host, path: u.pathname, method: opts.method || 'GET', headers: opts.headers || {}, search: u.search });
  if (u.host === 'api.hubapi.com') {
    if (opts.headers?.Authorization !== 'Bearer pat-teste') return json({ message: 'no' }, 401);
    if (u.pathname === '/crm/v3/pipelines/deals') return json({ results: [{ stages: [{ id: 's2', label: 'Proposta', displayOrder: 1 }, { id: 's1', label: 'Lead', displayOrder: 0 }, { id: 's3', label: 'Fechado e ganho', displayOrder: 2 }] }] });
    if (u.pathname === '/crm/v3/owners') return json({ results: [{ id: 7, firstName: 'Ana', lastName: 'Souza' }] });
    if (u.pathname === '/crm/v3/objects/deals') return json({ results: [
      { id: 1, properties: { dealname: 'Licenças', amount: '9600', dealstage: 's1', hubspot_owner_id: '7', closedate: '2026-12-30T00:00:00Z' } },
      { id: 2, properties: { dealname: 'Plano anual', amount: '25000.50', dealstage: 's3' } }] });
  }
  if (u.host === 'api.pipedrive.com') {
    if (opts.headers?.['x-api-token'] !== 'pd-teste') return json({ error: 'no' }, 401);
    if (u.pathname === '/v1/stages') return json({ data: [{ id: 2, name: 'Negociação', order_nr: 2 }, { id: 1, name: 'Contato', order_nr: 1 }] });
    if (u.pathname === '/v1/deals') return json({ data: [
      { id: 10, title: 'Migração', value: 20000, stage_id: 1, status: 'open', org_name: 'Usina', owner_name: 'Bruno' },
      { id: 11, title: 'Expansão', value: 56000, stage_id: 2, status: 'won', org_id: { name: 'Rede' }, user_id: { name: 'Carla' } },
      { id: 12, title: 'Piloto', value: 0, stage_id: 2, status: 'lost' }] });
  }
  return json({}, 404);
};
const { setup } = require('../electron/dados.cjs');
const main = { webContents: {} };
let secrets = { dados: { hubspot: { token: 'pat-teste' }, pipedrive: { token: 'pd-teste' } } };
setup({ getMain: () => main, readSecrets: () => secrets, writeSecrets: (s) => { secrets = s; } });
const e = { sender: main.webContents };
const assert = require('node:assert');
(async () => {
  const hs = await handlers['dados:crmTabela'](e, 'hubspot');
  assert.equal(hs.rows.length, 2);
  assert.deepEqual(hs.props.find((p) => p.name === 'Etapa').options.map((o) => o.name), ['Lead', 'Proposta', 'Fechado e ganho']);
  assert.equal(hs.rows[0].cells.Etapa, 'Lead'); assert.equal(hs.rows[0].cells['Responsável'], 'Ana Souza');
  assert.equal(hs.props.find((p) => p.name === 'Etapa').options[2].color, 'green');
  const pd = await handlers['dados:crmTabela'](e, 'pipedrive');
  assert.equal(pd.rows.length, 3);
  assert.deepEqual(pd.rows.map((r) => r.cells.Etapa), ['Contato', 'Ganho', 'Perdido']);
  assert.equal(pd.rows[1].cells.Empresa, 'Rede'); assert.equal(pd.rows[1].cells['Responsável'], 'Carla');
  // Só leitura, só hosts oficiais, chave nunca na URL.
  assert.ok(calls.every((c) => c.method === 'GET'));
  assert.ok(calls.every((c) => ['api.hubapi.com', 'api.pipedrive.com'].includes(c.host)));
  assert.ok(calls.every((c) => !/pat-teste|pd-teste/.test(c.search)));
  // Remetente que não é a janela principal é recusado; CRM desconhecido também.
  assert.throws(() => handlers['dados:crmTabela']({ sender: {} }, 'hubspot'), /Sem permissão/);
  assert.throws(() => handlers['dados:crmTabela'](e, 'salesforce'), /desconhecido/);
  // Chave errada vira erro legível, sem vazar a chave.
  secrets = { dados: { hubspot: { token: 'errada' } } };
  const err = await handlers['dados:crmTabela'](e, 'hubspot').catch((x) => x);
  assert.ok(err instanceof Error && !/errada/.test(err.message));
  await assert.rejects(() => handlers['dados:crmTabela'](e, 'pipedrive'), /Conecte o Pipedrive/);
  const st = await handlers['dados:status'](e);
  console.log(JSON.stringify({ ok: true, hubspot: hs.rows.map((r) => r.cells), pipedrive: pd.rows.map((r) => r.cells.Valor), chamadas: calls.length, erro: err.message, status: st }));
})().catch((x) => { console.error(x); process.exit(1); });
