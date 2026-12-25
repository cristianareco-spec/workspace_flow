// Debug (0.44): o cofre. O que a visita acha fica cifrado neste computador, ou só na memória.
// Uso: node tests/debug-cofre-0.44.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { cofreDe } = createRequire(import.meta.url)('../electron/debug-cofre.cjs');
let n = 0; const erros = []; const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`); };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-cofre-')), novo = () => path.join(T, String(Math.random()).slice(2));
// quem guarda a chave: o sistema operacional de mentira. "conta" é a conta da pessoa neste computador
const so = (conta = 'ana', pode = true) => ({ pode: () => pode, cifra: (t) => Buffer.from(`${conta}:${Buffer.from(t).toString('base64')}`), decifra: (b) => { const [c, v] = b.toString().split(':'); if (c !== conta) throw new Error('outra conta'); return Buffer.from(v, 'base64').toString(); } });
const arquivos = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.relative(d, path.join(x.parentPath ?? x.path, x.name)).replace(/\\/g, '/')).sort() : []);
const SEGREDO = 'Ana Souza comprou 3 tênis';

/* ---------- guarda cifrado e abre de novo ---------- */
{ const d = novo(), c = cofreDe({ pasta: d, os: so() });
  igual([c.protegido(), await c.gravar('r-loja', { nota: SEGREDO }), await c.gravar('f-loja/abc', Buffer.from(SEGREDO))], [true, 'disco', 'disco'], 'guarda no disco');
  igual(arquivos(d), ['chave.bin', 'f-loja/abc.bin', 'r-loja.bin'], 'cada coisa no arquivo dela, sem sobra de arquivo pela metade');
  igual(arquivos(d).filter((f) => fs.readFileSync(path.join(d, f)).includes('Ana Souza')), [], 'nada legível no disco');
  const outra = cofreDe({ pasta: d, os: so() });
  igual([await outra.lerJson('r-loja'), (await outra.ler('f-loja/abc')).toString()], [{ nota: SEGREDO }, SEGREDO], 'o trama abre de novo e lê');
  igual([await outra.ler('nao-tem'), await outra.lerJson('nao-tem')], [null, null], 'o que não existe é nada');
  // a mesma coisa guardada duas vezes não sai igual
  const antes = fs.readFileSync(path.join(d, 'r-loja.bin')); await outra.gravar('r-loja', { nota: SEGREDO }); igual(antes.equals(fs.readFileSync(path.join(d, 'r-loja.bin'))), false, 'cada gravação tem o seu sorteio');
  await Promise.all(Array.from({ length: 12 }, (_, i) => outra.gravar('r-loja', { i }))); igual([await outra.lerJson('r-loja'), arquivos(d).length], [{ i: 11 }, 3], 'muitas gravações juntas: fica a última, inteira'); }

/* ---------- mexido, trocado, de outra conta ---------- */
{ const d = novo(), c = cofreDe({ pasta: d, os: so() }); await c.gravar('r-a', { a: 1 }); await c.gravar('r-b', { b: 1 });
  fs.copyFileSync(path.join(d, 'r-a.bin'), path.join(d, 'r-b.bin')); igual(await c.lerJson('r-b'), null, 'um arquivo no lugar do outro não abre');
  const b = fs.readFileSync(path.join(d, 'r-a.bin')); b[b.length - 1] ^= 1; fs.writeFileSync(path.join(d, 'r-a.bin'), b); igual(await c.lerJson('r-a'), null, 'um arquivo mexido não abre');
  fs.writeFileSync(path.join(d, 'r-c.bin'), 'x'); igual(await c.ler('r-c'), null, 'um arquivo que não é do cofre não abre');
  await c.gravar('r-d', { d: 1 }); const fora = cofreDe({ pasta: d, os: so('bruno') });
  igual([fora.protegido(), await fora.lerJson('r-d'), await fora.gravar('r-d', { x: 1 }), await fora.lerJson('r-d')], [false, null, 'memoria', { x: 1 }], 'noutra conta não abre, e o que é novo fica só na memória');
  igual(await cofreDe({ pasta: d, os: so() }).lerJson('r-d'), { d: 1 }, 'e o que era da primeira conta continua lá, inteiro'); }

/* ---------- sem proteção, ou só na memória ---------- */
{ const d = novo(), c = cofreDe({ pasta: d, os: so('ana', false) });
  igual([c.protegido(), await c.gravar('r-a', { a: 1 }, { sempre: true }), await c.lerJson('r-a'), arquivos(d)], [false, 'memoria', { a: 1 }, []], 'sem a proteção do computador nada vai para o disco');
  let so1 = false; const d2 = novo(), m = cofreDe({ pasta: d2, os: so(), soMemoria: () => so1 }); await m.gravar('sistemas', [1]); await m.gravar('r-a', { a: 1 }); await m.gravar('f-a/x', Buffer.from('foto')); await m.gravar('entrada-a', { c: 1 }, { nunca: true });
  so1 = true; await m.tirarDoDisco(['sistemas']); igual(arquivos(d2), ['chave.bin', 'sistemas.bin'], 'só na memória: do disco sai tudo, menos a lista de sistemas');
  igual([await m.lerJson('r-a'), (await m.ler('f-a/x')).toString(), await m.gravar('r-a', { a: 2 }), await m.lerJson('r-a'), await m.gravar('sistemas', [1, 2], { sempre: true })], [{ a: 1 }, 'foto', 'memoria', { a: 2 }, 'disco'], 'e continua à mão até o trama fechar');
  igual([await cofreDe({ pasta: d2, os: so() }).lerJson('r-a'), await cofreDe({ pasta: d2, os: so() }).lerJson('sistemas')], [null, [1, 2]], 'depois de fechar, some'); }

/* ---------- apagar ---------- */
{ const d = novo(), c = cofreDe({ pasta: d, os: so() }); for (const k of ['a', 'b', 'c']) await c.gravar(`f-loja/${k}`, Buffer.from(k)); await c.gravar('r-loja', { a: 1 }); await c.gravar('f-outra/a', Buffer.from('a'));
  await c.limpar('f-loja', ['b']); igual(arquivos(d), ['chave.bin', 'f-loja/b.bin', 'f-outra/a.bin', 'r-loja.bin'], 'limpar deixa só o que ainda vale'); await c.limpar('nao-tem', []);
  await c.apagar('f-loja/'); await c.apagar('r-loja'); await c.apagar('nao-tem'); igual([arquivos(d), await c.ler('r-loja')], [['chave.bin', 'f-outra/a.bin'], null], 'apagar um sistema não mexe no outro');
  const chave = fs.readFileSync(path.join(d, 'chave.bin')); await c.esvaziar(); igual([fs.existsSync(d), await c.ler('f-outra/a')], [false, null], 'apagar tudo leva até a chave'); await c.gravar('r-x', { x: 1 }); igual([await c.lerJson('r-x'), chave.equals(fs.readFileSync(path.join(d, 'chave.bin')))], [{ x: 1 }, false], 'e o próximo uso sorteia outra'); }

/* ---------- apagar enquanto se grava ---------- */
{ const d = novo(), c = cofreDe({ pasta: d, os: so() }), foto = Buffer.alloc(3_000_000, 7); await c.gravar('f-loja/velha', foto); await c.gravar('f-loja2/outra', foto);
  const indo = Promise.allSettled([c.gravar('f-loja/m-nova', foto), c.gravar('f-loja/nova', foto), c.gravar('f-loja2/nova', foto)]); await c.apagar('f-loja/'); const foi = (await indo).map((x) => x.status); await new Promise((r) => setTimeout(r, 60));
  igual([foi, arquivos(d), await c.ler('f-loja/nova')], [Array(3).fill('fulfilled'), ['chave.bin', 'f-loja2/nova.bin', 'f-loja2/outra.bin'], null], 'apagar a pasta espera a foto que estava a caminho, e leva ela junto; a pasta de nome parecido fica');
  const vem = Promise.allSettled([c.gravar('f-loja/fica', foto), c.gravar('f-loja/sobra', foto)]); await c.limpar('f-loja', ['fica']); await vem; await new Promise((r) => setTimeout(r, 60));
  igual(arquivos(d), ['chave.bin', 'f-loja/fica.bin', 'f-loja2/nova.bin', 'f-loja2/outra.bin'], 'limpar também espera: a foto que ninguém usa não chega depois da limpeza'); }

/* ---------- nomes ---------- */
{ const c = cofreDe({ pasta: novo(), os: so() }); let barrou = 0; for (const nome of ['../fora', 'a/../b', '/etc/x', 'a/b/c', '', 'a\\b', 'C:x', '.x', 'a b']) try { await c.gravar(nome, {}); } catch { barrou++; } igual(barrou, 9, 'nome que sairia da pasta do cofre não passa'); }

fs.rmSync(T, { recursive: true, force: true });
if (erros.length) { console.error(`debug-cofre: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}`); process.exit(1); }
console.log(`debug-cofre: ${n} conferências, tudo certo`);
