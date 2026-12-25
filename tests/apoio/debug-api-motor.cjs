// Roda dentro do Electron (tests/debug-api-motor-0.44.mjs): o Debug de verdade conferindo uma API de mentira (tests/apoio/api-debug.cjs).
const electron = require('electron'); const { app, BrowserWindow, webContents } = electron;
const fs = require('node:fs'), path = require('node:path');
const { sobe } = require('./api-debug.cjs'), D = require('../../electron/debug.cjs');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const SAIDA = arg('saida'), DATA = arg('dados'), dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });
const chaveiro = { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'gnome_libsecret', encryptString: (s) => Buffer.from(`k${Buffer.from(s).toString('base64')}`), decryptString: (b) => Buffer.from(b.toString().slice(1), 'base64').toString() };
const disco = () => { const d = path.join(DATA, 'debug'); return fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.join(x.parentPath ?? x.path, x.name)) : []; };

app.commandLine.appendSwitch('host-resolver-rules', 'MAP *.exemplo.test 127.0.0.1');
app.whenReady().then(async () => {
  const o = {}; let s;
  try {
    const casa = new BrowserWindow({ show: false, width: 900, height: 700, webPreferences: { webviewTag: true } }); await casa.loadURL('data:text/html,<body></body>');
    const abre = () => { const h = {}; D.setup({ getMain: () => casa, DATA, electron: { ...electron, safeStorage: chaveiro, ipcMain: { handle: (n, f) => { h[n] = f; } } } }); return async (n, ...a) => structuredClone(await h[`debug:${n}`]({ sender: casa.webContents }, ...a)); };
    const tenta = async (f) => { try { return await f(); } catch (e) { return `NÃO: ${e.message}`; } };
    let t = abre(); s = await sobe(); o.casa = s.casa; o.fora = s.fora; const curto = (x) => x?.replaceAll(s.casa, '').replaceAll(s.fora, 'FORA');
    const leu = (r) => ({ ...(r.url ? { url: curto(r.url) } : {}), ...(r.texto ? { titulo: JSON.parse(r.texto).info.title } : {}), ...(r.status ? { status: r.status } : {}), ...(r.outra ? { outra: true } : {}), ...(r.olhei ? { olhei: r.olhei } : {}), ...(r.erro ? { erro: r.erro } : {}) });
    const ligada = (mais = {}) => ({ id: 'loja', nome: 'Loja', url: `${s.casa}/`, api: { base: `${s.casa}/api`, entrada: 'telas', ...mais } });
    await t('guardar', ligada());

    /* ---------- achar a descrição ---------- */
    o.antes = leu(await t('api-ler', 'loja')); o.trancada = leu(await t('api-ler', 'loja', `${s.casa}/docs`));
    // a pessoa entra
    const e = await t('entrada', 'loja'), id = await casa.webContents.executeJavaScript(`new Promise((ok) => { const w = document.createElement('webview'); w.setAttribute('partition', ${JSON.stringify(e.particao)}); w.style.cssText = 'display:flex;width:800px;height:600px'; w.src = ${JSON.stringify(`${s.casa}/entrar`)}; w.addEventListener('dom-ready', () => ok(w.getWebContentsId()), { once: true }); document.body.append(w); })`), wc = webContents.fromId(id);
    await wc.executeJavaScript(`document.querySelector('form').requestSubmit(); 1`); for (let i = 0; i < 80 && wc.getURL() !== `${s.casa}/`; i++) await dorme(60); await dorme(300); await t('entrou', 'loja', id); wc.close();
    o.achou = leu(await t('api-ler', 'loja'));
    for (const p of ['docs', 'express', 'spring', 'scalar', 'redoc-page', 'nada', 'guardada/openapi.json', 'exportada/export/openapi.json']) o[`ler ${p}`] = leu(await t('api-ler', 'loja', `${s.casa}/${p}`));
    o.enderecoRuim = [await tenta(() => t('api-ler', 'loja', 'file:///etc/passwd')), await tenta(() => t('api-ler', 'loja', 'http://ana:123@x.test/docs'))];
    // a procura lê páginas do sistema: o que elas apontam e age não é pedido, nem quando a pessoa cola o endereço
    o.lerAge = [await tenta(() => t('api-ler', 'loja', `${s.casa}/clientes/3/excluir`)), await tenta(() => t('api-ler', 'loja', `${s.casa}/logout`)), await tenta(() => t('api-ler', 'loja', `${s.casa}/pedidos/aprovar?id=9`))];
    // fechou a folha, ou começou outra leitura: a de antes para
    s.medida.lento = 60; { const q = t('api-ler', 'loja'); await dorme(90); await t('api-parar', 'loja'); const n = s.chegou.length; await q; await dorme(250); o.parouDeLer = s.chegou.length - n <= 3; } s.medida.lento = 0;

    /* ---------- chamar, com a entrada das telas ---------- */
    let v = await t('comecar', 'loja'); o.comeco = v.api; const chama = (u, mais = {}) => tenta(() => t('api-chamar', v.vez, { url: `${s.casa}/api/${u}`, ...mais }));
    const forma = { t: 'objeto', r: ['total', 'itens', 'pagina'], c: { total: { t: 'texto' }, itens: { t: 'lista', i: { t: 'objeto', r: ['id', 'cpf'], c: { id: { t: 'numero' }, criado_em: { t: 'numero' } } } } } }, limpo = (r) => { if (typeof r === 'string') return r; const { ms, tamanho: _t, ...x } = r; o.ms ??= typeof ms; if (x.foi) x.foi = curto(x.foi); return x; };
    o.lista = limpo(await chama('clientes', { forma })); o.uma = limpo(await chama('clientes/41', { forma: { t: 'objeto', c: { telefone: { t: 'texto' }, endereco: { t: 'objeto' } } }, fechada: true }));
    for (const p of ['pagina', 'cai', 'negado', 'nao-tem', 'para-entrar', 'para-sair', 'para-fora', 'para-certa', 'enorme', 'ao-vivo', 'corta']) o[p] = limpo(await chama(p, { fechada: true }));
    o.paginaMesmo = limpo(await chama('pagina', { pagina: true })); o.portas = {}; for (const p of ['aberta', 'aberta-vazia', 'aberta-hora', 'esconde', 'clientes']) o.portas[p] = (await chama(p, { fechada: true })).aberta ?? 'não tentou'; o.naoDisse = !!(await chama('aberta')).aberta;
    { const so = ({ ms: _m, tamanho: _t, status: _s, aberta: _a, ...x }) => x, f = { t: 'lista', i: { t: 'objeto', r: ['id'], c: { id: { t: 'numero' } } } }, g = { t: 'objeto', c: { total: { t: 'numero' }, itens: f } }; o.abre = {}; for (const [p, forma] of [['cortada', g], ['aviso', f], ['tipo-errado', f], ['protegida', f], ['planilha', f], ['linhas', f], ['nula', g], ['vazia', f], ['meia', g], ['clientes', g], ['clientes', undefined], ['enorme', g]]) o.abre[forma ? p : `${p} sem descrição`] = so(await chama(p, { forma })); o.qual = {}; for (const p of ['produtos', 'vendas', 'compras', 'trocas', 'avulsas', 'acessos']) o.qual[p] = so(await chama(p)); }
    o.naoPode = [await chama('../logout'), await chama('clientes/exportar'), await tenta(() => t('api-chamar', v.vez, { url: `${s.fora}/v1/pedidos` })), await tenta(() => t('api-chamar', v.vez, { url: `${s.casa}/entrar` })), await tenta(() => t('api-chamar', 'outra', { url: `${s.casa}/api/clientes` }))];
    o.juntas = (await Promise.all([chama('clientes'), chama('clientes'), chama('clientes')])).map((x) => (typeof x === 'string' ? x : x.status));
    const presa = chama('muda'); await dorme(200); await t('parar', v.vez); o.parou = await chama('clientes'); void presa;

    /* ---------- a API noutro endereço, com a ficha que só a tela tem ---------- */
    await t('guardar', ligada({ base: `${s.fora}/v1` })); v = await t('comecar', 'loja'); o.comecoFora = v.api; const pede = () => tenta(() => t('api-chamar', v.vez, { url: `${s.fora}/v1/pedidos`, fechada: true }));
    o.semFicha = (await pede()).status; const tela = await t('visitar', v.vez, `${s.casa}/`, { primeira: true, foto: false }); o.tela = { status: tela.status, foto: 'mini' in tela, pedidos: tela.pedidos.map((p) => p.status), ficha: JSON.stringify(tela).includes('ficha-1') };
    o.comFicha = limpo(await pede()); await t('parar', v.vez); v = await t('comecar', 'loja'); o.fresca = v.api; await t('parar', v.vez);
    o.cookieFora = s.chegou.some((x) => x.onde === 'fora' && x.cookie);
    // lembrar a entrada leva a ficha para o cofre; sem lembrar, nada vai
    o.fichaDisco1 = disco().map((f) => path.basename(f)).filter((n) => /entrada/.test(n)).length; await t('guardar', { ...ligada({ base: `${s.fora}/v1` }), lembrar: true }); v = await t('comecar', 'loja'); await t('visitar', v.vez, `${s.casa}/`, { primeira: true }); await t('parar', v.vez); await t('resultado-guardar', 'loja', '{}', []);
    o.fichaDisco2 = disco().map((f) => path.basename(f)).filter((n) => /entrada/.test(n)).length;

    /* ---------- a chave que a pessoa deu ---------- */
    const comChave = (mais = {}) => ({ ...ligada({ base: `${s.fora}/v1`, entrada: 'chave', cabecalho: 'X-Api-Key', ...mais }) }); o.chaveRuim = [await tenta(() => t('api-chave', 'loja', { tipo: 'chave', cabecalho: 'Host', valor: 'x' })), await tenta(() => t('api-chave', 'loja', { tipo: 'chave', cabecalho: 'X-Api-Key', valor: 'a\r\nb' }))];
    await t('guardar', comChave()); v = await t('comecar', 'loja'); o.semChave = v.api.chave; await t('parar', v.vez); o.guardou = await t('api-chave', 'loja', { tipo: 'chave', cabecalho: 'X-Api-Key', valor: 'chave-da-pessoa' });
    v = await t('comecar', 'loja'); o.comChave = [v.api.chave, limpo(await pede())]; await t('parar', v.vez); o.chaveNaLista = JSON.stringify(await t('estado')).includes('chave-da-pessoa');
    const n = s.chegou.length; await t('guardar', comChave({ base: `${s.casa}/api` })); v = await t('comecar', 'loja'); o.outraCasa = [v.api.chave, (await chama('clientes')).status, s.chegou.slice(n).some((x) => x.chave)]; await t('parar', v.vez);
    t = abre(); await t('guardar', comChave()); v = await t('comecar', 'loja'); o.chaveReaberta = [v.api.chave, (await pede()).status]; await t('parar', v.vez);
    o.legivel = disco().filter((f) => /chave-da-pessoa|ficha-1|Marta/.test(fs.readFileSync(f).toString('latin1'))).map((f) => path.basename(f)); o.chaveDisco = disco().some((f) => /chave-loja/.test(f));
    await t('api-chave', 'loja', null); v = await t('comecar', 'loja'); o.esqueceu = [v.api.chave, disco().some((f) => /chave-loja/.test(f))]; await t('parar', v.vez);

    /* ---------- a API de verdade só com a palavra, e sem bater sem entrada ---------- */
    const prod = s.casa.replace('127.0.0.1', 'app.exemplo.test'); await t('guardar', { id: 'mista', url: `${s.casa}/`, api: { base: `${prod}/api`, ambiente: 'producao', entrada: 'telas' } }); o.semPalavra = await tenta(() => t('comecar', 'mista')); v = await t('comecar', 'mista', { palavra: true }); o.prodVias = v.vias;
    const m = s.chegou.length; await tenta(() => t('api-chamar', v.vez, { url: `${prod}/api/aberta`, fechada: true })); o.prodPedidos = s.chegou.length - m; await t('parar', v.vez);
    await t('guardar', { id: 'verdade', url: `${prod}/`, ambiente: 'producao' }); o.procurarProd = await tenta(() => t('api-ler', 'verdade'));
    // um endereço de verdade é de verdade por qualquer caminho: colado, guardado da outra vez, ou de uma API marcada assim
    { const n = s.chegou.length; await t('guardar', { id: 'mista', url: `${s.casa}/`, api: { base: `${prod}/api`, ambiente: 'producao', entrada: 'telas', onde: `${prod}/docs` } });
      o.lerProd = [await tenta(() => t('api-ler', 'verdade', `${prod}/docs`)), await tenta(() => t('api-ler', 'mista', `${prod}/docs`)), await tenta(() => t('api-ler', 'mista', 'https://api.loja.com/openapi.json'))]; o.lerProdPediu = s.chegou.length - n; }
    s.medida.lento = 15; s.medida.pico = 0; o.lerProdSim = leu(await t('api-ler', 'verdade', undefined, { palavra: true })); o.picoProd = s.medida.pico; s.medida.pico = 0; await t('api-ler', 'mista'); o.picoTeste = s.medida.pico; s.medida.lento = 0;
    await t('apagar', 'loja'); o.sobrou = disco().filter((f) => /loja/.test(f)).map((f) => path.basename(f));
    o.metodos = [...new Set(s.chegou.map((x) => x.o.split(' ')[0]))]; o.saiu = s.chegou.some((x) => /logout/.test(x.o)); o.agiu = s.chegou.filter((x) => /excluir|limpar|aprovar|aba/.test(x.o)).map((x) => x.o); o.posts = s.chegou.filter((x) => x.o.startsWith('POST')).map((x) => x.o);
  } catch (e) { o.quebrou = String(e?.stack ?? e); }
  fs.writeFileSync(SAIDA, JSON.stringify(o)); s?.fecha(); app.exit(0);
});
app.on('window-all-closed', () => undefined);
