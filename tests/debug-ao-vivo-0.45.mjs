// Debug (0.45): a conexão ao vivo de cada tela, com o Electron de verdade. No 0.44 toda conexão que ABRIA virava o problema "A conexão ao vivo
// não abriu", porque o Electron conta o sucesso com nome de erro (net::ERR_WS_UPGRADE, resposta 101). O que este ensaio prova:
//  - a conexão que abre não vira problema: na hora, com demora, na segunda tentativa, e a que o servidor aceita e depois fecha;
//  - a que a própria tela largou antes de abrir também não: o modo estrito do React faz isto em toda tela, no desenvolvimento;
//  - a que falha de verdade continua aparecendo: servidor desligado, endereço errado, recusa, e até quando a recusa demora, como no Windows;
//  - e aparece em todas as telas: o navegador castiga quem junta falhas, e no 0.44 ela sumia depois de umas doze telas;
//  - a recarga do Vite não é do sistema da pessoa: nem quando falha de verdade vira problema. A conexão da pessoa, na mesma tela, vira.
// O sistema de mentira está em tests/apoio/site-ao-vivo.cjs, e o Vite é o deste projeto.
// Uso: node tests/debug-ao-vivo-0.45.mjs   (no Linux, dentro de xvfb-run)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const req = createRequire(import.meta.url), aqui = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-ao-vivo-'))), saida = path.join(tmp, 'saida.json');
let n = 0; const erros = [];
const certo = (v, m) => { n++; if (!v) erros.push(m); };
const igual = (a, b, m) => certo(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`);
// três portas livres: duas para o Vite, e uma em que ninguém atende. Ficam presas juntas, para não saírem iguais
const presas = await Promise.all([1, 2, 3].map(() => new Promise((ok) => { const s = net.createServer().listen(0, () => ok(s)); }))), [p1, p2, morta] = presas.map((s) => s.address().port); await Promise.all(presas.map((s) => new Promise((ok) => s.close(ok))));

/* ---------- um projeto de verdade no Vite: em /avisos, a tela abre uma conexão dela, e o servidor dela está desligado ---------- */
const raiz = path.join(tmp, 'oficina'); fs.mkdirSync(path.join(raiz, 'src'), { recursive: true });
fs.writeFileSync(path.join(raiz, 'index.html'), '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Oficina</title><link rel="icon" href="data:,"></head><body><main></main><script type="module" src="/src/tela.js"></script></body></html>');
fs.writeFileSync(path.join(raiz, 'src/tela.js'), `document.querySelector('main').innerHTML = '<h1>Oficina</h1><p>Ordens abertas hoje, e o que falta em cada uma delas.</p>';\nif (location.pathname === '/avisos') new WebSocket('ws://127.0.0.1:${morta}/avisos-da-oficina');\n`);
const serve = async (port, hmr) => { const s = await createServer({ configFile: false, root: raiz, cacheDir: path.join(tmp, `vite-${port}`), logLevel: 'silent', server: { port, strictPort: true, ...(hmr ? { hmr } : {}) } }); s.abriram = 0; s.ws.on('connection', () => { s.abriram++; }); await s.listen(); return s; };
// o segundo manda o navegador procurar a recarga numa porta em que ninguém atende: ela falha de verdade
const vite = await serve(p1), viteCai = await serve(p2, { clientPort: morta });

const filho = spawn(req('electron'), [path.join(aqui, 'apoio', 'debug-ao-vivo.cjs'), '--no-sandbox', `--user-data-dir=${path.join(tmp, 'dados')}`, `--saida=${saida}`, `--morta=${morta}`, `--vite=http://localhost:${p1}`, `--vite-cai=http://localhost:${p2}`], { stdio: ['ignore', 'ignore', 'pipe'] });
let disse = ''; filho.stderr.on('data', (d) => { disse = (disse + d).slice(-4000); });
const prazo = setTimeout(() => filho.kill(), 240_000), codigo = await new Promise((ok) => filho.on('exit', ok)); clearTimeout(prazo);
const abriram = [vite.abriram, viteCai.abriram]; await Promise.all([vite.close(), viteCai.close()]);
if (!fs.existsSync(saida)) { console.error(`A janela do Debug não respondeu (saída ${codigo}).\n${disse}`); process.exit(1); }
const o = JSON.parse(fs.readFileSync(saida, 'utf8')), c = o.site ?? {}, ve = (p, l = c) => l?.[p]?.achados ?? l?.[p]; fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
certo(!o.quebrou, `o ensaio quebrou: ${o.quebrou}`);

/* ---------- a que abre não é problema ---------- */
igual(ve('/'), [], 'a tela sem conexão ao vivo');
for (const [p, m] of [['/boa', 'abre e conversa'], ['/demora', 'o servidor leva quase um segundo para aceitar'], ['/fecha', 'o servidor aceita e depois fecha'], ['/cai', 'o servidor aceita e a linha cai'], ['/worker', 'a conexão mora no programa de fundo da tela'], ['/volta', 'falha uma vez, tenta de novo e abre']]) igual([ve(p), c[p]?.conexoes], [[], []], `${p}: ${m}`);
certo(['boa', 'demora', 'fecha', 'cai', 'volta'].every((x) => o.abertas?.includes(x)) && o.abertas?.filter((x) => x === 'boa').length >= 4, `o servidor aceitou mesmo as conexões (${o.abertas})`);

/* ---------- a que a tela largou também não ---------- */
for (const [p, m] of [['/estrito', 'o modo estrito do React abre, larga e abre de novo'], ['/estrito-lento', 'o mesmo, e o servidor leva quase dois segundos para aceitar'], ['/desiste', 'a tela fecha antes de abrir e não volta'], ['/troca', 'a tela leva a outro endereço com a conexão ainda abrindo, depois de esperar']]) igual([ve(p), c[p]?.conexoes], [[], []], `${p}: ${m}`);
igual(c['/troca']?.titulo, 'Peças', 'a tela que troca de endereço chega à outra');

/* ---------- a que falha de verdade continua aparecendo ---------- */
for (const [p, onde, m] of [['/desligado', '/ao-vivo', 'ninguém atende na porta'], ['/sem-nome', '/ao-vivo', 'o endereço não existe'], ['/recusa-403', '/ws/403', 'o servidor recusa'], ['/recusa-404', '/ws/404', 'o caminho está errado'], ['/recusa-502', '/ws/502', 'o servidor de trás caiu'], ['/pagina', '/ws/200', 'no lugar da conexão vem uma página'], ['/corta', '/ws/corta', 'o servidor corta sem responder'],
  ['/quadro-desligado', '/ao-vivo', 'num quadro dentro da tela'], ['/estrito-desligado', '/ao-vivo', 'no modo estrito, com o servidor desligado'], ['/tarde', '/ws/tarde', 'a recusa demora 2 segundos, como no Windows'], ['/estrito-tarde', '/ws/tarde', 'no modo estrito, a recusa demora 2 segundos'], ['/tarde-no-fim', '/ws/tarde', 'outra conexão abriu antes, o programa da tela chegou depois, e a recusa demora'], ['/cansa', '/ws/nunca', 'a tela esperou, ninguém respondeu, e ela cansou'],
  ['/caiu', '/ws/caiu', 'abriu, o servidor caiu, e nenhuma tentativa abre de novo'], ['/duas', '/ao-vivo', 'uma abre e a outra não: só a que não abre aparece']]) igual(ve(p), [['atencao:ao-vivo', onde]], `${p}: ${m}`);
igual(ve('/worker-desligado')?.filter((a) => !a[0].startsWith('dica')), [['atencao:ao-vivo', '/ao-vivo']], '/worker-desligado: no programa de fundo da tela');

/* ---------- na vigésima tela é igual à primeira ---------- */
igual((o.depois ?? []).map((v) => v.achados?.map((a) => a[1]).join() ?? v.negou), ['', '/ao-vivo', '/ao-vivo', '/ao-vivo', '/ws/tarde', '/ao-vivo', '', '', ...Array(7).fill('/ao-vivo'), ''], 'depois de uma tela que falhou 24 vezes, e de seis que falharam 5: a que falha aparece, a que a tela largou não, e a que abre não');
igual([o.depois?.[0]?.titulo, o.depois?.at(-1)?.titulo], ['Aberta 1 vez', 'Aberta 2 vez'], 'e o que o sistema guardou na janela (a entrada da pessoa pode estar ali) continua lá');
// no Windows cada recusa leva uns 2 segundos, e a espera é por ela
if (process.platform !== 'win32') certo(o.depois?.[1]?.ms < 2800, `a tentativa que o navegador segura de castigo não é esperada (${o.depois?.[1]?.ms} ms)`);

/* ---------- a que não diz sim nem não ---------- */
igual(ve('/nunca'), [], 'o servidor que ainda não respondeu não é dado como falha');
certo(c['/boa']?.ms < c['/nunca']?.ms && c['/nunca']?.ms < 9000, `só a conexão que não responde é esperada, e por pouco tempo (${c['/boa']?.ms} e ${c['/nunca']?.ms} ms)`);

/* ---------- a recarga da ferramenta de desenvolvimento ---------- */
certo(abriram[0] >= 3 && abriram[1] === 0, `a recarga do Vite abriu num projeto e falhou no outro (${abriram})`);
for (const p of ['/', '/ordens']) { igual(ve(p, o.vite), [], `o projeto no Vite, em ${p}: nenhum alarme`); igual(ve(p, o.viteCai)?.filter((a) => !a[0].startsWith('dica')), [], `a recarga do Vite falhou de verdade, em ${p}: não é problema da tela nem vai para o agente`); }
for (const [l, m] of [[o.vite, 'com a recarga boa'], [o.viteCai, 'com a recarga caída']]) igual(ve('/avisos', l)?.filter((a) => !a[0].startsWith('dica')), [['atencao:ao-vivo', '/avisos-da-oficina']], `a conexão da própria pessoa que falha continua aparecendo, ${m}`);

if (erros.length) { console.error(`debug-ao-vivo: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}`); process.exit(1); }
console.log(`debug-ao-vivo: ${n} conferências, tudo certo`); process.exit(0);
