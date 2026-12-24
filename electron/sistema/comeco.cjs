/**
 * Por dentro (0.43) · o começo do endereço: um projeto servido em /loja/ tem todas as telas depois de /loja.
 *
 * Vem de dois lugares, e só do que está escrito como texto fixo:
 *  - o roteador, no código (quem acha é entradas.cjs): `basename` do React Router, `createWebHistory('/loja/')` do
 *    Vue Router e `basepath` do TanStack;
 *  - a configuração do projeto: `base` do Vite, `basePath` do Next, `paths.base` do SvelteKit, `app.baseURL` do Nuxt,
 *    `publicPath` do Vue CLI e `basename` do React Router no modo framework.
 * O roteador ganha da configuração. O que vem de uma variável só se sabe com o projeto rodando, e dois valores diferentes
 * na mesma pasta são dois apps: nos dois casos o trama não adivinha, e o começo fica vazio.
 */
const { mascara } = require('./texto.cjs');

const CONFIG = /(?:^|\/)(next|vite|svelte|nuxt|vue|react-router)\.config\.[cm]?[jt]s$/;
const LONGE = /(?:^|\/)(?:node_modules|dist|build|out|coverage|vendor|target|release|\.[^/]+|__tests__|__mocks__|tests?|e2e|cypress|playwright|stories|storybook|fixtures|mocks?)\//i;
const MAX_CONFIG = 400 * 1024;
/** O arquivo de configuração que diz em que endereço o projeto é servido: na raiz do projeto, ou até duas pastas abaixo. */
const eConfig = (c) => CONFIG.test(c) && c.split('/').length <= 3 && !LONGE.test(c);

/** '/loja/' → '/loja'. Só pastas com letras, números, ponto, traço e til. Qualquer outra coisa não é começo. */
function limpo(v) {
  const t = String(v ?? '').trim().replace(/\/+$/, '');
  return t.length <= 80 && /^(?:\/[\w.~-]+)+$/.test(t) && !t.split('/').some((p) => p === '.' || p === '..') ? t : '';
}
const pula = (s, i) => { while (i < s.length && /\s/.test(s[i])) i++; return i; };
/** O texto fixo que começa em `i`. Sem resposta quando não é texto, ou quando é montado com outra coisa. */
function fixo(esq, cod, i) {
  const a = pula(esq, i), q = esq[a];
  if (q !== '"' && q !== "'" && q !== '`') return undefined;
  const f = esq.indexOf(q, a + 1);
  if (f < 0 || esq.slice(a + 1, f).includes('${')) return undefined;
  const d = esq[pula(esq, f + 1)];
  return d === '+' || d === '.' || d === '?' || d === '|' || d === '&' ? undefined : cod.slice(a + 1, f);
}
/** O que está escrito logo antes do "{" que contém a posição. */
function antesDoObjeto(esq, i) {
  let p = 0;
  for (let j = i - 1, n = Math.max(0, i - 20000); j >= n; j--) {
    const c = esq[j];
    if (c === '}' || c === ')' || c === ']') p++;
    else if (c === '{' || c === '(' || c === '[') { if (!p) return c === '{' ? esq.slice(Math.max(0, j - 80), j).trimEnd() : undefined; p--; }
  }
  return undefined;
}
/** A chave está direto no objeto da configuração, e não dentro de outra chave nem nas opções de um plugin? */
const DA_CONFIG = /(?:\bdefine\w*Config\s*\(|\bexport\s+default|\bmodule\.exports\s*=|=>\s*\(|\breturn|[^=!<>]=)$/;
const noAlto = (esq, i) => DA_CONFIG.test(antesDoObjeto(esq, i) ?? '');
/** A chave está dentro de `pai: { … }`? */
const filhaDe = (esq, i, pai) => new RegExp(`(?<![\\w$.])${pai}\\s*:$`).test(antesDoObjeto(esq, i) ?? '');

/** O começo que um arquivo de configuração diz. Vazio quando não diz, ou quando não está escrito como texto fixo. */
function daConfig(c, src) {
  const tipo = CONFIG.exec(c)[1], { cod, esq } = mascara(src);
  const acha = (nome, vale) => {
    for (const m of esq.matchAll(new RegExp(`(?<![\\w$.-])${nome}\\s*:`, 'g'))) { if (!vale(m.index)) continue; const v = fixo(esq, cod, m.index + m[0].length); if (v !== undefined) return limpo(v); }
    return '';
  };
  if (tipo === 'next') return acha('basePath', () => true);
  if (tipo === 'vite') return acha('base', (i) => noAlto(esq, i));
  if (tipo === 'vue') return acha('publicPath', (i) => noAlto(esq, i));
  if (tipo === 'svelte') return acha('base', (i) => filhaDe(esq, i, 'paths'));
  if (tipo === 'nuxt') return acha('baseURL', (i) => filhaDe(esq, i, 'app')) || acha('base', (i) => filhaDe(esq, i, 'router'));
  return acha('basename', (i) => noAlto(esq, i));
}

/**
 * O começo do endereço das telas: '/loja', ou vazio quando o projeto é servido na raiz (ou quando não dá para saber).
 * `doRoteador`: os textos que entradas.cjs achou no roteador do projeto.
 */
function comecoDe(textos, doRoteador = []) {
  const r = new Set([...doRoteador].map(limpo).filter(Boolean));
  if (r.size) return r.size === 1 ? [...r][0] : '';
  const c = new Set();
  for (const [f, src] of textos) if (eConfig(f) && typeof src === 'string' && src.length <= MAX_CONFIG) { let v = ''; try { v = daConfig(f, src); } catch { /* arquivo estranho: sem começo */ } if (v) c.add(v); }
  return c.size === 1 ? [...c][0] : '';
}

module.exports = { comecoDe, eConfig, limpo };
