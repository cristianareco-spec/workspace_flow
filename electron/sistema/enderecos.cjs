/**
 * Por dentro (0.43) · endereços: o texto de uma URL montada no código e a rota que ela chama.
 * Um molde é uma lista de pedaços: texto, { p, k } (parâmetro da função, para quem embrulha o fetch), { l, p, k } (parâmetro
 * de uma função de dentro), { base, env } (vem de fora do código) e { x } (só se sabe com o app rodando).
 */
const { fecha, partes } = require('./texto.cjs');
const { espaco, filhosDe, chaves, nomeDe } = require('./modulos.cjs');
const V = require('./valores.cjs');

const X = { x: 1 }, MAXALT = 4;
/** Operadores que estão fora de qualquer parêntese. */
function operadores(s, ini, fim) {
  const r = []; let p = 0;
  for (let i = ini; i < fim; i++) {
    const c = s[i], d = s[i + 1];
    if (c === '(' || c === '[' || c === '{') p++;
    else if (c === ')' || c === ']' || c === '}') p--;
    else if (p) continue;
    else if (c === '=' && d === '>') return [{ t: '=>', i }];
    else if ((c === '?' && d === '?') || (c === '|' && d === '|') || (c === '&' && d === '&')) { r.push({ t: c === '&' ? '&&' : '||', i, n: 2 }); i++; }
    else if (c === '?' && d === '.') i++;
    else if (c === '?' || c === ':') r.push({ t: c, i, n: 1 });
    else if (c === '+' && d !== '+' && s[i - 1] !== '+') r.push({ t: '+', i, n: 1 });
  }
  return r;
}
const sabido = (m) => m.some((x) => typeof x === 'string' && x) || m.some((x) => x.p !== undefined);
/** Junta duas listas de alternativas, pedaço a pedaço. */
const vezes = (a, b) => { const r = []; for (const x of a) for (const y of b) if (r.length < MAXALT) r.push([...x, ...y]); return r; };
const enxuga = (m) => { const r = []; for (const x of m) { if (typeof x === 'string' && typeof r[r.length - 1] === 'string') r[r.length - 1] += x; else if (x !== '') r.push(x); } return r; };

/** Todas as formas que o texto entre [ini, fim) pode ter. */
function moldes(S, d, ini, fim, prof = 0) {
  const { esq: s, cod } = d.arq;
  ini = espaco(s, ini, fim);
  while (fim > ini && /[\s;,]/.test(s[fim - 1])) fim--;
  if (ini >= fim || prof > 7) return [[X]];
  if (s[ini] === '(' && fecha(s, ini) === fim - 1) return moldes(S, d, ini + 1, fim - 1, prof + 1);
  const op = operadores(s, ini, fim), acha = (t) => op.find((o) => o.t === t);
  if (acha('=>')) return [[X]];
  const q = d.arq.lang === 'js' && acha('?'), dois = q && op.find((o) => o.t === ':' && o.i > q.i);
  if (dois) return [...moldes(S, d, q.i + 1, dois.i, prof + 1), ...moldes(S, d, dois.i + 1, fim, prof + 1)].slice(0, MAXALT);
  const ou = acha('||');
  if (ou) { const t = [...moldes(S, d, ini, ou.i, prof + 1), ...moldes(S, d, ou.i + 2, fim, prof + 1)], b = t.filter(sabido); return b.length ? b.map((m) => (typeof m[0] === 'string' ? [{ base: 1, talvez: m[0] }, ...m] : m)) : [t[0]]; }
  const e = acha('&&');
  if (e) return moldes(S, d, e.i + 2, fim, prof + 1);
  const mais = op.filter((o) => o.t === '+');
  if (mais.length) { let r = [[]], a = ini; for (const o of [...mais, { i: fim }]) { r = vezes(r, moldes(S, d, a, o.i, prof + 1)); a = o.i + 1; } return r.map(enxuga); }
  // Python: f"/x/{id}"
  const py = d.arq.lang === 'py' && /^[rbfuRBFU]{0,2}(?="|')/.exec(s.slice(ini, ini + 3));
  if (py && (py[0] || /['"]/.test(s[ini]))) { const a = ini + py[0].length, t = s.startsWith(s[a].repeat(3), a) ? 3 : 1, f = s.indexOf(s[a].repeat(t), a + t); if (f < 0 || f + t < fim) return [[X]]; const txt = cod.slice(a + t, f); return [/f/i.test(py[0]) ? enxuga(txt.split(/(\{[^{}]*\})/).map((x, i) => (i % 2 ? X : x))) : [txt]]; }
  if (s[ini] === '"' || s[ini] === "'") return [s.indexOf(s[ini], ini + 1) === fim - 1 ? [cod.slice(ini + 1, fim - 1)] : [X]];
  if (s[ini] === '`') {
    let r = [[]], a = ini + 1;
    for (;;) {
      const c = s.indexOf('${', a), z = c < 0 || c >= fim ? fim - 1 : c;
      r = vezes(r, [[cod.slice(a, z)]]);
      if (z === fim - 1) break;
      const f = fecha(s, c + 1);
      if (f < 0) return [[X]];
      r = vezes(r, moldes(S, d, c + 2, f, prof + 1)); a = f + 1;
    }
    return r.map(enxuga);
  }
  const txt = cod.slice(ini, fim), env = /^(?:process\.env|import\.meta\.env|env|config)(?:\.([A-Z][A-Z0-9_]+)|\[\s*['"](\w+)['"]\s*\])\s*!?$/.exec(txt) ?? /^(?:Deno|Bun)\.env\.get\(\s*['"](\w+)['"]\s*\)\s*!?$/.exec(txt) ?? /^os\.(?:getenv|environ\.get)\(\s*['"](\w+)['"]/.exec(txt) ?? /^os\.environ\[\s*['"](\w+)['"]\s*\]$/.exec(txt);
  if (env) { const n = env[1] ?? env[2], v = S.env?.get(n); return [v ? [{ base: 1, env: n, talvez: v }, v] : [{ base: 1, env: n }]]; }
  const novo = /^new\s+URL\s*\(/.exec(s.slice(ini, ini + 20));
  if (novo) { const a = ini + novo[0].length, f = fecha(s, a - 1), g = f < 0 ? [] : partes(s, a, f); if (!g.length) return [[X]]; const m = moldes(S, d, ...g[0], prof + 1); return g[1] && !m.some((x) => /^https?:/.test(x[0])) ? vezes(moldes(S, d, ...g[1], prof + 1).map((b) => [origem(b)]), m).map(enxuga) : m; }
  const c = V.cadeia(s, ini, fim);
  if (!c || !/^\s*(?:!|as\s[\s\S]*)?\s*$/.test(s.slice(c.fim, fim))) return [[X]];
  return daCadeia(S, d, c.p, prof);
}
const origem = (m) => (typeof m[0] === 'string' ? m[0].replace(/^(https?:\/\/[^/]+)[\s\S]*$/, '$1').replace(/^\/.*$/, '') : { base: 1, env: m[0]?.env });
const SO_TEXTO = new Set(['toString', 'trim', 'toLowerCase', 'href', 'replace', 'replaceAll', 'valueOf', 'as']);
function daCadeia(S, d, p, prof) {
  const u = p[p.length - 1], nome = p[0].n, em = p[0].em;
  if (p.length > 1 && SO_TEXTO.has(u.n)) return daCadeia(S, d, p.slice(0, -1), prof + 1);
  if (p.length === 1 && u.args && /^(?:String|encodeURI|decodeURI)$/.test(nome)) { const g = partes(d.arq.esq, ...u.args)[0]; return g ? moldes(S, d, ...g, prof + 1) : [[X]]; }
  if (!p.some((t) => t.args)) {
    const chave = p[1]?.n, pv = V.paramEmVolta(d, nome, em);
    if (pv) return p.length > 2 || (p.length === 2 && pv.p.chave) ? [[X]] : [[pv.f.nome ? { l: pv.f, p: pv.p.i, k: pv.p.chave ?? chave } : { x: 1, cb: pv.f }]];
    const l = V.localEm(d, nome, em);
    if (l?.param !== undefined) return p.length > 2 || (p.length === 2 && l.chave) ? [[X]] : [[{ p: l.param, k: l.chave ?? chave }]];
    if (l && p.length === 1 && l.v && !l.lista && !l.chave && !(em >= l.v[0] && em < l.v[1])) return moldes(S, d, l.v[0], l.v[1], prof + 1);
    if (l && p.length === 2 && l.v && d.arq.esq[l.v[0]] === '{') { const f = fecha(d.arq.esq, l.v[0]), k = f > 0 && chaves(d.arq, l.v[0] + 1, f, d).get(chave); if (k?.v) return moldes(S, d, k.v[0], k.v[1], prof + 1); }
    if (l && p.length === 1 && l.chave && l.v) { const x = V.prop(S, V.avalia(S, d, l.v[0], l.v[1], prof + 1), l.chave); if (x?.k === 'decl' && x.d.v) return moldes(S, x.d, x.d.v[0], x.d.v[1], prof + 1); }
    if (l) return [[X]];
    // const base = '/api' escrito na função de fora
    for (let f = V.foraDe(d); f; f = V.foraDe(f)) {
      if (V.paramEmVolta(f, nome, em)) return [[{ base: 1 }]];
      const o = V.localEm(f, nome, em);
      if (!o) continue;
      if (o.param !== undefined) return [[{ base: 1 }]];
      return o.v && !o.lista && !o.chave && p.length === 1 ? moldes(S, f, o.v[0], o.v[1], prof + 1).map((m) => (m.some((y) => y.p !== undefined) ? [{ base: 1 }] : m)) : [[X]];
    }
    const x = quem(S, d, p, prof);
    if (x?.k === 'decl' && x.d.v && !V.funcaoDe(x.d)) return moldes(S, x.d, x.d.v[0], x.d.v[1], prof + 1);
    if (x?.k === 'glob' && /^(?:location|window)$/.test(nome) && u.n === 'origin') return [['']];
    return [[X]];
  }
  if (u.args && !p.slice(0, -1).some((t) => t.args)) {
    // rota('/x') ou ROTAS.pedido(id): uma função do projeto que monta o endereço
    const x = quem(S, d, [...p.slice(0, -1), { n: u.n, em: u.em }], prof), f = x?.k === 'decl' && V.funcaoDe(x.d);
    if (f && d.arq.lang === 'js') {
      const s = x.d.arq.esq; let v = f.expr ? f.corpo : undefined;
      if (!v) { const m = /\breturn\b\s*/.exec(s.slice(f.corpo[0], f.corpo[1])); if (m) { const a = f.corpo[0] + m.index + m[0].length, z = s.slice(a, f.corpo[1]).search(/;|\n|$/); v = [a, a + z]; } }
      const args = partes(d.arq.esq, ...u.args), r = v ? moldes(S, x.d, v[0], v[1], prof + 1).flatMap((m) => aplica(S, d, m, args, prof + 1)) : [];
      if (r.some(sabido)) return r.slice(0, MAXALT);
    }
  }
  return [[X]];
}
/** O valor de uma corrente de nomes, sem chamar a última. */
function quem(S, d, p, prof) { let x = V.raiz(S, d, p[0].n, p[0].em, prof + 1); for (const t of p.slice(1)) x = V.prop(S, x, t.n, prof + 1); return x; }
/** O trecho do argumento i (ou da chave k dentro dele). */
function argumento(S, d, args, i, k, prof = 0) {
  const a = args[i];
  if (!a) return undefined;
  if (!k) return { d, v: a };
  const s = d.arq.esq, ini = espaco(s, a[0], a[1]);
  if (s[ini] === '{') { const f = chaves(d.arq, ini + 1, fecha(s, ini), d).get(k); return f?.v ? { d, v: f.v } : { d, falta: true }; }
  const m = /^[\w$]+$/.exec(s.slice(ini, a[1]).trim()), l = m && V.localEm(d, m[0], ini);
  if (l?.v && s[l.v[0]] === '{' && prof < 3) { const f = chaves(d.arq, l.v[0] + 1, fecha(s, l.v[0]), d).get(k); return f?.v ? { d, v: f.v } : { d, falta: true }; }
  const x = m && !l && nomeDe(S, d.arq, m[0]), f = x?.v && filhosDe(x)?.get(k);
  if (f?.v) return { d: x, v: f.v };
  // o objeto inteiro é parâmetro de quem chama
  if (l?.param !== undefined && !l.chave) return { molde: [{ p: l.param, k }] };
  return undefined;
}
/** Troca os parâmetros de um molde pelo que foi passado nesta chamada. */
function aplica(S, d, m, args, prof = 0) {
  let r = [[]];
  for (const x of m) {
    if (typeof x === 'string' || x.p === undefined || x.l) { r = vezes(r, [[x]]); continue; }
    const a = argumento(S, d, args, x.p, x.k);
    r = vezes(r, !a ? [[args[x.p] ? X : '']] : a.falta ? [['']] : a.molde ? [a.molde] : moldes(S, a.d, a.v[0], a.v[1], prof + 1));
  }
  return r.map(enxuga);
}
/** Texto fixo entre [ini, fim), se der para saber. */
function textoFixo(S, d, ini, fim) { const m = moldes(S, d, ini, fim); const f = m.find((x) => x.length === 1 && typeof x[0] === 'string') ?? m.map((x) => x.filter((y) => !y.talvez)).find((x) => x.length === 1 && typeof x[0] === 'string'); return f?.[0]; }

/* ---------- Do molde para o endereço ---------- */
const LOCAL = /^(?:localhost|127\.|0\.0\.0\.0|\[::1\]|host\.docker\.internal|10\.0\.2\.2)/i;
/** { param } | { nada } | { externo: 'host', caminho } | { caminho, base (o começo vem de fora do código), env } */
function endereco(m) {
  if (m.some((x) => x.p !== undefined)) return { param: true };
  let l = [...m], base = false, env;
  const t = l.find((x) => x.base);
  if (t) { base = true; env = t.env; l = l.filter((x) => x !== t || !t.talvez); }
  while (l.length && typeof l[0] !== 'string') { if (l[0].x && l.length === 1) return { nada: true, cb: l[0].cb }; base = true; env ??= l[0].env; l.shift(); }
  if (!l.length) return { nada: true, base };
  let txt = l.map((x) => (typeof x === 'string' ? x : '\0')).join('');
  const h = /^(?:https?|wss?):\/\/([^/?#]*)([\s\S]*)$/i.exec(txt) ?? /^\/\/([^/?#]+\.[^/?#]+)([\s\S]*)$/.exec(txt);
  if (h) {
    const host = h[1].replace(/:\d*\0?$/, '').replace(/^[^@]*@/, ''), limpo = host.replace(/\0/g, '').replace(/^[.-]+/, '');
    if (LOCAL.test(host)) txt = h[2] || '/';
    else if (!limpo.includes('.')) { base = true; txt = h[2] || '/'; }
    else return { externo: limpo.toLowerCase(), caminho: caminhoLimpo(h[2]), env };
  } else if (/^(?:mailto|tel|sms|data|blob|javascript|file|about|chrome|whatsapp|intent):/i.test(txt) || txt[0] === '#') return { fora: true };
  const c = caminhoLimpo(txt);
  return c === undefined ? { nada: true, base } : { caminho: c, base, env };
}
/** Tira a pergunta e o "#" do fim; o que não se sabe vira "*". */
function caminhoLimpo(t) {
  t = t.replace(/[?#][\s\S]*$/, '').replace(/([^/])\0$/, '$1');
  return `/${t.split('/').filter(Boolean).map((p) => (p.includes('\0') ? '*' : p)).join('/')}`;
}

/* ---------- Rotas ---------- */
/** Jeitos diferentes de escrever a mesma rota dão no mesmo: /api/pedidos/:id, /[id], /{id} → /api/pedidos/* */
function rotaNormal(r) {
  const t = String(r).replace(/\$\{[^}]*\}/g, '*').replace(/\[\[?\.\.\.[^\]]*\]?\]/g, '**').replace(/\[[^\]]*\]/g, '*').replace(/<path:[^>]*>/g, '**').replace(/<[^>]*>/g, '*').replace(/\{(?:\*\w*|\w+:path)\}/g, '**').replace(/\{[^}]*\}/g, '*')
    .replace(/:\w+(?:\([^)]*\))?[*+]/g, '**').replace(/:\w+(?:\([^)]*\))?\??/g, '*').replace(/\/\*(?=[A-Za-z_])\w+/g, '/**').replace(/\/\$(?=\/|$)/g, '/**').replace(/\/\$\w+/g, '/*').replace(/[?#][\s\S]*$/, '');
  return `/${t.split('/').filter(Boolean).map((p) => (p === '**' ? p : p.includes('*') || /^\(.*\)$/.test(p) ? '*' : p.toLowerCase())).join('/')}`;
}
const pedacos = (n) => n.split('/').filter(Boolean);
/** Quão bem a chamada cabe na rota; -1 não cabe. `frouxo`: a chamada tem um pedaço desconhecido onde a rota tem um nome. */
function cabe(rota, ch) {
  let n = 0, frouxo = false, fixo = 0;
  for (let i = 0; i < rota.length; i++) {
    if (rota[i] === '**') return { n: n + 0.5, frouxo, fixo };
    if (i >= ch.length) return undefined;
    if (rota[i] === '*') n += 1; else if (ch[i] === '*') frouxo = true; else if (rota[i] === ch[i]) { n += 3; fixo++; } else return undefined;
  }
  return ch.length === rota.length ? { n, frouxo, fixo } : undefined;
}
/**
 * As rotas que uma chamada alcança: { alvos: [id], selo } ou { falta: 'rota' | 'metodo' }.
 * lista: [{ id, metodo?, partes }]. Com a base desconhecida, vale o fim do endereço, e isso sai como suposição.
 */
function casaRota(lista, caminho, metodo, base) {
  const ch = pedacos(rotaNormal(caminho)), serve = (x) => !metodo || !x.metodo || x.metodo === 'TODOS' || x.metodo === metodo;
  let melhor = [], nota = -1, frouxas = [], outroMetodo = false;
  for (const x of lista) {
    const c = cabe(x.partes, ch);
    if (!c) continue;
    if (!serve(x)) { if (!c.frouxo) outroMetodo = true; continue; }
    if (c.frouxo) frouxas.push(x); else if (c.n > nota) { nota = c.n; melhor = [x]; } else if (c.n === nota) melhor.push(x);
  }
  if (melhor.length) return { alvos: melhor.slice(0, 4).map((x) => x.id), selo: base || melhor.length > 1 ? 'suposicao' : 'certo' };
  // A base vem de fora: a rota pode ter um começo a mais (/api, /v1); ou o servidor pode tirar o "/api" do caminho.
  let perto = [], falta = Infinity;
  const tenta = (rota, cham, x, dif) => { const c = cabe(rota, cham); if (c && !c.frouxo && c.fixo && serve(x)) { if (dif < falta) { falta = dif; perto = [x]; } else if (dif === falta) perto.push(x); } };
  for (const x of lista) {
    const dif = x.partes.length - ch.length;
    if (base && dif > 0 && dif < 4 && x.partes.slice(0, dif).every((p) => !p.includes('*'))) tenta(x.partes.slice(dif), ch, x, dif);
    if (dif < 0 && dif > -3 && ch.slice(0, -dif).every((p) => /^(?:api|v\d+|proxy|backend|server)$/.test(p))) tenta(x.partes, ch.slice(-dif), x, -dif);
  }
  if (perto.length) return { alvos: perto.slice(0, 4).map((x) => x.id), selo: 'suposicao' };
  if (frouxas.length === 1) return { alvos: [frouxas[0].id], selo: 'suposicao' };
  return { falta: outroMetodo ? 'metodo' : 'rota' };
}

module.exports = { X, moldes, aplica, argumento, textoFixo, endereco, rotaNormal, pedacos, casaRota, quem };
