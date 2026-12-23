// Abre o app de verdade com um projeto Git e os programas "claude" e "codex" trocados pelo agente de mentira.
// Usado por tests/frota-app-0.41.mjs e tests/frota-workspace-app-0.41.mjs.
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); const { _electron } = req('playwright');
export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** APP_ASAR=<pacote>/resources/app.asar abre o que o instalador entrega, no lugar do código desta pasta.
 * `varios` = o computador também tem o Cursor, o Antigravity e o Copilot; a conta de cada um está em T/conta-<programa>. */
export async function abrirFrota(pasta, { varios = false } = {}) {
  const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-frota-app-')); const bin = path.join(T, 'bin'), proj = path.join(T, 'loja'), ud = path.join(T, 'dados');
  fs.mkdirSync(bin); fs.mkdirSync(proj);
  for (const p of ['claude', 'codex']) fs.writeFileSync(path.join(bin, p), `#!/bin/sh\ncase "$1" in --version) echo 9.9; exit;; login) exit 0;; auth) echo '{"loggedIn": true}'; exit 0;; esac\nexec "${process.execPath}" "${raiz}/tests/apoio/agente-falso.cjs" "$@"\n`, { mode: 0o755 });
  // os outros três respondem à pergunta da conta como os de verdade: "status", "models" e, no Copilot, nada
  const conta = (p, tem) => fs.writeFileSync(path.join(T, 'conta-' + p), tem ? 'sim' : 'nao');
  if (varios) for (const [p, ordem, sem, com] of [['cursor-agent', 'status', 'Not logged in', 'Logged in as ana@exemplo.test'], ['agy', 'models', 'Please sign in first', 'falso-1'], ['copilot', 'nenhuma', '', '']]) {
    conta(p, true);
    fs.writeFileSync(path.join(bin, p), `#!/bin/sh\ncase "$1" in --version) echo '${p === 'cursor-agent' ? '2026.12.15-abc' : p === 'copilot' ? 'GitHub Copilot CLI 1.0.130' : '1.1.9'}'; exit;; ${ordem}) if [ "$(cat "${T}/conta-${p}")" = sim ]; then echo '${com}'; else echo '${sem}'; ${p === 'agy' ? 'exit 1;' : ''} fi; exit;; login) echo sim > "${T}/conta-${p}"; echo entrou; exit;; esac\nexec "${process.execPath}" "${raiz}/tests/apoio/agente-falso.cjs" "$@"\n`, { mode: 0o755 });
  }
  const g = (...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', ...a], { cwd: proj, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  fs.writeFileSync(path.join(proj, 'package.json'), '{"scripts":{"test":"true"}}\n'); fs.writeFileSync(path.join(proj, 'preco.txt'), 'um\ndois\ntres\n');
  g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-qm', 'inicio');

  const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000, env: { ...process.env, HOME: T, SHELL: '/bin/sh', PATH: bin + ':' + process.env.PATH } }); // HOME próprio: nunca abre o Claude Code de verdade desta máquina
  const page = await app.firstWindow(); page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await app.evaluate(({ BrowserWindow, dialog }, proj) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900);
    globalThis.__d = { msgs: [], resposta: 0 };
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [proj] });
    dialog.showMessageBoxSync = () => 0;
    dialog.showMessageBox = async (_w, o) => { globalThis.__d.msgs.push(o); return { response: globalThis.__d.resposta }; };
  }, proj);
  const foto = async (n) => { if (pasta) { await page.waitForTimeout(450); await page.screenshot({ path: `${pasta}/${n}.png` }); } };
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
  // a primeira abertura tem teste próprio (preparo-app): aqui a Frota já foi preparada
  await page.evaluate(() => localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'));
  await page.waitForTimeout(900); if (await page.locator('.bv-fundo').count()) await page.keyboard.press('Escape');
  const fechar = async () => {
    await Promise.race([app.close().catch(() => {}), new Promise((r) => setTimeout(r, 6000)).then(() => app.process().kill('SIGKILL'))]);
    await new Promise((r) => setTimeout(r, 500));
    let sobrou = ''; try { sobrou = execFileSync('pgrep', ['-f', `agente-falso.cjs.*${path.basename(T)}`], { encoding: 'utf8' }); } catch { /* nenhum */ } ok(!sobrou, 'agente vivo depois de fechar: ' + sobrou);
    fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 });
    console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
  };
  const falhou = async (e) => { erros.push(String(e.message).split('\n').slice(0, 4).join(' | ')); if (pasta) await page.screenshot({ path: `${pasta}/erro.png` }).catch(() => {}); };
  return { app, page, proj, ud, g, erros, ok, foto, fechar, falhou, conta, T };
}
