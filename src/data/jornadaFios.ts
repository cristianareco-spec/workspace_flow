/**
 * Jornada (0.48), o caminho das setas. A folha vira uma malha de faixas: corredor, coluna, corredor, coluna… e o mesmo na vertical.
 * Cada ligação escolhe, entre os desenhos possíveis, o de menos dobras, cruzamentos e volta, sem passar por casa ocupada; os
 * corredores estão sempre livres, então sempre há caminho. Depois, quem divide a mesma faixa ganha uma pista só sua.
 */
import type { Arrumacao } from './jornadaArruma.ts';

/** Faixas na vertical: corredor (`linha` -1) ou linha de cartões. */
export type FaixaY = { linha: number; papel: number; /** Qual corredor: em cima da raia, entre linhas ou embaixo. */ onde: 'cima' | 'meio' | 'baixo' | 'linha' };
export type Trecho = { fio: number; /** Vertical ou horizontal. */ v: boolean; faixa: number; a: number; b: number; /** Desvio em relação ao meio da faixa. */ desvio: number };
export type Rota = { pontos: [number, number][]; trechos: Trecho[] };
export type Malha = { rotas: Rota[]; faixasY: FaixaY[]; /** Quantas pistas cada corredor precisa ter. */ pistasX: number[]; pistasY: number[]; nx: number; /** Conta das dobras, cruzamentos e voltas. */ custo: number };
export type Ponta = { u: number; v: number; /** 0 principal, 1 alternativo, 2 erro. */ tipo: number };

export const PISTA = 14, PISTA_Y = 12;
export const faixasDe = (a: Arrumacao): FaixaY[] => a.linhas.flatMap((l, i): FaixaY[] => [
  { linha: -1, papel: l.papel, onde: l.lin ? 'meio' : 'cima' }, { linha: i, papel: l.papel, onde: 'linha' }, ...(a.linhas[i + 1]?.papel === l.papel ? [] : [{ linha: -1, papel: l.papel, onde: 'baixo' } as FaixaY]),
]);

export function tracar(a: Arrumacao, pontas: Ponta[], larguraColuna: number): Malha {
  const nc = a.colunas.length, nx = 2 * nc + 1, faixasY = faixasDe(a), ny = faixasY.length, yDe: number[] = []; faixasY.forEach((f, y) => { if (f.linha >= 0) yDe[f.linha] = y; });
  const X = a.x.map((x) => 2 * x + 1), Y = a.y.map((y) => yDe[y]);
  // somas acumuladas de casas ocupadas, por linha e por coluna
  const cheia = new Uint8Array(nx * ny); X.forEach((x, i) => { cheia[Y[i] * nx + x] = 1; });
  const SH = new Int16Array((nx + 1) * ny), SV = new Int16Array(nx * (ny + 1));
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { SH[y * (nx + 1) + x + 1] = SH[y * (nx + 1) + x] + cheia[y * nx + x]; SV[(y + 1) * nx + x] = SV[y * nx + x] + cheia[y * nx + x]; }
  /** Livre entre as duas pontas, sem contar as pontas. */
  const livreH = (y: number, p: number, q: number) => { const s = Math.min(p, q) + 1, e = Math.max(p, q); return e <= s || SH[y * (nx + 1) + e] === SH[y * (nx + 1) + s]; };
  const livreV = (x: number, p: number, q: number) => { const s = Math.min(p, q) + 1, e = Math.max(p, q); return e <= s || SV[e * nx + x] === SV[s * nx + x]; };
  const vaga = (x: number, y: number) => !cheia[y * nx + x];
  // medida aproximada, para comparar comprimentos
  const mx = new Float64Array(nx), my = new Float64Array(ny); { let s = 0; for (let x = 0; x < nx; x++) { const w = x % 2 ? larguraColuna : 46; mx[x] = s + w / 2; s += w; } s = 0; for (let y = 0; y < ny; y++) { const h = faixasY[y].linha >= 0 ? 84 : 28; my[y] = s + h / 2; s += h; } }

  /** Quantos fios passam por cada casa da malha, em cada sentido (`d` conta as dobras). */
  const passaH = new Int16Array(nx * ny), passaV = new Int16Array(nx * ny), dobra = new Int16Array(nx * ny);
  const lados = Array.from({ length: X.length }, () => new Int16Array(8)); // [cima, direita, baixo, esquerda] × [saída, chegada]
  const lado = (p: [number, number], q: [number, number]) => (p[0] === q[0] ? (q[1] < p[1] ? 0 : 2) : q[0] > p[0] ? 1 : 3);
  const marca = (i: number, pts: [number, number][], n: 1 | -1) => {
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
      if (y0 === y1) { const s = x1 > x0 ? 1 : -1; for (let x = x0 + s; x !== x1; x += s) passaH[y0 * nx + x] += n; } else { const s = y1 > y0 ? 1 : -1; for (let y = y0 + s; y !== y1; y += s) passaV[y * nx + x0] += n; }
      if (k < pts.length - 1) dobra[y1 * nx + x1] += n;
    }
    const { u, v } = pontas[i], z = pts.length - 1; lados[u][lado(pts[0], pts[1])] += n; lados[v][4 + lado(pts[z], pts[z - 1])] += n;
  };
  const nota = (i: number, pts: [number, number][], corte: number): number => {
    const { u, v, tipo } = pontas[i], z = pts.length - 1, s = lado(pts[0], pts[1]), e = lado(pts[z], pts[z - 1]), dx = X[v] - X[u], dy = Y[v] - Y[u];
    let k = 10 * (z - 1);
    // sai e chega pelo lado natural
    if (s === (dx > 0 ? 3 : 1) && dx) k += dx > 0 ? 14 : 9; if (e === (dx > 0 ? 1 : 3) && dx) k += dx > 0 ? 14 : 9;
    if (!dx && z > 1) k += 3 + (s === 3 || e === 3 ? 1 : 0);
    if (!(s % 2) && z > 1) k += (tipo ? 0.5 : 2) + (dy && s === (dy > 0 ? 0 : 2) ? 6 : 0); if (!(e % 2) && z > 1) k += 1.5 + (dy && e === (dy > 0 ? 2 : 0) ? 6 : 0);
    const S = lados[u], E = lados[v]; // entrada e saída no mesmo lado confundem, menos na ida e volta reta entre dois vizinhos
    const mista = z > 1 ? 12 : 2; k += 3 * S[s] + mista * S[4 + s] + 3 * E[4 + e] + mista * E[e];
    if (!(s % 2) && S[s] + S[4 + s] > 6) k += 200; if (!(e % 2) && E[e] + E[4 + e] > 6) k += 200;
    for (let q = 1; q <= z && k < corte; q++) {
      const [x0, y0] = pts[q - 1], [x1, y1] = pts[q]; let cruza = 0, junto = 0, quina = 0;
      if (y0 === y1) {
        k += Math.abs(mx[x1] - mx[x0]) / 60; const p = x1 > x0 ? 1 : -1, linha = y0 * nx;
        for (let x = x0 + p; x !== x1; x += p) { cruza += passaV[linha + x]; quina += dobra[linha + x]; if (passaH[linha + x] > junto) junto = passaH[linha + x]; }
        k += junto * (faixasY[y0].linha >= 0 ? 4 : 1.2);
      } else {
        k += Math.abs(my[y1] - my[y0]) / 60; const p = y1 > y0 ? 1 : -1;
        for (let y = y0 + p; y !== y1; y += p) { cruza += passaH[y * nx + x0]; quina += dobra[y * nx + x0]; if (passaV[y * nx + x0] > junto) junto = passaV[y * nx + x0]; }
        k += junto * (x0 % 2 ? 5 : 1.2);
      }
      k += 7 * cruza + 2.5 * quina;
    }
    return k;
  };

  /** Todos os desenhos possíveis, de nenhuma a quatro dobras. */
  const melhor = (i: number): [number, number][] => {
    const { u, v } = pontas[i], xu = X[u], yu = Y[u], xv = X[v], yv = Y[v]; let bom: [number, number][] | null = null, valor = Infinity;
    const tenta = (pts: [number, number][]) => { const k = nota(i, pts, valor); if (k < valor) { valor = k; bom = pts; } };
    if (yu === yv && livreH(yu, xu, xv)) tenta([[xu, yu], [xv, yv]]);
    if (xu === xv && livreV(xu, yu, yv)) tenta([[xu, yu], [xv, yv]]);
    if (xu !== xv && yu !== yv) {
      if (vaga(xv, yu) && livreH(yu, xu, xv) && livreV(xv, yu, yv)) tenta([[xu, yu], [xv, yu], [xv, yv]]);
      if (vaga(xu, yv) && livreV(xu, yu, yv) && livreH(yv, xu, xv)) tenta([[xu, yu], [xu, yv], [xv, yv]]);
    }
    const gs = [...new Set([xu + 1, xv - 1, xu - 1, xv + 1])], hs = [...new Set([yu - 1, yu + 1, yv - 1, yv + 1])];
    // corredores do meio do caminho, até onde a linha está livre
    if (Math.abs(xv - xu) > 4) { const s = xv > xu ? 1 : -1; let g = xu + s; while (g !== xv - s && livreH(yu, xu, g + 2 * s)) g += 2 * s; if (!gs.includes(g)) gs.push(g); g = xv - s; while (g !== xu + s && livreH(yv, xv, g - 2 * s)) g -= 2 * s; if (!gs.includes(g)) gs.push(g); }
    if (yu !== yv) for (const g of gs) if (livreH(yu, xu, g) && livreH(yv, g, xv)) tenta([[xu, yu], [g, yu], [g, yv], [xv, yv]]);
    if (xu !== xv) for (const h of hs) if (livreV(xu, yu, h) && livreV(xv, h, yv)) tenta([[xu, yu], [xu, h], [xv, h], [xv, yv]]);
    if (valor > 32) {
      for (const g of gs) for (const h of hs) {
        if (g !== xv && livreH(yu, xu, g) && h !== yu && livreV(xv, h, yv)) tenta([[xu, yu], [g, yu], [g, h], [xv, h], [xv, yv]]);
        if (g !== xu && livreV(xu, yu, h) && h !== yv && livreH(yv, g, xv)) tenta([[xu, yu], [xu, h], [g, h], [g, yv], [xv, yv]]);
      }
      if (valor > 44) for (const g of [xu + 1, xu - 1]) for (const q of [xv - 1, xv + 1]) if (g !== q) for (const h of hs) if (h !== yu && h !== yv) tenta([[xu, yu], [g, yu], [g, h], [q, h], [q, yv], [xv, yv]]);
      if (valor > 44) for (const h of [yu - 1, yu + 1]) for (const j of [yv - 1, yv + 1]) if (h !== j) for (const g of gs) tenta([[xu, yu], [xu, h], [g, h], [g, j], [xv, j], [xv, yv]]);
    }
    return bom!;
  };
  const M = pontas.length, perto = (i: number) => { const { u, v } = pontas[i], ax = Math.abs(X[u] - X[v]), ay = Math.abs(Y[u] - Y[v]); return (ax && ay ? 1000 : 0) + ax * 4 + ay * 3 + pontas[i].tipo * 5; };
  const vez = [...pontas.keys()].sort((p, q) => perto(p) - perto(q) || p - q), caminhos: [number, number][][] = Array(M);
  for (const i of vez) marca(i, caminhos[i] = melhor(i), 1);
  for (let k = 0; k < (M > 150 ? 1 : 3); k++) { let mudou = false; for (const i of vez) { marca(i, caminhos[i], -1); const n = melhor(i); if (JSON.stringify(n) !== JSON.stringify(caminhos[i])) mudou = true; marca(i, caminhos[i] = n, 1); } if (!mudou) break; }

  let custo = 0; for (const i of vez) { marca(i, caminhos[i], -1); custo += nota(i, caminhos[i], Infinity); marca(i, caminhos[i], 1); }

  /* pistas */
  const rotas: Rota[] = caminhos.map((pontos, fio) => ({ pontos, trechos: pontos.slice(1).map((q, k): Trecho => { const p = pontos[k], v = p[0] === q[0], m = v ? 1 : 0; return { fio, v, faixa: v ? p[0] : p[1], a: p[m], b: q[m], desvio: 0 }; }) }));
  const pistasX: number[] = Array(nx).fill(0), pistasY: number[] = Array(ny).fill(0);
  /** Posição exata de uma ponta do trecho: a faixa e, depois de saber, o desvio de quem vem do outro sentido. */
  const FAIXA = 4096;
  const separar = (vertical: boolean, exato: boolean) => {
    const porFaixa = new Map<number, { t: Trecho; lo: number; hi: number; pa: number; pb: number; na: number; nb: number }[]>();
    for (const r of rotas) r.trechos.forEach((t, k) => {
      if (t.v !== vertical) return; const antes = r.trechos[k - 1], dep = r.trechos[k + 1];
      // a ponta no cartão fica na borda dele: quem chega de um lado não encosta em quem sai do outro
      const s = Math.sign(t.b - t.a), pa = t.a * FAIXA + (antes ? (exato ? antes.desvio : 0) : s * 1500), pb = t.b * FAIXA + (dep ? (exato ? dep.desvio : 0) : -s * 1500);
      // para que lado o fio vai em cada ponta: -1 esquerda ou cima, 1 direita ou baixo, 0 é o cartão
      const na = antes ? Math.sign(antes.a - antes.b) : 0, nb = dep ? Math.sign(dep.b - dep.a) : 0;
      const l = porFaixa.get(t.faixa) ?? []; l.push({ t, lo: Math.min(pa, pb), hi: Math.max(pa, pb), pa, pb, na, nb }); porFaixa.set(t.faixa, l);
    });
    for (const [faixa, S] of porFaixa) {
      type I = (typeof S)[number];
      // na vertical basta tocar a mesma faixa: a posição exata ainda pode mudar na passada seguinte
      const folga = exato && !vertical ? 10 : 2048, bate = (p: I, q: I) => p.lo <= q.hi + folga && q.lo <= p.hi + folga;
      /** Cruzamentos se `p` ficar antes de `q` (à esquerda, ou em cima). */
      const cruza = (p: I, q: I) => {
        let k = 0;
        for (const [pos, n] of [[p.pa, p.na], [p.pb, p.nb]]) if (n > 0 && pos > q.lo && pos < q.hi) k++;
        for (const [pos, n] of [[q.pa, q.na], [q.pb, q.nb]]) if (n < 0 && pos > p.lo && pos < p.hi) k++;
        return k;
      };
      const media = (p: I) => (p.na + p.nb) * 10;
      S.sort((p, q) => media(p) - media(q) || p.lo - q.lo || p.hi - q.hi || p.t.fio - q.t.fio);
      for (let volta = 0; volta < S.length; volta++) {
        let mexeu = false;
        for (let k = 1; k < S.length; k++) {
          // leva o trecho para antes de um vizinho, pulando quem não encosta nele
          let g = 0, ate = -1, ganho = 0; for (let j = k - 1; j >= 0; j--) { if (bate(S[j], S[k])) g += cruza(S[j], S[k]) - cruza(S[k], S[j]); if (g > ganho) { ganho = g; ate = j; } }
          if (ate >= 0) { const [x] = S.splice(k, 1); S.splice(ate, 0, x); mexeu = true; }
        }
        if (!mexeu || volta > 6) break;
      }
      // cada grupo que se encosta divide as pistas entre si, em volta do meio da faixa
      const pista = new Int32Array(S.length), grupo = new Int32Array(S.length).map((_, k) => k), raiz = (k: number): number => { while (grupo[k] !== k) k = grupo[k] = grupo[grupo[k]]; return k; };
      for (let k = 0; k < S.length; k++) for (let j = 0; j < k; j++) if (bate(S[j], S[k])) { pista[k] = Math.max(pista[k], pista[j] + 1); grupo[raiz(k)] = raiz(j); }
      const max = new Int32Array(S.length); for (let k = 0; k < S.length; k++) { const g = raiz(k); max[g] = Math.max(max[g], pista[k]); }
      const corredor = vertical ? !(faixa % 2) : faixasY[faixa].linha < 0; let n = 0;
      for (let k = 0; k < S.length; k++) {
        const m = max[raiz(k)]; n = Math.max(n, m + 1);
        const passo = corredor ? (vertical ? PISTA : PISTA_Y) : vertical ? Math.min(m === 1 ? 88 : 56, (larguraColuna - 36) / Math.max(1, m)) : m === 1 ? 24 : m === 2 ? 18 : PISTA;
        S[k].t.desvio = (pista[k] - m / 2) * passo;
      }
      if (vertical) pistasX[faixa] = n; else pistasY[faixa] = n;
    }
  };
  separar(true, false); separar(false, true); separar(true, true); separar(false, true);
  return { rotas, faixasY, pistasX, pistasY, nx, custo };
}
