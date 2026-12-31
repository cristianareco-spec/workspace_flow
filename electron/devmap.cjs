/**
 * Modo desenvolvedor (0.13): lê um projeto de código numa pasta escolhida pela pessoa e devolve
 * o mapa do software — telas e rotas, para onde cada tela leva, APIs e tabelas do banco (Prisma/SQL).
 * Só leitura: nada é alterado na pasta. Ignora node_modules, .git, build e arquivos grandes.
 */
const fs = require('./disco.cjs');
const path = require('node:path');

const SKIP = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'out', '.turbo', '.vercel', 'coverage', '.expo', 'android', 'ios', '.svelte-kit', '.nuxt', 'vendor', '__pycache__', '.venv', 'venv', 'release', 'target']);
const CODE = /\.(tsx|ts|jsx|js|mjs|vue|svelte)$/;
/** O sistema abre estes num editor. */
const ABRE = /\.(tsx|ts|jsx|vue|svelte|astro|css|scss|less|json|mdx?|txt|prisma|sql|ya?ml|toml|graphql|gql|dart|kt|swift|go|rs|java|cs)$/i;
/** O Windows roda um .js solto: ele aparece na pasta, e a pessoa abre com o editor dela. */
const NA_PASTA = /\.(js|mjs|cjs|html?)$/i;
const MAX_FILES = 6000, MAX_SIZE = 400 * 1024;

function walk(root) {
  const out = [];
  const stack = [root];
  while (stack.length && out.length < MAX_FILES) {
    const dir = stack.pop();
    let list;
    try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of list) {
      if (e.name.startsWith('.') && e.name !== '.env.example') { if (e.isDirectory()) continue; }
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name)) stack.push(p); }
      else if (e.isFile()) out.push(p);
      if (out.length >= MAX_FILES) break;
    }
  }
  return out;
}
const readFile = (f) => { try { const st = fs.statSync(f); return st.size > MAX_SIZE ? '' : fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const rel = (root, f) => path.relative(root, f).split(path.sep).join('/');
const nice = (s) => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

/** Nome bonito da rota: "/" → Início, "/pedidos/[id]" → Pedido (detalhe). */
function titleOf(route) {
  if (route === '/' || route === '') return 'Início';
  const parts = route.split('/').filter(Boolean).filter((p) => !/^\(.*\)$/.test(p));
  const last = parts[parts.length - 1] || 'Início';
  if (/^[[:]/.test(last)) return `${nice((parts[parts.length - 2] || 'Item').replace(/s$/, ''))} (detalhe)`;
  return nice(last);
}

/** Blocos do wireframe a partir do JSX (heurística rápida). */
function blocksOf(src, desk, title) {
  const b = [];
  const h = src.match(/>\s*([A-Za-zÀ-ÿ0-9][^<>{}]{1,40}?)\s*<\/h1>/);
  b.push(`barra: ${h ? h[1].trim() : title}`);
  if (desk && /<(aside|nav)\b|Sidebar|SideNav/i.test(src)) b.push('lateral: Início | Itens | Ajustes');
  if (/type=["']search["']|placeholder=["'][^"']*(busc|pesquis|search)/i.test(src)) b.push('busca: Buscar');
  if (/<Tabs\b|role=["']tablist|TabsList/.test(src)) b.push('abas: Aba 1 | Aba 2');
  if (/<img\b|<Image\b/.test(src)) b.push('imagem');
  const inputs = [...src.matchAll(/<(?:input|Input|TextField|textarea|Textarea|select|Select)\b[^>]*?(?:placeholder|label|name)=["']([^"']{2,24})["']/g)].map((m) => m[1]).slice(0, 4);
  for (const i of inputs) b.push(`campo: ${i}`);
  if (/<table\b|<Table\b|DataGrid|columns=/.test(src)) b.push('tabela: 4');
  else if (/\.map\(\s*\(?\s*\w+/.test(src)) b.push(/Card\b/.test(src) ? 'cartoes: 4' : 'lista: 3');
  if (/<(LineChart|BarChart|AreaChart|Chart|ResponsiveContainer)\b|recharts|chart\.js/i.test(src)) b.push('grafico');
  const btn = src.match(/>\s*([A-Za-zÀ-ÿ][^<>{}]{1,24}?)\s*<\/(?:button|Button)>/);
  if (btn) b.push(`botao: ${btn[1].trim()}`);
  if (b.length < 3) b.push('texto');
  return b;
}
/** Rotas para onde a tela leva (href, to, navigate, router.push, redirect). */
function linksOf(src) {
  const set = new Set();
  for (const m of src.matchAll(/(?:href|to)=\{?["'`](\/[^"'`#?]*)["'`]/g)) set.add(m[1]);
  for (const m of src.matchAll(/(?:navigate|push|replace|redirect)\(\s*["'`](\/[^"'`#?$]*)["'`]/g)) set.add(m[1]);
  return [...set].map((r) => r.replace(/\/$/, '') || '/');
}

function detect(pkg, files, root) {
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const has = (k) => k in deps;
  const relf = files.map((f) => rel(root, f));
  if (has('expo-router')) return 'expo';
  if (has('next')) return relf.some((f) => /(^|\/)app\/(.*\/)?page\.(tsx|jsx|ts|js)$/.test(f)) ? 'next-app' : 'next-pages';
  if (has('@sveltejs/kit')) return 'sveltekit';
  if (has('nuxt')) return 'nuxt';
  if (has('react-native')) return 'react-native';
  if (has('react-router') || has('react-router-dom') || has('@tanstack/react-router')) return 'react-router';
  if (has('vue-router')) return 'vue';
  if (has('@angular/core')) return 'angular';
  if (has('react')) return 'react';
  if (has('express') || has('fastify') || has('hono') || has('@nestjs/core')) return 'api';
  return 'desconhecido';
}
const FW_LABEL = { expo: 'Expo (React Native)', 'next-app': 'Next.js (App Router)', 'next-pages': 'Next.js (Pages)', sveltekit: 'SvelteKit', nuxt: 'Nuxt', 'react-native': 'React Native', 'react-router': 'React + React Router', vue: 'Vue', angular: 'Angular', react: 'React', api: 'API (Node)', desconhecido: 'Projeto' };

/** Lê o projeto e devolve o mapa. */
function scan(root, pre) {
  if (!root || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error('Pasta não encontrada.');
  const files = pre?.files ?? walk(root);
  // Cada arquivo é lido uma vez só por leitura do projeto (antes relia o mesmo arquivo várias vezes e travava em projetos grandes).
  const memo = pre?.cache ?? new Map();
  const read = (f) => { let v = memo.get(f); if (v === undefined) { v = readFile(f); memo.set(f, v); } return v; };
  let pkg = {};
  try { pkg = JSON.parse(read(path.join(root, 'package.json')) || '{}'); } catch { /* */ }
  const fw = detect(pkg, files, root);
  const mobile = fw === 'expo' || fw === 'react-native';
  const desk = !mobile;
  const screens = [];
  const add = (route, file, src) => { if (!screens.some((s) => s.route === route)) screens.push({ route, file: rel(root, file), title: titleOf(route), blocks: blocksOf(src, desk, titleOf(route)), links: linksOf(src) }); };
  const code = files.filter((f) => CODE.test(f));
  for (const f of code) {
    const r = rel(root, f);
    let m;
    if ((fw === 'next-app' || fw === 'expo') && (m = r.match(/^(?:src\/)?app\/(.*?)(?:\/)?(page|index)?\.(tsx|jsx|ts|js)$/)) && (fw === 'expo' ? !/_layout|\+/.test(r) : m[2] === 'page')) {
      const route = '/' + m[1].split('/').filter((p) => p && !/^\(.*\)$/.test(p) && !/^@/.test(p)).join('/');
      if (fw === 'expo' && m[2] !== 'index' && !m[1]) continue;
      add(fw === 'expo' && m[2] !== 'index' ? route : route.replace(/\/$/, '') || '/', f, read(f));
    } else if (fw === 'next-pages' && (m = r.match(/^(?:src\/)?pages\/(?!api\/|_)(.*?)\.(tsx|jsx|ts|js)$/))) {
      add('/' + m[1].replace(/(^|\/)index$/, '').replace(/\/$/, ''), f, read(f));
    } else if (fw === 'sveltekit' && (m = r.match(/^src\/routes\/(.*?)\/?\+page\.svelte$/))) {
      add('/' + m[1].split('/').filter((p) => p && !/^\(.*\)$/.test(p)).join('/'), f, read(f));
    } else if (fw === 'nuxt' && (m = r.match(/^pages\/(.*?)\.vue$/))) {
      add('/' + m[1].replace(/(^|\/)index$/, ''), f, read(f));
    }
  }
  // React Router / Vue Router: rotas declaradas no código.
  if (!screens.length) {
    const comp = new Map();
    for (const f of code) {
      const src = read(f);
      for (const mm of src.matchAll(/path:\s*["'`](\/?[^"'`]*)["'`][^}]{0,200}?(?:element:\s*<(\w+)|component:\s*(\w+)|Component:\s*(\w+))/g)) comp.set(mm[1], mm[2] || mm[3] || mm[4]);
      for (const mm of src.matchAll(/<Route\b[^>]*?path=["'](\/?[^"']*)["'][^>]*?(?:element=\{<(\w+)|component=\{(\w+))/g)) comp.set(mm[1], mm[2] || mm[3]);
    }
    for (const [route, name] of comp) {
      const file = code.find((f) => path.basename(f).replace(/\.\w+$/, '') === name) ?? code.find((f) => read(f).includes(`function ${name}`)) ?? path.join(root, 'package.json');
      add(route.startsWith('/') ? route : '/' + route, file, read(file));
    }
  }
  // Sem roteador: pastas de telas (screens/pages/views).
  if (!screens.length) {
    for (const f of code) {
      const m = rel(root, f).match(/(?:^|\/)(screens|pages|views|telas)\/([^/]+?)(?:\/index)?\.(tsx|jsx|vue|svelte)$/i);
      if (m) add('/' + m[2].replace(/(Screen|Page|View)$/, '').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase(), f, read(f));
    }
  }
  // APIs
  const apis = [];
  for (const f of code) {
    const r = rel(root, f);
    let m;
    if ((m = r.match(/^(?:src\/)?app\/(?:.*\/)?api\/(.*?)\/?route\.(ts|js)$/)) || (m = r.match(/^(?:src\/)?app\/api\/route\.(ts|js)$/))) {
      const src = read(f);
      const methods = [...src.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((x) => x[1]);
      apis.push({ route: '/api/' + (m[1] || ''), methods: methods.length ? methods : ['GET'], file: r });
    } else if ((m = r.match(/^(?:src\/)?pages\/api\/(.*?)\.(ts|js)$/))) {
      apis.push({ route: '/api/' + m[1].replace(/(^|\/)index$/, ''), methods: ['GET', 'POST'], file: r });
    } else if (/(server|routes?|api|controllers?)/i.test(r)) {
      const src = read(f);
      for (const mm of src.matchAll(/\b(?:app|router|server|fastify)\.(get|post|put|patch|delete)\(\s*["'`]([^"'`]+)["'`]/g)) {
        const hit = apis.find((a) => a.route === mm[2]);
        if (hit) { if (!hit.methods.includes(mm[1].toUpperCase())) hit.methods.push(mm[1].toUpperCase()); } else apis.push({ route: mm[2], methods: [mm[1].toUpperCase()], file: r });
      }
    }
    if (apis.length > 60) break;
  }
  // Banco: Prisma, Drizzle ou SQL de migração.
  const tables = [];
  const prisma = files.find((f) => /schema\.prisma$/.test(f));
  if (prisma) {
    const src = read(prisma);
    for (const m of src.matchAll(/model\s+(\w+)\s*\{([^}]*)\}/g)) {
      const fields = m[2].split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//') && !l.startsWith('@@')).map((l) => {
        const [name, type] = l.split(/\s+/);
        const key = /@id\b/.test(l) ? 'pk' : /@unique\b/.test(l) ? 'uk' : /Id$/.test(name || '') ? 'fk' : '';
        return { name, type: (type || '').replace(/[?[\]]/g, ''), key };
      }).filter((x) => x.name && /^(String|Int|Float|Boolean|DateTime|Json|Decimal|BigInt|Bytes)$/.test(x.type));
      tables.push({ name: m[1], fields, file: rel(root, prisma) });
    }
  } else {
    for (const f of files.filter((x) => /\.sql$/.test(x)).slice(0, 40)) {
      const src = read(f);
      for (const m of src.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?["`]?(?:\w+\.)?["`]?(\w+)["`]?\s*\(([\s\S]*?)\);/gi)) {
        if (tables.some((t) => t.name === m[1])) continue;
        const fields = m[2].split(/,\s*\n/).map((l) => l.trim()).filter((l) => /^["`]?\w/.test(l) && !/^(primary|foreign|constraint|unique|check)\b/i.test(l)).map((l) => {
          const [name, type] = l.replace(/["`]/g, '').split(/\s+/);
          return { name, type: (type || '').toLowerCase(), key: /primary key/i.test(l) ? 'pk' : /references/i.test(l) ? 'fk' : /unique/i.test(l) ? 'uk' : '' };
        });
        tables.push({ name: m[1], fields, file: rel(root, f) });
      }
    }
  }
  return {
    root, name: pkg.name || path.basename(root), framework: fw, frameworkLabel: FW_LABEL[fw], mobile,
    files: files.length, screens: screens.slice(0, 60), apis: apis.slice(0, 60), tables: tables.slice(0, 40),
    scripts: Object.keys(pkg.scripts || {}).slice(0, 12),
  };
}

/** `ensure`: a licença da pasta, a mesma do resto do app (electron/projeto.cjs). Nenhuma porta daqui abre uma pasta sem ela. */
function setup({ getMain, ensure, allow }) {
  const { ipcMain, dialog, shell } = require('electron');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  ipcMain.handle('dev:pick', async (e) => {
    trusted(e);
    const r = await dialog.showOpenDialog(getMain(), { title: 'Escolha a pasta do projeto', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    allow(r.filePaths[0]); // escolher na janela do sistema já é a licença
    return r.filePaths[0];
  });
  ipcMain.handle('dev:scan', async (e, root) => { trusted(e); return scan(await ensure(root)); });
  ipcMain.handle('dev:open', async (e, root, file) => {
    trusted(e);
    const { inside } = require('./projeto.cjs'), full = fs.realpathSync(inside(await ensure(root), file));
    if (!fs.statSync(full).isFile()) throw new Error('Isso não é um arquivo.');
    // abrir é com o sistema, e um .exe, um .bat ou um .js ele pode rodar. O nome que vale é o de verdade, e não o do atalho
    if (NA_PASTA.test(full)) { shell.showItemInFolder(full); return true; }
    if (!ABRE.test(full)) throw new Error('O trama só abre arquivos de texto do projeto.');
    const err = await shell.openPath(full);
    if (err) throw new Error(err);
    return true;
  });
  ipcMain.handle('dev:reveal', async (e, root) => { trusted(e); await shell.openPath(await ensure(root)); return true; });

  // Ao vivo: acompanha a pasta enquanto a pessoa (ou a IA no terminal) desenvolve. A cada mudança,
  // lê o projeto de novo e avisa o quadro, que desenha as telas, APIs e tabelas novas. Só leitura.
  const watchers = new Map(); // root -> { w, timer, files: Map, count }
  const send = (...a) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send(...a); };
  const fire = (root) => {
    const it = watchers.get(root);
    if (!it) return;
    const files = [...it.files.entries()].map(([f, k]) => ({ file: f, kind: k }));
    it.files.clear();
    let result;
    try { result = scan(root); } catch { return; }
    git(root).then((g) => send('dev:change', root, { files, scan: result, git: g, at: Date.now() }));
  };
  ipcMain.handle('dev:watch', async (e, root) => {
    trusted(e);
    const base = await ensure(root), it = watchers.get(base);
    if (it) { it.count++; return { scan: scan(base), git: await git(base) }; }
    let w;
    try {
      w = fs.watch(base, { recursive: true }, (_ev, name) => {
        if (!name) return;
        const rel = String(name).split(path.sep).join('/');
        if (rel.split('/').some((seg) => SKIP.has(seg) || (seg.startsWith('.') && seg !== '.env.example'))) return;
        const cur = watchers.get(base);
        if (!cur) return;
        let st = null;
        try { st = fs.statSync(path.join(base, name)); } catch { /* removido */ }
        if (st && !st.isFile()) return;
        const tipo = tipoMudanca(cur, rel, st);
        if (!tipo) { cur.files.delete(rel); return; }
        cur.files.set(rel, tipo);
        clearTimeout(cur.timer);
        cur.timer = setTimeout(() => fire(base), 1200);
      });
    } catch (err) { throw new Error('Não foi possível acompanhar a pasta: ' + String(err?.message || err)); }
    watchers.set(base, { w, timer: null, files: new Map(), count: 1, since: Date.now(), known: new Map() });
    return { scan: scan(base), git: await git(base) };
  });
  ipcMain.handle('dev:unwatch', (e, root) => {
    trusted(e);
    const base = path.resolve(String(root || ''));
    const it = watchers.get(base);
    if (it && --it.count <= 0) { clearTimeout(it.timer); try { it.w.close(); } catch { /* */ } watchers.delete(base); }
    return true;
  });
  ipcMain.handle('dev:git', async (e, root) => { trusted(e); return git(await ensure(root)); });
}

/**
 * O que aconteceu com o arquivo de verdade (0.29). O Windows avisa também quando um programa só LÊ o arquivo
 * (o Vite ao subir lê index.html e os tsconfig): sem mudança de data/tamanho, não entra no "Projeto ao vivo".
 * '' = nada mudou; 'criou' = nasceu depois que começou a acompanhar; 'mudou'; 'removido'.
 */
function tipoMudanca(cur, rel, st) {
  const antes = cur.known.get(rel);
  if (!st) { cur.known.delete(rel); return cur.files.get(rel) === 'criou' ? '' : 'removido'; }
  const sig = `${st.mtimeMs}:${st.size}`;
  if (antes === sig) return cur.files.get(rel) || '';
  cur.known.set(rel, sig);
  if (cur.files.get(rel) === 'criou') return 'criou';
  if (antes === undefined && st.mtimeMs < cur.since - 1000) return '';
  return antes === undefined && st.birthtimeMs >= cur.since - 1000 ? 'criou' : 'mudou';
}

/** Ramo atual, arquivos alterados e últimos commits (git só leitura). */
function git(root) {
  const { execFile } = require('node:child_process'), { preparar } = require('./git-seguro.cjs');
  const run = (args) => preparar(root, args).then((p) => new Promise((res) => execFile('git', p.args, { cwd: root, timeout: 5000, windowsHide: true, maxBuffer: 2 << 20, env: p.env }, (err, out) => res(err ? null : String(out)))), () => null);
  return Promise.all([
    run(['rev-parse', '--abbrev-ref', 'HEAD']),
    run(['status', '--porcelain']),
    run(['log', '-8', '--pretty=format:%h\t%an\t%ar\t%s']),
    run(['remote', 'get-url', 'origin']),
  ]).then(([branch, status, log, remote]) => branch == null ? null : ({
    branch: branch.trim(),
    changed: (status || '').split('\n').filter(Boolean).slice(0, 200).map((l) => ({ st: l.slice(0, 2).trim(), file: l.slice(3).trim() })),
    commits: (log || '').split('\n').filter(Boolean).map((l) => { const [hash, author, when, ...m] = l.split('\t'); return { hash, author, when, msg: m.join('\t') }; }),
    remote: (remote || '').trim().replace(/\/\/[^@/]+@/, '//'),
  }));
}

module.exports = { scan, setup, git, tipoMudanca };
