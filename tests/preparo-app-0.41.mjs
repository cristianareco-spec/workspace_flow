/**
 * Primeira abertura no app de verdade (0.41): conta nova, a pergunta, o login de um agente, um repositório clonado e a primeira tarefa rodando.
 * Os agentes são de mentira; o Git, o terminal, o clone e a Frota são os de verdade. Uso: npm run build && xvfb-run -a node tests/preparo-app-0.41.mjs [pasta das fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { responderCamada } from './apoio/pergunta.mjs';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), pasta = process.argv[2];
const erros = [], ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`), espera = (ms) => new Promise((r) => setTimeout(r, ms));
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-preparo-app-')), bin = path.join(T, 'bin'), ud = path.join(T, 'dados'); fs.mkdirSync(bin); fs.mkdirSync(path.join(T, 'tmp'));
// o Claude Code sem conta (o login leva uns segundos) e o Codex pronto; dos outros, nenhum
const programa = (nome, casos) => fs.writeFileSync(path.join(bin, nome), `#!/bin/sh\ncase "$1 $2" in\n${casos}\nesac\nexec "${process.execPath}" "${raiz}/tests/apoio/agente-falso.cjs" "$@"\n`, { mode: 0o755 });
programa('claude', `"--version "*) echo "2.1.355 (Claude Code)"; exit 0;;\n"auth status") if [ -f "${T}/conta" ]; then echo '{"loggedIn": true}'; else echo '{"loggedIn": false}'; exit 1; fi; exit 0;;\n"auth login") echo "Abrindo o navegador para entrar"; sleep 4; touch "${T}/conta"; echo "Pronto"; exit 0;;`);
programa('codex', `"--version "*) echo "codex-cli 0.140.0"; exit 0;;\n"login status") echo "Logged in using ChatGPT"; exit 0;;`);
for (const x of ['git', 'gh', 'node', 'sh', 'bash', 'sed', 'cat', 'sleep', 'touch', 'env', 'uname', 'ls', 'which', 'dirname', 'readlink', 'mkdir', 'rm', 'grep', 'tr', 'ssh']) { let f = ''; try { f = execFileSync('which', [x], { encoding: 'utf8' }).trim(); } catch { /* não tem aqui */ } if (f && !fs.existsSync(path.join(bin, x))) fs.symlinkSync(f, path.join(bin, x)); }
// um repositório "na internet" e um projeto em que a pessoa já conversou com um agente
const g = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', '-c', 'init.defaultBranch=main', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const repo = (dir, arq) => { fs.mkdirSync(dir, { recursive: true }); g(dir, 'init', '-q'); for (const [n, t] of Object.entries(arq)) { fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true }); fs.writeFileSync(path.join(dir, n), t); } g(dir, 'add', '-A'); g(dir, 'commit', '-qm', 'inicio'); return fs.realpathSync(dir); };
repo(path.join(T, 'remoto', 'ana', 'loja-nova'), { 'package.json': '{"name":"loja-nova"}\n', 'src/preco.ts': 'export const preco = 10;\n'.repeat(40) });
const antigo = repo(path.join(T, 'obras', 'site-antigo'), { 'index.html': '<h1>oi</h1>\n' });
fs.writeFileSync(path.join(T, '.gitconfig'), `[user]\n\tname = Ana\n\temail = ana@exemplo.com\n[url "file://${T}/remoto/"]\n\tinsteadOf = https://exemplo.test/\n`);
// o "servidor": o SSH da pessoa, aqui, roda o pedido do Git na pasta remoto
fs.writeFileSync(path.join(bin, 'ssh-daqui'), `#!/bin/sh\nfor x; do c="$x"; done\ncd "${T}/remoto" && exec sh -c "$c"\n`, { mode: 0o755 });
const conv = path.join(T, '.claude', 'projects', antigo.replace(/[^a-zA-Z0-9]/g, '-')); fs.mkdirSync(conv, { recursive: true }); fs.writeFileSync(path.join(conv, '1f0e29aa-0000-4000-8000-000000000001.jsonl'), JSON.stringify({ type: 'user', message: { role: 'user', content: 'oi' }, cwd: antigo, sessionId: '1f0e29aa-0000-4000-8000-000000000001', timestamp: new Date().toISOString() }) + '\n');

const lancar = async () => {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000, env: { ...process.env, HOME: T, TMPDIR: path.join(T, 'tmp'), SHELL: '/bin/sh', PATH: bin, GIT_SSH_COMMAND: path.join(bin, 'ssh-daqui') } }); // pasta temporária própria: o trama não mostra projetos que estão em uma
  const page = await app.firstWindow(); page.setDefaultTimeout(12000); page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await app.evaluate(({ BrowserWindow, dialog, shell }) => { BrowserWindow.getAllWindows()[0].setContentSize(1440, 900); globalThis.__d = { msgs: [], abriu: [] }; dialog.showMessageBox = async (_w, o) => { globalThis.__d.msgs.push(o); return { response: o.buttons.findIndex((b) => /Permitir|Criar|Trazer|Abrir/.test(b)) }; }; shell.openExternal = async (u) => { globalThis.__d.abriu.push(u); }; }); await responderCamada(app);
  const fechar = async () => { await Promise.race([app.close().catch(() => {}), espera(6000).then(() => app.process().kill('SIGKILL'))]); await espera(500); };
  return { app, page, fechar, foto: async (n) => { if (pasta) { await espera(450); await page.screenshot({ path: `${pasta}/${n}.png` }); } } };
};
const ligado = (p, id, e) => p.locator(`.pr [data-programa="${id}"][data-estado="${e}"]`).waitFor(), pe = (p, n) => p.locator('.pr-pe').getByRole('button', { name: n });
let t = await lancar();
try {
  const { app, page, foto } = t;
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
  // conta nova: a pergunta vem sozinha, e "criar software" leva à preparação dos agentes
  await page.getByRole('heading', { name: 'O que você quer fazer primeiro?' }).waitFor(); await espera(1500); await foto('app-pergunta'); await page.locator('[data-caminho="software"]').click(); await page.locator('.pr').waitFor();
  await ligado(page, 'git', 'pronto'); await ligado(page, 'claude', 'entrar'); await ligado(page, 'codex', 'pronto'); ok(await page.locator('.pr [data-programa="claude"]').getByText('Falta entrar na conta').isVisible() && await page.locator('.pr [data-programa="codex"]').getByText('Versão 0.140.0').isVisible(), 'acha os programas de verdade, com a versão'); await espera(900); await foto('app-agentes');
  for (const x of ['cursor', 'antigravity', 'copilot']) await ligado(page, x, 'falta'); await page.getByRole('button', { name: /Ver mais/ }).click(); for (const x of ['opencode', 'aider']) await ligado(page, x, 'falta');
  // a página oficial abre no navegador da pessoa; o login acontece no terminal, à vista, e o estado muda sozinho
  await page.locator('.pr [data-programa="claude"]').getByRole('button', { name: /Entrar na conta/ }).click(); await page.locator('.pr [data-programa="claude"] .xterm-rows').getByText('Abrindo o navegador').waitFor(); await page.locator('.pr [data-programa="claude"]').getByRole('button', { name: 'Página oficial' }).click(); await foto('app-entrando');
  await ligado(page, 'claude', 'pronto'); igual(await page.locator('.pr [data-programa="claude"] .term-host').count(), 0, 'entrou: o terminal fecha sozinho'); igual(await app.evaluate(() => globalThis.__d.abriu), ['https://code.claude.com/docs/en/setup'], 'a página oficial é a do programa');
  await pe(page, /^Continuar$/).click(); await page.locator('.pr [data-ligar="notion"]').waitFor(); await espera(500); await foto('app-ferramentas'); await pe(page, /^(Pular este passo|Continuar)$/).click();
  // o projeto: um clonado e um que já tinha conversa
  await page.getByText('Você já usou agentes aqui').waitFor(); await page.locator('.pr-marca', { hasText: 'site-antigo' }).click();
  await page.locator('[data-jeito="clonar"]').click(); await page.getByLabel('Endereço do repositório').fill('git@exemplo.test:ana/loja-nova'); await foto('app-clonar'); await page.locator('.pr-form').getByRole('button', { name: 'Clonar', exact: true }).click(); await page.locator('[data-escolhido="loja-nova"]').waitFor(); ok(fs.existsSync(path.join(T, 'Projetos', 'loja-nova', 'src', 'preco.ts')), 'o repositório está na pasta de projetos'); await espera(1200); await foto('app-projeto');
  await app.evaluate(() => { globalThis.__d.msgs.length = 0; }); await pe(page, 'Abrir 2 projetos na Frota').click(); await page.locator('.pr').waitFor({ state: 'detached' }); const perg = await app.evaluate(() => globalThis.__d.msgs.map((m) => `${m.message} ${m.detail ?? ''}`)); ok(perg.length === 1 && perg[0].includes('site-antigo') && !perg[0].includes('loja-nova'), 'uma licença só, e só do que ainda não era da pessoa aqui: ' + JSON.stringify(perg));
  const no = (x) => page.locator('.react-flow__node', { hasText: x }); await no('loja-nova').first().waitFor(); await no('site-antigo').first().waitFor(); await espera(1500); await foto('app-teia');
  // a primeira tarefa roda nele, com o agente que acabou de entrar
  await no('loja-nova').getByRole('button', { name: 'Nova tarefa' }).click(); const d = page.getByRole('dialog', { name: 'Nova tarefa' }); igual(await d.getByLabel('Projeto').inputValue().then((x) => path.basename(x)), 'loja-nova', 'a tarefa nova já vem com o projeto'); await d.locator('label', { hasText: 'Claude Code' }).getByText('Usa a sua conta').waitFor(); await d.locator('textarea').fill('Preço novo\nescrever src/preco.ts 20'); await d.getByRole('button', { name: 'Começar' }).click(); await page.getByText('Pronto para você revisar').first().waitFor(); await espera(700); await foto('app-tarefa');
  igual(g(path.join(T, 'Projetos', 'loja-nova'), 'status', '--porcelain').trim(), '', 'o projeto da pessoa não mudou');
  // de novo: não abre sozinha, e tudo continua lá
  await t.fechar(); t = await lancar(); const p = t.page; await p.locator('.sb-item', { hasText: 'Frota' }).waitFor(); await espera(700); await p.locator('.sb-item', { hasText: 'Frota' }).click(); await p.getByText('Preço novo').first().waitFor(); await espera(900); igual([await p.locator('.pr').count(), await p.locator('.bv-fundo').count()], [0, 0], 'na segunda vez nada abre sozinho'); ok(await p.locator('.react-flow__node', { hasText: 'site-antigo' }).count() >= 1, 'o projeto sem tarefa continua na teia');
  await p.getByRole('button', { name: 'Novo projeto' }).first().click(); await p.locator('.pr').waitFor(); await p.locator('[data-jeito="clonar"]').click(); await p.getByLabel('Endereço do repositório').fill('https://exemplo.test/ana/site'); await p.locator('.pr-form').getByRole('button', { name: 'Clonar', exact: true }).click(); await p.locator('.pr-form .pr-erro').waitFor(); await espera(300); await t.foto('app-erro'); ok(!fs.existsSync(path.join(T, 'Projetos', 'site')) && /not allowed/.test(await p.locator('.pr-form .pr-erro').innerText()), 'endereço que o computador desvia para uma pasta local é recusado, e nada fica para trás');
  await p.getByRole('button', { name: 'Outras opções' }).click(); await p.locator('.pr-jeitos [data-jeito="solto"]').click(); await p.getByRole('dialog', { name: 'Nova tarefa' }).waitFor(); await espera(500); igual(path.basename(await p.getByRole('dialog', { name: 'Nova tarefa' }).getByLabel('Projeto').inputValue()), 'rascunhos', 'agente solto abre a tarefa nova'); ok(fs.existsSync(path.join(T, 'Projetos', 'rascunhos', '.git')), 'agente solto: a pasta de rascunhos nasce com histórico');
} catch (e) { erros.push(String(e.message).split('\n').slice(0, 5).join(' | ')); if (pasta) await t.page.screenshot({ path: `${pasta}/erro.png` }).catch(() => {}); }
await t.fechar();
let sobrou = ''; try { sobrou = execFileSync('pgrep', ['-af', path.basename(T)], { encoding: 'utf8' }); } catch { /* nenhum */ } ok(!sobrou, 'processo vivo depois de fechar: ' + sobrou);
fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 }); console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : 'preparo-app: tudo certo'); process.exit(erros.length ? 1 : 0);
