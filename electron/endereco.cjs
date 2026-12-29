/**
 * O endereço de um site, lido do mesmo jeito em todo o navegador (0.47.1). Só regras: quem é o dono, o que aparece na barra, o que
 * pode ir para o histórico ou para a IA, e o que é rede de dentro da casa ou da empresa.
 */
const web = (u) => /^https?:/i.test(String(u ?? ''));
/** O arquivo que a página montou (`blob:`: um boleto, uma nota) é de quem o montou. */
const semBlob = (u) => String(u ?? '').replace(/^blob:/i, '');
const origemDe = (u) => { try { const x = new URL(semBlob(u)); return web(x.href) ? x.origin : ''; } catch { return ''; } };

/** Finais em que o nome da empresa vem um pedaço antes: loja.com.br, loja.vercel.app. */
const FINAL = /^(?:(?:com|net|org|gov|edu|co|ac|ne|or|go|mil)\.[a-z]{2}|(?:adv|agr|app|arq|art|bio|blog|coop|def|dev|eco|emp|eng|esp|far|fm|ind|inf|jor|jus|leg|log|med|mp|mus|nom|not|odo|ong|pro|psi|rec|seg|srv|tec|tmp|tur|tv|vet|wiki)\.br|(?:vercel|netlify|web|lovable|replit|railway)\.app|(?:pages|workers|fly)\.dev|(?:onrender|herokuapp|firebaseapp|myshopify|blogspot)\.com|(?:github|gitlab)\.io|(?:azurewebsites|cloudfront)\.net)$/;
const donoDoHost = (host) => { const h = String(host).replace(/\.$/, ''), p = h.split('.'); return /^[\d.]+$|^\[/.test(h) ? h : p.slice(FINAL.test(p.slice(-2).join('.')) ? -3 : -2).join('.'); };
/** A casa de um endereço: loja.com.br, www.loja.com.br e app.loja.com.br são a mesma. */
const casa = (u) => { try { return donoDoHost(new URL(semBlob(u)).hostname); } catch { return ''; } };

/** O endereço sem usuário e senha na frente. "https://www.banco.com.br@golpe.com" é de golpe.com. */
function semUsuario(u) {
  try { const x = new URL(u); if (!x.username && !x.password) return String(u); x.username = x.password = ''; return x.href; } catch { return String(u ?? ''); }
}
/**
 * O que a barra mostra. O dono do site vai separado do resto, para aparecer em destaque e nunca sumir atrás de um nome comprido.
 * `null`: não é página da internet, e a barra mostra o texto como ele é.
 */
function partes(u) {
  try {
    const x = new URL(u); if (!web(x.href)) return null;
    const dominio = donoDoHost(x.hostname), depois = x.pathname + x.search + x.hash;
    return { antes: x.hostname.slice(0, x.hostname.length - dominio.length), dominio: dominio + (x.port ? `:${x.port}` : ''), depois: depois === '/' ? '' : depois, seguro: x.protocol === 'https:' };
  } catch { return null; }
}

/* ---------- o que é segredo dentro de um endereço ---------- */
// Só o que abre uma conta: token, senha e assinatura, pelo nome, ou um JWT. Número, UUID, `id`, `key` e `state` dizem qual registro está
// aberto, e sem eles o endereço guardado leva a outra tela.
const NOME = /^(?:pass|pwd|authorization|jwt|sig|hmac|assertion|samlresponse|samlrequest|oobcode|phpsessid|jsessionid)$|(?:token|senha|password|passwd|secret|signature|assinatura|api[-_]?key)$/i;
const JWT = /^eyJ[\w-]+\.[\w-]+\.[\w-]*/;
/** A volta de uma entrada traz `code` e `state` juntos, e o code é uma chave. Código de produto e estado do país passam. */
const daEntrada = (l) => { const v = (n) => l.find(([k]) => k.toLowerCase() === n)?.[1] ?? ''; return /^(?=.*\D).{8,}$/.test(v('code')) && v('state').length > 3; };
/** Endereço de trocar a senha: a chave vem no próprio caminho. */
const TROCA = '(?:reset|redefin|recuper|forgot|esquec|trocar|change|nova|criar|definir)';
const CAMINHO = new RegExp(`(/(?:[^/]*${TROCA}[^/]*(?:senha|password)[^/]*|(?:senha|password)s?[-/]${TROCA}[^/]*|reset|magic[-_]?link))/[\\w.~%=-]{16,}.*$`, 'i');
const legivel = (t) => { try { return decodeURIComponent(t); } catch { return t; } };
function limpaLista(t) {
  const l = t.split('&').map((p) => { const [k, ...v] = p.split('='); return [legivel(k), legivel(v.join('=')), p]; }), volta = daEntrada(l);
  return l.filter(([k, v]) => !NOME.test(k) && !JWT.test(v) && !(volta && /^(?:code|state)$/i.test(k))).map((x) => x[2]).join('&');
}
/** O endereço sem o que abre uma porta: é o que o histórico guarda e o que a IA lê. */
function semSegredos(u) {
  try {
    const x = new URL(semUsuario(u)); if (!web(x.href)) return x.href;
    let mudou = false; const troca = (antes, novo, poe) => { if (antes !== novo) { mudou = true; poe(novo); } };
    troca(x.search.slice(1), limpaLista(x.search.slice(1)), (v) => { x.search = v; });
    // depois do # vem uma lista de valores (a volta de uma entrada) ou uma rota, que pode ter a consulta dela
    const h = x.hash.slice(1), i = h.indexOf('?'), rota = i < 0 ? (h.includes('=') ? '' : h) : h.slice(0, i), lista = i < 0 ? (h.includes('=') ? h : '') : h.slice(i + 1), limpa = limpaLista(lista);
    troca(h, rota + (limpa && rota ? '?' : '') + limpa, (v) => { x.hash = v; });
    troca(x.pathname, x.pathname.replace(CAMINHO, '$1'), (v) => { x.pathname = v; });
    return mudou ? x.href : semUsuario(u);
  } catch { return String(u ?? ''); }
}

/* ---------- dado de pessoa no texto que vai para a IA ---------- */
const luhn = (n) => { let s = 0; [...n].reverse().forEach((c, i) => { let d = Number(c); if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; }); return s % 10 === 0; };
/** Tapa documento, telefone, cartão, chave e código de acesso. Valor em dinheiro, data e número de pedido continuam. */
const tapar = (t) => String(t ?? '')
  .replace(/\beyJ[\w-]{8,}\.[\w-]+(?:\.[\w-]+)?/g, '[chave]').replace(/\b(?:sk|pk|rk|ghp|gho|xox[abprs]|AKIA|AIza)[-_]?[\w-]{16,}/g, '[chave]')
  .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[chave]')
  .replace(/\b\d(?:[ .-]?\d){12,18}\b/g, (m) => (luhn(m.replace(/\D/g, '')) ? '[cartão]' : m))
  .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/\d{4}-?\d{2}\b/g, '[documento]').replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{9}-\d{2}\b/g, '[documento]').replace(/\b((?:cpf|cnpj|rg|cnh|pis|documento)\b[^\d\n]{0,12})\d[\d.\-/xX]{5,18}/gi, '$1[documento]').replace(/\b\d{1,2}\.\d{3}\.\d{3}-[\dxX]\b/g, '[documento]')
  .replace(/(?:\+?55[ .-]?)?\(\d{2}\)[ .-]?9?[ .]?\d{4}[ .-]?\d{4}\b|\+55[ .-]?\d{2}[ .-]?9?\d{4}[ .-]?\d{4}\b|\b\d{2}[ .-]9\d{4}[ .-]?\d{4}\b|\b9\d{4}-\d{4}\b/g, '[telefone]')
  .replace(/((?:c[óo]digo|code|token|senha|password|pin|otp|cvv|cvc)\b[^\d\n]{0,40})\b(?:\d{3}[ -]?\d{3,5}|\d{3,8})\b/gi, '$1[código]').replace(/\b\d{4,8}(?=[^\d\n]{1,24}\b(?:é o seu c[óo]digo|is your (?:\w+ ){0,3}code))/gi, '[código]');

/* ---------- rede de dentro ---------- */
const v4 = (h) => { const p = h.split('.').map(Number); return p.length === 4 && p.every((n) => Number.isInteger(n) && n >= 0 && n < 256) ? p : null; };
/** Este número de rede é do computador, da casa ou da empresa? Na dúvida, é. */
function ipInterno(ip) {
  const h = String(ip).replace(/^\[|\]$/g, '').toLowerCase().split('%')[0], p = v4(h);
  if (p) { const [a, b] = p; return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || (b === 0 && p[2] === 0))) || (a === 198 && (b === 18 || b === 19)) || a >= 224; }
  if (!h.includes(':')) return true;
  // um número antigo dentro de um novo (::ffff:10.0.0.1, 64:ff9b::10.0.0.1): vale o de dentro. O navegador o escreve em pares de letras
  const m = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(h), d = /^(?:::ffff:|64:ff9b::)([\d.]+)$/.exec(h);
  if (d) return ipInterno(d[1]); if (m) { const a = parseInt(m[1], 16), b = parseInt(m[2], 16); return ipInterno([a >> 8, a & 255, b >> 8, b & 255].join('.')); }
  return !/^[23]/.test(h); // só 2000::/3 é da internet: o resto é deste computador, da rede local ou reservado
}
const ehIp = (h) => !!v4(h) || h.startsWith('[');
const hostInterno = (host) => { const h = String(host).toLowerCase().replace(/\.$/, ''); return !h || (ehIp(h) ? ipInterno(h) : !h.includes('.') || /\.(localhost|local|internal|intranet|lan|home|corp|arpa)$/.test(h)); };
const deste = (host) => /^(([a-z0-9-]+\.)*localhost|127(\.\d+){3}|\[::1\])$/i.test(String(host));
/**
 * O endereço leva para dentro da rede? Um nome da internet também pode apontar para lá, e por isso o nome é procurado antes de
 * qualquer pedido sair. Sem resposta, só segue quando quem procura o nome é o servidor de saída da empresa (proxy); se não, volta 'nome'.
 */
async function levaParaDentro(ses, url) {
  let host = ''; try { host = new URL(url).hostname; } catch { return true; }
  if (hostInterno(host)) return true; if (ehIp(host)) return false;
  try { const r = await ses.resolveHost(host); return !r.endpoints.length || r.endpoints.some((e) => ipInterno(e.address)); } catch { /* sem resposta */ }
  try { return /^\s*DIRECT\s*$/i.test(await ses.resolveProxy(url.replace(/^ws/i, 'http'))) && 'nome'; } catch { return true; }
}

module.exports = { casa, deste, hostInterno, ipInterno, levaParaDentro, origemDe, partes, semBlob, semSegredos, semUsuario, tapar, web };
