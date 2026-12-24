// Por dentro (0.43): perceber que o código mudou (electron/sistema/vigia.cjs), para o mapa do projeto se atualizar sozinho.
// Uma parte com pastas de verdade (no jeito deste computador e no jeito do Linux), outra com um sistema de mentira que avisa
// como o Windows avisa: também quando um programa só lê o arquivo, com barra invertida e às vezes sem dizer o nome.
// Uso: node tests/por-dentro-vigia-0.43.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { EventEmitter } = require('node:events'), { execFileSync } = require('node:child_process');
const { criarVigia } = require('../electron/sistema/vigia.cjs');

let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const JUNTA = 40;

/** Um projeto numa pasta nova, com o que conta e o que não conta. */
function projeto() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-')));
  const poe = (f, t = 'x') => { fs.mkdirSync(path.dirname(path.join(base, f)), { recursive: true }); fs.writeFileSync(path.join(base, f), t); };
  for (const f of ['src/App.tsx', 'src/loja/Lista.tsx', 'server/index.ts', 'README.md', 'node_modules/react/index.js', 'dist/app.js', '.git/HEAD', '.env', '.env.example']) poe(f);
  return { base, poe, tira: (f) => fs.rmSync(path.join(base, f), { recursive: true, force: true }), fim: () => fs.rmSync(base, { recursive: true, force: true }) };
}
/** Espera chegar mais algum aviso, ou o tempo passar. */
async function chega(l, de, ms = 1500) { const t = Date.now(); while (l.length <= de && Date.now() - t < ms) await espera(10); return l.length > de; }

async function deVerdade(jeito, recursivo) {
  const p = projeto(), avisos = [], visuais = [], v = criarVigia({ avisa: (b, k) => avisos.push([b, k]), avisaVisual: (b, k) => visuais.push([b, k]), junta: JUNTA, ...(recursivo === undefined ? {} : { recursivo }) }), diz = (t) => `${jeito}: ${t}`;
  igual(await v.vigiar(p.base), true, diz('começa a vigiar'));
  await espera(120); const nada = avisos.length; igual(nada, 0, diz('sem mudança, sem aviso'));
  const muda = async (faz, nome) => { await espera(JUNTA * 3); const de = avisos.length; faz(); certo(await chega(avisos, de), diz(nome)); };
  const quieto = async (faz, nome) => { await espera(JUNTA * 3); const de = avisos.length; faz(); await espera(300); igual(avisos.length - de, 0, diz(nome)); };
  await muda(() => p.poe('src/App.tsx', 'mudou'), 'arquivo de código mudou');
  certo(avisos.every(([b]) => b === p.base) && avisos.every(([, k], i) => !i || k > avisos[i - 1][1]), diz('o aviso diz a pasta e um número que só sobe'), avisos);
  await quieto(() => { p.poe('README.md', 'outro'); p.poe('src/foto.png', '1'); }, 'texto e imagem não contam');
  await quieto(() => { p.poe('node_modules/react/index.js', 'outro'); p.poe('dist/app.js', 'outro'); p.poe('.git/HEAD', 'outro'); }, 'bibliotecas, build e o git por dentro não contam');
  await quieto(() => p.poe('.env', 'SEGREDO=1'), 'o .env de verdade não conta');
  await muda(() => p.poe('.env.example', 'CHAVE='), 'o modelo do .env conta');
  // folha de estilo: o mapa não se refaz, mas quem mostra a cara das telas fica sabendo (os retratos da vista Telas)
  { await espera(JUNTA * 3); const de = avisos.length, dv = visuais.length; p.poe('src/app.css', 'a { color: red }'); certo(await chega(visuais, dv), diz('folha de estilo mudou: avisa que a cara das telas mudou')); await espera(200); igual(avisos.length - de, 0, diz('e não manda refazer o mapa')); certo(visuais.every(([b]) => b === p.base) && visuais.every(([, k], i) => !i || k > visuais[i - 1][1]), diz('o aviso da cara diz a pasta e um número que só sobe'), visuais); }
  { await espera(JUNTA * 3); const dv = visuais.length; p.poe('src/tema/cores.scss', '$a: red'); certo(await chega(visuais, dv), diz('estilo em pasta nova também')); }
  { await espera(JUNTA * 3); const dv = visuais.length; p.poe('node_modules/react/estilo.css', 'a{}'); p.poe('dist/app.css', 'a{}'); p.poe('README.md', 'de novo'); await espera(300); igual(visuais.length - dv, 0, diz('estilo de biblioteca e de build, e texto, não mudam a cara')); }
  { await espera(JUNTA * 3); const dv = visuais.length; p.poe('src/App.tsx', 'só código'); await espera(300); igual(visuais.length - dv, 0, diz('código mudou: o aviso é o do mapa, não o da cara')); }
  { await espera(JUNTA * 3); const dv = visuais.length; p.tira('src/app.css'); certo(await chega(visuais, dv), diz('folha de estilo apagada também muda a cara')); }
  await muda(() => p.poe('src/conta/Conta.tsx', 'nova'), 'pasta nova com arquivo');
  await muda(() => p.poe('src/conta/Conta.tsx', 'nova, mudada'), 'mudança dentro da pasta nova');
  await muda(() => p.tira('server/index.ts'), 'arquivo apagado');
  await muda(() => fs.renameSync(path.join(p.base, 'src/loja'), path.join(p.base, 'src/clientes')), 'pasta que trocou de nome');
  await muda(() => p.poe('src/clientes/Lista.tsx', 'mudou no lugar novo'), 'mudança na pasta de nome novo');
  await espera(JUNTA * 3);
  { const de = avisos.length; for (let i = 0; i < 40; i++) p.poe(`src/muitos/A${i}.ts`, String(i)); await espera(400); certo(avisos.length - de >= 1 && avisos.length - de <= 8, diz('quarenta arquivos de uma vez viram poucos avisos'), avisos.length - de); }
  // outra pasta na tela: a primeira deixa de contar
  const q = projeto(); igual(await v.vigiar(q.base), true, diz('troca de pasta')); await espera(80);
  { const de = avisos.length; p.poe('src/App.tsx', 'ninguém olha'); await espera(250); igual(avisos.length - de, 0, diz('a pasta de antes não avisa mais')); q.poe('src/App.tsx', 'olham'); certo(await chega(avisos, de) && avisos.at(-1)[0] === q.base, diz('a nova avisa')); }
  // quem saiu da tela depois não desliga a pasta que já é outra
  v.largar(p.base); await espera(JUNTA * 3); { const de = avisos.length; q.poe('src/App.tsx', 'ainda olham'); certo(await chega(avisos, de), diz('largar a de antes não mexe na de agora')); }
  v.largar(q.base); await espera(60); { const de = avisos.length; q.poe('src/App.tsx', 'fim'); await espera(250); igual(avisos.length - de, 0, diz('largou: silêncio')); }
  igual(await v.vigiar(path.join(p.base, 'nao-existe')), false, diz('pasta que não existe: responde que não dá'));
  v.largar(); p.fim(); q.fim();
}

/** Um commit não muda arquivo nenhum, mas muda com o que comparar: a lista de commits também tem de andar sozinha. */
async function commits(jeito, recursivo) {
  const topo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vigia-git-'))), web = path.join(topo, 'apps/web'), copia = `${topo}-copia`;
  const git = (dir, ...a) => execFileSync('git', ['-c', 'user.name=Teste', '-c', 'user.email=teste@exemplo.com', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  fs.mkdirSync(web, { recursive: true }); fs.writeFileSync(path.join(web, 'App.tsx'), 'x'); git(topo, 'init', '-q', '-b', 'main'); git(topo, 'add', '-A'); git(topo, 'commit', '-qm', 'um'); git(topo, 'worktree', 'add', '-q', '-b', 'outra', copia);
  for (const [base, onde] of [[topo, 'no topo do repositório'], [web, 'numa pasta de dentro'], [copia, 'numa pasta em que o .git é um arquivo']]) {
    const avisos = [], v = criarVigia({ avisa: (b, k) => avisos.push([b, k]), junta: JUNTA, recursivo }), diz = (t) => `${jeito}, ${onde}: ${t}`;
    igual(await v.vigiar(base), true, diz('vigia')); await espera(JUNTA * 3);
    let de = avisos.length; git(base, 'commit', '--allow-empty', '-qm', 'vazio'); certo(await chega(avisos, de), diz('commit novo avisa')); await espera(JUNTA * 3);
    de = avisos.length; git(base, 'status'); git(base, 'log', '-1'); await espera(250); igual(avisos.length - de, 0, diz('só olhar o git não avisa'));
    v.largar(base); await espera(40); de = avisos.length; git(base, 'commit', '--allow-empty', '-qm', 'outro'); await espera(250); igual(avisos.length - de, 0, diz('largou: silêncio'));
  }
  fs.rmSync(topo, { recursive: true, force: true }); fs.rmSync(copia, { recursive: true, force: true });
}

/** O sistema de mentira: o teste diz o que aconteceu. */
function falso({ erra } = {}) {
  const abertos = [];
  const olha = (dir, op, cb) => { if (typeof op === 'function') { cb = op; op = {}; } if (erra?.(dir)) throw Object.assign(new Error('sem lugar'), { code: 'ENOSPC' }); const w = new EventEmitter(); Object.assign(w, { dir, op, cb, fechado: false, close() { w.fechado = true; } }); abertos.push(w); return w; };
  return { olha, abertos };
}

(async () => {
  await deVerdade('neste computador');
  await deVerdade('uma pasta por vez', false);
  await commits('neste computador'); await commits('uma pasta por vez', false);

  {
    // o jeito do Windows: um vigia só, que conta tudo da pasta
    const p = projeto(), f = falso(), avisos = [], visuais = [], v = criarVigia({ avisa: (b, k) => avisos.push(k), avisaVisual: (b, k) => visuais.push(k), olha: f.olha, recursivo: true, junta: 20 });
    await v.vigiar(p.base); igual([f.abertos.length, f.abertos[0].op.recursive], [1, true], 'Windows: um vigia para a pasta inteira');
    const w = f.abertos[0], diz = async (tipo, nome) => { const de = avisos.length; w.cb(tipo, nome); await espera(60); return avisos.length - de; };
    const velho = new Date(Date.now() - 3600e3); fs.utimesSync(path.join(p.base, 'src/App.tsx'), velho, velho);
    igual(await diz('change', 'src\\App.tsx'), 0, 'Windows: um programa só leu o arquivo');
    p.poe('src/App.tsx', 'gravou'); igual(await diz('change', 'src\\App.tsx'), 1, 'Windows: gravou');
    igual(await diz('change', 'src\\App.tsx'), 0, 'Windows: leu de novo o que já foi avisado');
    igual(await diz('change', 'node_modules\\react\\index.js'), 0, 'Windows: biblioteca não conta');
    { const cara = async (tipo, nome) => { const de = avisos.length, dv = visuais.length; w.cb(tipo, nome); await espera(60); return [avisos.length - de, visuais.length - dv]; };
      p.poe('src/tema.css', 'a{}'); fs.utimesSync(path.join(p.base, 'src/tema.css'), velho, velho); igual(await cara('change', 'src\\tema.css'), [0, 0], 'Windows: um programa só leu a folha de estilo');
      p.poe('src/tema.css', 'a { color: red }'); igual(await cara('change', 'src\\tema.css'), [0, 1], 'Windows: gravou a folha de estilo: muda a cara, não o mapa');
      igual(await cara('change', 'src\\tema.css'), [0, 0], 'Windows: o mesmo aviso de novo não conta');
      p.poe('node_modules/react/estilo.css', 'a{}'); igual(await cara('change', 'node_modules\\react\\estilo.css'), [0, 0], 'Windows: estilo de biblioteca não conta');
      p.poe('src/tudo.min.css', 'a{}'); igual(await cara('change', 'src\\tudo.min.css'), [0, 0], 'Windows: estilo gerado por ferramenta não conta'); }
    igual(await diz('change', null), 1, 'Windows: aviso sem nome (muita coisa de uma vez) conta');
    fs.utimesSync(path.join(p.base, 'src/loja/Lista.tsx'), velho, velho); igual(await diz('rename', 'src\\loja\\Lista.tsx'), 1, 'Windows: arquivo que chegou de outro lugar, com data velha, conta');
    igual(await diz('rename', 'src\\loja'), 1, 'Windows: pasta que mudou de nome conta');
    igual(await diz('change', 'src\\loja'), 0, 'Windows: a pasta avisar junto com o arquivo não conta de novo');
    w.emit('error', new Error('a pasta sumiu')); certo(w.fechado, 'o sistema desistiu de vigiar: fecha sem derrubar o app');
    igual(await v.vigiar(p.base), true, 'e dá para vigiar de novo'); igual(f.abertos.length, 2, 'com um vigia novo');
    await v.vigiar(p.base); igual(f.abertos.length, 2, 'pedir a mesma pasta duas vezes não abre outro');
    v.largar(p.base); certo(f.abertos[1].fechado, 'largar fecha'); p.fim();
  }
  {
    // sem lugar no sistema (limite do Linux): fecha o que abriu e diz que não dá
    const p = projeto(), f = falso({ erra: (d) => d.endsWith('server') }), v = criarVigia({ avisa: () => {}, olha: f.olha, recursivo: false, junta: 20 });
    igual(await v.vigiar(p.base), false, 'sem lugar no sistema: responde que não dá'); certo(f.abertos.length > 0 && f.abertos.every((w) => w.fechado), 'e não deixa vigia aberto para trás');
    const g = falso(), u = criarVigia({ avisa: () => {}, olha: g.olha, recursivo: false, junta: 20, maxPastas: 2 });
    igual([await u.vigiar(p.base), g.abertos.every((w) => w.fechado)], [false, true], 'pastas demais: não vigia pela metade');
    certo(!g.abertos.some((w) => /node_modules|dist|\.git/.test(w.dir)), 'nunca abre as pastas que não contam');
    p.fim();
  }
  if (erros.length) { console.log(erros.join('\n')); console.log(`\npor-dentro-vigia: ${n - erros.length} ok, ${erros.length} falha(s)`); process.exit(1); }
  console.log(`por-dentro-vigia: ${n} verificações ok`);
})();
