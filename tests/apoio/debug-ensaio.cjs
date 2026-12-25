// Roda dentro do Electron (tests/debug-janela-0.44.mjs): a janela do Debug de verdade contra o sistema de mentira
// (tests/apoio/site-debug.cjs). Escreve num arquivo a prova de cada tela e tudo o que o sistema recebeu.
const { app, BrowserWindow, nativeImage, session } = require('electron');
const fs = require('node:fs'), path = require('node:path');
const { sobe } = require('./site-debug.cjs'), { janelaDe } = require('../../electron/debug-janela.cjs');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const SAIDA = arg('saida'), FOTOS = arg('fotos'), SO = arg('so').split(',').filter(Boolean), dorme = (ms) => new Promise((r) => setTimeout(r, ms));
// o medidor de visitas de outra empresa mora em outro nome: aqui, os nomes dela chegam a este computador
app.commandLine.appendSwitch('host-resolver-rules', 'MAP *.amplitude.com 127.0.0.1, MAP *.hotjar.com 127.0.0.1');

const VISITAS = ['/', '/clientes', '/clientes/1', '/pedidos', '/relatorios', '/produtos', '/lenta', '/cortado', '/sobreposto', '/larga', '/perfil', '/config', '/sem-nome', '/dificil', '/nao-existe', '/vazia', '/carregando', '/promessa', '/letra', '/letra-falta', '/sem-permissao', '/trocado', '/grava', '/cors', '/janelas', '/baixar', '/para-fora', '/foge', '/sai-no-fundo', '/foge-por-dentro', '/trava', '/depois-da-trava',
  '/barulho', '/parada', '/programa-grande', '/vencida', '/volta-uma-vez', '/volta-sempre', '/sob-demanda', '/monta-depois', '/chat-mudo', '/ao-vivo', '/sem-resposta', '/componente', '/quadros', '/moldura', '/recibo', '/selo', '/metas', '/situacoes', '/dificil-2', '/medida', '/clientes/2'].filter((p) => !SO.length || SO.includes(p));

app.whenReady().then(async () => {
  const o = { casos: {}, viu: [] }; let s, ult = Date.now(), preso = 0;
  // quanto tempo o app inteiro ficou sem responder: a página que se visita não pode segurar o trama
  setInterval(() => { const a = Date.now(); preso = Math.max(preso, a - ult); ult = a; }, 40);
  try {
    app.on('browser-window-created', (_e, w) => { w.on('show', () => o.viu.push('show')); w.on('focus', () => o.viu.push('focus')); });
    s = await sobe(); o.url = s.url; o.urlFora = s.urlFora;
    const ses = session.fromPartition('debug-ensaio'); await ses.cookies.set({ url: s.url, name: 'sessao', value: '1' });
    const j = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({}) });
    const visita = async (janela, p, opts) => {
      const antes = s.chegou.length, t0 = Date.now(); preso = 0; let r; try { r = await janela.visitar(s.url + p, opts); } catch (e) { return { negou: String(e?.message ?? e) }; }
      if (r.mini) { if (FOTOS) { fs.writeFileSync(path.join(FOTOS, `${p.replace(/\W+/g, '_')}.jpg`), r.inteira); fs.writeFileSync(path.join(FOTOS, `${p.replace(/\W+/g, '_')}-mini.jpg`), r.mini); } const m = nativeImage.createFromBuffer(r.mini).getSize(), i = nativeImage.createFromBuffer(r.inteira).getSize(); r.mini = [m.width, m.height, r.mini.length]; r.inteira = [i.width, i.height, r.inteira.length]; }
      return { ...r, levou: Date.now() - t0, preso, chegou: s.chegou.slice(antes) };
    };
    for (const p of VISITAS) { console.log(p); o.casos[p] = await visita(j, p, { primeira: p === '/' }); }
    o.grande = { ...s.grande }; o.depois = (await ses.cookies.get({ url: s.url })).map((c) => c.name); if (SO.length) return;
    for (const p of ['/logout', '/clientes/excluir', '/tudo.zip']) o.casos[p] = await visita(j, p);
    o.casos.fora = await (async () => { try { await j.visitar(`${s.urlFora}/x`); return 'abriu'; } catch (e) { return e.message; } })();
    // duas janelas na mesma sessão, ao mesmo tempo: a prova de uma não pode cair na outra
    const k = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({}) });
    const [a, b] = await Promise.all([visita(j, '/relatorios'), visita(k, '/pedidos')]); o.juntas = [a, b]; k.fechar();
    // o que a pessoa liberou passa; em produção nem o POST de consulta passa
    const l = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({ liberados: ['POST /api/visitas/salvar'] }) }); o.liberado = await visita(l, '/grava'); l.fechar();
    const e = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({ estrito: true }) }); o.estrito = await visita(e, '/grava'); e.fechar();
    // sem janela do Debug aberta, a sessão volta a ser só da pessoa: o sistema grava normalmente
    j.fechar(); const w = new BrowserWindow({ show: false, webPreferences: { session: ses } }); const n = s.chegou.length; await w.loadURL(`${s.url}/grava`); await new Promise((r) => setTimeout(r, 900)); o.semDebug = s.chegou.slice(n);
    // e com ela aberta, a janela da pessoa (mesma sessão) também continua livre
    const m = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({}) }); await visita(m, '/'); const n2 = s.chegou.length; await w.loadURL(`${s.url}/grava`); await new Promise((r) => setTimeout(r, 900)); o.comDebug = s.chegou.slice(n2); m.fechar(); w.destroy();
    // parar no meio: a página que grava sem parar não aproveita a janela fechando
    o.paradas = []; for (let n = 0; n < 12; n++) { const x = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({}) }), antes = s.chegou.length, v = x.visitar(`${s.url}/rascunho?v=${n}`, { foto: false }).catch((err) => err.message); await dorme(420 + (n * 61) % 400); x.fechar(); await v; await dorme(150); o.paradas.push(s.chegou.slice(antes).filter((y) => y.startsWith('POST')).length); }
    // o programa de fundo com fila: nem durante a visita, nem depois dela. O que a própria página pede continua na prova
    { const x = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({}) }); o.fila = [await visita(x, '/fila', { foto: false }), await visita(x, '/fila', { foto: false })]; const n3 = s.chegou.length; x.fechar(); await dorme(4500); o.filaDepois = s.chegou.slice(n3); }
    // o projeto que imita a própria API no navegador precisa do programa de fundo dele: sem ele, toda chamada falharia
    { const im = await sobe({ imita: true }), si = session.fromPartition('debug-ensaio-imita'); await si.cookies.set({ url: im.url, name: 'sessao', value: '1' }); const x = janelaDe({ BrowserWindow, ses: si, origem: im.url, regras: () => ({}) }), r = await x.visitar(`${im.url}/imitada`, { foto: false }).catch((err) => ({ negou: err.message })); x.fechar(); im.fecha(); o.imitada = r; }
    o.fora = s.fora; o.tudo = s.chegou;
  } catch (e) { o.quebrou = String(e?.stack ?? e); } finally { fs.writeFileSync(SAIDA, JSON.stringify(o)); s?.fecha(); app.exit(0); }
});
app.on('window-all-closed', () => undefined);
