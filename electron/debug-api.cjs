/**
 * A API de um sistema, para o Debug (0.44): acha a descrição dela e faz as chamadas que só leem.
 *
 * Só GET, e só no endereço que a pessoa ligou. A entrada é a mesma das telas (os cookies da sessão e os cabeçalhos que as telas
 * mandam), ou uma chave que a pessoa deu, que mora no cofre e só vai para aquele endereço. O corpo da resposta é lido aqui e
 * fica aqui: para a tela do trama vai se respondeu, em quanto tempo, o nome dos campos que não batem com a descrição e o
 * identificador dos dois primeiros registros de uma lista.
 */
const R = require('./debug-regras.cjs');
const PRAZO = 15000, MAX_CORPO = 3e6, MAX_DESCRICAO = 8e6, VOLTAS = 5;
const urlDe = (u, base) => { try { return new URL(String(u), base); } catch { return null; } };

/* ---------- pedir ---------- */
/**
 * Um pedido que só lê. Sempre responde: o que deu errado vem em `erro`. `vai(url)`: o servidor mandou para outro endereço, pode
 * ir? `le(tipo)`: o corpo deste tipo interessa? `porteiro`: usuário e senha que o próprio servidor pede antes de tudo.
 */
function pedir({ net, ses, url, cabecalhos = {}, max = MAX_CORPO, prazo = PRAZO, entrada = true, vai = () => false, le = () => true, porteiro }) {
  return new Promise((ok) => {
    const t0 = Date.now(); let fim = false, req, voltas = 0, foi = url, tentou = false;
    const acaba = (r) => { if (fim) return; fim = true; clearTimeout(relogio); try { req?.abort(); } catch { /* já acabou */ } ok({ ms: Date.now() - t0, foi, ...r }); };
    const relogio = setTimeout(() => acaba({ erro: 'SEM_RESPOSTA' }), prazo);
    try {
      req = net.request({ method: 'GET', url, session: ses, redirect: 'manual', cache: 'no-store', ...(entrada ? { useSessionCookies: true } : { credentials: 'omit' }) });
      for (const [k, v] of Object.entries({ Accept: 'application/json, */*;q=0.5', ...cabecalhos })) req.setHeader(k, v);
      req.on('login', (info, cb) => { if (porteiro && !tentou && R.daPorta(info, foi, porteiro.origem)) { tentou = true; cb(porteiro.usuario, porteiro.senha); } else cb(); });
      req.on('redirect', (status, metodo, para) => { const p = urlDe(para, foi)?.href ?? ''; if (metodo === 'GET' && ++voltas <= VOLTAS && vai(p)) { foi = p; req.followRedirect(); } else acaba({ status, foi: p }); });
      req.on('error', (e) => acaba({ erro: /net::(\w+)/.exec(String(e?.message))?.[1] ?? 'ERR_FAILED' }));
      req.on('response', (r) => {
        const status = r.statusCode, h = (k) => String([r.headers[k]].flat()[0] ?? ''), tipo = h('content-type').toLowerCase(), diz = Number(h('content-length')) || 0;
        if (!le(tipo) || diz > max) return acaba({ status, tipo, tamanho: diz, corpo: null, grande: diz > max });
        const partes = []; let n = 0;
        r.on('data', (b) => { n += b.length; if (n > max) return acaba({ status, tipo, tamanho: n, corpo: null, grande: true }); partes.push(b); });
        r.on('error', () => acaba({ status, erro: 'ERR_RESPONSE_CUT' })); r.on('aborted', () => acaba({ status, erro: 'ERR_RESPONSE_CUT' }));
        r.on('end', () => acaba({ status, tipo, tamanho: n, corpo: Buffer.concat(partes) }));
      });
      req.end();
    } catch { acaba({ erro: 'ERR_FAILED' }); }
  });
}

/* ---------- a entrada das telas ---------- */
/** Os cabeçalhos que o próprio navegador põe, e os que só servem para medir: nenhum diz quem é a pessoa. */
const COMUM = /^(cookie|host|origin|referer|user-agent|accept|accept-.*|sec-.*|content-.*|cache-control|pragma|connection|priority|dnt|te|range|if-.*|upgrade.*|x-client-data|traceparent|tracestate|baggage|sentry-trace|x-request-id|x-correlation-id|x-datadog-.*|newrelic|x-requested-with|purpose|proxy-.*|keep-alive|transfer-encoding|trailer|expect|via|x-http-method.*|x-method-override)$/i;
/** O que as telas mandam junto do pedido para dizer quem entrou (a ficha de entrada, a empresa escolhida). */
const daTela = (h) => Object.fromEntries(Object.entries(h ?? {}).filter(([k, v]) => typeof v === 'string' && v && v.length <= 8000 && !COMUM.test(k)).slice(0, 30));
/** A chave que a pessoa deu, pronta para ir no cabeçalho. */
function chaveDe(c, base) {
  const u = urlDe(base), nome = String(c?.cabecalho ?? '').trim(), valor = String(c?.valor ?? '').trim();
  if (!u || !valor || valor.length > 8000 || !/^[\x20-\x7e]+$/.test(valor)) throw new Error('Esta chave não serve. Copie de novo, sem espaço nem quebra de linha.');
  if (c?.tipo !== 'bearer' && (!/^[A-Za-z0-9-]{1,60}$/.test(nome) || (COMUM.test(nome) && !/^x-/i.test(nome)))) throw new Error('Este nome de cabeçalho não serve. Os mais comuns são Authorization e X-Api-Key.');
  return { origem: u.origin, cabecalho: c?.tipo === 'bearer' ? 'Authorization' : nome, valor: c?.tipo === 'bearer' && !/^bearer\s/i.test(valor) ? `Bearer ${valor}` : valor };
}

/* ---------- a descrição ---------- */
const LUGARES = ['openapi.json', 'swagger.json', 'api-json', 'v3/api-docs', 'swagger/v1/swagger.json', 'api-docs', 'api/openapi.json', 'api/swagger.json', 'docs/openapi.json', 'openapi.yaml', 'swagger.yaml', 'docs-json', 'api/docs-json', 'swagger/doc.json', 'api/v1/openapi.json', 'api/v3/api-docs', 'docs', 'api/docs', 'swagger', 'redoc', 'api/documentation'];
const pareceDescricao = (t) => { const s = t.slice(0, 200000); return /^\s*[{[]/.test(t) ? (/"(openapi|swagger)"\s*:\s*"/.test(s) && /"paths"\s*:/.test(t)) || (/"_postman_id"|getpostman\.com\/json\/collection/.test(s) && /"item"\s*:/.test(s)) : /^\s*(#[^\n]*\n\s*)*(openapi|swagger)\s*:/m.test(s.slice(0, 4000)) && /^paths\s*:/m.test(t); };
/** A descrição escrita dentro do programa da página de documentação ("swaggerDoc": {…}). Anda até a chave que fecha a primeira. */
function escrita(t) {
  const m = /["']?(?:swaggerDoc|spec)["']?\s*:\s*\{/.exec(t); if (!m) return ''; const i = m.index + m[0].length - 1; let nivel = 0, dentro = false;
  for (let k = i; k < t.length; k++) { const c = t[k]; if (dentro) { if (c === '\\') k++; else if (c === '"') dentro = false; } else if (c === '"') dentro = true; else if (c === '{') nivel++; else if (c === '}' && !--nivel) return t.slice(i, k + 1); }
  return '';
}
/** O endereço tem cara de descrição ("/openapi.json", "/v3/api-docs"). E a página, de documentação: nela, `url` é mesmo onde a descrição está. */
const CARA = /openapi|swagger|api-?docs?\b|\b(docs|api)-json\b|\b(spec|schema)s?\b|\.(json|ya?ml)$/i, DOCUMENTA = /swagger-ui|SwaggerUIBundle|<redoc\b|redoc\.standalone|\bRedoc\.init|api-reference|\bscalar\b|rapi-?doc|<elements-api\b|"(configUrl|oauth2RedirectUrl)"\s*:/i;
/**
 * Para onde a página de documentação aponta (Swagger UI, Redoc, Scalar, Spring). Só no mesmo endereço. "url:" e "data-url" são
 * comuns em qualquer página ("Excluir" costuma ter um): fora de uma documentação, só valem se o endereço tiver cara de descrição.
 */
function pistas(t, base) {
  const s = t.slice(0, 400000), l = [], casa = urlDe(base)?.origin, solto = DOCUMENTA.test(s);
  const poe = (x, certo) => { const u = urlDe(String(x).replace(/\\\//g, '/'), base); if (u && u.origin === casa && l.length < 12 && !l.includes(u.href) && (certo || CARA.test(u.pathname))) l.push(u.href); };
  for (const [re, certo] of [[/spec-url\s*=\s*["']([^"'<>]{1,300})["']/gi, true], [/["']?\b(?:configUrl|specUrl|swaggerUrl|openapi)["']?\s*:\s*["']([^"'<>\s]{1,300})["']/g, true], [/data-url\s*=\s*["']([^"'<>]{1,300})["']/gi, solto], [/["']?\burl["']?\s*:\s*["']([^"'<>\s]{1,300})["']/g, solto], [/<script[^>]{0,200}src\s*=\s*["']([^"'<>]{0,200}swagger[\w-]{0,40}(?:initializer|init)[\w.-]{0,20}\.js[^"'<>]{0,60})["']/gi, true]]) for (const m of s.matchAll(re)) poe(m[1], certo);
  return l;
}
/**
 * Acha a descrição. Com `url`, começa no endereço que a pessoa deu, que pode ser a página de documentação. Sem ele, olha os
 * lugares de costume no endereço do sistema. `faz(url)`: um pedido, com a entrada certa. `pode(url)`: este pode ser lido? O
 * que a página aponta passa pela mesma pergunta. `vias`: quantos por vez.
 */
async function achar({ casa, url, faz, pode = () => true, vale = () => true, vias = 3 }) {
  const visto = new Set(), olha = async (u, saltos) => {
    if (visto.has(u) || visto.size > 60 || !vale() || !pode(u)) return null; visto.add(u);
    const r = await faz(u); if (r.erro || r.status !== 200 || !r.corpo) return { status: r.status, erro: r.erro };
    const t = r.corpo.toString('utf8'); if (pareceDescricao(t)) return { url: u, texto: t };
    const dela = escrita(t); if (dela && pareceDescricao(dela)) return { url: u, texto: dela };
    if (saltos > 0) for (const p of pistas(t, r.foi)) { const x = await olha(p, saltos - 1); if (x?.texto) return x; }
    return { status: 200, outra: true };
  };
  if (url) return await olha(url, 3) ?? {};
  const base = urlDe(casa).origin, fila = LUGARES.map((p) => `${base}/${p}`), achou = [];
  const via = async () => { for (let u = fila.shift(); u && !achou.length && vale(); u = fila.shift()) { const r = await olha(u, 3); if (r?.texto) achou.push(r); } };
  await Promise.all(Array.from({ length: vias }, via)); return achou[0] ?? { olhei: visto.size };
}

/* ---------- a resposta ---------- */
const tipoDe = (v) => (v === null || v === undefined ? 'nada' : Array.isArray(v) ? 'lista' : typeof v === 'object' ? 'objeto' : typeof v === 'number' ? 'numero' : typeof v === 'boolean' ? 'logico' : 'texto');
/**
 * Onde a resposta não bate com o que a descrição promete. Só nomes de campo e tipos: valor nenhum. `tudo`: nenhuma lista nem
 * grupo de campos prometido veio vazio. Com um pedaço vazio, não dá para dizer que os campos dele batem.
 */
function compara(v, forma) {
  let tudo = true; const out = new Map(), poe = (campo, que, promete, veio) => { const k = `${campo}\n${que}`; if (out.size < 12 && !out.has(k)) out.set(k, { campo: campo.slice(0, 120), que, promete, ...(veio ? { veio } : {}) }); };
  const olha = (x, f, onde, andar) => {
    if (!f?.t || andar > 6) return; const t = tipoDe(x); if (t === 'nada') { if (f.t === 'lista' || f.t === 'objeto') tudo = false; return; }
    if (t !== f.t) { poe(onde || 'a resposta', 'tipo', f.t, t); return; }
    if (t === 'lista') { if (!x.length && f.i) tudo = false; for (const y of x.slice(0, 5)) olha(y, f.i, `${onde}[]`, andar + 1); return; }
    if (t !== 'objeto') return;
    for (const k of f.r ?? []) if (!(k in x)) poe(onde ? `${onde}.${k}` : k, 'falta', f.c?.[k]?.t ?? 'algo');
    for (const [k, g] of Object.entries(f.c ?? {})) if (Object.hasOwn(x, k)) olha(x[k], g, onde ? `${onde}.${k}` : k, andar + 1);
  };
  olha(v, forma, '', 0); return { difere: [...out.values()], tudo };
}
/** Onde a lista costuma morar numa resposta, quando o nome dela não é o do endereço. */
const DE_LISTA = ['data', 'items', 'itens', 'results', 'content', 'rows', 'registros', 'records', 'lista', 'list', 'dados', 'docs', 'value'], igual = (s) => s.normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();
/**
 * A lista de que o endereço fala: "/produtos" responde `{ filtros: […], produtos: […] }`, e o registro é o do produto. Se ela veio
 * vazia, não há registro, mesmo com outra lista ao lado. `certa`: pelo nome dela, ou porque é a única.
 */
function listaDe(v, nome) {
  const e = (x) => Array.isArray(x) && (!x.length || (!!x[0] && typeof x[0] === 'object' && !Array.isArray(x[0]))), achou = [], dela = igual(nome); if (!v || typeof v !== 'object' || e(v)) return { l: e(v) ? v : [], certa: true };
  const olha = (o, andar) => { for (const [k, x] of Object.entries(o).slice(0, 60)) if (e(x) || (x === null && igual(k) === dela)) achou.push([igual(k), x ?? []]); else if (andar < 2 && x && typeof x === 'object' && !Array.isArray(x)) olha(x, andar + 1); }; olha(v, 0);
  const de = (n) => achou.filter(([k]) => k === n), cheia = (l) => l.find(([, x]) => x.length) ?? l[0], pelo = cheia(de(dela)) ?? cheia(DE_LISTA.flatMap(de)), l = achou.filter(([, x]) => x.length).sort((a, b) => b[1].length - a[1].length);
  return pelo ? { l: pelo[1], certa: true } : { l: l[0]?.[1] ?? [], certa: l.length === 1 };
}
/** Este valor pode ir num endereço? O que parece chave ou dado de pessoa, não: o endereço fica no resultado. */
const serveDeId = (k, x) => /^[\w.:-]{1,80}$/.test(x) && !R.limpaUrl(`http://x/${x}`).includes('•') && !(/^(key|code)$/i.test(k) && x.length > 12 && /\d/.test(x) && /[a-z]/i.test(x));
/** O identificador dos dois primeiros registros de uma lista. É um deles que a ficha abre em seguida, sem o trama inventar número. Na dúvida sobre a lista, vai um só: com ele, nada é dado como certo. */
function idsDe(v, nome = '') {
  const { l, certa } = listaDe(v, nome);
  return l.slice(0, certa ? 2 : 1).flatMap((um) => {
    const o = Object.entries(um && typeof um === 'object' ? um : {}).filter(([k, x]) => (/^(id|_id|uuid|guid|codigo|code|numero|number|slug|key)$/i.test(k) || /(_id|Id|_uuid)$/.test(k)) && (typeof x === 'number' || typeof x === 'string') && serveDeId(k, String(x))).slice(0, 12).map(([k, x]) => [k.slice(0, 60), String(x)]);
    return o.length ? [Object.fromEntries(o)] : [];
  });
}
/** A cara de uma resposta: nomes de campo e tipos, sem valor. Duas respostas com a mesma cara trazem o mesmo assunto. */
const cara = (v, andar = 0) => { const t = tipoDe(v); return t === 'lista' ? `[${v.length && andar < 4 ? cara(v[0], andar + 1) : ''}]` : t === 'objeto' && andar < 4 ? `{${Object.keys(v).sort().slice(0, 60).map((k) => `${k}:${cara(v[k], andar + 1)}`).join()}}` : t; };
const vazia = (v) => v === null || v === undefined || (typeof v === 'object' && !Object.keys(v).length);
/** Os dados de uma resposta. O começo que alguns servidores põem para ninguém ler os dados de outro site (")]}'") não é defeito. */
const json = (b) => { try { return { v: JSON.parse(b.toString('utf8').replace(/^\uFEFF/, '').replace(/^\s*(\)\]\}'?,?|for ?\(;;\);|while ?\(1\);)/, '')) }; } catch { return null; } };
const LE = (tipo) => !tipo || /json|text|xml|javascript/.test(tipo) && !/event-stream/.test(tipo), PAGINA = /^\s*(<!--[\s\S]{0,400}?-->\s*)?<(!doctype html|html|head|body)\b/i;

/**
 * Faz uma chamada e devolve só a conclusão. `fechada`: a descrição diz que ela pede entrada; se respondeu, o mesmo pedido é
 * feito mais uma vez sem entrada nenhuma, numa sessão vazia (`ninguem`), para saber se a porta está mesmo fechada.
 */
async function chamar({ net, ses, url, cabecalhos, porteiro, forma, pagina, fechada, ninguem }) {
  const origem = urlDe(url).origin, vai = (p) => !R.podeAbrir(p, origem), r = await pedir({ net, ses, url, cabecalhos, porteiro, vai, le: LE });
  const mudou = r.foi !== url && { foi: R.limpaUrl(r.foi) }, o = { ms: r.ms, ...(r.status ? { status: r.status } : {}), ...(r.erro ? { erro: r.erro } : {}), ...(r.tamanho ? { tamanho: r.tamanho } : {}), ...(mudou || {}) };
  // mandou para outro endereço: numa API é quase sempre a entrada da empresa
  if (r.status >= 300 && r.status < 400 && R.podeAbrir(r.foi, origem) === 'fora') o.pede = true;
  if (r.erro || !(r.status >= 200 && r.status < 300)) return o; if (r.grande && LE(r.tipo)) o.grande = true; if (!r.corpo) return o;
  // o que abre como dados é dado, mesmo com o nome errado: muito servidor chama tudo de página
  const t = r.corpo.subarray(0, 4000).toString('utf8'), j = json(r.corpo), html = !j && (/html/.test(r.tipo) || PAGINA.test(t));
  if (html) { if (/<input[^>]{0,400}type\s*=\s*["']?password/i.test(r.corpo.subarray(0, 400000).toString('utf8'))) o.pede = true; else if (!pagina) o.pagina = true; return o; }
  if (j) { const c = forma ? compara(j.v, forma) : null, [um, dois] = idsDe(j.v, urlDe(url).pathname.split('/').filter(Boolean).pop()); if (c?.difere.length) o.difere = c.difere; if (c) o.comparou = c.tudo; if (um) o.ids = um; if (dois) o.outro = dois; }
  // o servidor diz que são dados, e eles não abrem. Um registro por linha é outro jeito de mandar, e abre
  else if (r.corpo.length && /json/.test(r.tipo) && !/nd-?json|jsonl|json-?(seq|stream)|jsonp/.test(r.tipo)) o.quebrada = true;
  if (fechada && ninguem && r.corpo.length && !(j && vazia(j.v))) {
    const s = await pedir({ net, ses: ninguem, url, entrada: false, le: LE }), k = s.corpo && s.status >= 200 && s.status < 300 ? json(s.corpo) : null;
    if (s.corpo && !s.erro && s.status >= 200 && s.status < 300 && (s.corpo.equals(r.corpo) || (j && k && !vazia(k.v) && cara(k.v) === cara(j.v)))) o.aberta = true;
    else if (!s.erro && s.status < 500 && s.status !== 429) o.aberta = false; // recusou de verdade: um erro do servidor não prova que está fechada
  }
  return o;
}

module.exports = { pedir, chamar, achar, chaveDe, daTela, compara, idsDe, cara, pistas, escrita, pareceDescricao, LUGARES, MAX_DESCRICAO };
