// A entrada das conexões da IA (0.47), contra um servidor de mentira neste computador (tests/apoio/servidor-mcp.cjs): achar onde se
// entra, apresentar o trama, abrir a página, voltar com o código e guardar o acesso. E o servidor tenta enganar o trama de vários jeitos.
//   node tests/conexoes-entrada-0.47.mjs
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), erros = []; let n = 0;
const ok = (c, m) => { n += 1; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`);
const Mod = req('node:module'), antes = Mod._load; Mod._load = (q, ...r) => (q === 'electron' ? { app: { getPath: () => '/tmp' }, session: {}, ipcMain: { handle() {} } } : antes(q, ...r));
const { criarEntrada, lerDesafio, soLeitura } = req('../electron/conexoes-entrada.cjs'), { servidorMcp, navegador } = req('./apoio/servidor-mcp.cjs');
const recusa = async (p) => { try { await p; return ''; } catch (e) { return e.message; } };
const com = async (modo, f, extra = {}) => { const s = await servidorMcp(modo), abertas = [], voltas = []; const e = criarEntrada({ abrir: async (u) => { abertas.push(u); if (!modo.naoVolta) voltas.push(navegador(u)); }, espera: 4000, ...extra }); try { await f({ s, e, abertas, voltas }); } finally { await Promise.allSettled(voltas); await s.fechar(); } };
const L = { local: true };

// 1. o que o servidor diz quando recusa
igual(lerDesafio('Bearer realm="a, b", error="invalid_token", resource_metadata="https://x.com/.well-known/r", scope="read write"'), { realm: 'a, b', error: 'invalid_token', resource_metadata: 'https://x.com/.well-known/r', scope: 'read write' }, 'lê o desafio inteiro');
igual(lerDesafio('Basic realm="x"'), {}, 'desafio de outro tipo não vale'); igual(lerDesafio('Basic realm="x", Bearer scope=read'), { scope: 'read' }, 'desafio no meio de outros'); igual(lerDesafio(null), {}, 'sem desafio'); igual(lerDesafio('Bearer dica="a\\"b"'), { dica: 'a"b' }, 'aspas de dentro');

// 2. pedir só a leitura, quando os nomes deixam
igual(soLeitura(['read', 'write']), ['read'], 'read e write'); igual(soLeitura(['boards:read', 'boards:write', 'openid', 'email']), ['boards:read', 'openid', 'email'], 'com dois pontos');
igual(soLeitura(['data.records:read', 'data.records:write', 'schema.bases:read']), ['data.records:read', 'schema.bases:read'], 'com ponto'); igual(soLeitura(['read:me', 'offline_access', 'read:board:trello', 'write:board:trello']), ['read:me', 'offline_access', 'read:board:trello'], 'no começo');
igual(soLeitura(['read-mcp', 'write-repos', 'jobs']), ['read-mcp'], 'com traço'); igual(soLeitura(['https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/drive.readonly']), ['https://www.googleapis.com/auth/drive.readonly'], 'readonly');
igual(soLeitura(['mcp']), null, 'nome que não diz nada'); igual(soLeitura(['openid', 'email']), null, 'só quem é a pessoa não é leitura'); igual(soLeitura(['readwrite', 'read_write', 'spreadsheet']), null, 'read colado em write não é leitura'); igual(soLeitura([]), null, 'sem lista');

// 3. o caminho certo, do começo ao fim
await com({}, async ({ s, e, abertas }) => {
  const g = await e.entrar(s.url, L), a = new URL(abertas[0]), p = Object.fromEntries(a.searchParams);
  ok(s.acessos.has(g.acesso) && s.renovas.has(g.renova), 'sai com o acesso e a renovação'); igual([p.response_type, p.code_challenge_method, p.resource], ['code', 'S256', s.url], 'pede com o código protegido e para este servidor'); ok(p.state.length >= 30 && p.code_challenge.length === 43, 'estado e prova longos');
  igual([p.scope, p.prompt], ['read write offline_access', 'consent'], 'pede o que o servidor sugere, mais a renovação'); ok(/^http:\/\/127\.0\.0\.1:\d+\/volta$/.test(p.redirect_uri), 'volta só para este computador');
  const c = JSON.parse(s.pedidos.find((x) => x.p === '/cadastro').t); igual([c.client_name, c.application_type, c.token_endpoint_auth_method, c.redirect_uris], ['Trama', 'native', 'none', [p.redirect_uri]], 'o trama se apresenta como programa de computador'); ok(g.vence > Date.now() + 3_500_000, 'sabe quando vence');
  const troca = new URLSearchParams(s.pedidos.find((x) => x.p === '/troca').t); igual([troca.get('resource'), troca.get('client_id'), !!troca.get('code_verifier')], [s.url, g.cliente.id, true], 'a troca repete o servidor e leva a prova');
  ok(!s.pedidos.some((x) => x.p !== '/mcp' && x.h.authorization), 'o acesso não vai para outro lugar'); ok(!JSON.stringify(s.pedidos.map((x) => x.h)).includes(g.acesso), 'nem aparece antes da hora');
  // renovar: troca os dois e aproveita o cadastro
  const g2 = await e.renovar(g); ok(g2.acesso !== g.acesso && g2.renova !== g.renova && s.renovas.has(g2.renova) && !s.renovas.has(g.renova), 'a renovação gira'); igual([g2.porta, g2.cliente.id], [g.porta, g.cliente.id], 'e o cadastro continua');
  ok(/recusou/.test(await recusa(e.renovar(g))), 'renovação velha não vale duas vezes');
  // entrar de novo, com o mesmo cadastro e a mesma porta
  const g3 = await e.entrar(s.url, { ...L, cliente: g.cliente, porta: g.porta }); igual([s.clientes.size, g3.porta], [1, g.porta], 'a segunda entrada não se cadastra outra vez');
  igual(await e.sair(g3), true, 'sair avisa o servidor'); ok(!s.acessos.has(g3.acesso) && !s.renovas.has(g3.renova), 'e os dois acessos morrem lá');
});
await com({ segredo: true }, async ({ s, e }) => { const g = await e.entrar(s.url, L); igual([g.cliente.metodo, !!g.cliente.segredo], ['client_secret_post', true], 'servidor que dá segredo'); ok((await e.renovar(g)).acesso, 'e a renovação leva o segredo'); });
await com({ basico: true }, async ({ s, e }) => { const g = await e.entrar(s.url, L), t = s.pedidos.find((x) => x.p === '/troca'); ok(/^Basic /.test(t.h.authorization) && !new URLSearchParams(t.t).has('client_secret'), 'segredo no cabeçalho, com os sinais certos'); ok(await e.sair(g), 'sai do mesmo jeito'); });
await com({ ficha: true }, async ({ s, e, abertas }) => { const g = await e.entrar(s.url, L); igual([g.cliente.id, s.clientes.size, new URL(abertas[0]).searchParams.get('client_id')], ['https://exemplo.com/trama.json', 0, 'https://exemplo.com/trama.json'], 'com a ficha pública não precisa de cadastro'); }, { identidade: 'https://exemplo.com/trama.json' });
await com({}, async ({ s, e, abertas }) => { const g = await e.entrar(s.url, { ...L, ler: true }); igual([new URL(abertas[0]).searchParams.get('scope'), g.soLeitura], ['read offline_access', true], '"só ler" pede só a leitura'); });
await com({ escopos: ['mcp'] }, async ({ s, e, abertas }) => { const g = await e.entrar(s.url, { ...L, ler: true }); igual([new URL(abertas[0]).searchParams.get('scope'), g.soLeitura], ['mcp offline_access', undefined], 'nome que não diz nada: pede o sugerido, e a trava é do trama'); });
await com({ pede: 'read' }, async ({ s, e, abertas }) => { await e.entrar(s.url, L); igual(new URL(abertas[0]).searchParams.get('scope'), 'read offline_access', 'o desafio manda mais que a lista'); });
await com({ semDica: true }, async ({ s, e }) => { ok((await e.entrar(s.url, L)).acesso, 'sem a dica no cabeçalho, acha no lugar de sempre'); });
await com({ livre: true }, async ({ s, e, abertas }) => { igual([await e.entrar(s.url, L), abertas.length], [{ livre: true }, 0], 'servidor aberto não pede conta'); });
await com({ semRenova: true }, async ({ s, e }) => { const g = await e.entrar(s.url, L); ok(/venceu/.test(await recusa(e.renovar(g))), 'sem renovação, pede para entrar de novo'); });

// 4. o que não termina
await com({ nega: true }, async ({ s, e }) => { ok(/não deu a permissão/.test(await recusa(e.entrar(s.url, L))), 'a pessoa disse não'); igual(s.acessos.size, 0, 'e nada foi pedido'); });
await com({ recusaCadastro: true }, async ({ s, e, abertas }) => { ok(/só aceita programas cadastrados/.test(await recusa(e.entrar(s.url, L))), 'servidor com lista fechada'); igual(abertas.length, 0, 'e o navegador nem abre'); });
await com({ semRegistro: true }, async ({ s, e }) => { ok(/só aceita programas cadastrados/.test(await recusa(e.entrar(s.url, L))), 'servidor sem cadastro automático'); });
await com({ naoVolta: true }, async ({ s, e }) => { const t = Date.now(), p = e.entrar(s.url, { ...L, aoAbrir: (d) => setTimeout(d, 50) }); ok(/cancelada/.test(await recusa(p)) && Date.now() - t < 2000, 'cancelar para na hora'); });
await com({ naoVolta: true }, async ({ s, e }) => { ok(/não terminou/.test(await recusa(e.entrar(s.url, L))), 'ninguém voltou: desiste no prazo'); }, { espera: 300 });
await com({ trocaCai: true }, async ({ s, e }) => { ok(/falhou \(503\)/.test(await recusa(e.entrar(s.url, L))), 'servidor de acesso fora do ar'); });

// 5. o servidor tenta enganar
await com({ semPkce: true }, async ({ s, e, abertas }) => { ok(/não protege o código/.test(await recusa(e.entrar(s.url, L))), 'sem código protegido o trama não entra'); igual(abertas.length, 0, 'e nada abre'); });
await com({ issErrado: true }, async ({ s, e }) => { ok(/outro lugar/.test(await recusa(e.entrar(s.url, L))), 'resposta assinada por outro'); ok(!s.pedidos.some((x) => x.p === '/troca'), 'e o código não é trocado'); });
await com({ semIss: true }, async ({ s, e }) => { ok((await e.entrar(s.url, L)).acesso, 'servidor antigo que não assina a resposta continua entrando'); });
await com({ emissorErrado: true }, async ({ s, e }) => { ok(/outro nome/.test(await recusa(e.entrar(s.url, L))), 'emissor com outro nome'); });
await com({ recursoFora: true }, async ({ s, e }) => { ok(/outro servidor/.test(await recusa(e.entrar(s.url, L))), 'dados de acesso de outro servidor'); });
await com({ trocaFora: 'http://192.168.0.10/troca' }, async ({ s, e, abertas }) => { ok(/não aceita/.test(await recusa(e.entrar(s.url, L))), 'troca apontando para a rede da pessoa'); igual(abertas.length, 0, 'e nada abre'); });
await com({ dica: 'file:///etc/passwd' }, async ({ s, e }) => { ok(/não aceita/.test(await recusa(e.entrar(s.url, L))), 'dica que aponta para um arquivo do computador'); });
await com({ dica: 'http://10.0.0.5/x' }, async ({ s, e }) => { ok(/não aceita/.test(await recusa(e.entrar(s.url, L))), 'dica que aponta para a rede da pessoa'); });
await com({ desvia: true }, async ({ s, e }) => { await recusa(e.entrar(s.url, L)); ok(!s.pedidos.some((x) => x.p === '/fora'), 'desvio nunca é seguido'); });
await com({ grande: true }, async ({ s, e }) => { const t = Date.now(); await recusa(e.entrar(s.url, L)); ok(Date.now() - t < 5000, 'resposta enorme não prende o trama'); });
await com({ naoVolta: true }, async ({ s, e }) => { // alguém tenta fechar a entrada da pessoa com outro estado
  let volta; const p = e.entrar(s.url, { ...L, aoAbrir: () => {} }); for (let i = 0; i < 50 && !volta; i++) { await new Promise((r) => setTimeout(r, 20)); volta = s.pedidos.find((x) => x.p === '/cadastro') && JSON.parse(s.pedidos.find((x) => x.p === '/cadastro').t).redirect_uris[0]; }
  const r = await fetch(`${volta}?code=roubado&state=chute`); igual(r.status, 400, 'volta com outro estado é recusada'); ok(!s.pedidos.some((x) => x.p === '/troca'), 'e o código do ataque não é usado'); igual((await fetch(volta.replace('/volta', '/outra'))).status, 404, 'outro caminho não existe'); igual((await fetch(volta, { method: 'POST' })).status, 404, 'nem outro jeito de pedir');
  ok(/não terminou/.test(await recusa(p)), 'a entrada verdadeira continua esperando até o prazo');
}, { espera: 900 });
await com({}, async ({ s, e }) => { for (const u of ['http://exemplo.com/mcp', 'ftp://x.com', 'javascript:alert(1)', 'https://user:senha@exemplo.com/mcp', '']) ok(/inválido/.test(await recusa(e.entrar(u))), `endereço recusado: ${u}`); ok(/inválido/.test(await recusa(e.entrar(s.url))), 'http deste computador só quando a pessoa cadastrou assim'); });

console.log(erros.length ? `${erros.length} de ${n}:\n- ${erros.join('\n- ')}` : `conexoes-entrada: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
