// Responde às perguntas do trama nos testes que não são sobre elas.
/** Na tela (web e app): clica no botão que confirma, como o antigo `page.on('dialog', (d) => d.accept())`. */
export const aceitarPerguntas = (page) => page.addInitScript(() => {
  if (window.top !== window) return;
  const ver = () => { for (const d of document.querySelectorAll('dialog.pg[open]:not([data-teste])')) { d.dataset.teste = '1'; const clicar = () => { if (d.isConnected) { d.querySelector('.pg-sim')?.click(); setTimeout(clicar, 150); } }; setTimeout(clicar, 260); } }; // os primeiros 200 ms não contam
  const ligar = () => { new MutationObserver(ver).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] }); ver(); };
  if (document.documentElement) ligar(); else document.addEventListener('readystatechange', ligar, { once: true });
});
/**
 * No app: a pergunta protegida (electron/pergunta-segura.cjs) mora numa camada fora da página. A resposta vem do processo
 * principal, do mesmo jeito das outras: a pergunta entra em `__d.msgs` e o botão é o que `__d.resposta` manda (0 confirma, 1 cancela).
 * Quem quer clicar por conta própria liga `globalThis.__camadaNaMao = true` no processo principal.
 */
export const responderCamada = (app) => app.evaluate(({ app: a }) => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  a.on('web-contents-created', (_e, wc) => wc.on('did-finish-load', async () => {
    if (!/\/pergunta\/janela\.html/.test(wc.getURL()) || globalThis.__camadaNaMao) return;
    const js = (x) => (wc.isDestroyed() ? null : wc.executeJavaScript(x).catch(() => null));
    for (let i = 0; i < 100 && !(await js('document.documentElement.dataset.pronta === "1"')); i++) await espera(30);
    const o = await js(`(() => { const t = (s) => document.querySelector(s)?.textContent ?? ''; return { message: t('h1'), detail: [t('.det'), t('.cod'), t('.nota')].filter(Boolean).join('\\n'), buttons: [t('.sim'), t('.nao')].filter(Boolean), protegida: true }; })()`);
    if (!o) return;
    const d = (globalThis.__d ??= { msgs: [], resposta: 0 }); (d.msgs ??= []).push(o); const botao = d.resposta ? '.nao' : '.sim';
    await espera(560); // o primeiro meio segundo não conta
    for (let i = 0; i < 20 && !wc.isDestroyed(); i++) { await js(`document.querySelector('${botao}').click()`); await espera(150); }
  }));
});
