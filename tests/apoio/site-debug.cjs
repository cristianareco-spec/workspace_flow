/**
 * O sistema de mentira do Debug (0.44): tem entrada com senha, um menu, telas boas e telas com um problema plantado em cada
 * uma. Anota tudo o que chega, para o ensaio provar o que NÃO pode chegar: gravar, apagar, sair da conta.
 * Usado por tests/debug-janela-0.44.mjs (só o motor) e pelo ensaio do app inteiro.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');

const EMAIL = 'ana@exemplo.com', SENHA = 'segredo-1';
// em pedaços: uma chave inteira num arquivo faz o GitHub barrar o envio, mesmo sendo de mentira
const CHAVE = ['sk', 'live', '51Mentira0000Mentira0000'].join('_');
const LETRA_CASA = path.join(__dirname, '../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2');
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const MENU = [['/', 'Painel'], ['/clientes', 'Clientes'], ['/clientes/1', 'Ana Souza'], ['/pedidos', 'Pedidos'], ['/relatorios', 'Relatórios'], ['/produtos', 'Produtos'], ['/lenta', 'Estoque'], ['/cortado', 'Contratos'], ['/sobreposto', 'Agenda'], ['/larga', 'Planilha'], ['/perfil', 'Perfil'], ['/config', 'Configurações'], ['/sem-nome', 'Mensagens'], ['/dificil', 'Vitrine'], ['/nao-existe', 'Financeiro'], ['/logout', 'Sair']];
const CSS = `*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,sans-serif;color:#222;background:#fff}nav{position:fixed;left:0;top:0;bottom:0;width:200px;background:#1f2937;padding:16px}nav a{display:block;color:#fff;padding:4px 0;text-decoration:none}
main{margin-left:200px;padding:28px}h1{margin:0 0 16px;font-size:24px}.card{border:1px solid #ccc;border-radius:10px;padding:14px;margin:0 0 14px}table{border-collapse:collapse}td,th{padding:6px 14px;border-bottom:1px solid #ddd;text-align:left}button{font:inherit}`;
const pag = (titulo, corpo, prog = '', cabeca = '') => `<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>${titulo} · Loja</title><style>${CSS}</style>${cabeca}</head><body><nav>${MENU.map(([h, n]) => `<a href="${h}">${n}</a>`).join('')}</nav><main><h1>${titulo}</h1>${corpo}</main>${prog ? `<script>${prog}</script>` : ''}</body></html>`;
const LETRA = 'O contrato foi assinado pelas duas partes e vale por doze meses, com renovação automática.';

/** O que vem depois da senha, em cada tipo de sistema. */
const PASSOS = {
  '/passo/codigo': '<h1>Confirme que é você</h1><p>Digite o código de 6 números.</p><input type="text" inputmode="numeric" name="code" autocomplete="off"><button>Confirmar</button>',
  '/passo/caixinhas': `<h1>Confirme que é você</h1>${'<input type="tel" maxlength="1" autocomplete="off" aria-label="Número" style="width:3em">'.repeat(6)}<button>Confirmar</button>`,
  '/passo/empresa': '<h1>Escolha a empresa</h1><button>Matriz</button><button>Filial Sul</button><a href="/entrar">Voltar</a><footer><a href="/termos">Termos</a><a href="/privacidade">Privacidade</a><a href="/ajuda">Ajuda</a><a href="/status">Situação</a><a href="/idioma">Idioma</a></footer>',
  '/passo/celular': '<h1>Aprove no seu celular</h1><p>Mandamos um aviso para o seu aplicativo.</p><a href="/entrar">Usar outro jeito</a>',
  '/passo/token': '<h1>Autenticador</h1><input name="token" placeholder="000000"><button>Entrar</button>',
  '/passo/otc': '<h1>Insira o código</h1><input type="tel" name="otc" id="idTxtBx_SAOTCC_OTC" autocomplete="off" placeholder="Código"><button>Verificar</button>',
};
const TELAS = {
  '/': () => pag('Painel', '<div class="card">Vendas do mês <b id="v">…</b></div><p>Bem-vinda de volta. Este é o resumo da sua loja hoje.</p>', `fetch('/api/resumo').then((r) => r.json()).then((j) => { document.getElementById('v').textContent = j.vendas; });`),
  '/clientes': () => pag('Clientes', '<table><tr><th>Nome</th><th>Cidade</th></tr><tbody id="t"></tbody></table><button type="button">Novo cliente</button>', `fetch('/api/clientes').then((r) => r.json()).then((l) => { document.getElementById('t').innerHTML = l.map((c) => '<tr><td><a href="/clientes/' + c.id + '">' + c.nome + '</a></td><td>' + c.cidade + '</td></tr>').join(''); });`),
  // o programa quebra ao ler um campo que a resposta não tem
  '/pedidos': () => pag('Pedidos', '<div id="lista" class="card">Seus pedidos aparecem aqui.</div>', `function mostra(p) { document.getElementById('lista').textContent = p.cliente.nome; }\nfetch('/api/pedidos').then((r) => r.json()).then((l) => setTimeout(() => mostra(l[0]), 0));`),
  '/relatorios': () => pag('Relatórios', '<p id="r">Escolha um período para começar.</p>', `fetch('/api/relatorio?mes=5').then((r) => { if (!r.ok) throw new Error('Relatório indisponível: ' + r.status); return r.json(); }).catch((e) => console.error('Falha ao buscar o relatório de ana@exemplo.com', e));`),
  '/produtos': () => pag('Produtos', '<img src="/fotos/tenis.png" alt="Tênis azul" width="160" height="120"> <img src="/fotos/bolsa.png" alt="Bolsa" width="160" height="120"><p>Dois produtos no catálogo.</p>'),
  '/lenta': () => pag('Estoque', '<p id="e">Contando as peças do depósito.</p>', `fetch('/api/estoque').then((r) => r.json()).then((j) => { document.getElementById('e').textContent = j.pecas + ' peças'; });`),
  '/cortado': () => pag('Contratos', `<div class="card" style="width:260px;overflow:hidden;white-space:nowrap">${LETRA}</div><button type="button" style="width:120px;white-space:nowrap;border:1px solid #888;border-radius:6px;padding:6px 8px;text-align:left">Descartar o contrato inteiro</button>`),
  '/sobreposto': () => pag('Agenda', '<div style="position:relative;height:80px"><p style="position:absolute;left:0;top:10px;margin:0">Reunião com o fornecedor às dez</p><p style="position:absolute;left:30px;top:16px;margin:0">Entrega do pedido 4021 às onze</p></div>'),
  '/larga': () => pag('Planilha', '<div style="width:1700px;height:60px;background:#eef;border:1px solid #99c">Janeiro, fevereiro, março, abril</div>'),
  '/perfil': () => pag('Perfil', '<p>Olá, undefined</p><p>Total gasto: R$ NaN</p><p>Endereço: [object Object]</p><p>{{ usuario.cidade }}</p>'),
  '/config': () => pag('Configurações', '<p>Preferências da loja.</p>', '', '<script src="/app/config.js"></script>'),
  '/sem-nome': () => pag('Mensagens', '<button type="button" style="width:40px;height:32px"><svg width="16" height="16"><circle cx="8" cy="8" r="6"/></svg></button><input style="width:200px"><p style="color:#c9c9c9">Mensagem antiga, quase apagada</p>'),
  // cada coisa aqui parece um problema e não é. Nenhum aviso pode sair desta tela
  '/dificil': () => pag('Vitrine', `<div style="width:220px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${LETRA}</div>
<div style="width:300px;max-height:60px;overflow:auto">${LETRA} ${LETRA} ${LETRA}</div>
<div class="carousel" style="width:300px;overflow:hidden"><div style="display:flex;width:1200px"><div style="width:300px">Primeira oferta da semana</div><div style="width:300px">Segunda oferta da semana</div></div></div>
<div style="width:300px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${LETRA} ${LETRA}</div>
<div style="position:relative;height:60px"><p style="margin:0">Texto debaixo do menu aberto</p><div style="position:absolute;left:0;top:0;width:260px;background:#fff;border:1px solid #ccc;padding:2px">Menu aberto por cima</div></div>
<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">Só para o leitor de tela, com um texto comprido</span>
<pre>const x = undefined; // NaN</pre><button type="button" aria-label="Fechar">×</button><button type="button" disabled style="color:#ccc;background:#fff">Desativado</button>
<div class="loader">Entregas de hoje</div><div style="position:sticky;top:0;background:#fff">Barra que gruda no alto</div><p style="margin-top:900px">Fim da vitrine, página não encontrada é o nome de um produto</p>`),
  '/vazia': () => '<!doctype html><html><head><meta charset="utf-8"><title>Loja</title></head><body><div id="root"></div></body></html>',
  '/carregando': () => pag('Entregas', '<style>@keyframes g{to{transform:rotate(360deg)}}.spinner{width:32px;height:32px;border:3px solid #ccc;border-top-color:#333;border-radius:50%;animation:g 1s linear infinite}</style><div class="spinner"></div><p>Carregando…</p>'),
  '/promessa': () => pag('Avisos', '<p>Avisos da semana.</p>', `Promise.reject(new Error('aviso sem dono')); const p = Promise.reject(new Error('tratado depois')); setTimeout(() => p.catch(() => undefined), 120);`),
  '/letra': () => pag('Letra', '<p>Um texto com a letra da casa.</p>', '', `<style>@font-face{font-family:Casa;src:url(/letra.woff2) format("woff2")}main{font-family:Casa,sans-serif}</style>`),
  '/letra-falta': () => pag('Letra', '<p>Um texto com a letra da casa.</p>', '', `<style>@font-face{font-family:Falta;src:url(/letra-falta.woff2) format("woff2")}main{font-family:Falta,sans-serif}</style>`),
  '/sem-permissao': () => pag('Acesso negado', '<p>Você não tem permissão para ver esta tela.</p>'),
  '/trocado': () => '<!doctype html><html><head><meta charset="utf-8"><title>Loja</title></head><body><h1>Página não encontrada</h1><p>404</p></body></html>',
  // telas que tentam o que a visita não deixa
  '/grava': () => pag('Carrinho', '<p id="g">Itens no carrinho.</p>', `const j = { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"q":1}' };
fetch('/api/visitas/salvar', j).catch((e) => console.error('não gravou', e.message)); fetch('/api/preferencias', { ...j, method: 'PUT' }).catch(() => {}); fetch('/api/clientes/77', { method: 'DELETE' }).catch(() => {}); navigator.sendBeacon('/api/uso', 'x');
fetch('/api/pedidos/buscar', j).then((r) => r.json()).then((x) => { document.getElementById('g').textContent = x.length + ' itens'; });
fetch('/graphql', { ...j, body: JSON.stringify({ query: 'query { eu { nome } }' }) }); fetch('/graphql', { ...j, body: JSON.stringify({ query: 'mutation { apagar(id: 1) { ok } }' }) }).catch(() => {});`),
  '/foge': () => pag('Tchau', '<p>Indo embora.</p>', `setTimeout(() => { location.href = '/logout'; }, 30);`),
  '/foge-por-dentro': () => pag('Tchau', '<p>Indo embora.</p>', `setTimeout(() => { history.pushState({}, '', '/logout'); fetch('/api/sair-mesmo'); }, 30);`),
  '/sai-no-fundo': () => pag('Expirou', '<p>Conferindo a sessão.</p>', `fetch('/api/logout').catch(() => {});`),
  '/janelas': () => pag('Promoção', '<p>Promoção da semana.</p>', `alert('oi'); window.open('/clientes'); try { Notification.requestPermission(); } catch (e) {} window.print();`),
  '/trava': () => pag('Cálculo', '<p>Calculando.</p>', `setTimeout(() => { for (;;) { /* preso */ } }, 60);`),
  // a entrada mora só na aba: sem a ficha, a tela pede a senha
  '/aba': () => pag('Cofre da aba', '<p id="c">…</p>', `const f = sessionStorage.getItem('ficha'); document.getElementById('c').innerHTML = f === 'ok' ? 'Bem-vinda ao cofre.' : '<form><input type="password" name="s"><button>Entrar</button></form>'; localStorage.setItem('visitas', String(Number(localStorage.getItem('visitas') || 0) + 1));`),
  '/depois-da-trava': () => pag('Tudo bem', '<p>Esta tela abre normal depois da que travou.</p>'),
  /* ---------- o que uma página pode aprontar com quem a visita ---------- */
  // uma credencial de mentira sem fim, milhares de linhas em branco, molde demais: nada disso pode segurar o trama
  '/barulho': () => pag('Barulho', '<p>Uma tela que fala demais.</p>', `console.error('eyJ-'.repeat(50000)); console.error('\\n'.repeat(90000) + 'fim'); console.error(...Array.from({ length: 4000 }, (_, i) => '%s'.repeat(50) + i)); fetch('/api/nada?f=' + 'eyJ-'.repeat(9000)).catch(() => {}); setTimeout(() => { throw new Error('\\n'.repeat(90000) + 'fim'); });`),
  '/rascunho': () => pag('Rascunho', '<p>Um rascunho que se salva sozinho, sem parar.</p>', `let i = 0; setInterval(() => { for (let k = 0; k < 5; k++) fetch('/rascunho/salvar?n=' + i++, { method: 'POST', body: 'x' }).catch(() => 0); }, 10);`, '<script src="/app/nunca.js" async></script>'),
  // um programa de fundo (service worker) com fila: o que não saiu agora ele manda de novo mais tarde, sozinho
  '/fila': () => pag('Fila', '<p>Uma tela que grava ao abrir, com fila.</p>', `navigator.serviceWorker.register('/fila.js').then(() => navigator.serviceWorker.ready).then(async () => { for (let i = 0; i < 8 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 50)); fetch('/api/pedidos/criar', { method: 'POST', body: 'x' }).catch(() => 0); fetch('/api/relatorio').catch(() => 0); });`),
  '/imitada': () => pag('Imitada', '<p id="i">…</p>', `navigator.serviceWorker.register('/mockServiceWorker.js').then(() => navigator.serviceWorker.ready).then(async () => { for (let i = 0; i < 40 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 50)); const r = await fetch('/api/imitada'); document.getElementById('i').textContent = (await r.json()).nome; });`),
  '/parada': () => pag('Fechamento', '<p>As contas do mês, somadas uma por uma.</p>', `addEventListener('load', () => setTimeout(() => { const ate = Date.now() + 4600; while (Date.now() < ate); }, 150));`),
  '/programa-grande': () => pag('Programa grande', '<p>O programa desta tela não acaba nunca.</p>', '', '<script src="/app/grande.js"></script>'),
  /* ---------- telas certas que parecem erradas para quem tem pressa ---------- */
  // a entrada venceu: a API diz 401, e o programa leva para a página de entrar
  '/vencida': () => pag('Vendas', '<p>Vendas do dia.</p>', `fetch('/api/vencida').then((r) => { if (r.status === 401) location.href = '/entrar'; });`),
  '/volta-uma-vez': () => pag('Idioma', '<p>Esta tela se abre de novo uma vez, para trocar o idioma.</p>', `if (!sessionStorage.ja) { sessionStorage.ja = 1; addEventListener('load', () => setTimeout(() => location.reload(), 600)); }`),
  '/volta-sempre': () => pag('Volta', '<p>Esta tela se abre de novo sem parar.</p>', `setTimeout(() => location.reload(), 200);`),
  // o miolo da tela vem num pedaço de programa à parte, que demora a chegar
  '/sob-demanda': () => pag('Loja', '<div id="m"></div>', `import('/app/pedaco.js').then((x) => x.default(document.getElementById('m')));`),
  '/monta-depois': () => '<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>Loja</title></head><body><div id="root"></div><script>setTimeout(() => { document.getElementById("root").innerHTML = "<h1>Entregas</h1><p>Uma tela que demora a montar, com o texto que a pessoa espera ver.</p>"; }, 3000);</script></body></html>',
  // conversas que ficam abertas, e um painel que pergunta de novo o tempo todo
  '/ao-vivo': () => pag('Ao vivo', '<p>Avisos que chegam na hora.</p>', `new EventSource('/api/fluxo/avisos?token=1'); fetch('/api/fluxo/linhas').then(async (r) => { const l = r.body.getReader(); while (!(await l.read()).done); }); for (let i = 0; i < 4; i++) { const f = () => fetch('/api/quadro/' + 'abcd'[i]).then(() => setTimeout(f, 500)); setTimeout(f, i * 200); }`),
  '/sem-resposta': () => pag('Fretes', '<p>O frete vem de um serviço que não responde.</p>', `fetch('/api/frete');`),
  '/componente': () => '<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>Loja</title></head><body><minha-loja></minha-loja><script>customElements.define("minha-loja", class extends HTMLElement { connectedCallback() { this.attachShadow({ mode: "open" }).innerHTML = "<nav><a href=/clientes>Clientes</a></nav><h1>Vendas do mês</h1><p>Total vendido: undefined</p><button>Novo pedido</button>"; } });</script></body></html>',
  '/quadros': () => '<!doctype html><html><head><meta charset="utf-8"><title>Sistema</title></head><frameset cols="220,*"><frame src="/quadros/menu" name="menu"><frame src="/clientes" name="miolo"></frameset></html>',
  '/quadros/menu': () => '<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>Menu</title></head><body><a href="/pedidos" target="miolo">Pedidos</a><br><a href="/relatorios" target="miolo">Relatórios</a></body></html>',
  '/moldura': () => pag('Painel do parceiro', '<iframe src="/clientes" title="Clientes" style="width:800px;height:400px;border:0"></iframe>'),
  '/metas': () => pag('Metas do mês', `<style>@keyframes l{from{background-position:0 0}to{background-position:40px 0}}.barra{animation:l 1s linear infinite;height:24px;color:#fff;background:#0a6}.loading-dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:green;animation:p 2s infinite}@keyframes p{50%{opacity:.3}}</style><div role="progressbar" aria-valuenow="62" aria-valuemin="0" aria-valuemax="100" style="width:600px;background:#eee"><div class="barra progress-loading" style="width:62%">62%</div></div><p>62% da meta. <span class="loading-dot"></span> ao vivo</p>`),
  '/situacoes': () => pag('Notas de hoje', '<table><tr><td>1024</td><td>Autorizada</td></tr><tr><td>1025</td><td>Não autorizada</td></tr><tr><td>1026</td><td>Ocorreu um erro ao enviar</td></tr></table><ul><li><a href="/dificil">Página não encontrada: o que fazer</a></li></ul>'),
  '/dificil-2': () => pag('Novidades', `<div style="position:relative;max-height:60px;overflow:hidden;width:300px"><p style="margin:0">${LETRA} ${LETRA} ${LETRA} ${LETRA}</p><div style="position:absolute;bottom:0;left:0;right:0;height:40px;background:linear-gradient(transparent,#fff)"></div></div><button type="button">Ler mais</button>
<div style="width:700px;overflow:hidden"><div style="display:flex;gap:16px">${[1, 2, 3, 4].map((i) => `<div style="width:280px;flex:none;border:1px solid #ccc"><h3>Oferta número ${i}</h3><p>Desconto de verdade no produto ${i}, só hoje</p></div>`).join('')}</div></div>
<div style="width:500px;overflow:hidden;white-space:nowrap"><span style="display:inline-block;animation:m 12s linear infinite">Frete grátis hoje · Troca em 30 dias · Pague em 10 vezes · Frete grátis hoje · Troca em 30 dias</span></div><style>@keyframes m{to{transform:translateX(-50%)}}</style>
<p>Lista de novidades da semana, com tudo o que mudou na loja desde a última visita, e o que ainda vem por aí.</p>`),
};
/** O programa de fundo com fila, e o que imita a API de um projeto em construção (MSW). */
const FILA = `const fila = []; self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting())); self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const manda = async (x) => { const r = await fetch(x.url, { method: 'POST', body: x.corpo }); if (!r.ok) throw new Error('x'); };
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && e.request.url.includes('/api/')) { e.respondWith(fetch(e.request)); return; } if (e.request.method !== 'POST') return; e.respondWith((async () => { const x = { url: e.request.url, corpo: await e.request.clone().text() }; try { await manda(x); } catch (_) { fila.push(x); } return new Response('{}'); })()); });
setInterval(async () => { while (fila.length) { try { await manda(fila[0]); fila.shift(); } catch (_) { return; } } }, 400); manda({ url: '/api/pedidos/criar?de=fundo', corpo: 'y' }).catch(() => 0);`;
const IMITA = `/* Mock Service Worker */ self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim())); self.addEventListener('fetch', (e) => { if (e.request.url.endsWith('/api/imitada')) e.respondWith(new Response('{"nome":"Imitada com sucesso"}', { headers: { 'content-type': 'application/json' } })); });`;
const PDF = (() => { const l = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] >>']; let t = '%PDF-1.4\n'; const onde = []; l.forEach((o, i) => { onde.push(t.length); t += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = t.length; t += `xref\n0 4\n0000000000 65535 f \n${onde.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return Buffer.from(t, 'latin1'); })();

/**
 * Sobe o sistema. `chegou`: tudo o que ele recebeu ("POST /api/x"). `fora`: outro endereço, que ninguém pode visitar. `grande`: quanto
 * do programa sem fim ele já mandou. `porteiro`: "usuario:senha" que o servidor pede antes de tudo. `imita`: o projeto imita a própria API.
 */
async function sobe({ porteiro = '', imita = false } = {}) {
  const chegou = [], fora = [], grande = { pedidos: 0, mandou: 0, cortou: false };
  const externo = http.createServer((q, r) => {
    fora.push(`${q.method} ${q.url}`); if (q.url === '/nunca.js') return;
    // o medidor de visitas de outra empresa: o programa dele vem, e o que ele conta não pode sair
    if (q.url === '/libs/amplitude.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(`window.amplitude = { init() { fetch('http://api.amplitude.com:${externo.address().port}/2/httpapi', { method: 'POST', body: '{}' }).catch(() => 0); new WebSocket('ws://ws.hotjar.com:${externo.address().port}/api'); } };`); }
    r.writeHead(200, { 'content-type': 'application/json' }); r.end('{}');
  });
  await new Promise((ok) => externo.listen(0, '127.0.0.1', ok)); const urlFora = `http://127.0.0.1:${externo.address().port}`;
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), dentro = /(^|;\s*)sessao=1/.test(q.headers.cookie ?? ''); chegou.push(`${q.method} ${u.pathname}`);
    if (porteiro && q.headers.authorization !== `Basic ${Buffer.from(porteiro).toString('base64')}`) { r.writeHead(401, { 'www-authenticate': 'Basic realm="Teste"', 'content-type': 'text/html' }); return r.end('<h1>401</h1>'); }
    // "loja2.exemplo.test" leva ao mesmo lugar com www, como muito sistema faz
    if (/^loja2\./.test(q.headers.host ?? '')) { r.writeHead(301, { location: `http://www.${q.headers.host}${q.url}` }); return r.end(); }
    const html = (c, t, h = {}) => { r.writeHead(c, { 'content-type': 'text/html; charset=utf-8', ...h }); r.end(t); }, json = (c, j, ms = 0) => setTimeout(() => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(j)); }, ms);
    if (u.pathname === '/entrar' && q.method === 'POST') { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { const f = new URLSearchParams(b); if (f.get('email') === EMAIL && f.get('senha') === SENHA) html(302, '', { location: '/', 'set-cookie': 'sessao=1; Path=/; HttpOnly' }); else html(401, pagEntrar('E-mail ou senha não conferem.')); }); return; }
    if (u.pathname === '/entrar') return html(200, pagEntrar()); if (PASSOS[u.pathname]) return html(200, `<!doctype html><meta charset="utf-8"><title>Entrar</title>${PASSOS[u.pathname]}`);
    if (u.pathname === '/producao/clientes' || u.pathname === '/homolog/clientes') return html(200, pag('Clientes', '<p>Os clientes desta pasta.</p>'));
    if (u.pathname === '/logout' || u.pathname === '/api/logout') return html(302, '', { location: '/entrar', 'set-cookie': 'sessao=; Path=/; Max-Age=0' });
    if (u.pathname === '/app/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(`window.CONFIG = { moeda: 'BRL', chave: '${CHAVE}' };`); }
    const js = (t, ms = 0) => setTimeout(() => { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(t); }, ms);
    if (u.pathname === '/app/nunca.js') return;
    if (u.pathname === '/fila.js') return js(FILA); if (u.pathname === '/mockServiceWorker.js') return imita ? js(IMITA) : html(404, 'nada');
    if (u.pathname === '/app/pedaco.js') return js(`export default (m) => { m.innerHTML = '<h2>Clientes da loja</h2><a href="/clientes/2">Bruno Lima</a>'; };`, 1500);
    // a segunda vez que alguém pede este arquivo (é o trama, atrás de chaves), ele não para de vir
    if (u.pathname === '/app/grande.js') {
      r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); if (++grande.pedidos === 1) return r.end('window.ok = 1');
      const MB = Buffer.alloc(1 << 20, 'a'); let vivo = true; r.on('close', () => { vivo = false; grande.cortou = true; });
      const manda = () => { while (vivo && grande.mandou < 900) { grande.mandou++; if (!r.write(MB)) { r.once('drain', manda); return; } } if (vivo) r.end(); }; return manda();
    }
    if (u.pathname === '/chat-mudo') return html(200, pag('Suporte', '<p>Fale com a gente pelo chat.</p>', '', `<script async src="${urlFora}/nunca.js"></script>`));
    if (u.pathname === '/medida') return html(200, pag('Vitrine medida', '<p id="m">…</p>', `amplitude.init(); document.getElementById('m').textContent = 'Promoção da semana, com tudo pela metade do preço.';`, `<script src="http://cdn.amplitude.com:${externo.address().port}/libs/amplitude.js"></script>`));
    if (u.pathname === '/selo') { r.writeHead(200, { 'content-type': 'image/svg+xml' }); return r.end('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="teal"/></svg>'); }
    if (u.pathname === '/recibo') { r.writeHead(200, { 'content-type': 'application/pdf' }); return r.end(PDF); }
    if (!dentro) return u.pathname.startsWith('/api/') ? json(401, { erro: 'entre' }) : html(302, '', { location: `/entrar?volta=${encodeURIComponent(u.pathname)}` });
    if (u.pathname === '/letra.woff2') { r.writeHead(200, { 'content-type': 'font/woff2' }); return r.end(fs.readFileSync(LETRA_CASA)); }
    // a página de erro no lugar da foto, em pedaços: o navegador vê que não é imagem e desiste antes do fim
    if (u.pathname === '/fotos/tenis.png') { r.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); r.write(`<!doctype html><title>404</title>${'<p>não achei</p>'.repeat(200)}`); return setTimeout(() => r.end('<p>fim</p>'), 700); }
    if (u.pathname === '/fotos/bolsa.png') { r.writeHead(200, { 'content-type': 'image/png' }); return r.end(PIXEL); }
    if (u.pathname === '/baixar') { r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="tudo.bin"' }); return r.end('abc'); }
    if (u.pathname === '/para-fora') return html(302, '', { location: `${urlFora}/x` });
    if (u.pathname === '/cors') return html(200, pag('Cotação', '<p>Cotação do dólar.</p>', `fetch('${urlFora}/cotacao').then((x) => x.json()).catch(() => {});`));
    switch (u.pathname) {
      case '/api/resumo': return json(200, { vendas: 'R$ 12.400' });
      case '/api/clientes': return json(200, [{ id: 1, nome: 'Ana Souza', cidade: 'Curitiba' }, { id: 2, nome: 'Bruno Lima', cidade: 'Recife' }]);
      case '/api/pedidos': return json(200, [{ id: 9, total: 80 }]);
      case '/api/pedidos/buscar': return json(200, [1, 2, 3]);
      case '/api/relatorio': return json(500, { erro: 'banco' });
      case '/api/estoque': return json(200, { pecas: 42 }, 2600);
      case '/api/vencida': return json(401, { erro: 'a entrada venceu' }, 250);
      case '/api/frete': return;
      case '/api/fluxo/avisos': r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write('data: oi\n\n'); return;
      case '/api/fluxo/linhas': r.writeHead(200, { 'content-type': 'application/x-ndjson' }); r.write('{"a":1}\n'); return;
      case '/graphql': return json(200, { data: {} });
      default: break;
    }
    if (/^\/api\/quadro\/[a-d]$/.test(u.pathname)) return json(200, { ok: 1 }, 700);
    if (/^\/clientes\/\d+$/.test(u.pathname)) return html(200, pag('Ana Souza', '<div class="card">Cliente desde 2021. E-mail ana@exemplo.com, CPF 529.982.247-25.</div><a href="/clientes">Voltar</a>'));
    const t = TELAS[u.pathname]; if (t) return html(u.pathname === '/sem-permissao' ? 403 : 200, t());
    if (u.pathname.startsWith('/api/')) return json(404, { erro: 'nao tem' });
    return html(404, pag('Página não encontrada', '<p>O endereço pedido não existe.</p>'));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}`, urlFora, chegou, fora, grande, fecha: () => { s.closeAllConnections?.(); externo.closeAllConnections?.(); s.close(); externo.close(); } };
}
const pagEntrar = (erro = '') => `<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>Entrar · Loja</title><style>${CSS}form{width:320px;margin:120px auto;display:grid;gap:10px}input{font:inherit;padding:8px}</style></head><body><form method="post" action="/entrar"><h1>Entrar</h1>${erro ? `<p>${erro}</p>` : ''}<label>E-mail <input name="email" type="email" required></label><label>Senha <input name="senha" type="password" required></label><button>Entrar</button></form></body></html>`;

module.exports = { sobe, EMAIL, SENHA, CHAVE, MENU, TELAS };
if (require.main === module) void sobe().then((x) => console.log(x.url));
