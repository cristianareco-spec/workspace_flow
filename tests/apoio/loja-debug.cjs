/**
 * Um sistema inventado, com cara de sistema de verdade e defeitos plantados. O motor do Debug visita esta loja para gerar o
 * exemplo da versão web e do guia (tests/apoio/debug-exemplo.cjs), e o teste do app de verdade a usa como o sistema da pessoa.
 * `consertos`: as telas que já foram consertadas, para mostrar o antes e o depois.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const EMAIL = 'ana@exemplo.com', SENHA = 'linha-e-agulha';
const FONTE = path.join(__dirname, '../../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2');

const CSS = `
@font-face { font-family: G; src: url(/letra.woff2) format("woff2"); font-weight: 100 900; }
* { box-sizing: border-box; } body { margin: 0; display: grid; grid-template-columns: 232px 1fr; min-height: 100vh; font: 15px/22px G, sans-serif; color: #14211c; background: #f2f6f4; }
aside { background: #0f3d30; color: #cfe5dc; padding: 26px 16px; } aside b { display: block; padding: 0 12px 22px; font-size: 21px; color: #fff; letter-spacing: -.02em; } aside a { display: block; padding: 11px 12px; border-radius: 9px; color: inherit; text-decoration: none; font-size: 16px; } aside a.aqui { background: #1d5a48; color: #fff; font-weight: 600; } aside a.sair { margin-top: 34px; color: #9cc4b5; }
main { padding: 34px 40px; } h1 { margin: 0 0 4px; font-size: 32px; line-height: 40px; letter-spacing: -.03em; } .sub { margin: 0 0 26px; color: #4c6058; font-size: 16px; }
.linha { display: flex; gap: 18px; } .bloco { background: #fff; border: 1px solid #dbe6e1; border-radius: 16px; padding: 22px; } .linha > .bloco { flex: 1; } .bloco small { display: block; color: #4c6058; font-size: 15px; } .bloco strong { display: block; margin-top: 8px; font-size: 34px; line-height: 40px; letter-spacing: -.03em; }
.barras { display: flex; align-items: flex-end; gap: 18px; height: 250px; margin-top: 18px; } .barras i { flex: 1; border-radius: 9px 9px 0 0; background: #1f8a68; } .barras i:nth-child(even) { background: #8fd0b8; }
table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #dbe6e1; border-radius: 16px; overflow: hidden; } th { padding: 15px 20px; text-align: left; color: #4c6058; font-size: 14px; background: #f8fbfa; } td { padding: 17px 20px; border-top: 1px solid #e8efec; font-size: 16px; } td a { color: #0b6b4d; font-weight: 600; text-decoration: none; }
.selo { display: inline-block; padding: 3px 12px; border-radius: 99px; background: #dff3ea; color: #0b5c42; font-size: 14px; font-weight: 600; } .selo.a { background: #fdeccb; color: #7a4b00; }
button, .bt { height: 44px; padding: 0 20px; border: 0; border-radius: 11px; background: #0b6b4d; color: #fff; font: 600 16px G, sans-serif; } button.f { background: #e4eeea; color: #14211c; }
.grade { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; } .prod img, .cor { display: block; width: 100%; height: 150px; border-radius: 12px; margin-bottom: 14px; background: #e3ece8; object-fit: cover; } .prod a { color: inherit; text-decoration: none; font-weight: 600; font-size: 18px; } .prod span { display: block; color: #0b6b4d; font-weight: 700; font-size: 18px; margin-top: 4px; }
label { display: block; margin-bottom: 16px; color: #33463e; font-size: 15px; } input { display: block; width: 100%; height: 46px; margin-top: 6px; padding: 0 14px; border: 1px solid #b7c8c0; border-radius: 11px; font: 16px G, sans-serif; background: #fff; } .cedo { max-width: 640px; }
.roda { width: 46px; height: 46px; margin: 90px auto 16px; border: 4px solid #cfe0d9; border-top-color: #0b6b4d; border-radius: 50%; animation: g 1s linear infinite; } @keyframes g { to { transform: rotate(1turn); } } .espera { text-align: center; color: #4c6058; }
.acoes { display: flex; gap: 12px; margin-top: 22px; } .acoes a { display: inline-flex; align-items: center; height: 40px; padding: 0 16px; border: 1px solid #b7c8c0; border-radius: 11px; background: #fff; color: #0b6b4d; font-weight: 600; font-size: 15px; text-decoration: none; } .acoes .aperto { width: 112px; white-space: nowrap; overflow: hidden; } .lado { display: grid; grid-template-columns: 1.6fr 1fr; gap: 18px; } .item { display: flex; justify-content: space-between; padding: 12px 0; border-top: 1px solid #e8efec; font-size: 16px; }
.porta { display: grid; grid-template-columns: 1fr; place-items: center; background: #0f3d30; } .porta form { width: 380px; } .porta button { width: 100%; }`;
const MENU = [['/', 'Início'], ['/pedidos', 'Pedidos'], ['/produtos', 'Produtos'], ['/clientes', 'Clientes'], ['/relatorios', 'Relatórios'], ['/ajustes', 'Ajustes']];
const pagina = (titulo, aqui, corpo, js = '') => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo} · Loja de exemplo</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/loja.css"></head><body><aside><b>Loja de exemplo</b><nav>${MENU.map(([h, n]) => `<a href="${h}"${h === aqui ? ' class="aqui"' : ''}>${n}</a>`).join('')}</nav><a class="sair" href="/sair">Sair</a></aside><main><h1>${titulo}</h1>${corpo}</main>${js ? `<script src="/app/${js}.js"></script>` : ''}</body></html>`;
const sub = (t) => `<p class="sub">${t}</p>`, tabela = (cab, id) => `<table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody id="${id}"></tbody></table>`, roda = (t) => `<div id="espera"><div class="roda" role="progressbar"></div><p class="espera">${t}</p></div>`;

const TELAS = {
  '/': () => pagina('Início', '/', `${sub('Como a loja está hoje.')}<div class="linha"><div class="bloco"><small>Vendas do dia</small><strong id="v">R$ 0</strong></div><div class="bloco"><small>Pedidos novos</small><strong id="n">0</strong></div><div class="bloco"><small>Para entregar</small><strong id="e">0</strong></div></div><div class="bloco" style="margin-top:18px"><small>Vendas da semana</small><div class="barras">${[46, 62, 38, 80, 71, 94, 58].map((h) => `<i style="height:${h}%"></i>`).join('')}</div></div>`, 'inicio'),
  '/pedidos': () => pagina('Pedidos', '/pedidos', `${sub('Os últimos pedidos, do mais novo para o mais antigo.')}${tabela(['Pedido', 'Cliente', 'Total', 'Situação'], 'l')}`, 'pedidos'),
  '/pedidos/1042': (c) => pagina('Pedido 1042', '/pedidos', `${sub('Feito hoje, às 9h12.')}<div class="lado"><div class="bloco"><small>Itens</small><div class="item"><span>Caneca de barro</span><b>R$ 64,00</b></div><div class="item"><span>Pano de prato bordado</span><b>R$ 28,00</b></div><div class="item"><span>Cesto de palha</span><b>R$ 119,00</b></div></div><div class="bloco"><small>Total</small><strong>R$ 211,00</strong><span class="selo a">Separando</span></div></div><div class="acoes"><button class="${c.has('/pedidos/1042') ? '' : 'aperto'}">Marcar como entregue</button><button class="f">Imprimir</button></div>`),
  '/produtos': (c) => pagina('Produtos', '/produtos', `${sub('O que está à venda agora.')}<div class="grade">${[['Caneca de barro', 'R$ 64,00', 'caneca'], ['Cesto de palha', 'R$ 119,00', 'cesto'], ['Pano bordado', 'R$ 28,00', 'pano'], ['Vaso azul', 'R$ 86,00', 'vaso'], ['Tapete de retalho', 'R$ 240,00', 'tapete'], ['Lanterna de papel', 'R$ 52,00', 'lanterna']].map(([n, p, f], i) => `<div class="bloco prod"><img src="/fotos/${f}.svg${!c.has('/produtos') && (i === 1 || i === 4) ? '?v=2' : ''}" alt="${n}"><a href="/produtos/${i + 7}">${n}</a><span>${p}</span></div>`).join('')}</div>`),
  '/produtos/7': () => pagina('Caneca de barro', '/produtos', `${sub('Produto 7.')}<div class="lado"><div class="bloco"><img class="cor" style="height:240px" src="/fotos/caneca.svg" alt="Caneca de barro"><p>Feita à mão, queimada a lenha. Cabe um café grande.</p></div><div class="bloco"><small>Preço com desconto</small><strong id="p"></strong><div class="item"><span>Em estoque</span><b>38</b></div></div></div>`, 'produto'),
  '/clientes': () => pagina('Clientes', '/clientes', `${sub('Quem já comprou na loja.')}${tabela(['Cliente', 'Cidade', 'Compras', 'Situação'], 'l')}`, 'clientes'),
  '/clientes/3': () => pagina('Ficha do cliente', '/clientes', `${sub('Dados e compras.')}<div id="ficha">${roda('Abrindo a ficha')}</div>`, 'ficha-cliente'),
  '/relatorios': () => pagina('Relatórios', '/relatorios', `${sub('Quanto entrou neste mês.')}<div class="acoes" style="margin:0 0 20px"><a href="/relatorios/vendas">Vendas por mês</a></div><div id="r">${roda('Montando o relatório')}</div>`, 'relatorios'),
  '/relatorios/vendas': (c) => (c.has('/relatorios/vendas') ? pagina('Vendas por mês', '/relatorios', `${sub('Os últimos seis meses.')}<div class="bloco"><div class="barras">${[38, 52, 47, 70, 82, 91].map((h) => `<i style="height:${h}%"></i>`).join('')}</div></div>`) : null),
  '/ajustes': () => pagina('Ajustes', '/ajustes', `${sub('Os dados da loja.')}<div class="bloco cedo"><label>Nome da loja<input value="Loja de exemplo"></label><label>Cidade<input value="Recife"></label><button>Salvar</button></div><div class="acoes"><a href="/ajustes/equipe">Equipe</a><a href="/ajustes/pagamentos">Pagamentos</a><a href="/ajuda">Ajuda</a></div>`),
  '/ajustes/equipe': () => pagina('Equipe', '/ajustes', `${sub('Quem trabalha na loja.')}<table><thead><tr><th>Pessoa</th><th>Função</th><th>Situação</th></tr></thead><tbody><tr><td>Ana</td><td>Atendimento</td><td><span class="selo">Ativa</span></td></tr><tr><td>Bento</td><td>Estoque</td><td><span class="selo">Ativa</span></td></tr><tr><td>Cida</td><td>Entregas</td><td><span class="selo a">De férias</span></td></tr></tbody></table>`),
  '/ajustes/pagamentos': () => pagina('Pagamentos', '/ajustes', `${sub('Como a loja recebe.')}<div class="linha"><div class="bloco"><small>Pix</small><strong>Ligado</strong></div><div class="bloco"><small>Cartão</small><strong>Ligado</strong></div><div class="bloco"><small>Boleto</small><strong>Desligado</strong></div></div>`, 'pagamentos'),
  '/ajuda': () => pagina('Ajuda', '/ajustes', `${sub('As dúvidas mais comuns.')}<div class="bloco cedo"><h2 style="margin:0 0 8px;font-size:20px">Como trocar o preço de um produto</h2><p>Abra Produtos, toque no nome e mude o preço. Vale na hora para quem está comprando.</p></div>`),
};
// a chave é inventada, partida aqui para nenhum leitor de segredos achar que o repositório vazou uma
const CHAVE = ['sk', 'live', '51ExemploInventado00000000'].join('_');
const JS = {
  inicio: `fetch('/api/resumo').then((r) => r.json()).then((d) => { v.textContent = d.vendas; n.textContent = d.novos; e.textContent = d.entregar; });`,
  pedidos: `fetch('/api/pedidos').then((r) => r.json()).then((d) => { l.innerHTML = d.map((p) => '<tr><td><a href="/pedidos/' + p.id + '">' + p.id + '</a></td><td>' + p.cliente + '</td><td>' + p.total + '</td><td><span class="selo' + (p.pago ? '' : ' a') + '">' + (p.pago ? 'Pago' : 'Esperando') + '</span></td></tr>').join(''); });`,
  produto: (c) => `fetch('/api/produtos/7')\n  .then((r) => r.json())\n  .then((d) => {\n    // o preço vem como texto: "64,00"\n    const preco = ${c.has('/produtos/7') ? "Number(String(d.preco).replace(',', '.'))" : 'Number(d.preco)'} * 0.9;\n    p.textContent = 'R$ ' + ${c.has('/produtos/7') ? "preco.toFixed(2).replace('.', ',')" : 'preco'};\n  });`,
  clientes: `fetch('/api/clientes').then((r) => r.json()).then((d) => { l.innerHTML = d.map((c) => '<tr><td><a href="/clientes/' + c.id + '">' + c.nome + '</a></td><td>' + c.cidade + '</td><td>' + c.compras + '</td><td><span class="selo">Em dia</span></td></tr>').join(''); });`,
  'ficha-cliente': (c) => `async function abrirFicha() {\n  const r = await fetch('/api/clientes/3');\n  const c = await r.json();\n  mostrarFicha(c);\n}\n\nfunction mostrarFicha(c) {\n  // cliente novo ainda não tem endereço\n  const cidade = ${c.has('/clientes/3') ? "c.endereco?.cidade ?? 'Sem endereço'" : 'c.endereco.cidade'};\n  ficha.innerHTML = '<div class="lado"><div class="bloco"><small>Cliente</small><strong>' + c.nome + '</strong><div class="item"><span>Cidade</span><b>' + cidade + '</b></div></div><div class="bloco"><small>Compras</small><strong>' + c.compras + '</strong></div></div>';\n}\n\nabrirFicha();`,
  relatorios: `fetch('/api/relatorio').then((x) => { if (!x.ok) throw new Error('relatório: ' + x.status); return x.json(); }).then((d) => { r.innerHTML = '<div class="bloco"><small>Entrou no mês</small><strong>' + d.total + '</strong><div class="barras">' + d.dias.map((h) => '<i style="height:' + h + '%"></i>').join('') + '</div></div>'; }).catch((e) => console.error(e.message));`,
  pagamentos: (c) => (c.has('/ajustes/pagamentos') ? `window.LOJA = { moeda: 'BRL' };` : `window.LOJA = { moeda: 'BRL', chave: '${CHAVE}' };`),
};
const GENTE = [[3, 'Ateliê Linha Fina', 'Recife', 3], [1, 'Padaria do Bairro', 'Curitiba', 14], [2, 'Oficina Dois Irmãos', 'Joinville', 6], [4, 'Mercado Boa Compra', 'Belém', 22], [5, 'Estúdio Luz Baixa', 'Goiânia', 1]];
const API = {
  '/api/resumo': [200, { vendas: 'R$ 3.480', novos: 12, entregar: 7 }], '/api/pedidos': [200, GENTE.map(([i, n], k) => ({ id: 1042 - k, cliente: n, total: ['R$ 211,00', 'R$ 412,00', 'R$ 79,50', 'R$ 1.240,00', 'R$ 24,00'][k], pago: k % 2 === 1 || i === 3 }))],
  '/api/pedidos/1042': [200, { id: 1042, cliente: 'Ateliê Linha Fina', total: 'R$ 211,00', pago: true }], '/api/estoque': [200, [{ produto: 7, quantidade: 38 }, { produto: 8, quantidade: 4 }]], '/api/cupons': [200, [{ codigo: 'LINHA10', desconto: 10 }]],
  '/api/produtos': [200, [{ id: 7, nome: 'Caneca de barro', preco: 64 }, { id: 8, nome: 'Cesto de palha', preco: 119 }]], '/api/produtos/7': [200, { nome: 'Caneca de barro', preco: '64,00' }], '/api/clientes': [200, GENTE.map(([id, nome, cidade, compras]) => ({ id, nome, cidade, compras })), 3300], '/api/clientes/3': [200, { nome: 'Ateliê Linha Fina', compras: 3 }, 60], '/api/relatorio': [500, { erro: 'tabela vendas_mes não existe' }, 90],
};
/** O que a API responde depois do conserto dela. */
const API_CERTA = { '/api/relatorio': [200, { total: 'R$ 41.900', dias: [30, 52, 47, 66, 80, 72, 91] }], '/api/clientes': [200, API['/api/clientes'][1]], '/api/produtos/7': [200, { nome: 'Caneca de barro', preco: 64 }], '/api/clientes/3': [200, { nome: 'Ateliê Linha Fina', compras: 3, endereco: { cidade: 'Recife' } }, 60], '/api/pedidos/1042/nota': [200, { numero: '000.412', valor: 'R$ 211,00' }] };
/** A descrição da API, no formato que os sistemas costumam publicar. O preço prometido é um número, e o servidor manda texto: é daí que sai o "NaN" da tela. */
const texto = { type: 'string' }, numero = { type: 'number' }, inteiro = { type: 'integer' }, grupo = (properties, required = Object.keys(properties)) => ({ type: 'object', required, properties }), tipo = (nome) => ({ $ref: `#/components/schemas/${nome}` }), manda = (schema) => ({ 200: { description: 'Certo', content: { 'application/json': { schema } } } });
const le = (grupoDela, summary, schema, mais = {}) => ({ tags: [grupoDela], summary, ...mais, responses: manda(schema) }), lista = (nome) => ({ type: 'array', items: tipo(nome) }), grava = (grupoDela, summary) => ({ tags: [grupoDela], summary, responses: { 200: { description: 'Certo' } } }), id = [{ name: 'id', in: 'path', required: true, schema: inteiro }];
const DESCRICAO = {
  openapi: '3.0.3', info: { title: 'API da loja', version: '1.4' }, servers: [{ url: '/' }], security: [{ entrada: [] }],
  components: { securitySchemes: { entrada: { type: 'apiKey', in: 'cookie', name: 'loja' } }, schemas: { Pedido: grupo({ id: inteiro, cliente: texto, total: texto, pago: { type: 'boolean' } }), Produto: grupo({ nome: texto, preco: numero }), Cliente: grupo({ id: inteiro, nome: texto, cidade: texto, compras: inteiro }), Ficha: grupo({ nome: texto, compras: inteiro, endereco: grupo({ cidade: texto }) }) } },
  paths: {
    '/api/resumo': { get: le('Início', 'Os números do dia', grupo({ vendas: texto, novos: inteiro, entregar: inteiro })) },
    '/api/pedidos': { get: le('Pedidos', 'Os últimos pedidos', lista('Pedido')), post: grava('Pedidos', 'Cria um pedido') },
    '/api/pedidos/exportar': { get: grava('Pedidos', 'Baixa a planilha de pedidos') },
    '/api/pedidos/{id}': { parameters: id, get: le('Pedidos', 'Um pedido', tipo('Pedido')) },
    '/api/pedidos/{id}/nota': { parameters: id, get: le('Pedidos', 'A nota do pedido', grupo({ numero: texto, valor: texto })) },
    '/api/produtos': { get: le('Produtos', 'O que está à venda', lista('Produto')) },
    '/api/produtos/{id}': { parameters: id, get: le('Produtos', 'Um produto', tipo('Produto')), put: grava('Produtos', 'Muda um produto') },
    '/api/estoque': { get: le('Produtos', 'Quanto há de cada produto', { type: 'array', items: grupo({ produto: inteiro, quantidade: inteiro }) }) },
    '/api/clientes': { get: le('Clientes', 'Quem já comprou', lista('Cliente')) },
    '/api/clientes/{id}': { parameters: id, get: le('Clientes', 'A ficha de um cliente', tipo('Ficha')), delete: grava('Clientes', 'Apaga um cliente') },
    '/api/relatorio': { get: le('Relatórios', 'Quanto entrou no mês', grupo({ total: texto, dias: { type: 'array', items: inteiro } })) },
    '/api/cupons': { get: le('Vendas', 'Os cupons que valem', { type: 'array', items: grupo({ codigo: texto, desconto: numero }) }) },
    '/api/busca': { get: le('Vendas', 'Procura na loja inteira', lista('Produto'), { parameters: [{ name: 'q', in: 'query', required: true, schema: texto }] }) },
  },
};
const FOTOS = { caneca: ['#c98a5e', 'M150 60h110v84a40 40 0 0 1-40 40h-30a40 40 0 0 1-40-40zM260 84h22a24 24 0 0 1 0 50h-22'], cesto: ['#d9b36c', 'M130 90h150l-20 90H150zM150 90a55 50 0 0 1 110 0'], pano: ['#8fb8d8', 'M140 60h130v120H140zM140 90h130M140 150h130'], vaso: ['#4f7fc4', 'M180 50h50v24c40 20 40 110-25 116-65-6-65-96-25-116z'], tapete: ['#b86a8f', 'M110 90h190v70H110zM150 90v70M205 90v70M260 90v70'], lanterna: ['#e6a03c', 'M170 60h70l20 60-20 60h-70l-20-60zM205 40v20'] };

/** Sobe a loja. `porta` 0: uma livre. `entrada`: pede e-mail e senha antes de tudo. `consertos`: caminhos já consertados. */
async function sobe({ porta = 0, entrada = false, consertos = [] } = {}) {
  const feitos = new Set(consertos), chegou = [];
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), c = u.pathname, manda = (st, tipo, t, h = {}) => { r.writeHead(st, { 'content-type': `${tipo}; charset=utf-8`, ...h }); r.end(t); }; chegou.push(`${q.method} ${c}`);
    if (c === '/loja.css') return manda(200, 'text/css', CSS); if (c === '/letra.woff2') { r.writeHead(200, { 'content-type': 'font/woff2' }); return fs.createReadStream(FONTE).pipe(r); }
    const f = /^\/fotos\/(\w+)\.svg$/.exec(c); if (f) return u.search ? manda(404, 'text/plain', 'não achei') : manda(200, 'image/svg+xml', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 410 230"><rect width="410" height="230" fill="${FOTOS[f[1]][0]}" opacity=".18"/><path d="${FOTOS[f[1]][1]}" fill="${FOTOS[f[1]][0]}" fill-opacity=".55" stroke="${FOTOS[f[1]][0]}" stroke-width="6" stroke-linejoin="round"/></svg>`);
    const j = /^\/app\/([\w-]+)\.js$/.exec(c); if (j && JS[j[1]]) return manda(200, 'text/javascript', typeof JS[j[1]] === 'function' ? JS[j[1]](feitos) : JS[j[1]]);
    if (c === '/entrar' && q.method === 'POST') { let b = ''; q.on('data', (x) => { b += x; }); q.on('end', () => { const d = new URLSearchParams(b); if (d.get('email') === EMAIL && d.get('senha') === SENHA) manda(303, 'text/plain', '', { location: '/', 'set-cookie': 'loja=dentro; Path=/; HttpOnly' }); else manda(303, 'text/plain', '', { location: '/entrar?erro=1' }); }); return undefined; }
    if (c === '/entrar') return manda(200, 'text/html', `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Entrar · Loja de exemplo</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/loja.css"></head><body class="porta"><form class="bloco" method="post" action="/entrar"><h1>Entrar</h1><p class="sub">Loja de exemplo</p>${u.search ? '<p role="alert" style="color:#a1123a">E-mail ou senha errados.</p>' : ''}<label>E-mail<input name="email" type="email" autocomplete="username"></label><label>Senha<input name="senha" type="password" autocomplete="current-password"></label><button>Entrar</button></form></body></html>`);
    if (c === '/sair') return manda(303, 'text/plain', '', { location: '/entrar', 'set-cookie': 'loja=; Path=/; Max-Age=0' });
    if (c === '/api/openapi.json') return manda(200, 'application/json', JSON.stringify(DESCRICAO));
    const dentro = !entrada || /loja=dentro/.test(q.headers.cookie ?? ''), porta = c === '/api/cupons' && !feitos.has(c); // a porta que ficou aberta: responde a quem não entrou
    if (!dentro && !porta) return c.startsWith('/api/') ? manda(401, 'application/json', '{}') : manda(302, 'text/plain', '', { location: '/entrar' });
    // consertar a tela de relatórios ou a de clientes é consertar a API delas; o resto da API se conserta pelo nome
    const certa = feitos.has(c) || (c === '/api/relatorio' && feitos.has('/relatorios')) || (c === '/api/clientes' && feitos.has('/clientes')), resposta = (certa && API_CERTA[c]) || API[c];
    if (resposta) { const [st, d, ms = 40] = resposta; setTimeout(() => manda(st, 'application/json', JSON.stringify(d)), ms); return undefined; }
    if (c.startsWith('/api/')) return manda(404, 'application/json', JSON.stringify({ erro: 'não existe' }));
    const t = TELAS[c]?.(feitos); return t ? manda(200, 'text/html', t) : manda(404, 'text/html', pagina('Página não encontrada', '', sub('Este endereço não existe.')));
  });
  await new Promise((ok, x) => { s.once('error', x); s.listen(porta, '127.0.0.1', ok); });
  return { url: `http://localhost:${s.address().port}`, chegou, consertar: (l) => l.forEach((x) => feitos.add(x)), fecha: () => new Promise((ok) => { s.close(ok); s.closeAllConnections?.(); }) };
}
module.exports = { sobe, EMAIL, SENHA, DESCRICAO, API_CERTA, TELAS: Object.keys(TELAS).filter((x) => x !== '/relatorios/vendas') };
if (require.main === module) sobe({ porta: Number(process.env.PORTA) || 4321, entrada: process.env.ENTRADA === '1' }).then((x) => console.log(x.url));
