// 0.40.1 (relatório do QA no Windows): o Codex não abria ('"...codex.cmd"' não é reconhecido) e o Claude
// aparecia como "assinatura ligada" com a sessão vencida. Testa as duas regras sem o Electron. Desde a junção de 23/12 quem
// abre qualquer programa é um só, `lancar` (electron/caminhos.cjs), e a pergunta do login mora em electron/programas.cjs.
// Uso: node tests/agentes-windows-dados-0.40.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => fs.readFileSync(path.join(raiz, 'electron', f), 'utf8'), src = ler('agents.cjs'), cam = ler('caminhos.cjs'), prog = ler('programas.cjs');
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const pega = (re, de = src) => { const m = de.match(re); if (!m) throw new Error('não achei ' + re); return m[0]; };

// lancar() como no Windows
const launch = new Function('WIN', 'process', `${pega(/function lancar\(file, args\) \{[\s\S]*?\n\}/, cam)}; return lancar;`)(true, { env: { ComSpec: 'C:\\Windows\\system32\\cmd.exe' } });
const [cmd, argv, op] = launch('C:\\Users\\ADM\\AppData\\Roaming\\npm\\codex.cmd', ['exec', '--json', '-m', 'gpt 5']);
ok(/cmd\.exe$/i.test(cmd), 'devia rodar pelo cmd.exe');
ok(op && op.windowsVerbatimArguments === true, 'sem windowsVerbatimArguments o Node escapa as aspas como \\"');
ok(argv.slice(0, 3).join(' ') === '/d /s /c', 'argumentos do cmd: ' + argv.slice(0, 3));
const linha = argv[3];
ok(linha.startsWith('"') && linha.endsWith('"'), 'com /s o comando inteiro vai entre aspas: ' + linha);
ok(linha.includes('chcp 65001'), 'saída em UTF-8 (antes vinha "n�o")');
ok(linha.includes('"C:\\Users\\ADM\\AppData\\Roaming\\npm\\codex.cmd" exec --json -m "gpt 5"'), 'linha montada: ' + linha);
ok(!linha.includes('\\"'), 'nada de \\" na linha: ' + linha);
const [c2, a2, o2] = launch('C:\\Programas\\claude.exe', ['--version']);
ok(c2 === 'C:\\Programas\\claude.exe' && a2[0] === '--version' && !o2?.windowsVerbatimArguments, '.exe roda direto');

// lerLogin: a resposta do programa vale mais que o arquivo
const lerSrc = pega(/const lerLogin = [\s\S]*?\n\};/);
const lerLogin = new Function(`${lerSrc}; return lerLogin;`)();
ok(lerLogin(null, '{"loggedIn":false,"authMethod":"none"}') === false, 'claude auth status com loggedIn:false');
ok(lerLogin(null, 'aviso\n{"loggedIn": true, "authMethod": "claude.ai"}') === true, 'JSON depois de outra linha');
ok(lerLogin(null, 'Logged in using ChatGPT') === true, 'codex login status logado');
ok(lerLogin({ message: 'saiu 1' }, 'Not logged in') === false, 'não logado');
ok(lerLogin({ message: "error: unknown command 'auth'" }, '') === null, 'versão antiga sem o comando: não dá para saber (usa o arquivo)');
ok(lerLogin({ killed: true, message: 'timeout' }, '') === null, 'tempo esgotado: não dá para saber');
ok(/perguntarAntes: true/.test(src) && /id: 'claude'[\s\S]{0,600}?r\(\['auth', 'status'\]\)/.test(prog), 'o Claude pergunta ao programa antes do arquivo');

console.log(falhas ? `agentes-windows: ${falhas} falha(s)` : 'agentes-windows: sem erros');
process.exit(falhas ? 1 : 0);
