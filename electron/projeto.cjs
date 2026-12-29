/**
 * Workspace de programação (0.19): lê uma pasta de projeto sem travar o app (em pedaços, avisando o
 * progresso), devolve um índice rico (linguagens, tecnologias, módulos, frente/servidor/dados, métricas,
 * quem importa quem) e permite listar, abrir, buscar e SALVAR arquivos dentro dessa pasta.
 *
 * Segurança:
 * - Só funciona em pastas que a pessoa escolheu na janela do sistema ou confirmou numa pergunta protegida (electron/pergunta-segura.cjs).
 * - Todo caminho é conferido: precisa ficar dentro da pasta (inclusive depois de resolver atalhos).
 * - Nunca escreve em .git nem em node_modules. O conteúdo dos arquivos não é guardado no quadro.
 */
const fs = require('./disco.cjs');
const fsp = fs.promises;
const path = require('node:path');
const devmap = require('./devmap.cjs');

const SKIP = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'out', '.turbo', '.vercel', 'coverage', '.expo', '.svelte-kit', '.nuxt', 'vendor', '__pycache__', '.venv', 'venv', 'release', 'target', '.cache', '.parcel-cache', '.gradle', '.idea', 'Pods', 'bin', 'obj', '.dart_tool', '.pytest_cache', '.mypy_cache']);
const MAX_FILES = 25000, MAX_READ = 5000, MAX_SIZE = 400 * 1024, MAX_EDIT = 2 * 1024 * 1024;
const tick = () => new Promise((r) => setImmediate(r));

/** Linguagem por extensão: nome, cor e área mais provável. */
const LANG = {
  ts: ['TypeScript', '#3178C6', ''], tsx: ['TypeScript (React)', '#3178C6', 'front'], js: ['JavaScript', '#E8C21A', ''], jsx: ['JavaScript (React)', '#E8C21A', 'front'], mjs: ['JavaScript', '#E8C21A', ''], cjs: ['JavaScript', '#E8C21A', 'back'],
  vue: ['Vue', '#41B883', 'front'], svelte: ['Svelte', '#FF3E00', 'front'], astro: ['Astro', '#BC52EE', 'front'], html: ['HTML', '#E34F26', 'front'], css: ['CSS', '#8B5CF6', 'front'], scss: ['Sass', '#CF649A', 'front'], less: ['Less', '#1D365D', 'front'],
  py: ['Python', '#3776AB', 'back'], go: ['Go', '#00ADD8', 'back'], rs: ['Rust', '#DEA584', 'back'], java: ['Java', '#E76F00', 'back'], kt: ['Kotlin', '#7F52FF', 'back'], rb: ['Ruby', '#CC342D', 'back'], php: ['PHP', '#777BB4', 'back'], cs: ['C#', '#68217A', 'back'],
  c: ['C', '#5C6BC0', 'back'], h: ['C', '#5C6BC0', 'back'], cpp: ['C++', '#00599C', 'back'], swift: ['Swift', '#F05138', 'front'], dart: ['Dart', '#0175C2', 'front'], sh: ['Shell', '#4EAA25', 'infra'], ps1: ['PowerShell', '#5391FE', 'infra'],
  sql: ['SQL', '#E38C00', 'dados'], prisma: ['Prisma', '#2D3748', 'dados'], graphql: ['GraphQL', '#E10098', 'dados'], json: ['JSON', '#8A8F98', 'config'], yml: ['YAML', '#CB171E', 'config'], yaml: ['YAML', '#CB171E', 'config'], toml: ['TOML', '#9C4221', 'config'],
  md: ['Markdown', '#519ABA', 'docs'], mdx: ['MDX', '#F9AC00', 'docs'], tf: ['Terraform', '#7B42BC', 'infra'], ipynb: ['Jupyter', '#F37626', 'dados'], lua: ['Lua', '#000080', 'back'], ex: ['Elixir', '#6E4A7E', 'back'],
};
const TEXT = new Set([...Object.keys(LANG), 'txt', 'env', 'xml', 'svg', 'ini', 'cfg', 'conf', 'gradle', 'properties', 'lock', 'gitignore', 'dockerfile', 'makefile', 'csv', 'editorconfig', 'npmrc']);
const AREAS = { front: 'Interface (front-end)', back: 'Servidor (back-end)', dados: 'Banco e dados', infra: 'Infra e deploy', testes: 'Testes', docs: 'Documentação', config: 'Configuração' };

/** Tecnologias conhecidas: [id do pacote, nome, área, cor]. */
const TECH = [
  ['next', 'Next.js', 'front', '#111111'], ['react', 'React', 'front', '#149ECA'], ['vue', 'Vue', 'front', '#41B883'], ['svelte', 'Svelte', 'front', '#FF3E00'], ['@angular/core', 'Angular', 'front', '#DD0031'], ['astro', 'Astro', 'front', '#BC52EE'],
  ['expo', 'Expo', 'front', '#000020'], ['react-native', 'React Native', 'front', '#149ECA'], ['electron', 'Electron', 'back', '#2B2E3A'], ['vite', 'Vite', 'infra', '#9466FF'], ['tailwindcss', 'Tailwind CSS', 'front', '#06B6D4'], ['three', 'Three.js', 'front', '#111111'],
  ['zustand', 'Zustand', 'front', '#453F39'], ['@reduxjs/toolkit', 'Redux', 'front', '#764ABC'], ['@tanstack/react-query', 'TanStack Query', 'front', '#FF4154'], ['@xyflow/react', 'React Flow', 'front', '#FF0072'], ['motion', 'Motion', 'front', '#E8C21A'],
  ['express', 'Express', 'back', '#444444'], ['fastify', 'Fastify', 'back', '#111111'], ['@nestjs/core', 'NestJS', 'back', '#E0234E'], ['hono', 'Hono', 'back', '#E36002'], ['socket.io', 'Socket.IO', 'back', '#111111'], ['graphql', 'GraphQL', 'back', '#E10098'],
  ['prisma', 'Prisma', 'dados', '#2D3748'], ['@prisma/client', 'Prisma', 'dados', '#2D3748'], ['drizzle-orm', 'Drizzle', 'dados', '#84CC16'], ['@supabase/supabase-js', 'Supabase', 'dados', '#3ECF8E'], ['firebase', 'Firebase', 'dados', '#F5820D'], ['mongoose', 'MongoDB', 'dados', '#47A248'],
  ['pg', 'PostgreSQL', 'dados', '#336791'], ['mysql2', 'MySQL', 'dados', '#00758F'], ['redis', 'Redis', 'dados', '#DC382D'], ['ioredis', 'Redis', 'dados', '#DC382D'], ['stripe', 'Stripe', 'back', '#635BFF'], ['@anthropic-ai/sdk', 'Claude API', 'back', '#D97757'], ['openai', 'OpenAI API', 'back', '#10A37F'],
  ['next-auth', 'Auth.js', 'back', '#7C3AED'], ['@clerk/nextjs', 'Clerk', 'back', '#6C47FF'], ['typescript', 'TypeScript', 'config', '#3178C6'], ['eslint', 'ESLint', 'config', '#4B32C3'], ['@playwright/test', 'Playwright', 'testes', '#2EAD33'], ['playwright', 'Playwright', 'testes', '#2EAD33'],
  ['vitest', 'Vitest', 'testes', '#6E9F18'], ['jest', 'Jest', 'testes', '#C21325'], ['cypress', 'Cypress', 'testes', '#17202C'],
];
const PY_TECH = [['django', 'Django', 'back', '#0C4B33'], ['flask', 'Flask', 'back', '#111111'], ['fastapi', 'FastAPI', 'back', '#009688'], ['pandas', 'Pandas', 'dados', '#150458'], ['numpy', 'NumPy', 'dados', '#4D77CF'], ['sqlalchemy', 'SQLAlchemy', 'dados', '#D71F00'], ['pytest', 'Pytest', 'testes', '#0A9EDC'], ['torch', 'PyTorch', 'back', '#EE4C2C'], ['celery', 'Celery', 'back', '#37814A'], ['streamlit', 'Streamlit', 'front', '#FF4B4B']];

/** Arquivo que costuma guardar chave ou senha: nunca entra numa versão sem a pessoa ver. */
const SECRET = /(^|\/)(\.env(\.(?!example$|sample$|template$)[\w.-]+)?|[^/]*\.pem|[^/]*\.key|id_rsa|id_ed25519|credentials\.json|[^/]*\.p12|[^/]*\.pfx)$/i;
const segredo = (f) => SECRET.test(String(f));
const extOf = (name) => { const b = name.toLowerCase(); if (b === 'dockerfile' || b.startsWith('dockerfile.')) return 'dockerfile'; if (b === 'makefile') return 'makefile'; const i = b.lastIndexOf('.'); return i < 0 ? '' : b.slice(i + 1); };
function areaOf(rel, ext) {
  const r = '/' + rel.toLowerCase();
  if (/\/(tests?|__tests__|e2e|cypress|spec)\/|\.(test|spec)\.[a-z]+$/.test(r)) return 'testes';
  if (/\/(\.github|\.gitlab|k8s|kubernetes|terraform|infra|deploy|docker|\.devcontainer)\/|\/(dockerfile|docker-compose[^/]*|vercel\.json|netlify\.toml|fly\.toml|render\.yaml|procfile)$/.test(r)) return 'infra';
  if (/\/(prisma|migrations?|supabase|db|database|seeds?|sql|models?|schemas?)\/|\.(sql|prisma)$/.test(r)) return 'dados';
  if (/\/(docs?|documentation)\/|\.(md|mdx)$/.test(r)) return 'docs';
  if (/\/(server|backend|api|functions|lambdas?|electron|routes|controllers|services|workers?|jobs|middlewares?)\//.test(r)) return 'back';
  if (/\/(components?|pages|screens|views|app|ui|styles|layouts|hooks|public|assets|frontend|client|web)\//.test(r)) return 'front';
  const a = LANG[ext]?.[2];
  if (a) return a;
  if (!rel.includes('/')) return 'config';
  return ext === 'ts' || ext === 'js' || ext === 'mjs' ? 'front' : 'config';
}
/** Módulo = pasta de primeiro nível; dentro de src, apps, packages, lib e services desce mais um nível. */
function moduleOf(rel) {
  const p = rel.split('/');
  if (p.length === 1) return '(raiz)';
  if (/^(src|apps|packages|libs?|services|modules|app)$/.test(p[0]) && p.length > 2) return `${p[0]}/${p[1]}`;
  return p[0];
}

async function walk(root, progress) {
  const out = []; const stack = [root]; let dirs = 0;
  while (stack.length && out.length < MAX_FILES) {
    const dir = stack.pop();
    let list;
    try { list = await fsp.readdir(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of list) {
      if (e.isSymbolicLink()) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name) && !(e.name.startsWith('.') && e.name !== '.github')) stack.push(p); }
      else if (e.isFile()) out.push(p);
      if (out.length >= MAX_FILES) break;
    }
    if (++dirs % 25 === 0) { progress({ fase: 'Lendo as pastas', feito: out.length, total: 0, atual: path.relative(root, dir).split(path.sep).join('/') }); await tick(); }
  }
  return out;
}

async function scan(root, progress = () => {}) {
  const base = path.resolve(String(root || ''));
  if (!fs.existsSync(base) || !fs.statSync(base).isDirectory()) throw new Error('Pasta não encontrada.');
  const t0 = Date.now();
  const abs = await walk(base, progress);
  const rel = (f) => path.relative(base, f).split(path.sep).join('/');
  const cache = new Map();
  const files = []; // { f, ext, area, mod, lines, size }
  const langs = new Map(), areas = new Map(), mods = new Map(), edges = new Map();
  let lines = 0, todos = 0, readN = 0;
  const modSet = new Set(abs.map((f) => moduleOf(rel(f))));
  const known = new Set(abs.map(rel));
  const resolveImport = (from, spec) => {
    let target = null;
    if (spec.startsWith('.')) target = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
    else if (spec.startsWith('@/') || spec.startsWith('~/')) target = 'src/' + spec.slice(2);
    if (!target || target.startsWith('..')) return null;
    for (const s of ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.vue', '.svelte', '.py', '/index.ts', '/index.tsx', '/index.js']) if (known.has(target + s)) return target + s;
    return null;
  };
  for (let i = 0; i < abs.length; i++) {
    const f = abs[i], r = rel(f), ext = extOf(path.basename(f));
    let size = 0;
    try { size = (await fsp.stat(f)).size; } catch { continue; }
    const area = areaOf(r, ext), mod = moduleOf(r);
    let n = 0;
    if ((LANG[ext] || TEXT.has(ext)) && size <= MAX_SIZE && readN < MAX_READ && !/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(r)) {
      let src = '';
      try { src = await fsp.readFile(f, 'utf8'); } catch { /* sem leitura */ }
      readN++;
      cache.set(f, src);
      if (LANG[ext] && !['json', 'yml', 'yaml', 'toml'].includes(ext)) {
        n = src ? src.split('\n').length : 0;
        todos += (src.match(/\b(TODO|FIXME|HACK)\b/g) || []).length;
        if (/^(ts|tsx|js|jsx|mjs|cjs|vue|svelte|py)$/.test(ext)) {
          const specs = ext === 'py' ? [...src.matchAll(/^\s*from\s+(\.+[\w.]*)\s+import/gm)].map((m) => m[1].replace(/^\.(?=\w)/, './').replace(/\./g, '/')) : [...src.matchAll(/(?:from\s+|require\(\s*|import\(\s*)["']([^"']+)["']/g)].map((m) => m[1]);
          for (const s of specs) {
            const t = resolveImport(r, s); if (!t) continue;
            const tm = moduleOf(t); if (tm === mod || !modSet.has(tm)) continue;
            const k = mod + '\u0000' + tm; edges.set(k, (edges.get(k) || 0) + 1);
          }
        }
      }
    }
    files.push({ f: r, ext, area, mod, lines: n, size });
    lines += n;
    if (LANG[ext]) { const L = langs.get(LANG[ext][0]) || { nome: LANG[ext][0], cor: LANG[ext][1], arquivos: 0, linhas: 0 }; L.arquivos++; L.linhas += n; langs.set(L.nome, L); }
    const A = areas.get(area) || { id: area, nome: AREAS[area], arquivos: 0, linhas: 0 }; A.arquivos++; A.linhas += n; areas.set(area, A);
    const M = mods.get(mod) || { nome: mod, arquivos: 0, linhas: 0, areas: {}, langs: {} }; M.arquivos++; M.linhas += n; M.areas[area] = (M.areas[area] || 0) + 1 + n / 40; if (LANG[ext]) M.langs[LANG[ext][0]] = (M.langs[LANG[ext][0]] || 0) + 1; mods.set(mod, M);
    if (i % 60 === 0) { progress({ fase: 'Lendo os arquivos', feito: i, total: abs.length, atual: r }); await tick(); }
  }
  progress({ fase: 'Entendendo o projeto', feito: abs.length, total: abs.length, atual: '' }); await tick();
  // Tecnologias pelos manifestos (package.json em até 3 níveis, Python, Go, Rust, PHP, Ruby, Java, Docker).
  const techs = new Map();
  const addTech = (nome, area, cor, onde) => { if (!techs.has(nome)) techs.set(nome, { nome, area, cor, onde }); };
  let deps = 0; const scripts = []; let name = path.basename(base), pkgRoot = {};
  for (const x of files.filter((x) => /(^|\/)package\.json$/.test(x.f) && x.f.split('/').length <= 4)) {
    let pkg = {}; try { pkg = JSON.parse(cache.get(path.join(base, x.f)) || '{}'); } catch { /* */ }
    const d = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    deps += Object.keys(d).length;
    if (x.f === 'package.json') { pkgRoot = pkg; if (pkg.name) name = pkg.name; for (const [k, v] of Object.entries(pkg.scripts || {})) scripts.push({ nome: k, comando: String(v).slice(0, 120) }); }
    for (const [id, nome, area, cor] of TECH) if (id in d) addTech(nome, area, cor, x.f);
  }
  const txt = (f) => cache.get(path.join(base, f)) || '';
  const py = (txt('requirements.txt') + '\n' + txt('pyproject.toml') + '\n' + txt('Pipfile')).toLowerCase();
  if (py.trim()) { addTech('Python', 'back', '#3776AB', 'requirements'); for (const [id, nome, area, cor] of PY_TECH) if (new RegExp(`(^|[\\s"'\\[,])${id}\\b`, 'm').test(py)) addTech(nome, area, cor, 'requirements'); deps += (txt('requirements.txt').match(/^\s*[A-Za-z]/gm) || []).length; }
  if (known.has('go.mod')) addTech('Go', 'back', '#00ADD8', 'go.mod');
  if (known.has('Cargo.toml')) addTech('Rust', 'back', '#DEA584', 'Cargo.toml');
  if (known.has('composer.json')) addTech(/laravel\/framework/.test(txt('composer.json')) ? 'Laravel' : 'PHP', 'back', '#FF2D20', 'composer.json');
  if (known.has('Gemfile')) addTech(/\brails\b/.test(txt('Gemfile')) ? 'Ruby on Rails' : 'Ruby', 'back', '#CC342D', 'Gemfile');
  if (known.has('pom.xml') || known.has('build.gradle') || known.has('build.gradle.kts')) addTech(/spring/i.test(txt('pom.xml') + txt('build.gradle')) ? 'Spring' : 'Java', 'back', '#6DB33F', 'build');
  if (known.has('pubspec.yaml')) addTech('Flutter', 'front', '#02569B', 'pubspec.yaml');
  if (files.some((x) => x.ext === 'dockerfile')) addTech('Docker', 'infra', '#2496ED', 'Dockerfile');
  if (files.some((x) => /^\.github\/workflows\//.test(x.f))) addTech('GitHub Actions', 'infra', '#2088FF', '.github/workflows');
  if (files.some((x) => /(^|\/)supabase\//.test(x.f))) addTech('Supabase', 'dados', '#3ECF8E', 'supabase/');
  // Variáveis de ambiente: só os NOMES, e só dos arquivos de exemplo. Valores nunca saem do disco.
  const envFile = ['.env.example', '.env.sample', '.env.template'].find((f) => fs.existsSync(path.join(base, f)));
  let env = [];
  if (envFile) try { env = [...(await fsp.readFile(path.join(base, envFile), 'utf8')).matchAll(/^\s*([A-Z][A-Z0-9_]{2,})\s*=/gm)].map((m) => m[1]).slice(0, 40); } catch { /* */ }
  const readme = files.find((x) => /^readme\.mdx?$/i.test(x.f));
  // O mapa de telas, APIs e tabelas reaproveita o que já foi lido (sem ler o disco de novo).
  let mapa = { framework: 'desconhecido', frameworkLabel: '', mobile: false, screens: [], apis: [], tables: [] };
  try { await tick(); mapa = devmap.scan(base, { files: abs.slice(0, 6000), cache }); } catch { /* segue sem o mapa */ }
  const modList = [...mods.values()].map((m) => ({ nome: m.nome, arquivos: m.arquivos, linhas: m.linhas, area: Object.entries(m.areas).sort((a, b) => b[1] - a[1])[0][0], linguagem: Object.entries(m.langs).sort((a, b) => b[1] - a[1])[0]?.[0] || '' })).sort((a, b) => b.linhas - a.linhas || b.arquivos - a.arquivos);
  // Gerenciador do projeto pelo arquivo de trava; o card Comandos avisa quando ele não está instalado aqui (0.29).
  const gerenciador = fs.existsSync(path.join(base, 'pnpm-lock.yaml')) ? 'pnpm' : fs.existsSync(path.join(base, 'yarn.lock')) ? 'yarn' : fs.existsSync(path.join(base, 'bun.lockb')) || fs.existsSync(path.join(base, 'bun.lock')) ? 'bun' : 'npm';
  let faltaGerenciador = '';
  if (gerenciador !== 'npm' && scripts.length) try { if (!require('./rodar.cjs').which(gerenciador)) faltaGerenciador = gerenciador; } catch { /* sem como conferir */ }
  const keep = new Set(modList.slice(0, 14).map((m) => m.nome));
  return {
    root: base, name, descricao: String(pkgRoot.description || '').slice(0, 200), versao: String(pkgRoot.version || ''),
    arquivos: files.length, linhas: lines, dependencias: deps, todos, testes: areas.get('testes')?.arquivos || 0, cortado: abs.length >= MAX_FILES, ms: Date.now() - t0,
    linguagens: [...langs.values()].sort((a, b) => b.linhas - a.linhas || b.arquivos - a.arquivos).slice(0, 10),
    areas: [...areas.values()].sort((a, b) => b.linhas - a.linhas || b.arquivos - a.arquivos),
    tecnologias: [...techs.values()],
    modulos: modList.slice(0, 14),
    ligacoes: [...edges.entries()].map(([k, n]) => { const [de, para] = k.split('\u0000'); return { de, para, n }; }).filter((e) => keep.has(e.de) && keep.has(e.para)).sort((a, b) => b.n - a.n).slice(0, 28),
    maiores: files.filter((x) => x.lines).sort((a, b) => b.lines - a.lines).slice(0, 10).map((x) => ({ arquivo: x.f, linhas: x.lines })),
    scripts: scripts.slice(0, 14), gerenciador, faltaGerenciador, env, leiame: readme ? readme.f : '',
    entradas: ['src/main.tsx', 'src/main.ts', 'src/index.tsx', 'src/index.ts', 'src/App.tsx', 'app/page.tsx', 'app/layout.tsx', 'pages/index.tsx', 'main.py', 'app.py', 'manage.py', 'main.go', 'src/main.rs', 'index.js', 'server.js', 'electron/main.cjs'].filter((f) => known.has(f)).slice(0, 4),
    framework: mapa.framework, frameworkLabel: mapa.frameworkLabel, mobile: mapa.mobile, screens: mapa.screens, apis: mapa.apis, tables: mapa.tables, files: files.length,
  };
}

/** O que dá para fazer, pelos cards do trama, na cópia de um agente. Gravar, enviar e voltar versões é da Frota. */
const NA_COPIA = ['scan', 'list', 'read', 'write', 'search', 'onde', 'symbols', 'diff', 'git', 'run', 'rename', 'delete', 'sistema', 'sistema-parar'].map((x) => `proj:${x}`);
const MUDA = ['proj:write', 'proj:rename', 'proj:delete', 'proj:undo'];

/**
 * Pasta de outro computador da rede (\\\\servidor\\pasta). Só olhar se ela existe já entrega a senha do Windows (o hash) para o servidor.
 * Por isso a recusa vem antes de tocar no disco. Vale a que a pessoa escolheu na janela do sistema.
 */
const deRede = (p) => /^[\\/]{2}/.test(String(p ?? ''));
const REDE = 'Essa pasta fica em outro computador da rede. Para usar, escolha a pasta pelo botão de abrir projeto.';
/** O pedaço mais fundo do caminho que já existe no disco. É por ele que se descobre para onde um atalho leva. */
function existente(p) { let q = p; for (;;) { try { fs.lstatSync(q); return q; } catch { /* sobe uma pasta */ } const d = path.dirname(q); if (d === q) return q; q = d; } }
const nomeReal = (p) => { try { return fs.realpathSync.native(p); } catch { return fs.realpathSync(p); } };
/**
 * Pasta em que o trama nunca escreve, escrita de qualquer jeito. No Windows e no Mac a caixa da letra não muda a pasta;
 * no Windows, ponto ou espaço no fim e o que vem depois de ":" também não (".GIT", ".git.", ".git::$INDEX_ALLOCATION").
 */
function pastaProibida(rel) {
  return String(rel || '').split(/[\\/]/).some((s) => { const n = s.split(':')[0].replace(/[. ]+$/, '').toLowerCase(); return n === '.git' || n === 'node_modules'; });
}
/** Caminho dentro da pasta, mesmo depois de resolver atalhos. */
function inside(base, file, { write = false } = {}) {
  const full = path.resolve(base, String(file || ''));
  if (full !== base && !full.startsWith(base + path.sep)) throw new Error('Arquivo fora do projeto.');
  // o pedaço que ainda não existe não tem atalho: resolve o que existe e soma o resto
  const chao = existente(full), resto = path.relative(chao, full);
  let real = full;
  try { real = path.join(fs.realpathSync(chao), resto); }
  catch { let atalho = false; try { atalho = fs.lstatSync(chao).isSymbolicLink(); } catch { /* não existe */ } if (atalho) throw new Error('Arquivo fora do projeto.'); } // atalho quebrado: não dá para saber onde cai
  const realBase = fs.realpathSync(base);
  if (real !== realBase && !real.startsWith(realBase + path.sep)) throw new Error('Arquivo fora do projeto.');
  if (write) {
    // também pelo nome de verdade no disco: um atalho e um nome curto do Windows (GIT~1) levam à mesma pasta
    let noDisco = ''; try { noDisco = path.join(path.relative(nomeReal(base), nomeReal(chao)), resto); } catch { /* fica só o caminho escrito */ }
    if (pastaProibida(path.relative(base, full)) || pastaProibida(noDisco)) throw new Error('O trama não escreve em .git nem em node_modules.');
  }
  return full;
}

function setup({ getMain, userData, remoto, copias }) {
  const { ipcMain: ipcReal, dialog } = require('electron'), { perguntar } = require('./pergunta-segura.cjs');
  // "Pasta" que começa com github: é um ramo aberto direto no GitHub (electron/nuvem.cjs). O resto é pasta do computador.
  const ipcMain = { handle: (nome, fn) => ipcReal.handle(nome, (e, root, ...a) => { const r = remoto?.(); if (r && r.eh(root)) { trusted(e); return r.chamar(nome, root, a); } return copiaDe(root) ? naCopia(nome, fn, e, root, a) : fn(e, root, ...a); }) };
  // "frota:<id>" é a cópia de um agente da Frota: a tela nunca recebe nem escolhe o caminho dela.
  const copiaDe = (root) => /^frota:([\w-]{4,40})$/.exec(String(root ?? ''))?.[1];
  async function naCopia(nome, fn, e, root, a) {
    trusted(e);
    if (!NA_COPIA.includes(nome)) throw new Error('Na cópia de um agente, isso é feito pela Frota.');
    const r = await fn(e, root, ...a);
    if (MUDA.includes(nome)) copias?.()?.tocou(copiaDe(root));
    return r;
  }
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const store = path.join(userData, 'pastas.json');
  let allowed = new Set();
  try { allowed = new Set(JSON.parse(fs.readFileSync(store, 'utf8'))); } catch { /* primeira vez */ }
  const save = () => { try { fs.writeFileSync(store, JSON.stringify([...allowed].slice(-40))); } catch { /* */ } };
  const allow = (root) => { const p = path.resolve(root); allowed.delete(p); allowed.add(p); save(); };
  /** Pasta liberada? Se não, faz uma pergunta protegida (o quadro não consegue responder por você). */
  /** As perguntas que estão na tela agora: quem precisa da mesma pasta espera a mesma resposta. */
  const perguntas = new Map();
  async function ensure(root) {
    const id = copiaDe(root);
    if (id) { const f = copias?.(); if (!f) throw new Error('A Frota ainda está abrindo.'); return path.resolve(f.pasta(id)); }
    const base = path.resolve(String(root || ''));
    if (!root || !path.isAbsolute(String(root))) throw new Error('Pasta não encontrada.');
    if (deRede(root) && !allowed.has(base)) throw new Error(REDE);
    if (!fs.existsSync(base) || !fs.statSync(base).isDirectory()) throw new Error('Pasta não encontrada.');
    if (allowed.has(base)) return base;
    if (!perguntas.has(base)) perguntas.set(base, perguntar({ titulo: 'Permitir que o trama leia e edite arquivos desta pasta?', codigo: base, sim: 'Permitir', foco: 'sim', licenca: true, icone: 'folder', janela: 'Abrir pasta no trama' }, getMain()).finally(() => perguntas.delete(base)));
    if (!(await perguntas.get(base))) throw new Error('Pasta não liberada.');
    allow(base);
    return base;
  }
  // Quem já disse "pode" à IA para esta pasta (electron/agente.cjs) não ouve a mesma pergunta de novo. Pasta de rede continua fora.
  module.exports.conceder = (root) => { try { const base = path.resolve(root); if (!copiaDe(root) && !deRede(root) && fs.statSync(base).isDirectory()) allow(base); } catch { /* a pasta sumiu */ } };
  const send = (...a) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send(...a); };

  ipcMain.handle('proj:pick', async (e) => {
    trusted(e);
    // 0.21: abre na última pasta usada (em vez de sempre em Downloads).
    const ultima = [...allowed].reverse().find((p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } });
    const r = await dialog.showOpenDialog(getMain(), { title: 'Escolha a pasta do projeto', properties: ['openDirectory'], ...(ultima ? { defaultPath: ultima } : {}) });
    if (r.canceled || !r.filePaths[0]) return null;
    allow(r.filePaths[0]);
    return path.resolve(r.filePaths[0]);
  });
  const running = new Map();
  ipcMain.handle('proj:scan', async (e, root) => {
    trusted(e);
    const base = await ensure(root);
    if (running.has(base)) return running.get(base);
    let last = 0;
    const p = scan(base, (pr) => { const now = Date.now(); if (now - last > 80 || pr.feito === pr.total) { last = now; send('proj:progress', copiaDe(root) ? root : base, pr); } }).finally(() => running.delete(base));
    running.set(base, p);
    return p;
  });
  ipcMain.handle('proj:list', async (e, root, dir) => {
    trusted(e);
    const base = await ensure(root);
    const full = inside(base, dir || '.');
    const list = await fsp.readdir(full, { withFileTypes: true });
    const out = [];
    for (const d of list) {
      if (d.name === '.git' || d.name === '.DS_Store') continue;
      const isDir = d.isDirectory();
      if (!isDir && !d.isFile()) continue;
      const relp = path.relative(base, path.join(full, d.name)).split(path.sep).join('/');
      let size = 0; if (!isDir) try { size = (await fsp.stat(path.join(full, d.name))).size; } catch { /* */ }
      const ext = extOf(d.name);
      out.push({ nome: d.name, caminho: relp, pasta: isDir, tamanho: size, ext, pesada: isDir && SKIP.has(d.name), area: isDir ? '' : areaOf(relp, ext), linguagem: LANG[ext]?.[0] || '', cor: LANG[ext]?.[1] || '' });
    }
    return out.sort((a, b) => Number(b.pasta) - Number(a.pasta) || a.nome.localeCompare(b.nome)).slice(0, 800);
  });
  ipcMain.handle('proj:read', async (e, root, file) => {
    trusted(e);
    const base = await ensure(root);
    const full = inside(base, file);
    const st = await fsp.stat(full);
    if (!st.isFile()) throw new Error('Não é um arquivo.');
    if (st.size > MAX_EDIT) throw new Error('Arquivo grande demais para abrir no card (mais de 2 MB).');
    const buf = await fsp.readFile(full);
    if (buf.subarray(0, 4000).includes(0)) throw new Error('Arquivo binário: não dá para editar como texto.');
    const ext = extOf(path.basename(full));
    return { texto: buf.toString('utf8'), mtime: st.mtimeMs, tamanho: st.size, ext, linguagem: LANG[ext]?.[0] || '', cor: LANG[ext]?.[1] || '', area: areaOf(String(file), ext) };
  });
  // Editor de telas: o servidor de desenvolvimento conta o caminho inteiro de cada arquivo da página. É desta pasta?
  // Responde o caminho dentro dela, '' quando é de outra pasta, e null quando não há esse arquivo neste computador.
  ipcMain.handle('proj:onde', async (e, root, inteiro) => {
    trusted(e);
    const base = await ensure(root), f = String(inteiro || '');
    // caminho de rede fica de fora: só de olhar um deles, o Windows se apresenta ao outro computador
    if (!path.isAbsolute(f) || /^[\\/]{2}/.test(f)) return null;
    let real; try { real = fs.realpathSync.native(f); } catch { return null; }
    const r = path.relative(fs.realpathSync.native(base), real);
    return r && !path.isAbsolute(r) && r.split(path.sep)[0] !== '..' ? r.split(path.sep).join('/') : '';
  });
  ipcMain.handle('proj:write', async (e, root, file, texto, mtime) => {
    trusted(e);
    const base = await ensure(root);
    const full = inside(base, file, { write: true });
    if (typeof texto !== 'string' || texto.length > MAX_EDIT) throw new Error('Texto inválido ou grande demais.');
    if (fs.existsSync(full)) {
      const st = await fsp.stat(full);
      if (!st.isFile()) throw new Error('Não é um arquivo.');
      if (mtime && Math.abs(st.mtimeMs - Number(mtime)) > 2) throw new Error('O arquivo mudou no disco desde que você abriu. Recarregue antes de salvar.');
    } else await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, texto, 'utf8');
    return { mtime: (await fsp.stat(full)).mtimeMs };
  });
  ipcMain.handle('proj:search', async (e, root, termo) => {
    trusted(e);
    const base = await ensure(root);
    const q = String(termo || '').trim().toLowerCase();
    if (q.length < 2) return [];
    const abs = await walk(base, () => {});
    const hits = [];
    for (let i = 0; i < abs.length && hits.length < 120; i++) {
      const f = abs[i], r = path.relative(base, f).split(path.sep).join('/'), ext = extOf(path.basename(f));
      if (r.toLowerCase().includes(q)) hits.push({ arquivo: r, linha: 0, trecho: '' });
      if (!LANG[ext]) continue;
      let src = ''; try { const st = await fsp.stat(f); if (st.size > MAX_SIZE) continue; src = await fsp.readFile(f, 'utf8'); } catch { continue; }
      if (!src.toLowerCase().includes(q)) continue;
      const ls = src.split('\n');
      for (let n = 0, c = 0; n < ls.length && c < 3; n++) if (ls[n].toLowerCase().includes(q)) { hits.push({ arquivo: r, linha: n + 1, trecho: ls[n].trim().slice(0, 140) }); c++; }
      if (i % 80 === 0) await tick();
    }
    return hits;
  });
  /* ---------- Git local: ver o que mudou, gravar um commit e enviar (só com a resposta da pessoa numa pergunta protegida) ---------- */
  const { execFile } = require('node:child_process'), { preparar, enviar } = require('./git-seguro.cjs');
  // A pasta pode ter vindo de outra pessoa, e a cópia de um agente pode ter outro repositório dentro: nenhum programa que a
  // configuração deles mande rodar roda aqui (electron/git-seguro.cjs).
  const git = async (base, args, env) => {
    const p = await preparar(base, args, { ...process.env, GIT_TERMINAL_PROMPT: '0', ...(env || {}) });
    return new Promise((res, rej) => execFile('git', p.args, { cwd: base, maxBuffer: 8 * 1024 * 1024, timeout: 60000, windowsHide: true, env: p.env },
      (err, out, se) => (err ? rej(new Error(err.code === 'ENOENT' ? 'O Git não está instalado neste computador.' : String(se || err.message).trim().split('\n').slice(-2).join(' ').slice(0, 300))) : res(String(out)))));
  };
  async function status(base) {
    const out = await git(base, ['status', '--porcelain=v1', '-b', '--untracked-files=all']);
    const ls = out.split('\n').filter(Boolean);
    const head = ls[0]?.startsWith('## ') ? ls.shift().slice(3) : '';
    const ramo = head.split('...')[0].replace(/^No commits yet on /, '') || '';
    const aFrente = Number((/ahead (\d+)/.exec(head) || [])[1] || 0), atras = Number((/behind (\d+)/.exec(head) || [])[1] || 0);
    const arquivos = ls.slice(0, 300).map((l) => { const f = l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop(); return { st: l.slice(0, 2).trim() || '?', file: f, segredo: segredo(f) }; });
    return { ramo, aFrente, atras, remoto: head.includes('...'), arquivos, total: ls.length };
  }
  ipcMain.handle('proj:git', async (e, root) => { trusted(e); const base = await ensure(root); if (!fs.existsSync(path.join(base, '.git'))) return null; return status(base); });
  ipcMain.handle('proj:commit', async (e, root, mensagem) => {
    trusted(e);
    const base = await ensure(root);
    const msg = String(mensagem || '').trim();
    if (msg.length < 3 || msg.length > 2000) throw new Error('Escreva uma mensagem para o commit (o que mudou).');
    const st = await status(base);
    if (!st.arquivos.length) throw new Error('Nada para gravar: nenhum arquivo mudou.');
    const seg = st.arquivos.filter((a) => a.segredo);
    if (seg.length) throw new Error(`Parei: ${seg[0].file} parece guardar chaves ou senhas e entraria no commit. Coloque no .gitignore antes.`);
    await git(base, ['add', '-A']);
    await git(base, ['commit', '-m', msg]).catch(async (err) => {
      // quem assina com um programa escrito na pasta do projeto (o 1Password grava ali) vê o que fazer, em vez do erro do Git
      const deCasa = /write commit object|sign/i.test(err.message) && await git(base, ['config', '--local', '--get-regexp', '^gpg\\..*program$']).catch(() => '');
      throw deCasa ? new Error('Este projeto assina o commit com um programa escrito na pasta dele, e o trama não roda esse programa. Grave pelo terminal, ou ponha o programa de assinatura na sua configuração do Git, que vale para todos os projetos.') : err;
    });
    return status(base);
  });
  ipcMain.handle('proj:push', async (e, root) => {
    trusted(e);
    const base = await ensure(root);
    const st = await status(base);
    if (!st.ramo || !/^[\w./-]+$/.test(st.ramo)) throw new Error('Ramo inválido.');
    let remoto = ''; try { remoto = (await git(base, ['remote', 'get-url', 'origin'])).trim().replace(/\/\/[^@/]+@/, '//'); } catch { throw new Error('Este projeto não tem um repositório remoto (origin).'); }
    const vao = st.aFrente === 1 ? 'Vai 1 commit.' : st.aFrente > 1 ? `Vão ${st.aFrente} commits.` : 'Vão os commits novos.';
    if (!(await perguntar({ titulo: `Enviar o ramo “${st.ramo}” para o repositório remoto?`, detalhe: `${vao} Quem tem acesso ao repositório vai ver o código.`, codigo: remoto, sim: 'Enviar', foco: 'sim', licenca: true, icone: 'upload', janela: 'Enviar para o GitHub' }, getMain()))) throw new Error('Envio cancelado.');
    await enviar(base, st.ramo, (args) => git(base, args));
    return status(base);
  });
  /** Chaves do projeto: cria o .env a partir do exemplo e garante que ele fica fora do Git. O trama não lê nem guarda os valores. */
  // Botão Rodar: qual comando sobe este projeto e em que porta a interface aparece.
  ipcMain.handle('proj:run', async (e, root) => { trusted(e); const base = await ensure(root); return require('./rodar.cjs').diagnostico(base); });
  ipcMain.handle('proj:env', async (e, root) => {
    trusted(e);
    const base = await ensure(root);
    const alvo = path.join(base, '.env');
    let criado = false;
    if (!fs.existsSync(alvo)) {
      const ex = ['.env.example', '.env.sample', '.env.template'].map((f) => path.join(base, f)).find((f) => fs.existsSync(f));
      await fsp.writeFile(alvo, ex ? await fsp.readFile(ex, 'utf8') : '# Uma chave por linha: NOME=valor\n', { encoding: 'utf8', flag: 'wx' });
      criado = true;
    }
    let ignorado = false, protegido = false;
    const gi = path.join(base, '.gitignore');
    const cur = fs.existsSync(gi) ? await fsp.readFile(gi, 'utf8') : '';
    if (cur.split(/\r?\n/).some((l) => /^\/?\.env(\*|\.\*)?$/.test(l.trim()))) ignorado = true;
    else if (fs.existsSync(path.join(base, '.git')) || cur) { await fsp.writeFile(gi, cur + (cur && !cur.endsWith('\n') ? '\n' : '') + '# chaves locais (adicionado pelo trama)\n.env\n', 'utf8'); ignorado = true; protegido = true; }
    return { arquivo: '.env', criado, ignorado, protegido };
  });
  const { soltar } = require('./pordentro.cjs').setup({ ipcMain, trusted, ensure, send, origem: (root) => copias().referenciaDe(copiaDe(root)) });
  // os retratos das telas são do projeto que roda neste computador: nem da cópia de um agente, nem de um ramo aberto no GitHub
  require('./retratos.cjs').setup({ ipcMain: ipcReal, trusted, send, userData, vivo: () => { const w = getMain(); return !!w && !w.isDestroyed(); }, ensure: async (root) => { if (remoto?.()?.eh(root)) throw new Error('Os retratos são de um projeto deste computador.'); return ensure(root); } });
  require('./oficina.cjs').setup({ ipcMain, perguntar: (p) => perguntar(p, getMain()), trusted, ensure, inside, git, status, send, walk, extOf, LANG, MAX_SIZE, tick });
  // para o resto do app só valem pastas de verdade: a cópia de um agente não vira projeto de outra tarefa
  return { allow, soltar, liberada: (root) => allowed.has(path.resolve(root)), ensure: async (root) => { if (copiaDe(root)) throw new Error('Escolha a pasta do projeto.'); return ensure(root); } };
}

module.exports = { setup, scan, areaOf, moduleOf, extOf, LANG, inside, pastaProibida, segredo, deRede, REDE };
