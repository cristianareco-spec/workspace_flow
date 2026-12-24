/**
 * Por dentro (0.43) · o começo do endereço: um projeto servido em /loja/ tem todas as telas depois de /loja.
 *
 * Quem decide é quem monta o endereço de cada tela:
 *  - tela escrita nas rotas (React Router, Vue Router, TanStack, wouter): o roteador. `basename`, `basepath` ou
 *    `createWebHistory('/loja/')`. Sem nada escrito, o roteador serve na raiz, e a configuração não muda isso.
 *    Quando o roteador diz que segue o empacotador (`import.meta.env.BASE_URL`), vale o `base` do Vite ou o
 *    `publicPath` do Vue CLI da pasta do projeto;
 *  - tela que vem da pasta (Next, Nuxt, SvelteKit, React Router no modo framework): a configuração do framework.
 *    `basePath`, `app.baseURL`, `kit.paths.base`, `basename`;
 *  - página solta (.html, projeto sem rotas): o `base` do Vite ou o `publicPath` do Vue CLI.
 *
 * Só vale texto fixo. Uma conta, uma variável, um "se", duas respostas possíveis, um objeto espalhado por cima: em
 * todos esses casos só se sabe com o projeto rodando, e o trama não adivinha. O começo só existe quando todas as telas
 * do projeto têm o mesmo; senão fica vazio.
 */
const { mascara, fecha, partes } = require('./texto.cjs');

const CONFIG = /(?:^|\/)(next|vite|svelte|nuxt|vue|react-router)\.config\.[cm]?[jt]s$/;
const LONGE = /(?:^|\/)(?:node_modules|dist|build|out|coverage|vendor|target|release|\.[^/]+|__tests__|__mocks__|tests?|e2e|cypress|playwright|stories|storybook|fixtures|mocks?)\//i;
const MAX_CONFIG = 400 * 1024, MAX_PASSOS = 120, MAX_FUNDO = 8;
/** Onde o começo está escrito em cada configuração. Mais de um caminho: versões diferentes do mesmo framework. */
const ONDE = { next: [['basePath']], vite: [['base']], vue: [['publicPath']], svelte: [['kit', 'paths', 'base']], nuxt: [['app', 'baseURL'], ['router', 'base']], 'react-router': [['basename']] };
/** Vite e Vue CLI servem o que o roteador monta; os outros montam os endereços eles mesmos. */
const familia = (tipo) => (tipo === 'vite' || tipo === 'vue' ? 'empacotador' : 'framework');
const eConfig = (c) => CONFIG.test(c) && !LONGE.test(c);

/** '/loja/' → '/loja'. Só pastas com letras, números, ponto, traço e til. Qualquer outra coisa não é começo. */
function limpo(v) {
  const x = String(v ?? '').trim(), t = x.length > 200 ? '' : x.replace(/\/+$/, ''); // o tamanho vem antes: milhares de barras prendiam a leitura
  return t.length <= 80 && /^(?:\/[\w.~-]+)+$/.test(t) && !t.split('/').some((p) => p === '.' || p === '..') ? t : '';
}
const pula = (s, i, fim = s.length) => { while (i < fim && /\s/.test(s[i])) i++; return i; };
const recua = (s, i, ini = 0) => { while (i > ini && /\s/.test(s[i - 1])) i--; return i; };

/** O texto fixo escrito em [a, b): 'x', "x" ou `x` sem ${ }, e mais nada em volta. Sem resposta para todo o resto. */
function textoFixo(esq, cod, a, b) {
  const i = pula(esq, a, b), f = recua(esq, b, i) - 1, q = esq[i];
  if (f <= i || (q !== '"' && q !== "'" && q !== '`') || esq[f] !== q || esq.indexOf(q, i + 1) !== f) return undefined;
  return esq.slice(i + 1, f).includes('${') ? undefined : cod.slice(i + 1, f);
}
/** O roteador diz que segue o empacotador? `import.meta.env.BASE_URL` (Vite) e `process.env.BASE_URL` (Vue CLI), com ou sem tirar a barra do fim. */
const SEGUE = /^(?:import\.meta\.env|process\.env)\.BASE_URL(?:\.replace\(\/\\\/\+?\$\/,(['"])\1\))?$/;
/** `src`: o texto como está no arquivo (na cópia sem comentários, o miolo de uma expressão regular some). */
const segue = (src, a, b) => SEGUE.test(src.slice(a, b).replace(/\s+/g, ''));

/**
 * As chaves escritas direto num objeto { … }, que vai de `a` (depois da chave que abre) a `b` (a chave que fecha).
 * `valor(nome)`: { ausente } quando a chave não existe ali, { v: [início, fim] } quando o valor está escrito, e
 * { incerto } quando não dá para saber: chave repetida, atalho (`base`), função, ou um objeto espalhado (`...outro`)
 * e uma chave calculada (`[nome]`) que vêm depois e podem trocar o valor.
 */
function chavesDe(esq, cod, a, b) {
  const itens = new Map(); let ordem = 0, mexe = -1;
  const poe = (nome, v) => { ordem++; itens.set(nome, itens.has(nome) ? { ordem } : { ordem, v }); };
  for (const [x, y] of partes(esq, a, b)) {
    const c = esq[x];
    // um objeto espalhado ou uma chave calculada: o que veio antes pode ter sido trocado
    if (c === '.' || c === '[') { mexe = Math.max(mexe, ++ordem); continue; }
    let nome, i;
    if (c === '"' || c === "'" || c === '`') { const f = esq.indexOf(c, x + 1); if (f < 0 || f >= y) { mexe = Infinity; continue; } nome = cod.slice(x + 1, f); i = f + 1; if (nome.includes('\\')) { mexe = Math.max(mexe, ++ordem); continue; } }
    else { const m = /^[\w$]+/.exec(esq.slice(x, Math.min(y, x + 120))); if (!m) { mexe = Infinity; continue; } nome = m[0]; i = x + m[0].length; }
    i = pula(esq, i, y);
    if (esq[i] === ':') { poe(nome, [pula(esq, i + 1, y), y]); continue; }
    // atalho (`base`), função (`base() {}`), ou uma palavra antes do nome (`get base() {}`, `async base() {}`)
    const depois = /^(?:[\w$]+\s+)*\*?\s*([\w$]+)\s*\(/.exec(esq.slice(x, Math.min(y, x + 160)));
    poe(i >= y ? nome : depois?.[1] ?? nome, undefined);
    // escrito de um jeito que não é nenhum desses: daqui não dá para confiar em nenhuma chave
    if (i < y && !depois) mexe = Infinity;
  }
  return {
    valor(nome) { const k = itens.get(nome); return !k ? (mexe >= 0 ? { incerto: true } : { ausente: true }) : k.v && k.ordem > mexe ? { v: k.v } : { incerto: true }; },
    tem: (nome) => itens.has(nome),
  };
}

/* ---------- A configuração do projeto, lida como texto ---------- */
const NAO_SEI = undefined;
/** Depois de uma construção que acabou em `f`: o que vem em seguida faz parte da mesma conta? */
function acabou(L, f, b) {
  const s = L.esq, d = pula(s, f + 1, b ?? s.length);
  if (d >= (b ?? s.length)) return true;
  const resto = s.slice(d, d + 14);
  if (/^(?:as|satisfies)\s/.test(resto)) return true;
  return b === undefined && !/^[.?|&+\-*/%([=<>!^~,:]|^(?:instanceof|in)\b/.test(resto);
}
/** Funções que juntam dois objetos num só: o segundo pode trocar o que o primeiro diz. */
const JUNTA = /(?:merge|assign|defu|extend|override|compose\w*Config)/i;
const palavraAntes = (s, i) => /([A-Za-z_$][\w$]*)\s*$/.exec(s.slice(Math.max(0, i - 40), i))?.[1] ?? '';

/**
 * Os objetos que a conta escrita a partir de `a` pode valer: uma lista de [início, fim] do miolo de cada objeto.
 * `b`: onde a conta acaba, quando se sabe. Sem resposta quando não dá para ler como texto.
 */
function objetos(L, a, b, fundo) {
  const s = L.esq;
  if (fundo > MAX_FUNDO || ++L.passos > MAX_PASSOS) return NAO_SEI;
  let i = pula(s, a, b ?? s.length);
  for (let m; (m = /^async(?![\w$])\s*/.exec(s.slice(i, i + 40)));) i += m[0].length;
  const c = s[i];
  if (c === '{') { const f = fecha(s, i, MAX_CONFIG); return f < 0 || !acabou(L, f, b) ? NAO_SEI : [[i + 1, f]]; }
  if (c === '(') {
    const f = fecha(s, i, MAX_CONFIG); if (f < 0) return NAO_SEI;
    const seta = aSeta(s, f + 1);
    if (seta >= 0) return daSeta(L, seta, b, fundo);
    return acabou(L, f, b) ? objetos(L, i + 1, f, fundo + 1) : NAO_SEI;
  }
  const m = /^[A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*/.exec(s.slice(i, i + 200));
  if (!m) return NAO_SEI;
  let j = pula(s, i + m[0].length, b ?? s.length);
  if (m[0] === 'function') return daFuncao(L, i, b, fundo);
  if (s.startsWith('=>', j)) return daSeta(L, j + 2, b, fundo);
  if (s[j] === '(') {
    // chamada: defineConfig({ … }), withX(config), withA(opções)(config). A configuração é o primeiro argumento da última.
    if (JUNTA.test(m[0])) return NAO_SEI;
    const lim = b ?? s.length;
    let f = fecha(s, j, MAX_CONFIG); if (f < 0) return NAO_SEI;
    for (let d = pula(s, f + 1, lim), voltas = 0; d < lim && s[d] === '(' && voltas < 6; d = pula(s, f + 1, lim), voltas++) { j = d; f = fecha(s, j, MAX_CONFIG); if (f < 0) return NAO_SEI; }
    if (!acabou(L, f, b)) return NAO_SEI;
    const arg = partes(s, j + 1, f).find(([x]) => /[A-Za-z_$({]/.test(s[x]));
    return arg ? objetos(L, arg[0], arg[1], fundo + 1) : NAO_SEI;
  }
  if (m[0].includes('.') || !acabou(L, i + m[0].length - 1, b)) return NAO_SEI;
  return doNome(L, m[0], fundo);
}
/** Depois de um ")" vem "=>" (com ou sem o tipo da resposta escrito)? Devolve onde o corpo começa. */
function aSeta(s, i) {
  let d = pula(s, i);
  if (s[d] === ':') { const m = /^:\s*[\w$.<>[\]| &,]{1,200}?\s*=>/.exec(s.slice(d, d + 260)); return m ? d + m[0].length : -1; }
  return s.startsWith('=>', d) ? d + 2 : -1;
}
/** Função de seta: o corpo é um bloco (vale o que os "return" devolvem) ou a própria conta. */
function daSeta(L, i, b, fundo) {
  const s = L.esq, d = pula(s, i, b ?? s.length);
  if (s[d] !== '{') return objetos(L, d, b, fundo + 1);
  const f = fecha(s, d, MAX_CONFIG);
  return f < 0 || !acabou(L, f, b) ? NAO_SEI : dosRetornos(L, d + 1, f, fundo);
}
/** function nome(…) { … } */
function daFuncao(L, i, b, fundo) {
  const s = L.esq, p = s.indexOf('(', i), f = p < 0 ? -1 : fecha(s, p, MAX_CONFIG);
  if (f < 0) return NAO_SEI;
  let d = pula(s, f + 1);
  if (s[d] === ':') { const m = /^:\s*[\w$.<>[\]| &,]{1,200}?\s*(?=\{)/.exec(s.slice(d, d + 260)); if (!m) return NAO_SEI; d += m[0].length; }
  const g = s[d] === '{' ? fecha(s, d, MAX_CONFIG) : -1;
  return g < 0 || !acabou(L, g, b) ? NAO_SEI : dosRetornos(L, d + 1, g, fundo);
}
/**
 * Tudo o que uma função pode devolver: cada "return" do corpo dela. Os blocos de "se", "caso", "para" e "tente" contam;
 * o que está dentro de outra função ou de um objeto, não. Um "return" sem nada, ou com uma conta, e não dá mais para saber.
 */
function dosRetornos(L, a, b, fundo) {
  const s = L.esq, out = [], pilha = [];
  let fechou = { em: -1, antes: '' }, achou = false;
  for (let i = a; i < b;) {
    const c = s[i];
    if (c === '(' || c === '[') { pilha.push(c === '(' ? palavraAntes(s, i) : ''); i++; continue; }
    if (c === ')' || c === ']') { fechou = { em: i, antes: pilha.pop() ?? '' }; i++; continue; }
    if (c === '{') {
      const p = recua(s, i, a) - 1, antes = p < a ? ';' : s[p];
      const bloco = !pilha.length && (antes === ')' ? fechou.em === p && /^(?:if|for|while|switch|catch|with|await)$/.test(fechou.antes)
        : antes === ';' || antes === ':' || antes === '{' || antes === '}' || /^(?:else|try|finally|do|catch)$/.test(palavraAntes(s, p + 1)));
      if (bloco) { i++; continue; }
      const f = fecha(s, i, MAX_CONFIG); if (f < 0 || f > b) return NAO_SEI;
      i = f + 1; continue;
    }
    if (c === 'r' && !pilha.length && s.startsWith('return', i) && !/[\w$.]/.test(s[i - 1] ?? '') && !/[\w$]/.test(s[i + 6] ?? '')) {
      const r = /^[^\S\n]*\n/.test(s.slice(i + 6, i + 400)) ? NAO_SEI : objetos(L, i + 6, undefined, fundo + 1); if (!r) return NAO_SEI;
      achou = true; out.push(...r); i += 6; continue;
    }
    i++;
  }
  return achou ? out : NAO_SEI;
}
/** Um nome: a constante ou a função que ele é, se o arquivo declara uma só e nunca mexe nela depois. */
function doNome(L, nome, fundo) {
  if (L.nomes.has(nome)) return L.nomes.get(nome);
  L.nomes.set(nome, NAO_SEI); // um nome que aponta para ele mesmo não dá a volta
  const r = doNomeLido(L, nome, fundo);
  L.nomes.set(nome, r);
  return r;
}
function doNomeLido(L, nome, fundo) {
  const s = L.esq, n = nome.replace(/\$/g, '\\$');
  if (new RegExp(`(?<![\\w$.])${n}\\s*(?:\\.\\s*[\\w$]+\\s*|\\[[^\\]\\n]{0,80}\\]\\s*){1,8}(?:[-+*/%|&^?]{0,2})=(?![=>])|\\bObject\\s*\\.\\s*assign\\s*\\(\\s*${n}(?![\\w$])`).test(s)) return NAO_SEI;
  const decl = [...s.matchAll(new RegExp(`(?<![\\w$.])(?:const|let|var)\\s+${n}(?![\\w$])\\s*(?::[^=;]{0,200})?=(?![=>])`, 'g'))];
  const func = [...s.matchAll(new RegExp(`(?<![\\w$.])(?:async\\s+)?function\\s*\\*?\\s*${n}\\s*\\(`, 'g'))];
  const soltas = [...s.matchAll(new RegExp(`(?<![\\w$.])${n}\\s*(?:[-+*/%|&^?]{0,2})=(?![=>])`, 'g'))];
  // trocada depois de declarada (`config = outra`): não dá para saber qual vale
  if (decl.length + func.length !== 1 || soltas.some((m) => !/(?:const|let|var)\s+$/.test(s.slice(Math.max(0, m.index - 12), m.index)))) return NAO_SEI;
  return decl.length ? objetos(L, decl[0].index + decl[0][0].length, undefined, fundo + 1) : daFuncao(L, func[0].index, undefined, fundo + 1);
}
/** O que o arquivo entrega como configuração: `export default …` ou `module.exports = …`, um só. */
function entregue(L) {
  const s = L.esq, a = [...s.matchAll(/(?<![\w$.])export\s+default\s+/g)], b = [...s.matchAll(/(?<![\w$.])module\s*\.\s*exports\s*=(?![=>])/g)];
  if (a.length + b.length !== 1 || /(?<![\w$.])(?:module\s*\.\s*)?exports\s*\.\s*[\w$]+\s*=(?![=>])|\bas\s+default\b/.test(s)) return NAO_SEI;
  const m = a[0] ?? b[0];
  return objetos(L, m.index + m[0].length, undefined, 0);
}
/** O valor de um caminho de chaves (kit → paths → base) dentro de um objeto: texto, '' quando não está escrito, ou sem resposta. */
function noCaminho(L, [a, b], caminho) {
  const k = chavesDe(L.esq, L.cod, a, b).valor(caminho[0]);
  if (k.ausente) return '';
  if (!k.v) return NAO_SEI;
  if (caminho.length === 1) { const t = textoFixo(L.esq, L.cod, k.v[0], k.v[1]); return t === undefined ? NAO_SEI : limpo(t); }
  const i = k.v[0], f = L.esq[i] === '{' ? fecha(L.esq, i, MAX_CONFIG) : -1;
  return f < 0 || recua(L.esq, k.v[1], i) - 1 !== f ? NAO_SEI : noCaminho(L, [i + 1, f], caminho.slice(1));
}
/** Onde abre o que está em volta da posição i: a chave, o colchete ou o parêntese. -1 quando nada está em volta, ou quando abre longe demais. */
function emVolta(s, i) {
  let p = 0;
  for (let j = i - 1, ate = Math.max(0, i - 20000); j >= ate; j--) { const c = s.charCodeAt(j); if (c === 41 || c === 93 || c === 125) p++; else if ((c === 40 || c === 91 || c === 123) && --p < 0) return j; }
  return -1;
}
/** Este objeto, escrito fora da configuração, pode entrar nela? É o que recebe outro por dentro, o que vai junto numa chamada, o que uma função devolve e o que também é entregue. */
function entraNela(L, i, f) {
  const s = L.esq, e = recua(s, i) - 1, volta = s[e] === ',' || s[e] === ':' ? emVolta(s, i) : -1;
  if (partes(s, i + 1, f).some(([x]) => s.startsWith('...', x))) return true;
  if (/(?:(?<![\w$.])return|=>\s*\()\s*$/.test(s.slice(Math.max(0, i - 60), i)) || /(?<![\w$])exports['"`]?\s*\]?\s*=\s*$/.test(L.cod.slice(Math.max(0, i - 60), i))) return true;
  if (s[e] === '(') return JUNTA.test(palavraAntes(s, e));
  return s[e] === ',' && s[volta] === '(';
}
/** Esta menção da chave, fora da configuração, pode trocar o valor escrito nela? */
function podeTrocar(L, m, chave, v) {
  const s = L.esq, a = recua(s, m.index) - 1, z = pula(s, m.index + m[0].length), solta = s[a] === '[' && s[z] === ']';
  if (m[1]) {
    const antes = s.slice(Math.max(0, m.index - 200), m.index);
    if (/(?<![\w$])(?:defineProperty|set)\s*\([^()]*,\s*$/.test(antes)) return true; // defineProperty(c, 'base', …)
    const d = solta ? pula(s, z + 1) : z;
    if (solta && (/^[-+*/%|&^?]{0,2}=(?![=>])/.test(s.slice(d, d + 4)) || /(?<![\w$.])delete\s[^;\n]*$/.test(antes))) return true; // c['base'] = …, delete c['base']
    if (s[d] !== ':') return false; // só o nome dela entre aspas, ou a leitura dela
  }
  if (!/[{,]/.test(s[solta ? recua(s, a) - 1 : a] ?? '')) return false; // let base: string, x ? base : y: não é a chave de um objeto
  let i = emVolta(s, solta ? a : m.index);
  if (i < 0) return true;
  for (let n = 0; n < MAX_FUNDO; n++) {
    if (s[i] !== '{') return false; // um parâmetro, uma lista
    const f = fecha(s, i, MAX_CONFIG); if (f < 0) return true;
    if (!n) {
      if (/^(?:=(?![=>])|\)\s*(?:\{|=>))/.test(s.slice(pula(s, f + 1), pula(s, f + 1) + 20))) return false; // const { base: raiz } = config: só lê
      const k = solta ? undefined : chavesDe(s, L.cod, i + 1, f).valor(chave).v, t = k && textoFixo(s, L.cod, k[0], k[1]);
      if (t !== undefined && limpo(t) === v) return false; // o mesmo valor
    }
    if (entraNela(L, i, f)) return true;
    if (s[recua(s, i) - 1] !== ':') return false;
    i = emVolta(s, i); if (i < 0) return true; // o objeto que está dentro de outro: vale o de fora
  }
  return true;
}
/**
 * O valor escrito na configuração pode ser trocado em outro ponto do arquivo? `outra.base = …`, `delete c.base`, ou outro
 * objeto com a mesma chave que entra na configuração: aí só se sabe com o projeto rodando. Ler a chave não troca nada,
 * nem escrevê-la com o mesmo valor, nem a de um objeto à parte (a opção de um plugin, o endereço de uma API).
 */
function trocadaFora(L, chave, objs, v) {
  const acha = (t, re) => [...t.matchAll(new RegExp(re, 'g'))].filter((m) => !objs.some(([a, b]) => m.index >= a && m.index < b));
  if (acha(L.esq, `\\.\\s*${chave}\\s*[-+*/%|&^?]{0,2}=(?![=>])|\\bdelete\\s[^;\\n]{0,120}?\\.\\s*${chave}(?![\\w$])`).length) return true;
  const l = [...acha(L.esq, `(?<![\\w$.])${chave}\\s*:`), ...acha(L.cod, `(['"\`])${chave}\\1`)];
  return l.length > 40 || l.some((m) => podeTrocar(L, m, chave, v));
}
/**
 * O começo que um arquivo de configuração diz: '/loja', ou vazio quando ele não diz, quando serve na raiz e quando
 * não dá para saber só lendo. Todas as respostas que a configuração pode dar têm de ser a mesma.
 */
function daConfig(c, src) {
  const tipo = CONFIG.exec(c)?.[1];
  if (!tipo || typeof src !== 'string' || src.length > MAX_CONFIG) return '';
  const L = { ...mascara(src), passos: 0, nomes: new Map() }, objs = entregue(L);
  if (!objs?.length) return '';
  const vistos = new Set();
  for (const o of objs) {
    const vs = ONDE[tipo].map((caminho) => noCaminho(L, o, caminho));
    if (vs.includes(NAO_SEI)) return '';
    const escritos = new Set(vs.filter(Boolean));
    if (escritos.size > 1) return '';
    vistos.add([...escritos][0] ?? '');
  }
  const v = vistos.size === 1 ? [...vistos][0] : '';
  return v && ONDE[tipo].some((caminho) => trocadaFora(L, caminho.at(-1), objs, v)) ? '' : v;
}

/* ---------- Juntando: o começo de cada tela, e o do projeto ---------- */
const pastaDe = (c) => (c.includes('/') ? c.slice(0, c.lastIndexOf('/')) : '');
/** O que as configurações de cada pasta dizem, por família. Lido só quando alguém pergunta. */
function configuracoes(textos) {
  let porPasta;
  const ler = () => {
    porPasta = new Map();
    for (const [c, src] of textos) {
      if (!eConfig(c)) continue;
      let v = ''; try { v = daConfig(c, src); } catch { /* arquivo estranho: sem começo */ }
      const d = pastaDe(c), f = familia(CONFIG.exec(c)[1]), p = porPasta.get(d) ?? {};
      porPasta.set(d, p); (p[f] ??= new Set()).add(v);
    }
  };
  /** A configuração mais perto do arquivo, subindo as pastas. Sem nenhuma, ou com duas que não combinam: vazio. */
  return (arquivo, f) => {
    if (!porPasta) ler();
    for (let d = pastaDe(String(arquivo ?? '')); ; d = pastaDe(d)) { const vs = porPasta.get(d)?.[f]; if (vs) return vs.size === 1 ? [...vs][0] : ''; if (!d) return ''; }
  };
}
/**
 * O começo do endereço das telas: '/loja', ou vazio quando o projeto é servido na raiz (ou quando não dá para saber).
 * `roteadores`: o que entradas.cjs leu de cada roteador do projeto ({ arquivo, v } com o texto escrito, { arquivo,
 * segue } quando ele segue o empacotador, só { arquivo } quando o valor é uma conta). `telas`: de onde veio cada tela
 * ({ arquivo, de: 'rota' | 'arquivo' | outra coisa }).
 */
function comecoDe(textos, { roteadores = [], telas = [] } = {}) {
  const config = configuracoes(textos);
  if (!telas.length) return config('', 'empacotador');
  let rota;
  const doRoteador = () => {
    const vs = new Set(roteadores.map((r) => (r.segue ? config(r.arquivo, 'empacotador') : limpo(r.v))));
    return vs.size === 1 ? [...vs][0] : '';
  };
  const vs = new Set();
  for (const t of telas) { vs.add(t.de === 'rota' ? (rota ??= doRoteador()) : config(t.arquivo, t.de === 'arquivo' ? 'framework' : 'empacotador')); if (vs.size > 1) return ''; }
  return [...vs][0] ?? '';
}

module.exports = { comecoDe, daConfig, eConfig, limpo, textoFixo, segue, chavesDe };
