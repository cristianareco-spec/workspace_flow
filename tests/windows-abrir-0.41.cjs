/**
 * Windows: abrir um agente instalado pelo npm (codex.cmd, claude.cmd). Quem lê a linha é o cmd.exe, e ele não entende \" :
 * com as aspas trocadas ele responde que '"...codex.cmd"' não é reconhecido, e o agente aparece como se não existisse.
 * Aqui o computador finge ser Windows, e a linha é montada como o Node, o terminal e o cmd.exe fazem lá.
 *   node tests/windows-abrir-0.41.cjs
 */
Object.defineProperty(process, 'platform', { value: 'win32' }); process.env.ComSpec = 'C:\\Windows\\system32\\cmd.exe';
const fs = require('node:fs'), path = require('node:path');
const { lancar, paraTerminal } = require('../electron/caminhos.cjs');
const { criarPreparo } = require('../electron/preparo.cjs');
const erros = [], ok = (nome, c) => { if (!c) erros.push(nome); };

/** O Node no Windows: cada argumento com espaço ou aspas ganha aspas em volta, e as de dentro viram \". */
const doNode = (file, args, o = {}) => [file, ...args].map((a) => (o.windowsVerbatimArguments || !/[\s"]/.test(a) ? a : `"${a.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`)).join(' ');
/** O terminal (node-pty): um texto vai como está; numa lista, toda aspa vira \". */
const doTerminal = (file, args) => (typeof args === 'string' ? `${file} ${args}` : [file, ...args].map((a) => { const x = a.replace(/(\\*)"/g, '$1$1\\"'); return /\s/.test(a) && !(a[0] === '"' && a.at(-1) === '"') ? `"${x}"` : x; }).join(' '));
/** O cmd.exe com /s: tira a primeira e a última aspa e roda o que sobrou. Devolve o programa e o resto do último comando. */
function cmd(linha) {
  const m = /^(\S+) \/d \/s \/c (.*)$/.exec(linha); if (!m) return { linha };
  const x = m[2].startsWith('"') ? m[2].slice(1).replace(/"(?!.*")/, '') : m[2], c = x.split(/ & (?=(?:[^"]*"[^"]*")*[^"]*$)/).at(-1), p = /^"([^"]*)"(.*)$/.exec(c) ?? /^(\S+)(.*)$/.exec(c);
  return { programa: p?.[1], resto: p?.[2].trim(), linha };
}

const CASA = 'C:\\Users\\Ana Maria\\AppData\\Roaming\\npm';
for (const f of [`${CASA}\\codex.cmd`, 'C:\\npm\\claude.cmd', 'C:\\Users\\Ana & Zé\\npm\\gemini.bat'])
  for (const [args, resto] of [[['--version'], '--version'], [['login', 'status'], 'login status'], [['exec', '-m', 'gpt 5'], 'exec -m "gpt 5"'], [[], '']]) {
    const [c, a, o] = lancar(f, args), n = cmd(doNode(c, a, o)); ok(`o app abre ${f} ${args.join(' ')}: ${n.linha}`, n.programa === f && n.resto === resto);
    if (typeof paraTerminal !== 'function') { ok('o terminal também precisa da linha num texto só', false); continue; }
    const t = cmd(doTerminal(...paraTerminal(f, args))); ok(`o terminal abre ${f} ${args.join(' ')}: ${t.linha}`, t.programa === f && t.resto === resto);
  }
// a resposta vem em UTF-8: sem isto os acentos chegam trocados
ok('a saída do .cmd é lida em UTF-8', /chcp 65001/.test(lancar(`${CASA}\\codex.cmd`, ['--version'])[1].join(' ')));
// quem é .exe abre direto, com os argumentos em lista
const exe = 'C:\\Programas\\claude.exe', [c, a, o] = lancar(exe, ['auth', 'status']);
ok('.exe abre direto', c === exe && a.join() === 'auth,status' && !o?.windowsVerbatimArguments && (typeof paraTerminal !== 'function' || paraTerminal(exe, ['login'])[1].join() === 'login'));

(async () => {
  // Primeira abertura: "Entrar" abre o terminal com a linha que o cmd.exe entende, para cada agente que vem pelo npm
  const vistos = [];
  const p = criarPreparo({
    plat: 'win32', casa: CASA, vigia: 1e6, lancar: paraTerminal, achar: (b) => `${CASA}\\${b}.cmd`,
    rodar: async (_f, x) => ({ cod: x[0] === '--version' ? 0 : 1, out: x[0] === '--version' ? '9.9.9' : 'Not logged in' }), abrir: (id, x) => { vistos.push(x); return { kill() {}, write() {} }; },
  });
  await p.conferirTodos();
  for (const id of ['claude', 'codex', 'copilot', 'opencode']) {
    p.rodar(id, 'entrar'); const x = vistos.at(-1), t = cmd(doTerminal(x.file, x.args));
    ok(`${id}: "Entrar" abre o programa certo (${t.linha})`, t.programa?.startsWith(CASA) && t.programa.endsWith('.cmd'));
  }
  p.fechar();
  // Nos arquivos: quem chama lancar() leva junto as opções do Windows. Sem elas o Node troca as aspas de novo
  for (const arq of ['agents.cjs', 'preparo.cjs']) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'electron', arq), 'utf8');
    for (const m of src.matchAll(/const \[([^\]]+)\] = (?:launch|lancar)\(/g)) {
      const nomes = m[1].split(',').map((x) => x.trim()), perto = src.slice(m.index, m.index + 700);
      ok(`${arq}: "${m[0]}" usa as opções do Windows`, nomes.length === 3 && new RegExp(`(?:execFile|spawn)\\(${nomes[0]}, ${nomes[1]}, \\{[^\\n]*\\.\\.\\.${nomes[2]}\\b`).test(perto));
    }
  }
  console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : 'windows-abrir: tudo certo'); process.exit(erros.length ? 1 : 0);
})();
