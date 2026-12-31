/**
 * O botão Navegador, a lista de abas e a página inicial do navegador, no app de verdade (0.46).
 *  vazio    primeira vez: o botão abre a janela na página inicial, com o campo pronto para digitar, e o site abre dali
 *  casa     favoritos, sites dos espaços, abas abertas e visitados: tudo clicável, e o que a pessoa tira volta com "Desfazer"
 *  abas     o botão conta as abas, a lista leva até cada uma, e de dentro de um espaço uma aba vai para o quadro
 *  falha    o site não abriu: a página diz por quê, tenta de novo, e abre sozinha quando a internet volta
 *  reabre   as abas da última vez voltam na faixa, e cada site só carrega quando a pessoa chega nele
 *  teclado  setas nas sugestões, Alt+Início, Voltar, Ctrl+T e Esc
 *  tema     a janela do navegador acompanha o tema do trama
 *  guia     a foto do guia, em 1600 × 950 (só quando pedida pelo nome): node tests/navegador-inicio-app-0.46.mjs guia public/guia
 *  trancas  nome de site não vira código, o endereço inteiro não sai do navegador, e só a janela do trama fala com ele
 * Os sites são inventados e moram neste arquivo. Todo https é respondido aqui mesmo, e nada sai para a internet.
 *   npm run build && xvfb-run -a -s "-screen 0 1700x1100x24" node tests/navegador-inicio-app-0.46.mjs [caso|todos] [pasta das fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [qual = 'todos', pasta] = process.argv.slice(2), erros = [], espera = (ms) => new Promise((r) => setTimeout(r, ms));
let feitas = 0; const ok = (v, o) => { feitas++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: veio ${JSON.stringify(a)}, e era para vir ${JSON.stringify(b)}`);
if (pasta) fs.mkdirSync(pasta, { recursive: true });

/* ---------- os sites inventados: nome, cor do ícone ---------- */
const SITES = { 'loja.exemplo.test': ['Loja da Ana', '#0E8A43'], 'mapa.exemplo.test': ['Mapa da cidade', '#1F5FD6'], 'noticias.exemplo.test': ['Notícias de hoje', '#B4231F'], 'agenda.exemplo.test': ['Agenda', '#7A3FD1'], 'receitas.exemplo.test': ['Receitas de domingo', '#D67A00'], 'cinema.exemplo.test': ['Cinema do bairro', '#111111'], 'semicone.exemplo.test': ['Página sem ícone', ''], 'perigo.exemplo.test': ['<img src=x onerror="document.title=\'virou código\'">Site <b>esperto</b>', ''] };
const pagina = (u) => { const [nome, cor] = SITES[u.host] ?? ['Não existe', '']; return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${nome.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title>${cor ? '<link rel="icon" href="/icone.svg">' : '<link rel="icon" href="data:,">'}<body style="font:16px system-ui;margin:0;padding:80px;background:#fff"><h1>${u.host}</h1><p>${u.pathname}</p></body></html>`; };
/** Um servidor de verdade para o que precisa de rede: cair, voltar e demorar. */
let noAr = true; const srv = http.createServer((q, r) => { if (!noAr) { q.socket.destroy(); return; } setTimeout(() => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(`<!doctype html><meta charset="utf-8"><title>Site da rede</title><link rel="icon" href="data:,"><h1>Cheguei</h1>`); }, /devagar/.test(q.url) ? 1500 : 0); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const REDE = `http://rede.exemplo.test:${srv.address().port}`;

const no = (id, type, data, x = 0) => ({ id, type, position: { x, y: 0 }, width: 420, data });
const QUADROS = { e1: { nodes: [no('w1', 'web', { title: 'Loja', active: 0, tabs: [{ id: 'a1', title: 'Loja da Ana', url: 'https://loja.exemplo.test/painel?chave=segredo', notes: [] }, { id: 'a2', title: '', url: 'https://agenda.exemplo.test/', notes: [] }] })], edges: [], viewport: { x: 260, y: 150, zoom: 1 } },
  e2: { nodes: [no('l1', 'link', { title: 'Mapa', url: 'https://mapa.exemplo.test/centro' }), no('z1', 'embed', { service: 'whatsapp', url: 'https://web.whatsapp.com/', title: 'Conversa' }, 470)], edges: [], viewport: { x: 0, y: 0, zoom: 1 } } };
const espaco = (id, name) => ({ id, name, kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 });

/** `nav`: o que o navegador já tinha guardado. `com`: usa a pasta de dados de outra abertura, como quem fecha o trama e abre de novo. */
async function abre({ nav, com, quadros = QUADROS, tema = 'light', rota = '#/' } = {}) {
  const T = com ?? fs.mkdtempSync(path.join(os.tmpdir(), 'trama-nav46-')), dados = path.join(T, 'dados'), agora = Date.now();
  if (!com) {
    fs.mkdirSync(dados); if (nav) fs.writeFileSync(path.join(dados, 'navegador.json'), JSON.stringify(nav));
    fs.writeFileSync(path.join(dados, 'dados.json'), JSON.stringify({ version: 2, state: { people: { EU: { name: 'Ana' } }, me: 'EU', owner: 'EU', welcomed: true, activity: [], aiLog: [], chats: {}, chatHistory: {}, library: [], novelos: [], trabalhos: [], conta: { id: 'c1', criadaEm: agora }, settings: { provider: 'anthropic', models: { anthropic: '', openai: '', gemini: '' }, theme: tema }, spaces: [espaco('e1', 'Loja da esquina'), espaco('e2', 'Reforma')].filter((e) => quadros[e.id]), boards: quadros } }));
  }
  const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP rede.exemplo.test 127.0.0.1, MAP nao-existe.exemplo.test ~NOTFOUND', `--user-data-dir=${dados}`], env: { ...process.env, HOME: T, ...(process.platform === 'win32' ? { USERPROFILE: T } : {}) }, timeout: 40000 });
  const p = await app.firstWindow(); p.setDefaultTimeout(process.platform === 'win32' ? 25_000 : 12_000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await app.evaluate(({ BrowserWindow, Menu, session, shell }, [SITES, cod]) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900); globalThis.__pedidos = []; shell.openExternal = () => Promise.resolve(); const pagina = new Function('SITES', 'return ' + cod)(SITES);
    // o ícone é buscado numa sessão só dele, sem os cookies da pessoa (0.47.1): os sites inventados respondem nas duas
    for (const s of ['persist:trama-navegador', 'trama-icones']) session.fromPartition(s).protocol.handle('https', (q) => {
      const u = new URL(q.url); globalThis.__pedidos.push(u.host + u.pathname + u.search);
      if (u.pathname === '/icone.svg') return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${SITES[u.host][1]}"/><circle cx="16" cy="16" r="7" fill="#fff"/></svg>`, { headers: { 'content-type': 'image/svg+xml' } });
      return new Response(pagina(u), { headers: { 'content-type': 'text/html; charset=utf-8' } });
    });
    // o menu do sistema não aparece no teste: fica anotado, e quem testa escolhe
    const feito = Menu.buildFromTemplate.bind(Menu); Menu.buildFromTemplate = (m) => { const r = feito(m); globalThis.__menu = m; r.popup = () => {}; return r; };
  }, [SITES, pagina.toString()]);
  await p.evaluate(([rota]) => { localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'); location.hash = rota; }, [rota]); await p.reload(); await p.locator(rota === '#/' ? '.esp-busca' : '.react-flow__node').first().waitFor({ timeout: 30000 });
  await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' }); await p.locator('.abertura').waitFor({ state: 'detached', timeout: 20000 });
  const ate = async (f, oque, ms = 8000) => { const fim = Date.now() + ms; for (;;) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; if (Date.now() > fim) { erros.push('não aconteceu: ' + oque); return null; } await espera(60); } };
  const t = { app, p, T, ate, dados,
    /** A janela do navegador: a barra, a página inicial e a de "não abriu" moram nela. */
    nav: async () => { const n = await ate(() => app.windows().find((w) => /browser\.html/.test(w.url())), 'a janela do navegador abre'); n.setDefaultTimeout(10_000); if (!n.__visto) { n.__visto = true; n.on('pageerror', (e) => erros.push('erro no navegador: ' + e)); n.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) erros.push('console do navegador: ' + m.text()); }); } await n.locator('.strip .tab').first().waitFor(); return n; },
    clicaNavegador: () => p.locator('.nvb > .btn').first().click(),
    /** As abas da janela: endereço, se a página aparece e se o site já carregou. */
    abas: () => app.evaluate(({ BrowserWindow }) => (BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL()))?.contentView.children ?? []).map((v) => ({ url: v.webContents.getURL(), vista: v.getVisible() }))),
    pedidos: (zera) => app.evaluate((_e, z) => { const l = globalThis.__pedidos; if (z) globalThis.__pedidos = []; return l; }, !!zera),
    /** A página do site aparece de verdade, por cima da inicial. */
    noSite: (n, trecho) => ate(async () => (await t.abas()).some((a) => a.vista && a.url.includes(trecho)) && !await n.locator('#capa.on').count(), `o site ${trecho} aparece`),
    guardado: () => { try { return JSON.parse(fs.readFileSync(path.join(dados, 'navegador.json'), 'utf8')); } catch { return {}; } },
    foto: async (quem, nome) => { if (!pasta) return; await espera(250); const id = await (await app.browserWindow(quem)).evaluate((w) => w.id); fs.writeFileSync(`${pasta}/${nome}.png`, Buffer.from(await app.evaluate(async ({ BrowserWindow }, id) => (await BrowserWindow.fromId(id).webContents.capturePage()).toPNG().toString('base64'), id), 'base64')); },
    fecha: async (guarda) => { await app.close().catch(() => {}); if (!guarda) fs.rmSync(T, { recursive: true, force: true }); } };
  return t;
}
const CHEIO = () => { const h = 3600_000, a = Date.now(), ontem = new Date().setHours(0, 0, 0, 0) - 13 * h, v = (host, onde, title, at) => ({ url: `https://${host}${onde}`, title, at }); return {
  favoritos: [{ url: 'https://loja.exemplo.test/', title: 'Loja da Ana' }, { url: 'https://mapa.exemplo.test/', title: 'Mapa da cidade' }, { url: 'https://agenda.exemplo.test/', title: 'Agenda' }],
  historico: [v('noticias.exemplo.test', '/capa', 'Notícias de hoje', a - 4 * 60_000), v('receitas.exemplo.test', '/bolo', 'Bolo de fubá', a - 3 * h), v('cinema.exemplo.test', '/', 'Cinema do bairro', ontem), v('loja.exemplo.test', '/', 'Loja da Ana', a - 60_000)], telas: {}, complementos: [] }; };

const CASOS = {
  async vazio() {
    const t = await abre({ quadros: { e1: { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } } } }), { p } = t;
    try {
      const b = p.locator('.nvb'); igual(await b.locator('.btn').count(), 1, 'sem abas, o botão é um só'); igual((await b.innerText()).trim(), 'Navegador', 'o nome do botão');
      const [busca, bt] = await Promise.all([p.locator('.esp-busca').boundingBox(), b.boundingBox()]); ok(bt.x >= busca.x + busca.width && bt.x - (busca.x + busca.width) < 20 && Math.abs(bt.y - busca.y) < 4, 'o botão fica logo ao lado da busca'); await t.foto(p, 'espacos-sem-abas');
      await t.clicaNavegador(); const n = await t.nav(), campo = n.locator('#inicio-campo'); await campo.waitFor();
      ok(await t.ate(() => campo.evaluate((e) => document.activeElement === e && document.hasFocus()), 'o campo já está pronto para digitar'), 'foco no campo');
      igual(await n.locator('.ini-dicas li b').allInnerTexts(), ['Tela ao vivo', 'Capturar', 'Copiloto'], 'primeira vez: o que dá para fazer com uma página'); igual(await n.locator('#url').inputValue(), '', 'a barra fica vazia'); igual(await n.locator('.tab .ttl').allInnerTexts(), ['Página inicial'], 'nome da aba');
      igual(await n.locator('#live, #cap, #star, #copbtn').evaluateAll((l) => l.map((x) => x.disabled)), [true, true, true, true], 'sem site, os botões de site descansam'); await espera(1000); await t.foto(n, 'inicio-vazio');
      igual(await p.locator('.nvb .btn').count(), 1, 'a página inicial não conta como aba aberta');
      await campo.fill('loja.exemplo.test'); await campo.press('Enter'); await t.noSite(n, 'https://loja.exemplo.test/'); igual(await n.locator('#url').inputValue(), 'https://loja.exemplo.test/', 'o endereço do site na barra');
      ok(await t.ate(async () => (await p.locator('.nvb-n').innerText()).trim() === '1', 'o botão passa a contar a aba'), 'conta 1');
      igual([...new Set((await t.pedidos()).map((u) => u.split('/')[0]))], ['loja.exemplo.test'], 'abrir o navegador não chama nenhum site sozinho');
    } finally { await t.fecha(); }
  },

  async casa() {
    const t = await abre({ nav: CHEIO() }), { p, app } = t;
    try {
      await t.clicaNavegador(); const n = await t.nav(); await n.locator('#ini-esps .ini-chip').first().waitFor();
      igual(await n.locator('.ini h2').evaluateAll((l) => l.filter((x) => x.offsetParent).map((x) => x.textContent)), ['Favoritos', 'Dos seus espaços', 'Visitados há pouco'], 'as partes da página, na ordem'); ok(await n.locator('.ini .ini-tit').evaluateAll((l) => l.every((x) => x.querySelector('i svg'))), 'todo título tem marca');
      igual(await n.locator('.ini-esp').evaluateAll((l) => l.map((e) => [e.querySelector('b').textContent, [...e.querySelectorAll('.ini-chip > span:last-child')].map((c) => c.textContent)])), [['Loja da esquina', ['Loja da Ana', 'agenda.exemplo.test']], ['Reforma', ['Mapa']]], 'os sites que moram nos quadros, sem a conversa');
      igual(await n.locator('#ini-recentes .ini-l').evaluateAll((l) => l.map((x) => [x.querySelector('b').textContent, x.querySelector('time').textContent])), [['Notícias de hoje', 'há 4 min'], ['Bolo de fubá', 'há 3 h'], ['Cinema do bairro', 'ontem']], 'visitados: o mais novo primeiro, e o que já é favorito não repete'); await espera(1100); await t.foto(n, 'inicio-cheio');

      // Ctrl abre ao fundo, clique abre aqui; o ícone do site fica guardado e aparece na página inicial
      await n.locator('.ini-fav', { hasText: 'Mapa' }).click({ modifiers: ['Control'] }); ok(await t.ate(async () => (await n.locator('.tab').count()) === 2, 'Ctrl e clique abrem ao fundo'), 'ao fundo'); ok(await n.locator('#capa.on').count(), 'a página inicial continua na frente');
      ok(await t.ate(() => n.locator('.ini-fav', { hasText: 'Mapa' }).locator('img').count(), 'o ícone do site aparece no favorito'), 'ícone guardado'); igual(await n.locator('#ini-abertas b').allInnerTexts(), ['Mapa da cidade'], 'abertas agora');
      await n.locator('#ini-abertas button').first().click(); await t.noSite(n, 'mapa.exemplo.test'); igual(await n.locator('.tab').count(), 1, 'ir para uma aba que já existe não deixa a vazia sobrando');
      await n.locator('#home').click(); await n.locator('#capa.on').waitFor(); await n.locator('.ini-fav', { hasText: 'Loja' }).click(); await t.noSite(n, 'loja.exemplo.test'); await n.locator('#newtab').click(); await n.locator('#capa.on').waitFor();

      // tirar um visitado e desfazer; limpar tudo e desfazer
      const nomes = () => n.locator('#ini-recentes b').allInnerTexts(), antes = await nomes(); await n.getByRole('button', { name: 'Tirar Bolo de fubá da lista' }).click(); ok(await t.ate(async () => !(await nomes()).includes('Bolo de fubá'), 'sai da lista'), 'tirar um'); await t.foto(n, 'inicio-desfazer');
      await n.locator('#toast.on #toastb').click(); ok(await t.ate(async () => JSON.stringify(await nomes()) === JSON.stringify(antes), 'volta com Desfazer'), 'desfazer um: ' + JSON.stringify(await nomes()));
      await n.locator('#ini-recentes').getByRole('button', { name: 'Limpar' }).click(); ok(await t.ate(async () => !(await n.locator('#ini-recentes b').count()), 'limpa a lista'), 'limpar'); await n.locator('#toastb').click(); ok(await t.ate(async () => (await nomes()).length === antes.length, 'o histórico volta'), 'desfazer a limpeza');

      // guardar um favorito escrito à mão
      const form = n.locator('.ini-add'), url = form.getByLabel('Endereço do site'); await n.locator('#ini-novo').click(); await url.fill('bolo de cenoura'); await url.press('Enter'); ok(/Escreva o endereço/.test(await form.innerText()), 'palavra solta não é endereço: ' + await form.innerText()); await t.foto(n, 'inicio-favorito');
      await url.fill('loja.exemplo.test'); await url.press('Enter'); await form.getByText('Este site já está nos favoritos.').waitFor(); await url.fill('cinema.exemplo.test'); await form.getByLabel('Nome do favorito').fill('Cinema'); await form.getByRole('button', { name: 'Guardar' }).click();
      ok(await t.ate(async () => (await n.locator('.ini-fav span:last-child').allInnerTexts()).includes('Cinema'), 'o favorito novo aparece'), 'guardar'); ok(await form.isHidden(), 'o formulário fecha');
      // o menu do botão direito tira, com Desfazer
      await n.locator('.ini-fav', { hasText: 'Agenda' }).click({ button: 'right' }); await t.ate(() => app.evaluate(() => globalThis.__menu?.some((m) => m.label === 'Tirar dos favoritos')), 'o menu do favorito'); await app.evaluate(() => globalThis.__menu.find((m) => m.label === 'Tirar dos favoritos').click());
      ok(await t.ate(async () => !(await n.locator('.ini-fav').allInnerTexts()).join().includes('Agenda'), 'sai dos favoritos'), 'tirar favorito'); await n.locator('#toastb').click(); ok(await t.ate(async () => (await n.locator('.ini-fav').allInnerTexts()).join().includes('Agenda'), 'o favorito volta'), 'desfazer favorito');
      ok(!await p.locator('dialog[open]').count(), 'nenhuma caixa do sistema');
    } finally { await t.fecha(); }
  },

  async abas() {
    const t = await abre({ nav: CHEIO() }), { p, app } = t;
    try {
      await p.evaluate(() => window.trama.browser.open('https://loja.exemplo.test/a?chave=segredo')); const n = await t.nav(); await p.evaluate(() => window.trama.browser.open('https://mapa.exemplo.test/b')); await p.evaluate(() => window.trama.browser.open('https://semicone.exemplo.test/'));
      const abre2 = p.locator('.nvb-n'); ok(await t.ate(async () => (await abre2.innerText()).trim() === '3', 'o botão conta 3'), 'conta'); await abre2.click(); const pop = p.locator('.nvb-pop'); await pop.waitFor(); await t.ate(async () => (await pop.locator('img.nvb-ic').count()) === 2, 'os ícones chegam');
      igual(await pop.locator('li').evaluateAll((l) => l.map((x) => [x.querySelector('.nvb-t b').textContent, x.querySelector('.nvb-t small')?.textContent ?? '', x.classList.contains('atual')])), [['Loja da Ana', 'loja.exemplo.test', false], ['Mapa da cidade', 'mapa.exemplo.test', false], ['Página sem ícone', 'semicone.exemplo.test', true]], 'a lista de abas'); ok(!await pop.getByRole('button', { name: /ao quadro/ }).count(), 'fora de um espaço não há quadro para levar'); await t.foto(p, 'espacos-abas');
      await p.keyboard.press('Escape'); ok(!await pop.count(), 'Esc fecha'); ok(await abre2.evaluate((e) => document.activeElement === e), 'e o teclado volta ao botão');
      await abre2.click(); await pop.locator('.nvb-aba', { hasText: 'Loja da Ana' }).click(); await t.noSite(n, 'loja.exemplo.test'); ok(await app.evaluate(({ BrowserWindow }) => /browser\.html/.test(BrowserWindow.getFocusedWindow()?.webContents.getURL() ?? '')) || process.platform !== 'win32', 'a janela do navegador vem para a frente'); ok(!await pop.count(), 'a lista fecha');
      // o primeiro botão traz o navegador do jeito que estava
      await t.clicaNavegador(); await espera(300); igual(await n.locator('.tab').count(), 3, 'o botão não abre outra aba quando o navegador já está aberto');
      await abre2.click(); await pop.getByRole('button', { name: 'Nova aba' }).click(); await n.locator('#capa.on').waitFor(); igual(await n.locator('.tab').count(), 4, 'nova aba'); await abre2.click(); await pop.getByRole('button', { name: 'Nova aba' }).click(); await espera(300); igual(await n.locator('.tab').count(), 4, 'com uma vazia aberta, é ela que aparece');

      // dentro de um espaço
      await p.evaluate(() => { location.hash = '#/espacos/e2'; }); await p.locator('.react-flow__node').first().waitFor(); const eb = p.locator('.cv-header .nvb-n'); igual((await eb.innerText()).trim(), '3', 'no espaço, o botão mostra as abas'); await eb.click(); await pop.waitFor(); await t.foto(p, 'espaco-abas');
      const cards = () => p.locator('.react-flow__node-web').count(), havia = await cards(); await pop.getByRole('button', { name: 'Levar Mapa da cidade ao quadro' }).click(); ok(await t.ate(async () => (await cards()) === havia + 1, 'a aba vira um card do quadro'), 'levar uma');
      const live = p.locator('.live[role=dialog]'); await live.waitFor({ timeout: 6000 }).catch(() => {}); if (await live.count()) await p.keyboard.press('Escape'); await espera(400);
      if (await live.count()) await live.getByRole('button', { name: /Fechar \(Esc\)/ }).click(); await live.waitFor({ state: 'detached' });
      await eb.click(); await pop.getByRole('button', { name: 'Levar todas ao quadro' }).click(); ok(await t.ate(async () => (await cards()) === havia + 2, 'todas vão num card só'), 'levar todas'); await live.waitFor({ timeout: 6000 }).catch(() => {}); if (await live.count()) await live.getByRole('button', { name: /Fechar \(Esc\)/ }).click(); await live.waitFor({ state: 'detached' });
      // fechou o navegador: o botão do espaço some, e o da tela dos espaços volta a ser um
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL())).close()); ok(await t.ate(async () => !await p.locator('.cv-header .nvb').count(), 'sem abas, o botão some do espaço'), 'some');
      await p.evaluate(() => { location.hash = '#/'; }); await p.locator('.esp-busca').waitFor(); igual(await p.locator('.nvb .btn').count(), 1, 'e na tela dos espaços fica um só');
    } finally { await t.fecha(); }
  },

  async falha() {
    const t = await abre(), { app } = t;
    try {
      await t.clicaNavegador(); const n = await t.nav(), campo = n.locator('#inicio-campo'), nao = n.locator('.nao'); await campo.fill('http://nao-existe.exemplo.test/loja'); await campo.press('Enter'); await nao.waitFor();
      igual(await nao.locator('h2, p, code').allInnerTexts(), ['Não achei este site', 'Pode ser a internet ou o endereço. Confira os dois e tente de novo.', 'http://nao-existe.exemplo.test/loja'], 'endereço que não existe'); igual(await n.locator('#url').inputValue(), 'http://nao-existe.exemplo.test/loja', 'o endereço fica na barra, para corrigir'); await espera(700); await t.foto(n, 'nao-abriu');
      await nao.getByRole('button', { name: 'Página inicial' }).click(); await campo.waitFor(); ok(await n.locator('#capa.on').count() && await nao.isHidden(), 'volta à página inicial');
      // o site não responde, e depois volta
      noAr = false; await campo.fill(REDE + '/'); await campo.press('Enter'); await nao.waitFor(); ok(/não respondeu|Não deu/.test(await nao.innerText()), 'site fora do ar: ' + await nao.innerText()); await nao.getByRole('button', { name: 'Tentar de novo' }).click(); await espera(500); ok(await nao.isVisible(), 'continua fora: a página continua explicando');
      noAr = true; await nao.getByRole('button', { name: 'Tentar de novo' }).click(); await t.noSite(n, 'rede.exemplo.test');
      // sem internet: a página espera por ela, e abre sozinha
      const rede = (cai) => app.evaluate(async ({ BrowserWindow }, cai) => { const wc = BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL())).contentView.children.at(-1).webContents; if (!wc.debugger.isAttached()) wc.debugger.attach('1.3'); await wc.debugger.sendCommand('Network.enable'); await wc.debugger.sendCommand('Network.emulateNetworkConditions', { offline: cai, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); }, cai);
      await rede(true); await n.locator('#reload').click(); await nao.waitFor(); ok(/Sem internet/.test(await nao.innerText()), 'sem internet: ' + await nao.innerText()); await t.foto(n, 'sem-internet'); await rede(false); await n.evaluate(() => dispatchEvent(new Event('online'))); await t.noSite(n, 'rede.exemplo.test');
      // quem cancela não vê página de erro
      const abas = await n.locator('.tab').count(); await n.locator('#url').fill(REDE + '/devagar'); await n.locator('#url').press('Enter'); await espera(200); await n.locator('#reload').click(); await espera(400); ok(!await n.locator('#capa.on').count(), 'parar no meio não é falha: a página de antes continua'); igual(await n.locator('.tab').count(), abas, 'na mesma aba');
    } finally { noAr = true; await t.fecha(); }
  },

  async reabre() {
    const t = await abre({ nav: CHEIO() }); let u;
    try {
      for (const s of ['loja', 'mapa', 'noticias']) await t.p.evaluate((s) => window.trama.browser.open(`https://${s}.exemplo.test/dentro?x=1`), s); let n = await t.nav(); await t.noSite(n, 'noticias'); await espera(400);
      const fechaJanela = () => t.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL())).close()); await fechaJanela(); await t.ate(() => !t.app.windows().some((w) => /browser\.html/.test(w.url())), 'a janela fecha'); // no computador com cofre as abas ficam cifradas: quem abre é o próprio trama
      const deixou = t.guardado(), ultimas = deixou.ultimas ?? await t.app.evaluate(({ safeStorage }, c) => JSON.parse(safeStorage.decryptString(Buffer.from(c, 'base64'))), deixou.ultimasCifradas); igual(ultimas.map((x) => x.url), ['https://loja.exemplo.test/dentro?x=1', 'https://mapa.exemplo.test/dentro?x=1', 'https://noticias.exemplo.test/dentro?x=1'], 'as abas ficam guardadas na hora');
      await t.pedidos(true); await t.clicaNavegador(); n = await t.nav(); const volta = n.locator('#ini-volta button').first(); await volta.waitFor(); igual((await volta.innerText()).trim(), 'Reabrir as 3 abas da última vez', 'a página inicial oferece'); await espera(1000); await t.foto(n, 'inicio-reabrir'); igual((await t.pedidos()).filter((x) => /dentro/.test(x)), [], 'nada abre sem a pessoa pedir');
      await volta.click(); await t.noSite(n, 'loja.exemplo.test'); igual(await n.locator('.tab .ttl').allInnerTexts(), ['Loja da Ana', 'Mapa da cidade', 'Notícias de hoje'], 'as três voltam, com o nome'); igual((await t.pedidos()).filter((x) => /dentro/.test(x)), ['loja.exemplo.test/dentro?x=1'], 'só a que a pessoa vê carrega'); igual(await n.locator('.tab.dorme').count(), 2, 'as outras esperam'); await t.foto(n, 'abas-dormindo');
      await n.locator('.tab', { hasText: 'Mapa' }).click(); await t.noSite(n, 'mapa.exemplo.test'); igual(await n.locator('.tab.dorme').count(), 1, 'a aba acorda quando a pessoa chega nela'); await n.locator('#newtab').click(); await n.locator('#capa.on').waitFor(); ok(await n.locator('#ini-volta').isHidden(), 'depois de reabrir, não oferece de novo');
      // fecha o trama inteiro, sem fechar o navegador antes: na próxima vez as abas também estão lá, inclusive a que dormia
      await t.fecha(true); u = await abre({ com: t.T }); await u.clicaNavegador(); n = await u.nav(); await n.locator('#ini-volta button').first().waitFor(); igual((await n.locator('#ini-volta button').first().innerText()).trim(), 'Reabrir as 3 abas da última vez', 'depois de fechar o trama'); await n.getByRole('button', { name: 'Não reabrir' }).click(); await n.locator('#ini-volta').waitFor({ state: 'hidden' }); ok(await n.locator('#inicio-campo').evaluate((e) => document.activeElement === e), 'o teclado vai para o campo');
    } finally { if (u) await u.fecha(); else await t.fecha(); }
  },

  async teclado() {
    const t = await abre({ nav: CHEIO() });
    try {
      await t.clicaNavegador(); const n = await t.nav(), campo = n.locator('#inicio-campo'), lista = n.locator('#inicio-sugs'); await campo.waitFor(); await t.ate(() => campo.evaluate((e) => document.activeElement === e), 'o campo recebe o teclado');
      await n.keyboard.type('exemplo'); await lista.locator('.sug').first().waitFor(); ok(await lista.locator('.sug').count() > 3, 'as sugestões aparecem'); await t.foto(n, 'inicio-sugestoes'); const c = await campo.boundingBox(), l = await lista.boundingBox(); ok(l.y >= c.y + c.height, 'a lista fica embaixo do campo'); igual(await campo.getAttribute('aria-expanded'), 'true', 'quem usa leitor de tela sabe da lista');
      await n.keyboard.press('ArrowDown'); const primeira = await lista.locator('.sug.on .u').innerText(); ok(primeira.includes(await campo.inputValue()), 'a seta leva a sugestão para o campo'); await n.keyboard.press('ArrowUp'); igual(await campo.inputValue(), 'exemplo', 'e o que foi digitado volta'); await n.keyboard.press('Escape'); ok(!await lista.isVisible(), 'Esc fecha a lista'); igual(await campo.inputValue(), 'exemplo', 'sem perder o texto'); await n.keyboard.press('Escape'); igual(await campo.inputValue(), '', 'Esc de novo limpa');
      await n.keyboard.type('noticias'); await lista.locator('.sug').first().waitFor(); await n.keyboard.press('ArrowDown'); await n.keyboard.press('Enter'); await t.noSite(n, 'noticias.exemplo.test/capa');
      const tecla = (k) => t.app.evaluate(({ BrowserWindow }, k) => { const w = BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL())), v = w.contentView.children.find((v) => v.getVisible()), wc = v ? v.webContents : w.webContents; for (const type of ['keyDown', 'keyUp']) wc.sendInputEvent({ type, ...k }); }, k);
      await tecla({ keyCode: 'Home', modifiers: ['alt'] }); await n.locator('#capa.on').waitFor(); ok(await t.ate(() => campo.evaluate((e) => document.activeElement === e), 'Alt+Início volta à página inicial, com o campo pronto'), 'foco'); ok(!await n.locator('#back').isDisabled(), 'Voltar fica disponível'); await n.locator('#back').click(); await t.noSite(n, 'noticias.exemplo.test');
      await tecla({ keyCode: 'T', modifiers: ['control'] }); await n.locator('#capa.on').waitFor(); igual(await n.locator('.tab').count(), 2, 'Ctrl+T abre outra aba'); ok(await t.ate(() => campo.evaluate((e) => document.activeElement === e), 'com o campo pronto'), 'foco no Ctrl+T');
      await tecla({ keyCode: 'L', modifiers: ['control'] }); ok(await t.ate(() => n.locator('#url').evaluate((e) => document.activeElement === e), 'Ctrl+L vai para a barra'), 'Ctrl+L');
      // por teclado a pessoa passa por tudo, e o que está escondido não recebe
      await campo.focus(); const passou = []; for (let i = 0; i < 26; i++) { await n.keyboard.press('Tab'); passou.push(await n.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(); return [e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24), b.width > 0 && getComputedStyle(e).visibility !== 'hidden']; })); } ok(passou.every(([, v]) => v), 'o teclado só passa pelo que aparece: ' + JSON.stringify(passou.filter(([, v]) => !v)));
    } finally { await t.fecha(); }
  },

  async tema() {
    const t = await abre({ nav: CHEIO(), tema: 'dark' });
    try {
      await t.clicaNavegador(); const n = await t.nav(), fundo = () => n.evaluate(() => getComputedStyle(document.querySelector('#capa')).backgroundColor); await n.locator('#ini-esps .ini-chip').first().waitFor(); await espera(1000); const escuro = await fundo(); await t.foto(n, 'inicio-escuro'); await t.foto(t.p, 'espacos-escuro');
      await n.locator('#inicio-campo').fill('http://nao-existe.exemplo.test/'); await n.locator('#inicio-campo').press('Enter'); await n.locator('.nao').waitFor(); await espera(700); await t.foto(n, 'nao-abriu-escuro'); await n.locator('.nao').getByRole('button', { name: 'Página inicial' }).click();
      await t.p.locator('.tpo-tema').click(); ok(await t.ate(async () => (await n.evaluate(() => document.documentElement.dataset.theme)) === 'light' && (await fundo()) !== escuro, 'o navegador acompanha o tema'), 'tema'); await t.foto(n, 'inicio-claro-depois');
    } finally { await t.fecha(); }
  },

  async trancas() {
    const t = await abre({ nav: CHEIO() }), { p, app } = t;
    try {
      await p.evaluate(() => window.trama.browser.open('https://perigo.exemplo.test/conta?chave=segredo')); const n = await t.nav(); await t.noSite(n, 'perigo.exemplo.test'); await t.ate(() => p.locator('.nvb-n').count(), 'a aba aparece no trama');
      const vistas = await p.evaluate(() => window.trama.browser.abas()); ok(!JSON.stringify(vistas).includes('segredo') && !JSON.stringify(vistas).includes('/conta'), 'o endereço inteiro não sai do navegador: ' + JSON.stringify(vistas)); igual(vistas[0].site, 'perigo.exemplo.test', 'só o site');
      await p.locator('.nvb-n').click(); ok((await p.locator('.nvb-t b').innerText()).startsWith('<img src=x'), 'no trama, o nome aparece como texto'); await p.keyboard.press('Escape'); await n.locator('#newtab').click(); await n.locator('#ini-abertas b').first().waitFor(); ok((await n.locator('#ini-abertas b').first().innerText()).startsWith('<img src=x'), 'na página inicial também'); igual(await n.locator('.ini b b, .ini [onerror]').count(), 0, 'nada do nome vira código'); ok(await n.title() !== 'virou código' && await p.title() !== 'virou código', 'nenhum código do site rodou');
      // os canais do trama não respondem à janela do navegador, e os da barra não respondem ao trama
      const deFora = await app.evaluate(async ({ BrowserWindow, ipcMain }) => { const w = BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL())), h = ipcMain._invokeHandlers, e = { sender: w.webContents }; const tenta = async (f) => { try { return await f(); } catch (x) { return x.message; } }; return [await tenta(() => h.get('browser:abas')(e)), await tenta(() => h.get('browser:ir')(e, 1)), await tenta(() => h.get('browser:quadro')(e, null))]; }); igual(deFora, Array(3).fill('Sem permissão.'), 'só a janela do trama usa os canais dele');
      igual(await app.evaluate(async ({ BrowserWindow, ipcMain }) => { const w = BrowserWindow.getAllWindows().find((w) => /app\.html/.test(w.webContents.getURL())); return ipcMain._invokeHandlers.get('nav:favorita')({ sender: w.webContents }, 'https://a.com', 'x'); }), '', 'e só a barra guarda favorito'); igual(t.guardado().favoritos?.length ?? 3, 3, 'nenhum favorito entrou por fora');
      igual(await n.evaluate(() => typeof window.require + typeof window.process), 'undefinedundefined', 'a página inicial não alcança o computador');
    } finally { await t.fecha(); }
  },
};
CASOS.guia = async () => {
  const icones = Object.fromEntries(Object.entries(SITES).filter(([, [, cor]]) => cor).map(([h, [, cor]]) => [h, 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${cor}"/><circle cx="16" cy="16" r="7" fill="#fff"/></svg>`).toString('base64')])), t = await abre({ nav: { ...CHEIO(), icones, bounds: { width: 1600, height: 950 } } });
  try {
    await t.clicaNavegador(); let n = await t.nav(); await t.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL())).setContentSize(1600, 950));
    for (const [i, u] of ['https://mapa.exemplo.test/', 'https://receitas.exemplo.test/'].entries()) { await t.p.evaluate((x) => window.trama.browser.open(x), u); await t.ate(async () => (await n.locator('.tab').count()) >= i + 1, 'a aba abre'); await t.noSite(n, new URL(u).host); }
    await n.locator('#newtab').click(); await n.locator('#ini-abertas b').first().waitFor(); await n.mouse.move(8, 500); await espera(1800); ok(await n.locator('.ini-fav img').count() === 3, 'os ícones dos favoritos aparecem'); await t.foto(n, 'navegador-inicio');
  } finally { await t.fecha(); }
};
for (const [nome, f] of Object.entries(CASOS)) if ((qual === 'todos' && nome !== 'guia') || qual === nome) { const antes = erros.length; try { await f(); } catch (e) { erros.push(`${nome}: ${String(e).slice(0, 420)}`); } for (let i = antes; i < erros.length; i++) if (!erros[i].startsWith(nome + ':')) erros[i] = `${nome}: ${erros[i]}`; }
srv.close(); console.log(JSON.stringify({ conferencias: feitas, erros }, null, 1)); process.exit(erros.length || !feitas ? 1 : 0);
