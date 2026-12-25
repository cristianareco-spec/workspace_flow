// Roda dentro do Electron (tests/debug-motor-0.44.mjs): o motor do Debug inteiro (electron/debug.cjs), com a entrada feita
// numa página de verdade dentro da janela, como no app. Só a guarda da chave é de mentira: no Linux do ensaio não há chaveiro.
const electron = require('electron'); const { app, BrowserWindow, session, webContents } = electron;
const fs = require('node:fs'), path = require('node:path');
const site = require('./site-debug.cjs'), D = require('../../electron/debug.cjs');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const SAIDA = arg('saida'), DATA = arg('dados');
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 8000) => { for (const t = Date.now(); Date.now() - t < ms;) { const v = await f(); if (v) return v; await dorme(60); } return false; };
const chaveiro = { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'gnome_libsecret', encryptString: (s) => Buffer.from(`k${Buffer.from(s).toString('base64')}`), decryptString: (b) => Buffer.from(b.toString().slice(1), 'base64').toString() };
const arquivos = () => { const d = path.join(DATA, 'debug'); return fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.relative(d, path.join(x.parentPath ?? x.path, x.name)).replace(/\\/g, '/')).sort() : []; };

app.commandLine.appendSwitch('host-resolver-rules', 'MAP *.exemplo.test 127.0.0.1');
app.whenReady().then(async () => {
  const o = {}, fecham = [];
  try {
    const casa = new BrowserWindow({ show: false, width: 900, height: 700, webPreferences: { webviewTag: true } }); await casa.loadURL('data:text/html,<body></body>');
    /** Um trama aberto: outra chamada é o trama fechado e aberto de novo, com a mesma pasta de dados. */
    const abre = () => { const h = {}; D.setup({ getMain: () => casa, DATA, electron: { ...electron, safeStorage: chaveiro, ipcMain: { handle: (n, f) => { h[n] = f; } } } }); const chama = async (n, ...a) => structuredClone(await h[`debug:${n}`]({ sender: casa.webContents }, ...a)); chama.de = (sender, n, ...a) => h[`debug:${n}`]({ sender }, ...a); return chama; };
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
    /* o projeto deste computador usa a sessão das páginas do projeto; trocar de endereço esquece a entrada */
    await t('guardar', { id: 'casa', url: s.url, root: '/projeto' }); o.casa = (await t('entrada', 'casa')).particao; o.casaDeFora = (await t('guardar', { id: 'fingida', url: 'https://app.exemplo.test', root: '/projeto' }), (await t('entrada', 'fingida')).particao);
    /* só na memória, apagar um, apagar tudo */
    await t('config', { guardar: 'memoria', fotos: true }); o.memoria = [arquivos(), await t('resultado', 'loja')]; await t('apagar', 'loja'); o.apagou = [(await t('estado')).sistemas.map((x) => x.id), await tenta(() => t('resultado', 'loja'))]; await t('esvaziar'); o.esvaziou = [arquivos(), (await t('estado')).sistemas];
    o.gravou = [...s.chegou, ...p.chegou].filter((x) => /^(PUT|PATCH|DELETE)/.test(x) || /logout/.test(x)); o.janelas = BrowserWindow.getAllWindows().length;
  } catch (e) { o.quebrou = String(e?.stack ?? e); }
  fs.writeFileSync(SAIDA, JSON.stringify(o)); for (const s of fecham) s.fecha(); app.exit(0);
});
app.on('window-all-closed', () => undefined);
