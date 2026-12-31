/**
 * Jornada (0.48), o desenho pronto: `desenhar(d)` devolve medidas, caixas, fios e textos já quebrados em linhas, com a posição
 * de cada uma. Tela, PDF, PowerPoint e imagem só copiam: ninguém mais mede nem quebra texto. A cor vem pelo papel dela
 * ('azul.fraco', 'tinta'); PALETA_CLARA e PALETA_ESCURA dizem o tom. Puro: o mesmo dado dá sempre o mesmo desenho.
 */
import { arrumar } from './jornadaArruma.ts';
import { PISTA, PISTA_Y, tracar, type FaixaY } from './jornadaFios.ts';
import { largura, quebrar, type Peso } from './jornadaLetra.ts';
import { CERTO_PADRAO, corDoPapel, LIGA_NOME, type CorJornada, type JornadaData, type TipoLiga } from './jornada.ts';

/* ---------- cores ---------- */
type Tom = 'forte' | 'fase' | 'fraco' | 'borda';
export type CorRef = `${CorJornada}.${Tom}` | 'folha' | 'cartao' | 'tinta' | 'suave' | 'claro' | 'fio' | 'erro' | 'erro.fraco' | 'erro.borda' | 'certo' | 'certo.fraco';
export type Paleta = Record<CorRef, string>;
const tons = (t: Record<CorJornada, [string, string, string, string]>) => Object.fromEntries(Object.entries(t).flatMap(([c, [forte, fase, fraco, borda]]) => [[`${c}.forte`, forte], [`${c}.fase`, fase], [`${c}.fraco`, fraco], [`${c}.borda`, borda]])) as Record<`${CorJornada}.${Tom}`, string>;
export const PALETA_CLARA: Paleta = {
  ...tons({
    azul: ['#1546E8', '#0B3BAF', '#EDF2FF', '#2F62E6'], laranja: ['#B45A00', '#8A4500', '#FFF2E2', '#CC7A14'], verde: ['#1B7F46', '#125E33', '#E8F6EC', '#2E9A5B'], petroleo: ['#0B7285', '#075566', '#E6F8FC', '#1A8295'],
    roxo: ['#6B3FB5', '#4F2A91', '#F3EEFC', '#7A4FC4'], rosa: ['#B8256E', '#8E1852', '#FDEDF5', '#CC4585'], ambar: ['#8A6500', '#694C00', '#FCF5DA', '#A98114'], cinza: ['#4B5568', '#333C4D', '#F1F3F7', '#7A8598'],
  }),
  folha: '#FFFFFF', cartao: '#FFFFFF', tinta: '#1A2233', suave: '#5F6B80', claro: '#FFFFFF', fio: '#33415C', erro: '#B3261E', 'erro.fraco': '#FDECEC', 'erro.borda': '#D03B3B', certo: '#33415C', 'certo.fraco': '#F3F5F9',
};
export const PALETA_ESCURA: Paleta = {
  ...tons({
    azul: ['#2A55DB', '#1E46B8', '#182138', '#5B84F0'], laranja: ['#A85400', '#8A4500', '#2B2118', '#D98A34'], verde: ['#1B7843', '#145F34', '#17261D', '#43AE70'], petroleo: ['#0B6C7E', '#075566', '#14262B', '#2FA0B5'],
    roxo: ['#6B45AD', '#54328F', '#221C31', '#9A75DB'], rosa: ['#AD2A6B', '#8E1852', '#2D1A25', '#DB6BA1'], ambar: ['#806000', '#694C00', '#28230F', '#C49C32'], cinza: ['#4E586B', '#3B4556', '#1F2329', '#8A94A6'],
  }),
  folha: '#14161B', cartao: '#1D2027', tinta: '#EEF1F6', suave: '#A5AEBD', claro: '#FFFFFF', fio: '#B4BED0', erro: '#FF9C94', 'erro.fraco': '#3A1E20', 'erro.borda': '#E0605C', certo: '#3D4A64', 'certo.fraco': '#1F232B',
};

/* ---------- o que sai ---------- */
export type Linha = { t: string; /** x de âncora, conforme `alinha`, e y da linha de base. */ x: number; y: number; /** Largura medida. */ w: number };
export type Texto = { /** Id da caixa a que pertence; vazio no título e na legenda. */ de: string; campo: 'titulo' | 'sub' | 'fase' | 'papel' | 'papelSub' | 'nome' | 't' | 'passoSub' | 'certoNome' | 'certo' | 'rotulo' | 'legenda'; linhas: Linha[]; tam: number; /** Altura de linha. */ alt: number; peso: Peso; alinha: 'start' | 'middle'; cor: CorRef };
export type Caixa = {
  /** `tipo:id` do dado de origem; único no desenho. */ id: string; tipo: 'fase' | 'raia' | 'papel' | 'passo' | 'certoNome' | 'certo' | 'rotulo'; /** Id no dado (fase, papel, passo ou ligação). */ de: string;
  x: number; y: number; w: number; h: number; /** Raio do canto. */ r: number; fundo: CorRef; borda?: CorRef; esp?: number;
  /** Só na fase: a seta cheia, em pontos. */ pontos?: [number, number][];
};
export type Fio = { id: string; de: string; para: string; tipo: TipoLiga; /** Dobras em ângulo reto; o último ponto encosta no cartão de chegada. */ pontos: [number, number][]; /** Ponta da seta, triângulo cheio. */ seta: [number, number][]; cor: CorRef; esp: number; tracejado?: [number, number] };
export type Traco = { x1: number; y1: number; x2: number; y2: number; tipo: TipoLiga; cor: CorRef; esp: number; tracejado?: [number, number] };
export type Desenho = {
  w: number; h: number; /** Ordem de pintura: caixas (menos 'rotulo'), fios, caixas 'rotulo', textos. */ caixas: Caixa[]; fios: Fio[]; textos: Texto[]; legenda: Traco[];
  /** Onde cada coluna e linha caiu, para arrastar: ver `celulaEm`. */ colunas: { fase: string; col: number; x: number; w: number }[]; linhas: { papel: string; lin: number; y: number; h: number }[];
  /** Em que coluna e linha ficou cada passo. */ lugares: Record<string, { fase: string; papel: string; col: number; lin: number }>;
};

/* ---------- medidas ---------- */
export const CARTAO = 188;
const MARGEM = 16, PAPEL = 144, CORREDOR = 46, BORDA_LADO = 26, CIMA = 24, MEIO = 40, ENTRE_RAIAS = 8, BICO = 14, ROTULO_H = 18;
const LETRA = { titulo: [26, 32, 700], sub: [14, 19, 400], fase: [14, 18, 700], papel: [15, 19, 700], papelSub: [11.5, 15, 400], nome: [13, 17, 700], t: [13, 17, 400], passoSub: [11, 14, 400], certoNome: [14, 18, 700], certo: [12, 16, 400], rotulo: [11, 14, 400], legenda: [12.5, 16, 400] } as const satisfies Record<Texto['campo'], [number, number, Peso]>;
const TRACO: [number, number] = [6, 4];
const n1 = (v: number) => Math.round(v * 100) / 100;

type Bloco = { campo: Texto['campo']; linhas: string[]; cor: CorRef; peso?: Peso };
const altura = (b: Bloco[]) => b.reduce((s, x) => s + x.linhas.length * LETRA[x.campo][1], 0);
/** Empilha blocos de texto a partir de `y`; `x` é o meio ou o começo. */
function empilhar(de: string, blocos: Bloco[], x: number, y: number, alinha: Texto['alinha'] = 'middle'): Texto[] {
  return blocos.filter((b) => b.linhas.length).map((b) => {
    const [tam, alt, pesoP] = LETRA[b.campo], peso = b.peso ?? pesoP;
    // a base fica onde o Inter centra a letra na altura da linha
    const linhas = b.linhas.map((t, i): Linha => ({ t, x: n1(x), y: n1(y + i * alt + alt / 2 + tam * 0.364), w: n1(largura(t, tam, peso)) })); y += b.linhas.length * alt;
    return { de, campo: b.campo, linhas, tam, alt, peso, alinha, cor: b.cor };
  });
}
const quebra = (campo: Texto['campo'], s: string | undefined, w: number, peso?: Peso) => (s ? quebrar(s, w, LETRA[campo][0], peso ?? LETRA[campo][2]) : []);

export function desenhar(d: JornadaData): Desenho {
  const iP = new Map(d.passos.map((p, i) => [p.id, i])), iR = new Map(d.papeis.map((p, i) => [p.id, i]));
  const corR = d.papeis.map((p, i) => corDoPapel(p, i)), corF = d.cor ?? 'azul';
  const pontas = d.ligas.map((l) => ({ u: iP.get(l.de)!, v: iP.get(l.para)!, tipo: l.tipo === 'erro' ? 2 : l.tipo === 'alternativo' ? 1 : 0 }));
  const { a, m } = arrumar(d).map((a) => ({ a, m: tracar(a, pontas, CARTAO) })).reduce((x, y) => (y.a.total + y.m.custo * 0.1 < x.a.total + x.m.custo * 0.1 - 0.001 ? y : x));
  const nc = a.colunas.length, nx = m.nx, F = m.faixasY, ny = F.length;

  /* cartões: o texto manda na altura */
  const cart = d.passos.map((p) => {
    const fim = p.tipo === 'fim', w = CARTAO - (fim ? 40 : 18), corT: CorRef = fim ? 'claro' : 'tinta';
    const blocos: Bloco[] = [{ campo: 'nome', linhas: quebra('nome', p.nome, w), cor: corT }, { campo: 't', linhas: quebra('t', p.t, w, fim ? 700 : 400), cor: corT, peso: fim ? 700 : 400 }, { campo: 'passoSub', linhas: quebra('passoSub', p.sub, w), cor: fim ? 'claro' : 'suave' }];
    return { fim, blocos, h: Math.max(fim ? 64 : 58, altura(blocos) + (fim ? 26 : 20)) };
  });
  // quem recebe ou solta muitos fios pelo lado cresce para caber todos
  const tr = m.rotas.map((r) => r.trechos);
  tr.forEach((t, i) => { const l = d.ligas[i], u = iP.get(l.de)!, v = iP.get(l.para)!, z = t[t.length - 1]; if (!t[0].v) cart[u].h = Math.max(cart[u].h, Math.abs(t[0].desvio) * 2 + 28); if (!z.v) cart[v].h = Math.max(cart[v].h, Math.abs(z.desvio) * 2 + 28); });

  /* rótulos das raias e das linhas */
  const papelB = d.papeis.map((p): Bloco[] => [{ campo: 'papel', linhas: quebra('papel', p.t, PAPEL - 20), cor: 'claro' }, { campo: 'papelSub', linhas: quebra('papelSub', p.sub, PAPEL - 20), cor: 'claro' }]);
  const altLinha = a.linhas.map((_, y) => d.passos.reduce((s, _p, i) => (a.y[i] === y ? Math.max(s, cart[i].h) : s), 58));

  /* larguras e alturas das faixas; o rótulo que não achar lugar pede mais espaço e a conta se refaz */
  const pedeX = new Float64Array(nx), pedeY = new Float64Array(ny);
  const rotW = d.ligas.map((l) => (l.rotulo ? Math.ceil(largura(l.rotulo, 11, 400)) + 14 : 0));
  // rótulo entre dois cartões vizinhos: o corredor já nasce com a largura dele
  tr.forEach((t, i) => {
    if (!rotW[i] || t.length > 1) return; const s = t[0], lo = Math.min(s.a, s.b), hi = Math.max(s.a, s.b);
    if (!s.v && hi - lo === 2) pedeX[lo + 1] = Math.max(pedeX[lo + 1], rotW[i] + 34); else if (s.v && hi - lo === 2) pedeY[lo + 1] = Math.max(pedeY[lo + 1], ROTULO_H + 30);
  });
  const x0 = MARGEM + PAPEL + 6, faixaW = new Float64Array(nx), faixaH = new Float64Array(ny), cx = new Float64Array(nx), cy = new Float64Array(ny);
  const raia = d.papeis.map(() => ({ y: 0, h: 0 })); let topo = 0, base = 0, xFim = 0, yFim = 0;

  /* cabeça */
  const totalMin = PAPEL + nc * (CARTAO + CORREDOR);
  const titulo: Bloco[] = [{ campo: 'titulo', linhas: quebra('titulo', d.titulo, totalMin), cor: 'tinta' }, { campo: 'sub', linhas: quebra('sub', d.sub, totalMin), cor: 'suave' }];
  const limites = (): number[] => d.fases.map((_, k) => { const c = a.colunas.findIndex((q) => q.fase === k); return c ? cx[2 * c] : x0; }).concat(xFim);
  let lim: number[] = [], faseB: string[][] = [], faseH = 0, yFase = 0;
  const medir = () => {
    let s = x0; for (let x = 0; x < nx; x++) { const k = m.pistasX[x]; faixaW[x] = x % 2 ? CARTAO : Math.max(x && x < nx - 1 ? CORREDOR : BORDA_LADO, k ? (k - 1) * PISTA + 40 : 0, pedeX[x]); cx[x] = s + faixaW[x] / 2; s += faixaW[x]; } xFim = s;
    lim = limites(); faseB = d.fases.map((f, k) => quebra('fase', `${d.numeros === false ? '' : `${k + 1} · `}${f.t}`, lim[k + 1] - lim[k] - 2 * BICO - 20)); faseH = Math.max(44, Math.max(...faseB.map((l) => l.length)) * LETRA.fase[1] + 20);
    yFase = MARGEM + (altura(titulo) ? altura(titulo) + 12 : 0); topo = yFase + faseH + 14; s = topo;
    d.papeis.forEach((_, r) => {
      const meus: number[] = []; for (let y = 0; y < ny; y++) if (F[y].papel === r) meus.push(y);
      for (const y of meus) { const k = m.pistasY[y], f: FaixaY = F[y]; faixaH[y] = f.linha >= 0 ? altLinha[f.linha] : Math.max(f.onde === 'meio' ? MEIO : CIMA, k ? (k - 1) * PISTA_Y + 34 : 0, pedeY[y]); }
      const tem = meus.reduce((q, y) => q + faixaH[y], 0), falta = Math.max(0, altura(papelB[r]) + 24 - tem) / 2; raia[r].y = s; s += falta;
      for (const y of meus) { cy[y] = s + faixaH[y] / 2; s += faixaH[y]; } s += falta; raia[r].h = s - raia[r].y; s += ENTRE_RAIAS;
    });
    base = s - ENTRE_RAIAS;
  };

  /* fios em pixels */
  let retas: { fio: number; v: boolean; at: number; lo: number; hi: number }[] = [], fios: [number, number][][] = [];
  const borda = (i: number, v: boolean, desvio: number) => {
    // no cartão em forma de pílula a borda recua perto do canto
    const { h, fim } = cart[i], R = fim ? h / 2 : 0; if (!v) return CARTAO / 2 - (R ? R - Math.sqrt(Math.max(0, R * R - desvio * desvio)) : 0);
    const passa = Math.abs(desvio) - (CARTAO / 2 - R); return h / 2 - (R && passa > 0 ? R - Math.sqrt(Math.max(0, R * R - passa * passa)) : 0);
  };
  const riscar = () => {
    retas = []; fios = tr.map((t, i) => {
      const u = iP.get(d.ligas[i].de)!, v = iP.get(d.ligas[i].para)!, z = t.length - 1, em = (k: number) => (t[k].v ? cx : cy)[t[k].faixa] + t[k].desvio, pts: [number, number][] = [];
      const ponta = (passo: number, s: (typeof t)[number], daqui: number, dali: number, k: number): [number, number] => { const p = (s.v ? cy : cx)[daqui] + Math.sign(dali - daqui) * borda(passo, s.v, s.desvio); return s.v ? [em(k), p] : [p, em(k)]; };
      pts.push(ponta(u, t[0], t[0].a, t[0].b, 0)); for (let k = 0; k < z; k++) pts.push(t[k].v ? [em(k), em(k + 1)] : [em(k + 1), em(k)]);
      pts.push(ponta(v, t[z], t[z].b, t[z].a, z));
      for (let k = 1; k < pts.length; k++) { const v1 = t[k - 1].v; retas.push({ fio: i, v: v1, at: v1 ? pts[k][0] : pts[k][1], lo: Math.min(pts[k][v1 ? 1 : 0], pts[k - 1][v1 ? 1 : 0]), hi: Math.max(pts[k][v1 ? 1 : 0], pts[k - 1][v1 ? 1 : 0]) }); }
      return pts;
    });
  };

  /* rótulos: uma linha, no trecho mais folgado do próprio fio */
  type R4 = { x: number; y: number; w: number; h: number };
  const posto: (R4 | null)[] = d.ligas.map(() => null), toca = (p: R4, q: R4, f: number) => p.x < q.x + q.w + f && q.x < p.x + p.w + f && p.y < q.y + q.h + f && q.y < p.y + p.h + f;
  const caixaP = (i: number): R4 => ({ x: cx[2 * a.x[i] + 1] - CARTAO / 2, y: cy[yDe[a.y[i]]] - cart[i].h / 2, w: CARTAO, h: cart[i].h });
  const yDe: number[] = []; F.forEach((f, y) => { if (f.linha >= 0) yDe[f.linha] = y; });
  const pediu: ({ x: number; v: boolean } | undefined)[] = [];
  const rotular = (ultima: boolean): boolean => {
    let bem = true; const casas = d.passos.map((_, i) => caixaP(i)); posto.fill(null);
    // primeiro quem tem menos escolha: o fio mais curto
    const comp = (i: number) => fios[i].slice(1).reduce((s, p, k) => s + Math.abs(p[0] - fios[i][k][0]) + Math.abs(p[1] - fios[i][k][1]), 0);
    for (const i of d.ligas.map((_, k) => k).filter((k) => rotW[k]).sort((p, q) => comp(p) - comp(q) || p - q)) {
      const w = rotW[i], h = ROTULO_H, pts = fios[i]; let melhor: R4 | null = null, valor = Infinity;
      for (let k = 1; k < pts.length; k++) {
        const [xa, ya] = pts[k - 1], [xb, yb] = pts[k], v = xa === xb, comp1 = Math.abs(xb - xa) + Math.abs(yb - ya), meio = (v ? h : w) / 2, ini = meio + 6, fim = comp1 - meio - (k === pts.length - 1 ? 14 : 6); if (fim < ini) continue;
        const zona: R4 = { x: Math.min(xa, xb) - (v ? w : 0) - 4, y: Math.min(ya, yb) - (v ? 0 : h / 2) - 4, w: Math.abs(xb - xa) + (v ? 2 * w : 0) + 8, h: Math.abs(yb - ya) + (v ? 0 : h) + 8 };
        const cs = casas.filter((c) => toca(zona, c, 0)), ps = posto.filter((c): c is R4 => !!c && toca(zona, c, 0)), rs = retas.filter((q) => q.fio !== i && (q.v ? q.at > zona.x && q.at < zona.x + zona.w && q.lo < zona.y + zona.h && q.hi > zona.y : q.at > zona.y && q.at < zona.y + zona.h && q.lo < zona.x + zona.w && q.hi > zona.x));
        const c0 = (ini + fim) / 2, passo = Math.max(6, (fim - ini) / 60);
        // do meio para as pontas: o primeiro lugar limpo é o melhor deste trecho
        let limpo = false; for (let q = 0; !limpo && q * passo <= (fim - ini) / 2 + 0.01; q++) for (const s of q ? [-1, 1] : [1]) {
          const at = c0 + s * q * passo, px = xa + (xb - xa) * (at / comp1), py = ya + (yb - ya) * (at / comp1), cx1: R4 = { x: v ? Math.max(x0 + 2, Math.min(xFim - 2 - w, px - w / 2)) : px - w / 2, y: py - h / 2, w, h };
          // perto da beirada o rótulo escorrega para dentro, sem largar o fio
          if (cx1.x > px - 8 || cx1.x + w < px + 8 || cx1.x < x0 + 2 || cx1.x + w > xFim - 2 || cs.some((c) => toca(cx1, c, 3)) || ps.some((c) => toca(cx1, c, 4))) continue;
          const corta = rs.filter((o) => (o.v ? o.at > cx1.x - 3 && o.at < cx1.x + w + 3 && o.lo < cx1.y + h + 2 && o.hi > cx1.y - 2 : o.at > cx1.y - 3 && o.at < cx1.y + h + 3 && o.lo < cx1.x + w + 2 && o.hi > cx1.x - 2)).length;
          if (corta && !ultima) continue;
          const g = corta * 1000 + q * passo * 0.5 - Math.min(comp1, 400) * 0.4 + (v ? 12 : 0) + (raia.some((z) => cx1.y < z.y && cx1.y + h > z.y) ? 3 : 0);
          if (!corta) limpo = true; if (g < valor) { valor = g; melhor = cx1; }
        }
      }
      posto[i] = melhor; if (melhor && valor < 900) continue;
      bem = false; if (ultima) continue;
      // sem lugar: alarga uma faixa do caminho deste fio, sempre a mesma, até o trecho que sai do cartão ter o tamanho do rótulo
      let q = pediu[i]; if (!q) {
        let bc = Infinity; for (const [k, t] of tr[i].entries()) {
          const lo = Math.min(t.a, t.b), hi = Math.max(t.a, t.b), ponta = k === 0 || k === tr[i].length - 1;
          if (!t.v) { for (let x = lo; x <= hi; x++) if (!(x % 2)) { const g = faixaW[x] + (ponta ? 0 : 60) + (x === 0 || x === nx - 1 ? 30 : 0); if (g < bc) { bc = g; q = { x, v: false }; } } }
          else for (let y = lo; y <= hi; y++) if (F[y].linha < 0) { const g = faixaH[y] + (ponta && tr[i].length === 1 ? 0 : t.faixa % 2 ? 90 : 220); if (g < bc) { bc = g; q = { x: y, v: true }; } }
        }
        pediu[i] = q;
      }
      if (q?.v) pedeY[q.x] = Math.max(pedeY[q.x], faixaH[q.x] + ROTULO_H + 6); else if (q) pedeX[q.x] = Math.max(pedeX[q.x], faixaW[q.x] + Math.min(w, 100));
    }
    return bem;
  };
  const VOLTAS = 6;
  for (let volta = 0; ; volta++) { medir(); riscar(); if (!rotW.some(Boolean) || rotular(volta >= VOLTAS) || volta >= VOLTAS) break; }

  /* monta */
  const caixas: Caixa[] = [], textos: Texto[] = [...empilhar('', titulo, MARGEM, MARGEM, 'start')];
  const poe = (c: Omit<Caixa, 'id'>, blocos: Bloco[]) => { const id = `${c.tipo}:${c.de}`; caixas.push({ id, ...c, x: n1(c.x), y: n1(c.y), w: n1(c.w), h: n1(c.h) }); textos.push(...empilhar(id, blocos, c.x + c.w / 2, c.y + (c.h - altura(blocos)) / 2)); };
  d.fases.forEach((f, k) => {
    // o bico de uma entra no recorte da outra, com um vão igual dos dois lados
    const e = lim[k] + (k ? 3 - BICO / 2 : 0), b = lim[k + 1] + (k < d.fases.length - 1 ? BICO / 2 - 3 : 0), y1 = yFase, y2 = yFase + faseH, ym = yFase + faseH / 2;
    const pontos = ([[e, y1], [b - BICO, y1], [b, ym], [b - BICO, y2], [e, y2], ...(k ? [[e + BICO, ym]] : [])] as [number, number][]).map(([x, y]): [number, number] => [n1(x), n1(y)]);
    poe({ tipo: 'fase', de: f.id, x: e, y: y1, w: b - e, h: faseH, r: 0, fundo: `${corF}.fase`, pontos }, [{ campo: 'fase', linhas: faseB[k], cor: 'claro' }]);
  });
  d.papeis.forEach((p, r) => {
    poe({ tipo: 'raia', de: p.id, x: x0 - 2, y: raia[r].y, w: xFim - x0 + 2, h: raia[r].h, r: 4, fundo: `${corR[r]}.fraco` }, []);
    poe({ tipo: 'papel', de: p.id, x: MARGEM, y: raia[r].y, w: PAPEL, h: raia[r].h, r: 6, fundo: `${corR[r]}.forte` }, papelB[r]);
  });
  d.passos.forEach((p, i) => {
    const c = cart[i], cr = corR[iR.get(p.papel)!];
    poe({ tipo: 'passo', de: p.id, ...caixaP(i), r: c.fim ? c.h / 2 : 6, fundo: c.fim ? `${cr}.forte` : p.tipo === 'erro' ? 'erro.fraco' : 'cartao', borda: c.fim ? undefined : p.tipo === 'erro' ? 'erro.borda' : `${cr}.borda`, esp: c.fim ? undefined : 1.75 }, c.blocos);
  });
  yFim = base;
  if (d.certo !== '' && d.fases.some((f) => f.certo)) {
    const nome: Bloco[] = [{ campo: 'certoNome', linhas: quebra('certoNome', d.certo ?? CERTO_PADRAO, PAPEL - 20), cor: 'claro' }], cel = d.fases.map((f, k): Bloco[] => [{ campo: 'certo', linhas: quebra('certo', f.certo, lim[k + 1] - lim[k] - 28), cor: 'tinta' }]);
    const h = Math.max(56, altura(nome) + 20, ...cel.map((c) => altura(c) + 20)), y = base + 14; yFim = y + h;
    poe({ tipo: 'certoNome', de: 'certo', x: MARGEM, y, w: PAPEL, h, r: 6, fundo: 'certo' }, nome);
    d.fases.forEach((f, k) => poe({ tipo: 'certo', de: f.id, x: lim[k] + (k ? 3 : 0), y, w: lim[k + 1] - lim[k] - (k ? 3 : 0) - (k < d.fases.length - 1 ? 3 : 0), h, r: 4, fundo: 'certo.fraco' }, cel[k]));
  }
  const estilo = (t: TipoLiga) => ({ cor: (t === 'erro' ? 'erro.borda' : 'fio') as CorRef, esp: 1.75, ...(t === 'principal' ? {} : { tracejado: TRACO }) });
  const legenda: Traco[] = [], usados = (['principal', 'alternativo', 'erro'] as const).filter((t) => d.ligas.some((l) => (l.tipo ?? 'principal') === t));
  if (d.legenda !== false && usados.length) {
    let x = x0, y = yFim + 26;
    for (const t of usados) { const w = largura(LIGA_NOME[t], 12.5, 400); if (x > x0 && x + 44 + w > xFim) { x = x0; y += 22; } legenda.push({ x1: x, y1: y, x2: x + 36, y2: y, tipo: t, ...estilo(t) }); textos.push(...empilhar('', [{ campo: 'legenda', linhas: [LIGA_NOME[t]], cor: t === 'erro' ? 'erro' : 'tinta' }], x + 46, y - 8, 'start')); x += 46 + w + 36; }
    yFim = y + 8;
  }
  const saida: Fio[] = d.ligas.map((l, i) => {
    const pts = fios[i].map(([x, y]): [number, number] => [n1(x), n1(y)]), [bx, by] = pts[pts.length - 1], [ax, ay] = pts[pts.length - 2], sx = Math.sign(bx - ax), sy = Math.sign(by - ay), tipo = l.tipo ?? 'principal';
    return { id: l.id, de: l.de, para: l.para, tipo, pontos: pts, seta: [[bx, by], [n1(bx - sx * 10 - sy * 5), n1(by - sy * 10 - sx * 5)], [n1(bx - sx * 10 + sy * 5), n1(by - sy * 10 + sx * 5)]], ...estilo(tipo) };
  });
  d.ligas.forEach((l, i) => { const p = posto[i]; if (p) poe({ tipo: 'rotulo', de: l.id, ...p, r: 4, fundo: 'folha' }, [{ campo: 'rotulo', linhas: [l.rotulo!], cor: l.tipo === 'erro' ? 'erro' : 'tinta' }]); });
  return {
    w: Math.ceil(Math.max(xFim, ...textos.filter((t) => !t.de).flatMap((t) => t.linhas.map((l) => l.x + l.w))) + MARGEM), h: Math.ceil(yFim + MARGEM), caixas, fios: saida, textos, legenda,
    colunas: a.colunas.map((c, i) => ({ fase: d.fases[c.fase].id, col: c.col, x: n1(cx[2 * i + 1] - CARTAO / 2), w: CARTAO })), linhas: a.linhas.map((l, i) => ({ papel: d.papeis[l.papel].id, lin: l.lin, y: n1(cy[yDe[i]] - altLinha[i] / 2), h: altLinha[i] })),
    lugares: Object.fromEntries(d.passos.map((p, i) => [p.id, { fase: p.fase, papel: p.papel, col: a.colunas[a.x[i]].col, lin: a.linhas[a.y[i]].lin }])),
  };
}

/** A casa da malha debaixo de um ponto do desenho: serve para soltar um passo com `moverPasso`. Fora da folha, vale a mais perto. */
export function celulaEm(z: Desenho, x: number, y: number): { fase: string; papel: string; col: number; lin: number } {
  const perto = <T>(l: T[], ini: (t: T) => number, tam: (t: T) => number, p: number): T => l.reduce((m, t) => { const dist = (q: T) => Math.max(ini(q) - p, p - ini(q) - tam(q), 0); return dist(t) < dist(m) ? t : m; });
  const f = perto(z.caixas.filter((c) => c.tipo === 'fase'), (c) => c.x, (c) => c.w, x), r = perto(z.caixas.filter((c) => c.tipo === 'raia'), (c) => c.y, (c) => c.h, y);
  const cols = z.colunas.filter((c) => c.fase === f.de), lins = z.linhas.filter((l) => l.papel === r.de), c = perto(cols, (q) => q.x, (q) => q.w, x), l = perto(lins, (q) => q.y, (q) => q.h, y);
  // passou da última linha da raia, no espaço de baixo: abre uma linha nova
  const nova = l === lins[lins.length - 1] && y > l.y + l.h + 8 && y < r.y + r.h; return { fase: f.de, papel: r.de, col: c.col, lin: nova ? Math.min(l.lin + 1, 11) : l.lin };
}

const escX = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** O desenho em SVG, com o texto como texto (nítido no PDF). `fonte` é a família; o padrão é a do app. */
export function desenhoSvg(z: Desenho, paleta: Paleta = PALETA_CLARA, fonte = "'Inter Variable', Inter, 'Segoe UI', Arial, sans-serif", fundo = true): string {
  const C = (c: CorRef) => paleta[c], P = (l: [number, number][]) => l.map((p) => p.join(',')).join(' '), dash = (t?: [number, number]) => (t ? ` stroke-dasharray="${t.join(' ')}"` : '');
  const caixa = (c: Caixa) => (c.pontos ? `<polygon points="${P(c.pontos)}" fill="${C(c.fundo)}"/>` : `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="${n1(c.r)}" fill="${C(c.fundo)}"${c.borda ? ` stroke="${C(c.borda)}" stroke-width="${c.esp ?? 1}"` : ''}/>`);
  const fio = (f: Fio) => { const p = [...f.pontos], [s, a, b] = f.seta; p[p.length - 1] = [n1((a[0] + b[0]) / 2), n1((a[1] + b[1]) / 2)]; return `<polyline points="${P(p)}" fill="none" stroke="${C(f.cor)}" stroke-width="${f.esp}" stroke-linejoin="round"${dash(f.tracejado)}/><polygon points="${P([s, a, b])}" fill="${C(f.cor)}"/>`; };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${z.w}" height="${z.h}" viewBox="0 0 ${z.w} ${z.h}" font-family="${escX(fonte)}">${fundo ? `<rect width="${z.w}" height="${z.h}" fill="${C('folha')}"/>` : ''}${z.caixas.filter((c) => c.tipo !== 'rotulo').map(caixa).join('')}${z.fios.map(fio).join('')}${z.caixas.filter((c) => c.tipo === 'rotulo').map(caixa).join('')}${z.legenda.map((l) => `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${C(l.cor)}" stroke-width="${l.esp}"${dash(l.tracejado)}/>`).join('')}${z.textos.flatMap((t) => t.linhas.map((l) => `<text x="${l.x}" y="${l.y}" font-size="${t.tam}" font-weight="${t.peso}" text-anchor="${t.alinha}" fill="${C(t.cor)}">${escX(l.t)}</text>`)).join('')}</svg>`;
}
