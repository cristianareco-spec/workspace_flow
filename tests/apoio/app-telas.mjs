// Editor de telas (0.42) no app de verdade: abre o trama, traz um projeto para a Frota e chega à janela Telas.
// O navegador de dentro recebe o mouse e o teclado pela janela do app, como quando a pessoa usa.
import { abrirFrota } from './app-frota.mjs';
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export async function abrirTelas(projeto, { w = 1280, h = 800, escuro = false, fotos = '' } = {}) {
  const t = await abrirFrota(''), { app, page: p } = t; p.setDefaultTimeout(15_000);
  await app.evaluate(({ BrowserWindow, dialog }, [d, x, y]) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [d] }); BrowserWindow.getAllWindows()[0].setContentSize(x, y); }, [projeto, w, h]);
  if (escuro) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.evaluate(() => { location.hash = '#/frota'; }); await p.getByRole('tab', { name: 'Workspace' }).click();
  await p.getByRole('button', { name: 'Trazer um projeto' }).click(); const trazer = p.locator('.pr'); await trazer.locator('.pr-jeitos [data-jeito="pasta"]').click(); await trazer.locator('[data-escolhido]').waitFor(); await trazer.getByRole('button', { name: 'Abrir na Frota' }).click(); await p.locator('.dt-linhas b').waitFor();
  /** Roda código na página do projeto. */
  const dentro = (codigo) => app.evaluate(({ webContents }, c) => webContents.getAllWebContents().find((x) => x.getType() === 'webview')?.executeJavaScript(c), codigo);
  const css = (sel, prop, i = 0) => dentro(`getComputedStyle(document.querySelectorAll(${JSON.stringify(sel)})[${i}])[${JSON.stringify(prop)}]`), texto = (sel, i = 0) => dentro(`document.querySelectorAll(${JSON.stringify(sel)})[${i}]?.textContent ?? null`);
  const caixa = (sel, i = 0) => dentro(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${i}]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  /** Onde um elemento da página cai na janela do app: ela é reduzida para caber. */
  const ponto = async (sel, i = 0, fx = .5, fy = .5) => { const c = await caixa(sel, i), b = await p.locator('.tl-web').boundingBox(), k = b.width / await p.locator('.tl-web').evaluate((e) => e.offsetWidth); return { x: b.x + (c.x + c.w * fx) * k, y: b.y + (c.y + c.h * fy) * k, k }; };
  const bt = (nome) => p.locator('.jn').getByRole('button', { name: nome }), ate = async (f, ms = 15_000) => { const fim = Date.now() + ms; for (;;) { const v = await Promise.resolve().then(f).catch(() => false); if (v || Date.now() > fim) return v; await espera(80); } };
  const calma = async () => { await ate(async () => !(await p.locator('.tc .carregando, .tp-achando').count())); await espera(650); };
  /** Clica num elemento da página. O painel aberto pode estar em cima dele: sai da frente antes. */
  const clica = async (sel, i = 0, fx = .5, fy = .5) => { if (await p.locator('.tp').count()) { await bt('Fechar os ajustes').click(); await espera(250); } const q = await ponto(sel, i, fx, fy); await p.mouse.move(q.x, q.y); await p.mouse.click(q.x, q.y); await calma(); };
  const puxa = async (sel, fx, fy, dx, dy, i = 0) => { const q = await ponto(sel, i, fx, fy); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + dx * q.k / 2, q.y + dy * q.k / 2, { steps: 4 }); await p.mouse.move(q.x + dx * q.k, q.y + dy * q.k, { steps: 4 }); await espera(80); await p.mouse.up(); await calma(); };
  /** Teclas na página do projeto, que é quem está com o foco depois de um clique nela. Ex.: ['Right'], ['Z', 'control']. */
  const teclas = async (...l) => { await app.evaluate(async ({ webContents }, lista) => { const w = webContents.getAllWebContents().find((x) => x.getType() === 'webview'); for (const [keyCode, ...modifiers] of lista) { w.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); if (keyCode.length === 1 && !modifiers.length) w.sendInputEvent({ type: 'char', keyCode }); w.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await new Promise((r) => { setTimeout(r, 25); }); } }, l); await espera(120); };
  const pronta = async (ms = 60_000) => { await p.locator('.tl-web').waitFor({ timeout: ms }); await p.locator('.tl-espera').waitFor({ state: 'detached', timeout: ms }); await espera(900); };
  const faixa = async (ms = 20_000) => { await p.locator('.tl-faixa').waitFor({ timeout: ms }); return (await p.locator('.tl-faixa span').first().innerText()).trim(); };
  return {
    ...t, p, dentro, css, texto, caixa, ponto, clica, puxa, teclas, digita: (x) => teclas(...[...x].map((c) => [c])), pronta, faixa, bt, ate, calma,
    abrir: () => p.locator('.dt-num').getByRole('button', { name: 'Telas' }).click(), rodar: () => p.locator('.tl').getByRole('button', { name: 'Rodar o projeto' }).click(),
    conta: async () => (await p.locator('.tl-conta').count() ? Number.parseInt(await p.locator('.tl-conta').innerText(), 10) : 0), janelas: () => p.locator('.jn-barra b').allInnerTexts(),
    /** O código que entra ou que sai, como a pessoa lê: uma linha comprida continua embaixo, e aqui volta a ser uma só. */
    linhas: (k) => p.locator(`.tc-l.${k} code`).allTextContents().then((l) => l.map((x) => x.trim()).join(' ')), vale: () => p.locator('.tc-vale.on').innerText().then((x) => x.trim()),
    foto: async (n) => { if (fotos) await p.screenshot({ path: `${fotos}/${n}.png` }); },
  };
}
