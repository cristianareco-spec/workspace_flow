// Abre o app de verdade com um projeto Git e os programas "claude" e "codex" trocados pelo agente de mentira.
// Usado por tests/frota-app-0.41.mjs e tests/frota-workspace-app-0.41.mjs.
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { responderCamada } from './pergunta.mjs';
const req = createRequire(import.meta.url); const { _electron } = req('playwright');
export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const WIN = process.platform === 'win32';
/** O computador do teste: a pasta da pessoa é própria (nunca abre o Claude Code de verdade desta máquina) e os programas de T/bin vêm primeiro. */
export const ambiente = (T) => {
  const e = { ...process.env, HOME: T, SHELL: '/bin/sh', ...(WIN ? { USERPROFILE: T } : {}) }, k = Object.keys(e).find((x) => x.toUpperCase() === 'PATH') ?? 'PATH';
  e[k] = path.join(T, 'bin') + path.delimiter + e[k]; return e;
};
/** O programa de mentira. No Windows ele fica como o npm deixa: um atalho .cmd, com o .js dele em node_modules. */
function programa(bin, p) {
  const agente = path.join(raiz, 'tests/apoio/agente-falso.cjs');
  if (!WIN) { fs.writeFileSync(path.join(bin, p), `#!/bin/sh\ncase "$1" in --version) echo 9.9; exit;; login) exit 0;; auth) echo '{"loggedIn": true}'; exit 0;; esac\nexec "${process.execPath}" "${agente}" "$@"\n`, { mode: 0o755 }); return; }
  const js = path.join(bin, 'node_modules', { claude: '@anthropic-ai/claude-code/cli.js', codex: '@openai/codex/bin/codex.js' }[p]); fs.mkdirSync(path.dirname(js), { recursive: true }); fs.writeFileSync(js, `require(${JSON.stringify(agente)});\n`);
  fs.writeFileSync(path.join(bin, `${p}.cmd`), `@echo off\r\nif "%1"=="--version" (echo 9.9& exit /b 0)\r\nif "%1"=="login" exit /b 0\r\nif "%1"=="auth" (echo {"loggedIn": true}& exit /b 0)\r\n"${process.execPath}" "${js}" %*\r\n`);
}
/** APP_ASAR=<pacote>/resources/app.asar abre o que o instalador entrega, no lugar do código desta pasta.
 * `varios` = o computador também tem o Cursor, o Antigravity e o Copilot; a conta de cada um está em T/conta-<programa>. */
/**
 * As perguntas da Frota aparecem no visual do trama desde a 0.42.1 (antes, caixa do Windows). O teste responde do mesmo
 * jeito de antes: a pergunta entra em `__d.msgs` e o botão clicado é o que `__d.resposta` manda (0 confirma, 1 cancela).
 * Quem quer clicar por conta própria liga `window.__perguntaNaMao = true` na página.
 */
export async function responderPerguntas(app, page) {
  await page.exposeFunction('__perguntaDoTeste', (o) => app.evaluate((_e, x) => { (globalThis.__d ??= { msgs: [], resposta: 0 }).msgs?.push(x); return globalThis.__d.resposta ?? 0; }, o));
  const vigia = function vigia() { // com nome: ela chama a si mesma dentro da página
    // só a janela do app pergunta: as páginas de dentro (a tela do editor, o navegador) ficam de fora
    if (window.top !== window || window.__vigiaPergunta) return;
    if (!document.documentElement) { document.addEventListener('readystatechange', vigia, { once: true }); return; }
    window.__vigiaPergunta = true;
    const ver = () => {
      const d = document.querySelector('dialog.pg[open]:not([data-teste])'); if (!d || window.__perguntaNaMao) return; d.dataset.teste = '1';
      const sim = d.querySelector('.pg-sim'), nao = d.querySelector('.pg-nao');
      void window.__perguntaDoTeste({ message: d.querySelector('h2')?.textContent ?? '', detail: d.querySelector('.pg-det')?.textContent ?? '', buttons: [sim?.textContent, ...(nao ? ['Cancelar'] : [])], naTela: true })
        .then((r) => { const clicar = () => { if (!d.isConnected) return; (r === 0 || !nao ? sim : nao)?.click(); setTimeout(clicar, 150); }; setTimeout(clicar, 260); }); // os primeiros 200 ms da pergunta não contam
    };
    new MutationObserver(ver).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] }); ver();
  };
  await page.addInitScript(vigia); await page.evaluate(vigia);
}

/** O computador antes de abrir o app: a pasta da pessoa, os agentes de mentira e um projeto Git. `arquivos` = o que mais o projeto tem. */
export function computador({ varios = false, arquivos = {} } = {}) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-frota-app-')); const bin = path.join(T, 'bin'), proj = path.join(T, 'loja'), ud = path.join(T, 'dados');
  fs.mkdirSync(bin); fs.mkdirSync(proj);
  for (const p of ['claude', 'codex']) programa(bin, p);
  // os outros três respondem à pergunta da conta como os de verdade: "status", "models" e, no Copilot, nada
  const conta = (p, tem) => fs.writeFileSync(path.join(T, 'conta-' + p), tem ? 'sim' : 'nao');
  if (varios) for (const [p, ordem, sem, com] of [['cursor-agent', 'status', 'Not logged in', 'Logged in as ana@exemplo.test'], ['agy', 'models', 'Please sign in first', 'falso-1'], ['copilot', 'nenhuma', '', '']]) {
    conta(p, true);
    fs.writeFileSync(path.join(bin, p), `#!/bin/sh\ncase "$1" in --version) echo '${p === 'cursor-agent' ? '2026.12.15-abc' : p === 'copilot' ? 'GitHub Copilot CLI 1.0.130' : '1.1.9'}'; exit;; ${ordem}) if [ "$(cat "${T}/conta-${p}")" = sim ]; then echo '${com}'; else echo '${sem}'; ${p === 'agy' ? 'exit 1;' : ''} fi; exit;; login) echo sim > "${T}/conta-${p}"; echo entrou; exit;; esac\nexec "${process.execPath}" "${raiz}/tests/apoio/agente-falso.cjs" "$@"\n`, { mode: 0o755 });
  }
  const g = (...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', ...a], { cwd: proj, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  fs.writeFileSync(path.join(proj, 'package.json'), '{"scripts":{"test":"true"}}\n'); fs.writeFileSync(path.join(proj, 'preco.txt'), 'um\ndois\ntres\n'); for (const [f, t] of Object.entries(arquivos)) { fs.mkdirSync(path.dirname(path.join(proj, f)), { recursive: true }); fs.writeFileSync(path.join(proj, f), t); }
  g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-qm', 'inicio');
  return { T, bin, proj, ud, conta, g };
}
/** Programas deste teste que ainda estão rodando. */
export const vivosDe = (T) => { try { return (WIN ? execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*${path.basename(T)}*' } | ForEach-Object { "$($_.ProcessId) $($_.CommandLine)" }`], { encoding: 'utf8' }) : execFileSync('pgrep', ['-f', `agente-falso.cjs.*${path.basename(T)}`], { encoding: 'utf8' })).trim(); } catch { return ''; } };

/** `arquivos` = o que mais o projeto da pessoa tem, antes de abrir o app. */
export async function abrirFrota(pasta, { varios = false, arquivos = {} } = {}) {
  const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
  const { T, proj, ud, conta, g } = computador({ varios, arquivos });
  const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', '--user-data-dir=' + ud, ...(process.env.ESCALA ? [`--force-device-scale-factor=${Number(process.env.ESCALA) || 1}`] : [])], timeout: 40000, env: ambiente(T) });
  const processo = app.process(), page = await app.firstWindow(); page.setDefaultTimeout(WIN ? 25_000 : 9000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await app.evaluate(({ BrowserWindow, dialog }, proj) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900);
    globalThis.__d = { msgs: [], resposta: 0 };
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [proj] });
    dialog.showMessageBox = async (_w, o) => { globalThis.__d.msgs.push(o); return { response: globalThis.__d.resposta }; };
  }, proj);
  await responderPerguntas(app, page); await responderCamada(app);
  const foto = async (n) => { if (pasta) { await page.waitForTimeout(450); await page.screenshot({ path: `${pasta}/${n}.png` }); } };
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
  // a primeira abertura tem teste próprio (preparo-app): aqui a Frota já foi preparada
  await page.evaluate(() => localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'));
  await page.waitForTimeout(900); if (await page.locator('.bv-fundo').count()) await page.keyboard.press('Escape');
  /** Um arquivo do projeto. No Windows o Git grava o fim de linha de lá, e isso não muda o texto. */
  const ler = (f) => fs.readFileSync(path.join(proj, f), 'utf8').replace(/\r\n/g, '\n');
  const vivos = () => vivosDe(T);
  /** Fecha como a pessoa fecha. O app tem de sair sozinho: preso, no Windows ele não abriria de novo. */
  const sair = async (espera = 8000) => {
    const de = Date.now(), p = processo; let preso = false;
    await Promise.race([app.close().catch(() => {}), new Promise((r) => { setTimeout(r, espera); }).then(() => { preso = p.exitCode === null && p.signalCode === null; if (preso) p.kill('SIGKILL'); })]);
    const ms = Date.now() - de; await new Promise((r) => { setTimeout(r, 500); });
    ok(!preso, `o app não fechou sozinho em ${espera / 1000} segundos`); const sobrou = vivos(); ok(!sobrou, 'agente vivo depois de fechar: ' + sobrou); return ms;
  };
  const fechar = async () => {
    await sair(); try { fs.rmSync(T, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch (e) { if (!WIN) throw e; }
    console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
  };
  const falhou = async (e) => { erros.push(String(e.message).split('\n').slice(0, 4).join(' | ')); if (pasta) await page.screenshot({ path: `${pasta}/erro.png` }).catch(() => {}); };
  return { app, page, proj, ud, g, erros, ok, foto, ler, sair, fechar, falhou, conta, T };
}
