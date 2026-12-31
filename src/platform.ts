/** Recursos do app de desktop (Electron). No navegador, `desktop` é undefined e o app usa o armazenamento do navegador. */
import type { MotorDebug } from './data/debug/tipos';
import type { AcaoDaFaixa, AvisoDePagina } from './data/faixas';
import type { Clone, ProjetoConhecido, RepoAchado } from './data/comecar';
import type { Andamento, Leitura } from './data/porDentro';
import type { Programa, ProgramaId } from './data/preparo';
import type { SitesDoEspaco } from './data/sitesDosEspacos';

export type Provider = 'anthropic' | 'openai' | 'gemini';
export type UpdateStatus = { status: 'checking' | 'downloading' | 'latest' | 'ready' | 'error' | 'dev'; version?: string; percent?: number; message?: string };
/** Conversa num formato comum aos três provedores (o processo principal converte). */
export type ToolCall = { id: string; name: string; input: Record<string, unknown> };
export type ChatMsg =
  | { role: 'user'; text: string; shown?: string; /** Endereços que vieram no texto montado pelo app (código, diff, comentário), e não dos dedos da pessoa. */ alheios?: string[]; at: number }
  | { role: 'assistant'; text: string; calls?: ToolCall[]; raw?: unknown; model?: string; note?: string; at: number }
  | { role: 'tool'; results: { id: string; name: string; ok: boolean; output: string; summary?: string }[]; at: number };
export type ChatTurn = { text: string; calls: ToolCall[]; note: string; raw: unknown; model: string; usage: { /** Entrada nova (sem o que veio do cache). */ input?: number; output?: number; /** Lido do cache e gravado nele. */ cached?: number; written?: number; /** Letras de instruções e ferramentas, que vão em toda volta. */ fixo?: number } };
/** Uso do plano por assinatura: percentual usado na janela, quando renova e quando foi lido. */
export type LimiteIa = { usado: number | null; janela?: string; renova?: number | null; semana?: number; estado?: string; at: number };
export type McpConfig = { command: string; args: string[]; env: Record<string, string> };

type Bridge = {
  desktop: true;
  platform: string;
  win: { theme: (t: 'light' | 'dark', puro?: boolean) => void };
  state: { load: () => string | null; save: (json: string) => void; saveNow?: (json: string) => void };
  memoria?: { onAlta: (cb: (alta: boolean) => void) => () => void };
  /** 0.41: chave pública de teste das licenças; vazia no app instalado. */
  licencaChaveTeste?: () => string;
  saveFile: (name: string, bytes: ArrayBuffer) => Promise<string>;
  ai: {
    status: () => Promise<Record<Provider, boolean> & { encrypted: boolean; anthropicLogin?: boolean }>;
    setKey: (p: Provider, key: string) => Promise<boolean>;
    models: (p: Provider) => Promise<string[]>;
    generate: (req: { provider: Provider; model: string; prompt: string; context: string }) => Promise<{ map: unknown; model: string; usage: { input?: number; output?: number } }>;
    chat: (req: { id: string; provider: Provider; model: string; messages: ChatMsg[]; /** Só estas ferramentas (novelos). */ ferramentas?: string[]; /** Instruções somadas às do trama. */ sistemaExtra?: string }) => Promise<ChatTurn>;
    /** Ficha dos campos próprios de um ou mais tipos de elemento (0.41). */
    campos?: (tipos: unknown) => Promise<unknown>;
    abort: (id: string) => void;
    onDelta: (cb: (id: string, delta: string) => void) => () => void;
  };
  backup: {
    list: () => Promise<{ file: string; at: number; size: number; spaces: number | null }[]>;
    now: () => Promise<boolean>;
    restore: (file: string) => Promise<boolean>;
  };
  app: {
    info: () => Promise<{ version: string; data: string; files: string; packaged: boolean; mcp: McpConfig }>;
    openData: () => Promise<string>;
    exportFile: (name: string, content: string | Uint8Array) => Promise<string | null>;
    importFile: (filters: { name: string; extensions: string[] }[]) => Promise<string | null>;
  };
  update: { check: () => Promise<UpdateStatus>; install: () => Promise<void>; busy: (b: boolean) => void; onStatus: (cb: (s: UpdateStatus) => void) => () => void };
  browser: {
    open: (url?: string) => Promise<void>;
    /** Abre o link no navegador padrão do computador (Chrome, Edge…). Só https. */
    external: (url: string) => Promise<void>;
    /** Abre a tela do sistema para escolher o trama como navegador padrão (Windows) ou registra direto (macOS/Linux). */
    makeDefault: () => Promise<'settings' | 'ok' | 'fail'>;
    /** O que uma página de dentro do trama quer contar (0.45). O `id` é o número dela (`getWebContentsId`). */
    onPagina?: (cb: (aviso: AvisoDePagina) => void) => () => void;
    /** `fora`: abre no navegador do computador. `voltar`: sai da entrada do Google e volta ao site. `abrir`: a janela que o site quis abrir sozinho. */
    pagina?: (webContentsId: number, acao: AcaoDaFaixa) => Promise<boolean>;
    /** As abas abertas na janela do navegador, sem a página inicial (0.46). */
    abas?: () => Promise<AbaNavegador[]>;
    onAbas?: (cb: (abas: AbaNavegador[]) => void) => () => void;
    /** Traz o navegador para a frente, nesta aba. */
    ir?: (id: number) => Promise<boolean>;
    /** Leva abas para o quadro aberto, como tela ao vivo. Sem números, leva todas. */
    quadro?: (ids?: number[]) => Promise<number>;
    /** Os sites que moram nos quadros, para a página inicial. O navegador pede por `onPedeSites`. */
    sites?: (lista: SitesDoEspaco[]) => void;
    onPedeSites?: (cb: () => void) => () => void;
    /** `o`: sem ela, a página abre sem os logins da pessoa. `origem` é o único site em que ela liberou o login. */
    capture: (req: { url: string; width?: number }, o?: ComLogin) => Promise<{ file: string; title: string; width: number; height: number; urlFinal?: string; semLogin?: boolean }>;
    /** O que volta é por que não entrou no quadro, para a janela do navegador contar à pessoa. Vazio: entrou. */
    onCaptured: (cb: (shot: { file: string; title: string; url: string; width: number; height: number }) => string) => () => void;
    read: (req: { url: string; width?: number; height?: number; texto?: number }, o?: ComLogin) => Promise<PageRead & { file: string; width: number; height: number; urlFinal?: string; semLogin?: boolean }>;
    onLive: (cb: (tabs: { url: string; title: string; file?: string; width?: number; height?: number; notes?: { title: string; text: string; target?: string; x?: number; y?: number }[] }[]) => string) => () => void;
  };
  live: {
    read: (webContentsId: number, opts?: { texto?: number; limite?: number }) => Promise<PageRead>;
    find: (webContentsId: number, alvos: string[]) => Promise<{ largura: number; altura: number; caixas: (PageBox | null)[]; foco: string; url: string }>;
    scrollTo: (webContentsId: number, alvo: string) => Promise<PageBox | null>;
    at: (webContentsId: number, x: number, y: number) => Promise<(PageBox & { rotulo: string }) | null>;
    /** Conferência do manual: nome real de cada alvo ('' = não existe hoje) e os nomes clicáveis da página. */
    check: (webContentsId: number, alvos: string[]) => Promise<{ url: string; achados: string[]; nomes: string[] }>;
    /** Treinamento: repassa o clique certo para a página (x, y em px da página). */
    click: (webContentsId: number, x: number, y: number) => Promise<boolean>;
    /** Mapa do sistema: lê a página inteira (posições na página toda) e fotografa de cima a baixo. Só leitura. */
    mapa?: (webContentsId: number) => Promise<PageMapa>;
    /** Vai para outra tela do mesmo sistema, só por endereço. Nunca clica. */
    ir?: (webContentsId: number, url: string, opts?: { recarregar?: boolean }) => Promise<{ url: string; mesma: boolean; codigo?: number }>;
    /** Foto guardada → data URL (para o manual exportado). */
    arquivo?: (file: string) => Promise<string>;
    /** Manual em PDF a partir do HTML (sem scripts e sem rede). */
    pdf?: (html: string) => Promise<Uint8Array>;
    capture: (webContentsId: number) => Promise<{ file: string; title: string; url: string; width: number; height: number }>;
    /** Editor de telas: o trama passa a ver Ctrl+S, Ctrl+Z e Ctrl+Y apertados dentro desta página. */
    teclas?: (webContentsId: number, ligar: boolean) => Promise<boolean>;
    /** O atalho que a pessoa apertou dentro de uma página vigiada. Vem do trama, não da página. */
    aoTeclar?: (cb: (webContentsId: number, atalho: 'salvar' | 'desfazer' | 'refazer') => void) => () => void;
  };
  rec: {
    sources: () => Promise<{ id: string; name: string; thumb: string; screen: boolean }[]>;
    choose: (id: string) => Promise<void>;
  };
  /** Contas conectadas no navegador do trama (a senha nunca passa pelo trama). */
  accounts: {
    /** null = o login é dentro da página (QR code), o trama não sabe pelos cookies. */
    status: () => Promise<Record<string, boolean | null>>;
    connect: (id: string) => Promise<unknown>;
    /** Pedido para abrir o painel Conversas numa conta (vem de Ajustes → Contas). */
    onOpenCom: (cb: (id: string) => void) => () => void;
    disconnect: (id: string) => Promise<void>;
  };
  /** Debug (0.44): visita as telas de um sistema em que a pessoa entrou. Ele só olha, e a senha nunca chega até a tela do trama. */
  debug?: MotorDebug;
  /** APK Star: ler um APK não precisa de Android. O aparelho só entra se um adb já estiver rodando neste computador. */
  star?: PonteStar;
  /** Retratos das telas do projeto (0.43): a foto de cada tela. Só de endereços deste computador, e só do projeto (nunca da cópia de um agente). */
  retratos?: {
    /** As fotos que já existem deste projeto. */ ver: (root: string) => Promise<Record<string, Retrato>>;
    /** Fotografa estas telas, uma de cada vez. Um pedido novo do mesmo projeto fica no lugar do anterior; com `junta`, entra na fila sem largar o resto. */ tirar: (root: string, itens: { id: string; url: string }[], junta?: boolean) => Promise<{ total: number; feitos: number; parou?: 'trocado' | 'parado' | 'sem-resposta' }>;
    parar: (root: string) => Promise<void>;
    /** Esquece as fotos deste projeto: eram de outro, que respondia no endereço dele. */ esquecer: (root: string) => Promise<void>;
    /** Cada foto que chega. `andando`: a tela está sendo fotografada agora. */ onRetrato: (cb: (root: string, id: string, r: Retrato | { andando: true }) => void) => () => void;
  };
  /** Portão dos agentes: a pessoa libera, numa pergunta protegida, que uma IA leia, edite ou rode um projeto. */
  agente?: {
    permitir: {
      (root: string, acao: 'ler' | 'editar' | 'rodar', quem: 'app' | 'mcp' | PedeLicenca): Promise<boolean>;
      /** Uma pergunta da conversa, sem pasta. Com `tambem` há uma segunda escolha, e a resposta dela é 'tambem'. */
      (root: '', acao: 'pergunta', pergunta: PerguntaDaConversa): Promise<boolean | 'tambem'>;
    };
    lista: () => Promise<{ root: string; acoes: string[] }[]>;
    revogar: (root?: string) => Promise<{ root: string; acoes: string[] }[]>;
  };
  /** Central de nuvem: ambientes publicados, base de dados e ramos no GitHub. Tokens ficam no cofre; a tela nunca os recebe. */
  nuvem?: {
    status: () => Promise<Record<CloudProvider, boolean>>;
    setKey: (provedor: CloudProvider, token: string) => Promise<{ ok: boolean; quem: string }>;
    projetos: () => Promise<CloudProjects>;
    ambientes: (fonte: { repo?: string; vercel?: string; vercelTime?: string; cloudflare?: string; gcloud?: boolean }) => Promise<{ ambientes: CloudEnv[]; erros: string[]; padrao?: string; at: number }>;
    /** Pull request do ramo: ver, abrir e juntar no principal (os dois últimos pedem confirmação numa pergunta protegida). */
    pr: (repo: string, ramo: string) => Promise<CloudPr | null>;
    abrirPr: (repo: string, ramo: string, titulo: string) => Promise<CloudPr>;
    juntar: (repo: string, numero: number) => Promise<{ ok: boolean; base: string }>;
    rotas: (repo: string, ref?: string) => Promise<{ rota: string; fixa: boolean }[]>;
    ramo: (repo: string, base: string, nome: string) => Promise<{ ramo: string; root: string }>;
    tabelas: (ref: string) => Promise<DbTable[]>;
    linhas: (ref: string, esquema: string, tabela: string, limite?: number) => Promise<DbRows>;
    sql: (ref: string, sql: string, opts: { escrever?: boolean; ambiente?: string; nome?: string }) => Promise<DbRows & { alterou: boolean }>;
  };
  /** Modo desenvolvedor: mapa do projeto de código numa pasta (só leitura). */
  /** Workspace de programação: índice rico do projeto, árvore, abrir, buscar e salvar arquivos (só na pasta liberada). */
  proj: {
    pick: () => Promise<string | null>;
    scan: (root: string) => Promise<ProjectIndex>;
    list: (root: string, dir: string) => Promise<ProjEntry[]>;
    read: (root: string, file: string) => Promise<{ texto: string; mtime: number; tamanho: number; ext: string; linguagem: string; cor: string; area: string }>;
    write: (root: string, file: string, texto: string, mtime?: number) => Promise<{ mtime: number }>;
    search: (root: string, termo: string) => Promise<{ arquivo: string; linha: number; trecho: string }[]>;
    /** Um caminho inteiro é desta pasta? O caminho dentro dela, '' se é de outra, null se não existe neste computador. */
    onde: (root: string, inteiro: string) => Promise<string | null>;
    git: (root: string) => Promise<ProjGit | null>;
    commit: (root: string, mensagem: string) => Promise<ProjGit>;
    push: (root: string) => Promise<ProjGit>;
    /** O que mudou no repositório da internet desde que o projeto veio (0.46). Olhar não toca no projeto. `forca`: a pessoa pediu; sem isso, o que foi visto há pouco vale, e nada é perguntado. null = pasta ainda não liberada. */
    novidades?: (root: string, forca?: boolean) => Promise<NovidadesRepo | null>;
    /** Leva o projeto para a versão que está na tela. `gravar`: antes, o que a pessoa mexeu vira uma versão dela. */
    atualizar?: (root: string, novo: string, gravar?: boolean) => Promise<Atualizou>;
    /** Deixa a versão nova ao alcance do agente que vai juntar. Devolve o nome dela no Git ("origin/main"). */
    prepararJuncao?: (root: string, gravar?: boolean) => Promise<{ ramo: string }>;
    onNovidades?: (cb: (x: NovidadesRepo & { root: string }) => void) => () => void;
    env: (root: string) => Promise<{ arquivo: string; criado: boolean; ignorado: boolean; protegido: boolean }>;
    /** Botão Rodar: comando que sobe o projeto e porta onde a interface aparece (null se não reconhece). */
    run: (root: string) => Promise<RunCmd | null>;
    symbols: (root: string) => Promise<ProjSymbol[]>;
    rename: (root: string, de: string, para: string) => Promise<{ caminho: string }>;
    remove: (root: string, file: string) => Promise<{ ok: boolean }>;
    diff: (root: string, file: string) => Promise<{ novo: boolean; patch: string }>;
    undo: (root: string, file: string) => Promise<ProjGit>;
    points: (root: string) => Promise<ProjPoint[]>;
    point: (root: string, nome: string) => Promise<ProjPoint[]>;
    restore: (root: string, id: string) => Promise<ProjGit>;
    /** Por dentro: como o sistema funciona, lido do código, e o que mudou desde um commit. Na cópia de um agente ("frota:id"), qualquer comparação é com o ponto de onde ela saiu. */
    sistema: (root: string, antes?: string) => Promise<Leitura>;
    pararSistema: (root: string) => Promise<boolean>;
    onSistema: (cb: (root: string, p: Andamento) => void) => () => void;
    /** Avisa quando o código do projeto que está na tela muda. false = este computador não deixa acompanhar a pasta. */
    vigiar: (root: string) => Promise<boolean>;
    desvigiar: (root: string) => Promise<boolean>;
    onMexeu: (cb: (root: string, n: number) => void) => () => void;
    /** Só a cara das telas mudou (uma folha de estilo): o mapa fica como está, os retratos se renovam. */
    onVisual?: (cb: (root: string, n: number) => void) => () => void;
    onProgress: (cb: (root: string, p: ProjProgress) => void) => () => void;
  };
  /** Depurador de Node: roda um arquivo, pausa nas linhas marcadas e mostra as variáveis. */
  dbg: {
    start: (root: string, file: string, pontos: { file: string; line: number }[]) => Promise<{ id: string }>;
    cmd: (id: string, cmd: 'continuar' | 'passo' | 'entrar' | 'sair' | 'parar' | 'pontos', arg?: { file: string; line: number }[]) => Promise<boolean>;
    onEvent: (cb: (id: string, ev: DbgEvent) => void) => () => void;
  };
  dev: {
    pick: () => Promise<string | null>;
    scan: (root: string) => Promise<ProjectScan>;
    open: (root: string, file: string) => Promise<boolean>;
    reveal: (root: string) => Promise<boolean>;
    /** Ao vivo: acompanha a pasta e avisa a cada mudança (com o projeto lido de novo). */
    watch: (root: string) => Promise<{ scan: ProjectScan; git: GitInfo | null }>;
    unwatch: (root: string) => Promise<boolean>;
    git: (root: string) => Promise<GitInfo | null>;
    onChange: (cb: (root: string, ch: DevChange) => void) => () => void;
  };
  /** Terminais de verdade nos cards (pty). Só abrem quando a pessoa clica em Iniciar. */
  term: {
    presets: () => Promise<{ id: TermPreset; name: string; installed: boolean }[]>;
    start: (id: string, opts: { preset?: TermPreset; cwd?: string; cols?: number; rows?: number; usar?: 'npm' | 'instalar' | 'bibliotecas'; retomar?: { agente: AgenteSessao; id: string }; modelo?: string; esforco?: string }) => Promise<TermState>;
    attach: (id: string) => Promise<TermState>;
    write: (id: string, data: string) => void;
    resize: (id: string, cols: number, rows: number) => void;
    stop: (id: string) => Promise<boolean>;
    /** Rodar: digita de novo o comando do projeto no terminal já aberto, se o servidor caiu (0.29). */
    rerun?: (id: string) => Promise<'ok' | 'rodando' | 'subindo' | 'parado' | 'nao'>;
    clear: (id: string) => Promise<boolean>;
    onData: (cb: (id: string, data: string) => void) => () => void;
    onExit: (cb: (id: string, code: number) => void) => () => void;
    /** O comando do botão Rodar falhou (o terminal continua aberto). */
    onFail?: (cb: (id: string, falhou: boolean) => void) => () => void;
    /** Rodar o projeto: o servidor começou (true) ou parou (false) de responder na porta. */
    onServer?: (cb: (id: string, up: boolean) => void) => () => void;
  };
  /** Sessões dos agentes neste computador (Claude Code, Codex, Gemini, Cursor, Antigravity). Só leitura. */
  sessoes?: {
    list: (root: string) => Promise<SessaoAgente[]>;
    read: (agente: AgenteSessao, id: string, root?: string) => Promise<ConversaAgente>;
    /** Últimos commits do ramo da sessão e do principal (git log só leitura; parse em src/data/commits.ts). null fora de um repositório. */
    commits?: (root: string, ramo?: string) => Promise<CommitsProjeto | null>;
  };
  /** Primeira abertura (0.41): os programas dos agentes neste computador (electron/preparo.cjs). */
  preparo?: {
    /** A situação de todos agora. As novidades chegam por onMudou, uma de cada vez. `forcar`: procura de novo em tudo. */
    lista: (forcar?: boolean) => Promise<Programa[]>;
    /** Abre um terminal do trama com o instalador ou o login do programa. */
    rodar: (id: ProgramaId, acao: 'instalar' | 'entrar') => Promise<Programa>;
    /** Procura versão nova dos agentes instalados, no máximo uma vez por dia (electron/versoes.cjs). Devolve a situação de todos. */
    novidades: () => Promise<Programa[]>;
    /** Põe na fila e atualiza um de cada vez. Quem está em uso não entra, e volta com `ocupado` dizendo onde. */
    atualizar: (ids: ProgramaId[]) => Promise<Programa[]>;
    /** Fecha o terminal do programa, ou tira da fila quem só esperava. */
    parar: (id: ProgramaId) => Promise<void>;
    site: (id: ProgramaId | 'node') => Promise<void>;
    onMudou: (cb: (p: Programa) => void) => () => void;
  };
  /** Começar um projeto (0.41): electron/comecar.cjs. */
  comecar?: {
    onde: () => Promise<{ pasta: string; curta: string }>;
    trocar: () => Promise<{ pasta: string; curta: string }>;
    clonar: (endereco: string) => Promise<Clone>;
    cancelar: () => Promise<boolean>;
    estado: () => Promise<Clone | null>;
    novo: (nome: string) => Promise<string>;
    /** Sem projeto: a pasta de rascunhos, com histórico. */
    solto: () => Promise<string>;
    /** Pergunta a pasta e devolve os repositórios que estão dentro dela. */
    varios: () => Promise<{ pasta: string; unico?: string; repos: RepoAchado[] } | null>;
    trazer: (roots: string[]) => Promise<string[]>;
    conhecidos: () => Promise<ProjetoConhecido[]>;
    onClone: (cb: (c: Clone) => void) => () => void;
  };
  /** Pergunta no visual do trama (0.42.1): o processo principal pede e a tela mostra (electron/pergunta.cjs). */
  pergunta?: {
    onAbrir: (cb: (id: number, p: { titulo: string; detalhe?: string; botao?: string; perigo?: boolean; aviso?: boolean; icone?: string }) => void) => () => void;
    onFechar: (cb: (id: number) => void) => () => void;
    responder: (id: number, sim: boolean) => void;
  };
  /** Conexões da IA (0.49): Vercel, Supabase e as outras ferramentas que o chat e a Frota usam (electron/conexoes.cjs). */
  conexoes?: {
    estado: () => Promise<import('./data/conexoes').EstadoCx>;
    ligar: (id: string, o: { jeito: import('./data/conexoes').JeitoCx; nivel?: import('./data/conexoes').NivelCx; chave?: string; endereco?: string; opcao?: number }) => Promise<import('./data/conexoes').RespostaCx & { provou?: string; ferramentas?: import('./data/conexoes').ContaCx }>;
    cancelar: (id: string) => Promise<void>;
    /** Um servidor que a pessoa traz de fora do catálogo. */ propria: (o: { nome: string; endereco: string }) => Promise<import('./data/conexoes').RespostaCx & { id?: string }>;
    /** entrar: a entrada de agora só dá para ler, e este nível pede outra. */ nivel: (id: string, n: import('./data/conexoes').NivelCx) => Promise<import('./data/conexoes').RespostaCx & { nivel?: import('./data/conexoes').NivelCx; entrar?: boolean }>;
    usa: (id: string, onde: 'chat' | 'frota', sim: boolean) => Promise<void>;
    tirar: (id: string) => Promise<void>;
    testar: (id: string) => Promise<import('./data/conexoes').RespostaCx & { provou?: string; ferramentas?: import('./data/conexoes').ContaCx }>;
    usos: (id: string) => Promise<import('./data/conexoes').UsoCx[]>;
    /** [nome, título, tipo] de cada ferramenta. */ ferramentas: (id: string) => Promise<[string, string, string][]>;
    onMudou: (cb: (e: import('./data/conexoes').EstadoCx) => void) => () => void;
  };
  /** Frota (0.41): vários agentes ao mesmo tempo, cada um na sua cópia do projeto (electron/frota.cjs). */
  frota?: {
    lista: () => Promise<TarefaFrota[]>;
    /** Ramo e mudanças não gravadas do projeto. pronto = tem histórico (Git) para fazer cópias. */
    projeto: (root: string) => Promise<ProjetoFrota>;
    /** Cria o histórico de um projeto que não tem (pergunta antes). null = a pessoa cancelou. */
    preparar: (root: string) => Promise<ProjetoFrota | null>;
    criar: (p: { root: string; pedido: string; agente: AgenteFrota; modelo?: string; esforco?: string; /** A versão que chegou do repositório ("origin/main"): a cópia já nasce com as duas histórias juntas. */ juntar?: string }) => Promise<TarefaFrota>;
    mandar: (id: string, texto: string) => Promise<TarefaFrota>;
    continuar: (id: string) => Promise<TarefaFrota>;
    /** Outro agente continua a mesma tarefa, na mesma cópia. */
    passar: (id: string, agente: AgenteFrota, texto?: string) => Promise<TarefaFrota>;
    parar: (id: string) => Promise<TarefaFrota>;
    responder: (id: string, pedido: string, r: RespostaFrota) => Promise<void>;
    /** A conversa inteira da tarefa, guardada pelo trama. */
    conversa: (id: string) => Promise<FalaFrota[]>;
    /** Os comandos que este projeto deixa rodar sem perguntar. */
    liberados: (raiz: string) => Promise<string[]>;
    /** Volta a perguntar antes dele. Devolve os que ficaram. */
    tirarLiberado: (raiz: string, cmd: string) => Promise<string[]>;
    /** Conserto automático (0.45): o que o trama roda neste projeto quando um agente termina. */
    conferencia: (raiz: string) => Promise<ConferenciaProjeto>;
    /** Liga ou desliga. Ligar mostra os comandos numa pergunta que só a pessoa responde. `cmds`: os que ela escolheu. */
    ligarConserto: (raiz: string, ligado: boolean, cmds?: string[]) => Promise<ConferenciaProjeto>;
    /** Confere agora. Sem licença, ela vê antes o que vai rodar. false = não quis. */
    conferir: (id: string) => Promise<boolean>;
    /** Manda a última falha para o agente, mesmo que ele tenha fechado. */
    consertar: (id: string) => Promise<void>;
    arquivos: (id: string) => Promise<ArquivoFrota[]>;
    /** Impressão dos arquivos mudados neste instante. */
    retrato: (id: string) => Promise<string>;
    diff: (id: string, arquivo: string) => Promise<string>;
    /** Junta ao projeto (pergunta antes). ok=false sem conflito = a pessoa cancelou. */
    juntar: (id: string) => Promise<{ ok: boolean; conflito?: string[]; /** Por que a cópia ficou no computador. */ sobrou?: string; /** O que existe só nela. */ guardados?: string[]; /** Deviam sair do projeto, mas um programa aberto não deixou. */ presos?: string[] }>;
    acertar: (id: string) => Promise<TarefaFrota>;
    descartar: (id: string) => Promise<boolean>;
    pasta: (id: string) => Promise<string>;
    onMudou: (cb: (l: TarefaFrota[]) => void) => () => void;
  };
  /** Dados conectados para os gráficos: Meta Ads, Google Ads, ClickUp e planilha CSV (chaves no cofre). */
  dados: {
    status: () => Promise<{ meta: boolean; gads: boolean; clickup: boolean; hubspot?: boolean; pipedrive?: boolean; csv: boolean }>;
    /** `conferir`: só guarda se a ferramenta aceitar a chave, e devolve o que achou ("12 negócios encontrados"). */
    setKey: (provider: 'meta' | 'gads' | 'clickup' | 'hubspot' | 'pipedrive', value: Record<string, string> | null, conferir?: boolean) => Promise<boolean | string>;
    contas: (provider: DataProvider) => Promise<{ id: string; nome: string }[]>;
    serie: (src: DataSrc) => Promise<DataResult>;
    /** A pessoa colou ou liberou esta planilha: só depois disso o gráfico busca. Devolve o endereço arrumado. */
    liberarPlanilha: (url: string) => Promise<string>;
    clickupTabela: (listId: string) => Promise<NotionTable>;
    crmTabela: (provider: 'hubspot' | 'pipedrive') => Promise<NotionTable>;
    clickupStatus: (taskId: string, status: string) => Promise<boolean>;
    clickupCriar: (listId: string, name: string) => Promise<{ id: string; url: string }>;
  };
  /** Login da empresa (Google Workspace, Microsoft Entra, Keycloak) por OpenID Connect no navegador do computador. */
  sso: {
    config: () => Promise<SsoConfig | null>;
    salvar: (cfg: SsoConfig, segredo?: string) => Promise<SsoConfig>;
    remover: () => Promise<null>;
    testar: (cfg: SsoConfig) => Promise<{ emissor: string }>;
    entrar: () => Promise<{ email: string; nome: string; papel: 'admin' | 'editor' | 'leitor'; provedor: SsoProvedor; chave: string }>;
    cancelar: () => Promise<boolean>;
  };
  /** Rede da empresa: proxy/VPN do sistema e tokens de serviço do Cloudflare Access (segredo nunca volta). */
  rede: {
    status: () => Promise<{ acessos: RedeAcesso[] }>;
    salvarAcesso: (endereco: string, id: string, segredo: string) => Promise<{ acessos: RedeAcesso[] }>;
    removerAcesso: (host: string) => Promise<{ acessos: RedeAcesso[] }>;
    testar: (endereco: string) => Promise<{ ok: boolean; status?: number; erro?: string; caminho: string; ms: number; token: boolean }>;
  };
  /** n8n da própria pessoa (Cloud ou local) pela API pública: as automações rodam lá. */
  n8n: {
    status: () => Promise<{ connected: boolean; url: string; total?: number; error?: string }>;
    setKey: (url: string, key: string, conferir?: boolean) => Promise<boolean | string>;
    workflows: () => Promise<N8nWorkflowInfo[]>;
    workflow: (id: string) => Promise<N8nWorkflow & { id: string; active: boolean; url: string }>;
    save: (wf: N8nWorkflow, id?: string) => Promise<{ id: string; url: string; active: boolean }>;
    activate: (id: string, on: boolean) => Promise<boolean>;
    executions: (id?: string, limit?: number) => Promise<N8nExecution[]>;
    run: (path: string, payload?: unknown, test?: boolean) => Promise<{ status: number; body: string }>;
  };
  /** Notion por integração (chave no cofre do app): bases de dados como card, só leitura. */
  notion: {
    status: () => Promise<{ token: boolean; user: string; workspace: string }>;
    setToken: (token: string, conferir?: boolean) => Promise<boolean | string>;
    databases: () => Promise<{ id: string; title: string; url: string; icon?: string }[]>;
    query: (id: string) => Promise<NotionTable>;
  };
  /** GitHub só leitura: via GitHub CLI logado ou token no cofre do app. */
  github: {
    status: () => Promise<{ cli: boolean; token: boolean; user: string }>;
    setToken: (token: string, conferir?: boolean) => Promise<boolean | string>;
    prs: (owner: string, repo: string) => Promise<{ repo: string; prs: PullRequest[]; at: number }>;
    files: (owner: string, repo: string, n: number) => Promise<{ file: string; status: string; add: number; del: number }[]>;
    runs: (owner: string, repo: string) => Promise<GhRun[]>;
    /** Ramos em que agentes de IA estão trabalhando (claude/, codex/…), com commits e arquivos alterados. Só leitura. */
    branches: (owner: string, repo: string) => Promise<{ padrao: string; ramos: GhBranch[]; at: number }>;
  };
  /** IAs que a pessoa já usa no computador (Claude Code, Codex, Gemini CLI) e servidores MCP extras. */
  agents: {
    /** `forcar`: relê o PATH do sistema (depois de instalar uma IA com o app aberto). */
    status: (forcar?: boolean) => Promise<AgentInfo[]>;
    /** Abre a janela para apontar o programa (claude, codex, gemini) quando a busca não acha. */
    escolher: (id: AgentId) => Promise<string | null>;
    install: (id: AgentId) => Promise<void>;
    login: (id: AgentId) => Promise<void>;
    run: (req: { id: string; agent: AgentId; prompt: string; /** Código da conversa do chat (abrirPrograma, em src/ai/trava.ts): por ele a trava sabe o que ela já leu. */ conversa?: string; /** A conversa de sempre, para lembrar o que a pessoa liberou nela. */ chat?: string; /** Trabalho de novelo: só o servidor do trama, pela trava. */ novelo?: { token: string; ferramentas: string[] }; sistema?: string; /** Modelo (0.38): vai como --model / -m; vazio = padrão da assinatura. */ modelo?: string }) => Promise<{ text: string; usage?: string; /** Um serviço conectado devolveu conteúdo de fora neste turno. */ leuDeFora?: boolean; /** O que a conversa inteira gastou (0.41). */ gasto?: import('./data/gasto').Uso; fixo?: number; /** Só em trabalho de novelo: falhou, mas gastou. */ erro?: string; limite?: LimiteIa }>;
    /** Quanto do plano de cada IA já foi usado (última leitura). */
    limites?: () => Promise<Partial<Record<AgentId, LimiteIa>>>;
    abort: (id: string) => void;
    onDelta: (cb: (id: string, delta: string) => void) => () => void;
    /** O total que o trabalho de novelo já gastou, enquanto ele anda (0.42). Hoje só o Claude Code avisa no meio. */
    onGasto?: (cb: (id: string, uso: import('./data/gasto').Uso, /** Vai continuar trabalhando depois desta volta. */ segue: boolean) => void) => () => void;
    mcpList: () => Promise<McpServer[]>;
    mcpSave: (list: McpServer[]) => Promise<boolean>;
  };
  mcp: { installClaudeDesktop: () => Promise<string>; onCall: (cb: (tool: string, args: Record<string, unknown>, novelo: string, /** Como a IA de fora se apresentou. */ quem?: string) => Promise<unknown>) => () => void };
};

/** Quem pede a licença. `deFora`: a conversa leu algo de fora, então a pergunta volta a cada `mudanca`, que aparece inteira. */
export type PedeLicenca = { via: 'app' | 'mcp'; id?: string; nome?: string; deFora?: boolean; mudanca?: string; /** Várias mudanças da mesma resposta, inteiras, para uma pergunta só. */ lote?: string[] };
export type PerguntaDaConversa = { titulo: string; detalhe?: string; codigo?: string; nota?: string; sim?: string; icone?: string; tambem?: string; /** A escolha de `tambem` vem marcada. */ primeiro?: boolean };
export type AgentId = 'claude' | 'codex' | 'gemini';
export type SsoProvedor = 'google' | 'microsoft' | 'keycloak';
export type SsoConfig = {
  provedor: SsoProvedor | ''; clientId: string; locatario?: string; emissor?: string; dominios: string[];
  papelPadrao: 'admin' | 'editor' | 'leitor'; gruposAdmin: string[]; gruposEditor: string[]; obrigatorio: boolean; porta?: number;
  nomeProvedor?: string; temSegredo?: boolean; quebrado?: boolean;
};
/** Abrir com o login da pessoa, e só neste site. */
export type ComLogin = { comLogin: boolean; origem: string };
export type RedeAcesso = { host: string; id: string };
export type TermPreset = 'shell' | 'claude' | 'codex' | 'gemini' | 'cursor' | 'antigravity' | 'opencode' | 'copilot' | 'aider' | 'npm' | 'gh' | 'n8n' | 'teleport' | 'rodar';
export type AgenteSessao = 'claude' | 'codex' | 'gemini' | 'cursor' | 'antigravity';
/** Os agentes que a Frota sabe conduzir (electron/frota-agentes.cjs). */
export type AgenteFrota = 'claude' | 'codex' | 'cursor' | 'antigravity' | 'copilot';
/** Uma tarefa da frota (0.41): só fatos, vindos de electron/frota.cjs. A situação é calculada em src/data/frota.ts. */
export interface TarefaFrota {
  id: string;
  /** Pasta principal do repositório. */
  root: string;
  /** Pasta de onde a tarefa saiu: a mesma, ou uma subpasta dela. */
  raiz: string;
  projeto: string; titulo: string; pedido: string; agente: AgenteFrota;
  ramo: string; base: string; criada: number;
  /** O programa do agente está aberto agora. */
  viva: boolean;
  atividade: 'abrindo' | 'trabalhando' | 'conferindo' | 'permissao' | 'pergunta' | 'parado' | 'falhou' | 'saiu';
  /** Onde estava antes do pedido de permissão. */
  antes?: 'trabalhando' | 'conferindo';
  desde: number; ultimoSinal?: number; fazendo?: string; turnos: number;
  permissao?: { id: string; ferramenta: string; oque: string; texto: string; motivo: string; perigo: string; sempre: boolean; em: number; /** Grande demais para mostrar inteiro: só dá para negar. */ cortado?: boolean; /** Já estava liberado, e este arquivo mudou depois: por isso pergunta de novo. */ mudou?: string };
  pergunta?: string; confianca?: boolean; falha?: string; resposta?: string;
  /** O que o programa mostra no terminal antes de começar: pede a conta, as ferramentas do projeto, ou é a primeira vez dele. */
  naTela?: 'conta' | 'ferramentas' | 'comeco';
  /** Parou porque o limite do plano dele acabou. */
  limite?: boolean;
  /** Quem trabalhou nela antes deste agente. */
  jaFez?: AgenteFrota[];
  mudou: { arquivos: number; mais: number; menos: number };
  /** Arquivos mudados, contados a cada sinal do agente. */
  arquivos?: ArquivoFrota[];
  conflito?: string[];
  /** `outra`: a versão que entrou no projeto não é a que o trama conferiu. `junto`: foi conferida sozinha, e entrou com mudanças que o projeto recebeu depois. */
  juntada?: { em: number; commit: string; outra?: boolean; junto?: boolean };
  /** A versão do repositório que esta tarefa está juntando com o projeto (0.46). */ vinda?: string;
  /** A pessoa apertou Esc no terminal: o agente parou no meio e espera uma nova ordem. */
  interrompida?: boolean;
  /** A tarefa já está no projeto, mas a cópia ficou no computador: por que, e o que existe só nela. */
  sobrou?: { motivo: string; guardados: string[] };
  /** Cresce a cada fala nova, e também quando a resposta chega depois: quando muda, a tela lê a conversa de novo. */
  falas?: number;
  /** O que o agente fez de verdade, na ordem (os últimos 80). */
  passos?: PassoFrota[];
  /** A conferência do trama sobre este trabalho (0.45). Só fatos: quem escreve as frases é src/data/conserto.ts. */
  confere?: ConfereFrota;
  /** Impressão dos arquivos mudados: troca quando qualquer um deles muda. */
  retrato?: string;
  /** Só na demonstração da versão web. */
  exemplo?: boolean;
}
/** O que o trama roda quando o agente termina: electron/conserto.cjs. */
export interface ConfereFrota {
  /** `antes`: só falhou o que falha também sem o trabalho. `duvida`: falhou, e não dá para saber se foi o trabalho. */
  estado: 'fila' | 'preparando' | 'rodando' | 'passou' | 'antes' | 'duvida' | 'falhou' | 'desistiu' | 'licenca' | 'ambiente' | 'demorou' | 'nada' | 'parou';
  /** Quantas vezes a falha já voltou para o agente, e o limite. */
  vez: number; de: number;
  /** Quem fez o trabalho conferido: a tarefa pode ter passado para outro agente depois. */
  quem?: AgenteFrota;
  /** O ponto do trabalho que foi conferido (compare com o `retrato` da tarefa). Vazio enquanto está na fila. */
  retrato: string; em: number; passos: PassoConferencia[];
  /** Por que acabou assim, e de que ele fala (um comando, um programa, uma porta). */
  motivo?: string; alvo?: string; texto?: string;
  /** Falta a permissão porque um arquivo mudou: quem mexeu nele. */
  por?: 'agente' | 'projeto';
  /** A falha foi para o agente, e ele está consertando. */
  mandou?: boolean;
  /** Rodando a versão sem o trabalho, para separar o que já falhava. */
  antes?: boolean;
  /** Rodando de novo o que falhou, para ver se falha sempre. */
  denovo?: boolean;
  /** Um teste falhou uma vez e passou na outra, sem ninguém mudar nada. */
  instavel?: boolean;
  /** Arquivos das bibliotecas copiados até agora. */
  copiados?: number;
  /** Passou, mas para isso o agente mexeu no teste ou na regra, apagou um teste, ou mandou calar um aviso. */
  atalhos?: { id: 'teste' | 'apagou' | 'regra' | 'calou'; arquivo: string }[];
  /** O projeto tem um .env, que não vai para a conferência. */
  env?: boolean;
}
export type TipoConferencia = 'tipos' | 'lint' | 'teste' | 'build' | 'geral';
export interface PassoConferencia {
  /** `naodeu`: não rodou por causa deste computador (`motivo` e `alvo` dizem o quê). */
  cmd: string; tipo: TipoConferencia; estado: 'espera' | 'rodando' | 'passou' | 'falhou' | 'antes' | 'duvida' | 'naodeu' | 'pulou' | 'demorou';
  motivo?: string; alvo?: string; instavel?: boolean;
  desde?: number; ms?: number; codigo?: number | null;
  /** O que falhou, em poucas palavras, e o fim do que o comando mostrou. */
  resumo?: string; fim?: string;
  /** Falhas que este trabalho trouxe e as que já existiam: as primeiras doze, e quantas são. */
  novos?: string[]; nNovos?: number; velhos?: string[]; nVelhos?: number;
  /** O que falhou, quando a versão sem o trabalho não respondeu e não dá para separar. */
  vistas?: string[]; nVistas?: number;
}
/** Os comandos que o trama achou num projeto, e se o conserto automático está ligado nele. `fora`: por que um deles não vem ligado. */
export interface ConferenciaProjeto { ligado: boolean; aceito: boolean; passos: { id: string; tipo: TipoConferencia; cmd: string; faz: string; ligado: boolean; fora?: 'aberto' | 'fora' | 'escuro' }[] }
/** `conserta`: o trama mandou uma falha da conferência para ele. */
export type TipoPasso = 'voce' | 'conserta' | 'leu' | 'procurou' | 'editou' | 'rodou' | 'conferiu' | 'web' | 'ajudante' | 'usou' | 'segue' | 'terminou' | 'falhou' | 'caiu' | 'interrompeu' | 'passou';
/** `projeto`: nas próximas tarefas dele também. Só para conferências simples, como os testes. */
export type RespostaFrota = 'sim' | 'nao' | 'sempre' | 'projeto';
/** Uma fala da conversa de uma tarefa. */
export interface FalaFrota {
  em: number; de: 'voce' | 'agente' | 'trama'; texto: string;
  /** Qual agente falou, ou qual assumiu a tarefa. */
  quem?: AgenteFrota;
  /** Uma linha do trama: outro agente assumiu, a falha foi para o agente, ou como a conferência acabou. */
  oque?: 'passou' | 'conserta' | 'conferiu' | 'antes' | 'duvida' | 'falhou' | 'desistiu'; vez?: number;
  /** O que ele fez nesta vez. */
  passos?: Pick<PassoFrota, 'tipo' | 'alvo' | 'vezes' | 'ok' | 'negado'>[];
  fim?: 'terminou' | 'segue' | 'falhou' | 'interrompeu' | 'caiu'; motivo?: string;
}
export interface PassoFrota {
  n: number; tipo: TipoPasso; alvo: string; em: number; fim?: number; vezes?: number;
  /** true deu certo, false falhou; sem valor = ainda rodando, ou o programa não contou. */
  ok?: boolean; erro?: string; pediu?: boolean; negado?: boolean;
}
/** A foto de uma tela do projeto. `foi`: a tela abriu em outro caminho (um login, por exemplo). `fora`: ela leva para fora deste computador. */
export interface Retrato { /** Imagem pronta para um <img>; vazia quando não há foto. */ foto: string; quando: number; url: string; foi?: string; fora?: string; /** Só quando a tela respondeu com erro (404, 500). */ status?: number; erro?: string; /** A foto ficou diferente da anterior. */ mudou?: boolean }
export interface ArquivoFrota { arquivo: string; mais: number; menos: number; novo: boolean }
export interface ProjetoFrota { root: string; nome: string; ramo: string; semGravar: number; pronto: boolean }
/** Saída crua do git log da sessão (electron/sessoes.cjs → commits). */
export type CommitsProjeto = { atual: string; principal: string; ramo: string; pontaRamo: string; pontaPrincipal: string; log: string };
/** Uma sessão de agente achada nos arquivos do próprio agente (electron/sessoes.cjs). */
export type SessaoAgente = { agente: AgenteSessao; id: string; titulo: string; primeira: string; ultima: string; pasta: string; ramo: string; modelo: string; mensagens: number; inicio: number; quando: number; ativa: boolean; cortado: boolean; retomar: string | null };
export type FerramentaAgente = { nome: string; tipo: 'editou' | 'criou' | 'leu' | 'rodou' | 'buscou' | 'outro'; alvo: string; arquivo?: string; antes?: string; depois?: string; patch?: string };
export type MensagemAgente = { papel: 'usuario' | 'agente'; texto: string; quando: number; modelo?: string; ferramentas?: FerramentaAgente[] };
export type ArquivoSessao = { arquivo: string; editou: number; criou: number; leu: number; quando: number };
export type ConversaAgente = { agente: AgenteSessao; id: string; total: number; cortado: boolean; mensagens: MensagemAgente[]; arquivos: ArquivoSessao[]; quando: number; ativa: boolean; retomar: string | null };
export type ProjSymbol = { nome: string; tipo: string; linha: number; trecho: string; arquivo: string };
export type ProjPoint = { id: string; sha: string; quando: string; nome: string };
export type DbgPause = { tipo: 'pausa'; arquivo: string; linha: number; motivo: 'erro' | 'parada'; pilha: { fn: string; arquivo: string; linha: number }[]; vars: { nome: string; valor: string; onde: string }[] };
export type DbgEvent = DbgPause | { tipo: 'saida'; texto: string; erro?: boolean } | { tipo: 'rodando' } | { tipo: 'fim'; codigo: number | null };
export type ProjGit = { ramo: string; aFrente: number; atras: number; remoto: boolean; total: number; arquivos: { st: string; file: string; segredo: boolean }[] };
/** O que mudou no repositório da internet, contado por electron/novidades.cjs. `jeito`: como a versão nova entra no projeto. */
export type NovidadesRepo = {
  /** false = o projeto não veio de um repositório da internet, ou está fora de um ramo. */ tem: boolean;
  /** Onde ele mora, sem nenhuma chave ("github.com/ana/loja"). */ lugar: string; /** "ana/loja", quando é do GitHub. */ github: string; ramo: string; /** O nome do ramo lá. */ la?: string;
  /** Versões que chegaram, e as que só existem aqui. */ quantas: number; minhas: number; /** A versão daqui e a de lá. */ aqui?: string; novo?: string;
  commits: { sha: string; autor: string; quando: number; titulo: string }[]; arquivos: { f: string; st: 'A' | 'M' | 'D' }[]; total: number; bibliotecas: string[];
  /** Arquivos que a pessoa mexeu e que mudam também lá. */ mexidos: string[]; /** Quantos ela mexeu e a novidade não toca. */ soltos?: number; /** Os dois lados mexeram no mesmo lugar destes. */ conflito?: string[];
  /** A pasta aberta, quando ela é só um pedaço do repositório ("apps/web/"). Os nomes em `arquivos` são do repositório inteiro. */ prefixo?: string;
  jeito: '' | 'em-dia' | 'reto' | 'junta' | 'conflito' | 'refeito'; /** Histórico refeito, e o que há aqui já tinha sido enviado. */ troca?: boolean; /** As versões daqui que não existem mais lá: numa troca, elas saem. */ saem?: { sha: string; autor: string; quando: number; titulo: string }[]; /** As duas histórias não têm nem o começo em comum. */ soltas?: boolean;
  /** Última olhada que deu certo. */ quando?: number; olhando?: boolean; erro?: string;
  /** Não deu para entrar. `propria`: o projeto usa uma chave só dele. */ fechado?: boolean; propria?: boolean; semRede?: boolean; /** Este ramo não existe lá. */ sumiu?: boolean;
};
export type Atualizou = { ok: boolean; /** Nada mudou: os dois lados mexeram no mesmo lugar. */ conflito?: string[]; arquivos?: number; mudou?: { f: string; st: 'A' | 'M' | 'D' }[]; bibliotecas?: string[]; /** O comando que instala as bibliotecas de novo. */ instalar?: string; /** Um programa aberto não deixou apagar. */ presos?: string[]; /** O ramo com as versões que saíram numa troca de histórico. */ guardado?: string; submodulos?: boolean };
export type GhBranch = { nome: string; agente: string; sha: string; msg: string; autor: string; quando: string; aFrente: number; atras: number; commits: { sha: string; msg: string; quando: string }[]; arquivos: { file: string; status: string; add: number; del: number; patch?: string }[]; pr?: { number: number; url: string; state: string; draft: boolean }; url: string };
export type TermState = { buffer: string; running: boolean; preset?: TermPreset; cwd?: string; failed?: boolean; server?: boolean; /** Rodar sem o gerenciador do projeto (0.29.1) */ aviso?: string };
export type GitInfo = { branch: string; changed: { st: string; file: string }[]; commits: { hash: string; author: string; when: string; msg: string }[]; remote: string };
export type DevChange = { files: { file: string; kind: string }[]; scan: ProjectScan; git: GitInfo | null; at: number };
export type PullRequest = {
  number: number; title: string; state: 'open' | 'closed' | 'merged'; draft: boolean; author: string; branch: string; base: string;
  updated: string; url: string; checks: { total: number; fail: number; pend: number; pass: number } | null;
  review: 'aprovado' | 'mudancas' | 'comentado' | 'aguardando' | null;
};
export type ProjProgress = { fase: string; feito: number; total: number; atual: string };
export type ProjEntry = { nome: string; caminho: string; pasta: boolean; tamanho: number; ext: string; pesada: boolean; area: string; linguagem: string; cor: string };
export type ProjArea = 'front' | 'back' | 'dados' | 'infra' | 'testes' | 'docs' | 'config';
export type ProjectIndex = Omit<ProjectScan, 'scripts'> & {
  /** npm, pnpm, yarn ou bun (pelo arquivo de trava); faltaGerenciador = o gerenciador não está instalado neste PC (0.29). */
  gerenciador?: string; faltaGerenciador?: string;
  descricao: string; versao: string; arquivos: number; linhas: number; dependencias: number; todos: number; testes: number; cortado: boolean; ms: number;
  linguagens: { nome: string; cor: string; arquivos: number; linhas: number }[];
  areas: { id: ProjArea; nome: string; arquivos: number; linhas: number }[];
  tecnologias: { nome: string; area: ProjArea; cor: string; onde: string }[];
  modulos: { nome: string; arquivos: number; linhas: number; area: ProjArea; linguagem: string }[];
  ligacoes: { de: string; para: string; n: number }[];
  maiores: { arquivo: string; linhas: number }[];
  scripts: ({ nome: string; comando: string } | string)[]; env: string[]; leiame: string; entradas: string[];
};
export type ProjectScan = {
  root: string; name: string; framework: string; frameworkLabel: string; mobile: boolean; files: number; scripts: string[];
  screens: { route: string; file: string; title: string; blocks: string[]; links: string[] }[];
  apis: { route: string; methods: string[]; file: string }[];
  tables: { name: string; fields: { name: string; type: string; key: string }[]; file: string }[];
};
export type AgentInfo = { id: AgentId; name: string; installed: boolean; loggedIn: boolean; version?: string; path?: string };
/** Servidor MCP extra (Stitch, Gemini, GitHub…): comando local ou endereço HTTP. Os segredos dos cabeçalhos ficam criptografados. */
export type McpServer = { name: string; command?: string; args?: string[]; url?: string; headers?: Record<string, string>; on: boolean };

/** Posição de um elemento na página (pixels CSS da área visível). */
export type PageBox = { x: number; y: number; w: number; h: number };
/** Leitura da tela feita pelo leitor (fusão com o Copiloto). */
export type PageItem = PageBox & { rotulo: string; tipo: 'secao' | 'indicador' | 'filtro' | 'campo' | 'aba' | 'link' | 'opcao' | 'botao'; regiao: string; papel?: string; valor?: string; desativado?: boolean };
export type PageMapaItem = PageItem & { dica?: string; href?: string; obrigatorio?: boolean };
export type PageMapa = { titulo: string; nomeDoc?: string; url: string; largura: number; altura: number; docW: number; docH: number; resumo?: string; itens: PageMapaItem[];
  links: { nome: string; href: string; regiao: string }[]; foto: { file: string; width: number; height: number; inteira: boolean; cortada?: boolean } };
/** Uma aba do navegador do trama, do jeito que o resto do app vê: sem o endereço inteiro. */
export type AbaNavegador = { id: number; titulo: string; site: string; icone: string; atual: boolean; som: boolean; abrindo: boolean };
export type PageRead = { titulo: string; url: string; largura: number; altura: number; itens: PageItem[]; texto?: string; /** Links do próprio site que estão na página, quando se pede o texto. */ links?: { nome: string; href: string }[] };

export const desktop: Bridge | undefined = (window as unknown as { trama?: Bridge }).trama;

/** Guarda um arquivo enviado e devolve um endereço que continua valendo depois de fechar o app. */
export async function storeFile(f: Blob, name: string, aoLer?: (lido: number, total: number) => void): Promise<string> {
  // A leitura avisa quantos bytes já passaram: é isso que a barra de progresso mostra (dado real, não estimado).
  const ler = <T extends 'buf' | 'url'>(como: T) => new Promise<T extends 'buf' ? ArrayBuffer : string>((res, rej) => {
    const r = new FileReader();
    r.onprogress = (e) => aoLer?.(e.loaded, e.total || f.size);
    r.onload = () => { aoLer?.(f.size, f.size); res(r.result as never); };
    r.onerror = () => rej(r.error ?? new Error('Não foi possível ler o arquivo.'));
    if (como === 'buf') r.readAsArrayBuffer(f); else r.readAsDataURL(f);
  });
  if (desktop) return desktop.saveFile(name, await ler('buf'));
  if (f.size < 1_500_000) return ler('url');
  aoLer?.(f.size, f.size);
  return URL.createObjectURL(f);
}

/** Baixa um texto como arquivo (no desktop, abre o "Salvar como"). */
export async function exportText(name: string, content: string, type = 'application/json') {
  if (desktop) return desktop.app.exportFile(name, content);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  return name;
}

/** Abre um arquivo de texto escolhido pela pessoa. */
export function importText(ext: string[]): Promise<string | null> {
  if (desktop) return desktop.app.importFile([{ name: 'trama', extensions: ext }]);
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = ext.map((e) => '.' + e).join(',');
    i.onchange = async () => res(i.files?.[0] ? await i.files[0].text() : null);
    i.click();
  });
}

/* ---------- APK Star ---------- */
/** Um pedaço de um ícone que muda de forma: uma imagem do APK, ou uma cor (#AARRGGBB). */
export type CamadaIcone = { caminho: string | null; cor: string | null; bytes_base64: string | null };
export type IconeApk = {
  caminho: string; tipo: 'png' | 'webp' | 'adaptativo' | 'vetor' | 'outro';
  /** Só em png e webp. */ bytes_base64: string | null;
  /** Só no adaptativo. */ camadas: { fundo: CamadaIcone | null; frente: CamadaIcone | null } | null;
};
/** A ficha de um APK, como star/crates/star-apk escreve. Tudo aqui vem do arquivo: é o que o app diz de si. */
export type ApkInfo = {
  pacote: string; versao_nome: string | null; versao_codigo: number; sdk_min: number | null; sdk_alvo: number | null;
  rotulo: string | null; atividade_inicial: string | null; atividades: string[]; permissoes: string[];
  /** O que os serviços do app exigem de quem os chama. Controlar a tela, ler notificações e VPN só aparecem aqui. */ vinculos: string[]; /** Pede tanta coisa que as duas listas não trazem tudo. */ acessos_cortados: boolean;
  orientacao: 'retrato' | 'paisagem' | null; /** Pastas de código nativo (arm64-v8a, x86_64…). Vazia: roda em qualquer processador. */ abis: string[];
  depuravel: boolean; assinaturas: { v1: boolean; v2: boolean; v3: boolean }; icone: IconeApk | null; tamanho_bytes: number; sha256: string;
};
/** `token`: o tíquete para instalar. `arquivo`: só o nome; o caminho não sai do trama. */
export type StarApk = { token: string; arquivo: string; info: ApkInfo };
export type Aparelho = {
  serial: string; /** Como o adb escreve. Pronto para usar é só `device`. */ estado: string; detalhe: string | null;
  modelo: string | null; produto: string | null; aparelho: string | null; usb: string | null; transporte: number | null;
};
export type AvisoStar = { tipo: 'cdp'; sessao: string; metodo: string; params: any } | { /** Acabou sem a tela pedir. Depois de `desligarTela` não vem aviso. */ tipo: 'fechou'; sessao: string };
export type PonteStar = {
  estado: () => Promise<{ pronto: boolean; versao?: string; erro?: string }>;
  /** Abre a janela de escolher arquivo. null: a pessoa desistiu. */ escolherApk: () => Promise<StarApk | null>;
  /** O caminho de um arquivo solto na tela, para `lerApk`. Vazio: não veio do disco. */ arquivoSolto: (file: File) => string;
  lerApk: (caminho: string) => Promise<StarApk>;
  /** `semAdb`: não há adb rodando neste computador. */ aparelhos: () => Promise<{ lista: Aparelho[]; semAdb: boolean }>;
  /** Pergunta antes. false: a pessoa disse não. */ instalar: (token: string, serial: string) => Promise<boolean>;
  abrir: (serial: string, pacote: string) => Promise<void>;
  /** As telas de apps que aceitam depuração neste aparelho. */ telas: (serial: string) => Promise<{ soquete: string; pacote?: string }[]>;
  /** As páginas abertas ali, sem ligar em nenhuma. */ paginas: (onde: { serial: string; soquete: string } | { porta: number }) => Promise<{ id: string; url: string; titulo: string }[]>;
  /** `porta`: a porta de depuração de um Chrome deste computador. `pagina`: em qual ligar; sem ela, só liga quando há uma só. */ ligarTela: (onde: ({ serial: string; soquete: string } | { porta: number }) & { pagina?: string }) => Promise<{ sessao: string; url: string; titulo: string }>;
  enviarTela: (sessao: string, metodo: string, params?: object) => Promise<any>;
  desligarTela: (sessao: string) => Promise<void>;
  aoAviso: (cb: (a: AvisoStar) => void) => () => void;
};

/** Base de dados do Notion já convertida em texto: colunas e linhas (só leitura). */
export type NotionProp = { name: string; type: string; options?: { name: string; color: string }[] };
export type NotionRow = { id: string; url: string; cells: Record<string, string> };
export type NotionTable = { id: string; title: string; url: string; icon?: string; props: NotionProp[]; rows: NotionRow[]; at: number; more?: boolean };

/** Fonte de dados ligada a um gráfico. conta = conta de anúncios, lista do ClickUp ou link CSV. */
export type N8nNode = { id?: string; name: string; type: string; typeVersion: number; position: [number, number]; parameters: Record<string, unknown>; webhookId?: string; credentials?: unknown; disabled?: boolean; notes?: string };
export type N8nWorkflow = { name: string; nodes: N8nNode[]; connections: Record<string, Record<string, { node: string; type: string; index: number }[][]>>; settings?: Record<string, unknown> };
export type N8nWorkflowInfo = { id: string; name: string; active: boolean; updatedAt: string; tags: string[]; nodes: number; types: string[] };
export type N8nExecution = { id: string; workflowId: string; status: string; mode: string; startedAt: string; stoppedAt: string };
export type GhRun = { id: number; name: string; title: string; branch: string; status: string; conclusion: string | null; url: string; actor: string; updated: string; event: string };
export type DataProvider = 'quadro' | 'meta' | 'gads' | 'clickup' | 'csv';
export type DataSrc = { p: DataProvider; conta: string; contaNome?: string; metrica: string; dias?: number; /** quadro: coluna somada e coluna que agrupa */ campo?: string; agrupar?: string };
export type DataResult = {
  fonte: string; total: number; prev?: number; serie: number[]; rotulos: string[];
  itens: { nome: string; valor: number; status?: string }[]; funil: { nome: string; valor: number }[]; at: number; colunas?: string[];
};

export type CloudProvider = 'vercel' | 'supabase' | 'cloudflare' | 'gcloud';
export type CloudEnvKind = 'producao' | 'staging' | 'dev' | 'previa';
export type CloudEnv = { id: string; provedor: 'vercel' | 'cloudflare' | 'github' | 'gcloud'; tipo: CloudEnvKind; nome: string; url: string; estado: 'ok' | 'erro' | 'construindo' | 'fila' | 'cancelado'; ramo: string; sha: string; msg: string; quando: string; autor: string };
export type CloudProjects = { vercel: { id: string; nome: string; time: string; repo: string; framework: string }[]; cloudflare: { id: string; nome: string; tipo: 'pages' | 'worker'; url: string }[]; supabase: { ref: string; nome: string; regiao: string; estado: string }[]; erros: string[] };
export type CloudPr = { numero: number; titulo: string; url: string; rascunho: boolean };
export type DbTable = { esquema: string; tabela: string; linhas: number; rls: boolean };
export type DbRows = { colunas: string[]; linhas: (string | null)[][]; total: number };
export type RunCmd = {
  comando: string; instalar: string; porta: number; motivo: string;
  /** npm, pnpm, yarn ou bun (projetos JavaScript) */ gerenciador?: string;
  /** programa que o comando precisa e não está instalado neste computador */ falta?: string;
  /** caminho com npm quando o gerenciador do projeto não está instalado */ alternativa?: { comando: string; instalar: string } | null;
  instalarGerenciador?: string;
  checks?: { node: boolean | null; gerenciador: boolean | null; dependencias: boolean | null; portaLivre: boolean };
};
