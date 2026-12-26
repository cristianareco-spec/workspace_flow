/**
 * O disco (0.45): dentro do Electron, o fs comum abre um arquivo .asar que encontra e não fecha mais. Quem mexe nas pastas
 * da pessoa usa electron/disco.cjs. Aqui: nenhum módulo desses voltou para o fs comum, e, no Electron de verdade, ler e
 * vigiar um projeto com .asar dentro não deixa nenhum aberto. No Windows, a prova é apagar a pasta com o programa ainda vivo.
 * E apagar uma pasta de uma vez: arquivo só de leitura não atrapalha, e um atalho sai sem levar o que está do outro lado.
 *   node tests/disco-0.45.mjs
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { spawnSync } from 'node:child_process';
const req = createRequire(import.meta.url), raiz = path.join(import.meta.dirname, '..'), erros = []; let n = 0; const ok = (c, m) => { n++; if (!c) erros.push(m); };
/** Só mexem nos dados e nos programas do próprio trama: podem usar o fs comum. */
const LIVRES = new Set(['browser', 'caminhos', 'cifra-contas', 'debug-cofre', 'disco', 'main', 'mcp-stdio', 'preparo', 'sso', 'versoes']);
const todos = ['electron', 'electron/sistema'].flatMap((d) => fs.readdirSync(path.join(raiz, d)).filter((f) => f.endsWith('.cjs')).map((f) => path.join(d, f)));
for (const f of todos) { const s = fs.readFileSync(path.join(raiz, f), 'utf8'), comum = /require\(['"](?:node:)?fs(?:\/promises)?['"]\)/.test(s); ok(!comum || LIVRES.has(path.basename(f, '.cjs')), `${f} usa o fs comum: num projeto com um .asar, o arquivo fica preso até o app fechar. Use require('./disco.cjs')`); ok(!/original-fs/.test(s) || f.endsWith('disco.cjs'), `${f}: o original-fs só em disco.cjs`);
  ok(!comum || f.endsWith('disco.cjs') || !/rmSync\([^;]*recursive/.test(s), `${f} apaga uma pasta inteira com o fs comum: ele para no primeiro arquivo só de leitura e atravessa um atalho. Use require('./disco.cjs')`); }

/** Uma pasta com o que atrapalha: um arquivo só de leitura e um atalho para fora. Depois de `apaga`: ela saiu? E o de fora (2 arquivos), ficou? */
async function provaApagar(apaga, fs, { leitura = true, atalho = true } = {}) {
  const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-apagar-'))), D = path.join(T, 'dentro'), F = path.join(T, 'fora'), diz = {}, fora = ['meu.txt', 'sub/outro.txt'];
  for (const d of [path.join(D, 'git/objetos'), path.join(F, 'sub')]) fs.mkdirSync(d, { recursive: true });
  for (const f of [path.join(D, 'solto.txt'), path.join(D, 'git/objetos/ab'), ...fora.map((x) => path.join(F, x))]) fs.writeFileSync(f, 'x');
  if (leitura) for (const f of [path.join(D, 'git/objetos/ab'), path.join(F, 'meu.txt')]) fs.chmodSync(f, 0o444);
  if (atalho) for (const [para, nome] of [[F, 'atalho'], [path.join(T, 'sumiu'), 'git/quebrado']]) fs.symlinkSync(para, path.join(D, nome), 'junction');
  try { await apaga(D); } catch (e) { diz.erro = `${e.code}: ${e.message}`.slice(0, 160); }
  diz.saiu = !fs.existsSync(D); diz.fora = fora.filter((f) => fs.existsSync(path.join(F, f))).length; await fs.promises.rm(T, { recursive: true, force: true }); return diz;
}
const igual = (a, b, m) => { const [x, y] = [a, b].map((v) => JSON.stringify(v)); ok(x === y, `${m}: deu ${x}, queria ${y}`); };
{
  const D = req('../electron/disco.cjs'), tudo = { recursive: true, force: true }; igual(await provaApagar((p) => D.rmSync(p, tudo), fs), { saiu: true, fora: 2 }, 'apagar a pasta de uma vez');
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-apagar-')), f = path.join(T, 'preso/a.txt'), nada = path.join(T, 'nada'), codigo = (faz) => { try { faz(); return 'foi'; } catch (e) { return e.code; } };
  igual([codigo(() => D.rmSync(nada, tudo)), codigo(() => D.rmSync(nada, { recursive: true })), codigo(() => D.rmSync(nada, { force: true })), codigo(() => D.rmSync(nada))], ['foi', 'ENOENT', 'foi', 'ENOENT'], 'o que não existe');
  fs.mkdirSync(path.dirname(f)); fs.writeFileSync(f, '1'); fs.symlinkSync(path.dirname(f), path.join(T, 'atalho'), 'junction'); D.rmSync(path.join(T, 'atalho'), tudo); igual([fs.existsSync(path.join(T, 'atalho')), fs.existsSync(f)], [false, true], 'apagar o próprio atalho');
  const cru = req('node:fs'), de = cru.unlinkSync; let vezes = 0; cru.unlinkSync = (p) => { if (++vezes < 3) throw Object.assign(new Error('preso'), { code: 'EBUSY' }); return de(p); }; // o antivírus segura por um instante
  igual([codigo(() => D.rmSync(path.dirname(f), tudo)), fs.existsSync(f)], ['EBUSY', true], 'sem pedir para insistir, diz que está preso'); vezes = 0; igual([codigo(() => D.rmSync(path.dirname(f), { ...tudo, maxRetries: 3, retryDelay: 5 })), vezes, fs.existsSync(path.dirname(f))], ['foi', 3, false], 'insistindo, sai na terceira'); cru.unlinkSync = de; fs.rmSync(T, tudo);
}
{ // fechando o app no meio de um clone, o Git que está saindo ainda apaga e grava na mesma pasta
  const D = req('../electron/disco.cjs'), cru = req('node:fs'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-apagar-')), P = path.join(T, 'clone'), tudo = { recursive: true, force: true }, ler = cru.readdirSync, tirar = cru.unlinkSync;
  const monta = () => { for (const d of ['git/objetos', 'git/refs', 'src']) { fs.mkdirSync(path.join(P, d), { recursive: true }); for (const f of ['a', 'b', 'c']) fs.writeFileSync(path.join(P, d, f), 'x'); } };
  const prova = (o) => { const t0 = Date.now(); let c = 'foi'; try { D.rmSync(P, { ...tudo, ...o }); } catch (e) { c = e.code; } cru.readdirSync = ler; cru.unlinkSync = tirar; const l = [c, fs.existsSync(P)], ms = Date.now() - t0; fs.rmSync(P, tudo); return [l, ms]; };
  monta(); cru.readdirSync = (d, ...a) => { const l = ler(d, ...a); if (path.basename(d) === 'objetos') { tirar(path.join(d, 'b')); } if (path.basename(d) === 'git') fs.rmSync(path.join(d, 'refs'), tudo); return l; };
  igual(prova()[0], ['foi', false], 'outro programa apaga junto: um arquivo e uma pasta somem no meio');
  let novos = 0; monta(); cru.unlinkSync = (p) => { tirar(p); if (path.basename(p) === 'c' && novos < 2) fs.writeFileSync(path.join(path.dirname(p), `novo${++novos}`), 'x'); };
  igual(prova({ maxRetries: 3, retryDelay: 5 })[0], ['foi', false], 'outro programa ainda grava: o que nasceu depois sai na volta seguinte');
  monta(); cru.unlinkSync = (p) => { if (path.basename(p) === 'c') throw Object.assign(new Error('preso'), { code: 'EBUSY' }); tirar(p); }; const [l, ms] = prova({ maxRetries: 3, retryDelay: 60 });
  igual(l, ['EBUSY', true], 'arquivos presos de verdade: diz por quê'); ok(ms < 700, `três arquivos presos: a espera é uma só, e não uma por arquivo nem por pasta (${ms} ms)`);
  fs.rmSync(T, tudo);
}

let exe; try { exe = req('electron'); } catch { /* não veio */ }
if (typeof exe === 'string' && fs.existsSync(exe)) {
  const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-disco-'))), DADOS = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-disco-')), asar = fs.readFileSync(path.join(path.dirname(exe), 'resources/default_app.asar'));
  for (const f of ['package.json', 'src/a.js', 'main.js']) { fs.mkdirSync(path.dirname(path.join(T, f)), { recursive: true }); fs.writeFileSync(path.join(T, f), f === 'package.json' ? '{"name":"x","scripts":{"dev":"vite"}}' : 'module.exports = 1;\n'); }
  for (const f of ['programa/app.asar', 'src/dados.asar', 'solto.asar']) { fs.mkdirSync(path.dirname(path.join(T, f)), { recursive: true }); fs.writeFileSync(path.join(T, f), asar); }
  const prova = `
    const path = require('node:path'), puro = require('original-fs'), T = ${JSON.stringify(T)}, DADOS = ${JSON.stringify(DADOS)}, lista = () => { try { return puro.readdirSync('/proc/self/fd'); } catch { return []; } }, abertos = () => lista().map((x) => { try { return puro.readlinkSync('/proc/self/fd/' + x); } catch { return ''; } }).filter((x) => x.startsWith(T) && x.endsWith('.asar'));
    const M = require('node:module'), de = M._load, h = new Map(); M._load = (r, ...a) => (r === 'electron' ? { ipcMain: { handle: (c, f) => h.set(c, f), on() {} }, app: { getPath: () => T, on() {} }, dialog: {}, shell: {}, BrowserWindow: class {} } : de(r, ...a));
    (async () => {
      const diz = {}; const vez = async (nome, f) => { try { await f(); } catch (e) { diz['erro ' + nome] = String(e.message).slice(0, 200); } diz[nome] = abertos(); };
      const projeto = require(${JSON.stringify(path.join(raiz, 'electron/projeto.cjs'))}), rodar = require(${JSON.stringify(path.join(raiz, 'electron/rodar.cjs'))}), { criarVigia } = require(${JSON.stringify(path.join(raiz, 'electron/sistema/vigia.cjs'))});
      const web = {}, p = projeto.setup({ userData: DADOS, getMain: () => ({ webContents: web, isDestroyed: () => true }) }); p.allow(T); const e = { sender: web };
      const D = require(${JSON.stringify(path.join(raiz, 'electron/disco.cjs'))}), um = T + '/solto.asar'; // primeiro, o próprio disco
      for (const f of ['statSync', 'lstatSync', 'existsSync', 'readFileSync', 'realpathSync', 'accessSync']) await vez('disco ' + f, () => D[f](um)); for (const f of ['stat', 'lstat', 'readFile', 'realpath', 'access']) await vez('disco promises.' + f, () => D.promises[f](um)); await vez('disco copia', () => D.promises.copyFile(um, um + '.copia')); await vez('disco lista', () => D.promises.readdir(T, { withFileTypes: true }));
      for (const [c, a] of [['proj:list', ['']], ['proj:list', ['programa']], ['proj:list', ['src']], ['proj:scan', []], ['proj:search', ['module']], ['proj:git', []]]) if (h.has(c)) await vez(c + ' ' + (a[0] ?? ''), () => h.get(c)(e, T, ...a));
      await vez('rodar', () => rodar.detect(T, {})); const v = criarVigia({ avisa: () => {} }); await vez('vigia', async () => { if (!(await v.vigiar(T))) throw new Error('não vigiou'); puro.writeFileSync(T + '/programa/novo.asar', 'x'); await new Promise((r) => setTimeout(r, 400)); }); v.largar(); diz.canais = [...h.keys()].filter((x) => /^proj:/.test(x)).length;
      try { await D.promises.rm(T, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 }); } catch (e) { diz['erro apagar o projeto'] = String(e.message).slice(0, 200); } diz.saiu = !puro.existsSync(T);
      console.log('@@' + JSON.stringify(diz)); process.exit(0);
    })();`;
  const r = spawnSync(exe, ['-e', prova], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8', timeout: 60_000 }), diz = JSON.parse(/@@(.*)/.exec(r.stdout)?.[1] ?? 'null'); if (process.env.VER) console.log(diz, r.stderr.slice(0, 800));
  ok(diz && diz.canais > 3, `a prova rodou no Electron: ${r.stderr.slice(0, 600)}`); ok(diz?.saiu, 'com o programa vivo, a pasta do projeto sai inteira'); for (const [k, l] of Object.entries(diz ?? {})) if (Array.isArray(l)) ok(!l.length, `${k}: ficou aberto ${l.map((x) => path.relative(T, x))}`); else ok(!k.startsWith('erro'), `${k}: ${l}`);
  for (const d of [T, DADOS]) fs.rmSync(d, { recursive: true, force: true });
  // apagar de uma vez, no Electron: o nosso, e o comum só para saber o que ele faz neste sistema
  const apagar = `const os = require('node:os'), path = require('node:path'), puro = require('original-fs'), D = require(${JSON.stringify(path.join(raiz, 'electron/disco.cjs'))}), tudo = { recursive: true, force: true }, prova = ${provaApagar};
    (async () => { const diz = { nosso: await prova((p) => D.rmSync(p, tudo), puro), 'sem pressa': await prova((p) => D.promises.rm(p, tudo), puro) }; for (const [nome, o] of [['leitura', { atalho: false }], ['atalho', { leitura: false }]]) diz['comum ' + nome] = await prova((p) => puro.rmSync(p, tudo), puro, o); console.log('@@' + JSON.stringify(diz)); process.exit(0); })();`;
  const a = spawnSync(exe, ['-e', apagar], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8', timeout: 60_000 }), viu = JSON.parse(/@@(.*)/.exec(a.stdout)?.[1] ?? 'null'); console.log('apagar de uma vez no Electron:', JSON.stringify(viu)); for (const x of ['nosso', 'sem pressa']) igual(viu?.[x], { saiu: true, fora: 2 }, `no Electron, apagar a pasta inteira (${x}) ${a.stderr.slice(0, 300)}`);
}
console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `disco: ${erros.length} de ${n} falharam` : `disco: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
