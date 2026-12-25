/** O sistema de mentira do ensaio da API do Debug (tests/debug-api-motor-0.44.mjs): as telas num endereço, com a API delas junto, e outra API noutro endereço, que pede a ficha e a empresa. */
const http = require('node:http');
const cli = [{ id: 41, nome: 'Marta Reis', criado_em: '2026-01-02' }, { id: 42, nome: 'Davi Lopes', criado_em: '2026-01-03' }];
const DESCRICAO = { openapi: '3.0.1', info: { title: 'API do ensaio' }, servers: [{ url: '/api' }], paths: { '/clientes': { get: { responses: { 200: {} } }, post: { responses: {} } } } };
/** `chegou`: tudo o que os dois receberam, com os cabeçalhos que importam. */
async function sobe() {
  // outro nome, e não só outra porta: o cookie de um computador vale em todas as portas dele
  // `medida.lento`: demora a responder, para dar para contar quantos pedidos chegam ao mesmo tempo (`medida.pico`)
  const medida = { lento: 0, agora: 0, pico: 0 }, chegou = [], abre = (nome, trata) => new Promise((ok) => { const s = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); medida.agora++; medida.pico = Math.max(medida.pico, medida.agora); const responde = () => { medida.agora--; trata(q, r, u, { json: (c, j, h = {}) => { r.writeHead(c, { 'content-type': 'application/json', ...h }); r.end(JSON.stringify(j)); }, html: (c, t, h = {}) => { r.writeHead(c, { 'content-type': 'text/html; charset=utf-8', ...h }); r.end(t); } }); }; if (medida.lento) setTimeout(responde, medida.lento); else responde(); }); s.listen(0, '127.0.0.1', () => ok({ s, url: `http://${nome}:${s.address().port}` })); });
  const fora = await abre('api.exemplo.test', (q, r, u, { json }) => {
    r.setHeader('access-control-allow-origin', q.headers.origin ?? '*'); r.setHeader('access-control-allow-headers', 'authorization, x-empresa'); if (q.method === 'OPTIONS') { r.writeHead(204); return r.end(); }
    chegou.push({ onde: 'fora', o: `${q.method} ${u.pathname}`, auth: q.headers.authorization, empresa: q.headers['x-empresa'], chave: q.headers['x-api-key'], cookie: q.headers.cookie });
    if (q.headers['x-api-key'] === 'chave-da-pessoa') return json(200, [{ id: 7 }]);
    return q.headers.authorization === 'Bearer ficha-1' && q.headers['x-empresa'] === '7' ? json(200, { data: [{ id: 'P-9', total: 80 }] }) : json(401, { erro: 'entre' });
  });
  const casa = await abre('127.0.0.1', (q, r, u, { json, html }) => {
    const dentro = /(^|;\s*)sessao=1/.test(q.headers.cookie ?? ''); chegou.push({ onde: 'casa', o: `${q.method} ${u.pathname}`, cookie: q.headers.cookie, auth: q.headers.authorization, chave: q.headers['x-api-key'] });
    const p = u.pathname;
    if (p === '/entrar' && q.method === 'POST') { q.resume(); return html(302, '', { location: '/', 'set-cookie': 'sessao=1; Path=/; HttpOnly; SameSite=Strict' }); }
    if (p === '/entrar') return html(200, '<!doctype html><title>Entrar</title><form method="post"><input type="password" name="s"><button>Entrar</button></form>');
    if (p === '/logout') return html(302, '', { location: '/entrar', 'set-cookie': 'sessao=; Path=/; Max-Age=0' });
    // a página de documentação, de quatro jeitos, e a descrição atrás da entrada
    if (p === '/docs') return html(200, `<!doctype html><title>Docs</title><div id="swagger-ui"></div><script>const ui = SwaggerUIBundle({ url: '/guardada/openapi.json', dom_id: '#swagger-ui' })</script>`);
    if (p === '/express') return html(200, '<!doctype html><title>Swagger UI</title><script src="./swagger-ui-bundle.js"></script><script src="./swagger-ui-init.js"></script>');
    if (p === '/swagger-ui-init.js') { r.writeHead(200, { 'content-type': 'application/javascript' }); return r.end(`window.onload = function() { var options = {"swaggerDoc": ${JSON.stringify({ ...DESCRICAO, info: { title: 'Com "aspas" e { chave }' } })}, "customOptions": {} }; }`); }
    if (p === '/spring') return html(200, '<html><script src="./swagger-initializer.js"></script></html>');
    if (p === '/swagger-initializer.js') { r.writeHead(200, { 'content-type': 'application/javascript' }); return r.end('window.ui = SwaggerUIBundle({ url: "https://petstore.swagger.io/v2/swagger.json", "configUrl" : "/v3/api-docs/swagger-config" });'); }
    if (p === '/v3/api-docs/swagger-config') return json(200, { configUrl: '/v3/api-docs/swagger-config', url: '/escondida' }); if (p === '/escondida') return json(200, DESCRICAO);
    // um endereço que não existe mostra o painel do sistema, com os botões de sempre. Nenhum deles é a descrição de uma API
    if (p === '/redoc') return html(200, `<!doctype html><title>Painel</title><button class="apaga" data-url="/clientes/3/excluir">Excluir</button><a data-url="/aba/2">Aba</a><script>
      $(document).on('click', '.apaga', function () { $.ajax({ url: $(this).data('url') }) }); $('#limpar').on('click', function () { $.ajax({ url: "/carrinho/limpar" }) }); $('#sair').on('click', function () { $.get({ url: '/logout' }) });</script>`);
    if (p === '/swagger') return html(302, '', { location: '/pedidos/9/aprovar' });
    // e a página de documentação que aponta para o que age, além da descrição
    if (p === '/scalar') return html(200, `<!doctype html><script id="api-reference" data-url="/guardada/openapi.json"></script><script>fetch2({ url: "/clientes/4/excluir" })</script>`);
    if (p === '/exportada/export/openapi.json') return json(200, DESCRICAO);
    if (p === '/redoc-page') return html(200, `<html><redoc spec-url='${fora.url}/openapi.json'></redoc></html>`);
    if (p === '/guardada/openapi.json') return dentro ? json(200, DESCRICAO) : html(302, '', { location: '/entrar' });
    if (p === '/swagger/v1/swagger.json') return dentro ? json(200, DESCRICAO) : json(401, {});
    if (p.startsWith('/api/')) {
      if (p === '/api/aberta') return json(200, cli); if (p === '/api/aberta-vazia') return json(200, []); if (p === '/api/aberta-hora') return json(200, { agora: Date.now() + Math.random(), quem: 'todos' });
      if (p === '/api/esconde') return dentro ? json(200, cli) : json(200, { erro: 'faça login' });
      if (!dentro) return json(401, { erro: 'entre' });
      if (p === '/api/clientes') return json(200, { total: 2, itens: cli }); if (p === '/api/clientes/41') return json(200, { ...cli[0], endereco: null, telefone: 5 });
      if (p === '/api/pagina') return html(200, '<!doctype html><title>Loja</title><div id="root"></div>'); if (p === '/api/cai') return json(500, { erro: 'banco' }); if (p === '/api/negado') return json(403, {});
      if (p === '/api/para-entrar') return html(302, '', { location: '/entrar' }); if (p === '/api/para-sair') return html(302, '', { location: '/logout' }); if (p === '/api/para-fora') return html(302, '', { location: `${fora.url}/x` }); if (p === '/api/para-certa') return html(307, '', { location: '/api/clientes' });
      if (p === '/api/enorme') { r.writeHead(200, { 'content-type': 'application/json' }); const b = Buffer.alloc(1e6, 'a'); let n = 0; const vai = () => { if (r.destroyed) return; if (n++ < 9) { r.write(b, vai); } else r.end(); }; return vai(); }
      if (p === '/api/ao-vivo') { r.writeHead(200, { 'content-type': 'text/event-stream' }); return void r.write('data: 1\n\n'); }
      if (p === '/api/corta') { r.writeHead(200, { 'content-type': 'application/json', 'content-length': '900' }); r.write('{"a":'); return void setTimeout(() => r.destroy(), 60); }
      if (p === '/api/muda') return void 0;
      // o que o servidor chama de dados e não abre, e o que abre mesmo com o nome errado
      const cru = (tipo, t) => { r.writeHead(200, tipo ? { 'content-type': tipo } : {}); r.end(t); };
      if (p === '/api/cortada') return cru('application/json', '{"total": 2, "itens": [{"id": 41, "nome": "Mar'); if (p === '/api/aviso') return cru('application/json; charset=utf-8', `<br />\n<b>Warning</b>: Undefined index\n${JSON.stringify(cli)}`); if (p === '/api/tipo-errado') return cru('text/html; charset=utf-8', JSON.stringify(cli)); if (p === '/api/protegida') return cru('application/json', `)]}',\n${JSON.stringify(cli)}`);
      if (p === '/api/planilha') return cru('text/csv', 'id;nome\n41;Marta'); if (p === '/api/linhas') return cru('application/x-ndjson', '{"id":1}\n{"id":2}\n'); if (p === '/api/nula') return cru('application/json', 'null'); if (p === '/api/vazia') return json(200, []); if (p === '/api/meia') return json(200, { total: 0, itens: [] });
      // a lista certa, no meio de outras. E a que mostra chaves: elas não servem de endereço
      if (p === '/api/produtos') return json(200, { filtros: [{ id: 3 }, { id: 4 }, { id: 5 }], produtos: [{ id: 9, nome: 'Vaso' }, { id: 10 }] }); if (p === '/api/vendas') return json(200, { filtros: [{ id: 3 }, { id: 4 }], resposta: { data: [{ id: 77 }] } }); if (p === '/api/compras') return json(200, { compras: [], situacoes: [{ id: 1 }, { id: 2 }] }); if (p === '/api/trocas') return json(200, { trocas: null, motivos: [{ id: 1 }, { id: 2 }] }); if (p === '/api/avulsas') return json(200, { filtros: [{ id: 3 }, { id: 4 }, { id: 5 }], abertas: [{ id: 9 }, { id: 8 }] });
      if (p === '/api/acessos') return json(200, [{ key: 'pk9A8b7C6d5E4f3G2h1J0kLmN', code: 'Zx81Qw92Er73Ty64Ui55', dono_id: 5 }]);
      return json(404, { erro: 'não tem' });
    }
    if (!dentro) return html(302, '', { location: '/entrar' });
    if (p === '/') return html(200, `<!doctype html><title>Início</title><h1>Início</h1><p id="n">…</p><script>sessionStorage.setItem('f', 'ficha-1'); fetch('${fora.url}/v1/pedidos', { headers: { Authorization: 'Bearer ' + sessionStorage.getItem('f'), 'x-empresa': '7' } }).then((x) => x.json()).then((j) => { document.getElementById('n').textContent = j.data.length + ' pedido em aberto nesta semana'; });</script>`);
    return html(404, '<!doctype html><title>404</title><p>Não tem.</p>');
  });
  return { casa: casa.url, fora: fora.url, chegou, medida, fecha: () => { for (const x of [casa, fora]) { x.s.closeAllConnections?.(); x.s.close(); } } };
}
module.exports = { sobe, NOMES: cli.map((c) => c.nome) };
