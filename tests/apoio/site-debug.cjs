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
};

/** Sobe o sistema. `chegou`: tudo o que ele recebeu ("POST /api/x"). `fora`: outro endereço, que ninguém pode visitar. `porteiro`: "usuario:senha" que o servidor pede antes de tudo. */
async function sobe({ porteiro = '' } = {}) {
  const chegou = [], fora = [];
  const externo = http.createServer((q, r) => { fora.push(`${q.method} ${q.url}`); r.writeHead(200, { 'content-type': 'application/json' }); r.end('{}'); });
  await new Promise((ok) => externo.listen(0, '127.0.0.1', ok)); const urlFora = `http://127.0.0.1:${externo.address().port}`;
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), dentro = /(^|;\s*)sessao=1/.test(q.headers.cookie ?? ''); chegou.push(`${q.method} ${u.pathname}`);
    if (porteiro && q.headers.authorization !== `Basic ${Buffer.from(porteiro).toString('base64')}`) { r.writeHead(401, { 'www-authenticate': 'Basic realm="Teste"', 'content-type': 'text/html' }); return r.end('<h1>401</h1>'); }
    const html = (c, t, h = {}) => { r.writeHead(c, { 'content-type': 'text/html; charset=utf-8', ...h }); r.end(t); }, json = (c, j, ms = 0) => setTimeout(() => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(j)); }, ms);
    if (u.pathname === '/entrar' && q.method === 'POST') { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { const f = new URLSearchParams(b); if (f.get('email') === EMAIL && f.get('senha') === SENHA) html(302, '', { location: '/', 'set-cookie': 'sessao=1; Path=/; HttpOnly' }); else html(401, pagEntrar('E-mail ou senha não conferem.')); }); return; }
    if (u.pathname === '/entrar') return html(200, pagEntrar());
    if (u.pathname === '/logout' || u.pathname === '/api/logout') return html(302, '', { location: '/entrar', 'set-cookie': 'sessao=; Path=/; Max-Age=0' });
    if (u.pathname === '/app/config.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(`window.CONFIG = { moeda: 'BRL', chave: '${CHAVE}' };`); }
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
      case '/graphql': return json(200, { data: {} });
      default: break;
    }
    if (/^\/clientes\/\d+$/.test(u.pathname)) return html(200, pag('Ana Souza', '<div class="card">Cliente desde 2021. E-mail ana@exemplo.com, CPF 529.982.247-25.</div><a href="/clientes">Voltar</a>'));
    const t = TELAS[u.pathname]; if (t) return html(u.pathname === '/sem-permissao' ? 403 : 200, t());
    if (u.pathname.startsWith('/api/')) return json(404, { erro: 'nao tem' });
    return html(404, pag('Página não encontrada', '<p>O endereço pedido não existe.</p>'));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${s.address().port}`, urlFora, chegou, fora, fecha: () => { s.closeAllConnections?.(); externo.closeAllConnections?.(); s.close(); externo.close(); } };
}
const pagEntrar = (erro = '') => `<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><title>Entrar · Loja</title><style>${CSS}form{width:320px;margin:120px auto;display:grid;gap:10px}input{font:inherit;padding:8px}</style></head><body><form method="post" action="/entrar"><h1>Entrar</h1>${erro ? `<p>${erro}</p>` : ''}<label>E-mail <input name="email" type="email" required></label><label>Senha <input name="senha" type="password" required></label><button>Entrar</button></form></body></html>`;

module.exports = { sobe, EMAIL, SENHA, CHAVE, MENU, TELAS };
if (require.main === module) void sobe().then((x) => console.log(x.url));
