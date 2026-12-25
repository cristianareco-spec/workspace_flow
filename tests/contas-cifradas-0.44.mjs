// As contas do navegador do trama, cifradas no disco (0.44.1). Precisa do Electron e, no Linux, de uma tela (xvfb-run).
// 1. Com o programa de antes, o valor do cookie fica à mostra no arquivo: é o defeito.
// 2. Com a trava ligada, o app abre uma vez e nada mais aparece no arquivo, também do que já estava salvo.
// 3. Todo cookie continua igual, campo por campo: ninguém precisa entrar de novo.
// Uso: npm run build && xvfb-run -a node tests/contas-cifradas-0.44.mjs
import { createRequire } from 'node:module'; import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const req = createRequire(import.meta.url), { flipFuses, FuseVersion, FuseV1Options } = req('@electron/fuses');
const raiz = path.resolve(import.meta.dirname, '..'), WIN = process.platform === 'win32', T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-contas-'));
let falhas = 0, n = 0; const ok = (c, m, x = '') => { n++; if (!c) falhas++; console.log(`${c ? 'ok    ' : 'FALHOU'} ${m}${!c && x ? ` (${x})` : ''}`); return !!c; };

/* ---------- O programa com a trava, como sai do empacotamento: outro nome, senão o Electron não se diz empacotado ---------- */
const comum = req('electron'), pasta = path.join(T, 'programa'), travado = path.join(pasta, WIN ? 'Trama.exe' : 'Trama');
fs.cpSync(path.dirname(comum), pasta, { recursive: true, verbatimSymlinks: true }); fs.renameSync(path.join(pasta, path.basename(comum)), travado);
await flipFuses(travado, { version: FuseVersion.V1, [FuseV1Options.EnableCookieEncryption]: true });

const dados = path.join(T, 'dados'); fs.mkdirSync(dados);
const abre = (exe, args, env = {}) => { const r = spawnSync(exe, [...args, ...(WIN ? [] : ['--no-sandbox'])], { env: { ...process.env, ...env }, timeout: 90000, stdio: 'pipe', windowsHide: true }); return { codigo: r.status, fala: String(r.stderr || '').slice(-400) }; };
const cookies = (exe, sessao, modo = 'ler', lista = null) => {
  const saida = path.join(T, 'saida.json'), entra = path.join(T, 'entra.json'); fs.rmSync(saida, { force: true }); if (lista) fs.writeFileSync(entra, JSON.stringify(lista));
  const r = abre(exe, [path.join(raiz, 'tests/apoio/cookies-da-sessao.cjs')], { MODO: modo, DADOS: dados, SESSAO: sessao, COOKIES: entra, SAIDA: saida }); if (r.codigo !== 0) throw new Error(`${modo} ${sessao}: saiu ${r.codigo} ${r.fala}`);
  return JSON.parse(fs.readFileSync(saida, 'utf8')).sort((a, b) => (a.domain + a.name + JSON.stringify(a.partitionKey ?? '')).localeCompare(b.domain + b.name + JSON.stringify(b.partitionKey ?? '')));
};
/** Em quantos arquivos de cookies desta pasta o segredo aparece escrito. */
const aMostra = (palavra) => { const l = []; const anda = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) anda(f); else if (/^Cookies/.test(e.name) && fs.readFileSync(f).includes(palavra)) l.push(path.relative(dados, f)); } }; anda(dados); return l; };

/* ---------- 1. O que a versão de antes deixava ---------- */
const daqui = Math.floor(Date.now() / 1000) + 90 * 86400, NAV = 'persist:trama-navegador', CONV = 'persist:trama-conversas';
const contas = [
  { name: 'comum', value: 'SEGREDO-comum', domain: '.loja.exemplo', path: '/', secure: true, httpOnly: true, sameSite: 'Lax', expires: daqui },
  { name: 'so-da-casa', value: 'SEGREDO-casa', domain: 'conta.loja.exemplo', path: '/', secure: true, httpOnly: true, sameSite: 'Strict', expires: daqui },
  { name: '__Host-entrada', value: 'SEGREDO-host', url: 'https://banco.exemplo/', path: '/', secure: true, httpOnly: true, expires: daqui, priority: 'High' },
  { name: '__Secure-1', value: 'SEGREDO-secure', domain: '.banco.exemplo', path: '/area', secure: true, httpOnly: false, sameSite: 'None', expires: daqui },
  { name: 'dentro', value: 'SEGREDO-partido', url: 'https://video.exemplo/', path: '/', secure: true, httpOnly: true, sameSite: 'None', expires: daqui, partitionKey: { topLevelSite: 'https://loja.exemplo', hasCrossSiteAncestor: true } },
  { name: 'dentro', value: 'SEGREDO-inteiro', url: 'https://video.exemplo/', path: '/', secure: true, httpOnly: true, sameSite: 'None', expires: daqui },
  { name: 'sem-cadeado', value: 'SEGREDO-local', url: 'http://127.0.0.1:3000/', path: '/', secure: false, httpOnly: true, expires: daqui },
  { name: 'vazio', value: '', domain: '.loja.exemplo', path: '/', secure: false, httpOnly: false, expires: daqui },
  ...Array.from({ length: 300 }, (_, i) => ({ name: `c${i}`, value: `SEGREDO-${i}-${'x'.repeat(i % 7 * 90)}`, domain: `.site${i % 40}.exemplo`, path: '/', secure: true, httpOnly: i % 2 === 0, sameSite: 'Lax', expires: daqui + i })),
];
const antesNav = cookies(comum, NAV, 'gravar', contas), antesConv = cookies(comum, CONV, 'gravar', contas.slice(0, 3));
ok(antesNav.length === contas.length && antesConv.length === 3, `${antesNav.length + antesConv.length} cookies salvos pela versão de antes`);
ok(aMostra('SEGREDO').length === 2, 'antes: o valor fica escrito à mostra nos dois arquivos', JSON.stringify(aMostra('SEGREDO')));

/* ---------- 2. O app com a trava abre uma vez ---------- */
const app = () => abre(travado, [raiz, '--verificar-inicio', `--user-data-dir=${dados}`]), marca = path.join(dados, 'contas-cifradas.json');
{ const r = app(); ok(r.codigo === 0, 'o app abre e monta a tela', `saiu ${r.codigo} ${r.fala}`); }
ok(fs.existsSync(marca), 'a passagem ficou marcada'); ok(!aMostra('SEGREDO').length, 'nada mais aparece escrito nos arquivos', JSON.stringify(aMostra('SEGREDO')));

/* ---------- 3. As contas são as mesmas ---------- */
const igual = (a, b) => { const d = []; if (a.length !== b.length) d.push(`${a.length} viraram ${b.length}`); a.forEach((x, i) => { for (const k of new Set([...Object.keys(x), ...Object.keys(b[i] ?? {})])) { const u = k === 'expires' ? Math.round(x[k]) : JSON.stringify(x[k]), v = k === 'expires' ? Math.round(b[i]?.[k]) : JSON.stringify(b[i]?.[k]); if (u !== v) d.push(`${x.domain} ${x.name} ${k}: ${u} → ${v}`); } }); return d; };
{ const d = igual(antesNav, cookies(travado, NAV)); ok(!d.length, 'o navegador do trama continua com todas as contas, campo por campo', d.slice(0, 4).join('; ')); }
{ const d = igual(antesConv, cookies(travado, CONV)); ok(!d.length, 'as conversas também', d.slice(0, 4).join('; ')); }

/* ---------- 4. Só uma vez, e o que entra depois já nasce cifrado ---------- */
{ const m = fs.existsSync(marca) ? fs.readFileSync(marca, 'utf8') : ''; cookies(travado, NAV, 'gravar', [{ name: 'nova', value: 'SEGREDO-nova', domain: '.nova.exemplo', path: '/', secure: true, httpOnly: true, expires: daqui }]); const r = app();
  ok(r.codigo === 0 && !!m && fs.readFileSync(marca, 'utf8') === m, 'na segunda vez ele não refaz nada'); ok(!aMostra('SEGREDO').length, 'a conta nova já nasce cifrada'); ok(cookies(travado, NAV).length === contas.length + 1, 'e todas continuam lá'); }

/* ---------- 5. Um arquivo estragado não prende a pessoa do lado de fora ---------- */
{ fs.rmSync(marca, { force: true }); const alvo = [path.join(dados, 'Partitions', 'trama-conversas', 'Network', 'Cookies'), path.join(dados, 'Partitions', 'trama-conversas', 'Cookies')].find((f) => fs.existsSync(f)); fs.writeFileSync(alvo, 'isto não é um banco de dados'); const r = app(); ok(r.codigo === 0, 'com o arquivo estragado, o app abre do mesmo jeito', `saiu ${r.codigo} ${r.fala}`); ok(cookies(travado, NAV).length === contas.length + 1, 'e as contas do outro arquivo continuam'); }
fs.rmSync(T, { recursive: true, force: true, maxRetries: 5 });
console.log(falhas ? `contas-cifradas: ${falhas} de ${n} falharam` : `contas-cifradas: ${n} conferências, tudo certo`); process.exit(falhas ? 1 : 0);
