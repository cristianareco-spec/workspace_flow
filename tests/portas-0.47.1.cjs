// 0.47.1 · Nenhuma porta do programa atende sem conferir quem chama, e nenhum arquivo abre o Git por fora de electron/git-seguro.cjs.
// Lê o código e prova a trava com um Electron de mentira. Uso: node tests/portas-0.47.1.cjs
const fs = require('node:fs'), path = require('node:path');
const RAIZ = process.env.TRAMA_RAIZ || path.join(__dirname, '..'), PASTA = path.join(RAIZ, 'electron');
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c) erros.push(m); }, arquivos = fs.readdirSync(PASTA, { recursive: true }).map(String).filter((f) => f.endsWith('.cjs')).map((f) => [f.replace(/\\/g, '/'), fs.readFileSync(path.join(PASTA, f), 'utf8')]);
const main = fs.readFileSync(path.join(PASTA, 'main.cjs'), 'utf8');

/* 1. a trava central vem antes da primeira porta */
const trava = main.indexOf('fecharPortas(ipcMain'), primeira = main.search(/ipcMain\.(?:handle|on)\(|\.setup\(/);
ok(trava > 0 && trava < primeira, 'main.cjs fecha as portas antes de registrar a primeira');
const P = fs.existsSync(path.join(PASTA, 'porta-principal.cjs')) ? require(path.join(PASTA, 'porta-principal.cjs')) : null;

/* 2. as que ficam de fora da trava (outras janelas) conferem por conta própria, no começo da função */
const CONFERE = /\bfromBar\(|\btrusted\(|\bsender\b|\bsenderFrame\b|\bdona?\(/;
/** Funções que outro arquivo recebe já conferindo o remetente. Porta nova com função solta: ponha a conferência nela, e o nome aqui. */
const PRONTAS = { estado: 'permissoes.cjs', ouveUso: 'permissoes.cjs' };
let vistas = 0;
for (const [f, s] of arquivos) for (const m of s.matchAll(/\b(?:ipcMain|ipcReal)\.(?:handle|on|once|handleOnce)(?:\?\.)?\(\s*(['"`])([^'"`]+)\1\s*,\s*/g)) {
  if (/^sistema\//.test(f)) continue; // lê o código dos projetos da pessoa: não registra porta nenhuma
  vistas++; if (!(P?.DE_OUTRAS ?? /./).test(m[2])) continue;
  const corpo = s.slice(m.index + m[0].length, m.index + m[0].length + 420), solta = /^([A-Za-z_$][\w$]*)\s*\)/.exec(corpo)?.[1] ?? /^\(e[^)]*\)\s*=>\s*\{?\s*(?:e\.returnValue = )?([\w$]+)\(e/.exec(corpo)?.[1];
  const onde = solta && PRONTAS[solta] === f ? s.slice(s.search(new RegExp(`(?:const|function|async function) ${solta}\\b`))).slice(0, 700) : corpo;
  ok(CONFERE.test(onde), `${f}: a porta "${m[2]}" não confere quem chama`);
}
ok(vistas > 100, `achou as portas do programa (${vistas})`);
for (const [f, s] of arquivos) ok(!/ipcMain\.(?:addListener|prependListener|handleOnce|once)\(/.test(s), `${f}: registra porta por um jeito que a trava não cobre`);

/* 3. a trava, com um Electron de mentira */
if (P) {
  const feitas = {}, ipc = { handle: (c, f) => { feitas[c] = f; }, on: (c, f) => { feitas[c] = f; } }, wc = {}, win = { webContents: wc, isDestroyed: () => false }, pagina = require('node:url').pathToFileURL(P.PAGINA).href; let dona = win;
  P.fecharPortas(ipc, { getMain: () => dona }); ipc.handle('ai:x', () => 'atendeu'); ipc.on('state:x', (e) => { e.returnValue = 'atendeu'; }); ipc.handle('nav:x', () => 'atendeu');
  const chama = (e) => { let a; try { a = feitas['ai:x'](e); } catch (x) { a = x.message; } feitas['state:x'](e); return [a, e.returnValue].join(); };
  const quadro = { parent: null, url: pagina };
  ok(chama({ sender: wc, senderFrame: quadro }) === 'atendeu,atendeu', 'a página do trama é atendida'); ok(chama({ sender: wc, senderFrame: { parent: null, url: `${pagina}?x=1#y` } }) === 'atendeu,atendeu', 'com qualquer final');
  for (const [m, e] of [['outra janela', { sender: {}, senderFrame: quadro }], ['um quadro de dentro', { sender: wc, senderFrame: { parent: quadro, url: pagina } }], ['sem quadro (já saiu)', { sender: wc, senderFrame: null }], ['outra página', { sender: wc, senderFrame: { parent: null, url: 'https://golpe.exemplo/dist/app.html' } }], ['outro arquivo', { sender: wc, senderFrame: { parent: null, url: 'file:///tmp/app.html' } }], ['o mesmo nome num servidor', { sender: wc, senderFrame: { parent: null, url: pagina.replace('file:///', 'file://golpe/') } }]]) ok(chama(e) === 'Sem permissão.,', `${m}: recusa`);
  dona = null; ok(chama({ sender: wc, senderFrame: quadro }) === 'Sem permissão.,', 'sem janela: recusa'); ok(feitas['nav:x']({}) === 'atendeu', 'as de outras janelas passam, e conferem no arquivo delas');
  ok(['http://a.b/', 'https://a.b/', 'mailto:a@b.c'].every(P.paraFora) && !['file:///x', 'ms-settings:x', 'javascript:1', 'search-ms:query', '\\\\servidor\\x', '', null].some(P.paraFora), 'para fora: http, https e mailto');
  const dist = path.dirname(P.PAGINA), u = require('node:url').pathToFileURL; ok(P.dentro(u(P.PAGINA).href, [dist]) && !P.dentro(u(path.join(dist, '..', 'package.json')).href, [dist]) && !P.dentro(`${u(dist).href}/../package.json`, [dist]) && !P.dentro(`${u(dist).href}/%2e%2e/package.json`, [dist]) && !P.dentro(u(`${dist}-falsa/x`).href, [dist]) && !P.dentro('file://servidor/x', ['/']), 'o que está dentro da pasta do app');
}

/* 4. o Git só abre pelo git-seguro. Os que faltam estão nas mãos de outras pessoas, e têm trava parcial própria */
const FALTAM = { 'comecar.cjs': 'clone: ainda não há configuração do projeto, só as travas fixas', 'frota.cjs': 'ls-files, com as duas travas escritas ali' };
for (const [f, s] of arquivos) { if (f === 'git-seguro.cjs') continue; for (const m of s.matchAll(/\b(?:execFile|execFileSync|spawn|spawnSync|exec|execSync)\(\s*(['"`])git\b\1?\s*,?\s*(.{0,20})/g)) ok(FALTAM[f] || /^[gp]\.args/.test(m[2]), `${f}: abre o Git sem passar por git-seguro (${m[0]})`); }
console.log(erros.length ? `portas: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `portas: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
