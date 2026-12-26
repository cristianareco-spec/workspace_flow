// 0.44.1 · A pergunta que só a pessoa responde, no visual do trama (electron/pergunta-segura.cjs), no app de verdade.
// Licença para a IA, para uma pasta ou para um site saía na caixa do Windows. Agora sai numa camada do trama por cima da janela,
// em outro processo: a tela do quadro continua sem conseguir responder por ninguém.
//   xvfb-run -a node tests/pergunta-segura-0.44.mjs [pasta das fotos]      APP_ASAR=<app.asar> usa o programa montado
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const req = createRequire(import.meta.url), { _electron } = req('playwright');
const raiz = path.join(import.meta.dirname, '..'), pasta = process.argv[2];
let n = 0; const erros = []; const ok = (c, m, x) => { n++; if (!c) { erros.push(m); console.log(`FALHOU ${m}${x === undefined ? '' : `\n   veio: ${JSON.stringify(x)}`}`); } else console.log(`ok     ${m}`); };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 6000) => { const fim = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > fim) return null; await espera(40); } };

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-pergunta-')), um = path.join(T, 'loja'), dois = path.join(T, 'site'), tres = path.join(T, 'blog'), quatro = path.join(T, 'curso');
for (const p of [um, dois, tres, quatro]) { fs.mkdirSync(p); fs.writeFileSync(path.join(p, 'package.json'), '{"name":"exemplo"}\n'); }
const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', `--user-data-dir=${path.join(T, 'dados')}`], timeout: 40_000 });
const processo = app.process(), page = await app.firstWindow(); page.setDefaultTimeout(9000);
page.on('pageerror', (e) => erros.push(`erro na página: ${e}`));
await page.getByPlaceholder('Como você quer ser chamado').waitFor();
await app.evaluate(({ BrowserWindow, dialog }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1280, 800); w.focus(); globalThis.__nativas = []; dialog.showMessageBox = async (...a) => { globalThis.__nativas.push(a.at(-1)); return { response: 1 }; }; });

/* A camada, vista do processo principal. */
const camadas = () => app.evaluate(({ webContents }) => webContents.getAllWebContents().filter((w) => !w.isDestroyed() && /\/pergunta\/janela\.html/.test(w.getURL())).map((w) => w.id));
const dentro = (id, expr) => app.evaluate(({ webContents }, x) => webContents.fromId(x.id)?.executeJavaScript(x.expr), { id, expr });
const LER = `(() => { const t = (s) => document.querySelector(s)?.innerText.trim() || ''; return { titulo: t('h1'), detalhe: t('.det'), codigo: t('.cod'), rodape: t('.so'), botoes: [...document.querySelectorAll('button')].map((b) => b.innerText), foco: document.activeElement?.innerText || '' }; })()`;
const aberta = async () => { const id = (await ate(async () => { const l = await camadas(); for (const x of l) if (await dentro(x, 'document.documentElement.dataset.pronta === "1"').catch(() => false)) return [x]; return null; }))?.[0]; return id ? { id, ...(await dentro(id, LER)) } : null; };
const fechou = () => ate(async () => !(await camadas()).length);
/** Clique de verdade, pela entrada do sistema, no botão da camada. */
const clicar = async (id, sel) => { const r = await dentro(id, `(() => { const b = document.querySelector('${sel}').getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }; })()`); await app.evaluate(({ webContents }, x) => { const w = webContents.fromId(x.id); for (const type of ['mouseDown', 'mouseUp']) w.sendInputEvent({ type, x: x.x, y: x.y, button: 'left', clickCount: 1 }); }, { id, ...r }); return r; };
const tecla = (id, keyCode) => app.evaluate(({ webContents }, x) => { const w = webContents.fromId(x.id); w.sendInputEvent({ type: 'keyDown', keyCode: x.keyCode }); w.sendInputEvent({ type: 'keyUp', keyCode: x.keyCode }); }, { id, keyCode });
const pede = (nome, corpo, ...a) => page.evaluate(([nome, corpo, a]) => { (globalThis.__r ??= {})[nome] = 'esperando'; new Function('t', 'a', `return ${corpo}`)(window.trama, a).then((v) => { globalThis.__r[nome] = { v: typeof v === 'object' && v ? 'veio' : v }; }, (e) => { globalThis.__r[nome] = { erro: String(e.message).replace(/^.*Error: /, '') }; }); }, [nome, corpo, a]);
const veio = (nome) => page.evaluate((x) => globalThis.__r[x], nome), respondeu = (nome) => ate(async () => { const v = await veio(nome); return v !== 'esperando' && v; });
const foto = async (nome, id) => { if (!pasta) return; fs.mkdirSync(pasta, { recursive: true }); await espera(400); fs.writeFileSync(path.join(pasta, `${nome}-camada.png`), Buffer.from(await app.evaluate(async ({ webContents }, x) => (await webContents.fromId(x).capturePage()).toPNG().toString('base64'), id), 'base64')); await page.screenshot({ path: path.join(pasta, `${nome}-tela.png`) }); };

try {
  /* 1. A pasta: aparece no visual do trama, e não na caixa do sistema. */
  await pede('pasta', 't.proj.scan(a[0])', um); let c = await aberta();
  igual((await app.evaluate(() => globalThis.__nativas)).length, 0, 'a caixa do sistema não abre'); if (!c) throw new Error('a camada não abriu');
  igual([c.titulo, c.codigo, c.botoes], ['Permitir que o trama leia e edite arquivos desta pasta?', um, ['Cancelar', 'Permitir']], 'a pergunta diz o que é, e mostra a pasta inteira');
  ok(/Só você responde/.test(c.rodape), 'e avisa que só a pessoa responde', c.rodape); await foto('pasta', c.id);

  /* 2. A tela do quadro não responde por ninguém. */
  const lugar = await dentro(c.id, `(() => { const b = document.querySelector('.sim').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
  await espera(600); await page.mouse.click(lugar.x, lugar.y); await page.keyboard.press('Enter'); await page.evaluate(() => { for (let i = 0; i < 6; i++) window.trama.pergunta?.responder(i, true); }); await espera(250);
  igual([await veio('pasta'), (await camadas()).length], ['esperando', 1], 'clique, Enter e resposta vindos da tela do quadro não valem');
  const main = await app.evaluate(({ BrowserWindow, webContents }, id) => { const m = BrowserWindow.getAllWindows()[0].webContents, q = webContents.fromId(id), p = q.getLastWebPreferences(); return { outroProcesso: m.getOSProcessId() !== q.getOSProcessId(), outraSessao: m.session !== q.session, isolada: p.sandbox === true && p.contextIsolation === true && !p.nodeIntegration }; }, c.id);
  igual(main, { outroProcesso: true, outraSessao: true, isolada: true }, 'a camada mora em outro processo e em outra sessão');
  await clicar(c.id, '.sim'); igual([await respondeu('pasta'), await fechou()], [{ v: 'veio' }, true], 'o clique da pessoa vale, e a pergunta sai da frente');
  await pede('de-novo', 't.proj.scan(a[0])', um); igual(await respondeu('de-novo'), { v: 'veio' }, 'a pasta liberada não pergunta de novo');

  /* 3. O clique que já vinha no caminho não responde. */
  await pede('cedo', 't.proj.scan(a[0])', dois); c = await aberta(); await clicar(c.id, '.sim'); await tecla(c.id, 'Escape'); await espera(120);
  igual(await veio('cedo'), 'esperando', 'clique e Esc no primeiro meio segundo não respondem'); await espera(500);
  await tecla(c.id, 'Escape'); igual([await respondeu('cedo'), await fechou()], [{ erro: 'Pasta não liberada.' }, true], 'depois, Esc é "não"');

  /* 4. Uma por vez, e a da IA começa no "não". */
  await pede('ia', "t.agente.permitir(a[0], 'ler', 'mcp')", dois); await pede('fila', 't.proj.scan(a[0])', dois); c = await aberta(); await espera(300);
  igual([c.titulo, c.codigo, c.botoes, c.foco, (await camadas()).length], ['Deixar a IA ler este projeto?', dois, ['Recusar', 'Permitir leitura'], 'Recusar', 1], 'a licença da IA abre com o foco em Recusar, e a outra pergunta espera a vez'); await foto('ia', c.id);
  await espera(400); await tecla(c.id, 'Tab'); igual(await dentro(c.id, 'document.activeElement.innerText'), 'Permitir leitura', 'Tab anda entre os botões'); await clicar(c.id, '.sim'); igual(await respondeu('ia'), { v: true }, 'a pessoa deixou a IA ler');
  const d = await ate(async () => { const x = await aberta(); return x && x.id !== c.id ? x : null; }); ok(/leia e edite/.test(d?.titulo ?? ''), 'e aí vem a segunda', d); await espera(550);

  /* 5. A camada acompanha a janela e o tema. */
  const cabe = (w, h) => app.evaluate(async ({ BrowserWindow }, [w, h]) => { const j = BrowserWindow.getAllWindows()[0]; j.setContentSize(w, h); await new Promise((r) => setTimeout(r, 400)); const b = j.getContentBounds(), v = j.contentView.children.at(-1).getBounds(); return [v.x, v.y, v.width === b.width, v.height === b.height]; }, [w, h]);
  igual(await cabe(1100, 700), [0, 0, true, true], 'janela menor: a camada acompanha'); igual(await cabe(1280, 800), [0, 0, true, true], 'janela de volta: também');
  await clicar(d.id, '.nao'); igual(await respondeu('fila'), { erro: 'Pasta não liberada.' }, 'Cancelar é "não"');
  await page.evaluate(() => window.trama.win.theme('dark', false)); await pede('escuro', 't.proj.scan(a[0])', dois); c = await aberta();
  igual(await dentro(c.id, `getComputedStyle(document.querySelector('.pg')).backgroundColor`), 'rgb(24, 24, 27)', 'no tema escuro, a pergunta é escura'); await foto('escuro', c.id); await espera(500);
  await tecla(c.id, 'Escape'); await respondeu('escuro');

  /* 6. Na janela do navegador: uma aba que abre sozinha não cobre a pergunta. */
  const nav = await app.evaluate(async ({ app: a, BrowserWindow, WebContentsView }) => { const w = new BrowserWindow({ width: 900, height: 640, show: true }); await w.loadURL('about:blank'); globalThis.__nav = w; const p = process.mainModule.require(`${a.getAppPath()}/electron/pergunta-segura.cjs`).perguntar({ titulo: 'loja.exemplo quer mostrar notificações.', sim: 'Permitir', nao: 'Bloquear', foco: 'nao', licenca: true }, w); globalThis.__resposta = 'esperando'; p.then((v) => { globalThis.__resposta = v; }); await new Promise((r) => setTimeout(r, 700)); w.contentView.addChildView(new WebContentsView()); await new Promise((r) => setTimeout(r, 900)); return /pergunta\/janela/.test(w.contentView.children.at(-1).webContents.getURL()); });
  ok(nav, 'a aba nova não fica na frente da pergunta');
  await app.evaluate(() => globalThis.__nav.close()); igual(await ate(async () => { const v = await app.evaluate(() => globalThis.__resposta); return v === 'esperando' ? null : [v]; }), [false], 'fechar a janela no meio vale como "não"');

  /* Um comando com letras que não aparecem (as que viram o texto do avesso, as sem largura) mostra o número delas, na camada e na caixa do sistema. */
  const escondido = 'node --test \u202E"hs.uam lruc"\u200B', comCodigo = () => app.evaluate(({ app: a, BrowserWindow }, x) => { globalThis.__escondido = 'esperando'; process.mainModule.require(`${a.getAppPath()}/electron/pergunta-segura.cjs`).perguntar({ titulo: 'Rodar a conferência em loja?', codigo: x, sim: 'Rodar', nao: 'Agora não', licenca: true }, BrowserWindow.getAllWindows()[0]).then((v) => { globalThis.__escondido = v; }); }, escondido);
  await comCodigo(); c = await aberta(); ok(/⟨U\+202E⟩"hs\.uam lruc"⟨U\+200B⟩/.test(c?.codigo ?? ''), 'letra escondida aparece pelo número', c?.codigo); await espera(600); await tecla(c.id, 'Escape'); igual(await ate(async () => { const v = await app.evaluate(() => globalThis.__escondido); return v === 'esperando' ? null : [v]; }), [false], 'e Esc é "não"');

  /* 7. Se a camada não abrir, a caixa do sistema assume: a pergunta nunca fica sem dono. */
  await app.evaluate(({ session }) => session.fromPartition('trama-pergunta').webRequest.onBeforeRequest((_d, r) => r({ cancel: true })));
  await pede('reserva', 't.proj.scan(a[0])', tres); igual(await respondeu('reserva'), { erro: 'Pasta não liberada.' }, 'sem a camada, a resposta vem da caixa do sistema');
  const nativa = await app.evaluate(() => globalThis.__nativas); igual([nativa.length, nativa[0]?.message, nativa[0]?.detail, nativa[0]?.buttons], [1, 'Permitir que o trama leia e edite arquivos desta pasta?', tres, ['Permitir', 'Cancelar']], 'com o mesmo texto');
  await comCodigo(); igual(await ate(async () => { const v = await app.evaluate(() => globalThis.__escondido); return v === 'esperando' ? null : [v]; }), [false], 'a do comando também'); const oculta = await app.evaluate(() => globalThis.__nativas[1]?.detail ?? ''); ok(/⟨U\+202E⟩"hs\.uam lruc"⟨U\+200B⟩/.test(oculta), 'e a caixa do sistema também mostra a letra escondida pelo número', oculta);
  await app.evaluate(({ session }) => session.fromPartition('trama-pergunta').webRequest.onBeforeRequest(null));
  await pede('volta', 't.proj.scan(a[0])', quatro); c = await aberta(); ok(!!c, 'e na próxima a camada volta'); await espera(550); await clicar(c.id, '.nao'); await respondeu('volta');
} catch (e) { erros.push(String(e)); console.log(`parou: ${e}`); }
await Promise.race([app.close().catch(() => {}), espera(5000)]); if (processo.exitCode === null) processo.kill('SIGKILL');
fs.rmSync(T, { recursive: true, force: true });
console.log(erros.length ? `pergunta-segura: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : `pergunta-segura: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
