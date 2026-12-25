/**
 * Gera o exemplo do Debug (public/debug-exemplo): o motor de verdade visita a loja inventada (tests/apoio/loja-debug.cjs) e as
 * provas e as fotos ficam guardadas como ele as trouxe. Nada é escrito à mão: a versão web e o guia mostram o que o app faz.
 *
 *   xvfb-run -a npx electron --no-sandbox tests/apoio/debug-exemplo.cjs
 */
const { app, BrowserWindow, session } = require('electron'), fs = require('node:fs'), path = require('node:path');
const loja = require('./loja-debug.cjs'), { janelaDe } = require('../../electron/debug-janela.cjs');
const CASA = 'http://staging.loja.test', PORTA = 4329, SAI = path.join(__dirname, '../../public/debug-exemplo');
app.commandLine.appendSwitch('host-resolver-rules', `MAP staging.loja.test:80 127.0.0.1:${PORTA}`);
app.on('window-all-closed', () => undefined);

/** Os defeitos plantados e a tela de cada um. Depois do conserto, é ela que muda. */
const CONSERTADAS = ['/pedidos/1042', '/produtos', '/produtos/7', '/clientes', '/clientes/3', '/relatorios', '/ajustes/pagamentos', '/relatorios/vendas'];
app.whenReady().then(async () => {
  try {
    const visita = async (consertos, quais) => {
      const s = await loja.sobe({ porta: PORTA, consertos }), ses = session.fromPartition(`exemplo-${consertos.length}`), j = janelaDe({ BrowserWindow, ses, origem: CASA, regras: () => ({ liberados: [], estrito: false }) }), out = {};
      await j.visitar(`${CASA}/`, { primeira: true, foto: false }); // a primeira visita aquece a letra e o estilo
      for (const c of quais) { const p = await j.visitar(CASA + c, { primeira: c === '/' }); out[c] = p; console.log(consertos.length ? 'depois' : 'antes', c, p.status, p.olhar?.letras, p.inteira?.length); }
      j.fechar(); await s.fecha(); return out;
    };
    const antes = await visita([], [...loja.TELAS, '/relatorios/vendas']), depois = await visita(CONSERTADAS, CONSERTADAS);
    fs.rmSync(SAI, { recursive: true, force: true }); fs.mkdirSync(SAI, { recursive: true });
    const nome = (c, q) => `${q}${c === '/' ? '-inicio' : c.replace(/\//g, '-')}`, guarda = (l, q) => Object.fromEntries(Object.entries(l).map(([c, p]) => {
      const { mini, inteira, guardado: _g, quando: _q, ...r } = p, k = nome(c, q); if (mini) { fs.writeFileSync(path.join(SAI, `${k}-p.jpg`), mini); fs.writeFileSync(path.join(SAI, `${k}.jpg`), inteira); r.foto = k; } return [c, r];
    }));
    fs.writeFileSync(path.join(SAI, 'provas.json'), JSON.stringify({ casa: CASA, antes: guarda(antes, 'a'), depois: guarda(depois, 'd') }));
    console.log('pronto', fs.readdirSync(SAI).length, 'arquivos,', Math.round(fs.readdirSync(SAI).reduce((s, f) => s + fs.statSync(path.join(SAI, f)).size, 0) / 1024), 'KB'); app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
});
