/**
 * O passeio dos novelos (0.42): para onde cada um vai na tela e por qual caminho. Só regras e contas, sem tela.
 *
 * Ele só anda quando algo aconteceu de verdade. O destino sai de três lugares: o passo gravado (`Passo.alvo`, o que a
 * ferramenta leu, criou, mudou ou ligou), a pergunta aberta para a pessoa e o fim do trabalho. Se não há aonde ir, ele
 * fica em casa: o card em que ele mora no quadro.
 */
import { registrar, type Alvo, type Trabalho } from './novelos.ts';
import { raizDe } from './painelNovelos.ts';
import type { Board } from './types';

/* ---------- O que uma ferramenta tocou ---------- */
/** Quantos elementos um passo guarda: o bastante para achar algum à vista, sem pesar no que fica salvo. */
export const MAX_NOS = 8;
/** Até `max` itens, espalhados do primeiro ao último, na ordem. */
export function espalhar<T>(l: T[], max: number): T[] {
  if (l.length <= max) return l;
  if (max < 2) return l.slice(0, Math.max(0, max));
  return Array.from({ length: max }, (_, i) => l[Math.round((i * (l.length - 1)) / (max - 1))]);
}
const semRepetir = (l: string[]) => [...new Set(l)];

/** Leitura: os elementos que a ferramenta devolveu. */
export function alvoDaLeitura(quadro: string, nos: string[]): Alvo {
  const l = espalhar(semRepetir(nos), MAX_NOS);
  return { quadro, ...(l.length ? { nos: l } : {}), fez: 'leu' };
}
type Quadro = Pick<Board, 'nodes' | 'edges'>;
/** Gravação: compara o antes e o depois. Só apagou, ou não mudou nada: não há aonde ir. */
export function alvoDaGravacao(quadro: string, antes: Quadro, depois: Quadro): Alvo | undefined {
  const r = registrar({}, { [quadro]: antes as Board }, { [quadro]: depois as Board })[quadro];
  if (!r) return undefined;
  const nos = Object.entries(r.nos).filter(([, m]) => m.depois), criou = nos.filter(([, m]) => !m.antes).map(([id]) => id);
  if (criou.length) return { quadro, nos: espalhar(criou, MAX_NOS), fez: 'criou' };
  if (nos.length) return { quadro, nos: espalhar(nos.map(([id]) => id), MAX_NOS), fez: 'mudou' };
  // Ligou: vai de uma ponta à outra. Guarda ligações inteiras, para nunca parar no meio do nada.
  const pontas = espalhar(Object.values(r.setas).filter((m) => m.depois && !m.antes).map((m) => m.depois!), MAX_NOS / 2).flatMap((e) => [e.source, e.target]);
  const l = pontas.filter((id, i) => id !== pontas[i - 1]);
  return l.length ? { quadro, nos: l, fez: 'ligou' } : undefined;
}
/** Uma ferramenta pode gravar mais de uma vez: soma no mesmo quadro; em outro quadro, vale o último. */
export function juntarAlvo(a: Alvo | undefined, b: Alvo | undefined): Alvo | undefined {
  if (!a || !b) return b ?? a;
  if (a.quadro !== b.quadro) return b;
  return { ...a, nos: espalhar(semRepetir([...(a.nos ?? []), ...(b.nos ?? [])]), MAX_NOS) };
}

/* ---------- Quem anda ---------- */
export type Andante = {
  novelo: string; trabalho: string; quadro: string;
  /** O trabalho que a pessoa pediu: é dele que falam os avisos. Numa turma, `trabalho` é só a parte deste novelo. */
  raiz: string;
  /** O último passo que aconteceu em algum lugar. `ate`: quando ele passou a fazer outra coisa, em lugar nenhum (pediu licença, apagou, pesquisou). */
  passo?: { at: number; texto: string; alvo: Alvo; ate?: number };
  /** Precisa da pessoa: quando a pergunta nasceu. */
  pede?: number;
};
/** Trabalho salvo por outra versão, ou estragado, não leva ninguém a lugar nenhum. */
const alvoBom = (a: unknown): a is Alvo => {
  const x = a as Alvo | undefined;
  return !!x && typeof x === 'object' && typeof x.quadro === 'string' && (x.nos === undefined || Array.isArray(x.nos));
};
/**
 * Quem tem trabalho aberto, um corpo por novelo. Quem lidera um mutirão só espera os outros: aparece quando precisa da pessoa.
 * `fora`: quem está andando agora. Eles guardam a vaga, senão cada passo de um mandaria outro para casa no meio do caminho;
 * e quem acabou só libera a dele quando sai da tela.
 */
export function quemAnda(todos: Trabalho[], max = 4, fora: Record<string, unknown> = {}): Andante[] {
  const por = new Map<string, Andante & { em: number }>();
  for (const t of todos) {
    if (t.status !== 'rodando' && t.status !== 'esperando') continue;
    const pede = t.status === 'esperando' && t.pergunta ? t.pergunta.em ?? t.inicio : undefined;
    if (t.mutirao && pede == null) continue;
    let passo: Andante['passo'], ate: number | undefined;
    for (let i = t.passos.length - 1; i >= 0 && !passo; i--) {
      const p = t.passos[i];
      if (alvoBom(p.alvo)) passo = { at: p.at, texto: p.texto, alvo: p.alvo, ...(ate != null ? { ate } : {}) };
      else if (p.tipo !== 'pensou') ate = p.at;
    }
    const novo = { novelo: t.novelo, trabalho: t.id, raiz: raizDe(todos, t.id)?.id ?? t.id, quadro: passo?.alvo.quadro ?? t.espaco, ...(passo ? { passo } : {}), ...(pede != null ? { pede } : {}), em: passo?.at ?? t.inicio };
    const ja = por.get(t.novelo);
    if (!ja || (novo.pede != null && ja.pede == null) || ((novo.pede == null) === (ja.pede == null) && novo.em > ja.em)) por.set(t.novelo, novo);
  }
  const saindo = Object.keys(fora).filter((id) => !por.has(id)).length, vem = (a: Andante) => (a.pede != null ? 2 : 0) + (fora[a.novelo] ? 1 : 0);
  return [...por.values()].sort((a, b) => vem(b) - vem(a) || b.em - a.em).slice(0, Math.max(1, max - saindo)).map(({ em: _em, ...a }) => a);
}

/* ---------- Para onde vai ---------- */
/** Cada parada: dá tempo de rolar até ali, abrir e olhar um pouco. */
export const PARADA = 1700;
/** Depois da última parada: quem leu volta para casa pensar, quem mudou fica mais um pouco ao lado do que fez. */
export const FICA = { leu: 2600, fez: 5200 } as const;
/** Leu muita coisa de uma vez: passa por três delas, não por tudo. */
const MAX_PARADAS = 3;
/** Dois que leram as mesmas coisas começam por lados diferentes, em vez de andar em fila colados. */
const comeca = (id: string, n: number) => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return n ? h % n : 0; };
const gira = <T>(l: T[], k: number) => [...l.slice(k), ...l.slice(0, k)];

export type Destino =
  | { em: 'aviso' | 'casa' | 'pilula' | 'nada' }
  | { em: 'espaco'; id: string }
  /** `vez`: cada encostada é uma. O elemento responde uma vez por encostada. */
  | { em: 'no'; no: string; fez: Alvo['fez']; vez: string };
/** O que a pessoa está vendo agora. */
export type Cena = {
  tela: 'quadro' | 'espacos' | 'novelos' | 'outra'; quadro?: string;
  /** O aviso embaixo da tela é a pergunta deste novelo? */
  aviso: boolean;
  /** O card em que ele mora está à vista? */
  casa: boolean;
  /** O elemento está na parte do quadro que se vê, fora dela, ou não existe mais. */
  ve: (no: string) => 'dentro' | 'fora' | undefined;
  /** Em que elemento ele senta para chegar neste: nele mesmo ou na fase que o guarda, se a rolagem o escondeu. */
  onde?: (no: string) => string;
  espaco: (id: string) => boolean;
};
export function destino(a: Andante, c: Cena, agora: number): Destino {
  if (a.pede != null && c.aviso) return { em: 'aviso' };
  if (c.tela === 'novelos') return { em: 'nada' };
  const perto: Destino = { em: c.casa ? 'casa' : 'pilula' };
  if (a.pede != null) return perto;
  if (c.tela === 'espacos') { const id = a.quadro.split('~')[0]; return c.espaco(id) ? { em: 'espaco', id } : perto; }
  const p = a.passo;
  if (c.tela !== 'quadro' || !p || p.alvo.quadro !== c.quadro) return perto;
  // Já está fazendo outra coisa: não volta a passear pelo que leu ou mudou antes. A encostada que começou aparece inteira.
  if (p.ate != null && agora >= Math.max(p.ate, p.at + PARADA)) return perto;
  // Três cards escondidos na mesma fase são um lugar só.
  const nos = semRepetir((p.alvo.nos ?? []).map(c.onde ?? ((x) => x))), leu = p.alvo.fez === 'leu';
  let dentro = espalhar(nos.filter((id) => c.ve(id) === 'dentro'), p.alvo.fez === 'ligou' ? MAX_NOS : MAX_PARADAS);
  if (leu) dentro = gira(dentro, comeca(a.novelo, dentro.length));
  if (dentro.length) {
    const passou = Math.max(0, agora - p.at), i = Math.min(dentro.length - 1, Math.floor(passou / PARADA));
    if (c.casa && passou > dentro.length * PARADA + (leu ? FICA.leu : FICA.fez)) return { em: 'casa' };
    return { em: 'no', no: dentro[i], fez: p.alvo.fez, vez: `${p.at}:${i}` };
  }
  // Mexe no que está fora da vista: em casa, se der para ver a casa; senão na beira da tela, virado para lá.
  const fora = nos.find((id) => c.ve(id) === 'fora');
  return fora && !c.casa ? { em: 'no', no: fora, fez: p.alvo.fez, vez: `${p.at}:0` } : perto;
}

/* ---------- O caminho ---------- */
export type P = [number, number];
const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Quanto dura a rolagem, em ms. */
export const duracao = (dist: number) => Math.round(entre(360 + dist * 0.55, 380, 950));
/** Quanto do caminho já andou: arranca firme (o mais rápido é a um terço) e pousa macio. */
export const solta = (t: number) => 1 - Math.pow(1 - Math.pow(entre(t, 0, 1), 1.6), 2.6);
/** O meio do arco: por cima quando vai para o lado, pelo lado quando sobe ou desce. O fio nunca vira uma linha dura. */
export function curva(a: P, b: P): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, h = Math.min(150, d * 0.26);
  return [(a[0] + b[0]) / 2 + h * 0.7 * Math.abs(dy / d) * (dx < 0 ? -1 : 1), (a[1] + b[1]) / 2 - h * Math.abs(dx / d)];
}
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const ponto = (a: P, c: P, b: P, t: number): P => mix(mix(a, c, t), mix(c, b, t), t);
/** O pedaço do caminho de `de` até `ate` (0 a 1): é o fio que está no chão. */
export function trecho(a: P, c: P, b: P, de: number, ate: number): [P, P, P] {
  return [ponto(a, c, b, de), mix(mix(a, c, de), mix(c, b, de), ate), ponto(a, c, b, ate)];
}
/** Quantos graus a bola gira no caminho. Um pouco menos que uma roda de verdade, para as voltas da lã não virarem borrão. */
export const voltasDaBola = (dx: number, raio: number, dist = Math.abs(dx)) => (dx < 0 ? -1 : 1) * (Math.max(dist, Math.abs(dx)) / (raio * 1.9)) * (180 / Math.PI);

/* ---------- Onde senta ---------- */
export type Caixa = { x: number; y: number; w: number; h: number };
/** Do meio dele até onde a etiqueta começa, a altura dela (com duas linhas) e quanto ela fica acima dos pés: sentado, e na beira da tela. */
const AFASTA = 33, ALTURA = 62, SOBE = 14;
export const SOBE_NA_BEIRA = 40;
export type Assento = { /** Onde ficam os pés. */ p: P; /** Elemento fora da tela: para que lado ele está, em graus (0 = direita, 90 = baixo). */ fora?: number };
/** Na borda de cima do elemento, à direita, com os pés um pouco para dentro. Quem divide o lugar senta em fila: `i` é a vez dele, da direita para a esquerda, e `n` quantos são. */
export function assento(el: Caixa, area: Caixa, i: number, tam: number, n = i + 1): Assento {
  const x0 = Math.max(el.x, area.x), x1 = Math.min(el.x + el.w, area.x + area.w), y0 = Math.max(el.y, area.y), y1 = Math.min(el.y + el.h, area.y + area.h);
  const dentro = x1 > x0 && y1 > y0, passo = tam * 0.74, fila = (n - 1) * passo;
  // Elemento estreito para a fila: ela fica no meio dele. Na beira da tela, a fila inteira anda para dentro.
  let x = dentro ? (x1 - x0 < Math.max(tam * 1.7, fila + tam + 24) ? (x0 + x1 + fila) / 2 : x1 - 12 - tam / 2) : el.x + el.w / 2;
  x = entre(x, area.x + tam / 2 + 4 + fila, area.x + area.w - tam / 2 - 4) - i * passo;
  // Perto do topo ele desce o bastante para a fala caber inteira abaixo da barra.
  const y = entre(dentro ? el.y + 8 : el.y + el.h / 2, area.y + Math.max(tam * 0.9 + 4, ALTURA + (dentro ? SOBE : SOBE_NA_BEIRA)), area.y + area.h - 8);
  return dentro ? { p: [x, y] } : { p: [x, y], fora: (Math.atan2(el.y + el.h / 2 - (y - tam / 2), el.x + el.w / 2 - x) * 180) / Math.PI };
}

/** O elemento responde só no pedaço que a pessoa vê: o recorte, em px a partir do canto dele. `canto`: o minimapa e o zoom, embaixo à esquerda. */
export function recorte(b: Caixa, area: Caixa, canto?: Caixa, folga = 24): string {
  const x0 = Math.max(-folga, area.x - b.x), y0 = Math.max(-folga, area.y - b.y), x1 = Math.min(b.w + folga, area.x + area.w - b.x), y1 = Math.min(b.h + folga, area.y + area.h - b.y);
  const cx = canto ? Math.min(x1, canto.x + canto.w - b.x) : x0, cy = canto ? Math.max(y0, canto.y - b.y) : y1, tapa = cx > x0 && cy < y1;
  if (!tapa && x0 === -folga && y0 === -folga && x1 === b.w + folga && y1 === b.h + folga) return 'none';
  const l = tapa ? [[x0, y0], [x1, y0], [x1, y1], [cx, y1], [cx, cy], [x0, cy]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return `polygon(${l.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
}

/* ---------- O que fala, e para que lado ---------- */
/** O passo dito em pouco: a lista inteira continua no card. */
export const falaCurta = (s: string, n = 90) => { const t = s.trim(); return t.length <= n ? t : `${t.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, '')}…`; };
/** Largura da etiqueta, em px: a maior, a menor em que uma frase se lê bem e a menor em que cabe um nome. */
export const ETIQUETA = { toda: 230, frase: 140, nome: 60 } as const;
export type Falante = { p: P; tam: number; /** A etiqueta não passa daqui: a parte livre da tela ou, na lista, o card do espaço. */ limite: Caixa; sobe?: number };
export type Fala = { lado: 'd' | 'e'; /** 0: não há lugar, ele fica quieto. */ larg: number };
/** Para que lado cada um fala, e com que largura, sem cobrir o rosto nem a fala de ninguém. */
export function arrumaFalas(l: Falante[]): Fala[] {
  const rostos = l.map(({ p, tam }): Caixa => ({ x: p[0] - tam / 2, y: p[1] - tam * 0.88, w: tam, h: tam })), falas: Caixa[] = [];
  return l.map(({ p, limite, sobe = SOBE }, eu) => {
    const y = p[1] - sobe - ALTURA, perto = [...rostos.filter((_, i) => i !== eu), ...falas].filter((o) => o.y < y + ALTURA && o.y + o.h > y);
    const cabe = (dir: boolean) => {
      const x = p[0] + (dir ? AFASTA : -AFASTA);
      let v = dir ? limite.x + limite.w - x : x - limite.x;
      for (const o of perto) if (dir ? o.x + o.w > x : o.x < x) v = Math.min(v, dir ? o.x - x : x - o.x - o.w);
      // De 8 em 8: a frase não fica se arrumando de novo a cada pixel que o vizinho anda.
      return v >= ETIQUETA.toda ? ETIQUETA.toda : v >= ETIQUETA.nome ? Math.floor(v / 8) * 8 : 0;
    };
    const d = cabe(true), e = cabe(false), larg = Math.max(d, e), lado = d >= e ? 'd' : 'e';
    if (larg) falas.push({ x: lado === 'd' ? p[0] + AFASTA : p[0] - AFASTA - larg, y, w: larg, h: ALTURA });
    return { lado, larg };
  });
}
