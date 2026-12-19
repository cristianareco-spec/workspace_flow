// Leitor de projeto (0.19), sem Electron: leitura em pedaços com progresso e as travas de segurança.
// Confere: pasta só depois de liberada, nada fora da pasta (nem por atalho), sem escrita em .git, binário recusado,
// salvar só se o arquivo não mudou no disco e remetente estranho recusado.
// Uso: node tests/projeto-0.19.cjs
const Module = require('node:module');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const handlers = {}; let resposta = 0; let perguntas = 0; const lixeira = [];
const load = Module._load;
Module._load = (id, ...a) => (id === 'electron' ? { ipcMain: { handle: (n, f) => { handlers[n] = f; } }, dialog: { showMessageBox: async () => { perguntas++; return { response: resposta }; }, showOpenDialog: async () => ({ canceled: true, filePaths: [] }) }, shell: { trashItem: async (f) => { lixeira.push(f); fs.rmSync(f, { recursive: true, force: true }); } }, app: { on: () => {} } } : load(id, ...a));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-proj-'));
const root = path.join(tmp, 'app'), fora = path.join(tmp, 'segredo.txt'), dados = path.join(tmp, 'dados');
fs.mkdirSync(path.join(root, 'src'), { recursive: true }); fs.mkdirSync(path.join(root, '.git')); fs.mkdirSync(dados);
fs.writeFileSync(fora, 'nao leia');
fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'app-teste', version: '1.0.0', scripts: { dev: 'vite' }, dependencies: { react: '18', vite: '5' } }));
fs.writeFileSync(path.join(root, 'src', 'a.ts'), "import { b } from './b';\nexport const a = b + 1; // TODO melhorar\n");
fs.writeFileSync(path.join(root, 'src', 'b.ts'), 'export const b = 1;\n');
fs.writeFileSync(path.join(root, 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 1, 2, 3]));
fs.writeFileSync(path.join(root, '.env.example'), 'API_KEY=valor-secreto\nPORTA=3000\n');
try { fs.symlinkSync(fora, path.join(root, 'atalho.txt')); } catch { /* sem atalho neste sistema */ }
const sent = []; const main = { webContents: { send: (...a) => sent.push(a), isDestroyed: () => false }, isDestroyed: () => false };
require('../electron/projeto.cjs').setup({ getMain: () => main, userData: dados });
const eu = { sender: main.webContents }, estranho = { sender: {} };
const falha = async (f) => { try { await f(); return ''; } catch (e) { return String(e.message || e); } };
(async () => {
  const r = {};
  r.estranho = !!(await falha(() => handlers['proj:scan'](estranho, root)));
  resposta = 1; r.negado = !!(await falha(() => handlers['proj:scan'](eu, root)));   // pessoa disse não
  resposta = 0; const idx = await handlers['proj:scan'](eu, root);                     // pessoa liberou
  r.nome = idx.name; r.arquivos = idx.arquivos; r.todos = idx.todos; r.progresso = sent.filter((a) => a[0] === 'proj:progress').length > 0;
  r.envSoNomes = JSON.stringify(idx.env) === JSON.stringify(['API_KEY', 'PORTA']) && !JSON.stringify(idx).includes('valor-secreto');
  const antes = perguntas; await handlers['proj:list'](eu, root, ''); r.naoPerguntaDeNovo = perguntas === antes;
  const lido = await handlers['proj:read'](eu, root, 'src/a.ts'); r.leu = lido.texto.includes('export const a');
  r.foraDaPasta = !!(await falha(() => handlers['proj:read'](eu, root, '../segredo.txt')));
  r.absoluto = !!(await falha(() => handlers['proj:read'](eu, root, fora)));
  r.atalho = fs.existsSync(path.join(root, 'atalho.txt')) ? !!(await falha(() => handlers['proj:read'](eu, root, 'atalho.txt'))) : 'sem atalho';
  r.binario = !!(await falha(() => handlers['proj:read'](eu, root, 'logo.png')));
  r.semEscritaNoGit = !!(await falha(() => handlers['proj:write'](eu, root, '.git/config', 'x', 0)));
  r.semEscritaFora = !!(await falha(() => handlers['proj:write'](eu, root, '../novo.txt', 'x', 0))) && !fs.existsSync(path.join(tmp, 'novo.txt'));
  const w = await handlers['proj:write'](eu, root, 'src/a.ts', lido.texto + '// ok\n', lido.mtime); r.salvou = fs.readFileSync(path.join(root, 'src', 'a.ts'), 'utf8').endsWith('// ok\n') && w.mtime > 0;
  r.conflito = !!(await falha(() => handlers['proj:write'](eu, root, 'src/a.ts', 'antigo', lido.mtime - 5000)));
  const busca = await handlers['proj:search'](eu, root, 'export const b'); r.busca = busca.some((h) => h.arquivo === 'src/b.ts');
  // chaves: cria o .env do exemplo e protege no .gitignore; commit recusa arquivo com chave
  const { execFileSync } = require('node:child_process');
  const g = (...x) => execFileSync('git', x, { cwd: root, stdio: 'pipe' }).toString();
  g('init', '-q'); g('config', 'user.email', 'teste@exemplo.local'); g('config', 'user.name', 'Teste'); g('config', 'commit.gpgsign', 'false');
  fs.writeFileSync(path.join(root, '.env.local'), 'TOKEN=abc');
  r.commitRecusaChave = /chaves ou senhas/.test(await falha(() => handlers['proj:commit'](eu, root, 'primeiro commit')));
  fs.rmSync(path.join(root, '.env.local')); try { fs.rmSync(path.join(root, 'atalho.txt')); } catch { /* */ }
  const env = await handlers['proj:env'](eu, root);
  r.envCriado = env.criado && fs.readFileSync(path.join(root, '.env'), 'utf8').includes('API_KEY') && fs.readFileSync(path.join(root, '.gitignore'), 'utf8').includes('.env');
  const st0 = await handlers['proj:git'](eu, root); r.envForaDoGit = !st0.arquivos.some((a) => a.file === '.env');
  r.mensagemObrigatoria = !!(await falha(() => handlers['proj:commit'](eu, root, ' ')));
  const st1 = await handlers['proj:commit'](eu, root, 'primeiro commit'); r.commit = st1.arquivos.length === 0 && g('log', '--oneline').includes('primeiro commit') && !g('ls-files').includes('.env\n');
  resposta = 1; r.pushPedeConfirmacao = !!(await falha(() => handlers['proj:push'](eu, root)));
  r.gitEstranho = !!(await falha(() => handlers['proj:commit'](estranho, root, 'x y z')));
  // oficina: símbolos, renomear, apagar, diff, pontos de restauração e depurador
  resposta = 0;
  fs.writeFileSync(path.join(root, 'src', 'calc.js'), "function dobro(n) {\n  const r = n * 2;\n  return r;\n}\nconst total = dobro(21);\nconsole.log('total', total);\n");
  const syms = await handlers['proj:symbols'](eu, root);
  r.simbolos = syms.some((x) => x.nome === 'dobro' && x.arquivo === 'src/calc.js' && x.linha === 1 && x.tipo === 'função') && syms.some((x) => x.nome === 'a' && x.arquivo === 'src/a.ts');
  r.renomeou = (await handlers['proj:rename'](eu, root, 'src/b.ts', 'src/base.ts')).caminho === 'src/base.ts' && fs.existsSync(path.join(root, 'src', 'base.ts'));
  r.renomearFora = !!(await falha(() => handlers['proj:rename'](eu, root, 'src/base.ts', '../x.ts'))) && !!(await falha(() => handlers['proj:rename'](eu, root, 'src/base.ts', '.git/x')));
  const d1 = await handlers['proj:diff'](eu, root, 'src/calc.js'); r.diffNovo = d1.novo && d1.patch.includes('+function dobro');
  await handlers['proj:commit'](eu, root, 'segundo commit');
  const pts = await handlers['proj:point'](eu, root, 'Antes da IA'); r.ponto = pts.length === 1 && pts[0].nome === 'Antes da IA';
  fs.writeFileSync(path.join(root, 'src', 'calc.js'), 'quebrado(');
  fs.writeFileSync(path.join(root, 'src', 'novo.js'), 'lixo');
  const d2 = await handlers['proj:diff'](eu, root, 'src/calc.js'); r.diff = !d2.novo && d2.patch.includes('-function dobro') && d2.patch.includes('+quebrado(');
  resposta = 1; r.restaurarPedeConfirmacao = !!(await falha(() => handlers['proj:restore'](eu, root, pts[0].id)));
  resposta = 0; await handlers['proj:restore'](eu, root, pts[0].id);
  r.restaurou = fs.readFileSync(path.join(root, 'src', 'calc.js'), 'utf8').includes('function dobro') && !fs.existsSync(path.join(root, 'src', 'novo.js')) && lixeira.some((f) => f.endsWith('novo.js'));
  fs.writeFileSync(path.join(root, 'src', 'calc.js'), 'x'); await handlers['proj:undo'](eu, root, 'src/calc.js'); r.desfez = fs.readFileSync(path.join(root, 'src', 'calc.js'), 'utf8').includes('function dobro');
  await handlers['proj:delete'](eu, root, 'src/base.ts'); r.apagou = !fs.existsSync(path.join(root, 'src', 'base.ts')) && lixeira.some((f) => f.endsWith('base.ts'));
  r.apagarFora = !!(await falha(() => handlers['proj:delete'](eu, root, '../segredo.txt'))) && fs.existsSync(fora);
  // depurador: para na linha 3, mostra as variáveis, anda um passo e termina
  const evs = []; const espera = (f, ms = 8000) => new Promise((res, rej) => { const t0 = Date.now(); const i = setInterval(() => { const x = evs.find(f); if (x) { clearInterval(i); res(x); } else if (Date.now() - t0 > ms) { clearInterval(i); rej(new Error('depurador não respondeu: ' + JSON.stringify(evs).slice(0, 600))); } }, 40); });
  main.webContents.send = (canal, id, ev) => { if (canal === 'dbg:event') evs.push(ev); };
  r.dbgSoCodigo = !!(await falha(() => handlers['dbg:start'](eu, root, 'package.json', [])));
  const dbg = await handlers['dbg:start'](eu, root, 'src/calc.js', [{ file: 'src/calc.js', line: 3 }]);
  const p1 = await espera((x) => x.tipo === 'pausa');
  r.dbgPausou = p1.arquivo === 'src/calc.js' && p1.linha === 3 && p1.vars.some((v) => v.nome === 'r' && v.valor === '42') && p1.vars.some((v) => v.nome === 'n' && v.valor === '21') && p1.pilha[0].fn === 'dobro';
  evs.length = 0; await handlers['dbg:cmd'](eu, dbg.id, 'sair'); const p2 = await espera((x) => x.tipo === 'pausa'); r.dbgPasso = p2.linha === 5 || p2.linha === 6;
  await handlers['dbg:cmd'](eu, dbg.id, 'continuar'); const fim = await espera((x) => x.tipo === 'fim'); r.dbgFim = fim.codigo === 0 && evs.some((x) => x.tipo === 'saida' && /total 42/.test(x.texto));
  r.dbgEstranho = !!(await falha(() => handlers['dbg:start'](estranho, root, 'src/calc.js', [])));
  const ok = Object.entries(r).every(([k, v]) => v === true || v === 'sem atalho' || (k === 'nome' && v === 'app-teste') || (k === 'arquivos' && v >= 4) || (k === 'todos' && v === 1));
  console.log(JSON.stringify({ ok, ...r }));
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
