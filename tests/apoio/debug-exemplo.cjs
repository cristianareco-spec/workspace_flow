/**
 * Gera o exemplo do Debug (public/debug-exemplo): o motor de verdade visita a loja inventada (tests/apoio/loja-debug.cjs) e as
 * provas e as fotos ficam guardadas como ele as trouxe. A API dela é conferida do mesmo jeito: com a descrição que ela publica, e
 * por quem entrou. Nada é escrito à mão: a versão web e o guia mostram o que o app faz.
 *
 *   xvfb-run -a npx electron --no-sandbox tests/apoio/debug-exemplo.cjs
 */
const { app, BrowserWindow, net, session } = require('electron'), fs = require('node:fs'), path = require('node:path');
const loja = require('./loja-debug.cjs'), { janelaDe } = require('../../electron/debug-janela.cjs'), A = require('../../electron/debug-api.cjs');
const CASA = 'http://staging.loja.test', PORTA = 4329, SAI = path.join(__dirname, '../../public/debug-exemplo');
app.commandLine.appendSwitch('host-resolver-rules', `MAP staging.loja.test:80 127.0.0.1:${PORTA}`);
app.on('window-all-closed', () => undefined);

/** Os defeitos plantados e a tela de cada um. Depois do conserto, é ela que muda. */
const CONSERTADAS = ['/pedidos/1042', '/produtos', '/produtos/7', '/clientes', '/clientes/3', '/relatorios', '/ajustes/pagamentos', '/relatorios/vendas'];
/** A API, chamada por chamada, com o motor e com as regras do app. `vistos`: o que as telas pediram. */
async function daApi(vistos) {
  const { lerDescricao, ligar } = await import('../../src/data/debug/descricao.ts'), { andarApi } = await import('../../src/data/debug/api.ts'), ses = session.fromPartition('exemplo-api'), ninguem = session.fromPartition('exemplo-ninguem');
  await ses.cookies.set({ url: CASA, name: 'loja', value: 'dentro' });
  const confere = async (consertos) => {
    const s = await loja.sobe({ porta: PORTA, entrada: true, consertos }), veio = {}, achou = await A.achar({ casa: CASA, faz: (url) => A.pedir({ net, ses, url, max: A.MAX_DESCRICAO }) }), api = ligar(await lerDescricao(achou.texto), CASA, achou.url);
    const a = await andarApi(async (c, url) => { const r = await A.chamar({ net, ses, url, cabecalhos: {}, forma: c.forma, pagina: c.pagina, fechada: c.fechada, ninguem }); veio[new URL(url).pathname] = r; console.log(consertos.length ? 'api depois' : 'api antes', url.slice(CASA.length), r.status, JSON.stringify(r.difere ?? r.aberta ?? '')); return r; }, api, undefined, { vistos }, { vias: 2, vale: () => true }, () => undefined);
    await s.fecha(); return { onde: achou.url, texto: achou.texto, veio, fim: a.fim };
  };
  const antes = await confere([]), depois = await confere(Object.keys(loja.API_CERTA).concat('/api/cupons'));
  return { onde: antes.onde, texto: JSON.stringify(JSON.parse(antes.texto)), antes: antes.veio, depois: Object.fromEntries(Object.entries(depois.veio).filter(([c]) => c === '/api/cupons' || loja.API_CERTA[c])) };
}

app.whenReady().then(async () => {
  try {
    const visita = async (consertos, quais) => {
      const s = await loja.sobe({ porta: PORTA, consertos }), ses = session.fromPartition(`exemplo-${consertos.length}`), j = janelaDe({ BrowserWindow, ses, origem: CASA, regras: () => ({ liberados: [], estrito: false }) }), out = {};
      await j.visitar(`${CASA}/`, { primeira: true, foto: false }); // a primeira visita aquece a letra e o estilo
      for (const c of quais) { const p = await j.visitar(CASA + c, { primeira: c === '/' }); out[c] = p; console.log(consertos.length ? 'depois' : 'antes', c, p.status, p.olhar?.letras, p.inteira?.length); }
      j.fechar(); await s.fecha(); return out;
    };
    const antes = await visita([], [...loja.TELAS, '/relatorios/vendas']), depois = await visita(CONSERTADAS, CONSERTADAS), api = await daApi(Object.values(antes).flatMap((p) => p.pedidos.filter((x) => x.metodo === 'GET').map((x) => x.url)));
    fs.rmSync(SAI, { recursive: true, force: true }); fs.mkdirSync(SAI, { recursive: true });
    const nome = (c, q) => `${q}${c === '/' ? '-inicio' : c.replace(/\//g, '-')}`, guarda = (l, q) => Object.fromEntries(Object.entries(l).map(([c, p]) => {
      const { mini, inteira, guardado: _g, quando: _q, ...r } = p, k = nome(c, q); if (mini) { fs.writeFileSync(path.join(SAI, `${k}-p.jpg`), mini); fs.writeFileSync(path.join(SAI, `${k}.jpg`), inteira); r.foto = k; } return [c, r];
    }));
    fs.writeFileSync(path.join(SAI, 'provas.json'), JSON.stringify({ casa: CASA, antes: guarda(antes, 'a'), depois: guarda(depois, 'd'), api }));
    console.log('pronto', fs.readdirSync(SAI).length, 'arquivos,', Math.round(fs.readdirSync(SAI).reduce((s, f) => s + fs.statSync(path.join(SAI, f)).size, 0) / 1024), 'KB'); app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
});
