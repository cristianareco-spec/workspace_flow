/** O código ao lado da tela (0.42): as linhas do arquivo com o que sai e o que entra, e o pedaço exato que mudou. */
import { aplicar, type Edicao, type Trecho } from './codigo.ts';

/** `n`: número da linha no arquivo novo (na que sai, no antigo). `de`: onde ela começa no texto de que veio. */
export type LinhaCodigo = { n: number; jeito: 'igual' | 'sai' | 'entra'; de: number; texto: string; marcas: Trecho[] };
/** Linhas do arquivo depois das trocas, com as antigas logo acima das que mudaram. */
export function linhasDe(antes: string, edicoes: Edicao[]): LinhaCodigo[] {
  const l = edicoes.filter((e) => antes.slice(e.de, e.ate) !== e.novo).sort((a, b) => a.de - b.de || a.ate - b.ate), depois = aplicar(antes, l), out: LinhaCodigo[] = [];
  const cortes = (t: string) => { const c = [0]; for (let i = t.indexOf('\n'); i >= 0; i = t.indexOf('\n', i + 1)) c.push(i + 1); return c; }, ca = cortes(antes), cd = cortes(depois);
  const linhaDe = (c: number[], p: number) => { let a = 0, b = c.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (c[m] <= p) a = m; else b = m - 1; } return a; };
  const corpo = (t: string, c: number[], i: number) => t.slice(c[i], (c[i + 1] ?? t.length + 1) - 1).replace(/\r$/, '');
  const linha = (jeito: LinhaCodigo['jeito'], t: string, c: number[], i: number, marcas: Trecho[]): LinhaCodigo => { const x = corpo(t, c, i); return { n: i + 1, jeito, de: c[i], texto: x, marcas: marcas.map((m) => ({ de: Math.max(0, m.de - c[i]), ate: Math.min(x.length, m.ate - c[i]) })).filter((m) => m.ate > m.de) }; };
  // trocas vizinhas na mesma linha formam um bloco só
  const blocos: { a: [number, number]; d: [number, number]; ma: Trecho[]; md: Trecho[] }[] = []; let mais = 0;
  for (const e of l) {
    const d0 = e.de + mais, md = { de: d0, ate: d0 + e.novo.length }; mais += e.novo.length - (e.ate - e.de);
    const a: [number, number] = [linhaDe(ca, e.de), linhaDe(ca, e.ate)], d: [number, number] = [linhaDe(cd, md.de), linhaDe(cd, md.ate)], u = blocos[blocos.length - 1];
    if (u && a[0] <= u.a[1]) { u.a[1] = Math.max(u.a[1], a[1]); u.d[1] = Math.max(u.d[1], d[1]); u.ma.push(e); u.md.push(md); } else blocos.push({ a, d, ma: [e], md: [md] });
  }
  let i = 0; for (const b of blocos) {
    for (; i < b.d[0]; i++) out.push(linha('igual', depois, cd, i, []));
    const sai: LinhaCodigo[] = [], entra: LinhaCodigo[] = []; for (let k = b.a[0]; k <= b.a[1]; k++) sai.push(linha('sai', antes, ca, k, b.ma)); for (; i <= b.d[1]; i++) entra.push(linha('entra', depois, cd, i, b.md));
    // linha que só ganhou vizinhas novas continua igual
    while (sai.length && entra.length && sai[0].texto === entra[0].texto) { out.push({ ...entra.shift()!, jeito: 'igual', marcas: [] }); sai.shift(); } const fim: LinhaCodigo[] = []; while (sai.length && entra.length && sai[sai.length - 1].texto === entra[entra.length - 1].texto) { fim.unshift({ ...entra.pop()!, jeito: 'igual', marcas: [] }); sai.pop(); }
    out.push(...sai, ...entra, ...fim);
  }
  for (; i < cd.length; i++) out.push(linha('igual', depois, cd, i, []));
  return out;
}

/** Um pedaço da linha que cabe na largura. As continuações entram no recuo da linha, mais dois. */
export type Dobra = Trecho & { recuo: number };
/** Uma linha comprida (as classes costumam ser) dobra nos espaços, para o pedaço que mudou nunca ficar fora da vista. */
export function dobrar(texto: string, colunas: number): Dobra[] {
  const w = (c: string) => (c === '\t' ? 2 : 1), max = Math.max(16, colunas), ini = /^[ \t]*/.exec(texto)![0], recuo = Math.min([...ini].reduce((n, c) => n + w(c), 2), max >> 1), out: Dobra[] = [];
  let de = 0, col = 0, corte = 0;
  for (let i = 0; i < texto.length; i++) {
    col += w(texto[i]); const cabe = out.length ? max - recuo : max;
    if (col > cabe) { const ate = corte > de ? corte : i; out.push({ de, ate, recuo: out.length ? recuo : 0 }); de = ate; col = 0; for (let k = de; k <= i; k++) col += w(texto[k]); corte = 0; }
    if (/\s/.test(texto[i]) && i >= ini.length) corte = i + 1;
  }
  out.push({ de, ate: texto.length, recuo: out.length ? recuo : 0 }); return out;
}
