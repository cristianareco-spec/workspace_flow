// Dirige o app por dentro, sem depurador nenhum: abre oito tarefas, manda sair e anota cada passo com a hora. Sai de cena
// antes de a saída começar. Usado por tests/saida-app-0.45.mjs, com "electron -r".
const { app, BrowserWindow } = require('electron'), fs = require('node:fs');
const { SAIDA_ARQ: ARQ, SAIDA_ROOT: ROOT, SAIDA_ESPERA: ESPERA = '0', SAIDA_TAREFAS: N = '8' } = process.env, t0 = Date.now(), dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });
const nota = (t) => { try { fs.appendFileSync(ARQ, `${Date.now() - t0} ${t}\n`); } catch { /* sem rastro */ } };
// as perguntas do trama: responde que sim, como a pessoa responderia
app.on('web-contents-created', (_e, wc) => wc.on('did-finish-load', async () => {
  if (!/\/pergunta\/janela\.html/.test(wc.getURL())) return; await dorme(700);
  for (let i = 0; i < 20 && !wc.isDestroyed(); i++) { await wc.executeJavaScript("document.querySelector('.sim').click()").catch(() => {}); await dorme(150); }
}));
app.whenReady().then(async () => {
  let w; while (!(w = BrowserWindow.getAllWindows()[0])) await dorme(30);
  while (!(await w.webContents.executeJavaScript('!!window.trama?.frota').catch(() => false))) await dorme(50);
  const r = await w.webContents.executeJavaScript(`(async () => { const { frota } = window.trama; for (let i = 0; i < ${Number(N)}; i++) await frota.criar({ root: ${JSON.stringify(ROOT)}, agente: i % 2 ? 'codex' : 'claude', pedido: 'Tarefa ' + i + '\\nesperar 60000' }); return (await frota.lista()).map((t) => (t.viva ? 'aberto' : t.atividade)).join(); })()`).catch((e) => `erro: ${e.message}`);
  nota(`tarefas: ${r}`); await dorme(Number(ESPERA)); for (const ev of ['will-quit', 'quit']) app.on(ev, () => nota(ev)); process.on('exit', () => nota('exit'));
  nota(`processo ${process.pid}`); nota('mandou sair'); app.quit();
}).catch((e) => nota(`erro: ${e.message}`));
