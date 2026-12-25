/**
 * Workspace de programação (0.19): três cards de dev.
 * - Arquivos do projeto: árvore da pasta com busca; clicar num arquivo abre um card de código.
 * - Editor de código: abre, edita e salva um arquivo de verdade (CodeMirror, destaque por linguagem).
 * - Sessões na nuvem: ramos em que agentes (Claude, Codex…) estão trabalhando no GitHub.
 * O conteúdo dos arquivos fica só na memória do card: nunca entra no quadro salvo nem vai para a IA.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditorState, Extension, RangeSet, StateEffectType, StateField } from '@codemirror/state';
import type { DecorationSet, EditorView, GutterMarker } from '@codemirror/view';
import type { CompletionContext } from '@codemirror/autocomplete';
import { useChatUI } from '../../components/ChatDock';
import { useReactFlow } from '@xyflow/react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { desktop, type RunCmd, type DbgPause, type GhBranch, type ProjEntry, type ProjGit, type ProjPoint, type ProjSymbol } from '../../platform';
import { iconOf, visivel } from './fileIcons';
import { AgenteIcone, temIcone } from '../../components/AgenteIcone';
import type { DevData } from '../../data/dev';
import type { TramaEdge, TramaNode } from '../../data/types';
import { perguntar } from '../../data/pergunta';
import { EDITORES, podeFechar } from '../../data/porSalvar';
import { useCanvasActions } from './context';
import { abrirLink } from '../../components/NavDentro';
import { EsqueletoSessoes } from '../../components/agentes/Esqueleto';
import { fraseDoErro } from '../../data/voz';

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** Expandir: o card ocupa a tela inteira (e volta ao tamanho de antes). Vale para qualquer card de trabalho. */
const antes = new Map<string, { x: number; y: number; w?: number; h?: number; z?: number }>();
export function ExpandBtn({ id }: { id: string }) {
  const rf = useReactFlow();
  const [on, setOn] = useState(antes.has(id));
  const recolher = () => {
    const prev = antes.get(id); if (!prev) return false;
    antes.delete(id); setOn(false); document.body.classList.toggle('cd-max', antes.size > 0);
    rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, position: { x: prev.x, y: prev.y }, width: prev.w, height: prev.h, zIndex: prev.z } : n)));
    return true;
  };
  // Alguém pediu para ver outro elemento do quadro: este sai da frente, sem levar a tela junto.
  useEffect(() => {
    window.addEventListener('trama:recolher', recolher);
    return () => window.removeEventListener('trama:recolher', recolher);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, rf]);
  const toggle = () => {
    const me = rf.getNode(id); if (!me) return;
    if (recolher()) { window.setTimeout(() => void rf.fitView({ nodes: [{ id }], duration: 380, maxZoom: 1, padding: 0.4 }), 40); return; }
    const pane = document.querySelector('.react-flow')?.getBoundingClientRect();
    const w = Math.max(560, Math.round((pane?.width ?? 1200) - 96)), h = Math.max(380, Math.round((pane?.height ?? 760) - 150));
    antes.set(id, { x: me.position.x, y: me.position.y, w: me.width, h: me.height, z: me.zIndex }); setOn(true); document.body.classList.add('cd-max');
    rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, width: w, height: h, zIndex: 100000 } : n)));
    window.setTimeout(() => void rf.fitView({ nodes: [{ id }], duration: 380, maxZoom: 1, minZoom: 1, padding: 0.02 }), 40);
  };
  return <button className={`cd-btn${on ? ' on' : ''}`} title={on ? 'Voltar ao tamanho de antes' : 'Expandir na tela inteira'} aria-label={on ? 'Reduzir' : 'Expandir'} aria-pressed={on} onClick={toggle}><Icon name={on ? 'minus' : 'fit'} size={14} /></button>;
}
/** Erro na voz do trama (src/data/voz.ts). */
const errText = (e: unknown) => fraseDoErro(e);
export const AREA_META: Record<string, { tag: string; nome: string; cor: string }> = {
  front: { tag: 'FRONT', nome: 'Interface', cor: '#3B82F6' }, back: { tag: 'BACK', nome: 'Servidor', cor: '#10B981' }, dados: { tag: 'DADOS', nome: 'Banco e dados', cor: '#F59E0B' },
  infra: { tag: 'INFRA', nome: 'Infra e deploy', cor: '#8B5CF6' }, testes: { tag: 'TESTES', nome: 'Testes', cor: '#EC4899' }, docs: { tag: 'DOCS', nome: 'Documentação', cor: '#64748B' }, config: { tag: 'CONFIG', nome: 'Configuração', cor: '#94A3B8' },
};
const EXT_COLOR: Record<string, string> = { ts: '#3178C6', tsx: '#3178C6', js: '#E8C21A', jsx: '#E8C21A', mjs: '#E8C21A', cjs: '#E8C21A', py: '#3776AB', go: '#00ADD8', rs: '#DEA584', css: '#8B5CF6', scss: '#CF649A', html: '#E34F26', json: '#8A8F98', md: '#519ABA', vue: '#41B883', svelte: '#FF3E00', sql: '#E38C00', yml: '#CB171E', yaml: '#CB171E', sh: '#4EAA25', php: '#777BB4', rb: '#CC342D', java: '#E76F00' };
const extOf = (f: string) => { const b = f.split('/').pop() ?? ''; const i = b.lastIndexOf('.'); return i < 0 ? '' : b.slice(i + 1).toLowerCase(); };
/** Selo do arquivo: a extensão na cor da linguagem. */
export const FileBadge = ({ file, cor }: { file: string; cor?: string }) => {
  const e = extOf(file);
  const ic = iconOf(file);
  if (ic) return <span className="cd-ico" title={ic.title}><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d={ic.path} fill={visivel(ic.hex)} /></svg></span>;
  return <span className="cd-badge" style={{ background: cor || EXT_COLOR[e] || '#6B7280' }}>{(e || '··').slice(0, 3).toUpperCase()}</span>;
};
/* ---------- Editor de código com abas ---------- */
type CM = { cm: typeof import('codemirror'); st: typeof import('@codemirror/state'); vw: typeof import('@codemirror/view'); cmd: typeof import('@codemirror/commands'); theme: typeof import('@codemirror/theme-one-dark'); data: typeof import('@codemirror/language-data'); lg: typeof import('@codemirror/language'); ac: typeof import('@codemirror/autocomplete') };
let cmP: Promise<CM> | null = null;
const loadCM = () => (cmP ??= Promise.all([import('codemirror'), import('@codemirror/state'), import('@codemirror/view'), import('@codemirror/commands'), import('@codemirror/theme-one-dark'), import('@codemirror/language-data'), import('@codemirror/language'), import('@codemirror/autocomplete')])
  .then(([cm, st, vw, cmd, theme, data, lg, ac]) => ({ cm, st, vw, cmd, theme, data, lg, ac })));
type Meta = { linguagem: string; cor: string; area: string };
/** Símbolos do projeto por pasta: alimentam o autocompletar e o "ir para a definição". */
const SYMS = new Map<string, ProjSymbol[]>();
const demoSyms = (): ProjSymbol[] => Object.entries(DEMO_FILES).flatMap(([arquivo, src]) => src.split('\n').flatMap((l, i) => { const m = /(?:function|class|type|def)\s+([A-Za-z_]\w*)/.exec(l); return m ? [{ nome: m[1], tipo: /type/.test(l) ? 'tipo' : 'função', linha: i + 1, trecho: l.trim(), arquivo }] : []; }));
async function loadSyms(root: string) { try { SYMS.set(root, desktop?.proj && root ? await desktop.proj.symbols(root) : demoSyms()); } catch { /* fica com o que tinha */ } }
type Extra = { bp: Extension; bpField: StateField<RangeSet<GutterMarker>>; pause: StateEffectType<number | null>; pauseExt: Extension };
let extra: Extra | null = null;
/** Bolinha vermelha na margem (ponto de parada) e a linha onde o programa está pausado. */
function extras(c: CM): Extra {
  if (extra) return extra;
  const { StateEffect, StateField, RangeSet } = c.st; const { GutterMarker, gutter, Decoration, EditorView: EV } = c.vw;
  const toggle = StateEffect.define<{ pos: number; on: boolean }>({ map: (v, m) => ({ pos: m.mapPos(v.pos), on: v.on }) });
  const marker = new (class extends GutterMarker { toDOM() { const e = document.createElement('i'); e.className = 'cm-bp-dot'; return e; } })();
  const bpField = StateField.define<RangeSet<GutterMarker>>({ create: () => RangeSet.empty, update(set, tr) { set = set.map(tr.changes); for (const e of tr.effects) if (e.is(toggle)) set = e.value.on ? set.update({ add: [marker.range(e.value.pos)] }) : set.update({ filter: (from) => from !== e.value.pos }); return set; } });
  const flip = (view: EditorView, line: { from: number }) => { let has = false; view.state.field(bpField).between(line.from, line.from, () => { has = true; }); view.dispatch({ effects: toggle.of({ pos: line.from, on: !has }) }); return true; };
  const bp = [bpField, gutter({ class: 'cm-bp', markers: (v) => v.state.field(bpField), initialSpacer: () => marker, domEventHandlers: { mousedown: flip } }), c.vw.lineNumbers({ domEventHandlers: { mousedown: flip } })];
  const pause = StateEffect.define<number | null>();
  const pauseField = StateField.define<DecorationSet>({ create: () => Decoration.none, update(v, tr) { v = v.map(tr.changes); for (const e of tr.effects) if (e.is(pause)) v = e.value && e.value <= tr.state.doc.lines ? Decoration.set([Decoration.line({ class: 'cm-paused' }).range(tr.state.doc.line(e.value).from)]) : Decoration.none; return v; }, provide: (f) => EV.decorations.from(f) });
  return (extra = { bp, bpField, pause, pauseExt: pauseField });
}
const bpLines = (st: EditorState): number[] => { if (!extra) return []; const out: number[] = []; const it = st.field(extra.bpField, false)?.iter(); while (it && it.value) { out.push(st.doc.lineAt(it.from).number); it.next(); } return out; };
/** Um arquivo aberto: o estado do editor (texto, desfazer, cursor), a data do disco e se há alteração por salvar. */
type Buf = { state: EditorState; mtime: number; dirty: boolean; meta: Meta };
/** Os arquivos abertos de cada card ficam fora do componente: sobrevivem quando o card sai da tela e volta. */
const BUFS = new Map<string, Map<string, Buf>>();
const HOOKS = new Map<string, { change: (file: string) => void; save: () => void; pos: (l: number, c: number, sel: number) => void; goto: (word: string) => void; focus: (file: string) => void; bps: () => void }>();
const bufsOf = (id: string) => { let m = BUFS.get(id); if (!m) { m = new Map(); BUFS.set(id, m); } return m; };
/** Arquivos de exemplo só na versão web. No app instalado, sem pasta escolhida, o card fica vazio e pede a pasta. */
const SO_EXEMPLO = !desktop?.proj;
const DEMO_FILES: Record<string, string> = !SO_EXEMPLO ? {} : {
  'app/page.tsx': "import { Vitrine } from '../src/components/Vitrine';\nimport { buscarProdutos } from '../src/lib/produtos';\n\n// Exemplo: no app de desktop, este editor abre e salva os arquivos da sua pasta.\nexport default async function Inicio() {\n  const produtos = await buscarProdutos({ destaque: true });\n  return (\n    <main className=\"pagina\">\n      <h1>Loja</h1>\n      <Vitrine itens={produtos} />\n    </main>\n  );\n}\n",
  'src/components/Vitrine.tsx': "type Produto = { id: string; nome: string; preco: number };\n\nexport function Vitrine({ itens }: { itens: Produto[] }) {\n  return (\n    <ul className=\"vitrine\">\n      {itens.map((p) => (\n        <li key={p.id}>\n          <strong>{p.nome}</strong>\n          <span>{p.preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>\n        </li>\n      ))}\n    </ul>\n  );\n}\n",
  'server/pedidos.py': "from fastapi import APIRouter\n\nrota = APIRouter(prefix=\"/pedidos\")\n\n\n@rota.get(\"/\")\ndef listar(cliente_id: str):\n    \"\"\"Pedidos de um cliente, do mais novo para o mais antigo.\"\"\"\n    return banco.pedidos.where(cliente=cliente_id).order_by(\"-criado_em\")\n",
  'prisma/schema.sql': "create table pedido (\n  id uuid primary key,\n  cliente_id uuid not null references cliente (id),\n  total numeric(12, 2) not null,\n  criado_em timestamptz default now()\n);\n",
  'src/styles/loja.css': ".vitrine {\n  display: grid;\n  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));\n  gap: 16px;\n}\n",
};
const demoText = (f: string) => DEMO_FILES[f] ?? (SO_EXEMPLO ? `// ${f}\n// Exemplo: no app de desktop, este editor abre e salva os arquivos da sua pasta.\n` : '');
const demoArea = (f: string) => (/\.(py)$/.test(f) || f.startsWith('server') ? 'back' : /\.sql$/.test(f) ? 'dados' : 'front');

async function makeState(c: CM, id: string, root: string, file: string, text: string) {
  const x = extras(c);
  const wordAt = (st: EditorState, pos: number) => { const w = st.wordAt(pos); return w ? st.sliceDoc(w.from, w.to) : ''; };
  const desc = c.lg.LanguageDescription.matchFilename(c.data.languages, file.split('/').pop() ?? file);
  const sup = desc ? await desc.load().catch(() => null) : null;
  return c.st.EditorState.create({
    doc: text,
    extensions: [
      x.bp, c.cm.basicSetup, c.theme.oneDark, ...(sup ? [sup] : []), x.pauseExt,
      c.st.EditorState.languageData.of(() => [{ autocomplete: c.ac.completeAnyWord }, {
        autocomplete: (ctx: CompletionContext) => {
          const w = ctx.matchBefore(/[\w$]+/); if (!w || (w.from === w.to && !ctx.explicit) || w.to - w.from < 2) return null;
          const seen = new Set<string>(); const options = [];
          for (const sy of SYMS.get(root) ?? []) { if (seen.has(sy.nome)) continue; seen.add(sy.nome); options.push({ label: sy.nome, type: sy.tipo === 'função' ? 'function' : sy.tipo === 'classe' ? 'class' : sy.tipo === 'tipo' ? 'type' : 'variable', detail: sy.arquivo.split('/').pop(), boost: sy.arquivo === file ? 2 : 1 }); if (options.length > 3000) break; }
          return { from: w.from, options, validFor: /^[\w$]*$/ };
        },
      }]),
      c.cm.EditorView.domEventHandlers({
        mousedown: (e, v) => { if (!(e.ctrlKey || e.metaKey)) return false; const pos = v.posAtCoords({ x: e.clientX, y: e.clientY }); const w = pos == null ? '' : wordAt(v.state, pos); if (!w) return false; e.preventDefault(); HOOKS.get(id)?.goto(w); return true; },
        focus: () => { HOOKS.get(id)?.focus(file); return false; },
      }),
      c.st.EditorState.tabSize.of(2),
      c.vw.keymap.of([{ key: 'Mod-s', preventDefault: true, run: () => { HOOKS.get(id)?.save(); return true; } }, { key: 'F12', run: (v) => { const w = wordAt(v.state, v.state.selection.main.head); if (w) HOOKS.get(id)?.goto(w); return true; } }, c.cmd.indentWithTab]),
      c.cm.EditorView.updateListener.of((u) => {
        if (u.docChanged) HOOKS.get(id)?.change(file);
        if (u.transactions.some((t) => t.effects.length)) HOOKS.get(id)?.bps();
        if (u.selectionSet || u.docChanged) { const m = u.state.selection.main, ln = u.state.doc.lineAt(m.head); HOOKS.get(id)?.pos(ln.number, m.head - ln.from + 1, Math.abs(m.to - m.from)); }
      }),
      c.cm.EditorView.theme({ '&': { height: '100%', fontSize: '12.5px', backgroundColor: 'transparent' }, '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.55' }, '.cm-gutters': { backgroundColor: 'transparent', border: 'none' } }),
    ],
  });
}

/** Árvore de pastas dentro do editor (a mesma leitura do card Arquivos do projeto). */
function MiniTree({ root, atual, onOpen, onMoved, onGone }: { root: string; atual: string; onOpen: (f: string) => void; onMoved: (de: string, para: string) => void; onGone: (f: string) => void }) {
  const [ren, setRen] = useState('');
  const [nome, setNome] = useState('');
  const real = !!(desktop?.proj && root);
  const [dirs, setDirs] = useState<Record<string, ProjEntry[]>>({});
  const [open, setOpen] = useState<Set<string>>(new Set());
  const list = useCallback(async (dir: string) => {
    if (!real) { const kids = Object.keys(DEMO_FILES).filter((f) => (dir ? f.startsWith(dir + '/') : true)).map((f) => (dir ? f.slice(dir.length + 1) : f)); const names = [...new Set(kids.map((k) => k.split('/')[0]))];
      setDirs((s) => ({ ...s, [dir]: names.map((n) => { const p = dir ? `${dir}/${n}` : n, pasta = !DEMO_FILES[p]; return { nome: n, caminho: p, pasta, tamanho: 0, ext: '', pesada: false, area: pasta ? '' : demoArea(p), linguagem: '', cor: '' }; }).sort((a, b) => Number(b.pasta) - Number(a.pasta)) })); return; }
    try { const r = await desktop!.proj.list(root, dir || '.'); setDirs((s) => ({ ...s, [dir]: r })); } catch { /* pasta sumiu */ }
  }, [real, root]);
  useEffect(() => { setDirs({}); setOpen(new Set()); void list(''); }, [list]);
  const toggle = (p: string) => { const n = new Set(open); if (n.has(p)) n.delete(p); else { n.add(p); if (!dirs[p]) void list(p); } setOpen(n); };
  const rows = (dir: string, depth: number): React.ReactNode => (dirs[dir] ?? []).map((e) => (
    <div key={e.caminho}>
      <button className={`fx-row${e.pesada ? ' dim' : ''}${e.caminho === atual ? ' cur' : ''}`} style={{ paddingLeft: 6 + depth * 12 }} onClick={() => (e.pasta ? toggle(e.caminho) : onOpen(e.caminho))} title={e.caminho}>
        {e.pasta ? <span className={`fx-caret${open.has(e.caminho) ? ' on' : ''}`}><Icon name="chev-r" size={12} /></span> : <span className="fx-caret" />}
        {e.pasta ? <span className="fx-dir"><Icon name="folder" size={14} /></span> : <FileBadge file={e.nome} cor={e.cor} />}
        {ren === e.caminho ? <input className="cd-ren" autoFocus value={nome} aria-label={`Novo nome de ${e.nome}`} onClick={(ev) => ev.stopPropagation()} onChange={(ev) => setNome(ev.target.value)} onBlur={() => setRen('')}
          onKeyDown={(ev) => { ev.stopPropagation(); if (ev.key === 'Escape') setRen(''); if (ev.key === 'Enter') { const para = [...e.caminho.split('/').slice(0, -1), nome.trim()].join('/'); setRen(''); if (nome.trim() && para !== e.caminho) void desktop!.proj.rename(root, e.caminho, para).then((r) => { onMoved(e.caminho, r.caminho); void list(dir); }).catch((er) => notify(errText(er))); } }} /> : <span className="ell">{e.nome}</span>}
        {real && !e.pasta && ren !== e.caminho && <span className="cd-row-act">
          <i role="button" tabIndex={0} title="Renomear" aria-label={`Renomear ${e.nome}`} onClick={(ev) => { ev.stopPropagation(); setNome(e.nome); setRen(e.caminho); }}><Icon name="text" size={11} /></i>
          <i role="button" tabIndex={0} title="Apagar (vai para a lixeira)" aria-label={`Apagar ${e.nome}`} onClick={(ev) => { ev.stopPropagation(); void desktop!.proj.remove(root, e.caminho).then(() => { onGone(e.caminho); void list(dir); }).catch((er) => { const m = errText(er); if (m !== 'Cancelado.') notify(m); }); }}><Icon name="x" size={11} /></i>
        </span>}
      </button>
      {e.pasta && open.has(e.caminho) && rows(e.caminho, depth + 1)}
    </div>
  ));
  return <div className="cd-side nodrag nowheel">{rows('', 0)}{!(dirs['']?.length) && <div className="fx-empty">Pasta vazia.</div>}</div>;
}

type Dbg = { id: string; file: string; rodando: boolean; pausa: DbgPause | null; out: { texto: string; erro?: boolean }[]; fim: number | null | undefined };
export function CodigoBody({ id, d }: { id: string; d: DevData }) {
  const hosts = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const views = useRef<(EditorView | null)[]>([null, null]);
  const shown = useRef<string[]>(['', '']);
  const seq = useRef([0, 0]);
  const [, setTick] = useState(0); const bump = () => setTick((t) => t + 1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pos, setPos] = useState({ l: 1, c: 1, sel: 0 });
  const [fp, setFp] = useState(0);
  const [quick, setQuick] = useState<'' | 'arq' | 'sim'>('');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ arquivo: string; linha?: number; nome?: string; tipo?: string }[]>([]);
  const [dbg, setDbg] = useState<Dbg | null>(null);
  const dbgRef = useRef<Dbg | null>(null); dbgRef.current = dbg;
  const { remove, insert, update } = useCanvasActions();
  const rf = useReactFlow();
  const root = d.root ?? '';
  const real = !!(desktop?.proj && root);
  const tabs = d.tabs?.length ? d.tabs : d.file ? [d.file] : [];
  const file = d.file && tabs.includes(d.file) ? d.file : tabs[0] ?? '';
  const file2 = d.file2 && tabs.includes(d.file2) && d.file2 !== file ? d.file2 : '';
  const paneFiles = [file, file2];
  const active = (fp === 1 && file2) ? file2 : file;
  const bufs = bufsOf(id);
  const buf = bufs.get(active);
  const dirtyN = [...bufs.values()].filter((b) => b.dirty).length;
  const tree = d.tree ?? false;
  const stateOf = (f: string) => { const i = shown.current.indexOf(f); return i >= 0 && views.current[i] ? views.current[i]!.state : bufs.get(f)?.state; };

  /** Abre a interface do projeto (servidor de desenvolvimento local) num card de navegador ligado a este editor. */
  const nuvemRoot = root.startsWith('github:');
  const verInterface = async (portaCerta?: number) => {
    if (nuvemRoot) { notify('Este código está no GitHub. Depois de salvar, a prévia publicada aparece no card de Ambientes.'); return; }
    const me = rf.getNode(id);
    const ja = rf.getNodes().find((n) => n.type === 'embed' && /^http:\/\/(localhost|127\.0\.0\.1)/.test(String((n.data as { url?: string }).url ?? '')));
    if (ja) {
      // 0.22: o card de interface já existe (espaço de dev pronto): acerta a porta se o projeto subiu em outra.
      const certo = portaCerta ? `http://localhost:${portaCerta}` : '';
      if (certo && !String((ja.data as { url?: string }).url ?? '').startsWith(certo)) update(ja.id, { url: certo });
      void rf.fitView({ nodes: [{ id }, { id: ja.id }], duration: 400, maxZoom: 1, padding: 0.1 });
      return;
    }
    let porta = portaCerta || 5173;
    if (real && !portaCerta) { try { const pj = (await desktop!.proj.read(root, 'package.json')).texto; porta = /"next"|"react-scripts"|"nuxt"|"@remix-run/.test(pj) ? 3000 : /"astro"/.test(pj) ? 4321 : /"@angular\/core"/.test(pj) ? 4200 : /"vite"/.test(pj) ? 5173 : 3000; } catch { /* sem package.json */ } }
    const nid = uid();
    insert([{ id: nid, type: 'embed', position: { x: (me?.position.x ?? 0) + (me?.width ?? 640) + 80, y: me?.position.y ?? 0 }, width: 620, height: me?.height ?? 520, data: { service: 'site', url: real ? `http://localhost:${porta}` : `${window.location.origin}/exemplo-interface.html`, title: 'Interface ao vivo', root } } as TramaNode],
      [{ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { label: 'MOSTRA', tag: 'pill', color: 'verde' } } as TramaEdge]);
    notify(!real ? 'Interface de exemplo ao lado. Toque em "Editar visual" para ajustar a tela com o mouse.' : `Card da interface em localhost:${porta}. Ele espera o servidor e carrega sozinho; troque o endereço no card se a porta for outra.`);
    window.setTimeout(() => void rf.fitView({ nodes: [{ id }, { id: nid }], duration: 450, maxZoom: 1, padding: 0.1 }), 80);
  };
  /** Rodar: descobre o comando do projeto, abre um terminal já executando e a interface ao lado. */
  /** Diagnóstico do Rodar: aparece quando falta algo neste computador (gerenciador, Node) ou a porta está ocupada. */
  const [diag, setDiag] = useState<RunCmd | null>(null);
  const iniciar = (cmd: RunCmd, usar?: 'npm' | 'instalar') => {
    setDiag(null);
    const feito = usar === 'npm' && cmd.alternativa ? { ...cmd, ...cmd.alternativa } : cmd;
    const ja = rf.getNodes().find((n) => n.type === 'dev' && (n.data as DevData).kind === 'terminal' && (n.data as DevData).preset === 'rodar' && ((n.data as DevData).root ?? '') === root);
    if (ja && usar) remove(ja.id);
    if (ja && !usar) void rf.fitView({ nodes: [{ id }, { id: ja.id }], duration: 400, maxZoom: 1, padding: 0.1 });
    else {
      const me = rf.getNode(id), tid = uid();
      insert([{ id: tid, type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 480) + 40 }, width: Math.max(480, me?.width ?? 640), height: 300, data: { kind: 'terminal', title: feito.comando, preset: 'rodar', root, auto: true, ...(usar ? { usar } : {}) } as DevData } as TramaNode],
        [{ id: uid(), source: id, sourceHandle: 'b', target: tid, targetHandle: 't', type: 'flow', data: { label: 'RODA', tag: 'pill', color: 'verde' } } as TramaEdge]);
      notify(`${usar === 'instalar' && cmd.instalarGerenciador ? `${cmd.instalarGerenciador}, depois ` : ''}${feito.instalar ? `${feito.instalar} e depois ` : ''}${feito.comando} · ${cmd.motivo}.${feito.porta ? ' A interface aparece no card ao lado quando o servidor responder.' : ''}`);
    }
    if (feito.porta) window.setTimeout(() => void verInterface(feito.porta), ja && !usar ? 0 : 500);
  };
  const rodar = async () => {
    if (nuvemRoot) { notify('Este código está no GitHub: não roda neste computador. Salve e veja a prévia no card de Ambientes.'); return; }
    if (!real && !SO_EXEMPLO) { notify('Escolha a pasta do projeto primeiro.'); return; }
    let cmd: RunCmd | null = { comando: 'npm run dev', instalar: '', porta: 5173, motivo: 'exemplo' };
    if (real) { try { cmd = await desktop!.proj.run(root); } catch (e) { setErr(errText(e)); return; } }
    if (!cmd) { notify('Não reconheci como rodar este projeto. Abri um terminal para você digitar o comando.'); terminal(); return; }
    const rodando = rf.getNodes().some((n) => n.type === 'dev' && (n.data as DevData).kind === 'terminal' && (n.data as DevData).preset === 'rodar' && ((n.data as DevData).root ?? '') === root);
    // falta um programa, ou a porta já está em uso por outra coisa: mostra o que falta em vez de rodar e falhar
    if (cmd.falta || (cmd.checks && !cmd.checks.portaLivre && !rodando)) { setDiag(cmd); return; }
    iniciar(cmd);
  };
  const terminal = () => {
    const me = rf.getNode(id);
    insert([{ id: uid(), type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 480) + 40 }, width: Math.max(480, me?.width ?? 640), height: 300, data: { kind: 'terminal', title: 'Terminal', preset: 'shell', root } as DevData } as TramaNode]);
  };

  const keep = () => { for (const i of [0, 1]) { const f = shown.current[i]; if (views.current[i] && f && bufs.has(f)) bufs.get(f)!.state = views.current[i]!.state; } };
  /** Abre o arquivo como aba no lado em foco (ou só foca, se já estiver aberto do outro lado). */
  const openTab = (f: string, line?: number, pane = fp) => {
    const nt = tabs.includes(f) ? tabs : [...tabs, f];
    if (f === file) { setFp(0); update(id, { tabs: nt, line: line ?? 0, lineAt: Date.now() }); views.current[0]?.focus(); return; }
    if (f === file2) { setFp(1); update(id, { tabs: nt, line: line ?? 0, lineAt: Date.now() }); views.current[1]?.focus(); return; }
    update(id, pane === 1 && file2 ? { tabs: nt, file2: f, line: line ?? 0, lineAt: Date.now() } : { tabs: nt, file: f, line: line ?? 0, lineAt: Date.now(), title: f.split('/').pop() });
  };
  const writeBuf = async (f: string) => {
    const b = bufs.get(f), st = stateOf(f); if (!b || !st) return;
    const r = await desktop!.proj.write(root, f, st.doc.toString(), b.mtime);
    b.mtime = r.mtime; b.dirty = false;
  };
  const save = async (all = false) => {
    if (!real) { notify('Salvar funciona no app de desktop, com uma pasta de projeto aberta.'); return; }
    const alvo = all ? [...bufs.entries()].filter(([, b]) => b.dirty).map(([f]) => f) : active ? [active] : [];
    try { for (const f of alvo) await writeBuf(f); setErr(''); if (alvo.length) { notify(alvo.length > 1 ? `${alvo.length} arquivos salvos.` : `${alvo[0].split('/').pop()} salvo.`); void loadSyms(root); } } catch (e) { setErr(errText(e)); }
    bump();
  };
  const allBps = () => [...bufs.keys()].flatMap((f) => { const st = stateOf(f); return st ? bpLines(st).map((line) => ({ file: f, line })) : []; });
  const goto = (word: string) => {
    const list = (SYMS.get(root) ?? []).filter((x) => x.nome === word);
    const st = stateOf(active), here = st ? st.doc.lineAt(st.selection.main.head).number : 0;
    const alvo = list.find((x) => !(x.arquivo === active && x.linha === here)) ?? list[0];
    if (!alvo) { notify(`Não achei onde "${word}" é definido neste projeto.`); return; }
    openTab(alvo.arquivo, alvo.linha);
  };
  const live = useRef({ save, goto, allBps, paneFiles, openTab }); live.current = { save, goto, allBps, paneFiles, openTab };
  useEffect(() => {
    HOOKS.set(id, {
      change: (f) => { const b = bufsOf(id).get(f); if (b && !b.dirty) { b.dirty = true; bump(); } }, save: () => void live.current.save(), pos: (l, c, sel) => setPos({ l, c, sel }),
      goto: (w) => live.current.goto(w), focus: (f) => setFp(live.current.paneFiles[1] === f ? 1 : 0),
      bps: () => { const s = dbgRef.current; if (s && s.fim === undefined && desktop?.dbg) void desktop.dbg.cmd(s.id, 'pontos', live.current.allBps()); },
    });
    void loadSyms(root).then(bump);
    return () => { HOOKS.delete(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, root]);

  const show = useCallback(async (pane: number, f: string, force = false) => {
    const my = ++seq.current[pane];
    const c = await loadCM();
    const host = hosts[pane].current;
    if (my !== seq.current[pane]) return;
    keep();
    if (!f || !host) { views.current[pane]?.destroy(); views.current[pane] = null; shown.current[pane] = ''; bump(); return; }
    let b = force ? undefined : bufs.get(f);
    if (!b) {
      setBusy(true);
      try {
        let text = demoText(f), mtime = 0, meta: Meta = { linguagem: '', cor: '', area: demoArea(f) };
        if (real) { const r = await desktop!.proj.read(root, f); text = r.texto; mtime = r.mtime; meta = { linguagem: r.linguagem, cor: r.cor, area: r.area }; }
        const state = await makeState(c, id, root, f, text);
        if (my !== seq.current[pane]) return;
        b = { state, mtime, dirty: false, meta }; bufs.set(f, b); setErr('');
      } catch (e) { if (my === seq.current[pane]) { setErr(errText(e)); setBusy(false); views.current[pane]?.destroy(); views.current[pane] = null; shown.current[pane] = ''; } return; }
      setBusy(false);
    }
    let v = views.current[pane];
    if (!v || !host.contains(v.dom)) { v?.destroy(); host.textContent = ''; v = views.current[pane] = new c.cm.EditorView({ parent: host, state: b.state }); } else v.setState(b.state);
    shown.current[pane] = f;
    bump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, real, root]);
  useEffect(() => { void show(0, file); }, [show, file]);
  // a edição visual gravou um arquivo de estilo: mostra o código novo aqui, na linha da regra
  useEffect(() => {
    const h = (e: Event) => {
      const g = (e as CustomEvent<{ root: string; file: string; line: number }>).detail;
      if (!g || g.root !== root) return;
      if (bufsOf(id).get(g.file)?.dirty) { notify(`${g.file.split('/').pop()} tem alterações não salvas aqui no editor; recarregue para ver o que a edição visual gravou.`); return; }
      const i = shown.current.indexOf(g.file);
      const first = rf.getNodes().find((n) => n.type === 'dev' && (n.data as DevData).kind === 'codigo' && ((n.data as DevData).root ?? '') === root)?.id === id;
      if (i < 0 && !first) return;
      bufsOf(id).delete(g.file);
      if (i >= 0) void show(i, g.file, true).then(() => update(id, { line: g.line, lineAt: Date.now() } as Partial<DevData>));
      else live.current.openTab(g.file, g.line);
    };
    window.addEventListener('trama:arquivo-gravado', h);
    return () => window.removeEventListener('trama:arquivo-gravado', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, root, show]);
  useEffect(() => { void show(1, file2); }, [show, file2]);
  // ir para a linha pedida (busca, definição, depurador)
  const lineAt = (d as DevData & { lineAt?: number }).lineAt;
  useEffect(() => {
    const ln = d.line; if (!ln) return;
    // O arquivo pode ainda estar carregando (editor recém-criado): tenta até a linha existir, centraliza e destaca por 2 s.
    let t = 0, n = 0, off = false;
    const ir = () => void loadCM().then((c) => {
      if (off) return;
      const i = shown.current.indexOf(active); const v = i >= 0 ? views.current[i] : null;
      if (!v || ln > v.state.doc.lines) { if (++n < 25) t = window.setTimeout(ir, 140); return; }
      const at = v.state.doc.line(ln).from;
      v.dispatch({ selection: { anchor: at }, effects: c.cm.EditorView.scrollIntoView(at, { y: 'center' }) });
      v.focus();
      window.setTimeout(() => { try { const n0 = v.domAtPos(at).node; const el = (n0.nodeType === 1 ? (n0 as HTMLElement) : n0.parentElement)?.closest('.cm-line'); if (el) { el.classList.add('cd-alvo'); window.setTimeout(() => el.classList.remove('cd-alvo'), 2200); } } catch { /* linha fora da tela */ } }, 60);
    });
    t = window.setTimeout(ir, 140);
    return () => { off = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.line, lineAt, active]);
  useEffect(() => () => { keep(); for (const i of [0, 1]) { views.current[i]?.destroy(); views.current[i] = null; shown.current[i] = ''; } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const closeTab = (f: string, semPerguntar = false) => {
    const b = bufs.get(f);
    if (!semPerguntar && b?.dirty) {
      // a resposta demora: quem fecha é a versão da tela que estiver valendo na hora do "sim"
      void perguntar({ titulo: `Fechar ${f.split('/').pop()} sem salvar?`, detalhe: 'O que mudou neste arquivo se perde.', botao: 'Fechar sem salvar', perigo: true, icone: 'doc' }).then((sim) => { if (sim) fecharAba.current(f, true); });
      return;
    }
    const i = shown.current.indexOf(f); if (i >= 0) shown.current[i] = '';
    bufs.delete(f);
    const at = tabs.indexOf(f), rest = tabs.filter((t) => t !== f);
    if (f === file2) { setFp(0); update(id, { tabs: rest, file2: '' }); return; }
    const livre = rest.filter((t) => t !== file2);
    update(id, f === file ? { tabs: rest, file: livre[Math.min(at, livre.length - 1)] ?? (file2 || ''), ...(livre.length ? {} : { file2: '' }), line: 0 } : { tabs: rest });
  };
  const fecharAba = useRef(closeTab); useEffect(() => { fecharAba.current = closeTab; });
  /** Divide o editor: o arquivo vai para o lado direito do mesmo card. */
  const dividir = (f: string) => {
    if (file2) { setFp(0); update(id, { file2: '' }); return; }
    const outro = tabs.find((t) => t !== f);
    if (!outro) { notify('Abra mais um arquivo (Ctrl+P) para dividir o editor em dois.'); return; }
    update(id, f === file ? { file: outro, file2: f } : { file2: f }); setFp(1);
  };
  /** Solta a aba num card só dela, ao lado. */
  const separar = (f: string) => {
    if (bufs.get(f)?.dirty) { notify('Salve o arquivo antes de separar em outro card.'); return; }
    const me = rf.getNode(id), nid = uid();
    insert([{ id: nid, type: 'dev', position: { x: (me?.position.x ?? 0) + (me?.width ?? 640) + 60, y: me?.position.y ?? 0 }, width: 600, height: me?.height ?? 480, data: { kind: 'codigo', title: f.split('/').pop() ?? f, root, file: f, tabs: [f] } as DevData } as TramaNode],
      [{ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { color: 'cinza', dashed: true } } as TramaEdge]);
    if (tabs.length > 1) closeTab(f);
  };
  const moved = (de: string, para: string) => {
    if (!tabs.includes(de)) return;
    if (bufs.get(de)?.dirty) notify('O arquivo renomeado tinha alterações não salvas: elas foram descartadas.');
    bufs.delete(de); const i = shown.current.indexOf(de); if (i >= 0) shown.current[i] = '';
    update(id, { tabs: tabs.map((t) => (t === de ? para : t)), ...(file === de ? { file: para } : {}), ...(file2 === de ? { file2: para } : {}) });
    void loadSyms(root);
  };
  const criar = async (f: string) => {
    try { await desktop!.proj.read(root, f); } catch { try { await desktop!.proj.write(root, f, ''); } catch (e) { setErr(errText(e)); setQuick(''); return; } }
    openTab(f); setQuick('');
  };
  const cycle = (dir: number) => { const l = tabs.filter((t) => t !== (fp === 1 ? file : file2)); if (l.length > 1) openTab(l[(l.indexOf(active) + dir + l.length) % l.length]); };
  /** Pede à IA do trama para explicar o trecho selecionado (ou o arquivo), em linguagem simples. */
  const explicar = () => {
    const st = stateOf(active); if (!st) return;
    const m = st.selection.main, sel = m.from !== m.to ? st.sliceDoc(m.from, m.to) : st.doc.toString();
    useChatUI.getState().ask(`Explique em português simples, para quem está começando, o que este código faz, passo a passo, e aponte qualquer risco ou erro que você notar.\n\nArquivo: ${active}\n\n\`\`\`\n${sel.slice(0, 7000)}\n\`\`\``);
  };

  /* ---------- depurador ---------- */
  useEffect(() => {
    if (!desktop?.dbg) return;
    return desktop.dbg.onEvent((sid, ev) => setDbg((s) => {
      if (!s || s.id !== sid) return s;
      if (ev.tipo === 'saida') return { ...s, out: [...s.out, { texto: ev.texto, erro: ev.erro }].slice(-300) };
      if (ev.tipo === 'pausa') return { ...s, rodando: false, pausa: ev };
      if (ev.tipo === 'rodando') return { ...s, rodando: true, pausa: null };
      return { ...s, rodando: false, pausa: null, fim: ev.codigo };
    }));
  }, []);
  const pausa = dbg?.pausa ?? null;
  useEffect(() => { if (pausa) openTab(pausa.arquivo, pausa.linha); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pausa]);
  useEffect(() => {
    if (!extra) return;
    for (const i of [0, 1]) { const v = views.current[i]; if (v) v.dispatch({ effects: extra.pause.of(pausa && shown.current[i] === pausa.arquivo ? pausa.linha : null) }); }
  });
  const depurar = async () => {
    if (real && !/\.(m?js|cjs|m?ts)$/.test(active)) { notify('O depurador roda arquivos JavaScript e TypeScript (.js, .mjs, .cjs, .ts). Para o resto, use o terminal.'); return; }
    if (!real && !SO_EXEMPLO) { notify('Escolha a pasta do projeto primeiro.'); return; }
    if (!real || !desktop?.dbg) {   // exemplo no navegador
      const st = stateOf(active), ln = (st && bpLines(st)[0]) || 3;
      setDbg({ id: 'demo', file: active, rodando: false, fim: undefined, out: [{ texto: 'Exemplo: no app de desktop, o programa roda de verdade e para nas bolinhas vermelhas.\n' }], pausa: { tipo: 'pausa', arquivo: active, linha: ln, motivo: 'parada', pilha: [{ fn: 'calcularTotal', arquivo: active, linha: ln }, { fn: '(início)', arquivo: active, linha: 1 }], vars: [{ nome: 'itens', valor: 'Array(3)', onde: 'aqui' }, { nome: 'desconto', valor: '0.1', onde: 'aqui' }, { nome: 'total', valor: '269.1', onde: 'aqui' }] } });
      return;
    }
    if (dirtyN) await save(true);
    try { const r = await desktop.dbg.start(root, active, allBps()); setDbg({ id: r.id, file: active, rodando: true, pausa: null, out: [], fim: undefined }); } catch (e) { setErr(errText(e)); }
  };
  const cmd = (c: 'continuar' | 'passo' | 'entrar' | 'sair' | 'parar') => {
    if (!dbg) return;
    if (dbg.id === 'demo') { setDbg(c === 'parar' || c === 'continuar' ? { ...dbg, pausa: null, fim: 0, out: [...dbg.out, { texto: 'total 269.1\n' }] } : { ...dbg, pausa: dbg.pausa && { ...dbg.pausa, linha: dbg.pausa.linha + 1, pilha: dbg.pausa.pilha.map((p, i) => (i ? p : { ...p, linha: p.linha + 1 })) } }); return; }
    void desktop!.dbg.cmd(dbg.id, c).catch(() => undefined);
  };

  useEffect(() => {
    if (!quick) return;
    const t = q.trim().toLowerCase();
    if (quick === 'sim') { setFound((SYMS.get(root) ?? []).filter((x) => x.nome.toLowerCase().includes(t)).sort((a, b) => Number(b.nome.toLowerCase().startsWith(t)) - Number(a.nome.toLowerCase().startsWith(t))).slice(0, 40)); return; }
    if (!real) { setFound(Object.keys(DEMO_FILES).filter((f) => f.toLowerCase().includes(t)).map((arquivo) => ({ arquivo }))); return; }
    if (t.length < 2) { setFound([]); return; }
    const h = window.setTimeout(() => void desktop!.proj.search(root, t).then((r) => setFound([...new Set(r.filter((x) => !x.linha).map((x) => x.arquivo))].slice(0, 30).map((arquivo) => ({ arquivo })))).catch(() => setFound([])), 220);
    return () => window.clearTimeout(h);
  }, [q, quick, real, root]);
  const abrirQuick = (m: 'arq' | 'sim') => { setQ(''); setQuick(m); };
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === 'Escape' && quick) { setQuick(''); views.current[fp]?.focus(); return; }
    if (mod && k === 'p') { e.preventDefault(); abrirQuick(e.shiftKey ? 'sim' : 'arq'); }
    else if (mod && k === 't') { e.preventDefault(); abrirQuick('sim'); }
    else if (mod && k === 'w') { e.preventDefault(); if (active) closeTab(active); }
    else if (mod && k === 'b') { e.preventDefault(); update(id, { tree: !tree }); }
    else if (mod && k === '\\') { e.preventDefault(); if (active) dividir(active); }
    else if (mod && k === 's') { e.preventDefault(); void save(e.shiftKey); }
    else if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); cycle(e.shiftKey ? -1 : 1); }
    else if (e.key === 'F5') { e.preventDefault(); if (dbg?.pausa) cmd('continuar'); else void depurar(); }
    else if (e.key === 'F10' && dbg?.pausa) { e.preventDefault(); cmd('passo'); }
    else if (e.key === 'F11' && dbg?.pausa) { e.preventDefault(); cmd(e.shiftKey ? 'sair' : 'entrar'); }
  };
  const am = AREA_META[buf?.meta.area ?? ''];
  const recarregar = async () => {
    if (buf?.dirty && !(await perguntar({ titulo: `Recarregar ${active.split('/').pop()} do disco?`, detalhe: 'O que mudou aqui e não foi salvo se perde.', botao: 'Recarregar', perigo: true, icone: 'history' }))) return;
    void show(shown.current.indexOf(active) === 1 ? 1 : 0, active, true);
  };
  const lang = buf?.meta.linguagem || (active ? iconOf(active)?.title : '') || 'Texto';
  const vivo = dbg && dbg.fim === undefined;
  useEffect(() => { EDITORES.set(id, { root, porSalvar: () => [...bufsOf(id)].filter(([, b]) => b.dirty).map(([f]) => f), largar: () => { if (vivo) cmd('parar'); BUFS.delete(id); } }); });
  return (
    <div className="cd" onKeyDown={onKey} onKeyUp={stop} onPaste={stop} onCopy={stop} onCut={stop} onContextMenu={stop}>
      <div className="cd-hd">
        <button className={`cd-btn${tree ? ' on' : ''}`} title="Mostrar ou esconder as pastas (Ctrl+B)" aria-label="Pastas" aria-pressed={tree} onClick={() => update(id, { tree: !tree })}><Icon name="panel" size={14} /></button>
        <span className="cd-name"><b className="ell">{nuvemRoot ? root.slice(7).replace('@', ' · ') : root.startsWith('frota:') ? 'Cópia do agente' : root ? root.split(/[\\/]/).pop() : 'Editor de código'}</b><small className="ell" title={active}>{active || 'Nenhum arquivo aberto'}</small></span>
        {am && <span className="cd-area" style={{ color: am.cor, borderColor: am.cor }}>{am.tag}</span>}
        <button className="cd-btn" title="Abrir arquivo pelo nome (Ctrl+P) · função ou classe (Ctrl+T)" aria-label="Abrir arquivo pelo nome" onClick={() => abrirQuick('arq')}><Icon name="search" size={14} /></button>
        {active && <button className={`cd-btn${file2 ? ' on' : ''}`} title={file2 ? 'Juntar de novo (Ctrl+\\)' : 'Dividir em dois lados (Ctrl+\\)'} aria-label="Dividir o editor" aria-pressed={!!file2} onClick={() => dividir(active)}><Icon name="grid" size={14} /></button>}
        {active && <button className="cd-btn" title="Explicar este código com a IA (ou só o trecho selecionado)" aria-label="Explicar com a IA" onClick={explicar}><Icon name="spark" size={14} /></button>}
        {active && <button className={`cd-btn${vivo ? ' on' : ''}`} title="Rodar passo a passo (F5): para nas bolinhas vermelhas (clique no número da linha para marcar)" aria-label="Depurar" onClick={() => void depurar()}><Icon name="route" size={14} /></button>}
        <button className="cd-btn" title="Terminal nesta pasta" aria-label="Terminal nesta pasta" onClick={terminal}><Icon name="terminal" size={14} /></button>
        <button className="cd-btn cd-run" title="Rodar o projeto: o trama descobre o comando certo, abre o terminal e a interface" aria-label="Rodar o projeto" onClick={() => void rodar()}><Icon name="play" size={14} /></button>
        <button className="cd-btn" title="Ver a interface ao lado (navegador no localhost)" aria-label="Ver a interface" onClick={() => void verInterface()}><Icon name="globe" size={14} /></button>
        {active && <button className="cd-btn" title="Recarregar este arquivo do disco" aria-label="Recarregar" onClick={() => void recarregar()}><Icon name="history" size={14} /></button>}
        <button className={`cd-save${dirtyN ? ' on' : ''}`} onClick={() => void save(dirtyN > 1)} disabled={!dirtyN} title={dirtyN > 1 ? 'Salvar todos (Ctrl+Shift+S)' : 'Salvar (Ctrl+S)'}>{dirtyN > 1 ? `Salvar ${dirtyN}` : 'Salvar'}</button>
        <ExpandBtn id={id} />
        <button className="cd-btn" title="Fechar o card" aria-label="Fechar" onClick={() => { void podeFechar([id]).then((sim) => { if (sim) remove(id); }); }}><Icon name="x" size={14} /></button>
      </div>
      <div className="cd-tabs nodrag nowheel" role="tablist" aria-label="Arquivos abertos" onWheel={(e) => { e.currentTarget.scrollLeft += e.deltaY + e.deltaX; }}>
        {tabs.map((t) => {
          const b = bufs.get(t);
          return (
            <div key={t} className={`cd-tab${t === active ? ' on' : t === file || t === file2 ? ' vis' : ''}${b?.dirty ? ' dirty' : ''}`} role="tab" aria-selected={t === active} title={t} onClick={() => openTab(t)} onAuxClick={(e) => { if (e.button === 1) closeTab(t); }}>
              <FileBadge file={t} />
              <span className="ell">{t.split('/').pop()}</span>
              {t === active && <button className="cd-tab-x pop" title="Separar em outro card" aria-label={`Separar ${t} em outro card`} onClick={(e) => { e.stopPropagation(); separar(t); }}><Icon name="open" size={11} /></button>}
              <button className="cd-tab-x" title="Fechar (Ctrl+W)" aria-label={`Fechar ${t}`} onClick={(e) => { e.stopPropagation(); closeTab(t); }}>{b?.dirty ? <i /> : <Icon name="x" size={11} />}</button>
            </div>
          );
        })}
        <button className="cd-tab-add" title="Abrir outro arquivo (Ctrl+P)" aria-label="Abrir outro arquivo" onClick={() => abrirQuick('arq')}><Icon name="plus" size={13} /></button>
      </div>
      {diag && (
        <div className="cd-diag nodrag">
          <b>{diag.falta ? `Falta ${diag.falta === 'node' ? 'o Node.js' : `o ${diag.falta}`} neste computador` : `A porta ${diag.porta} já está em uso`}</b>
          <ul>
            {diag.checks?.node != null && <li className={diag.checks.node ? 'ok' : 'no'}>Node.js {diag.checks.node ? 'instalado' : 'não encontrado'}</li>}
            {diag.checks?.gerenciador != null && <li className={diag.checks.gerenciador ? 'ok' : 'no'}>{diag.gerenciador} {diag.checks.gerenciador ? 'instalado' : 'não encontrado (o projeto usa este gerenciador)'}</li>}
            {diag.checks?.dependencias != null && <li className={diag.checks.dependencias ? 'ok' : 'av'}>Dependências {diag.checks.dependencias ? 'instaladas' : 'ainda não instaladas (o trama instala antes de rodar)'}</li>}
            {diag.checks && <li className={diag.checks.portaLivre ? 'ok' : 'no'}>Porta {diag.porta} {diag.checks.portaLivre ? 'livre' : 'ocupada: talvez o projeto já esteja rodando em outro terminal'}</li>}
          </ul>
          <div>
            {diag.falta && diag.falta !== 'node' && diag.alternativa && <button className="op-btn p" onClick={() => iniciar(diag, 'npm')} title={`${diag.alternativa.instalar ? diag.alternativa.instalar + ' e depois ' : ''}${diag.alternativa.comando}`}>Usar npm</button>}
            {diag.falta && diag.falta !== 'node' && diag.instalarGerenciador && <button className="op-btn" onClick={() => iniciar(diag, 'instalar')} title={diag.instalarGerenciador}>Instalar {diag.falta} e rodar</button>}
            {diag.falta === 'node' && <button className="op-btn p" onClick={() => void abrirLink('https://nodejs.org/pt/download')}>Baixar o Node.js</button>}
            {!diag.falta && <button className="op-btn p" onClick={() => { setDiag(null); void verInterface(diag.porta); }}>Ver a interface nessa porta</button>}
            {!diag.falta && <button className="op-btn" onClick={() => iniciar(diag)}>Rodar mesmo assim</button>}
            <button className="op-btn" onClick={() => setDiag(null)}>Fechar</button>
          </div>
        </div>
      )}
      {err && <div className="cd-err">{err}</div>}
      <div className="cd-main">
        {tree && <MiniTree root={root} atual={active} onOpen={(f) => openTab(f)} onMoved={moved} onGone={(f) => { if (tabs.includes(f)) closeTab(f, true); void loadSyms(root); }} />}
        <div className={`cd-body nodrag nowheel${file2 && fp === 0 ? ' foco' : ''}`} ref={hosts[0]} style={{ display: file ? undefined : 'none' }} onPointerDown={() => setFp(0)} />
        {file2 && <div className={`cd-body cd-body2 nodrag nowheel${fp === 1 ? ' foco' : ''}`} ref={hosts[1]} onPointerDown={() => setFp(1)} />}
        {!file && (
          <div className="cd-vazio nodrag">
            <Icon name="terminal" size={22} />
            <b>Nenhum arquivo aberto</b>
            <span>Ctrl+P abre pelo nome · Ctrl+B mostra as pastas</span>
            <button className="cd-save on" onClick={() => abrirQuick('arq')}>Abrir arquivo</button>
          </div>
        )}
      </div>
      {dbg && (
        <div className="cd-dbg nodrag nowheel">
          <div className="cd-dbg-bar">
            <b>{dbg.pausa ? (dbg.pausa.motivo === 'erro' ? 'Parou num erro' : 'Pausado') : vivo ? 'Rodando…' : dbg.fim === 0 ? 'Terminou sem erro' : `Terminou com erro (código ${dbg.fim ?? '?'})`}</b>
            {dbg.pausa && <small className="ell">{dbg.pausa.arquivo}:{dbg.pausa.linha}</small>}
            <span style={{ flex: 1 }} />
            {dbg.pausa && <><button className="op-btn" onClick={() => cmd('continuar')} title="Continuar até a próxima parada (F5)">Continuar</button><button className="op-btn" onClick={() => cmd('passo')} title="Próxima linha (F10)">Próxima linha</button><button className="op-btn" onClick={() => cmd('entrar')} title="Entrar na função (F11)">Entrar</button><button className="op-btn" onClick={() => cmd('sair')} title="Sair da função (Shift+F11)">Sair</button></>}
            {vivo ? <button className="op-btn" onClick={() => cmd('parar')}>Parar</button> : <button className="op-btn" onClick={() => void depurar()}>Rodar de novo</button>}
            <button className="cd-btn" title="Fechar o painel" aria-label="Fechar o depurador" onClick={() => { if (vivo) cmd('parar'); setDbg(null); }}><Icon name="x" size={13} /></button>
          </div>
          <div className="cd-dbg-bd">
            {dbg.pausa && <div className="cd-dbg-vars"><small>VARIÁVEIS</small>{dbg.pausa.vars.map((v) => <div key={v.nome} className={v.onde === 'aqui' ? '' : 'fora'}><code>{v.nome}</code><span className="ell" title={v.valor}>{v.valor}</span></div>)}{!dbg.pausa.vars.length && <em>Nenhuma variável neste ponto.</em>}
              <small>CAMINHO ATÉ AQUI</small>{dbg.pausa.pilha.map((p, i) => <button key={i} onClick={() => openTab(p.arquivo, p.linha)}><code>{p.fn}</code><span className="ell">{p.arquivo.split('/').pop()}:{p.linha}</span></button>)}</div>}
            <pre className="cd-dbg-out">{dbg.out.map((o, i) => <span key={i} className={o.erro ? 'e' : ''}>{o.texto}</span>)}{!dbg.out.length && <em>{vivo ? 'Sem saída ainda. Clique no número de uma linha para marcar a bolinha vermelha: o programa para ali.' : 'O programa não escreveu nada.'}</em>}</pre>
          </div>
        </div>
      )}
      {busy && <div className="cd-load"><span /><span /><span /></div>}
      {quick && (
        <div className="cd-quick nodrag nowheel" onPointerDown={(e) => { if (e.target === e.currentTarget) setQuick(''); }}>
          <div className="cd-quick-in">
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={quick === 'sim' ? 'Nome da função, classe ou tipo' : 'Nome do arquivo'} aria-label={quick === 'sim' ? 'Ir para função ou classe' : 'Abrir arquivo pelo nome'} onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) { openTab(found[0].arquivo, found[0].linha); setQuick(''); } }} />
            <div className="cd-quick-ls">
              {found.map((f, i) => <button key={i} className="fx-row" onClick={() => { openTab(f.arquivo, f.linha); setQuick(''); }}><FileBadge file={f.arquivo} /><span className="ell">{f.nome ?? f.arquivo.split('/').pop()}</span><small className="ell">{f.nome ? `${f.tipo} · ${f.arquivo}:${f.linha}` : f.arquivo.split('/').slice(0, -1).join('/')}</small></button>)}
              {!found.length && <div className="fx-empty">{quick === 'arq' && real && q.trim().length < 2 ? 'Digite pelo menos 2 letras.' : 'Nada encontrado.'}</div>}
              {quick === 'arq' && real && /^[\w@()[\] .-]+(\/[\w@()[\] .-]+)*\.[\w]+$/.test(q.trim()) && !found.some((f) => f.arquivo === q.trim()) && <button className="fx-row novo" onClick={() => void criar(q.trim())}><Icon name="plus" size={13} /><span className="ell">Criar o arquivo {q.trim()}</span></button>}
            </div>
          </div>
        </div>
      )}
      <div className="cd-ft"><span>{lang}<em>Ln {pos.l}, Col {pos.c}{pos.sel ? ` (${pos.sel} selecionados)` : ''}</em>{tabs.length > 1 && <em>{tabs.length} abas</em>}</span><span>{real ? 'Ctrl+clique vai para a definição · F5 roda passo a passo' : 'Exemplo (abra uma pasta no app)'}</span></div>
    </div>
  );
}

export function useOpenFile(id: string, root: string) {
  const rf = useReactFlow();
  const { insert, update } = useCanvasActions();
  return (file: string, line?: number, novo?: boolean) => {
    const eds = rf.getNodes().filter((n) => n.type === 'dev' && (n.data as DevData).kind === 'codigo' && ((n.data as DevData).root ?? '') === root);
    const tabsOf = (n: TramaNode) => { const x = n.data as DevData; return x.tabs?.length ? x.tabs : x.file ? [x.file] : []; };
    const has = eds.find((n) => tabsOf(n as TramaNode).includes(file)) ?? (novo ? undefined : eds[0]);
    if (has) {
      const t = tabsOf(has as TramaNode);
      update(has.id, { tabs: t.includes(file) ? t : [...t, file], file, line: line ?? 0, lineAt: Date.now() } as Partial<DevData>);
      void rf.fitView({ nodes: [{ id: has.id }], duration: 400, maxZoom: 1, padding: 0.25 });
      return;
    }
    const me = rf.getNode(id);
    const nid = uid();
    insert([{ id: nid, type: 'dev', position: { x: (me?.position.x ?? 0) + (me?.width ?? 300) + 70 + (eds.length % 4) * 48, y: (me?.position.y ?? 0) + (eds.length % 4) * 48 }, width: 760, height: 520, data: { kind: 'codigo', title: file.split('/').pop() ?? file, root, file, tabs: [file], line } as DevData } as TramaNode],
      [{ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { color: 'cinza', dashed: true } } as TramaEdge]);
    window.setTimeout(() => void rf.fitView({ nodes: [{ id: nid }], duration: 450, maxZoom: 1, padding: 0.3 }), 80);
  };
}

/* ---------- Arquivos do projeto ---------- */
const DEMO_GIT: ProjGit = { ramo: 'main', aFrente: 1, atras: 0, remoto: true, total: 3, arquivos: [{ st: 'M', file: 'App.tsx', segredo: false }, { st: '?', file: 'api.py', segredo: false }, { st: '?', file: '.env.local', segredo: true }] };
const DEMO_TREE: ProjEntry[] = [
  { nome: 'src', caminho: 'src', pasta: true, tamanho: 0, ext: '', pesada: false, area: '', linguagem: '', cor: '' },
  { nome: 'server', caminho: 'server', pasta: true, tamanho: 0, ext: '', pesada: false, area: '', linguagem: '', cor: '' },
  { nome: 'App.tsx', caminho: 'App.tsx', pasta: false, tamanho: 2100, ext: 'tsx', pesada: false, area: 'front', linguagem: 'TypeScript (React)', cor: '#3178C6' },
  { nome: 'api.py', caminho: 'api.py', pasta: false, tamanho: 900, ext: 'py', pesada: false, area: 'back', linguagem: 'Python', cor: '#3776AB' },
  { nome: 'schema.sql', caminho: 'schema.sql', pasta: false, tamanho: 640, ext: 'sql', pesada: false, area: 'dados', linguagem: 'SQL', cor: '#E38C00' },
  { nome: 'package.json', caminho: 'package.json', pasta: false, tamanho: 800, ext: 'json', pesada: false, area: 'config', linguagem: 'JSON', cor: '#8A8F98' },
];
export function ArquivosBody({ id, d }: { id: string; d: DevData }) {
  const { update, insert } = useCanvasActions();
  const rf = useReactFlow();
  const root = d.root ?? '';
  const real = !!(desktop?.proj && root);
  const [dirs, setDirs] = useState<Record<string, ProjEntry[]>>({});
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ arquivo: string; linha: number; trecho: string }[] | null>(null);
  const openFile = useOpenFile(id, root);
  const list = useCallback(async (dir: string) => {
    // 0.21: os arquivos de exemplo só aparecem no navegador. No app, sem pasta, o card fica vazio de verdade.
    if (!real) { setDirs((s) => ({ ...s, [dir]: dir === '' && !desktop?.proj ? DEMO_TREE : [] })); return; }
    try { const r = await desktop!.proj.list(root, dir || '.'); setDirs((s) => ({ ...s, [dir]: r })); setErr(''); } catch (e) { setErr(errText(e)); }
  }, [real, root]);
  useEffect(() => { setDirs({}); setOpen(new Set()); void list(''); }, [list]);
  useEffect(() => {
    if (!real || q.trim().length < 2) { setHits(null); return; }
    const t = window.setTimeout(() => void desktop!.proj.search(root, q).then(setHits).catch(() => setHits([])), 320);
    return () => window.clearTimeout(t);
  }, [q, real, root]);
  const toggle = (e: ProjEntry) => {
    const n = new Set(open);
    if (n.has(e.caminho)) n.delete(e.caminho); else { n.add(e.caminho); if (!dirs[e.caminho]) void list(e.caminho); }
    setOpen(n);
  };
  const [git, setGit] = useState<ProjGit | null>(null);
  const [gitOpen, setGitOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [gitBusy, setGitBusy] = useState(false);
  const loadGit = useCallback(() => {
    if (!real) { setGit(root || desktop?.proj ? null : DEMO_GIT); return; }
    void desktop!.proj.git(root).then(setGit).catch(() => setGit(null));
  }, [real, root]);
  useEffect(() => { loadGit(); if (!real) return; const t = window.setInterval(loadGit, 8000); window.addEventListener('focus', loadGit); return () => { window.clearInterval(t); window.removeEventListener('focus', loadGit); }; }, [loadGit, real]);
  const gitDo = async (f: () => Promise<ProjGit>, ok: string) => {
    if (!real) { notify('Gravar e enviar funcionam no app de desktop, com a pasta do projeto aberta.'); return; }
    setGitBusy(true);
    try { setGit(await f()); setErr(''); notify(ok); } catch (e) { setErr(errText(e)); } finally { setGitBusy(false); }
  };
  const [dif, setDif] = useState<{ file: string; patch: string } | null>(null);
  const [pts, setPts] = useState<ProjPoint[]>([]);
  const loadPts = useCallback(() => { if (real) void desktop!.proj.points(root).then(setPts).catch(() => setPts([])); else setPts(root || !SO_EXEMPLO ? [] : [{ id: 'demo', sha: 'a1b2c3d', quando: new Date(Date.now() - 25 * 60000).toISOString(), nome: 'Antes de pedir o checkout para a IA' }]); }, [real, root]);
  useEffect(() => { if (gitOpen) loadPts(); }, [gitOpen, loadPts]);
  const verDif = async (f: string) => {
    if (dif?.file === f) { setDif(null); return; }
    if (!real && !SO_EXEMPLO) return;
    if (!real) { setDif({ file: f, patch: '@@ -3,4 +3,5 @@\n export function App() {\n-  return <Loja />;\n+  const tema = useTema();\n+  return <Loja tema={tema} />;\n }' }); return; }
    try { const r = await desktop!.proj.diff(root, f); setDif({ file: f, patch: r.patch }); } catch (e) { setErr(errText(e)); }
  };
  const guardar = async () => {
    if (!real) { notify('Pontos de restauração funcionam no app de desktop, com a pasta do projeto aberta.'); return; }
    const h = new Date(); setGitBusy(true);
    try { setPts(await desktop!.proj.point(root, msg.trim() || `Ponto das ${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')}`)); notify('Ponto guardado. Se algo quebrar, é só voltar para ele.'); } catch (e) { setErr(errText(e)); } finally { setGitBusy(false); }
  };
  const chaves = async () => {
    if (!real) { notify('Preencher chaves funciona no app de desktop, com a pasta do projeto aberta.'); return; }
    try { const r = await desktop!.proj.env(root); openFile(r.arquivo); notify(`${r.criado ? 'Criei o .env a partir do exemplo. ' : ''}Preencha os valores e salve com Ctrl+S.${r.protegido ? ' Coloquei o .env no .gitignore para ele não ir para o GitHub.' : ''}`); void list(''); } catch (e) { setErr(errText(e)); }
  };
  const pick = async () => { const r = desktop?.proj ? await desktop.proj.pick() : null; if (r) update(id, { root: r, title: r.split(/[\\/]/).pop() || 'Projeto' }); else if (!desktop) notify('Abrir uma pasta funciona no app de desktop.'); };
  const terminal = () => {
    const me = rf.getNode(id);
    insert([{ id: uid(), type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 520) + 40 }, width: 560, height: 340, data: { kind: 'terminal', title: 'Terminal', preset: 'shell', root } as DevData } as TramaNode]);
  };
  const rows = (dir: string, depth: number): React.ReactNode => (dirs[dir] ?? []).map((e) => (
    <div key={e.caminho}>
      <button className={`fx-row${e.pesada ? ' dim' : ''}`} style={{ paddingLeft: 10 + depth * 14 }} onClick={(ev) => (e.pasta ? toggle(e) : openFile(e.caminho, undefined, ev.altKey))} title={e.pasta ? e.caminho : `${e.caminho}\nAlt+clique abre num card separado`}>
        {e.pasta ? <span className={`fx-caret${open.has(e.caminho) ? ' on' : ''}`}><Icon name="chev-r" size={12} /></span> : <span className="fx-caret" />}
        {e.pasta ? <span className="fx-dir"><Icon name="folder" size={14} /></span> : <FileBadge file={e.nome} cor={e.cor} />}
        <span className="ell">{e.nome}</span>
        {!e.pasta && AREA_META[e.area] && <i className="fx-dot" style={{ background: AREA_META[e.area].cor }} title={AREA_META[e.area].nome} />}
      </button>
      <AnimatePresence initial={false}>
        {e.pasta && open.has(e.caminho) && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.16 }} style={{ overflow: 'hidden' }}>{rows(e.caminho, depth + 1)}{dirs[e.caminho] && !dirs[e.caminho].length && <div className="fx-empty" style={{ paddingLeft: 34 + depth * 14 }}>vazia</div>}</motion.div>}
      </AnimatePresence>
    </div>
  ));
  return (
    <div className="fx" onKeyDown={stop}>
      <div className="cd-hd">
        <span className="cd-badge" style={{ background: '#F59E0B' }}><Icon name="folder" size={12} /></span>
        <span className="cd-name"><b className="ell">{d.title || 'Arquivos do projeto'}</b><small className="ell" title={root}>{root || (desktop?.proj ? 'Nenhuma pasta aberta' : 'Exemplo: abra uma pasta no app de desktop')}</small></span>
        <button className="cd-btn" title="Preencher chaves do projeto (.env)" aria-label="Preencher chaves" onClick={() => void chaves()}><Icon name="plug" size={14} /></button>
        {root && <button className="cd-btn" title="Terminal nesta pasta" aria-label="Terminal nesta pasta" onClick={terminal}><Icon name="terminal" size={14} /></button>}
        <button className="cd-btn" title="Atualizar" aria-label="Atualizar" onClick={() => { setDirs({}); void list(''); open.forEach((p) => void list(p)); }}><Icon name="history" size={14} /></button>
        <button className="cd-btn" title="Escolher pasta" aria-label="Escolher pasta" onClick={() => void pick()}><Icon name="folder" size={14} /></button>
        <ExpandBtn id={id} />
      </div>
      <label className="fx-search nodrag"><Icon name="search" size={13} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar arquivo ou texto" aria-label="Buscar no projeto" /></label>
      {err && <div className="cd-err">{err}</div>}
      <div className="fx-list nodrag nowheel">
        {hits ? (hits.length ? hits.map((h, i) => (
          <button key={i} className="fx-hit" onClick={() => openFile(h.arquivo, h.linha || undefined)}><FileBadge file={h.arquivo} /><span><b className="ell">{h.arquivo}{h.linha ? `:${h.linha}` : ''}</b>{h.trecho && <small className="ell">{h.trecho}</small>}</span></button>
        )) : <div className="fx-empty">Nada encontrado.</div>) : rows('', 0)}
        {!root && desktop?.proj && <div className="fx-vazio"><p>Nenhuma pasta aberta. Escolha a pasta do seu projeto para ver os arquivos de verdade.</p><button className="fx-pick" onClick={() => void pick()}><Icon name="folder" size={15} />Escolher pasta do projeto</button></div>}
      </div>
      {git && (
        <div className={`fx-git nodrag nowheel${gitOpen ? ' on' : ''}`}>
          <button className="fx-git-hd" onClick={() => setGitOpen(!gitOpen)} aria-expanded={gitOpen}>
            <span className="fx-caret on" style={{ transform: gitOpen ? 'rotate(90deg)' : 'rotate(-90deg)' }}><Icon name="chev-r" size={12} /></span>
            <b className="ell">{git.ramo || 'sem ramo'}</b>
            {git.total > 0 ? <em>{git.total} {git.total === 1 ? 'alteração' : 'alterações'}</em> : <small>tudo gravado</small>}
            {git.aFrente > 0 && <em className="up">↑{git.aFrente}</em>}
          </button>
          {gitOpen && (
            <div className="fx-git-bd">
              <div className="fx-git-ls">
                {git.arquivos.map((a) => (
                  <div key={a.file}>
                    <button className={`fx-row${dif?.file === a.file ? ' cur' : ''}`} onClick={() => void verDif(a.file)} aria-expanded={dif?.file === a.file} title={a.segredo ? 'Parece guardar chaves: não vai para o commit' : 'Ver o que mudou neste arquivo'}><i className={`fx-st s-${a.st[0] === '?' ? 'n' : a.st[0].toLowerCase()}`}>{a.st[0] === '?' ? 'N' : a.st[0]}</i><FileBadge file={a.file} /><span className="ell">{a.file}</span>{a.segredo && <em className="fx-sec">chave</em>}</button>
                    {dif?.file === a.file && (
                      <div className="fx-dif">
                        <pre className="ss-diff">{dif.patch ? dif.patch.split('\n').map((l, i) => <span key={i} className={l.startsWith('@@') ? 'h' : l.startsWith('+') ? 'a' : l.startsWith('-') ? 'd' : ''}>{l || ' '}</span>) : <span className="h">Sem diferença de texto para mostrar.</span>}</pre>
                        <div className="ss-act">
                          <button className="op-btn" onClick={() => openFile(a.file)}>Abrir no editor</button>
                          {!a.segredo && <button className="op-btn" onClick={() => useChatUI.getState().ask(`Explique em português simples o que mudou neste arquivo e se há algum risco. Arquivo: ${a.file}\n\n\`\`\`diff\n${dif.patch.slice(0, 7000)}\n\`\`\``)}>Explicar com a IA</button>}
                          {a.st[0] !== '?' && <button className="op-btn" onClick={() => void gitDo(() => desktop!.proj.undo(root, a.file), 'Arquivo voltou ao último commit.').then(() => setDif(null))}>Desfazer este arquivo</button>}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {!git.arquivos.length && <div className="fx-empty">Nenhum arquivo alterado.</div>}
              </div>
              <form className="fx-git-form" onSubmit={(e) => { e.preventDefault(); void gitDo(() => desktop!.proj.commit(root, msg), 'Alterações gravadas (commit).').then(() => setMsg('')); }}>
                <input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="O que mudou?" aria-label="Mensagem do commit" maxLength={200} />
                <button className="cd-save on" disabled={gitBusy || msg.trim().length < 3 || !git.arquivos.length}>Gravar</button>
                <button type="button" className="cd-save" style={{ cursor: 'pointer', color: '#E6E9F2' }} disabled={gitBusy} onClick={() => void gitDo(() => desktop!.proj.push(root), 'Enviado para o repositório remoto.')} title="Enviar para o GitHub (pede confirmação)">Enviar</button>
              </form>
              <div className="fx-pts">
                <div className="fx-pts-hd"><b>Pontos de restauração</b><button className="cd-save on" disabled={gitBusy} onClick={() => void guardar()} title="Guarda uma foto de todos os arquivos agora. Use antes de pedir uma mudança grande para a IA.">Guardar agora</button></div>
                {pts.slice(0, 6).map((p) => <div key={p.id} className="fx-pt"><span className="ell" title={p.nome}>{p.nome}</span><small>{ago(p.quando)}</small><button className="op-btn" disabled={gitBusy} onClick={() => void gitDo(() => desktop!.proj.restore(root, p.id), `Arquivos voltaram para "${p.nome}".`).then(loadPts)}>Voltar</button></div>)}
                {!pts.length && <div className="fx-empty">Nenhum ponto guardado. Guarde um antes de pedir uma mudança grande: se quebrar, você volta em um clique.</div>}
              </div>
            </div>
          )}
        </div>
      )}
      <div className="cd-ft"><span>{Object.entries(AREA_META).slice(0, 4).map(([k, a]) => <em key={k}><i style={{ background: a.cor }} />{a.tag}</em>)}</span></div>
    </div>
  );
}

/* ---------- Sessões na nuvem (ramos de agentes no GitHub) ---------- */
const AGENTE: Record<string, { nome: string; cor: string; glyph: string }> = { claude: { nome: 'Claude', cor: '#D97757', glyph: '✳' }, codex: { nome: 'Codex', cor: '#10A37F', glyph: '◎' }, copilot: { nome: 'Copilot', cor: '#6E40C9', glyph: '◆' }, cursor: { nome: 'Cursor', cor: '#6B7280', glyph: '▲' }, gemini: { nome: 'Gemini', cor: '#4285F4', glyph: '✦' }, devin: { nome: 'Devin', cor: '#0EA5E9', glyph: '◇' }, '': { nome: 'Ramo', cor: '#6B7280', glyph: '⑂' } };
const ago = (iso: string) => { const t = Date.parse(iso); if (!t) return ''; const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
const parseRepo = (s?: string) => { const m = /(?:github\.com[:/])?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/.exec((s ?? '').trim()); return m ? { owner: m[1], repo: m[2] } : null; };
const DEMO_BR: GhBranch[] = [
  { nome: 'claude/checkout-novo', agente: 'claude', sha: 'a1b2c3d', msg: 'Checkout em uma página com Pix', autor: 'Claude', quando: new Date(Date.now() - 14 * 60000).toISOString(), aFrente: 4, atras: 0, commits: [{ sha: 'a1b2c3d', msg: 'Checkout em uma página com Pix', quando: '' }, { sha: '9f8e7d6', msg: 'Validação do CPF no formulário', quando: '' }], arquivos: [{ file: 'src/pages/Checkout.tsx', status: 'modified', add: 120, del: 34, patch: '@@ -12,7 +12,9 @@ export function Checkout() {\n   const [etapa, setEtapa] = useState(1);\n-  const total = soma(itens);\n+  const total = soma(itens) - desconto;\n+  const pix = usePix(total);\n   return (\n     <Pagina titulo="Pagamento">\n-      <Cartao total={total} />\n+      <Pix codigo={pix.codigo} total={total} />' }, { file: 'server/pix.ts', status: 'added', add: 88, del: 0 }], pr: { number: 42, url: '', state: 'open', draft: true }, url: '' },
  { nome: 'codex/relatorio-mensal', agente: 'codex', sha: '77aa11b', msg: 'Relatório mensal em PDF', autor: 'Codex', quando: new Date(Date.now() - 3 * 3600000).toISOString(), aFrente: 2, atras: 1, commits: [{ sha: '77aa11b', msg: 'Relatório mensal em PDF', quando: '' }], arquivos: [{ file: 'server/relatorio.py', status: 'added', add: 140, del: 0 }], url: '' },
];
export function SessoesBody({ id, d }: { id: string; d: DevData }) {
  const { update, insert } = useCanvasActions();
  const rf = useReactFlow();
  const [diff, setDiff] = useState('');
  const [repoIn, setRepoIn] = useState(d.repo ?? '');
  const [data, setData] = useState<{ padrao: string; ramos: GhBranch[]; at: number } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [openB, setOpenB] = useState('');
  const rp = parseRepo(d.repo);
  const load = useCallback(async () => {
    if (!desktop?.github) { setData({ padrao: 'main', ramos: DEMO_BR, at: Date.now() }); return; }
    if (!rp) return;
    setBusy(true);
    try { setData(await desktop.github.branches(rp.owner, rp.repo)); setErr(''); } catch (e) { setErr(errText(e)); }
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.repo]);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 60000); return () => window.clearInterval(t); }, [load]);
  useEffect(() => {
    if (d.repo || !d.root || !desktop?.dev?.git) return;
    void desktop.dev.git(d.root).then((g) => { const r = parseRepo(g?.remote); if (r) { update(id, { repo: `${r.owner}/${r.repo}` }); setRepoIn(`${r.owner}/${r.repo}`); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.root, d.repo]);
  const nuvem = () => { if (desktop) void abrirLink('https://claude.ai/code'); else window.open('https://claude.ai/code', '_blank', 'noopener'); };
  const trazer = () => {
    const me = rf.getNode(id);
    insert([{ id: uid(), type: 'dev', position: { x: (me?.position.x ?? 0) + (me?.width ?? 420) + 70, y: me?.position.y ?? 0 }, width: 600, height: 380, data: { kind: 'terminal', title: 'Trazer sessão da nuvem', preset: 'teleport', ...(d.root ? { root: d.root } : {}) } as DevData } as TramaNode]);
    notify('Clique em Iniciar no terminal e escolha a sessão. Precisa estar na pasta do mesmo repositório.');
  };
  return (
    <div className="ss" onKeyDown={stop}>
      <div className="cd-hd">
        <span className="cd-badge" style={{ background: '#D97757' }}>☁</span>
        <span className="cd-name"><b className="ell">{d.title || 'Sessões na nuvem'}</b><small className="ell">{d.repo ? `${d.repo} · base ${data?.padrao ?? '…'}` : 'Agentes trabalhando no GitHub'}</small></span>
        <button className="cd-btn" title="Atualizar" aria-label="Atualizar" onClick={() => void load()}><Icon name="history" size={14} /></button>
        <ExpandBtn id={id} />
      </div>
      {!d.repo && desktop?.github && (
        <form className="ss-repo nodrag" onSubmit={(e) => { e.preventDefault(); const r = parseRepo(repoIn); if (r) update(id, { repo: `${r.owner}/${r.repo}` }); else setErr('Escreva como dono/repositorio.'); }}>
          <input className="field" value={repoIn} onChange={(e) => setRepoIn(e.target.value)} placeholder="dono/repositorio" aria-label="Repositório" />
          <button className="cd-save on">Acompanhar</button>
        </form>
      )}
      {err && <div className="cd-err">{err}</div>}
      <div className="ss-list nodrag nowheel">
        {busy && !data && <EsqueletoSessoes n={3} rotulo="Lendo os ramos no GitHub. Pode levar alguns segundos." />}
        {data?.ramos.map((b) => {
          const a = AGENTE[b.agente] ?? AGENTE[''];
          const on = openB === b.nome;
          return (
            <div key={b.nome} className={`ss-item${on ? ' on' : ''}`}>
              <button className="ss-row" onClick={() => setOpenB(on ? '' : b.nome)}>
                {temIcone(b.agente) ? <span className="ss-ag real"><AgenteIcone a={b.agente} size={17} mudo /></span> : <span className="ss-ag" style={{ background: a.cor }}>{a.glyph}</span>}
                <span className="ss-t"><b className="ell">{b.msg || b.nome}</b><small className="ell">{a.nome} · {b.nome}{b.pr ? ` · PR #${b.pr.number} ${b.pr.state === 'merged' ? 'mesclado' : b.pr.state === 'closed' ? 'fechado' : b.pr.draft ? 'rascunho' : 'aberto'}` : ''}</small></span>
                <span className="ss-meta" title={b.aFrente > 0 ? `${b.aFrente} commit${b.aFrente > 1 ? 's' : ''} neste ramo que ainda não ${b.aFrente > 1 ? 'estão' : 'está'} em ${data.padrao}` : `Nada novo em relação a ${data.padrao}`}><em className={b.aFrente > 0 ? '' : 'zero'}>{b.aFrente > 0 ? `+${b.aFrente} ${b.aFrente > 1 ? 'commits' : 'commit'}` : 'nada novo'}</em><small>{ago(b.quando)}</small></span>
              </button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div className="ss-more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }}>
                    <div className="ss-chips">
                      {b.pr ? <span className={`ss-chip ${b.pr.state}`}>PR #{b.pr.number} · {b.pr.state === 'merged' ? 'mesclado' : b.pr.state === 'closed' ? 'fechado' : b.pr.draft ? 'rascunho' : 'aberto'}</span> : <span className="ss-chip">sem pull request</span>}
                      {b.atras > 0 && <span className="ss-chip">{b.atras} atrás da base</span>}
                    </div>
                    {b.commits.map((c) => <div key={c.sha} className="ss-commit"><code>{c.sha}</code><span className="ell">{c.msg}</span></div>)}
                    {b.arquivos.slice(0, 12).map((f) => (
                      <div key={f.file}>
                        <button className={`ss-file${diff === b.nome + f.file ? ' on' : ''}`} onClick={() => setDiff(diff === b.nome + f.file ? '' : b.nome + f.file)} aria-expanded={diff === b.nome + f.file} title="Ver o que mudou neste arquivo"><FileBadge file={f.file} /><span className="ell">{f.file}</span><em className="add">+{f.add}</em><em className="del">−{f.del}</em></button>
                        {diff === b.nome + f.file && <pre className="ss-diff">{f.patch ? f.patch.split('\n').map((l, i) => <span key={i} className={l.startsWith('@@') ? 'h' : l.startsWith('+') ? 'a' : l.startsWith('-') ? 'd' : ''}>{l || ' '}</span>) : <span className="h">Sem prévia (arquivo binário, grande demais ou só renomeado). Abra no GitHub para ver.</span>}</pre>}
                      </div>
                    ))}
                    {b.arquivos.length > 12 && <div className="fx-empty">e mais {b.arquivos.length - 12} arquivos</div>}
                    <div className="ss-act">
                      {b.url && desktop && <button className="op-btn" onClick={() => void abrirLink(b.pr?.url || b.url)}>Ver no GitHub</button>}
                      {d.repo && desktop?.nuvem && <button className="op-btn" title="Abre os arquivos deste ramo direto do GitHub, sem pasta no computador" onClick={() => { const me = rf.getNode(id), x = (me?.position.x ?? 0) + (me?.width ?? 420) + 80, y = me?.position.y ?? 0, root = `github:${d.repo}@${b.nome}`; insert([{ id: uid(), type: 'dev', position: { x, y }, width: 280, height: 520, data: { kind: 'arquivos', title: b.nome, root } as DevData } as TramaNode, { id: uid(), type: 'dev', position: { x: x + 300, y }, width: 760, height: 520, data: { kind: 'codigo', title: 'Editor de código', root } as DevData } as TramaNode]); }}>Editar este ramo</button>}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
        {data && !data.ramos.length && <div className="fx-empty">Nenhum ramo além do principal. Quando um agente começar a trabalhar, o ramo dele aparece aqui.</div>}
      </div>
      <div className="ss-ft">
        <button className="op-btn p" onClick={nuvem}>☁ Abrir Claude Code na nuvem</button>
        <button className="op-btn" onClick={trazer} title="Abre um terminal com claude --teleport">Trazer para este computador</button>
        <button className="op-btn" title="Ver produção, staging e prévias deste repositório" onClick={() => { const me = rf.getNode(id); insert([{ id: uid(), type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 520) + 40 }, width: 460, height: 520, data: { kind: 'ambientes', title: 'Ambientes', repo: d.repo ?? '' } as DevData } as TramaNode]); }}>Ambientes</button>
      </div>
    </div>
  );
}
