/**
 * O Debug (0.44): a pessoa entra num sistema, o trama abre cada tela dele e diz o que está quebrado.
 *
 * A prova é o que a janela escondida viu (electron/debug-janela.cjs). As conclusões saem dela aqui, por regra: sem IA, sem
 * gastar crédito e sempre do mesmo jeito. A IA entra depois, para resumir e consertar, e recebe a conclusão pronta.
 */
export type Ambiente = 'maquina' | 'teste' | 'producao';
export type Sistema = {
  id: string; nome: string; url: string; ambiente: Ambiente;
  /** Pedidos que a pessoa disse que só leem ("POST /api/buscar"): a visita os deixa passar. */ liberados: string[];
  /** Quantas telas, no máximo, numa passada. */ limite: number;
  /** Guardar a entrada no cofre, para não entrar de novo quando o trama abrir. */ lembrar: boolean;
  /** A pasta do projeto, quando ele está neste computador: é onde um agente conserta. */ root?: string;
  /** A API dele, quando a pessoa ligou uma. A descrição e o que se viu dela ficam com o resultado. */ api?: ApiDoSistema;
  /** Quando foi a última passada. */ visto?: number;
  /** Onde ele atende de verdade, quando o endereço que a pessoa escreveu leva a outro (https, www). Quem anota é o motor. */ casa?: string;
};
/** `entrada`: a API reconhece a pessoa pelo que as telas já mandam, ou por uma chave, que fica no cofre. `onde`: o endereço da descrição, para ler de novo. */
export type ApiDoSistema = { base: string; ambiente: Ambiente; entrada: 'telas' | 'chave'; cabecalho?: string; onde?: string };
export type Caixa = { x: number; y: number; w: number; h: number };
export type Lugar = { arquivo: string; linha: number; coluna: number; /** A função. */ em?: string };
export type Queixa = { t: string; n: number; pilha: Lugar[]; promessa?: boolean; /** Veio depois que o trama segurou um pedido: pode ser culpa dele. */ depois?: boolean; /** Quem reclamou, quando não foi o programa: "security", "javascript". */ regra?: string };
export type Pedido = { metodo: string; url: string; /** Sem número nem código: "GET /api/clientes/:id". */ nome: string; status?: number; erro?: string; ms: number; /** De que tipo é o arquivo: script, stylesheet, image, font. */ tipo?: string; /** Na conexão ao vivo, o programa que a abriu. */ quem?: string };
export type PecaTela = { nome: string; tipo: string; regiao: string; href?: string; obrigatorio?: boolean; desativado?: boolean } & Caixa;
export type LinkTela = { nome: string; href: string; regiao: string };
export type ErroNaTela = 'quebrou' | 'nao-achada' | 'negado' | 'servidor';
export type OlharTela = {
  letras: number; vazia: boolean; /** Há um campo de senha à vista. */ senha: boolean; larg: number; alt: number; /** Quando o servidor respondeu e quando a tela montou (ms). */ resposta: number; montou: number;
  erroNaTela?: { tipo: ErroNaTela; t: string }; carregando?: { t: string } & Caixa; passa?: { sobra: number; t: string } & Caixa;
  cortados: ({ t: string; lado: 'direita' | 'baixo' } & Caixa)[]; vazando: ({ t: string } & Caixa)[]; porCima: ({ t: string; em: string } & Caixa)[];
  imagens: ({ url: string; t: string } & Caixa)[]; estranhos: ({ qual: string; t: string } & Caixa)[]; semNome: ({ tipo: string } & Caixa)[]; nSemNome: number; apagados: ({ t: string; k: number } & Caixa)[]; nApagados: number;
  /** A página é grande demais: só o começo foi olhado. */ cortado?: boolean;
  /** Quantas partes da tela são outras páginas (iframe): o que há dentro delas não é olhado por aqui. */ molduras?: number;
};
/** O que a visita a uma tela trouxe. */
export type Prova = {
  url: string; quando: number; ms: number; status?: number; /** Onde a visita terminou. */ foi?: string; /** O endereço do sistema, quando a primeira visita foi levada para outro (https, www). */ casa?: string;
  titulo?: string; nomeDoc?: string; pecas?: PecaTela[]; links?: LinkTela[]; olhar?: OlharTela; /** Quando o principal apareceu (ms). */ maior?: number;
  /** A foto pequena, só na resposta da visita, e o nome das fotos no cofre. */ mini?: Uint8Array; foto?: string; fw?: number; fh?: number;
  erros: Queixa[]; avisos: Queixa[]; pedidos: Pedido[]; arquivos: Pedido[];
  /** Os pedidos que o trama não deixou sair. */ segurados: { porque: 'grava' | 'sair' | 'metrica'; pedido: string; n: number }[];
  chaves: { tipo: string; comeco: string; arquivo: string }[];
  /** Quis ir para outro endereço, não abriu, derrubou a aba. */ fora?: string; falhou?: string; caiu?: string;
  demorou?: boolean; travou?: boolean; /** Não para de trocar de endereço, ou de se abrir de novo. */ recarrega?: boolean; /** O maior tempo seguido sem responder a nada (ms), quando passou do razoável. */ parou?: number;
  /** Quis encerrar a sessão, executar uma ação ou baixar um arquivo. */ sairia?: boolean; acao?: boolean; baixa?: boolean;
};

/** `quebra`: não funciona. `atencao`: funciona, mas aparece errado ou devagar. `dica`: dá para melhorar. */
export type Peso = 'quebra' | 'atencao' | 'dica';
export type Item = { /** O mesmo problema tem a mesma marca na passada seguinte. */ marca: string; t: string; onde?: Caixa };
export type Achado = {
  id: string; regra: string; peso: Peso; /** O que aconteceu, numa linha. */ titulo: string; /** O que isso quer dizer. */ diz: string; /** O que a pessoa vê por causa disto: "A tela abre em branco." */ efeito?: string;
  itens: Item[]; /** Onde está no código: o arquivo que o navegador recebeu. */ lugar?: Lugar; /** O pedido, quando o problema é da API. */ api?: string;
  /** Para quem vai consertar: a mensagem, a resposta, o arquivo. */ prova: string[];
};

/* ---------- a API ---------- */
/** O que a descrição promete numa resposta, curto. `c`: os campos. `r`: os que não podem faltar. `i`: cada item da lista. */
export type Forma = { t?: 'objeto' | 'lista' | 'texto' | 'numero' | 'logico'; c?: Record<string, Forma>; r?: string[]; i?: Forma };
/** Um valor que vai no endereço. `ex`: o exemplo que a própria descrição dá. */
export type DadoApi = { nome: string; em: 'caminho' | 'busca'; ex?: string };
export type ChamadaApi = {
  /** "GET /api/clientes/:id": o nome dela em toda parte. */ nome: string; metodo: string; /** "/api/clientes/{id}" */ caminho: string; grupo: string;
  /** O que ela faz, nas palavras de quem escreveu a descrição. */ diz?: string; /** A descrição diz que ela pede entrada. */ fechada?: boolean; /** Marcada para sair de uso. */ velha?: boolean; /** A descrição diz que ela devolve uma página mesmo. */ pagina?: boolean; pede?: DadoApi[]; forma?: Forma;
};
export type EntradaApi = { tipo: 'bearer' | 'basico' | 'chave'; cabecalho: string };
export type Descricao = { titulo: string; tipo: 'OpenAPI' | 'Swagger' | 'Postman'; /** Onde ela diz que atende. */ servidores: string[]; entradas: EntradaApi[]; chamadas: ChamadaApi[]; /** Passou do limite: quantas ficaram de fora. */ sobrou?: number };
/** O que voltou quando o trama chamou a API. Os dados da resposta ficam no motor: daqui para fora só sai o que se conclui deles. */
export type VeioApi = {
  ms: number; status?: number; erro?: string; tamanho?: number; /** Terminou em outro endereço. */ foi?: string; /** Veio uma página no lugar dos dados. */ pagina?: boolean; /** Mandou para a página de entrar. */ pede?: boolean;
  /** Respondeu também sem entrada nenhuma. `false`: foi tentado, e ela recusou. */ aberta?: boolean; /** Onde a resposta não bate com a descrição. */ difere?: { campo: string; que: 'falta' | 'tipo'; promete: string; veio?: string }[];
  /** Comparada com a descrição. `false`: um pedaço veio vazio, e não deu para comparar tudo. Sem isto, nada foi comparado. */ comparou?: boolean;
  /** O servidor diz que são dados, e eles não abrem. */ quebrada?: boolean; /** Passou do tamanho que o trama lê. */ grande?: boolean;
  /** O identificador do primeiro registro de uma lista, e o do segundo, para abrir um deles em seguida. */ ids?: Record<string, string>; outro?: Record<string, string>;
};
/** `de`: de onde veio o valor usado no endereço. `recusa`: o motor não chamou. */
export type RespostaApi = Omit<VeioApi, 'ids' | 'outro'> & { quando: number; url: string; de?: 'tela' | 'lista' | 'descricao' | ''; /** Não achou nada, e o registro usado existe: a lista ou outra chamada mostrou. */ existe?: boolean; recusa?: string; novos?: string[]; resolvidos?: string[] };
export type FimApi = '' | 'entrar' | 'caiu' | 'limite' | 'parada';
/** A API ligada a um sistema: a descrição já no endereço em que ela atende, e a última conferência. */
export type ApiLigada = Omit<Descricao, 'servidores'> & { /** De onde veio a descrição. */ onde: string; lida: number; base: string; respostas: Record<string, RespostaApi>; conferida?: number; fim?: FimApi };

/* ---------- o motor ---------- */
/** `cifrado`: no disco, com chave do próprio computador. `memoria`: só até o trama fechar. */
export type ConfigDebug = { guardar: 'cifrado' | 'memoria'; fotos: boolean };
export type EstadoDebug = { /** O computador tem onde guardar a chave: sem isso, nada vai para o disco. */ protegido: boolean; config: ConfigDebug; sistemas: Sistema[] };
/** As mãos do Debug (electron/debug.cjs). Na versão web, um motor de exemplo responde do mesmo jeito (components/debug/motorExemplo.ts). */
export type MotorDebug = {
  estado: () => Promise<EstadoDebug>;
  config: (c: ConfigDebug) => Promise<ConfigDebug>;
  guardar: (s: Omit<Sistema, 'visto'>) => Promise<Sistema>;
  apagar: (id: string) => Promise<void>;
  /** Apaga tudo o que o Debug guardou: sistemas, entradas, fotos e resultados. */ esvaziar: () => Promise<void>;
  /** A sessão deste sistema, para a página de entrada. */ entrada: (id: string) => Promise<{ particao: string; url: string }>;
  /** A página de entrada ainda pede alguma coisa? `dentro`: já é uma tela do sistema, com o menu dele. `recusou`: o serviço não aceita este navegador. */ entradaOlhar: (id: string, pagina: number) => Promise<{ pede: '' | 'senha' | 'codigo'; dentro: boolean; url: string; recusou: boolean }>;
  /** A pessoa entrou: a visita passa a usar esta mesma entrada. */ entrou: (id: string, pagina: number) => Promise<void>;
  /** O servidor pede usuário e senha antes de qualquer página. Fica só na memória. */ porteiro: (id: string, usuario: string, senha: string) => Promise<void>;
  /** Esquece a entrada neste sistema. */ sair: (id: string) => Promise<void>;
  comecar: (id: string, o?: { /** A pessoa disse que é para olhar o sistema de verdade. */ palavra?: boolean }) => Promise<{ vez: string; vias: number; limite: number; /** Com a API ligada. `chave`: a chave está guardada. `fresca`: uma tela foi aberta há pouco, e a entrada dela ainda serve. */ api?: { chave: boolean; fresca: boolean } }>;
  visitar: (vez: string, url: string, o?: { primeira?: boolean; foto?: boolean }) => Promise<Prova>;
  parar: (vez: string) => Promise<void>;
  foto: (id: string, k: string, qual: 'mini' | 'inteira') => Promise<Uint8Array | null>;
  resultado: (id: string) => Promise<string | null>;
  /** `fotos`: as que ficam. Sem a lista, nenhuma é apagada. */ guardarResultado: (id: string, json: string, fotos?: string[]) => Promise<{ onde: 'disco' | 'memoria'; visto: number; casa?: string }>;
  /** Procura a descrição da API: no endereço dado (serve a página de documentação), ou nos lugares de costume do sistema. */ apiLer: (id: string, url?: string, o?: { palavra?: boolean }) => Promise<{ url?: string; texto?: string; status?: number; erro?: string; /** Abriu, mas é outra coisa. */ outra?: boolean; /** Quantos lugares foram olhados. */ olhei?: number }>;
  /** A pessoa fechou a folha: a leitura em curso para, e nada mais é pedido. */ apiParar: (id: string) => Promise<void>;
  /** Guarda (ou esquece) a chave da API. Ela não volta para a tela. */ apiChave: (id: string, c: { tipo: 'bearer' | 'chave'; cabecalho?: string; valor: string } | null) => Promise<'disco' | 'memoria' | ''>;
  /** Uma chamada que só lê, com o tíquete de `comecar`. */ apiChamar: (vez: string, o: { url: string; forma?: Forma; pagina?: boolean; fechada?: boolean }) => Promise<VeioApi>;
};
