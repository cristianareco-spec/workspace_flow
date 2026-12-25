// Debug (0.44): as travas do motor. O que o trama pode abrir num sistema, que pedido passa e que pedido fica segurado,
// e o que é escondido antes de sair daqui. Regras puras: node --experimental-strip-types tests/debug-regras-0.44.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as mapear from '../src/data/mapear.ts';
const require = createRequire(import.meta.url);
const R = require('../electron/debug-regras.cjs');
let n = 0; const ok = (v, msg) => { n++; assert.ok(v, msg); }, igual = (a, b, msg) => { n++; assert.deepEqual(a, b, msg); };

/* ---------- que endereço pode ser aberto ---------- */
const O = 'https://homolog.exemplo.com';
for (const u of [`${O}/clientes`, `${O}/clientes/12?aba=dados`, `${O}/#/pedidos`, `${O}/relatorios/mensal`, `${O}/configuracoes`]) igual(R.podeAbrir(u, O), '', `abre ${u}`);
for (const u of [`${O}/logout`, `${O}/sair`, `${O}/conta/sair`, `${O}/#/logout`, `${O}/auth/sign-out`, `${O}/users/sign_out`, `${O}/Account/LogOff`]) igual(R.podeAbrir(u, O), 'sair', `a tela de sair nunca abre: ${u}`);
for (const u of [`${O}/clientes/3/excluir`, `${O}/pedidos/9/cancelar`, `${O}/users/3/delete`, `${O}/relatorio/exportar`, `${O}/nota?acao=imprimir`, `${O}/arquivo.pdf`, `${O}/manual.docx`]) igual(R.podeAbrir(u, O), 'acao', `parece executar uma ação: ${u}`);
for (const u of ['https://outro.com/clientes', 'http://homolog.exemplo.com/clientes', 'https://homolog.exemplo.com:8443/x', 'javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,oi', '', 'https://ana:senha@homolog.exemplo.com/x', 'nada']) igual(R.podeAbrir(u, O), 'fora', `não é deste sistema: ${u}`);
// palavras que contêm "sair" ou "remover" por acaso não barram
for (const u of [`${O}/saida-de-estoque`, `${O}/entradas-e-saidas`, `${O}/removerias`, `${O}/canceladora`, `${O}/printers`]) igual(R.podeAbrir(u, O), '', `só a palavra inteira barra: ${u}`);
// a mesma regra da tela (src/data/mapear.ts): as duas listas não podem se separar
for (const u of [`${O}/clientes`, `${O}/sair`, `${O}/x/excluir`, `${O}/x/exportar`, `${O}/a.pdf`, `${O}/saida-de-estoque`, `${O}/#/logout`, `${O}/config?aba=imprimir`, `${O}/baixar`]) igual(!!R.podeAbrir(u, O), mapear.perigoso('', u), `tela e motor dizem o mesmo de ${u}`);

/* ---------- que pedido passa durante a visita ---------- */
const pede = (metodo, url, corpo, mais) => R.decide({ metodo, url, corpo, tipo: 'xhr', ...mais });
// ler sempre passa
for (const u of [`${O}/api/clientes`, `${O}/api/clientes/3`, 'https://api.exemplo.com/v1/pedidos?pagina=2']) for (const m of ['GET', 'HEAD', 'OPTIONS']) igual(pede(m, u), '', `${m} ${u} passa`);
// gravar nunca passa sozinho
for (const m of ['PUT', 'PATCH', 'DELETE']) igual(pede(m, `${O}/api/clientes/3`), 'grava', `${m} fica segurado`);
for (const u of ['/api/clientes', '/api/pedidos/3/aprovar', '/api/usuarios/novo', '/api/enviar-email', '/api/visto', '/api/pagamento/confirmar', '/clientes', '/rest/v1/rpc/zerar_estoque']) igual(pede('POST', O + u), 'grava', `POST ${u} fica segurado`);
// o POST que só lê passa: muito sistema de empresa consulta assim
for (const u of ['/api/clientes/buscar', '/api/clientes/search', '/api/relatorios/vendas/consultar', '/api/report/query', '/pedidos/listar', '/api/grid/list', '/api/auth/refresh', '/oauth2/token', '/signalr/negotiate', '/_blazor/negotiate', '/rest/v1/rpc/buscar_pedidos', '/api/produtos/autocomplete']) igual(pede('POST', O + u), '', `POST ${u} só lê, passa`);
// renovar ou conferir a entrada passa; abrir e fechar uma sessão, não
for (const u of ['/api/session/refresh', '/api/session/check', '/api/auth/session/status', '/api/auth/verify', '/api/token/validate', '/api/auth/me', '/refresh', '/api/ping', '/api/v1/auth/refresh-token']) igual(pede('POST', O + u), '', `POST ${u} só confere a entrada, passa`);
for (const u of ['/api/session', '/api/sessoes', '/api/profile', '/api/perfil', '/api/subscriptions/3/renew', '/api/assinaturas/3/renovar', '/api/emprestimos/renovar', '/api/verify-email', '/api/me/password']) igual(pede('POST', O + u), 'grava', `POST ${u} muda alguma coisa, fica segurado`);
// a mesma palavra lê uma lista e marca um registro: com o registro no endereço, é marcar
for (const u of ['/Grid/Orders_Read', '/Home/Clientes_Read', '/api/relatorios/vendas', '/api/clientes/count', '/api/permissoes/check', '/api/notas/preview', '/api/frete/calcular', '/api/clientes/3/carregar', '/api/store/products/search', '/api/dataset/query']) igual(pede('POST', O + u), '', `POST ${u} só lê, passa`);
for (const u of ['/api/notificacoes/read', '/api/notifications/read', '/api/mensagens/ler', '/api/posts/1/view', '/api/posts/count', '/api/tasks/4/check', '/api/tasks/check', '/api/orders/1/status', '/api/orders/status', '/api/mark-as-read', '/api/pedidos/9/calcular', '/api/posts/3/report', '/clientes/store', '/api/visitas/contar']) igual(pede('POST', O + u), 'grava', `POST ${u} deixa marca, fica segurado`);
// um GET que age também fica: sistema antigo apaga e aprova assim
for (const u of ['/clientes/3/excluir', '/index.php?acao=excluir&id=3', '/pedidos/9/aprovar', '/api/cache/clear', '/avisos/3/marcar-lida', '/pedidos/aprovar?id=9']) for (const m of ['GET', 'HEAD']) igual(pede(m, O + u), 'grava', `${m} ${u} age, fica segurado`);
igual(R.decide({ metodo: 'GET', url: `${O}/clientes/3/excluir`, tipo: 'subFrame', origem: O }), 'grava', 'dentro de uma moldura também'); igual(R.decide({ metodo: 'GET', url: `${O}/clientes/3/excluir`, tipo: 'image', origem: O }), 'grava', 'e disfarçado de imagem');
igual(pede('OPTIONS', `${O}/api/pedidos/9/aprovar`), '', 'a pergunta do navegador antes do pedido passa'); igual(pede('GET', `${O}/pedidos/9/aprovar`, undefined, { liberados: ['GET /pedidos/:id/aprovar'] }), '', 'a pessoa pode liberar um GET que só lê');
// e o que a tela pede para se desenhar continua chegando
for (const u of ['/api/contas/pagar', '/api/pedidos?status=aprovar', '/api/logs?tipo=excluir&campos=id,cancelar', '/api/pedidos/9/pagamentos', '/api/relatorios/exportacoes', '/api/users?select=id,lastLogoutAt', '/api/orders/open', '/api/imports/3', '/api/sync/status', '/locales/pt/sair.svg', '/api/pedidos/9/itens?ordem=enviar', '/api/exportar/modelos', '/api/v2/processos/12']) igual(pede('GET', O + u, undefined, { origem: O }), '', `GET ${u} é dado da tela, passa`);
// a palavra de gravar manda na de ler
for (const u of ['/api/busca/salvar', '/api/list/create', '/api/relatorio/enviar', '/api/consulta/excluir']) igual(pede('POST', O + u), 'grava', `POST ${u}: gravar vence`);
// GraphQL: o que vale é o que está escrito no pedido
const gql = (q, mais = {}) => JSON.stringify({ query: q, ...mais });
igual(pede('POST', `${O}/graphql`, gql('query Clientes { clientes { id } }')), '', 'consulta GraphQL passa');
igual(pede('POST', `${O}/graphql`, gql('{ clientes { id } }')), '', 'consulta GraphQL curta passa');
igual(pede('POST', `${O}/graphql`, gql('fragment F on C { id }\n query X { c { ...F } }')), '', 'consulta com fragmento passa');
igual(pede('POST', `${O}/graphql`, gql('mutation Apaga { apagar(id: 1) }')), 'grava', 'mudança GraphQL fica segurada');
igual(pede('POST', `${O}/graphql`, gql('query A { a } mutation B { b }', { operationName: 'A' })), 'grava', 'com uma mudança no meio, fica segurado');
igual(pede('POST', `${O}/graphql`, JSON.stringify([{ query: '{ a }' }, { query: 'mutation { b }' }])), 'grava', 'lote com uma mudança fica segurado');
igual(pede('POST', `${O}/graphql`, gql('# mutation só no comentário\n{ a }')), '', 'a palavra num comentário não conta');
igual(pede('POST', `${O}/graphql`, gql('{ busca(texto: "mutation x") { id } }')), '', 'a palavra num texto não conta');
igual(pede('POST', `${O}/graphql`, JSON.stringify({ operationName: 'GetClientes', extensions: { persistedQuery: {} } })), '', 'consulta guardada com nome de leitura passa');
igual(pede('POST', `${O}/graphql`, JSON.stringify({ operationName: 'SalvarCliente', extensions: {} })), 'grava', 'consulta guardada com nome de gravar fica');
igual(pede('POST', `${O}/graphql`, undefined), 'grava', 'sem ver o que vai escrito, fica segurado');
// Firestore e Firebase falam por POST até para ler
igual(pede('POST', 'https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel?x=1'), '', 'escuta do Firestore passa');
igual(pede('POST', 'https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents:runQuery'), '', 'consulta do Firestore passa');
igual(pede('POST', 'https://firestore.googleapis.com/google.firestore.v1.Firestore/Write/channel?x=1'), 'grava', 'gravação do Firestore fica');
igual(pede('POST', 'https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents:commit'), 'grava', 'commit do Firestore fica');
igual(pede('POST', 'https://securetoken.googleapis.com/v1/token?key=x'), '', 'renovar a entrada passa');
// sair fica segurado em qualquer jeito de pedir, até escondido e por GET
for (const m of ['GET', 'POST', 'DELETE']) igual(pede(m, `${O}/api/logout`), 'sair', `${m} /api/logout nunca sai daqui`);
igual(pede('POST', `${O}/auth/v1/logout?scope=local`), 'sair', 'sair do Supabase');
igual(pede('GET', `${O}/oidc/endsession`), 'sair', 'fim de sessão');
for (const u of ['/logoutUser', '/api/auth/logoutAll', '/doLogout', '/index.php?page=logout', '/auditoria?tipo=logout', '/sessions/7/destroy']) igual(pede('GET', O + u), 'sair', `sair, escrito de outro jeito: ${u}`);
// uma imagem ou um programa que na verdade é a saída (truque antigo), e os que são só arquivo
const como = (tipo, url) => R.decide({ metodo: 'GET', url: url.startsWith('/') ? O + url : url, tipo, origem: O });
for (const [t, u] of [['image', '/logout'], ['image', '/index.php?acao=logout'], ['script', '/logout.php'], ['stylesheet', '/sair'], ['image', 'https://sso.exemplo.com/logout']]) igual(como(t, u), 'sair', `${t} ${u} encerraria a sessão`);
for (const [t, u] of [['image', '/icones/logout.svg'], ['image', '/_next/image?url=%2Ficones%2Flogout.png&w=64'], ['script', '/src/telas/Logout.tsx?t=1'], ['script', '/assets/logout-3f2a.js'], ['stylesheet', 'https://fonts.googleapis.com/css2?family=Material+Symbols&icon_names=home,logout,delete'], ['image', 'https://img.icons8.com/ios/50/logout'], ['xhr', '/icones/logout.svg'], ['xhr', 'https://api.iconify.design/mdi.json?icons=home,logout,delete'], ['font', '/fontes/sair.woff2']]) igual(como(t, u), '', `${t} ${u} é só um desenho ou um programa`);
// as métricas do sistema não contam a visita do trama
for (const u of ['https://www.google-analytics.com/g/collect?v=2', 'https://o1.ingest.sentry.io/api/1/envelope/', 'https://region1.analytics.google.com/g/collect', `${O}/_vercel/insights/view`, 'https://www.facebook.com/tr/?id=1', 'https://app.posthog.com/e/']) for (const m of ['GET', 'POST']) igual(pede(m, u), 'metrica', `métrica não recebe a visita: ${u}`);
igual(R.decide({ metodo: 'POST', url: `${O}/coleta`, tipo: 'ping' }), 'metrica', 'aviso em segundo plano (beacon)');
// o que a pessoa liberou passa; o de sair, nunca
igual(pede('POST', `${O}/api/visto/9`, undefined, { liberados: ['POST /api/visto/:id'] }), '', 'liberado pela pessoa');
igual(pede('POST', `${O}/api/visto/9`, undefined, { liberados: ['POST /api/outra'] }), 'grava', 'só o que ela liberou');
igual(pede('POST', `${O}/api/logout`, undefined, { liberados: ['POST /api/logout'] }), 'sair', 'sair não se libera');
// produção: só leitura de verdade. Nem o POST que parece consulta passa sem a pessoa
igual(pede('POST', `${O}/api/clientes/buscar`, undefined, { estrito: true }), 'grava', 'em produção, POST só com a palavra da pessoa');
igual(pede('POST', `${O}/api/clientes/buscar`, undefined, { estrito: true, liberados: ['POST /api/clientes/buscar'] }), '', 'e com a palavra dela, passa');
igual(pede('POST', `${O}/graphql`, gql('{ a }'), { estrito: true }), '', 'consulta GraphQL escrita como consulta passa até em produção');
igual(pede('POST', `${O}/api/auth/refresh`, undefined, { estrito: true }), '', 'renovar a entrada passa até em produção');

/* ---------- o nome de um pedido, sem número nem código ---------- */
igual(R.rotuloPedido('post', `${O}/api/clientes/123/notas/4f2c1d6e-8a5b-4c3d-9e1f-2a3b4c5d6e7f?x=1`), 'POST /api/clientes/:id/notas/:id');
igual(R.rotuloPedido('GET', 'https://api.outro.com/v1/pedidos', O), 'GET api.outro.com/v1/pedidos', 'de outro lugar, leva o endereço');
igual(R.rotuloPedido('GET', `${O}/api/pedidos`, O), 'GET /api/pedidos');

/* ---------- o que é escondido ---------- */
const jwt = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'].join('.');
igual(R.limpaUrl(`${O}/api/x?token=abc123&pagina=2&senha=1`), `${O}/api/x?token=•••&pagina=2&senha=•••`);
igual(R.limpaUrl(`${O}/volta#access_token=segredo&tipo=x`), `${O}/volta#•••`);
ok(!R.limpaUrl(`${O}/api/x?q=${jwt}`).includes('eyJ'), 'credencial no meio do endereço some');
igual(R.limpaUrl('https://ana:senha@x.com/a'), 'https://x.com/a', 'usuário e senha do endereço somem');
igual(R.limpaTexto(`Erro para ana.souza@empresa.com.br, CPF 123.456.789-09, tel (11) 91234-5678`), 'Erro para •••@•••, CPF •••, tel •••');
igual(R.limpaTexto('CNPJ 12.345.678/0001-90 e cartão 4111 1111 1111 1111'), 'CNPJ ••• e cartão •••');
ok(!R.limpaTexto(`Authorization: Bearer ${jwt}`).includes('eyJ'), 'credencial some do texto');
igual(R.limpaTexto("Cannot read properties of undefined (reading 'nome')"), "Cannot read properties of undefined (reading 'nome')", 'erro comum fica inteiro');
igual(R.limpaTexto('Pedido 123456789012 falhou em 2026-12-24 às 10:32:11'), 'Pedido 123456789012 falhou em 2026-12-24 às 10:32:11', 'número de pedido, data e hora ficam');
ok(R.limpaTexto('x'.repeat(9000)).length <= 600, 'texto enorme é cortado');

/* ---------- chave secreta à mostra no navegador ---------- */
const junta = (...p) => p.join('');
const papel = (r) => [Buffer.from('{"alg":"HS256"}').toString('base64url'), Buffer.from(JSON.stringify({ role: r, iss: 'supabase' })).toString('base64url'), 'a'.repeat(43)].join('.');
igual(R.chavesExpostas(`const k = "${junta('sk_', 'live_', 'A1b2C3d4E5f6G7h8I9j0K1l2')}";`).map((x) => x.tipo), ['Stripe (secreta)']);
igual(R.chavesExpostas(`const k = "${junta('AKIA', 'IOSFODNN7EXAMPLE')}"`).map((x) => x.tipo), ['AWS']);
igual(R.chavesExpostas(`x("${papel('service_role')}")`).map((x) => x.tipo), ['Supabase (service_role)']);
igual(R.chavesExpostas(`x("${papel('anon')}")`), [], 'a chave pública do Supabase é para estar lá');
igual(R.chavesExpostas(`const k = "${junta('pk_', 'live_', 'A1b2C3d4E5f6G7h8I9j0K1l2')}"`), [], 'a chave pública do Stripe também');
igual(R.chavesExpostas(junta('-----BEGIN ', 'PRIVATE KEY-----\nMIIabc')).map((x) => x.tipo), ['Chave privada']);
igual(R.chavesExpostas(`"${junta('sk-', 'ant-api03-', 'x'.repeat(40))}"`).map((x) => x.tipo), ['Anthropic']);
ok(R.chavesExpostas(`"${junta('sk_', 'live_', 'A1b2C3d4E5f6G7h8I9j0K1l2')}"`).every((x) => !JSON.stringify(x).includes('E5f6G7h8')), 'a chave achada nunca vai inteira no aviso');

/* ---------- é o de verdade? ---------- */
for (const h of ['http://localhost:3000', 'http://127.0.0.1:8080', 'http://loja.localhost:5173', 'http://[::1]:3000']) igual(R.ambienteDe(h), 'maquina', h);
for (const h of ['https://staging.exemplo.com', 'https://homolog.exemplo.com.br', 'https://app-hml.exemplo.com', 'https://dev.exemplo.com', 'https://exemplo-git-ramo.vercel.app', 'https://teste.exemplo.com', 'https://qa1.exemplo.com', 'http://192.168.0.12:8080', 'http://10.1.2.3', 'https://sandbox.exemplo.com', 'http://servidor.local', 'https://exemplo-preview.pages.dev']) igual(R.ambienteDe(h), 'teste', h);
for (const h of ['https://app.exemplo.com', 'https://exemplo.com.br', 'https://www.desenvolve.com', 'https://latest.exemplo.com', 'https://contestes.com']) igual(R.ambienteDe(h), 'producao', `na dúvida, é o de verdade: ${h}`);
igual(R.ambienteDe('nada'), '');
// onde roda um endereço que não é o do sistema: o que a pessoa disse vale, e na dúvida é o de verdade
{ const s = { url: 'https://staging.loja.com/', ambiente: 'teste', api: { base: 'https://api.loja.com/v1', ambiente: 'producao' } }, dito = { url: 'https://app.loja.com/', ambiente: 'teste', api: { base: 'https://api.loja.com/v1', ambiente: 'teste' } };
  igual(['https://staging.loja.com/x', 'https://api.loja.com/openapi.json', 'https://www.loja.com/', 'http://localhost:3000/docs', 'https://dev.loja.com/'].map((u) => R.ondeRoda(s, u)), ['teste', 'producao', 'producao', 'maquina', 'teste']);
  igual(['https://app.loja.com/docs', 'https://api.loja.com/docs', 'https://outra.com/docs', 'nada'].map((u) => R.ondeRoda(dito, u)), ['teste', 'teste', 'producao', 'producao']); }
// quem pede a senha é a porta do endereço, inteira: outra porta, outro nome ou a versão sem cadeado não recebem
{ const o = 'https://staging.loja.com', q = (url, info = {}, casa = o) => R.daPorta({ host: 'staging.loja.com', port: 443, ...info }, url, casa);
  igual([q(`${o}/a`), q('http://staging.loja.com/a', { port: 80 }), q(`${o}/a`, { isProxy: true }), q('https://outra.loja.com/a', { host: 'outra.loja.com' }), q(`${o}:8443/a`, { port: 8443 }), q(`${o}/a`, { port: 8443 }), q('nada')], [true, false, false, false, false, false, false]);
  igual([q('http://127.0.0.1:3000/x', { host: '127.0.0.1', port: 3000 }, 'http://127.0.0.1:3000'), q('http://loja.test/', { host: 'loja.test', port: 80 }, 'http://loja.test'), q('http://[::1]:3000/', { host: '::1', port: 3000 }, 'http://[::1]:3000')], [true, true, true]); }

/* ---------- o que a tela pede é conferido aqui ---------- */
const bom = R.limpaSistema({ id: 'abc', nome: ' Minha loja ', url: `${O}/painel?x=1#y`, ambiente: 'teste', liberados: ['POST /api/x', 7, 'x'.repeat(900)], limite: 9999, lembrar: 'sim', senha: 'oi' });
igual(bom, { id: 'abc', nome: 'Minha loja', url: `${O}/painel?x=1#y`, ambiente: 'teste', liberados: ['POST /api/x'], limite: 120, lembrar: false });
for (const ruim of [null, {}, { id: '../x', nome: 'a', url: O }, { id: 'a', nome: 'a', url: 'file:///x' }, { id: 'a', nome: 'a', url: 'https://ana:1@x.com' }]) { n++; assert.throws(() => R.limpaSistema(ruim), /sistema|endereço/i); }
// dizer que é teste não muda um endereço deste computador, e o da máquina não vira produção
igual(R.limpaSistema({ id: 'a', nome: '', url: 'http://localhost:3000' }), { id: 'a', nome: 'localhost:3000', url: 'http://localhost:3000/', ambiente: 'maquina', liberados: [], limite: 60, lembrar: false });
igual(R.limpaSistema({ id: 'a', nome: 'x', url: 'https://app.exemplo.com' }).ambiente, 'producao', 'sem a pessoa dizer, é o de verdade');

/* ---------- a API ligada ao sistema ---------- */
const comApi = (api) => R.limpaSistema({ id: 'a', nome: 'x', url: `${O}/`, ambiente: 'teste', api }).api;
igual(comApi({ base: 'https://api.staging.exemplo.com/v1/', ambiente: 'teste', entrada: 'telas', cabecalho: 'X-Chave', valor: 'segredo', onde: 'https://api.staging.exemplo.com/openapi.json?token=abc123def456' }).base, 'https://api.staging.exemplo.com/v1', 'a base fica sem a barra do fim');
igual(!!JSON.stringify(comApi({ base: 'https://api.staging.exemplo.com', entrada: 'chave', cabecalho: 'X-Chave', valor: 'segredo-da-pessoa', onde: 'https://api.staging.exemplo.com/openapi.json?token=abc123def456' })).match(/segredo-da-pessoa|abc123def456/), false, 'a chave não entra na lista de sistemas, nem escondida no endereço da descrição');
igual(comApi({ base: 'https://api.staging.exemplo.com', entrada: 'chave', cabecalho: 'X-Chave' }).cabecalho, 'X-Chave'); igual(comApi({ base: 'https://api.staging.exemplo.com', entrada: 'chave', cabecalho: 'X\r\nCookie: a' }).cabecalho, undefined, 'nome de cabeçalho com quebra de linha não passa');
igual(comApi({ base: 'https://api.staging.exemplo.com', entrada: 'qualquer' }).entrada, 'telas', 'só há dois jeitos de reconhecer'); igual(comApi({ base: 'http://localhost:4000/api', ambiente: 'producao' }).ambiente, 'maquina'); igual(comApi({ base: 'https://api.exemplo.com' }).ambiente, 'producao', 'sem a pessoa dizer, a API é a de verdade');
for (const base of ['', 'api', 'file:///x', 'https://ana:1@api.exemplo.com', 'https://api.exemplo.com/?x=1', 'https://api.exemplo.com/#x']) { n++; assert.throws(() => comApi({ base }), /endereço de API/, base); }
igual(comApi(undefined), undefined, 'sem API, nada muda');
console.log(`debug-regras: ${n} conferências, tudo certo`);
