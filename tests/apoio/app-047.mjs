// Abre o app de verdade para os testes de segurança da 0.47.1. TRAMA_RAIZ=<outra cópia do código, já montada> testa aquela cópia:
// é assim que se prova que o ataque passava na versão de antes.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); const { _electron } = req('playwright');
export const RAIZ = process.env.TRAMA_RAIZ || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-seg-')));
export async function abrir({ dados = '', extra = [], depois } = {}) {
  const casa = fs.mkdtempSync(path.join(T, 'casa-')), D = path.join(casa, 'dados'); fs.mkdirSync(D);
  if (dados) { fs.writeFileSync(path.join(D, 'dados.json'), dados); fs.writeFileSync(path.join(D, 'conta-nova'), 'x'); }
  await depois?.(D);
  const app = await _electron.launch({ executablePath: createRequire(path.join(RAIZ, 'package.json'))('electron'), args: [RAIZ, '--no-sandbox', `--user-data-dir=${D}`, ...extra], timeout: 40000, env: { ...process.env, HOME: casa, SHELL: '/bin/sh', ...(process.platform === 'win32' ? { USERPROFILE: casa } : {}) } });
  const page = await app.firstWindow(); page.setDefaultTimeout(12000); const falhas = []; page.on('pageerror', (e) => falhas.push(String(e).slice(0, 300)));
  // `__reg`: o que o programa fez para fora. `__resposta`: o botão das perguntas (0 confirma, 1 cancela)
  await app.evaluate(({ BrowserWindow, dialog, shell, app: a }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900); globalThis.__reg = []; globalThis.__resposta ??= 1; globalThis.__escolher = [];
    dialog.showOpenDialog = async () => { const f = globalThis.__escolher; globalThis.__escolher = []; return { canceled: !f.length, filePaths: f }; };
    dialog.showMessageBox = async (...x) => { globalThis.__reg.push(`pergunta ${x.at(-1).message}`); return { response: globalThis.__resposta }; };
    shell.openPath = async (p) => { globalThis.__reg.push(`openPath ${p}`); return ''; }; shell.openExternal = async (p) => { globalThis.__reg.push(`openExternal ${p}`); };
    const espera = (ms) => new Promise((r) => setTimeout(r, ms));
    a.on('web-contents-created', (_e, wc) => wc.on('did-finish-load', async () => {
      globalThis.__reg.push(`carregou ${wc.getURL().slice(0, 200)}`); if (!/\/pergunta\/janela\.html/.test(wc.getURL())) return;
      const js = (x) => (wc.isDestroyed() ? null : wc.executeJavaScript(x).catch(() => null));
      for (let i = 0; i < 100 && !(await js('document.documentElement.dataset.pronta === "1"')); i++) await espera(30);
      globalThis.__reg.push(`pergunta ${await js('document.querySelector("h1").textContent')}`); await espera(560);
      const b = globalThis.__resposta ? '.nao' : '.sim'; for (let i = 0; i < 20 && !wc.isDestroyed(); i++) { await js(`document.querySelector('${b}')?.click()`); await espera(150); }
    }));
  });
  const reg = () => app.evaluate(() => globalThis.__reg), responde = (n) => app.evaluate((_e, x) => { globalThis.__resposta = x; }, n), escolhe = (...f) => app.evaluate((_e, x) => { globalThis.__escolher = x; }, f);
  return { app, page, casa, D, falhas, reg, responde, escolhe };
}
export async function entrar(page) {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
  await page.evaluate(() => localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'));
  await page.waitForTimeout(1200); if (await page.locator('.bv-fundo').count()) await page.keyboard.press('Escape');
}
/** Um site de mentira nesta máquina, que anota cada pedido. */
export const servir = (html = '<h1>oi</h1>') => new Promise((r) => { const s = http.createServer((q, res) => { s.pedidos.push(q.url); res.setHeader('content-type', 'text/html; charset=utf-8'); res.setHeader('access-control-allow-origin', '*'); res.end(html); }); s.pedidos = []; s.listen(0, '127.0.0.1', () => { s.porta = s.address().port; r(s); }); });
export function conta(nome) {
  let n = 0; const erros = [];
  const igual = (a, b, m) => { n++; const [x, y] = [a, b].map((v) => JSON.stringify(v)); if (x !== y) { erros.push(`${m} · veio ${String(x).slice(0, 400)}`); console.log('  FALHOU', m); } else console.log('  ok  ', m); };
  const fim = () => { try { fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 }); } catch { /* no Windows, um programa que ainda está saindo segura a pasta: isso não é falha do teste */ } console.log(erros.length ? `${nome}: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `${nome}: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0); };
  return { igual, erros, fim };
}
