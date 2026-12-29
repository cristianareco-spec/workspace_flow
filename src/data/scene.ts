/**
 * Cena 3D: plataformas, peças (servidores, mesas com pessoas, caminhões, painéis solares, turbinas,
 * prédios...) e ligações com fluxo, vistas de qualquer ângulo. Referências: arquitetura de dados
 * isométrica, data center em andares, operação logística, armazém com legenda numerada, usinas solares
 * com baterias e rede, comunidade solar com carregadores e o painel escuro em arame.
 *
 * Medidas em metros (escala ilustrativa: prédios e turbinas são encurtados para caber junto das pessoas).
 */

export type PropKind =
  // tecnologia e dados
  | 'servidor' | 'rack' | 'datalake' | 'chip_ia' | 'banco' | 'nuvem' | 'laptop' | 'monitor' | 'celular' | 'telao' | 'roteador' | 'documentos'
  | 'mesa' | 'mesa_equipe' | 'pessoa' | 'atendente' | 'sala_servidores'
  // logística
  | 'van' | 'caminhao' | 'empilhadeira' | 'palete' | 'caixas' | 'estante' | 'esteira' | 'doca' | 'balanca'
  // energia
  | 'painel_solar' | 'tracker' | 'carport' | 'inversor' | 'bateria' | 'celulas' | 'torre' | 'poste' | 'turbina' | 'carregador' | 'transformador' | 'medidor'
  // construções
  | 'predio' | 'torre_vidro' | 'hospital' | 'casa' | 'casa_moderna' | 'fabrica' | 'armazem' | 'loja' | 'carro'
  // natureza
  | 'arvore' | 'planta' | 'lago'
  // sinalização
  | 'selo'
  // peças de construção (0.24): montar parede por parede, bloco por bloco
  | 'bloco' | 'parede' | 'parede_porta' | 'parede_janela' | 'piso' | 'telhado' | 'telhado_agua' | 'pilar' | 'viga' | 'escada' | 'placa_solar' | 'caixa';

export type SceneStyle = 'clean' | 'realista' | 'neon' | 'traco';
export type LinkKind = 'dados' | 'energia' | 'cabo' | 'tubo' | 'agua' | 'rota' | 'faixa';
export type LabelMode = 'nomes' | 'numeros' | 'off';

export type SceneItem = {
  id: string; t: PropKind; x: number; z: number;
  /** giro em graus */
  ry?: number; s?: number;
  /** plataforma onde a peça está (a altura vem dela) */
  p?: string;
  label?: string; sub?: string;
  /** peça em destaque: pintada na cor de destaque (como os servidores verdes da referência) */
  hi?: boolean;
  /** quantidade (fileiras de placas, andares do prédio, caixas do palete, pessoas da equipe) */
  n?: number;
  /** ligado/aceso (telas, LEDs, janelas, turbina girando) */
  on?: boolean;
  /** fileiras de placas solares no telhado (prédios, casas, galpões) */
  solar?: number;
  /** peças de construção: largura, altura e profundidade em metros (cada peça tem a sua medida) */
  w?: number; h?: number; d?: number;
  /** elevação acima do chão ou da plataforma, em metros (para empilhar: laje sobre parede, telhado sobre laje) */
  y?: number;
  /** inclinação em graus (placa solar avulsa) */
  inc?: number;
  /** material da peça de construção */
  mat?: KitMat;
  /** estoque: quantidade atual, capacidade e ponto de reposição (repor quando a quantidade chega nele ou abaixo) */
  qtd?: number; cap?: number; min?: number;
  /** de onde vem a quantidade: uma tabela ou checklist do mesmo quadro. Sem fonte, vale o número digitado. */
  fonte?: FonteEstoque;
};
export type FonteEstoque = { conta: string; modo: 'contar' | 'somar' | 'linha'; campo?: string; linha?: string };

/** Peças que mostram estoque, e quantas unidades cada uma consegue desenhar. */
export const ESTOQUE: Partial<Record<PropKind, { max: number; un: string }>> = {
  palete: { max: 16, un: 'caixas' }, caixas: { max: 27, un: 'caixas' }, caixa: { max: 27, un: 'caixas' }, estante: { max: 20, un: 'paletes' },
};
export const temEstoque = (i: Pick<SceneItem, 't' | 'qtd'>) => !!ESTOQUE[i.t] && i.qtd != null && Number.isFinite(i.qtd);
/** Quanto desenhar: a quantidade real cabe na capacidade, e a capacidade cabe no que a peça consegue mostrar. */
export function nivelEstoque(i: Pick<SceneItem, 't' | 'qtd' | 'cap' | 'min' | 'n'>) {
  const e = ESTOQUE[i.t];
  if (!e || i.qtd == null || !Number.isFinite(i.qtd)) return null;
  const max = i.t === 'estante' ? Math.max(2, Math.min(5, i.n ?? 3)) * 4 : e.max;
  const qtd = Math.max(0, i.qtd);
  const cap = Math.max(1, i.cap != null && Number.isFinite(i.cap) && i.cap > 0 ? i.cap : Math.max(max, qtd));
  const frac = Math.min(1, qtd / cap);
  const desenhadas = qtd <= 0 ? 0 : Math.max(1, Math.round(frac * max));
  return { qtd, cap, frac, max, desenhadas, baixo: i.min != null && Number.isFinite(i.min) && qtd <= i.min, un: e.un };
}
export const KIT_MATS = ['parede', 'concreto', 'madeira', 'metal', 'vidro', 'telha', 'destaque', 'escuro'] as const;
export type KitMat = (typeof KIT_MATS)[number];
export const KIT_MAT_LABEL: Record<KitMat, string> = { parede: 'Alvenaria', concreto: 'Concreto', madeira: 'Madeira', metal: 'Metal', vidro: 'Vidro', telha: 'Telha', destaque: 'Cor de destaque', escuro: 'Escuro' };
export type ScenePlat = { id: string; x: number; z: number; w: number; d: number; y?: number; label?: string; sub?: string; tone?: 'claro' | 'destaque' | 'escuro' | 'grama' | 'asfalto' | 'vidro' };
export type SceneLink = { id: string; a: string; b: string; kind?: LinkKind; label?: string; flow?: boolean; hi?: boolean };
export type SceneData = {
  title: string; style: SceneStyle; accent: string;
  items: SceneItem[]; plats: ScenePlat[]; links: SceneLink[];
  /** azimute e elevação da câmera (graus); zoom 1 = enquadra tudo */
  az?: number; el?: number; zoom?: number;
  persp?: boolean; labels?: LabelMode;
  /** legenda (aparece no card ao lado da cena; numerada no modo números) */
  legend?: { t: string; s?: string }[];
  /** faixa de etapas no rodapé (ex.: Recebimento → Conferência → Estoque → Separação → Embalagem → Expedição) */
  steps?: string[];
  /** fundo do card: transparente (a cena flutua no quadro), claro ou escuro */
  bg?: 'nenhum' | 'claro' | 'escuro';
  /** Céu atrás da cena, com a luz da hora do dia. Sem valor: fundo normal. */
  ceu?: 'dia' | 'tarde' | 'noite';
  /** Sombra de contato: mancha suave sob cada peça, que assenta a peça no chão. */
  contato?: boolean;
  /** Partículas no ar. Andam quando a cena está viva. */
  particulas?: 'poeira' | 'chuva' | 'neve' | 'vagalumes';
  /** Foto de fundo atrás da cena (a cena é desenhada sem fundo por cima). */
  bgImg?: string;
  /** Ao vivo: o card do quadro mostra a cena em movimento (esteiras e veículos), não uma foto. */
  vivo?: boolean;
};

export const SCENE_STYLES: { v: SceneStyle; t: string; d: string }[] = [
  { v: 'clean', t: 'Maquete branca', d: 'Tudo branco com a cor de destaque, como ilustração técnica' },
  { v: 'realista', t: 'Realista', d: 'Cores e materiais reais, sol e sombras' },
  { v: 'neon', t: 'Escuro neon', d: 'Fundo escuro com arestas acesas, estilo painel de controle' },
  { v: 'traco', t: 'Traço', d: 'Desenho de linha preta sobre branco' },
];
export const ACCENTS = ['#39B54A', '#1E88E5', '#F26B1D', '#E53935', '#7E57C2', '#00ACC1', '#F4B400', '#111827'] as const;
export const LINK_LABEL: Record<LinkKind, string> = { dados: 'Dados', energia: 'Energia', cabo: 'Cabo', tubo: 'Tubulação', agua: 'Água', rota: 'Rota / fluxo de pessoas', faixa: 'Faixa de cabos (entre andares)' };

export type PropInfo = { label: string; group: PropGroup; w: number; d: number; h: number; n?: [number, number, number]; nLabel?: string; hint?: string; /** peça de construção: medidas livres (mínimo e máximo de cada lado, em metros) */ kit?: { min: number; max: number } };
export type PropGroup = 'Peças de construção' | 'Tecnologia e dados' | 'Escritório e pessoas' | 'Logística' | 'Energia' | 'Construções' | 'Natureza e cidade';
export const PROP_GROUPS: PropGroup[] = ['Peças de construção', 'Tecnologia e dados', 'Escritório e pessoas', 'Logística', 'Energia', 'Construções', 'Natureza e cidade'];

/** Catálogo: rótulo, grupo e caixa aproximada (largura × profundidade × altura) para posicionar e enquadrar. */
export const PROPS: Record<PropKind, PropInfo> = {
  servidor: { label: 'Servidor (pilha)', group: 'Tecnologia e dados', w: 1.2, d: 1.2, h: 1.6, n: [1, 6, 3], nLabel: 'Gavetas' },
  rack: { label: 'Rack de servidores', group: 'Tecnologia e dados', w: 0.8, d: 1.1, h: 2.2, n: [1, 12, 1], nLabel: 'Racks lado a lado' },
  datalake: { label: 'Data lake', group: 'Tecnologia e dados', w: 1.6, d: 1.6, h: 1.4, hint: 'Base que guarda e cruza os dados' },
  chip_ia: { label: 'Camada de IA (chip)', group: 'Tecnologia e dados', w: 1.8, d: 1.8, h: 1.2 },
  banco: { label: 'Banco de dados', group: 'Tecnologia e dados', w: 1.2, d: 1.2, h: 1.5 },
  nuvem: { label: 'Nuvem', group: 'Tecnologia e dados', w: 2.2, d: 1.4, h: 1.3 },
  laptop: { label: 'Notebook com painel', group: 'Tecnologia e dados', w: 1.6, d: 1.2, h: 1.1 },
  monitor: { label: 'Monitor / dashboard', group: 'Tecnologia e dados', w: 1.4, d: 0.5, h: 1.3 },
  celular: { label: 'Celular / app', group: 'Tecnologia e dados', w: 0.6, d: 0.3, h: 1.1 },
  telao: { label: 'Telão / painel grande', group: 'Tecnologia e dados', w: 2.6, d: 0.5, h: 2 },
  roteador: { label: 'Roteador / gateway', group: 'Tecnologia e dados', w: 1, d: 0.7, h: 0.6 },
  documentos: { label: 'Documentos / relatórios', group: 'Tecnologia e dados', w: 1.2, d: 1, h: 0.8 },
  sala_servidores: { label: 'Sala de servidores', group: 'Tecnologia e dados', w: 6, d: 4, h: 2.6, n: [2, 8, 5], nLabel: 'Racks por fila' },
  mesa: { label: 'Estação de trabalho', group: 'Escritório e pessoas', w: 1.8, d: 1.6, h: 1.5, n: [1, 3, 2], nLabel: 'Monitores' },
  mesa_equipe: { label: 'Equipe (mesas)', group: 'Escritório e pessoas', w: 4, d: 3.4, h: 1.5, n: [2, 8, 4], nLabel: 'Pessoas' },
  pessoa: { label: 'Pessoa', group: 'Escritório e pessoas', w: 0.6, d: 0.5, h: 1.75 },
  atendente: { label: 'Balcão de atendimento', group: 'Escritório e pessoas', w: 2.2, d: 1.4, h: 1.75 },
  van: { label: 'Van de entrega', group: 'Logística', w: 2.1, d: 5.2, h: 2.5 },
  caminhao: { label: 'Caminhão com baú', group: 'Logística', w: 2.5, d: 11, h: 3.8 },
  empilhadeira: { label: 'Empilhadeira', group: 'Logística', w: 1.2, d: 2.6, h: 2.2 },
  palete: { label: 'Palete com caixas', group: 'Logística', w: 1.2, d: 1, h: 1.2, n: [1, 4, 3], nLabel: 'Camadas' },
  caixas: { label: 'Caixas', group: 'Logística', w: 1, d: 0.8, h: 0.8, n: [1, 6, 3], nLabel: 'Caixas' },
  estante: { label: 'Porta-paletes (estante)', group: 'Logística', w: 5.4, d: 1.2, h: 4.2, n: [2, 5, 3], nLabel: 'Níveis' },
  esteira: { label: 'Esteira', group: 'Logística', w: 6, d: 1, h: 1, n: [2, 12, 6], nLabel: 'Metros' },
  doca: { label: 'Doca com porta', group: 'Logística', w: 4, d: 1.2, h: 4.6 },
  balanca: { label: 'Terminal / leitor', group: 'Logística', w: 0.7, d: 0.6, h: 1.4 },
  painel_solar: { label: 'Placas solares no solo', group: 'Energia', w: 8, d: 4.6, h: 2.1, n: [1, 8, 3], nLabel: 'Fileiras' },
  tracker: { label: 'Seguidor solar (tracker)', group: 'Energia', w: 4, d: 2.4, h: 3.2 },
  carport: { label: 'Estacionamento solar', group: 'Energia', w: 10, d: 5.5, h: 3.6, n: [1, 6, 3], nLabel: 'Vagas' },
  inversor: { label: 'Inversor', group: 'Energia', w: 0.8, d: 0.5, h: 1.2 },
  bateria: { label: 'Baterias (contêiner BESS)', group: 'Energia', w: 6.1, d: 2.5, h: 2.9, hint: 'Armazena a energia do sol para a noite' },
  celulas: { label: 'Baterias em cilindro', group: 'Energia', w: 2.4, d: 1.2, h: 2.2, n: [1, 6, 3], nLabel: 'Células', hint: 'Células de bateria, como nos infográficos de armazenamento' },
  torre: { label: 'Torre de transmissão', group: 'Energia', w: 4, d: 3, h: 16 },
  poste: { label: 'Poste de energia', group: 'Energia', w: 1.6, d: 0.4, h: 7 },
  turbina: { label: 'Turbina eólica', group: 'Energia', w: 10, d: 3, h: 22 },
  carregador: { label: 'Carregador de carro elétrico', group: 'Energia', w: 0.8, d: 0.6, h: 1.7 },
  transformador: { label: 'Transformador / subestação', group: 'Energia', w: 2.6, d: 2, h: 2.4 },
  medidor: { label: 'Medidor / quadro', group: 'Energia', w: 0.8, d: 0.4, h: 1.3 },
  predio: { label: 'Prédio', group: 'Construções', w: 9, d: 8, h: 22, n: [2, 20, 7], nLabel: 'Andares' },
  torre_vidro: { label: 'Torre de vidro (corte)', group: 'Construções', w: 10, d: 10, h: 34, n: [4, 24, 10], nLabel: 'Andares' },
  hospital: { label: 'Hospital', group: 'Construções', w: 12, d: 10, h: 12 },
  casa: { label: 'Casa', group: 'Construções', w: 7, d: 8, h: 6.5 },
  casa_moderna: { label: 'Casa moderna com placas', group: 'Construções', w: 10, d: 9, h: 7 },
  fabrica: { label: 'Fábrica', group: 'Construções', w: 14, d: 10, h: 8 },
  armazem: { label: 'Galpão / centro de distribuição', group: 'Construções', w: 24, d: 14, h: 7.5 },
  loja: { label: 'Loja / comércio', group: 'Construções', w: 10, d: 8, h: 5 },
  carro: { label: 'Carro', group: 'Natureza e cidade', w: 1.9, d: 4.4, h: 1.5 },
  arvore: { label: 'Árvore', group: 'Natureza e cidade', w: 3, d: 3, h: 5 },
  planta: { label: 'Planta em vaso', group: 'Natureza e cidade', w: 0.7, d: 0.7, h: 1.1 },
  lago: { label: 'Lago / reservatório', group: 'Natureza e cidade', w: 6, d: 4, h: 0.3 },
  selo: { label: 'Selo com ícone (flutuando)', group: 'Natureza e cidade', w: 2, d: 0.4, h: 6, n: [2, 12, 5], nLabel: 'Altura (m)', hint: 'Círculo na cor de destaque com um raio no meio, preso por uma haste fina' },
  bloco: { label: 'Bloco / tijolo', group: 'Peças de construção', w: 0.4, d: 0.2, h: 0.2, kit: { min: 0.05, max: 6 }, hint: 'A menor peça: empilhe para levantar o que quiser' },
  parede: { label: 'Parede', group: 'Peças de construção', w: 4, d: 0.15, h: 2.8, kit: { min: 0.1, max: 40 } },
  parede_porta: { label: 'Parede com porta', group: 'Peças de construção', w: 4, d: 0.15, h: 2.8, kit: { min: 0.1, max: 40 } },
  parede_janela: { label: 'Parede com janela', group: 'Peças de construção', w: 4, d: 0.15, h: 2.8, kit: { min: 0.1, max: 40 } },
  piso: { label: 'Piso / laje', group: 'Peças de construção', w: 4, d: 4, h: 0.15, kit: { min: 0.05, max: 60 } },
  telhado: { label: 'Telhado de duas águas', group: 'Peças de construção', w: 4, d: 4, h: 1.4, kit: { min: 0.2, max: 60 } },
  telhado_agua: { label: 'Telhado de uma água', group: 'Peças de construção', w: 4, d: 4, h: 1, kit: { min: 0.2, max: 60 } },
  pilar: { label: 'Pilar', group: 'Peças de construção', w: 0.25, d: 0.25, h: 3, kit: { min: 0.05, max: 30 } },
  viga: { label: 'Viga', group: 'Peças de construção', w: 4, d: 0.2, h: 0.3, kit: { min: 0.05, max: 40 } },
  escada: { label: 'Escada', group: 'Peças de construção', w: 1, d: 3, h: 2.8, kit: { min: 0.3, max: 20 } },
  placa_solar: { label: 'Placa solar (uma)', group: 'Peças de construção', w: 1.1, d: 2.2, h: 0.04, kit: { min: 0.3, max: 4 }, hint: 'Uma placa só: gire, incline e suba até o telhado' },
  caixa: { label: 'Caixa', group: 'Peças de construção', w: 0.5, d: 0.45, h: 0.4, kit: { min: 0.1, max: 4 } },
};
export const PROP_KINDS = Object.keys(PROPS) as PropKind[];
export const isProp = (v: unknown): v is PropKind => typeof v === 'string' && v in PROPS;

const sid = (p: string) => p + Math.random().toString(36).slice(2, 7);
export const newItemId = () => sid('i');
export const newPlatId = () => sid('p');
export const newLinkId = () => sid('l');

/** Nomes que a IA ou a pessoa podem usar para cada peça. */
const ALIAS: Record<string, PropKind> = {
  server: 'servidor', servidores: 'servidor', storage: 'servidor', armazenamento: 'servidor', 'data lake': 'datalake', lake: 'datalake',
  ia: 'chip_ia', ai: 'chip_ia', chip: 'chip_ia', gpu: 'chip_ia', db: 'banco', database: 'banco', 'banco de dados': 'banco', cloud: 'nuvem',
  notebook: 'laptop', computador: 'laptop', dashboard: 'monitor', tela: 'monitor', painel: 'telao', app: 'celular', smartphone: 'celular',
  gateway: 'roteador', api: 'roteador', relatorio: 'documentos', relatorios: 'documentos', crm: 'servidor',
  escritorio: 'mesa_equipe', equipe: 'mesa_equipe', time: 'mesa_equipe', estacao: 'mesa', operador: 'mesa', suporte: 'mesa_equipe',
  'data center': 'sala_servidores', datacenter: 'sala_servidores', processamento: 'sala_servidores',
  truck: 'caminhao', carreta: 'caminhao', entrega: 'van', forklift: 'empilhadeira', pallet: 'palete', estoque: 'estante', prateleira: 'estante', porta_paletes: 'estante',
  conveyor: 'esteira', leitor: 'balanca', terminal: 'balanca', scanner: 'balanca',
  solar: 'painel_solar', placas: 'painel_solar', usina: 'painel_solar', 'usina solar': 'painel_solar', seguidor: 'tracker',
  'estacionamento solar': 'carport', cobertura_solar: 'carport', bess: 'bateria', baterias: 'bateria', armazenamento_energia: 'bateria',
  'torre de transmissao': 'torre', linha: 'torre', eolica: 'turbina', vento: 'turbina', 'carro eletrico': 'carregador', ev: 'carregador',
  subestacao: 'transformador', quadro: 'medidor', edificio: 'predio', escritorios: 'predio', arranha_ceu: 'torre_vidro', centro_distribuicao: 'armazem',
  galpao: 'armazem', cd: 'armazem', mercado: 'loja', comercio: 'loja', residencia: 'casa', casa_solar: 'casa_moderna', industria: 'fabrica',
  tijolo: 'bloco', muro: 'parede', porta: 'parede_porta', janela: 'parede_janela', laje: 'piso', chao: 'piso', telha: 'telhado', cobertura: 'telhado', coluna: 'pilar', degraus: 'escada', placa: 'placa_solar', modulo_solar: 'placa_solar', pacote: 'caixa',
  tree: 'arvore', vaso: 'planta', reservatorio: 'lago', agua: 'lago',
};
export function findProp(v: unknown): PropKind | undefined {
  if (v == null) return undefined;
  const s = String(v).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (isProp(s)) return s;
  const u = s.replace(/[\s-]+/g, '_');
  if (isProp(u)) return u;
  return ALIAS[s] ?? ALIAS[u] ?? (PROP_KINDS.find((k) => PROPS[k].label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').startsWith(s)));
}

export function newScene(title = 'Cena 3D'): SceneData {
  return { title, style: 'clean', accent: ACCENTS[0], items: [], plats: [], links: [], az: 45, el: 35, zoom: 1, labels: 'nomes', bg: 'nenhum' };
}

/** Garante todos os campos (dados vindos da IA, de modelos ou de versões antigas). */
export const CEUS = ['dia', 'tarde', 'noite'] as const;
export const PARTICULAS = ['poeira', 'chuva', 'neve', 'vagalumes'] as const;
export function normScene(d: Partial<SceneData> | Record<string, unknown>): SceneData {
  const s = d as Partial<SceneData>;
  const base = newScene(typeof s.title === 'string' ? s.title : 'Cena 3D');
  const plats = (Array.isArray(s.plats) ? s.plats : []).filter((p) => p && Number.isFinite(p.w) && Number.isFinite(p.d)).map((p) => ({ ...p, id: p.id || newPlatId(), x: +p.x || 0, z: +p.z || 0 }));
  const items = (Array.isArray(s.items) ? s.items : []).filter((i) => i && isProp(i.t)).map((i) => ({ ...i, id: i.id || newItemId(), x: +i.x || 0, z: +i.z || 0 }));
  const ids = new Set([...items.map((i) => i.id), ...plats.map((p) => p.id)]);
  const links = (Array.isArray(s.links) ? s.links : []).filter((l) => l && ids.has(l.a) && ids.has(l.b) && l.a !== l.b).map((l) => ({ ...l, id: l.id || newLinkId() }));
  return {
    ...base, ...s, title: base.title, items, plats, links,
    // sem isto, uma lista em outro formato derruba o quadro inteiro
    steps: Array.isArray(s.steps) ? s.steps.filter((x) => typeof x === 'string') : undefined,
    legend: Array.isArray(s.legend) ? s.legend.filter((x) => typeof x?.t === 'string' && (x.s === undefined || typeof x.s === 'string')) : undefined,
    bgImg: typeof s.bgImg === 'string' ? s.bgImg : undefined,
    style: SCENE_STYLES.some((x) => x.v === s.style) ? s.style! : base.style,
    accent: typeof s.accent === 'string' && /^#[0-9a-f]{6}$/i.test(s.accent) ? s.accent : base.accent,
    az: Number.isFinite(s.az) ? s.az : base.az, el: Number.isFinite(s.el) ? Math.max(5, Math.min(89, s.el!)) : base.el,
    zoom: Number.isFinite(s.zoom) ? Math.max(0.3, Math.min(4, s.zoom!)) : 1,
    ceu: (CEUS as readonly unknown[]).includes(s.ceu) ? s.ceu : undefined,
    contato: s.contato === true ? true : undefined,
    particulas: (PARTICULAS as readonly unknown[]).includes(s.particulas) ? s.particulas : undefined,
  };
}

/** Altura do topo da plataforma. */
export const platTop = (p?: ScenePlat) => (p ? (p.y ?? 0) + 0.3 : 0);

/** Caixa aproximada de uma peça (rotação de 90° troca largura e profundidade). */
export function itemBox(i: SceneItem) {
  const info = PROPS[i.t], s = i.s ?? 1;
  const k = kitDims(i);
  let w = k.w, d = k.d;
  if (i.t === 'painel_solar') d = 1.6 + (Math.max(1, i.n ?? 3) - 1) * 1.5;
  if (i.t === 'rack') w = 0.8 * Math.max(1, i.n ?? 1);
  if (i.t === 'carport') w = 2.7 * Math.max(1, i.n ?? 3) + 0.4;
  if (i.t === 'esteira') w = Math.max(2, i.n ?? 6);
  // giro livre: a caixa que envolve a peça girada
  const a = ((i.ry ?? 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
  return { w: (w * c + d * sn) * s, d: (w * sn + d * c) * s, h: (info.kit ? k.h : info.h) * s };
}

/** Medidas de uma peça (as de construção têm medida própria; as outras usam a do catálogo). */
export function kitDims(i: Pick<SceneItem, 't' | 'w' | 'h' | 'd'>) {
  const info = PROPS[i.t];
  if (!info.kit) return { w: info.w, h: info.h, d: info.d };
  const lim = (v: number | undefined, padrao: number) => (Number.isFinite(v) ? Math.max(info.kit!.min, Math.min(info.kit!.max, v!)) : padrao);
  return { w: lim(i.w, info.w), h: lim(i.h, info.h), d: lim(i.d, info.d) };
}

/** Construções que podem ser desmontadas em peças soltas. */
export const DESMONTAVEIS: PropKind[] = ['casa', 'casa_moderna', 'loja', 'armazem', 'fabrica', 'hospital', 'predio'];
/**
 * Troca uma construção pronta por peças soltas no mesmo lugar: piso, quatro paredes (a da frente com
 * porta, as dos lados com janela) e a cobertura. Assim dá para mexer em cada parte: tirar uma parede,
 * subir um andar, trocar o telhado.
 */
export function desmontar(i: SceneItem): SceneItem[] {
  if (!DESMONTAVEIS.includes(i.t)) return [i];
  const info = PROPS[i.t], s = i.s ?? 1;
  const W = info.w * s, D = info.d * s, esp = 0.2;
  const comTelhado = i.t === 'casa';
  const H = (i.t === 'predio' ? Math.max(2, i.n ?? 7) * 3 : comTelhado ? 3 : info.h) * s;
  const a = ((i.ry ?? 0) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const base = i.y ?? 0;
  const nome = i.label || info.label;
  // posição local (lx, lz) girada junto com a construção
  const em = (lx: number, lz: number) => ({ x: +(i.x + lx * cos + lz * sin).toFixed(3), z: +(i.z - lx * sin + lz * cos).toFixed(3) });
  const peca = (t: PropKind, lx: number, lz: number, giro: number, extra: Partial<SceneItem>): SceneItem => ({
    id: newItemId(), t, ...em(lx, lz), ry: (((i.ry ?? 0) + giro) % 360 + 360) % 360, ...(i.p ? { p: i.p } : {}), ...extra,
  });
  return [
    peca('piso', 0, 0, 0, { w: W, d: D, h: 0.15, y: base, mat: 'concreto', label: `${nome}: piso` }),
    peca('parede_porta', 0, D / 2 - esp / 2, 0, { w: W, h: H, d: esp, y: base + 0.15, label: `${nome}: frente` }),
    peca('parede', 0, -D / 2 + esp / 2, 0, { w: W, h: H, d: esp, y: base + 0.15 }),
    peca('parede_janela', -W / 2 + esp / 2, 0, 90, { w: D - esp * 2, h: H, d: esp, y: base + 0.15 }),
    peca('parede_janela', W / 2 - esp / 2, 0, 90, { w: D - esp * 2, h: H, d: esp, y: base + 0.15 }),
    comTelhado
      ? peca('telhado', 0, 0, 0, { w: W + 0.6, d: D + 0.6, h: 2.4 * s, y: base + 0.15 + H, mat: 'telha', label: `${nome}: telhado` })
      : peca('piso', 0, 0, 0, { w: W + 0.3, d: D + 0.3, h: 0.2, y: base + 0.15 + H, mat: 'concreto', label: `${nome}: cobertura` }),
  ];
}

/**
 * Posições automáticas: peças sem x/z (vindas da IA) são distribuídas em grade dentro da plataforma
 * (ou em volta da origem), sem sobrepor as que já têm lugar.
 */
export function autoPlace(items: (Omit<SceneItem, 'x' | 'z'> & { x?: number; z?: number })[], plats: ScenePlat[]): SceneItem[] {
  const placed: SceneItem[] = [];
  const taken: { x0: number; x1: number; z0: number; z1: number }[] = [];
  const hit = (x: number, z: number, w: number, d: number) => taken.some((t) => x - w / 2 < t.x1 && x + w / 2 > t.x0 && z - d / 2 < t.z1 && z + d / 2 > t.z0);
  const mark = (i: SceneItem) => { const b = itemBox(i); taken.push({ x0: i.x - b.w / 2 - 0.3, x1: i.x + b.w / 2 + 0.3, z0: i.z - b.d / 2 - 0.3, z1: i.z + b.d / 2 + 0.3 }); };
  for (const i of items) if (Number.isFinite(i.x) && Number.isFinite(i.z)) { const it = i as SceneItem; placed.push(it); mark(it); }
  for (const i of items) {
    if (Number.isFinite(i.x) && Number.isFinite(i.z)) continue;
    const b = itemBox({ ...i, x: 0, z: 0 } as SceneItem);
    const p = plats.find((q) => q.id === i.p);
    const area = p ? { x0: p.x - p.w / 2 + 0.4, x1: p.x + p.w / 2 - 0.4, z0: p.z - p.d / 2 + 0.4, z1: p.z + p.d / 2 - 0.4 } : { x0: -30, x1: 30, z0: -30, z1: 30 };
    let spot: [number, number] | null = null;
    const step = 0.5;
    // espiral a partir do centro da área
    const cx = (area.x0 + area.x1) / 2, cz = (area.z0 + area.z1) / 2;
    for (let r = 0; r < 120 && !spot; r++) {
      for (let k = -r; k <= r && !spot; k++) {
        for (const [dx, dz] of [[k, -r], [k, r], [-r, k], [r, k]]) {
          const x = cx + dx * step, z = cz + dz * step;
          if (x - b.w / 2 < area.x0 - 0.01 && p) continue; if (x + b.w / 2 > area.x1 + 0.01 && p) continue;
          if (z - b.d / 2 < area.z0 - 0.01 && p) continue; if (z + b.d / 2 > area.z1 + 0.01 && p) continue;
          if (!hit(x, z, b.w, b.d)) { spot = [x, z]; break; }
        }
      }
    }
    const it = { ...i, id: i.id || newItemId(), x: spot?.[0] ?? cx, z: spot?.[1] ?? cz } as SceneItem;
    placed.push(it); mark(it);
  }
  return placed;
}

/** Resumo em texto (para a IA e leitores de tela). */
export function sceneSummary(s: SceneData) {
  const count = new Map<string, number>();
  for (const i of s.items) count.set(PROPS[i.t].label, (count.get(PROPS[i.t].label) ?? 0) + 1);
  return [...count.entries()].map(([k, v]) => (v > 1 ? `${v}× ${k}` : k)).join(', ');
}

/* ---------------- formato da IA e dos modelos ---------------- */
type Rec = Record<string, unknown>;
const NAMED: Record<string, string> = { verde: '#39B54A', azul: '#1E88E5', laranja: '#F26B1D', vermelho: '#E53935', roxo: '#7E57C2', ciano: '#00ACC1', amarelo: '#F4B400', preto: '#111827', rosa: '#E91E63' };
const STYLE_IN: Record<string, SceneStyle> = { maquete: 'clean', branca: 'clean', clean: 'clean', realista: 'realista', neon: 'neon', escuro: 'neon', traco: 'traco', linha: 'traco' };
const TONE_IN: Record<string, NonNullable<ScenePlat['tone']>> = { claro: 'claro', destaque: 'destaque', escuro: 'escuro', grama: 'grama', asfalto: 'asfalto', vidro: 'vidro' };
const KIND_IN: Record<string, LinkKind> = { dados: 'dados', energia: 'energia', cabo: 'cabo', tubo: 'tubo', tubulacao: 'tubo', agua: 'agua', rota: 'rota', faixa: 'faixa', feixe: 'faixa', cabos: 'faixa', fluxo: 'rota', pessoas: 'rota' };
const nn = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
const ss = (v: unknown) => (v == null || v === '' ? undefined : String(v));

/** Cena a partir do formato da IA (pecas, areas, ligacoes com ref). Campos ausentes mantêm a base. */
export function sceneFromSpec(p: Rec, base?: Partial<SceneData>): SceneData {
  const d = normScene(base ?? {});
  if (p.titulo !== undefined || p.texto !== undefined) d.title = ss(p.titulo ?? p.texto) ?? d.title;
  const st = ss(p.estilo); if (st && STYLE_IN[st.toLowerCase()]) d.style = STYLE_IN[st.toLowerCase()];
  const ac = ss(p.destaque ?? p.cor_destaque); if (ac) { const hx = NAMED[ac.toLowerCase()] ?? ac; if (/^#[0-9a-f]{6}$/i.test(hx)) d.accent = hx; }
  const lb = ss(p.rotulos_cena ?? (typeof p.rotulos === 'string' ? p.rotulos : undefined)); if (lb) d.labels = lb === 'numeros' || lb === 'numerados' ? 'numeros' : lb === 'nenhum' ? 'off' : 'nomes';
  const bg = ss(p.fundo); if (bg && ['nenhum', 'claro', 'escuro'].includes(bg)) d.bg = bg as SceneData['bg'];
  const ceu = ss(p.ceu)?.toLowerCase(); if (ceu !== undefined) d.ceu = (CEUS as readonly string[]).includes(ceu) ? ceu as SceneData['ceu'] : undefined;
  if (typeof p.sombra_contato === 'boolean') d.contato = p.sombra_contato || undefined;
  const pa = ss(p.particulas)?.toLowerCase(); if (pa !== undefined) d.particulas = (PARTICULAS as readonly string[]).includes(pa) ? pa as SceneData['particulas'] : undefined;
  if (nn(p.angulo) != null) d.az = ((nn(p.angulo)! % 360) + 360) % 360;
  if (nn(p.inclinacao) != null) d.el = Math.max(5, Math.min(89, nn(p.inclinacao)!));
  if (nn(p.zoom) != null) d.zoom = Math.max(0.3, Math.min(4, nn(p.zoom)!));
  if (p.perspectiva !== undefined) d.persp = !!p.perspectiva;
  const refs = new Map<string, string>();
  for (const x of d.items) refs.set(x.id, x.id);
  for (const x of d.plats) refs.set(x.id, x.id);
  if (Array.isArray(p.areas)) {
    d.plats = (p.areas as Rec[]).map((a) => {
      const id = newPlatId(); if (a.ref != null) refs.set(String(a.ref), id);
      return { id, x: nn(a.x_m) ?? 0, z: nn(a.z_m) ?? 0, w: Math.max(1, nn(a.largura_m) ?? 8), d: Math.max(1, nn(a.profundidade_m) ?? 6), y: nn(a.altura_m), label: ss(a.nome ?? a.titulo), sub: ss(a.detalhe), tone: TONE_IN[String(a.tom ?? 'claro')] ?? 'claro' };
    });
  }
  if (Array.isArray(p.pecas)) {
    const raw = (p.pecas as Rec[]).map((q) => {
      const t = findProp(q.peca ?? q.tipo ?? q.t);
      if (!t) return null;
      const id = newItemId(); if (q.ref != null) refs.set(String(q.ref), id);
      const area = q.area != null ? refs.get(String(q.area)) : undefined;
      return {
        id, t, p: area, x: nn(q.x_m), z: nn(q.z_m), ry: nn(q.giro), s: nn(q.escala), label: ss(q.rotulo ?? q.titulo), sub: ss(q.detalhe),
        hi: q.destaque !== undefined ? !!q.destaque : undefined, n: nn(q.quantidade), on: q.ligado !== undefined ? !!q.ligado : undefined, solar: nn(q.placas_teto),
        w: nn(q.largura_m), h: nn(q.altura_m), d: nn(q.profundidade_m), y: nn(q.elevacao_m), qtd: nn(q.quantidade), cap: nn(q.capacidade), min: nn(q.repor_abaixo_de), inc: nn(q.inclinacao), mat: (KIT_MATS as readonly string[]).includes(String(q.material)) ? (q.material as KitMat) : undefined,
      };
    }).filter(Boolean) as (Omit<SceneItem, 'x' | 'z'> & { x?: number; z?: number })[];
    // com área, x_m/z_m são relativos ao centro da área
    for (const r of raw) { const pl = d.plats.find((q) => q.id === r.p); if (pl && r.x != null && r.z != null) { r.x += pl.x; r.z += pl.z; } }
    d.items = autoPlace(raw.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) as typeof r), d.plats);
  }
  const lig = p.ligacoes_cena ?? p.ligacoes;
  if (Array.isArray(lig)) {
    d.links = (lig as Rec[]).map((l) => {
      const a = refs.get(String(l.de)), b = refs.get(String(l.para));
      if (!a || !b || a === b) return null;
      return { id: newLinkId(), a, b, kind: KIND_IN[String(l.tipo ?? 'dados')] ?? 'dados', label: ss(l.rotulo), flow: l.fluxo === false ? false : undefined, hi: l.destaque ? true : undefined };
    }).filter(Boolean) as SceneLink[];
  }
  const leg = p.legenda;
  if (Array.isArray(leg)) d.legend = leg.map((x) => (typeof x === 'string' ? { t: x } : { t: String((x as Rec).titulo ?? (x as Rec).t ?? ''), s: ss((x as Rec).detalhe ?? (x as Rec).s) })).filter((x) => x.t);
  if (Array.isArray(p.etapas)) d.steps = (p.etapas as unknown[]).map(String).filter(Boolean);
  return normScene(d);
}

/** Cena no formato da IA (para ler_quadro). */
export function sceneToSpec(d: SceneData) {
  const ref = new Map<string, string>();
  d.plats.forEach((p, i) => ref.set(p.id, 'a' + (i + 1)));
  d.items.forEach((x, i) => ref.set(x.id, 'p' + (i + 1)));
  const STY: Record<SceneStyle, string> = { clean: 'maquete', realista: 'realista', neon: 'neon', traco: 'traco' };
  return {
    estilo: STY[d.style], destaque: d.accent, rotulos_cena: d.labels === 'off' ? 'nenhum' : d.labels, angulo: d.az, inclinacao: d.el, perspectiva: !!d.persp, fundo: d.bg, ceu: d.ceu ?? 'nenhum', sombra_contato: !!d.contato, particulas: d.particulas ?? 'nenhuma',
    resumo: sceneSummary(d),
    areas: d.plats.map((p) => ({ ref: ref.get(p.id), nome: p.label, detalhe: p.sub, x_m: p.x, z_m: p.z, largura_m: p.w, profundidade_m: p.d, altura_m: p.y ?? 0, tom: p.tone ?? 'claro' })),
    pecas: d.items.map((x) => ({ ref: ref.get(x.id), peca: x.t, rotulo: x.label, detalhe: x.sub, x_m: x.x, z_m: x.z, ...(x.p ? { area: ref.get(x.p) } : {}), ...(x.ry ? { giro: x.ry } : {}), ...(x.s && x.s !== 1 ? { escala: x.s } : {}), ...(x.hi ? { destaque: true } : {}), ...(x.qtd != null ? { quantidade: x.qtd } : {}), ...(x.cap != null ? { capacidade: x.cap } : {}), ...(x.min != null ? { repor_abaixo_de: x.min } : {}), ...(x.w != null ? { largura_m: x.w } : {}), ...(x.h != null ? { altura_m: x.h } : {}), ...(x.d != null ? { profundidade_m: x.d } : {}), ...(x.y ? { elevacao_m: x.y } : {}), ...(x.inc ? { inclinacao: x.inc } : {}), ...(x.mat ? { material: x.mat } : {}), ...(x.n ? { quantidade: x.n } : {}), ...(x.solar ? { placas_teto: x.solar } : {}) })),
    ligacoes_cena: d.links.map((l) => ({ de: ref.get(l.a), para: ref.get(l.b), tipo: l.kind ?? 'dados', ...(l.label ? { rotulo: l.label } : {}) })),
    ...(d.legend?.length ? { legenda: d.legend.map((l) => ({ titulo: l.t, detalhe: l.s })) } : {}),
    ...(d.steps?.length ? { etapas: d.steps } : {}),
  };
}
