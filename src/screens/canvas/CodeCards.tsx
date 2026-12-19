/**
 * Workspace de programação (0.19): três cards de dev.
 * - Arquivos do projeto: árvore da pasta com busca; clicar num arquivo abre um card de código.
 * - Editor de código: abre, edita e salva um arquivo de verdade (CodeMirror, destaque por linguagem).
 * - Sessões na nuvem: ramos em que agentes (Claude, Codex…) estão trabalhando no GitHub.
 * O conteúdo dos arquivos fica só na memória do card: nunca entra no quadro salvo nem vai para a IA.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { useReactFlow } from '@xyflow/react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { desktop, type GhBranch, type ProjEntry, type ProjGit } from '../../platform';
import { AGENT_ICON, iconOf, visivel } from './fileIcons';
import type { DevData } from '../../data/dev';
import type { TramaEdge, TramaNode } from '../../data/types';
import { useCanvasActions } from './context';

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** Expandir: o card ocupa a tela inteira (e volta ao tamanho de antes). Vale para qualquer card de trabalho. */
const antes = new Map<string, { x: number; y: number; w?: number; h?: number }>();
export function ExpandBtn({ id }: { id: string }) {
  const rf = useReactFlow();
  const [on, setOn] = useState(antes.has(id));
  const toggle = () => {
    const me = rf.getNode(id); if (!me) return;
    const prev = antes.get(id);
    if (prev) {
      antes.delete(id); setOn(false); document.body.classList.toggle('cd-max', antes.size > 0);
      rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, position: { x: prev.x, y: prev.y }, width: prev.w, height: prev.h } : n)));
      window.setTimeout(() => void rf.fitView({ nodes: [{ id }], duration: 380, maxZoom: 1, padding: 0.4 }), 40);
      return;
    }
    const pane = document.querySelector('.react-flow')?.getBoundingClientRect();
    const w = Math.max(560, Math.round((pane?.width ?? 1200) - 96)), h = Math.max(380, Math.round((pane?.height ?? 760) - 150));
    antes.set(id, { x: me.position.x, y: me.position.y, w: me.width, h: me.height }); setOn(true); document.body.classList.add('cd-max');
    rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, width: w, height: h, zIndex: 50 } : n)));
    window.setTimeout(() => void rf.fitView({ nodes: [{ id }], duration: 380, maxZoom: 1, minZoom: 1, padding: 0.02 }), 40);
  };
  return <button className={`cd-btn${on ? ' on' : ''}`} title={on ? 'Voltar ao tamanho de antes' : 'Expandir na tela inteira'} aria-label={on ? 'Reduzir' : 'Expandir'} aria-pressed={on} onClick={toggle}><Icon name={on ? 'minus' : 'fit'} size={14} /></button>;
}
const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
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
/** Um arquivo aberto: o estado do editor (texto, desfazer, cursor), a data do disco e se há alteração por salvar. */
type Buf = { state: EditorState; mtime: number; dirty: boolean; meta: Meta };
/** Os arquivos abertos de cada card ficam fora do componente: sobrevivem quando o card sai da tela e volta. */
const BUFS = new Map<string, Map<string, Buf>>();
const HOOKS = new Map<string, { change: (file: string) => void; save: () => void; pos: (l: number, c: number, sel: number) => void }>();
const bufsOf = (id: string) => { let m = BUFS.get(id); if (!m) { m = new Map(); BUFS.set(id, m); } return m; };
const DEMO_FILES: Record<string, string> = {
  'app/page.tsx': "import { Vitrine } from '../src/components/Vitrine';\nimport { buscarProdutos } from '../src/lib/produtos';\n\n// Exemplo: no app de desktop, este editor abre e salva os arquivos da sua pasta.\nexport default async function Inicio() {\n  const produtos = await buscarProdutos({ destaque: true });\n  return (\n    <main className=\"pagina\">\n      <h1>Loja</h1>\n      <Vitrine itens={produtos} />\n    </main>\n  );\n}\n",
  'src/components/Vitrine.tsx': "type Produto = { id: string; nome: string; preco: number };\n\nexport function Vitrine({ itens }: { itens: Produto[] }) {\n  return (\n    <ul className=\"vitrine\">\n      {itens.map((p) => (\n        <li key={p.id}>\n          <strong>{p.nome}</strong>\n          <span>{p.preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>\n        </li>\n      ))}\n    </ul>\n  );\n}\n",
  'server/pedidos.py': "from fastapi import APIRouter\n\nrota = APIRouter(prefix=\"/pedidos\")\n\n\n@rota.get(\"/\")\ndef listar(cliente_id: str):\n    \"\"\"Pedidos de um cliente, do mais novo para o mais antigo.\"\"\"\n    return banco.pedidos.where(cliente=cliente_id).order_by(\"-criado_em\")\n",
  'prisma/schema.sql': "create table pedido (\n  id uuid primary key,\n  cliente_id uuid not null references cliente (id),\n  total numeric(12, 2) not null,\n  criado_em timestamptz default now()\n);\n",
  'src/styles/loja.css': ".vitrine {\n  display: grid;\n  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));\n  gap: 16px;\n}\n",
};
const demoText = (f: string) => DEMO_FILES[f] ?? `// ${f}\n// Exemplo: no app de desktop, este editor abre e salva os arquivos da sua pasta.\n`;
const demoArea = (f: string) => (/\.(py)$/.test(f) || f.startsWith('server') ? 'back' : /\.sql$/.test(f) ? 'dados' : 'front');

async function makeState(c: CM, id: string, file: string, text: string) {
  const desc = c.lg.LanguageDescription.matchFilename(c.data.languages, file.split('/').pop() ?? file);
  const sup = desc ? await desc.load().catch(() => null) : null;
  return c.st.EditorState.create({
    doc: text,
    extensions: [
      c.cm.basicSetup, c.theme.oneDark, ...(sup ? [sup] : []),
      c.st.EditorState.languageData.of(() => [{ autocomplete: c.ac.completeAnyWord }]),
      c.st.EditorState.tabSize.of(2),
      c.vw.keymap.of([{ key: 'Mod-s', preventDefault: true, run: () => { HOOKS.get(id)?.save(); return true; } }, c.cmd.indentWithTab]),
      c.cm.EditorView.updateListener.of((u) => {
        if (u.docChanged) HOOKS.get(id)?.change(file);
        if (u.selectionSet || u.docChanged) { const m = u.state.selection.main, ln = u.state.doc.lineAt(m.head); HOOKS.get(id)?.pos(ln.number, m.head - ln.from + 1, Math.abs(m.to - m.from)); }
      }),
      c.cm.EditorView.theme({ '&': { height: '100%', fontSize: '12.5px', backgroundColor: 'transparent' }, '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.55' }, '.cm-gutters': { backgroundColor: 'transparent', border: 'none' } }),
    ],
  });
}

/** Árvore de pastas dentro do editor (a mesma leitura do card Arquivos do projeto). */
function MiniTree({ root, atual, onOpen }: { root: string; atual: string; onOpen: (f: string) => void }) {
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
        <span className="ell">{e.nome}</span>
      </button>
      {e.pasta && open.has(e.caminho) && rows(e.caminho, depth + 1)}
    </div>
  ));
  return <div className="cd-side nodrag nowheel">{rows('', 0)}{!(dirs['']?.length) && <div className="fx-empty">Pasta vazia.</div>}</div>;
}

export function CodigoBody({ id, d }: { id: string; d: DevData }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const shown = useRef('');
  const seq = useRef(0);
  const [, setTick] = useState(0); const bump = () => setTick((t) => t + 1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pos, setPos] = useState({ l: 1, c: 1, sel: 0 });
  const [quick, setQuick] = useState(false);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<string[]>([]);
  const { remove, insert, update } = useCanvasActions();
  const rf = useReactFlow();
  const root = d.root ?? '';
  const real = !!(desktop?.proj && root);
  const tabs = d.tabs?.length ? d.tabs : d.file ? [d.file] : [];
  const file = d.file && tabs.includes(d.file) ? d.file : tabs[0] ?? '';
  const bufs = bufsOf(id);
  const buf = bufs.get(file);
  const dirtyN = [...bufs.values()].filter((b) => b.dirty).length;
  const tree = d.tree ?? false;

  /** Abre a interface do projeto (servidor de desenvolvimento local) num card de navegador ligado a este editor. */
  const verInterface = async () => {
    const me = rf.getNode(id);
    const ja = rf.getNodes().find((n) => n.type === 'embed' && /^http:\/\/(localhost|127\.0\.0\.1)/.test(String((n.data as { url?: string }).url ?? '')));
    if (ja) { void rf.fitView({ nodes: [{ id: ja.id }], duration: 400, maxZoom: 1, padding: 0.3 }); return; }
    let porta = 5173;
    if (real) { try { const pj = (await desktop!.proj.read(root, 'package.json')).texto; porta = /"next"|"react-scripts"|"nuxt"|"@remix-run/.test(pj) ? 3000 : /"astro"/.test(pj) ? 4321 : /"@angular\/core"/.test(pj) ? 4200 : /"vite"/.test(pj) ? 5173 : 3000; } catch { /* sem package.json */ } }
    const nid = uid();
    insert([{ id: nid, type: 'embed', position: { x: (me?.position.x ?? 0) + (me?.width ?? 640) + 80, y: me?.position.y ?? 0 }, width: 560, height: 420, data: { service: 'site', url: `http://localhost:${porta}`, title: 'Interface ao vivo' } } as TramaNode],
      [{ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { label: 'MOSTRA', tag: 'pill', color: 'verde' } } as TramaEdge]);
    notify(`Interface em localhost:${porta}. Deixe o projeto rodando no terminal (npm run dev) e troque o endereço no card se a porta for outra.`);
    window.setTimeout(() => void rf.fitView({ nodes: [{ id }, { id: nid }], duration: 450, maxZoom: 1, padding: 0.12 }), 80);
  };
  const terminal = () => {
    const me = rf.getNode(id);
    insert([{ id: uid(), type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 480) + 40 }, width: Math.max(480, me?.width ?? 640), height: 300, data: { kind: 'terminal', title: 'Terminal', preset: 'shell', root } as DevData } as TramaNode]);
  };

  const keep = () => { if (view.current && shown.current && bufs.has(shown.current)) bufs.get(shown.current)!.state = view.current.state; };
  const openTab = (f: string, line?: number) => update(id, { tabs: tabs.includes(f) ? tabs : [...tabs, f], file: f, line: line ?? 0, title: f.split('/').pop() });
  const writeBuf = async (f: string) => {
    const b = bufs.get(f); if (!b) return;
    const text = (f === shown.current && view.current ? view.current.state : b.state).doc.toString();
    const r = await desktop!.proj.write(root, f, text, b.mtime);
    b.mtime = r.mtime; b.dirty = false;
  };
  const save = async (all = false) => {
    if (!real) { notify('Salvar funciona no app de desktop, com uma pasta de projeto aberta.'); return; }
    const alvo = all ? [...bufs.entries()].filter(([, b]) => b.dirty).map(([f]) => f) : file ? [file] : [];
    try { for (const f of alvo) await writeBuf(f); setErr(''); if (alvo.length) notify(alvo.length > 1 ? `${alvo.length} arquivos salvos.` : `${alvo[0].split('/').pop()} salvo.`); } catch (e) { setErr(errText(e)); }
    bump();
  };
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    HOOKS.set(id, { change: (f) => { const b = bufsOf(id).get(f); if (b && !b.dirty) { b.dirty = true; bump(); } }, save: () => void saveRef.current(), pos: (l, c, sel) => setPos({ l, c, sel }) });
    return () => { HOOKS.delete(id); };
  }, [id]);

  const show = useCallback(async (f: string, force = false) => {
    const my = ++seq.current;
    const c = await loadCM();
    if (my !== seq.current || !host.current) return;
    keep();
    if (!f) { view.current?.destroy(); view.current = null; shown.current = ''; bump(); return; }
    let b = force ? undefined : bufs.get(f);
    if (!b) {
      setBusy(true);
      try {
        let text = demoText(f), mtime = 0, meta: Meta = { linguagem: '', cor: '', area: demoArea(f) };
        if (real) { const r = await desktop!.proj.read(root, f); text = r.texto; mtime = r.mtime; meta = { linguagem: r.linguagem, cor: r.cor, area: r.area }; }
        const state = await makeState(c, id, f, text);
        if (my !== seq.current) return;
        b = { state, mtime, dirty: false, meta }; bufs.set(f, b); setErr('');
      } catch (e) { if (my === seq.current) { setErr(errText(e)); setBusy(false); view.current?.destroy(); view.current = null; shown.current = ''; } return; }
      setBusy(false);
    }
    if (!host.current) return;
    if (!view.current) { host.current.textContent = ''; view.current = new c.cm.EditorView({ parent: host.current, state: b.state }); } else view.current.setState(b.state);
    shown.current = f;
    const ln = d.line;
    if (ln && ln > 0 && ln <= view.current.state.doc.lines) { const at = view.current.state.doc.line(ln).from; view.current.dispatch({ selection: { anchor: at }, effects: c.cm.EditorView.scrollIntoView(at, { y: 'center' }) }); }
    const m = view.current.state.selection.main, l = view.current.state.doc.lineAt(m.head); setPos({ l: l.number, c: m.head - l.from + 1, sel: 0 });
    bump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, real, root]);
  useEffect(() => { void show(file); }, [show, file, d.line]);
  useEffect(() => () => { keep(); view.current?.destroy(); view.current = null; shown.current = ''; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const closeTab = (f: string) => {
    const b = bufs.get(f);
    if (b?.dirty && !window.confirm(`Fechar ${f.split('/').pop()} sem salvar as alterações?`)) return;
    if (f === shown.current) shown.current = '';
    bufs.delete(f);
    const i = tabs.indexOf(f), rest = tabs.filter((t) => t !== f);
    update(id, { tabs: rest, file: f === file ? rest[Math.min(i, rest.length - 1)] ?? '' : file, line: 0 });
  };
  /** Solta a aba num card só dela, ao lado (para ver dois arquivos ao mesmo tempo). */
  const separar = (f: string) => {
    const b = bufs.get(f);
    if (b?.dirty) { notify('Salve o arquivo antes de separar em outro card.'); return; }
    const me = rf.getNode(id), nid = uid();
    insert([{ id: nid, type: 'dev', position: { x: (me?.position.x ?? 0) + (me?.width ?? 640) + 60, y: me?.position.y ?? 0 }, width: 600, height: me?.height ?? 480, data: { kind: 'codigo', title: f.split('/').pop() ?? f, root, file: f, tabs: [f] } as DevData } as TramaNode],
      [{ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { color: 'cinza', dashed: true } } as TramaEdge]);
    if (tabs.length > 1) closeTab(f);
  };
  const criar = async (f: string) => {
    try { await desktop!.proj.read(root, f); } catch { try { await desktop!.proj.write(root, f, ''); } catch (e) { setErr(errText(e)); setQuick(false); return; } }
    openTab(f); setQuick(false);
  };
  const cycle = (dir: number) => { if (tabs.length > 1) openTab(tabs[(tabs.indexOf(file) + dir + tabs.length) % tabs.length]); };
  useEffect(() => {
    if (!quick) return;
    const t = q.trim().toLowerCase();
    if (!real) { setFound(Object.keys(DEMO_FILES).filter((f) => f.toLowerCase().includes(t))); return; }
    if (t.length < 2) { setFound([]); return; }
    const h = window.setTimeout(() => void desktop!.proj.search(root, t).then((r) => setFound([...new Set(r.filter((x) => !x.linha).map((x) => x.arquivo))].slice(0, 30))).catch(() => setFound([])), 220);
    return () => window.clearTimeout(h);
  }, [q, quick, real, root]);
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === 'Escape' && quick) { setQuick(false); view.current?.focus(); return; }
    if (mod && k === 'p') { e.preventDefault(); setQ(''); setQuick(true); }
    else if (mod && k === 'w') { e.preventDefault(); if (file) closeTab(file); }
    else if (mod && k === 'b') { e.preventDefault(); update(id, { tree: !tree }); }
    else if (mod && k === 's') { e.preventDefault(); void save(e.shiftKey); }
    else if (e.ctrlKey && e.key === 'Tab') { e.preventDefault(); cycle(e.shiftKey ? -1 : 1); }
  };
  const am = AREA_META[buf?.meta.area ?? ''];
  const lang = buf?.meta.linguagem || (file ? iconOf(file)?.title : '') || 'Texto';
  return (
    <div className="cd" onKeyDown={onKey} onKeyUp={stop} onPaste={stop} onCopy={stop} onCut={stop} onContextMenu={stop}>
      <div className="cd-hd">
        <button className={`cd-btn${tree ? ' on' : ''}`} title="Mostrar ou esconder as pastas (Ctrl+B)" aria-label="Pastas" aria-pressed={tree} onClick={() => update(id, { tree: !tree })}><Icon name="panel" size={14} /></button>
        <span className="cd-name"><b className="ell">{root ? root.split(/[\\/]/).pop() : 'Editor de código'}</b><small className="ell" title={file}>{file || 'Nenhum arquivo aberto'}</small></span>
        {am && <span className="cd-area" style={{ color: am.cor, borderColor: am.cor }}>{am.tag}</span>}
        <button className="cd-btn" title="Abrir arquivo pelo nome (Ctrl+P)" aria-label="Abrir arquivo pelo nome" onClick={() => { setQ(''); setQuick(true); }}><Icon name="search" size={14} /></button>
        <button className="cd-btn" title="Terminal nesta pasta" aria-label="Terminal nesta pasta" onClick={terminal}><Icon name="terminal" size={14} /></button>
        <button className="cd-btn" title="Ver a interface ao lado (navegador no localhost)" aria-label="Ver a interface" onClick={() => void verInterface()}><Icon name="globe" size={14} /></button>
        {file && <button className="cd-btn" title="Recarregar este arquivo do disco" aria-label="Recarregar" onClick={() => { if (!buf?.dirty || window.confirm('Descartar as alterações e recarregar do disco?')) void show(file, true); }}><Icon name="history" size={14} /></button>}
        <button className={`cd-save${dirtyN ? ' on' : ''}`} onClick={() => void save(dirtyN > 1)} disabled={!dirtyN} title={dirtyN > 1 ? 'Salvar todos (Ctrl+Shift+S)' : 'Salvar (Ctrl+S)'}>{dirtyN > 1 ? `Salvar ${dirtyN}` : 'Salvar'}</button>
        <ExpandBtn id={id} />
        <button className="cd-btn" title="Fechar o card" aria-label="Fechar" onClick={() => { if (!dirtyN || window.confirm('Fechar sem salvar as alterações?')) { BUFS.delete(id); remove(id); } }}><Icon name="x" size={14} /></button>
      </div>
      <div className="cd-tabs nodrag nowheel" role="tablist" aria-label="Arquivos abertos" onWheel={(e) => { e.currentTarget.scrollLeft += e.deltaY + e.deltaX; }}>
        {tabs.map((t) => {
          const b = bufs.get(t);
          return (
            <div key={t} className={`cd-tab${t === file ? ' on' : ''}${b?.dirty ? ' dirty' : ''}`} role="tab" aria-selected={t === file} title={t} onClick={() => openTab(t)} onAuxClick={(e) => { if (e.button === 1) closeTab(t); }}>
              <FileBadge file={t} />
              <span className="ell">{t.split('/').pop()}</span>
              {t === file && <button className="cd-tab-x pop" title="Separar em outro card" aria-label={`Separar ${t} em outro card`} onClick={(e) => { e.stopPropagation(); separar(t); }}><Icon name="open" size={11} /></button>}
              <button className="cd-tab-x" title="Fechar (Ctrl+W)" aria-label={`Fechar ${t}`} onClick={(e) => { e.stopPropagation(); closeTab(t); }}>{b?.dirty ? <i /> : <Icon name="x" size={11} />}</button>
            </div>
          );
        })}
        <button className="cd-tab-add" title="Abrir outro arquivo (Ctrl+P)" aria-label="Abrir outro arquivo" onClick={() => { setQ(''); setQuick(true); }}><Icon name="plus" size={13} /></button>
      </div>
      {err && <div className="cd-err">{err}</div>}
      <div className="cd-main">
        {tree && <MiniTree root={root} atual={file} onOpen={(f) => openTab(f)} />}
        <div className="cd-body nodrag nowheel" ref={host} style={{ display: file ? undefined : 'none' }} />
        {!file && (
          <div className="cd-vazio nodrag">
            <Icon name="terminal" size={22} />
            <b>Nenhum arquivo aberto</b>
            <span>Ctrl+P abre pelo nome · Ctrl+B mostra as pastas</span>
            <button className="cd-save on" onClick={() => { setQ(''); setQuick(true); }}>Abrir arquivo</button>
          </div>
        )}
      </div>
      {busy && <div className="cd-load"><span /><span /><span /></div>}
      {quick && (
        <div className="cd-quick nodrag nowheel" onPointerDown={(e) => { if (e.target === e.currentTarget) setQuick(false); }}>
          <div className="cd-quick-in">
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome do arquivo" aria-label="Abrir arquivo pelo nome" onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) { openTab(found[0]); setQuick(false); } }} />
            <div className="cd-quick-ls">
              {found.map((f) => <button key={f} className="fx-row" onClick={() => { openTab(f); setQuick(false); }}><FileBadge file={f} /><span className="ell">{f.split('/').pop()}</span><small className="ell">{f.split('/').slice(0, -1).join('/')}</small></button>)}
              {!found.length && <div className="fx-empty">{real && q.trim().length < 2 ? 'Digite pelo menos 2 letras.' : 'Nada encontrado.'}</div>}
              {real && /^[\w@()[\] .-]+(\/[\w@()[\] .-]+)*\.[\w]+$/.test(q.trim()) && !found.includes(q.trim()) && <button className="fx-row novo" onClick={() => void criar(q.trim())}><Icon name="plus" size={13} /><span className="ell">Criar o arquivo {q.trim()}</span></button>}
            </div>
          </div>
        </div>
      )}
      <div className="cd-ft"><span>{lang}<em>Ln {pos.l}, Col {pos.c}{pos.sel ? ` (${pos.sel} selecionados)` : ''}</em>{tabs.length > 1 && <em>{tabs.length} abas</em>}</span><span>{real ? 'Ctrl+S salva · Ctrl+P abre · Ctrl+F busca' : 'Exemplo (abra uma pasta no app)'}</span></div>
    </div>
  );
}

function useOpenFile(id: string, root: string) {
  const rf = useReactFlow();
  const { insert, update } = useCanvasActions();
  return (file: string, line?: number, novo?: boolean) => {
    const eds = rf.getNodes().filter((n) => n.type === 'dev' && (n.data as DevData).kind === 'codigo' && ((n.data as DevData).root ?? '') === root);
    const tabsOf = (n: TramaNode) => { const x = n.data as DevData; return x.tabs?.length ? x.tabs : x.file ? [x.file] : []; };
    const has = eds.find((n) => tabsOf(n as TramaNode).includes(file)) ?? (novo ? undefined : eds[0]);
    if (has) {
      const t = tabsOf(has as TramaNode);
      update(has.id, { tabs: t.includes(file) ? t : [...t, file], file, line: line ?? 0 });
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
    if (!real) { setDirs((s) => ({ ...s, [dir]: dir === '' ? DEMO_TREE : [] })); return; }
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
    if (!real) { setGit(root ? null : DEMO_GIT); return; }
    void desktop!.proj.git(root).then(setGit).catch(() => setGit(null));
  }, [real, root]);
  useEffect(() => { loadGit(); if (!real) return; const t = window.setInterval(loadGit, 8000); window.addEventListener('focus', loadGit); return () => { window.clearInterval(t); window.removeEventListener('focus', loadGit); }; }, [loadGit, real]);
  const gitDo = async (f: () => Promise<ProjGit>, ok: string) => {
    if (!real) { notify('Gravar e enviar funcionam no app de desktop, com a pasta do projeto aberta.'); return; }
    setGitBusy(true);
    try { setGit(await f()); setErr(''); notify(ok); } catch (e) { setErr(errText(e)); } finally { setGitBusy(false); }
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
        <span className="cd-name"><b className="ell">{d.title || 'Arquivos do projeto'}</b><small className="ell" title={root}>{root || 'Nenhuma pasta aberta'}</small></span>
        <button className="cd-btn" title="Preencher chaves do projeto (.env)" aria-label="Preencher chaves" onClick={() => void chaves()}><Icon name="plug" size={14} /></button>
        {root && <button className="cd-btn" title="Terminal nesta pasta" aria-label="Terminal nesta pasta" onClick={terminal}><Icon name="terminal" size={14} /></button>}
        <button className="cd-btn" title="Atualizar" aria-label="Atualizar" onClick={() => { setDirs({}); void list(''); open.forEach((p) => void list(p)); }}><Icon name="history" size={14} /></button>
        <button className="cd-btn" title="Escolher pasta" aria-label="Escolher pasta" onClick={() => void pick()}><Icon name="open" size={14} /></button>
        <ExpandBtn id={id} />
      </div>
      <label className="fx-search nodrag"><Icon name="search" size={13} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar arquivo ou texto" aria-label="Buscar no projeto" /></label>
      {err && <div className="cd-err">{err}</div>}
      <div className="fx-list nodrag nowheel">
        {hits ? (hits.length ? hits.map((h, i) => (
          <button key={i} className="fx-hit" onClick={() => openFile(h.arquivo, h.linha || undefined)}><FileBadge file={h.arquivo} /><span><b className="ell">{h.arquivo}{h.linha ? `:${h.linha}` : ''}</b>{h.trecho && <small className="ell">{h.trecho}</small>}</span></button>
        )) : <div className="fx-empty">Nada encontrado.</div>) : rows('', 0)}
        {!root && desktop?.proj && <button className="fx-pick" onClick={() => void pick()}><Icon name="folder" size={15} />Escolher pasta do projeto</button>}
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
                {git.arquivos.map((a) => <button key={a.file} className="fx-row" onClick={() => openFile(a.file)} title={a.segredo ? 'Parece guardar chaves: não vai para o commit' : a.file}><i className={`fx-st s-${a.st[0] === '?' ? 'n' : a.st[0].toLowerCase()}`}>{a.st[0] === '?' ? 'N' : a.st[0]}</i><FileBadge file={a.file} /><span className="ell">{a.file}</span>{a.segredo && <em className="fx-sec">chave</em>}</button>)}
                {!git.arquivos.length && <div className="fx-empty">Nenhum arquivo alterado.</div>}
              </div>
              <form className="fx-git-form" onSubmit={(e) => { e.preventDefault(); void gitDo(() => desktop!.proj.commit(root, msg), 'Alterações gravadas (commit).').then(() => setMsg('')); }}>
                <input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="O que mudou?" aria-label="Mensagem do commit" maxLength={200} />
                <button className="cd-save on" disabled={gitBusy || msg.trim().length < 3 || !git.arquivos.length}>Gravar</button>
                <button type="button" className="cd-save" style={{ cursor: 'pointer', color: '#E6E9F2' }} disabled={gitBusy} onClick={() => void gitDo(() => desktop!.proj.push(root), 'Enviado para o repositório remoto.')} title="Enviar para o GitHub (pede confirmação)">Enviar</button>
              </form>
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
  const nuvem = () => { if (desktop) void desktop.browser.open('https://claude.ai/code'); else window.open('https://claude.ai/code', '_blank', 'noopener'); };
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
        {busy && !data && <div className="cd-load in"><span /><span /><span /></div>}
        {data?.ramos.map((b) => {
          const a = AGENTE[b.agente] ?? AGENTE[''];
          const on = openB === b.nome;
          return (
            <div key={b.nome} className={`ss-item${on ? ' on' : ''}`}>
              <button className="ss-row" onClick={() => setOpenB(on ? '' : b.nome)}>
                <span className="ss-ag" style={{ background: a.cor }}>{AGENT_ICON[b.agente] ? <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d={AGENT_ICON[b.agente].path} fill="#fff" /></svg> : a.glyph}</span>
                <span className="ss-t"><b className="ell">{b.msg || b.nome}</b><small className="ell">{a.nome} · {b.nome}</small></span>
                <span className="ss-meta"><em>+{b.aFrente}</em><small>{ago(b.quando)}</small></span>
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
                      {b.url && desktop && <button className="op-btn" onClick={() => void desktop!.browser.open(b.pr?.url || b.url)}>Ver no GitHub</button>}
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
      </div>
    </div>
  );
}
