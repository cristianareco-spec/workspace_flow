/**
 * Modo desenvolvedor ao vivo (0.14): Terminal de verdade, Projeto ao vivo (acompanha a pasta e desenha
 * no fluxo o que vai sendo criado), GitHub (pull requests, CI e revisões) e Pull request.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReactFlow } from '@xyflow/react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { Icon } from '../../components/ui';
import { desktop, type GitInfo, type ProjectScan, type PullRequest, type TermPreset } from '../../platform';
import { DEVICE_SIZE, TERM_PRESETS, type DevData, type FeedItem } from '../../data/dev';
import type { TramaEdge, TramaNode } from '../../data/types';
import { useCanvasActions } from './context';
import { lnVar } from './nodes2';
import { LogoDoPrograma } from '../../components/AgenteIcone';
import { abrirLink } from '../../components/NavDentro';
import { TERMINAL_FALHOU } from '../../data/telas/gente';
import { foiFechada } from '../../data/frotaAbertos';
import { EsqueletoLista, EsqueletoTerminal } from '../../components/agentes/Esqueleto';

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const base = (p?: string) => (p ?? '').split(/[\\/]/).filter(Boolean).pop() ?? '';
const norm = (p?: string) => (p ?? '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
const hhmm = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** Grava nos dados sem criar ponto de Desfazer (dados que chegam sozinhos: feed, PRs). */
function useQuietPatch(id: string) {
  const rf = useReactFlow();
  return (patch: Partial<DevData>) => rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
}

async function pickFolder() { return desktop?.dev ? desktop.dev.pick() : null; }

/* ================= Terminal ================= */
const THEME = {
  background: '#0B0D12', foreground: '#E6E8EE', cursor: '#E6E8EE', selectionBackground: '#33405e',
  black: '#1B1F2A', red: '#FF6B6B', green: '#5BD18B', yellow: '#F2C94C', blue: '#6CA8FF', magenta: '#C792EA', cyan: '#5CCFE6', white: '#D7DAE0',
  brightBlack: '#5C6370', brightRed: '#FF8787', brightGreen: '#7EE2A8', brightYellow: '#FFD866', brightBlue: '#8DB9FF', brightMagenta: '#D7A8F5', brightCyan: '#7FE0F0', brightWhite: '#FFFFFF',
};

export function XTerm({ id, fontSize }: { id: string; fontSize: number }) {
  const host = useRef<HTMLDivElement>(null);
  const termRef = useRef<{ t: Terminal; fit: FitAddon } | null>(null);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    if (!host.current || !desktop?.term) return;
    setPronto(false);
    const t = new Terminal({ fontSize, fontFamily: '"Geist Mono Variable", Consolas, "Courier New", monospace', theme: THEME, cursorBlink: true, scrollback: 8000, convertEol: false });
    const fit = new FitAddon();
    t.loadAddon(fit);
    t.open(host.current);
    termRef.current = { t, fit };
    let ready = false; const queue: string[] = [];
    const off = desktop.term.onData((tid, d) => { if (tid !== id) return; if (ready) t.write(d); else queue.push(d); });
    const fitNow = () => { try { fit.fit(); TAMANHO.set(id, { cols: t.cols, rows: t.rows }); desktop!.term.resize(id, t.cols, t.rows); } catch { /* ainda sem tamanho */ } };
    fitNow();
    void desktop.term.attach(id).then((s) => { if (s.buffer) t.write(s.buffer); else queue.forEach((d) => t.write(d)); ready = true; setPronto(true); fitNow(); }, () => setPronto(true));
    const sub = t.onData((d) => desktop!.term.write(id, d));
    const ro = new ResizeObserver(() => fitNow());
    ro.observe(host.current);
    return () => { off(); sub.dispose(); ro.disconnect(); t.dispose(); termRef.current = null; };
    // o tamanho da fonte muda pelo efeito de baixo, sem recriar o terminal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    const r = termRef.current; if (!r) return;
    r.t.options.fontSize = fontSize;
    try { r.fit.fit(); desktop?.term.resize(id, r.t.cols, r.t.rows); } catch { /* */ }
  }, [fontSize, id]);
  return <div ref={host} className="term-host nodrag nowheel nopan" style={{ position: 'relative' }} onMouseDown={stop} onDoubleClick={stop} onWheel={stop}>{!pronto && <EsqueletoTerminal sobre />}</div>;
}

/** Tamanho atual de cada terminal na tela, para o programa já nascer na medida certa (sem primeira pintura embaralhada). */
const TAMANHO = new Map<string, { cols: number; rows: number }>();

export function TerminalBody({ id, d, onLive }: { id: string; d: DevData; onLive: () => void }) {
  const { update } = useCanvasActions();
  const quiet = useQuietPatch(id);
  const [running, setRunning] = useState(false);
  const [exit, setExit] = useState<number | null>(null);
  const [falhou, setFalhou] = useState(false);
  /** Rodar: o servidor está respondendo na porta? (undefined = ainda não se sabe) */
  const [servidor, setServidor] = useState<boolean | undefined>(undefined);
  /** Rodar sem o gerenciador do projeto (ex.: falta o pnpm): mostrado também no subtítulo, não só no terminal. */
  const [aviso, setAviso] = useState('');
  const [full, setFull] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [installed, setInstalled] = useState<Record<string, boolean>>({});
  const preset: TermPreset = d.preset ?? 'shell';
  const meta = TERM_PRESETS[preset];
  const fs = d.fontSize ?? 12;
  useEffect(() => {
    if (!desktop?.term) return;
    // botão Rodar: o terminal já nasce executando o comando do projeto (uma vez só)
    void desktop.term.attach(id).then((s) => { setRunning(s.running); setFalhou(!!s.failed); setAviso(s.aviso ?? ''); setServidor((s as { server?: boolean }).server); if (d.auto) { update(id, { auto: false });
        // já aberto no prompt depois de Ctrl+C (servidor parado): roda de novo no mesmo terminal (0.29)
        if (s.running && preset === 'rodar') { void desktop!.term.rerun?.(id).then((r) => { if (r === 'ok') { setFalhou(false); setServidor(undefined); } }); return; }
        if (foiFechada(id)) return; // a janela fechou enquanto o terminal se preparava: não há o que rodar
        if (!s.running) void desktop!.term.start(id, { preset, cwd: d.root, usar: d.usar, retomar: d.retomar, modelo: d.modelo, esforco: d.esforco, ...TAMANHO.get(id) }).then((r) => { if (foiFechada(id)) { void desktop!.term.stop(id); return; } setAviso(r.aviso ?? ''); setRunning(true); setFalhou(false); setServidor(undefined); setExit(null); setErr(''); }).catch((e) => { setErr(String((e as Error).message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); window.dispatchEvent(new CustomEvent(TERMINAL_FALHOU, { detail: id })); }); } });
    void desktop.term.presets().then((l) => setInstalled(Object.fromEntries(l.map((p) => [p.id, p.installed]))));
    const offSrv = desktop.term.onServer?.((tid, up) => { if (tid === id) setServidor(up); });
    const offFail = desktop.term.onFail?.((tid, f) => { if (tid === id) setFalhou(f); });
    const offExit = desktop.term.onExit((tid, code) => { if (tid === id) { setRunning(false); setExit(code); } });
    return () => { offFail?.(); offSrv?.(); offExit(); };
    // d.auto: outro card (a Interface) pode pedir para este terminal rodar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, d.auto]);
  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && e.shiftKey) setFull(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [full]);
  const start = async () => {
    setErr(''); setExit(null); setFalhou(false); setServidor(undefined);
    try { const r = await desktop!.term.start(id, { preset, cwd: d.root, usar: d.usar, retomar: d.retomar, modelo: d.modelo, esforco: d.esforco, ...TAMANHO.get(id) }); setAviso(r.aviso ?? ''); setRunning(true); } catch (e) { setErr(String((e as Error).message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); window.dispatchEvent(new CustomEvent(TERMINAL_FALHOU, { detail: id })); }
  };
  const send = () => {
    const t = msg.trim(); if (!t || !running) return;
    desktop!.term.write(id, t + '\r'); setMsg('');
  };
  const bar = (
    <div className="term-bar" onDoubleClick={stop} title="Arraste por aqui para mover o terminal">
      <LogoDoPrograma a={preset === 'teleport' ? 'claude' : preset} cor={lnVar(meta.c)} letra={meta.glyph} size={17} />
      <span className="ell term-t"><b>{d.title || meta.label}</b><small className={falhou || (exit != null && exit !== 0) ? 'term-bad' : ''}>{falhou ? 'falhou: veja a mensagem no terminal' : running ? (preset === 'rodar' ? (servidor === false ? 'servidor parado' : servidor ? 'rodando' : 'subindo') : 'aberto') : exit != null ? `encerrado (${exit})` : 'parado'}{installed[preset] === false ? ' · não instalado' : ''}{running && aviso ? <span className="term-aviso" title={aviso}> · ⚠ sem {/O (\S+) não/.exec(aviso)?.[1] ?? 'gerenciador'}, rodando com npm</span> : null}</small></span>
      {!running && (
        <select className="nodrag" value={preset} onChange={(e) => update(id, { preset: e.target.value, retomar: undefined, modelo: undefined, esforco: undefined } as Partial<DevData>)} aria-label="Programa do terminal" onMouseDown={stop}>
          {(Object.keys(TERM_PRESETS) as TermPreset[]).map((k) => <option key={k} value={k}>{TERM_PRESETS[k].label}{installed[k] === false ? ' (não instalado)' : ''}</option>)}
        </select>
      )}
      <button className="term-dir" title={d.root || 'Escolher a pasta do projeto'} disabled={running} onClick={async () => { const r = await pickFolder(); if (r) update(id, { root: r }); }}>
        <Icon name="folder" size={12} />{d.root?.startsWith('frota:') ? 'Cópia do agente' : base(d.root) || 'Pasta'}
      </button>
      <span className="grow" />
      <button title="Diminuir letra" onClick={() => quiet({ fontSize: Math.max(9, fs - 1) })}>A−</button>
      <button title="Aumentar letra" onClick={() => quiet({ fontSize: Math.min(24, fs + 1) })}>A+</button>
      <button title="Acompanhar a pasta ao vivo no fluxo" onClick={onLive} disabled={!d.root}><Icon name="route" size={12} /></button>
      <button title={full ? 'Voltar ao quadro (Shift+Esc)' : 'Tela cheia'} onClick={() => setFull(!full)}><Icon name={full ? 'minus' : 'fit'} size={12} /></button>
      <button title="Apagar o histórico deste terminal (no computador)" onClick={() => void desktop?.term.clear(id)}><Icon name="eraser" size={12} /></button>
      {running
        ? <button className="term-stop" title="Encerrar" onClick={() => void desktop!.term.stop(id)}><Icon name="stop" size={12} /></button>
        : <button className="term-go" onClick={() => void start()} disabled={!desktop?.term}><Icon name="play" size={12} />Iniciar</button>}
    </div>
  );
  const prompt = (
    <div className="term-prompt nodrag" onDoubleClick={stop}>
      <input value={msg} onChange={(e) => setMsg(e.target.value)} disabled={!running}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') send(); }}
        placeholder={running ? `Mandar para ${meta.label}…` : 'Clique em Iniciar para abrir o terminal'} aria-label="Mandar texto para o terminal" />
      <button onClick={send} disabled={!running || !msg.trim()} aria-label="Enviar"><Icon name="send" size={12} /></button>
    </div>
  );
  if (!desktop?.term) {
    return (
      <div className="term-box">
        {bar}
        <div className="term-host off"><span>O terminal roda no app de desktop do trama, na pasta do seu projeto, com {meta.label}.</span></div>
      </div>
    );
  }
  return (
    <div className="term-box">
      {bar}
      {full ? <div className="term-host off"><span>Aberto em tela cheia.</span></div> : <XTerm id={id} fontSize={fs} />}
      {err && <div className="term-err">{err}</div>}
      {prompt}
      {full && createPortal(
        <div className="term-full" role="dialog" aria-label={`Terminal ${d.title || meta.label}`}>
          <div className="term-box">{bar}<XTerm id={id} fontSize={Math.max(fs, 14)} />{prompt}</div>
        </div>, document.body)}
    </div>
  );
}

/* ================= Projeto ao vivo ================= */
const FEED_ICON: Record<FeedItem['k'], string> = { tela: '▣', api: '{}', tabela: '◫', arquivo: '✎', commit: '●', info: 'i' };

export function AoVivoBody({ id, d, w }: { id: string; d: DevData; w: number }) {
  const { update, insert } = useCanvasActions();
  const quiet = useQuietPatch(id);
  const rf = useReactFlow();
  const last = useRef<{ scan: ProjectScan | null; git: GitInfo | null }>({ scan: null, git: null });
  const dataRef = useRef(d); dataRef.current = d;
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!d.watching || !d.root || !desktop?.dev?.watch) return;
    let on = true;
    const root = d.root;
    void desktop.dev.watch(root).then((r) => {
      if (!on) return;
      last.current = { scan: r.scan, git: r.git };
      quiet({ branch: r.git?.branch, changed: r.git?.changed.length ?? 0 });
    }).catch((e) => setErr(String(e?.message || e)));
    const off = desktop.dev.onChange((r, ch) => {
      if (!on || norm(r) !== norm(root)) return;
      const prev = last.current;
      const items: FeedItem[] = [];
      const now = ch.at;
      const newNodes: TramaNode[] = [];
      const newEdges: TramaEdge[] = [];
      const me = rf.getNode(id);
      const all = rf.getNodes();
      const has = (pred: (x: DevData) => boolean) => all.some((n) => n.type === 'dev' && pred(n.data as DevData));
      /** Coluna livre à direita: depois de tudo o que ocupa a mesma faixa de altura do card. */
      const my = me?.position.y ?? 0, mx = me?.position.x ?? 0;
      const band = all.filter((n) => n.id !== id && n.position.y < my + 900 && n.position.y + (n.height ?? n.measured?.height ?? 100) > my && n.position.x > mx);
      let colX = Math.max(mx + w + 120, ...band.map((n) => n.position.x + (n.width ?? n.measured?.width ?? 200) + 80));
      let y = my, colW = 0;
      const place = (h: number, wd: number) => {
        if (y + h > my + 900) { colX += colW + 80; y = my; colW = 0; }
        const p = { x: colX, y };
        y += h + 60; colW = Math.max(colW, wd);
        return p;
      };
      const link = (target: string, label: string, color: string) => newEdges.push({ id: uid(), source: id, sourceHandle: 'r', target, targetHandle: 'l', type: 'flow', data: { label, tag: 'pill', color } as TramaEdge['data'] });
      if (prev.scan) {
        const routes = new Set(prev.scan.screens.map((s) => s.route));
        for (const s of ch.scan.screens.filter((x) => !routes.has(x.route)).slice(0, 8)) {
          items.push({ at: now, k: 'tela', t: `Nova tela ${s.title} (${s.route})` });
          if (has((x) => x.kind === 'tela' && (x.route === s.route || (!!x.file && x.file === s.file)))) continue;
          const device = ch.scan.mobile ? 'celular' : 'computador';
          const sz = device === 'celular' ? { w: 220, h: 420 } : DEVICE_SIZE.computador;
          const nid = uid();
          newNodes.push({ id: nid, type: 'dev', position: place(sz.h, sz.w), width: sz.w, height: sz.h, data: { kind: 'tela', title: s.title, device, blocks: s.blocks, route: s.route, file: s.file, root } });
          link(nid, 'NOVA TELA', 'verde');
        }
        const apis = new Set(prev.scan.apis.map((a) => a.route));
        for (const a of ch.scan.apis.filter((x) => !apis.has(x.route)).slice(0, 8)) {
          items.push({ at: now, k: 'api', t: `Nova API ${a.methods.join(' ')} ${a.route}` });
          if (has((x) => x.kind === 'dado' && x.title === a.route)) continue;
          const nid = uid();
          newNodes.push({ id: nid, type: 'dev', position: place(170, 270), width: 270, height: 170, data: { kind: 'dado', title: a.route, source: 'api', status: 'Nova', fields: a.methods, sub: base(a.file) } });
          link(nid, 'NOVA API', 'roxo');
        }
        const tables = new Set(prev.scan.tables.map((t) => t.name));
        for (const t of ch.scan.tables.filter((x) => !tables.has(x.name)).slice(0, 8)) {
          items.push({ at: now, k: 'tabela', t: `Nova tabela ${t.name}` });
          if (has((x) => x.kind === 'dado' && x.title === t.name)) continue;
          const nid = uid();
          newNodes.push({ id: nid, type: 'dev', position: place(200, 270), width: 270, height: 200, data: { kind: 'dado', title: t.name, source: 'banco', status: 'Nova', fields: t.fields.map((f) => f.name), sub: base(t.file) } });
          link(nid, 'NOVA TABELA', 'azul');
        }
      }
      if (ch.files.length) {
        const names = ch.files.slice(0, 3).map((f) => base(f.file)).join(', ');
        items.push({ at: now, k: 'arquivo', t: ch.files.length === 1 ? `${ch.files[0].kind === 'removido' ? 'Removido' : ch.files[0].kind === 'criou' ? 'Criou' : 'Mudou'} ${ch.files[0].file}` : `${ch.files.length} arquivos mudaram${ch.files.some((f) => f.kind === 'criou') ? ` (${ch.files.filter((f) => f.kind === 'criou').length} novos)` : ''}: ${names}${ch.files.length > 3 ? '…' : ''}` });
      }
      const top = ch.git?.commits[0];
      if (top && prev.git?.commits[0] && top.hash !== prev.git.commits[0].hash) items.push({ at: now, k: 'commit', t: `Commit ${top.hash}: ${top.msg}` });
      last.current = { scan: ch.scan, git: ch.git };
      if (newNodes.length) insert(newNodes, newEdges);
      quiet({ feed: [...items, ...(dataRef.current.feed ?? [])].slice(0, 40), branch: ch.git?.branch, changed: ch.git?.changed.length ?? 0 });
    });
    return () => { on = false; off(); void desktop!.dev.unwatch(root); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.watching, d.root, id]);

  const feed = d.feed ?? [];
  return (
    <div className="live-box">
      <div className="dv-hd">
        <span className={`live-dot${d.watching ? ' on' : ''}`} />
        <span className="ell"><b>{d.title || 'Projeto ao vivo'}</b><small>{d.root ? base(d.root) : 'Sem pasta'}{d.branch ? ` · ${d.branch}` : ''}{d.changed ? ` · ${d.changed} alterados` : ''}</small></span>
      </div>
      <div className="live-act nodrag" onDoubleClick={stop}>
        {d.root && (
          <button className={d.watching ? '' : 'pri'} disabled={!desktop?.dev} onClick={() => update(id, { watching: !d.watching })} title={d.watching ? 'Parar de acompanhar' : `Acompanhar ${base(d.root)} (não pede a pasta de novo)`}>
            <Icon name={d.watching ? 'pause' : 'play'} size={12} />{d.watching ? 'Pausar' : 'Acompanhar'}
          </button>
        )}
        <button className={d.root ? '' : 'pri'} onClick={async () => { const r = await pickFolder(); if (r) update(id, { root: r, watching: true }); }} disabled={!desktop?.dev} title={d.root ? `Pasta atual: ${d.root}` : 'Escolher a pasta do projeto'}><Icon name="folder" size={12} />{d.root ? 'Trocar pasta' : 'Escolher pasta'}</button>
        {feed.length > 0 && <button title="Limpar a lista" onClick={() => update(id, { feed: [] })}><Icon name="eraser" size={12} /></button>}
      </div>
      {err && <div className="term-err">{err}</div>}
      <div className="live-feed nowheel">
        {feed.length === 0
          ? <p className="t3">{!desktop?.dev ? 'Funciona no app de desktop: escolha a pasta do projeto e o trama desenha aqui cada tela, API e tabela nova enquanto o código é escrito.' : d.watching ? 'Acompanhando. Cada tela, API ou tabela nova aparece aqui e no fluxo ao lado.' : 'Escolha a pasta e clique em Acompanhar.'}</p>
          : feed.map((f, i) => (
            <div key={i} className={`live-it k-${f.k}`}><u>{FEED_ICON[f.k]}</u><span className="ell2">{f.t}</span><time>{hhmm(f.at)}</time></div>
          ))}
      </div>
    </div>
  );
}

/* ================= GitHub ================= */
const STATE_L: Record<PullRequest['state'], string> = { open: 'Aberto', closed: 'Fechado', merged: 'Mesclado' };
const REVIEW_L: Record<NonNullable<PullRequest['review']>, string> = { aprovado: 'Aprovado', mudancas: 'Pede mudanças', comentado: 'Comentado', aguardando: 'Aguardando revisão' };
const parseRepo = (s?: string) => { const m = /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(s ?? '') ?? /^([\w.-]+)\/([\w.-]+)$/.exec((s ?? '').trim()); return m ? { owner: m[1], repo: m[2] } : null; };
const openUrl = (url: string) => { if (desktop?.browser) abrirLink(url); else window.open(url, '_blank', 'noopener'); };

function Chk({ c }: { c: PullRequest['checks'] }) {
  if (!c || !c.total) return null;
  return c.fail ? <span className="gh-chip crit">✕ CI {c.fail}/{c.total}</span> : c.pend ? <span className="gh-chip warn">◔ CI {c.pend}</span> : <span className="gh-chip ok">✓ CI {c.pass}</span>;
}
export function PrMeta({ p }: { p: PullRequest }) {
  return (
    <span className="gh-chips">
      <span className={`gh-chip st-${p.draft && p.state === 'open' ? 'draft' : p.state}`}>{p.draft && p.state === 'open' ? 'Rascunho' : STATE_L[p.state]}</span>
      <Chk c={p.checks} />
      {p.review && p.state === 'open' && <span className={`gh-chip ${p.review === 'aprovado' ? 'ok' : p.review === 'mudancas' ? 'crit' : ''}`}>{REVIEW_L[p.review]}</span>}
    </span>
  );
}

export function GithubBody({ id, d, w }: { id: string; d: DevData; w: number }) {
  const { update, insert } = useCanvasActions();
  const quiet = useQuietPatch(id);
  const rf = useReactFlow();
  const [st, setSt] = useState<{ cli: boolean; token: boolean; user: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [token, setToken] = useState('');
  const [repoIn, setRepoIn] = useState(d.repo ?? '');
  const rp = parseRepo(d.repo);
  const connected = !!(st?.cli || st?.token);

  useEffect(() => { if (desktop?.github) void desktop.github.status().then(setSt).catch(() => setSt({ cli: false, token: false, user: '' })); }, []);
  useEffect(() => {
    if (d.repo || !d.root || !desktop?.dev?.git) return;
    void desktop.dev.git(d.root).then((g) => { const r = parseRepo(g?.remote); if (r) { quiet({ repo: `${r.owner}/${r.repo}` }); setRepoIn(`${r.owner}/${r.repo}`); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.root, d.repo]);

  const load = async () => {
    if (!rp || !desktop?.github) return;
    setBusy(true); setErr('');
    try { const r = await desktop.github.prs(rp.owner, rp.repo); quiet({ prs: r.prs, checked: r.at }); }
    catch (e) { setErr(String((e as Error).message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (!connected || !rp) return;
    void load();
    const t = setInterval(() => void load(), 90_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, d.repo]);

  /** Desenha os PRs abertos ao lado e liga cada um às telas e tabelas que ele altera. */
  const draw = async () => {
    if (!rp || !desktop?.github) return;
    setBusy(true); setErr('');
    try {
      const me = rf.getNode(id);
      const all = rf.getNodes();
      const open = (d.prs ?? []).filter((p) => p.state === 'open').slice(0, 6);
      const nodes: TramaNode[] = []; const edges: TramaEdge[] = [];
      let i = 0;
      for (const p of open) {
        const files = await desktop.github.files(rp.owner, rp.repo, p.number).catch(() => []);
        const existing = all.find((n) => n.type === 'dev' && (n.data as DevData).kind === 'pr' && (n.data as DevData).repo === d.repo && (n.data as DevData).pr?.number === p.number);
        const nid = existing?.id ?? uid();
        if (existing) rf.setNodes((ns) => ns.map((n) => (n.id === nid ? { ...n, data: { ...n.data, pr: p, files } } : n)));
        else {
          nodes.push({ id: nid, type: 'dev', position: { x: (me?.position.x ?? 0) + w + 120, y: (me?.position.y ?? 0) + i * 250 }, width: 300, height: 220, data: { kind: 'pr', title: `#${p.number}`, repo: d.repo, pr: p, files } });
          edges.push({ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { label: p.branch, tag: 'pill', color: p.checks?.fail ? 'rosa' : 'roxo' } as TramaEdge['data'] });
        }
        i++;
        for (const f of files) {
          const hit = all.filter((n) => n.type === 'dev' && (n.data as DevData).file && (norm(f.file).endsWith(norm((n.data as DevData).file)) || norm((n.data as DevData).file).endsWith(norm(f.file))));
          for (const n of hit) if (!rf.getEdges().some((e) => e.source === nid && e.target === n.id)) edges.push({ id: uid(), source: nid, sourceHandle: 'r', target: n.id, targetHandle: 'l', type: 'flow', data: { label: 'ALTERA', tag: 'pill', color: 'laranja', dashed: true } as TramaEdge['data'] });
        }
      }
      if (nodes.length || edges.length) insert(nodes, edges);
    } catch (e) { setErr(String((e as Error).message || e)); }
    finally { setBusy(false); }
  };

  const prs = d.prs ?? [];
  return (
    <div className="gh-box">
      <div className="dv-hd">
        <span className="dv-logo gh-logo"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.34c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z" /></svg></span>
        <span className="ell"><b>{d.repo || d.title || 'GitHub'}</b><small>{!desktop?.github ? 'no app de desktop' : !st ? 'verificando…' : connected ? `conectado${st.user ? ` como ${st.user}` : ''}${st.cli ? ' (GitHub CLI)' : ' (token)'}` : 'não conectado'}{d.checked ? ` · ${hhmm(d.checked)}` : ''}</small></span>
        {connected && rp && <button className="gh-ico nodrag" title="Atualizar" onClick={() => void load()} disabled={busy}><Icon name="reload" size={12} /></button>}
      </div>
      {!rp && (
        <div className="gh-repo nodrag" onDoubleClick={stop}>
          <input value={repoIn} onChange={(e) => setRepoIn(e.target.value)} placeholder="dono/repositório ou link do GitHub" aria-label="Repositório"
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { const r = parseRepo(repoIn); if (r) update(id, { repo: `${r.owner}/${r.repo}` }); } }} />
          <button onClick={() => { const r = parseRepo(repoIn); if (r) update(id, { repo: `${r.owner}/${r.repo}` }); }}>Usar</button>
        </div>
      )}
      {desktop?.github && st && !connected && (
        <div className="gh-conn nodrag" onDoubleClick={stop}>
          <p>Conecte de um destes jeitos. O trama não vê sua senha e só lê (não aprova nem faz merge).</p>
          <ol>
            <li>Abra um card de Terminal, escolha <b>GitHub CLI (login)</b> e clique em Iniciar. Depois clique em <b>Verificar</b>.</li>
            <li>Ou cole um token de acesso pessoal (só leitura). Ele fica no cofre criptografado do trama.</li>
          </ol>
          <div className="gh-repo">
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Token (github_pat_…)" aria-label="Token do GitHub" autoComplete="off" onKeyDown={stop} />
            <button disabled={!token.trim()} onClick={async () => { await desktop!.github.setToken(token.trim()); setToken(''); setSt(await desktop!.github.status()); }}>Salvar</button>
            <button onClick={async () => setSt(await desktop!.github.status())}>Verificar</button>
          </div>
        </div>
      )}
      {err && <div className="term-err">{err}</div>}
      <div className="gh-list nowheel">
        {prs.length === 0 && connected && rp && !busy && <p className="t3">Nenhum pull request neste repositório.</p>}
        {busy && prs.length === 0 && <EsqueletoLista n={3} avatar rotulo="Lendo os pull requests" />}
        {prs.map((p) => (
          <button key={p.number} className="gh-pr nodrag" onClick={() => openUrl(p.url)} onDoubleClick={stop} title="Abrir no navegador do trama">
            <span className="gh-n">#{p.number}</span>
            <span className="gh-main"><b className="ell">{p.title}</b><small className="ell">{p.branch} → {p.base} · {p.author}</small><PrMeta p={p} /></span>
          </button>
        ))}
      </div>
      {connected && rp && prs.some((p) => p.state === 'open') && (
        <div className="live-act nodrag" onDoubleClick={stop}>
          <button className="pri" onClick={() => void draw()} disabled={busy}><Icon name="route" size={12} />Desenhar PRs abertos no fluxo</button>
          {st?.token && <button title="Tirar o token do cofre" onClick={async () => { await desktop!.github.setToken(''); setSt(await desktop!.github.status()); }}>Desconectar</button>}
        </div>
      )}
    </div>
  );
}

export function PrBody({ d }: { d: DevData }) {
  const p = d.pr;
  if (!p) return <div className="gh-box"><div className="dv-hd"><b>{d.title}</b></div></div>;
  const files = d.files ?? [];
  return (
    <div className="gh-box pr-box">
      <div className="dv-hd">
        <span className={`dv-logo pr-logo st-${p.state}`}>⑂</span>
        <span className="ell"><b className="ell">#{p.number} {p.title}</b><small className="ell">{p.branch} → {p.base} · {p.author}</small></span>
      </div>
      <div className="pr-meta"><PrMeta p={p} /></div>
      <div className="pr-files nowheel">
        {files.slice(0, 12).map((f) => (
          <div key={f.file} className={`pr-f s-${f.status}`}><code className="ell" title={f.file}>{f.file}</code><span className="add">+{f.add}</span><span className="del">−{f.del}</span></div>
        ))}
        {files.length > 12 && <small className="t3">e mais {files.length - 12} arquivos</small>}
        {!files.length && <small className="t3">Arquivos aparecem ao desenhar pelo card do GitHub.</small>}
      </div>
      <button className="pr-open nodrag" onClick={() => openUrl(p.url)} onDoubleClick={stop}>Abrir no GitHub</button>
    </div>
  );
}
