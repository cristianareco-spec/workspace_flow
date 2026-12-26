/**
 * A entrada das conexões da IA (0.47): descobrir onde se entra, apresentar o trama, abrir a página oficial no navegador da pessoa
 * e receber o acesso. Nunca numa janela do trama, e a senha nunca passa por aqui.
 * Regra do MCP em vigor (2026-07-28): RFC 9728 (quem cuida do acesso), 8414 e OpenID (onde se entra), 7591 (apresentação),
 * 7636 (código de uma vez só), 8707 (para qual servidor), 9207 (quem respondeu) e 8252 (a volta, em 127.0.0.1).
 * O que o servidor manda é dado: todo endereço passa por R.endereco, nenhum desvio é seguido e nada chega sem limite de tamanho.
 */
const crypto = require('node:crypto'), http = require('node:http');
const R = require('./conexoes-regras.cjs'), { PAGINA } = require('./sso.cjs');

const VERSAO = '2026-07-28', LIMITE = 1 << 20, PRAZO = 20_000, ESPERA = 10 * 60_000;
/** A ficha pública do trama (docs/ficha-do-trama.json): quem ele é e em que portas deste computador a resposta volta. Os três têm de bater. */
const FICHA = 'https://cdn.jsdelivr.net/gh/cristianareco-spec/workspace_flow@main/docs/ficha-do-trama.json', PORTAS = [47615, 47616, 47617];
const b64u = (b) => Buffer.from(b).toString('base64url'), aleatorio = (n) => b64u(crypto.randomBytes(n));
const igual = (a, b) => { const [x, y] = [a, b].map((v) => Buffer.from(String(v ?? ''))); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const semBarra = (u) => String(u ?? '').replace(/\/+$/, ''), curto = (t, n = 200) => String(t ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const erro = (m, mais) => Object.assign(new Error(m), mais);

/** O que o servidor diz quando recusa sem acesso: WWW-Authenticate: Bearer resource_metadata="…", scope="…". */
function lerDesafio(h) {
  const t = String(h ?? '').slice(0, 8000), i = t.search(/\bbearer\b/i), r = {}; if (i < 0) return r;
  for (const m of t.slice(i + 6).matchAll(/([a-z_]{2,40})\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^\s,"]+))/gi)) r[m[1].toLowerCase()] ??= (m[2] ?? m[3]).replace(/\\(.)/g, '$1');
  return r;
}
/** O corpo da resposta, até o limite. Um servidor que não para de mandar não enche a memória. */
async function ler(r, limite = LIMITE) {
  if (!r.body) return ''; const partes = [], g = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await g.read(); if (done) break; n += value.length; if (n > limite) { void g.cancel().catch(() => {}); throw erro('A resposta é grande demais.'); } partes.push(value); }
  return Buffer.concat(partes).toString('utf8');
}

/** Pede só para ler, quando dá para saber pelos nomes. null = não dá: vai o que o servidor sugere, e a trava fica no trama. */
function soLeitura(escopos) {
  const quem = /^(?:openid|profile|email|offline_access|introspection|user|account|me)$/i, le = /(?:^|[.:_\-/])read(?:only)?(?:$|[.:_\-/])/i, grava = /write|full|manage|admin|delete|create|send/i;
  const l = escopos.filter((x) => quem.test(x) || (le.test(x) && !grava.test(x))); return l.some((x) => le.test(x)) ? l : null;
}

/** `pega`: o fetch. `abrir`: abre o navegador da pessoa. `identidade`: endereço público com a ficha do trama, se houver. */
function criarEntrada({ pega = fetch, abrir, agora = Date.now, espera = ESPERA, nome = 'Trama', identidade = '', portas = PORTAS }) {
  async function pede(u, init, { de, local }) {
    const x = R.endereco(u, { de, local }); if (!x) throw erro('O servidor mandou um endereço que o trama não aceita.', { recusado: true });
    const r = await pega(x.href, { redirect: 'error', signal: AbortSignal.timeout(PRAZO), ...init }), texto = await ler(r); let j = null; try { j = JSON.parse(texto); } catch { /* não é JSON */ }
    return { st: r.status, h: r.headers, j: j && typeof j === 'object' && !Array.isArray(j) ? j : null };
  }
  const primeiro = async (l, o, serve) => { for (const u of l) { let r; try { r = await pede(u, { headers: { accept: 'application/json' } }, o); } catch (e) { if (e.recusado) throw e; continue; } if (r.st === 200 && r.j && serve(r.j)) return r.j; } return null; };

  /** Onde se entra neste servidor. { livre: true } = ele atende sem conta. */
  async function descobrir(url, { local = false } = {}) {
    const u = R.endereco(url, { local }); if (!u) throw erro('Endereço inválido. Use um que comece com https.');
    const meta = { 'io.modelcontextprotocol/protocolVersion': VERSAO, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': { name: nome, version: '1' } };
    const r = await pede(u.href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': VERSAO, 'mcp-method': 'tools/list' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: meta } }) }, { local });
    if (r.st >= 200 && r.st < 300) return { livre: true };
    const d = lerDesafio(r.h.get('www-authenticate')), o = { de: u.href, local }, caminho = u.pathname === '/' ? '' : semBarra(u.pathname), poco = `${u.origin}/.well-known/oauth-protected-resource`;
    if (r.st !== 401 && r.st !== 403 && !d.resource_metadata) { if (r.st === 400 || r.st === 404 || r.st === 405 || r.st === 406) { const l = await primeiro([poco + caminho, poco], o, (j) => Array.isArray(j.authorization_servers)); if (!l) return { livre: true }; } else throw erro(`O servidor respondeu com o código ${r.st}.`); }
    const prm = await primeiro([d.resource_metadata, poco + caminho, poco].filter(Boolean), o, (j) => Array.isArray(j.authorization_servers) && j.authorization_servers.length);
    // o acesso é pedido para um servidor só: o que os dados dizem ser tem de cobrir o endereço que a pessoa escolheu
    let recurso = u.href; if (prm?.resource) { const x = R.endereco(prm.resource, o); if (!x || x.origin !== u.origin || !(`${semBarra(u.pathname)}/`).startsWith(`${semBarra(x.pathname)}/`)) throw erro('Os dados de acesso são de outro servidor. O trama parou aqui.'); recurso = String(prm.resource); }
    const emissor = String(prm?.authorization_servers.find((x) => typeof x === 'string') ?? u.origin), e = R.endereco(emissor, o); if (!e) throw erro('O servidor de acesso tem um endereço que o trama não aceita.');
    const ec = semBarra(e.pathname), m = await primeiro([`${e.origin}/.well-known/oauth-authorization-server${ec}`, `${e.origin}/.well-known/openid-configuration${ec}`, ...(ec ? [`${e.origin}${ec}/.well-known/openid-configuration`] : [])], o, (j) => j.authorization_endpoint && j.token_endpoint);
    if (!m) throw erro('Não achei onde entrar neste servidor.', { semLogin: true });
    if (semBarra(m.issuer) !== semBarra(emissor)) throw erro('O servidor de acesso se apresentou com outro nome. O trama parou aqui.');
    for (const k of ['authorization_endpoint', 'token_endpoint', 'registration_endpoint', 'revocation_endpoint']) if (m[k] !== undefined && !R.endereco(m[k], o)) { if (k === 'revocation_endpoint') delete m[k]; else throw erro('O servidor de acesso tem um endereço que o trama não aceita.'); }
    if (!Array.isArray(m.code_challenge_methods_supported) || !m.code_challenge_methods_supported.includes('S256')) throw erro('Este servidor não protege o código de entrada. O trama não entra assim.');
    const pedidos = (d.scope ? d.scope.split(/\s+/) : Array.isArray(prm?.scopes_supported) ? prm.scopes_supported : []).filter((x) => typeof x === 'string' && /^[\x21\x23-\x5b\x5d-\x7e]{1,300}$/.test(x)).slice(0, 200);
    return { url: u.href, local, recurso, emissor: m.issuer, m, escopos: pedidos };
  }

  /** Quem é o trama para este servidor: o cadastro automático na hora, ou a ficha pública. `ficha`: ela primeiro (o catálogo sabe quem só aceita assim). */
  async function apresentar(d, volta, ficha) {
    const pelaFicha = identidade && d.m.client_id_metadata_document_supported === true ? { id: identidade, metodo: 'none' } : null; if (pelaFicha && (ficha || !d.m.registration_endpoint)) return pelaFicha;
    if (!d.m.registration_endpoint) throw erro('Este servidor só aceita programas cadastrados por ele.', { fechado: true });
    const aceita = Array.isArray(d.m.token_endpoint_auth_methods_supported) ? d.m.token_endpoint_auth_methods_supported : ['client_secret_basic'], metodo = ['none', 'client_secret_post', 'client_secret_basic'].find((x) => aceita.includes(x)) ?? 'none';
    const r = await pede(d.m.registration_endpoint, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ client_name: nome, redirect_uris: [volta], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: metodo, application_type: 'native' }) }, { de: d.url, local: d.local });
    const entrou = r.st >= 200 && r.st < 300 && typeof r.j?.client_id === 'string'; if (!entrou && pelaFicha && r.st < 500) return pelaFicha;
    if (!entrou) throw erro(r.st >= 500 ? `O servidor de acesso falhou (${r.st}). Tente de novo daqui a pouco.` : 'Este servidor só aceita programas cadastrados por ele.', { fechado: r.st < 500, porque: curto(r.j?.error_description || r.j?.error) });
    const segredo = typeof r.j.client_secret === 'string' && r.j.client_secret ? r.j.client_secret : undefined, dado = r.j.token_endpoint_auth_method;
    return { id: r.j.client_id, ...(segredo && { segredo, ...(Number(r.j.client_secret_expires_at) > 0 && { ate: Number(r.j.client_secret_expires_at) * 1000 }) }), metodo: !segredo ? 'none' : dado === 'client_secret_basic' || dado === 'client_secret_post' ? dado : metodo === 'none' ? (aceita.includes('client_secret_post') ? 'client_secret_post' : 'client_secret_basic') : metodo };
  }

  /** Troca um código (ou a renovação) pelo acesso. */
  async function trocar(g, dados) {
    const c = g.cliente, corpo = new URLSearchParams({ ...dados, resource: g.recurso }), h = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' };
    if (c.metodo === 'client_secret_basic') h.authorization = `Basic ${Buffer.from(`${encodeURIComponent(c.id)}:${encodeURIComponent(c.segredo)}`).toString('base64')}`;
    else { corpo.set('client_id', c.id); if (c.segredo) corpo.set('client_secret', c.segredo); }
    const r = await pede(g.troca, { method: 'POST', headers: h, body: corpo.toString() }, { de: g.url, local: g.local }), j = r.j;
    if (r.st >= 500 || r.st === 429) throw erro(`O servidor de acesso falhou (${r.st}). Tente de novo daqui a pouco.`, { passa: true });
    if (r.st < 200 || r.st > 299 || typeof j?.access_token !== 'string' || !j.access_token) throw erro(`O servidor de acesso recusou${j?.error ? `: ${curto(j.error_description || j.error)}` : '.'}`, { recusou: curto(j?.error, 60) || 'invalid' });
    if (j.token_type && !/^bearer$/i.test(j.token_type)) throw erro('O servidor deu um tipo de acesso que o trama não usa.');
    if (!/^[\x21-\x7e]+$/.test(j.access_token)) throw erro('O servidor deu um acesso com letras estranhas.');
    const s = Number(j.expires_in), novo = typeof j.refresh_token === 'string' && j.refresh_token ? j.refresh_token : g.renova;
    return { ...g, acesso: j.access_token, vence: Number.isFinite(s) && s > 0 ? agora() + s * 1000 : null, ...(novo && { renova: novo }), escopo: typeof j.scope === 'string' ? j.scope : g.escopo };
  }

  /** O caminho inteiro. `aoAbrir(desistir)` avisa que o navegador abriu e entrega o jeito de cancelar. */
  async function entrar(url, { local = false, ler: soLer = false, padrao = false, ficha = false, cliente, porta = 0, aoAbrir = () => {} } = {}) {
    const d = await descobrir(url, { local }); if (d.livre) return { livre: true };
    let terminar, desistir; const resposta = new Promise((sim, nao) => { terminar = sim; desistir = nao; }), estado = aleatorio(24), prova = aleatorio(48); resposta.catch(() => {});
    const srv = http.createServer((q, s) => {
      let u; try { u = new URL(q.url, 'http://127.0.0.1'); } catch { s.writeHead(400).end(); return; } if (q.method !== 'GET' || u.pathname !== '/volta') { s.writeHead(404).end(); return; }
      const p = Object.fromEntries(u.searchParams), diz = (st, ...t) => { s.writeHead(st, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'referrer-policy': 'no-referrer', connection: 'close' }).end(PAGINA(...t)); };
      if (!igual(p.state, estado)) { diz(400, 'Entrada não reconhecida', 'Esta resposta não é da tentativa aberta no trama.', false); return; }
      if (p.code && !p.error) diz(200, 'Pronto', 'Pode fechar esta aba e voltar ao trama.', true); else diz(200, 'A entrada não terminou', 'Volte ao trama e tente de novo.', false);
      terminar(p);
    });
    const ouvir = (n) => new Promise((sim, nao) => { srv.once('error', nao); srv.listen(n, '127.0.0.1', () => { srv.off('error', nao); sim(); }); });
    // o cadastro automático vale para a porta dele: ocupada agora, o trama se apresenta de novo. A ficha vale para as portas escritas nela
    let meu = cliente && cliente.emissor === d.emissor && !(cliente.ate && cliente.ate < agora()) ? cliente : null; const daFicha = !!meu && meu.id === identidade;
    if (meu) try { await ouvir(porta); } catch { if (!daFicha) meu = null; }
    for (const p of srv.listening ? [] : [...portas, 0]) try { await ouvir(p); break; } catch (e) { if (!p) throw e; }
    let relogio;
    try {
      const n = srv.address().port, volta = `http://127.0.0.1:${n}/volta`; if (!meu) meu = { ...(await apresentar(d, volta, ficha)), emissor: d.emissor };
      const quer = soLer && !padrao ? soLeitura(d.escopos) : null, escopos = [...new Set([...(quer ?? d.escopos), ...(Array.isArray(d.m.scopes_supported) && d.m.scopes_supported.includes('offline_access') ? ['offline_access'] : [])])];
      const a = new URL(d.m.authorization_endpoint); for (const [k, v] of Object.entries({ response_type: 'code', client_id: meu.id, redirect_uri: volta, state: estado, code_challenge: b64u(crypto.createHash('sha256').update(prova).digest()), code_challenge_method: 'S256', resource: d.recurso, ...(escopos.length && { scope: escopos.join(' ') }), ...(escopos.includes('offline_access') && { prompt: 'consent' }) })) a.searchParams.set(k, v);
      await abrir(a.href); aoAbrir(() => desistir(erro('Entrada cancelada.', { cancelado: true })));
      const p = await Promise.race([resposta, new Promise((_, nao) => { relogio = setTimeout(() => nao(erro('A entrada não terminou em 10 minutos. Tente de novo.')), espera); })]);
      if (p.iss !== undefined ? semBarra(p.iss) !== semBarra(d.emissor) : d.m.authorization_response_iss_parameter_supported === true) throw erro('A resposta veio de outro lugar. O trama parou aqui.');
      if (p.error) throw erro(p.error === 'access_denied' ? 'Você não deu a permissão, e nada foi ligado.' : `O servidor de acesso recusou: ${curto(p.error_description || p.error)}`, { recusou: curto(p.error, 60), negou: p.error === 'access_denied' });
      return await trocar({ url: d.url, ...(local && { local }), recurso: d.recurso, emissor: d.emissor, cliente: meu, porta: n, troca: d.m.token_endpoint, ...(d.m.revocation_endpoint && { fim: d.m.revocation_endpoint }), ...(quer && { soLeitura: true }), escopo: escopos.join(' ') }, { grant_type: 'authorization_code', code: String(p.code), redirect_uri: volta, code_verifier: prova });
    } finally { clearTimeout(relogio); srv.close(); srv.closeIdleConnections?.(); }
  }
  const renovar = (g) => { if (!g.renova) return Promise.reject(erro('A entrada venceu. Entre de novo.', { recusou: 'sem renovação' })); return trocar(g, { grant_type: 'refresh_token', refresh_token: g.renova }); };
  /** Avisa o fabricante de que este acesso acabou. Se ele não responder, o trama apaga o que tem do mesmo jeito. */
  async function sair(g) {
    if (!g?.fim) return false; const c = g.cliente, h = { 'content-type': 'application/x-www-form-urlencoded' };
    for (const [token, tipo] of [[g.renova, 'refresh_token'], [g.acesso, 'access_token']]) if (token) try {
      const corpo = new URLSearchParams({ token, token_type_hint: tipo }); if (c.metodo === 'client_secret_basic') h.authorization = `Basic ${Buffer.from(`${encodeURIComponent(c.id)}:${encodeURIComponent(c.segredo)}`).toString('base64')}`; else { corpo.set('client_id', c.id); if (c.segredo) corpo.set('client_secret', c.segredo); }
      await pede(g.fim, { method: 'POST', headers: h, body: corpo.toString() }, { de: g.url, local: g.local });
    } catch { /* sem resposta: o acesso daqui já foi apagado */ }
    return true;
  }
  return { descobrir, entrar, renovar, sair };
}
module.exports = { criarEntrada, lerDesafio, soLeitura, ler, curto, VERSAO, FICHA, PORTAS };
