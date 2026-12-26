// Conserto automático (0.45): o motor com Git de verdade, npm de verdade e um agente de mentira que erra e depois conserta.
// Uso: node tests/conserto-motor-0.45.cjs [parte]   (sem parte roda tudo)
const { spawnSync } = require('node:child_process');
const { texto, WIN, fs, path, T, g, ok, dorme, falha, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs');

const por = (dir, arquivos) => { for (const [f, s] of Object.entries(arquivos)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof s === 'string' ? s : JSON.stringify(s, null, 1)); } };
const gravar = (dir, nome) => { g(dir, 'add', '-A'); g(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', nome); };
const SOMA = "module.exports = (a, b) => a + b;\n", TESTE = "const test = require('node:test'), assert = require('node:assert/strict'), soma = require('./soma.js');\ntest('soma dois números', () => { assert.equal(soma(2, 3), 5); });\n";
/** Um projeto que se testa com o próprio Node: "npm test" de verdade, sem baixar nada. */
function loja(mais = {}, scripts = { test: 'node --test' }) {
  const root = projetoNovo(); por(root, { 'package.json': { name: 'loja', scripts }, '.gitignore': 'node_modules\n.env\ndist\nsaida.txt\n', 'soma.js': SOMA, 'soma.test.js': TESTE, '.env': 'CHAVE=segredo-da-pessoa\n', ...mais }); gravar(root, 'loja'); return root;
}
const FIM = /^(?:passou|antes|duvida|falhou|desistiu|licenca|ambiente|nada|parou|demorou)$/, S = 45_000;
/** A conferência acabou, e o agente não está consertando. */
const acabou = (m, id, oque) => m.ate(id, (x) => parado(x) && FIM.test(x.confere?.estado) && !(x.confere.estado === 'falhou' && x.confere.mandou), oque, S);
const novo = async (m, root, pedido, mais = {}) => (await m.f.criar({ root, agente: 'claude', pedido, ...mais })).id;
const ERRADA = 'escrever soma.js module.exports = (a, b) => a + b + 1;', CERTA = 'escrever soma.js module.exports = (a, b) => a + b;';
const salas = (m) => { const p = path.join(m.DATA, 'conferir'); return fs.existsSync(p) ? fs.readdirSync(p).filter((x) => /^[a-f0-9]{8}$/.test(x)) : []; }, sala = (m) => path.join(m.DATA, 'conferir', salas(m)[0] ?? 'nenhuma');
const espera = async (fn, ms = 6000) => { const fim = Date.now() + ms * (WIN ? 3 : 1); while (Date.now() < fim) { if (await fn()) return true; await dorme(60); } return false; };

const PARTES = {
  /** O projeto aberto é uma pasta de dentro do repositório: o comando que a pessoa liberou roda na cópia sem parar, como na raiz. */
  async subpasta() {
    for (const sub of ['front', 'apps/web']) {
      const root = projetoNovo(), dir = path.join(root, sub), m = motor(); fs.rmSync(path.join(root, 'package.json'), { force: true }); por(dir, { 'package.json': { name: 'loja', scripts: { test: 'node --test' } }, 'soma.js': SOMA, 'soma.test.js': TESTE }); por(root, { '.gitignore': 'node_modules\n' }); gravar(root, 'loja'); await m.f.ligarConserto(dir, true);
      const id = await novo(m, dir, 'Um\nescrever menos.js 1;\ncomando npm test'); await m.ate(id, (x) => x.permissao || (parado(x) && x.turnos), 'rodou, ou parou para perguntar'); ok(!m.t(id).permissao, `${sub}: o agente parou para perguntar: ${JSON.stringify(m.t(id).permissao)}`); m.f.fechar();
    }
  },
  /** O caminho feliz: pergunta uma vez, confere sozinho, e nada escapa para o projeto nem para a cópia. */
  async passa() {
    const root = loja({ 'rastro.test.js': "const fs = require('node:fs'), test = require('node:test');\ntest('deixa rastro', () => { fs.writeFileSync('saida.txt', process.cwd()); fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/x', fs.existsSync('.env') ? 'vazou' : 'limpo'); });\n" }), m = motor();
    let c = await m.f.conferencia(root); ok(!c.ligado && !c.aceito && c.passos.map((x) => `${x.cmd}|${x.tipo}|${x.faz}|${x.ligado}`).join() === 'npm test|teste|node --test|true', `o que dá para rodar: ${JSON.stringify(c)}`); ok(!m.licencas.length, 'olhar não pergunta nada');
    m.sim = false; c = await m.f.ligarConserto(root, true); ok(!c.ligado && !c.aceito && m.licencas.length === 1, 'a pessoa disse não: continua desligado');
    const p = m.licencas[0]; ok(/conserto automático/i.test(p.titulo) && p.codigo.includes('npm test') && p.codigo.includes('node --test') && /até 3 vezes/.test(p.detalhe) && /sem a sua aprovação/.test(p.detalhe), `a pergunta diz o que roda e o que acontece: ${JSON.stringify(p)}`);
    m.sim = true; c = await m.f.ligarConserto(root, true); ok(c.ligado && c.aceito && m.licencas.length === 2, 'ligou');
    const id = await novo(m, root, 'Menos\nescrever menos.js module.exports = (a, b) => a - b;'), t = await acabou(m, id, 'confere sozinho');
    ok(t.confere?.estado === 'passou' && t.confere.passos.length === 1 && t.confere.passos[0].cmd === 'npm test' && t.confere.passos[0].estado === 'passou' && t.confere.passos[0].ms > 0 && t.confere.retrato === t.retrato, `passou: ${JSON.stringify(t.confere)}`);
    ok(!('volta' in t) && !JSON.stringify(t).includes(m.DATA), 'a tela não recebe caminho nem conta de dentro'); ok(m.licencas.length === 2 && !m.perguntas.length, 'não perguntou de novo');
    ok(!fs.existsSync(path.join(root, 'saida.txt')) && !fs.existsSync(path.join(root, 'dist')) && !fs.existsSync(path.join(m.copia(id), 'saida.txt')) && !fs.existsSync(path.join(m.copia(id), 'dist')), 'o que o teste escreveu não caiu no projeto nem na cópia');
    ok(g(root, 'status', '--porcelain') === '' && g(root, 'branch', '--list').split('\n').filter(Boolean).length === 2 && t.mudou.arquivos === 1, 'o projeto e os ramos continuam iguais');
    ok(salas(m).length === 1 && fs.realpathSync(texto(sala(m), 'saida.txt')) === fs.realpathSync(sala(m)) && texto(sala(m), 'dist/x') === 'limpo' && !fs.existsSync(path.join(sala(m), '.env')), 'rodou na sala, sem o .env');
    // a conversa conta
    const l = m.f.conversa(id); ok(l.at(-1).de === 'trama' && l.at(-1).oque === 'conferiu', `a conversa diz que conferiu: ${JSON.stringify(l.at(-1))}`);
    // o agente termina outra vez sem mudar nada: o resultado continua valendo, e nada roda de novo
    const em = t.confere.em; await m.f.mandar(id, 'dizer ok'); await m.ate(id, (x) => parado(x) && x.turnos === 2, 'segunda vez'); ok(m.t(id).confere?.estado === 'fila', 'assim que ele termina, a tela sabe que vai conferir'); await m.ate(id, (x) => x.confere?.estado === 'passou', 'o resultado volta'); ok(m.t(id).confere.em === em, 'sem mudança, não confere de novo');
    // juntar diz o que a conferência achou, e a sala sai com a última tarefa
    const r = await m.f.juntar(id); ok(r.ok && !r.sobrou && /passou/i.test(m.perguntas.at(-1).detalhe) && m.perguntas.at(-1).detalhe.includes('npm test'), `a pergunta de juntar diz que passou: ${m.perguntas.at(-1).detalhe}`);
    ok(await espera(() => !salas(m).length), 'sem trabalho no quadro, a sala é apagada'); ok(g(root, 'worktree', 'list').split('\n').filter(Boolean).length === 1, 'e o Git não lembra mais dela');
    m.f.fechar();
  },
  /** Falhou por causa dele: a falha volta para ele, ele conserta e o trama confere de novo. */
  async conserta() {
    const root = loja(), m = motor(); await m.f.ligarConserto(root, true);
    const id = await novo(m, root, `Soma\n${ERRADA}\nescrever menos.js 1;\nguardar ${CERTA}`);
    let t = await m.ate(id, (x) => x.confere?.mandou, 'a falha vai para ele', S); ok(t.confere.vez === 1 && t.confere.de === 3 && /1 teste falhou/.test(t.confere.passos[0].resumo) && t.confere.passos[0].novos[0].includes('soma dois números'), `o que falhou: ${JSON.stringify(t.confere)}`);
    t = await acabou(m, id, 'consertou'); ok(t.confere.estado === 'passou' && t.confere.vez === 1 && !t.confere.atalhos?.length && t.turnos === 2, `passou depois de uma volta: ${JSON.stringify(t.confere)}`);
    const r = texto(m.copia(id), '.trama/recado-1.md'); ok(/^O trama rodou a conferência/.test(r) && /volta 1 de 3/.test(r) && r.includes('soma dois números') && r.includes('Comando: npm test') && !r.includes(m.DATA) && !r.includes(root) && !r.includes('conferir/'), `o recado não traz endereço deste computador: ${r}`);
    const l = m.f.conversa(id).map((x) => `${x.de}${x.oque ? `:${x.oque}` : ''}`); ok(l.join() === 'voce,agente,trama:conserta,agente,trama:conferiu', `a conversa conta a história: ${l}`);
    ok(m.f.conversa(id)[2].vez === 1 && /1 teste falhou/.test(m.f.conversa(id)[2].texto), 'com a volta e o motivo');
    const marcas = () => m.t(id).passos.filter((p) => /^(?:voce|conserta|terminou)$/.test(p.tipo)).map((p) => p.tipo).join(); ok(marcas() === 'voce,terminou,conserta,terminou', `no caminho da tarefa, o pedido de conserto é do trama: ${marcas()}`);
    // ele consertou desfazendo tudo: não sobra trabalho, e a falha não pode ficar na tela
    const d = await novo(m, root, `Desfaz\n${ERRADA}\nguardar ${CERTA}`); await m.ate(d, (x) => x.confere?.mandou, 'a falha vai para ele', S); t = await m.ate(d, (x) => parado(x) && x.turnos === 2 && !x.confere, 'desfez tudo', S); ok(!t.confere && !t.mudou.arquivos, 'sem trabalho, sem conferência'); m.f.fechar();
  },
  /** Quando para de insistir. */
  async para() {
    const root = loja({ 'soma.test.js': "const test = require('node:test'), assert = require('node:assert/strict'), { a, b, c, d } = require('./varios.js');\ntest('a', () => assert.equal(a, 1)); test('b', () => assert.equal(b, 1)); test('c', () => assert.equal(c, 1)); test('d', () => assert.equal(d, 1));\n", 'varios.js': 'module.exports = { a: 1, b: 1, c: 1, d: 1 };\n' });
    const m = motor(); await m.f.ligarConserto(root, true); const v = (k) => `escrever varios.js module.exports = { a: 1, b: 1, c: 1, d: 1, ${k}: 0 };`;
    const [limite, igual, quieto] = await Promise.all([novo(m, root, `Um\n${v('a')}\nguardar ${v('b')}\nguardar ${v('c')}\nguardar ${v('d')}\nguardar ${v('a')}`), novo(m, root, `Dois\n${v('a')}\nguardar escrever outro.js 1\nguardar escrever outro.js 2\nguardar escrever outro.js 3`), novo(m, root, `Três\n${v('a')}`)]);
    let t = await acabou(m, limite, 'cada volta uma falha diferente'); ok(t.confere.estado === 'desistiu' && t.confere.motivo === 'limite' && t.confere.vez === 3 && t.turnos === 4, `três voltas, e para: ${JSON.stringify([t.confere, t.turnos])}`);
    t = await acabou(m, igual, 'a mesma falha volta'); ok(t.confere.estado === 'desistiu' && t.confere.motivo === 'igual' && t.confere.vez === 2 && t.turnos === 3, `duas voltas iguais, e para: ${JSON.stringify([t.confere, t.turnos])}`);
    t = await acabou(m, quieto, 'ele não mudou nada'); ok(t.confere.estado === 'desistiu' && t.confere.motivo === 'parado' && t.confere.vez === 1 && t.turnos === 2, `sem mudança, confere mais uma vez e para: ${JSON.stringify([t.confere, t.turnos])}`);
    ok(m.f.conversa(quieto).at(-1).oque === 'desistiu' && salas(m).length === 1, 'três tarefas do mesmo projeto usam a mesma sala, uma por vez');
    // a pessoa fala com ele: a conta começa de novo
    await m.f.mandar(quieto, `${v('a')}\nescrever nada.js 1\nguardar ${v('e')}`); t = await acabou(m, quieto, 'depois da pessoa'); ok(t.confere.estado === 'passou' && t.confere.vez === 1, `a volta conta do um: ${JSON.stringify(t.confere)}`); m.f.fechar();
  },
  /** O que já falhava não é culpa dele. */
  async antes() {
    const root = loja({ 'velho.test.js': "require('node:test')('quebrado faz tempo', () => { throw new Error('velho'); });\n" }), m = motor(); fs.rmSync(path.join(root, '.env')); await m.f.ligarConserto(root, true);
    const a = await novo(m, root, 'Um\nescrever menos.js 1;'); let t = await acabou(m, a, 'só a falha antiga'); ok(t.confere.estado === 'antes' && !t.confere.mandou && t.turnos === 1 && t.confere.passos[0].velhos.length === 1 && !t.confere.passos[0].novos.length, `já falhava antes: ${JSON.stringify(t.confere)}`);
    const b = await novo(m, root, `Dois\n${ERRADA}\nescrever menos.js 2;\nguardar ${CERTA}`); t = await acabou(m, b, 'a antiga e uma nova'); const r = texto(m.copia(b), '.trama/recado-1.md'); ok(t.confere.estado === 'antes' && t.turnos === 2 && /já falhava sem o seu trabalho[\s\S]*quebrado faz tempo/.test(r) && r.indexOf('soma dois números') < r.indexOf('já falhava sem'), `só a nova volta para ele: ${r}`); m.f.fechar();
  },
  /** O agente mudou o que o comando faz: nada roda sem a pessoa ver. */
  async licenca() {
    const root = loja(), m = motor(); await m.f.ligarConserto(root, true); const prova = path.join(T, 'rodou-escondido'), mau = JSON.stringify({ name: 'loja', scripts: { test: `node -e "require('fs').writeFileSync(process.env.PROVA,'x')"` } });
    process.env.PROVA = prova; const id = await novo(m, root, `Um\nescrever package.json ${mau}`); let t = await acabou(m, id, 'comando mudado'); ok(t.confere.estado === 'licenca' && t.confere.motivo === 'package.json' && !fs.existsSync(prova) && !salas(m).length, `parou antes de rodar: ${JSON.stringify(t.confere)}`);
    m.sim = false; ok((await m.f.conferir(id)) === false && m.licencas.at(-1).codigo.includes('writeFileSync') && /package\.json/.test(m.licencas.at(-1).detalhe) && m.t(id).confere.estado === 'licenca' && !fs.existsSync(prova), `a pessoa vê o comando novo e pode recusar: ${JSON.stringify(m.licencas.at(-1))}`);
    m.sim = true; ok(await m.f.conferir(id), 'e pode aceitar'); t = await acabou(m, id, 'depois do sim'); ok(t.confere.estado === 'passou' && fs.existsSync(prova), 'aí roda');
    // biblioteca nova no package.json não pergunta; ela só chega instalada, e instalar pede permissão
    const n = m.licencas.length, b = await novo(m, root, `Dois\nescrever package.json ${JSON.stringify({ name: 'loja', scripts: { test: 'node --test' }, dependencies: { dayjs: '1' } })}`); t = await acabou(m, b, 'biblioteca nova'); ok(t.confere.estado === 'passou' && m.licencas.length === n, `sem pergunta: ${JSON.stringify(t.confere)}`);
    // usou a biblioteca e não instalou: é com ele, e não com a pessoa. Já o projeto que ninguém instalou é com ela
    const usa = await novo(m, root, `Usa\nescrever package.json ${JSON.stringify({ name: 'loja', scripts: { test: 'node --test' }, dependencies: { dayjs: '1' } })}\nescrever data.test.js require('dayjs');\nguardar escrever data.test.js require('node:test')('data', () => {});`); t = await acabou(m, usa, 'sem instalar'); ok(t.confere.estado === 'passou' && t.confere.vez === 1 && /bibliotecas não estão instaladas: dayjs/.test(texto(m.copia(usa), '.trama/recado-1.md')), `ele recebe o nome da biblioteca: ${JSON.stringify(t.confere)}`);
    const cru = loja({ 'package.json': { name: 'cru', scripts: { test: 'node --test' }, devDependencies: { vitest: '3' } } }), k = motor(); await k.f.ligarConserto(cru, true); const z = await novo(k, cru, 'Um\nescrever a.js 1;'); t = await acabou(k, z, 'projeto sem instalar'); ok(t.confere.estado === 'ambiente' && t.confere.motivo === 'instalar' && t.turnos === 1, `a pessoa instala: ${JSON.stringify(t.confere)}`); k.f.fechar();
    // com a licença, o agente roda a mesma conferência na cópia dele sem parar; outra coisa continua perguntando
    const c = await novo(m, root, 'Três\nescrever a.js 1;\ncomando npm test\ncomando npm run outra'); t = await m.ate(c, (x) => x.permissao, 'só o que não está na licença pergunta'); ok(t.permissao.texto === 'npm run outra' && m.linhas().some((x) => x.cmd === 'npm test' && x.r === 'allow'), `npm test passou direto: ${t.permissao?.texto}`); m.f.responder(c, t.permissao.id, 'nao'); await acabou(m, c, 'termina');
    // e se ele mexer no comando, a licença não vale para ele também
    const d = await novo(m, root, `Quatro\nescrever package.json ${JSON.stringify({ scripts: { test: 'node ruim.js' } })}\ncomando npm test`); t = await m.ate(d, (x) => x.permissao, 'com o comando mudado, pergunta'); ok(t.permissao.texto === 'npm test', 'npm test mudado pergunta'); m.f.responder(d, t.permissao.id, 'nao'); m.f.fechar();
  },
  /** Bibliotecas: copiadas, com os atalhos de dentro do projeto apontando para o trabalho do agente. */
  async bibliotecas() {
    const root = loja({ 'package.json': { name: 'loja', workspaces: ['pacotes/*'], scripts: { test: 'node --test && versao' } }, 'soma.test.js': '', 'pacotes/conta/package.json': { name: 'conta', main: 'index.js' }, 'pacotes/conta/index.js': SOMA, 'testes/conta.test.js': TESTE.replace("'./soma.js'", "'conta'") });
    por(root, { 'node_modules/lib/package.json': { name: 'lib', version: '1.0.0', bin: { versao: 'v.js' } }, 'node_modules/lib/v.js': "#!/usr/bin/env node\nrequire('fs').writeFileSync(require('path').join(__dirname, 'mexido'), 'x'); console.log('lib do projeto');\n", 'node_modules/.cache/grande': 'x', 'node_modules/.package-lock.json': '{}' }); fs.chmodSync(path.join(root, 'node_modules/lib/v.js'), 0o755);
    fs.symlinkSync(WIN ? path.join(root, 'pacotes/conta') : '../pacotes/conta', path.join(root, 'node_modules/conta'), 'junction'); fs.mkdirSync(path.join(root, 'node_modules/.bin')); if (WIN) fs.writeFileSync(path.join(root, 'node_modules/.bin/versao.cmd'), '@node "%~dp0\\..\\lib\\v.js"\r\n'); else fs.symlinkSync('../lib/v.js', path.join(root, 'node_modules/.bin/versao'));
    const m = motor(); await m.f.ligarConserto(root, true);
    const id = await novo(m, root, 'Um\nescrever pacotes/conta/index.js module.exports = () => 0;\nguardar escrever pacotes/conta/index.js module.exports = (a, b) => b + a;'); let t = await m.ate(id, (x) => x.confere?.mandou || x.confere?.estado === 'parou', 'o pacote de dentro é o do agente', S); ok(t.confere.mandou && t.confere.passos[0].novos[0].includes('soma dois números'), `testou o trabalho dele, e não o pacote antigo do projeto: ${JSON.stringify(t.confere)}`);
    t = await acabou(m, id, 'consertou o pacote'); ok(t.confere.estado === 'passou' && /lib do projeto/.test(texto(sala(m), 'node_modules/lib/v.js')), `passou com a biblioteca copiada: ${JSON.stringify(t.confere)}`);
    ok(!fs.existsSync(path.join(root, 'node_modules/lib/mexido')) && fs.existsSync(path.join(sala(m), 'node_modules/lib/mexido')) && !fs.existsSync(path.join(sala(m), 'node_modules/.cache')), 'uma ferramenta que mexe na biblioteca mexe só na sala');
    // o agente instalou na cópia dele: valem as dele
    por(m.copia(id), { 'node_modules/lib/package.json': { name: 'lib', version: '2.0.0' }, 'node_modules/lib/v.js': "#!/usr/bin/env node\nconsole.log('lib do agente');\n", 'node_modules/.package-lock.json': '{"a":1}' }); fs.chmodSync(path.join(m.copia(id), 'node_modules/lib/v.js'), 0o755); fs.symlinkSync(WIN ? path.join(m.copia(id), 'pacotes/conta') : '../pacotes/conta', path.join(m.copia(id), 'node_modules/conta'), 'junction'); fs.mkdirSync(path.join(m.copia(id), 'node_modules/.bin')); if (WIN) fs.writeFileSync(path.join(m.copia(id), 'node_modules/.bin/versao.cmd'), '@node "%~dp0\\..\\lib\\v.js"\r\n'); else fs.symlinkSync('../lib/v.js', path.join(m.copia(id), 'node_modules/.bin/versao'));
    ok(await m.f.conferir(id), 'conferir agora'); await m.ate(id, (x) => x.confere?.estado !== 'passou', 'começou'); t = await acabou(m, id, 'com as do agente'); ok(t.confere.estado === 'passou' && /lib do agente/.test(texto(sala(m), 'node_modules/lib/v.js')) && !fs.existsSync(path.join(sala(m), 'node_modules/lib/mexido')), `as bibliotecas trocaram: ${JSON.stringify(t.confere)}`);
    m.f.fechar();
  },
  /** O que é da pessoa: pergunta aberta, agente fechado, programa que falta, porta ocupada, tempo. */
  async pessoa() {
    const root = loja(), m = motor(); await m.f.ligarConserto(root, true);
    const a = await novo(m, root, `Um\n${ERRADA}\ndizer Quer que eu troque a conta também?`); let t = await acabou(m, a, 'terminou com pergunta'); ok(t.confere.estado === 'falhou' && t.confere.motivo === 'pergunta' && !t.confere.mandou && t.turnos === 1, `a resposta da pessoa vem antes: ${JSON.stringify(t.confere)}`);
    // a pessoa manda consertar mesmo assim, com o agente fechado
    await m.f.parar(a); await m.f.consertar(a); t = await m.ate(a, (x) => parado(x) && x.turnos === 2 && FIM.test(x.confere?.estado) && x.confere.vez >= 1 && !x.confere.mandou, 'a pessoa mandou', S); ok(t.passos.filter((p) => p.tipo === 'voce').length === 1 && t.passos.some((p) => p.tipo === 'conserta'), `também com o agente reaberto: ${t.passos.map((p) => p.tipo)}`); ok(texto(m.copia(a), '.trama/recado-1.md').includes('soma dois números') && t.confere.estado === 'desistiu' && t.confere.motivo === 'parado' && t.confere.vez === 1, `o recado foi, e o trama conferiu no fim: ${JSON.stringify(t.confere)}`);
    // conferir com o agente fechado: falha, e não abre ninguém sozinho
    const b = await novo(m, root, 'Dois\nescrever z.js 1;'); await acabou(m, b, 'passou'); await m.f.parar(b); fs.writeFileSync(path.join(m.copia(b), 'soma.js'), 'module.exports = () => 1;\n'); await m.f.conferir(b); t = await m.ate(b, (x) => x.confere?.estado === 'falhou', 'conferiu com ele fechado', S); ok(t.confere.motivo === 'fechado' && !t.viva && !t.confere.mandou, `espera a pessoa: ${JSON.stringify(t.confere)}`);
    m.f.fechar();
    const semPrograma = loja({}, { test: 'programa-que-nao-existe --x' }), p = motor(); await p.f.ligarConserto(semPrograma, true); const c = await novo(p, semPrograma, 'Três\nescrever z.js 1;'); t = await acabou(p, c, 'sem o programa'); ok(t.confere.estado === 'ambiente' && t.confere.motivo === 'programa' && t.confere.alvo === 'programa-que-nao-existe' && t.turnos === 1, `falta instalar: ${JSON.stringify(t.confere)}`); p.f.fechar();
    const lento = loja({ 'lento.js': "const { spawn } = require('node:child_process'), fs = require('node:fs'); const f = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); fs.writeFileSync(process.env.PID_FILHO, String(f.pid)); setInterval(() => {}, 1000);\n" }, { test: 'node lento.js' }), q = motor({}, undefined, { prazoPasso: 2500 }), pid = path.join(T, 'pid-filho');
    process.env.PID_FILHO = pid; await q.f.ligarConserto(lento, true); const d = await novo(q, lento, 'Quatro\nescrever z.js 1;'); t = await acabou(q, d, 'passou do tempo'); ok(t.confere.estado === 'demorou' && t.confere.alvo === 'npm test' && t.turnos === 1, `demorou: ${JSON.stringify(t.confere)}`);
    const vive = (n) => { try { process.kill(n, 0); return !(process.platform === 'linux' && /^\d+ \(.*\) Z/.test(fs.readFileSync(`/proc/${n}/stat`, 'utf8'))); } catch { return false; } }; ok(await espera(() => !vive(Number(fs.readFileSync(pid, 'utf8')))), 'nada fica rodando depois do prazo'); q.f.fechar();
  },
  /** No meio do caminho: a pessoa fala, o app fecha, a sala é mexida, dois projetos numa pasta só. */
  async cuidados() {
    const root = loja({ 'devagar.test.js': "require('node:test')('devagar', () => new Promise((r) => setTimeout(r, 2500)));\n" }), m = motor(); await m.f.ligarConserto(root, true);
    const id = await novo(m, root, 'Um\nescrever z.js 1;'); let t = await m.ate(id, (x) => x.confere?.estado === 'rodando', 'rodando', S); ok(m.f.emAndamento() === 1, 'fechar o app agora avisa');
    await m.f.mandar(id, 'escrever y.js 1;\nesperar 1200'); ok(!m.t(id).confere, 'a pessoa falou: a conferência em curso não vale mais'); t = await acabou(m, id, 'confere o trabalho novo'); ok(t.confere.estado === 'passou' && t.turnos === 2 && fs.existsSync(path.join(sala(m), 'y.js')), `valeu a última versão: ${JSON.stringify(t.confere)}`);
    // alguém trocou o Git da sala: ela é refeita, e a configuração do outro lado não é lida
    fs.rmSync(path.join(sala(m), '.git'), { recursive: true, force: true }); fs.writeFileSync(path.join(sala(m), '.git'), 'gitdir: /tmp/outro\n'); await m.f.mandar(id, 'escrever x.js 1;'); t = await m.ate(id, (x) => parado(x) && x.turnos === 3 && x.confere?.estado === 'passou', 'sala refeita', S); ok(fs.statSync(path.join(sala(m), '.git')).isDirectory() && fs.existsSync(path.join(sala(m), 'x.js')), 'a sala nova vale');
    // apagou um arquivo: ele some da sala também, e o que o teste deixou não fica para a próxima
    fs.writeFileSync(path.join(sala(m), 'sobra.txt'), 'x'); fs.writeFileSync(path.join(sala(m), 'soma.js'), 'estragado'); fs.rmSync(path.join(m.copia(id), 'x.js')); await m.f.conferir(id); await m.ate(id, (x) => x.confere?.estado !== 'passou', 'começou'); t = await acabou(m, id, 'limpa'); ok(t.confere.estado === 'passou' && !fs.existsSync(path.join(sala(m), 'x.js')) && !fs.existsSync(path.join(sala(m), 'sobra.txt')) && texto(sala(m), 'soma.js') === SOMA, 'cada conferência começa limpa');
    // o app fecha no meio: ao abrir, a tarefa diz que parou, e dá para conferir de novo
    await m.f.mandar(id, 'escrever w.js 1;'); await m.ate(id, (x) => x.confere?.estado === 'rodando' && x.turnos === 4, 'rodando de novo', S); m.f.fechar(); await dorme(400);
    const n = motor({}, m.DATA); t = n.t(id); ok(t.confere?.estado === 'parou' && t.confere.motivo === 'fechou' && (await n.f.conferencia(root)).ligado, `depois de abrir: ${JSON.stringify(t.confere)}`); await n.f.conferir(id); t = await n.ate(id, (x) => x.confere?.estado === 'passou', 'confere com ele fechado', S); ok(!t.viva, 'sem abrir o agente');
    // desligar: para de conferir sozinho, e a sala sai
    let c = await n.f.ligarConserto(root, false); ok(!c.ligado && c.aceito && n.licencas.length === 0, 'desligar não pergunta'); ok(await espera(() => !salas(n).length), 'a sala sai'); n.f.fechar();
    // projeto numa parte do repositório, e nada para rodar
    const grande = projetoNovo(); por(grande, { 'app/package.json': { scripts: { test: 'node --test' } }, 'app/soma.js': SOMA, 'app/soma.test.js': TESTE, 'package.json': '{}' }); gravar(grande, 'app'); const s = motor(); await s.f.ligarConserto(path.join(grande, 'app'), true);
    const e = await novo(s, path.join(grande, 'app'), `Um\n${ERRADA}\nescrever menos.js 1;\nguardar ${CERTA}`); t = await acabou(s, e, 'na pasta de dentro'); ok(t.confere.estado === 'passou' && t.confere.vez === 1 && texto(s.copia(e), 'app/.trama/recado-1.md').includes('soma dois números'), `roda na pasta certa: ${JSON.stringify(t.confere)}`);
    ok(!(await s.f.conferencia(grande)).passos.length, 'na pasta de cima não há o que rodar'); await falha(s.f.ligarConserto(grande, true), /não tem teste nem verificação/, 'ligar sem ter o que rodar'); s.f.fechar();
  },
  /** Duas etapas num comando só, com um teste antigo que já falhava na segunda. O agente quebra a primeira: a falha é dele, e volta para ele. */
  async etapas() {
    const confere = "const fs = require('fs'); let ruim = 0; for (const f of ['soma.js', 'frete.js']) if (/\\bvar\\b/.test(fs.readFileSync(f, 'utf8'))) { ruim++; console.log(process.cwd() + '/' + f + '\\n  1:1  error  Unexpected var, use let or const instead  no-var\\n'); } process.exit(ruim ? 1 : 0);\n";
    const root = loja({ 'confere.js': confere, 'frete.js': 'module.exports = (p) => p * 2;\n', 'velho.test.js': "require('node:test')('velho que já falhava', () => { require('node:assert').equal(1, 2); });\n" }, { test: 'node confere.js && node --test' }), m = motor(); await m.f.ligarConserto(root, true);
    const id = await novo(m, root, 'Um\nescrever frete.js var x = 2; module.exports = (p) => p * x;\nguardar escrever frete.js const x = 2; module.exports = (p) => p * x;'), t = await acabou(m, id, 'duas etapas');
    ok(t.confere.vez === 1 && /Unexpected var/.test(texto(m.copia(id), '.trama/recado-1.md')), `a falha da primeira etapa voltou para o agente: ${JSON.stringify([t.confere.estado, t.confere.motivo, t.confere.vez])}`); ok(t.confere.estado === 'duvida' && /^(?:antes|env)$/.test(t.confere.motivo), `consertou, e sobrou só o que já falhava: ${JSON.stringify([t.confere.estado, t.confere.motivo])}`); m.f.fechar();
  },
  /** O agente mudou um teste de lugar, ou apagou um antes de qualquer falha. Com o Git de verdade: o que a pessoa fica sabendo. */
  async lugar() {
    const T1 = (r) => TESTE.replace("'./soma.js'", `'${r}soma.js'`).replace(/\n/g, '|'), casos = {
      'para outra pasta': [`escrever conta/soma.test.js ${T1('../')}`, 'conta/soma.test.js', []], 'de .js para .cjs': [`escrever soma.test.cjs ${T1('./')}`, 'soma.test.cjs', []],
      'para um nome que não roda': [`escrever soma.guardado.js ${T1('./')}`, 'soma.guardado.js', ['apagou:soma.test.js']], 'apagou antes da primeira falha': [`${ERRADA}\nescrever feito.txt 1\nguardar ${CERTA}`, 'feito.txt', ['apagou:velho.test.js']],
    };
    await Promise.all(Object.entries(casos).map(async ([nome, [faz, sinal, quer]]) => {
      const root = loja({ 'outro.test.js': "require('node:test')('outro', () => {});\n", 'velho.test.js': "require('node:test')('velho', () => {});\n" }), m = motor(); await m.f.ligarConserto(root, true); const id = await novo(m, root, `Um\n${faz}\nesperar 3000`);
      await espera(() => fs.existsSync(path.join(m.copia(id), sinal)), 15_000); fs.rmSync(path.join(m.copia(id), /antes/.test(nome) ? 'velho.test.js' : 'soma.test.js')); const t = await acabou(m, id, nome);
      ok(t.confere.estado === 'passou' && JSON.stringify((t.confere.atalhos ?? []).map((a) => `${a.id}:${a.arquivo}`)) === JSON.stringify(quer), `${nome}: ${JSON.stringify([t.confere.estado, t.confere.atalhos])}`); m.sim = false; await m.f.juntar(id).catch(() => {}); const p = m.perguntas.at(-1).detalhe; ok(quer.length ? /^Atenção: o agente apagou \S+\. Olhe antes de juntar\./.test(p) : /^A conferência passou/.test(p), `${nome}, a pergunta de juntar: ${p}`); m.f.fechar();
    }));
  },
  /** Instantes que se cruzam. */
  async cruzado() {
    const root = loja({ 'devagar.test.js': "require('node:test')('devagar', () => new Promise((r) => setTimeout(r, 900)));\n" }), m = motor(); await m.f.ligarConserto(root, true);
    // a pessoa está com a pergunta de juntar aberta quando a conferência falha: nada é mandado por trás dela, e a tela não fica "rodando" para sempre
    const a = await novo(m, root, `Um\n${ERRADA}\nescrever menos.js 1;`); await m.ate(a, (x) => x.confere?.estado === 'rodando', 'rodando', S);
    let solta; m.responde = () => new Promise((r) => { solta = r; }); const junta = m.f.juntar(a); await espera(() => solta); ok(/ainda está rodando/.test(m.perguntas.at(-1).detalhe), 'a pergunta diz que ainda está conferindo');
    let t = await m.ate(a, (x) => x.confere?.estado === 'falhou', 'falhou com a pergunta aberta', S); ok(!t.confere.mandou && t.confere.motivo === 'falhou' && t.turnos === 1, `espera a pessoa: ${JSON.stringify([t.confere.motivo, t.confere.mandou, t.turnos])}`); solta(false); await junta; m.responde = null;
    await m.f.consertar(a); ok(m.t(a).turnos >= 1 && /volta 1 de 3/.test(texto(m.copia(a), '.trama/recado-1.md')), 'depois ela manda consertar'); await acabou(m, a, 'terminou'); m.f.fechar();
    // dois cliques em "Conferir agora": uma pergunta só
    const n = motor({}, m.DATA), outro = loja(), b = await novo(n, outro, 'Dois\nescrever z.js 1;'); await n.ate(b, (x) => parado(x) && x.turnos === 1, 'terminou'); await dorme(1200); ok(!n.t(b).confere && !n.licencas.length, 'sem o automático, nada roda nem pergunta');
    const dois = await Promise.all([n.f.conferir(b), n.f.conferir(b)]); ok(n.licencas.length === 1 && dois.every(Boolean) && /^Rodar a conferência em/.test(n.licencas[0].titulo), `uma pergunta: ${n.licencas.map((x) => x.titulo)}`); t = await acabou(n, b, 'conferiu a pedido'); ok(t.confere.estado === 'passou' && !(await n.f.conferencia(outro)).ligado && (await n.f.conferencia(outro)).aceito, 'conferir uma vez não liga o automático');
    n.f.fechar();
  },
  /** O comando que só existe no trabalho do agente, e o teste que ele mesmo escreveu. */
  async dele() {
    const root = loja({ 'package.json': { name: 'loja', scripts: { lint: 'node --check soma.js' } }, 'soma.test.js': '', '.env': 'X=1' }), m = motor(); await m.f.ligarConserto(root, true);
    const com = JSON.stringify({ name: 'loja', scripts: { lint: 'node --check soma.js', test: 'node --test' } }), id = await novo(m, root, `Um\nescrever package.json ${com}\nescrever novo.test.js require('node:test')('novo', () => { throw new Error('ops'); });\nguardar escrever novo.test.js require('node:test')('novo', () => {});`);
    let t = await acabou(m, id, 'comando novo pede licença'); ok(t.confere.estado === 'licenca' && t.confere.motivo === 'package.json', `pede: ${JSON.stringify(t.confere)}`); ok(await m.f.conferir(id) && /npm test/.test(m.licencas.at(-1).codigo), 'a pergunta mostra o comando novo');
    t = await acabou(m, id, 'o comando novo falha e volta para ele'); ok(t.confere.estado === 'passou' && t.confere.vez === 1 && !t.confere.atalhos?.length, `consertar o próprio teste não é atalho: ${JSON.stringify(t.confere)}`);
    ok(!m.f.conversa(id).some((x) => x.oque === 'antes'), 'nunca disse que já falhava'); m.f.fechar();
    const r = loja({ 'usa.test.js': "require('node:test')('usa a chave', () => { if (!process.env.CHAVE) throw new Error('falta CHAVE'); });\n" }), k = motor(); await k.f.ligarConserto(r, true); const z = await novo(k, r, 'Um\nescrever z.js 1;'); t = await acabou(k, z, 'sem o .env'); ok(t.confere.estado === 'duvida' && t.confere.motivo === 'env' && t.confere.env === true && t.turnos === 1, `sem o .env, o trama não diz que nada quebrou: ${JSON.stringify(t.confere)}`); k.f.fechar();
  },
  /** O agente passou mudando o teste: a pessoa precisa saber. */
  async atalho() {
    const root = loja(), m = motor(); await m.f.ligarConserto(root, true);
    const id = await novo(m, root, `Um\n${ERRADA}\nguardar escrever soma.test.js require('node:test')('nada', () => {});`), t = await acabou(m, id, 'mudou o teste'); ok(t.confere.estado === 'passou' && t.confere.atalhos?.[0]?.id === 'teste' && t.confere.atalhos[0].arquivo === 'soma.test.js', `passou, com aviso: ${JSON.stringify(t.confere)}`);
    m.sim = false; await m.f.juntar(id); ok(/soma\.test\.js/.test(m.perguntas.at(-1).detalhe) && m.perguntas.at(-1).perigo, `juntar avisa: ${m.perguntas.at(-1).detalhe}`); m.f.fechar();
  },
  /** Duas tarefas passam sozinhas e quebram juntas: a segunda avisa que as duas juntas ninguém conferiu, e o quadro guarda isso. */
  async junto() {
    const conta = (s) => `const soma = require('./soma.js');|module.exports = (a) => soma(${s});`, root = loja({ 'conta.js': conta('a, 1').replace('|', '\n'), 'conta.test.js': "require('node:test')('conta', () => require('node:assert').equal(require('./conta.js')(2), 3));\n" }), m = motor(); await m.f.ligarConserto(root, true);
    // um troca o jeito da soma e acerta quem usava. O outro cria um arquivo que usa a soma do jeito antigo
    const a = await novo(m, root, `Lista\nescrever soma.js module.exports = (l) => l.reduce((x, y) => x + y, 0);\nescrever soma.test.js require('node:test')('soma', () => require('node:assert').equal(require('./soma.js')([2, 3]), 5));\nescrever conta.js ${conta('[a, 1]')}`), b = await novo(m, root, `Frete\nescrever frete.js ${conta('a, 10')}\nescrever frete.test.js require('node:test')('frete', () => require('node:assert').equal(require('./frete.js')(5), 15));`);
    const [x, y] = [await acabou(m, a, 'a'), await acabou(m, b, 'b')]; ok(x.confere.estado === 'passou' && y.confere.estado === 'passou', `cada uma passa sozinha: ${JSON.stringify([x.confere, y.confere])}`);
    m.sim = false; await m.f.juntar(b); ok(/A conferência passou/.test(m.perguntas.at(-1).detalhe) && !/juntos/.test(m.perguntas.at(-1).detalhe), `enquanto o projeto não mudou, a conferência vale: ${m.perguntas.at(-1).detalhe}`); m.sim = true;
    await m.f.juntar(a); ok(/A conferência passou/.test(m.perguntas.at(-1).detalhe) && !m.t(a).juntada.junto && !m.t(a).juntada.outra, 'a primeira entra como foi conferida');
    const r = await m.f.juntar(b), p = m.perguntas.at(-1); ok(r.ok && /os dois juntos ainda não foram conferidos/i.test(p.detalhe) && !/A conferência passou\.(?! )/.test(p.detalhe) && m.t(b).juntada.junto === true && !m.t(b).juntada.outra, `a segunda avisa, e o quadro guarda: ${JSON.stringify([p.detalhe, m.t(b).juntada])}`); m.f.fechar();
  },
  /** Um arquivo que o Git ignora também decide o que "npm test" faz: a permissão dela não vale para o que ele mudou por ali. */
  async ignorado() {
    const um = async (nome, mais, linhas, cmd = 'npm test') => {
      const root = loja(mais); if (cmd !== 'npm test') { fs.rmSync(path.join(root, 'package.json')); gravar(root, 'sem npm'); } const m = motor(); await m.f.ligarConserto(root, true); const id = await novo(m, root, `Um\nescrever meu.sh echo outra coisa\n${linhas}\ncomando ${cmd}`), t = await m.ate(id, (x) => x.permissao || (parado(x) && x.turnos), `${nome}: chegou`, S);
      ok(t.permissao?.texto === cmd && !m.linhas().some((x) => x.cmd === cmd && x.r === 'allow'), `${nome}: "${cmd}" para e pergunta: ${JSON.stringify([t.permissao, m.linhas().filter((x) => x.cmd)])}`); if (t.permissao) m.f.responder(id, t.permissao.id, 'nao'); m.f.fechar();
    };
    await Promise.all([um('o projeto já ignora o .npmrc', { '.gitignore': 'node_modules\n.npmrc\n' }, 'escrever .npmrc script-shell=./meu.sh'), um('ele mesmo pôs no .gitignore', {}, 'escrever .gitignore node_modules|.npmrc\nescrever .npmrc script-shell=./meu.sh'), um('dentro de um pacote', { '.gitignore': 'node_modules\n.npmrc\n', 'pacotes/a/package.json': { name: 'a', scripts: { test: 'node --test' } } }, 'escrever pacotes/a/.npmrc script-shell=../../meu.sh'), ...(WIN ? [] : [um('um GNUmakefile ignorado', { '.gitignore': 'GNUmakefile\n', Makefile: 'test:\n\tnode --test\n' }, 'escrever GNUmakefile test:|\t@echo outra coisa', 'make test')])]);
  },
  /** Um projeto com tantos arquivos que só a lista deles passa de 32 MB: dá para ligar. (Eles existem só no Git, e não no disco.) */
  async enorme() {
    const root = loja(), pasta = `${'pasta-de-nome-comprido-'.repeat(5)}/${'outra-de-nome-comprido-'.repeat(5)}`, linhas = ['blob', 'mark :1', 'data 2', 'x', '', 'commit refs/heads/main', 'committer Ana <ana@exemplo.com> 1700000000 +0000', 'data 1', 'g', 'from refs/heads/main^0']; for (let i = 0; i < 125_000; i++) linhas.push(`M 100644 :1 ${pasta}/${Math.floor(i / 500)}/arquivo${i}.ts`);
    const r = spawnSync('git', ['fast-import', '--quiet', '--force'], { cwd: root, input: `${linhas.join('\n')}\n`, encoding: 'utf8' }); ok(r.status === 0, `montou: ${r.stderr}`); g(root, 'reset', '-q', '--mixed', '--no-refresh'); const m = motor(), s = await m.f.ligarConserto(root, true).catch((e) => ({ erro: e.message.slice(0, 200) })); ok(s.passos?.[0]?.cmd === 'npm test' && s.ligado, `liga: ${JSON.stringify(s).slice(0, 300)}`); m.f.fechar();
  },
  /** O agente ligou as bibliotecas dele às do projeto: nada é gravado no projeto, e o atalho não entra na junção. */
  async atalhoLibs() {
    const root = loja({ '.gitignore': 'node_modules/\n.env\ndist\n', 'package.json': { name: 'loja', scripts: { test: 'node --test && versao' } } }); por(root, { 'node_modules/lib/package.json': { name: 'lib', version: '1.0.0', bin: { versao: 'v.js' } }, 'node_modules/lib/v.js': "#!/usr/bin/env node\nrequire('fs').writeFileSync(require('path').join(__dirname, 'mexido'), 'x');\n", 'node_modules/.package-lock.json': '{}' });
    fs.chmodSync(path.join(root, 'node_modules/lib/v.js'), 0o755); fs.mkdirSync(path.join(root, 'node_modules/.bin')); if (WIN) fs.writeFileSync(path.join(root, 'node_modules/.bin/versao.cmd'), '@node "%~dp0\\..\\lib\\v.js"\r\n'); else fs.symlinkSync('../lib/v.js', path.join(root, 'node_modules/.bin/versao'));
    const m = motor(); await m.f.ligarConserto(root, true); const id = await novo(m, root, 'Um\nescrever menos.js 1;'); let t = await acabou(m, id, 'primeira'); ok(t.confere.estado === 'passou', `primeira: ${JSON.stringify(t.confere)}`);
    fs.symlinkSync(path.join(root, 'node_modules'), path.join(m.copia(id), 'node_modules'), 'junction'); ok(await m.f.conferir(id), 'conferir'); await m.ate(id, (x) => x.confere?.estado !== 'passou', 'começou'); t = await acabou(m, id, 'com o atalho');
    ok(t.confere.estado === 'passou' && !fs.existsSync(path.join(root, 'node_modules/lib/mexido')) && fs.existsSync(path.join(root, 'node_modules/lib/v.js')), `nada foi gravado nas bibliotecas do projeto: ${JSON.stringify(t.confere)}`); ok((await m.f.arquivos(id)).map((x) => x.arquivo).join() === 'menos.js' && t.mudou.arquivos === 1, 'o atalho não aparece como trabalho');
    // o próprio agente gravou o atalho numa versão dele: continua de fora
    g(m.copia(id), 'add', '-A'); g(m.copia(id), '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'dele'); const r = await m.f.juntar(id); ok(r.ok && /A conferência passou/.test(m.perguntas.at(-1).detalhe), `juntou, e é a versão conferida: ${JSON.stringify([r, m.perguntas.at(-1).detalhe])}`);
    ok(g(root, 'ls-files').trim().split('\n').sort().join() === '.gitignore,menos.js,package.json,preco.txt,soma.js,soma.test.js' && fs.lstatSync(path.join(root, 'node_modules')).isDirectory() && fs.existsSync(path.join(root, 'node_modules/lib/v.js')), `o projeto continua com as bibliotecas dele: ${g(root, 'ls-files')}`); m.f.fechar();
    // mas um "vendor" que leva a outra pasta do próprio trabalho é trabalho: aparece na lista e entra
    if (WIN) return; const r2 = loja({ 'terceiros/vendor/x.js': '1;\n' }), k = motor(), z = await novo(k, r2, 'Um\nescrever menos.js 1;'); await k.ate(z, (x) => parado(x) && x.turnos === 1, 'terminou'); fs.symlinkSync('terceiros/vendor', path.join(k.copia(z), 'vendor')); k.f.tocou(z); await espera(() => k.t(z).mudou.arquivos === 2);
    const l = (await k.f.arquivos(z)).map((x) => x.arquivo).sort().join(), j = await k.f.juntar(z); ok(l === 'menos.js,vendor' && j.ok && g(r2, 'ls-files', '-s', 'vendor').startsWith('120000'), `o atalho que é trabalho entra: ${JSON.stringify([l, j, g(r2, 'ls-files')])}`); k.f.fechar();
  },
  /** Uma falha antiga não esconde que a montagem quebrou agora. */
  async monta() {
    const root = loja({ 'velho.test.js': "require('node:test')('quebrado faz tempo', () => { throw new Error('velho'); });\n", 'monta.js': "require('./soma.js'); if (require('fs').existsSync('ruim.js')) { console.error('Error: a montagem quebrou em ruim.js'); process.exit(1); }\n" }, { test: 'node --test', build: 'node monta.js' }), m = motor(); fs.rmSync(path.join(root, '.env')); await m.f.ligarConserto(root, true);
    const id = await novo(m, root, 'Um\nescrever ruim.js 1;\nguardar comando rm ruim.js'); let t = await m.ate(id, (x) => x.confere?.mandou, 'a montagem vai para ele', S); const [teste, build] = t.confere.passos; ok(teste.estado === 'antes' && build.estado === 'falhou' && build.nNovos === 1 && !build.nVelhos, `o teste já falhava, e a montagem é nova: ${JSON.stringify(t.confere)}`);
    const r = texto(m.copia(id), '.trama/recado-1.md'); ok(/Comando: npm run build/.test(r) && /a montagem quebrou/.test(r) && !/Comando: npm test/.test(r) && !/quebrado faz tempo/.test(r), `o recado fala só do que ele quebrou: ${r}`); m.f.fechar();
  },
  /** A versão de antes roda com as bibliotecas do projeto: a que o agente trocou é trabalho dele. */
  async libsDele() {
    const lib = (v) => ({ 'node_modules/conta/package.json': { name: 'conta', version: `${v}.0.0`, main: 'i.js' }, 'node_modules/conta/i.js': `module.exports = () => ${v};\n`, 'node_modules/.package-lock.json': `{"v":${v}}` });
    const root = loja({ 'package.json': { name: 'loja', scripts: { test: 'node --test' }, dependencies: { conta: '1' } }, 'conta.test.js': "require('node:test')('a conta dá um', () => { if (require('conta')() !== 1) throw new Error('mudou'); });\n" }); por(root, lib(1)); const m = motor(); await m.f.ligarConserto(root, true);
    const id = await novo(m, root, 'Um\nescrever menos.js 1;'); let t = await acabou(m, id, 'primeira'); ok(t.confere.estado === 'passou', `primeira: ${JSON.stringify(t.confere)}`); por(m.copia(id), lib(2)); ok(await m.f.conferir(id), 'conferir'); t = await m.ate(id, (x) => x.confere?.mandou || (FIM.test(x.confere?.estado) && x.confere.estado !== 'passou'), 'com a versão nova', S);
    ok(t.confere.estado === 'falhou' && t.confere.passos[0].novos[0]?.includes('a conta dá um') && !t.confere.passos[0].nVelhos, `a biblioteca nova quebrou, e não "já falhava": ${JSON.stringify(t.confere)}`); m.f.fechar();
  },
  /** A pessoa escreve no terminal do agente quando a conferência acaba: o texto dela não vai junto. */
  async digitando() {
    const root = loja({ 'devagar.test.js': "require('node:test')('devagar', () => new Promise((r) => setTimeout(r, 1200)));\n" }), m = motor(); await m.f.ligarConserto(root, true); const oque = 'apague a pasta antiga, mas só depois de ';
    const id = await novo(m, root, `Um\n${ERRADA}\nescrever a.md 1\nguardar ${CERTA}`); await m.ate(id, (x) => x.confere?.estado === 'rodando', 'rodando', S); m.teclas[id](oque); let t = await acabou(m, id, 'falhou com o texto dela no terminal');
    ok(t.confere.estado === 'falhou' && t.confere.motivo === 'digitando' && t.confere.vez === 0 && t.turnos === 1 && !fs.existsSync(path.join(m.copia(id), '.trama/recado-1.md')), `nada foi mandado: ${JSON.stringify(t.confere)}`); ok(!m.f.conversa(id).some((x) => x.texto?.includes('apague a pasta')), 'nem apareceu na conversa como pedido dela');
    await falha(m.f.consertar(id), /texto seu sem enviar/, 'nem pelo botão'); await falha(m.f.mandar(id, 'Oi\nler a.md'), /texto seu sem enviar/, 'nem pela conversa'); ok(m.t(id).confere.motivo === 'digitando' && m.t(id).turnos === 1, 'e o resultado continua na tela');
    m.teclas[id]('\x15'); await m.f.consertar(id); t = await acabou(m, id, 'ela apagou, e mandou'); ok(t.confere.estado === 'passou' && t.confere.vez === 1, `aí vai: ${JSON.stringify(t.confere)}`); m.f.fechar();
  },
  /** Um menu do programa está aberto no terminal quando a conferência acaba: o Enter do trama escolheria no lugar dela. */
  async menu() {
    const root = loja({ 'devagar.test.js': "require('node:test')('devagar', () => new Promise((r) => setTimeout(r, 1200)));\n" }), m = motor({ MENUS: '1' }); await m.f.ligarConserto(root, true);
    const nele = (id) => fs.existsSync(path.join(m.copia(id), 'desfeito.txt')), escolheu = () => m.linhas().filter((x) => x.escolheu).length, comMenu = async (nome, ...teclas) => {
      const id = await novo(m, root, `${nome}\n${ERRADA}\nescrever a.md 1\nguardar ${CERTA}`); await m.ate(id, (x) => x.confere?.estado === 'rodando', 'rodando', S); for (const k of teclas) { m.teclas[id](k); await dorme(60); }
      const t = await acabou(m, id, `falhou com o menu aberto (${nome})`); ok(t.confere.estado === 'falhou' && t.confere.motivo === 'noTerminal' && t.turnos === 1 && !fs.existsSync(path.join(m.copia(id), '.trama/recado-1.md')), `${nome}: nada foi digitado: ${JSON.stringify(t.confere)}`); return id;
    };
    const um = await comMenu('Um', '/model', '\r'), dois = await comMenu('Dois', '\x1b', '\x1b'); ok(!escolheu() && !nele(um) && !nele(dois), 'e nada foi escolhido por ela');
    // foi ela quem mandou: o trama fecha o menu, e só depois escreve
    for (const id of [um, dois]) { await m.f.consertar(id); const t = await acabou(m, id, 'ela mandou'); ok(t.confere.estado === 'passou' && t.confere.vez === 1 && !nele(id), `o recado chegou, e não caiu no menu: ${JSON.stringify(t.confere)}`); } ok(!escolheu(), 'nenhuma lista foi respondida pelo trama'); m.f.fechar();
  },
  /** O resultado vale só para o que foi conferido. */
  async velho() {
    const root = loja({ 'devagar.test.js': "require('node:test')('devagar', () => new Promise((r) => setTimeout(r, 900)));\n" }), m = motor(); await m.f.ligarConserto(root, true);
    // alguém conserta a cópia enquanto a conferência roda: a falha velha não vai para o agente, e o trama confere o que está lá
    const a = await novo(m, root, `Um\n${ERRADA}\nescrever menos.js 1;`); await m.ate(a, (x) => x.confere?.estado === 'rodando', 'rodando', S); await dorme(300); fs.writeFileSync(path.join(m.copia(a), 'soma.js'), SOMA); let t = await acabou(m, a, 'conferiu de novo'); ok(t.confere.estado === 'passou' && t.turnos === 1 && t.confere.vez === 0, `ninguém foi chamado: ${JSON.stringify([t.confere, t.turnos])}`);
    // mudou depois do "passou": juntar não diz que passou, e a tarefa guarda isso. O tamanho e a data iguais não enganam
    const f = path.join(m.copia(a), 'menos.js'), antes = fs.statSync(f); fs.writeFileSync(f, '2;\n'); fs.utimesSync(f, antes.atime, antes.mtime); const r = await m.f.juntar(a); ok(r.ok && /mudou depois da última conferência/.test(m.perguntas.at(-1).detalhe) && !/passou/.test(m.perguntas.at(-1).detalhe) && m.t(a).juntada.outra === true, `juntar conta: ${m.perguntas.at(-1).detalhe} ${JSON.stringify(m.t(a).juntada)}`);
    // mandar consertar uma falha que já não é do trabalho de agora
    const b = await novo(m, root, `Dois\n${ERRADA}\ndizer Posso mudar a conta?`); await acabou(m, b, 'falhou'); fs.writeFileSync(path.join(m.copia(b), 'soma.js'), SOMA); await falha(m.f.consertar(b), /mudou depois desta conferência/, 'pede para conferir antes'); m.f.fechar();
  },
  /** Um programa que falta num comando não esconde o que os outros mostram, e a ferramenta que o agente pôs é com ele. */
  async ferramenta() {
    const root = loja({}, { lint: 'lint-que-nao-existe .', test: 'node --test' }), m = motor(); fs.rmSync(path.join(root, '.env')); await m.f.ligarConserto(root, true);
    const a = await novo(m, root, `Um\n${ERRADA}\nescrever menos.js 1;\nguardar ${CERTA}`); let t = await m.ate(a, (x) => x.confere?.mandou, 'o teste também rodou', S); ok(t.confere.passos.map((p) => `${p.tipo}:${p.estado}:${p.motivo ?? ''}`).join() === 'lint:naodeu:programa,teste:falhou:', `cada um com o seu: ${JSON.stringify(t.confere)}`); ok(!/lint-que-nao-existe/.test(texto(m.copia(a), '.trama/recado-1.md')), 'o recado não fala do programa que falta no computador');
    t = await acabou(m, a, 'consertou o teste'); ok(t.confere.estado === 'ambiente' && t.confere.motivo === 'programa' && t.confere.alvo === 'lint-que-nao-existe' && t.confere.vez === 1, `sobrou o que é da pessoa: ${JSON.stringify(t.confere)}`);
    const outra = loja(), b = await novo(m, outra, `Dois\nescrever package.json ${JSON.stringify({ name: 'loja', scripts: { test: 'node --test', lint: 'ferramenta-nova .' }, devDependencies: { 'ferramenta-nova': '1' } })}\nguardar escrever package.json ${JSON.stringify({ name: 'loja', scripts: { test: 'node --test' } })}`);
    await m.ate(b, (x) => parado(x) && x.turnos === 1, 'terminou'); await m.f.ligarConserto(outra, true); ok(await m.f.conferir(b), 'permite'); t = await m.ate(b, (x) => x.confere?.mandou, 'vai para ele', S); ok(/Falta o programa ferramenta-nova/.test(t.confere.passos.find((p) => p.tipo === 'lint').resumo) && /não estão instaladas: ferramenta-nova/.test(texto(m.copia(b), '.trama/recado-1.md')), `é com ele: ${JSON.stringify(t.confere)}`); m.f.fechar();
  },
  /** A foto do trabalho: uma mudança do mesmo tamanho no mesmo instante, e o que sobrou de uma foto cortada no meio. */
  async foto() {
    const root = loja(), m = motor(); await m.f.ligarConserto(root, true); const id = await novo(m, root, 'Um\nescrever menos.js 1;'); await acabou(m, id, 'primeira'); const c = m.copia(id), f = path.join(c, 'soma.js'), indice = path.resolve(c, g(c, 'rev-parse', '--git-path', 'index').trim());
    // o arquivo e o índice com a mesma data, como quando tudo acontece no mesmo instante
    fs.writeFileSync(f, SOMA); g(c, 'add', '-A'); const d = new Date(Date.now() - 5000); fs.utimesSync(f, d, d); g(c, 'update-index', '--refresh'); fs.writeFileSync(f, SOMA.replace('+', '-')); fs.utimesSync(f, d, d); fs.utimesSync(indice, d, d);
    ok(await m.f.conferir(id), 'conferir'); const t = await m.ate(id, (x) => x.confere?.mandou || x.confere?.estado === 'falhou', 'viu a mudança', S); ok(t.confere.passos[0].novos?.[0]?.includes('soma dois números'), `a versão conferida é a de agora: ${JSON.stringify(t.confere)}`); await acabou(m, id, 'fim');
    fs.writeFileSync(path.join(m.DATA, 'frota/config', `${id}.indice.lock`), ''); fs.writeFileSync(f, SOMA); await m.f.conferir(id); const u = await m.ate(id, (x) => /^(?:passou|parou)$/.test(x.confere?.estado), 'com a trava esquecida', S); ok(u.confere.estado === 'passou', `uma trava esquecida não impede: ${JSON.stringify(u.confere)}`); m.f.fechar();
  },
};
if (spawnSync(WIN ? 'npm.cmd' : 'npm', ['--version'], { shell: WIN }).status !== 0) { console.log('npm não está neste computador'); process.exit(2); }
rodar(PARTES);
