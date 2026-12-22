/**
 * Sessões dos agentes (0.29): Claude Code, Codex, Gemini CLI, Cursor Agent e Antigravity trabalhando na pasta do
 * projeto, lidas dos arquivos que cada programa já grava neste computador (electron/sessoes.cjs).
 * - Lista à esquerda (filtro por agente, com os ícones reais), conversa como chat no meio, arquivos que o agente
 *   mexeu à direita (com o trecho de antes e depois).
 * - Relê de tempos em tempos (10 s a 10 min, à escolha). Só lê arquivos do computador: não gasta tokens.
 * - Fluxo: cada arquivo criado ou editado pode virar um card de código ligado à sessão por uma seta, e com o
 *   "fluxo automático" ligado os arquivos novos entram sozinhos a cada leitura.
 * - Retomar: abre um terminal do quadro já com o comando de retomar a sessão (e o modelo escolhido).
 * Nada da conversa é salvo no quadro: só qual sessão está aberta.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EsqueletoSessoes } from '../../components/agentes/Esqueleto';
import { useNavigate } from 'react-router-dom';
import { useReactFlow } from '@xyflow/react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { notify } from '../../components/Notice';
import { desktop, type AgenteSessao, type ArquivoSessao, type ConversaAgente, type FerramentaAgente, type MensagemAgente, type SessaoAgente } from '../../platform';
import type { DevData } from '../../data/dev';
import type { TramaEdge, TramaNode } from '../../data/types';
import { useCanvasActions } from './context';
import { ExpandBtn, FileBadge } from './CodeCards';
import { AGENTES, AgenteLogo, ESFORCOS, MODELOS } from './agentesInfo';
import { ramoDeTrabalho, repoDoRemoto, telasDaSessao, ultimaMudanca, type TelaProjeto } from '../../data/agentesFluxo';
import { abrirLink } from '../../components/NavDentro';
import { CommitsSessao } from '../../components/agentes/CommitsSessao';
import { fraseDoErro } from '../../data/voz';

/** Pull request da sessão: em que pé está o ramo em que o agente trabalhou. */
type EstadoPr =
  | { e: 'lendo' } | { e: 'sem-github'; msg: string } | { e: 'principal'; ramo: string } | { e: 'erro'; msg: string }
  | { e: 'nao-enviado'; ramo: string; repo: string; commits: number } | { e: 'pode'; ramo: string; repo: string } | { e: 'aberto'; ramo: string; repo: string; numero: number; url: string };

/** Telas de exemplo (no navegador, sem o app): o checkout que a sessão de exemplo mexeu. */
const DEMO_TELAS: TelaProjeto[] = [
  { route: '/', file: 'src/pages/Home.tsx', title: 'Início', links: ['/produtos'] },
  { route: '/produtos', file: 'src/pages/Produtos.tsx', title: 'Produtos', links: ['/checkout'] },
  { route: '/checkout', file: 'src/pages/Checkout.tsx', title: 'Checkout', links: ['/pix'] },
  { route: '/pix', file: 'src/pages/Pix.tsx', title: 'Pagamento Pix', links: ['/'] },
];

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
/** Erro na voz do trama (src/data/voz.ts). */
const errText = (e: unknown) => fraseDoErro(e);
const ago = (t: number) => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
const hora = (t: number) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
const INTERVALOS = [10, 20, 60, 120, 600] as const;
const rotIntervalo = (s: number) => (s < 60 ? `${s} s` : `${s / 60} min`);
const VERBO: Record<FerramentaAgente['tipo'], string> = { editou: 'Editou', criou: 'Criou', leu: 'Leu', rodou: 'Rodou', buscou: 'Buscou', outro: 'Usou' };
const ICONE: Record<FerramentaAgente['tipo'], string> = { editou: '✎', criou: '+', leu: '◱', rodou: '›_', buscou: '⌕', outro: '•' };

/* ---------- exemplo (no navegador, sem o app) ---------- */
const agora = Date.now();
const DEMO_LISTA: SessaoAgente[] = [
  { agente: 'claude', id: 'demo-claude-0001', titulo: 'Checkout com Pix em uma página', primeira: 'Troque o checkout para uma página só, com Pix', ultima: 'Agora valide o CPF', pasta: '', ramo: 'feature/checkout', modelo: 'claude-opus-5-5', mensagens: 12, inicio: agora - 50 * 60000, quando: agora - 30000, ativa: true, cortado: false, retomar: 'claude --resume demo-claude-0001' },
  { agente: 'codex', id: 'demo-codex-0002', titulo: 'Relatório mensal em PDF', primeira: 'Gere o relatório mensal em PDF', ultima: '', pasta: '', ramo: 'main', modelo: 'gpt-5.5-codex', mensagens: 6, inicio: agora - 5 * 3600000, quando: agora - 3 * 3600000, ativa: false, cortado: false, retomar: 'codex resume demo-codex-0002' },
  { agente: 'antigravity', id: 'demo-agy-0003', titulo: 'Tela de login nova', primeira: '', ultima: '', pasta: '', ramo: '', modelo: '', mensagens: 9, inicio: 0, quando: agora - 26 * 3600000, ativa: false, cortado: false, retomar: 'agy --conversation demo-agy-0003' },
];
const DEMO_CONV: ConversaAgente = {
  agente: 'claude', id: 'demo-claude-0001', total: 4, cortado: false, quando: agora, ativa: true, retomar: 'claude --resume demo-claude-0001',
  mensagens: [
    { papel: 'usuario', texto: 'Troque o checkout para uma página só, com Pix', quando: agora - 50 * 60000 },
    { papel: 'agente', texto: 'Vou ler o checkout atual e trocar o cartão pelo Pix.', quando: agora - 49 * 60000, ferramentas: [{ nome: 'Read', tipo: 'leu', alvo: 'src/pages/Checkout.tsx', arquivo: 'src/pages/Checkout.tsx' }, { nome: 'Grep', tipo: 'buscou', alvo: 'usePix' }] },
    { papel: 'agente', texto: 'Pronto: o checkout agora tem uma etapa e gera o código Pix.', quando: agora - 45 * 60000, ferramentas: [{ nome: 'Edit', tipo: 'editou', alvo: 'src/pages/Checkout.tsx', arquivo: 'src/pages/Checkout.tsx', antes: '<Cartao total={total} />', depois: '<Pix codigo={pix.codigo} total={total} />' }, { nome: 'Write', tipo: 'criou', alvo: 'server/pix.ts', arquivo: 'server/pix.ts', depois: 'export async function gerarPix(total: number) {\n  // …\n}' }, { nome: 'Bash', tipo: 'rodou', alvo: 'npm test' }] },
    { papel: 'usuario', texto: 'Agora valide o CPF', quando: agora - 30000 },
  ],
  arquivos: [{ arquivo: 'src/pages/Checkout.tsx', editou: 1, criou: 0, leu: 1, quando: agora - 45 * 60000 }, { arquivo: 'server/pix.ts', editou: 0, criou: 1, leu: 0, quando: agora - 45 * 60000 }],
};

/** Ferramentas seguidas do mesmo tipo viram uma linha só ("Leu 5 arquivos"), como no Orca. */
function agrupar(fs: FerramentaAgente[]) {
  const g: { tipo: FerramentaAgente['tipo']; itens: FerramentaAgente[] }[] = [];
  for (const f of fs) { const u = g[g.length - 1]; if (u && u.tipo === f.tipo && f.tipo !== 'editou' && f.tipo !== 'criou') u.itens.push(f); else g.push({ tipo: f.tipo, itens: [f] }); }
  return g;
}
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
function rotGrupo(tipo: FerramentaAgente['tipo'], itens: FerramentaAgente[]) {
  if (itens.length === 1) return `${VERBO[tipo]} ${itens[0].alvo || itens[0].nome}`;
  if (tipo === 'leu') return `Leu ${plural(itens.length, 'arquivo', 'arquivos')}`;
  if (tipo === 'rodou') return `Rodou ${plural(itens.length, 'comando', 'comandos')}`;
  if (tipo === 'buscou') return `Fez ${plural(itens.length, 'busca', 'buscas')}`;
  return `Usou ${plural(itens.length, 'ferramenta', 'ferramentas')}`;
}

function Ferramentas({ fs, abrir }: { fs: FerramentaAgente[]; abrir: (f: FerramentaAgente) => void }) {
  const [aberto, setAberto] = useState(-1);
  return (
    <div className="ag-tools">
      {agrupar(fs).map((g, i) => {
        const muda = g.tipo === 'editou' || g.tipo === 'criou';
        const f = g.itens[0];
        const temDiff = muda && (f.antes != null || f.depois != null || f.patch);
        return (
          <div key={i} className={`ag-tool t-${g.tipo}`}>
            <button className="ag-tool-row" aria-expanded={aberto === i} onClick={() => (muda && f.arquivo ? abrir(f) : setAberto(aberto === i ? -1 : i))} title={muda && f.arquivo ? 'Ver este arquivo ao lado' : 'Ver detalhes'}>
              <span className="ag-tool-ic">{ICONE[g.tipo]}</span>
              {muda && f.arquivo ? <FileBadge file={f.arquivo} /> : null}
              <span className="ell">{rotGrupo(g.tipo, g.itens)}</span>
              {temDiff && <em className="ag-chip">{g.tipo === 'criou' ? 'novo' : 'mudou'}</em>}
            </button>
            {aberto === i && g.itens.length > 1 && <ul className="ag-tool-list">{g.itens.map((x, k) => <li key={k} className="ell" title={x.alvo}>{x.alvo || x.nome}</li>)}</ul>}
          </div>
        );
      })}
    </div>
  );
}

function Mensagem({ m, abrir }: { m: MensagemAgente; abrir: (f: FerramentaAgente) => void }) {
  return (
    <div className={`ag-msg ${m.papel}`}>
      {m.texto && <div className="ag-bolha">{m.texto.length > 1800 ? m.texto.slice(0, 1800) + '…' : m.texto}</div>}
      {m.ferramentas?.length ? <Ferramentas fs={m.ferramentas} abrir={abrir} /> : null}
      {m.quando ? <small className="ag-hora">{hora(m.quando)}</small> : null}
    </div>
  );
}

/** Trecho de antes e depois (ou o patch) da última mudança da sessão neste arquivo. */
function Mudanca({ f }: { f: FerramentaAgente }) {
  if (f.patch) return <pre className="ss-diff ag-diff">{f.patch.split('\n').filter((l) => !l.startsWith('*** ')).map((l, i) => <span key={i} className={l.startsWith('@@') ? 'h' : l.startsWith('+') ? 'a' : l.startsWith('-') ? 'd' : ''}>{l || ' '}</span>)}</pre>;
  const a = (f.antes ?? '').split('\n'), d = (f.depois ?? '').split('\n');
  return (
    <pre className="ss-diff ag-diff">
      {f.antes != null && f.antes !== '' && a.map((l, i) => <span key={'a' + i} className="d">-{l}</span>)}
      {f.depois != null && d.map((l, i) => <span key={'d' + i} className="a">+{l}</span>)}
      {f.antes == null && f.depois == null && <span className="h">Sem prévia: abra o arquivo para ver como ficou.</span>}
    </pre>
  );
}

export function AgentesBody({ id, d }: { id: string; d: DevData }) {
  const { update, insert } = useCanvasActions();
  const rf = useReactFlow();
  const navigate = useNavigate();
  const root = d.root && !d.root.startsWith('github:') ? d.root : '';
  const real = !!desktop?.sessoes;
  const intervalo = (INTERVALOS as readonly number[]).includes(d.intervalo ?? 0) ? d.intervalo! : 20;
  const [lista, setLista] = useState<SessaoAgente[] | null>(real ? null : DEMO_LISTA);
  const [conv, setConv] = useState<ConversaAgente | null>(real ? null : DEMO_CONV);
  const [err, setErr] = useState('');
  const [busca, setBusca] = useState('');
  const [arq, setArq] = useState('');
  const [modelo, setModelo] = useState('');
  const [esforco, setEsforco] = useState('');
  const [lidoEm, setLidoEm] = useState(0);
  /** Coluna da direita: arquivos mexidos ou commits do ramo (trilha e ramos). */
  const [lado, setLado] = useState<'arquivos' | 'commits'>('arquivos');
  const chatRef = useRef<HTMLDivElement>(null);
  const noFim = useRef(true);
  // no exemplo (navegador), já abre a primeira sessão
  const aberta = d.aberta ?? (real ? undefined : { agente: DEMO_LISTA[0].agente, id: DEMO_LISTA[0].id, titulo: DEMO_LISTA[0].titulo });

  const carregarLista = useCallback(async () => {
    if (!desktop?.sessoes || !root) return;
    try { setLista(await desktop.sessoes.list(root)); setErr(''); setLidoEm(Date.now()); } catch (e) { setErr(errText(e)); }
  }, [root]);
  // a resposta de uma leitura lenta não pode cair na sessão aberta depois; e não empilha leituras
  const pedido = useRef(0);
  const lendo = useRef(false);
  const abertaId = aberta ? `${aberta.agente}:${aberta.id}` : '';
  const carregarConversa = useCallback(async () => {
    if (!desktop?.sessoes || !aberta || lendo.current) return;
    const meu = ++pedido.current;
    lendo.current = true;
    try { const c = await desktop.sessoes.read(aberta.agente, aberta.id, root); if (meu === pedido.current && `${c.agente}:${c.id}` === abertaId) { setConv(c); setErr(''); setLidoEm(Date.now()); } } catch (e) { if (meu === pedido.current) { setErr(errText(e)); setConv(null); } } finally { lendo.current = false; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abertaId, root]);

  useEffect(() => { void carregarLista(); }, [carregarLista]);
  useEffect(() => { if (real) void carregarConversa(); }, [carregarConversa, real]);
  // relê no intervalo escolhido; com a janela escondida, espera ela voltar
  useEffect(() => {
    if (!real) return;
    const t = window.setInterval(() => { if (document.hidden) return; void carregarLista(); void carregarConversa(); }, intervalo * 1000);
    return () => window.clearInterval(t);
  }, [real, intervalo, carregarLista, carregarConversa]);
  // chat acompanha o fim enquanto a pessoa não rolar para cima
  useEffect(() => { const el = chatRef.current; if (el && noFim.current) el.scrollTop = el.scrollHeight; }, [conv]);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (lista ?? []).filter((s) => (!d.filtro || s.agente === d.filtro) && (!q || `${s.titulo} ${s.primeira} ${s.ramo}`.toLowerCase().includes(q)));
  }, [lista, d.filtro, busca]);
  const contagem = useMemo(() => { const c: Partial<Record<AgenteSessao, number>> = {}; for (const s of lista ?? []) c[s.agente] = (c[s.agente] ?? 0) + 1; return c; }, [lista]);
  const sessao = (lista ?? []).find((s) => aberta && s.agente === aberta.agente && s.id === aberta.id);
  const ag = aberta ? AGENTES[aberta.agente] : null;

  // última mudança de cada arquivo (para mostrar ao lado)
  const ultimas = useMemo(() => {
    const m = new Map<string, FerramentaAgente>();
    for (const msg of conv?.mensagens ?? []) for (const f of msg.ferramentas ?? []) if (f.arquivo && (f.tipo === 'editou' || f.tipo === 'criou')) m.set(f.arquivo, f);
    return m;
  }, [conv]);
  const mexidos = (conv?.arquivos ?? []).filter((a) => a.editou + a.criou > 0);
  const lidos = (conv?.arquivos ?? []).filter((a) => a.editou + a.criou === 0);
  const sel = arq && ultimas.get(arq) ? arq : mexidos[0]?.arquivo ?? '';

  /* ---------- fluxo no quadro: cada arquivo vira um card de código ligado a esta sessão ---------- */
  const noQuadro = useCallback((arquivos: ArquivoSessao[], foco: boolean) => {
    if (!root || !arquivos.length) return 0;
    const nodes = rf.getNodes(), edges = rf.getEdges();
    const me = rf.getNode(id);
    const x0 = (me?.position.x ?? 0) + (me?.width ?? 980) + 90, y0 = me?.position.y ?? 0;
    const meus = edges.filter((e) => e.source === id).map((e) => e.target);
    let n = meus.length;
    const novos: TramaNode[] = [], setas: TramaEdge[] = [];
    let alvo = '';
    for (const a of arquivos) {
      if (a.arquivo.includes(':') || a.arquivo.startsWith('/') || a.arquivo.split('/').includes('..')) continue; // fora da pasta do projeto
      const ja = nodes.find((x) => x.type === 'dev' && (x.data as DevData).kind === 'codigo' && ((x.data as DevData).root ?? '') === root && ((x.data as DevData).file === a.arquivo || ((x.data as DevData).tabs ?? []).length === 1 && (x.data as DevData).tabs![0] === a.arquivo));
      const cor = a.criou > 0 ? 'verde' : 'laranja';
      const rot = a.criou > 0 ? 'CRIOU' : 'EDITOU';
      if (ja) { alvo = ja.id; if (!meus.includes(ja.id)) setas.push({ id: uid(), source: id, sourceHandle: 'r', target: ja.id, targetHandle: 'l', type: 'flow', data: { label: rot, tag: 'pill', color: cor } } as TramaEdge); continue; }
      const nid = uid();
      const col = Math.floor(n / 4), lin = n % 4;
      novos.push({ id: nid, type: 'dev', position: { x: x0 + col * 680, y: y0 + lin * 420 }, width: 620, height: 380, data: { kind: 'codigo', title: a.arquivo.split('/').pop() ?? a.arquivo, root, file: a.arquivo, tabs: [a.arquivo] } as DevData } as TramaNode);
      setas.push({ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { label: rot, tag: 'pill', color: cor } } as TramaEdge);
      n++; alvo = nid;
    }
    if (novos.length || setas.length) insert(novos, setas);
    if (foco && alvo) window.setTimeout(() => void rf.fitView({ nodes: [{ id: alvo }], duration: 420, maxZoom: 1, padding: 0.3 }), 80);
    return novos.length;
  }, [id, root, rf, insert]);

  // fluxo automático: a cada leitura, arquivos novos da sessão aberta entram no quadro
  const vistos = useRef(new Set<string>());
  useEffect(() => {
    if (!d.fluxo || !conv || !real) return;
    const chave = (a: ArquivoSessao) => `${conv.id}:${a.arquivo}`;
    // 1ª leitura desta sessão (card recém-aberto ou recarregado): o que já existia não é novo
    const primeira = !vistos.current.has(`${conv.id}:*`);
    vistos.current.add(`${conv.id}:*`);
    const novos = primeira ? [] : mexidos.filter((a) => !vistos.current.has(chave(a)));
    for (const a of mexidos) vistos.current.add(chave(a));
    if (novos.length) { const k = noQuadro(novos, false); if (k) notify(`${plural(k, 'arquivo novo entrou', 'arquivos novos entraram')} no quadro.`); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv, d.fluxo]);

  const abrirSessao = (s: SessaoAgente) => { pedido.current++; lendo.current = false; if (s.agente !== aberta?.agente) { setModelo(''); setEsforco(''); } if (real && (aberta?.agente !== s.agente || aberta?.id !== s.id)) setConv(null); update(id, { aberta: { agente: s.agente, id: s.id, titulo: s.titulo } } as Partial<DevData>); setArq(''); noFim.current = true; vistos.current.clear(); };
  const abrirArquivo = (f: FerramentaAgente) => { if (f.arquivo) setArq(f.arquivo); };

  const retomar = () => {
    if (!aberta) return;
    if (!real) { notify('No app, abre um terminal já retomando esta sessão.'); return; }
    const me = rf.getNode(id);
    const nid = uid();
    insert([{ id: nid, type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 600) + 50 }, width: 760, height: 440, data: { kind: 'terminal', title: `${ag?.nome ?? 'Agente'} · ${sessao?.titulo ?? aberta.titulo ?? 'sessão'}`, preset: aberta.agente, retomar: { agente: aberta.agente, id: aberta.id }, ...(modelo ? { modelo } : {}), ...(esforco && ESFORCOS[aberta.agente] ? { esforco } : {}), auto: true, root } as DevData } as TramaNode],
      [{ id: uid(), source: id, sourceHandle: 'b', target: nid, targetHandle: 't', type: 'flow', data: { label: 'RETOMADA', tag: 'pill', color: 'azul' } } as TramaEdge]);
    window.setTimeout(() => void rf.fitView({ nodes: [{ id: nid }], duration: 420, maxZoom: 1, padding: 0.3 }), 80);
  };
  const novoAgente = (a: AgenteSessao) => {
    const me = rf.getNode(id);
    insert([{ id: uid(), type: 'dev', position: { x: me?.position.x ?? 0, y: (me?.position.y ?? 0) + (me?.height ?? 600) + 50 }, width: 760, height: 440, data: { kind: 'terminal', title: AGENTES[a].nome, preset: a, ...(modelo && MODELOS[a].some((x) => x.id === modelo) ? { modelo } : {}), ...(esforco && ESFORCOS[a]?.some((x) => x.id === esforco) ? { esforco } : {}), root } as DevData } as TramaNode]);
  };
  /* ---------- parte 2 (0.33): pull request, interface ao vivo e fluxograma das telas ---------- */
  const [pr, setPr] = useState<EstadoPr | null>(null);
  const [ocupado, setOcupado] = useState('');
  const ramoSessao = sessao?.ramo ?? '';
  // cada consulta tem um número: resposta de uma sessão anterior (ou de antes do ramo carregar) é descartada
  const prPedido = useRef(0);
  const verPr = useCallback(async () => {
    const meu = ++prPedido.current;
    if (!real || !root || !aberta) { setPr(null); return; }
    setPr({ e: 'lendo' });
    const setPrSeVale = (v: EstadoPr) => { if (meu === prPedido.current) setPr(v); };
    try {
      const [g, info] = await Promise.all([desktop!.proj.git(root).catch(() => null), desktop!.dev.git(root).catch(() => null)]);
      const repo = repoDoRemoto(info?.remote ?? '');
      const ramo = ramoSessao || g?.ramo || '';
      if (!repo) { setPrSeVale({ e: 'sem-github', msg: 'Esta pasta não está ligada a um repositório do GitHub.' }); return; }
      if (!ramoDeTrabalho(ramo)) { setPrSeVale({ e: 'principal', ramo }); return; }
      if (!desktop!.nuvem) { setPrSeVale({ e: 'sem-github', msg: 'Pull request não está disponível nesta versão.' }); return; }
      const ja = await desktop!.nuvem.pr(repo, ramo);
      if (ja) { setPrSeVale({ e: 'aberto', ramo, repo, numero: ja.numero, url: ja.url }); return; }
      if (g && g.ramo === ramo && (!g.remoto || g.aFrente > 0)) { setPrSeVale({ e: 'nao-enviado', ramo, repo, commits: g.aFrente }); return; }
      setPrSeVale({ e: 'pode', ramo, repo });
    } catch (e) {
      const m = errText(e);
      setPrSeVale(/token|401|403|GitHub CLI|conect/i.test(m) ? { e: 'sem-github', msg: 'Conecte o GitHub em Ajustes → Contas conectadas para ver e abrir pull requests.' } : { e: 'erro', msg: m });
    }
  }, [real, root, aberta?.agente, aberta?.id, ramoSessao]);
  useEffect(() => { void verPr(); }, [verPr]);
  const enviarRamo = async () => {
    setOcupado('enviar');
    try { await desktop!.proj.push(root); notify('Ramo enviado ao GitHub.'); } catch (e) { const m = errText(e); if (!/cancelad/i.test(m)) notify(m); }
    setOcupado(''); void verPr();
  };
  const abrirPr = async () => {
    if (!pr || pr.e !== 'pode' || !desktop?.nuvem) return;
    setOcupado('pr');
    const pedido = prPedido.current;
    try {
      const p = await desktop.nuvem.abrirPr(pr.repo, pr.ramo, sessao?.titulo ?? aberta?.titulo ?? `Mudanças de ${pr.ramo}`);
      // trocou de sessão enquanto o diálogo estava aberto: não marca o PR na sessão nova
      if (pedido === prPedido.current) setPr({ e: 'aberto', ramo: pr.ramo, repo: pr.repo, numero: p.numero, url: p.url });
      notify(`Pull request #${p.numero} aberto. Nada entrou em produção: ele só pede a revisão.`);
    } catch (e) { const m = errText(e); if (!/cancelad/i.test(m)) notify(m); }
    setOcupado('');
  };

  /** Interface ao vivo: o card espera o servidor do projeto e carrega sozinho; recarrega quando o agente muda arquivos. */
  const baseLocal = async () => {
    if (!real) return { base: `${window.location.origin}/exemplo-interface.html`, porta: 0 };
    let porta = 0;
    try { porta = (await desktop!.proj.run(root))?.porta ?? 0; } catch { /* sem comando reconhecido */ }
    return { base: `http://localhost:${porta || 5173}`, porta: porta || 5173 };
  };
  const garantirRodar = (perto: { x: number; y: number }) => {
    if (!real) return null;
    const ja = rf.getNodes().find((n) => n.type === 'dev' && (n.data as DevData).kind === 'terminal' && (n.data as DevData).preset === 'rodar' && ((n.data as DevData).root ?? '') === root);
    if (ja) return null;
    return { id: uid(), type: 'dev', position: perto, width: 560, height: 280, data: { kind: 'terminal', title: 'Rodar o projeto', preset: 'rodar', root, auto: true } } as TramaNode;
  };
  const verInterface = async () => {
    if (real && !root) return;
    setOcupado('ui');
    const { base } = await baseLocal();
    const me = rf.getNode(id);
    const existente = rf.getNodes().find((n) => n.type === 'embed' && (n.data as { sessao?: string; tela?: string }).sessao === id && !(n.data as { tela?: string }).tela);
    if (existente) {
      const origem = (u: string) => { try { return new URL(u).origin; } catch { return ''; } };
      const titulo = `Interface · ${sessao?.titulo ?? 'sessão'}`;
      if (origem(String((existente.data as { url?: string }).url ?? '')) !== origem(base)) update(existente.id, { url: base, title: titulo });
      else if ((existente.data as { title?: string }).title !== titulo) update(existente.id, { title: titulo });
      void rf.fitView({ nodes: [{ id: existente.id }], duration: 420, maxZoom: 1, padding: 0.2 });
      setOcupado(''); return;
    }
    const x = me?.position.x ?? 0, y = (me?.position.y ?? 0) + (me?.height ?? 600) + 60;
    const nid = uid();
    const term = garantirRodar({ x: x + 760, y });
    insert([{ id: nid, type: 'embed', position: { x, y }, width: 720, height: 520, data: { service: 'site', url: base, title: `Interface · ${sessao?.titulo ?? 'sessão'}`, root, sessao: id } } as TramaNode, ...(term ? [term] : [])],
      [{ id: uid(), source: id, sourceHandle: 'b', target: nid, targetHandle: 't', type: 'flow', data: { label: 'MOSTRA', tag: 'pill', color: 'verde' } } as TramaEdge,
        ...(term ? [{ id: uid(), source: term.id, sourceHandle: 'l', target: nid, targetHandle: 'r', type: 'flow', data: { label: 'RODA', tag: 'pill', color: 'verde' } } as TramaEdge] : [])]);
    notify(real ? `A interface aparece sozinha quando o projeto responder em ${base.replace('http://', '')}${term ? '. Abri o terminal Rodar ao lado' : ''}. Ela recarrega quando o agente mudar arquivos.` : 'Interface de exemplo. No app, ela carrega o projeto de verdade e recarrega sozinha.');
    window.setTimeout(() => void rf.fitView({ nodes: [{ id: nid }, ...(term ? [{ id: term.id }] : [])], duration: 450, maxZoom: 1, padding: 0.15 }), 80);
    setOcupado('');
  };
  // o agente mudou arquivos: recarrega a interface e as telas desta sessão (o servidor precisa de um instante para recompilar)
  // Só conta mudança nova da MESMA sessão (abrir outra sessão não recarrega nada). O aviso vai por evento,
  // sem gravar no quadro (não entra no salvar nem no desfazer).
  const ultimaVista = useRef({ k: '', t: 0 });
  const recarga = useRef(0);
  useEffect(() => {
    if (!conv) return;
    const k = `${conv.agente}:${conv.id}`;
    const t = ultimaMudanca(conv.mensagens);
    const antes = ultimaVista.current;
    ultimaVista.current = { k, t: Math.max(t, antes.k === k ? antes.t : 0) };
    if (antes.k !== k || !antes.t || t <= antes.t) return;
    window.clearTimeout(recarga.current);
    recarga.current = window.setTimeout(() => {
      const alvos = rf.getNodes().filter((n) => n.type === 'embed' && (n.data as { sessao?: string }).sessao === id).map((n) => n.id);
      if (alvos.length) window.dispatchEvent(new CustomEvent('trama:recarregar', { detail: alvos }));
    }, 1800);
  }, [conv, id, rf]);
  useEffect(() => () => window.clearTimeout(recarga.current), []);

  /** Fluxograma das telas: cada tela do projeto vira uma interface ao vivo, com setas pelos links do código. */
  const fluxoTelas = async () => {
    if (real && !root) return;
    setOcupado('telas');
    try {
      const { base } = await baseLocal();
      const telas = real ? (await desktop!.dev.scan(root)).screens : DEMO_TELAS;
      const marcadas = real ? mexidos : conv?.arquivos ?? [];
      const r = telasDaSessao(telas, marcadas, base, 8);
      if (!r.telas.length) { notify('Não achei telas neste projeto (rotas ou páginas). Use "Interface" para ver a tela inicial.'); return; }
      const nodes = rf.getNodes();
      const me = rf.getNode(id);
      const temUi = nodes.some((n) => n.type === 'embed' && (n.data as { sessao?: string; tela?: string }).sessao === id && !(n.data as { tela?: string }).tela);
      const x0 = me?.position.x ?? 0, y0 = (me?.position.y ?? 0) + (me?.height ?? 600) + 60 + (temUi ? 600 : 0);
      const ids: string[] = [], novos: TramaNode[] = [], setas: TramaEdge[] = [];
      r.telas.forEach((t, i) => {
        const ja = nodes.find((n) => n.type === 'embed' && (n.data as { sessao?: string; tela?: string }).sessao === id && (n.data as { tela?: string }).tela === t.route);
        if (ja) { ids.push(ja.id); return; }
        const nid = uid(); ids.push(nid);
        const col = i % 4, lin = Math.floor(i / 4);
        const url = real ? t.url : base;
        novos.push({ id: nid, type: 'embed', position: { x: x0 + col * 600, y: y0 + lin * 460 }, width: 540, height: 370, data: { service: 'site', url, title: t.title || t.route, root, sessao: id, tela: t.route } } as TramaNode);
        if (t.mexida) setas.push({ id: uid(), source: id, sourceHandle: 'b', target: nid, targetHandle: 't', type: 'flow', data: { label: t.mexida === 'criou' ? 'CRIOU' : 'MUDOU', tag: 'pill', color: t.mexida === 'criou' ? 'verde' : 'laranja' } } as TramaEdge);
      });
      const existe = (a: string, b: string) => rf.getEdges().some((e) => e.source === a && e.target === b);
      for (const s of r.setas) if (!existe(ids[s.de], ids[s.para])) setas.push({ id: uid(), source: ids[s.de], sourceHandle: 'r', target: ids[s.para], targetHandle: 'l', type: 'flow', data: { label: 'LEVA A', tag: 'pill', color: 'azul' } } as TramaEdge);
      const term = novos.length ? garantirRodar({ x: x0 + 4 * 600, y: y0 }) : null;
      if (novos.length || setas.length || term) insert([...novos, ...(term ? [term] : [])], setas);
      // código de cada tela que a sessão mexeu, ligado à tela (entender o código dela)
      const tocadas = r.telas.map((t, i) => ({ t, nid: ids[i] })).filter((x) => x.t.mexida);
      if (real && tocadas.length) {
        noQuadro(tocadas.map((x) => mexidos.find((m) => m.arquivo === x.t.file)!).filter(Boolean), false);
        window.setTimeout(() => {
          const cods = rf.getNodes().filter((n) => n.type === 'dev' && (n.data as DevData).kind === 'codigo' && ((n.data as DevData).root ?? '') === root);
          const extra: TramaEdge[] = [];
          for (const x of tocadas) { const c = cods.find((n) => (n.data as DevData).file === x.t.file); if (c && !rf.getEdges().some((e) => e.source === x.nid && e.target === c.id)) extra.push({ id: uid(), source: x.nid, sourceHandle: 'r', target: c.id, targetHandle: 'l', type: 'flow', data: { label: 'CÓDIGO', tag: 'pill', color: 'roxo' } } as TramaEdge); }
          if (extra.length) insert([], extra);
        }, 120);
      }
      notify(`${plural(r.telas.length, 'tela', 'telas')} no quadro${r.tocadas ? ` (${r.tocadas} desta sessão)` : ''}${r.total > r.telas.length ? `, de ${r.total} do projeto` : ''}. Cada uma é clicável e recarrega quando o agente mudar o código.`);
      window.setTimeout(() => void rf.fitView({ nodes: ids.map((x) => ({ id: x })), duration: 500, maxZoom: 1, padding: 0.12 }), 160);
    } catch (e) { notify(errText(e)); } finally { setOcupado(''); }
  };

  const copiar = () => { const c = conv?.retomar ?? sessao?.retomar; if (c) { void navigator.clipboard.writeText(c); notify('Comando copiado.'); } };

  const mf = ultimas.get(sel);
  return (
    <div className="ag" onKeyDown={stop}>
      <div className="cd-hd">
        <span className="cd-badge ag-badge">{aberta ? <AgenteLogo a={aberta.agente} size={16} /> : '⌘'}</span>
        <span className="cd-name"><b className="ell">{d.title || 'Sessões dos agentes'}</b><small className="ell">{root ? root : real ? 'Escolha a pasta do projeto' : 'Exemplo (abra uma pasta no app)'}</small></span>
        <button className="op-btn ag-acao" disabled={!!ocupado || (real && !root)} onClick={() => void verInterface()} title="Mostra a interface do projeto ao vivo, clicável, e recarrega quando o agente mudar arquivos"><Icon name="monitor" size={13} />Interface</button>
        <button className="op-btn ag-acao" disabled={!!ocupado || (real && !root)} onClick={() => void fluxoTelas()} title="Desenha as telas do projeto como fluxograma: cada tela ao vivo, setas pelos links do código"><Icon name="route" size={13} />{ocupado === 'telas' ? 'Lendo telas…' : 'Fluxo das telas'}</button>
        <label className="ag-int" title="De quanto em quanto tempo reler as sessões. Só lê arquivos do computador: não gasta tokens.">
          <Icon name="history" size={13} />
          <select className="nodrag" value={intervalo} onChange={(e) => update(id, { intervalo: Number(e.target.value) } as Partial<DevData>)} aria-label="Reler a cada">
            {INTERVALOS.map((s) => <option key={s} value={s}>a cada {rotIntervalo(s)}</option>)}
          </select>
        </label>
        <button className="cd-btn" title="Reler agora" aria-label="Reler agora" onClick={() => { void carregarLista(); void carregarConversa(); }}><Icon name="history" size={14} /></button>
        <ExpandBtn id={id} />
      </div>
      {err && <div className="cd-err">{err}</div>}
      <div className="ag-cols nodrag nowheel">
        {/* lista */}
        <div className="ag-lista">
          <div className="ag-filtros" role="tablist" aria-label="Filtrar por agente">
            <button role="tab" aria-selected={!d.filtro} className={!d.filtro ? 'on' : ''} onClick={() => update(id, { filtro: '' } as Partial<DevData>)}>Todos<em>{lista?.length ?? 0}</em></button>
            {(Object.keys(AGENTES) as AgenteSessao[]).filter((a) => contagem[a] || d.filtro === a).map((a) => (
              <button key={a} role="tab" aria-selected={d.filtro === a} className={d.filtro === a ? 'on' : ''} title={AGENTES[a].nome} onClick={() => update(id, { filtro: d.filtro === a ? '' : a } as Partial<DevData>)}><AgenteLogo a={a} size={13} /><em>{contagem[a]}</em></button>
            ))}
          </div>
          <input className="field ag-busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar sessões" aria-label="Buscar sessões" />
          <div className="ag-itens">
            {real && root && !lista && <EsqueletoSessoes rotulo="Procurando sessões nesta pasta" />}
            {filtradas.map((s) => {
              const on = aberta?.agente === s.agente && aberta.id === s.id;
              return (
                <button key={s.agente + s.id} className={`ag-item${on ? ' on' : ''}`} onClick={() => abrirSessao(s)} title={s.primeira || s.titulo}>
                  <AgenteLogo a={s.agente} size={16} />
                  <span className="ag-it"><b className="ell">{s.titulo}</b><small className="ell">{[AGENTES[s.agente].nome, s.ramo, plural(s.mensagens, 'msg', 'msgs')].filter(Boolean).join(' · ')}</small></span>
                  <span className="ag-when">{s.ativa && <i className="ag-viva" title="Mexida há pouco" />}{ago(s.quando)}</span>
                </button>
              );
            })}
            {lista && !filtradas.length && <div className="fx-empty">{lista.length ? 'Nenhuma sessão com esse filtro.' : 'Nenhuma sessão de agente nesta pasta ainda. Quando o Claude Code, Codex, Gemini, Cursor ou Antigravity trabalharem aqui, a conversa aparece nesta lista.'}</div>}
            {real && !root && <div className="fx-empty">Este card acompanha uma pasta de projeto. Crie-o a partir de um espaço de programação.</div>}
          </div>
          <div className="ag-novo" title="Abrir um agente novo nesta pasta, num terminal do quadro">
            <small>Novo</small>
            {real && root && <button className="ag-novo-f" title="Vários agentes ao mesmo tempo, cada um numa cópia deste projeto" onClick={() => navigate(`/frota?projeto=${encodeURIComponent(root)}`)}>Na Frota</button>}
            {(Object.keys(AGENTES) as AgenteSessao[]).map((a) => <button key={a} className="ag-novo-b" title={`Novo ${AGENTES[a].nome}`} aria-label={`Novo ${AGENTES[a].nome}`} onClick={() => novoAgente(a)}><AgenteLogo a={a} size={14} /></button>)}
          </div>
        </div>
        {/* chat */}
        <div className="ag-chat">
          {conv ? (
            <>
              <div className="ag-chat-hd">
                <AgenteLogo a={conv.agente} size={15} />
                <b className="ell">{sessao?.titulo ?? aberta?.titulo ?? 'Sessão'}</b>
                {(sessao?.ativa || conv.ativa) && <span className="ag-tag viva">ativa</span>}
                {sessao?.modelo && <span className="ag-tag">{sessao.modelo}</span>}
                {conv.cortado && <span className="ag-tag" title={`Mostrando as últimas ${conv.mensagens.length} de ${conv.total} mensagens`}>últimas {conv.mensagens.length}</span>}
                <span className="ag-pr" role="status" aria-label="Pull request da sessão">
                  {!real && <button className="op-btn" onClick={() => notify('No app, abre o pull request do ramo desta sessão no GitHub (pede confirmação).')}>Abrir pull request</button>}
                  {pr?.e === 'lendo' && <small>conferindo o ramo…</small>}
                  {pr?.e === 'aberto' && <button className="ag-tag pr-on" onClick={() => abrirLink(pr.url)} title={pr.url}>PR #{pr.numero} aberto</button>}
                  {pr?.e === 'pode' && <button className="op-btn p" disabled={!!ocupado} onClick={() => void abrirPr()} title={`De ${pr.ramo} em ${pr.repo}`}>{ocupado === 'pr' ? 'Abrindo…' : 'Abrir pull request'}</button>}
                  {pr?.e === 'nao-enviado' && <button className="op-btn" disabled={!!ocupado} onClick={() => void enviarRamo()} title={`O ramo ${pr.ramo} ainda não está no GitHub${pr.commits ? ` (${pr.commits} commits a enviar)` : ''}`}>{ocupado === 'enviar' ? 'Enviando…' : 'Enviar ramo'}</button>}
                  {pr?.e === 'principal' && <small title="Pull request só sai de um ramo de trabalho">no ramo principal{pr.ramo ? ` (${pr.ramo})` : ''}</small>}
                  {(pr?.e === 'sem-github' || pr?.e === 'erro') && <small title={pr.msg}>{pr.e === 'sem-github' ? 'sem GitHub' : 'PR indisponível'}</small>}
                </span>
              </div>
              <div className="ag-msgs" ref={chatRef} onScroll={(e) => { const el = e.currentTarget; noFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
                {conv.mensagens.map((m, i) => <Mensagem key={i} m={m} abrir={abrirArquivo} />)}
              </div>
            </>
          ) : (
            <div className="ag-vazio">
              <span className="ag-vazio-ic">💬</span>
              <b>{aberta ? 'Lendo a conversa…' : 'Escolha uma sessão'}</b>
              <small>A conversa aparece aqui como chat, com o que o agente leu, rodou e mudou.</small>
            </div>
          )}
          <div className="ag-ft">
            <select className="nodrag ag-modelo" value={modelo} onChange={(e) => setModelo(e.target.value)} aria-label="Modelo" title="Modelo usado ao retomar ou abrir um agente">
              <option value="">Modelo padrão</option>
              {(MODELOS[aberta?.agente ?? 'claude'] ?? []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
            {ESFORCOS[aberta?.agente ?? 'claude'] && (
              <select className="nodrag ag-modelo" value={esforco} onChange={(e) => setEsforco(e.target.value)} aria-label="Esforço" title="Quanto o modelo pensa antes de responder">
                <option value="">Esforço padrão</option>
                {ESFORCOS[aberta?.agente ?? 'claude']!.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
            )}            <button className="op-btn p" disabled={!aberta} onClick={retomar} title={conv?.retomar ?? ''}>Retomar no terminal</button>
            <button className="cd-btn" disabled={!aberta} onClick={copiar} title="Copiar o comando de retomar" aria-label="Copiar o comando de retomar"><Icon name="copy" size={14} /></button>

          </div>
        </div>
        {/* arquivos ao lado */}
        <div className="ag-arqs">
          <div className="ag-arqs-hd">
            <span className="ag-lado" role="tablist" aria-label="Coluna da direita">
              <button role="tab" aria-selected={lado === 'arquivos'} className={lado === 'arquivos' ? 'on' : ''} onClick={() => setLado('arquivos')}>Arquivos mexidos</button>
              <button role="tab" aria-selected={lado === 'commits'} className={lado === 'commits' ? 'on' : ''} onClick={() => setLado('commits')}>Commits</button>
            </span>
            <small>{lidoEm ? `lido ${hora(lidoEm)}` : ''}</small>
          </div>
          {lado === 'commits' ? (real && !root ? <div className="fx-empty">Abra uma pasta de projeto para ver os commits.</div> : <CommitsSessao root={root} ramo={sessao?.ramo} ativa={!!(sessao?.ativa || conv?.ativa)} intervalo={intervalo} />) : <>
          <div className="ag-arqs-list">
            {mexidos.map((a) => (
              <button key={a.arquivo} className={`ag-arq${sel === a.arquivo ? ' on' : ''}`} onClick={() => setArq(a.arquivo)} title={a.arquivo}>
                <FileBadge file={a.arquivo} /><span className="ell">{a.arquivo}</span>
                <em className={a.criou ? 'add' : 'mod'}>{a.criou ? 'novo' : `${a.editou}×`}</em>
              </button>
            ))}
            {conv && !mexidos.length && <div className="fx-empty">Nenhum arquivo mudado nesta sessão.</div>}
            {lidos.length > 0 && <div className="ag-lidos" title={lidos.map((a) => a.arquivo).join('\n')}>e leu {plural(lidos.length, 'arquivo', 'arquivos')}</div>}
          </div>
          <AnimatePresence initial={false} mode="wait">
            {mf && (
              <motion.div key={sel} className="ag-prev" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                <div className="ag-prev-hd"><FileBadge file={sel} /><span className="ell">{sel}</span></div>
                <Mudanca f={mf} />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="ag-arqs-ft">
            <button className="op-btn" disabled={!sel || !root} onClick={() => { const a = mexidos.find((x) => x.arquivo === sel); if (a) noQuadro([a], true); }}>Abrir</button>
            <button className="op-btn" disabled={!mexidos.length || !root} title="Cada arquivo vira um card de código ligado a esta sessão" onClick={() => { const k = noQuadro(mexidos, true); notify(k ? `${plural(k, 'card de código', 'cards de código')} no quadro.` : 'Os arquivos já estão no quadro.'); }}>Fluxo no quadro</button>
            <label className="ag-auto" title="A cada leitura, arquivos novos desta sessão entram no quadro sozinhos">
              <input type="checkbox" checked={!!d.fluxo} onChange={(e) => { if (e.target.checked && conv) { vistos.current.add(`${conv.id}:*`); for (const a of mexidos) vistos.current.add(`${conv.id}:${a.arquivo}`); } update(id, { fluxo: e.target.checked } as Partial<DevData>); }} /> automático
            </label>
          </div>
          </>}
        </div>
      </div>
    </div>
  );
}
