// Roda dentro do Electron (tests/debug-motor-0.44.mjs): o motor do Debug inteiro (electron/debug.cjs), com a entrada feita
// numa página de verdade dentro da janela, como no app. Só a guarda da chave é de mentira: no Linux do ensaio não há chaveiro.
const electron = require('electron'); const { app, BrowserWindow, session, webContents } = electron;
const fs = require('node:fs'), path = require('node:path');
const site = require('./site-debug.cjs'), marcasNoDisco = require('./marcas-no-disco.cjs'), D = require('../../electron/debug.cjs');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const SAIDA = arg('saida'), DATA = arg('dados');
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const v = await f(); if (v) return v; await dorme(60); } return false; };
const chaveiro = { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'gnome_libsecret', encryptString: (s) => Buffer.from(`k${Buffer.from(s).toString('base64')}`), decryptString: (b) => Buffer.from(b.toString().slice(1), 'base64').toString() };
const arquivos = () => { const d = path.join(DATA, 'debug'); return fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.relative(d, path.join(x.parentPath ?? x.path, x.name)).replace(/\\/g, '/')).sort() : []; };

app.commandLine.appendSwitch('host-resolver-rules', 'MAP *.exemplo.test 127.0.0.1, MAP *.exemplo.com 127.0.0.1');
app.whenReady().then(async () => {
  const o = {}, fecham = [];
  try {
    const casa = new BrowserWindow({ show: false, width: 900, height: 700, webPreferences: { webviewTag: true } }); await casa.loadURL('data:text/html,<body></body>');
    /** Um trama aberto: outra chamada é o trama fechado e aberto de novo, com a mesma pasta de dados. */
    // a janela da visita avisa na hora em que fotografa: é nesse meio que a pessoa muda de ideia, nos ensaios "no meio da caça"
    let naFoto = null; const Janela = function (op) { const w = new BrowserWindow(op), d = w.webContents.debugger, m = d.sendCommand.bind(d); d.sendCommand = (c, ...a) => { if (c === 'Page.captureScreenshot') { const f = naFoto; naFoto = null; f?.(); } return m(c, ...a); }; return w; };
    const abre = () => { const h = {}; D.setup({ getMain: () => casa, DATA, electron: { ...electron, BrowserWindow: Janela, safeStorage: chaveiro, ipcMain: { handle: (n, f) => { h[n] = f; } } } }); const chama = async (n, ...a) => structuredClone(await h[`debug:${n}`]({ sender: casa.webContents }, ...a)); chama.de = (sender, n, ...a) => h[`debug:${n}`]({ sender }, ...a); return chama; };
    const tenta = async (f) => { try { return await f(); } catch (e) { return `NÃO: ${e.message}`; } };
    /** A pessoa abre a página de entrada numa sessão, faz o que tem de fazer, e a página fica aberta. */
    const pagina = async (particao, url) => {
      const id = await casa.webContents.executeJavaScript(`new Promise((ok) => { const w = document.createElement('webview'); w.setAttribute('partition', ${JSON.stringify(particao)}); w.style.cssText = 'display:flex;width:800px;height:600px'; w.src = ${JSON.stringify(url)}; w.addEventListener('dom-ready', () => ok(w.getWebContentsId()), { once: true }); document.body.append(w); })`);
      const wc = webContents.fromId(id); return { id, wc, faz: (c) => wc.executeJavaScript(c), parou: () => ate(() => !wc.isLoading()) };
    };
    let t = abre(); const s = await site.sobe(); fecham.push(s); o.url = s.url;
    const cru = (p) => ({ status: p.status, titulo: p.titulo, senha: !!p.olhar?.senha, foi: p.foi?.replace(s.url, ''), foto: p.foto, mini: p.mini?.length > 500, inteira: 'inteira' in p, guardado: 'guardado' in p, falhou: p.falhou });

    o.vazio = await t('estado'); o.outro = await tenta(() => t.de({}, 'estado'));
    const loja = await t('guardar', { id: 'loja', nome: 'Loja', url: s.url }); o.loja = loja;
    /* antes de entrar, a visita cai na página de entrada */
    let v = await t('comecar', 'loja'); o.comeco = { vias: v.vias, limite: v.limite }; o.semEntrar = cru(await t('visitar', v.vez, s.url, { primeira: true })); await t('parar', v.vez); o.depoisDeParar = await tenta(() => t('visitar', v.vez, s.url));
    /* a pessoa entra */
    const e = await t('entrada', 'loja'); o.entrada = { particao: e.particao, url: e.url === `${s.url}/` }; const pg = await pagina(e.particao, `${s.url}/entrar`); o.olhar1 = await t('entrada-olhar', 'loja', pg.id);
    const forma = (em, se) => `document.querySelector('[name=email]').value = ${JSON.stringify(em)}; document.querySelector('[name=senha]').value = ${JSON.stringify(se)}; document.querySelector('form').requestSubmit(); 1`;
    await pg.faz(forma(site.EMAIL, 'errada')); await dorme(300); await pg.parou(); o.olharErrou = (await t('entrada-olhar', 'loja', pg.id)).pede; await pg.faz(forma(site.EMAIL, site.SENHA)); await ate(() => pg.wc.getURL() === `${s.url}/`); await pg.parou();
    o.olhar2 = await t('entrada-olhar', 'loja', pg.id); await pg.faz(`sessionStorage.setItem('ficha', 'ok'); localStorage.setItem('tema', 'escuro'); 1`); await t('entrou', 'loja', pg.id);
    o.intruso = [await tenta(() => t('entrada-olhar', 'loja', casa.webContents.id)), await tenta(() => t('entrou', 'loja', 999999))];
    /* a visita usa a mesma entrada, em duas janelas, e a foto fica no cofre */
    v = await t('comecar', 'loja'); o.dentro = [cru(await t('visitar', v.vez, s.url, { primeira: true })), ...(await Promise.all([t('visitar', v.vez, `${s.url}/clientes`), t('visitar', v.vez, `${s.url}/pedidos`)])).map(cru)];
    o.cheio = await (async () => { const a = [t('visitar', v.vez, `${s.url}/lenta`), t('visitar', v.vez, `${s.url}/clientes`)]; const r = await tenta(() => t('visitar', v.vez, `${s.url}/`)); await Promise.all(a); return r; })();
    o.aba = (await t('visitar', v.vez, `${s.url}/aba`)).olhar; o.aba = { senha: o.aba.senha };
    o.fora = await tenta(() => t('visitar', v.vez, `${s.urlFora}/x`)); o.sairNao = await tenta(() => t('visitar', v.vez, `${s.url}/logout`));
    const f = await t('foto', 'loja', o.dentro[1].foto, 'inteira'), m = await t('foto', 'loja', o.dentro[1].foto, 'mini'); const cara = (b) => Buffer.from(b?.subarray(0, 2) ?? []).toString('hex'); o.fotos = [cara(f), cara(m), f?.length > m?.length]; o.disco1 = arquivos().length;
    o.guardou = (await t('resultado-guardar', 'loja', JSON.stringify({ ok: 1 }), [o.dentro[1].foto])).onde; o.resultado = await t('resultado', 'loja'); o.disco2 = arquivos(); o.fotoVelha = await t('foto', 'loja', o.dentro[0].foto, 'mini');
    o.legivel = arquivos().filter((x) => /127\.0\.0\.1|Loja|sessao/.test(fs.readFileSync(path.join(DATA, 'debug', x)).toString('latin1')));
    await t('parar', v.vez);
    /* sem pedir para lembrar, nada da entrada vai para o disco. Pedindo, vai para o cofre, e volta quando o trama abre de novo */
    o.semLembrar = arquivos().some((x) => x.startsWith('entrada')); await t('guardar', { ...loja, lembrar: true }); await t('entrou', 'loja', pg.id); o.lembrou = arquivos().includes('entrada-loja.bin');
    pg.wc.close(); await session.fromPartition('trama-debug-loja').clearStorageData(); t = abre(); o.reaberto = (await t('estado')).sistemas.map((x) => [x.id, x.lembrar, !!x.visto]);
    v = await t('comecar', 'loja'); o.voltou = cru(await t('visitar', v.vez, `${s.url}/clientes`, { primeira: true })); o.voltouAba = !!(await t('visitar', v.vez, `${s.url}/aba`)).olhar.senha; await t('parar', v.vez);
    const outra = await pagina('trama-debug-loja', `${s.url}/`); o.local = await outra.faz(`JSON.stringify([localStorage.getItem('tema'), document.title])`); outra.wc.close();
    /* sair apaga a entrada, na memória e no cofre */
    await t('sair', 'loja'); o.saiuDisco = arquivos().includes('entrada-loja.bin'); v = await t('comecar', 'loja'); o.saiu = cru(await t('visitar', v.vez, s.url, { primeira: true })); await t('parar', v.vez);
    /* o servidor que pede usuário e senha antes de tudo */
    const p = await site.sobe({ porteiro: 'ana:123' }); fecham.push(p); await t('guardar', { id: 'porta', url: p.url }); v = await t('comecar', 'porta'); o.porta1 = cru(await t('visitar', v.vez, `${p.url}/entrar`, { primeira: true }));
    await t('porteiro', 'porta', 'ana', 'errada'); const n = p.chegou.length; o.porta2 = [cru(await t('visitar', v.vez, `${p.url}/entrar`)).status, p.chegou.length - n <= 2]; await t('porteiro', 'porta', 'ana', '123'); o.porta3 = cru(await t('visitar', v.vez, `${p.url}/entrar`)); await t('parar', v.vez);
    // sair da conta esquece também esta senha: o navegador guarda a que deu certo, e continuaria mandando
    { await t('sair', 'porta'); v = await t('comecar', 'porta'); o.porta4 = cru(await t('visitar', v.vez, `${p.url}/entrar`, { primeira: true })).status; await t('porteiro', 'porta', 'ana', '123'); o.porta5 = cru(await t('visitar', v.vez, `${p.url}/entrar`)).status; await t('porteiro', 'porta', ''); o.porta6 = cru(await t('visitar', v.vez, `${p.url}/entrar`)).status; await t('parar', v.vez); }
    /* o sistema de verdade só com a palavra da pessoa, e mais travado */
    const prod = await t('guardar', { id: 'prod', url: s.url.replace('127.0.0.1', 'app.exemplo.test'), ambiente: 'producao' }); o.prod = prod.ambiente; o.semPalavra = await tenta(() => t('comecar', 'prod')); v = await t('comecar', 'prod', { palavra: true }); o.prodVias = v.vias; o.prodAbre = cru(await t('visitar', v.vez, prod.url, { primeira: true })).senha; await t('parar', v.vez);
    /* o endereço que a pessoa escreveu leva ao mesmo lugar com www: a visita aprende na primeira tela, e não esquece quando o app fecha */
    { const porta = new URL(s.url).port, de = `http://loja2.exemplo.test:${porta}`, com = `http://www.loja2.exemplo.test:${porta}`, onde = (p) => [p.status, p.foi?.replace(com, 'www')]; await session.fromPartition('trama-debug-leva').cookies.set({ url: com, name: 'sessao', value: '1' });
      const sis = await t('guardar', { id: 'leva', nome: 'Leva', url: `${de}/`, ambiente: 'teste' }); v = await t('comecar', 'leva'); const p1 = await t('visitar', v.vez, `${de}/`, { primeira: true }), p2 = await t('visitar', v.vez, `${com}/clientes`), p3 = await t('visitar', v.vez, `${de}/`, { foto: false }); await t('parar', v.vez);
      v = await t('comecar', 'leva'); const q = await tenta(async () => onde(await t('visitar', v.vez, `${com}/pedidos`))), q1 = await tenta(async () => onde(await t('visitar', v.vez, `${de}/`))); await t('parar', v.vez); v = await t('comecar', 'leva'); const q2 = await tenta(async () => onde(await t('visitar', v.vez, `${com}/`, { primeira: true, foto: false }))); await t('parar', v.vez); const gr = await t('resultado-guardar', 'leva', '{"ok":2}', []);
      t = abre(); v = await t('comecar', 'leva'); const w = await tenta(async () => onde(await t('visitar', v.vez, `${com}/clientes`))); await t('parar', v.vez); const denovo = await t('guardar', { ...sis, nome: 'Outro nome', casa: 'https://outra.com' });
      o.leva = [p1.casa === com, onde(p1), onde(p2), onde(p3), q, q1, q2, w, gr.casa === com, denovo.casa === com]; }
    /* a foto de uma visita não apaga a de outra: se a passada parar na porta, o resultado de antes continua com as fotos dele */
    { v = await t('comecar', 'leva'); const com = `http://www.loja2.exemplo.test:${new URL(s.url).port}`, a = await t('visitar', v.vez, `${com}/clientes`), b = await t('visitar', v.vez, `${com}/clientes`); await t('parar', v.vez); const tem = async (k) => !!(await t('foto', 'leva', k, 'mini')); o.duasFotos = [a.foto !== b.foto, await tem(a.foto), await tem(b.foto)]; await t('resultado-guardar', 'leva', '{"ok":3}', [b.foto]); o.duasFotos.push(await tem(a.foto), await tem(b.foto)); 
      /* trocar de endereço, até só a porta, é outro sistema: o resultado e as fotos do outro não voltam quando o app abre de novo */
      await t('guardar', { id: 'leva', nome: 'Leva', url: 'http://loja2.exemplo.test:9/', ambiente: 'teste' }); t = abre(); const x = (await t('estado')).sistemas.find((y) => y.id === 'leva'); o.trocou = [await t('resultado', 'leva'), await tem(b.foto), x.visto, x.casa, arquivos().filter((y) => /leva/.test(y))]; }
    /* um sistema de teste que mora numa pasta do endereço de verdade: a visita não sai da pasta */
    { const casa2 = `http://app.exemplo.com:${new URL(s.url).port}`; await t('guardar', { id: 'pasta', nome: 'Pasta', url: `${casa2}/homolog/`, ambiente: 'teste' }); v = await t('comecar', 'pasta'); o.pasta = [(await t('visitar', v.vez, `${casa2}/homolog/clientes`)).status, await tenta(() => t('visitar', v.vez, `${casa2}/producao/clientes`)), await tenta(() => t('visitar', v.vez, `${casa2}/clientes`))]; await t('parar', v.vez); }
    /* a entrada em dois passos: só a tela de dentro, com o menu dela, diz que a pessoa passou */
    { const e2 = await t('guardar', { id: 'passos', nome: 'Passos', url: s.url }).then(() => t('entrada', 'passos')); await session.fromPartition(e2.particao).cookies.set({ url: s.url, name: 'sessao', value: '1' }); const pg2 = await pagina(e2.particao, `${s.url}/entrar`), ve = async (p) => { await pg2.wc.loadURL(s.url + p); const r = await t('entrada-olhar', 'passos', pg2.id); return [r.pede, r.dentro]; };
      await pg2.parou(); o.passos = {}; for (const p of ['/entrar', '/passo/codigo', '/passo/caixinhas', '/passo/empresa', '/passo/celular', '/passo/token', '/passo/otc', '/', '/clientes']) o.passos[p] = await ve(p); await pg2.wc.loadURL(`${s.urlFora}/x`); o.passos.fora = await t('entrada-olhar', 'passos', pg2.id).then((r) => [r.pede, r.dentro]); pg2.wc.close(); await t('apagar', 'passos'); await t('apagar', 'pasta'); await t('apagar', 'leva'); }
    /* o projeto deste computador usa a sessão das páginas do projeto; trocar de endereço esquece a entrada */
    await t('guardar', { id: 'casa', url: s.url, root: '/projeto' }); o.casa = (await t('entrada', 'casa')).particao; o.casaDeFora = (await t('guardar', { id: 'fingida', url: 'https://app.exemplo.test', root: '/projeto' }), (await t('entrada', 'fingida')).particao);
    /* só na memória, apagar um, apagar tudo */
    await t('config', { guardar: 'memoria', fotos: true }); o.memoria = [arquivos(), await t('resultado', 'loja')]; await t('apagar', 'loja'); o.apagou = [(await t('estado')).sistemas.map((x) => x.id), await tenta(() => t('resultado', 'loja'))]; await t('esvaziar'); o.esvaziou = [arquivos(), (await t('estado')).sistemas];
    /* a pessoa muda de ideia no meio da caça: a gravação que já estava a caminho não põe a entrada de volta, nem no disco nem na memória */
    {
      const sis = { id: 'meio', nome: 'Meio', url: s.url, ambiente: 'teste', lembrar: true }, ses = session.fromPartition('trama-debug-meio'), le = ses.cookies.get.bind(ses.cookies), dele = () => arquivos().filter((x) => /meio/.test(x)).map((x) => x.replace(/[0-9a-f]{24}/, '*'));
      // um computador lento: ler a entrada demora, o navegador esquecer demora, e gravar a primeira foto demora
      const limpa = ses.clearStorageData.bind(ses), fsp = fs.promises, grava = fsp.writeFile.bind(fsp); let naGravacao = null, lentos = [0, 0, 0];
      ses.cookies.get = async (q) => { const l = await le(q); lentos[0]++; await dorme(300); return l; }; ses.clearStorageData = async (...x) => { lentos[1]++; await dorme(150); return limpa(...x); };
      fsp.writeFile = async (onde, ...x) => { if (naGravacao && /f-meio/.test(String(onde))) { const f = naGravacao; naGravacao = null; lentos[2]++; f(); await dorme(500); } return grava(onde, ...x); };
      const decisoes = { tirar: () => t('apagar', 'meio'), sair: () => t('sair', 'meio'), esquecer: () => t('guardar', { ...sis, lembrar: false }), tudo: () => t('esvaziar') };
      o.meio = {}; for (const [nome, decide] of Object.entries(decisoes)) for (const espera of [0, 120, 'foto']) {
        await t('guardar', sis); await ses.cookies.set({ url: s.url, name: 'sessao', value: '1' }); const pm = await pagina('trama-debug-meio', `${s.url}/`); await pm.faz(`sessionStorage.setItem('ficha', 'ok'); 1`); await t('entrou', 'meio', pm.id); pm.wc.close();
        v = await t('comecar', 'meio'); const a = await t('visitar', v.vez, `${s.url}/aba`, { primeira: true }); await t('resultado-guardar', 'meio', '{"ok":1}', [a.foto]); const antes = [a.olhar.senha, dele()];
        // a tela faz assim: para a caça, guarda o que já achou sem esperar, e pede o que a pessoa decidiu
        const decidiu = new Promise((ok) => { const agora = () => { void t('parar', v.vez); const g = t('resultado-guardar', 'meio', '{"ok":2}', [a.foto]).catch(() => null); setTimeout(() => ok(Promise.all([g, decide()])), espera === 120 ? 120 : 0); }; if (espera === 'foto') naGravacao = agora; else naFoto = agora; });
        await t('visitar', v.vez, `${s.url}/aba`).catch(() => null); await decidiu; await dorme(900); const ficou = dele();
        if (nome === 'tirar' || nome === 'tudo') { o.meio[`${nome} ${espera}`] = [antes, ficou]; continue; }
        v = await t('comecar', 'meio'); const b = await t('visitar', v.vez, `${s.url}/aba`, { primeira: true, foto: false }); await t('parar', v.vez); o.meio[`${nome} ${espera}`] = [antes, ficou, b.olhar.senha];
        await t('apagar', 'meio');
      }
      ses.cookies.get = le; ses.clearStorageData = limpa; fsp.writeFile = grava; await t('esvaziar'); o.meio.lentos = lentos.map((x) => x > 0);
    }
    /* o que a tela promete sobre o disco, num projeto deste computador: a entrada, o que a aba guarda, a página e a resposta da API */
    {
      const h = require('node:http').createServer((q, r) => { const api = q.url.startsWith('/api/'); r.writeHead(200, { 'content-type': api ? 'application/json' : 'text/html; charset=utf-8', 'cache-control': 'private, max-age=600', ...(api || q.url === '/vazia' ? {} : { 'set-cookie': 'sessao=MARCA-ENTRADA-4410; Path=/; Max-Age=86400; HttpOnly' }) }); r.end(api ? '[{"id":1,"nome":"MARCA-RESPOSTA-9182"}]' : q.url === '/vazia' ? '<title>Vazia</title>' : '<title>Painel</title><h1>Painel</h1><p>MARCA-PAGINA-7731, com texto que basta.</p><script>localStorage.setItem("ficha", "MARCA-ABA-5521"); fetch("/api/clientes").then((x) => x.json()).then((x) => { document.title = x.length; })</script>'); });
      await new Promise((ok) => h.listen(0, '127.0.0.1', ok)); fecham.push({ fecha: () => h.close() }); const porta = h.address().port, url = `http://127.0.0.1:${porta}/`, outra = `http://localhost:${porta}/`, casa3 = session.fromPartition('persist:trama-local'), sis = { id: 'disco', nome: 'Projeto', url, root: '/projeto' };
      const abreUma = async () => { const particao = (await t('entrada', 'disco')).particao; v = await t('comecar', 'disco'); const { status } = await t('visitar', v.vez, url, { primeira: true, foto: false }); await t('parar', v.vez); return [particao, status]; }, dele = async () => (await casa3.cookies.get({ url })).map((c) => c.name);
      const noDisco = async () => { await casa3.cookies.flushStore(); casa3.flushStorageData(); await dorme(1500); const l = marcasNoDisco([DATA, app.getPath('userData')]); d.presos = l.presos; return l.marcas; };
      const d = o.disco = {}; await t('config', { guardar: 'memoria', fotos: true }); await t('guardar', sis); d.memoria = [await abreUma(), await dele(), await noDisco()];
      // a pessoa troca para "cifrado": o projeto passa a usar a entrada do Editor de telas, e a de outro projeto está lá também
      await t('config', { guardar: 'cifrado', fotos: true }); await casa3.cookies.set({ url: outra, name: 'outro', value: 'MARCA-OUTRO-1199', expirationDate: Date.now() / 1000 + 86400 }); d.cifrado = [await abreUma(), await dele(), await noDisco()];
      await t('apagar', 'disco'); d.tirou = await dele(); await t('guardar', sis); await t('sair', 'disco'); d.saiu = [await dele(), (await casa3.cookies.get({ url: outra })).map((c) => c.name)];
      await abreUma(); d.voltou = await dele(); await t('esvaziar'); const sobrou = await noDisco(), pg3 = await pagina('persist:trama-local', `${url}vazia`); d.esvaziou = [(await casa3.cookies.get({ url })).length, sobrou.filter((x) => x !== 'ABA'), await pg3.faz(`localStorage.getItem('ficha')`), (await t('estado')).sistemas]; pg3.wc.close();
    }
    o.gravou = [...s.chegou, ...p.chegou].filter((x) => /^(PUT|PATCH|DELETE)/.test(x) || /logout/.test(x)); o.janelas = BrowserWindow.getAllWindows().length;
  } catch (e) { o.quebrou = String(e?.stack ?? e); }
  fs.writeFileSync(SAIDA, JSON.stringify(o)); for (const s of fecham) s.fecha(); app.exit(0);
});
app.on('window-all-closed', () => undefined);
