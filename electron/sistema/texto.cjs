/**
 * Por dentro (0.43) · leitura do texto do código, sem entender ainda o que ele faz.
 * mascara() devolve duas cópias do arquivo com o MESMO tamanho (a posição de cada letra não muda):
 * - cod: sem os comentários (os textos entre aspas ficam);
 * - esq: o esqueleto, sem comentários e sem o que está entre aspas. É nele que se contam chaves e nomes.
 */

/** Troca por espaços, mantendo as quebras de linha. */
const branco = (t) => t.replace(/[^\n\r]/g, ' ');

/** Antes de uma barra vem algo que só faz sentido se ela abrir uma expressão regular? */
function abreRegex(src, i) {
  let k = i - 1;
  while (k >= 0 && (src[k] === ' ' || src[k] === '\t' || src[k] === '\n' || src[k] === '\r')) k--;
  if (k < 0) return true;
  if ('(,=:[!&|?;+-*%~^{'.includes(src[k])) return true;
  return /[a-z]/.test(src[k]) && /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do|await|yield)$/.test(src.slice(Math.max(0, k - 10), k + 1));
}

/** JavaScript, TypeScript, Vue e Svelte. */
function mascara(src) {
  const n = src.length;
  let cod = '', esq = '', ult = 0, i = 0, prof = 0;
  const pilha = [];
  const solta = (ate) => { if (ate > ult) { const t = src.slice(ult, ate); cod += t; esq += t; ult = ate; } };
  const some = (de, ate) => { solta(de); const t = branco(src.slice(de, ate)); cod += t; esq += t; ult = ate; };
  const soTexto = (de, ate) => { solta(de); cod += src.slice(de, ate); esq += branco(src.slice(de, ate)); ult = ate; };
  /** Dentro de uma crase, até fechar ou até abrir um ${ (que volta a ser código). */
  const crase = (de) => {
    let j = de;
    while (j < n && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
    j = Math.min(j, n);
    soTexto(de, j);
    if (j >= n) return n;
    if (src[j] === '`') return j + 1;
    pilha.push(prof);
    return j + 2;
  };
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/' && src[i - 1] !== ':') { let j = src.indexOf('\n', i); if (j < 0) j = n; some(i, j); i = j; continue; }
    if (c === '/' && src[i + 1] === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; some(i, j); i = j; continue; }
    if (c === '"' || c === "'") {
      // letra colada na aspa é apóstrofo no texto da tela (Don't, d'água), não começo de texto
      if (/[\wÀ-ÿ]/.test(src[i - 1] ?? '')) { i++; continue; }
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      if (src[j] === c) { soTexto(i + 1, j); i = j + 1; } else i++;
      continue;
    }
    if (c === '`') { i = crase(i + 1); continue; }
    if (c === '{') { prof++; i++; continue; }
    if (c === '}') { if (pilha.length && pilha[pilha.length - 1] === prof) { pilha.pop(); i = crase(i + 1); } else { prof--; i++; } continue; }
    if (c === '/' && abreRegex(src, i)) {
      let j = i + 1, lista = false;
      while (j < n && src[j] !== '\n') { const d = src[j]; if (d === '\\') { j += 2; continue; } if (d === '[') lista = true; else if (d === ']') lista = false; else if (d === '/' && !lista) break; j++; }
      if (src[j] === '/') { some(i + 1, j); i = j + 1; continue; }
    }
    i++;
  }
  solta(n);
  return { cod, esq };
}

/**
 * JSX: tira do esqueleto o texto que aparece na tela (as etiquetas e o que está entre { } continuam código) e devolve os
 * elementos: { nome, ini, abre (fim da etiqueta de abertura), fecha (começo da de fechamento), fim }.
 */
function telaJsx(esq) {
  const n = esq.length, els = [], pilha = [];
  let e = 'codigo', prof = 0, saida = '', ult = 0, i = 0, texto = -1;
  const entra = (novo) => { pilha.push([e, prof]); e = novo; prof = 0; };
  const sai = () => { [e, prof] = pilha.pop() ?? ['codigo', 0]; };
  const abertos = [];
  const comecaTag = () => { const m = /^[\w$.:-]*/.exec(esq.slice(i + 1, i + 80)); const el = { nome: m[0], ini: i, abre: -1, fecha: -1, fim: -1 }; els.push(el); abertos.push(el); entra('tag'); i += 1 + m[0].length; };
  const acaba = () => { const el = abertos.pop(); if (el) { el.fim = i + 1; if (el.abre < 0) el.abre = i + 1; if (el.fecha < 0) el.fecha = el.abre; } sai(); };
  while (i < n) {
    const c = esq[i];
    if (e === 'codigo') {
      if (c === '{') prof++;
      else if (c === '}') { if (prof === 0 && pilha.length) { sai(); i++; continue; } prof--; }
      else if (c === '<' && /[A-Za-z_$>]/.test(esq[i + 1] ?? '') && podeSerTag(esq, i)) { comecaTag(); continue; }
    } else if (e === 'tag') {
      if (c === '{') { entra('codigo'); i++; continue; }
      if (c === '>' && esq[i - 1] !== '=') { if (esq[i - 1] === '/') acaba(); else { const el = abertos[abertos.length - 1]; if (el) el.abre = i + 1; e = 'filhos'; } }
    } else if (e === 'fechando') { if (c === '>') { e = 'filhos'; acaba(); } }
    else {
      const sinal = c === '{' || (c === '<' && /[\w$>/]/.test(esq[i + 1] ?? ''));
      if (!sinal) { if (texto < 0) texto = i; i++; continue; }
      if (texto >= 0) { saida += esq.slice(ult, texto) + branco(esq.slice(texto, i)); ult = i; texto = -1; }
      if (c === '{') entra('codigo');
      else if (esq[i + 1] === '/') { const el = abertos[abertos.length - 1]; if (el) el.fecha = i; e = 'fechando'; }
      else { comecaTag(); continue; }
    }
    i++;
  }
  // Não fechou (arquivo estranho): melhor não esconder nada.
  if (e !== 'codigo' || pilha.length) return { esq, els: els.filter((x) => x.fim > 0) };
  return { esq: saida + esq.slice(ult), els };
}
/** Um "<" só abre etiqueta onde caberia um valor; depois de um nome ele é comparação ou tipo. */
function podeSerTag(esq, i) {
  if (/^<[\w$]+\s*(?:,|extends\b)/.test(esq.slice(i, i + 60))) return false;
  let k = i - 1;
  while (k >= 0 && /\s/.test(esq[k])) k--;
  if (k < 0) return true;
  if ('(,=:?&|{[;>!'.includes(esq[k])) return esq[k] !== '>' || esq[k - 1] === '=';
  return /(?:^|[^\w$.])(?:return|default|case|yield|await|else)$/.test(esq.slice(Math.max(0, k - 8), k + 1));
}

/** Python: # comentário, aspas simples e aspas triplas. */
function mascaraPy(src) {
  const n = src.length;
  let cod = '', esq = '', ult = 0, i = 0;
  const solta = (ate) => { if (ate > ult) { const t = src.slice(ult, ate); cod += t; esq += t; ult = ate; } };
  while (i < n) {
    const c = src[i];
    if (c === '#') { let j = src.indexOf('\n', i); if (j < 0) j = n; solta(i); const t = branco(src.slice(i, j)); cod += t; esq += t; ult = j; i = j; continue; }
    if (c === '"' || c === "'") {
      const tres = src.startsWith(c + c + c, i); const fim = tres ? c + c + c : c;
      let j = i + fim.length;
      while (j < n && !src.startsWith(fim, j) && (tres || src[j] !== '\n')) j += src[j] === '\\' ? 2 : 1;
      j = Math.min(j, n);
      solta(i + fim.length); cod += src.slice(i + fim.length, j); esq += branco(src.slice(i + fim.length, j)); ult = j;
      i = Math.min(n, j + fim.length); continue;
    }
    i++;
  }
  solta(n);
  return { cod, esq };
}

/** SQL: -- e / * * / somem; o texto entre aspas fica (nele moram os corpos das funções). */
const mascaraSql = (src) => src.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, branco);

/** Vue e Svelte: só o que está em <script> é código; o resto vira espaço, sem mexer nas posições. */
function soScript(src) {
  const abre = /<script\b/gi, fim = /<\/script>/gi; let saida = '', ult = 0;
  while (abre.exec(src)) {
    const a = src.indexOf('>', abre.lastIndex) + 1; if (!a) break;
    fim.lastIndex = a; const z = fim.exec(src); if (!z) break; // sem fecho daqui em diante: nenhum outro <script> é inteiro
    saida += branco(src.slice(ult, a)) + src.slice(a, z.index); ult = z.index; abre.lastIndex = fim.lastIndex;
  }
  return saida + branco(src.slice(ult));
}

/** Onde cada linha começa. */
function linhas(src) { const l = [0]; for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) l.push(i + 1); return l; }
/** Número da linha (começa em 1) de uma posição. */
function linhaEm(l, pos) { let a = 0, b = l.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (l[m] <= pos) a = m; else b = m - 1; } return a + 1; }

/** Do que abre em i até o par que fecha; -1 se não fechar. */
function fecha(s, i, max = 60000) {
  let p = 0; const n = Math.min(s.length, i + max);
  for (let j = i; j < n; j++) { const c = s.charCodeAt(j); if (c === 40 || c === 91 || c === 123) p++; else if (c === 41 || c === 93 || c === 125) { if (--p === 0) return j; } }
  return -1;
}
/** Separa o que há entre (ini, fim) pelas vírgulas de fora: [[ini, fim], …] sem os espaços das pontas. */
function partes(esq, ini, fim) {
  const r = []; let p = 0, a = ini;
  const poe = (b) => { let x = a, y = b; while (x < y && /\s/.test(esq[x])) x++; while (y > x && /\s/.test(esq[y - 1])) y--; if (y > x) r.push([x, y]); };
  for (let j = ini; j < fim; j++) {
    const c = esq.charCodeAt(j);
    if (c === 40 || c === 91 || c === 123) p++; else if (c === 41 || c === 93 || c === 125) p--;
    else if (c === 44 && p === 0) { poe(j); a = j + 1; }
  }
  poe(fim);
  return r;
}

/** Valor que parece chave ou senha não sai daqui, nem dentro do trecho mostrado. */
const SEGREDO = /\b(?:sk|pk|rk|whsec)_(?:live_|test_)?[\w-]{12,}|\bsk-[\w-]{16,}|\bAIza[\w-]{20,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bxox[baprs]-[\w-]{10,}|\beyJ[\w-]{10,}\.[\w-]{6,}(?:\.[\w-]+)?|\bAKIA[0-9A-Z]{16}\b|\b[a-f0-9]{32,}\b|(?<=:\/\/[^\s:@/]{1,64}:)[^\s@/]{3,}(?=@)/gi;
const semSegredo = (t) => t.replace(SEGREDO, '•••');

module.exports = { mascara, telaJsx, mascaraPy, mascaraSql, soScript, linhas, linhaEm, fecha, partes, semSegredo, branco };
