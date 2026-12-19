/**
 * Workspace de programação (0.19): três cards de dev.
 * - Arquivos do projeto: árvore da pasta com busca; clicar num arquivo abre um card de código.
 * - Editor de código: abre, edita e salva um arquivo de verdade (CodeMirror, destaque por linguagem).
 * - Sessões na nuvem: ramos em que agentes (Claude, Codex…) estão trabalhando no GitHub.
 * O conteúdo dos arquivos fica só na memória do card: nunca entra no quadro salvo nem vai para a IA.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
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
const DEMO = `// Exemplo: no app de desktop, este card abre e salva arquivos de verdade.
export function saudacao(nome: string) {
  const hora = new Date().getHours();
  const parte = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  return \`\${parte}, \${nome}!\`;
}
`;

type View = { destroy: () => void; state: { doc: { toString: () => string; lines: number; line: (n: number) => { from: number } } }; dispatch: (tr: unknown) => void; focus: () => void };
async function mount(el: HTMLElement, text: string, filename: string, onChange: () => void, onSave: () => void, line?: number): Promise<View> {
  const [cm, st, vw, cmd, theme, data, lg] = await Promise.all([import('codemirror'), import('@codemirror/state'), import('@codemirror/view'), import('@codemirror/commands'), import('@codemirror/theme-one-dark'), import('@codemirror/language-data'), import('@codemirror/language')]);
  const lang = new st.Compartment();
  const view = new cm.EditorView({
    parent: el,
    state: st.EditorState.create({
      doc: text,
      extensions: [
        cm.basicSetup, theme.oneDark, lang.of([]),
        vw.keymap.of([{ key: 'Mod-s', preventDefault: true, run: () => { onSave(); return true; } }, cmd.indentWithTab]),
        cm.EditorView.updateListener.of((u) => { if (u.docChanged) onChange(); }),
        cm.EditorView.theme({ '&': { height: '100%', fontSize: '12.5px', backgroundColor: 'transparent' }, '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.55' }, '.cm-gutters': { backgroundColor: 'transparent', border: 'none' } }),
      ],
    }),
  });
  const desc = lg.LanguageDescription.matchFilename(data.languages, filename.split('/').pop() ?? filename);
  if (desc) void desc.load().then((s) => view.dispatch({ effects: lang.reconfigure(s) })).catch(() => undefined);
  if (line && line > 0 && line <= view.state.doc.lines) view.dispatch({ selection: { anchor: view.state.doc.line(line).from }, effects: cm.EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'center' }) });
  return view as unknown as View;
}

/* ---------- Editor de código ---------- */
export function CodigoBody({ id, d }: { id: string; d: DevData }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<View | null>(null);
  const mtime = useRef(0);
  const [meta, setMeta] = useState<{ linguagem: string; cor: string; area: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');
  const { remove, insert } = useCanvasActions();
  const rf = useReactFlow();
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
  const file = d.file ?? '', root = d.root ?? '';
  const real = !!(desktop?.proj && root && file);
  const save = useCallback(async () => {
    if (!view.current) return;
    if (!real) { notify('Salvar funciona no app de desktop, com uma pasta de projeto aberta.'); return; }
    try {
      const r = await desktop!.proj.write(root, file, view.current.state.doc.toString(), mtime.current);
      mtime.current = r.mtime; setDirty(false); setErr(''); notify(`${file.split('/').pop()} salvo.`);
    } catch (e) { setErr(errText(e)); }
  }, [real, root, file]);
  const saveRef = useRef(save); saveRef.current = save;
  const load = useCallback(async () => {
    setBusy(true); setErr('');
    let text = DEMO, name = file || 'exemplo.ts';
    try {
      if (real) { const r = await desktop!.proj.read(root, file); text = r.texto; mtime.current = r.mtime; setMeta({ linguagem: r.linguagem, cor: r.cor, area: r.area }); }
      else setMeta({ linguagem: 'TypeScript', cor: '#3178C6', area: 'front' });
      view.current?.destroy(); view.current = null;
      if (host.current) { host.current.textContent = ''; view.current = await mount(host.current, text, name, () => setDirty(true), () => void saveRef.current(), d.line); }
      setDirty(false);
    } catch (e) { setErr(errText(e)); }
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [real, root, file]);
  useEffect(() => { void load(); return () => { view.current?.destroy(); view.current = null; }; }, [load]);
  const am = AREA_META[meta?.area ?? ''];
  return (
    <div className="cd" onKeyDown={stop} onKeyUp={stop} onPaste={stop} onCopy={stop} onCut={stop} onContextMenu={stop}>
      <div className="cd-hd">
        <FileBadge file={file || 'exemplo.ts'} cor={meta?.cor} />
        <span className="cd-name"><b className="ell">{(file || 'exemplo.ts').split('/').pop()}{dirty && <i title="Alterações não salvas" />}</b><small className="ell" title={file}>{file ? file.split('/').slice(0, -1).join('/') || '(raiz)' : 'Abra um arquivo pelo card Arquivos do projeto'}</small></span>
        {am && <span className="cd-area" style={{ color: am.cor, borderColor: am.cor }}>{am.tag}</span>}
        <button className="cd-btn" title="Ver a interface ao lado (navegador no localhost)" aria-label="Ver a interface" onClick={() => void verInterface()}><Icon name="globe" size={14} /></button>
        <button className="cd-btn" title="Recarregar do disco" aria-label="Recarregar" onClick={() => void load()}><Icon name="history" size={14} /></button>
        {real && <button className="cd-btn" title="Abrir no editor do computador" aria-label="Abrir no editor do computador" onClick={() => void desktop!.dev.open(root, file).catch(() => undefined)}><Icon name="open" size={14} /></button>}
        <button className={`cd-save${dirty ? ' on' : ''}`} onClick={() => void save()} disabled={!dirty} title="Salvar (Ctrl+S)">Salvar</button>
        <ExpandBtn id={id} />
        <button className="cd-btn" title="Fechar o card" aria-label="Fechar" onClick={() => { if (!dirty || window.confirm('Fechar sem salvar as alterações?')) remove(id); }}><Icon name="x" size={14} /></button>
      </div>
      {err && <div className="cd-err">{err}</div>}
      <div className="cd-body nodrag nowheel" ref={host} />
      {busy && <div className="cd-load"><span /><span /><span /></div>}
      <div className="cd-ft"><span>{meta?.linguagem || 'Texto'}</span><span>{real ? 'Ctrl+S salva no disco' : 'Exemplo (abra uma pasta no app)'}</span></div>
    </div>
  );
}

/** Abre o arquivo num card de código ao lado (ou vai até o card, se já estiver aberto). */
function useOpenFile(id: string, root: string) {
  const rf = useReactFlow();
  const { insert } = useCanvasActions();
  return (file: string, line?: number) => {
    const has = rf.getNodes().find((n) => n.type === 'dev' && (n.data as DevData).kind === 'codigo' && (n.data as DevData).root === root && (n.data as DevData).file === file);
    if (has) { void rf.fitView({ nodes: [{ id: has.id }], duration: 400, maxZoom: 1 }); return; }
    const me = rf.getNode(id);
    const open = rf.getNodes().filter((n) => n.type === 'dev' && (n.data as DevData).kind === 'codigo').length;
    const nid = uid();
    insert([{ id: nid, type: 'dev', position: { x: (me?.position.x ?? 0) + (me?.width ?? 300) + 70 + (open % 4) * 48, y: (me?.position.y ?? 0) + (open % 4) * 48 }, width: 640, height: 480, data: { kind: 'codigo', title: file.split('/').pop() ?? file, root, file, ...(line ? { line } : {}) } as DevData } as TramaNode],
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
      <button className={`fx-row${e.pesada ? ' dim' : ''}`} style={{ paddingLeft: 10 + depth * 14 }} onClick={() => (e.pasta ? toggle(e) : openFile(e.caminho))} title={e.caminho}>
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
