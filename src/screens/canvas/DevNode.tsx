/**
 * Elementos de desenvolvimento (0.13): Tela (wireframe), Agente IA (roda no Claude/Codex/Gemini da pessoa)
 * e Dado (nó de linhagem com origem, status, dono e prévia).
 */
import { QaBody, RaioXBody } from './AgentCards';
import { NotionBody } from './NotionCard';
import { N8nBody, StepBody } from './AutomacaoCard';
import { memo, useEffect, useRef, useState } from 'react';
import { Handle, Position, useReactFlow, NodeResizeControl } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { desktop } from '../../platform';
import { DEFAULT_BLOCKS, DEVICE_SIZE, DEV_SIZE, SOURCE_META, TOOL_META, parseBlocks, type Block, type Device, type DevData } from '../../data/dev';
import { useCanvasActions, useCanvasUI } from './context';
import { Ports, Resizer, useBorn, type P } from './nodes';
import { lnVar, sparkPath } from './nodes2';
import { LogoDoPrograma } from '../../components/AgenteIcone';
import { ArquivosBody, CodigoBody, SessoesBody } from './CodeCards';
import { AgentesBody } from './AgentesCard';
import { FrotaBody } from './FrotaCard';
import { AmbientesBody, BancoBody } from './CloudCards';
import { AoVivoBody, GithubBody, PrBody, TerminalBody } from './DevLive';
import type { TramaEdge } from '../../data/types';

const toneOf = (s?: string) => (!s ? 'neutral' : /ok|ativo|online|saud|pronto|up|normal|feito|conclu/i.test(s) ? 'ok' : /alert|erro|crit|down|falh|off|bloq/i.test(s) ? 'crit' : /warn|aviso|aten|lento|degrad|rodando|andamento/i.test(s) ? 'warn' : 'neutral');

/* ---------------- Tela ---------------- */
function Wire({ b, desk }: { b: Block; desk: boolean }) {
  switch (b.k) {
    case 'barra': return <div className="dw-bar"><i className="dw-ic" /><b className="ell">{b.t || 'Título'}</b><i className="dw-ic r" /></div>;
    case 'busca': return <div className="dw-search"><Icon name="search" size={11} /><span className="ell">{b.t || 'Buscar'}</span></div>;
    case 'abas': return <div className="dw-tabs">{b.items.map((x, i) => <span key={i} className={i === 0 ? 'on' : ''}>{x}</span>)}</div>;
    case 'titulo': return <div className="dw-h">{b.t || 'Título'}</div>;
    case 'texto': return <div className="dw-p">{b.t ? <span>{b.t}</span> : <><i /><i /><i className="s" /></>}</div>;
    case 'imagem': return <div className="dw-img"><svg viewBox="0 0 24 24" aria-hidden><path d="m3 17 5-5 4 4 3-3 6 6" /><circle cx="16" cy="8" r="2" /></svg>{b.t && <span>{b.t}</span>}</div>;
    case 'lista': return <div className="dw-list">{b.t && <small>{b.t}</small>}{Array.from({ length: b.n }, (_, i) => <div key={i}><u /><span><i /><i className="s" /></span></div>)}</div>;
    case 'cartoes': return <div className="dw-cards" style={{ gridTemplateColumns: `repeat(${Math.min(b.n, desk ? 4 : 2)}, 1fr)` }}>{Array.from({ length: b.n }, (_, i) => <div key={i}><u /><i /><i className="s" /></div>)}</div>;
    case 'tabela': return <div className="dw-table">{Array.from({ length: b.n + 1 }, (_, i) => <div key={i} className={i === 0 ? 'hd' : ''}><i /><i /><i /></div>)}</div>;
    case 'campo': return <div className="dw-field"><small>{b.t || 'Campo'}</small><div /></div>;
    case 'botao': return <div className="dw-btn">{b.t || 'Continuar'}</div>;
    case 'grafico': return <div className="dw-chart">{[40, 62, 48, 80, 66, 92, 74].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>;
    case 'avatar': return <div className="dw-avatar"><u /><span><b className="ell">{b.t || 'Nome'}</b><i /></span></div>;
    case 'player': return <div className="dw-player"><div className="art" /><b className="ell">{b.t || 'Tocando agora'}</b><div className="prog"><i /></div><div className="ctl"><span>⏮</span><span className="pl">▶</span><span>⏭</span></div></div>;
    case 'menu': return <div className="dw-nav">{b.items.map((x, i) => <span key={i} className={i === 0 ? 'on' : ''}><u />{x}</span>)}</div>;
    case 'lateral': return null;
  }
}
function TelaBody({ d }: { d: DevData }) {
  const device: Device = d.device ?? 'celular';
  const blocks = parseBlocks(d.blocks ?? DEFAULT_BLOCKS[device]);
  const side = blocks.find((b) => b.k === 'lateral') as Extract<Block, { k: 'lateral' }> | undefined;
  const nav = blocks.filter((b) => b.k === 'menu');
  const main = blocks.filter((b) => b.k !== 'menu' && b.k !== 'lateral');
  const desk = device === 'computador';
  return (
    <div className={`dw-screen ${device}`}>
      {desk && <div className="dw-chrome"><i /><i /><i /><span className="ell">{d.route || '/'}</span></div>}
      {device === 'celular' && <div className="dw-status"><b>9:41</b><span>▂▄▆ ◔</span></div>}
      <div className="dw-main">
        {side && <aside className="dw-side">{side.items.map((x, i) => <span key={i} className={i === 0 ? 'on' : ''}><u />{x}</span>)}</aside>}
        <div className="dw-col">{main.map((b, i) => <Wire key={i} b={b} desk={desk} />)}</div>
      </div>
      {nav.map((b, i) => <Wire key={`n${i}`} b={b} desk={desk} />)}
    </div>
  );
}

/* ---------------- Agente ---------------- */
function AgenteBody({ id, d }: { id: string; d: DevData }) {
  const { update } = useCanvasActions();
  const meta = TOOL_META[d.tool ?? 'claude'];
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState('');
  const runId = useRef('');
  useEffect(() => desktop?.agents.onDelta((rid, delta) => { if (rid === runId.current) setLive((s) => s + delta); }), []);
  const run = async () => {
    if (!meta.run) return;
    if (!desktop) { update(id, { status: 'Só no app de desktop', out: 'Rodar agentes usa o Claude Code, o Codex ou o Gemini CLI instalados no computador. Abra o trama para desktop.' }); return; }
    runId.current = `ag-${Date.now().toString(36)}`;
    setBusy(true); setLive(''); update(id, { status: 'Rodando' });
    try {
      const r = await desktop.agents.run({ id: runId.current, agent: meta.run, prompt: `${d.title}\n\nEntradas: ${(d.inputs ?? []).join(', ') || '—'}\nSaídas esperadas: ${(d.outputs ?? []).join(', ') || '—'}\n\n${d.prompt ?? ''}` });
      update(id, { status: 'Concluído', out: r.text });
    } catch (e) {
      update(id, { status: 'Erro', out: e instanceof Error ? e.message : String(e) });
    } finally { setBusy(false); setLive(''); }
  };
  const ins = d.inputs ?? [], outs = d.outputs ?? [];
  const out = busy ? live : d.out;
  return (
    <>
      <div className="dv-prompt"><small>Prompt</small><p>{d.prompt || <span className="t3">Duplo clique para escrever o que este passo faz</span>}</p></div>
      <div className="dv-ports">
        <div>{ins.map((x, i) => <span key={i} className="dv-port in"><Handle id={`in${i}`} type="target" position={Position.Left} className="row-h" />{x}</span>)}</div>
        <div>{outs.map((x, i) => <span key={i} className="dv-port out">{x}<Handle id={`out${i}`} type="source" position={Position.Right} className="row-h" /></span>)}</div>
      </div>
      {out && <div className="dv-out nowheel">{out}</div>}
      <div className="dv-foot">
        {d.status && <span className={`dv-st ${toneOf(d.status)}`}><i />{d.status}</span>}
        <span style={{ flex: 1 }} />
        {meta.run
          ? <button className="dv-btn nodrag" disabled={busy} onClick={(e) => { e.stopPropagation(); void run(); }} onDoubleClick={(e) => e.stopPropagation()}>{busy ? <><Icon name="reload" size={12} />Rodando…</> : <><Icon name="play" size={12} />Rodar com {meta.label}</>}</button>
          : <span className="dv-chip">{d.tool === 'mcp' ? 'Conectar MCP em Ajustes → Conexões' : meta.label}</span>}
      </div>
    </>
  );
}

/* ---------------- Dado (linhagem) ---------------- */
function DadoBody({ d, w }: { d: DevData; w: number }) {
  const vals = d.values ?? [];
  const cw = Math.max(40, w - 28);
  const color = lnVar(d.color ?? SOURCE_META[d.source ?? 'arquivo'].c);
  return (
    <>
      <div className="dv-meta">
        {d.owner && <span><Icon name="users" size={11} />{d.owner}</span>}
        {d.updated && <span><Icon name="clock" size={11} />{d.updated}</span>}
        {d.size && <span>▤ {d.size}</span>}
        {d.rows && <span>≡ {d.rows} linhas</span>}
      </div>
      {d.fields && d.fields.length > 0 && <div className="dv-fields">{d.fields.slice(0, 6).map((f, i) => <code key={i}>{f}</code>)}</div>}
      {vals.length > 1 && (
        <svg className="dv-spark" width="100%" height={40} viewBox={`0 0 ${cw} 40`} preserveAspectRatio="none" aria-hidden>
          <path d={`${sparkPath(vals, cw, 40)} L${cw - 2} 40 L2 40Z`} style={{ fill: color, opacity: 0.14 }} />
          <path d={sparkPath(vals, cw, 40)} style={{ stroke: color, fill: 'none', strokeWidth: 1.6 }} />
        </svg>
      )}
    </>
  );
}

/* ---------------- edição ---------------- */
function Editor({ id, d, done }: { id: string; d: DevData; done: () => void }) {
  const { update } = useCanvasActions();
  const [title, setTitle] = useState(d.title);
  const [a, setA] = useState(d.kind === 'tela' ? (d.blocks ?? []).join('\n') : d.kind === 'agente' ? d.prompt ?? '' : (d.fields ?? []).join('\n'));
  const [b, setB] = useState(d.kind === 'agente' ? (d.inputs ?? []).join('\n') : d.kind === 'tela' ? d.route ?? '' : d.owner ?? '');
  const [c, setC] = useState(d.kind === 'agente' ? (d.outputs ?? []).join('\n') : d.kind === 'tela' ? d.file ?? '' : d.status ?? '');
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const save = () => {
    const patch: Partial<DevData> = { title: title.trim() || d.title };
    if (d.kind === 'tela') Object.assign(patch, { blocks: lines(a), route: b.trim() || undefined, file: c.trim() || undefined });
    else if (d.kind === 'agente') Object.assign(patch, { prompt: a.trim(), inputs: lines(b), outputs: lines(c) });
    else Object.assign(patch, { fields: lines(a), owner: b.trim() || undefined, status: c.trim() || undefined });
    update(id, patch); done();
  };
  const key = (e: React.KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') done(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); };
  const L = d.kind === 'tela' ? ['Blocos (um por linha)', 'Rota ou endereço', 'Arquivo no projeto'] : d.kind === 'agente' ? ['Prompt', 'Entradas (uma por linha)', 'Saídas (uma por linha)'] : ['Campos (um por linha)', 'Dono', 'Status'];
  return (
    <div className="dv-edit nodrag nowheel" onDoubleClick={(e) => e.stopPropagation()}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={key} aria-label="Título" autoFocus />
      <label>{L[0]}<textarea rows={d.kind === 'tela' ? 7 : 4} value={a} onChange={(e) => setA(e.target.value)} onKeyDown={key}
        placeholder={d.kind === 'tela' ? 'barra: Início\nbusca: Buscar\nabas: Hoje | Semana\nimagem\ncartoes: 4\nlista: 3 Pedidos\ncampo: E-mail\nbotao: Entrar\ngrafico\nplayer: Música\nmenu: Início | Busca | Perfil' : ''} /></label>
      <label>{L[1]}{d.kind === 'agente' ? <textarea rows={2} value={b} onChange={(e) => setB(e.target.value)} onKeyDown={key} /> : <input value={b} onChange={(e) => setB(e.target.value)} onKeyDown={key} />}</label>
      <label>{L[2]}{d.kind === 'agente' ? <textarea rows={2} value={c} onChange={(e) => setC(e.target.value)} onKeyDown={key} /> : <input value={c} onChange={(e) => setC(e.target.value)} onKeyDown={key} />}</label>
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="t3" style={{ fontSize: 11 }}>Ctrl+Enter salva · Esc cancela</span><button className="btn sm" onClick={save}>Pronto</button></div>
    </div>
  );
}

export const DevNode = memo(function DevNode({ id, data, selected, width, height }: P<DevData>) {
  const born = useBorn(id);
  const { update, checkpoint, insert } = useCanvasActions();
  const rf = useReactFlow();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const d = data;
  const setDevice = (v: Device) => {
    checkpoint();
    const sz = DEVICE_SIZE[v];
    rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, width: sz.w, height: sz.h, data: { ...n.data, device: v, ...(!d.blocks?.length ? { blocks: DEFAULT_BLOCKS[v] } : {}) } } : n)));
  };
  const k = d.kind ?? 'tela';
  const def = k === 'tela' ? DEVICE_SIZE[d.device ?? 'celular'] : DEV_SIZE[k] ?? { w: 270, h: 200 };
  const W = width ?? def.w, H = height ?? def.h;
  const dark = k === 'tela' ? !!d.dark : false;
  let head;
  if (k === 'tela') {
    head = (
      <div className="dv-cap">
        {d.n != null && <u className="dv-n">{d.n}</u>}
        <b className="ell">{d.title}</b>
        {d.file && (desktop?.dev && d.root
          ? <button className="dv-file nodrag" title={`Abrir ${d.file} no editor`} onClick={(e) => { e.stopPropagation(); void desktop!.dev.open(d.root!, d.file!).catch(() => undefined); }} onDoubleClick={(e) => e.stopPropagation()}>{d.file.split(/[\\/]/).pop()}</button>
          : <code className="ell" title={d.file}>{d.file.split(/[\\/]/).pop()}</code>)}
      </div>
    );
  } else if (k === 'agente') {
    const m = TOOL_META[d.tool ?? 'claude'];
    head = <div className="dv-hd"><LogoDoPrograma a={d.tool ?? 'claude'} cor={lnVar(d.color ?? m.c)} letra={m.glyph} size={20} /><span className="ell"><b>{d.title}</b><small>{m.label}{d.sub ? ` · ${d.sub}` : ''}</small></span>{d.n != null && <u className="dv-n">{d.n}</u>}</div>;
  } else {
    const m = SOURCE_META[d.source ?? 'arquivo'];
    head = <div className="dv-hd"><span className="dv-logo" style={{ background: lnVar(d.color ?? m.c) }}>{m.glyph}</span><span className="ell"><b className="dv-code">{d.title}</b><small>{m.label}{d.sub ? ` · ${d.sub}` : ''}</small></span>{d.status && <span className={`dv-st ${toneOf(d.status)}`}><i />{d.status}</span>}</div>;
  }
  if (k === 'passo') {
    return (
      <>
        <Resizer selected={selected && !d.locked} minWidth={180} minHeight={70} />
        <div className={`el dv-el dv-passo sel-able${born}${selected ? ' on' : ''}`} style={{ width: W, height: H }}>
          <Ports />
          <StepBody id={id} d={d} selected={!!selected} />
        </div>
      </>
    );
  }
  if (k === 'terminal' || k === 'aovivo' || k === 'github' || k === 'pr' || k === 'notion' || k === 'clickup' || k === 'crm' || k === 'n8n' || k === 'codigo' || k === 'arquivos' || k === 'sessoes' || k === 'agentes' || k === 'ambientes' || k === 'banco' || k === 'raiox' || k === 'qa' || k === 'frota') {
    /** Terminal → card Ao vivo da mesma pasta, ligado a ele. */
    const live = () => {
      const me = rf.getNode(id);
      const exists = rf.getNodes().find((n) => n.type === 'dev' && (n.data as DevData).kind === 'aovivo' && (n.data as DevData).root === d.root);
      if (exists) { rf.fitView({ nodes: [{ id: exists.id }], duration: 400, maxZoom: 1 }); return; }
      const nid = 'n-' + Math.random().toString(36).slice(2, 9);
      insert([{ id: nid, type: 'dev', position: { x: (me?.position.x ?? 0) + W + 100, y: me?.position.y ?? 0 }, width: 320, height: 400, data: { kind: 'aovivo', title: 'Projeto ao vivo', root: d.root, watching: true, feed: [] } }],
        [{ id: 'n-' + Math.random().toString(36).slice(2, 9), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { label: 'AO VIVO', tag: 'pill', color: 'verde' } as TramaEdge['data'] }]);
    };
    return (
      <>
        <Resizer selected={selected && !d.locked} minWidth={k === 'agentes' ? 720 : k === 'terminal' ? 320 : k === 'notion' || k === 'clickup' || k === 'crm' ? 360 : k === 'n8n' ? 320 : 240} minHeight={k === 'agentes' ? 420 : k === 'terminal' ? 200 : k === 'notion' || k === 'clickup' || k === 'crm' ? 240 : 160} />
        <div className={`el dv-el dv-${k} sel-able${born}${k === 'terminal' || k === 'codigo' || k === 'arquivos' || k === 'sessoes' || k === 'agentes' || k === 'ambientes' || k === 'banco' || k === 'raiox' || k === 'qa' ? ' dark' : ''}${selected ? ' on' : ''}`} style={{ width: W, height: H }} onDoubleClick={(e) => e.stopPropagation()}>
          <Ports />
          {!d.locked && <NodeResizeControl position="bottom-right" className="rz-grip nodrag" minWidth={240} minHeight={160}><i /></NodeResizeControl>}
          {k === 'terminal' ? <TerminalBody id={id} d={d} onLive={live} />
            : k === 'aovivo' ? <AoVivoBody id={id} d={d} w={W} />
              : k === 'github' ? <GithubBody id={id} d={d} w={W} />
              : k === 'notion' || k === 'clickup' || k === 'crm' ? <NotionBody id={id} d={d} w={W} h={H} />
              : k === 'n8n' ? <N8nBody id={id} d={d} w={W} />
              : k === 'codigo' ? <CodigoBody id={id} d={d} />
              : k === 'arquivos' ? <ArquivosBody id={id} d={d} />
              : k === 'sessoes' ? <SessoesBody id={id} d={d} />
              : k === 'agentes' ? <AgentesBody id={id} d={d} />
              : k === 'ambientes' ? <AmbientesBody id={id} d={d} />
              : k === 'banco' ? <BancoBody id={id} d={d} />
              : k === 'raiox' ? <RaioXBody id={id} d={d} />
              : k === 'qa' ? <QaBody id={id} d={d} />
              : k === 'frota' ? <FrotaBody id={id} d={d} />
                : <PrBody d={d} />}
        </div>
      </>
    );
  }
  return (
    <>
      <Resizer selected={selected && !d.locked} minWidth={k === 'tela' ? 140 : 200} minHeight={k === 'tela' ? 180 : 120} />
      <div className={`el dv-el dv-${k} sel-able${born}${dark ? ' dark' : ''}${selected ? ' on' : ''}`} style={{ width: W, height: H }}
        onDoubleClick={(e) => { if (d.locked) return; e.stopPropagation(); setEditing(id); }}>
        <Ports />
        {head}
        {editing ? <Editor id={id} d={d} done={() => setEditing(null)} />
          : k === 'tela' ? <TelaBody d={d} />
            : k === 'agente' ? <AgenteBody id={id} d={d} />
              : <DadoBody d={d} w={W} />}
        {selected && !editing && k === 'tela' && (
          <div className="cena-tools nodrag" onDoubleClick={(e) => e.stopPropagation()}>
            {(['celular', 'tablet', 'computador'] as const).map((v) => (
              <button key={v} className={(d.device ?? 'celular') === v ? 'pri' : ''} onClick={() => setDevice(v)}>{v === 'celular' ? 'Celular' : v === 'tablet' ? 'Tablet' : 'Computador'}</button>
            ))}
            <span className="sep" />
            <button onClick={() => update(id, { dark: !d.dark })}>{d.dark ? 'Claro' : 'Escuro'}</button>
            <button onClick={() => setEditing(id)}><Icon name="pen" size={12} />Blocos</button>
          </div>
        )}
      </div>
    </>
  );
});
