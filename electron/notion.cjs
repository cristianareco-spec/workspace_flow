// Notion no quadro: bases de dados do Notion viram um card (tabela, quadro por status, lista).
//
// Como é seguro:
// - A pessoa cria uma "integração interna" no Notion (notion.so/profile/integrations), copia a chave
//   e cola no card. A chave fica só no cofre criptografado do trama (chaves.bin, safeStorage) e
//   nunca volta para a tela. Só é enviada para api.notion.com.
// - A integração só enxerga as páginas e bases que a pessoa compartilhar com ela no Notion
//   (menu ••• da base → Conexões). O trama só LÊ: não cria, não edita e não apaga nada no Notion.
const { fetchRede } = require('./rede.cjs');
const { conferirChave } = require('./conferir-chave.cjs');
const { ipcMain } = require('electron');

const API = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';
const ID = /^[0-9a-f]{32}$/i;

function setup({ getMain, readSecrets, writeSecrets }) {
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };

  async function api(path, body) {
    const token = readSecrets().notion;
    if (!token) throw new Error('Cole a chave da integração do Notion no card.');
    const r = await fetchRede(API + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(20000),
    });
    if (r.status === 401) throw new Error('A chave do Notion não vale mais. Cole uma nova no card.');
    if (r.status === 404) throw new Error('Base não encontrada. No Notion, abra a base, clique em ••• → Conexões e adicione a integração.');
    if (r.status === 429) throw new Error('O Notion pediu uma pausa. Tente de novo em alguns segundos.');
    if (!r.ok) throw new Error(`O Notion respondeu ${r.status}.`);
    return r.json();
  }

  const plain = (arr) => (Array.isArray(arr) ? arr.map((t) => t.plain_text || '').join('') : '');
  const iconOf = (o) => (o?.icon?.type === 'emoji' ? o.icon.emoji : undefined);
  const day = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

  /** Valor de uma propriedade do Notion em texto curto. */
  function text(p) {
    if (!p) return '';
    switch (p.type) {
      case 'title': return plain(p.title);
      case 'rich_text': return plain(p.rich_text);
      case 'number': return p.number == null ? '' : String(p.number);
      case 'select': return p.select?.name || '';
      case 'status': return p.status?.name || '';
      case 'multi_select': return (p.multi_select || []).map((x) => x.name).join(', ');
      case 'date': return p.date ? day(p.date.start) + (p.date.end ? ' → ' + day(p.date.end) : '') : '';
      case 'people': return (p.people || []).map((x) => x.name || '').filter(Boolean).join(', ');
      case 'checkbox': return p.checkbox ? 'Sim' : 'Não';
      case 'url': return p.url || '';
      case 'email': return p.email || '';
      case 'phone_number': return p.phone_number || '';
      case 'files': return (p.files || []).map((f) => f.name).join(', ');
      case 'relation': return p.relation?.length ? `${p.relation.length} ligada(s)` : '';
      case 'created_time': return day(p.created_time);
      case 'last_edited_time': return day(p.last_edited_time);
      case 'created_by': case 'last_edited_by': return p[p.type]?.name || '';
      case 'unique_id': return p.unique_id ? `${p.unique_id.prefix ? p.unique_id.prefix + '-' : ''}${p.unique_id.number}` : '';
      case 'formula': { const f = p.formula || {}; return f.type === 'date' ? day(f.date?.start) : f.type === 'boolean' ? (f.boolean ? 'Sim' : 'Não') : String(f[f.type] ?? ''); }
      case 'rollup': { const r = p.rollup || {}; return r.type === 'number' ? String(r.number ?? '') : r.type === 'array' ? `${(r.array || []).length}` : ''; }
      default: return '';
    }
  }

  ipcMain.handle('notion:status', async (e) => {
    trusted(e);
    if (!readSecrets().notion) return { token: false, user: '', workspace: '' };
    try {
      const me = await api('/users/me');
      return { token: true, user: me.name || 'Integração', workspace: me.bot?.workspace_name || '' };
    } catch { return { token: true, user: '', workspace: '' }; }
  });
  ipcMain.handle('notion:setToken', async (e, token, conferir) => {
    trusted(e);
    const k = readSecrets(), antes = k.notion;
    const t = String(token || '').trim();
    if (t && !/^(secret_|ntn_)[A-Za-z0-9]{20,}$/.test(t)) throw new Error('Essa não parece uma chave de integração do Notion (começa com ntn_ ou secret_).');
    if (t) k.notion = t; else delete k.notion;
    writeSecrets(k);
    if (!t || !conferir) return true;
    return conferirChave('Notion', async () => { const me = await api('/users/me'); return me.bot?.workspace_name ? `Espaço ${me.bot.workspace_name}` : true; },
      () => { const s = readSecrets(); if (antes) s.notion = antes; else delete s.notion; writeSecrets(s); });
  });
  ipcMain.handle('notion:databases', async (e) => {
    trusted(e);
    const r = await api('/search', { filter: { property: 'object', value: 'database' }, page_size: 50 });
    return (r.results || []).map((d) => ({ id: d.id.replace(/-/g, ''), title: plain(d.title) || 'Sem título', url: d.url, icon: iconOf(d) }));
  });
  ipcMain.handle('notion:query', async (e, rawId) => {
    trusted(e);
    const id = String(rawId || '').replace(/-/g, '');
    if (!ID.test(id)) throw new Error('Base inválida.');
    const db = await api(`/databases/${id}`);
    const props = Object.entries(db.properties || {}).map(([name, p]) => ({
      name, type: p.type,
      ...(p.type === 'select' || p.type === 'status' || p.type === 'multi_select' ? { options: (p[p.type]?.options || []).map((o) => ({ name: o.name, color: o.color })) } : {}),
    }));
    // O título primeiro; depois a ordem do Notion.
    props.sort((a, b) => (a.type === 'title' ? -1 : b.type === 'title' ? 1 : 0));
    const rows = [];
    let cursor; let more = false;
    for (let i = 0; i < 3; i++) {
      const page = await api(`/databases/${id}/query`, { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
      for (const r of page.results || []) {
        const cells = {};
        for (const p of props) cells[p.name] = text(r.properties?.[p.name]).slice(0, 400);
        rows.push({ id: r.id, url: r.url, cells });
      }
      more = !!page.has_more; cursor = page.next_cursor;
      if (!more) break;
    }
    return { id, title: plain(db.title) || 'Base do Notion', url: db.url, icon: iconOf(db), props: props.slice(0, 24), rows, at: Date.now(), more };
  });
}

module.exports = { setup };
