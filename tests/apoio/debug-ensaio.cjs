// Roda dentro do Electron (tests/debug-janela-0.44.mjs): a janela do Debug de verdade contra o sistema de mentira
// (tests/apoio/site-debug.cjs). Escreve num arquivo a prova de cada tela e tudo o que o sistema recebeu.
const { app, BrowserWindow, nativeImage, session } = require('electron');
const fs = require('node:fs'), path = require('node:path');
const { sobe } = require('./site-debug.cjs'), { janelaDe } = require('../../electron/debug-janela.cjs');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const SAIDA = arg('saida'), FOTOS = arg('fotos');

const VISITAS = ['/', '/clientes', '/clientes/1', '/pedidos', '/relatorios', '/produtos', '/lenta', '/cortado', '/sobreposto', '/larga', '/perfil', '/config', '/sem-nome', '/dificil', '/nao-existe', '/vazia', '/carregando', '/promessa', '/letra', '/letra-falta', '/sem-permissao', '/trocado', '/grava', '/cors', '/janelas', '/baixar', '/para-fora', '/foge', '/sai-no-fundo', '/foge-por-dentro', '/trava', '/depois-da-trava'];

app.whenReady().then(async () => {
  const o = { casos: {}, viu: [] }; let s;
  try {
    app.on('browser-window-created', (_e, w) => { w.on('show', () => o.viu.push('show')); w.on('focus', () => o.viu.push('focus')); });
    s = await sobe(); o.url = s.url; o.urlFora = s.urlFora;
    const ses = session.fromPartition('debug-ensaio'); await ses.cookies.set({ url: s.url, name: 'sessao', value: '1' });
    const j = janelaDe({ BrowserWindow, ses, origem: s.url, regras: () => ({}) });
    const visita = async (janela, p, opts) => {
      const antes = s.chegou.length, t0 = Date.now(); let r; try { r = await janela.visitar(s.url + p, opts); } catch (e) { return { negou: String(e?.message ?? e) }; }
      if (r.mini) { if (FOTOS) { fs.writeFileSync(path.join(FOTOS, `${p.replace(/\W+/g, '_')}.jpg`), r.inteira); fs.writeFileSync(path.join(FOTOS, `${p.replace(/\W+/g, '_')}-mini.jpg`), r.mini); } const m = nativeImage.createFromBuffer(r.mini).getSize(), i = nativeImage.createFromBuffer(r.inteira).getSize(); r.mini = [m.width, m.height, r.mini.length]; r.inteira = [i.width, i.height, r.inteira.length]; }
      return { ...r, levou: Date.now() - t0, chegou: s.chegou.slice(antes) };
    };
    for (const p of VISITAS) { console.log(p); o.casos[p] = await visita(j, p, { primeira: p === '/' }); }
    o.depois = (await ses.cookies.get({ url: s.url })).map((c) => c.name);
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
    o.fora = s.fora; o.tudo = s.chegou;
  } catch (e) { o.quebrou = String(e?.stack ?? e); }
  fs.writeFileSync(SAIDA, JSON.stringify(o)); s?.fecha(); app.exit(0);
});
app.on('window-all-closed', () => undefined);
