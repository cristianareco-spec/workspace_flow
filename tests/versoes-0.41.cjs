/**
 * Agentes em dia (0.41): saber se um agente instalado tem versão nova e atualizar (electron/versoes.cjs, programas.cjs e
 * preparo.cjs). As fontes são um servidor neste computador e os programas são de mentira: nada é baixado nem instalado.
 *   node tests/versoes-0.41.cjs
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { execFile, spawn } = require('node:child_process');
const { numero, maisNova, ambiente, canalDe, comandoDe, criarVersoes, desviar } = require('../electron/versoes.cjs');
const { criarPreparo } = require('../electron/preparo.cjs');
const { LISTA, POR_ID } = require('../electron/programas.cjs');

const erros = [];
const ok = (nome, c) => { if (!c) erros.push(nome); };
const igual = (nome, a, b) => ok(`${nome}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`, JSON.stringify(a) === JSON.stringify(b));
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const espera = async (f, ms = 6000) => { const ate = Date.now() + ms; while (Date.now() < ate) { const r = f(); if (r) return r; await dorme(15); } return null; };
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-versoes-'));

(async () => {
  /* ================= o número da versão ================= */
  for (const [a, b] of [['2.10.0', '2.9.9'], ['2.1.357', '2.1.40'], ['0.180.0', '0.99.3'], ['2.6.7', '2.6'], ['3.0', '2.99.99'], ['2026.12.15', '2026.11.30'], ['1.0.10', '1.0.9']]) ok(`${a} é mais nova que ${b}`, maisNova(a, b) && !maisNova(b, a));
  for (const [a, b] of [['2.1.0', '2.1'], ['2.1.357', '2.1.357'], ['0.180.0', '0.180']]) ok(`${a} e ${b} são a mesma`, !maisNova(a, b) && !maisNova(b, a));
  igual('espaço e linha em volta não atrapalham', numero(' 2.1.357\n'), '2.1.357');
  // pré-versão não conta, e o que não é só número e ponto não é versão
  for (const x of ['2.2.0-beta.1', '1.0.0rc1', '0.181.0-alpha.2', 'v2.1.3', 'latest', '', '2', '2.', '.2', '2..1', '1.2.3.4.5', '99999.1', '1.2.3; rm -rf /', '1.2.3 && curl x', '$(id)', '1.2.3\n4.5.6', '<html>', '１.２.３', null, undefined, 213, {}, ['1.2.3'], '1.'.repeat(5000)]) { igual(`não é versão: ${String(x).slice(0, 20)}`, numero(x), ''); ok(`não gera aviso: ${String(x).slice(0, 20)}`, !maisNova(x, '0.0.1') && !maisNova('9.9.9', x)); }

  /* ================= de onde veio o programa ================= */
  const amb = (plat, x = {}) => ({ plat, arch: 'x64', casa: plat === 'win32' ? 'C:\\Users\\ana' : '/home/ana', env: plat === 'win32' ? { LOCALAPPDATA: 'C:\\Users\\ana\\AppData\\Local', APPDATA: 'C:\\Users\\ana\\AppData\\Roaming' } : {}, real: (f) => x.links?.[f] ?? f, existe: (f) => (x.ha ?? []).includes(f), escreve: () => x.escreve ?? true, json: (f) => x.json?.[f] ?? null, tem: (b) => !(x.sem ?? []).includes(b) });
  const linha = (id, f, plat, x) => { const c = canalDe(id, f, amb(plat, x)); return c ? [c.canal, c.url, comandoDe(c, plat)] : null; };
  const L = (f, alvo) => ({ links: { [f]: alvo } });
  const U = '/home/ana/.local/bin', W = 'C:\\Users\\ana\\AppData\\Local', NPMW = 'C:\\Users\\ana\\AppData\\Roaming\\npm', J = 'https://registry.npmjs.org/';

  // instalador oficial, no Mac e no Linux
  igual('claude nativo', linha('claude', `${U}/claude`, 'linux', L(`${U}/claude`, '/home/ana/.local/share/claude/versions/2.1.340')), ['nativo', 'https://downloads.claude.ai/claude-code-releases/latest', { args: ['update'] }]);
  igual('codex nativo', linha('codex', `${U}/codex`, 'darwin', L(`${U}/codex`, '/home/ana/.codex/packages/standalone/releases/0.170.0-aarch64/bin/codex')), ['nativo', 'https://releases.openai.com/codex/channels/latest', { linha: 'curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh' }]);
  igual('cursor nativo', linha('cursor', `${U}/cursor-agent`, 'linux', L(`${U}/cursor-agent`, '/home/ana/.local/share/cursor-agent/versions/2026.11.02-abcdef1/cursor-agent')), ['nativo', 'https://cursor.com/install', { linha: 'curl -fsS https://cursor.com/install | bash' }]);
  igual('antigravity nativo', linha('antigravity', `${U}/agy`, 'darwin'), ['nativo', 'https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/darwin_amd64.json', { args: ['update'] }]);
  igual('copilot nativo', linha('copilot', `${U}/copilot`, 'linux'), ['nativo', `${J}@github/copilot/latest`, { args: ['update'] }]);
  igual('opencode nativo', linha('opencode', '/home/ana/.opencode/bin/opencode', 'linux'), ['nativo', 'https://opencode.ai/update/api/latest/cli/npm', { args: ['upgrade'] }]);
  igual('aider nativo', linha('aider', `${U}/aider`, 'linux', L(`${U}/aider`, '/home/ana/.local/share/uv/tools/aider-chat/bin/aider')), ['nativo', 'https://pypi.org/pypi/aider-chat/json', { linha: 'curl -LsSf https://aider.chat/install.sh | sh' }]);
  // instalador oficial, no Windows
  igual('claude no Windows', linha('claude', 'C:\\Users\\ana\\.local\\bin\\claude.exe', 'win32'), ['nativo', 'https://downloads.claude.ai/claude-code-releases/latest', { args: ['update'] }]);
  igual('codex no Windows', linha('codex', `${W}\\Programs\\OpenAI\\Codex\\bin\\codex.exe`, 'win32'), ['nativo', 'https://releases.openai.com/codex/channels/latest', { linha: '$env:CODEX_NON_INTERACTIVE=1; irm https://chatgpt.com/codex/install.ps1 | iex' }]);
  igual('codex no Windows, pelo destino da junção', linha('codex', `${W}\\Programs\\OpenAI\\Codex\\bin\\codex.exe`, 'win32', L(`${W}\\Programs\\OpenAI\\Codex\\bin\\codex.exe`, 'C:\\Users\\ana\\.codex\\packages\\standalone\\releases\\0.170.0\\bin\\codex.exe'))?.[0], 'nativo');
  igual('cursor no Windows', linha('cursor', `${W}\\cursor-agent\\cursor-agent.cmd`, 'win32'), ['nativo', 'https://cursor.com/install?win32=true', { linha: "irm 'https://cursor.com/install?win32=true' | iex" }]);
  igual('antigravity no Windows', linha('antigravity', `${W}\\agy\\bin\\agy.exe`, 'win32')?.slice(0, 2), ['nativo', 'https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/windows_amd64.json']);
  igual('copilot no Windows, pelo winget', linha('copilot', `${W}\\Microsoft\\WinGet\\Links\\copilot.exe`, 'win32')?.slice(0, 3), ['nativo', `${J}@github/copilot/latest`, { args: ['update'] }]);
  igual('aider no Windows', linha('aider', 'C:\\Users\\ana\\.local\\bin\\aider.exe', 'win32', { ha: ['C:\\Users\\ana\\AppData\\Roaming\\uv\\tools\\aider-chat'] }), ['nativo', 'https://pypi.org/pypi/aider-chat/json', { linha: 'irm https://aider.chat/install.ps1 | iex' }]);
  igual('aider no Windows, posto pelo pipx: não é este instalador', linha('aider', 'C:\\Users\\ana\\.local\\bin\\aider.exe', 'win32'), null);
  // npm
  const NPM = { claude: '@anthropic-ai/claude-code', codex: '@openai/codex', copilot: '@github/copilot', opencode: '@opencode/cli', gemini: '@google/gemini-cli' };
  for (const [id, pac] of Object.entries(NPM)) {
    const bin = POR_ID.get(id).bin, espero = ['npm', `${J}${pac}/latest`, { linha: `npm install -g ${pac}@latest` }];
    igual(`${id} pelo npm`, linha(id, `/usr/local/bin/${bin}`, 'darwin', L(`/usr/local/bin/${bin}`, `/usr/local/lib/node_modules/${pac}/cli.js`)), espero);
    igual(`${id} pelo npm no Windows`, linha(id, `${NPMW}\\${bin}.cmd`, 'win32', { ha: [`${NPMW}\\node_modules\\${pac.replace('/', '\\')}\\package.json`] }), espero);
    igual(`${id} pelo npm, sem o npm aqui`, linha(id, `/usr/local/bin/${bin}`, 'darwin', { ...L(`/usr/local/bin/${bin}`, `/usr/local/lib/node_modules/${pac}/cli.js`), sem: ['npm'] }), null);
    igual(`${id} pelo npm numa pasta do sistema: o comando pediria senha de administrador`, linha(id, `/usr/bin/${bin}`, 'linux', { ...L(`/usr/bin/${bin}`, `/usr/lib/node_modules/${pac}/cli.js`), escreve: false }), null);
  }
  // Homebrew: a versão é a dele, que pode estar atrás da do instalador
  const BREW = [['claude', 'cask', 'claude-code'], ['claude', 'cask', 'claude-code@latest'], ['codex', 'cask', 'codex'], ['cursor', 'cask', 'cursor-cli'], ['antigravity', 'cask', 'antigravity-cli'], ['copilot', 'cask', 'copilot-cli'], ['opencode', 'formula', 'opencode'], ['aider', 'formula', 'aider']];
  for (const [id, tipo, nome] of BREW) {
    const f = `/opt/homebrew/bin/${POR_ID.get(id).bin}`, alvo = tipo === 'cask' ? `/opt/homebrew/Caskroom/${nome}/1.2.3/bin/x` : `/opt/homebrew/Cellar/${nome}/1.2.3/bin/x`;
    igual(`${id} pelo Homebrew (${nome})`, linha(id, f, 'darwin', L(f, alvo)), ['brew', `https://formulae.brew.sh/api/${tipo}/${nome}.json`, { linha: `brew update && brew upgrade ${tipo === 'cask' ? '--cask ' : ''}${nome}` }]);
  }
  igual('opencode pela lista própria no Homebrew', linha('opencode', '/opt/homebrew/bin/opencode', 'darwin', L('/opt/homebrew/bin/opencode', '/opt/homebrew/Cellar/opencode-v2/2.5.0/bin/opencode')), ['brew', 'https://opencode.ai/update/api/latest/cli/homebrew', { linha: 'brew update && brew upgrade opencode-v2' }]);
  // quem não tem uma fonte certa fica sem aviso
  for (const [porque, id, f, plat, x] of [
    ['programa de dentro do app do Claude', 'claude', '/home/ana/Library/Application Support/Claude/claude-code/2.1.300/claude', 'darwin'],
    ['programa de dentro do app do Codex', 'codex', '/Applications/Codex.app/Contents/Resources/codex', 'darwin'],
    ['pnpm', 'claude', '/home/ana/.local/share/pnpm/claude', 'linux', L('/home/ana/.local/share/pnpm/claude', '/home/ana/.local/share/pnpm/global/5/node_modules/@anthropic-ai/claude-code/cli.js')],
    ['bun', 'codex', '/home/ana/.bun/bin/codex', 'linux', L('/home/ana/.bun/bin/codex', '/home/ana/.bun/install/global/node_modules/@openai/codex/bin/codex.js')],
    ['mise, que guarda cada pacote numa pasta só dele', 'codex', '/home/ana/.local/share/mise/shims/codex', 'linux', L('/home/ana/.local/share/mise/shims/codex', '/home/ana/.local/share/mise/installs/npm-openai-codex/0.1.0/lib/node_modules/@openai/codex/bin/codex.js')],
    ['apt', 'claude', '/usr/bin/claude', 'linux'],
    ['winget do Claude', 'claude', `${W}\\Microsoft\\WinGet\\Links\\claude.exe`, 'win32'],
    ['Gemini pelo Homebrew: a receita foi desativada', 'gemini', '/opt/homebrew/bin/gemini', 'darwin', L('/opt/homebrew/bin/gemini', '/opt/homebrew/Cellar/gemini-cli/0.70.0/bin/gemini')],
    ['pacote antigo do opencode no npm', 'opencode', '/usr/local/bin/opencode', 'linux', L('/usr/local/bin/opencode', '/usr/local/lib/node_modules/opencode-ai/bin/opencode')],
    ['quem trocou o Cursor pelo Grok', 'cursor', `${U}/cursor-agent`, 'linux', L(`${U}/cursor-agent`, '/home/ana/.grok/bin/grok')],
    ['Git e GitHub não são agentes', 'git', '/usr/bin/git', 'linux'],
  ]) igual(`sem aviso: ${porque}`, linha(id, f, plat, x), null);
  // o Claude Code de quem escolheu o canal estável, e o de quem desligou toda atualização
  const nat = L(`${U}/claude`, '/home/ana/.local/share/claude/versions/2.1.340'), CFG = '/home/ana/.claude/settings.json';
  igual('claude no canal estável', linha('claude', `${U}/claude`, 'linux', { ...nat, json: { [CFG]: { autoUpdatesChannel: 'stable' } } })?.[1], 'https://downloads.claude.ai/claude-code-releases/stable');
  igual('claude no canal estável, pelo npm', linha('claude', '/usr/local/bin/claude', 'linux', { ...L('/usr/local/bin/claude', '/usr/local/lib/node_modules/@anthropic-ai/claude-code/cli.js'), json: { [CFG]: { autoUpdatesChannel: 'stable' } } })?.slice(1), [`${J}@anthropic-ai/claude-code/stable`, { linha: 'npm install -g @anthropic-ai/claude-code@stable' }]);
  igual('claude com atualização proibida', linha('claude', `${U}/claude`, 'linux', { ...nat, json: { [CFG]: { env: { DISABLE_UPDATES: '1' } } } }), null);
  igual('claude com a configuração estragada segue o normal', linha('claude', `${U}/claude`, 'linux', { ...nat, json: { [CFG]: 'oi' } })?.[0], 'nativo');
  // o comando é fixo: nenhum canal tem lugar para a versão que veio da internet, e todo endereço é https
  const canais = LISTA.flatMap((p) => (p.emDia ?? []).map((c) => [p.id, c]));
  igual('todos os agentes têm fonte', LISTA.filter((p) => !p.emDia).map((p) => p.id), ['git', 'gh']);
  for (const [id, c] of canais) for (const plat of ['linux', 'darwin', 'win32']) {
    const url = typeof c.fonte === 'function' ? c.fonte(amb(plat)) : c.fonte, cmd = comandoDe({ ...c, url }, plat);
    ok(`${id}: endereço https, sem nada além dele (${url})`, /^https:\/\/[a-z0-9.-]+\/[\w@/.-]+(?:\?win32=true)?$/.test(url));
    ok(`${id}: comando sempre igual, sem buraco (${JSON.stringify(cmd)})`, (cmd.linha ? /^[\w@/.:|&$=;?' -]+$/.test(cmd.linha) && !/undefined|\$\{|function/.test(cmd.linha) : cmd.args.length === 1 && /^(update|upgrade)$/.test(cmd.args[0])) && Object.keys(cmd).length === 1);
  }

  /* ================= o que cada fonte responde ================= */
  // pedaços das respostas de verdade, lidas em 23/12/2026 (tests/versoes-fontes-0.41.cjs lê todas pela internet)
  const ler = (id, f, plat, x) => canalDe(id, f, amb(plat, x)).ler;
  const lerNativo = { claude: ler('claude', `${U}/claude`, 'linux', nat), codex: ler('codex', `${U}/codex`, 'linux', L(`${U}/codex`, '/x/packages/standalone/releases/1/bin/codex')), cursor: ler('cursor', `${U}/cursor-agent`, 'linux', L(`${U}/cursor-agent`, '/x/cursor-agent/versions/1/cursor-agent')), antigravity: ler('antigravity', `${U}/agy`, 'linux'), aider: ler('aider', `${U}/aider`, 'linux', L(`${U}/aider`, '/x/uv/tools/aider-chat/bin/aider')) };
  igual('claude: texto puro', numero(lerNativo.claude('2.1.357\n')), '2.1.357');
  igual('codex: a etiqueta da publicação', numero(lerNativo.codex('{"assets":[],"tag_name":"rust-v0.180.0"}')), '0.180.0');
  igual('codex: publicação de teste não conta', numero(lerNativo.codex('{"tag_name":"rust-v0.181.0-alpha.3"}')), '');
  igual('cursor: a versão escrita no instalador', numero(lerNativo.cursor('DOWNLOAD_URL="https://downloads.cursor.com/lab/2026.12.15-99da7c2/${OS}/${ARCH}/agent-cli-package.tar.gz"')), '2026.12.15');
  igual('cursor: o instalador do Windows', numero(lerNativo.cursor("$version = '2026.12.15-99da7c2'")), '2026.12.15');
  igual('cursor: página no lugar do instalador', numero(lerNativo.cursor('<!DOCTYPE html><title>Cursor 2026.12.15</title>')), '');
  igual('antigravity', numero(lerNativo.antigravity('{"version":"1.6.2","url":"https://x/1.6.2-57/a.tar.gz"}')), '1.6.2');
  igual('aider: PyPI', numero(lerNativo.aider('{"info":{"name":"aider-chat","version":"0.86.2"},"releases":{"0.99.0rc1":[]}}')), '0.86.2');
  const doBrew = (id, tipo, nome) => { const f = `/opt/homebrew/bin/${POR_ID.get(id).bin}`; return ler(id, f, 'darwin', L(f, `/opt/homebrew/${tipo === 'cask' ? 'Caskroom' : 'Cellar'}/${nome}/1/x`)); };
  igual('Homebrew: a versão antes da vírgula', numero(doBrew('antigravity', 'cask', 'antigravity-cli')('{"version":"1.6.2,5702762789470208"}')), '1.6.2');
  igual('Homebrew: cursor', numero(doBrew('cursor', 'cask', 'cursor-cli')('{"version":"2026.12.15-99da7c2"}')), '2026.12.15');
  igual('Homebrew: fórmula', numero(doBrew('aider', 'formula', 'aider')('{"versions":{"stable":"0.86.2","head":"HEAD"}}')), '0.86.2');

  /* ================= perguntar à fonte ================= */
  const pedidos = [], respostas = {}; let maxJuntos = 0, juntos = 0;
  const srv = http.createServer((q, r) => { pedidos.push({ metodo: q.method, url: q.url, h: q.headers }); juntos++; maxJuntos = Math.max(maxJuntos, juntos); r.on('close', () => { juntos--; }); const f = respostas[q.url] ?? respostas['*']; if (!f) { r.writeHead(404); r.end('nada aqui'); } else if (typeof f === 'function') f(q, r); else { r.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'quem=ana' }); r.end(f); } });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const casaDasFontes = `http://127.0.0.1:${srv.address().port}`;
  const buscar = desviar(casaDasFontes, fetch), C = (url, x = {}) => ({ canal: 'nativo', url, ler: (t) => t, args: ['update'], ...x });
  let hoje = new Date(2026, 11, 23, 9, 0), disco = null; const relogio = () => hoje, arq = { ler: () => disco, gravar: (x) => { disco = JSON.stringify(x); } };
  const nova = (x = {}) => criarVersoes({ ...arq, buscar, agora: relogio, espera: 300, ...x });
  const u1 = 'https://fonte.exemplo/um/latest', k1 = '/fonte.exemplo/um/latest'; respostas[k1] = '2.1.357\n';
  let v = nova();
  igual('antes de perguntar não sabe nada', [v.sabida(C(u1)), pedidos.length], ['', 0]);
  igual('pergunta e guarda', [await v.perguntar(C(u1)), v.sabida(C(u1)), pedidos.length], ['2.1.357', '2.1.357', 1]);
  // o pedido: um GET, sem cookie, sem endereço de onde veio e sem nome de ninguém
  const p0 = pedidos[0], cab = JSON.stringify(p0.h).toLowerCase();
  ok(`um GET simples: ${JSON.stringify(p0)}`, p0.metodo === 'GET' && p0.url === k1 && p0.h['user-agent'] === 'trama' && p0.h['accept-language'] === 'en' && !p0.h.cookie && !p0.h.referer && !p0.h.authorization && !p0.h['content-length']);
  ok('nada da pessoa nem do computador no pedido', ![os.userInfo().username, os.hostname(), os.homedir(), 'linux', 'electron'].filter((x) => x.length > 2).some((x) => cab.includes(x.toLowerCase())));
  // uma vez por dia, mesmo fechando e abrindo o app
  await v.perguntar(C(u1)); await nova().perguntar(C(u1)); hoje = new Date(2026, 11, 23, 23, 59); await nova().perguntar(C(u1));
  igual('no mesmo dia pergunta uma vez só, até depois de reabrir', pedidos.length, 1);
  hoje = new Date(2026, 11, 24, 0, 1); respostas[k1] = '2.1.360'; v = nova(); igual('sabe o de ontem enquanto não pergunta', v.sabida(C(u1)), '2.1.357');
  igual('no dia seguinte pergunta de novo', [await v.perguntar(C(u1)), pedidos.length], ['2.1.360', 2]);
  await Promise.all([1, 2, 3].map(() => nova().perguntar(C('https://fonte.exemplo/dois')))); v = nova(); const n0 = pedidos.length; respostas['/fonte.exemplo/tres'] = '1.0.0'; await Promise.all([1, 2, 3].map(() => v.perguntar(C('https://fonte.exemplo/tres')))); igual('três telas perguntando juntas: um pedido', pedidos.length - n0, 1);
  // sem resposta que preste, silêncio: nada de aviso, nada de erro, e só amanhã de novo
  const so = async (nome, resposta, x) => { const u = `https://fonte.exemplo/${encodeURIComponent(nome).slice(0, 30)}`, k = new URL(u); respostas[`/${k.host}${k.pathname}`] = resposta; const n = pedidos.length, w = nova(x), t0 = Date.now(), r = await w.perguntar(C(u, { ler: (t) => JSON.parse(t).version })); await w.perguntar(C(u)); igual(`silêncio: ${nome}`, [r, w.sabida(C(u))], ['', '']); ok(`${nome}: a tentativa que falhou também conta como a do dia`, pedidos.length - n <= 1); return Date.now() - t0; };
  await so('404', (_q, r) => { r.writeHead(404); r.end('{"version":"9.9.9"}'); });
  await so('500', (_q, r) => { r.writeHead(500); r.end('{"version":"9.9.9"}'); });
  await so('página no lugar da resposta', '<html>Entre na rede do hotel</html>');
  await so('JSON sem versão', '{"nome":"x"}'); await so('versão que é uma lista', '{"version":["9.9.9"]}'); await so('versão com comando dentro', '{"version":"9.9.9; rm -rf ~"}'); await so('pré-versão', '{"version":"9.9.9-beta.1"}'); await so('resposta vazia', '');
  await so('leva para outro endereço', (_q, r) => { r.writeHead(302, { Location: `${casaDasFontes}/fonte.exemplo/um/latest` }); r.end(); });
  ok('desvio de endereço não é seguido', !pedidos.slice(-1)[0].url.includes('/um/latest'));
  ok('fonte que não responde: desiste no tempo', await so('lenta', () => {}) < 2500);
  ok('fonte que para no meio: desiste no tempo', await so('para no meio', (_q, r) => { r.writeHead(200); r.write('{"version":'); }) < 2500);
  await so('resposta sem fim', (_q, r) => { r.writeHead(200); const t = setInterval(() => r.write('x'.repeat(65536)), 1); r.on('close', () => clearInterval(t)); }, { maximo: 300_000, espera: 2000 });
  { const w = criarVersoes({ ...arq, buscar: () => Promise.reject(new Error('sem rede')), agora: relogio }); igual('sem rede: silêncio', await w.perguntar(C('https://fonte.exemplo/semrede')), ''); }
  // a fonte caiu hoje, mas ontem disse a versão: a de ontem existe de verdade e continua valendo
  hoje = new Date(2026, 11, 25, 9, 0); respostas[k1] = (_q, r) => { r.writeHead(503); r.end(); }; igual('caiu hoje: vale a que já era conhecida', await nova().perguntar(C(u1)), '2.1.360');
  // computador fora da rede: não tentou, então não gasta a vez do dia
  hoje = new Date(2026, 11, 26, 9, 0); respostas[k1] = '2.1.361'; let ligado = false; v = nova({ ligado: () => ligado }); const n1 = pedidos.length;
  igual('sem rede no computador nem tenta', [await v.perguntar(C(u1)), pedidos.length - n1], ['2.1.360', 0]); ligado = true; igual('a rede voltou: pergunta', [await v.perguntar(C(u1)), pedidos.length - n1], ['2.1.361', 1]);
  // o que está no disco pode ter sido mexido: só número de versão sai de lá
  disco = JSON.stringify({ [u1]: { dia: '2026-12-26', versao: '9.9.9; rm' } }); igual('arquivo mexido não vira versão', nova().sabida(C(u1)), '');
  for (const x of ['', '{', '[]', '"x"', 'null', '{"a":1}']) { disco = x; igual(`arquivo estragado (${x}) não quebra`, nova().sabida(C(u1)), ''); }
  disco = null; await nova().perguntar(C(u1)); ok(`o arquivo guarda só endereço, dia e versão: ${disco}`, Object.entries(JSON.parse(disco)).every(([k, y]) => /^https:/.test(k) && Object.keys(y).every((z) => ['dia', 'versao'].includes(z))));

  /* ================= no computador da pessoa ================= */
  const casa = path.join(base, 'casa'), bin = path.join(casa, '.local', 'bin'), V = path.join(base, 'v'); for (const d of [bin, V]) fs.mkdirSync(d, { recursive: true });
  const env = { ...process.env, PATH: `${bin}:/usr/bin:/bin`, BASE: base, V, B: bin };
  const roteiro = (f, corpo) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `#!/bin/sh\n${corpo}\n`); fs.chmodSync(f, 0o755); };
  const versao = (id, x) => fs.writeFileSync(path.join(V, id), x), rodadas = () => { try { return fs.readFileSync(path.join(base, 'rodou.txt'), 'utf8').trim().split('\n').filter(Boolean); } catch { return []; } };
  /** Um agente de mentira no lugar em que o instalador oficial o põe. `atualiza`: o que faz quando mandam se atualizar. */
  const agente = (id, lugar, v0, atualiza) => {
    const b = POR_ID.get(id).bin, alvo = lugar ? path.join(casa, lugar) : path.join(bin, b); versao(id, v0);
    roteiro(alvo, `case "$1" in --version) echo "$(cat "$V/${id}") (${id})";; auth|status|login|models) echo '{"loggedIn": true} Logged in'; exit 0;; ${atualiza ? `update|upgrade) echo "${id} indo" >> "$BASE/rodou.txt"; ${atualiza}; echo "${id} fim" >> "$BASE/rodou.txt";;` : ''} esac`);
    if (lugar) { fs.rmSync(path.join(bin, b), { force: true }); fs.symlinkSync(alvo, path.join(bin, b)); }
  };
  const achar = (b) => { const f = path.join(bin, b); try { return fs.statSync(f).isFile() ? f : null; } catch { return null; } };
  function montar(x = {}) {
    const avisos = [], abertos = [], usando = {}, A = ambiente({ plat: 'linux', arch: 'x64', casa, env, tem: (b) => !!achar(b) });
    let mem = x.disco ?? null; const versoes = criarVersoes({ ler: () => mem, gravar: (y) => { mem = JSON.stringify(y); }, buscar, agora: relogio, espera: 1500 });
    const p = criarPreparo({
      plat: 'linux', casa, vigia: 40, achar, versoes, canal: (id, f) => canalDe(id, f, A), ocupado: (id) => usando[id] ?? null,
      rodar: (f, a, ms) => new Promise((r) => { const c = execFile(f, a, { timeout: ms, env }, (e, o, s) => r({ cod: e ? (typeof e.code === 'number' ? e.code : -1) : 0, out: `${o}\n${s}` })); c.stdin.end(); }),
      abrir: (id, o) => { const c = spawn(o.file, o.args, { cwd: o.cwd, env, detached: true }); let out = ''; for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; }); const y = { id, ...o, sai: () => out, vivo: true, junto: abertos.some((a) => a.vivo) }; abertos.push(y); c.on('exit', (cod, sinal) => { y.vivo = false; o.aoSair(sinal ? 129 : cod); }); return { kill: () => { setTimeout(() => { try { process.kill(-c.pid, 'SIGKILL'); } catch { /* já saiu */ } }, x.fecha ?? 0); }, write: () => {} }; },
      esquecer: () => {}, aoMudar: (y) => avisos.push(y), ...x,
    });
    return { p, avisos, abertos, usando, de: (id) => p.lista().find((y) => y.id === id), disco: () => mem };
  }
  const F = { claude: '/downloads.claude.ai/claude-code-releases/latest', codex: '/releases.openai.com/codex/channels/latest', opencode: '/opencode.ai/update/api/latest/cli/npm', antigravity: '/antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/linux_amd64.json', copilot: '/registry.npmjs.org/@github/copilot/latest' };
  const zera = () => { fs.rmSync(path.join(base, 'rodou.txt'), { force: true }); pedidos.length = 0; for (const k of Object.keys(respostas)) delete respostas[k]; Object.assign(respostas, { [F.claude]: '2.1.357', [F.opencode]: '{"version":"2.6.7"}', [F.antigravity]: '{"version":"1.6.2"}', [F.copilot]: '{"version":"1.0.129"}' }); };
  const CLAUDE = '.local/share/claude/versions/2.1.340', instalados = () => {
    agente('claude', CLAUDE, '2.1.340', 'sleep 0.25; printf 2.1.357 > "$V/claude"');
    agente('opencode', '.opencode/bin/opencode', '2.5.0', 'sleep 0.25; printf 2.6.7 > "$V/opencode"');
    agente('antigravity', '', '1.6.2', 'exit 9');
    agente('copilot', '', '1.0.100', 'sleep 0.1; printf 1.0.129 > "$V/copilot"');
  };
  zera(); instalados(); hoje = new Date(2026, 11, 27, 9, 0);

  // ---- acha quem tem versão nova, só entre os instalados, sem perguntar da conta
  let t = montar(); await t.p.procurar();
  igual('quem tem versão nova', t.p.lista().filter((x) => x.nova).map((x) => [x.id, x.versao, x.nova]), [['claude', '2.1.340', '2.1.357'], ['opencode', '2.5.0', '2.6.7'], ['copilot', '1.0.100', '1.0.129']]);
  igual('em dia não ganha aviso', [t.de('antigravity').versao, t.de('antigravity').nova], ['1.6.2', undefined]);
  igual('só pergunta por quem está instalado', pedidos.map((x) => x.url).sort(), [F.antigravity, F.claude, F.opencode, F.copilot].sort());
  igual('procurar versão não mexe na situação da conta', t.de('claude').estado, 'procurando');
  await t.p.procurar(); igual('procurar de novo no mesmo dia não pede nada', pedidos.length, 4);
  await t.p.conferir('claude'); igual('a conferência de sempre mantém o aviso', [t.de('claude').estado, t.de('claude').nova], ['pronto', '2.1.357']);
  // opencode: da versão 1 para a 2 é outra coisa, com configuração nova. Isso o trama não oferece com um clique
  versao('opencode', '1.18.4'); await t.p.conferir('opencode'); igual('opencode 1 não é empurrado para o 2', t.de('opencode').nova, undefined); versao('opencode', '2.5.0'); await t.p.conferir('opencode'); igual('opencode 2 recebe o 2 novo', t.de('opencode').nova, '2.6.7');

  // ---- atualizar um: o comando do próprio agente, à vista, e a versão conferida depois
  t.p.rodar('claude', 'atualizar'); ok('atualizar: a tela recebe o terminal', await espera(() => t.de('claude').rodando?.acao === 'atualizar' && t.de('claude').rodando.terminal === t.abertos.at(-1)?.id));
  igual('atualizar: roda o próprio programa, sem shell no meio', [t.abertos.at(-1).file, t.abertos.at(-1).args], [path.join(bin, 'claude'), ['update']]);
  t.p.rodar('claude', 'atualizar'); t.p.rodar('claude', 'instalar'); await dorme(60); igual('segundo clique não abre outro', t.abertos.length, 1);
  // conferir no meio (a janela voltou para a frente) não pode dizer que o agente sumiu
  versao('claude', ''); await t.p.conferir('claude'); igual('no meio da troca ninguém diz que falta o agente', [t.de('claude').estado, t.de('claude').versao], ['pronto', '2.1.340']); versao('claude', '2.1.340');
  ok('atualizar: a versão muda e o aviso some', await espera(() => t.de('claude').versao === '2.1.357' && !t.de('claude').nova && !t.de('claude').rodando)); igual('continua pronto', t.de('claude').estado, 'pronto');
  const antesDoPronto = t.avisos.filter((x) => x.id === 'claude' && x.versao === '2.1.357'); ok('só diz que terminou com a versão nova conferida', antesDoPronto.length > 0 && t.avisos.filter((x) => x.id === 'claude' && x.nova && !x.rodando && !x.fila).every((x) => x.versao === '2.1.340'));

  // ---- atualizar todos: um de cada vez; quem está trabalhando fica, com o motivo; ninguém vai sozinho depois
  zera(); instalados(); t = montar(); hoje = new Date(2026, 11, 28); await t.p.procurar(); t.usando.opencode = { onde: 'frota', nome: 'Arrumar a loja', n: 1 };
  t.p.atualizar(['claude', 'opencode', 'copilot', 'antigravity', 'aider', 'rm', '__proto__']);
  igual('na fila, menos o ocupado e quem não tem versão nova', t.p.lista().filter((x) => x.fila).map((x) => x.id), ['claude', 'copilot']); igual('o ocupado diz por quê', t.de('opencode').ocupado, { onde: 'frota', nome: 'Arrumar a loja', n: 1 });
  ok('os livres terminam', await espera(() => !t.de('claude').nova && !t.de('copilot').nova)); await dorme(150);
  igual('um de cada vez', rodadas(), ['claude indo', 'claude fim', 'copilot indo', 'copilot fim']); igual('o ocupado ficou como estava', [t.de('opencode').versao, t.de('opencode').nova, fs.readFileSync(path.join(V, 'opencode'), 'utf8')], ['2.5.0', '2.6.7', '2.5.0']);
  delete t.usando.opencode; t.p.rondar(); await dorme(300); igual('ficou livre: o motivo some, e nada se atualiza sozinho', [t.de('opencode').ocupado, t.de('opencode').nova, rodadas().length], [undefined, '2.6.7', 4]);
  t.p.rodar('opencode', 'atualizar'); ok('livre: agora o clique vale', await espera(() => t.de('opencode').versao === '2.6.7'));
  // começou a trabalhar enquanto esperava na fila: fica de fora na hora dele
  zera(); instalados(); t = montar(); hoje = new Date(2026, 11, 29); await t.p.procurar(); t.p.atualizar(['claude', 'opencode']); await espera(() => t.de('claude').rodando); t.usando.opencode = { onde: 'terminal', n: 1 };
  ok('ocupou na fila: não atualiza e diz por quê', await espera(() => t.de('claude').versao === '2.1.357' && t.de('opencode').ocupado?.onde === 'terminal' && !t.de('opencode').fila)); igual('ocupou na fila: não rodou', rodadas(), ['claude indo', 'claude fim']);
  t.p.rodar('opencode', 'atualizar'); await dorme(80); igual('ocupado: o clique na linha dele também não passa', [rodadas().length, t.de('opencode').rodando], [2, undefined]);
  // a pessoa está entrando na conta dele: trocar o programa agora derrubaria o login
  { const C = path.join(bin, 'claude'), antes = fs.readFileSync(fs.realpathSync(C), 'utf8'); fs.writeFileSync(fs.realpathSync(C), antes.replace("auth|status|login|models) echo '{\"loggedIn\": true} Logged in'; exit 0;;", "auth) [ \"$2\" = login ] && sleep 20; echo '{\"loggedIn\": false}'; exit 1;;"));
    versao('claude', '2.1.340'); hoje = new Date(2026, 11, 29, 12); t = montar(); await t.p.procurar(); await t.p.conferir('claude'); igual('sem conta também tem versão nova', [t.de('claude').estado, t.de('claude').nova], ['entrar', '2.1.357']);
    t.p.rodar('claude', 'entrar'); t.p.rodar('claude', 'atualizar'); await dorme(60); igual('entrando na conta: espera, e diz por quê', [t.de('claude').ocupado, t.de('claude').rodando?.acao, rodadas().length], [{ onde: 'conta', n: 1 }, 'entrar', 2]);
    t.p.parar('claude'); ok('saiu do login: dá para atualizar', await espera(() => !t.de('claude').ocupado && t.de('claude').nova)); }
  // o agente se atualizou sozinho enquanto esperava: nada a fazer
  zera(); instalados(); t = montar(); hoje = new Date(2026, 11, 30); await t.p.procurar(); t.p.atualizar(['claude', 'copilot']); versao('copilot', '1.0.130'); ok('se atualizou sozinho na fila: some da lista', await espera(() => t.de('copilot').versao === '1.0.130' && !t.de('copilot').nova && !t.de('copilot').fila && !t.de('claude').nova)); igual('se atualizou sozinho: o comando nem roda', rodadas(), ['claude indo', 'claude fim']);
  // tirar da fila e parar no meio
  zera(); instalados(); t = montar(); hoje = new Date(2027, 0, 2); await t.p.procurar(); t.p.atualizar(['claude', 'copilot', 'opencode']); await espera(() => t.de('claude').rodando); t.p.parar('copilot'); igual('saiu da fila', t.de('copilot').fila, undefined); t.p.parar('claude');
  ok('parou no meio: o seguinte entra', await espera(() => t.de('opencode').versao === '2.6.7')); igual('parado volta a ter o aviso, sem erro', [t.de('claude').nova, t.de('claude').rodando, t.de('copilot').nova, t.de('copilot').versao], ['2.1.357', undefined, '1.0.129', '1.0.100']);

  // num Windows antigo o terminal leva um instante para fechar: o seguinte espera, e não há duas instalações ao mesmo tempo
  zera(); instalados(); agente('claude', CLAUDE, '2.1.340', 'sleep 9'); t = montar({ fecha: 600 }); hoje = new Date(2027, 0, 2, 12); await t.p.procurar(); t.p.atualizar(['claude', 'opencode']); await espera(() => t.de('claude').rodando); t.p.parar('claude');
  ok('parou, e o terminal demora a fechar: o seguinte entra depois', await espera(() => t.de('opencode').versao === '2.6.7')); igual('nunca duas instalações juntas', t.abertos.map((y) => [y.id.split('-')[1], y.junto]), [['claude', false], ['opencode', false]]);

  // ---- falhou: o motivo fica à vista, a versão antiga segue valendo e a fila continua
  zera(); instalados(); agente('claude', CLAUDE, '2.1.340', 'echo "sem espaço em disco"; exit 3'); t = montar(); hoje = new Date(2027, 0, 3); await t.p.procurar(); await t.p.conferir('claude'); t.p.atualizar(['claude', 'copilot']);
  ok('falhou: fica o código e o terminal', await espera(() => t.de('claude').rodando?.saiu === 3) && t.abertos[0].sai().includes('sem espaço em disco')); igual('falhou: a versão antiga continua', [t.de('claude').estado, t.de('claude').versao, t.de('claude').nova], ['pronto', '2.1.340', '2.1.357']);
  ok('falhou um: o próximo vai', await espera(() => t.de('copilot').versao === '1.0.129')); t.p.parar('claude'); igual('fechar o terminal limpa a falha', [t.de('claude').rodando, t.de('claude').nova], [undefined, '2.1.357']);
  // terminou sem erro e a versão é a mesma: não é "Pronto"
  agente('claude', CLAUDE, '2.1.340', 'echo "já é a mais nova"'); t.p.rodar('claude', 'atualizar'); ok('terminou bem e não mudou: também é falha', await espera(() => t.de('claude').rodando?.saiu === 1)); igual('não mudou: segue a antiga', t.de('claude').versao, '2.1.340');
  // tentar de novo abre outro terminal e dá certo
  agente('claude', CLAUDE, '2.1.340', 'printf 2.1.357 > "$V/claude"'); t.p.rodar('claude', 'atualizar'); ok('tentar de novo funciona', await espera(() => t.de('claude').versao === '2.1.357' && !t.de('claude').rodando)); ok('cada tentativa tem o seu terminal', new Set(t.abertos.map((x) => x.id)).size === t.abertos.length);
  // quebrou o programa: aí sim falta, e a pessoa pode instalar de novo
  zera(); instalados(); agente('copilot', '', '1.0.100', 'rm -f "$B/copilot"; exit 5'); t = montar(); hoje = new Date(2027, 0, 4); await t.p.procurar(); t.p.rodar('copilot', 'atualizar'); ok('o programa sumiu na troca: diz que falta', await espera(() => t.de('copilot').estado === 'falta' && t.de('copilot').rodando?.saiu === 5 && !t.de('copilot').nova));
  igual('sumiu na troca: em momento nenhum a tela diz que a versão antiga continua', t.avisos.filter((x) => x.id === 'copilot' && x.rodando?.saiu && x.estado !== 'falta').length, 0);
  // travou: depois do limite o trama fecha, conta como falha e segue
  zera(); instalados(); agente('claude', CLAUDE, '2.1.340', 'echo esperando; sleep 60'); t = montar({ trava: 500 }); hoje = new Date(2027, 0, 5); await t.p.procurar(); t.p.atualizar(['claude', 'copilot']); ok('travou: desiste e conta', await espera(() => t.de('claude').rodando?.saiu > 0)); ok('travou: o programa é fechado e o próximo vai', await espera(() => !t.abertos[0].vivo && t.de('copilot').versao === '1.0.129'));
  // quem atualiza pelo npm: o comando vai para o shell, à vista
  zera(); respostas['/registry.npmjs.org/@openai/codex/latest'] = '{"version":"0.180.0"}'; agente('codex', 'node/lib/node_modules/@openai/codex/bin/codex.js', '0.170.0'); roteiro(path.join(bin, 'npm'), 'echo "npm $*" >> "$BASE/rodou.txt"; printf 0.180.0 > "$V/codex"'); t = montar(); hoje = new Date(2027, 0, 6); await t.p.procurar(); igual('codex pelo npm tem versão nova', t.de('codex').nova, '0.180.0'); t.p.rodar('codex', 'atualizar');
  ok('codex pelo npm atualiza', await espera(() => t.de('codex').versao === '0.180.0')); igual('o comando do npm é o da página oficial', rodadas(), ['npm install -g @openai/codex@latest']); ok('a pessoa vê o comando', t.abertos.at(-1).sai().includes('$ npm install -g @openai/codex@latest'));
  // a versão que veio da internet não aparece em comando nenhum, nem quando alguém mexe na resposta
  zera(); instalados(); respostas[F.claude] = '9.9.9"; touch "$BASE/invadiu'; respostas['/registry.npmjs.org/@openai/codex/latest'] = '{"version":"8.8.8"}'; t = montar(); hoje = new Date(2027, 0, 7); versao('codex', '0.170.0'); await t.p.procurar(); igual('resposta mexida não vira aviso', t.de('claude').nova, undefined); t.p.atualizar(['claude', 'codex']); await espera(() => rodadas().length); await espera(() => !t.de('codex').rodando); ok('nem o número certo entra no comando', !JSON.stringify(t.abertos.map((x) => [x.file, x.args, x.nome])).includes('8.8.8') && !fs.existsSync(path.join(base, 'invadiu')));
  // uma vez por dia também quando a conferência é a do app inteiro, e reabrir o app não pergunta de novo
  zera(); instalados(); t = montar(); await t.p.conferirTodos(); igual('conferir os programas não vai à internet', pedidos.length, 0); hoje = new Date(2027, 0, 8); await t.p.procurar(); const quantos = pedidos.length, outra = montar({ disco: t.disco() }); await outra.p.procurar(); igual('reabrir no mesmo dia: sabe sem perguntar', [pedidos.length - quantos, outra.de('claude').nova], [0, '2.1.357']);
  // sem fontes ligadas (testes e desenvolvimento), nada disso existe
  { const s = montar({ versoes: undefined, canal: undefined }); await s.p.procurar(); await s.p.conferir('claude'); igual('sem fontes: nenhum aviso', s.p.lista().filter((x) => x.nova).length, 0); s.p.rodar('claude', 'atualizar'); await dorme(60); igual('sem versão nova não há o que atualizar', s.abertos.length, 0); }
  // fechar o app: nada fica rodando, e a fila não continua
  zera(); instalados(); agente('claude', CLAUDE, '2.1.340', 'sleep 30'); t = montar(); hoje = new Date(2027, 0, 9); await t.p.procurar(); t.p.atualizar(['claude', 'copilot']); await espera(() => t.abertos.length); igual('diz quem está sendo trocado agora', t.p.atualizando(), ['claude']); t.p.fechar(); ok('fechar o app fecha a atualização', await espera(() => t.abertos.every((x) => !x.vivo))); await dorme(200); igual('fechou: a fila para', t.abertos.length, 1);

  srv.closeAllConnections(); srv.close(); fs.rmSync(base, { recursive: true, force: true });
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
