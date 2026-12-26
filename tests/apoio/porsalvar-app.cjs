// O roteiro de tests/navegador-porsalvar-app-0.45.mjs. Roda dentro do app de verdade, no processo principal dele (electron -r este arquivo).
// O Playwright não serve aqui: ele responde sozinho a pergunta "quer mesmo sair?", e a página nunca fica presa.
const { app, BrowserWindow, webContents } = require('electron'), fs = require('node:fs'), path = require('node:path');
const { SITE, SAIDA, FOTOS } = process.env, espera = (ms) => new Promise((r) => setTimeout(r, ms)), erros = []; let n = 0;
const ok = (v, o) => { n++; if (!v) erros.push(o); }, fim = (mais) => { fs.writeFileSync(SAIDA, JSON.stringify({ n, erros: mais ? [...erros, mais] : erros })); app.exit(0); };
const ate = async (f, oque, ms = 12000) => { const limite = Date.now() + ms; for (;;) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; if (Date.now() > limite) throw new Error(`demorou: ${oque}`); await espera(60); } };
process.on('unhandledRejection', (e) => erros.push(`promessa sem dono no app: ${String(e?.message ?? e).slice(0, 160)}`));
const AVISO = 'A página diz que há algo por salvar.', FAZ = { digita: 'mais uma linha' };

app.whenReady().then(async () => {
  const w = await ate(() => BrowserWindow.getAllWindows()[0], 'a janela'), js = (c) => w.webContents.executeJavaScript(c, true); await ate(() => !w.webContents.isLoading() && /^(file|http)/.test(w.webContents.getURL()), 'o app abrir', 25000);
  await js("localStorage.setItem('trama-preparo', '{\"v\":1,\"visto\":true}'); location.hash = '#/espacos/e1'; 1"); w.webContents.reload(); await espera(1200); await ate(() => js("!!document.querySelector('.react-flow__node') && !document.querySelector('.abertura')"), 'o quadro', 25000); await espera(700);
  const foto = async (nome) => { if (FOTOS) fs.writeFileSync(path.join(FOTOS, `porsalvar-${nome}.png`), (await w.webContents.capturePage()).toPNG()); };
  /** A página de dentro de uma caixa do trama. */
  const dentro = async (caixa) => { const id = await ate(() => js(`document.querySelector(${JSON.stringify(caixa)})?.getWebContentsId?.()`), `a página de ${caixa}`); return webContents.fromId(id); };
  const em = (g, caminho) => ate(() => g.getURL() === SITE + caminho && !g.isLoading(), `chegar em ${caminho}`).then(() => espera(250));
  /** O clique da pessoa dentro do site: é ele que dá à página o direito de segurar a saída. */
  const clica = async (g, sel) => { const p = await g.executeJavaScript(`(() => { const b = document.querySelector('${sel}').getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }; })()`); g.sendInputEvent({ type: 'mouseMove', ...p }); await espera(40); g.sendInputEvent({ type: 'mouseDown', ...p, button: 'left', clickCount: 1 }); g.sendInputEvent({ type: 'mouseUp', ...p, button: 'left', clickCount: 1 }); await espera(120); };
  const escreve = async (g) => { await clica(g, '#r'); await g.insertText(FAZ.digita); await ate(async () => (await g.executeJavaScript('r.value')).includes(FAZ.digita), 'o texto entrar no campo'); };
  /** A faixa de um lugar do trama: o que ela diz, o botão dela e o X. */
  const faixa = (caixa) => ({ texto: () => js(`document.querySelector(${JSON.stringify(caixa + ' .nav-faixa')})?.innerText.replace(/\\s+/g, ' ') ?? ''`), aperta: (nome) => js(`[...document.querySelectorAll(${JSON.stringify(caixa + ' .nav-faixa button')})].find((b) => b.innerText === ${JSON.stringify(nome)} || b.getAttribute('aria-label') === ${JSON.stringify(nome)}).click(); 1`) });
  /** O campo de endereço de uma barra do trama, como quem digita e dá Enter. */
  const vai = (caixa, url) => js(`(() => { const i = document.querySelector(${JSON.stringify(caixa)}); i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(url)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.form.requestSubmit(); return 1; })()`);
  try {
    /* a gaveta: cada jeito de sair de uma página */
    await js("document.querySelector('button[aria-label=\"Navegador e capturas\"]').click(); 1"); await ate(() => js("!!document.querySelector('.navd input[aria-label=\"Endereço\"]')"), 'a gaveta'); await espera(500);
    const campo = '.navd input[aria-label="Endereço"]', botao = (nome) => js(`document.querySelector('.navd button[aria-label="${nome}"]').click(); 1`), f = faixa('.navd');
    await vai(campo, SITE + '/antes'); const g = await dentro('.navd webview'); await em(g, '/antes');
    const jeitos = { 'outro endereço': [() => vai(campo, SITE + '/outra'), '/outra', true], 'Voltar': [() => botao('Voltar'), '/antes', true], 'Recarregar': [() => botao('Recarregar'), '/form', true], 'link da página': [() => clica(g, '#lk'), '/ajuda', true], 'botão da página': [() => clica(g, '#bt'), '/botao', false] };
    for (const [nome, [faz, chega, repete]] of Object.entries(jeitos)) {
      await vai(campo, SITE + '/antes'); await em(g, '/antes'); await vai(campo, SITE + '/form'); await em(g, '/form'); await escreve(g); await faz(); await ate(async () => (await f.texto()).includes(AVISO), `${nome}: a pergunta aparecer`);
      ok(g.getURL() === SITE + '/form' && (await g.executeJavaScript('r.value')).includes(FAZ.digita), `${nome}: antes da resposta a página fica, com o texto`); ok((await js(`document.querySelector('${campo}').value`)) === SITE + '/form', `${nome}: a barra mostra a página em que a pessoa está`); if (nome === 'outro endereço') await foto('gaveta');
      await espera(620); await f.aperta(repete ? 'Sair mesmo assim' : 'Liberar a saída'); if (!repete) { await espera(300); ok(g.getURL() === SITE + '/form', `${nome}: liberar não leva a lugar nenhum`); await faz(); }
      if (nome === 'Recarregar') await ate(async () => !g.isLoading() && (await g.executeJavaScript('r.value')) === '', 'a página recarregar'); else await em(g, chega); ok(!await f.texto(), `${nome}: depois de sair, a pergunta some`);
    }
    await vai(campo, SITE + '/form'); await em(g, '/form'); await escreve(g); await vai(campo, SITE + '/outra'); await ate(() => f.texto(), 'a pergunta aparecer'); await f.aperta('Fechar aviso'); await espera(400); ok(!await f.texto() && g.getURL() === SITE + '/form' && (await g.executeJavaScript('r.value')).includes(FAZ.digita), 'fechar o aviso é ficar, com o texto no lugar');
    await vai(campo, SITE + '/outra'); await ate(() => f.texto(), 'a pergunta voltar'); await js("window.__cedo = [...document.querySelectorAll('.navd .nav-faixa button')].find((b) => b.innerText === 'Sair mesmo assim').click(); 1"); await espera(400); ok(g.getURL() === SITE + '/form', 'um clique que já estava a caminho não joga o texto fora');
    await g.executeJavaScript("r.value = ''; 1"); await vai(campo, SITE + '/outra'); await em(g, '/outra'); ok(!await f.texto(), 'salvou: ela sai sem perguntar'); await botao('Fechar navegador'); await espera(400);

    /* a Tela ao vivo */
    await js("document.querySelector('.web-el .web-shot').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); 1"); const v = await dentro('.live webview'), fv = faixa('.live'); await em(v, '/form'); await espera(600); await js("[...document.querySelectorAll('.live-hd button')].find((b) => b.innerText.trim() === 'Navegar')?.click(); 1"); await espera(300); await escreve(v);
    await vai('.live input[aria-label="Endereço"]', SITE + '/outra'); await ate(async () => (await fv.texto()).includes(AVISO), 'Tela ao vivo: a pergunta aparecer'); await foto('tela-ao-vivo'); await espera(620); await fv.aperta('Sair mesmo assim'); await em(v, '/outra'); ok(true, 'Tela ao vivo: sai depois do sim');

    /* a janela do navegador */
    await js(`window.trama.browser.open(${JSON.stringify(SITE + '/form')})`); const nav = await ate(() => BrowserWindow.getAllWindows().find((y) => /browser\.html/.test(y.webContents.getURL())), 'a janela do navegador'), barra = (c) => nav.webContents.executeJavaScript(c, true), aba = await ate(() => nav.contentView.children.map((y) => y.webContents).find((y) => y?.getURL() === SITE + '/form'), 'a aba'); await em(aba, '/form'); await escreve(aba);
    const linha = () => barra("document.querySelector('#recusa.on')?.innerText.replace(/\\s+/g, ' ') ?? ''"); await barra(`window.nav.go(${JSON.stringify(SITE + '/outra')}); 1`); await ate(async () => (await linha()).includes(AVISO), 'janela do navegador: a pergunta aparecer'); ok(aba.getURL() === SITE + '/form', 'janela do navegador: a página fica'); if (FOTOS) fs.writeFileSync(path.join(FOTOS, 'porsalvar-janela.png'), (await nav.webContents.capturePage()).toPNG());
    await espera(620); await barra("document.querySelector('#recusabt').click(); 1"); await em(aba, '/outra'); await espera(200); ok(!await linha(), 'janela do navegador: depois de sair, a pergunta some');
    fim();
  } catch (e) { await foto('erro').catch(() => {}); fim(String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ')); }
});
