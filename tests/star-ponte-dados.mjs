/**
 * A ponte do APK Star: o cliente do programa em Rust, o que a tela pode pedir e o que vai no instalador. Sem abrir o Electron.
 *   node tests/star-ponte-dados.mjs                       um programa de mentira, e o de verdade se houver um construído
 *   node tests/star-ponte-dados.mjs --real                o mesmo, e faltar o de verdade é erro (é assim no GitHub)
 *   node tests/star-ponte-dados.mjs --montar              também monta o que vai no instalador, numa pasta à parte (demora)
 *   node tests/star-ponte-dados.mjs release/win-unpacked  confere o app já montado: o programa está lá, bate com a impressão e abre
 * CARGO_TARGET_DIR diz onde está o programa construído (o costume é star/target). STAR_CHROME: um Chrome, para ligar numa página.
 * Os APKs são inventados pelo próprio star-apk (fixtures). O adb também é de mentira.
 */
import crypto from 'node:crypto'; import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { EventEmitter } from 'node:events';
import { dentroDoPrograma, licencas, preparar, serve } from '../scripts/impressao-star.mjs';
const req = createRequire(import.meta.url), raiz = path.join(import.meta.dirname, '..'), C = req('../electron/star-cliente.cjs'), P = req('../electron/apk-star.cjs');
const erros = [], avisos = []; let n = 0;
const ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => { const [x, y] = [a, b].map((v) => JSON.stringify(v)); ok(x === y, `${m}: deu ${x}, queria ${y}`); };
const espera = (ms) => new Promise((r) => { setTimeout(r, ms); }), ate = async (f, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) return false; await espera(10); } return true; };
const erroDe = (p) => Promise.resolve().then(() => (typeof p === 'function' ? p() : p)).then(() => null, (e) => e), codigo = async (p) => (await erroDe(p))?.codigo ?? 'foi';
const args = process.argv.slice(2), fim = () => { for (const a of avisos) console.log(`-    ${a}`); console.log(erros.length ? `FALHOU (${erros.length} de ${n})\n- ${erros.join('\n- ')}` : `star-ponte: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0); };

/* ---------- o app montado ---------- */
const montado = args.find((a) => !a.startsWith('--'));
if (montado) {
  const recursos = path.join(path.resolve(montado), 'resources'), i = JSON.parse(req('@electron/asar').extractFile(path.join(recursos, 'app.asar'), path.join('electron', 'apk-star.json')).toString());
  ok(i.sha256, 'a impressão está vazia: o app saiu sem o APK Star');
  if (i.sha256) {
    const c = C.criarCliente({ achar: () => C.acharPrograma({ instalado: true, recursos, impressao: i }) });
    igual(await c.versao().catch((e) => e.message), i.versao, 'o programa que vai no app abre e diz a versão'); await c.fechar();
    for (const f of ['apk-star.txt', 'rust-biblioteca.html']) ok(fs.existsSync(path.join(recursos, 'licencas', f)), `falta licencas/${f}`);
  }
  fim();
}

const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-star-'))), noFim = [() => fs.rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })];
process.on('exit', () => { for (const f of noFim.reverse()) try { f(); } catch { /* segue */ } });

/* ---------- um programa de mentira ---------- */
const FALSO = path.join(T, 'falso.cjs');
fs.writeFileSync(FALSO, `
const modo = process.argv[2] ?? '', diz = (x) => process.stdout.write(JSON.stringify(x) + '\\n'), fs = require('node:fs');
if (modo === 'cai') process.exit(3);
if (modo === 'mudo') { setInterval(() => {}, 1e3); process.stdin.resume(); }
else require('node:readline').createInterface({ input: process.stdin }).on('line', async (l) => {
  const { id, metodo, params: p } = JSON.parse(l), bom = (resultado) => diz({ id, ok: true, resultado });
  if (metodo === 'versao') return bom({ versao: '9.9.9', protocolo: modo === 'outro' ? 2 : 1 });
  if (metodo === 'eco') return bom(p);
  if (metodo === 'ambiente') return bom(Object.keys(process.env));
  if (metodo === 'demora') return setTimeout(() => bom(p), p.ms);
  if (metodo === 'erro') return diz({ id, ok: false, erro: { codigo: 'adb', mensagem: 'não deu', detalhe: 'adb_sem_servidor' } });
  if (metodo === 'morre') { process.stderr.write('x'.repeat(50000) + 'FIM'); return setTimeout(() => process.exit(1), 50); }
  if (metodo === 'nunca') return;
  if (metodo === 'pedacos') { const b = Buffer.from('lixo que não é JSON\\n\\n[1]\\n{"id":"outro","ok":true}\\n' + JSON.stringify({ id, ok: true, resultado: 'çã🙂' }) + '\\n'); for (const x of b) { process.stdout.write(Buffer.from([x])); await new Promise((r) => setImmediate(r)); } return; }
  if (metodo === 'grande') return process.stdout.write('y'.repeat(p.n));
  if (metodo === 'anota') { fs.appendFileSync(p.f, p.t); return bom({}); }
  if (metodo === 'juntos') return process.stdout.write(JSON.stringify({ id, ok: true, resultado: { sessao: 's1' } }) + '\\n' + JSON.stringify({ aviso: 'cdp.evento', dados: { sessao: 's1' } }) + '\\n');
});`);
const falso = (modo = '', o = {}) => C.criarCliente({ achar: () => ({ comando: process.execPath, args: [FALSO, modo] }), ...o });
{
  let caiu = ''; const visto = [], c = falso('', { aoCair: (r) => { caiu = r; }, aoAviso: (q, d) => visto.push([q, d]) });
  ok(!c.aberto(), 'sem pedido, nada abre');
  igual(await c.versao(), '9.9.9', 'a versão'); igual(await c.chamar('eco', { a: 'é' }), { a: 'é' }, 'ida e volta');
  const ordem = []; await Promise.all([80, 40, 1].map((ms) => c.chamar('demora', { ms }).then((r) => ordem.push(r.ms)))); igual(ordem, [1, 40, 80], 'cada resposta vai para quem pediu, na ordem em que chega');
  igual(await c.chamar('pedacos'), 'çã🙂', 'resposta em pedaços de um byte, com lixo antes');
  { const e = await erroDe(c.chamar('erro')); igual([e.message, e.codigo, e.detalhe], ['não deu', 'adb', 'adb_sem_servidor'], 'o erro do programa'); }
  process.env.TESTE_API_KEY = 'segredo'; { const d = falso(); const l = await d.chamar('ambiente'); // No Windows, o Node sempre acrescenta estas ao programa que abre (lista fixa do libuv). Fora elas, nada do ambiente passa.
    const doNode = process.platform === 'win32' ? /^(?:HOMEDRIVE|HOMEPATH|LOGONSERVER|PATH|SYSTEMDRIVE|SYSTEMROOT|TEMP|USERDOMAIN|USERNAME|USERPROFILE|WINDIR)$/i : /^$/;
    ok(Array.isArray(l) && !l.includes('TESTE_API_KEY') && !l.some((k) => !doNode.test(k) && /KEY|PATH|HOME/i.test(k)), `o ambiente do trama não vai junto: ${l}`); await d.fechar(); }
  igual(await codigo(c.chamar('nunca', {}, { prazo: 60 })), 'prazo', 'sem resposta no prazo'); igual(await codigo(c.chamar('demora', { ms: 80 }, { prazo: 20 })), 'prazo', 'resposta atrasada'); await espera(120); igual(await c.chamar('eco', { b: 1 }), { b: 1 }, 'a atrasada não atrapalha o próximo');
  igual(await codigo(c.chamar('eco', { t: 'x'.repeat(C.MAX_VAI) })), 'pedido_grande', 'pedido grande nem sai'); igual(await c.chamar('eco', { b: 2 }), { b: 2 }, 'e a conversa segue');
  { let antes; await c.chamar('juntos', {}, { aoChegar: (r) => { antes = [r.sessao, visto.length]; } }); await ate(() => visto.length); igual([antes, visto.length], [['s1', 0], 1], 'a sessão fica conhecida antes do primeiro aviso dela'); }
  const juntas = [c.chamar('nunca'), c.chamar('nunca'), c.chamar('morre')].map(codigo); igual(await Promise.all(juntas), ['caiu', 'caiu', 'caiu'], 'caiu: quem esperava sabe na hora');
  ok(caiu.length <= 8192 && caiu.endsWith('FIM'), `do registro fica só o fim (${caiu.length})`); igual(await c.chamar('eco', { c: 3 }), { c: 3 }, 'o próximo pedido abre outro');
  const f = path.join(T, 'ultimo.txt'); await c.fechar([['anota', { f, t: 'tchau' }]]); igual(fs.readFileSync(f, 'utf8'), 'tchau', 'os últimos pedidos são cumpridos antes de sair'); igual(await codigo(() => c.chamar('eco')), 'fechado', 'depois de fechar, não abre de novo');
}
{ const c = falso('', { maxVem: 100000 }); igual(await codigo(c.chamar('grande', { n: 200000 })), 'resposta_grande', 'linha sem fim é cortada'); igual(await c.chamar('eco', {}), {}, 'e o trama segue'); await c.fechar(); }
{
  let abriu = 0; const c = C.criarCliente({ achar: () => { abriu++; return { comando: process.execPath, args: [FALSO, 'cai'] }; }, descanso: 300 });
  igual([await codigo(c.versao()), await codigo(c.versao()), await codigo(c.versao()), await codigo(() => c.versao()), await codigo(() => c.versao()), abriu], ['caiu', 'caiu', 'caiu', 'desistiu', 'desistiu', 3], 'caiu três vezes ao abrir: descansa');
  await espera(320); igual([await codigo(c.versao()), abriu], ['caiu', 4], 'depois do descanso, tenta de novo');
  const m = falso('mudo', { prazoAbrir: 80 }); igual(await codigo(m.versao()), 'prazo', 'programa que abre e não fala');
  const o = falso('outro'); for (let i = 0; i < 4; i++) igual(await codigo(o.versao()), 'protocolo', 'programa de outra versão, sempre com o mesmo motivo');
  const s = C.criarCliente({ achar: () => ({ comando: path.join(T, 'não existe') }) }); igual(await codigo(s.versao()), 'nao_abriu', 'programa que não abre');
}

/* ---------- o programa é o nosso? ---------- */
/** Um .exe só com o que importa: cabeçalhos e corpo. */
function exe(corpo, maquina = 0x8664) {
  const b = Buffer.alloc(512 + corpo.length), pe = 0x80, op = pe + 24; b.write('MZ'); b.writeUInt32LE(pe, 0x3c); b.write('PE\0\0', pe, 'latin1'); b.writeUInt16LE(maquina, pe + 4);
  b.writeUInt16LE(0x20b, op); b.writeUInt32LE(16, op + 108); b.write(corpo, 512); return b;
}
/** O que o instalador faz ao assinar: completa até 8, põe a assinatura no fim e escreve a soma e o endereço dela. */
function assinar(b) {
  const x = Buffer.concat([b, Buffer.alloc((8 - (b.length % 8)) % 8), Buffer.alloc(64, 7)]), op = 0x80 + 24; x.writeUInt32LE(12345, op + 64); x.writeUInt32LE(x.length - 64, op + 112 + 32); x.writeUInt32LE(64, op + 112 + 36); return x;
}
{
  const b = exe('programa'), b3 = exe('programa!!!'), i = C.impressaoDe(b), a = assinar(b);
  ok(C.confere(b, i), 'o mesmo programa'); ok(C.confere(a, i), 'o mesmo, assinado'); ok(C.confere(assinar(b3), C.impressaoDe(b3)), 'assinado, com tamanho fora da conta de 8'); ok(!C.confere(b3, i) && !C.confere(assinar(b3), i), 'outro programa');
  const m = Buffer.from(a); m[515] ^= 1; ok(!C.confere(m, i), 'assinado e com o corpo mexido'); ok(!C.confere(Buffer.concat([a, Buffer.from('x')]), i), 'assinado, com sobra no fim'); ok(!C.confere(b, { sha256: null }) && !C.confere(b, undefined), 'sem impressão, nada confere');
  igual([C.semAssinatura(Buffer.from('MZ')), C.semAssinatura(Buffer.alloc(0)), C.semAssinatura(Buffer.from('\x7fELF'))], ['', '', ''], 'o que não é .exe'); { const s = Buffer.from('programa de outro sistema'); ok(C.confere(s, C.impressaoDe(s)) && !C.confere(Buffer.from('outro'), C.impressaoDe(s)), 'fora do Windows, a impressão é a do arquivo inteiro'); }
  igual([serve(b, 'win32'), serve(exe('x', 0x14c), 'win32'), serve(Buffer.from('nada'), 'win32')], [true, false, false], 'só programa de 64 bits');

  const R = path.join(T, 'recursos'), onde = path.join(R, 'bin', 'apk-star.exe'), acha = (impressao, o = {}) => codigo(async () => C.acharPrograma({ instalado: true, recursos: R, impressao, plataforma: 'win32', ...o }));
  igual(await acha(i), 'sem_programa', 'instalado sem o programa'); fs.mkdirSync(path.dirname(onde), { recursive: true }); fs.writeFileSync(onde, a);
  igual([await acha(i), await acha({ sha256: null }), await acha(C.impressaoDe(b3))], ['foi', 'sem_programa', 'alterado'], 'instalado: o certo abre, sem impressão não há programa, trocado não abre');
  igual(await acha(null, { instalado: false, raiz: T }), 'sem_programa', 'no desenvolvimento, sem construir');
  for (const d of ['debug', 'release']) { fs.mkdirSync(path.join(T, 'star/target', d), { recursive: true }); fs.writeFileSync(path.join(T, 'star/target', d, 'apk-star'), ''); igual(C.acharPrograma({ instalado: false, raiz: T, plataforma: 'linux' }).comando, path.join(T, 'star/target', d, 'apk-star'), 'no desenvolvimento, o release vem antes'); }
}

/* ---------- montar o instalador ---------- */
{
  const pacote = path.join(T, 'pacote'), saida = path.join(T, 'apk-star.json'), le = () => JSON.parse(fs.readFileSync(saida, 'utf8')), de = (o) => preparar({ pacote, saida, conta: () => {}, ...o });
  fs.mkdirSync(path.join(pacote, 'bin'), { recursive: true }); fs.writeFileSync(path.join(pacote, 'bin/velho'), 'x'); fs.writeFileSync(saida, '{"sha256":"velho"}');
  ok(/só é montado em/.test(de({ plataforma: process.platform === 'win32' ? 'linux' : 'win32' })), 'em outro sistema, diz por que não montou'); igual([le().sha256, fs.existsSync(pacote)], [null, false], 'e não sobra o programa nem a impressão de antes');
  const lugar = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH'), antes = process.env[lugar]; process.env[lugar] = T; const semRust = de(); process.env[lugar] = antes; ok(/não está instalado/.test(semRust), `sem Rust, o trama é montado sem o programa: ${semRust}`); igual(le(), { programa: 'apk-star', sha256: null }, 'a impressão vazia');
  igual(JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8')).build.extraResources, [{ from: 'star/target/pacote', to: '.' }], 'o instalador leva a pasta preparada');
  // as licenças: só o que vai dentro do programa, e texto igual aparece uma vez
  const L = (nome, arq) => { const d = path.join(T, 'lib', nome); fs.mkdirSync(d, { recursive: true }); for (const [f, t] of Object.entries(arq)) fs.writeFileSync(path.join(d, f), t); return { id: nome, name: nome, version: '1.0.0', license: 'MIT', source: 'registry', manifest_path: path.join(d, 'Cargo.toml'), repository: null }; };
  const pk = [{ id: 'eu', name: 'apk-star', source: null }, L('b', { 'LICENSE-MIT': 'texto' }), L('a', { LICENSE: 'texto' }), L('so-teste', {})], no = (id, ...deps) => ({ id, deps: deps.map(([pkg, kind = null]) => ({ pkg, dep_kinds: [{ kind }] })) });
  const dentro = dentroDoPrograma({ packages: pk, resolve: { nodes: [no('eu', ['b'], ['so-teste', 'dev']), no('b', ['a'], ['eu']), no('a'), no('so-teste')] } }); igual(dentro.map((p) => p.name), ['a', 'b'], 'fora os testes e o que é nosso');
  const t = licencas(dentro); igual([t.split('\n').filter((x) => x === 'texto').length, t.includes('LICENSE-MIT: igual ao de a 1.0.0, LICENSE')], [1, true], 'texto repetido uma vez só'); ok(/so-teste 1\.0\.0 não traz/.test((await erroDe(() => licencas([pk[3]])))?.message), 'biblioteca sem licença escrita para a montagem');
}

/* ---------- a ponte ---------- */
/** Um Electron de mentira: guarda os canais e o que foi mandado para a tela. */
function ponte({ diz = true, extra = {} } = {}) {
  const canais = new Map(), app = Object.assign(new EventEmitter(), { isPackaged: false }), wc = Object.assign(new EventEmitter(), { send: (c, a) => foi.push([c, a]) }), foi = [], perguntas = [], dados = fs.mkdtempSync(path.join(T, 'dados-'));
  const win = { webContents: wc, isDestroyed: () => false }, escolha = { canceled: true, filePaths: [] };
  P.setup({ getMain: () => win, DATA: dados, electron: { app, ipcMain: { handle: (c, f) => canais.set(c, f) }, dialog: { showOpenDialog: async () => escolha } }, perguntar: async (p) => { perguntas.push(p); return typeof diz === 'function' ? diz() : diz; }, cliente: extra });
  const e = { sender: wc }, pede = (c, ...a) => canais.get(`star:${c}`)(e, ...a);
  return { app, canais, dados, foi, perguntas, escolha, wc, pede };
}
/** O mesmo programa de mentira, agora com os métodos do APK Star e uma lista do que foi pedido. */
const STAR = path.join(T, 'star.cjs'), DIARIO = path.join(T, 'diario.txt');
fs.writeFileSync(STAR, `
const fs = require('node:fs'), crypto = require('node:crypto'), diz = (...l) => process.stdout.write(l.map((x) => JSON.stringify(x) + '\\n').join('')); let s = 0;
require('node:readline').createInterface({ input: process.stdin }).on('line', (l) => {
  const { id, metodo, params: p } = JSON.parse(l), bom = (resultado) => ({ id, ok: true, resultado }), mau = (codigo, mensagem, detalhe) => ({ id, ok: false, erro: { codigo, mensagem, detalhe } });
  if (metodo !== 'versao') fs.appendFileSync(${JSON.stringify(DIARIO)}, JSON.stringify([metodo, p, metodo === 'adb.instalar' ? fs.readFileSync(p.caminho, 'utf8') : undefined]) + '\\n');
  if (metodo === 'versao') return diz(bom({ versao: '1.2.3', protocolo: 1 }));
  if (metodo === 'apk.ler') { let t; try { t = fs.readFileSync(p.caminho, 'utf8'); } catch { return diz(mau('apk', 'não deu para abrir')); } if (t === 'ruim') return diz(mau('apk', 'este arquivo não é um APK')); return diz(bom({ pacote: 'com.exemplo.app', versao_nome: '1.0', versao_codigo: 1, rotulo: 'Meu\\u202e app\\nfalso', assinaturas: { v1: false, v2: t !== 'solto', v3: false }, sha256: crypto.createHash('sha256').update(t).digest('hex') })); }
  if (metodo === 'adb.aparelhos') return diz(fs.existsSync(${JSON.stringify(path.join(T, 'sem-adb'))}) ? mau('adb', 'sem servidor', 'adb_sem_servidor') : bom([{ serial: 'A1', estado: 'device', modelo: 'Pixel_7' }, { serial: 'B2', estado: 'unauthorized', modelo: null }]));
  if (metodo === 'adb.instalar') return diz(p.serial === 'A1' ? bom({}) : mau('adb', 'não'));
  if (metodo === 'adb.webviews') return diz(bom([{ nome: 'webview_devtools_remote_9', remoto: 'x', tipo: 'webview', pid: 9, pacote: 'com.exemplo.app' }, { nome: 'chrome_devtools_remote', pacote: null }]));
  if (metodo === 'adb.encaminhar') return diz(bom({ porta_local: 4100 }));
  if (metodo === 'cdp.alvos') return diz(bom(p.porta === 9 ? [] : p.porta === 7 ? [{ id: 'B', tipo: 'page', url: 'https://banco.exemplo/conta', titulo: 'Banco', ws: 'ws://127.0.0.1:7/b' }, { id: 'P', tipo: 'page', url: 'http://localhost:5173/', titulo: 'Projeto', ws: 'ws://127.0.0.1:7/p' }, { id: 'V', tipo: 'page', url: 'about:blank', titulo: '', ws: 'ws://127.0.0.1:7/v' }, { id: 'L', tipo: 'page', url: 'https://longe/', ws: 'ws://10.0.0.1:7/l' }] : [{ tipo: 'service_worker', url: 'https://x/', ws: 'ws://127.0.0.1:' + p.porta + '/w' }, { tipo: 'page', url: 'https://longe/', ws: 'ws://10.0.0.1:' + p.porta + '/a' }, { tipo: 'page', url: 'about:blank', titulo: '', ws: 'ws://127.0.0.1:' + p.porta + '/b' }, { tipo: 'page', url: 'https://app.local/', titulo: 'Início', ws: 'ws://127.0.0.1:' + p.porta + '/c' }]));
  if (metodo === 'cdp.ligar') { const sessao = 's' + ++s; return diz(bom({ sessao }), { aviso: 'cdp.evento', dados: { sessao, metodo: 'Inspector.cedo', params: { n: 1 } } }); }
  if (metodo === 'cdp.enviar' && p.metodo === 'fecha') return diz(bom({}), { aviso: 'cdp.fechou', dados: { sessao: p.sessao } });
  if (metodo === 'cdp.enviar' && p.metodo === 'morre') return process.exit(1);
  if (metodo === 'cdp.enviar') return diz(bom({ recebi: p }));
  diz(bom({}));
});`);
const diario = () => { try { return fs.readFileSync(DIARIO, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } }, feitos = (m) => diario().filter(([x]) => x === m), limpaDiario = () => fs.rmSync(DIARIO, { force: true });
const comStar = (o = {}) => ponte({ ...o, extra: { achar: () => ({ comando: process.execPath, args: [STAR] }), ...o.extra } }), msg = async (p) => (await erroDe(p))?.message ?? 'foi';
{
  const p = comStar(), apk = path.join(T, 'meu app.apk'), copias = () => { try { return fs.readdirSync(path.join(p.dados, 'apk-star')); } catch { return []; } }; fs.writeFileSync(apk, 'conteudo');
  igual([...p.canais.keys()].sort(), ['abrir', 'aparelhos', 'desligar', 'enviar', 'escolher', 'estado', 'instalar', 'ler', 'ligar', 'paginas', 'telas'].map((x) => `star:${x}`), 'os canais');
  for (const [c, f] of p.canais) igual((await erroDe(() => f({ sender: {} })))?.message, 'Sem permissão.', `${c} só ouve a tela do trama`);
  { const pre = fs.readFileSync(path.join(raiz, 'electron/preload.cjs'), 'utf8'); for (const c of p.canais.keys()) ok(pre.includes(`'${c}'`), `${c} está na ponte da tela`); ok(!/apk.?star|['"`]star:|star-cliente/i.test(['tools', 'tools-novelo', 'mcp-stdio', 'agente'].map((f) => fs.readFileSync(path.join(raiz, `electron/${f}.cjs`), 'utf8')).join('')), 'nenhuma ferramenta da IA fala do APK Star'); }
  igual(await p.pede('estado'), { pronto: true, versao: '1.2.3' }, 'pronto');
  igual(await p.pede('escolher'), null, 'desistiu de escolher'); Object.assign(p.escolha, { canceled: false, filePaths: [apk] });
  const a = await p.pede('escolher'); igual([a.arquivo, a.info.pacote, JSON.stringify(a).includes(T)], ['meu app.apk', 'com.exemplo.app', false], 'a ficha vem sem o caminho');
  igual([await msg(p.pede('ler', path.join(T, 'x.txt'))), await msg(p.pede('ler', 'meu app.apk')), await msg(p.pede('ler', 3)), await msg(p.pede('ler', path.join(T, 'x.apk')))], ['Escolha um arquivo .apk.', 'Escolha um arquivo .apk.', 'Pedido inválido.', 'não deu para abrir'], 'o que não dá para ler');
  igual(await p.pede('instalar', a.token, 'A1'), true, 'instalou'); const q = p.perguntas[0];
  igual([q.titulo, q.licenca, q.codigo, q.nota], ['Instalar “Meu⟨U+202E⟩ app falso” em Pixel 7?', true, 'com.exemplo.app\nversão 1.0\nmeu app.apk', 'Aparelho: Pixel 7 (A1).'], 'a pergunta');
  { const [, d, corpo] = feitos('adb.instalar')[0]; ok(d.caminho.startsWith(path.join(p.dados, 'apk-star')) && corpo === 'conteudo', 'o que vai para o aparelho é a cópia guardada'); igual(copias(), [], 'e a cópia sai depois'); }
  igual([await msg(p.pede('instalar', a.token, 'B2')), await msg(p.pede('instalar', a.token, 'C3')), await msg(p.pede('instalar', 'inventado', 'A1')), p.perguntas.length], ['Aceite o aviso de depuração na tela do aparelho e tente de novo.', 'O aparelho não está mais ligado a este computador.', 'Escolha o APK de novo.', 1], 'nem pergunta quando não dá');
  fs.writeFileSync(path.join(T, 'solto.apk'), 'solto'); const s = await p.pede('ler', path.join(T, 'solto.apk')); await p.pede('instalar', s.token, 'A1'); ok(/não tem assinatura/.test(p.perguntas.at(-1).nota), 'sem assinatura, a pergunta avisa');
  igual(await p.pede('telas', 'A1'), [{ soquete: 'webview_devtools_remote_9', pacote: 'com.exemplo.app' }, { soquete: 'chrome_devtools_remote' }], 'as telas'); igual(await p.pede('abrir', 'A1', 'com.exemplo.app'), undefined, 'abrir');
  fs.writeFileSync(path.join(T, 'sem-adb'), ''); igual([await p.pede('aparelhos'), await msg(p.pede('instalar', a.token, 'A1'))], [{ lista: [], semAdb: true }, 'O aparelho não está mais ligado a este computador.'], 'sem adb não é erro'); fs.rmSync(path.join(T, 'sem-adb')); igual((await p.pede('aparelhos')).lista.length, 2, 'com adb');
  p.app.emit('will-quit');
}
{ // a pessoa disse não; e o arquivo trocado entre a ficha e o sim
  const apk = path.join(T, 'troca.apk'); fs.writeFileSync(apk, 'bom'); limpaDiario();
  const nao = comStar({ diz: false }), n1 = await nao.pede('ler', apk); igual([await nao.pede('instalar', n1.token, 'A1'), feitos('adb.instalar').length], [false, 0], 'disse não: nada vai para o aparelho'); nao.app.emit('will-quit');
  const troca = comStar({ diz: () => { fs.writeFileSync(apk, 'mau'); return true; } }), t1 = await troca.pede('ler', apk); igual([await msg(troca.pede('instalar', t1.token, 'A1')), feitos('adb.instalar').length, fs.readdirSync(path.join(troca.dados, 'apk-star'))], ['O arquivo mudou depois que você viu a ficha. Escolha o APK de novo.', 0, []], 'arquivo trocado não é instalado');
  const some = comStar({ diz: () => { fs.rmSync(apk); return true; } }); fs.writeFileSync(apk, 'bom'); const s1 = await some.pede('ler', apk); igual(await msg(some.pede('instalar', s1.token, 'A1')), 'O arquivo não está mais no lugar. Escolha o APK de novo.', 'arquivo que sumiu'); troca.app.emit('will-quit'); some.app.emit('will-quit');
  let solta; const dois = comStar({ diz: () => new Promise((r) => { solta = r; }) }); fs.writeFileSync(apk, 'bom'); const d1 = await dois.pede('ler', apk), um = dois.pede('instalar', d1.token, 'A1'); await ate(() => solta); igual(await msg(dois.pede('instalar', d1.token, 'A1')), 'Já tem uma instalação em andamento neste aparelho.', 'uma instalação por vez'); solta(false); await um; dois.app.emit('will-quit');
}
{ // a tela do app
  limpaDiario(); const p = comStar(), t = await p.pede('ligar', { serial: 'A1', soquete: 'webview_devtools_remote_9' });
  igual([t.url, t.titulo, p.foi.length], ['https://app.local/', 'Início', 0], 'liga na página com endereço, e nenhum aviso vem antes da resposta'); await ate(() => p.foi.length); igual(p.foi, [['star:aviso', { tipo: 'cdp', sessao: t.sessao, metodo: 'Inspector.cedo', params: { n: 1 } }]], 'o aviso que veio cedo chega depois');
  igual(await p.pede('enviar', t.sessao, 'Runtime.evaluate', { expression: '1' }), { recebi: { sessao: 's1', metodo: 'Runtime.evaluate', params: { expression: '1' }, prazo_ms: 30000 } }, 'o comando');
  igual([await msg(p.pede('enviar', 's1', 'Page.enable')), await msg(p.pede('enviar', t.sessao, 'Page.enable', [1]))], ['Esta tela não está mais ligada.', 'Pedido inválido.'], 'só o número que a ponte deu, e só um objeto'); igual(await msg(p.pede('ligar', { porta: 9 })), 'Não achei uma página aberta para ligar. Abra a tela do app e tente de novo.', 'sem página');
  igual([await msg(p.pede('ligar', { porta: 0 })), await msg(p.pede('ligar', { porta: '9222' })), await msg(p.pede('ligar'))], ['Pedido inválido.', 'Pedido inválido.', 'Pedido inválido.'], 'porta estranha');
  { // duas páginas abertas: o trama conta quais são, e só entra na que foi dita
    igual(await p.pede('paginas', { porta: 7 }), [{ id: 'B', url: 'https://banco.exemplo/conta', titulo: 'Banco' }, { id: 'P', url: 'http://localhost:5173/', titulo: 'Projeto' }], 'a lista das páginas, sem a vazia nem a de outro computador'); const antes = feitos('cdp.ligar').length;
    igual([await msg(p.pede('ligar', { porta: 7 })), await msg(p.pede('ligar', { porta: 7, pagina: 'L' })), await msg(p.pede('ligar', { porta: 7, pagina: 3 })), feitos('cdp.ligar').length - antes], ['Há mais de uma página aberta. Escolha em qual o trama vai ligar.', 'Esta página não está mais aberta. Escolha outra.', 'Pedido inválido.', 0], 'sem dizer qual, não liga em nenhuma'); const dita = await p.pede('ligar', { porta: 7, pagina: 'P' }); igual([dita.url, feitos('cdp.ligar').at(-1)[1].ws], ['http://localhost:5173/', 'ws://127.0.0.1:7/p'], 'e liga na que foi dita'); await p.pede('desligar', dita.sessao);
    igual([await msg(p.pede('paginas', { porta: 9 })), await msg(p.pede('paginas'))], ['Não achei uma página aberta para ligar. Abra a tela do app e tente de novo.', 'Pedido inválido.'], 'sem página'); await p.pede('paginas', { serial: 'A1', soquete: 'x' }); ok(await ate(() => feitos('adb.desencaminhar').length === 1), 'ver a lista de um aparelho não deixa porta aberta'); limpaDiario(); await espera(20); p.foi.length = 1; }
  await p.pede('desligar', t.sessao); igual([feitos('cdp.desligar').length, feitos('adb.desencaminhar').map((x) => x[1])], [1, [{ serial: 'A1', porta_local: 4100 }]], 'desligar fecha a sessão e a porta'); igual(p.foi.length, 1, 'e não avisa quem pediu');
  const u = await p.pede('ligar', { porta: 9222 }); p.foi.length = 0; await p.pede('enviar', u.sessao, 'fecha'); await ate(() => p.foi.some(([, a]) => a.tipo === 'fechou')); igual(p.foi.filter(([, a]) => a.tipo === 'fechou').map(([, a]) => a.sessao), [u.sessao], 'fechou do outro lado'); igual(feitos('adb.desencaminhar').length, 1, 'porta do computador não é do adb');
  const v = await p.pede('ligar', { serial: 'A1', soquete: 'x' }); p.foi.length = 0; await msg(p.pede('enviar', v.sessao, 'morre')); ok(await ate(() => p.foi.some(([, a]) => a.tipo === 'fechou' && a.sessao === v.sessao)), 'o programa caiu: a tela fica sabendo'); await p.pede('aparelhos'); ok(await ate(() => feitos('adb.desencaminhar').length === 2), 'e a porta que ficou aberta é fechada depois');
  await p.pede('ligar', { serial: 'A1', soquete: 'x' }); await espera(20); const antes = feitos('cdp.desligar').length; p.wc.emit('did-navigate'); ok(await ate(() => feitos('cdp.desligar').length === antes + 1 && feitos('adb.desencaminhar').length === 3), 'a página do trama recarregou: a tela desliga');
  await p.pede('ligar', { serial: 'A1', soquete: 'x' }); await espera(20); p.app.emit('will-quit'); ok(await ate(() => feitos('adb.desencaminhar').length === 4), 'fechando o app, a porta fecha junto');
}
{ const p = ponte({ extra: { achar: () => { throw new C.ErroStar('O APK Star não veio nesta instalação do trama.', 'sem_programa'); } } }); igual(await p.pede('estado'), { pronto: false, erro: 'O APK Star não veio nesta instalação do trama.' }, 'sem o programa, a tela diz por quê'); igual(await msg(p.pede('escolher')), 'O APK Star não veio nesta instalação do trama.', 'e nem abre a janela de arquivo'); }

/* ---------- o programa de verdade ---------- */
const alvo = path.resolve(process.env.CARGO_TARGET_DIR ?? path.join(raiz, 'star/target')), nome = process.platform === 'win32' ? 'apk-star.exe' : 'apk-star', /** O do STAR_BIN, ou o montado por último: um release esquecido na pasta não passa na frente do que acabou de ser feito. */
  REAL = [process.env.STAR_BIN, ...['release', 'debug'].map((d) => path.join(alvo, d, nome)).filter((f) => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)].find((f) => f && fs.existsSync(f));
/** APKs inventados pelo star-apk: um programinha em Rust, feito aqui e agora, só para gravá-los. */
function fabrica() {
  const d = path.join(T, 'fabrica'); fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.copyFileSync(path.join(raiz, 'star/Cargo.lock'), path.join(d, 'Cargo.lock'));
  fs.writeFileSync(path.join(d, 'Cargo.toml'), `[workspace]\n[package]\nname = "fabrica-de-apk"\nversion = "0.0.0"\nedition = "2024"\n[dependencies]\nstar-apk = { path = ${JSON.stringify(path.join(raiz, 'star/crates/star-apk'))}, features = ["fixtures"] }\n`);
  fs.writeFileSync(path.join(d, 'src/main.rs'), `use star_apk::fixtures::ApkFalso; use std::path::Path;
fn main() { let d = std::env::args().nth(1).unwrap(); let d = Path::new(&d);
  let a = |v: u32| ApkFalso::novo("com.exemplo.estrela").rotulo_texto("Estrela").versao(v, "1.7").sdk(24, 34).atividade_inicial(".Principal").permissao("android.permission.INTERNET").icone_png(480).abi("arm64-v8a").assinatura_v2();
  a(7).gravar(&d.join("estrela.apk")).unwrap(); a(8).gravar(&d.join("outra.apk")).unwrap();
  ApkFalso::novo("com.exemplo.lanterna").rotulo_texto("Lanterna").permissao("android.permission.INTERNET").servico(".A", Some("android.permission.BIND_ACCESSIBILITY_SERVICE")).servico(".N", Some("android.permission.BIND_NOTIFICATION_LISTENER_SERVICE")).assinatura_v2().gravar(&d.join("lanterna.apk")).unwrap(); }`);
  const r = spawnSync('cargo', ['run', '--quiet', '--', d], { cwd: d, env: { ...process.env, CARGO_TARGET_DIR: alvo }, encoding: 'utf8', timeout: 600_000 });
  if (r.status !== 0) throw new Error(`a fábrica de APK não rodou: ${(r.stderr ?? r.error?.message ?? '').slice(-600)}`); return d;
}
/** Um servidor de adb de mentira, na porta de costume, com um aparelho que só aceita instalar. */
function adbFalso() {
  const veio = [];
  return new Promise((r) => {
    const s = net.createServer((c) => {
      let b = Buffer.alloc(0), falta = -1; const partes = []; c.on('error', () => {});
      c.on('data', (x) => {
        b = Buffer.concat([b, x]);
        for (;;) {
          if (falta >= 0) { partes.push(b.subarray(0, falta)); falta -= partes.at(-1).length; b = Buffer.alloc(0); if (!falta) { veio.push(Buffer.concat(partes)); c.end('Success\n'); } return; }
          if (b.length < 4) return; const t = parseInt(b.toString('latin1', 0, 4), 16); if (b.length < 4 + t) return; const m = b.toString('utf8', 4, 4 + t); b = b.subarray(4 + t);
          if (m === 'host:devices-l') { const l = 'FALSO1                 device product:estrela model:Aparelho_Falso device:x transport_id:1\n'; return void c.end(`OKAY${l.length.toString(16).padStart(4, '0')}${l}`); }
          const i = /^exec:cmd package install -S (\d+)$/.exec(m); if (i) falta = Number(i[1]); if (i || m === 'host:transport:FALSO1') c.write('OKAY'); else return void c.end('FAIL0003não');
        }
      });
    }).on('error', () => r(null)).listen(5037, '127.0.0.1', () => r({ veio, fechar: () => s.close() }));
  });
}
if (!REAL) { if (args.includes('--real')) erros.push(`não achei o programa de verdade em ${alvo}`); else avisos.push('o programa em Rust não está construído: só o de mentira foi conferido'); }
else {
  const d = fabrica(), apk = path.join(d, 'estrela.apk'), p = ponte({ extra: { achar: () => ({ comando: REAL, args: ['--stdio'] }) } }), e = await p.pede('estado'); ok(e.pronto && /^\d+\.\d+\.\d+$/.test(e.versao), `o programa abre: ${JSON.stringify(e)}`);
  const a = await p.pede('ler', apk), i = a.info; igual([i.pacote, i.rotulo, i.versao_nome, i.versao_codigo, i.sdk_min, i.sdk_alvo, i.permissoes, i.abis, i.assinaturas.v2, i.icone.tipo], ['com.exemplo.estrela', 'Estrela', '1.7', 7, 24, 34, ['android.permission.INTERNET'], ['arm64-v8a'], true, 'png'], 'a ficha de verdade');
  igual(i.sha256, crypto.createHash('sha256').update(fs.readFileSync(apk)).digest('hex'), 'a impressão do APK'); { // os campos que a tela conhece são os que o programa manda
    const t = fs.readFileSync(path.join(raiz, 'src/platform.ts'), 'utf8'), corpo = /export type ApkInfo = \{([\s\S]*?)\n\};/.exec(t)[1].replace(/\/\*\*.*?\*\//g, '').replace(/\{[^}]*\}/g, ''); igual([...corpo.matchAll(/(\w+):/g)].map((m) => m[1]).sort(), Object.keys(i).sort(), 'os campos em src/platform.ts'); }
  { // uma lanterna que lê a tela e as notificações: só os serviços dela contam isso
    const L = await import('../src/components/star/leitura.ts'), l = (await p.pede('ler', path.join(d, 'lanterna.apk'))).info; igual([l.permissoes, l.vinculos, l.acessos_cortados], [['android.permission.INTERNET'], ['android.permission.BIND_ACCESSIBILITY_SERVICE', 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE'], false], 'o programa conta o que os serviços do app exigem');
    igual([L.fatos(l)[0], L.fatos(i).find((x) => x.id === 'acessos')].map((x) => [x.id, x.tom, x.titulo]), [['acessos', 'atencao', 'Pede 2 acessos delicados'], ['acessos', 'ok', 'Não pede acesso delicado']], 'e a ficha avisa'); }
  fs.writeFileSync(path.join(d, 'ruim.apk'), 'não é zip'); ok(!/undefined|panic/.test(await msg(p.pede('ler', path.join(d, 'ruim.apk')))), 'arquivo ruim vira frase'); ok(await msg(p.pede('ler', path.join(d, 'ruim.apk'))) !== 'foi', 'arquivo ruim é erro');
  const adb = await adbFalso();
  if (!adb) avisos.push('a porta 5037 já está em uso: a instalação com o programa de verdade não foi conferida');
  else {
    igual((await p.pede('aparelhos')).lista.map((x) => [x.serial, x.estado, x.modelo]), [['FALSO1', 'device', 'Aparelho_Falso']], 'o aparelho'); igual(await p.pede('instalar', a.token, 'FALSO1'), true, 'instala'); ok(adb.veio.length === 1 && adb.veio[0].equals(fs.readFileSync(apk)), 'o aparelho recebe o arquivo inteiro');
    fs.copyFileSync(path.join(d, 'outra.apk'), apk); igual([await msg(p.pede('instalar', a.token, 'FALSO1')), adb.veio.length], ['O arquivo mudou depois que você viu a ficha. Escolha o APK de novo.', 1], 'trocado por outro APK bom: não instala');
    adb.fechar(); await espera(50); igual(await p.pede('aparelhos'), { lista: [], semAdb: true }, 'sem adb');
  }
  if (!process.env.STAR_CHROME) avisos.push('sem STAR_CHROME: a ligação com uma página de verdade não foi conferida');
  else {
    const casa = path.join(T, 'chrome'), ch = spawn(process.env.STAR_CHROME, ['--headless=new', '--no-sandbox', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${casa}`, 'data:text/html,<title>Estrela</title><h1>oi</h1>'], { stdio: 'ignore' }); noFim.push(() => ch.kill('SIGKILL'));
    const f = path.join(casa, 'DevToolsActivePort'); ok(await ate(() => fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('\n'), 30000), 'o Chrome abriu'); const porta = Number(fs.readFileSync(f, 'utf8').split('\n')[0]); let t; for (let k = 0; k < 40 && !t; k++) { t = await p.pede('ligar', { porta }).catch(() => null); if (t && t.titulo !== 'Estrela') { await p.pede('desligar', t.sessao); t = null; } if (!t) await espera(150); }
    ok(t, 'ligou na página do Chrome');
    if (t) {
      igual((await p.pede('enviar', t.sessao, 'Runtime.evaluate', { expression: 'document.querySelector("h1").textContent' })).result.value, 'oi', 'lê a página'); p.foi.length = 0; await p.pede('enviar', t.sessao, 'Runtime.enable'); await p.pede('enviar', t.sessao, 'Runtime.addBinding', { name: 'avisa' }); await p.pede('enviar', t.sessao, 'Runtime.evaluate', { expression: 'avisa("oi")' }); ok(await ate(() => p.foi.some(([, x]) => x.metodo === 'Runtime.bindingCalled' && x.params.payload === 'oi' && x.sessao === t.sessao)), 'a página avisa');
      const foto = await p.pede('enviar', t.sessao, 'Page.captureScreenshot'); ok(Buffer.from(foto.data, 'base64').toString('latin1', 1, 4) === 'PNG', 'a foto'); ok(/não permitido/.test(await msg(p.pede('enviar', t.sessao, 'Browser.close'))), 'comando fora da lista'); ch.kill('SIGKILL'); ok(await ate(() => p.foi.some(([, x]) => x.tipo === 'fechou')), 'o Chrome fechou: a tela fica sabendo'); await espera(500); // os processos dele ainda gravam na pasta por um instante
    }
  }
  p.app.emit('will-quit');
  if (args.includes('--montar')) {
    const pacote = path.join(T, 'pacote-real'), saida = path.join(T, 'real.json'); igual(preparar({ pacote, saida }), '', 'monta o que vai no instalador'); const j = JSON.parse(fs.readFileSync(saida, 'utf8')), rec = pacote;
    const c = C.criarCliente({ achar: () => C.acharPrograma({ instalado: true, recursos: rec, impressao: j }) }); igual(await c.versao().catch((x) => x.message), j.versao, 'o programa montado abre'); await c.fechar();
    const l = fs.readFileSync(path.join(pacote, 'licencas/apk-star.txt'), 'utf8'); ok(/^zip \d/m.test(l) && /^tungstenite \d/m.test(l) && !/^proptest \d/m.test(l), 'as licenças do que vai dentro'); ok(fs.statSync(path.join(pacote, 'licencas/rust-biblioteca.html')).size > 1e4, 'a licença da biblioteca do Rust');
    fs.appendFileSync(path.join(pacote, 'bin', nome), 'x'); igual(await codigo(async () => C.acharPrograma({ instalado: true, recursos: rec, impressao: j })), 'alterado', 'mexido, não abre');
  }
}
fim();
