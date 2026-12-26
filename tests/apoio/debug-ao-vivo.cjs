// Roda dentro do Electron (tests/debug-ao-vivo-0.45.mjs): a janela do Debug de verdade visita telas que têm uma conexão ao vivo.
// Escreve num arquivo, de cada tela, a prova da conexão e o que o trama conclui dela.
const { app, BrowserWindow, session } = require('electron'), fs = require('node:fs');
const { sobe } = require('./site-ao-vivo.cjs'), { janelaDe } = require('../../electron/debug-janela.cjs');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
// o endereço que não existe não sai deste computador, e o atalho de rede de quem roda o ensaio não entra no meio
app.commandLine.appendSwitch('host-resolver-rules', 'MAP nao-existe.invalid ~NOTFOUND'); app.commandLine.appendSwitch('no-proxy-server');

const TELAS = ['/', '/boa', '/demora', '/fecha', '/cai', '/worker', '/estrito', '/estrito-lento', '/desiste', '/troca', '/volta', '/nunca', '/desligado', '/sem-nome', '/recusa-403', '/recusa-404', '/recusa-502', '/pagina', '/corta', '/worker-desligado', '/quadro-desligado', '/estrito-desligado', '/tarde', '/estrito-tarde', '/tarde-no-fim', '/cansa', '/caiu', '/duas'];
/** Depois de muitas falhas, de uma vez ou aos poucos, as mesmas telas dizem a mesma coisa. Uma conexão que abre alivia o castigo do navegador: por isso `/boa` não fica no fim. */
const DEPOIS = ['/lembra', '/muitas', '/desligado', '/muitas', '/estrito-tarde', '/muitas', '/desiste', '/boa', '/muitas', '/poucas', '/poucas', '/poucas', '/poucas', '/poucas', '/poucas', '/lembra'];
app.whenReady().then(async () => {
  const o = {}; let s;
  try {
    const { achadosDe } = await import('../../src/data/debug/achados.ts'); s = await sobe({ morta: Number(arg('morta')) }); const ses = session.fromPartition('debug-ao-vivo');
    const passa = async (base, telas, lista = false) => {
      const j = janelaDe({ BrowserWindow, ses, origem: base }), l = lista ? [] : {};
      for (const [n, p] of telas.entries()) { console.log(base, p); const v = await j.visitar(base + p, { primeira: p === '/', foto: false }).catch((e) => ({ negou: String(e?.message ?? e) })); l[lista ? n : p] = v.negou ? v : { ms: v.ms, titulo: v.titulo, conexoes: v.arquivos.filter((a) => a.tipo === 'webSocket').map((a) => [new URL(a.url).pathname, a.erro]), achados: achadosDe(v, { ambiente: 'maquina', casa: base }).map((a) => [`${a.peso}:${a.regra}`, ...a.itens.map((i) => i.t.slice(0, 80))]) }; }
      j.fechar(); return l;
    };
    o.site = await passa(s.url, TELAS); o.abertas = [...s.abertas]; o.depois = await passa(s.url, DEPOIS, true);
    o.vite = await passa(arg('vite'), ['/', '/ordens', '/avisos']); o.viteCai = await passa(arg('vite-cai'), ['/', '/ordens', '/avisos']);
  } catch (e) { o.quebrou = String(e?.stack ?? e); } finally { fs.writeFileSync(arg('saida'), JSON.stringify(o)); s?.fecha(); app.exit(0); }
});
app.on('window-all-closed', () => undefined);
