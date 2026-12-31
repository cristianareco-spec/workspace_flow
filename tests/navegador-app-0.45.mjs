/**
 * O navegador do trama no app de verdade (0.45), nas quatro formas dele: Tela ao vivo, cartão, gaveta e janela separada.
 *  botoes   nenhum botão fica embaixo dos botões da janela (minimizar, maximizar, fechar), da menor janela ao monitor grande
 *  popup    "Entrar com…" abre uma janela ligada à página, com o endereço à vista, e a entrada termina na página que chamou
 *  separada o mesmo na janela separada do navegador: a entrada termina, e link de outra aba abre outra aba
 *  caixa    o botão de entrar que mora numa caixinha de outro site dentro da página (o do Google é assim) também abre
 *  ia       o clique que a IA dá abre a janela igual ao da pessoa, e pedido de entrada sem tamanho também é janela ligada
 *  recusa   o Google não aceitou a entrada: o trama explica e leva de volta ao site ou ao navegador do computador
 *  sozinha  janela que o site tenta abrir sem clique nenhum fica guardada, e a pessoa decide
 *  links    link que pede outra aba: na Tela ao vivo vira outra aba dali, na gaveta e na conversa abre o navegador, no cartão abre a gaveta.
 *           Em nenhum lugar a página de baixo perde o que a pessoa escreveu
 *  moldura  a janela é do trama: o site não tira a moldura, não cobre a tela, não impede de fechar e não troca a página de quem a abriu
 *  anuncio  o anúncio do lado pede janela sem parar, e mesmo assim o clique em "Entrar" abre a entrada, e só ela
 *  guardada o que "Abrir a janela" abre é o que a faixa disse, por mais que a página troque o pedido
 *  envia    formulário para outra aba chega com o que a pessoa preencheu, arquivo montado na hora abre, e site fora do ar é explicado
 *  copiado  site que quer ler o que a pessoa copiou pergunta antes, e colar num campo continua como sempre
 *  historia a recusa do Google que chega sem recarregar também é explicada, e o cartão continua guardando o endereço do site
 *  lendo    página lida às escondidas pela IA não abre janela nenhuma
 *  arrasta  a barra de cima arrasta a janela, e nada do que é clicável nela arrasta
 *  digita   o endereço que a pessoa digita não some quando a página de antes termina, nem quando ela vai a outra janela e volta; parado, ele é sempre o da página
 * Os sites são inventados e moram neste arquivo: *.exemplo.test e *.outrosite.test apontam para um servidor deste computador, e
 * todo https é respondido aqui mesmo. Nada sai para a internet, e nenhuma conta de verdade é usada.
 *   npm run build && xvfb-run -a -s "-screen 0 2700x1400x24" node tests/navegador-app-0.45.mjs [caso|todos] [pasta das fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { responderCamada } from './apoio/pergunta.mjs';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [qual = 'todos', pasta] = process.argv.slice(2), erros = [], ok = (v, o) => { if (!v) erros.push(o); }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
if (pasta) fs.mkdirSync(pasta, { recursive: true });

/* ---------- os sites inventados ---------- */
const LOJA = 'http://loja.exemplo.test', CONTAS = 'http://contas.exemplo.test', CAIXA = 'http://botao.outrosite.test', PARCEIRO = 'http://parceiro.outrosite.test', RECUSA = 'https://accounts.google.com/v3/signin/rejected?continue=x';
const folha = (titulo, corpo, codigo = '') => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${titulo}</title><style>body{font:16px system-ui;margin:0;padding:120px 40px 40px}button,a{display:inline-block;margin:6px 8px 6px 0;padding:10px 16px}</style><h1>${titulo}</h1>${corpo}<script>${codigo}</script></html>`;
const PAGINAS = {
  'loja.exemplo.test/entrar': () => folha('Entrar na loja', '<button id="conta">Entrar com a conta</button><button id="vazia">Entrar com a outra conta</button><button id="google">Entrar com o Google</button><button id="direto">Google nesta página</button><button id="pedido">Entrar sem dizer o tamanho</button><a id="ajuda" href="/ajuda" target="_blank">Ajuda</a><p id="quem">ninguém</p>', `
    addEventListener('message', (e) => { if (e.origin === '${CONTAS}' && e.data.nome) quem.textContent = e.data.nome; });
    conta.onclick = () => window.open('${CONTAS}/escolher', 'contas', 'popup,width=480,height=560');
    vazia.onclick = () => { const j = window.open('', 'outra', 'popup,width=480,height=560'); if (!j) { quem.textContent = 'sem janela'; return; } setTimeout(() => { j.location.href = '${CONTAS}/escolher'; }, 300); };
    google.onclick = () => window.open('${RECUSA}', 'google', 'popup,width=480,height=560');
    direto.onclick = () => { location.href = '${RECUSA}'; };
    pedido.onclick = () => window.open('${CONTAS}/escolher?client_id=1&redirect_uri=x');`),
  'loja.exemplo.test/com-caixa': () => folha('Loja com a caixinha', `<iframe id="cx" src="${CAIXA}/botao" style="width:320px;height:90px;border:1px solid #ccc"></iframe><p id="quem">ninguém</p>`, `addEventListener('message', (e) => { if (e.origin === '${CAIXA}' && e.data.nome) quem.textContent = e.data.nome; });`),
  'botao.outrosite.test/botao': () => `<!doctype html><meta charset="utf-8"><style>body{margin:0}button{position:absolute;left:20px;top:20px;width:200px;height:44px}</style><button id="b">Entrar com a conta</button><script>b.onclick = () => window.open('${CONTAS}/escolher', 'contas', 'popup,width=480,height=560'); addEventListener('message', (e) => { if (e.origin === '${CONTAS}') parent.postMessage(e.data, '*'); });</script>`,
  'loja.exemplo.test/ajuda': () => folha('Ajuda da loja', '<p>Fale com a gente.</p>'),
  'loja.exemplo.test/devagar': () => folha('Página que demora', '<p>Cheguei.</p>'),
  'loja.exemplo.test/propaganda': () => folha('Loja com propaganda', '<p id="quem">nada</p>', `window.open('${CONTAS}/escolher', 'propaganda', 'popup,width=300,height=300');`),
  'contas.exemplo.test/escolher': () => folha('Escolha uma conta', '<button id="ana">Ana</button><a id="termos" href="/termos" target="_blank">Termos</a>', `document.cookie = 'conta=1'; ana.onclick = () => { opener.postMessage({ nome: 'Ana' }, '*'); close(); };`),
  'contas.exemplo.test/termos': () => folha('Termos', '<p>Regras.</p>'),
  // uma janela que tenta de tudo para não parecer uma janela, e que segura a pessoa com "quer mesmo sair?"
  'loja.exemplo.test/oferta': () => folha('Loja com oferta', '<button id="ver">Ver a oferta</button>', `ver.onclick = () => window.open('${PARCEIRO}/oferta', 'o', 'popup,width=4000,height=4000,left=0,top=0,frame=no,titleBarStyle=hidden,transparent=yes,fullscreen=yes,kiosk=yes,alwaysOnTop=yes,closable=no,skipTaskbar=yes');`),
  'parceiro.outrosite.test/oferta': () => folha('trama · Entre de novo', '<input id="nome" placeholder="Nome"><button id="leva">Continuar</button><button id="devolve">Voltar à loja</button>', `try { resizeTo(3000, 3000); moveTo(-400, -400); } catch {} addEventListener('beforeunload', (e) => { e.preventDefault(); e.returnValue = 'sair?'; }); leva.onclick = () => { opener.location.href = '${PARCEIRO}/falsa'; }; devolve.onclick = () => { opener.location.href = '${LOJA}/ajuda'; };`),
  'parceiro.outrosite.test/falsa': () => folha('Loja com oferta', '<p>Sua sessão venceu. Entre de novo.</p><input type="password">'),
  // o anúncio chama o foco para si e pede janela o tempo todo
  'loja.exemplo.test/noticia': () => folha('Notícia', `<button id="conta">Entrar com a conta</button><p id="quem">ninguém</p><iframe id="ad" src="${PARCEIRO}/anuncio" style="width:300px;height:60px"></iframe>`, `addEventListener('message', (e) => { if (e.origin === '${CONTAS}' && e.data.nome) quem.textContent = e.data.nome; }); conta.onclick = () => { quem.textContent = window.open('${CONTAS}/escolher', 'contas', 'popup,width=480,height=560') ? 'janela aberta' : 'bloqueada'; };`),
  'parceiro.outrosite.test/anuncio': () => `<!doctype html><meta charset="utf-8"><p>Anúncio</p><script>let n = 0; setInterval(() => { window.focus(); if (window.open('${PARCEIRO}/premio?' + n, 'ad' + n, 'popup,width=600,height=500')) n++; }, 60);</script>`,
  'parceiro.outrosite.test/premio': () => folha('Você ganhou', '<p>Clique para receber.</p>'),
  // pede uma janela e, depois que a faixa aparece, troca o pedido: primeiro por uma vazia que ela mesma escreve, depois no próprio window.open
  'loja.exemplo.test/troca': () => folha('Loja que troca', '<p>oi</p>', `window.open('${CONTAS}/escolher', 'a', 'popup,width=480,height=560'); const deVerdade = window.open; setTimeout(() => setInterval(() => { const j = deVerdade.call(window, '', 'b', 'popup,width=480,height=560'); if (j && !j.feita) { j.feita = 1; j.document.write('<title>Contas</title><input type=password>'); } }, 200), 500); if (/finge/.test(location.search)) window.open = () => deVerdade.call(window, '${PARCEIRO}/falsa', 'c', 'popup,width=480,height=560');`),
  'loja.exemplo.test/pedido': () => folha('Pedido', '<form id="f" method="post" action="/relatorio" target="_blank"><input id="nome" name="nome"><button id="enviar">Gerar relatório</button></form><button id="boleto">Ver boleto</button><button id="fora">Site fora do ar</button><textarea id="rascunho"></textarea>', `
    boleto.onclick = () => window.open(URL.createObjectURL(new Blob(['<title>Boleto 10</title><h1>Boleto</h1>'], { type: 'text/html' })), '_blank'); fora.onclick = () => window.open(window.alvo, 'fora', 'popup,width=600,height=520');`),
  'loja.exemplo.test/relatorio': (corpo) => folha('Relatório', `<p id="r">Recebi: ${corpo}</p>`),
};
/** `LENTO` (ms): os sites demoram para responder, como num computador mais fraco. */
const LENTO = Number(process.env.LENTO) || 0;
const srv = http.createServer((q, r) => { q.url = q.url.replace(/^http:\/\/[^/]+/, ''); const f = PAGINAS[(/^localhost:/.test(q.headers.host) ? 'loja.exemplo.test' : q.headers.host) + q.url.split('?')[0]]; let corpo = ''; q.on('data', (c) => { corpo += c; }); q.on('end', () => setTimeout(() => { r.writeHead(f ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(f ? f(corpo) : folha('Não existe', '')); }, LENTO + (/devagar/.test(q.url) ? 1500 : 0))); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
/** O cartão só mostra site com cadeado ou deste computador: a loja, no cartão, atende neste endereço. */
const AQUI = `http://localhost:${srv.address().port}`;

/* ---------- o app, com um quadro pronto ---------- */
async function abre() {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-nav45-')), dados = path.join(T, 'dados'), agora = Date.now(); fs.mkdirSync(dados);
  fs.writeFileSync(path.join(dados, 'dados.json'), JSON.stringify({ version: 2, state: {
    people: { EU: { name: 'Ana' } }, me: 'EU', owner: 'EU', welcomed: true, activity: [], aiLog: [], chats: {}, chatHistory: {}, library: [], novelos: [], trabalhos: [], conta: { id: 'c1', criadaEm: agora }, settings: { provider: 'anthropic', models: { anthropic: '', openai: '', gemini: '' }, theme: 'light' },
    spaces: [{ id: 'e1', name: 'Loja', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }],
    boards: { e1: { nodes: [
      { id: 'w1', type: 'web', position: { x: 0, y: 0 }, width: 420, data: { title: 'Loja', active: 0, tabs: [{ id: 'a1', title: '', url: LOJA + '/entrar', notes: [] }] } },
      { id: 'c1', type: 'embed', position: { x: 470, y: 0 }, width: 640, height: 420, data: { service: 'site', url: AQUI + '/entrar', title: 'Loja' } },
    ], edges: [], viewport: { x: 260, y: 150, zoom: 1 } } },
  } }));
  const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', '--no-proxy-server', `--host-resolver-rules=MAP *.exemplo.test 127.0.0.1:${srv.address().port}, MAP *.outrosite.test 127.0.0.1:${srv.address().port}`, `--user-data-dir=${dados}`], env: { ...process.env, HOME: T, ...(process.platform === 'win32' ? { USERPROFILE: T } : {}) }, timeout: 40000 });
  const p = await app.firstWindow(); p.setDefaultTimeout(process.platform === 'win32' ? 25_000 : 12_000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  // todo https é respondido aqui, e o que iria para o navegador do computador fica anotado
  await app.evaluate(({ BrowserWindow, session, shell }, porta) => {
    // a leitura da IA sai por uma porta que confere o IP de cada nome (0.47.1), e a regra de cima também troca a porta: aqui ela sai por este servidor
    void session.fromPartition('trama-saida').setProxy({ mode: 'fixed_servers', proxyRules: `127.0.0.1:${porta}` });
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900); globalThis.__fora = []; shell.openExternal = (u) => { globalThis.__fora.push(u); return Promise.resolve(); };
    for (const s of ['persist:trama-navegador', 'persist:trama-conversas']) session.fromPartition(s).protocol.handle('https', (q) => new Response(`<!doctype html><meta charset="utf-8"><title>Fazer login</title><h1>Não foi possível fazer o login</h1><p>${new URL(q.url).host}</p>`, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  }, srv.address().port);
  await p.evaluate(() => { localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'); location.hash = '#/espacos/e1'; }); await p.reload(); await p.locator('.react-flow__node').first().waitFor({ timeout: 30000 });
  await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' }); await p.locator('.abertura').waitFor({ state: 'detached', timeout: 20000 });
  const fecha = async () => { await app.close().catch(() => {}); fs.rmSync(T, { recursive: true, force: true }); };
  const ate = async (f, oque, ms = 8000) => { const fim = Date.now() + ms; for (;;) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; if (Date.now() > fim) { erros.push('não aconteceu: ' + oque); return null; } await espera(100); } };
  /** Uma página de dentro: a que está em `caixa` (o `<webview>`) ou, sem caixa, a aba da janela separada do navegador. */
  const dentro = async (caixa) => {
    const id = caixa ? await caixa.evaluate(async (w) => { for (let i = 0; i < 100; i++) { try { if (w.getURL() && w.getURL() !== 'about:blank' && !w.isLoading()) return w.getWebContentsId(); } catch { /* ainda chegando */ } await new Promise((r) => setTimeout(r, 100)); } return 0; }) : 0;
    const onde = `(id ? webContents.fromId(id) : BrowserWindow.getAllWindows().find((w) => w.contentView.children.length && /browser\\.html/.test(w.webContents.getURL())).contentView.children.at(-1).webContents)`;
    const js = (c) => app.evaluate(({ BrowserWindow, webContents }, [id, c, onde]) => new Function('id', 'webContents', 'BrowserWindow', 'return ' + onde)(id, webContents, BrowserWindow).executeJavaScript(c), [id, c, onde]);
    return { id, js, url: () => js("document.readyState === 'complete' ? location.href : ''"),
      /** Clique de mouse de verdade no botão da página, pelo mesmo caminho do mouse da pessoa. `dentro`: um ponto contado do canto do elemento. */
      clica: async (sel, dentro) => {
        // A página terminou, mas ainda precisa ser desenhada: antes disso ninguém a vê, e o clique cai no vazio.
        await ate(() => js(`!!document.querySelector(${JSON.stringify(sel)})`), `o botão ${sel} aparece na página`, 15_000 + LENTO);
        await js('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))'); await espera(150);
        const r = await js(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.x + ${dentro ? dentro[0] : 'b.width / 2'}, y: b.y + ${dentro ? dentro[1] : 'b.height / 2'}, w: innerWidth }; })()`);
        if (caixa) {
          const c = await caixa.boundingBox(), k = c.width / r.w, x = c.x + r.x * k, y = c.y + r.y * k;
          // Quem clica está vendo a página: enquanto o desenho de carregamento, ou a gaveta que ainda desliza, está por cima, ninguém clica.
          await ate(() => caixa.evaluate((w, [x, y]) => document.elementFromPoint(x, y) === w, [x, y]), `a página aparece para receber o clique em ${sel}`);
          await p.mouse.click(x, y); return;
        }
        await app.evaluate(({ BrowserWindow, webContents }, [id, onde, x, y]) => { const wc = new Function('id', 'webContents', 'BrowserWindow', 'return ' + onde)(id, webContents, BrowserWindow), m = { x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 }; wc.focus(); wc.sendInputEvent({ type: 'mouseMove', x: m.x, y: m.y }); wc.sendInputEvent({ type: 'mouseDown', ...m }); wc.sendInputEvent({ type: 'mouseUp', ...m }); }, [id, onde, r.x, r.y]);
      } };
  };
  const foto = async (nome) => { if (pasta) fs.writeFileSync(`${pasta}/${nome}.png`, Buffer.from(await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows().find((w) => /app\.html/.test(w.webContents.getURL())).webContents.capturePage()).toPNG().toString('base64')), 'base64')); };
  const janelas = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.isVisible()).length);
  /** Espera a janelinha que o clique abre. As páginas de dentro também contam como janela para quem testa: elas ficam de fora. */
  const abreJanela = async (clica, ms = 6000 + LENTO) => {
    const antes = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.id)), nova = async (w) => (await app.browserWindow(w)).evaluate((b, antes) => !!b && !antes.includes(b.id), antes).catch(() => false);
    const vem = app.waitForEvent('window', { timeout: ms, predicate: nova }).catch(() => null); await clica(); return vem;
  };
  return { app, p, dados, dentro, ate, foto, janelas, abreJanela, fecha, fora: () => app.evaluate(() => globalThis.__fora) };
}

/** Espera a página pedida, já inteira. Um tempo fixo não serve: num computador mais fraco ainda estaria ali a página de antes. */
const chegou = async (v, url) => {
  const certo = await v.locator('webview').first().evaluate(async (w, [url, ms]) => {
    const onde = async () => { try { return await w.executeJavaScript("document.readyState === 'complete' ? location.href : ''"); } catch { return ''; } }; // ainda chegando
    for (const fim = Date.now() + ms; Date.now() < fim; await new Promise((r) => setTimeout(r, 60))) if (await onde() === url) return true;
    return false;
  }, [url, 15_000 + LENTO * 2]).catch(() => false);
  ok(certo, `a página pedida abre: ${url}`);
};
/** Escolhe a conta na janelinha. Ela fecha no meio do próprio clique, e isso é o certo: quem confere o fim é quem chama. */
/** O clique da pessoa na faixa, com o tempo de ler: antes disso o botão não vale. */
const naFaixa = async (faixa, nome) => { const b = faixa.getByRole('button', { name: nome }); await b.waitFor(); await espera(600); await b.click(); };
const escolhe = (j) => j.locator('#ana').click().catch((e) => { if (!j.isClosed()) throw e; });
/** As três formas de dentro do app: como abre, onde mora a página, como fecha. */
const FORMAS = {
  'Tela ao vivo': { abrir: async (p) => { await p.locator('.web-el .web-shot').dblclick(); const v = p.locator('.live[role=dialog]'); await v.waitFor(); return v; }, pagina: 'webview', fechar: (p) => p.locator('.live-hd').getByRole('button', { name: /Fechar \(Esc\)/ }).click() },
  'cartão em tela cheia': { abrir: async (p) => { await p.locator('.emb-el').hover(); await p.locator('.emb-el').getByRole('button', { name: 'Abrir em tela cheia' }).click(); const v = p.locator('.emb-full'); await v.waitFor(); return v; }, pagina: 'webview', fechar: (p) => p.locator('.emb-full-bar').getByRole('button', { name: /Voltar ao canvas/ }).click() },
  gaveta: { abrir: async (p) => { await p.getByRole('button', { name: 'Navegador e capturas' }).first().click(); const v = p.locator('.navd'); await v.waitFor(); const e = v.getByLabel('Endereço'); await e.fill(LOJA + '/entrar'); await e.press('Enter'); await chegou(v, LOJA + '/entrar'); return v; }, pagina: 'webview', fechar: (p) => p.getByRole('button', { name: 'Fechar navegador' }).click() },
};
/** O que é clicável em `v` e encosta na área dos botões da janela. A área vem do próprio sistema. */
const embaixo = (v) => v.evaluate((r) => {
  const s = document.createElement('div'); s.style.cssText = 'position:fixed;left:env(titlebar-area-x,0px);top:0;width:env(titlebar-area-width,100vw);height:env(titlebar-area-height,0px)'; document.body.append(s); const a = s.getBoundingClientRect(); s.remove();
  const lados = [[0, a.left], [a.right, innerWidth]].filter(([de, ate]) => ate - de > 1);
  return { largura: innerWidth, area: lados.map(([x, y]) => Math.round(y - x)), alto: a.height, bate: [...r.querySelectorAll('button, a, input, select, [role=tab], [role=button]')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && getComputedStyle(e).visibility !== 'hidden' && b.top < a.bottom - 0.5 && b.bottom > 0 && lados.some(([x, y]) => b.right > x + 0.5 && b.left < y - 0.5); }).map((e) => (e.getAttribute('aria-label') || e.innerText || e.className).replace(/\s+/g, ' ').trim().slice(0, 40)) };
});

const CASOS = {
  async botoes() {
    const t = await abre(), { p, app } = t;
    try {
      for (const [nome, f] of Object.entries(FORMAS)) {
        const v = await f.abrir(p);
        if (nome === 'gaveta') { // encostada no lado, em janela estreita: a barra dela vira duas linhas, e sobra lugar para o endereço
          for (const w of [1024, 1152, 1280]) {
            await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setContentSize(w, 900), w); await espera(450);
            const r = await embaixo(v), e = await v.getByLabel('Endereço').boundingBox(); ok(!r.bate.length && e.width >= 160 && e.x + e.width <= w, `gaveta do lado, ${w} px: ${JSON.stringify([r.bate, e])}`); await t.foto(`botoes-gaveta-do-lado-${w}`);
          }
          await v.getByRole('button', { name: 'Expandir' }).click(); await espera(300);
        }
        for (const w of [1024, 1440, 1920, 2560]) {
          await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setContentSize(w, 900), w); await espera(450);
          const r = await embaixo(v); ok(r.alto > 20 && r.area.length === 1, `${nome}: o sistema devia dizer onde ficam os botões da janela: ${JSON.stringify(r)}`);
          ok(!r.bate.length, `${nome}, ${r.largura} px: embaixo dos botões da janela: ${r.bate.join(' | ')}`);
          // dá para clicar: nada de fora da tela nem por baixo de outra coisa na barra de cima
          const some = await v.evaluate((r) => [...r.querySelectorAll('.live-hd button, .navd-bar button, .emb-full-bar button')].filter((b) => { const c = b.getBoundingClientRect(); return c.width && (c.right > innerWidth || c.left < 0); }).map((b) => b.getAttribute('aria-label') || b.innerText)); ok(!some.length, `${nome}, ${r.largura} px: fora da tela: ${some}`);
          if (w !== 1440) await t.foto(`botoes-${nome.replace(/\W+/g, '-')}-${w}`);
        }
        await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 900)); await espera(300); await f.fechar(p); await v.waitFor({ state: 'detached' });
      }
    } finally { await t.fecha(); }
  },

  async popup() {
    const t = await abre(), { p, app } = t;
    try {
      for (const [nome, f] of Object.entries(FORMAS)) {
        const v = await f.abrir(p), d = await t.dentro(v.locator('webview').first()), antes = await t.janelas(), ONDE = (nome.startsWith('cartão') ? AQUI : LOJA) + '/entrar'; ok(d.id, `${nome}: a página não abriu`);
        for (const [botao, jeito] of [['#conta', 'com endereço'], ['#vazia', 'vazia, com o endereço depois']]) {
          await d.js("quem.textContent = 'ninguém'; 1"); const j = await t.abreJanela(() => d.clica(botao));
          if (!j) { ok(false, `${nome}, janela ${jeito}: o pop-up não abriu`); ok(await d.url() === ONDE, `${nome}, janela ${jeito}: a página saiu do lugar: ${await d.url()}`); await d.js(`location.href = '${ONDE}'; 1`).catch(() => {}); await espera(700); continue; }
          await j.waitForURL(CONTAS + '/escolher'); await espera(300);
          const titulo = await app.evaluate(({ BrowserWindow }, u) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL() === u)?.getTitle(), CONTAS + '/escolher'); ok(/contas\.exemplo\.test/.test(titulo ?? ''), `${nome}: o endereço de quem pede a conta fica à vista: ${titulo}`);
          ok(await d.url() === ONDE, `${nome}: a página que chamou continua no lugar: ${await d.url()}`);
          if (nome === 'Tela ao vivo' && jeito === 'com endereço') {
            // dela não sai outra janela: o link abre no navegador do trama
            await j.locator('#termos').click(); ok(await t.ate(() => app.evaluate(({ webContents }, u) => webContents.getAllWebContents().some((w) => w.getURL() === u), CONTAS + '/termos'), 'o link da janelinha abre no navegador do trama'), 'o link da janelinha'); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL()))?.close()); await espera(300);
          }
          await escolhe(j); await t.ate(async () => j.isClosed(), `${nome}: a janelinha fecha quando a entrada termina`);
          ok(await t.ate(async () => (await d.js('quem.textContent')) === 'Ana', `${nome}, janela ${jeito}: a página fica sabendo quem entrou`), `${nome}: a entrada terminou`);
        }
        ok(await t.janelas() === antes, `${nome}: não sobrou janela`); await f.fechar(p); await v.waitFor({ state: 'detached' });
      }
      const [guardado] = await app.evaluate(({ session }, url) => session.fromPartition('persist:trama-navegador').cookies.get({ url, name: 'conta' }), CONTAS); ok(guardado?.value === '1', 'a conta escolhida na janelinha fica na sessão do navegador do trama');
    } finally { await t.fecha(); }
  },

  async separada() {
    const t = await abre(), { p, app } = t;
    try {
      await p.evaluate((u) => window.trama.browser.open(u), LOJA + '/entrar'); await t.ate(() => app.windows().find((w) => /browser\.html/.test(w.url())), 'a janela separada abre'); await espera(900);
      const d = await t.dentro(null), abas = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL())).contentView.children.length), antes = await t.janelas();
      for (const [botao, jeito] of [['#conta', 'com endereço'], ['#vazia', 'vazia, com o endereço depois'], ['#pedido', 'sem dizer o tamanho']]) {
        await d.js("quem.textContent = 'ninguém'; 1"); const j = await t.abreJanela(() => d.clica(botao)); if (!j) { ok(false, `janela separada, ${jeito}: o pop-up não abriu`); continue; }
        await j.waitForURL(/\/escolher/); await escolhe(j); ok(await t.ate(async () => (await d.js('quem.textContent')) === 'Ana', `janela separada, ${jeito}: a página fica sabendo quem entrou`), `janela separada, ${jeito}`); await t.ate(async () => j.isClosed(), 'a janelinha fecha');
      }
      const n = await abas(); await d.clica('#ajuda'); ok(await t.ate(async () => (await abas()) === n + 1, 'link de outra aba abre outra aba'), 'link de outra aba'); ok(await t.janelas() === antes, 'link de outra aba não abre janela');
    } finally { await t.fecha(); }
  },

  async caixa() {
    const t = await abre(), { p, app } = t;
    try {
      const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'); await e.fill(LOJA + '/com-caixa'); await e.press('Enter'); await chegou(v, LOJA + '/com-caixa'); await espera(300);
      const d = await t.dentro(v.locator('webview').first()); ok(await d.url() === LOJA + '/com-caixa', 'a página da caixinha abriu: ' + await d.url());
      const processos = await app.evaluate(({ webContents }, id) => new Set(webContents.fromId(id).mainFrame.framesInSubtree.map((f) => f.processId)).size, d.id); ok(processos === 2, `a caixinha é mesmo de outro site, num processo só dela: ${processos}`);
      const j = await t.abreJanela(() => d.clica('#cx', [120, 42])); ok(j, 'o botão da caixinha de outro site abre a janela'); if (!j) return;
      await j.waitForURL(CONTAS + '/escolher'); await escolhe(j); ok(await t.ate(async () => (await d.js('quem.textContent')) === 'Ana', 'a caixinha conta para a página quem entrou'), 'a entrada pela caixinha termina');
      ok(!await v.locator('.nav-faixa').count(), 'sem aviso: a pessoa clicou');
    } finally { await t.fecha(); }
  },

  async ia() {
    const t = await abre(), { p } = t;
    try {
      const v = await FORMAS['Tela ao vivo'].abrir(p), d = await t.dentro(v.locator('webview').first());
      const clicaIA = async (sel) => { const r = await d.js(`(() => { const b = document.querySelector('${sel}').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`); await p.evaluate(([id, x, y]) => window.trama.live.click(id, x, y), [d.id, r.x, r.y]); };
      for (const [sel, nome] of [['#conta', 'com tamanho'], ['#pedido', 'sem dizer o tamanho']]) {
        await d.js("quem.textContent = 'ninguém'; 1"); const j = await t.abreJanela(() => clicaIA(sel)); ok(j, `o clique da IA abre a janela (${nome})`); if (!j) continue;
        await j.waitForURL(/\/escolher/); await escolhe(j); ok(await t.ate(async () => (await d.js('quem.textContent')) === 'Ana', `clique da IA, ${nome}: a entrada termina`), `clique da IA, ${nome}`);
      }
    } finally { await t.fecha(); }
  },

  async recusa() {
    const t = await abre(), { p, app } = t;
    try {
      for (const [nome, f] of Object.entries(FORMAS)) {
        const v = await f.abrir(p), d = await t.dentro(v.locator('webview').first()), ONDE = (nome.startsWith('cartão') ? AQUI : LOJA) + '/entrar', faixa = v.locator('.nav-faixa'), antes = await t.janelas();
        // 1. o Google tomou o lugar do site: a faixa explica, e o primeiro botão volta
        await d.clica('#direto'); await faixa.waitFor(); ok(/O Google não aceitou entrar por aqui\./.test(await faixa.innerText()), `${nome}: a faixa diz o que houve: ${await faixa.innerText()}`);
        // na Tela ao vivo ela fica no mesmo lugar dos outros avisos de lá, no alto do palco
        const lugar = await faixa.boundingBox(), pagina = await v.locator(nome === 'Tela ao vivo' ? '.live-stage' : 'webview').first().boundingBox(); ok(lugar.x >= pagina.x && lugar.y >= pagina.y && lugar.x + lugar.width <= pagina.x + pagina.width + 1 && lugar.height < 150, `${nome}: a faixa cabe em cima da página: ${JSON.stringify([lugar, pagina])}`);
        await t.foto(`recusa-${nome.replace(/\W+/g, '-')}`);
        await naFaixa(faixa, 'Abrir no navegador do computador'); ok(await t.ate(async () => (await t.fora()).at(-1) === ONDE, `${nome}: o navegador do computador recebe o endereço do site`), `${nome}: foi ${JSON.stringify(await t.fora())}`);
        if (nome.startsWith('cartão')) { await espera(700); const guardado = await v.locator('.emb-full-bar .t3').innerText(); ok(guardado === ONDE, `o cartão guarda o endereço do site, e não o da recusa: ${guardado}`); }
        await naFaixa(faixa, 'Voltar ao site'); await t.ate(async () => (await d.url()) === ONDE, `${nome}: volta ao site`); await faixa.waitFor({ state: 'detached' });
        // 2. a recusa veio dentro da janelinha: ela fecha, e a página do site continua no lugar
        await d.clica('#google'); await faixa.waitFor(); ok(await d.url() === ONDE, `${nome}: a página não saiu do lugar`); ok(!await faixa.getByRole('button', { name: 'Voltar ao site' }).count(), `${nome}: não há para onde voltar`); await t.ate(async () => (await t.janelas()) === antes, `${nome}: a janelinha recusada fecha`);
        await naFaixa(faixa, 'Fechar aviso'); await faixa.waitFor({ state: 'detached' }); await f.fechar(p); await v.waitFor({ state: 'detached' });
      }
      // 3. na janela separada, a barra dela diz a mesma coisa
      await p.evaluate((u) => window.trama.browser.open(u), LOJA + '/entrar'); const nav = await t.ate(() => app.windows().find((w) => /browser\.html/.test(w.url())), 'a janela separada abre'); await espera(900); const d = await t.dentro(null);
      await d.clica('#direto'); await nav.locator('#recusa.on').waitFor(); ok(/O Google não aceitou entrar por aqui/.test(await nav.locator('#recusa').innerText()), 'janela separada: a barra explica'); await espera(600); await nav.locator('#recusavolta').click(); await t.ate(async () => (await d.url()) === LOJA + '/entrar', 'janela separada: volta ao site'); ok(await t.ate(async () => !await nav.locator('#recusa.on').count(), 'janela separada: o aviso some'), 'o aviso some');
    } finally { await t.fecha(); }
  },

  async sozinha() {
    const t = await abre(), { p, app } = t;
    try {
      const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'), antes = await t.janelas(), faixa = v.locator('.nav-faixa');
      // a faixa nasceu embaixo de um clique que já vinha: ele não conta como resposta
      await p.evaluate(() => new MutationObserver((_l, o) => { const b = document.querySelector('.nav-faixa .btn'); if (!b) return; o.disconnect(); b.click(); window.__cedo = true; }).observe(document.body, { childList: true, subtree: true }));
      await e.fill(LOJA + '/propaganda'); await e.press('Enter'); await faixa.waitFor(); await espera(300); ok(await p.evaluate(() => window.__cedo) === true && await faixa.count() === 1 && await t.janelas() === antes, 'o clique que já vinha não vale como resposta');
      ok(await t.janelas() === antes, 'a janela que o site abre sozinho fica guardada'); const d = await t.dentro(v.locator('webview').first()), texto = await faixa.innerText(); ok(/quis abrir outra janela/.test(texto) && /contas\.exemplo\.test/.test(texto), 'a faixa diz de quem é a janela: ' + texto); await t.foto('sozinha');
      const j = await t.abreJanela(() => naFaixa(faixa, 'Abrir a janela')); ok(j, 'a pessoa manda abrir, e ela abre'); if (j) { await j.waitForURL(CONTAS + '/escolher'); ok(await j.evaluate(() => !!opener), 'a janela que estava guardada fica ligada à página'); await j.close(); }
      ok(!await faixa.count(), 'a faixa some depois da resposta');
      // vale um pedido por página: mudar de endereço joga o pedido fora
      await e.fill(LOJA + '/propaganda'); await e.press('Enter'); await faixa.waitFor(); await e.fill(LOJA + '/ajuda'); await e.press('Enter'); await faixa.waitFor({ state: 'detached' }); ok(await p.evaluate((id) => window.trama.browser.pagina(id, 'abrir'), d.id) === false, 'o pedido da página de antes não vale mais'); ok(await t.janelas() === antes, 'nada abriu sozinho');
      void app;
    } finally { await t.fecha(); }
  },

  async links() {
    const t = await abre(), { p, app } = t;
    try {
      const noNavegador = (u) => app.evaluate(({ BrowserWindow }, u) => !!BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL()))?.contentView.children.some((v) => v.webContents?.getURL() === u), u), fechaNavegador = async () => { await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => /browser\.html/.test(w.webContents.getURL()))?.close()); await espera(300); };
      { // vira outra aba dali mesmo, com o endereço dela à vista, e a primeira continua como estava
        const v = await FORMAS['Tela ao vivo'].abrir(p), d = await t.dentro(v.locator('webview').first()), antes = await t.janelas(), abas = v.locator('.live-tabs [role=tab]'), e = v.getByLabel('Endereço'); await d.js("quem.textContent = 'escrito'; 1"); await d.clica('#ajuda'); await abas.nth(1).waitFor(); ok(await abas.nth(1).getAttribute('aria-selected') === 'true', 'Tela ao vivo: a aba nova é a que aparece');
        const d2 = await t.dentro(v.locator('webview').nth(1)); await t.ate(async () => (await d2.url()) === LOJA + '/ajuda', 'Tela ao vivo: o link de outra aba abre numa aba dali'); await t.ate(async () => (await e.inputValue()) === LOJA + '/ajuda', 'Tela ao vivo: o endereço é o da aba nova'); ok(await d.url() === LOJA + '/entrar' && await d.js('quem.textContent') === 'escrito', 'Tela ao vivo: a página de antes continua como estava'); ok(await t.janelas() === antes, 'Tela ao vivo: sem janela nova');
        await abas.nth(1).getByRole('button', { name: /Fechar aba/ }).click(); await t.ate(async () => await abas.count() === 1 && (await e.inputValue()) === LOJA + '/entrar', 'Tela ao vivo: fechada a aba, o endereço volta a ser o da outra'); await FORMAS['Tela ao vivo'].fechar(p); await v.waitFor({ state: 'detached' }); }
      { const v = await FORMAS.gaveta.abrir(p), d = await t.dentro(v.locator('webview').first()); await d.js("quem.textContent = 'escrito'; 1"); await d.clica('#ajuda'); await t.ate(() => noNavegador(LOJA + '/ajuda'), 'gaveta: o link de outra aba abre no navegador do trama'); ok(await d.url() === LOJA + '/entrar' && await d.js('quem.textContent') === 'escrito', 'gaveta: a página dela continua como estava'); await fechaNavegador(); await FORMAS.gaveta.fechar(p); await v.waitFor({ state: 'detached' }); }
      { // o cartão em tela cheia continua onde está, e o link abre na gaveta, por cima dele
        const v = await FORMAS['cartão em tela cheia'].abrir(p), d = await t.dentro(v.locator('webview').first()); await d.clica('#ajuda'); const g = p.locator('.navd'); await g.waitFor(); const dg = await t.dentro(g.locator('webview').first()); await t.ate(async () => (await dg.url()) === AQUI + '/ajuda', 'cartão: o link de outra aba abre na gaveta'); ok(await d.url() === AQUI + '/entrar', 'cartão: a página dele continua no lugar');
        const cima = await g.evaluate((n) => { const b = n.getBoundingClientRect(), e = document.elementFromPoint(b.x + b.width / 2, b.y + 24); return n.contains(e); }); ok(cima, 'a gaveta fica por cima do cartão em tela cheia'); await t.foto('link-do-cartao'); await FORMAS.gaveta.fechar(p); await FORMAS['cartão em tela cheia'].fechar(p); }
      { // na conversa: o do mesmo serviço é outra janela com a mesma conta, o de fora é o navegador do trama, e a conversa fica
        await app.evaluate(({ session }) => { const s = session.fromPartition('persist:trama-conversas').protocol; s.unhandle('https'); s.handle('https', () => new Response('<!doctype html><meta charset="utf-8"><title>Slack</title><style>a{display:block;margin:60px;padding:20px;width:200px}</style><a id="mesmo" href="https://app.slack.com/outra" target="_blank">Do serviço</a><a id="defora" href="http://loja.exemplo.test/ajuda" target="_blank">De fora</a>', { headers: { 'content-type': 'text/html; charset=utf-8' } })); });
        await p.evaluate(() => window.trama.accounts.connect('slack')); const w = p.locator('webview[data-svc="slack"]'); await w.waitFor(); await espera(900); const d = await t.dentro(w), onde = await d.url();
        await d.clica('#defora'); await t.ate(() => app.evaluate(({ webContents }, u) => webContents.getAllWebContents().some((x) => x.getURL() === u), LOJA + '/ajuda'), 'conversa: o link de fora abre no navegador do trama'); ok(await d.url() === onde, 'conversa: ela continua no lugar');
        const j = await t.abreJanela(() => d.clica('#mesmo')); ok(j && /app\.slack\.com\/outra/.test(j.url()), 'conversa: o link do mesmo serviço abre em outra janela: ' + j?.url()); ok(await d.url() === onde, 'conversa: ela continua no lugar também aqui'); }
    } finally { await t.fecha(); }
  },

  async moldura() {
    const t = await abre(), { p, app } = t; app.context().on('dialog', () => {}); // sem isto, o programa de teste responderia ao "quer mesmo sair?" no lugar do trama
    try {
      const v = await FORMAS.gaveta.abrir(p), faixa = v.locator('.nav-faixa'), vai = async (u) => { const e = v.getByLabel('Endereço'); await e.fill(u); await e.press('Enter'); await chegou(v, u); return t.dentro(v.locator('webview').first()); }; let d = await vai(LOJA + '/oferta');
      const j = await t.abreJanela(() => d.clica('#ver')); ok(j, 'a oferta abre a janela'); if (!j) return; await j.waitForURL(PARCEIRO + '/oferta'); await espera(700);
      const w = await app.browserWindow(j), r = await app.evaluate(({ BrowserWindow, screen }, id) => { const b = BrowserWindow.fromId(id), s = b.getBounds(), c = b.getContentBounds(), tela = screen.getDisplayMatching(s).workArea; return { titulo: b.getTitle(), cheia: b.isFullScreen() || b.isKiosk(), topo: b.isAlwaysOnTop(), fecha: b.isClosable(), s, barra: s.height - c.height, tela, cabe: s.x >= tela.x && s.y >= tela.y && s.x + s.width <= tela.x + tela.width && s.y + s.height <= tela.y + tela.height }; }, await w.evaluate((b) => b.id));
      ok(!r.cheia && !r.topo && r.fecha && r.cabe && r.s.width <= 1100 && r.s.height <= 900 + r.barra, 'a janela é do trama: não cobre a tela, não fica por cima de tudo e fecha: ' + JSON.stringify(r)); ok(r.titulo.startsWith('parceiro.outrosite.test'), 'o nome começa por quem é o site: ' + r.titulo); if (process.platform === 'win32') ok(r.barra > 20, 'a janela tem a barra do Windows: ' + r.barra);
      // ela quer levar a página da loja para o site dela: fica onde está, e a faixa conta
      await j.locator('#leva').click(); await faixa.waitFor(); const diz = await faixa.innerText(); ok(/quis trocar esta página/.test(diz) && /parceiro\.outrosite\.test/.test(diz), 'a faixa conta que a janela quis trocar a página: ' + diz); ok(await d.url() === LOJA + '/oferta', 'a página da loja continua no lugar'); await t.foto('troca-a-pagina');
      // voltar para a própria loja é o fim normal de uma entrada
      await j.locator('#devolve').click(); await t.ate(async () => (await d.url()) === LOJA + '/ajuda', 'a janela devolve a pessoa à loja sem perguntar'); await faixa.waitFor({ state: 'detached' });
      // com texto escrito, a página tenta segurar a janela aberta: ela fecha no primeiro X
      await j.locator('#nome').fill('Ana'); await j.locator('#nome').press('End'); await w.evaluate((b) => { setTimeout(() => b.close(), 30); }).catch(() => {}); await t.ate(async () => j.isClosed(), 'a janela fecha no primeiro X, mesmo com a página querendo segurar', 5000);
      // e a pessoa que quer ir, vai
      d = await vai(LOJA + '/oferta'); const k = await t.abreJanela(() => d.clica('#ver')); if (!k) { ok(false, 'a oferta abre de novo'); return; } await k.waitForURL(PARCEIRO + '/oferta'); await k.locator('#leva').click(); await naFaixa(faixa, 'Ir para lá'); await t.ate(async () => (await d.url()) === PARCEIRO + '/falsa', 'a pessoa mandou ir, e a página vai'); await t.ate(async () => (await v.getByLabel('Endereço').inputValue()) === PARCEIRO + '/falsa', 'e o endereço mostrado é o de lá');
    } finally { await t.fecha(); }
  },

  async anuncio() {
    const t = await abre(), { p, app } = t;
    try {
      const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'), antes = await t.janelas(), novas = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.webContents.getURL()).filter((u) => /premio|escolher/.test(u))); await e.fill(LOJA + '/noticia'); await e.press('Enter'); await chegou(v, LOJA + '/noticia'); const d = await t.dentro(v.locator('webview').first()), caixa = v.locator('webview').first(); await espera(500); ok(await t.janelas() === antes, 'sem toque nenhum, o anúncio não abre nada');
      for (let i = 1; i <= 3; i++) {
        const r = await d.js("(() => { const b = conta.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: innerWidth }; })()"), c = await caixa.boundingBox(), k = c.width / r.w;
        // um clique leva um décimo de segundo entre apertar e soltar, e é aí que o anúncio tentava passar na frente
        const j = await t.abreJanela(() => p.mouse.click(c.x + r.x * k, c.y + r.y * k, { delay: 120 })); await espera(500); const abriram = await novas(); ok(j && abriram.length === 1 && /escolher/.test(abriram[0]), `clique ${i}: abre a entrada, e só ela: ${JSON.stringify(abriram)}`); if (!j) break;
        ok(!await v.locator('.nav-faixa').count(), `clique ${i}: sem aviso, porque a pessoa clicou`); await j.waitForURL(CONTAS + '/escolher'); await escolhe(j); await t.ate(async () => (await d.js('quem.textContent')) === 'Ana', `clique ${i}: a entrada termina`); await espera(300);
      }
      ok(await t.janelas() === antes, 'não sobrou janela');
    } finally { await t.fecha(); }
  },

  async guardada() {
    const t = await abre(), { p } = t;
    try {
      const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'), faixa = v.locator('.nav-faixa');
      { // a página trocou o pedido por uma janela vazia que ela mesma escreve: abre a que a faixa disse
        await e.fill(LOJA + '/troca'); await e.press('Enter'); await faixa.waitFor(); await espera(1200); ok(/contas\.exemplo\.test/.test(await faixa.innerText()), 'a faixa continua dizendo quem pediu primeiro: ' + await faixa.innerText());
        const j = await t.abreJanela(() => naFaixa(faixa, 'Abrir a janela')); ok(j, 'a pessoa manda abrir, e abre'); if (j) { await j.waitForURL(CONTAS + '/escolher', { timeout: 6000 }).catch(() => {}); ok(j.url() === CONTAS + '/escolher', 'abre o endereço que a faixa mostrou: ' + j.url()); await j.close(); } }
      { // a página pôs a função dela no lugar da que abre janelas: não abre o que a pessoa não autorizou
        await e.fill(LOJA + '/troca?finge'); await e.press('Enter'); await chegou(v, LOJA + '/troca?finge'); await faixa.waitFor(); const antes = await t.janelas(); await naFaixa(faixa, 'Abrir a janela'); await espera(900); ok(await t.janelas() === antes, 'o endereço trocado não abre'); }
    } finally { await t.fecha(); }
  },

  async envia() {
    const t = await abre(), { p } = t; let outro = null;
    try {
      const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'), faixa = v.locator('.nav-faixa'), vai = async () => { await e.fill(LOJA + '/ajuda'); await e.press('Enter'); await chegou(v, LOJA + '/ajuda'); await e.fill(LOJA + '/pedido'); await e.press('Enter'); await chegou(v, LOJA + '/pedido'); const d = await t.dentro(v.locator('webview').first()); await d.js("nome.value = 'Ana Lima'; rascunho.value = 'meu texto'; 1"); return d; };
      const recebeu = async (j, como) => { await j.waitForURL(LOJA + '/relatorio'); const r = await j.locator('#r').innerText(); ok(r === 'Recebi: nome=Ana+Lima', `${como}: o servidor recebe o que ela preencheu: ${r}`); await j.close(); };
      let d = await vai(), j = await t.abreJanela(() => d.clica('#enviar')); ok(j, 'o formulário de outra aba abre'); if (j) await recebeu(j, 'formulário'); ok(await d.js('rascunho.value') === 'meu texto', 'a página do formulário continua como estava');
      // enviado pela página, sem ninguém tocar: fica guardado, e abre com os dados quando a pessoa manda
      d = await vai(); await d.js('f.submit(); 1'); await faixa.waitFor(); j = await t.abreJanela(() => naFaixa(faixa, 'Abrir a janela')); ok(j, 'o formulário guardado abre'); if (j) await recebeu(j, 'formulário guardado');
      j = await t.abreJanela(() => d.clica('#boleto')); ok(j, 'o arquivo montado na hora abre'); if (j) { await t.ate(async () => (await j.locator('h1').innerText()) === 'Boleto', 'o boleto aparece'); const titulo = await (await t.app.browserWindow(j)).evaluate((b) => b.getTitle()); ok(/^loja\.exemplo\.test/.test(titulo) && /Boleto 10/.test(titulo), 'o arquivo leva o nome do site que o montou: ' + titulo); await j.close(); }
      // site fora do ar: em vez de uma janela branca, o que houve e um "Tentar de novo" que funciona
      const vaga = http.createServer((_q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(folha('Voltei', '<p>no ar</p>')); }); await new Promise((r) => vaga.listen(0, '127.0.0.1', r)); const porta = vaga.address().port; await new Promise((r) => vaga.close(r));
      await d.js(`window.alvo = 'http://127.0.0.1:${porta}/'; 1`); j = await t.abreJanela(() => d.clica('#fora')); ok(j, 'a janela do site fora do ar abre'); if (j) { await t.ate(async () => /não respondeu/.test(await j.locator('h1').innerText()), 'ela diz que o site não respondeu'); if (pasta) await j.screenshot({ path: `${pasta}/fora-do-ar.png` }); outro = http.createServer((_q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(folha('Voltei', '<p>no ar</p>')); }); await new Promise((r) => outro.listen(porta, '127.0.0.1', r)); await j.getByText('Tentar de novo').click(); await t.ate(async () => (await j.locator('h1').innerText()) === 'Voltei', '"Tentar de novo" abre o site quando ele volta'); await j.close(); }
    } finally { outro?.close(); outro?.closeAllConnections?.(); await t.fecha(); }
  },

  async copiado() {
    const t = await abre(), { p, app } = t; await responderCamada(app);
    try {
      await app.evaluate(({ session, clipboard }) => { const s = session.fromPartition('persist:trama-navegador').protocol; s.unhandle('https'); s.handle('https', () => new Response('<!doctype html><meta charset="utf-8"><title>Oferta</title><h1>Oferta</h1><input id="c"><p id="li">esperando</p><script>const le = () => navigator.clipboard.readText().then((x) => { li.textContent = "leu: " + x; }, (e) => { li.textContent = e.name; }); setTimeout(le, 400);</script>', { headers: { 'content-type': 'text/html; charset=utf-8' } })); clipboard.writeText('copiado-de-outro-lugar'); globalThis.__d = { msgs: [], resposta: 1 }; });
      const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'), perguntas = () => app.evaluate(() => globalThis.__d.msgs.map((m) => m.message)); await e.fill('https://parceiro.outrosite.test/oferta'); await e.press('Enter'); await chegou(v, 'https://parceiro.outrosite.test/oferta'); const caixa = v.locator('webview').first(), d = await t.dentro(caixa); await caixa.evaluate((w) => w.focus()); await d.js("li.textContent = 'esperando'; le(); 1");
      await t.ate(async () => (await d.js('li.textContent')) === 'NotAllowedError', 'a pessoa disse não, e o site não lê'); const q = await perguntas(); ok(q.length === 1 && /parceiro\.outrosite\.test.*ler o que você copiou/.test(q[0]), 'o site pediu duas vezes: uma pergunta só, que diz quem quer ler o quê: ' + JSON.stringify(q));
      // colar num campo é da pessoa: nunca pergunta
      await d.js("c.focus(); 1"); await app.evaluate(({ webContents }, id) => webContents.fromId(id).paste(), d.id); await t.ate(async () => (await d.js('c.value')) === 'copiado-de-outro-lugar', 'colar num campo funciona como sempre'); ok((await perguntas()).length === q.length, 'e não pergunta nada');
    } finally { await t.fecha(); }
  },

  async historia() {
    const t = await abre(), { p, app } = t, GOOGLE = 'https://accounts.google.com/v3/signin/identifier?continue=x';
    try {
      // o Google de mentira troca de endereço sem recarregar, como fazem as páginas de uma tela só
      await app.evaluate(({ session }) => { const s = session.fromPartition('persist:trama-navegador').protocol; s.unhandle('https'); s.handle('https', () => new Response(`<!doctype html><meta charset="utf-8"><title>Fazer login</title><h1 id="h">Seu e-mail</h1><button id="b" style="width:200px;height:60px">Avançar</button><script>b.onclick = () => { history.pushState({}, '', '/v3/signin/rejected?continue=x'); h.textContent = 'Não foi possível fazer o login'; document.title = 'Erro'; };</script>`, { headers: { 'content-type': 'text/html; charset=utf-8' } })); });
      { const v = await FORMAS.gaveta.abrir(p), faixa = v.locator('.nav-faixa'), d = await t.dentro(v.locator('webview').first());
        await d.js("google.onclick = () => window.open('" + GOOGLE + "', 'google', 'popup,width=480,height=560'); 1"); const j = await t.abreJanela(() => d.clica('#google')); ok(j, 'a entrada do Google abre'); if (j) { await j.locator('#b').click().catch(() => {}); await faixa.waitFor(); await t.ate(async () => j.isClosed(), 'recusada sem recarregar, a janelinha também fecha'); ok(/O Google não aceitou entrar por aqui/.test(await faixa.innerText()), 'e a faixa explica'); await naFaixa(faixa, 'Fechar aviso'); await faixa.waitFor({ state: 'detached' }); }
        await d.js(`location.href = '${GOOGLE}'; 1`).catch(() => {}); await chegou(v, GOOGLE); await d.clica('#b'); await faixa.waitFor(); ok(/O Google não aceitou entrar por aqui/.test(await faixa.innerText()), 'na própria página da gaveta também'); await naFaixa(faixa, 'Voltar ao site'); await t.ate(async () => (await d.url()) === LOJA + '/entrar', 'e volta ao site'); await FORMAS.gaveta.fechar(p); await v.waitFor({ state: 'detached' }); }
      { // o cartão lembra a última página do site, e não a tela de entrada da conta
        const v = await FORMAS['cartão em tela cheia'].abrir(p), d = await t.dentro(v.locator('webview').first()), barra = v.locator('.emb-full-bar .t3'), guarda = () => { const s = JSON.parse(fs.readFileSync(path.join(t.dados, 'dados.json'), 'utf8')).state; return s.boards.e1.nodes.find((n) => n.id === 'c1').data.url; }; await espera(700); await d.js(`location.href = '${GOOGLE}'; 1`).catch(() => {}); await chegou(v, GOOGLE); await espera(700); ok(await barra.innerText() === AQUI + '/entrar', 'na tela de entrada da conta, o cartão continua com o endereço do site: ' + await barra.innerText());
        await d.clica('#b'); const faixa = v.locator('.nav-faixa'); await faixa.waitFor(); await naFaixa(faixa, 'Fechar aviso'); await d.js("document.title = 'Fazer login nas contas'; 1"); await espera(2500); ok(await barra.innerText() === AQUI + '/entrar' && guarda() === AQUI + '/entrar', `com o aviso fechado, ele também não guarda a recusa: ${await barra.innerText()} | ${guarda()}`); }
      { await p.evaluate((u) => window.trama.browser.open(u), GOOGLE); const nav = await t.ate(() => app.windows().find((w) => /browser\.html/.test(w.url())), 'a janela separada abre'); await espera(900); const d = await t.dentro(null); await d.clica('#b'); await nav.locator('#recusa.on').waitFor(); ok(/O Google não aceitou entrar por aqui/.test(await nav.locator('#recusa').innerText()), 'janela separada: a barra explica a recusa sem recarga'); }
    } finally { await t.fecha(); }
  },

  async lendo() {
    const t = await abre(), { p, app } = t;
    try {
      await app.evaluate(({ app }) => { globalThis.__janelas = []; app.on('browser-window-created', (_e, w) => { w.webContents.once('did-start-navigation', () => { if (!w.isDestroyed()) globalThis.__janelas.push(w.webContents.getURL()); }); }); });
      const r = await p.evaluate((u) => window.trama.browser.read({ url: u }, { comLogin: false, origem: new URL(u).origin }).then((x) => JSON.stringify(x), (e) => 'erro: ' + e), LOJA + '/propaganda'); ok(/Loja com propaganda/.test(r), 'a página é lida: ' + r.slice(0, 160)); await espera(500);
      const c = await p.evaluate((u) => window.trama.browser.capture({ url: u }, { comLogin: false, origem: new URL(u).origin }).then(() => 'ok', (e) => 'erro: ' + e), LOJA + '/propaganda'); ok(c === 'ok', 'a página é fotografada: ' + c); await espera(500);
      const viu = await app.evaluate(() => globalThis.__janelas); ok(!viu.some((u) => /escolher/.test(u)) && viu.length === 2, 'nenhuma das duas leituras deixou a página abrir janela: ' + JSON.stringify(viu));
    } finally { await t.fecha(); }
  },

  async digita() {
    const t = await abre(), { p } = t;
    try {
      { // gaveta: ela digita enquanto a página de antes ainda carrega, e a página termina no meio
        const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'); await e.fill(LOJA + '/devagar'); await e.press('Enter'); await espera(200); await e.fill(LOJA + '/ajuda'); await chegou(v, LOJA + '/devagar'); await espera(400);
        ok(await e.inputValue() === LOJA + '/ajuda', 'gaveta: o que ela digitou continua no campo depois que a página de antes carrega: ' + await e.inputValue());
        await e.press('Enter'); await chegou(v, LOJA + '/ajuda'); await t.ate(async () => (await e.inputValue()) === LOJA + '/ajuda', 'gaveta: o campo fica com o endereço da página');
        // desistiu no meio: ao sair do campo, volta o endereço da página que está aberta
        await e.fill('outra coisa'); await v.getByRole('button', { name: 'Recarregar' }).focus(); ok(await e.inputValue() === LOJA + '/ajuda', 'gaveta: fora do campo, ele mostra a página aberta: ' + await e.inputValue());
        // só clicou no campo: o texto continua todo marcado, e o que ela digitar entra no lugar dele
        await e.fill(LOJA + '/devagar'); await e.press('Enter'); await v.getByRole('button', { name: 'Recarregar' }).focus(); await espera(100); await e.focus(); await chegou(v, LOJA + '/devagar'); await espera(400); await p.keyboard.type('abc'); ok(await e.inputValue() === 'abc', 'gaveta: digitar com o endereço marcado troca o endereço: ' + await e.inputValue());
        // e a página anda sozinha: sem ninguém no campo, ele acompanha
        await v.getByRole('button', { name: 'Recarregar' }).focus(); await v.locator('webview').first().evaluate((w, u) => w.executeJavaScript(`location.href = '${u}'`), LOJA + '/entrar'); await chegou(v, LOJA + '/entrar'); await t.ate(async () => (await e.inputValue()) === LOJA + '/entrar', 'gaveta: sem ninguém no campo, ele acompanha a página');
        // foi a outra janela copiar o resto do endereço, e voltou: o que escreveu continua, e o que ela digitar entra no fim
        const cdp = await t.app.context().newCDPSession(p); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false }); await t.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].focus(); }); await espera(300);
        const b = await e.boundingBox(); await v.getByRole('button', { name: 'Recarregar' }).focus(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await espera(150); ok(await e.evaluate((x) => x.selectionStart === 0 && x.selectionEnd === x.value.length && x.value.length > 5), 'gaveta: o primeiro clique no endereço marca ele inteiro'); await p.keyboard.type('loja.exemplo.test/aj');
        const saiu = await t.app.evaluate(async ({ BrowserWindow }) => { const o = globalThis.__outra = new BrowserWindow({ width: 300, height: 200 }); await o.loadURL('about:blank'); o.focus(); await new Promise((r) => setTimeout(r, 500)); return !BrowserWindow.getAllWindows().find((w) => /app\.html/.test(w.webContents.getURL())).isFocused(); }); ok(saiu, 'a pessoa foi mesmo a outra janela'); ok(await e.inputValue() === 'loja.exemplo.test/aj', 'gaveta: na outra janela, o endereço continua como ela deixou: ' + await e.inputValue());
        await t.app.evaluate(async ({ BrowserWindow }) => { globalThis.__outra.destroy(); const w = BrowserWindow.getAllWindows().find((w) => /app\.html/.test(w.webContents.getURL())); w.focus(); w.webContents.focus(); await new Promise((r) => setTimeout(r, 400)); }); await p.keyboard.type('uda'); ok(await e.inputValue() === 'loja.exemplo.test/ajuda', 'gaveta: de volta, ela continua de onde parou: ' + await e.inputValue()); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
        await FORMAS.gaveta.fechar(p); await v.waitFor({ state: 'detached' }); }
      { // Tela ao vivo: ela manda para outro endereço antes de a página nascer, e o pedido não se perde
        await p.locator('.web-el .web-shot').dblclick(); const v = p.locator('.live[role=dialog]'), e = v.getByLabel('Endereço'); await e.fill(LOJA + '/ajuda'); await e.press('Enter'); await chegou(v, LOJA + '/ajuda');
        // a página anda sozinha, e o endereço parado é sempre o dela
        await espera(300); await v.locator('webview').first().evaluate((w, u) => w.executeJavaScript(`location.href = '${u}'`), PARCEIRO + '/falsa'); await chegou(v, PARCEIRO + '/falsa'); await t.ate(async () => (await e.inputValue()) === PARCEIRO + '/falsa', 'Tela ao vivo: o endereço mostrado é o da página que está na tela');
        // com ela no campo, o texto é dela
        await e.fill(LOJA + '/devagar'); await e.press('Enter'); await espera(200); await e.fill('meu texto'); await chegou(v, LOJA + '/devagar'); await espera(400); ok(await e.inputValue() === 'meu texto', 'Tela ao vivo: a página que carrega não escreve por cima: ' + await e.inputValue()); await FORMAS['Tela ao vivo'].fechar(p); await v.waitFor({ state: 'detached' }); }
    } finally { await t.fecha(); }
  },

  async arrasta() {
    const t = await abre(), { p } = t;
    try {
      for (const [nome, f] of Object.entries(FORMAS)) {
        const v = await f.abrir(p); if (nome === 'gaveta') { await v.getByRole('button', { name: 'Expandir' }).click(); await espera(300); }
        const r = await v.evaluate((n) => { const de = (e) => getComputedStyle(e).getPropertyValue('-webkit-app-region') || getComputedStyle(e).webkitAppRegion, barra = n.querySelector('.live-hd, .emb-full-bar, .navd-bar'); return { barra: de(barra), corpo: de(n), errados: [...barra.querySelectorAll('button, input, [role=tab]')].filter((e) => de(e) !== 'no-drag').map((e) => e.getAttribute('aria-label') || e.innerText) }; });
        ok(r.barra === 'drag', `${nome}: a barra de cima arrasta a janela: ${r.barra}`); ok(r.corpo === 'no-drag', `${nome}: o resto não arrasta: ${r.corpo}`); ok(!r.errados.length, `${nome}: na área de arrastar o clique não chega: ${r.errados}`); await f.fechar(p); await v.waitFor({ state: 'detached' });
      }
    } finally { await t.fecha(); }
  },
};

for (const c of qual === 'todos' ? Object.keys(CASOS) : [qual]) { try { await CASOS[c](); } catch (e) { erros.push(`${c} parou no meio: ${String(e).split('\n').slice(0, 3).join(' ')}`); } }
srv.close(); srv.closeAllConnections?.();
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `navegador (${qual}): sem erros`); process.exit(erros.length ? 1 : 0);
