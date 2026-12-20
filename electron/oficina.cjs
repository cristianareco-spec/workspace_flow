/**
 * Oficina de código (0.19): o que faz do editor um lugar para programar de verdade.
 * - Símbolos do projeto (funções, classes, tipos): autocompletar que conhece os outros arquivos e "ir para a definição".
 * - Renomear e apagar arquivos (apagar manda para a lixeira do sistema: dá para recuperar).
 * - O que mudou desde o último commit, desfazer um arquivo e pontos de restauração (antes de deixar uma IA mexer).
 * - Depurador de Node: pausa nas linhas marcadas, anda passo a passo e mostra as variáveis.
 * Tudo passa pelas mesmas travas do leitor de projeto: pasta liberada, caminho dentro dela, remetente = janela principal.
 */
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pathToFileURL, fileURLToPath } = require('node:url');

/** Node do computador para o depurador. O trama instalado não aceita --inspect (blindagem), então o código do
 *  projeto roda no Node que o desenvolvedor já tem. Fora do app instalado, usa o próprio Electron como Node. */
function acharNode() {
  const nomes = process.platform === 'win32' ? ['node.exe'] : ['node'];
  const pastas = (process.env.PATH || process.env.Path || '').split(path.delimiter).filter((d) => d && path.isAbsolute(d));
  if (process.platform === 'win32') pastas.push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs'));
  for (const d of pastas) for (const n of nomes) { const f = path.join(d, n); try { if (fs.statSync(f).isFile()) return f; } catch { /* segue */ } }
  return null;
}
let empacotado = false;
try { empacotado = require('electron').app.isPackaged; } catch { /* testes */ }

const RULES = [
  [/^(?:js|jsx|mjs|cjs|ts|tsx|mts|cts|vue|svelte|astro)$/, [
    [/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)/, 'função'],
    [/^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/, 'classe'],
    [/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]+)?=>/, 'função'],
    [/^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*[:=]/, 'valor'],
    [/^\s*(?:export\s+)?(?:declare\s+)?(?:interface|type|enum)\s+([A-Za-z_$][\w$]*)/, 'tipo'],
  ]],
  [/^py$/, [[/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/, 'função'], [/^\s*class\s+([A-Za-z_]\w*)/, 'classe'], [/^([A-Z][A-Z0-9_]{2,})\s*=/, 'valor']]],
  [/^go$/, [[/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/, 'função'], [/^type\s+([A-Za-z_]\w*)/, 'tipo']]],
  [/^rs$/, [[/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)/, 'função'], [/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait|type)\s+([A-Za-z_]\w*)/, 'tipo']]],
  [/^(?:java|kt|cs|swift|dart|php|rb|ex|exs|lua|scala)$/, [[/^\s*(?:[\w<>[\],.?]+\s+)*(?:function|def|fun|func|fn)\s+([A-Za-z_]\w*)/, 'função'], [/^\s*(?:[\w]+\s+)*(?:class|interface|struct|enum|trait|module|protocol)\s+([A-Za-z_]\w*)/, 'classe']]],
  [/^sql$/, [[/^\s*create\s+(?:or\s+replace\s+)?(?:table|view|function|type)\s+(?:if\s+not\s+exists\s+)?["`]?([\w.]+)/i, 'tabela']]],
];
function symbolsOf(src, ext) {
  const rules = (RULES.find(([re]) => re.test(ext)) || [])[1];
  if (!rules) return [];
  const out = []; const ls = src.split('\n');
  for (let i = 0; i < ls.length && out.length < 400; i++) {
    const l = ls[i]; if (l.length > 400) continue;
    for (const [re, tipo] of rules) { const m = re.exec(l); if (m) { out.push({ nome: m[1], tipo, linha: i + 1, trecho: l.trim().slice(0, 120) }); break; } }
  }
  return out;
}

function setup({ ipcMain, dialog, trusted, ensure, inside, git, status, send, walk, extOf, LANG, MAX_SIZE, tick }) {
  const rel = (base, f) => path.relative(base, f).split(path.sep).join('/');
  /* ---------- símbolos ---------- */
  const cache = new Map(); // pasta → Map(arquivo → { mtime, syms })
  ipcMain.handle('proj:symbols', async (e, root) => {
    trusted(e);
    const base = await ensure(root);
    const files = await walk(base, () => {});
    const mine = cache.get(base) || new Map(); cache.set(base, mine);
    const seen = new Set(); const out = [];
    for (let i = 0; i < files.length && i < 6000 && out.length < 30000; i++) {
      const f = files[i], ext = extOf(path.basename(f));
      if (!RULES.some(([re]) => re.test(ext))) continue;
      const r = rel(base, f); seen.add(r);
      let st; try { st = await fsp.stat(f); } catch { continue; }
      if (st.size > MAX_SIZE) continue;
      let c = mine.get(r);
      if (!c || c.mtime !== st.mtimeMs) { try { c = { mtime: st.mtimeMs, syms: symbolsOf(await fsp.readFile(f, 'utf8'), ext) }; mine.set(r, c); } catch { continue; } if (i % 60 === 0) await tick(); }
      for (const s of c.syms) out.push({ ...s, arquivo: r });
    }
    for (const k of [...mine.keys()]) if (!seen.has(k)) mine.delete(k);
    return out;
  });

  /* ---------- renomear e apagar ---------- */
  ipcMain.handle('proj:rename', async (e, root, de, para) => {
    trusted(e);
    const base = await ensure(root);
    const a = inside(base, de, { write: true }), b = inside(base, para, { write: true });
    if (a === base || !fs.existsSync(a)) throw new Error('Arquivo não encontrado.');
    if (!/^[^<>:"|?*\x00-\x1f]+$/.test(String(para)) || /(^|\/)\.\.?(\/|$)/.test(String(para).replace(/\\/g, '/'))) throw new Error('Nome inválido.');
    if (fs.existsSync(b)) throw new Error('Já existe um arquivo com esse nome.');
    await fsp.mkdir(path.dirname(b), { recursive: true });
    await fsp.rename(a, b);
    return { caminho: rel(base, b) };
  });
  ipcMain.handle('proj:delete', async (e, root, file) => {
    trusted(e);
    const base = await ensure(root);
    const full = inside(base, file, { write: true });
    if (full === base || !fs.existsSync(full)) throw new Error('Arquivo não encontrado.');
    const r = await dialog.showMessageBox({ type: 'warning', buttons: ['Mandar para a lixeira', 'Cancelar'], defaultId: 1, cancelId: 1, title: 'Apagar', message: `Apagar ${rel(base, full)}?`, detail: 'Vai para a lixeira do sistema: dá para recuperar de lá.' });
    if (r.response !== 0) throw new Error('Cancelado.');
    await require('electron').shell.trashItem(full);
    return { ok: true };
  });

  /* ---------- o que mudou, desfazer e pontos de restauração ---------- */
  const isRepo = (base) => fs.existsSync(path.join(base, '.git'));
  ipcMain.handle('proj:diff', async (e, root, file) => {
    trusted(e);
    const base = await ensure(root);
    if (!isRepo(base)) throw new Error('Esta pasta não usa Git.');
    const full = inside(base, file); const r = rel(base, full);
    const tracked = await git(base, ['ls-files', '--', r]);
    if (!tracked.trim()) { const src = await fsp.readFile(full, 'utf8').catch(() => ''); return { novo: true, patch: src.split('\n').slice(0, 400).map((l) => '+' + l).join('\n') }; }
    const out = await git(base, ['diff', 'HEAD', '--no-color', '-U3', '--', r]).catch(() => git(base, ['diff', '--no-color', '-U3', '--', r]));
    return { novo: false, patch: out.split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l)).join('\n').slice(0, 60000) };
  });
  ipcMain.handle('proj:undo', async (e, root, file) => {
    trusted(e);
    const base = await ensure(root);
    const full = inside(base, file, { write: true }); const r = rel(base, full);
    const q = await dialog.showMessageBox({ type: 'warning', buttons: ['Desfazer', 'Cancelar'], defaultId: 1, cancelId: 1, title: 'Desfazer alterações', message: `Voltar ${r} para como estava no último commit?`, detail: 'As alterações deste arquivo que não foram gravadas em commit serão perdidas.' });
    if (q.response !== 0) throw new Error('Cancelado.');
    await git(base, ['checkout', 'HEAD', '--', r]);
    return status(base);
  });
  const REF = 'refs/trama/pontos/';
  const pontos = async (base) => (await git(base, ['for-each-ref', '--sort=-creatordate', '--format=%(refname)\t%(objectname:short)\t%(creatordate:iso-strict)\t%(subject)', REF]).catch(() => '')).split('\n').filter(Boolean).slice(0, 30)
    .map((l) => { const [ref, sha, quando, ...n] = l.split('\t'); return { id: ref.slice(REF.length), sha, quando, nome: n.join('\t').replace(/^[Tt]rama: /, '') }; });
  ipcMain.handle('proj:points', async (e, root) => { trusted(e); const base = await ensure(root); return isRepo(base) ? pontos(base) : []; });
  ipcMain.handle('proj:point', async (e, root, nome) => {
    trusted(e);
    const base = await ensure(root);
    if (!isRepo(base)) throw new Error('Pontos de restauração precisam do Git nesta pasta.');
    const titulo = 'trama: ' + (String(nome || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 80) || 'Ponto de restauração');
    // Fotografa tudo (inclusive arquivos novos, respeitando o .gitignore) num índice à parte: não mexe nos seus arquivos nem no que está preparado para commit.
    const idx = path.join(base, '.git', 'trama-index-' + Date.now());
    const env = { GIT_INDEX_FILE: idx };
    try {
      await git(base, ['read-tree', 'HEAD'], env).catch(() => undefined);
      await git(base, ['add', '-A'], env);
      const tree = (await git(base, ['write-tree'], env)).trim();
      const head = (await git(base, ['rev-parse', '--verify', '-q', 'HEAD']).catch(() => '')).trim();
      const sha = (await git(base, ['commit-tree', tree, ...(head ? ['-p', head] : []), '-m', titulo], { GIT_AUTHOR_NAME: 'Trama', GIT_AUTHOR_EMAIL: 'trama@local', GIT_COMMITTER_NAME: 'Trama', GIT_COMMITTER_EMAIL: 'trama@local' })).trim();
      await git(base, ['update-ref', REF + Date.now().toString(36), sha]);
    } finally { fs.rmSync(idx, { force: true }); }
    return pontos(base);
  });
  ipcMain.handle('proj:restore', async (e, root, id) => {
    trusted(e);
    const base = await ensure(root);
    if (!/^[a-z0-9]+$/.test(String(id))) throw new Error('Ponto inválido.');
    const p = (await pontos(base)).find((x) => x.id === id);
    if (!p) throw new Error('Ponto não encontrado.');
    const q = await dialog.showMessageBox({ type: 'warning', buttons: ['Voltar para este ponto', 'Cancelar'], defaultId: 1, cancelId: 1, title: 'Ponto de restauração', message: `Voltar os arquivos para "${p.nome}"?`, detail: 'Antes de voltar, o trama guarda um ponto com o estado de agora, para você poder desistir.' });
    if (q.response !== 0) throw new Error('Cancelado.');
    const agora = (await git(base, ['ls-files', '-co', '--exclude-standard'])).split('\n').filter(Boolean);
    const la = new Set((await git(base, ['ls-tree', '-r', '--name-only', REF + id])).split('\n').filter(Boolean));
    await git(base, ['checkout', REF + id, '--', '.']);
    await git(base, ['reset', '-q']).catch(() => undefined);
    // Arquivos criados depois do ponto saem (vão para a lixeira, não somem).
    const { shell } = require('electron');
    for (const f of agora) if (!la.has(f)) { try { const full = inside(base, f, { write: true }); if (fs.existsSync(full)) await shell.trashItem(full); } catch { /* fica */ } }
    return status(base);
  });

  /* ---------- depurador de Node ---------- */
  const sess = new Map(); // id → sessão
  const stopAll = () => { for (const s of sess.values()) s.kill(); };
  try { require('electron').app.on('before-quit', stopAll); } catch { /* testes */ }
  ipcMain.handle('dbg:start', async (e, root, file, pontosDeParada) => {
    trusted(e);
    const base = await ensure(root);
    const full = inside(base, file);
    if (!/\.(m?js|cjs|m?ts)$/.test(full)) throw new Error('O depurador roda arquivos JavaScript e TypeScript (.js, .mjs, .cjs, .ts).');
    for (const s of sess.values()) if (s.base === base) s.kill();
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const emit = (ev) => send('dbg:event', id, ev);
    const node = acharNode();
    if (!node && empacotado) throw new Error('Para depurar, instale o Node.js (nodejs.org) e abra o trama de novo.');
    const child = node
      ? spawn(node, ['--inspect-brk=127.0.0.1:0', full], { cwd: base, env: { ...process.env, FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
      : spawn(process.execPath, ['--inspect-brk=127.0.0.1:0', full], { cwd: base, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let ws = null, n = 0, first = true, done = false; const wait = new Map(); const scripts = new Map();
    const call = (method, params = {}) => new Promise((res) => { if (!ws || ws.readyState !== 1) return res(null); const i = ++n; wait.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
    const s = { base, kill: () => { if (done) return; done = true; try { ws?.close(); } catch { /* */ } try { child.kill(); } catch { /* */ } sess.delete(id); }, call, bps: [] };
    sess.set(id, s);
    const setBps = async (list) => {
      for (const b of s.bps) await call('Debugger.removeBreakpoint', { breakpointId: b });
      s.bps = [];
      for (const b of (Array.isArray(list) ? list : []).slice(0, 200)) {
        let f; try { f = inside(base, b.file); } catch { continue; }
        const r = await call('Debugger.setBreakpointByUrl', { lineNumber: Math.max(0, Number(b.line) - 1), url: pathToFileURL(f).href });
        if (r?.breakpointId) s.bps.push(r.breakpointId);
      }
    };
    s.setBps = setBps;
    const show = (v) => (v == null ? 'undefined' : v.type === 'string' ? JSON.stringify(String(v.value).slice(0, 200)) : v.type === 'undefined' ? 'undefined' : v.value !== undefined ? String(v.value) : String(v.description || v.type).split('\n')[0].slice(0, 200));
    const onPaused = async (p) => {
      if (first) { first = false; await setBps(pontosDeParada); await call('Debugger.resume'); return; }
      const frames = (p.callFrames || []).map((f) => { const url = scripts.get(f.location.scriptId) || f.url || ''; let arq = ''; try { if (url.startsWith('file:')) { const fp = fileURLToPath(url); if (fp.startsWith(base + path.sep)) arq = rel(base, fp); } } catch { /* */ } return { fn: f.functionName || '(início)', arquivo: arq, linha: f.location.lineNumber + 1, f }; });
      const top = frames.find((f) => f.arquivo);
      if (!top) { await call('Debugger.stepOut'); return; }   // parou dentro do Node ou de uma biblioteca: sai até voltar ao seu código
      const vars = [];
      for (const sc of (top.f.scopeChain || []).filter((x) => x.type === 'local' || x.type === 'block' || x.type === 'closure' || x.type === 'module').slice(0, 4)) {
        const r = await call('Runtime.getProperties', { objectId: sc.object.objectId, ownProperties: true, generatePreview: false });
        for (const pr of (r?.result || []).slice(0, 60)) if (!vars.some((v) => v.nome === pr.name)) vars.push({ nome: pr.name, valor: show(pr.value), onde: sc.type === 'local' || sc.type === 'block' ? 'aqui' : 'fora' });
      }
      emit({ tipo: 'pausa', arquivo: top.arquivo, linha: top.linha, motivo: p.reason === 'exception' ? 'erro' : 'parada', pilha: frames.filter((f) => f.arquivo).slice(0, 12).map(({ fn, arquivo, linha }) => ({ fn, arquivo, linha })), vars: vars.slice(0, 80) });
    };
    const connect = (url) => {
      ws = new WebSocket(url);
      ws.onopen = async () => { await call('Runtime.enable'); await call('Debugger.enable'); await call('Debugger.setPauseOnExceptions', { state: 'uncaught' }); await call('Runtime.runIfWaitingForDebugger'); };
      ws.onmessage = (m) => {
        let d; try { d = JSON.parse(String(m.data)); } catch { return; }
        if (d.id && wait.has(d.id)) { wait.get(d.id)(d.result || null); wait.delete(d.id); return; }
        if (d.method === 'Debugger.scriptParsed') { if (d.params.url) scripts.set(d.params.scriptId, d.params.url); }
        else if (d.method === 'Debugger.paused') void onPaused(d.params);
        else if (d.method === 'Debugger.resumed') emit({ tipo: 'rodando' });
        else if (d.method === 'Runtime.exceptionThrown') { const x = d.params.exceptionDetails; emit({ tipo: 'saida', erro: true, texto: String(x?.exception?.description || x?.text || 'Erro').slice(0, 2000) }); }
        else if (d.method === 'Runtime.executionContextDestroyed') { try { ws.close(); } catch { /* */ } }
      };
      ws.onerror = () => undefined;
    };
    let errBuf = '';
    child.stderr.on('data', (b) => {
      errBuf += String(b);
      const ls = errBuf.split('\n'); errBuf = ls.pop();
      for (const l of ls) {
        const m = /Debugger listening on (ws:\/\/127\.0\.0\.1:\d+\/[\w-]+)/.exec(l);
        if (m && !ws) { connect(m[1]); continue; }
        if (/^For help, see|^Debugger attached|^Waiting for the debugger to disconnect|^Debugger ending on/.test(l)) continue;
        if (l.trim()) emit({ tipo: 'saida', erro: true, texto: l.slice(0, 2000) });
      }
    });
    child.stdout.on('data', (b) => emit({ tipo: 'saida', texto: String(b).slice(0, 8000) }));
    child.on('error', (er) => { emit({ tipo: 'saida', erro: true, texto: String(er.message) }); });
    child.on('exit', (code) => { emit({ tipo: 'fim', codigo: code }); s.kill(); });
    setTimeout(() => { if (!done) { emit({ tipo: 'saida', erro: true, texto: 'Tempo esgotado (10 min). Encerrei a execução.' }); s.kill(); } }, 10 * 60 * 1000).unref?.();
    return { id };
  });
  ipcMain.handle('dbg:cmd', async (e, id, cmd, arg) => {
    trusted(e);
    const s = sess.get(String(id));
    if (!s) return false;
    if (cmd === 'parar') { s.kill(); return true; }
    if (cmd === 'pontos') { await s.setBps(arg); return true; }
    const m = { continuar: 'Debugger.resume', passo: 'Debugger.stepOver', entrar: 'Debugger.stepInto', sair: 'Debugger.stepOut' }[cmd];
    if (!m) throw new Error('Comando desconhecido.');
    await s.call(m);
    return true;
  });
  return { stopAll, symbolsOf };
}

module.exports = { setup, symbolsOf };
