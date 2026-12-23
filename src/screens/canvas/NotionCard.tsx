/**
 * Card "Base do Notion": uma base de dados do Notion dentro do quadro, como tabela, quadro por
 * status ou lista. Busca, detalhes da linha, copiar como planilha (CSV) e "trazer para o quadro"
 * (cada linha vira um card ligado à base).
 *
 * A conexão é pela integração oficial do Notion (chave no cofre do app, veja electron/notion.cjs).
 * Só leitura. As linhas ficam guardadas no próprio card: o quadro abre mesmo sem internet.
 */
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { useReactFlow } from '@xyflow/react';
import type { IconName } from '../../components/icons';
import { Rotulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { useAvisos } from '../../components/Avisos';
import { desktop, type NotionRow, type NotionTable } from '../../platform';
import type { DevData } from '../../data/dev';
import type { ColorName, TramaEdge, TramaNode } from '../../data/types';
import { useCanvasActions } from './context';
import { abrirLink } from '../../components/NavDentro';

const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const clean = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const hhmm = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Cores do Notion → cores do trama (chips e colunas). */
const NC: Record<string, { bg: string; fg: string; c: ColorName }> = {
  default: { bg: '#EEF0F3', fg: '#3F4652', c: 'cinza' }, gray: { bg: '#EEF0F3', fg: '#3F4652', c: 'cinza' },
  brown: { bg: '#F4EAE3', fg: '#7A4E32', c: 'laranja' }, orange: { bg: '#FCEBDD', fg: '#A0521B', c: 'laranja' },
  yellow: { bg: '#FBF3D5', fg: '#8A6A0C', c: 'amarelo' }, green: { bg: '#E1F3E8', fg: '#22744A', c: 'verde' },
  blue: { bg: '#E2EEFB', fg: '#1F5FA8', c: 'azul' }, purple: { bg: '#EEE6FA', fg: '#6A3FB0', c: 'roxo' },
  pink: { bg: '#FBE5F0', fg: '#A33A72', c: 'rosa' }, red: { bg: '#FCE4E2', fg: '#B23A2E', c: 'rosa' },
};
const GROUPABLE = new Set(['status', 'select']);
const CHIP = new Set(['status', 'select', 'multi_select']);
/** Ícone de cada tipo de coluna, os mesmos das propriedades do pipe. Tipo que faltar aqui aparece como texto. */
const ICONE_TIPO: Record<string, IconName> = {
  number: 'hash', unique_id: 'hash', phone_number: 'hash', select: 'select', status: 'select', multi_select: 'tag', checkbox: 'check',
  date: 'cal', created_time: 'cal', last_edited_time: 'cal', people: 'user', created_by: 'user', last_edited_by: 'user',
  url: 'link', email: 'send', files: 'doc', relation: 'conn', formula: 'sigma', rollup: 'sigma',
};

export const NotionGlyph = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M9 16V8l6 8V8" /></svg>
);

export const ClickUpGlyph = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 15.5 8 13c1.4 1.8 2.6 2.7 4 2.7s2.6-.9 4-2.7l3 2.5c-2 2.6-4.3 3.9-7 3.9s-5-1.3-7-3.9z" /><path d="m7 9.5 5-4.5 5 4.5" /></svg>
);

export const CrmGlyph = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z" /></svg>
);
const toNum = (s?: string) => { const n = Number(String(s ?? '').replace(/[R$%\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const brl = (n: number) => (n >= 1e6 ? `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : n >= 10000 ? `R$ ${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil` : `R$ ${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`);
const WON = /ganh|won|fechado e ganho|conclu|vendid/i;
const LOST = /perd|lost|cancel/i;

function Chip({ t, color }: { t: string; color?: string }) {
  const c = NC[color ?? 'default'] ?? NC.default;
  return <span className="nt-chip" style={{ background: c.bg, color: c.fg }}><i style={{ background: c.fg }} />{t}</span>;
}

type View = 'tabela' | 'quadro' | 'lista';

export function NotionBody({ id, d, w, h }: { id: string; d: DevData; w: number; h: number }) {
  const { update, insert } = useCanvasActions();
  const rf = useReactFlow();
  const reduce = useReducedMotion();
  const quiet = (patch: Partial<DevData>) => rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
  const nt = d.nt;
  const view: View = d.ntView ?? 'tabela';
  const [st, setSt] = useState<{ token: boolean; user: string; workspace: string } | null>(null);
  const [dbs, setDbs] = useState<{ id: string; title: string; url: string; icon?: string }[] | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<NotionRow | null>(null);
  const [newTask, setNewTask] = useState('');

  const cu = d.kind === 'clickup';
  const crm = d.kind === 'crm';
  const app = crm ? (nt?.id === 'pipedrive' ? 'Pipedrive' : nt?.id === 'hubspot' ? 'HubSpot' : 'CRM') : cu ? 'ClickUp' : 'Notion';
  const can = !!(cu || crm ? desktop?.dados : desktop?.notion);
  const [crmOn, setCrmOn] = useState<{ hubspot?: boolean; pipedrive?: boolean }>({});
  useEffect(() => {
    if (crm) { if (desktop?.dados) void desktop.dados.status().then((x) => { setCrmOn(x); setSt({ token: !!(x.hubspot || x.pipedrive), user: '', workspace: '' }); }).catch(() => setSt({ token: false, user: '', workspace: '' })); return; }
    if (cu) { if (desktop?.dados) void desktop.dados.status().then((x) => setSt({ token: x.clickup, user: '', workspace: '' })).catch(() => setSt({ token: false, user: '', workspace: '' })); return; }
    if (desktop?.notion) void desktop.notion.status().then(setSt).catch(() => setSt({ token: false, user: '', workspace: '' }));
  }, [cu]);
  const load = async (dbId = nt?.id) => {
    if (!dbId || !can) return;
    setBusy(true); setErr('');
    try {
      const t = crm ? await desktop!.dados.crmTabela(dbId as 'hubspot' | 'pipedrive') : cu ? await desktop!.dados.clickupTabela(dbId) : await desktop!.notion.query(dbId);
      if (crm && nt?.id === t.id && nt.rows.length) crmNews(nt.rows, t.rows, t.props.find((p) => p.type === 'status')?.name ?? 'Etapa', t.props.find((p) => p.type === 'title')?.name ?? 'Negócio');
      quiet({ nt: { ...t, rows: t.rows.slice(0, 300) }, title: t.title });
    }
    catch (e) { setErr(clean(e)); }
    finally { setBusy(false); }
  };
  const pickList = async () => {
    if (!can) return;
    setBusy(true); setErr('');
    try { setDbs(crm ? [...(crmOn.hubspot ? [{ id: 'hubspot', title: 'Negócios do HubSpot', url: '' }] : []), ...(crmOn.pipedrive ? [{ id: 'pipedrive', title: 'Negócios do Pipedrive', url: '' }] : [])] : cu ? (await desktop!.dados.contas('clickup')).map((c) => ({ id: c.id, title: c.nome, url: '' })) : await desktop!.notion.databases()); } catch (e) { setErr(clean(e)); } finally { setBusy(false); }
  };
  // Conectado e sem base escolhida: mostra as bases que a integração enxerga.
  useEffect(() => { if (st?.token && !nt && !dbs) void pickList(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [st?.token, nt, crmOn]);
  // Atualiza sozinho a cada 2 minutos enquanto o quadro está aberto.
  useEffect(() => {
    if (!st?.token || !nt?.id) return;
    void load();
    const t = setInterval(() => void load(), 120_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st?.token, nt?.id]);

  const props = nt?.props ?? [];
  const titleP = props.find((p) => p.type === 'title')?.name ?? props[0]?.name ?? '';
  const groupP = props.find((p) => p.name === d.ntGroup && GROUPABLE.has(p.type)) ?? props.find((p) => p.type === 'status') ?? props.find((p) => p.type === 'select');
  const colorOf = (prop: string, v: string) => props.find((p) => p.name === prop)?.options?.find((o) => o.name === v)?.color;
  const rows = useMemo(() => {
    const all = nt?.rows ?? [];
    const f = q.trim().toLowerCase();
    return f ? all.filter((r) => Object.values(r.cells).some((v) => v.toLowerCase().includes(f))) : all;
  }, [nt?.rows, q]);
  const cols = props.filter((p) => p.name !== titleP).slice(0, Math.max(1, Math.floor((w - 220) / 130)));

  const cell = (r: NotionRow, p: { name: string; type: string }) => {
    const v = r.cells[p.name] ?? '';
    if (!v) return <span className="nt-empty">—</span>;
    if (CHIP.has(p.type)) return <span className="nt-chips">{v.split(', ').slice(0, 3).map((x) => <Chip key={x} t={x} color={colorOf(p.name, x)} />)}</span>;
    if (p.type === 'checkbox') return <span className={`nt-check${v === 'Sim' ? ' on' : ''}`}>{v === 'Sim' ? '✓' : ''}</span>;
    if (p.type === 'people') return <span className="nt-people">{v.split(', ').slice(0, 3).map((x) => <i key={x} title={x}>{x.replace(/[^A-Za-zÀ-ÿ ]/g, '').split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase()}</i>)}</span>;
    return <span className="ell">{v}</span>;
  };
  const openPage = (url: string) => { if (desktop) void abrirLink(url); else window.open(url, '_blank', 'noopener'); };

  const csv = () => {
    const head = [titleP, ...props.filter((p) => p.name !== titleP).map((p) => p.name)];
    const esc = (s: string) => (/[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    const text = [head.map(esc).join(';'), ...rows.map((r) => head.map((k) => esc(r.cells[k] ?? '')).join(';'))].join('\n');
    void navigator.clipboard?.writeText(text).then(() => notify(`${rows.length} linhas copiadas. Cole numa planilha.`)).catch(() => notify('Não deu para copiar.'));
  };
  /** Cada linha (as filtradas, até 12) vira um card no quadro, ligado à base. */
  const toBoard = () => {
    const me = rf.getNode(id);
    const pick = rows.slice(0, 12);
    const extra = props.filter((p) => p.name !== titleP && !CHIP.has(p.type) && p.type !== 'people').slice(0, 2);
    const people = props.find((p) => p.type === 'people');
    const nodes: TramaNode[] = []; const edges: TramaEdge[] = [];
    pick.forEach((r, i) => {
      const nid = uid();
      const status = groupP ? r.cells[groupP.name] : '';
      const tags = props.filter((p) => p.type === 'multi_select').flatMap((p) => (r.cells[p.name] ? r.cells[p.name].split(', ').slice(0, 2).map((t) => ({ t, c: (NC[colorOf(p.name, t) ?? 'default'] ?? NC.default).c })) : []));
      nodes.push({
        id: nid, type: 'card', position: { x: (me?.position.x ?? 0) + w + 120 + (i % 3) * 300, y: (me?.position.y ?? 0) + Math.floor(i / 3) * 190 }, width: 270, height: 160,
        data: {
          title: r.cells[titleP] || 'Sem título', text: extra.map((p) => (r.cells[p.name] ? `${p.name}: ${r.cells[p.name]}` : '')).filter(Boolean).join('\n'),
          ...(status ? { status, statusColor: (NC[colorOf(groupP!.name, status) ?? 'default'] ?? NC.default).c } : {}),
          ...(tags.length ? { tags } : {}), ...(people && r.cells[people.name] ? { people: r.cells[people.name].split(', ').slice(0, 3) } : {}),
          color: status ? (NC[colorOf(groupP!.name, status) ?? 'default'] ?? NC.default).c : 'cinza', accent: 'lado',
        },
      });
      if (i < 3) edges.push({ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { label: app.toUpperCase(), tag: 'pill', color: 'cinza', dashed: true } as TramaEdge['data'] });
    });
    if (nodes.length) { insert(nodes, edges); notify(`${nodes.length} cards trazidos do ${app}.`); }
  };

  /* ---------- Estados de conexão ---------- */
  const head = (
    <div className="nt-hd">
      <span className={`nt-logo${cu ? ' cu' : ''}${crm ? ' crm' : ''}`}>{crm ? <CrmGlyph /> : cu ? <ClickUpGlyph /> : <NotionGlyph />}</span>
      <span className="ell nt-ht">
        <b className="ell">{nt?.icon ? `${nt.icon} ` : ''}{nt?.title || d.title || (crm ? 'CRM de vendas' : cu ? 'Lista do ClickUp' : 'Base do Notion')}</b>
        <small>{nt ? `${rows.length}${q ? ` de ${nt.rows.length}` : ''} linhas${nt.more ? '+' : ''} · ${can && st?.token ? `atualizado ${hhmm(nt.at)}` : 'cópia guardada no quadro'}` : !can ? 'no app de desktop' : !st ? 'verificando…' : st.token ? `conectado${st.workspace ? ` · ${st.workspace}` : ''}` : 'não conectado'}</small>
      </span>
      {nt?.id && can && st?.token && <button className="nt-ico nodrag" title="Atualizar agora" aria-label="Atualizar" disabled={busy} onClick={() => void load()}><Icon name="reload" size={13} className={busy ? 'spin' : ''} /></button>}
      {nt?.url && <button className="nt-ico nodrag" title={`Abrir no ${app}`} aria-label={`Abrir no ${app}`} onClick={() => openPage(nt.url)}><Icon name="open" size={13} /></button>}
      {nt && can && st?.token && <button className="nt-ico nodrag" title="Trocar de base" aria-label="Trocar de base" onClick={() => { update(id, { nt: undefined }); setDbs(null); }}><Icon name="link" size={13} /></button>}
    </div>
  );

  if (!nt) {
    return (
      <div className="nt-box" onDoubleClick={stop}>
        {head}
        <div className="nt-setup nodrag nowheel">
          {!can ? (
            <p className="nt-p">No app de desktop do trama, conecte {crm ? 'o seu CRM (HubSpot ou Pipedrive)' : cu ? 'uma lista do ClickUp' : 'uma base do Notion'} e {crm ? 'os negócios aparecem aqui como funil' : 'ela aparece aqui como tabela ou quadro'}. Atualiza sozinha.</p>
          ) : !st ? null : crm && !st.token ? (
            <>
              <p className="nt-p">Conecte o <b>HubSpot</b> ou o <b>Pipedrive</b> em <b>Ajustes → Dados conectados</b>. Depois os negócios aparecem aqui como funil, com valor por etapa. O trama só lê: nada é alterado no seu CRM.</p>
              <p className="nt-p">Seu CRM está no <b>Notion</b>? Use o card “Base do Notion”. Usa <b>Salesforce, RD Station</b> ou outro? Exporte o relatório para uma planilha publicada (CSV) e ligue aos gráficos, ou conecte pelo MCP em Ajustes → Conexões.</p>
            </>
          ) : cu && !st.token ? (
            <p className="nt-p">Conecte o ClickUp em <b>Ajustes → Dados conectados</b> (token pessoal pk_…). Depois escolha a lista aqui.</p>
          ) : !st.token ? (
            <>
              <ol className="nt-steps">
                <li><u>1</u><span>Crie uma integração no Notion e copie a chave.<button className="btn sm" onClick={() => void abrirLink('https://www.notion.so/profile/integrations')}><Icon name="open" size={12} />Abrir integrações</button></span></li>
                <li><u>2</u><span>Cole a chave aqui. Ela fica no cofre criptografado do trama e nunca volta para a tela.</span></li>
                <li><u>3</u><span>No Notion, abra a base → ••• → <b>Conexões</b> → escolha a integração.</span></li>
              </ol>
              <form className="nt-key" onSubmit={async (e) => {
                e.preventDefault(); setErr('');
                try { await desktop!.notion.setToken(token, true); setToken(''); setSt(await desktop!.notion.status()); } catch (x) { setErr(clean(x)); }
              }}>
                <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ntn_…" aria-label="Chave da integração do Notion" onKeyDown={stop} autoComplete="off" />
                <button className="btn sm p" type="submit" disabled={!token.trim()}>Conectar</button>
              </form>
            </>
          ) : (
            <>
              <div className="nt-lbl">{crm ? 'Escolha o CRM' : cu ? 'Escolha a lista' : 'Escolha a base'} <button className="nt-ico" title="Procurar de novo" onClick={() => void pickList()}><Icon name="reload" size={12} /></button></div>
              <div className="nt-dbs">
                {(dbs ?? []).map((b, i) => (
                  <motion.button key={b.id} className="nt-db" onClick={() => void load(b.id)} disabled={busy}
                    initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <span className="nt-db-ic">{b.icon ?? (crm ? <CrmGlyph size={14} /> : <NotionGlyph size={14} />)}</span><span className="ell">{b.title}</span><Icon name="chev-r" size={13} />
                  </motion.button>
                ))}
                {dbs && !dbs.length && <p className="nt-p">{cu ? 'Nenhuma lista encontrada neste ClickUp.' : 'Nenhuma base compartilhada com a integração ainda. No Notion: base → ••• → Conexões.'}</p>}
              </div>
              {!cu && !crm && <button className="nt-link" onClick={async () => { await desktop!.notion.setToken(''); setSt(await desktop!.notion.status()); setDbs(null); }}>Desconectar a chave</button>}
            </>
          )}
          {err && <div className="nt-err">{err}</div>}
        </div>
      </div>
    );
  }

  /* ---------- Base carregada ---------- */
  // Funil de vendas: valor em aberto, ganho e conversão (quando a base tem uma coluna de valor).
  const valP = props.find((p) => p.type === 'number' && /valor|value|amount|pre[cç]o|receita|ticket|deal/i.test(p.name)) ?? (crm ? props.find((p) => p.type === 'number') : undefined);
  const sumOf = (rs: NotionRow[]) => (valP ? rs.reduce((a, r) => a + toNum(r.cells[valP.name]), 0) : 0);
  const stageOf = (r: NotionRow) => (groupP ? r.cells[groupP.name] ?? '' : '');
  const wonRows = rows.filter((r) => WON.test(stageOf(r))), lostRows = rows.filter((r) => LOST.test(stageOf(r)));
  const openRows = rows.filter((r) => !WON.test(stageOf(r)) && !LOST.test(stageOf(r)));
  const closed = wonRows.length + lostRows.length;
  const groups = groupP ? [...(groupP.options ?? []).map((o) => o.name), ...(rows.some((r) => !r.cells[groupP.name]) ? [''] : [])] : [];
  return (
    <div className="nt-box" onDoubleClick={stop}>
      {head}
      <div className="nt-bar nodrag">
        <LayoutGroup id={`nt-${id}`}>
          <div className="nt-seg" role="tablist" aria-label="Visualização">
            {(['tabela', 'quadro', 'lista'] as View[]).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} disabled={v === 'quadro' && !groupP}
                onClick={() => update(id, { ntView: v })}>
                {view === v && <motion.i className="nt-seg-bg" layoutId="seg" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }} />}
                <span>{v === 'tabela' ? 'Tabela' : v === 'quadro' ? 'Quadro' : 'Lista'}</span>
              </button>
            ))}
          </div>
        </LayoutGroup>
        {view === 'quadro' && props.filter((p) => GROUPABLE.has(p.type)).length > 1 && (
          <select className="nt-sel" value={groupP?.name} onChange={(e) => update(id, { ntGroup: e.target.value })} aria-label="Agrupar por" onKeyDown={stop}>
            {props.filter((p) => GROUPABLE.has(p.type)).map((p) => <option key={p.name}>{p.name}</option>)}
          </select>
        )}
        <label className="nt-search"><Icon name="search" size={13} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar na base" onKeyDown={stop} /></label>
      </div>
      {valP && groupP && (crm || wonRows.length > 0) && (
        <div className="nt-kpis nodrag">
          <span><small>Em aberto</small><b>{brl(sumOf(openRows))}</b><i>{openRows.length} negócios</i></span>
          <span className="won"><small>Ganho</small><b>{brl(sumOf(wonRows))}</b><i>{wonRows.length} negócios</i></span>
          <span><small>Conversão</small><b>{closed ? `${Math.round((wonRows.length / closed) * 100)}%` : '—'}</b><i>{closed ? `${closed} fechados` : 'sem fechados ainda'}</i></span>
          <span><small>Ticket médio</small><b>{rows.length ? brl(sumOf(rows) / rows.length) : '—'}</b><i>{rows.length} no total</i></span>
        </div>
      )}
      <div className="nt-body nodrag nowheel" style={{ ['--nt-h' as string]: `${h}px` }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} className={`nt-view nt-${view}`}
            initial={reduce ? false : { opacity: 0, y: 6, filter: 'blur(2px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={reduce ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}>
            {view === 'tabela' && (
              <table>
                <thead><tr><th>{titleP}</th>{cols.map((p) => <th key={p.name}>{p.name}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} onClick={() => setOpen(r)} className={open?.id === r.id ? 'on' : ''}>
                      <td><span className="nt-title ell">{r.cells[titleP] || 'Sem título'}</span></td>
                      {cols.map((p) => <td key={p.name}>{cell(r, p)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {view === 'quadro' && groupP && (
              <div className="nt-cols">
                {groups.map((g) => {
                  const inG = rows.filter((r) => (r.cells[groupP.name] ?? '') === g);
                  const c = NC[colorOf(groupP.name, g) ?? 'default'] ?? NC.default;
                  return (
                    <div key={g || '_'} className="nt-col" style={{ ['--nt-c' as string]: c.fg }}>
                      <div className="nt-col-hd"><Chip t={g || 'Sem status'} color={colorOf(groupP.name, g)} /><small>{inG.length}{valP && sumOf(inG) > 0 ? ` · ${brl(sumOf(inG))}` : ''}</small></div>
                      {inG.map((r, i) => (
                        <motion.button key={r.id} className="nt-card" onClick={() => setOpen(r)} layout={!reduce}
                          initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.025 }}>
                          <b>{r.cells[titleP] || 'Sem título'}</b>
                          {valP && r.cells[valP.name] && <span className="nt-card-val">{brl(toNum(r.cells[valP.name]))}</span>}
                          {cols.filter((p) => p.name !== groupP.name && p.name !== valP?.name).slice(0, 2).map((p) => r.cells[p.name] ? <span key={p.name} className="nt-card-f">{cell(r, p)}</span> : null)}
                        </motion.button>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
            {view === 'lista' && (
              <ul className="nt-list">
                {rows.map((r) => (
                  <li key={r.id}><button onClick={() => setOpen(r)}>
                    <span className="nt-title ell">{r.cells[titleP] || 'Sem título'}</span>
                    {groupP && r.cells[groupP.name] && <Chip t={r.cells[groupP.name]} color={colorOf(groupP.name, r.cells[groupP.name])} />}
                    {(() => { const dp = props.find((p) => p.type === 'date'); return dp && r.cells[dp.name] ? <small>{r.cells[dp.name]}</small> : null; })()}
                  </button></li>
                ))}
              </ul>
            )}
            {!rows.length && <p className="nt-p" style={{ padding: 16 }}>{q ? 'Nada encontrado.' : 'Base vazia.'}</p>}
          </motion.div>
        </AnimatePresence>
        <AnimatePresence>
          {open && (
            <motion.aside className="nt-detail" initial={reduce ? false : { x: '100%', opacity: 0.4 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '100%', opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 40 }}>
              <div className="nt-detail-hd"><b>{open.cells[titleP] || 'Sem título'}</b><button className="nt-ico" aria-label="Fechar" onClick={() => setOpen(null)}><Icon name="x" size={13} /></button></div>
              <dl>{props.filter((p) => p.name !== titleP).map((p) => <div key={p.name}><Rotulo como="dt" icone={p.name === valP?.name ? 'coin' : ICONE_TIPO[p.type] ?? 'text'}>{p.name}</Rotulo><dd>{cell(open, p)}</dd></div>)}</dl>
              {cu && can && st?.token && nt.id && groupP && (
                <label className="nt-move">Mudar status
                  <select value={open.cells[groupP.name] ?? ''} onKeyDown={stop} onChange={async (e) => {
                    const v = e.target.value; setErr('');
                    try { await desktop!.dados.clickupStatus(open.id, v); setOpen({ ...open, cells: { ...open.cells, [groupP.name]: v } }); notify(`Status: ${v}`); void load(); } catch (x) { setErr(clean(x)); }
                  }}>{(groupP.options ?? []).map((o) => <option key={o.name}>{o.name}</option>)}</select>
                </label>
              )}
              {open.url && <button className="btn sm" onClick={() => openPage(open.url)}><Icon name="open" size={12} />Abrir no {app}</button>}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
      <div className="nt-foot nodrag">
        <button onClick={csv}><Icon name="copy" size={12} />Copiar como planilha</button>
        <button onClick={toBoard}><Icon name="grid" size={12} />Trazer para o quadro</button>
        {cu && can && st?.token && nt.id && (
          <form className="nt-new" onSubmit={async (e) => {
            e.preventDefault(); const name = newTask.trim(); if (!name) return; setErr('');
            try { await desktop!.dados.clickupCriar(nt.id, name); setNewTask(''); notify('Tarefa criada no ClickUp.'); void load(); } catch (x) { setErr(clean(x)); }
          }}><input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="+ Nova tarefa" aria-label="Nova tarefa no ClickUp" onKeyDown={stop} /></form>
        )}
        {err && <span className="nt-err ell" title={err}>{err}</span>}
      </div>
    </div>
  );
}

/** CRM atualizou: avisa o que mudou (negócio novo, mudança de etapa, negócio ganho). No máximo 3 por vez. */
function crmNews(old: NotionRow[], now: NotionRow[], stageP: string, titleP: string) {
  const before = new Map(old.map((r) => [r.id, r]));
  let n = 0;
  for (const r of now) {
    if (n >= 3) break;
    const o = before.get(r.id); const name = r.cells[titleP] || 'Negócio'; const stage = r.cells[stageP] ?? '';
    if (!o) { useAvisos.getState().push({ svc: 'crm', title: `Novo negócio: ${name}`, body: `${stage || 'Sem etapa'}${r.cells.Valor ? ` · R$ ${r.cells.Valor}` : ''}` }); n++; }
    else if ((o.cells[stageP] ?? '') !== stage) { useAvisos.getState().push({ svc: 'crm', title: name, body: `${o.cells[stageP] || 'Sem etapa'} → ${stage}${r.cells.Valor ? ` · R$ ${r.cells.Valor}` : ''}`, ...(WON.test(stage) ? { tone: 'ok' as const } : LOST.test(stage) ? { tone: 'erro' as const } : {}) }); n++; }
  }
}

/** Base de exemplo (modelos e prévias sem conexão). */
export function sampleNotion(title: string, props: NotionTable['props'], rows: (string[])[]): NotionTable {
  return {
    id: '', title, url: '', props, at: Date.now(),
    rows: rows.map((r, i) => ({ id: `ex-${i}`, url: '', cells: Object.fromEntries(props.map((p, j) => [p.name, r[j] ?? ''])) })),
  };
}
