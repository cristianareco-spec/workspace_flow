/**
 * Jornada (0.48), o lugar de cada passo: qual coluna dentro da fase e qual linha dentro da raia. O fluxo anda para a direita,
 * o caminho principal fica na primeira linha da raia, e o que é desvio ou erro desce para a linha de baixo.
 * Começa pela ordem das ligações e melhora trocando de lugar enquanto a conta das setas diminuir. Puro e sempre igual.
 */
import { TETO, type JornadaData } from './jornada.ts';

export type Arrumacao = {
  /** Coluna e linha globais de cada passo, na ordem de `passos`. */ x: number[]; y: number[];
  /** Fase de cada coluna e o índice dela dentro da fase. */ colunas: { fase: number; col: number }[];
  /** Raia de cada linha e o índice dela dentro da raia. */ linhas: { papel: number; lin: number }[];
  /** Conta aproximada das setas e do espaço: menor é melhor. */ total: number;
};
type Lig = { u: number; v: number; peso: number; tipo: 0 | 1 | 2; volta: boolean; par: boolean; /** Primeira saída principal do passo, na ordem em que a pessoa escreveu. */ prima: boolean };
const FORA = TETO.lugar + 1;

/** Uma ou duas arrumações boas; quem desenha escolhe a que der menos cruzamento de verdade. */
export function arrumar(d: JornadaData): Arrumacao[] {
  const N = d.passos.length;
  const iF = new Map(d.fases.map((f, i) => [f.id, i])), iR = new Map(d.papeis.map((p, i) => [p.id, i])), iP = new Map(d.passos.map((p, i) => [p.id, i]));
  const f = d.passos.map((p) => iF.get(p.fase) ?? 0), r = d.passos.map((p) => iR.get(p.papel) ?? 0), preso = d.passos.map((p) => p.col !== undefined || p.lin !== undefined);
  const L: Lig[] = [], pares = new Set(d.ligas.map((l) => `${l.de} ${l.para}`)), tem = new Uint8Array(N);
  for (const l of d.ligas) {
    const u = iP.get(l.de)!, v = iP.get(l.para)!, tipo = l.tipo === 'erro' ? 2 : l.tipo === 'alternativo' ? 1 : 0; tem[u] = tem[v] = 1;
    L.push({ u, v, tipo, peso: tipo ? 0.6 : 1, volta: false, par: pares.has(`${l.para} ${l.de}`), prima: !tipo && !L.some((m) => m.u === u && !m.tipo) });
  }
  // passo sem ligação segue quem vem antes dele na mesma fase e raia
  const ultimo = new Map<string, number>();
  for (let i = 0; i < N; i++) { const k = `${f[i]} ${r[i]}`, a = ultimo.get(k); if (a !== undefined && (!tem[i] || !tem[a])) L.push({ u: a, v: i, tipo: 0, peso: 0.5, volta: false, par: false, prima: true }); ultimo.set(k, i); }
  const sai: Lig[][] = d.passos.map(() => []), entra: Lig[][] = d.passos.map(() => []); for (const l of L) { sai[l.u].push(l); entra[l.v].push(l); }

  /* o que fecha um círculo é volta: não manda na ordem */
  const cor = new Uint8Array(N); let ordem: number[] = [];
  const visita = (raiz: number) => {
    const pilha: [number, number][] = [[raiz, 0]]; cor[raiz] = 1;
    while (pilha.length) {
      const t = pilha[pilha.length - 1], l = sai[t[0]][t[1]++];
      if (!l) { cor[t[0]] = 2; ordem.push(t[0]); pilha.pop(); } else if (cor[l.v] === 1) l.volta = true; else if (!cor[l.v]) { cor[l.v] = 1; pilha.push([l.v, 0]); }
    }
  };
  const porFase = d.passos.map((_, i) => i).sort((a, b) => f[a] - f[b] || a - b);
  const enfileira = () => { cor.fill(0); ordem = []; for (const i of porFase) if (!cor[i] && !entra[i].length) visita(i); for (const i of porFase) if (!cor[i]) visita(i); ordem.reverse(); };
  enfileira(); const deFrente = ordem;
  // a segunda ordem visita as saídas de trás para a frente: muda quem fica logo abaixo de quem se divide em dois
  for (const l of sai) l.reverse(); for (const l of L) l.volta = false; enfileira(); const aoContrario = ordem;

  const ordens = N > 120 || aoContrario.every((x, i) => x === deFrente[i]) ? [aoContrario] : [deFrente, aoContrario], vistas = new Set<string>(), out: Arrumacao[] = [];
  for (const o of ordens) {
    const { total, x, y, nC, nL } = tentar(d, f, r, L, entra, preso, o, (N > 120 ? 90_000 : 130_000)), k = `${x} ${y}`; if (vistas.has(k)) continue; vistas.add(k);
    out.push({ total, x, y, colunas: nC.flatMap((n, q) => Array.from({ length: n }, (_, col) => ({ fase: q, col }))), linhas: nL.flatMap((n, q) => Array.from({ length: n }, (_, lin) => ({ papel: q, lin }))) });
  }
  return out;
}

type Tentativa = { total: number; x: number[]; y: number[]; nC: number[]; nL: number[] };
function tentar(d: JornadaData, f: number[], r: number[], L: Lig[], entra: Lig[][], preso: boolean[], ordem: number[], folego: number): Tentativa {
  const N = d.passos.length, NF = d.fases.length, NR = d.papeis.length;
  /* primeiro lugar */
  const c = new Int32Array(N), li = new Int32Array(N), casa = new Map<number, number>(), chave = (i: number, cc: number, ll: number) => (f[i] * NR + r[i]) * 1e6 + cc * 1000 + ll;
  const porVez = [...d.passos.keys()].filter((i) => preso[i]).concat(ordem.filter((i) => !preso[i]));
  const usouBaixo = new Uint8Array(N);
  for (const i of porVez) {
    const p = d.passos[i]; let cc = 0, ll = p.lin ?? 0;
    if (p.col !== undefined) cc = p.col;
    else {
      let baixo = false;
      for (const l of entra[i]) if (!l.volta && f[l.u] === f[i]) {
        const u = l.u, mesma = r[u] === r[i]; let q: number;
        if (mesma && (l.tipo || p.tipo === 'erro')) { q = c[u]; baixo = true; } else if (mesma) q = c[u] + 1; else { q = c[u] + (usouBaixo[u] ? 1 : 0); usouBaixo[u] = 1; }
        cc = Math.max(cc, q);
      }
      if (baixo && p.lin === undefined) ll = 1;
    }
    let voltas = 0;
    while (casa.has(chave(i, cc, ll))) {
      if (p.col !== undefined || (p.lin === undefined && ll > 0 && ll < 3)) ll++; else if (p.lin === undefined && entra[i].some((l) => l.u !== casa.get(chave(i, cc, 0)) && entra[casa.get(chave(i, cc, 0)) ?? i].some((m) => m.u === l.u))) ll++; else cc++;
      if (++voltas > 400) break;
    }
    c[i] = cc; li[i] = ll; casa.set(chave(i, cc, ll), i);
  }
  // muito passo na mesma fase não estica a jornada sem fim: o que passa do teto desce de linha
  for (const i of porVez) if (c[i] >= FORA + 4) { casa.delete(chave(i, c[i], li[i])); let cc = c[i] % (FORA + 4), ll = li[i] + Math.floor(c[i] / (FORA + 4)); while (casa.has(chave(i, cc, ll))) { cc++; if (cc >= FORA + 4) { cc = 0; ll++; } } c[i] = cc; li[i] = ll; casa.set(chave(i, cc, ll), i); }

  /* grade com uma vaga a mais por fase e por raia */
  let baseC: number[] = [], baseL: number[] = [], nC: number[] = [], nL: number[] = [], W = 0, H = 0, occ = new Int16Array(0);
  const px = new Int32Array(N), py = new Int32Array(N);
  const montar = (folga: number) => {
    nC = d.fases.map(() => 1); nL = d.papeis.map(() => 1);
    for (let i = 0; i < N; i++) { nC[f[i]] = Math.max(nC[f[i]], c[i] + 1); nL[r[i]] = Math.max(nL[r[i]], li[i] + 1); }
    W = 0; baseC = nC.map((n) => { const b = W; W += n + folga; return b; }); H = 0; baseL = nL.map((n) => { const b = H; H += n + folga; return b; });
    occ = new Int16Array(W * H).fill(-1); for (let i = 0; i < N; i++) { px[i] = baseC[f[i]] + c[i]; py[i] = baseL[r[i]] + li[i]; occ[py[i] * W + px[i]] = i; }
  };
  /** Tira coluna e linha vazias, menos as que ficam antes de um lugar fixado. */
  const apertar = () => {
    for (const [G, at, n, fixo] of [[f, c, NF, (i: number) => d.passos[i].col !== undefined], [r, li, NR, (i: number) => d.passos[i].lin !== undefined]] as const) {
      const cheio: Set<number>[] = Array.from({ length: n }, () => new Set()), min: number[] = Array(n).fill(0);
      for (let i = 0; i < N; i++) { cheio[G[i]].add(at[i]); if (fixo(i)) min[G[i]] = Math.max(min[G[i]], at[i] + 1); }
      for (let i = 0; i < N; i++) { let vazios = 0; for (let k = min[G[i]]; k < at[i]; k++) if (!cheio[G[i]].has(k)) vazios++; at[i] -= vazios; }
    }
  };
  /** Quantas casas livres seguidas há a partir de (x, y), sem contar ela, até `ate`. */
  const livreH = (y: number, x: number, ate: number) => { const s = ate > x ? 1 : -1; let k = 0; for (let q = x + s; q !== ate; q += s) { if (occ[y * W + q] >= 0) break; k++; } return k; };
  const livreV = (x: number, y: number, ate: number) => { const s = ate > y ? 1 : -1; let k = 0; for (let q = y + s; q !== ate; q += s) { if (occ[q * W + x] >= 0) break; k++; } return k; };
  /** Descer de linha custa: o caminho principal fica em cima. */
  const noBaixo = (i: number) => (d.passos[i].tipo === 'erro' ? 0.35 : 0.6);
  const custo = (l: Lig): number => {
    const { u, v } = l, dx = px[v] - px[u], dy = py[v] - py[u], ax = Math.abs(dx), ay = Math.abs(dy), mesma = r[u] === r[v]; let k: number;
    if (!dy) k = livreH(py[u], px[u], px[v]) === ax - 1 ? 0 : l.tipo ? 2.8 : 4;
    else if (!dx) k = livreV(px[u], py[u], py[v]) === ay - 1 ? 0 : 3.2;
    else {
      const a = livreH(py[u], px[u], px[v]), b = livreH(py[v], px[v], px[u]);
      k = a + b >= ax - 1 ? 1.7 : 3.4;
      // entre duas colunas vizinhas o fio corta a ligação de quem está lado a lado no caminho
      if (ax === 1) for (let q = Math.min(py[u], py[v]) + 1; q < Math.max(py[u], py[v]); q++) if (occ[q * W + px[u]] >= 0 && occ[q * W + px[v]] >= 0) k += 1.8;
      if (a === ax - 1 && occ[py[u] * W + px[v]] < 0 && livreV(px[v], py[v], py[u]) === ay - 1) k = 1;
      else if (b === ax - 1 && occ[py[v] * W + px[u]] < 0 && livreV(px[u], py[u], py[v]) === ay - 1) k = 1.1;
    }
    if (!l.volta) {
      if (dx < 0) k += l.tipo === 2 ? (mesma ? 0.7 : 1.4) : l.tipo ? 5 : 2.5; // só a recusa volta de coluna; o caminho alternativo segue para a frente, mesmo ganhando coluna
      else if (!dx && mesma && !l.tipo && !l.par) k += 2.2; else if (!dx && mesma && dy < 0) k += 0.5;
      if (dx && dy && mesma && !l.tipo) k += (f[u] === f[v] ? 1.2 : 0.8) + (l.prima ? 0.6 : 0);
      if (dx > 0 && mesma && l.tipo && f[u] === f[v]) k += 0.3;
    }
    return l.peso * (k + 0.08 * ax + 0.04 * ay);
  };

  /* melhora trocando de lugar; o limite é de contas, não de tempo, para dar sempre o mesmo desenho */
  const val = new Float64Array(L.length), ax = new Int32Array(L.length), bx = new Int32Array(L.length), ay = new Int32Array(L.length), by = new Int32Array(L.length);
  const cerca = (e: number) => { const { u, v } = L[e]; ax[e] = Math.min(px[u], px[v]); bx[e] = Math.max(px[u], px[v]); ay[e] = Math.min(py[u], py[v]); by[e] = Math.max(py[u], py[v]); };
  for (let rodada = 0; rodada < 6 && folego > 0; rodada++) {
    apertar(); montar(1); for (let e = 0; e < L.length; e++) { val[e] = custo(L[e]); cerca(e); }
    const quantosC = nC.map((n) => new Int32Array(n + 1)), quantosL = nL.map((n) => new Int32Array(n + 1)); for (let i = 0; i < N; i++) { quantosC[f[i]][c[i]]++; quantosL[r[i]][li[i]]++; }
    const tam = (q: Int32Array, a: number, b: number, sai1: boolean, unit: number, prim: number) => {
      // diferença de custo por abrir ou esvaziar uma coluna ou linha
      if (a === b) return 0; let g = 0; const n = q.reduce((s, z) => s + (z ? 1 : 0), 0); if (!q[b]) g += n <= 1 ? prim : unit; if (sai1 && q[a] === 1) g -= n <= 2 && q[b] ? prim : unit; return g;
    };
    let mudou = false;
    for (const i of ordem) {
      if (preso[i] || folego <= 0) continue;
      const F = f[i], R = r[i], c0 = c[i], l0 = li[i]; let melhor = -0.001, bc = -1, bl = -1;
      const perto = nC[F] * nL[R] > 14, ca = perto ? Math.max(0, c0 - 1) : 0, cb = perto ? Math.min(nC[F], c0 + 1) : nC[F], la = perto ? Math.max(0, l0 - 1) : 0, lb = perto ? Math.min(nL[R], l0 + 1) : nL[R];
      // só as ligações que passam por esta vizinhança podem mudar de preço
      const xa = baseC[F] + ca, xb = baseC[F] + cb, ya = baseL[R] + la, yb = baseL[R] + lb, vizinhas: number[] = []; for (let e = 0; e < L.length; e++) if (ax[e] <= xb && bx[e] >= xa && ay[e] <= yb && by[e] >= ya) vizinhas.push(e);
      const testar = (cc: number, ll: number, aplica: boolean): number => {
        const x0 = baseC[F] + c0, y0 = baseL[R] + l0, x1 = baseC[F] + cc, y1 = baseL[R] + ll, j = occ[y1 * W + x1]; if (j >= 0 && preso[j]) return 1;
        const toca: number[] = []; let g = 0;
        for (const e of vizinhas) if ((x0 >= ax[e] && x0 <= bx[e] && y0 >= ay[e] && y0 <= by[e]) || (x1 >= ax[e] && x1 <= bx[e] && y1 >= ay[e] && y1 <= by[e])) { toca.push(e); g -= val[e]; }
        folego -= 6 + toca.length * 2;
        occ[y0 * W + x0] = j; occ[y1 * W + x1] = i; px[i] = x1; py[i] = y1; if (j >= 0) { px[j] = x0; py[j] = y0; }
        if (aplica) { for (const e of toca) { val[e] = custo(L[e]); cerca(e); } if (j >= 0) { c[j] = c0; li[j] = l0; } else { quantosC[F][c0]--; quantosC[F][cc]++; quantosL[R][l0]--; quantosL[R][ll]++; } c[i] = cc; li[i] = ll; return 0; }
        for (const e of toca) g += custo(L[e]);
        if (j < 0) g += tam(quantosC[F], c0, cc, true, 1, 1) + tam(quantosL[R], l0, ll, true, 0.7, 1.15) + noBaixo(i) * (ll - l0);
        occ[y0 * W + x0] = i; occ[y1 * W + x1] = j; px[i] = x0; py[i] = y0; if (j >= 0) { px[j] = x1; py[j] = y1; }
        return g;
      };
      for (let ll = la; ll <= lb; ll++) for (let cc = ca; cc <= cb; cc++) {
        if (cc === c0 && ll === l0) continue;
        const g = testar(cc, ll, false); if (g < melhor) { melhor = g; bc = cc; bl = ll; }
      }
      if (bc >= 0) { testar(bc, bl, true); mudou = true; }
    }
    if (!mudou) break;
  }
  apertar(); montar(0);
  let total = nC.reduce((s, n) => s + n, 0) + nL.reduce((s, n) => s + (n - 1) * 0.7, 0); for (const l of L) total += custo(l); for (let i = 0; i < N; i++) total += li[i] * noBaixo(i);
  return { total, x: [...px], y: [...py], nC, nL };
}
