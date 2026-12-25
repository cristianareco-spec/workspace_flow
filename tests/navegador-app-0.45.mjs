/**
 * O navegador do trama no app de verdade (0.45), nas quatro formas dele: Tela ao vivo, cartão, gaveta e janela separada.
 *  botoes   nenhum botão fica embaixo dos botões da janela (minimizar, maximizar, fechar), da menor janela ao monitor grande
 *  popup    "Entrar com…" abre uma janela ligada à página, com o endereço à vista, e a entrada termina na página que chamou
 *  separada o mesmo na janela separada do navegador: a entrada termina, e link de outra aba abre outra aba
 *  caixa    o botão de entrar que mora numa caixinha de outro site dentro da página (o do Google é assim) também abre
 *  ia       o clique que a IA dá abre a janela igual ao da pessoa, e pedido de entrada sem tamanho também é janela ligada
 *  recusa   o Google não aceitou a entrada: o trama explica e leva de volta ao site ou ao navegador do computador
 *  sozinha  janela que o site tenta abrir sem clique nenhum fica guardada, e a pessoa decide
 *  links    link que pede outra aba: na Tela ao vivo e na gaveta abre ali, no cartão abre a gaveta, na conversa o navegador
 *  arrasta  a barra de cima arrasta a janela, e nada do que é clicável nela arrasta
 *  digita   o endereço que a pessoa está digitando não some quando a página de antes termina de carregar
 * Os sites são inventados e moram neste arquivo: *.exemplo.test e *.outrosite.test apontam para um servidor deste computador, e
 * todo https é respondido aqui mesmo. Nada sai para a internet, e nenhuma conta de verdade é usada.
 *   npm run build && xvfb-run -a -s "-screen 0 2700x1400x24" node tests/navegador-app-0.45.mjs [caso|todos] [pasta das fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [qual = 'todos', pasta] = process.argv.slice(2), erros = [], ok = (v, o) => { if (!v) erros.push(o); }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
if (pasta) fs.mkdirSync(pasta, { recursive: true });

/* ---------- os sites inventados ---------- */
const LOJA = 'http://loja.exemplo.test', CONTAS = 'http://contas.exemplo.test', CAIXA = 'http://botao.outrosite.test', RECUSA = 'https://accounts.google.com/v3/signin/rejected?continue=x';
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
};
/** `LENTO` (ms): os sites demoram para responder, como num computador mais fraco. */
const LENTO = Number(process.env.LENTO) || 0;
const srv = http.createServer((q, r) => { const f = PAGINAS[(/^localhost:/.test(q.headers.host) ? 'loja.exemplo.test' : q.headers.host) + q.url.split('?')[0]]; setTimeout(() => { r.writeHead(f ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }); r.end(f ? f() : folha('Não existe', '')); }, LENTO + (/devagar/.test(q.url) ? 1500 : 0)); });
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
  await app.evaluate(({ BrowserWindow, session, shell }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900); globalThis.__fora = []; shell.openExternal = (u) => { globalThis.__fora.push(u); return Promise.resolve(); };
    for (const s of ['persist:trama-navegador', 'persist:trama-conversas']) session.fromPartition(s).protocol.handle('https', (q) => new Response(`<!doctype html><meta charset="utf-8"><title>Fazer login</title><h1>Não foi possível fazer o login</h1><p>${new URL(q.url).host}</p>`, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  });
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
  return { app, p, dentro, ate, foto, janelas, abreJanela, fecha, fora: () => app.evaluate(() => globalThis.__fora) };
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
        const v = await f.abrir(p); if (nome === 'gaveta') { await v.getByRole('button', { name: 'Expandir' }).click(); await espera(300); }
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
        await faixa.getByRole('button', { name: 'Abrir no navegador do computador' }).click(); ok(await t.ate(async () => (await t.fora()).at(-1) === ONDE, `${nome}: o navegador do computador recebe o endereço do site`), `${nome}: foi ${JSON.stringify(await t.fora())}`);
        if (nome.startsWith('cartão')) { await espera(700); const guardado = await v.locator('.emb-full-bar .t3').innerText(); ok(guardado === ONDE, `o cartão guarda o endereço do site, e não o da recusa: ${guardado}`); }
        await faixa.getByRole('button', { name: 'Voltar ao site' }).click(); await t.ate(async () => (await d.url()) === ONDE, `${nome}: volta ao site`); await faixa.waitFor({ state: 'detached' });
        // 2. a recusa veio dentro da janelinha: ela fecha, e a página do site continua no lugar
        await d.clica('#google'); await faixa.waitFor(); ok(await d.url() === ONDE, `${nome}: a página não saiu do lugar`); ok(!await faixa.getByRole('button', { name: 'Voltar ao site' }).count(), `${nome}: não há para onde voltar`); await t.ate(async () => (await t.janelas()) === antes, `${nome}: a janelinha recusada fecha`);
        await faixa.getByRole('button', { name: 'Fechar aviso' }).click(); await faixa.waitFor({ state: 'detached' }); await f.fechar(p); await v.waitFor({ state: 'detached' });
      }
      // 3. na janela separada, a barra dela diz a mesma coisa
      await p.evaluate((u) => window.trama.browser.open(u), LOJA + '/entrar'); const nav = await t.ate(() => app.windows().find((w) => /browser\.html/.test(w.url())), 'a janela separada abre'); await espera(900); const d = await t.dentro(null);
      await d.clica('#direto'); await nav.locator('#recusa.on').waitFor(); ok(/O Google não aceitou entrar por aqui/.test(await nav.locator('#recusa').innerText()), 'janela separada: a barra explica'); await nav.locator('#recusavolta').click(); await t.ate(async () => (await d.url()) === LOJA + '/entrar', 'janela separada: volta ao site'); ok(await t.ate(async () => !await nav.locator('#recusa.on').count(), 'janela separada: o aviso some'), 'o aviso some');
    } finally { await t.fecha(); }
  },

  async sozinha() {
    const t = await abre(), { p, app } = t;
    try {
      const v = await FORMAS.gaveta.abrir(p), e = v.getByLabel('Endereço'), antes = await t.janelas(), faixa = v.locator('.nav-faixa'); await e.fill(LOJA + '/propaganda'); await e.press('Enter');
      await faixa.waitFor(); ok(await t.janelas() === antes, 'a janela que o site abre sozinho fica guardada'); const d = await t.dentro(v.locator('webview').first()), texto = await faixa.innerText(); ok(/quis abrir outra janela/.test(texto) && /contas\.exemplo\.test/.test(texto), 'a faixa diz de quem é a janela: ' + texto); await t.foto('sozinha');
      const j = await t.abreJanela(() => faixa.getByRole('button', { name: 'Abrir a janela' }).click()); ok(j, 'a pessoa manda abrir, e ela abre'); if (j) { await j.waitForURL(CONTAS + '/escolher'); ok(await j.evaluate(() => !!opener), 'a janela que estava guardada fica ligada à página'); await j.close(); }
      ok(!await faixa.count(), 'a faixa some depois da resposta');
      // vale um pedido por página: mudar de endereço joga o pedido fora
      await e.fill(LOJA + '/propaganda'); await e.press('Enter'); await faixa.waitFor(); await e.fill(LOJA + '/ajuda'); await e.press('Enter'); await faixa.waitFor({ state: 'detached' }); ok(await p.evaluate((id) => window.trama.browser.pagina(id, 'abrir'), d.id) === false, 'o pedido da página de antes não vale mais'); ok(await t.janelas() === antes, 'nada abriu sozinho');
      void app;
    } finally { await t.fecha(); }
  },

  async links() {
    const t = await abre(), { p, app } = t;
    try {
      { const v = await FORMAS['Tela ao vivo'].abrir(p), d = await t.dentro(v.locator('webview').first()), antes = await t.janelas(); await d.clica('#ajuda'); await t.ate(async () => (await d.url()) === LOJA + '/ajuda', 'Tela ao vivo: o link de outra aba abre na mesma página'); ok(await t.janelas() === antes, 'Tela ao vivo: sem janela nova'); await FORMAS['Tela ao vivo'].fechar(p); await v.waitFor({ state: 'detached' }); }
      { const v = await FORMAS.gaveta.abrir(p), d = await t.dentro(v.locator('webview').first()); await d.clica('#ajuda'); await t.ate(async () => (await d.url()) === LOJA + '/ajuda', 'gaveta: o link de outra aba abre na mesma página'); await FORMAS.gaveta.fechar(p); await v.waitFor({ state: 'detached' }); }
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
        await FORMAS.gaveta.fechar(p); await v.waitFor({ state: 'detached' }); }
      { // Tela ao vivo: ela manda para outro endereço antes de a página nascer, e o pedido não se perde
        await p.locator('.web-el .web-shot').dblclick(); const v = p.locator('.live[role=dialog]'), e = v.getByLabel('Endereço'); await e.fill(LOJA + '/ajuda'); await e.press('Enter'); await chegou(v, LOJA + '/ajuda'); await FORMAS['Tela ao vivo'].fechar(p); await v.waitFor({ state: 'detached' }); }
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
