/**
 * Catálogo de cultivos para hortas, canteiros, vasos e estufas.
 * Reúne o que as referências ensinam: ciclo até a colheita, rebrota depois do corte, caixa mínima
 * por planta, espaçamento, vaso em litros, treliça indicada, sol e uma dica prática.
 * Os valores são médias de referência para clima ameno; o usuário pode ajustar no canteiro.
 */

export type CropGroup = 'folhas' | 'ervas' | 'raizes' | 'bulbos' | 'frutos' | 'trepadeiras' | 'flores';
/** Família de desenho (2D e 3D): como a planta é montada. */
export type CropForm = 'roseta' | 'cabeca' | 'tufo' | 'fios' | 'raiz' | 'arbusto' | 'tomate' | 'trepadeira' | 'rasteira' | 'morango' | 'micro' | 'flor' | 'folhagem';
export type Trellis = 'fio' | 'arco' | 'inclinada' | 'florida';

export type CropInfo = {
  nome: string;
  grupo: CropGroup;
  forma: CropForm;
  /** Dias do plantio (muda ou semente) até a primeira colheita: [mínimo, máximo]. */
  ciclo: [number, number];
  /** Dias para rebrotar depois de um corte (verduras de colheita contínua). */
  rebrota?: [number, number];
  /** Espaçamento entre plantas na fileira (cm). */
  esp: number;
  /** Caixa mínima por planta (cm, largura × profundidade). */
  caixa: [number, number];
  /** Vaso mínimo (litros). */
  vaso: number;
  /** Treliças que servem para a planta. */
  trelica?: Trellis[];
  sol: 'pleno' | 'meia-sombra';
  /** Cor principal (fruto, raiz ou flor) e tom da folha (matiz HSL 0–1). */
  cor: string;
  folha?: number;
  /** Altura adulta aproximada (m). */
  alt: number;
  /** Rendimento típico por planta, para estimar a colheita. */
  rende?: { q: number; un: 'cabeça' | 'kg' | 'maço' | 'un' | 'L' };
  dica: string;
};

export const TRELLIS_LABEL: Record<Trellis, string> = {
  fio: 'Treliça de fios', arco: 'Arco de tela (painel)', inclinada: 'Treliça inclinada', florida: 'trama entre estacas',
};
export const TRELLIS_TIP: Record<Trellis, string> = {
  fio: 'Fios verticais presos numa travessa: ervilha, vagem, capuchinha e pepino sobem sozinhos.',
  arco: 'Painel de tela curvado em arco: os frutos pesados (abóbora, melão, cabaça) ficam pendurados e fora do chão.',
  inclinada: 'Grade apoiada em ângulo: pepino e melões pequenos pendem por baixo, e a sombra serve para folhas.',
  florida: 'Estacas a cada 1,2 m com barbante trançado entre elas, subindo a cada 20 cm: segura fileiras de tomate.',
};

export const GROUP_LABEL: Record<CropGroup, string> = {
  folhas: 'Folhas', ervas: 'Ervas e temperos', raizes: 'Raízes', bulbos: 'Bulbos', frutos: 'Frutos', trepadeiras: 'Trepadeiras', flores: 'Flores companheiras',
};

const C = (c: CropInfo) => c;

export const CROP_INFO = {
  alface: C({ nome: 'Alface', grupo: 'folhas', forma: 'roseta', ciclo: [30, 70], rebrota: [10, 14], esp: 25, caixa: [25, 20], vaso: 5, sol: 'meia-sombra', cor: '#8BC34A', folha: 0.25, alt: 0.25, rende: { q: 1, un: 'cabeça' }, dica: 'Colha as folhas de fora e deixe o miolo: rebrota em cerca de 10 dias.' }),
  rucula: C({ nome: 'Rúcula', grupo: 'folhas', forma: 'roseta', ciclo: [25, 50], rebrota: [7, 10], esp: 15, caixa: [25, 15], vaso: 5, sol: 'meia-sombra', cor: '#4E8B2E', folha: 0.28, alt: 0.25, rende: { q: 0.25, un: 'maço' }, dica: 'Corte acima de 5 cm do solo: folhas novas em uma semana.' }),
  espinafre: C({ nome: 'Espinafre', grupo: 'folhas', forma: 'roseta', ciclo: [40, 60], rebrota: [12, 15], esp: 15, caixa: [25, 20], vaso: 5, sol: 'meia-sombra', cor: '#2E6B2A', folha: 0.3, alt: 0.25, rende: { q: 0.5, un: 'maço' }, dica: 'Gosta de tempo fresco; no calor forte ele floresce e amarga.' }),
  acelga: C({ nome: 'Acelga', grupo: 'folhas', forma: 'roseta', ciclo: [60, 70], rebrota: [14, 14], esp: 30, caixa: [30, 20], vaso: 10, sol: 'pleno', cor: '#C2185B', folha: 0.3, alt: 0.45, rende: { q: 1, un: 'maço' }, dica: 'Os talos coloridos rebrotam em duas semanas se você cortar só as folhas de fora.' }),
  couve: C({ nome: 'Couve', grupo: 'folhas', forma: 'roseta', ciclo: [55, 75], rebrota: [14, 21], esp: 40, caixa: [40, 30], vaso: 10, sol: 'pleno', cor: '#2F5E3A', folha: 0.33, alt: 0.6, rende: { q: 3, un: 'maço' }, dica: 'Colha as folhas de baixo para cima; a planta produz por meses.' }),
  mostarda: C({ nome: 'Mostarda', grupo: 'folhas', forma: 'roseta', ciclo: [30, 45], rebrota: [10, 10], esp: 25, caixa: [25, 20], vaso: 5, sol: 'pleno', cor: '#7CB342', folha: 0.24, alt: 0.35, rende: { q: 1, un: 'maço' }, dica: 'Pronta em cerca de 10 dias após cada corte.' }),
  agriao: C({ nome: 'Agrião', grupo: 'folhas', forma: 'tufo', ciclo: [40, 60], rebrota: [7, 7], esp: 10, caixa: [20, 15], vaso: 5, sol: 'meia-sombra', cor: '#3E7D32', folha: 0.3, alt: 0.2, rende: { q: 0.5, un: 'maço' }, dica: 'Precisa de solo sempre úmido; rebrota em 7 dias.' }),
  repolho: C({ nome: 'Repolho', grupo: 'folhas', forma: 'cabeca', ciclo: [80, 110], esp: 45, caixa: [45, 45], vaso: 15, sol: 'pleno', cor: '#A5C882', folha: 0.26, alt: 0.35, rende: { q: 1, un: 'cabeça' }, dica: 'Colha quando a cabeça estiver firme ao apertar.' }),
  brocolis: C({ nome: 'Brócolis', grupo: 'folhas', forma: 'cabeca', ciclo: [70, 100], esp: 45, caixa: [45, 45], vaso: 15, sol: 'pleno', cor: '#2E5E2A', folha: 0.32, alt: 0.6, rende: { q: 1, un: 'cabeça' }, dica: 'Depois da cabeça central, nascem brotos laterais menores.' }),
  couveflor: C({ nome: 'Couve-flor', grupo: 'folhas', forma: 'cabeca', ciclo: [80, 110], esp: 50, caixa: [50, 50], vaso: 15, sol: 'pleno', cor: '#F2EFE4', folha: 0.3, alt: 0.55, rende: { q: 1, un: 'cabeça' }, dica: 'Amarre as folhas por cima da cabeça para ela ficar branca.' }),
  aipo: C({ nome: 'Aipo (salsão)', grupo: 'folhas', forma: 'tufo', ciclo: [85, 120], esp: 25, caixa: [25, 25], vaso: 10, sol: 'pleno', cor: '#9CCC65', folha: 0.25, alt: 0.5, rende: { q: 1, un: 'maço' }, dica: 'Rega constante deixa os talos macios.' }),
  microverdes: C({ nome: 'Microverdes', grupo: 'folhas', forma: 'micro', ciclo: [7, 14], esp: 1, caixa: [30, 20], vaso: 1, sol: 'meia-sombra', cor: '#9CCC65', folha: 0.26, alt: 0.08, rende: { q: 1, un: 'maço' }, dica: 'Corte rente ao substrato com tesoura; ótimo para começar.' }),

  coentro: C({ nome: 'Coentro', grupo: 'ervas', forma: 'tufo', ciclo: [40, 70], rebrota: [7, 10], esp: 10, caixa: [25, 15], vaso: 5, sol: 'pleno', cor: '#4CAF50', folha: 0.3, alt: 0.3, rende: { q: 1, un: 'maço' }, dica: 'Corte acima de 5 cm do solo; semeie de novo a cada 3 semanas.' }),
  cebolinha: C({ nome: 'Cebolinha', grupo: 'ervas', forma: 'fios', ciclo: [45, 70], rebrota: [10, 10], esp: 10, caixa: [25, 20], vaso: 5, sol: 'pleno', cor: '#B39DDB', folha: 0.3, alt: 0.35, rende: { q: 1, un: 'maço' }, dica: 'Corte sempre: quanto mais corta, mais brota.' }),
  salsa: C({ nome: 'Salsa', grupo: 'ervas', forma: 'tufo', ciclo: [60, 90], rebrota: [10, 14], esp: 15, caixa: [25, 20], vaso: 5, sol: 'meia-sombra', cor: '#388E3C', folha: 0.31, alt: 0.3, rende: { q: 1, un: 'maço' }, dica: 'Colha os talos de fora, rente à base.' }),
  manjericao: C({ nome: 'Manjericão', grupo: 'ervas', forma: 'tufo', ciclo: [50, 60], esp: 25, caixa: [25, 25], vaso: 5, sol: 'pleno', cor: '#43A047', folha: 0.3, alt: 0.45, rende: { q: 2, un: 'maço' }, dica: 'Belisque as pontas para a planta ficar cheia; plante ao lado do tomate.' }),
  hortela: C({ nome: 'Hortelã', grupo: 'ervas', forma: 'tufo', ciclo: [80, 110], rebrota: [10, 12], esp: 30, caixa: [25, 20], vaso: 5, sol: 'meia-sombra', cor: '#66BB6A', folha: 0.32, alt: 0.35, rende: { q: 2, un: 'maço' }, dica: 'Se espalha muito: plante em vaso ou caixa separada.' }),
  oregano: C({ nome: 'Orégano', grupo: 'ervas', forma: 'tufo', ciclo: [50, 60], esp: 25, caixa: [25, 20], vaso: 5, sol: 'pleno', cor: '#558B2F', folha: 0.27, alt: 0.3, rende: { q: 1, un: 'maço' }, dica: 'Sol forte e pouca água deixam o aroma mais intenso.' }),

  alho: C({ nome: 'Alho', grupo: 'bulbos', forma: 'fios', ciclo: [150, 180], esp: 10, caixa: [25, 15], vaso: 15, sol: 'pleno', cor: '#EDE7DA', folha: 0.22, alt: 0.45, rende: { q: 0.05, un: 'kg' }, dica: 'Colha quando metade das folhas secar.' }),
  alhoporo: C({ nome: 'Alho-poró', grupo: 'bulbos', forma: 'fios', ciclo: [90, 130], rebrota: [14, 14], esp: 15, caixa: [25, 20], vaso: 10, sol: 'pleno', cor: '#DCE8C8', folha: 0.24, alt: 0.6, rende: { q: 1, un: 'un' }, dica: 'Corte acima da raiz e ele rebrota em duas semanas.' }),
  cebola: C({ nome: 'Cebola', grupo: 'bulbos', forma: 'fios', ciclo: [100, 120], esp: 12, caixa: [30, 20], vaso: 10, sol: 'pleno', cor: '#C98A4B', folha: 0.24, alt: 0.45, rende: { q: 0.15, un: 'kg' }, dica: 'Quando as folhas tombarem, pare de regar e colha em uma semana.' }),

  cenoura: C({ nome: 'Cenoura', grupo: 'raizes', forma: 'raiz', ciclo: [80, 100], esp: 6, caixa: [30, 20], vaso: 10, sol: 'pleno', cor: '#F57C00', folha: 0.3, alt: 0.3, rende: { q: 0.08, un: 'kg' }, dica: 'Solo fofo e sem pedras: a raiz cresce reta.' }),
  beterraba: C({ nome: 'Beterraba', grupo: 'raizes', forma: 'raiz', ciclo: [50, 70], esp: 10, caixa: [25, 20], vaso: 15, sol: 'pleno', cor: '#8E1B3F', folha: 0.3, alt: 0.3, rende: { q: 0.15, un: 'kg' }, dica: 'As folhas novas também vão para a salada.' }),
  rabanete: C({ nome: 'Rabanete', grupo: 'raizes', forma: 'raiz', ciclo: [23, 35], esp: 5, caixa: [25, 15], vaso: 10, sol: 'pleno', cor: '#D81B60', folha: 0.27, alt: 0.15, rende: { q: 0.03, un: 'kg' }, dica: 'O mais rápido da horta: solo sempre úmido deixa a raiz crocante.' }),
  batata: C({ nome: 'Batata', grupo: 'raizes', forma: 'arbusto', ciclo: [90, 120], esp: 30, caixa: [40, 40], vaso: 20, sol: 'pleno', cor: '#D7B377', folha: 0.28, alt: 0.6, rende: { q: 1, un: 'kg' }, dica: 'Cubra o pé com terra conforme cresce: mais batatas.' }),

  tomate: C({ nome: 'Tomate', grupo: 'frutos', forma: 'tomate', ciclo: [90, 120], esp: 50, caixa: [50, 50], vaso: 20, trelica: ['florida', 'inclinada', 'fio'], sol: 'pleno', cor: '#D32F2F', folha: 0.27, alt: 1.6, rende: { q: 4, un: 'kg' }, dica: 'Tutore cedo e tire os brotos laterais (ladrões).' }),
  tomatecereja: C({ nome: 'Tomate-cereja', grupo: 'frutos', forma: 'tomate', ciclo: [65, 75], esp: 45, caixa: [45, 45], vaso: 20, trelica: ['florida', 'inclinada'], sol: 'pleno', cor: '#E53935', folha: 0.27, alt: 1.5, rende: { q: 3, un: 'kg' }, dica: 'Precisa de muito sol e apoio para produzir bem.' }),
  pimenta: C({ nome: 'Pimenta', grupo: 'frutos', forma: 'arbusto', ciclo: [80, 100], esp: 40, caixa: [40, 40], vaso: 15, sol: 'pleno', cor: '#C62828', folha: 0.3, alt: 0.6, rende: { q: 0.5, un: 'kg' }, dica: 'Calor e sol desenvolvem o sabor; colha sempre para estimular.' }),
  pimentao: C({ nome: 'Pimentão', grupo: 'frutos', forma: 'arbusto', ciclo: [90, 120], esp: 45, caixa: [45, 45], vaso: 15, sol: 'pleno', cor: '#E53935', folha: 0.3, alt: 0.7, rende: { q: 1.5, un: 'kg' }, dica: 'Em vaso grande produz bem; estaqueie quando carregar.' }),
  berinjela: C({ nome: 'Berinjela', grupo: 'frutos', forma: 'arbusto', ciclo: [100, 120], esp: 50, caixa: [50, 50], vaso: 20, sol: 'pleno', cor: '#4A148C', folha: 0.28, alt: 0.8, rende: { q: 2, un: 'kg' }, dica: 'Colha com a casca brilhante; opaca já passou do ponto.' }),
  quiabo: C({ nome: 'Quiabo', grupo: 'frutos', forma: 'arbusto', ciclo: [50, 60], esp: 40, caixa: [25, 20], vaso: 15, sol: 'pleno', cor: '#7CB342', folha: 0.27, alt: 1.2, rende: { q: 1, un: 'kg' }, dica: 'Colha a cada 2 dias, com até 10 cm.' }),
  morango: C({ nome: 'Morango', grupo: 'frutos', forma: 'morango', ciclo: [70, 90], esp: 30, caixa: [30, 20], vaso: 5, sol: 'pleno', cor: '#C8202E', folha: 0.3, alt: 0.2, rende: { q: 0.3, un: 'L' }, dica: 'Calhas suspensas e vasos deixam os frutos limpos e longe das lesmas.' }),

  pepino: C({ nome: 'Pepino', grupo: 'trepadeiras', forma: 'trepadeira', ciclo: [50, 70], esp: 40, caixa: [40, 30], vaso: 20, trelica: ['fio', 'inclinada', 'arco'], sol: 'pleno', cor: '#3E7D32', folha: 0.29, alt: 1.8, rende: { q: 10, un: 'un' }, dica: 'Conduza na treliça: os frutos ficam retos e limpos.' }),
  vagem: C({ nome: 'Feijão-vagem', grupo: 'trepadeiras', forma: 'trepadeira', ciclo: [55, 70], esp: 15, caixa: [25, 15], vaso: 10, trelica: ['fio'], sol: 'pleno', cor: '#558B2F', folha: 0.28, alt: 2, rende: { q: 0.4, un: 'kg' }, dica: 'Sobe sozinho em fios ou bambu; colha as vagens novas.' }),
  ervilha: C({ nome: 'Ervilha', grupo: 'trepadeiras', forma: 'trepadeira', ciclo: [60, 70], esp: 8, caixa: [20, 15], vaso: 10, trelica: ['fio'], sol: 'pleno', cor: '#8BC34A', folha: 0.27, alt: 1.5, rende: { q: 0.2, un: 'kg' }, dica: 'Prefere frio; uma rede ou fios bastam de apoio.' }),
  abobrinha: C({ nome: 'Abobrinha', grupo: 'trepadeiras', forma: 'rasteira', ciclo: [45, 60], esp: 80, caixa: [80, 80], vaso: 20, sol: 'pleno', cor: '#558B2F', folha: 0.27, alt: 0.6, rende: { q: 8, un: 'un' }, dica: 'Colha pequena e com frequência; ela cresce rápido.' }),
  abobora: C({ nome: 'Abóbora', grupo: 'trepadeiras', forma: 'trepadeira', ciclo: [90, 120], esp: 100, caixa: [100, 100], vaso: 40, trelica: ['arco'], sol: 'pleno', cor: '#F39C12', folha: 0.26, alt: 2, rende: { q: 3, un: 'un' }, dica: 'No arco, apoie os frutos maiores com uma rede.' }),
  melao: C({ nome: 'Melão', grupo: 'trepadeiras', forma: 'trepadeira', ciclo: [80, 100], esp: 80, caixa: [80, 80], vaso: 30, trelica: ['arco', 'inclinada'], sol: 'pleno', cor: '#E8E2B8', folha: 0.26, alt: 1.8, rende: { q: 3, un: 'un' }, dica: 'Na treliça, use redinhas para segurar os frutos.' }),
  melancia: C({ nome: 'Melancia', grupo: 'trepadeiras', forma: 'rasteira', ciclo: [80, 100], esp: 100, caixa: [100, 100], vaso: 40, sol: 'pleno', cor: '#2E7D32', folha: 0.28, alt: 0.4, rende: { q: 2, un: 'un' }, dica: 'Pronta quando a gavinha perto do fruto seca.' }),
  cabaca: C({ nome: 'Cabaça', grupo: 'trepadeiras', forma: 'trepadeira', ciclo: [100, 130], esp: 100, caixa: [100, 100], vaso: 40, trelica: ['arco'], sol: 'pleno', cor: '#C5D86D', folha: 0.27, alt: 2.2, rende: { q: 4, un: 'un' }, dica: 'Fica linda pendurada no arco de tela.' }),
  bucha: C({ nome: 'Bucha', grupo: 'trepadeiras', forma: 'trepadeira', ciclo: [120, 150], esp: 100, caixa: [80, 80], vaso: 40, trelica: ['arco'], sol: 'pleno', cor: '#7CB342', folha: 0.28, alt: 2.5, rende: { q: 6, un: 'un' }, dica: 'Deixe secar no pé para virar esponja.' }),

  capuchinha: C({ nome: 'Capuchinha', grupo: 'flores', forma: 'flor', ciclo: [50, 60], esp: 30, caixa: [25, 25], vaso: 5, trelica: ['fio'], sol: 'pleno', cor: '#FF7043', folha: 0.3, alt: 0.4, dica: 'Flor comestível que atrai pulgões para longe das hortaliças.' }),
  tagetes: C({ nome: 'Tagetes (cravo-de-defunto)', grupo: 'flores', forma: 'flor', ciclo: [50, 70], esp: 25, caixa: [25, 20], vaso: 5, sol: 'pleno', cor: '#FB8C00', folha: 0.3, alt: 0.35, dica: 'Plante na borda do canteiro: espanta pragas do tomate.' }),
} satisfies Record<string, CropInfo>;

export type CropKey = keyof typeof CROP_INFO;
export const CROP_KEYS = Object.keys(CROP_INFO) as CropKey[];
export const cropInfo = (k: string): CropInfo | undefined => (CROP_INFO as Record<string, CropInfo>)[k];
export const isCropKey = (k: unknown): k is CropKey => typeof k === 'string' && k in CROP_INFO;

/** Nome sem acento e em minúsculas, para achar a cultura pelo que a pessoa ou a IA escreveu. */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const ALIAS: Record<string, CropKey> = {
  lettuce: 'alface', arugula: 'rucula', spinach: 'espinafre', chard: 'acelga', kale: 'couve', mustard: 'mostarda', watercress: 'agriao',
  cabbage: 'repolho', broccoli: 'brocolis', cauliflower: 'couveflor', celery: 'aipo', salsao: 'aipo', microgreens: 'microverdes',
  cilantro: 'coentro', chives: 'cebolinha', parsley: 'salsa', salsinha: 'salsa', basil: 'manjericao', mint: 'hortela', oregano: 'oregano',
  garlic: 'alho', leek: 'alhoporo', onion: 'cebola', carrot: 'cenoura', beet: 'beterraba', beetroot: 'beterraba', radish: 'rabanete', potato: 'batata', potatoes: 'batata',
  tomato: 'tomate', cherry: 'tomatecereja', tomatinho: 'tomatecereja', chili: 'pimenta', pepper: 'pimentao', eggplant: 'berinjela', okra: 'quiabo', strawberry: 'morango',
  cucumber: 'pepino', bean: 'vagem', beans: 'vagem', feijao: 'vagem', peas: 'ervilha', zucchini: 'abobrinha', squash: 'abobora', melon: 'melao', watermelon: 'melancia',
  gourd: 'cabaca', loofah: 'bucha', nasturtium: 'capuchinha', marigold: 'tagetes', cravodedefunto: 'tagetes',
};
export function findCrop(s: unknown): CropKey | undefined {
  if (typeof s !== 'string' || !s.trim()) return undefined;
  if (isCropKey(s)) return s;
  const f = fold(s);
  for (const k of CROP_KEYS) if (fold(k) === f || fold(CROP_INFO[k].nome) === f) return k;
  if (ALIAS[f]) return ALIAS[f];
  for (const k of CROP_KEYS) if (fold(CROP_INFO[k].nome).startsWith(f) || f.startsWith(fold(CROP_INFO[k].nome))) return k;
  return undefined;
}

/** Quantas plantas cabem num canteiro (m) com o espaçamento da cultura (fileiras e plantas por fileira). */
export function plantsIn(k: CropKey, w: number, d: number): { rows: number; per: number; total: number } {
  const e = CROP_INFO[k].esp / 100;
  const rows = Math.max(1, Math.floor(w / e));
  const per = Math.max(1, Math.floor(d / e));
  // Folhas miúdas (microverdes) são semeadas a lanço: conta bandejas de 30 × 20 cm.
  if (CROP_INFO[k].forma === 'micro') { const t = Math.max(1, Math.floor((w * d) / 0.06)); return { rows: 1, per: t, total: t }; }
  return { rows, per, total: rows * per };
}

/** Datas: colheita prevista a partir do plantio (ISO yyyy-mm-dd). */
export function harvestWindow(k: CropKey, planted?: string): { from?: Date; to?: Date; progress: number; stage: 'muda' | 'crescendo' | 'pronto' | 'sem data' } {
  if (!planted) return { progress: 0, stage: 'sem data' };
  const p = new Date(planted + 'T12:00:00');
  if (Number.isNaN(+p)) return { progress: 0, stage: 'sem data' };
  const [a, b] = CROP_INFO[k].ciclo;
  const from = new Date(+p + a * 864e5), to = new Date(+p + b * 864e5);
  const days = (Date.now() - +p) / 864e5;
  const progress = Math.max(0, Math.min(1, days / a));
  return { from, to, progress, stage: progress >= 1 ? 'pronto' : progress >= 0.3 ? 'crescendo' : 'muda' };
}

/** Rendimento estimado de um canteiro (texto curto: "≈ 12 cabeças"). */
export function yieldText(k: CropKey, plants: number): string {
  const r = CROP_INFO[k].rende;
  if (!r || !plants) return '';
  const q = r.q * plants;
  if (r.un === 'kg' && q < 1) return `≈ ${Math.max(10, Math.round((q * 1000) / 10) * 10)} g`;
  const n = q >= 10 ? Math.round(q) : Math.max(0.1, Math.round(q * 10) / 10);
  const un = r.un === 'cabeça' ? (n === 1 ? 'cabeça' : 'cabeças') : r.un === 'maço' ? (n === 1 ? 'maço' : 'maços') : r.un === 'un' ? (n === 1 ? 'fruto' : 'frutos') : r.un === 'L' ? 'litros' : 'kg';
  return `≈ ${String(n).replace('.', ',')} ${un}`;
}

export const fmtDate = (d?: Date) => (d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : '');
