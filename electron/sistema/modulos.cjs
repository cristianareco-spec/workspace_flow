/**
 * Por dentro (0.43) · os arquivos do projeto: o que cada um declara, importa e exporta, e a quem um nome se refere.
 * Tudo por posição no texto: cada declaração é um trecho [ini, fim) do arquivo, e o que ela usa é procurado só ali dentro.
 */
const { mascara, telaJsx, mascaraPy, soScript, linhas, linhaEm, fecha, partes, semSegredo } = require('./texto.cjs');
const { lerPy, filhosPy } = require('./python.cjs');

const JS = /\.(?:[cm]?[jt]sx?|vue|svelte)$/i, PY = /\.py$/i;
/** Teste, exemplo, tipo solto e configuração não fazem parte do sistema que roda. */
const FORA = /(?:^|\/)(?:__tests__|__mocks__|tests?|e2e|cypress|playwright|stories|storybook|fixtures|mocks?|node_modules)\/|\.(?:test|spec|stories|story|cy|e2e)\.[cm]?[jt]sx?$|\.d\.[cm]?ts$|\.min\.js$|(?:^|\/)(?:test_[^/]*|[^/]*_test|conftest)\.py$|\.config\.[cm]?[jt]s$/i;
const pasta = (c) => { const i = c.lastIndexOf('/'); return i < 0 ? '' : c.slice(0, i); };
/** Junta e resolve os ".." de um caminho com barras normais. */
function junta(...p) {
  const r = [];
  for (const x of p.join('/').split('/')) { if (!x || x === '.') continue; if (x === '..') { if (r.length && r[r.length - 1] !== '..') r.pop(); else r.push('..'); } else r.push(x); }
  return r.join('/');
}

/* ---------- Comandos e declarações ---------- */
const espaco = (s, i, fim) => { while (i < fim && /\s/.test(s[i])) i++; return i; };
const atras = (s, i) => { while (i >= 0 && /\s/.test(s[i])) i--; return i; };
/** A linha acabou aqui: o comando também? */
function acabou(s, i, fim) {
  const a = atras(s, i - 1), c = s[a], d = espaco(s, i, fim), p = s[d];
  if ('(,=&|?:.{[%*^~'.includes(c) || (c === '>' && s[a - 1] === '=') || ((c === '+' || c === '-') && s[a - 1] !== c)) return false;
  if (p === undefined) return true;
  if ('.?:&|,)]}=%*'.includes(p) || ((p === '+' || p === '-') && s[d + 1] !== p)) return false;
  return !(c === '}' && /^(?:else|catch|finally)\b/.test(s.slice(d, d + 8)));
}
const CABECA = /(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(function|class)\b/y;
/** Do começo de uma função até o "{" do corpo, pulando parâmetros e o tipo que ela devolve. -1: não tem corpo. */
function corpoDe(s, i, fim) {
  const p = s.indexOf('(', i);
  if (p < 0 || p >= fim) return -1;
  const f = fecha(s, p);
  if (f < 0) return -1;
  for (let j = f + 1; j < fim; j++) {
    const c = s[j];
    if (c === ';') return -1;
    if (c === '(' || c === '[') { j = fecha(s, j); if (j < 0) return -1; continue; }
    if (c !== '{') continue;
    if (!':|&<,=('.includes(s[atras(s, j - 1)]) ) return j;
    j = fecha(s, j); if (j < 0) return -1;
  }
  return -1;
}
/** Onde acaba o comando que começa em i. */
function fimComando(s, i, fim) {
  CABECA.lastIndex = i;
  const m = CABECA.exec(s);
  if (m) {
    const b = m[1] === 'class' ? s.indexOf('{', CABECA.lastIndex) : corpoDe(s, CABECA.lastIndex, fim);
    if (b >= 0 && b < fim) { const f = fecha(s, b, fim); return f < 0 ? fim : f + 1; }
  }
  let p = 0;
  for (let j = i; j < fim; j++) {
    const c = s.charCodeAt(j);
    if (c === 40 || c === 91 || c === 123) p++;
    else if (c === 41 || c === 93 || c === 125) { if (p > 0) p--; }
    else if (p === 0 && c === 59) return j + 1;
    else if (p === 0 && c === 10 && acabou(s, j, fim)) return j + 1;
  }
  return fim;
}
/** O "=" que dá valor a um nome, fora de tipo, comparação e seta. */
function igualEm(s, ini, fim) {
  let p = 0;
  for (let j = ini; j < fim; j++) {
    const c = s[j];
    if ('([{'.includes(c)) p++; else if (')]}'.includes(c)) p--;
    else if (c === '=' && p === 0 && s[j + 1] !== '=' && s[j + 1] !== '>' && !'=!<>'.includes(s[j - 1])) return j;
  }
  return -1;
}
const NOME = /^[A-Za-z_$][\w$]*/;
const decl = (arq, nome, ini, fim, mais) => ({ arq, nome, ini, fim, ...mais });
/** Os nomes de um { a, b: c, d = 1, ...e }: [[de fora, daqui], …]. */
function desmonta(s, ini, fim) {
  return partes(s, ini, fim).map(([a, b]) => { const t = s.slice(a, b).replace(/^\.\.\./, ''), m = /^(?:type\s+)?([\w$]+)(?:\s*:\s*([\w$]+)|\s+as\s+([\w$]+))?/.exec(t); return m && [m[1], m[2] ?? m[3] ?? m[1]]; }).filter(Boolean);
}

function lerModulo(arq) {
  const { esq, cod } = arq, n = esq.length;
  arq.nomes = new Map(); arq.exps = new Map(); arq.tudo = []; arq.decls = []; arq.soltos = []; arq.tipos = new Map(); arq.nomesTipo = new Map();
  const poe = (nome, d, exporta, padrao) => { arq.decls.push(d); if (nome) arq.nomes.set(nome, { decl: d }); if (padrao) arq.exps.set('default', { decl: d }); else if (exporta && nome) arq.exps.set(nome, { decl: d }); };
  const texto = (i) => { const q = esq[i]; if (q !== '"' && q !== "'" && q !== '`') return undefined; const f = esq.indexOf(q, i + 1); return f < 0 ? undefined : cod.slice(i + 1, f); };
  for (let i = espaco(esq, 0, n); i < n; i = espaco(esq, i, n)) {
    const enfeites = i;
    i = pulaEnfeites(esq, i, n);
    const fim = Math.max(i + 1, fimComando(esq, i, n)), t = esq.slice(i, Math.min(fim, i + 400));
    let m;
    if ((m = /^import\b(?!\s*\()/.exec(t))) {
      const q = esq.slice(i, fim).search(/['"]/), de = q < 0 ? undefined : texto(i + q), meio = esq.slice(i + 6, i + Math.max(q, 6));
      if (de && !/^\s*type\s+[^,{]*$|^\s*type\s*\{/.test(meio.replace(/\bfrom\s*$/, ''))) {
        const ns = /\*\s*as\s+([\w$]+)/.exec(meio), pad = /^\s*([A-Za-z_$][\w$]*)\s*(?:,|from\b)/.exec(meio), ch = meio.indexOf('{');
        if (ns) arq.nomes.set(ns[1], { de, nome: '*' });
        if (pad) arq.nomes.set(pad[1], { de, nome: 'default' });
        if (ch >= 0) for (const [fora, aqui] of desmonta(meio, ch + 1, Math.max(ch + 1, meio.lastIndexOf('}')))) arq.nomes.set(aqui, { de, nome: fora });
        if (!ns && !pad && ch < 0) arq.soltos.push([i, fim]);
      } else if (de) {
        // import type { X } from './x': serve para saber de que classe é um valor
        const ch = meio.indexOf('{'), pad = /^\s*type\s+([\w$]+)\s+from\b/.exec(meio);
        if (pad) arq.nomesTipo.set(pad[1], { de, nome: 'default' });
        if (ch >= 0) for (const [fora, aqui] of desmonta(meio, ch + 1, Math.max(ch + 1, meio.lastIndexOf('}')))) arq.nomesTipo.set(aqui, { de, nome: fora });
      }
    } else if ((m = /^export\s*(?:type\s*)?(\*(?:\s*as\s+([\w$]+))?|\{)/.exec(t))) {
      const q = esq.slice(i, fim).search(/['"]/), de = q < 0 ? undefined : texto(i + q);
      if (m[1][0] === '*') { if (de) { if (m[2]) arq.exps.set(m[2], { de, nome: '*' }); else arq.tudo.push(de); } }
      else { const a = i + m[0].length, f = fecha(esq, a - 1); if (f > 0) for (const [dentro, fora] of desmonta(esq, a, f)) arq.exps.set(fora, de ? { de, nome: dentro } : { local: dentro }); }
    } else if ((m = /^(export\s+)?(default\s+)?(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(function\s*\*?|class)\s*([\w$]*)/.exec(t))) {
      const c = m[3] === 'class', nome = m[4] === 'extends' ? '' : m[4];
      poe(nome, decl(arq, nome, enfeites, fim, { tipo: c ? 'classe' : 'funcao', em: i }), m[1], m[2]);
    } else if ((m = /^(export\s+)?(?:declare\s+)?(?:const|let|var)\s+/.exec(t))) {
      const p = [];
      for (const x of partes(esq, i + m[0].length, esq[fim - 1] === ';' ? fim - 1 : fim)) { if (!p.length || /^(?:[\w$]+\s*(?::[^=]+)?=(?![=>])|[{[])/.test(esq.slice(x[0], x[1]))) p.push(x); else p[p.length - 1][1] = x[1]; }
      for (const [a, b] of p) {
        const ig = igualEm(esq, a, b), v = ig < 0 ? undefined : [espaco(esq, ig + 1, b), b];
        if (esq[a] === '{' || esq[a] === '[') {
          // const { a, b } = require('x') é importação; senão, cada nome aponta para o mesmo valor.
          const f = fecha(esq, a), req = v && /^require\s*\(\s*/.exec(esq.slice(v[0], v[1])), de = req && texto(v[0] + req[0].length);
          if (f > 0) { const d = decl(arq, '', a, b, { tipo: 'valor', v }); if (!de) arq.decls.push(d); for (const [fora, aqui] of desmonta(esq, a + 1, f)) { arq.nomes.set(aqui, de ? { de, nome: fora } : { decl: d, chave: fora }); if (m[1]) arq.exps.set(aqui, { decl: d }); } }
          continue;
        }
        const nome = NOME.exec(esq.slice(a, b))?.[0];
        if (!nome) continue;
        const req = v && /^require\s*\(\s*(?=['"`])/.exec(esq.slice(v[0], v[1])), de = req && texto(v[0] + req[0].length), depois = de && /^\)\s*(?:\.\s*([\w$]+)\s*)?$/.exec(esq.slice(v[0] + req[0].length + de.length + 2, b).trim());
        if (de && depois) { arq.nomes.set(nome, { de, nome: depois[1] ?? '*', cjs: true }); if (m[1]) arq.exps.set(nome, { local: nome }); continue; }
        poe(nome, decl(arq, nome, a, b, { tipo: 'valor', v }), m[1]);
      }
    } else if ((m = /^export\s+default\s+/.exec(t))) {
      const a = i + m[0].length, b = esq[fim - 1] === ';' ? fim - 1 : fim, so = esq.slice(a, b).trim();
      if (/^[\w$]+$/.test(so)) arq.exps.set('default', { local: so }); else poe('', decl(arq, '', i, fim, { tipo: 'valor', v: [a, b] }), true, true);
    } else if ((m = /^(?:module\.)?exports(?:\.([\w$]+))?\s*=\s*/.exec(t))) {
      const a = i + m[0].length, b = esq[fim - 1] === ';' ? fim - 1 : fim, so = esq.slice(a, b).trim(), nome = m[1] ?? 'default';
      if (/^[\w$]+$/.test(so)) arq.exps.set(nome, { local: so }); else { const d = decl(arq, '', a, b, { tipo: 'valor', v: [a, b] }); arq.decls.push(d); arq.exps.set(nome, { decl: d }); }
    } else if ((m = /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(interface|type)\s+([\w$]+)/.exec(t))) {
      const a = i + m[0].length, b = m[1] === 'interface' ? esq.indexOf('{', a) : igualEm(esq, a, fim) + 1, v = b > 0 && b < fim ? espaco(esq, b, fim) : -1, f = esq[v] === '{' ? fecha(esq, v) : -1;
      if (v > 0) arq.tipos.set(m[2], { arq, nome: m[2], corpo: f > 0 ? [v + 1, f] : undefined, igual: m[1] === 'type' ? [v, esq[fim - 1] === ';' ? fim - 1 : fim] : undefined, herda: m[1] === 'interface' ? /\bextends\b([\s\S]*)/.exec(esq.slice(a, v))?.[1] ?? '' : '' });
    } else if (!/^(?:export\s+)?(?:declare\s+)?(?:namespace|module)\s+[\w$'"]/.test(t)) arq.soltos.push([i, fim]);
    i = fim;
  }
}

/** @Nome e @Nome(…) antes de uma classe ou de um método. */
function pulaEnfeites(s, i, fim) {
  while (s[i] === '@') {
    const m = /^@[\w$.]+\s*/.exec(s.slice(i, i + 80));
    if (!m) break;
    i += m[0].length;
    if (s[i] === '(') { const k = fecha(s, i); if (k < 0) break; i = k + 1; }
    i = espaco(s, i, fim);
  }
  return i;
}
/** Métodos de uma classe e chaves de um objeto, cada um como uma declaração menor. */
function filhosDe(d) {
  if (d.filhos !== undefined) return d.filhos;
  d.filhos = null;
  const { arq } = d, s = arq.esq;
  if (arq.lang === 'py') { d.filhos = filhosPy(d); return d.filhos; }
  if (d.tipo === 'classe') {
    const b = s.indexOf('{', d.em ?? d.ini), f = b < 0 ? -1 : fecha(s, b, d.fim - b + 1);
    if (f < 0) return null;
    const r = new Map();
    for (let i = espaco(s, b + 1, f); i < f; i = espaco(s, i, f)) {
      const ini = i;
      i = pulaEnfeites(s, i, f);
      const m = /^(?:(?:public|private|protected|static|async|readonly|override|abstract|get|set|declare)\s+)*\*?\s*(#?[\w$]+)\s*[?!]?\s*/.exec(s.slice(i, Math.min(f, i + 200)));
      let fim;
      if (m && (s[i + m[0].length] === '(' || s[i + m[0].length] === '<')) { const c = corpoDe(s, i + m[0].length, f), g = c < 0 ? -1 : fecha(s, c, f - c + 1); fim = g < 0 ? fimComando(s, i, f) : g + 1; } else fim = fimComando(s, i, f);
      fim = Math.max(i + 1, fim);
      const acesso = m && /(?:^|\s)(get|set)\s+#?[\w$]+\s*$/.exec(m[0])?.[1];
      if (m && !(acesso === 'set' && r.has(m[1]))) { const ig = '(<'.includes(s[i + m[0].length]) ? -1 : igualEm(s, i, fim); r.set(m[1], decl(arq, m[1], ini, fim, { pai: d, get: acesso === 'get', tipo: ig >= 0 ? 'valor' : '(<'.includes(s[i + m[0].length]) ? 'funcao' : 'campo', ...(ig < 0 ? {} : { v: [espaco(s, ig + 1, fim), s[fim - 1] === ';' ? fim - 1 : fim] }) })); }
      i = fim;
    }
    d.filhos = r;
  } else if (d.v) {
    const a = espaco(s, d.v[0], d.v[1]);
    let b = a;
    const casca = /^(?:Object\.freeze\s*)?\(\s*/.exec(s.slice(a, a + 60));
    if (casca && s[a + casca[0].length] === '{') b = a + casca[0].length;
    if (s[b] !== '{') return null;
    const f = fecha(s, b, d.v[1] - b + 1);
    if (f < 0) return null;
    d.filhos = chaves(arq, b + 1, f, d);
  }
  return d.filhos;
}
function chaves(arq, ini, fim, pai) {
  const { esq: s, cod } = arq, r = new Map();
  for (const [a, b] of partes(s, ini, fim)) {
    const t = s.slice(a, Math.min(b, a + 200)), q = /^(['"])[^'"]*\1\s*:/.exec(t), m = q ? null : /^(?:(?:async|get|set)\s+(?=[\w$[]))?\*?\s*([\w$]+)\s*/.exec(t);
    if (q) { const nome = cod.slice(a + 1, a + q[0].lastIndexOf(q[1])), v = espaco(s, a + q[0].length, b); r.set(nome, decl(arq, nome, a, b, { pai, tipo: 'valor', v: [v, b] })); continue; }
    if (!m) continue;
    const c = s[a + m[0].length];
    if (c === ':') r.set(m[1], decl(arq, m[1], a, b, { pai, tipo: 'valor', v: [espaco(s, a + m[0].length + 1, b), b] }));
    else if (c === '(' || c === '<') r.set(m[1], decl(arq, m[1], a, b, { pai, tipo: 'funcao', get: /^get\s/.test(t) }));
    else r.set(m[1], decl(arq, m[1], a, b, { pai, tipo: 'valor', v: [a, b], curto: true }));
  }
  return r;
}

/* ---------- De quem é um nome ---------- */
const EXT = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.vue', '.svelte', '/index.ts', '/index.tsx', '/index.js', '/index.jsx', '/index.mjs', '/index.cjs', '/index.vue'];
/** "npm:openai@5", "https://esm.sh/stripe@14/x" e "node:fs/promises" viram o nome do pacote. */
function nomeDoPacote(e) {
  const t = e.replace(/^(?:npm|jsr|node):/, '').replace(/^https?:\/\/(?:esm\.sh|cdn\.skypack\.dev|deno\.land\/x|cdn\.jsdelivr\.net\/npm|unpkg\.com)\//, '').replace(/^v\d+\//, '');
  const p = t.split('/'), nome = t[0] === '@' ? `${p[0]}/${(p[1] ?? '').replace(/@.*$/, '')}` : p[0].replace(/(.)@.*$/, '$1');
  return { pacote: nome, sub: p.slice(t[0] === '@' ? 2 : 1).join('/') };
}
const jsonSolto = (src) => { try { return JSON.parse(src); } catch { try { return JSON.parse(mascara(src).cod.replace(/,(\s*[}\]])/g, '$1')); } catch { return undefined; } } };

function criarResolve(textos) {
  const tem = (c) => (textos.has(c) ? c : undefined), acha = (base) => {
    for (const e of EXT) { const c = tem(base + e); if (c && (e || JS.test(c) || /\.json$/.test(c))) return c; }
    const semJs = base.replace(/\.([cm]?)jsx?$/, '');
    if (semJs !== base) for (const e of ['.ts', '.tsx', '.mts', '.cts']) if (tem(semJs + e)) return semJs + e;
    return undefined;
  };
  const pacotes = [], atalhos = [];
  for (const [c, src] of textos) {
    if (/(?:^|\/)package\.json$/.test(c)) { const j = jsonSolto(src) ?? {}; pacotes.push({ dir: pasta(c), nome: j.name, main: j.main, deps: { ...j.dependencies, ...j.devDependencies, ...j.peerDependencies } }); }
    if (/(?:^|\/)(?:tsconfig(?:\.\w+)?|jsconfig)\.json$/.test(c)) {
      const o = jsonSolto(src)?.compilerOptions, base = junta(pasta(c), o?.baseUrl ?? '.');
      for (const [k, v] of Object.entries(o?.paths ?? {})) for (const x of Array.isArray(v) ? v : []) atalhos.push({ dir: pasta(c), k: k.replace(/\*$/, ''), estrela: k.endsWith('*'), para: junta(base, String(x).replace(/\*$/, '')) });
      if (o?.baseUrl) atalhos.push({ dir: pasta(c), k: '', estrela: true, para: base });
    }
  }
  pacotes.sort((a, b) => b.dir.length - a.dir.length); atalhos.sort((a, b) => b.dir.length - a.dir.length || b.k.length - a.k.length);
  const dentro = (c, dir) => !dir || c.startsWith(`${dir}/`), dono = (c) => pacotes.find((p) => dentro(c, p.dir)), memo = new Map();
  function resolve(de, e) {
    if (e[0] === '.') return acha(junta(pasta(de), e));
    for (const a of atalhos) if (dentro(de, a.dir) && (a.estrela ? e.startsWith(a.k) : e === a.k)) { const c = acha(junta(a.para, a.estrela ? e.slice(a.k.length) : '')); if (c) return c; }
    const raiz = dono(de)?.dir ?? '', padrao = /^[@~]\//.test(e) ? ['src', '', 'app'].map((x) => junta(raiz, x, e.slice(2))) : e.startsWith('$lib/') ? [junta(raiz, 'src/lib', e.slice(5))] : e[0] === '/' ? [junta(raiz, e)] : [];
    for (const p of padrao) { const c = acha(p); if (c) return c; }
    // Outro pacote do mesmo repositório.
    const irmao = pacotes.find((p) => p.nome && (e === p.nome || e.startsWith(`${p.nome}/`)));
    if (irmao) { const resto = e.slice(irmao.nome.length + 1); for (const x of resto ? [resto, `src/${resto}`] : [irmao.main ?? 'src/index', 'src/index', 'index', 'src/main', 'lib/index']) { const c = acha(junta(irmao.dir, x)); if (c) return c; } }
    return undefined;
  }
  return { pacotes, dono, resolve: (de, e) => { const k = `${pasta(de)}|${e}`; if (!memo.has(k)) memo.set(k, resolve(de, e)); return memo.get(k); } };
}

/** O que um arquivo exporta com esse nome: uma declaração, um módulo inteiro ou um pacote de fora. */
function exportado(S, arq, nome, prof = 0) {
  if (prof > 8) return undefined;
  if (nome === '*') return { modulo: arq };
  if (arq.lang === 'py') return nomeDe(S, arq, nome, prof + 1);
  const e = arq.exps.get(nome);
  if (e) return e.decl ?? (e.local ? nomeDe(S, arq, e.local, prof + 1) : doModulo(S, arq, e.de, e.nome, prof + 1));
  for (const de of arq.tudo) { const x = doModulo(S, arq, de, nome, prof + 1); if (x && !x.pacote) return x; }
  // module.exports = { a, b }
  const p = arq.exps.get('default')?.decl;
  return p ? filhosDe(p)?.get(nome) : undefined;
}
function doModulo(S, arq, de, nome, prof) {
  const c = S.resolve(arq.caminho, de), m = c && S.abre(c);
  // O cliente do Prisma pode ser gerado dentro do projeto (e nem estar guardado nele).
  if (nome === 'PrismaClient' && S.modelos.size) return { pacote: '@prisma/client', nome };
  if (m) { if (nome === '*' && m.exps.get('default') && !m.exps.has('__esModule') && m.exps.size === 1 && !m.tudo.length) return exportado(S, m, 'default', prof); return exportado(S, m, nome, prof); }
  // "/vite.svg" vem da pasta public (ou da raiz do Vite) e "./x" vem do projeto: nenhum dos dois é um pacote de fora.
  const p = c || de[0] === '.' ? undefined : nomeDoPacote(de);
  return p?.pacote ? { ...p, nome } : undefined;
}
/** Um nome dentro de um arquivo. */
function nomeDe(S, arq, nome, prof = 0) {
  const x = arq.nomes.get(nome);
  if (!x || prof > 8) return undefined;
  return x.decl ?? (arq.lang === 'py' ? doPy(S, arq, x, prof + 1) : doModulo(S, arq, x.de, x.nome, prof + 1));
}
/** Um tipo pelo nome: a interface ou o apelido escrito no projeto, ou { classe }. */
function tipoDe(S, arq, nome, prof = 0) {
  if (prof > 8 || arq.lang !== 'js') return undefined;
  const t = arq.tipos.get(nome), c = arq.nomes.get(nome), e = arq.exps.get(nome);
  if (t) return t;
  if (c?.decl) return c.decl.tipo === 'classe' ? { classe: c.decl } : undefined;
  const vai = (de, n) => { const x = S.resolve(arq.caminho, de), m = x && S.abre(x); if (!m) return undefined; if (n === 'default') { const d = m.exps.get('default'); return d?.decl?.tipo === 'classe' ? { classe: d.decl } : d?.local ? tipoDe(S, m, d.local, prof + 1) : undefined; } return tipoDe(S, m, n, prof + 1); };
  const i = arq.nomesTipo.get(nome) ?? (c?.de ? c : undefined) ?? (e?.de ? e : undefined);
  if (i) return vai(i.de, i.nome);
  if (e?.local && e.local !== nome) return tipoDe(S, arq, e.local, prof + 1);
  for (const de of arq.tudo) { const x = vai(de, nome); if (x) return x; }
  return undefined;
}

/** Python: "from a.b import c" é um nome dentro de a/b.py ou o arquivo a/b/c.py. */
function doPy(S, arq, x, prof) {
  const nivel = /^\.*/.exec(x.de)[0].length, resto = x.de.slice(nivel).split('.').filter(Boolean);
  let dir = pasta(arq.caminho);
  const acha = (p) => [`${p}.py`, `${p}/__init__.py`].map((c) => c.replace(/^\//, '')).find((c) => S.tem(c)), bases = [];
  if (nivel) { for (let i = 1; i < nivel; i++) dir = pasta(dir); bases.push(dir); } else for (;; dir = pasta(dir)) { bases.push(dir, junta(dir, 'src')); if (!dir) break; }
  for (const b of bases) {
    const p = junta(b, ...resto), mod = resto.length ? acha(p) : undefined;
    if (x.nome === '*') { if (mod) return { modulo: S.abre(mod) }; continue; }
    const m = mod && S.abre(mod), y = m && nomeDe(S, m, x.nome, prof + 1);
    if (y) return y;
    const sub = acha(junta(p, x.nome));
    if (sub) return { modulo: S.abre(sub) };
    if (mod) return undefined;
  }
  return nivel ? undefined : { pacote: resto[0], sub: resto.slice(1).join('.'), nome: x.nome };
}

/* ---------- Abrir um arquivo ---------- */
function abrir(caminho, src) {
  const arq = { caminho, src, lang: PY.test(caminho) ? 'py' : 'js', els: [] };
  if (arq.lang === 'py') { Object.assign(arq, mascaraPy(src)); lerPy(arq); }
  else {
    const vue = /\.(?:vue|svelte)$/i.test(caminho), m = mascara(vue ? soScript(src) : src);
    arq.cod = m.cod; arq.esq = m.esq;
    if (/\.(?:[jt]sx|js|mjs)$/i.test(caminho)) Object.assign(arq, telaJsx(m.esq));
    arq.servidor = /^\s*(?:['"]use strict['"];?\s*)?['"]use server['"]/.test(src); arq.cliente = /^\s*(?:['"]use strict['"];?\s*)?['"]use client['"]/.test(src);
    lerModulo(arq);
  }
  arq.lin = linhas(src);
  return arq;
}
const linhaDe = (arq, pos) => linhaEm(arq.lin, pos);
/** Arquivo, linha e a linha escrita: a prova de uma ligação. Chave e senha escritas no código não saem daqui. */
function prova(arq, pos) {
  const linha = linhaDe(arq, pos), a = arq.lin[linha - 1], b = arq.src.indexOf('\n', a), t = semSegredo(arq.src.slice(a, b < 0 ? undefined : b).trim());
  return { arquivo: arq.caminho, linha, trecho: t.length > 160 ? `${t.slice(0, 159)}…` : t };
}

module.exports = { JS, PY, FORA, NOME, pasta, junta, espaco, atras, acabou, fimComando, corpoDe, igualEm, desmonta, lerModulo, filhosDe, chaves, decl, criarResolve, jsonSolto, nomeDoPacote, exportado, nomeDe, tipoDe, abrir, linhaDe, prova };
