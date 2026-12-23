/**
 * Por onde começar (0.41): clonar, criar do zero, trazer vários e achar os projetos com conversas (electron/comecar.cjs
 * e projetos() de electron/sessoes.cjs). O Git é o de verdade e os repositórios vêm de um servidor local, com
 * repositório fechado, servidor travado e a conta do GitHub CLI.
 *   node tests/comecar-0.41.cjs
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const { spawn, execFileSync } = require('node:child_process');
const { criarComecar } = require('../electron/comecar.cjs');

const erros = [];
const ok = (nome, c) => { if (!c) erros.push(nome); };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const espera = async (f, ms = 8000) => { const ate = Date.now() + ms; while (Date.now() < ate) { const r = f(); if (r) return r; await dorme(15); } return null; };
const erroDe = async (p) => { try { await p; return ''; } catch (e) { return String(e.message); } };

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-comecar-')), repos = path.join(base, 'servidor'), casa = path.join(base, 'casa');
fs.mkdirSync(casa); fs.mkdirSync(repos);
const g = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
/** Repositório no servidor. Com `kb`, cada arquivo pesa isso: o progresso aparece aos poucos. */
const criar = (nome, kb = 0) => {
  const d = path.join(base, 'fonte', nome); fs.mkdirSync(d, { recursive: true }); g(d, 'init', '-q');
  for (let i = 0; i < 30; i++) fs.writeFileSync(path.join(d, `a${i}.txt`), kb ? require('node:crypto').randomBytes(kb * 1024) : `linha ${i}\n`.repeat(20));
  g(d, 'add', '-A'); g(d, 'commit', '-qm', 'um'); fs.mkdirSync(path.join(repos, path.dirname(nome)), { recursive: true });
  g(base, 'clone', '-q', '--bare', d, path.join(repos, `${nome}.git`));
};

/** O Git por trás de um servidor de verdade. */
function atender(req, res, { devagar = 0 } = {}) {
  const u = new URL(req.url, 'http://x');
  const p = spawn('git', ['http-backend'], { env: { PATH: process.env.PATH, GIT_PROJECT_ROOT: repos, GIT_HTTP_EXPORT_ALL: '1', PATH_INFO: u.pathname, QUERY_STRING: u.search.slice(1), REQUEST_METHOD: req.method, CONTENT_TYPE: req.headers['content-type'] || '', HTTP_CONTENT_ENCODING: req.headers['content-encoding'] || '', GIT_PROTOCOL: req.headers['git-protocol'] || '' } });
  req.pipe(p.stdin); p.stdin.on('error', () => {}); res.on('close', () => p.kill('SIGKILL'));
  let cab = Buffer.alloc(0), aberto = false; const fila = []; let fim = false, indo = false;
  const mandar = async () => { if (indo) return; indo = true; while (fila.length) { const b = fila.shift(); for (let i = 0; i < b.length; i += 32768) { if (res.destroyed) return; res.write(b.subarray(i, i + 32768)); if (devagar) await dorme(devagar); } } indo = false; if (fim) res.end(); };
  p.stdout.on('data', (b) => {
    if (!aberto) { cab = Buffer.concat([cab, b]); const i = cab.indexOf('\r\n\r\n'); if (i < 0) return; aberto = true; const h = {}; let st = 200; for (const l of cab.subarray(0, i).toString().split('\r\n')) { const [k, ...v] = l.split(':'); if (/^status$/i.test(k)) st = parseInt(v.join(':'), 10); else h[k] = v.join(':').trim(); } res.writeHead(st, h); b = cab.subarray(i + 4); }
    if (b.length) { fila.push(b); void mandar(); }
  });
  p.stdout.on('end', () => { fim = true; void mandar(); });
}

(async () => {
  criar('ana/loja', 110); criar('ana/fechado'); criar('ana/pequeno');
  const presos = new Set();
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/ana/fechado')) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="x"' }); res.end(); return; }
    if (req.url.startsWith('/ana/travado')) { presos.add(res); return; }
    if (req.url.startsWith('/ana/caiu')) { req.socket.destroy(); return; }
    atender(req, res, { devagar: req.url.includes('/loja') ? 12 : 0 });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const URLB = `http://127.0.0.1:${srv.address().port}`;

  let lembra = {}; const vistos = [], limpo = {};
  // nada da máquina entra no teste: nem a conta, nem o proxy, nem os atalhos de endereço
  for (const [k, v] of Object.entries(process.env)) if (!/^(GIT_|https?_proxy$|all_proxy$|no_proxy$|SSH_)/i.test(k)) limpo[k] = v;
  const env = () => ({ ...limpo, HOME: casa, GIT_CONFIG_GLOBAL: path.join(casa, '.gitconfig'), GIT_CONFIG_NOSYSTEM: '1' });
  const nova = (x = {}) => criarComecar({ casa, lembrado: () => lembra, guardar: (y) => { lembra = { ...lembra, ...y }; }, env, protocolos: ['http', 'https', 'ssh'], espera: 10, aoMudar: (y) => vistos.push({ ...y }), iniciar: async (d) => { g(d, 'init', '-q'); g(d, 'add', '-A'); g(d, 'commit', '-qm', 'Começo'); }, ...x });
  let c = nova(); const lugar = path.join(casa, 'Projetos');
  ok('o lugar de começo é Projetos', c.onde() === lugar);

  // ---- clonar com progresso
  let r = await c.clonar(`${URLB}/ana/loja.git`);
  ok('clonou', r.estado === 'pronto' && r.root === path.join(lugar, 'loja') && fs.existsSync(path.join(r.root, 'a29.txt')));
  const fases = [...new Set(vistos.map((x) => x.fase))], ord = ['ligando', 'contando', 'baixando', 'montando', 'arquivos'];
  ok(`passou pelas etapas em ordem: ${fases}`, fases.includes('baixando') && fases.join() === ord.filter((x) => fases.includes(x)).join());
  const bx = vistos.filter((x) => x.fase === 'baixando');
  ok('a porcentagem anda para a frente, em vários avisos', new Set(bx.map((x) => x.pct)).size > 4 && bx.every((x, i) => !i || x.pct >= bx[i - 1].pct));
  ok('diz quanto veio e a velocidade', bx.some((x) => /^[\d.,]+ [KM]B, [\d.,]+ [KM]B\/s$/.test(x.peso || '')));
  ok('não ficou marca de clone pela metade', !lembra.fazendo);
  ok('o endereço ficou limpo no projeto', g(r.root, 'config', '--get', 'remote.origin.url').trim() === `${URLB}/ana/loja.git` && !/sshCommand|lowSpeed/i.test(fs.readFileSync(path.join(r.root, '.git', 'config'), 'utf8')));

  // ---- de novo: o mesmo repositório não é baixado outra vez, e outro com o mesmo nome não é tocado
  fs.writeFileSync(path.join(r.root, 'meu.txt'), 'trabalho da pessoa');
  r = await c.clonar(`${URLB}/ana/loja`); ok('o mesmo repositório: abre o que já existe', r.estado === 'pronto' && r.jaTinha === true && fs.existsSync(path.join(r.root, 'meu.txt')));
  fs.mkdirSync(path.join(lugar, 'pequeno')); fs.writeFileSync(path.join(lugar, 'pequeno', 'x.txt'), 'x');
  ok('pasta de outra coisa: recusa', /Já existe uma pasta pequeno/.test(await erroDe(c.clonar(`${URLB}/ana/pequeno`))) && fs.existsSync(path.join(lugar, 'pequeno', 'x.txt')));
  fs.rmSync(path.join(lugar, 'pequeno'), { recursive: true });

  // ---- repositório fechado: responde logo, sem ficar esperando senha
  let t0 = Date.now(); r = await c.clonar(`${URLB}/ana/fechado`);
  ok(`fechado: avisa logo (${Date.now() - t0} ms)`, r.estado === 'erro' && r.fechado === true && Date.now() - t0 < 5000);
  ok('fechado: não deixa pasta', !fs.existsSync(path.join(lugar, 'fechado')));
  r = await c.clonar(`${URLB}/ana/nao-existe`); ok('endereço errado: a mesma resposta', r.estado === 'erro' && r.fechado === true);
  r = await c.clonar(`${URLB}/ana/caiu`); ok(`servidor caiu: diz que foi a ligação`, r.estado === 'erro' && !r.fechado && /ligação com o servidor caiu/.test(r.erro) && !fs.existsSync(path.join(lugar, 'caiu')));

  // ---- servidor travado: cancelar fecha tudo e apaga a pasta
  const p1 = c.clonar(`${URLB}/ana/travado`); await espera(() => presos.size);
  ok('já tem um clone indo: o segundo espera', /Já estou clonando/.test(await erroDe(c.clonar(`${URLB}/ana/pequeno`))));
  const filhos = () => { try { return execFileSync('pgrep', ['-f', `${URLB}/ana/travado`], { encoding: 'utf8' }).trim(); } catch { return ''; } };
  ok('o Git está mesmo esperando', !!filhos());
  t0 = Date.now(); ok('cancelar aceita', c.cancelar()); r = await p1;
  ok(`cancelou na hora (${Date.now() - t0} ms)`, r.estado === 'cancelado' && Date.now() - t0 < 2500);
  ok('cancelar: pasta apagada e nenhum Git sobrando', !fs.existsSync(path.join(lugar, 'travado')) && await espera(() => !filhos(), 3000));
  ok('cancelar sem nada indo não faz nada', c.cancelar() === false);

  // ---- o app fecha no meio
  presos.clear(); const p2 = c.clonar(`${URLB}/ana/travado`); await espera(() => presos.size); c.fechar();
  ok('fechar o app: nada pela metade', !fs.existsSync(path.join(lugar, 'travado')) && await espera(() => !filhos(), 3000)); await p2;
  // ---- caiu a luz no meio: a sobra é reconhecida e refeita; sem a marca, ninguém mexe
  const sobra = path.join(lugar, 'pequeno'); fs.mkdirSync(sobra); g(sobra, 'init', '-q'); c = nova();
  ok('sobra sem marca não é apagada', /Já existe/.test(await erroDe(c.clonar(`${URLB}/ana/pequeno`))) && fs.existsSync(path.join(sobra, '.git')));
  lembra.fazendo = sobra; fs.writeFileSync(path.join(sobra, 'da-pessoa.txt'), 'x');
  ok('sobra com arquivo da pessoa não é apagada', /Já existe/.test(await erroDe(c.clonar(`${URLB}/ana/pequeno`))) && fs.existsSync(path.join(sobra, 'da-pessoa.txt')));
  fs.rmSync(path.join(sobra, 'da-pessoa.txt')); lembra.fazendo = sobra; r = await c.clonar(`${URLB}/ana/pequeno`);
  ok('sobra nossa: refaz o clone', r.estado === 'pronto' && fs.existsSync(path.join(sobra, 'a0.txt')));
  // ---- outro lugar
  lembra.onde = path.join(casa, 'Trabalho'); r = await c.clonar(`${URLB}/ana/pequeno`);
  ok('respeita o lugar escolhido', r.root === path.join(casa, 'Trabalho', 'pequeno') && fs.existsSync(r.root)); delete lembra.onde;
  ok('sem Git: explica', /não está instalado/.test(await erroDe(nova({ env: () => ({ ...env(), PATH: '/nao-existe' }) }).clonar(`${URLB}/ana/pequeno-2`))) && !fs.existsSync(path.join(lugar, 'pequeno-2')));

  // ---- do zero, com o motor da frota de verdade: histórico próprio mesmo se a pasta da pessoa já tem um Git perdido
  g(casa, 'init', '-q'); fs.writeFileSync(path.join(casa, 'diario.txt'), 'coisa da pessoa'); g(casa, 'commit', '-q', '--allow-empty', '-m', 'da pessoa');
  let perguntas = 0; const { criarFrota } = require('../electron/frota.cjs');
  const frota = criarFrota({ DATA: path.join(base, 'dados'), win: false, env, achar: () => null, abrir: () => null, confirmar: async () => { perguntas++; return true; }, aoMudar: () => {} });
  const z = nova({ iniciar: (d) => frota.preparar(d, true) }), nasceu = await z.novo('  Loja da   Ana ');
  ok('do zero: pasta sem acento nem espaço', nasceu === path.join(lugar, 'loja-da-ana') && fs.readFileSync(path.join(nasceu, 'README.md'), 'utf8') === '# Loja da Ana\n');
  ok('do zero: histórico só dele', fs.existsSync(path.join(nasceu, '.git')) && g(nasceu, 'rev-list', '--count', 'HEAD').trim() === '1' && g(nasceu, 'status', '--porcelain').trim() === '' && !g(casa, 'log', '--oneline', '--name-only').includes('README'));
  ok('do zero: não pergunta de novo, e a Frota aceita na hora', perguntas === 0 && (await frota.projeto(nasceu)).pronto === true);
  ok('do zero: nome repetido', /Já existe uma pasta loja-da-ana/.test(await erroDe(z.novo('Loja da Ana'))) && fs.existsSync(path.join(nasceu, 'README.md')));
  ok('do zero: sem nome', /Dê um nome/.test(await erroDe(z.novo('  !!! '))));
  ok('do zero: se o Git falhar, não sobra pasta', /quebrou/.test(await erroDe(nova({ iniciar: async () => { throw new Error('quebrou'); } }).novo('Outra'))) && !fs.existsSync(path.join(lugar, 'outra')));
  // ---- agente solto: a mesma pasta de rascunhos toda vez, sem tocar na que já existia com esse nome
  fs.mkdirSync(path.join(lugar, 'rascunhos')); fs.writeFileSync(path.join(lugar, 'rascunhos', 'da-pessoa.txt'), 'x');
  const so = await z.solto(); ok(`solto: pasta com histórico, sem usar a da pessoa: ${so}`, so === path.join(lugar, 'rascunhos-2') && (await frota.projeto(so)).pronto === true && fs.readdirSync(path.join(lugar, 'rascunhos')).join() === 'da-pessoa.txt');
  ok('solto: a mesma da outra vez', await z.solto() === so && lembra.solto === so);
  fs.rmSync(so, { recursive: true, force: true }); ok('solto: apagada pela pessoa, nasce de novo', await z.solto() === so && fs.existsSync(path.join(so, '.git')));
  // ---- vários de uma pasta
  const v = path.join(casa, 'tudo'); for (const x of ['a', 'grupo/b', 'node_modules/c', 'grupo/fundo/demais/d']) { fs.mkdirSync(path.join(v, x), { recursive: true }); g(path.join(v, x), 'init', '-q'); } fs.mkdirSync(path.join(v, 'solta'));
  const va = await z.achar(v); ok(`vários: acha até dois níveis: ${va.repos.map((x) => x.nome)}`, va.repos.map((x) => `${x.nome}@${x.ramo}`).join() === 'a@main,grupo/b@main' && !va.unico);
  ok('vários: a pasta é um projeto só', (await z.achar(path.join(v, 'a'))).unico === path.join(v, 'a'));

  // ---- repositório fechado do GitHub: usa a conta do GitHub CLI, e a chave não fica escrita em lugar nenhum
  const cert = path.join(base, 'cert.pem'), key = path.join(base, 'key.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=github.com', '-addext', 'subjectAltName=DNS:github.com'], { stdio: 'ignore' });
  const CHAVE = 'chave-de-mentira', pedidos = [];
  const seg = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => { pedidos.push(req.headers.authorization || ''); if (req.headers.authorization !== `Basic ${Buffer.from(`ana:${CHAVE}`).toString('base64')}`) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="GitHub"' }); res.end(); return; } atender(req, res); });
  await new Promise((r2) => seg.listen(0, '127.0.0.1', r2));
  const ponte = http.createServer(); ponte.on('connect', (_q, s) => { const d = net.connect(seg.address().port, '127.0.0.1', () => { s.write('HTTP/1.1 200 ok\r\n\r\n'); d.pipe(s); s.pipe(d); }); d.on('error', () => s.destroy()); s.on('error', () => d.destroy()); });
  await new Promise((r2) => ponte.listen(0, '127.0.0.1', r2));
  const ghDir = path.join(base, "pasta d'água"); fs.mkdirSync(ghDir); const ghF = path.join(ghDir, 'gh');
  fs.writeFileSync(ghF, `#!/bin/sh\necho "$@" >> '${path.join(base, 'gh.txt')}'\ncat > /dev/null\n[ "$3" = get ] && printf 'username=ana\\npassword=${CHAVE}\\n'\nexit 0\n`); fs.chmodSync(ghF, 0o755);
  const envG = () => ({ ...env(), HTTPS_PROXY: `http://127.0.0.1:${ponte.address().port}`, GIT_SSL_CAINFO: cert });
  fs.rmSync(path.join(lugar, 'fechado'), { recursive: true, force: true });
  let pediu = 0; r = await nova({ env: envG }).clonar('ana/fechado');
  ok('GitHub fechado, sem conta: pede para entrar', r.estado === 'erro' && r.fechado === true && !fs.existsSync(path.join(lugar, 'fechado')));
  r = await nova({ env: envG, gh: async () => { pediu++; return ghF; } }).clonar('https://github.com/ana/fechado/tree/main');
  ok(`GitHub fechado, com a conta do gh: clona (${r.erro || r.estado})`, r.estado === 'pronto' && pediu === 1 && fs.existsSync(path.join(lugar, 'fechado', 'a0.txt')));
  let achou = ''; try { achou = execFileSync('grep', ['-rlF', CHAVE, casa], { encoding: 'utf8' }); } catch { /* o grep sai com 1 quando não acha */ }
  ok(`a chave não fica escrita em lugar nenhum: ${achou}`, !achou && !JSON.stringify([lembra, vistos]).includes(CHAVE) && !/github\.com.*helper|credential/i.test(fs.readFileSync(path.join(lugar, 'fechado', '.git', 'config'), 'utf8')));

  srv.closeAllConnections(); srv.close(); seg.closeAllConnections(); seg.close(); ponte.closeAllConnections(); ponte.close();
  console.log(JSON.stringify({ erros }, null, 1)); fs.rmSync(base, { recursive: true, force: true }); process.exit(erros.length ? 1 : 0);
})().catch((e) => { console.error(e); fs.rmSync(base, { recursive: true, force: true }); process.exit(1); });
