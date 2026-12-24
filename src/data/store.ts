import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { gravacaoAdiada } from './gravacao';
import type { Activity, AiLog, Arrowhead, Board, ColorName, ElStyle, LineShape, Person, Space, SpaceKind, TextSize, TramaEdge, TramaNode } from './types';
import { config, initials } from '../config';
import { SEED_ACTIVITY, SEED_BOARDS, SEED_ME, SEED_PEOPLE, SEED_SPACES } from '../demo/seed';
import { type AgentId, desktop, type ChatMsg, type Provider } from '../platform';
import { aparar, MAX_NOVELOS, normNovelo, type Novelo, type Trabalho } from './novelos';
import { limparHistorias, type Historia } from './puxarFio';
import { aoReabrir } from './reabrir';
import { MAX_RECEITAS, mudarReceita, normReceita, todasAsReceitas, type Receita } from './receitas';
import { MAX_RITUAIS, mudarRitual, normRitual, type Ritual } from './rituais';

/**
 * Dados do app. No desktop ficam num arquivo na pasta do usuário (dados.json, com backup diário);
 * no navegador, no localStorage. O formato é o mesmo nos dois.
 */
export type Settings = {
  provider: Provider;
  models: Record<Provider, string>;
  /** Chat pela conta da pessoa (Claude Code, Codex, Gemini CLI) em vez da chave de API. */
  chatVia?: AgentId;
  theme: 'light' | 'dark';
  /** Tom puro: branco de verdade no claro, preto de verdade (sem azulado) no escuro. */
  puro?: boolean;
  /** Pontos no fundo do quadro. Ligado quando ausente. */
  pontos?: boolean;
  /** Estilo usado nos próximos elementos desenhados (como no Excalidraw). */
  draw?: DrawDefaults;
  /** Encaixe na grade e nos outros elementos. */
  grid?: boolean;
  objSnap?: boolean;
};
export type DrawDefaults = ElStyle & { color?: ColorName; size?: TextSize; start?: Arrowhead; end?: Arrowhead; lineShape?: LineShape };

type State = {
  people: Record<string, Person>;
  me: string;
  spaces: Space[];
  boards: Record<string, Board>;
  activity: Activity[];
  settings: Settings;
  aiLog: AiLog[];
  saveBoard: (id: string, board: Board) => void;
  /** As histórias do quadro (puxar o fio). Não mexe nos elementos, então o quadro aberto não recarrega. */
  guardarHistorias: (id: string, historias: Historia[]) => void;
  /** Troca o quadro inteiro vindo de fora da tela (IA, MCP, importação); o canvas aberto recarrega. */
  replaceBoard: (id: string, board: Pick<Board, 'nodes' | 'edges'>) => void;
  createSpace: (name?: string, kind?: SpaceKind, tipo?: string) => string;
  /** Apaga os espaços e a atividade de demonstração, deixando só o que é seu. */
  clearDemo: () => void;
  renameSpace: (id: string, name: string) => void;
  updateSpace: (id: string, patch: Partial<Space>) => void;
  deleteSpace: (id: string) => void;
  archiveSpace: (id: string, on: boolean) => void;
  importSpace: (space: Space, board: Board, sub?: Record<string, Board>) => string;
  addPerson: (name: string) => string;
  updatePerson: (id: string, patch: Partial<Person>) => void;
  removePerson: (id: string) => void;
  setMyName: (name: string) => void;
  /** Dono do trama neste computador (acesso total). Sem valor, é quem abriu o app primeiro (me). */
  owner?: string;
  /** Conta deste computador: id único (para suporte e, no futuro, para a sincronização da empresa) e quando foi criada. */
  conta?: { id: string; criadaEm: number };
  /** Tela de entrada: saiu da conta, ou ainda não entrou nenhuma vez (desktop). */
  signedOut?: boolean; welcomed?: boolean;
  signIn: (id: string) => void;
  signOut: () => void;
  setSettings: (patch: Partial<Settings>) => void;
  log: (a: Omit<Activity, 'when'>) => void;
  logAi: (l: AiLog) => void;
  updateAiLog: (at: number, result: string) => void;
  /** Conversas com a IA por espaço ('geral' fora de um espaço). */
  chats: Record<string, ChatMsg[]>;
  chatHistory: Record<string, ChatThread[]>;
  /** Biblioteca de elementos reutilizáveis (como a do Excalidraw). */
  library: LibItem[];
  addLibrary: (item: Omit<LibItem, 'id' | 'at'>) => void;
  removeLibrary: (id: string) => void;
  setChat: (scope: string, msgs: ChatMsg[]) => void;
  newChat: (scope: string) => void;
  openChat: (scope: string, at: number) => void;
  /** Novelos contratados (bots de IA) e os trabalhos deles (0.35). */
  novelos: Novelo[];
  trabalhos: Trabalho[];
  salvarNovelo: (n: Novelo) => void;
  demitirNovelo: (id: string) => void;
  salvarTrabalho: (t: Trabalho) => void;
  /** Receitas guardadas e rituais ligados (0.42). As receitas prontas do trama só entram aqui quando já foram usadas. */
  receitas: Receita[];
  rituais: Ritual[];
  salvarReceita: (r: Receita) => void;
  /** A conta de aprovações e gasto da receita, que a pessoa não edita. */
  contarReceita: (r: Receita) => void;
  apagarReceita: (id: string) => void;
  salvarRitual: (r: Ritual) => void;
  /** O que o ritual já fez, que a pessoa não edita. */
  contarRitual: (r: Ritual) => void;
  apagarRitual: (id: string) => void;
  /** Licença do plano trama (0.41), como foi colada. Conferida pela assinatura em plano.ts; sozinha, não libera nada. */
  licenca?: string;
  setLicenca: (texto?: string) => void;
};
export type ChatThread = { at: number; title: string; msgs: ChatMsg[] };
export type LibItem = { id: string; at: number; name: string; thumb?: string; nodes: TramaNode[]; edges: TramaEdge[] };

const me = initials(config.user.name) || 'EU';
/** Exemplos só na demonstração do navegador. No app instalado (beta e oficial) nunca há dado de exemplo. */
export const COM_EXEMPLOS = config.demo && !desktop;
/** Versão do formato salvo. A 2 (beta 0.39) começa cada computador numa conta nova, com id próprio. */
const VERSAO_DADOS = 2;
const initial = COM_EXEMPLOS
  ? { people: SEED_PEOPLE, me: SEED_ME, spaces: SEED_SPACES, boards: SEED_BOARDS, activity: SEED_ACTIVITY }
  : { people: { [me]: { name: config.user.name } }, me, spaces: [] as Space[], boards: {} as Record<string, Board>, activity: [] as Activity[] };

const bridge = desktop;
const storage: StateStorage = bridge
  ? {
    // Na primeira vez no desktop, aproveita o que já estava salvo no navegador do app (versão 0.1).
    getItem: (k) => bridge.state.load() ?? localStorage.getItem(k),
    setItem: (_k, v) => bridge.state.save(v),
    removeItem: () => {},
  }
  : localStorage;

/** Id da conta: aleatório, sem nada da pessoa nem do computador. */
export function novaConta() {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return { id, criadaEm: Date.now() };
}
const now = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const newId = (base: string) => base + '-' + Math.random().toString(36).slice(2, 8);

/** Troca o item de mesmo id, ou põe no começo. */
const comItem = <T extends { id: string }>(l: T[], x: T): T[] => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [x, ...l]);

/**
 * Quem grava um quadro pode chegar depois que o espaço foi apagado: o quadro aberto grava 400 ms depois da última mudança,
 * e um novelo termina o passo que começou. Gravar traria o quadro de volta, sem espaço e para sempre no arquivo da pessoa.
 */
/** Histórias que vieram num arquivo: só o que dá para ler, e nada quando não há nenhuma. */
const comHistorias = (q: { historias?: unknown }) => { const l = limparHistorias(q.historias); return l.length ? { historias: l } : {}; };
const temEspaco = (s: Pick<State, 'spaces'>, chave: string) => { const id = chave.split('~')[0]; return s.spaces.some((x) => x.id === id); };

export const useTrama = create<State>()(
  persist(
    (set, get) => ({
      ...initial,
      settings: { provider: 'anthropic', models: { anthropic: 'claude-opus-5-5', openai: '', gemini: '' }, theme: 'light' },
      aiLog: [],
      saveBoard: (id, board) => set((s) => (temEspaco(s, id) ? { boards: { ...s.boards, [id]: { ...s.boards[id], ...board } } } : s)),
      guardarHistorias: (id, historias) => set((s) => (temEspaco(s, id) ? { boards: { ...s.boards, [id]: { ...(s.boards[id] ?? { nodes: [], edges: [] }), historias } } } : s)),
      replaceBoard: (id, board) => set((s) => (temEspaco(s, id) ? { boards: { ...s.boards, [id]: { ...s.boards[id], ...board, rev: (s.boards[id]?.rev ?? 0) + 1 } } } : s)),
      createSpace: (pedido = 'Novo espaço', kind = 'Implantação', tipo) => {
        const id = newId('espaco');
        // 0.21: nomes não se repetem ("Novo espaço", "Novo espaço 2"…) e a criação entra na atividade.
        const usados = new Set(get().spaces.map((x) => x.name));
        let name = pedido;
        for (let i = 2; usados.has(name); i++) name = `${pedido} ${i}`;
        const first = config.phases[0];
        set((s) => ({
          spaces: [
            kind === 'Trilha'
              ? { id, name, kind, owner: get().me, meta: 'RASCUNHO', sub: 'Trilha de treinamento', draft: true, thumb: [1, 1, 1, 1, 1] }
              : { id, name, kind, tipo, phase: first, health: 'No prazo', pct: 0, owner: get().me, meta: 'SEM DATA', sub: tipo ? 'Espaço novo' : first ? `Fase ${first}` : '', thumb: config.phases.map(() => 1), current: 0 },
            ...s.spaces,
          ],
          boards: { ...s.boards, [id]: { nodes: [], edges: [] } },
          activity: [{ who: s.me, label: (s.people[s.me]?.name ?? 'Você').split(' ')[0], what: kind === 'Trilha' ? 'criou a trilha' : 'criou o espaço', obj: name, where: (tipo ?? kind).toUpperCase(), when: now() }, ...s.activity].slice(0, 60),
        }));
        return id;
      },
      clearDemo: () => set((s) => {
        const fora = new Set(SEED_SPACES.map((x) => x.id));
        const boards = { ...s.boards };
        for (const k of Object.keys(boards)) if (fora.has(k.split('~')[0])) delete boards[k];
        const demo = new Set(SEED_ACTIVITY.map((a) => `${a.who}|${a.what}|${a.obj}|${a.where}`));
        return { spaces: s.spaces.filter((x) => !fora.has(x.id)), boards, activity: s.activity.filter((a) => !demo.has(`${a.who}|${a.what}|${a.obj}|${a.where}`)) };
      }),
      renameSpace: (id, name) => set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, name } : x)) })),
      updateSpace: (id, patch) => set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      archiveSpace: (id, on) => set((s) => ({ spaces: s.spaces.map((x) => { if (x.id !== id) return x; const { arquivado: _a, ...resto } = x; return on ? { ...resto, arquivado: new Date().toISOString() } : resto; }) })),
      deleteSpace: (id) => set((s) => {
        const boards = { ...s.boards };
        for (const k of Object.keys(boards)) if (k === id || k.startsWith(id + '~')) delete boards[k];
        return { spaces: s.spaces.filter((x) => x.id !== id), boards };
      }),
      importSpace: (space, board, sub) => {
        const id = get().spaces.some((s) => s.id === space.id) ? newId('espaco') : space.id;
        // As subtelas (o quadro de dentro de cada etapa) entram junto, na chave "espaço~etapa".
        const dentro: Record<string, Board> = {};
        for (const [etapa, q] of Object.entries(sub ?? {})) dentro[`${id}~${etapa}`] = { nodes: q.nodes, edges: q.edges, ...comHistorias(q) };
        set((s) => ({ spaces: [{ ...space, id }, ...s.spaces], boards: { ...s.boards, ...dentro, [id]: { nodes: board.nodes, edges: board.edges, viewport: board.viewport, ...comHistorias(board) } } }));
        return id;
      },
      addPerson: (name) => {
        const people = get().people;
        let id = initials(name) || 'PE';
        for (let i = 2; people[id]; i++) id = (initials(name) || 'P').slice(0, 1) + i;
        set((s) => ({ people: { ...s.people, [id]: { name } } }));
        return id;
      },
      updatePerson: (id, patch) => set((s) => ({ people: { ...s.people, [id]: { ...s.people[id], ...patch } } })),
      removePerson: (id) => set((s) => {
        if (id === s.me || id === (s.owner ?? s.me)) return s;
        const people = { ...s.people };
        delete people[id];
        return { people };
      }),
      signIn: (id) => set((s) => ({ owner: s.owner ?? s.me, me: s.people[id] ? id : s.me, signedOut: false, welcomed: true, conta: s.conta ?? novaConta() })),
      signOut: () => set((s) => ({ owner: s.owner ?? s.me, signedOut: true })),
      setMyName: (name) => set((s) => ({ people: { ...s.people, [s.me]: { ...s.people[s.me], name } } })),
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      log: (a) => set((s) => ({ activity: [{ ...a, when: now() }, ...s.activity].slice(0, 60) })),
      logAi: (l) => set((s) => ({ aiLog: [l, ...s.aiLog].slice(0, 200) })),
      updateAiLog: (at, result) => set((s) => ({ aiLog: s.aiLog.map((l) => (l.at === at ? { ...l, result } : l)) })),
      chats: {},
      chatHistory: {},
      library: [],
      addLibrary: (item) => set((s) => ({ library: [{ ...item, id: 'lib-' + Math.random().toString(36).slice(2, 8), at: Date.now() }, ...s.library].slice(0, 200) })),
      removeLibrary: (id) => set((s) => ({ library: s.library.filter((x) => x.id !== id) })),
      setChat: (scope, msgs) => set((s) => ({ chats: { ...s.chats, [scope]: msgs.slice(-120) } })),
      newChat: (scope) => set((s) => {
        const cur = s.chats[scope] ?? [];
        if (!cur.length) return {};
        const first = cur.find((m) => m.role === 'user') as { text: string; shown?: string } | undefined;
        const title = (first?.shown ?? first?.text ?? 'Conversa').slice(0, 70);
        return { chats: { ...s.chats, [scope]: [] }, chatHistory: { ...s.chatHistory, [scope]: [{ at: Date.now(), title, msgs: cur }, ...(s.chatHistory[scope] ?? [])].slice(0, 15) } };
      }),
      novelos: [],
      trabalhos: [],
      receitas: [],
      rituais: [],
      setLicenca: (texto) => set(() => ({ licenca: texto?.trim() || undefined })),
      salvarNovelo: (n0) => set((s) => {
        const n = normNovelo(n0);
        if (!n) return {};
        const tem = s.novelos.some((x) => x.id === n.id);
        return { novelos: tem ? s.novelos.map((x) => (x.id === n.id ? n : x)) : [...s.novelos, n].slice(0, MAX_NOVELOS) };
      }),
      demitirNovelo: (id) => set((s) => ({ novelos: s.novelos.filter((x) => x.id !== id).map((x) => (x.equipe?.includes(id) || x.revisor === id ? { ...x, equipe: x.equipe?.filter((e) => e !== id), revisor: x.revisor === id ? undefined : x.revisor } : x)) })),
      salvarTrabalho: (t) => set((s) => ({ trabalhos: aparar(s.trabalhos.some((x) => x.id === t.id) ? s.trabalhos.map((x) => (x.id === t.id ? t : x)) : [t, ...s.trabalhos]) })),
      salvarReceita: (r0) => set((s) => {
        const r = normReceita(r0), antes = r && todasAsReceitas(s.receitas).find((x) => x.id === r.id);
        return !r || (antes?.origem !== 'sua' && s.receitas.filter((x) => x.origem === 'sua').length >= MAX_RECEITAS) ? {} : { receitas: comItem(s.receitas, mudarReceita(antes || undefined, r)) };
      }),
      contarReceita: (r) => set((s) => ({ receitas: comItem(s.receitas, r) })),
      apagarReceita: (id) => set((s) => ({ receitas: s.receitas.filter((x) => x.id !== id) })),
      salvarRitual: (r0) => set((s) => {
        const r = normRitual(r0), antes = r && s.rituais.find((x) => x.id === r.id);
        return !r || (!antes && s.rituais.length >= MAX_RITUAIS) ? {} : { rituais: comItem(s.rituais, mudarRitual(antes || undefined, r, Date.now())) };
      }),
      contarRitual: (r) => set((s) => (s.rituais.some((x) => x.id === r.id) ? { rituais: comItem(s.rituais, r) } : {})),
      apagarRitual: (id) => set((s) => ({ rituais: s.rituais.filter((x) => x.id !== id) })),
      openChat: (scope, at) => set((s) => {
        const hist = s.chatHistory[scope] ?? [];
        const t = hist.find((h) => h.at === at);
        if (!t) return {};
        const cur = s.chats[scope] ?? [];
        const first = cur.find((m) => m.role === 'user') as { text: string; shown?: string } | undefined;
        const rest = hist.filter((h) => h.at !== at);
        return { chats: { ...s.chats, [scope]: t.msgs }, chatHistory: { ...s.chatHistory, [scope]: cur.length ? [{ at: Date.now(), title: (first?.shown ?? first?.text ?? 'Conversa').slice(0, 70), msgs: cur }, ...rest] : rest } };
      }),
    }),
    {
      name: `${config.name.toLowerCase().replace(/\W+/g, '-')}:v1`, storage: gravacaoAdiada(createJSONStorage(() => storage)!, bridge?.state.saveNow),
      version: VERSAO_DADOS,
      // Beta 0.39: os dados de antes eram de teste. No app instalado, o formato antigo vira uma conta nova
      // (a cópia de segurança da abertura, em backups/, guarda o que havia). Na demonstração do navegador, segue igual.
      migrate: (antigo, versao) => {
        if (versao < 2 && desktop) return {} as State; // os dados soltos do navegador interno, só o preload limpa (e só na conta nova)
        return antigo as State;
      },
      // O que veio do arquivo é conferido aqui, antes de virar o estado do app: nada é regravado durante a abertura, e
      // nenhuma tela chega a ver um dado estragado.
      merge: (guardado, atual) => {
        const g = (guardado ?? {}) as Partial<State>;
        const lista = <T,>(v: unknown, senao: T[]): T[] => (Array.isArray(v) ? (v as T[]).filter((x) => x && typeof x === 'object') : senao);
        return {
          ...atual, ...g,
          // Trabalho de novelo que estava no meio quando o app fechou (as regras estão em reabrir.ts).
          trabalhos: aoReabrir(lista(g.trabalhos, atual.trabalhos), Date.now()),
          // Receita ou ritual que veio estragado sai da lista em vez de quebrar a tela.
          receitas: lista<Receita>(g.receitas, atual.receitas).map(normReceita).filter((r): r is Receita => !!r),
          rituais: lista<Ritual>(g.rituais, atual.rituais).map(normRitual).filter((r): r is Ritual => !!r),
        };
      },
    },
  ),
);

export const usePerson = (id: string) => useTrama((s) => s.people[id]);
