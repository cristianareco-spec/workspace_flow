/**
 * Automações (n8n) no quadro.
 * - StepBody: um passo da automação (gatilho, mensagem, planilha, condição, IA…). Ligações entre
 *   passos viram as ligações do n8n. Selecionado, mostra "Enviar para o n8n" e "Copiar para o n8n".
 * - N8nBody: o card de um fluxo que já está no n8n: liga/desliga, últimas execuções, executar,
 *   abrir no n8n e trazer os passos para o quadro.
 * Quem executa é o n8n da pessoa (Cloud ou local). O trama guarda só o desenho e a cópia do status.
 */
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useReactFlow } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { desktop, type N8nExecution, type N8nWorkflow, type N8nWorkflowInfo } from '../../platform';
import type { DevData } from '../../data/dev';
import type { TramaEdge, TramaNode } from '../../data/types';
import { boardToN8n, flowOf, isTrigger, metaOf, n8nToBoard, plainExpr, stepSummary, typeLabel, type StepData } from '../../data/n8n';
import { useCanvasActions, useCanvasUI } from './context';
import { lnVar } from './nodes2';
import { abrirLink } from '../../components/NavDentro';
import { EsqueletoLista } from '../../components/agentes/Esqueleto';
import { fraseDoErro } from '../../data/voz';

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
/** Erro na voz do trama (src/data/voz.ts). */
const errMsg = (e: unknown) => fraseDoErro(e);
const ago = (iso: string) => {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? 'agora' : s < 3600 ? `há ${Math.round(s / 60)} min` : s < 86400 ? `há ${Math.round(s / 3600)} h` : new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
};
const dur = (a: string, b: string) => { if (!a || !b) return ''; const ms = new Date(b).getTime() - new Date(a).getTime(); return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`; };
const ST: Record<string, { t: string; tone: string }> = { success: { t: 'Deu certo', tone: 'ok' }, error: { t: 'Falhou', tone: 'erro' }, crashed: { t: 'Falhou', tone: 'erro' }, running: { t: 'Rodando', tone: 'run' }, waiting: { t: 'Esperando', tone: 'run' }, canceled: { t: 'Cancelada', tone: 'off' }, new: { t: 'Na fila', tone: 'run' } };

/** Marca do n8n (desenho próprio, simples). */
export function N8nGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="4.5" cy="12" r="2.2" /><circle cx="12" cy="7" r="2.2" /><circle cx="12" cy="17" r="2.2" /><circle cx="19.5" cy="12" r="2.2" />
      <path d="M6.6 11 10 8M6.6 13 10 16M14.2 7.6l3.3 3M14.2 16.4l3.3-3" />
    </svg>
  );
}

/* ---------- enviar o fluxo do quadro ---------- */

/** Junta os passos ligados a este, monta o fluxo do n8n e envia (ou copia, sem conexão). */
export async function sendFlow(rf: ReturnType<typeof useReactFlow>, fromId: string, opts: { copyOnly?: boolean; insert: (n: TramaNode[], e?: TramaEdge[]) => void }) {
  const nodes = rf.getNodes() as TramaNode[];
  const { steps, edges } = flowOf(fromId, nodes, rf.getEdges() as TramaEdge[]);
  if (!steps.length) return;
  const trig = steps.find((n) => isTrigger((n.data as DevData).step?.type ?? '')) ?? steps[0];
  const td = trig.data as DevData;
  const name = td.wfName || `${td.title} (trama)`;
  const wf = boardToN8n(name, steps, edges);
  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(wf, null, 2));
    notify(`Automação copiada (${steps.length} passos). No n8n, abra um fluxo e aperte Ctrl+V.`);
  };
  if (opts.copyOnly || !desktop?.n8n) { await copy(); return; }
  const st = await desktop.n8n.status().catch(() => null);
  if (!st?.connected) { await copy(); notify('n8n não conectado: copiei a automação. Conecte em Ajustes → Automações (n8n) para enviar direto.'); return; }
  try {
    const r = await desktop.n8n.save(wf, td.wfId);
    rf.setNodes((ns) => ns.map((n) => (n.id === trig.id ? { ...n, data: { ...n.data, wfId: r.id, wfUrl: r.url, wfName: name, sent: Date.now() } } : n)));
    // Um card do fluxo ao lado do gatilho, para ligar, acompanhar e executar.
    const card = nodes.find((n) => n.type === 'dev' && (n.data as DevData).kind === 'n8n' && (n.data as DevData).wfId === r.id);
    if (!card) {
      const cid = uid();
      opts.insert([{ id: cid, type: 'dev', position: { x: trig.position.x - 40, y: trig.position.y - 440 }, width: 400, height: 380, data: { kind: 'n8n', title: name, wfId: r.id, wfUrl: r.url, wfActive: r.active } as DevData } as TramaNode],
        [{ id: uid(), source: cid, sourceHandle: 'b', target: trig.id, targetHandle: 't', type: 'flow', data: { label: 'N8N', tag: 'pill', color: 'rosa', dashed: true } } as TramaEdge]);
    }
    notify(td.wfId ? 'Automação atualizada no n8n.' : 'Automação criada no n8n. Ligue-a no card quando estiver pronta.');
  } catch (e) {
    await copy().catch(() => undefined);
    notify(`${errMsg(e)} Copiei a automação para colar no n8n.`);
  }
}

/* ---------- campos fáceis de cada passo ---------- */
type Field = { k: string; label: string; area?: boolean; opts?: string[]; num?: boolean; path?: string[] };
const FIELDS: Record<string, Field[]> = {
  'n8n-nodes-base.webhook': [{ k: 'httpMethod', label: 'Método', opts: ['GET', 'POST', 'PUT', 'DELETE'] }, { k: 'path', label: 'Caminho (endereço do fluxo)' }],
  'n8n-nodes-base.formTrigger': [{ k: 'formTitle', label: 'Título do formulário' }, { k: 'formDescription', label: 'Descrição' }],
  'n8n-nodes-base.httpRequest': [{ k: 'method', label: 'Método', opts: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }, { k: 'url', label: 'Endereço (URL)' }],
  'n8n-nodes-base.telegram': [{ k: 'chatId', label: 'Chat ID' }, { k: 'text', label: 'Mensagem', area: true }],
  'n8n-nodes-base.slack': [{ k: 'text', label: 'Mensagem', area: true }],
  'n8n-nodes-base.discord': [{ k: 'content', label: 'Mensagem', area: true }],
  'n8n-nodes-base.whatsApp': [{ k: 'recipientPhoneNumber', label: 'Telefone (com DDI)' }, { k: 'textBody', label: 'Mensagem', area: true }],
  'n8n-nodes-base.gmail': [{ k: 'sendTo', label: 'Para' }, { k: 'subject', label: 'Assunto' }, { k: 'message', label: 'Mensagem', area: true }],
  'n8n-nodes-base.emailSend': [{ k: 'toEmail', label: 'Para' }, { k: 'subject', label: 'Assunto' }, { k: 'text', label: 'Mensagem', area: true }],
  'n8n-nodes-base.wait': [{ k: 'amount', label: 'Quanto', num: true }, { k: 'unit', label: 'Unidade', opts: ['seconds', 'minutes', 'hours', 'days'] }],
  'n8n-nodes-base.code': [{ k: 'jsCode', label: 'Código', area: true }],
  '@n8n/n8n-nodes-langchain.agent': [{ k: 'text', label: 'O que o agente recebe (ex.: {{ $json.mensagem }})' }, { k: 'systemMessage', label: 'Instruções do agente', area: true, path: ['options'] }],
};
const UNIT: Record<string, string> = { seconds: 'segundos', minutes: 'minutos', hours: 'horas', days: 'dias' };

function StepEditor({ d, onDone }: { d: DevData; onDone: (p: Partial<DevData> | null) => void }) {
  const st = d.step!;
  const fields = FIELDS[st.type] ?? [];
  const get = (f: Field) => { const o = (f.path ?? []).reduce<Record<string, unknown>>((a, k) => (a?.[k] as Record<string, unknown>) ?? {}, st.params); return o?.[f.k] == null ? '' : plainExpr(String(o[f.k])); };
  const [title, setTitle] = useState(d.title);
  const [note, setNote] = useState(d.sub ?? '');
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.k, get(f)])));
  const [hours, setHours] = useState(() => { const it = ((st.params.rule as { interval?: Record<string, unknown>[] })?.interval ?? [])[0] ?? {}; return { field: String(it.field ?? 'hours'), n: String(it.hoursInterval ?? it.minutesInterval ?? it.triggerAtHour ?? 1) }; });
  const [json, setJson] = useState(() => JSON.stringify(st.params, null, 2));
  const [adv, setAdv] = useState(false);
  const [bad, setBad] = useState(false);
  const save = () => {
    let params: Record<string, unknown>;
    try { params = adv ? JSON.parse(json) : structuredClone(st.params); } catch { setBad(true); return; }
    if (!adv) {
      for (const f of fields) {
        const v = vals[f.k] ?? '';
        let o = params as Record<string, unknown>;
        for (const k of f.path ?? []) o = (o[k] ??= {}) as Record<string, unknown>;
        if (v === '') delete o[f.k]; else o[f.k] = f.num ? Number(v) || 0 : v;
      }
      if (st.type === 'n8n-nodes-base.scheduleTrigger') {
        const n = Math.max(0, Number(hours.n) || 0);
        params.rule = { interval: [hours.field === 'minutes' ? { field: 'minutes', minutesInterval: n || 5 } : hours.field === 'days' ? { field: 'days', triggerAtHour: Math.min(23, n) } : { field: 'hours', hoursInterval: n || 1 }] };
      }
    }
    onDone({ title: title.trim() || d.title, sub: note.trim() || undefined, step: { ...st, params } });
  };
  const key = (e: React.KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') onDone(null); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); };
  return (
    <div className="au-edit nodrag nowheel" onKeyDown={key} onDoubleClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <label>Nome do passo<input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></label>
      {!adv && st.type === 'n8n-nodes-base.scheduleTrigger' && (
        <div className="row" style={{ gap: 6 }}>
          <select value={hours.field} onChange={(e) => setHours((h) => ({ ...h, field: e.target.value }))} aria-label="Frequência"><option value="minutes">A cada N minutos</option><option value="hours">A cada N horas</option><option value="days">Todo dia, na hora</option></select>
          <input value={hours.n} onChange={(e) => setHours((h) => ({ ...h, n: e.target.value }))} aria-label="Número" style={{ width: 64 }} />
        </div>
      )}
      {!adv && fields.map((f) => (
        <label key={f.k}>{f.label}
          {f.opts ? <select value={vals[f.k] ?? ''} onChange={(e) => setVals((v) => ({ ...v, [f.k]: e.target.value }))}>{f.opts.map((o) => <option key={o} value={o}>{UNIT[o] ?? o}</option>)}</select>
            : f.area ? <textarea rows={f.k === 'jsCode' ? 6 : 3} value={vals[f.k] ?? ''} onChange={(e) => setVals((v) => ({ ...v, [f.k]: e.target.value }))} className={f.k === 'jsCode' ? 'mono' : ''} />
              : <input value={vals[f.k] ?? ''} onChange={(e) => setVals((v) => ({ ...v, [f.k]: e.target.value }))} />}
        </label>
      ))}
      {adv && <label>Parâmetros do n8n (JSON)<textarea className={`mono${bad ? ' bad' : ''}`} rows={8} value={json} onChange={(e) => { setJson(e.target.value); setBad(false); }} /></label>}
      <label>Nota (aparece no card e no n8n)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="O que este passo faz" /></label>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="btn g sm" onClick={() => { if (!adv) setJson(JSON.stringify(st.params, null, 2)); setAdv(!adv); }}>{adv ? 'Campos simples' : 'Avançado (JSON)'}</button>
        <button className="btn sm" onClick={save}>Pronto</button>
      </div>
      <small className="t3">Senhas e chaves dos serviços ficam no n8n (Credenciais), nunca no trama.</small>
    </div>
  );
}

/** Um passo da automação no quadro. */
export function StepBody({ id, d, selected }: { id: string; d: DevData; selected: boolean }) {
  const { update, insert } = useCanvasActions();
  const rf = useReactFlow();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const reduce = useReducedMotion();
  const st = d.step;
  const type = st?.type ?? '';
  const m = metaOf(type);
  const trig = isTrigger(type);
  const sum = stepSummary(st);
  const color = lnVar(d.color ?? m.color);
  const [busy, setBusy] = useState(false);
  const send = async (copyOnly?: boolean) => { setBusy(true); try { await sendFlow(rf, id, { copyOnly, insert }); } finally { setBusy(false); } };
  return (
    <div className={`au-step${trig ? ' trig' : ''}${st?.disabled ? ' off' : ''}`} style={{ ['--au' as string]: color }} onDoubleClick={(e) => { e.stopPropagation(); if (!d.locked) setEditing(id); }}>
      <span className="au-ic">{m.glyph}</span>
      <span className="au-txt">
        <span className="au-k">{trig ? 'GATILHO · ' : m.ai ? 'IA · ' : ''}{typeLabel(type)}</span>
        <b className="ell">{d.title}</b>
        {(sum || d.sub) && <small className="ell">{d.sub || sum}</small>}
      </span>
      {d.wfId && <span className="au-sent" title="Já está no n8n"><N8nGlyph size={12} /></span>}
      <AnimatePresence>
        {selected && !editing && (
          <motion.div className="au-bar nodrag" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.14 }}
            onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
            <button className="au-go" disabled={busy} onClick={() => void send()}><N8nGlyph size={13} />{d.wfId ? 'Atualizar no n8n' : 'Enviar para o n8n'}</button>
            <button disabled={busy} title="Copiar a automação inteira para colar no editor do n8n (Ctrl+V)" onClick={() => void send(true)}><Icon name="copy" size={13} />Copiar</button>
            <button title="Editar o passo" onClick={() => setEditing(id)}><Icon name="pen" size={13} />Editar</button>
          </motion.div>
        )}
      </AnimatePresence>
      {editing && st && (
        <div className="au-pop">
          <StepEditor d={d} onDone={(p) => { if (p) update(id, p); setEditing(null); }} />
        </div>
      )}
    </div>
  );
}

/* ---------- Card do fluxo no n8n ---------- */
export function N8nBody({ id, d, w }: { id: string; d: DevData; w: number }) {
  const { insert } = useCanvasActions();
  const rf = useReactFlow();
  const reduce = useReducedMotion();
  const quiet = (patch: Partial<DevData>) => rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
  const [st, setSt] = useState<{ connected: boolean; url: string; error?: string } | null>(null);
  const [list, setList] = useState<N8nWorkflowInfo[] | null>(null);
  const [wf, setWf] = useState<(N8nWorkflow & { url: string }) | null>(null);
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const can = !!desktop?.n8n;
  const refreshStatus = () => { if (can) void desktop!.n8n.status().then((x) => { setSt(x); setUrl((u) => u || x.url); }).catch(() => setSt({ connected: false, url: '' })); };
  useEffect(refreshStatus, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Escolher fluxo: lista os fluxos do n8n.
  useEffect(() => { if (st?.connected && !d.wfId) void desktop!.n8n.workflows().then(setList).catch((e) => setErr(errMsg(e))); }, [st?.connected, d.wfId]);
  // Fluxo escolhido: lê os passos e as execuções (e de novo a cada minuto).
  useEffect(() => {
    if (!st?.connected || !d.wfId) return;
    let alive = true;
    const load = async () => {
      try {
        const [w, ex] = await Promise.all([desktop!.n8n.workflow(d.wfId!), desktop!.n8n.executions(d.wfId!, 8)]);
        if (!alive) return;
        setWf(w); setErr('');
        quiet({ title: w.name, wfName: w.name, wfActive: w.active, wfUrl: w.url, execs: ex });
      } catch (e) { if (alive) setErr(errMsg(e)); }
    };
    void load();
    const t = window.setInterval(() => void load(), 60_000);
    return () => { alive = false; window.clearInterval(t); };
  }, [st?.connected, d.wfId]); // eslint-disable-line react-hooks/exhaustive-deps

  const connect = async () => {
    setBusy('conectar'); setErr('');
    try { await desktop!.n8n.setKey(url, key); setKey(''); const s = await desktop!.n8n.status(); setSt(s); if (!s.connected) setErr(s.error ?? 'Não conectou.'); } catch (e) { setErr(errMsg(e)); } finally { setBusy(''); }
  };
  const toggle = async () => {
    if (!d.wfId) return;
    setBusy('ligar'); setErr('');
    try { const on = await desktop!.n8n.activate(d.wfId, !d.wfActive); quiet({ wfActive: on }); notify(on ? 'Automação ligada: agora ela roda sozinha.' : 'Automação desligada.'); } catch (e) { setErr(errMsg(e)); } finally { setBusy(''); }
  };
  const path = useMemo(() => {
    const n = wf?.nodes.find((x) => x.type === 'n8n-nodes-base.webhook');
    return n ? String(n.parameters?.path ?? n.webhookId ?? '') : '';
  }, [wf]);
  const run = async () => {
    setBusy('executar'); setErr('');
    try { const r = await desktop!.n8n.run(path, { origem: 'trama', quando: new Date().toISOString() }, !d.wfActive); notify(`Executado (${r.status}). ${r.body ? r.body.slice(0, 80) : ''}`); window.setTimeout(() => void desktop!.n8n.executions(d.wfId!, 8).then((ex) => quiet({ execs: ex })), 1500); } catch (e) { setErr(errMsg(e)); } finally { setBusy(''); }
  };
  const bring = () => {
    if (!wf) return;
    const me = rf.getNode(id);
    const at = { x: (me?.position.x ?? 0) + w + 120, y: me?.position.y ?? 0 };
    const r = n8nToBoard(wf, at);
    if (!r.nodes.length) return;
    const trig = r.nodes.find((n) => n.id === r.trigger);
    if (trig) Object.assign(trig.data, { wfId: d.wfId, wfUrl: d.wfUrl, wfName: wf.name });
    insert(r.nodes, [...r.edges, ...(r.trigger ? [{ id: uid(), source: id, sourceHandle: 'r', target: r.trigger, targetHandle: 'l', type: 'flow', data: { label: 'N8N', tag: 'pill', color: 'rosa', dashed: true } } as TramaEdge] : [])]);
    notify(`${r.nodes.length} passos no quadro. Edite e clique em Atualizar no n8n.`);
  };
  const open = (u?: string) => { if (!u) return; if (desktop) void abrirLink(u); else window.open(u, '_blank', 'noopener'); };

  const head = (
    <div className="au-hd">
      <span className="au-logo"><N8nGlyph size={16} /></span>
      <span className="ell"><b>{d.wfId ? d.wfName || d.title : 'Automação n8n'}</b><small>{!can ? 'no app de desktop' : !st ? 'verificando…' : st.connected ? st.url.replace(/^https?:\/\//, '') : 'não conectado'}</small></span>
      {d.wfId && st?.connected && (
        <button className={`au-sw nodrag${d.wfActive ? ' on' : ''}`} role="switch" aria-checked={!!d.wfActive} aria-label="Ligar automação" title={d.wfActive ? 'Ligada: roda sozinha' : 'Desligada'} disabled={!!busy} onClick={() => void toggle()}><i /></button>
      )}
    </div>
  );

  let body;
  if (!can) {
    body = (
      <div className="au-setup">
        <p>As automações rodam no <b>n8n</b> (Cloud ou no seu computador). No app de desktop do trama você conecta, liga, executa e acompanha daqui.</p>
        <p className="t3">Aqui no navegador: desenhe os passos e use <b>Copiar</b> para colar no editor do n8n.</p>
      </div>
    );
  } else if (!st?.connected) {
    body = (
      <div className="au-setup nodrag nowheel" onPointerDown={(e) => e.stopPropagation()}>
        <ol>
          <li><u>1</u><span>Tenha um n8n: o <b>n8n Cloud</b> ou no seu computador.
            <span className="row" style={{ gap: 6, marginTop: 5 }}>
              <button className="btn sm" onClick={() => open('https://app.n8n.cloud/register')}><Icon name="open" size={12} />n8n Cloud</button>
              <button className="btn sm" onClick={() => { const me = rf.getNode(id); insert([{ id: uid(), type: 'dev', position: { x: (me?.position.x ?? 0) + w + 60, y: me?.position.y ?? 0 }, width: 560, height: 360, data: { kind: 'terminal', title: 'n8n neste computador', preset: 'n8n' } as DevData } as TramaNode]); setUrl('http://localhost:5678'); }}>▶ Rodar no computador</button>
            </span>
          </span></li>
          <li><u>2</u><span>No n8n: <b>Settings → n8n API → Create API key</b>. Copie a chave.</span></li>
          <li><u>3</u><span>Cole aqui. A chave fica no cofre do trama.
            <input className="sp-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://suaempresa.app.n8n.cloud" aria-label="Endereço do n8n" onKeyDown={(e) => e.stopPropagation()} />
            <input className="sp-input" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Chave da API do n8n" aria-label="Chave da API do n8n" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') void connect(); }} />
            <button className="btn sm" disabled={!url || busy === 'conectar'} onClick={() => void connect()}>{busy === 'conectar' ? 'Conectando…' : 'Conectar'}</button>
          </span></li>
        </ol>
      </div>
    );
  } else if (!d.wfId) {
    const shown = (list ?? []).filter((x) => !q || x.name.toLowerCase().includes(q.toLowerCase()));
    body = (
      <div className="au-pick nodrag nowheel" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
        <input className="sp-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar automação" aria-label="Buscar automação" onKeyDown={(e) => e.stopPropagation()} />
        <div className="au-list">
          {!list && <EsqueletoLista n={4} compacto rotulo="Lendo as automações" />}
          {list && !shown.length && <span className="t3">Nenhuma automação. Desenhe os passos no quadro e clique em Enviar para o n8n.</span>}
          {shown.map((x) => (
            <button key={x.id} className="au-row" onClick={() => quiet({ wfId: x.id, wfName: x.name, title: x.name, wfActive: x.active })}>
              <i className={x.active ? 'on' : ''} /><span className="ell"><b>{x.name}</b><small>{x.nodes} passos · {ago(x.updatedAt)}</small></span>
              <span className="au-types">{x.types.slice(0, 5).map((t) => <span key={t} title={typeLabel(t)}>{metaOf(t).glyph}</span>)}</span>
            </button>
          ))}
        </div>
      </div>
    );
  } else {
    const ex = d.execs ?? [];
    const ok = ex.filter((x) => x.status === 'success').length;
    body = (
      <div className="au-wf nodrag nowheel" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
        <div className="au-strip">
          {(wf?.nodes ?? []).filter((n) => n.type !== 'n8n-nodes-base.stickyNote').slice(0, 9).map((n, i) => (
            <span key={n.name} className="au-chip" title={`${n.name} · ${typeLabel(n.type)}`} style={{ ['--au' as string]: lnVar(metaOf(n.type).color) }}>
              {i > 0 && <em />}<span>{metaOf(n.type).glyph}</span>
            </span>
          ))}
        </div>
        <div className="au-kpi">
          <span><b>{d.wfActive ? 'Ligada' : 'Desligada'}</b><small>{d.wfActive ? 'roda sozinha' : 'só no teste'}</small></span>
          <span><b>{ex.length ? `${ok}/${ex.length}` : '—'}</b><small>deram certo</small></span>
          <span><b>{ex[0] ? ago(ex[0].startedAt) : '—'}</b><small>última vez</small></span>
        </div>
        <div className="au-ex">
          <AnimatePresence initial={false}>
            {ex.map((x: N8nExecution) => {
              const s = ST[x.status] ?? { t: x.status, tone: 'off' };
              return (
                <motion.button key={x.id} layout={!reduce} initial={reduce ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className={`au-exr ${s.tone}`} onClick={() => open(`${st.url}/workflow/${d.wfId}/executions/${x.id}`)} title="Ver a execução no n8n">
                  <i /><span>{s.t}</span><small>{x.mode === 'webhook' ? 'webhook' : x.mode === 'trigger' ? 'gatilho' : x.mode === 'manual' ? 'manual' : x.mode}</small><small>{dur(x.startedAt, x.stoppedAt)}</small><small>{ago(x.startedAt)}</small>
                </motion.button>
              );
            })}
          </AnimatePresence>
          {!ex.length && <span className="t3" style={{ fontSize: 11.5 }}>Ainda não rodou.</span>}
        </div>
        <div className="au-acts">
          {path && <button className="btn sm" disabled={!!busy} onClick={() => void run()} title={d.wfActive ? 'Chama o webhook do fluxo' : 'Com o fluxo desligado, use Test workflow no n8n antes'}>▶ Executar</button>}
          <button className="btn sm" disabled={!wf} onClick={bring}><Icon name="frame" size={12} />Trazer passos</button>
          <button className="btn g sm" onClick={() => open(d.wfUrl)}><Icon name="open" size={12} />Abrir no n8n</button>
          <button className="btn g sm" title="Escolher outra automação" onClick={() => { quiet({ wfId: undefined, execs: undefined }); setWf(null); }}>Trocar</button>
        </div>
      </div>
    );
  }
  return (
    <div className="au-box">
      {head}
      {body}
      {err && <div className="au-err">{err}</div>}
    </div>
  );
}

export type { StepData };
