/** Por dentro (0.43) · arquivos Python: funções, classes, valores e importações do módulo, pelo recuo das linhas. */
const { fecha, partes } = require('./texto.cjs');

/** Os comandos que estão no mesmo recuo do primeiro: [[ini, fim], …]. */
function blocosPy(s, ini, fim) {
  const r = [];
  let i = ini, recuo = -1, prof = 0, atual = -1, continua = false;
  while (i < fim) {
    let f = s.indexOf('\n', i);
    if (f < 0 || f > fim) f = fim;
    let k = i;
    while (k < f && (s[k] === ' ' || s[k] === '\t')) k++;
    if (k < f && s[k] !== '\r') {
      if (prof <= 0 && !continua) {
        if (recuo < 0) recuo = k - i;
        if (k - i <= recuo && !/^(?:elif|else|except|finally)\b/.test(s.slice(k, k + 8))) { if (atual >= 0) r.push([atual, i]); atual = k; prof = 0; }
      }
      for (let j = k; j < f; j++) { const c = s.charCodeAt(j); if (c === 40 || c === 91 || c === 123) prof++; else if (c === 41 || c === 93 || c === 125) prof--; }
      continua = /\\\r?$/.test(s.slice(Math.max(k, f - 2), f));
    }
    i = f + 1;
  }
  if (atual >= 0) r.push([atual, fim]);
  return r;
}
/** Cada comando vira uma declaração { nome, tipo, decs (enfeites), v (valor), corpo }. */
function declaracoes(arq, ini, fim, pai) {
  const s = arq.esq, r = [];
  let decs = [];
  for (const [a, b] of blocosPy(s, ini, fim)) {
    const t = s.slice(a, Math.min(b, a + 300));
    let m;
    if (t[0] === '@') { decs.push([a, b]); continue; }
    if ((m = /^(?:async\s+)?(def|class)\s+(\w+)/.exec(t))) {
      const p = s.indexOf('(', a), dois = s.indexOf(':', a), abre = p >= 0 && p < b && (m[1] === 'def' || p < dois) ? p : -1, f = abre < 0 ? a + m[0].length : fecha(s, abre), c = s.indexOf(':', Math.max(f, a));
      r.push({ arq, nome: m[2], ini: decs[0]?.[0] ?? a, em: a, fim: b, tipo: m[1] === 'def' ? 'funcao' : 'classe', decs, pai, params: abre < 0 || f < 0 ? undefined : [abre + 1, f], corpo: c < 0 || c > b ? b : c + 1 });
    } else if ((m = /^(\w+)\s*(?::[^=\n]+)?=(?!=)\s*/.exec(t))) r.push({ arq, nome: m[1], ini: a, fim: b, tipo: 'valor', decs: [], pai, v: [a + m[0].length, b] });
    else r.push({ arq, nome: '', ini: a, fim: b, tipo: 'solto', decs: [], pai });
    decs = [];
  }
  return r;
}
function lerPy(arq) {
  const s = arq.esq;
  arq.nomes = new Map(); arq.exps = new Map(); arq.tudo = []; arq.decls = []; arq.soltos = [];
  for (const d of declaracoes(arq, 0, s.length)) {
    const t = s.slice(d.ini, d.fim);
    let m;
    if ((m = /^from\s+([.\w]+)\s+import\s+\(?([^)]*)/.exec(t))) { for (const x of m[2].split(',')) { const n = /^\s*(\w+|\*)(?:\s+as\s+(\w+))?/.exec(x); if (n) arq.nomes.set(n[2] ?? n[1], { de: m[1], nome: n[1] }); } continue; }
    if ((m = /^import\s+(.+)/.exec(t))) { for (const x of m[1].split(',')) { const n = /^\s*([\w.]+)(?:\s+as\s+(\w+))?/.exec(x); if (n) arq.nomes.set(n[2] ?? n[1].split('.')[0], { de: n[2] ? n[1] : n[1].split('.')[0], nome: '*' }); } continue; }
    if (d.tipo === 'solto') { arq.soltos.push([d.ini, d.fim]); continue; }
    arq.decls.push(d); arq.nomes.set(d.nome, { decl: d });
  }
}
/** Métodos e atributos de uma classe. */
function filhosPy(d) {
  if (d.tipo !== 'classe') return null;
  const r = new Map();
  for (const x of declaracoes(d.arq, d.corpo, d.fim, d)) if (x.nome) r.set(x.nome, x);
  return r;
}
/** Os argumentos de uma chamada em Python: { pos: [[ini, fim]], nome: { prefix: [ini, fim] } }. */
function argsPy(s, ini, fim) {
  const r = { pos: [], nome: {} };
  for (const [a, b] of partes(s, ini, fim)) { const m = /^(\w+)\s*=(?!=)\s*/.exec(s.slice(a, Math.min(b, a + 80))); if (m) r.nome[m[1]] = [a + m[0].length, b]; else r.pos.push([a, b]); }
  return r;
}
module.exports = { lerPy, filhosPy, argsPy };
