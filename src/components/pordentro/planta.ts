/**
 * A planta do mapa de "Por dentro" (0.43): onde fica cada linha e por onde passa cada fio. Só contas, nada de tela.
 *
 * O desenho é um painel de ligações, como um tecido. No vão entre duas colunas, os fios correm em raias de cima a baixo e cruzam
 * as linhas de um lado ao outro. Onde as duas se cruzam e existe ligação há um nó; cruzou sem nó, não há ligação.
 * A raia é de quem tem mais a ligar: um dado usado por vinte APIs vira uma raia com vinte nós, e não vinte raias. Assim centenas
 * de ligações continuam legíveis, sem virar um emaranhado de curvas.
 */
import { rotulo, type Linha, type Mapa, type Traco } from '../../data/porDentro.ts';

/** Largura de um texto, em px: a tela mede de verdade, o teste estima. */
export type Medida = (texto: string, mono: boolean, /** Letra menor: os momentos de uma tela. */ leve?: boolean) => number;
export type Posto = { l: Linha; col: number; /** Topo da linha dentro da coluna. */ y: number; h: number; /** O nome em duas linhas: não coube em uma. */ nome?: [string, string]; /** Sem o arquivo embaixo: não coube, e a ficha e a dica já dizem. */ seco?: boolean };
export type Coluna = { x: number; w: number; alt: number };
type Lado = 'e' | 'd';
type Pino = { lado: Lado; /** O fio sai daqui (um pouco acima do meio da linha) ou chega aqui (um pouco abaixo). */ sai: boolean; linha?: string; /** Passa pela faixa de cima, sem parar na coluna do meio. */ faixa?: number };
/** Uma raia: a ponta de quem ela é e as outras que se ligam nela, cada uma com o seu nó. */
export type Rede = { id: string; x: number; dono: Pino; outros: Pino[] };
export type Canal = { x0: number; x1: number; redes: Rede[]; /** Distância entre as raias. */ raia?: number };
type Salto = { canal: number; rede: Rede; de: Pino; para: Pino };
export type Rota = { t: Traco; saltos: Salto[]; /** Onde fica o nó: em que salto e em que ponta dele. */ no: { salto: number; ponta: 'de' | 'para' } };
export type Planta = { /** Largura da folha. Passa da área quando os nomes não cabem nem em duas linhas: aí o mapa anda para o lado. */ larg: number; alt: number; /** Folga acima de tudo: mapa curto fica no meio da área. */ cima: number; /** Onde começam as colunas: abaixo da folga e da faixa dos fios que vão da tela direto ao dado. */ topo: number; /** Distância entre os fios da faixa. */ passo: number; colunas: Coluna[]; postos: Map<string, Posto>; canais: Canal[]; rotas: Rota[]; /** Quanto dá para rolar. */ rola: number };

export const LINHA = 26, TITULO = 32, CENA = 24;
/** Quem sai fica um pouco acima do meio da linha; quem chega, um pouco abaixo. Assim ida e volta nunca se cobrem. */
const DESVIO = 2.5;
const MARGEM = 8, MENOR = 30, VAO = [38, 260] as const, COL = [92, 340] as const, RAIA = 14, APERTADO = 6, FOLGA = 8;
const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** O nome como ele aparece, e com que letra. */
const escrito = (l: Linha): { nome: string; mono: boolean; metodo?: string } => (l.k === 'cena' ? { nome: l.nome, mono: false } : l.k !== 'grupo' && l.peca ? rotulo(l.peca) : { nome: l.nome, mono: true });
/** O que a linha gasta de largura além do nome: as margens, o método da API e o cadeado. */
export function fora(l: Linha): number {
  if (l.k !== 'peca') return l.k === 'cena' ? 34 : l.k === 'grupo' ? 58 : 44;
  const m = escrito(l).metodo;
  return (m ? m.length * 6 + 14 : 0) + (l.peca?.guarda ? 16 : 0) + (l.dentro ? 34 : 20);
}
/** Quanto a linha pede de largura. */
export function pede(l: Linha, mede: Medida): number {
  if (l.k === 'titulo') return mede(l.nome, false) + fora(l);
  const r = escrito(l);
  return Math.max(mede(r.nome, r.mono, l.k === 'cena'), l.nota ? mede(l.nota, false) : 0) + fora(l);
}
/** Os lugares em que um nome pode virar duas linhas: antes de uma barra ou num espaço; depois, onde uma palavra começa. */
function cortes(nome: string): [string, string][][] {
  const em = (re: RegExp) => [...nome.matchAll(re)].filter((m) => m.index > 0).map((m): [string, string] => [nome.slice(0, m.index).trimEnd(), nome.slice(m.index).trimStart()]);
  return [em(/\/|\s(?=\S)/g), em(/(?<=[\p{Ll}\d])\p{Lu}|(?<=[_.:-])[^_.:-]/gu)];
}
/** O nome em duas linhas. A primeira leva o que couber; se nada couber, o corte mais parelho. Nome sem onde cortar: `undefined`. */
export function quebra(nome: string, larg: (t: string) => number, tem: number): [string, string] | undefined {
  const l = cortes(nome); for (const c of l) { const cabe = c.filter((p) => larg(p[0]) <= tem && larg(p[1]) <= tem); if (cabe.length) return cabe[cabe.length - 1]; }
  const pior = (p: [string, string]) => Math.max(larg(p[0]), larg(p[1]));
  return l.flat().sort((a, b) => pior(a) - pior(b))[0];
}
/** O mínimo que a linha aceita sem cortar o nome: em duas linhas, e sem o arquivo embaixo. */
function aperta(l: Linha, mede: Medida): number {
  if (l.k === 'titulo') return mede(l.nome, false, true) + 36;
  const r = escrito(l), larg = (t: string) => mede(t, r.mono, l.k === 'cena'), inteiro = larg(r.nome), q = quebra(r.nome, larg, 0);
  return Math.min(inteiro, q ? Math.max(larg(q[0]), larg(q[1])) : inteiro) + fora(l);
}
const altura = (l: Linha, p?: Pick<Posto, 'nome' | 'seco'>) => (l.k === 'titulo' ? TITULO : p?.nome ? (l.k === 'cena' ? 38 : 40) : l.k === 'cena' ? CENA : l.nota && !p?.seco ? 40 : LINHA);

/**
 * Quem ganha raia: o menor conjunto de pontas que atende todas as ligações (teorema de König). `s|` é quem sai, `d|` é quem chega.
 * Na dúvida a raia fica com a origem.
 */
export function cobre(l: readonly (readonly [string, string])[]): Set<string> {
  const viz = new Map<string, Set<string>>(), par = new Map<string, string>();
  for (const [s, d] of l) { const v = viz.get(s); if (v) v.add(d); else viz.set(s, new Set([d])); }
  const tenta = (s: string, visto: Set<string>): boolean => { for (const d of viz.get(s)!) { if (visto.has(d)) continue; visto.add(d); const o = par.get(d); if (o === undefined || tenta(o, visto)) { par.set(d, s); return true; } } return false; };
  for (const s of viz.keys()) tenta(s, new Set());
  const casada = new Set(par.values()), z = new Set([...viz.keys()].filter((s) => !casada.has(s))), zd = new Set<string>(), fila = [...z];
  for (let i = 0; i < fila.length; i++) for (const d of viz.get(fila[i])!) { if (zd.has(d)) continue; zd.add(d); const o = par.get(d); if (o !== undefined && !z.has(o)) { z.add(o); fila.push(o); } }
  return new Set([...[...viz.keys()].filter((s) => !z.has(s)), ...zd]);
}
/** De quem é a raia desta ligação: de quem tem raia; se os dois têm, de quem liga mais coisas. */
const donoDe = (s: string, d: string, tem: Set<string>, grau: Map<string, number>) => (!tem.has(d) ? 's' : !tem.has(s) ? 'd' : (grau.get(d) ?? 0) > (grau.get(s) ?? 0) ? 'd' : 's');
const graus = (l: readonly (readonly [string, string])[]) => { const g = new Map<string, number>(); for (const p of l) for (const x of p) g.set(x, (g.get(x) ?? 0) + 1); return g; };

/** `area`: a largura que a tela tem. `mais`: largura a mais que uma linha pede (o selo de entrou ou saiu). */
export function planta(m: Mapa, area: number, alt: number, mede: Medida, mais: (l: Linha) => number = () => 0): Planta {
  const n = m.colunas.length, postos = new Map<string, Posto>(), colunas: Coluna[] = [], vaos = Math.max(1, n - 1);
  m.colunas.forEach((c, col) => { let y = 0; for (const l of c) { const h = altura(l); postos.set(l.id, { l, col, y, h }); y += h; } colunas.push({ x: 0, w: 0, alt: y + 12 }); });

  /* ---------- quem passa por onde ---------- */
  const redes = Array.from({ length: vaos }, () => new Map<string, Rede>()), rotas: Rota[] = [];
  const mesmo = (p: Pino, q: Pino) => p.linha === q.linha && p.faixa === q.faixa && p.lado === q.lado && p.sai === q.sai;
  const rede = (canal: number, id: string, dono: Pino, outro: Pino) => { let r = redes[canal].get(id); if (!r) redes[canal].set(id, (r = { id, x: 0, dono, outros: [] })); if (!r.outros.some((p) => mesmo(p, outro))) r.outros.push(outro); return r; };
  const vivos = n ? m.tracos.filter((t) => postos.has(t.de) && postos.has(t.para)) : [], S = (t: Traco) => `s|${t.de}`, D = (t: Traco) => `d|${t.para}`, colDe = (id: string) => postos.get(id)!.col;
  const longe = vivos.filter((t) => Math.abs(colDe(t.de) - colDe(t.para)) > 1), perto = vivos.filter((t) => !longe.includes(t));
  // Os fios que pulam a coluna do meio vão pela faixa de cima, um por dono.
  const temL = cobre(longe.map((t) => [S(t), D(t)])), grauL = graus(longe.map((t) => [S(t), D(t)])), donoL = new Map(longe.map((t) => [t, donoDe(S(t), D(t), temL, grauL)] as const)), faixas = new Map<string, number>();
  for (const k of [...new Set(longe.map((t) => (donoL.get(t) === 's' ? S(t) : D(t))))].sort((a, b) => (a[0] === b[0] ? postos.get(a.slice(2))!.y - postos.get(b.slice(2))!.y : a[0] === 's' ? -1 : 1))) faixas.set(k, faixas.size);
  const ja = Array.from({ length: vaos }, () => new Set<string>());
  for (const t of longe) {
    const vai = colDe(t.de) < colDe(t.para), c1 = vai ? colDe(t.de) : colDe(t.de) - 1, c2 = vai ? colDe(t.para) - 1 : colDe(t.para), dono = donoL.get(t)!, chave = dono === 's' ? S(t) : D(t), faixa = faixas.get(chave)!;
    const de: Pino = { lado: vai ? 'e' : 'd', sai: true, linha: t.de }, sobe: Pino = { lado: vai ? 'd' : 'e', sai: false, faixa }, desce: Pino = { lado: vai ? 'e' : 'd', sai: true, faixa }, para: Pino = { lado: vai ? 'd' : 'e', sai: false, linha: t.para };
    if (dono === 's') { ja[c1].add(chave); rotas.push({ t, saltos: [{ canal: c1, rede: rede(c1, chave, de, sobe), de, para: sobe }, { canal: c2, rede: rede(c2, `f|${faixa}`, desce, para), de: desce, para }], no: { salto: 1, ponta: 'para' } }); }
    else { ja[c2].add(chave); rotas.push({ t, saltos: [{ canal: c1, rede: rede(c1, `f|${faixa}`, sobe, de), de, para: sobe }, { canal: c2, rede: rede(c2, chave, para, desce), de: desce, para }], no: { salto: 0, ponta: 'de' } }); }
  }
  // Mesma coluna: sai e volta pelo vão do lado.
  const canalDe = (t: Traco) => { const a = colDe(t.de), b = colDe(t.para); return a === b ? Math.min(a, vaos - 1) : Math.min(a, b); };
  for (let c = 0; c < vaos; c++) {
    const l = perto.filter((t) => canalDe(t) === c), pares = l.map((t) => [S(t), D(t)] as const), tem = new Set([...ja[c], ...cobre(pares.filter(([s, d]) => !ja[c].has(s) && !ja[c].has(d)))]), grau = graus(pares);
    for (const t of l) {
      const lado = (id: string): Lado => (colDe(id) <= c ? 'e' : 'd'), de: Pino = { lado: lado(t.de), sai: true, linha: t.de }, para: Pino = { lado: lado(t.para), sai: false, linha: t.para }, dono = donoDe(S(t), D(t), tem, grau);
      rotas.push({ t, saltos: [{ canal: c, rede: dono === 's' ? rede(c, S(t), de, para) : rede(c, D(t), para, de), de, para }], no: { salto: 0, ponta: dono === 's' ? 'para' : 'de' } });
    }
  }

  /* ---------- larguras ---------- */
  // Primeiro os nomes, depois os fios: o vão tem o tamanho do que passa por ele, e só o nome mais comprido cede espaço.
  const coluna = (f: (l: Linha, mede: Medida) => number) => m.colunas.map((c) => entre(Math.ceil(Math.max(0, ...c.map((l) => f(l, mede) + mais(l)))), ...COL)), w = coluna(pede), soma = (l = w) => l.reduce((a, b) => a + b, 0);
  const quer = redes.map((r) => entre(r.size * RAIA + 24, ...VAO)), minimo = redes.map((r) => entre(r.size * APERTADO + 20, MENOR, 150)), base = minimo.reduce((a, b) => a + b, 0); let larg = area, cabe = larg - 2 * MARGEM - base;
  if (soma() > cabe) {
    // Falta espaço: o arquivo embaixo do nome sai e o nome vai para duas linhas. Se nem assim couber, a folha cresce para o lado, e nome nenhum é cortado.
    const piso = coluna(aperta).map((x, i) => Math.min(x, w[i])), com = (teto: number) => w.map((x, i) => Math.max(piso[i], Math.min(x, teto))), falta = soma(piso) - cabe;
    if (falta > 0) { larg += falta; cabe += falta; }
    let teto = Math.max(...w); while (teto > COL[0] && soma(com(teto)) > cabe) teto--;
    com(teto).forEach((x, i) => { w[i] = x; });
  }
  m.colunas.forEach((c, col) => {
    // Um arquivo que não cabe sai da coluna inteira, para ela continuar igual de cima a baixo.
    const seca = c.some((l) => l.nota && mede(l.nota, false) + fora(l) + mais(l) > w[col] + 0.5); let y = 0;
    for (const l of c) {
      const p = postos.get(l.id)!, r = escrito(l), larg = (t: string) => mede(t, r.mono, l.k === 'cena'), tem = w[col] - fora(l) - mais(l);
      if (l.k !== 'titulo' && larg(r.nome) > tem + 0.5) p.nome = quebra(r.nome, larg, tem);
      if (l.nota && (seca || p.nome)) p.seco = true;
      p.y = y; p.h = altura(l, p); y += p.h;
    }
    colunas[col].alt = y + 12;
  });
  const livre = Math.max(24 * vaos, larg - 2 * MARGEM - soma()), sobra = quer.reduce((a, b, i) => a + b - minimo[i], 0);
  const vao = minimo.map((x, i) => (livre <= base ? (x * livre) / base : x + (sobra ? ((quer[i] - x) * Math.min(sobra, livre - base)) / sobra : 0)));
  // Sobrou espaço: os vãos respiram juntos, até um limite; o resto fica dos lados.
  const resto = livre - vao.reduce((a, b) => a + b, 0), cheios = redes.filter((r) => r.size).length; if (resto > 0) vao.forEach((x, i) => { if (redes[i].size) vao[i] = Math.min(Math.max(x, 190), x + resto / cheios); });
  let x = Math.max(MARGEM, Math.floor((larg - soma() - vao.reduce((a, b) => a + b, 0)) / 2));
  colunas.forEach((c, i) => { c.x = Math.round(x); c.w = w[i]; x += w[i] + (vao[i] ?? 0); });
  const canais: Canal[] = redes.map((_, i) => ({ x0: colunas[i] ? colunas[i].x + colunas[i].w : 0, x1: colunas[i + 1]?.x ?? (colunas[i] ? colunas[i].x + colunas[i].w + vao[i] : 0), redes: [] }));
  const k = faixas.size, passo = k ? Math.min(5, 26 / k) : 0, faixa = k ? 26 + (k - 1) * passo : 0, maior = Math.max(0, ...colunas.map((c) => c.alt));
  // Um pouco acima do meio: é onde o olho põe o centro. Mapa que quase enche a área começa no alto, como uma página.
  const folga = alt - faixa - maior, cima = folga > alt * 0.22 ? Math.round(folga * 0.42) : 0, topo = cima + faixa;
  const pl: Planta = { larg, alt, cima, topo, passo, colunas, postos, canais, rotas, rola: Math.max(0, ...colunas.map((c) => c.alt - (alt - topo))) };

  /* ---------- a ordem das raias ---------- */
  canais.forEach((c, i) => {
    const l = arruma([...redes[i].values()], pl), larguraDo = c.x1 - c.x0 - 20;
    let raias = l.map((r) => [r]);
    if (larguraDo / raias.length < APERTADO) raias = junta(l, pl);
    const raia = Math.min(RAIA, larguraDo / Math.max(1, raias.length)), x0 = (c.x0 + c.x1) / 2 - (raia * (raias.length - 1)) / 2;
    raias.forEach((rs, j) => rs.forEach((r) => { r.x = Math.round(x0 + j * raia - 0.5) + 0.5; }));
    if (raia < 1.5) raias.forEach((rs, j) => rs.forEach((r) => { r.x = x0 + j * raia; }));
    c.redes = l; c.raia = raia;
  });
  return pl;
}
/** A altura do fio na faixa de cima. */
const naFaixa = (pl: Planta, i: number) => pl.cima + 18 + i * pl.passo;

/** Onde cada coluna está quando a rolagem vai em `s` (0 a 1): todas chegam ao fim juntas, e a curta fica parada. */
export const desce = (pl: Planta, col: number, s: number) => s * Math.max(0, pl.colunas[col].alt - (pl.alt - pl.topo));
/** O meio de uma linha na tela. */
export function meio(pl: Planta, id: string, s: number): number | undefined { const p = pl.postos.get(id); return p && pl.topo + p.y + p.h / 2 - desce(pl, p.col, s); }
const alturaDoPino = (pl: Planta, p: Pino, s: number) => (p.linha === undefined ? naFaixa(pl, p.faixa!) : meio(pl, p.linha, s)! + (p.sai ? -DESVIO : DESVIO));

type Medido = { r: Rede; y: number; e: number[]; d: number[]; lo: number; hi: number };
const medido = (pl: Planta, r: Rede, s: number): Medido => {
  const l = [r.dono, ...r.outros].map((p) => ({ p, y: alturaDoPino(pl, p, s) })), ys = l.map((x) => x.y);
  return { r, y: l[0].y, e: l.filter((x) => x.p.lado === 'e').map((x) => x.y), d: l.filter((x) => x.p.lado === 'd').map((x) => x.y), lo: Math.min(...ys), hi: Math.max(...ys) };
};
/** Quantas vezes as linhas de um cruzam a raia do outro, com `a` à esquerda. */
const cruzam = (a: Medido, b: Medido) => a.d.filter((y) => y > b.lo && y < b.hi).length + b.e.filter((y) => y > a.lo && y < a.hi).length;
export const cruzamentos = (pl: Planta, l: Rede[]) => { const m = l.map((r) => medido(pl, r, 0.5)); let n = 0; for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) n += cruzam(m[i], m[j]); return n; };
/** A ordem com menos cruzamentos que se acha tirando cada raia do lugar e pondo no melhor, a partir de duas ordens simples. */
function arruma(l: Rede[], pl: Planta): Rede[] {
  const m = l.map((r) => medido(pl, r, 0.5)), n = m.length; if (n < 2) return l;
  const c = m.map((a) => m.map((b) => (a === b ? 0 : cruzam(a, b)))), total = (o: number[]) => { let t = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) t += c[o[i]][o[j]]; return t; };
  const melhora = (o: number[]) => {
    for (let v = 0, mudou = true; mudou && v < 12; v++) {
      mudou = false;
      for (let q = 0; q < n; q++) {
        const i = o.indexOf(q); let custo = 0, ganho = 0, para = i;
        for (let j = i - 1; j >= 0; j--) { custo += c[q][o[j]] - c[o[j]][q]; if (custo < ganho) { ganho = custo; para = j; } }
        custo = 0; for (let j = i + 1; j < n; j++) { custo += c[o[j]][q] - c[q][o[j]]; if (custo < ganho) { ganho = custo; para = j; } }
        if (para !== i) { o.splice(i, 1); o.splice(para, 0, q); mudou = true; }
      }
    }
    return o;
  };
  const cima = m.map((_, i) => i).sort((p, q) => m[p].y - m[q].y), a = melhora([...cima]), b = melhora([...cima].reverse());
  return (total(a) <= total(b) ? a : b).map((i) => m[i].r);
}
/** Muitas raias para pouco vão: vizinhas que nunca se encostam, nem rolando, dividem a mesma. */
function junta(l: Rede[], pl: Planta): Rede[][] {
  const out: { rs: Rede[]; m: [Medido, Medido][] }[] = [], livre = (a: Medido, b: Medido) => a.hi + FOLGA < b.lo || b.hi + FOLGA < a.lo;
  for (const r of l) {
    const m: [Medido, Medido] = [medido(pl, r, 0), medido(pl, r, 1)], u = out[out.length - 1];
    // Longe no começo e no fim da rolagem, do mesmo lado: longe o tempo todo.
    if (u && u.m.every((x) => livre(x[0], m[0]) && livre(x[1], m[1]) && x[0].lo < m[0].lo === x[1].lo < m[1].lo)) { u.rs.push(r); u.m.push(m); } else out.push({ rs: [r], m: [m] });
  }
  return out.map((x) => x.rs);
}

/* ---------- O traço ---------- */
export type P = [number, number];
export type No = { x: number; y: number; /** Raias juntas pedem nós menores. */ m: number; k: 'chama' | 'le' | 'grava' | 'os2' | 'usa' };
/** Onde cada linha está agora (no meio de uma animação ou da rolagem). `undefined`: ela não está na tela. */
export type Onde = (id: string) => number | undefined;
export const tipoDoNo = (t: Traco): No['k'] => (t.le && t.grava ? 'os2' : t.grava ? 'grava' : t.le ? 'le' : t.fios.some((f) => f.tipo === 'chama') ? 'chama' : 'usa');

/** Os pontos de um fio, da origem até o destino. O que rolou para fora da vista termina na borda. */
export function trajeto(pl: Planta, r: Rota, onde: Onde): { pts: P[]; no?: No } | undefined {
  const pts: P[] = [], fim = r.saltos.length - 1;
  let no: No | undefined;
  for (let i = 0; i <= fim; i++) {
    const { canal, rede, de, para } = r.saltos[i], c = pl.canais[canal], borda = (p: Pino) => (p.lado === 'e' ? c.x0 : c.x1);
    const a = pino(pl, de, onde), b = pino(pl, para, onde);
    if (!a || !b || (a.fora && a.fora === b.fora)) return undefined;
    if (!i && !a.fora) pts.push([borda(de), a.y]);
    pts.push([rede.x, a.y], [rede.x, b.y]);
    if (i === fim && !b.fora) pts.push([borda(para), b.y]);
    const n = r.no.ponta === 'de' ? a : b;
    if (i === r.no.salto && !n.fora) no = { x: rede.x, y: n.y, m: Math.min(1, Math.max(0.6, (c.raia ?? RAIA) / 8)), k: tipoDoNo(r.t) };
  }
  return { pts, no };
}
function pino(pl: Planta, p: Pino, onde: Onde): { y: number; fora: -1 | 0 | 1 } | undefined {
  if (p.linha === undefined) return { y: naFaixa(pl, p.faixa!), fora: 0 };
  const m = onde(p.linha);
  if (m === undefined) return undefined;
  const y = m + (p.sai ? -DESVIO : DESVIO);
  return y < pl.topo + 1 ? { y: pl.topo, fora: -1 } : y > pl.alt - 1 ? { y: pl.alt, fora: 1 } : { y, fora: 0 };
}
const f1 = (x: number) => (Math.round(x * 10) / 10).toString();
/** Os pontos viram um caminho com as quinas arredondadas, menos onde fica o nó. */
export function dobra(pts: P[], no?: { x: number; y: number }, raio = 5): string {
  const l = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05);
  if (l.length < 2) return '';
  let d = `M${f1(l[0][0])} ${f1(l[0][1])}`;
  for (let i = 1; i < l.length - 1; i++) {
    const [a, v, b] = [l[i - 1], l[i], l[i + 1]], da = Math.hypot(v[0] - a[0], v[1] - a[1]), db = Math.hypot(b[0] - v[0], b[1] - v[1]), r = no && v[0] === no.x && v[1] === no.y ? 0 : Math.min(raio, da / 2, db / 2);
    if (r < 0.6) { d += `L${f1(v[0])} ${f1(v[1])}`; continue; }
    d += `L${f1(v[0] + ((a[0] - v[0]) / da) * r)} ${f1(v[1] + ((a[1] - v[1]) / da) * r)}Q${f1(v[0])} ${f1(v[1])} ${f1(v[0] + ((b[0] - v[0]) / db) * r)} ${f1(v[1] + ((b[1] - v[1]) / db) * r)}`;
  }
  return `${d}L${f1(l[l.length - 1][0])} ${f1(l[l.length - 1][1])}`;
}
const bola = (x: number, y: number, raio: number) => { const r = Math.round(raio * 100) / 100, d = Math.round(raio * 200) / 100; return `M${f1(x - r)} ${f1(y)}a${r} ${r} 0 1 0 ${d} 0a${r} ${r} 0 1 0 ${-d} 0Z`; };
const quadro = (x: number, y: number, r: number) => `M${f1(x - r)} ${f1(y - r)}h${2 * r}v${2 * r}h${-2 * r}Z`;

/** Tudo junto, em poucos caminhos: dá para redesenhar a cada quadro da rolagem. */
export type Desenho = { fio: string; talvez: string; /** Nós cheios: grava. */ cheio: string; /** Nós vazados: lê. */ vazado: string; /** Chama e usa. */ ponto: string };
export function desenha(pl: Planta, onde: Onde, quais?: (r: Rota) => boolean): Desenho {
  const o: Desenho = { fio: '', talvez: '', cheio: '', vazado: '', ponto: '' };
  for (const r of pl.rotas) {
    if (quais && !quais(r)) continue;
    const t = trajeto(pl, r, onde); if (!t) continue;
    o[r.t.certo ? 'fio' : 'talvez'] += dobra(t.pts, t.no);
    if (!t.no) continue;
    const { x, y, k, m } = t.no;
    if (k === 'grava') o.cheio += bola(x, y, 3.1 * m); else if (k === 'le') o.vazado += bola(x, y, 2.8 * m); else if (k === 'os2') { o.cheio += bola(x, y, 1.6 * m); o.vazado += bola(x, y, 3.6 * m); } else o.ponto += k === 'usa' ? quadro(x, y, 2.1) : bola(x, y, 2);
  }
  return o;
}

/* ---------- Rolar até algo ---------- */
/** Quanto rolar (0 a 1) para estas linhas aparecerem, mexendo o mínimo. */
export function rolagemPara(pl: Planta, ids: string[], s0: number, folga = 28): number {
  const quais = ids.filter((id) => pl.postos.has(id)), fora = (s: number) => quais.reduce((a, id) => { const y = meio(pl, id, s)!; return a + Math.max(0, pl.topo + folga - y) + Math.max(0, y - (pl.alt - folga)); }, 0);
  if (!pl.rola || !quais.length || fora(s0) < 1) return s0;
  let melhor = s0, nota = Infinity;
  for (let i = 0; i <= 60; i++) { const s = i / 60, n = fora(s) * 100 + Math.abs(s - s0); if (n < nota - 1e-6) { nota = n; melhor = s; } }
  return melhor;
}
/** A rolagem em que esta linha fica na altura `y`: abrir um grupo não faz a linha tocada fugir da mão. */
export function rolagemEm(pl: Planta, id: string, y: number): number {
  const p = pl.postos.get(id), sobra = p ? desce(pl, p.col, 1) : 0;
  return p && sobra ? entre((pl.topo + p.y + p.h / 2 - y) / sobra, 0, 1) : 0;
}
