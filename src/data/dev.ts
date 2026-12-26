/**
 * Elementos de desenvolvimento (0.13): Tela (wireframe de app), Agente IA (ferramenta com prompt e portas)
 * e Dado (nó de linhagem: origem, status, dono, tamanho e prévia).
 */
import type { ColorName, ElStyle } from './types';
import type { AgenteSessao, N8nExecution, NotionTable, PullRequest, TermPreset } from '../platform';
import { ordenar, type Achado, type Evidencia } from './agente';
import { STEPS, metaOf, newStep, stepByType, type StepData } from './n8n';

export const DEV_KINDS = ['tela', 'agente', 'dado', 'terminal', 'aovivo', 'github', 'pr', 'notion', 'clickup', 'crm', 'passo', 'n8n', 'codigo', 'arquivos', 'sessoes', 'agentes', 'ambientes', 'banco', 'raiox', 'qa', 'frota'] as const;
export type DevKind = (typeof DEV_KINDS)[number];
export type Device = 'celular' | 'computador' | 'tablet';
export type AgentTool = 'claude' | 'codex' | 'gemini' | 'cursor' | 'figma' | 'shadcn' | 'playground' | 'mcp' | 'api' | 'script';
export type DataSource = 'bigquery' | 'storage' | 'powerbi' | 'planilha' | 'banco' | 'api' | 'jupyter' | 'atlas' | 'arquivo';

export type DevData = {
  kind: DevKind; title: string; sub?: string; color?: ColorName; n?: number;
  /* Tela */
  device?: Device; dark?: boolean; blocks?: string[]; route?: string; file?: string; /** pasta do projeto (modo desenvolvedor) */ root?: string;
  /* Agente */
  tool?: AgentTool; prompt?: string; inputs?: string[]; outputs?: string[]; out?: string; status?: string;
  /* Dado */
  source?: DataSource; owner?: string; updated?: string; size?: string; rows?: string; values?: number[]; fields?: string[];
  /* Terminal */
  preset?: TermPreset; fontSize?: number;
  /* Editor de código: linha para onde ir ao abrir (o texto do arquivo nunca é guardado aqui) */
  line?: number;
  /** Editor de código: arquivos abertos em abas (o ativo é `file`) e a árvore de pastas ao lado. */
  tabs?: string[];
  /** Segundo arquivo, à direita, quando o editor está dividido. */
  file2?: string;
  tree?: boolean;
  /* Ao vivo */
  watching?: boolean; feed?: FeedItem[]; branch?: string; changed?: number;
  /* GitHub e PR */
  repo?: string; prs?: PullRequest[]; checked?: number; pr?: PullRequest; files?: { file: string; status: string; add: number; del: number }[];
  /* Base do Notion (cópia das linhas, visualização e agrupamento) */
  nt?: NotionTable; ntView?: 'tabela' | 'quadro' | 'lista'; ntGroup?: string; /** CRM conectado direto */ crmP?: 'hubspot' | 'pipedrive';
  /* Central de nuvem: de onde ler os ambientes e qual base de dados (só identificadores; tokens ficam no cofre) */
  vercel?: string; vercelTime?: string; vercelNome?: string; cloudflare?: string; cfNome?: string; gcloud?: boolean; sbRef?: string; sbNome?: string; ambiente?: 'producao' | 'staging' | 'dev';
  /* Raio-X (investigação com evidências) e QA (achados de quem usou o app) */
  pergunta?: string; alvo?: string; conclusao?: string; evid?: Evidencia[]; duvidas?: string[]; achados?: Achado[];
  /** Terminal: começar sozinho ao aparecer (botão Rodar). */
  auto?: boolean; /** Rodar com npm no lugar do gerenciador que falta, ou instalando o gerenciador antes. `bibliotecas`: só instala de novo o que o projeto usa. */ usar?: 'npm' | 'instalar' | 'bibliotecas';
  /* Sessões dos agentes (0.29) */
  /** Terminal: retomar esta sessão de agente ao iniciar. */ retomar?: { agente: AgenteSessao; id: string };
  /** Terminal: modelo escolhido para o agente (vai como --model / -m). */ modelo?: string; /** Terminal: esforço (--effort / model_reasoning_effort). */ esforco?: string;
  /** Sessões dos agentes: sessão aberta no chat, filtro por agente e de quanto em quanto tempo reler (segundos). */
  aberta?: { agente: AgenteSessao; id: string; titulo?: string }; filtro?: AgenteSessao | ''; intervalo?: number;
  /** Sessões dos agentes: arquivos novos da sessão entram sozinhos no quadro. */ fluxo?: boolean;
  /* Automação (n8n): passo do fluxo e card do fluxo no n8n */
  step?: StepData; wfId?: string; wfUrl?: string; wfActive?: boolean; wfName?: string; execs?: N8nExecution[]; sent?: number;
} & ElStyle;
export type FeedItem = { at: number; k: 'tela' | 'api' | 'tabela' | 'arquivo' | 'commit' | 'info'; t: string };
export const TERM_PRESETS: Record<TermPreset, { label: string; glyph: string; c: ColorName }> = {
  shell: { label: 'Terminal', glyph: '$', c: 'cinza' },
  claude: { label: 'Claude Code', glyph: '✳', c: 'laranja' },
  codex: { label: 'Codex', glyph: '◎', c: 'cinza' },
  gemini: { label: 'Gemini CLI', glyph: '✦', c: 'azul' },
  cursor: { label: 'Cursor Agent', glyph: '▲', c: 'cinza' },
  antigravity: { label: 'Antigravity (agy)', glyph: 'A', c: 'azul' },
  opencode: { label: 'opencode', glyph: 'o', c: 'cinza' },
  copilot: { label: 'Copilot CLI', glyph: 'C', c: 'cinza' },
  aider: { label: 'Aider', glyph: 'A', c: 'verde' },
  npm: { label: 'npm run dev', glyph: '▶', c: 'verde' },
  gh: { label: 'GitHub CLI (login)', glyph: '⑂', c: 'cinza' },
  n8n: { label: 'n8n neste computador', glyph: '∞', c: 'rosa' },
  teleport: { label: 'Trazer sessão da nuvem', glyph: '☁', c: 'laranja' },
  rodar: { label: 'Rodar o projeto', glyph: '▶', c: 'verde' },
};

export const DEVICE_SIZE: Record<Device, { w: number; h: number }> = { celular: { w: 200, h: 400 }, tablet: { w: 320, h: 420 }, computador: { w: 460, h: 320 } };
export const DEV_SIZE: Record<DevKind, { w: number; h: number }> = { tela: DEVICE_SIZE.celular, agente: { w: 300, h: 230 }, dado: { w: 270, h: 200 }, terminal: { w: 560, h: 360 }, aovivo: { w: 320, h: 400 }, github: { w: 380, h: 420 }, pr: { w: 300, h: 210 }, notion: { w: 640, h: 420 }, clickup: { w: 640, h: 420 }, crm: { w: 760, h: 460 }, passo: { w: 230, h: 92 }, n8n: { w: 400, h: 380 }, codigo: { w: 640, h: 480 }, arquivos: { w: 300, h: 520 }, sessoes: { w: 420, h: 520 }, agentes: { w: 980, h: 600 }, ambientes: { w: 460, h: 560 }, banco: { w: 720, h: 500 }, raiox: { w: 520, h: 560 }, qa: { w: 560, h: 560 }, frota: { w: 340, h: 460 } };

export const TOOL_META: Record<AgentTool, { label: string; c: ColorName; glyph: string; run?: 'claude' | 'codex' | 'gemini' }> = {
  claude: { label: 'Claude', c: 'laranja', glyph: '✳', run: 'claude' },
  codex: { label: 'Codex', c: 'cinza', glyph: '◎', run: 'codex' },
  gemini: { label: 'Gemini', c: 'azul', glyph: '✦', run: 'gemini' },
  cursor: { label: 'Cursor', c: 'cinza', glyph: '▲' },
  figma: { label: 'Figma', c: 'rosa', glyph: '◐' },
  shadcn: { label: 'shadcn/ui', c: 'cinza', glyph: '⁄' },
  playground: { label: 'Playground', c: 'verde', glyph: '▶' },
  mcp: { label: 'Conector MCP', c: 'roxo', glyph: '⌘' },
  api: { label: 'API', c: 'azul', glyph: '{}' },
  script: { label: 'Script', c: 'amarelo', glyph: '$' },
};
export const SOURCE_META: Record<DataSource, { label: string; c: ColorName; glyph: string }> = {
  bigquery: { label: 'BigQuery', c: 'azul', glyph: '◈' },
  storage: { label: 'Cloud Storage', c: 'azul', glyph: '▤' },
  powerbi: { label: 'Power BI', c: 'amarelo', glyph: '▥' },
  planilha: { label: 'Planilha', c: 'verde', glyph: '▦' },
  banco: { label: 'Banco de dados', c: 'roxo', glyph: '◫' },
  api: { label: 'API', c: 'rosa', glyph: '{}' },
  jupyter: { label: 'Jupyter', c: 'laranja', glyph: '◍' },
  atlas: { label: 'Catálogo', c: 'verde', glyph: '◉' },
  arquivo: { label: 'Arquivo', c: 'cinza', glyph: '▢' },
};

/* ---------- Tela: blocos do wireframe ---------- */
export type Block =
  | { k: 'barra'; t: string } | { k: 'busca'; t: string } | { k: 'abas'; items: string[] } | { k: 'menu'; items: string[] }
  | { k: 'titulo'; t: string } | { k: 'texto'; t: string } | { k: 'imagem'; t: string } | { k: 'lista'; n: number; t: string }
  | { k: 'cartoes'; n: number; t: string } | { k: 'campo'; t: string } | { k: 'botao'; t: string } | { k: 'grafico'; t: string }
  | { k: 'avatar'; t: string } | { k: 'player'; t: string } | { k: 'tabela'; n: number; t: string } | { k: 'lateral'; items: string[] };

const BLOCK_ALIAS: Record<string, Block['k']> = {
  barra: 'barra', topo: 'barra', header: 'barra', cabecalho: 'barra', busca: 'busca', pesquisa: 'busca', search: 'busca',
  abas: 'abas', tabs: 'abas', menu: 'menu', rodape: 'menu', nav: 'menu', titulo: 'titulo', title: 'titulo', texto: 'texto', text: 'texto',
  imagem: 'imagem', foto: 'imagem', banner: 'imagem', image: 'imagem', lista: 'lista', list: 'lista', cartoes: 'cartoes', cards: 'cartoes', grade: 'cartoes',
  campo: 'campo', input: 'campo', botao: 'botao', button: 'botao', grafico: 'grafico', chart: 'grafico', avatar: 'avatar', perfil: 'avatar',
  player: 'player', video: 'player', musica: 'player', tabela: 'tabela', table: 'tabela', lateral: 'lateral', sidebar: 'lateral',
};
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** "botão: Entrar", "abas: Início | Explorar", "lista: 4 Pedidos", "imagem" → bloco. */
export function parseBlock(line: string): Block | null {
  const m = /^\s*([^:]+?)\s*(?::\s*(.*))?$/.exec(line);
  if (!m) return null;
  const k = BLOCK_ALIAS[fold(m[1])];
  const rest = (m[2] ?? '').trim();
  if (!k) return line.trim() ? { k: 'texto', t: line.trim() } : null;
  const items = rest.split('|').map((x) => x.trim()).filter(Boolean);
  const num = /^(\d+)\s*(.*)$/.exec(rest);
  switch (k) {
    case 'abas': case 'menu': case 'lateral': return { k, items: items.length ? items : k === 'menu' ? ['Início', 'Busca', 'Perfil'] : ['Aba 1', 'Aba 2', 'Aba 3'] };
    case 'lista': case 'cartoes': case 'tabela': return { k, n: Math.max(1, Math.min(8, num ? +num[1] : 3)), t: num ? num[2] : rest };
    default: return { k, t: rest } as Block;
  }
}
export const parseBlocks = (lines: string[] = []) => lines.map(parseBlock).filter((b): b is Block => !!b);

export const DEFAULT_BLOCKS: Record<Device, string[]> = {
  celular: ['barra: Início', 'busca: Buscar', 'imagem', 'cartoes: 2', 'lista: 3', 'menu: Início | Busca | Perfil'],
  tablet: ['barra: Painel', 'abas: Hoje | Semana | Mês', 'grafico', 'cartoes: 3'],
  computador: ['barra: Painel', 'lateral: Início | Projetos | Relatórios | Ajustes', 'titulo: Visão geral', 'cartoes: 3', 'grafico'],
};

export function newDev(kind: DevKind = 'tela', sample = true): DevData {
  if (kind === 'terminal') return { kind, title: 'Terminal', preset: 'claude' };
  if (kind === 'aovivo') return { kind, title: 'Projeto ao vivo', feed: [] };
  if (kind === 'github') return { kind, title: 'GitHub', repo: '' };
  if (kind === 'pr') return { kind, title: 'Pull request' };
  if (kind === 'notion') return { kind, title: 'Base do Notion', ntView: 'tabela' };
  if (kind === 'clickup') return { kind, title: 'Lista do ClickUp', ntView: 'quadro' };
  if (kind === 'crm') return { kind, title: 'CRM de vendas', ntView: 'quadro' };
  if (kind === 'passo') return { kind, title: 'Webhook', color: 'roxo', step: { type: 'n8n-nodes-base.webhook', v: 2, params: { httpMethod: 'POST', path: 'trama-entrada' } } };
  if (kind === 'n8n') return { kind, title: 'Automação n8n' };
  if (kind === 'codigo') return { kind, title: 'Editor de código' };
  if (kind === 'arquivos') return { kind, title: 'Arquivos do projeto' };
  if (kind === 'sessoes') return { kind, title: 'Sessões na nuvem', repo: '' };
  if (kind === 'agentes') return { kind, title: 'Sessões dos agentes', intervalo: 20 };
  if (kind === 'ambientes') return { kind, title: 'Ambientes', repo: '' };
  if (kind === 'banco') return { kind, title: 'Base de dados' };
  if (kind === 'raiox') return { kind, title: 'Raio-X', evid: [], duvidas: [] };
  if (kind === 'frota') return { kind, title: 'Frota' };
  if (kind === 'qa') return { kind, title: 'Relatório de QA', achados: [] };
  if (!sample) return kind === 'tela' ? { kind, title: 'Tela', device: 'celular', blocks: DEFAULT_BLOCKS.celular } : kind === 'agente' ? { kind, title: 'Agente', tool: 'claude', color: 'laranja' } : { kind, title: 'dados', source: 'arquivo' };
  if (kind === 'agente') return { kind, title: 'Agente', tool: 'claude', prompt: 'Descreva o que este passo faz…', inputs: ['Entrada'], outputs: ['Resultado'], color: 'laranja' };
  if (kind === 'dado') return { kind, title: 'tabela_vendas', source: 'bigquery', status: 'Ativo', owner: 'Equipe de dados', updated: 'Hoje', size: '1,2 GB', rows: '3,4 mi', values: [4, 6, 5, 8, 7, 9, 12, 10, 13] };
  return { kind: 'tela', title: 'Tela inicial', device: 'celular', blocks: DEFAULT_BLOCKS.celular };
}

/* ---------- formato da IA ---------- */
type Rec = Record<string, unknown>;
const str = (v: unknown) => (v == null || v === '' ? undefined : String(v));
const list = (v: unknown): string[] | undefined => (Array.isArray(v) ? v.map(String).filter(Boolean) : typeof v === 'string' && v.trim() ? v.split(/\n|;/).map((x) => x.trim()).filter(Boolean) : undefined);
const num = (v: unknown) => (v == null || v === '' || !isFinite(Number(v)) ? undefined : Number(v));
const pick = <T extends string>(v: unknown, opts: readonly T[], alias: Record<string, T> = {}): T | undefined => {
  const f = v == null ? '' : fold(String(v));
  return (opts as readonly string[]).includes(f) ? (f as T) : alias[f];
};
const DEVICE_ALIAS: Record<string, Device> = { mobile: 'celular', telefone: 'celular', phone: 'celular', app: 'celular', desktop: 'computador', web: 'computador', site: 'computador', pc: 'computador', ipad: 'tablet' };
const TOOL_ALIAS: Record<string, AgentTool> = { 'claude code': 'claude', opus: 'claude', anthropic: 'claude', chatgpt: 'codex', openai: 'codex', gpt: 'codex', 'shadcn/ui': 'shadcn', conector: 'mcp', 'multi-connector': 'mcp', http: 'api', terminal: 'script', codigo: 'script' };
const SOURCE_ALIAS: Record<string, DataSource> = { 'cloud storage': 'storage', gcs: 'storage', s3: 'storage', bucket: 'storage', 'power bi': 'powerbi', bi: 'powerbi', looker: 'powerbi', excel: 'planilha', sheets: 'planilha', postgres: 'banco', mysql: 'banco', sql: 'banco', supabase: 'banco', notebook: 'jupyter', catalogo: 'atlas', csv: 'arquivo' };

/** Converte os campos da IA (português) para DevData. */
export function devFromSpec(kind: DevKind, p: Rec, base: Partial<DevData> = {}): DevData {
  const d: DevData = { ...newDev(kind, false), ...base, kind };
  const t = str(p.titulo ?? p.title ?? p.nome); if (t) d.title = t;
  const sub = str(p.detalhe ?? p.subtitulo); if (sub) d.sub = sub;
  const n = num(p.numero); if (n != null) d.n = n;
  if (kind === 'tela') {
    const dev = pick(p.dispositivo, ['celular', 'computador', 'tablet'] as const, DEVICE_ALIAS); if (dev) { d.device = dev; if (!p.blocos) d.blocks = DEFAULT_BLOCKS[dev]; }
    const b = list(p.blocos); if (b) d.blocks = b;
    if (p.escuro != null) d.dark = !!p.escuro;
    const r = str(p.rota); if (r) d.route = r;
    const f = str(p.arquivo); if (f) d.file = f;
    const rt = str(p.pasta); if (rt) d.root = rt;
  } else if (kind === 'terminal' || kind === 'aovivo' || kind === 'github' || kind === 'pr' || kind === 'codigo' || kind === 'arquivos' || kind === 'sessoes' || kind === 'agentes' || kind === 'ambientes' || kind === 'banco' || kind === 'raiox' || kind === 'qa' || kind === 'frota') {
    const pg = str(p.pergunta); if (pg && kind === 'raiox') d.pergunta = pg;
    const f = str(p.arquivo); if (f && kind === 'codigo') d.file = f;
    const rt = str(p.pasta); if (rt) d.root = rt;
    if (kind === 'aovivo' && rt && p.acompanhando === true) d.watching = true;
    const pr = pick(p.ferramenta, Object.keys(TERM_PRESETS) as TermPreset[], { 'claude code': 'claude', chatgpt: 'codex', openai: 'codex', 'cursor-agent': 'cursor', agy: 'antigravity', 'github copilot': 'copilot', bash: 'shell', powershell: 'shell', terminal: 'shell' });
    if (pr && kind === 'terminal') d.preset = pr;
    const repo = str(p.repositorio); if (repo && /^[\w.-]+\/[\w.-]+$/.test(repo)) d.repo = repo;
  } else if (kind === 'notion' || kind === 'clickup' || kind === 'crm') {
    const v = pick(p.visualizacao, ['tabela', 'quadro', 'lista'] as const, { board: 'quadro', kanban: 'quadro', table: 'tabela', list: 'lista' }); if (v) d.ntView = v;
    const g = str(p.agrupar_por); if (g) d.ntGroup = g;
    // Base de exemplo (modelos): colunas {nome, tipo, opcoes} e linhas como listas de valores.
    if (Array.isArray(p.colunas) && Array.isArray(p.linhas)) {
      const props = (p.colunas as unknown[]).map((c) => {
        const o = (c && typeof c === 'object' ? c : { nome: c }) as Rec;
        const tipo = String(o.tipo ?? 'rich_text');
        return { name: String(o.nome ?? ''), type: tipo, ...(Array.isArray(o.opcoes) ? { options: (o.opcoes as unknown[]).map((x) => { const [n, c2] = String(x).split(':'); return { name: n, color: c2 ?? 'default' }; }) } : {}) };
      }).filter((x) => x.name);
      const rows = (p.linhas as unknown[]).filter(Array.isArray).slice(0, 300).map((r, i) => ({ id: `ex-${i}`, url: '', cells: Object.fromEntries(props.map((pp, j) => [pp.name, String((r as unknown[])[j] ?? '')])) }));
      d.nt = { id: '', title: d.title, url: '', props, rows, at: Date.now() };
    }
  } else if (kind === 'passo') {
    // Passo de automação (n8n): "passo" é a chave do catálogo (webhook, telegram, se…) ou "tipo_n8n" o tipo exato do nó.
    const key = str(p.passo); const tn = str(p.tipo_n8n);
    const def = (key && STEPS.find((x) => x.key === fold(key) || fold(x.label) === fold(key))) || (tn ? stepByType(tn) : undefined);
    if (def) Object.assign(d, newStep(def.key), { title: d.title === 'Webhook' ? def.label.replace(/ \(.*\)$/, '') : d.title });
    else if (tn && /^[@\w./-]+$/.test(tn)) d.step = { type: tn, v: num(p.versao) ?? 1, params: {} };
    if (t) d.title = t;
    if (!p.cor && d.step) d.color = metaOf(d.step.type).color;
    if (p.parametros && typeof p.parametros === 'object' && d.step) d.step = { ...d.step, params: { ...d.step.params, ...(p.parametros as Rec) } };
    const nota = str(p.nota); if (nota) d.sub = nota;
  } else if (kind === 'n8n') {
    const w = str(p.automacao_id); if (w && /^[\w-]+$/.test(w)) d.wfId = w;
  } else if (kind === 'agente') {
    const tool = pick(p.ferramenta, Object.keys(TOOL_META) as AgentTool[], TOOL_ALIAS); if (tool) { d.tool = tool; if (!p.cor) d.color = TOOL_META[tool].c; }
    const pr = str(p.prompt ?? p.instrucao); if (pr) d.prompt = pr;
    const i = list(p.entradas); if (i) d.inputs = i;
    const o = list(p.saidas); if (o) d.outputs = o;
    const s = str(p.situacao ?? p.status); if (s) d.status = s;
  } else {
    const src = pick(p.origem, Object.keys(SOURCE_META) as DataSource[], SOURCE_ALIAS); if (src) d.source = src;
    const sz = p.tamanho_dados ?? (['s', 'm', 'l', 'xl'].includes(String(p.tamanho)) ? undefined : p.tamanho);
    const vals: [keyof DevData, unknown][] = [['status', p.situacao ?? p.status], ['owner', p.dono], ['updated', p.atualizado], ['size', sz], ['rows', p.linhas_dados ?? (Array.isArray(p.linhas) ? undefined : p.linhas)]];
    for (const [k, v] of vals) { const x = str(v); if (x) (d as Rec)[k] = x; }
    if (Array.isArray(p.valores)) d.values = (p.valores as unknown[]).map(Number).filter((x) => isFinite(x)).slice(0, 40);
    if (Array.isArray(p.campos)) d.fields = (p.campos as unknown[]).map((c) => (c && typeof c === 'object' ? String((c as Rec).nome ?? '') : String(c))).filter(Boolean);
  }
  return d;
}
/** DevData → campos da IA. */
export function devToSpec(d: DevData): Rec {
  const o: Rec = { elemento: d.kind, titulo: d.title };
  if (d.sub) o.detalhe = d.sub; if (d.n) o.numero = d.n;
  if (d.kind === 'tela') Object.assign(o, { dispositivo: d.device ?? 'celular', blocos: d.blocks ?? [], ...(d.dark ? { escuro: true } : {}), ...(d.route ? { rota: d.route } : {}), ...(d.file ? { arquivo: d.file } : {}), ...(d.root ? { pasta: d.root } : {}) });
  else if (d.kind === 'terminal') Object.assign(o, { ferramenta: d.preset ?? 'shell', ...(d.root ? { pasta: d.root } : {}) });
  else if (d.kind === 'aovivo') Object.assign(o, { ...(d.root ? { pasta: d.root } : {}), acompanhando: !!d.watching, ...(d.branch ? { ramo: d.branch } : {}), novidades: (d.feed ?? []).slice(0, 12).map((f) => f.t) });
  else if (d.kind === 'github') Object.assign(o, { repositorio: d.repo ?? '', ...(d.prs?.length ? { prs: d.prs.slice(0, 10).map((p) => `#${p.number} ${p.title} (${p.state}${p.checks?.fail ? ', CI falhou' : ''}${p.review ? ', ' + p.review : ''})`) } : {}) });
  else if (d.kind === 'pr') Object.assign(o, { ...(d.repo ? { repositorio: d.repo } : {}), ...(d.pr ? { pr: `#${d.pr.number} ${d.pr.title}`, ramo: d.pr.branch } : {}), arquivos: (d.files ?? []).slice(0, 30).map((f) => f.file) });
  else if (d.kind === 'notion' || d.kind === 'clickup' || d.kind === 'crm') Object.assign(o, { visualizacao: d.ntView ?? 'tabela', ...(d.nt ? { base: d.nt.title, colunas: d.nt.props.map((p) => p.name), linhas: d.nt.rows.slice(0, 60).map((r) => d.nt!.props.map((p) => r.cells[p.name] ?? '')), total_linhas: d.nt.rows.length } : { conectada: false }) });
  else if (d.kind === 'passo') Object.assign(o, { passo: STEPS.find((x) => x.type === d.step?.type)?.key ?? '', tipo_n8n: d.step?.type ?? '', parametros: d.step?.params ?? {}, ...(d.wfId ? { automacao_id: d.wfId, no_n8n: true } : {}) });
  else if (d.kind === 'n8n') Object.assign(o, { automacao_id: d.wfId ?? '', ligada: !!d.wfActive, ultimas_execucoes: (d.execs ?? []).slice(0, 8).map((x) => `${x.status} ${x.startedAt}`) });
  else if (d.kind === 'raiox') Object.assign(o, { ...(d.root ? { pasta: d.root } : {}), pergunta: d.pergunta ?? '', conclusao: d.conclusao ?? '', evidencias: (d.evid ?? []).map((e) => ({ arquivo: e.arquivo, linha: e.linha, trecho: e.trecho.slice(0, 160), conferida: e.ok === true })), duvidas: d.duvidas ?? [] });
  else if (d.kind === 'qa') Object.assign(o, { achados: ordenar(d.achados ?? []).slice(0, 60).map((a) => ({ id: a.id, titulo: a.titulo, tipo: a.tipo, gravidade: a.gravidade, resolvido: !!a.feito })) });
  else if (d.kind === 'frota') Object.assign(o, { ...(d.root ? { pasta: d.root } : {}) });
  else if (d.kind === 'agente') Object.assign(o, { ferramenta: d.tool, prompt: d.prompt, entradas: d.inputs ?? [], saidas: d.outputs ?? [], ...(d.status ? { situacao: d.status } : {}), ...(d.out ? { ultima_resposta: d.out.slice(0, 600) } : {}) });
  else Object.assign(o, { origem: d.source, situacao: d.status, dono: d.owner, atualizado: d.updated, tamanho_dados: d.size, linhas_dados: d.rows, ...(d.values?.length ? { valores: d.values } : {}), ...(d.fields?.length ? { campos: d.fields } : {}) });
  return o;
}
