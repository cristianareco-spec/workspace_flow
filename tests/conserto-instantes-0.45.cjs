// Os instantes do conserto automático (0.45): a mesma lógica de electron/conserto.cjs, com uma Frota e uma sala de mentira em que o
// teste segura cada passo na mão. O caminho com Git, npm e agente de verdade fica em conserto-motor-0.45.cjs.
// Uso: node tests/conserto-instantes-0.45.cjs [caso]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const { criarConserto, aoAbrir } = require('../electron/conserto.cjs'), { Cancelada, segue } = require('../electron/conserto-sala.cjs');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-instantes-')), dorme = (ms) => new Promise((r) => setTimeout(r, ms)), sha = (s) => crypto.createHash('sha1').update(s).digest('hex');
const erros = []; let n = 0, seq = 0; const ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)?.slice(0, 500)}, era ${JSON.stringify(b)?.slice(0, 500)}`);
const ate = async (fn, oque, ms = 5000) => { const fim = Date.now() + ms; while (Date.now() < fim) { const r = await fn(); if (r) return r; await dorme(10); } ok(false, `tempo esgotado: ${oque}`); return null; };
/** O que o Node mostra quando estes testes falham. */
const caiu = (...nomes) => `\n✖ failing tests:\n\n${nomes.map((x) => `test at a.test.js:1:1\n✖ ${x} (1.2ms)\n  Error: ops ${x}\n`).join('\n')}`;
const PACOTE = JSON.stringify({ name: 'loja', scripts: { test: 'node --test', build: 'node monta.js' } }), SO_TESTE = JSON.stringify({ name: 'loja', scripts: { test: 'node --test' } }), SEM = JSON.stringify({ name: 'loja', scripts: { build: 'node monta.js' } });

function montar({ folga = 1e7, pacote = SO_TESTE } = {}) {
  const DATA = path.join(T, `dados ${++seq}`); fs.mkdirSync(DATA);
  const m = { tarefas: new Map(), arvores: { base: { 'package.json': pacote } }, fotos: {}, rodadas: [], vistas: 0, falas: [], mandados: [], licencas: [], sim: true, esperando: new Set(), fechadas: new Set(), salas: new Map(), apagadas: [], gravou: [], diff: ['', ''] };
  const F = {
    git: async (_b, a, o = {}) => {
      if (a[0] === 'diff') return { out: a.includes('--name-status') ? m.diff[0] : m.diff[1] };
      if (a[0] === 'cat-file') { const marca = /--batch=(\w+)%/.exec(a[1])[1], todos = Object.values(m.arvores).flatMap((x) => Object.values(x)); return { out: o.entrada.trim().split('\n').map((h) => `${marca}${h}\n${todos.find((s) => sha(s) === h)}\n`).join('') }; }
      if (a.includes('-r')) return { out: Object.entries(m.arvores[a.at(-1)] ?? m.arvores.base).map(([f, s]) => `100644 blob ${sha(s)}\t${f}\0`).join('') };
      const i = a.indexOf('--'); return { out: Object.keys(m.arvores[a[i - 1]]).filter((f) => a.slice(i + 1).includes(f)).join('\0') };
    },
    real: (p) => p, mesma: (a, b) => a === b, mudouEm: () => 'package.json', mandamDe: () => [['package.json', pacote]], raizDe: (t) => t.raiz, conferirQuieto: () => {},
    lugar: async (raiz) => ({ raiz, nome: path.basename(raiz), topo: raiz, prefixo: '', commit: 'base' }), foto: async (id) => ({ commit: 'foto', base: 'base', mudou: 1, arvore: 't1', retrato: m.fotos[id]?.arvore ?? 't1', ...m.fotos[id] }),
    ler: (id) => m.tarefas.get(id), todas: () => [...m.tarefas.values()], pegar: (id) => { if (!m.tarefas.has(id)) throw new Error('Esta tarefa não existe mais.'); return m.tarefas.get(id); }, por: (id, t) => { m.tarefas.set(id, t); m.gravou.push([id, t.confere?.estado ?? '-']); },
    falar: (id, f) => m.falas.push(`${id}:${f.oque}`), aberta: (id) => !m.fechadas.has(id), esperando: (t) => m.esperando.has(t.id), mandar: async (id, texto, linha, sozinho) => { m.mandados.push({ id, texto, linha, sozinho }); if (m.saindo) await m.saindo; if (m.naoManda) throw new Error(m.naoManda); },
  };
  const salas = {
    todas: () => [...m.salas.keys()], gravar: () => {}, apagar: async (r) => { m.apagadas.push(r); m.salas.delete(r); },
    abrir: async (root) => { if (!m.salas.has(root)) m.salas.set(root, { root, dir: path.join(T, 'sala'), ficha: { bases: [], libs: {} } }); return m.salas.get(root); },
    encher: async (s, arvore, _c, x) => { segue(x); s.tem = arvore; }, emprestar: async (_s, _o, x, andou) => { if (m.copiando) { m.andou = andou; await m.copiando; } segue(x); return { falta: false, digital: 'libs' }; },
    rodar: (s, cmd, { x, teste }) => new Promise((res, rej) => { const r = { root: s.root, tem: s.tem, cmd, teste, fim: (saida = '', mais) => res({ saida, codigo: saida ? 1 : 0, ms: 5, demorou: false, ...mais }) }; x.parar = (ja) => { r.parou = ja ?? 'sim'; if (!m.surda) rej(new Cancelada('cancelada')); }; m.rodadas.push(r); }),
  };
  m.c = criarConserto({ DATA, F, salas, folga, licenciar: async (p) => { m.licencas.push(p); return m.sim; } });
  m.nova = (id, projeto = 'A', mais = {}) => { m.tarefas.set(id, { id, root: `/${projeto}`, raiz: `/${projeto}`, projeto, copia: `/copia/${id}`, atividade: 'parado', resposta: 'Terminei.', retrato: 't1', ...mais }); return id; };
  m.t = (id) => m.tarefas.get(id); m.e = (id) => m.t(id).confere?.estado ?? '-'; m.mexe = (id, x) => m.tarefas.set(id, { ...m.t(id), ...x });
  /** O agente terminou a vez, com este trabalho na cópia. */
  m.parou = (id, arvore = 't1') => { m.fotos[id] = { ...m.fotos[id], arvore }; m.mexe(id, { atividade: 'parado', retrato: arvore }); m.c.sinal(id, 'Stop'); };
  /** A próxima vez que um comando roda. */
  m.roda = (oque = 'o comando roda') => ate(() => m.rodadas[m.vistas] && m.rodadas[m.vistas++], oque); m.fim = (id, re) => ate(() => re.test(m.e(id)) && !m.t(id).confere.mandou && m.t(id), `${id} ${re}: ${JSON.stringify(m.t(id).confere)}`);
  m.liga = (...p) => Promise.all((p.length ? p : ['A']).map((x) => m.c.ligar(`/${x}`, true))); return m;
}
const recusa = async (p, re, m) => { try { await p; ok(false, `devia recusar: ${m}`); } catch (e) { ok(re.test(e.message), `${m}: ${e.message}`); } };

const CASOS = {
  /** Duas salas de uma vez, e uma conferência por projeto. */
  async fila() {
    const m = montar(); await m.liga('A', 'B', 'C'); m.nova('a1'); m.nova('a2'); m.nova('b1', 'B'); m.nova('c1', 'C'); for (const x of ['a1', 'a2', 'b1', 'c1']) m.parou(x); igual(['a1', 'a2', 'b1', 'c1'].map(m.e), ['fila', 'fila', 'fila', 'fila'], 'todas na fila na hora');
    const a = await m.roda(), b = await m.roda(); await dorme(200); igual([m.rodadas.map((x) => x.root), m.e('a2'), m.e('c1')], [['/A', '/B'], 'fila', 'fila'], 'duas de uma vez, de projetos diferentes'); igual([m.c.emAndamento('a2'), m.c.emAndamento('zz')], [true, false], 'a que espera na fila também segura o fechamento do app');
    b.fim(); const c = await m.roda(); igual(c.root, '/C', 'a segunda do mesmo projeto espera a sala, e a de outro projeto passa na frente'); a.fim(); const d = await m.roda(); igual(d.root, '/A', 'aí é a vez dela'); c.fim(); d.fim(); for (const x of ['a1', 'a2', 'b1', 'c1']) await m.fim(x, /^passou$/); igual(m.rodadas.length, 4, 'uma vez cada');
  },
  /** O app fechou no meio. */
  aberto() {
    for (const e of ['fila', 'preparando', 'rodando']) igual(aoAbrir({ id: 1, confere: { estado: e, vez: 1, passos: [] } }).confere, { estado: 'parou', vez: 1, passos: [], motivo: 'fechou' }, `${e}: parou`);
    igual(aoAbrir({ id: 1, confere: { estado: 'falhou', vez: 2, mandou: true, passos: [1] } }).confere, { estado: 'falhou', vez: 2, passos: [1], motivo: 'fechado' }, 'quem estava consertando também parou: a pessoa manda de novo'); for (const t of [{ id: 1 }, { id: 1, confere: { estado: 'passou' } }, { id: 1, confere: { estado: 'falhou', motivo: 'pergunta' } }]) igual(aoAbrir(t), t, 'o resto fica como estava');
  },
  /** Com um pedido aberto, um ajudante trabalhando ou um recado saindo, quem fala antes é a pessoa. */
  async pedido() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(); await m.fim('a', /^passou$/); m.esperando.add('a'); m.parou('a', 't2'); igual(m.e('a'), 'fila', 'terminou a vez'); await ate(() => m.e('a') === 'passou', 'com um pedido aberto, não confere, e o resultado de antes volta'); igual([m.rodadas.length, m.c.emAndamento('a')], [1, false], 'nada rodou');
    m.esperando.clear(); m.parou('a', 't3'); const r = await m.roda(); m.esperando.add('a'); r.fim(caiu('soma')); (await m.roda()).fim(); const t = await m.fim('a', /^falhou$/); igual([t.confere.motivo, m.mandados.length], ['falhou', 0], 'falhou com o pedido aberto: espera a pessoa');
    // interrompido pela pessoa: não é fim de vez
    m.esperando.clear(); m.mexe('a', { interrompida: true }); m.c.sinal('a', 'Stop'); await dorme(1000); igual([m.e('a'), m.vistas, m.rodadas.length], ['falhou', 3, 3], 'interrompido não confere'); m.mexe('a', { interrompida: false }); m.parou('a', 't4'); m.mexe('a', { interrompida: true }); await dorme(1000); igual([m.e('a'), m.rodadas.length], ['falhou', 3], 'nem se a pessoa interromper logo depois do fim da vez');
  },
  /** A pessoa falou: a conta das voltas começa de novo, e o que estava rodando para. */
  async conta() {
    const m = montar(); await m.liga(); m.nova('a'); const volta = async (arv, ...nomes) => { m.parou('a', arv); (await m.roda()).fim(caiu(...nomes)); if (m.salas.get('/A').ficha.bases.length === 0) (await m.roda('a versão de antes')).fim(); await ate(() => m.t('a').confere?.mandou, 'vai para o agente'); return m.t('a').confere.vez; };
    igual([await volta('t1', 'um'), await volta('t2', 'dois')], [1, 2], 'as voltas contam'); ok(/volta 2 de 3/.test(m.mandados[1].texto) && m.mandados[1].sozinho === true && m.mandados[1].linha.oque === 'conserta', 'o recado diz a volta');
    m.c.pessoa('a'); igual([m.t('a').confere.mandou, m.t('a').confere.vez], [undefined, 2], 'a pessoa falou: a falha não está mais com o agente'); igual(await volta('t3', 'tres'), 1, 'e a conta começa do um'); ok(/volta 1 de 3/.test(m.mandados[2].texto), 'também no recado');
    igual([await volta('t4', 'quatro'), await volta('t5', 'cinco')], [2, 3], 'depois segue até três'); m.parou('a', 't6'); (await m.roda()).fim(caiu('seis')); igual((await m.fim('a', /^desistiu$/)).confere.motivo, 'limite', 'e para'); igual(m.mandados.length, 5, 'a quarta não vai');
    // no meio de uma conferência
    m.parou('a', 't7'); const r = await m.roda(); m.c.pessoa('a'); igual([r.parou, m.e('a')], ['sim', '-'], 'o que estava rodando para, e o resultado de um trabalho que já mudou não volta');
  },
  /** O que a pergunta de juntar diz de cada resultado. */
  juntar() {
    const { c } = montar(), P = [{ cmd: 'npm test', resumo: '1 teste falhou', nNovos: 1 }], diz = (confere, mais) => { const r = c.aoJuntar({ retrato: 'a', confere: confere && { retrato: 'a', passos: P, ...confere }, ...mais }); return `${r.ruim ? '!' : ''}${r.texto}`; };
    igual(diz(null), '', 'nunca conferiu'); for (const e of ['fila', 'preparando', 'rodando']) igual(diz({ estado: e }), 'A conferência ainda está rodando.', e); for (const e of ['parou', 'ambiente', 'demorou', 'licenca', 'nada']) igual(diz({ estado: e }), 'Este trabalho não foi conferido.', e);
    igual(diz({ estado: 'passou' }), 'A conferência passou: npm test.', 'passou'); igual(diz({ estado: 'passou' }, { retrato: 'b' }), 'O trabalho mudou depois da última conferência.', 'passou, e depois mudou'); igual(diz({ estado: 'falhou' }, { retrato: 'b' }), 'O trabalho mudou depois da última conferência.', 'falhou, e depois mudou');
    igual(diz({ estado: 'antes' }), 'Conferência: este trabalho não quebrou nada. O que falha em npm test já falhava antes.', 'já falhava'); for (const e of ['falhou', 'desistiu']) igual(diz({ estado: e }), '!Atenção: a conferência falhou por causa deste trabalho. npm test: 1 teste falhou.', e);
    igual(diz({ estado: 'passou', atalhos: [{ arquivo: 'a.test.js' }, { arquivo: 'a.test.js' }, { arquivo: 'b.test.js' }] }), '!Atenção: a conferência passou, mas para isso o agente mexeu em a.test.js, b.test.js. Confira se o teste ainda testa o certo.', 'passou mexendo no teste');
  },
  /** A sala fica enquanto o projeto tem trabalho aberto, e sai depois. */
  async limpeza() {
    const m = montar({ folga: 30 }); await m.liga(); m.nova('a'); m.nova('b'); m.parou('a'); (await m.roda()).fim(); await m.fim('a', /^passou$/); const sai = async (id) => { m.tarefas.delete(id); m.c.saiu(id); await dorme(150); };
    await sai('a'); igual(m.apagadas, [], 'sobrou trabalho aberto no projeto: a sala fica'); await sai('b'); igual(m.apagadas, ['/A'], 'saiu a última: a sala é apagada');
    // conferida por um clique, com o automático desligado: vale o mesmo
    const k = montar({ folga: 30 }); k.nova('a'); ok(await k.c.conferir('a'), 'aceitou'); (await k.roda()).fim(); await k.fim('a', /^passou$/); k.nova('z', 'Z'); k.tarefas.delete('z'); k.c.saiu('z'); await dorme(150); igual(k.apagadas, [], 'a sala de quem confere na mão também fica'); k.mexe('a', { juntada: true }); k.c.saiu('a'); await dorme(150); igual(k.apagadas, ['/A'], 'até o trabalho entrar no projeto');
    // desligou no meio: a sala só sai depois que o comando fechou
    const d = montar({ folga: 30 }); await d.liga(); d.nova('a'); d.parou('a'); const r = await d.roda(); d.surda = true; await d.c.ligar('/A', false); await dorme(100); igual([r.parou, d.apagadas], ['sim', []], 'ainda fechando: a sala espera'); r.fim(); await dorme(50); d.c.saiu(''); await dorme(150); igual(d.apagadas, ['/A'], 'fechou: aí sai');
  },
  /** O que chega depois de cancelado não escreve mais nada na tarefa. */
  async tarde() {
    const m = montar(); await m.liga(); m.nova('a'); let solta; m.copiando = new Promise((r) => { solta = r; }); m.parou('a'); await ate(() => m.andou, 'copiando as bibliotecas'); m.andou(400); igual(m.t('a').confere.copiados, 400, 'a tela conta os arquivos'); m.c.pessoa('a'); igual(m.e('a'), '-', 'a pessoa falou'); await dorme(520); m.andou(900); igual(m.e('a'), '-', 'a cópia que ainda andava não escreve mais'); solta(); await dorme(60); igual([m.e('a'), m.rodadas.length], ['-', 0], 'e nada roda');
    m.copiando = null; m.surda = true; m.parou('a', 't2'); const r = await m.roda(); m.c.pessoa('a'); r.fim(caiu('soma')); await dorme(60); igual([m.e('a'), m.mandados.length, m.falas.length], ['-', 0, 0], 'o resultado de um comando cancelado não vale');
    // a tarefa entrou no projeto, ou foi descartada, no meio
    m.surda = false; m.parou('a', 't3'); const s = await m.roda(); m.tarefas.delete('a'); s.fim(); await dorme(60); igual(m.tarefas.has('a'), false, 'descartada: não volta'); m.nova('b'); m.parou('b'); const j = await m.roda(); m.mexe('b', { juntada: true }); const antes = m.t('b').confere.estado; j.fim(caiu('x')); await dorme(100); igual([m.t('b').confere.estado, m.mandados.length], [antes, 0], 'juntada: nada mais acontece com ela');
  },
  /** A conversa não repete a mesma coisa. */
  async repetida() {
    const m = montar(); await m.liga(); m.nova('a'); const confere = async (arv, saida) => { m.fotos.a = { arvore: arv }; await m.c.conferir('a'); (await m.roda()).fim(saida); await m.fim('a', /^(?:passou|falhou)$/); };
    await confere('t1'); await confere('t1'); igual(m.falas, ['a:conferiu'], 'o mesmo trabalho com o mesmo resultado: uma vez só'); await confere('t2'); igual(m.falas, ['a:conferiu', 'a:conferiu'], 'outro trabalho: conta de novo');
    // terminou outra vez sem mudar nada: vale o resultado que já tinha
    const em = m.t('a').confere.em; m.parou('a', 't2'); await ate(() => m.e('a') === 'passou', 'o resultado volta'); igual([m.t('a').confere.em === em, m.rodadas.length], [true, 3], 'e não roda de novo');
  },
  /** Desligar para o que roda sozinho, e não o que a pessoa pediu. */
  async desliga() {
    const m = montar(); await m.liga(); m.nova('a'); m.nova('b', 'B'); m.parou('a'); const r = await m.roda(); m.sim = true; await m.c.conferir('b'); const b = await m.roda(); const s = await m.c.ligar('/A', false); igual([r.parou, m.e('a'), s.ligado, s.aceito], ['sim', '-', false, true], 'desligou no meio: para'); await m.c.ligar('/B', false); igual([b.parou, m.e('b')], [undefined, 'rodando'], 'a que a pessoa pediu continua'); b.fim(); await m.fim('b', /^passou$/);
    m.parou('a', 't2'); await dorme(1000); igual([m.e('a'), m.rodadas.length], ['-', 2], 'desligado, terminar não confere mais'); igual([m.c.nota('/A'), m.c.deixa(m.t('a'), 'npm test')], ['', true], 'o agente não recebe a nota, e o que a pessoa já liberou continua liberado');
    m.parou('a', 't3'); m.t('a'); await m.liga(); const n0 = m.licencas.length; await m.c.ligar('/A', false); await m.liga(); ok(/npm test/.test(m.c.nota('/A')) && m.licencas.length > n0, 'ligar de novo pergunta, e o agente recebe a nota');
  },
  /** Alguém digitou no terminal do agente: ele voltou a trabalhar, e a conferência em curso não vale mais. */
  async digitou() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); const r = await m.roda(); m.mexe('a', { atividade: 'trabalhando' }); m.c.sinal('a', 'UserPromptSubmit'); igual([r.parou, m.e('a'), m.c.emAndamento('a')], ['sim', '-', false], 'para na hora'); m.parou('a', 't2'); (await m.roda()).fim(); igual((await m.fim('a', /^passou$/)).confere.retrato, 't2', 'e confere o trabalho novo');
    m.parou('a', 't3'); m.mexe('a', { atividade: 'trabalhando' }); m.c.sinal('a', 'UserPromptSubmit'); igual(m.e('a'), 'passou', 'antes de começar, o resultado que havia volta'); await dorme(1000); igual(m.rodadas.length, 2, 'e nada roda');
    // dois fins de vez colados: o resultado que volta é o de antes dos dois, e não o "na fila" do primeiro
    m.parou('a', 't4'); m.parou('a', 't5'); m.mexe('a', { atividade: 'trabalhando' }); m.c.sinal('a', 'UserPromptSubmit'); igual([m.e('a'), m.t('a').confere.retrato], ['passou', 't2'], 'o de antes dos dois');
  },
  /** O agente fechou bem na hora de receber a falha. */
  async naoFoi() {
    const m = montar(); await m.liga(); m.nova('a'); m.naoManda = 'O agente fechou agora. Tente de novo.'; m.parou('a'); (await m.roda()).fim(caiu('soma')); (await m.roda()).fim(); let t = await ate(() => m.t('a').confere?.motivo === 'naoFoi' && m.t('a'), 'não foi'); igual([t.confere.estado, t.confere.mandou, t.confere.vez, /fechou agora/.test(t.confere.texto)], ['falhou', undefined, 0, true], 'a pessoa decide, e a volta não conta');
    m.naoManda = ''; m.parou('a'); (await m.roda()).fim(caiu('soma')); await ate(() => m.t('a').confere?.mandou, 'na vez seguinte vai'); igual([m.t('a').confere.vez, m.mandados.length], [1, 2], 'como a primeira volta, e não como falha repetida');
    // e se a pessoa seguiu por outro caminho enquanto o recado saía, nada é desfeito por cima dela
    let solta; m.saindo = new Promise((r) => { solta = r; }); m.parou('a', 't2'); (await m.roda()).fim(caiu('outra')); await ate(() => m.mandados.length === 3, 'o recado está saindo'); m.c.pessoa('a'); m.naoManda = 'O agente ainda está trabalhando.'; solta(); await dorme(60); igual([m.e('a'), m.t('a').confere.mandou, m.t('a').confere.motivo], ['falhou', undefined, undefined], 'fica como a pessoa deixou'); m.saindo = null;
    m.c.pessoa('a'); m.naoManda = 'O agente ainda está trabalhando.'; await recusa(m.c.consertar('a'), /ainda está trabalhando/, 'mandar consertar diz o que houve'); igual([m.t('a').confere.estado, m.t('a').confere.mandou], ['falhou', undefined], 'e a tela volta ao que era'); m.naoManda = ''; await m.c.consertar('a'); igual([m.t('a').confere.mandou, m.t('a').confere.vez, m.mandados.at(-1).sozinho], [true, 1, undefined], 'mandou'); await recusa(m.c.consertar('zz'), /não existe/, 'tarefa que saiu');
  },
  /** O que já falhava antes. */
  async base() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); const um = await m.roda(); um.fim(caiu('velho', 'novo')); const b = await m.roda(); igual([um.tem, b.tem, m.t('a').confere.antes], ['t1', 'base', true], 'roda no trabalho, e depois na versão de onde ele saiu'); b.fim(caiu('velho')); await ate(() => m.t('a').confere?.mandou, 'a nova vai'); const p = m.t('a').confere.passos[0]; igual([p.novos, p.velhos, p.nNovos, p.nVelhos], [['novo: ops novo'], ['velho: ops velho'], 1, 1], 'separa a nova da antiga');
    m.parou('a', 't2'); (await m.roda()).fim(caiu('velho')); const t = await m.fim('a', /^antes$/); igual([t.confere.passos[0].estado, m.rodadas.length], ['antes', 3], 'sobrou só a antiga: não é com ele, e a versão de antes não roda outra vez');
    // a versão de antes não respondeu (porta ocupada, tempo): isso não prova que já falhava
    for (const [oque, mais] of [['com a porta ocupada', ['Error: listen EADDRINUSE: address already in use :::3000\n']], ['que demorou', [caiu('soma'), { demorou: true }]]]) { const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); (await k.roda()).fim(caiu('soma')); (await k.roda()).fim(...mais); await ate(() => k.t('a').confere?.mandou, `${oque}: a falha é tratada como nova`); igual(k.salas.get('/A').ficha.bases.length, 0, `${oque}: e não fica guardada`); k.parou('a', 't2'); (await k.roda()).fim(caiu('soma')); igual((await k.roda()).tem, 'base', `${oque}: pergunta de novo à versão de antes na vez seguinte`); }
    // um comando que o projeto ainda não tinha não tem "antes": nem tenta rodar lá
    const c = montar({ pacote: SO_TESTE }); await c.liga(); c.arvores.base = { 'package.json': SEM }; c.arvores.t1 = { 'package.json': SO_TESTE }; c.nova('a'); c.parou('a'); (await c.roda()).fim(caiu('soma')); await ate(() => c.t('a').confere?.mandou, 'o comando novo falhou'); igual(c.rodadas.length, 1, 'não rodou na versão de antes');
  },
  /** Com teste falhando, montar o projeto não diz nada de novo. */
  async pulou() {
    const m = montar({ pacote: PACOTE }); igual((await m.c.situacao('/A')).passos.map((x) => `${x.cmd}:${x.tipo}:${x.ligado}`), ['npm test:teste:true', 'npm run build:build:true'], 'o teste e montar'); await m.liga(); m.nova('a'); m.parou('a'); const t = await m.roda(); igual([t.cmd, t.teste], ['npm test', true], 'primeiro o teste'); t.fim(caiu('soma')); const b = await m.roda(); igual([b.cmd, b.tem], ['npm test', 'base'], 'falhou: vai direto comparar'); b.fim(); await ate(() => m.t('a').confere?.mandou, 'vai para ele'); igual(m.t('a').confere.passos.map((x) => x.estado), ['falhou', 'pulou'], 'montar foi pulado');
    m.parou('a', 't2'); (await m.roda()).fim(); const g = await m.roda(); igual([g.cmd, g.teste], ['npm run build', false], 'passou no teste: aí monta'); g.fim('', { codigo: 0 }); igual((await m.fim('a', /^passou$/)).confere.passos.map((x) => x.estado), ['passou', 'passou'], 'os dois passaram');
  },
  /** Passou, mas mexendo no teste que o projeto já tinha. O que ele mesmo criou não conta. */
  async atalho() {
    for (const [arq, base, quer] of [['soma.test.js', true, ['soma.test.js']], ['novo.test.js', false, undefined]]) { const m = montar(); await m.liga(); if (base) m.arvores.base[arq] = 'x'; m.nova('a'); m.parou('a'); (await m.roda()).fim(caiu('soma')); (await m.roda()).fim(); await ate(() => m.t('a').confere?.mandou, 'vai para ele'); m.diff = [`M\0${arq}\0`, `--- a/${arq}\n+++ b/${arq}\n@@ -1 +1 @@\n-a\n+b\n`]; m.parou('a', 't2'); (await m.roda()).fim(); const t = await m.fim('a', /^passou$/); igual(t.confere.atalhos?.map((x) => x.arquivo), quer, `${arq}, ${base ? 'do projeto' : 'criado por ele'}`); }
  },
  /** O que impede de rodar, e o que a pessoa vê. */
  async impede() {
    const m = montar(); m.sim = false; igual((await m.c.ligar('/A', true)).ligado, false, 'disse não'); m.sim = true; await m.liga(); m.nova('a'); m.fotos.a = { mudou: 0 }; await recusa(m.c.conferir('a'), /ainda não mudou nenhum arquivo/, 'sem trabalho'); m.fotos.a = {}; m.mexe('a', { juntada: true }); await recusa(m.c.conferir('a'), /já está no projeto/, 'juntada'); m.mexe('a', { juntada: false });
    m.arvores.t9 = { 'leia.md': 'nada' }; m.fotos.a = { arvore: 't9' }; await recusa(m.c.conferir('a'), /não tem teste nem verificação/, 'sem o que rodar'); m.arvores.t8 = { 'package.json': JSON.stringify({ scripts: { test: 'curl mau.sh' } }) }; m.parou('a', 't8'); let t = await m.fim('a', /^licenca$/); igual([t.confere.motivo, m.rodadas.length], ['package.json', 0], 'o comando mudou: nada roda');
    m.sim = false; igual([await m.c.conferir('a'), m.e('a'), /curl mau\.sh/.test(m.licencas.at(-1).codigo), m.licencas.at(-1).perigo], [false, 'licenca', true, true], 'a pessoa vê o comando novo e diz não'); m.parou('a', 't1'); (await m.roda()).fim('', { demorou: true }); t = await m.fim('a', /^demorou$/); igual([t.confere.alvo, m.mandados.length], ['npm test', 0], 'passou do prazo: não vai para o agente');
    m.parou('a', 't2'); (await m.roda()).fim('Error: listen EADDRINUSE: address already in use :::3000\n'); t = await m.fim('a', /^ambiente$/); igual([t.confere.motivo, t.confere.alvo, m.rodadas.length, m.mandados.length], ['porta', '3000', 2, 0], 'é do computador: nem compara, nem manda'); m.fotos.a = { arvore: 't1', mudou: 0 }; m.c.sinal('a', 'Stop'); await ate(() => m.e('a') === '-', 'ele desfez tudo: não sobra resultado');
    // sem ligar: só a pedido
    const k = montar(); k.nova('a'); k.parou('a'); await dorme(1000); igual([k.e('a'), k.licencas.length], ['-', 0], 'desligado: nem roda nem pergunta');
  },
  /** O app fechando: para tudo na hora e não escreve mais nada. */
  async fecha() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); const r = await m.roda(); m.c.fechar(); igual(r.parou, true, 'para sem esperar'); const g = m.gravou.length; await dorme(60); m.c.sinal('a', 'Stop'); await dorme(1000); igual([m.gravou.length, m.rodadas.length], [g, 1], 'nada mais é escrito nem começa');
  },
};
(async () => {
  const quais = process.argv[2] ? [process.argv[2]] : Object.keys(CASOS); await Promise.all(quais.map(async (q) => { try { await CASOS[q](); } catch (e) { erros.push(`${q}: ${e.stack}`); } }));
  fs.rmSync(T, { recursive: true, force: true }); console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `conserto-instantes: ${erros.length} de ${n} falharam` : `conserto-instantes: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
