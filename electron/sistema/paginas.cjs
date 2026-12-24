/**
 * Por dentro (0.43) · um site sem framework: cada página .html é uma tela, e o que leva de uma à outra são os fios.
 * Só entra quando o projeto não tem tela de framework: num app de React ou Vue, o index.html é só a casca.
 * Modelo de servidor ({% %}, <?php), pedaço de página e e-mail ficam de fora: o endereço deles não é o do arquivo.
 * O texto da página é só lido. Nada dela é executado.
 */
const { linhas, linhaEm, semSegredo } = require('./texto.cjs');
const { FORA } = require('./modulos.cjs');

const PAGINA = /\.html?$/i, MAX_PAGINAS = 300, MAX_PAGINA = 400 * 1024, MAX_LINKS = 400;
/** Pastas que não são o site: o que foi gerado, o que é de biblioteca e o que é modelo ou pedaço. */
const NAO_E_SITE = /(?:^|\/)(?:node_modules|dist|build|out|coverage|vendor|target|release|bin|obj|\.[^/]+|templates?|partials?|_?includes?|_?layouts?|e-?mails?|mailers?|newsletters?|snippets?|fragments?)\//i;
/** Marcas de quem monta a página no servidor: o arquivo não é servido como está. */
const MODELO = /\{%[\s\-+]|\{\{\s*[#>/]|<\?(?:php|=)|<%[=\s\-@#]|<#(?:include|if|list|assign)\b|\bth:(?:text|href|each|if)=/;
const INTEIRA = /<!doctype\s+html|<html[\s>]|<body[\s>]/i;
const ENTIDADE = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', middot: '·', laquo: '«', raquo: '»', copy: '©', reg: '®' };

/** O que se lê de um trecho de HTML: sem etiquetas, com as letras de verdade, num espaço só. */
const escrito = (s) => s.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<[^>]*>/g, ' ')
  .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi, (t, d, x, n) => { if (n) return ENTIDADE[n.toLowerCase()] ?? t; const c = d ? Number(d) : parseInt(x, 16); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ' '; })
  .replace(/\s+/g, ' ').trim();
const curto = (t, max) => (t.length > max ? `${t.slice(0, max - 1).trim()}…` : t);
/** O comentário some, e cada letra continua no lugar: a linha de um link não muda. */
const semComentario = (s) => s.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
const bonito = (s) => s.replace(/[-_]+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());

/** "sobre.html" → /sobre.html; "contato/index.html" → /contato/; "index.html" → /. */
const rotaDe = (c) => `/${c.replace(/(^|\/)index\.html?$/i, '$1')}`;
const nomeDoArquivo = (rota) => { const p = rota.split('/').filter(Boolean), u = p[p.length - 1]; return u ? bonito(u.replace(PAGINA, '')) : 'Início'; };
function nomeDa(src, rota) {
  const t = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(src), h = /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(src) ?? /<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/i.exec(src);
  return curto(escrito(t?.[1] ?? '') || escrito(h?.[1] ?? '') || nomeDoArquivo(rota), 80);
}
/** "Serviços | Oficina" e "Preços | Oficina": a marca que se repete sai, e fica o que é de cada página. */
function semMarca(nomes) {
  const corta = nomes.map((n) => {
    const m = [...n.matchAll(/\s+[|\-–—·•:»]+\s+/g)]; if (!m.length) return undefined;
    const a = m[0], z = m[m.length - 1];
    return { ini: n.slice(0, a.index).trim(), semIni: n.slice(a.index + a[0].length).trim(), fim: n.slice(z.index + z[0].length).trim(), semFim: n.slice(0, z.index).trim() };
  });
  for (const lado of ['fim', 'ini']) {
    const conta = new Map();
    for (const c of corta) if (c?.[lado]) conta.set(c[lado], (conta.get(c[lado]) ?? 0) + 1);
    const [marca, vezes] = [...conta].sort((a, b) => b[1] - a[1])[0] ?? [];
    if (!marca || vezes < 2 || vezes < (nomes.length - 1) / 2) continue;
    return nomes.map((n, i) => { const c = corta[i]; return curto((c?.[lado] === marca && (lado === 'fim' ? c.semFim : c.semIni)) || n, 60); });
  }
  return nomes.map((n) => curto(n, 60));
}

/** Para onde um endereço escrito na página aponta, dentro do site. Outro site, e-mail, telefone e âncora: nada. */
function destino(daRota, href, base) {
  let h = String(href ?? '').trim();
  if (!h || /^(?:#|\?|[a-z][a-z0-9+.-]*:|\/\/)/i.test(h)) return undefined;
  h = h.split('#')[0].split('?')[0];
  try { h = decodeURI(h); } catch { /* fica como está escrito */ }
  const p = h[0] === '/' ? [] : (base ?? daRota).split('/').slice(1, -1);
  for (const x of h.split('/')) { if (x === '..') { if (!p.length) return undefined; p.pop(); } else if (x && x !== '.') p.push(x); }
  return `/${p.join('/')}${p.length && /(?:\/|(?:^|\/)\.\.?)$/.test(h) ? '/' : ''}`;
}

const ATR = (nome) => new RegExp(`(?<![\\w-])${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
const valor = (m) => m?.[1] ?? m?.[2] ?? m?.[3];
/** Os lugares da página que levam a outro endereço: link, formulário e botão que troca o endereço. */
function saidas(s) {
  const l = [];
  for (const m of s.matchAll(/<(?:a|area)\b[^>]*>/gi)) { const h = valor(ATR('href').exec(m[0])); if (h !== undefined) l.push({ em: m.index, href: h }); }
  for (const m of s.matchAll(/<form\b[^>]*>/gi)) {
    const h = valor(ATR('action').exec(m[0])); if (h === undefined) continue;
    const fim = s.indexOf('</form', m.index), dentro = s.slice(m.index, fim < 0 ? m.index + 6000 : fim);
    const b = /<button\b(?![^>]*\btype\s*=\s*["']?(?:button|reset))[^>]*>([\s\S]*?)<\/button\s*>/i.exec(dentro), i = /<input\b(?=[^>]*\btype\s*=\s*["']?submit)[^>]*>/i.exec(dentro);
    l.push({ em: m.index, href: h, gatilho: { t: 'enviar', x: curto(b ? escrito(b[1]) : i ? valor(ATR('value').exec(i[0])) ?? '' : '', 42) } });
  }
  // onclick="location.href='x.html'", location.assign('x.html'), window.open('x.html')
  for (const m of s.matchAll(/\b(?:location(?:\.href)?\s*=\s*|location\.(?:assign|replace)\s*\(\s*|window\.open\s*\(\s*)(?:&quot;|&#39;|["'`])([^"'`&<>\s]{1,300})/gi)) {
    // dentro de um atributo, quem dispara é o elemento: o texto dele é o nome do botão
    const abre = s.lastIndexOf('<', m.index), fecha = s.indexOf('>', abre), tag = /^<([a-z][\w-]*)\b[^>]*\bon\w+\s*=/i.exec(s.slice(abre, m.index));
    let gatilho;
    if (tag && fecha > m.index) { const f = s.toLowerCase().indexOf(`</${tag[1].toLowerCase()}`, fecha); gatilho = { t: 'clicar', x: curto(f < 0 ? '' : escrito(s.slice(fecha + 1, f)), 42) }; }
    l.push({ em: m.index, href: m[1], gatilho });
  }
  return l.sort((a, b) => a.em - b.em).slice(0, MAX_LINKS);
}

/**
 * As páginas do site e o que leva de uma à outra.
 * @returns {{ telas: object[], fios: { de: string, para: string, prova: object, gatilho?: object }[] }}
 */
function paginas(textos) {
  const arqs = [...textos.keys()].filter((c) => PAGINA.test(c) && !NAO_E_SITE.test(c) && !FORA.test(c))
    .sort((a, b) => a.split('/').length - b.split('/').length || Number(!/(^|\/)index\.html?$/i.test(a)) - Number(!/(^|\/)index\.html?$/i.test(b)) || (a < b ? -1 : 1));
  const l = [];
  for (const c of arqs) {
    if (l.length >= MAX_PAGINAS) break;
    const src = textos.get(c);
    if (typeof src !== 'string' || src.length > MAX_PAGINA || !INTEIRA.test(src.slice(0, 6000)) || MODELO.test(src)) continue;
    const rota = rotaDe(c);
    if (l.some((x) => x.rota === rota)) continue; // index.html e index.htm na mesma pasta: vale a primeira
    l.push({ c, src, rota, nome: nomeDa(src, rota) });
  }
  if (!l.length) return { telas: [], fios: [] };
  const nomes = semMarca(l.map((x) => x.nome)), id = (rota) => `tela:${rota}`, acha = new Map();
  // o mesmo lugar escrito de vários jeitos: /contato/, /contato, /contato/index.html; /sobre.html e /sobre
  for (const x of l) for (const k of [x.rota, `/${x.c}`, x.rota.replace(PAGINA, ''), x.rota.length > 1 ? x.rota.replace(/\/$/, '') : x.rota]) if (!acha.has(k)) acha.set(k, x.rota);
  const telas = l.map((x, i) => ({ id: id(x.rota), tipo: 'tela', nome: nomes[i], rota: x.rota, arquivo: x.c, linha: 1, ds: [] })), fios = [];
  for (const x of l) {
    const s = semComentario(x.src), lin = linhas(x.src), base = valor(ATR('href').exec(/<base\b[^>]*>/i.exec(s)?.[0] ?? '')), daBase = base && /^\//.test(base) ? `${base.replace(/[^/]*$/, '')}` : undefined;
    for (const u of saidas(s)) {
      const alvo = acha.get(destino(x.rota, u.href, daBase) ?? '');
      if (!alvo || alvo === x.rota) continue;
      const linha = linhaEm(lin, u.em), a = lin[linha - 1], b = x.src.indexOf('\n', a), t = semSegredo(x.src.slice(a, b < 0 ? undefined : b).trim());
      fios.push({ de: id(x.rota), para: id(alvo), prova: { arquivo: x.c, linha, trecho: t.length > 160 ? `${t.slice(0, 159)}…` : t }, ...(u.gatilho ? { gatilho: u.gatilho } : {}) });
    }
  }
  // O menu copiado em toda página não é o que cada uma tem de próprio: quem recebe link de mais da metade delas é do menu.
  if (l.length > 3) {
    const vem = new Map();
    for (const f of fios) (vem.get(f.para) ?? vem.set(f.para, new Set()).get(f.para)).add(f.de);
    for (const f of fios) if (!f.gatilho && vem.get(f.para).size > Math.max(2, l.length * 0.5)) f.comum = true;
  }
  return { telas, fios };
}

module.exports = { paginas, destino, escrito, semMarca, rotaDe };
