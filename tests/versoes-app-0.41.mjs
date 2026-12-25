/**
 * Agentes em dia no app de verdade (0.41): descobre, avisa, atualiza e confere com --version; o ocupado espera; "Agora não"
 * vale até a próxima versão. Um servidor neste computador faz o papel das fontes, e os agentes, o npm, o brew e o curl são
 * de mentira: nada é baixado nem instalado. Uso: npm run build && xvfb-run -a node tests/versoes-app-0.41.mjs [primeira|ocupado|depois] [pasta das fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { responderCamada } from './apoio/pergunta.mjs';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [qual, pasta] = process.argv.slice(2);
const erros = [], ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`), espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 9000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await f()) return true; await espera(80); } return false; };

/* ---------- as fontes ---------- */
const FONTE = { claude: '/downloads.claude.ai/claude-code-releases/latest', codex: '/registry.npmjs.org/@openai/codex/latest', opencode: '/opencode.ai/update/api/latest/cli/npm', antigravity: `/antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/linux_${process.arch === 'arm64' ? 'arm64' : 'amd64'}.json`, copilot: '/registry.npmjs.org/@github/copilot/latest' };
const novas = { claude: '2.1.357', codex: '0.180.0', opencode: '2.6.7', copilot: '1.0.129' }, pedidos = [];
const srv = http.createServer((q, r) => {
  let corpo = ''; q.on('data', (c) => { corpo += c; }).on('end', () => {
    pedidos.push({ metodo: q.method, url: q.url, h: q.headers, corpo }); const id = Object.keys(FONTE).find((x) => FONTE[x] === q.url);
    if (id === 'antigravity') { r.writeHead(302, { Location: '/desviado.json' }); r.end(); return; } // a fonte manda para outro endereço: não vale
    r.setHeader('Set-Cookie', 'quem=voce; Path=/'); r.end(q.url === '/desviado.json' ? '{"version":"9.9.9"}' : id === 'claude' ? novas.claude : JSON.stringify({ version: novas[id] }));
  });
});
await new Promise((r) => { srv.listen(0, '127.0.0.1', r); });

/* ---------- um computador de mentira ---------- */
function casa(tem) {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-versoes-app-')), bin = path.join(T, 'bin'), V = path.join(T, 'v'), ud = path.join(T, 'dados'), rodou = path.join(T, 'rodou.txt'); for (const d of ['bin', 'v', 'tmp']) fs.mkdirSync(path.join(T, d));
  const escreve = (f, txt) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `#!/bin/sh\n${txt}\n`, { mode: 0o755 }); }, atalho = (de, para) => { fs.mkdirSync(path.dirname(para), { recursive: true }); fs.symlinkSync(de, para); };
  const resto = `exec "${process.execPath}" "${raiz}/tests/apoio/agente-falso.cjs" "$@"`, anota = (x) => `echo "${x}" >> "${rodou}"`;
  /** O agente no lugar em que o instalador dele o põe. `troca`: o que ele faz quando mandam se atualizar. */
  const agente = (id, nome, lugar, versao, troca = '') => { fs.writeFileSync(path.join(V, id), versao); const f = path.join(T, lugar); escreve(f, `case "$1" in\n--version) echo "$(cat "${V}/${id}")"; exit 0;;\nauth|status|models|login) echo '{"loggedIn": true} Logged in'; exit 0;;\nupdate|upgrade) ${anota(`${nome} $1`)}; ${troca}\nexit 0;;\nesac\n${resto}`); atalho(f, path.join(bin, nome)); };
  if (tem.claude) { // como o de verdade: cada versão é um arquivo, e atualizar troca o atalho
    const versoes = path.join(T, '.local/share/claude/versions'), meu = path.join(T, '.local/bin/claude');
    escreve(path.join(versoes, '2.1.340'), `case "$1" in\n--version) echo "$(basename "$(readlink -f "$0")") (Claude Code)"; exit 0;;\nauth) echo '{"loggedIn": true}'; exit 0;;\nupdate) ${anota('claude update')}; echo "Current version: 2.1.340"; echo "Checking for updates to latest version..."; sleep 5; cp "$(readlink -f "$0")" "${versoes}/2.1.357"; ln -sf "${versoes}/2.1.357" "${meu}"; echo "Successfully updated from 2.1.340 to version 2.1.357"; exit 0;;\nesac\n${resto}`);
    atalho(path.join(versoes, '2.1.340'), meu); atalho(meu, path.join(bin, 'claude'));
  }
  if (tem.codex) agente('codex', 'codex', 'node/lib/node_modules/@openai/codex/bin/codex.js', '0.170.0');
  if (tem.opencode) agente('opencode', 'opencode', '.opencode/bin/opencode', '2.5.0', tem.opencode === 'falha' ? 'echo "Baixando..."; sleep 1; echo "Error: sem espaço no disco"; exit 4' : `sleep 2; printf 2.6.7 > "${V}/opencode"`);
  if (tem.antigravity) agente('antigravity', 'agy', '.local/bin/agy', '1.6.0', 'exit 9'); if (tem.copilot) agente('copilot', 'copilot', '.local/bin/copilot', '1.0.129', 'exit 9');
  // nenhum comando de instalar deste teste chega ao de verdade: estes vêm antes de todos no PATH
  escreve(path.join(bin, 'npm'), `${anota('npm $*')}\n[ "$*" = "install -g @openai/codex@latest" ] || exit 9\nsleep 1; printf 0.180.0 > "${V}/codex"; echo "changed 1 package in 1s"`); for (const x of ['brew', 'curl', 'npx', 'uv', 'winget']) escreve(path.join(bin, x), `${anota(`${x} $*`)}\nexit 9`);
  for (const x of ['git', 'node', 'sh', 'bash', 'sed', 'cat', 'sleep', 'cp', 'ln', 'env', 'uname', 'ls', 'which', 'dirname', 'basename', 'readlink', 'mkdir', 'rm', 'grep', 'tr']) { let f = ''; try { f = execFileSync('which', [x], { encoding: 'utf8' }).trim(); } catch { /* não tem aqui */ } if (f && !fs.existsSync(path.join(bin, x))) fs.symlinkSync(f, path.join(bin, x)); }
  const proj = path.join(T, 'obras', 'loja'), g = (...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', ...a], { cwd: proj, stdio: 'ignore' }); fs.mkdirSync(proj, { recursive: true }); fs.writeFileSync(path.join(proj, 'a.txt'), 'oi\n'); g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-qm', 'inicio');
  const lancar = async () => {
    const env = { ...process.env, HOME: T, TMPDIR: path.join(T, 'tmp'), SHELL: '/bin/sh', PATH: bin, TRAMA_FONTES: `http://127.0.0.1:${srv.address().port}`, npm_config_registry: 'http://127.0.0.1:9', npm_config_prefix: path.join(T, 'npm') };
    const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--lang=pt-BR', '--user-data-dir=' + ud], timeout: 40000, env }), p = await app.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
    await app.evaluate(({ BrowserWindow, dialog, shell }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1440, 900); w.focus(); globalThis.__d = { msgs: [], resposta: 0 }; dialog.showMessageBox = async (...a) => { globalThis.__d.msgs.push(a.at(-1)); return { response: 0 }; }; shell.openExternal = async () => {}; }); await responderCamada(app);
    return { app, p, card: p.locator('.aed'), foto: async (n) => { if (pasta) { await espera(450); await p.screenshot({ path: `${pasta}/${n}.png` }); } }, fechar: async () => { await Promise.race([app.close().catch(() => {}), espera(6000).then(() => app.process().kill('SIGKILL'))]); await espera(400); } };
  };
  const diz = (nome) => execFileSync(path.join(bin, nome), ['--version'], { encoding: 'utf8', env: { ...process.env, PATH: bin } }).trim(), rodadas = () => { try { return fs.readFileSync(rodou, 'utf8').trim().split('\n').filter(Boolean); } catch { return []; } };
  const fim = () => { let sobrou = ''; try { sobrou = execFileSync('pgrep', ['-af', path.basename(T)], { encoding: 'utf8' }); } catch { /* nenhum */ } ok(!sobrou, 'processo vivo depois de fechar: ' + sobrou); fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 }); };
  return { T, bin, ud, proj, lancar, diz, rodadas, fim };
}
const entra = async (p) => { await p.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await p.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await p.getByRole('heading', { name: 'O que você quer fazer primeiro?' }).waitFor(); }, depois = (p) => p.getByRole('button', { name: 'Continuar depois' }).click();
const titulo = (t) => t.card.getByRole('heading').innerText(), anda = (t) => t.card.locator('[data-anda]').evaluateAll((l) => l.map((x) => `${x.dataset.programa} ${x.dataset.anda}`)), bot = (t, n) => t.card.getByRole('button', { name: n, exact: true }), ateTitulo = (t, x, ms) => ate(async () => (await t.card.count()) && (await titulo(t).catch(() => '')) === x, ms);
const recusa = (p, f, x) => p.evaluate(([y, z]) => { const m = { terminal: () => window.trama.term.start('outro', { preset: 'claude' }), frota: () => window.trama.frota.criar({ root: z, pedido: 'oi', agente: 'claude' }), conversa: () => window.trama.agents.run({ id: 'x', agent: 'claude', prompt: 'oi' }) }; return m[y]().then(() => 'abriu', (e) => String(e.message)); }, [f, x]);

const casos = {
  /** Conta nova: o aviso espera as boas-vindas; atualiza os dois, um de cada vez; some e não volta ao reabrir. */
  async primeira() {
    const c = casa({ claude: 1, opencode: 1, antigravity: 1, copilot: 1 }); let t = await c.lancar();
    try {
      await entra(t.p); ok(await ate(() => pedidos.length >= 4, 15000), `procura sozinho: ${pedidos.length} pedidos`); await espera(3500); igual(await t.card.count(), 0, 'com as boas-vindas abertas, o cartão espera');
      // o que saiu deste computador: um GET por agente instalado, sem nada da pessoa
      igual(pedidos.map((x) => x.url).sort(), [FONTE.claude, FONTE.opencode, FONTE.antigravity, FONTE.copilot].sort(), 'só as fontes dos quatro instalados, uma vez cada, sem seguir o desvio'); igual(pedidos.filter((x) => x.metodo !== 'GET' || x.corpo).length, 0, 'só GET, sem corpo');
      if (pasta) console.log('cabeçalhos:', JSON.stringify(pedidos[0].h)); igual([...new Set(pedidos.map((x) => `${x.h['user-agent']} ${x.h['accept-language']}`))], ['trama en'], 'nem o idioma do computador vai junto'); const tudo = JSON.stringify(pedidos).toLowerCase(); for (const x of ['cookie', 'authorization', 'referer', 'origin":', 'ana@', '"ana', c.T.toLowerCase(), os.hostname().toLowerCase(), '2.1.340', '2.5.0']) ok(!tudo.includes(x), `o pedido não leva "${x}"`);
      await depois(t.p); ok(await ateTitulo(t, '2 agentes têm versão nova', 9000), 'o cartão aparece com a tela livre'); igual(await anda(t), ['claude livre', 'opencode livre'], 'só quem tem versão nova: em dia e desviado ficam de fora'); igual(await t.p.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, 'a página não ganha barra de rolagem'); await t.foto('app-aviso');
      await bot(t, 'Atualizar todos').click(); ok(await ate(async () => (await anda(t)).join() === 'claude indo,opencode fila'), 'um de cada vez: ' + await anda(t)); await t.foto('app-atualizando');
      // no meio da troca ninguém abre o agente, e fechar o app pergunta antes
      for (const f of ['terminal', 'frota', 'conversa']) ok((await recusa(t.p, f, c.proj)).includes('está sendo atualizado agora'), `${f}: não abre no meio da troca`);
      await t.app.evaluate(({ BrowserWindow }) => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = 1; BrowserWindow.getAllWindows()[0].close(); }); await espera(1000); igual(await t.app.evaluate(({ BrowserWindow }) => { globalThis.__d.resposta = 0; return [globalThis.__d.msgs.map((m) => [m.message, !!m.protegida]), BrowserWindow.getAllWindows().length]; }), [[['Um agente está sendo atualizado.', true]], 1], 'fechar no meio pergunta, e dá para voltar');
      ok(await ateTitulo(t, 'Tudo em dia', 15000), 'termina: ' + (await t.card.innerText().catch(() => 'sem cartão'))); await t.foto('app-em-dia'); igual([c.diz('claude'), c.diz('opencode'), c.rodadas()], ['2.1.357 (Claude Code)', '2.6.7', ['claude update', 'opencode upgrade']], 'os programas mudaram de verdade, com o comando de cada um'); ok(await ate(async () => !(await t.card.count()), 9000), 'e o cartão sai sozinho');
      await t.fechar(); const antes = pedidos.length; t = await c.lancar(); await t.p.locator('.sb-item', { hasText: 'Ajuda' }).waitFor(); await espera(13000); igual([await t.card.count(), pedidos.length - antes], [0, 0], 'reabrir: nem aviso, nem pedido novo no mesmo dia');
      await t.p.locator('.sb-item', { hasText: 'Ajuda' }).click(); await t.p.getByRole('button', { name: 'Preparar os agentes' }).click(); const linha = t.p.locator('.pr [data-programa="claude"][data-estado="pronto"]'); await linha.waitFor(); ok(await linha.getByText('Versão 2.1.357', { exact: true }).isVisible() && await linha.getByText('Pronto', { exact: true }).isVisible() && !await t.p.locator('.pr').getByRole('button', { name: /^Atualizar/ }).count(), 'a janela diz a versão nova, e não há o que atualizar'); await t.foto('app-janela');
    } catch (e) { await falhou(t, e); }
    await t.fechar(); c.fim();
  },
  /** Tarefa viva na Frota e terminal aberto seguram a atualização, com o motivo. Soltou, a pessoa decide. */
  async ocupado() {
    const c = casa({ claude: 1, codex: 1, opencode: 1 }), t = await c.lancar();
    try {
      await entra(t.p); await depois(t.p); const id = await t.p.evaluate((root) => window.trama.frota.criar({ root, pedido: 'Arrumar a página de pagamento\nescrever a.txt novo', agente: 'claude' }).then((x) => x.id), c.proj); await t.p.evaluate((cwd) => window.trama.term.start('card-codex', { preset: 'codex', cwd }), c.proj);
      ok(await ateTitulo(t, '3 agentes têm versão nova', 20000), 'o cartão aparece'); igual(await anda(t), ['claude esperando', 'codex esperando', 'opencode livre'], 'quem trabalha espera'); const txt = (await t.card.innerText()).replace(/\s+/g, ' '); ok(txt.includes('Aberto na tarefa “Arrumar a página de pagamento”') && txt.includes('Aberto num terminal do quadro'), 'com o motivo de cada um: ' + txt); await t.foto('app-ocupado');
      await bot(t, 'Atualizar todos').click(); ok(await ateTitulo(t, '2 agentes ficaram esperando', 12000), 'atualiza só o livre'); igual([c.rodadas(), c.diz('claude'), c.diz('codex'), c.diz('opencode')], [['opencode upgrade'], '2.1.340 (Claude Code)', '0.170.0', '2.6.7'], 'os ocupados ficaram como estavam'); await t.foto('app-esperando');
      // fechou o terminal: libera, e continua esperando o clique
      await t.p.evaluate(() => window.trama.term.stop('card-codex')); ok(await ate(async () => (await anda(t))[1] === 'codex livre', 9000), 'fechou o terminal: ficou livre'); await espera(3500); igual(c.rodadas().length, 1, 'livre não é licença: ninguém se atualiza sozinho');
      await bot(t, 'Atualizar todos').click(); ok(await ateTitulo(t, 'Claude Code ficou esperando', 12000), 'o Codex vai, o Claude Code segue esperando'); igual([c.rodadas().at(-1), c.diz('codex')], ['npm install -g @openai/codex@latest', '0.180.0'], 'pelo npm, porque veio do npm');
      // parou a tarefa: livre. Digitado num terminal comum: ocupado de novo
      await t.p.evaluate((x) => window.trama.frota.parar(x), id); ok(await ateTitulo(t, 'Claude Code tem versão nova', 9000), 'parou a tarefa: ficou livre'); await t.p.evaluate((cwd) => window.trama.term.start('comum', { preset: 'shell', cwd }).then(() => window.trama.term.write('comum', "bash -c 'exec -a claude sleep 6'\r")), c.proj); ok(await ate(async () => (await anda(t))[0] === 'claude esperando', 9000), 'aberto num terminal comum também conta'); ok(await ate(async () => (await anda(t))[0] === 'claude livre', 14000), 'e saiu dele: livre'); igual(c.diz('claude'), '2.1.340 (Claude Code)', 'sem clique, segue na de antes');
    } catch (e) { await falhou(t, e); }
    await t.fechar(); c.fim();
  },
  /** "Agora não" vale até a próxima versão, e a falha mostra o motivo com a versão antiga funcionando. */
  async depois() {
    const c = casa({ claude: 1, opencode: 'falha' }); let t = await c.lancar();
    try {
      await entra(t.p); await depois(t.p); ok(await ateTitulo(t, '2 agentes têm versão nova', 20000), 'o cartão aparece'); await bot(t, 'Agora não').click(); ok(await ate(async () => !(await t.card.count())), 'agora não: sai'); await t.fechar(); igual(c.rodadas(), [], 'e nada foi atualizado');
      // no dia seguinte saiu mais uma versão, só do opencode
      const arq = path.join(c.ud, 'versoes.json'), guardado = JSON.parse(fs.readFileSync(arq, 'utf8')); igual(Object.values(guardado).map((x) => Object.keys(x).sort()), [['dia', 'versao'], ['dia', 'versao']], 'o arquivo guarda só dia e versão de cada fonte'); for (const x of Object.values(guardado)) x.dia = '2000-01-01'; fs.writeFileSync(arq, JSON.stringify(guardado)); novas.opencode = '2.7.0'; const antes = pedidos.length;
      t = await c.lancar(); ok(await ateTitulo(t, 'opencode tem versão nova', 20000), 'a próxima versão avisa, só com o agente dela'); igual(pedidos.length - antes, 2, 'um pedido por fonte no dia novo'); ok((await t.card.innerText()).includes('2.7.0'), 'de qual para qual'); await t.foto('app-um');
      // viu e não clicou em nada: guardado como visto, e a próxima abertura não insiste
      ok(await ate(() => t.p.evaluate(() => localStorage.getItem('trama-em-dia')?.includes('2.7.0')), 9000), 'cinco segundos à vista contam como visto: ' + await t.p.evaluate(() => document.hasFocus()));
      await bot(t, 'Atualizar').click(); ok(await ateTitulo(t, 'opencode não atualizou', 12000), 'a falha aparece'); ok((await t.card.innerText()).includes('Continua na 2.5.0') && c.diz('opencode') === '2.5.0', 'a versão antiga continua funcionando'); await t.foto('app-falha');
      await bot(t, 'Ver o motivo').click(); const linha = t.p.locator('.pr [data-programa="opencode"]'); await linha.locator('.xterm-rows').getByText('sem espaço no disco').waitFor(); ok(await linha.getByText('Não atualizou. A versão 2.5.0 continua funcionando').isVisible() && await linha.getByRole('button', { name: /^Tentar de novo/ }).isVisible(), 'o motivo e o caminho de volta'); await t.foto('app-motivo');
    } catch (e) { await falhou(t, e); }
    await t.fechar(); c.fim();
  },
};
async function falhou(t, e) { erros.push(String(e.message).split('\n').slice(0, 5).join(' | ')); if (pasta) await t.p.screenshot({ path: `${pasta}/erro.png` }).catch(() => {}); }
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n) await f();
srv.closeAllConnections(); srv.close(); console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : `versoes-app${qual ? ` (${qual})` : ''}: tudo certo`); process.exit(erros.length ? 1 : 0);
