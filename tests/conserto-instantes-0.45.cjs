// Os instantes do conserto automático (0.45): a mesma lógica de electron/conserto.cjs, com uma Frota e uma sala de mentira em que o
// teste segura cada passo na mão. O caminho com Git, npm e agente de verdade fica em conserto-motor-0.45.cjs.
// Uso: node tests/conserto-instantes-0.45.cjs [caso]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const { criarConserto, aoAbrir } = require(process.env.MOTOR || '../electron/conserto.cjs'), { Cancelada, segue } = require('../electron/conserto-sala.cjs');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-instantes-')), dorme = (ms) => new Promise((r) => setTimeout(r, ms)), sha = (s) => crypto.createHash('sha1').update(s).digest('hex');
const erros = []; let n = 0, seq = 0; const ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)?.slice(0, 500)}, era ${JSON.stringify(b)?.slice(0, 500)}`);
const ate = async (fn, oque, ms = 5000) => { const fim = Date.now() + ms; while (Date.now() < fim) { const r = await fn(); if (r) return r; await dorme(10); } ok(false, `tempo esgotado: ${oque}`); return null; };
/** O que o Node mostra quando estes testes falham. */
const caiu = (...nomes) => `\n✖ failing tests:\n\n${nomes.map((x) => `test at a.test.js:1:1\n✖ ${x} (1.2ms)\n  Error: ops ${x}\n`).join('\n')}`;
const scripts = (s) => JSON.stringify({ name: 'loja', scripts: s }), SO_TESTE = scripts({ test: 'node --test' }), PACOTE = scripts({ test: 'node --test', build: 'node monta.js' }), SEM = scripts({ build: 'node monta.js' }), COM_LINT = scripts({ lint: 'eslint .', test: 'node --test' });
const PORTA = 'Error: listen EADDRINUSE: address already in use :::3000\n', falta = (p) => [`sh: 1: ${p}: not found\n`, { codigo: 127 }];

function montar({ folga = 1e7, pacote = SO_TESTE, mesma = (a, b) => a === b } = {}) {
  const DATA = path.join(T, `dados ${++seq}`); fs.mkdirSync(DATA);
  const m = { tarefas: new Map(), arvores: { base: { 'package.json': pacote } }, fotos: {}, rodadas: [], vistas: 0, falas: [], mandados: [], licencas: [], sim: true, esperando: new Set(), fechadas: new Set(), salas: new Map(), apagadas: [], gravou: [], encheu: [], libs: 'libs', doProjeto: 'do projeto' };
  const arv = (x) => m.arvores[x] ?? m.arvores.base;
  const F = {
    git: async (_b, a, o = {}) => {
      if (a[0] === 'diff') { // a diferença de verdade entre as duas versões
        const [de, para] = a.slice(-2).map(arv), l = [...new Set([...Object.keys(de), ...Object.keys(para)])].filter((f) => de[f] !== para[f]).map((f) => [de[f] === undefined ? 'A' : para[f] === undefined ? 'D' : 'M', f]), linhas = (s, x) => (s === undefined ? '' : s.split('\n').map((y) => `${x}${y}\n`).join(''));
        return { out: a.includes('--name-status') ? l.map(([e, f]) => `${e}\0${f}\0`).join('') : l.map(([, f]) => `--- a/${f}\n+++ b/${f}\n@@ -1 +1 @@\n${linhas(de[f], '-')}${linhas(para[f], '+')}`).join('') };
      }
      if (a[0] === 'cat-file') { const marca = /--batch=(\w+)%/.exec(a[1])[1], todos = Object.values(m.arvores).flatMap((x) => Object.values(x)); return { out: o.entrada.trim().split('\n').map((h) => `${marca}${h}\n${todos.find((s) => sha(s) === h)}\n`).join('') }; }
      if (a.includes('-r')) return { out: Object.entries(arv(a.at(-1))).map(([f, s]) => `100644 blob ${sha(s)}\t${f}\0`).join('') };
      const i = a.indexOf('--'); return { out: Object.keys(arv(a[i - 1])).filter((f) => a.slice(i + 1).includes(f)).join('\0') };
    },
    real: (p) => p, mesma, mudouEm: () => 'package.json', mandamDe: () => [['package.json', pacote]], raizDe: (t) => t.raiz, conferirQuieto: () => {},
    lugar: async (raiz) => ({ raiz, nome: path.basename(raiz), topo: raiz, prefixo: '', commit: 'base' }), foto: async (id) => ({ commit: 'foto', base: 'base', mudou: 1, arvore: 't1', retrato: m.fotos[id]?.arvore ?? 't1', ...m.fotos[id] }),
    ler: (id) => m.tarefas.get(id), todas: () => [...m.tarefas.values()], pegar: (id) => { if (!m.tarefas.has(id)) throw new Error('Esta tarefa não existe mais.'); return m.tarefas.get(id); }, por: (id, t) => { m.tarefas.set(id, t); m.gravou.push([id, t.confere?.estado ?? '-']); },
    falar: (id, f) => m.falas.push(`${id}:${f.oque}${f.motivo ? `:${f.motivo}` : ''}`), aberta: (id) => !m.fechadas.has(id), esperando: (t) => m.esperando.has(t.id), mandar: async (id, texto, linha, sozinho) => { m.mandados.push({ id, texto, linha, sozinho }); if (m.saindo) await m.saindo; if (m.naoManda) throw m.naoManda instanceof Error ? m.naoManda : new Error(m.naoManda); },
  };
  const salas = {
    todas: () => [...m.salas.keys()], gravar: () => {}, apagar: async (r) => { m.apagadas.push(r); m.salas.delete(r); }, bibliotecas: () => m.libs, digital: async () => m.doProjeto,
    abrir: async (root) => { if (!m.salas.has(root)) m.salas.set(root, { root, dir: path.join(T, 'sala'), ficha: { bases: [], libs: {} } }); return m.salas.get(root); },
    encher: async (s, arvore, _c, x) => { segue(x); m.encheu.push(arvore); s.tem = arvore; }, emprestar: async (s, o, x, andou) => { if (m.copiando) { m.andou = andou; await m.copiando; } segue(x); s.de = o.antes ? 'projeto' : 'agente'; return { falta: !!(o.antes ? m.faltaAntes : m.falta), digital: s.de }; },
    rodar: (s, cmd, { x, teste, antes }) => new Promise((res, rej) => { const r = { root: s.root, tem: s.tem, libs: s.de, cmd, teste, antes, fim: (saida = '', mais) => res({ saida, codigo: saida ? 1 : 0, ms: 5, demorou: false, ...mais }) }; x.parar = (ja) => { r.parou = ja ?? 'sim'; if (!m.surda) rej(new Cancelada('cancelada')); }; m.rodadas.push(r); }),
  };
  m.c = criarConserto({ DATA, F, salas, folga, licenciar: async (p) => { m.licencas.push(p); return m.sim; } });
  m.nova = (id, projeto = 'A', mais = {}) => { m.tarefas.set(id, { id, root: `/${projeto}`, raiz: `/${projeto}`, projeto, copia: `/copia/${id}`, agente: 'claude', atividade: 'parado', resposta: 'Terminei.', retrato: 't1', ...mais }); return id; };
  m.t = (id) => m.tarefas.get(id); m.e = (id) => m.t(id).confere?.estado ?? '-'; m.mexe = (id, x) => m.tarefas.set(id, { ...m.t(id), ...x });
  /** O agente terminou a vez, com este trabalho na cópia. */
  m.parou = (id, arvore = 't1') => { m.fotos[id] = { ...m.fotos[id], arvore }; m.mexe(id, { atividade: 'parado', retrato: arvore }); m.c.sinal(id, 'Stop'); };
  /** A próxima vez que um comando roda. */
  m.roda = (oque = 'o comando roda') => ate(() => m.rodadas[m.vistas] && m.rodadas[m.vistas++], oque); m.fim = (id, re) => ate(() => re.test(m.e(id)) && !m.t(id).confere.mandou && m.t(id), `${id} ${re}: ${JSON.stringify(m.t(id).confere)}`);
  /** Estes testes falham por causa do trabalho: roda nele, na versão de antes (se ela ainda não respondeu), e nele outra vez. */
  m.quebra = async (...nomes) => { const veio = [], r = await m.roda('no trabalho'); veio.push(r?.tem); r?.fim(caiu(...nomes)); let b = await m.roda('na versão de antes, ou de novo no trabalho'); if (b?.tem === 'base') { veio.push('base'); b.fim(); b = await m.roda('de novo no trabalho'); } veio.push(b?.tem); b?.fim(caiu(...nomes)); return veio; };
  m.mandou = (id = 'a') => ate(() => m.t(id).confere?.mandou && m.t(id), `${id} vai para o agente: ${JSON.stringify(m.t(id).confere)}`);
  m.liga = (...p) => Promise.all((p.length ? p : ['A']).map((x) => m.c.ligar(`/${x}`, true))); return m;
}
const recusa = async (p, re, m) => { try { await p; ok(false, `devia recusar: ${m}`); } catch (e) { ok(re.test(e.message), `${m}: ${e.message}`); } };
const comando = (t, k = 0) => t.confere.passos[k];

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
    igual(aoAbrir({ id: 1, confere: { estado: 'falhou', vez: 2, mandou: true, passos: [1] } }).confere, { estado: 'falhou', vez: 2, passos: [1], motivo: 'meio' }, 'quem estava consertando parou no meio: a pessoa manda de novo'); for (const t of [{ id: 1 }, { id: 1, confere: { estado: 'passou' } }, { id: 1, confere: { estado: 'falhou', motivo: 'pergunta' } }]) igual(aoAbrir(t), t, 'o resto fica como estava');
  },
  /** Com um pedido aberto, um ajudante trabalhando ou um recado saindo, quem fala antes é a pessoa. */
  async pedido() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(); await m.fim('a', /^passou$/); m.esperando.add('a'); m.parou('a', 't2'); igual(m.e('a'), 'fila', 'terminou a vez'); await ate(() => m.e('a') === 'passou', 'com um pedido aberto, não confere, e o resultado de antes volta'); igual([m.rodadas.length, m.c.emAndamento('a')], [1, false], 'nada rodou');
    m.esperando.clear(); m.parou('a', 't3'); const r = await m.roda(); m.esperando.add('a'); r.fim(caiu('soma')); (await m.roda()).fim(); (await m.roda()).fim(caiu('soma')); const t = await m.fim('a', /^falhou$/); igual([t.confere.motivo, m.mandados.length], ['falhou', 0], 'falhou com o pedido aberto: espera a pessoa');
    // interrompido pela pessoa: não é fim de vez
    m.esperando.clear(); m.mexe('a', { interrompida: true }); m.c.sinal('a', 'Stop'); await dorme(1000); igual([m.e('a'), m.vistas, m.rodadas.length], ['falhou', 4, 4], 'interrompido não confere'); m.mexe('a', { interrompida: false }); m.parou('a', 't4'); m.mexe('a', { interrompida: true }); await dorme(1000); igual([m.e('a'), m.rodadas.length], ['falhou', 4], 'nem se a pessoa interromper logo depois do fim da vez');
  },
  /** A pessoa falou: a conta das voltas começa de novo, e o que estava rodando para. */
  async conta() {
    const m = montar(); await m.liga(); m.nova('a'); const volta = async (arv, ...nomes) => { m.parou('a', arv); await m.quebra(...nomes); return (await m.mandou())?.confere.vez; };
    igual([await volta('t1', 'um'), await volta('t2', 'dois')], [1, 2], 'as voltas contam'); ok(/volta 2 de 3/.test(m.mandados[1].texto) && m.mandados[1].sozinho === true && m.mandados[1].linha.oque === 'conserta', 'o recado diz a volta');
    m.c.pessoa('a'); igual([m.t('a').confere.mandou, m.t('a').confere.vez], [undefined, 2], 'a pessoa falou: a falha não está mais com o agente'); igual(await volta('t3', 'tres'), 1, 'e a conta começa do um'); ok(/volta 1 de 3/.test(m.mandados[2].texto), 'também no recado');
    igual([await volta('t4', 'quatro'), await volta('t5', 'cinco')], [2, 3], 'depois segue até três'); m.parou('a', 't6'); await m.quebra('seis'); igual((await m.fim('a', /^desistiu$/)).confere.motivo, 'limite', 'e para'); igual(m.mandados.length, 5, 'a quarta não vai');
    // no meio de uma conferência
    m.parou('a', 't7'); const r = await m.roda(); m.c.pessoa('a'); igual([r.parou, m.e('a')], ['sim', '-'], 'o que estava rodando para, e o resultado de um trabalho que já mudou não volta');
    // ele não mudou nada: o que falhou já rodou duas vezes, e não roda uma terceira
    const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); await k.quebra('soma'); await k.mandou(); k.parou('a'); await k.quebra('soma'); igual([(await k.fim('a', /^desistiu$/)).confere.motivo, k.rodadas.length], ['parado', 5], 'sem mudança, para'); igual(k.mandados.length, 1, 'e ele não é chamado de novo');
  },
  /** O que a pergunta de juntar diz de cada resultado. */
  async juntar() {
    const m = montar(), P = [{ cmd: 'npm test', estado: 'falhou', resumo: '1 teste falhou', nNovos: 1, nVelhos: 0 }], diz = (confere, { arvore = 'a1', passos = P, ...mais } = {}) => { const r = m.c.aoJuntar({ raiz: '/A', retrato: 'a', volta: { vista: 'a1' }, confere: confere && { retrato: 'a', passos, ...confere }, ...mais }, arvore); return `${r.ruim ? '!' : ''}${r.outra ? '~' : ''}${r.texto}`; }, com = (estado, mais) => ({ passos: [{ cmd: 'npm test', estado, ...mais }, { cmd: 'npm run lint', estado: 'passou' }] });
    igual(diz(null), '', 'o automático está desligado, e ninguém conferiu'); await m.liga(); igual(diz(null), 'Este trabalho não foi conferido.', 'está ligado, e ninguém conferiu');
    for (const e of ['fila', 'preparando', 'rodando']) igual(diz({ estado: e }), 'A conferência ainda está rodando.', e); for (const e of ['parou', 'ambiente', 'demorou', 'licenca', 'nada']) igual(diz({ estado: e }), 'Este trabalho não foi conferido.', e);
    igual(diz({ estado: 'passou' }), 'A conferência passou: npm test.', 'passou'); igual(diz({ estado: 'passou', instavel: true }), 'A conferência passou: npm test. Um teste falhou uma vez e passou na outra, sem ninguém mudar nada.', 'passou na segunda vez');
    for (const e of ['passou', 'falhou', 'duvida']) igual([diz({ estado: e }, { arvore: 'b' }), diz({ estado: e }, { arvore: null, retrato: 'b' })], ['~O trabalho mudou depois da última conferência.', '~O trabalho mudou depois da última conferência.'], `${e}, e o que entra é outro`); igual(diz({ estado: 'passou' }, { retrato: 'b' }), 'A conferência passou: npm test.', 'quem decide é a versão que entra, e não o retrato da tela');
    igual(diz({ estado: 'antes' }, com('antes')), 'Conferência: nada novo falhou. O que falha em npm test também falha sem este trabalho.', 'já falhava');
    igual(diz({ estado: 'duvida', motivo: 'env' }, com('duvida')), 'Conferência: não deu para saber se algo quebrou. O que falha em npm test também falha sem este trabalho. Pode ser a falta do seu .env, que não vai para a conferência.', 'pode ser o .env'); igual(diz({ estado: 'duvida', motivo: 'semResposta' }, com('duvida')), 'Conferência: não deu para saber se algo quebrou. Falhou npm test, e o trama não conseguiu ver se já falhava antes.', 'a versão de antes não respondeu'); igual(diz({ estado: 'duvida', motivo: 'antes' }, com('duvida')), 'Conferência: não deu para saber se algo quebrou. O que falha em npm test também falha sem este trabalho, e pode esconder outra falha.', 'a falha antiga pode esconder outra');
    for (const e of ['falhou', 'desistiu']) igual(diz({ estado: e }), '!Atenção: a conferência falhou por causa deste trabalho. npm test: 1 teste falhou.', e); igual(diz({ estado: 'falhou' }, com('falhou', { resumo: '9 testes falharam', nNovos: 1, nVelhos: 8 })), '!Atenção: a conferência falhou por causa deste trabalho. npm test: 1 falha nova.', 'conta só o que é dele'); igual(diz({ estado: 'falhou' }, com('falhou', { resumo: '9 testes falharam', nNovos: 2, nVelhos: 7 })), '!Atenção: a conferência falhou por causa deste trabalho. npm test: 2 falhas novas.', 'no plural');
    const dois = [{ arquivo: 'a.test.js' }, { arquivo: 'a.test.js' }, { arquivo: 'b.test.js' }]; igual(diz({ estado: 'passou', atalhos: dois }), '!Atenção: o agente mexeu em a.test.js, b.test.js. Olhe antes de juntar. A conferência passou: npm test.', 'passou mexendo no teste'); igual(diz({ estado: 'passou', atalhos: [{ id: 'teste', arquivo: 'b.test.js' }, { id: 'apagou', arquivo: 'a.test.js' }] }), '!Atenção: o agente apagou a.test.js, e mexeu em b.test.js. Olhe antes de juntar. A conferência passou: npm test.', 'apagou um e mexeu noutro'); igual(diz({ estado: 'antes', atalhos: dois.slice(0, 1) }, com('antes')), '!Atenção: o agente mexeu em a.test.js. Olhe antes de juntar. Conferência: nada novo falhou. O que falha em npm test também falha sem este trabalho.', 'mexendo no teste, e nada novo falhou');
    // o projeto recebeu outro trabalho depois que este começou: cada um passou sozinho, e ninguém conferiu a mistura
    const MAS = ' Mas o projeto mudou depois que este trabalho começou, e os dois juntos ainda não foram conferidos.', junto = (confere, entra, arvore = 'a1') => { const r = m.c.aoJuntar({ raiz: '/A', retrato: 'a', volta: { vista: 'a1' }, confere: { retrato: 'a', passos: P, ...confere } }, arvore, entra); return [r.texto, r.ruim, !!r.outra, !!r.junto]; };
    igual(junto({ estado: 'passou' }, 'mistura'), [`A conferência passou: npm test.${MAS}`, false, false, true], 'passou sozinho'); igual(junto({ estado: 'passou' }, 'a1'), ['A conferência passou: npm test.', false, false, false], 'o projeto não andou'); igual(junto({ estado: 'passou', atalhos: dois.slice(0, 1) }, 'mistura').slice(1), [true, false, true], 'mexendo no teste, o aviso continua'); igual(junto({ estado: 'antes', ...com('antes') }, 'mistura')[3], true, 'nada novo falhou, sozinho');
    igual(junto({ estado: 'passou' }, 'mistura', 'b'), ['O trabalho mudou depois da última conferência.', false, true, false], 'o próprio trabalho mudou: é isso que a pessoa precisa saber'); igual([junto({ estado: 'falhou' }, 'mistura'), junto({ estado: 'rodando' }, 'mistura'), junto({ estado: 'licenca' }, 'mistura')].map((x) => x[3]), [false, false, false], 'sem um resultado bom, não há o que ressalvar');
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
  /** A conversa não repete a mesma coisa, e um resultado vale enquanto nada muda. */
  async repetida() {
    const m = montar(); await m.liga(); m.nova('a'); const confere = async (arv, saida) => { m.fotos.a = { arvore: arv }; await m.c.conferir('a'); (await m.roda()).fim(saida); await m.fim('a', /^(?:passou|falhou)$/); };
    await confere('t1'); await confere('t1'); igual(m.falas, ['a:conferiu'], 'o mesmo trabalho com o mesmo resultado: uma vez só'); await confere('t2'); igual(m.falas, ['a:conferiu', 'a:conferiu'], 'outro trabalho: conta de novo');
    // terminou outra vez sem mudar nada: vale o resultado que já tinha
    const em = m.t('a').confere.em; m.parou('a', 't2'); await ate(() => m.e('a') === 'passou', 'o resultado volta'); igual([m.t('a').confere.em === em, m.rodadas.length], [true, 3], 'e não roda de novo');
    // instalou uma biblioteca: os arquivos são os mesmos, e o resultado não
    m.libs = 'com a nova'; m.parou('a', 't2'); (await m.roda('a biblioteca nova muda o resultado')).fim(); await m.fim('a', /^passou$/); igual(m.rodadas.length, 4, 'com outra biblioteca, confere de novo');
    const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); await k.quebra('soma'); await k.mandou(); k.parou('a'); await k.quebra('soma'); await k.fim('a', /^desistiu$/); k.libs = 'instalada'; k.parou('a'); (await k.roda('desistiu, e aí ele instalou o que faltava')).fim(); igual((await k.fim('a', /^passou$/)).confere.estado, 'passou', 'a biblioteca que faltava resolve');
  },
  /** Desligar para o que roda sozinho, e não o que a pessoa pediu. */
  async desliga() {
    const m = montar(); await m.liga(); m.nova('a'); m.nova('b', 'B'); igual(m.c.deixa(m.t('a'), 'npm test'), true, 'ligado, o agente roda a mesma conferência sem perguntar'); m.parou('a'); const r = await m.roda(); m.sim = true; await m.c.conferir('b'); const b = await m.roda(); const s = await m.c.ligar('/A', false); igual([r.parou, m.e('a'), s.ligado, s.aceito], ['sim', '-', false, true], 'desligou no meio: para'); await m.c.ligar('/B', false); igual([b.parou, m.e('b')], [undefined, 'rodando'], 'a que a pessoa pediu continua'); b.fim(); await m.fim('b', /^passou$/);
    m.parou('a', 't2'); await dorme(1000); igual([m.e('a'), m.rodadas.length], ['-', 2], 'desligado, terminar não confere mais'); igual([m.c.nota('/A'), m.c.deixa(m.t('a'), 'npm test')], ['', false], 'o agente não recebe a nota, e volta a perguntar antes de rodar');
    m.parou('a', 't3'); m.t('a'); await m.liga(); const n0 = m.licencas.length; await m.c.ligar('/A', false); await m.liga(); ok(/npm test/.test(m.c.nota('/A')) && m.licencas.length > n0, 'ligar de novo pergunta, e o agente recebe a nota');
    // desligou com o agente no meio de um conserto: ninguém confere depois, e a tarefa não pode ficar "consertando" para sempre
    const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); await k.quebra('soma'); await k.mandou(); k.mexe('a', { atividade: 'trabalhando' }); k.c.sinal('a', 'UserPromptSubmit'); igual(k.t('a').confere.mandou, true, 'ele está consertando'); await k.c.ligar('/A', false); igual([k.t('a').confere.mandou, k.t('a').confere.estado, k.t('a').confere.motivo], [undefined, 'falhou', undefined], 'desligou: a falha volta para a pessoa'); k.parou('a', 't2'); await dorme(1000); igual([k.t('a').confere.mandou, k.rodadas.length], [undefined, 3], 'e nada roda sozinho quando ele termina');
    // o que ela pediu com um clique é outra coisa: termina, e o trama confere uma vez
    await k.c.conferir('a'); await k.quebra('soma'); await k.fim('a', /^falhou$/); await k.c.consertar('a'); igual(k.t('a').confere.mandou, true, 'ela pediu o conserto com o automático desligado'); await k.c.ligar('/A', false); igual(k.t('a').confere.mandou, true, 'desligar de novo não solta o que ela pediu'); k.parou('a', 't3'); (await k.roda('confere o que ela pediu')).fim(); await k.fim('a', /^passou$/); k.parou('a', 't4'); await dorme(1000); igual(k.vistas, k.rodadas.length, 'só uma vez');
  },
  /** Alguém digitou no terminal do agente: ele voltou a trabalhar, e a conferência em curso não vale mais. */
  async digitou() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); const r = await m.roda(); m.mexe('a', { atividade: 'trabalhando' }); m.c.sinal('a', 'UserPromptSubmit'); igual([r.parou, m.e('a'), m.c.emAndamento('a')], ['sim', '-', false], 'para na hora'); m.parou('a', 't2'); (await m.roda()).fim(); igual((await m.fim('a', /^passou$/)).confere.retrato, 't2', 'e confere o trabalho novo');
    m.parou('a', 't3'); m.mexe('a', { atividade: 'trabalhando' }); m.c.sinal('a', 'UserPromptSubmit'); igual(m.e('a'), 'passou', 'antes de começar, o resultado que havia volta'); await dorme(1000); igual(m.rodadas.length, 2, 'e nada roda');
    // dois fins de vez colados: o resultado que volta é o de antes dos dois, e não o "na fila" do primeiro
    m.parou('a', 't4'); m.parou('a', 't5'); m.mexe('a', { atividade: 'trabalhando' }); m.c.sinal('a', 'UserPromptSubmit'); igual([m.e('a'), m.t('a').confere.retrato], ['passou', 't2'], 'o de antes dos dois');
  },
  /** O agente parou no meio do conserto: o limite do plano, o Esc, o programa que fechou. A tela não pode dizer que ele está consertando. */
  async meio() {
    await Promise.all([['StopFailure', { atividade: 'falhou' }], ['Interrompido', { atividade: 'parado', interrompida: true }], ['SessionEnd', { atividade: 'saiu' }], ['fechou', { atividade: 'saiu', viva: false }]].map(async ([ev, mais]) => {
      const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); await m.quebra('soma'); await m.mandou(); m.mexe('a', { atividade: 'trabalhando' }); m.c.sinal('a', 'UserPromptSubmit'); igual(m.t('a').confere.mandou, true, `${ev}: ele está consertando`); m.mexe('a', mais); m.c.sinal('a', ev); let c = m.t('a').confere; igual([c.estado, c.mandou, c.motivo, c.vez], ['falhou', undefined, 'meio', 1], `${ev}: parou no meio, e é com a pessoa`);
      m.mexe('a', { atividade: 'parado', interrompida: false }); await m.c.consertar('a'); c = m.t('a').confere; igual([c.mandou, c.motivo, c.vez, m.mandados.length], [true, undefined, 1, 2], `${ev}: ela pede de novo`);
    }));
    // sem conserto em curso, o Esc não muda o que já estava escrito
    const k = montar(); await k.liga(); k.nova('a', 'A', { resposta: 'Posso trocar a conta?' }); k.parou('a'); await k.quebra('soma'); await k.fim('a', /^falhou$/); k.mexe('a', { interrompida: true }); k.c.sinal('a', 'Interrompido'); igual(k.t('a').confere.motivo, 'pergunta', 'a pergunta dele continua na tela');
  },
  /** O recado não chegou ao agente. */
  async naoFoi() {
    const m = montar(); await m.liga(); m.nova('a'); m.naoManda = 'O agente não confirmou o recado.'; m.parou('a'); await m.quebra('soma'); let t = await ate(() => m.t('a').confere?.motivo === 'naoFoi' && m.t('a'), 'não foi'); igual([t.confere.estado, t.confere.mandou, t.confere.vez, /não confirmou/.test(t.confere.texto)], ['falhou', undefined, 0, true], 'a pessoa decide, e a volta não conta');
    m.naoManda = ''; m.parou('a'); await m.quebra('soma'); await m.mandou(); igual([m.t('a').confere.vez, m.mandados.length], [1, 2], 'na vez seguinte vai, como a primeira volta, e não como falha repetida');
    // a frase já estava digitada quando o prazo acabou: ele pode ler a qualquer momento, e essa volta conta
    m.naoManda = Object.assign(new Error('O agente não confirmou o recado.'), { escrito: true }); m.parou('a', 't2'); await m.quebra('outra'); t = await ate(() => m.t('a').confere?.motivo === 'naoFoi' && m.t('a'), 'digitado e sem resposta'); igual(t.confere.vez, 2, 'a volta conta'); m.c.chegou('a'); igual([m.t('a').confere.mandou, m.t('a').confere.motivo, m.t('a').confere.texto], [true, undefined, undefined], 'e quando ele lê, a tela diz que está consertando'); m.c.pessoa('a'); m.c.chegou('a'); igual(m.t('a').confere.mandou, undefined, 'só vale para o recado que não tinha chegado');
    // há um texto dela no terminal do agente: o recado não se mistura com ele
    const d = montar(); await d.liga(); d.nova('a'); d.naoManda = Object.assign(new Error('Há um texto seu sem enviar.'), { motivo: 'digitando' }); d.parou('a'); await d.quebra('soma'); t = await d.fim('a', /^falhou$/); await ate(() => d.t('a').confere.motivo, 'o motivo'); igual([d.t('a').confere.motivo, d.t('a').confere.vez], ['digitando', 0], 'com um texto dela no terminal, espera');
    // ele fechou: antes de mandar, e na hora de mandar
    const f = montar(); await f.liga(); f.nova('a'); f.parou('a'); f.fechadas.add('a'); await f.quebra('soma'); igual([(await f.fim('a', /^falhou$/)).confere.motivo, f.mandados.length], ['fechado', 0], 'com ele fechado, ninguém é aberto sozinho'); f.fechadas.clear(); let solta; f.saindo = new Promise((r) => { solta = r; }); f.parou('a', 't2'); await f.quebra('soma'); await ate(() => f.mandados.length === 1, 'o recado está saindo'); f.fechadas.add('a'); f.naoManda = 'O agente fechou agora. Tente de novo.'; solta(); await f.fim('a', /^falhou$/); igual(f.t('a').confere.motivo, 'fechado', 'fechou bem na hora');
    // e se a pessoa seguiu por outro caminho enquanto o recado saía, nada é desfeito por cima dela
    const p = montar(); await p.liga(); p.nova('a'); p.saindo = new Promise((r) => { solta = r; }); p.parou('a', 't2'); await p.quebra('outra'); await ate(() => p.mandados.length === 1, 'o recado está saindo'); p.c.pessoa('a'); p.naoManda = 'O agente ainda está trabalhando.'; solta(); await dorme(60); igual([p.e('a'), p.t('a').confere.mandou, p.t('a').confere.motivo], ['falhou', undefined, undefined], 'fica como a pessoa deixou'); p.saindo = null;
    await recusa(p.c.consertar('a'), /ainda está trabalhando/, 'mandar consertar diz o que houve'); igual([p.t('a').confere.estado, p.t('a').confere.mandou], ['falhou', undefined], 'e a tela volta ao que era'); p.naoManda = ''; await p.c.consertar('a'); igual([p.t('a').confere.mandou, p.t('a').confere.vez, p.mandados.at(-1).sozinho], [true, 1, undefined], 'mandou'); await recusa(p.c.consertar('zz'), /não existe/, 'tarefa que saiu');
  },
  /** O que já falhava antes, e quando não dá para saber. */
  async base() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); const um = await m.roda(); um.fim(caiu('velho', 'novo')); const b = await m.roda(); igual([um.tem, um.libs, b.tem, b.libs, b.antes, m.t('a').confere.antes], ['t1', 'agente', 'base', 'projeto', true, true], 'roda no trabalho, e depois na versão de onde ele saiu, com as bibliotecas do projeto'); b.fim(caiu('velho')); const c = await m.roda(); igual([c.tem, c.libs, m.t('a').confere.denovo], ['t1', 'agente', true], 'e de novo no trabalho, antes de culpar alguém'); c.fim(caiu('velho', 'novo'));
    let t = await m.mandou(); const p = comando(t); igual([p.novos, p.velhos, p.nNovos, p.nVelhos, t.confere.quem], [['novo: ops novo'], ['velho: ops velho'], 1, 1, 'claude'], 'separa a nova da antiga'); ok(/novo: ops novo[\s\S]*Isto já falhava[\s\S]*velho: ops velho/.test(m.mandados[0].texto), 'também no recado');
    m.parou('a', 't2'); (await m.roda()).fim(caiu('velho')); t = await m.fim('a', /^antes$/); igual([comando(t).estado, m.rodadas.length], ['antes', 4], 'sobrou só a antiga: não é com ele, e a versão de antes não roda outra vez');
    m.doProjeto = 'a pessoa atualizou'; m.parou('a', 't3'); (await m.roda()).fim(caiu('velho')); igual((await m.roda()).tem, 'base', 'com outras bibliotecas no projeto, a versão de antes responde de novo');
    // a versão de antes não respondeu: isso não prova que já falhava, nem que é culpa dele
    await Promise.all([['com a porta ocupada', [PORTA]], ['que demorou', [caiu('soma'), { demorou: true }]], ['sem o programa', falta('vitest')]].map(async ([oque, mais]) => {
      const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); (await k.roda()).fim(caiu('soma')); (await k.roda()).fim(...mais); let r = await k.fim('a', /^duvida$/); igual([r.confere.motivo, comando(r).estado, comando(r).motivo, comando(r).vistas, comando(r).nNovos, k.mandados.length, k.falas], ['semResposta', 'duvida', 'semResposta', ['soma: ops soma'], 0, 0, ['a:duvida:semResposta']], `${oque}: não deu para saber, e ninguém é chamado`);
      igual(k.salas.get('/A').ficha.bases.length, 0, `${oque}: e não fica guardado`); k.parou('a', 't2'); (await k.roda()).fim(caiu('soma')); igual((await k.roda()).tem, 'base', `${oque}: pergunta de novo à versão de antes na vez seguinte`);
    }));
    // o projeto não tem as bibliotecas instaladas: a versão de antes nem tenta
    const s = montar(); await s.liga(); s.faltaAntes = true; s.nova('a'); s.parou('a'); (await s.roda()).fim(caiu('soma')); t = await s.fim('a', /^duvida$/); igual([t.confere.motivo, s.rodadas.length], ['semResposta', 1], 'sem as bibliotecas do projeto, não dá para saber');
    // um comando que o projeto ainda não tinha não tem "antes": nem tenta rodar lá
    const c2 = montar({ pacote: SO_TESTE }); await c2.liga(); c2.arvores.antiga = { 'package.json': SEM }; c2.nova('a'); c2.fotos.a = { base: 'antiga' }; c2.parou('a'); igual(await c2.quebra('soma'), ['t1', 't1'], 'não roda na versão de antes'); await c2.mandou(); igual(c2.mandados.length, 1, 'e o comando novo que falhou é com ele');
  },
  /** O projeto tem um .env que não vai para a sala: a falta dele pode esconder o que quebrou. */
  async env() {
    const root = path.join(T, 'com env'); fs.mkdirSync(root); fs.writeFileSync(path.join(root, '.env'), 'X=1'); const nova = (m) => { m.mexe(m.nova('a'), { root, raiz: root }); return m.c.ligar(root, true); };
    const m = montar(); await nova(m); m.parou('a'); (await m.roda()).fim(caiu('usa a chave')); (await m.roda()).fim(caiu('usa a chave')); let t = await m.fim('a', /^duvida$/); igual([t.confere.motivo, t.confere.env, comando(t).estado, comando(t).motivo, m.mandados.length], ['env', true, 'duvida', 'env', 0], 'falha dos dois lados e falta o .env: não deu para saber');
    m.parou('a', 't2'); (await m.roda()).fim(caiu('usa a chave', 'soma')); (await m.roda()).fim(caiu('usa a chave', 'soma')); t = await m.mandou(); ok(/tem um arquivo \.env/.test(m.mandados[0].texto) && comando(t).nNovos === 1, 'uma falha nova vai para ele, com a nota do .env'); m.parou('a', 't3'); (await m.roda()).fim(); t = await m.fim('a', /^passou$/); igual(t.confere.env, undefined, 'passou: o .env não importa');
    // os tipos e o lint não abrem o sistema: a falta do .env não muda nada para eles
    const k = montar({ pacote: COM_LINT }); await nova(k); k.parou('a'); const l = await k.roda(); igual(l.cmd, 'npm run lint', 'o lint vem antes'); l.fim('/x/a.js\n  1:1  error  velho demais  no-var\n\n✖ 1 problem (1 error, 0 warnings)\n'); (await k.roda()).fim(); (await k.roda()).fim('/x/a.js\n  1:1  error  velho demais  no-var\n\n✖ 1 problem (1 error, 0 warnings)\n'); t = await k.fim('a', /^(?:antes|duvida)$/); igual([t.confere.estado, t.confere.env], ['antes', undefined], 'o lint que já falhava não vira dúvida por causa do .env');
  },
  /** Um teste que falha só às vezes. */
  async instavel() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(caiu('sorte')); (await m.roda()).fim(); const r = await m.roda(); igual([r.tem, m.t('a').confere.denovo], ['t1', true], 'antes de culpar alguém, roda de novo'); r.fim(); let t = await m.fim('a', /^passou$/); igual([t.confere.instavel, comando(t).instavel, m.mandados.length, m.falas], [true, true, 0, ['a:conferiu:instavel']], 'passou na segunda: ninguém é chamado, e a tela conta');
    m.parou('a', 't2'); (await m.roda()).fim(caiu('sorte', 'certo')); (await m.roda()).fim(caiu('certo')); t = await m.mandou(); igual(comando(t).novos, ['certo: ops certo'], 'só vai o que falhou nas duas vezes'); ok(!/sorte/.test(m.mandados[0].texto), 'e o recado não fala do outro');
    m.parou('a', 't3'); (await m.roda()).fim(caiu('lento'), { ms: 60_000 }); await ate(() => m.mandados.length === 2, 'um teste demorado vai direto'); igual(m.rodadas.length, 6, 'sem rodar outra vez');
    // na segunda vez a porta estava ocupada: vale a primeira
    m.parou('a', 't4'); (await m.roda()).fim(caiu('quatro')); (await m.roda()).fim(PORTA); await ate(() => m.mandados.length === 3, 'vale a primeira'); ok(/quatro: ops quatro/.test(m.mandados[2].texto), 'com o que ela mostrou');
  },
  /** Alguém mexeu na cópia enquanto o trama conferia: a falha é de um trabalho que já não existe. */
  async mudou() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(caiu('soma')); (await m.roda()).fim(); const r = await m.roda(); m.fotos.a = { arvore: 't2' }; r.fim(caiu('soma')); const novo = await m.roda('confere o que está lá agora'); igual([novo.tem, m.mandados.length], ['t2', 0], 'a falha velha não vai para ninguém'); novo.fim(); igual([(await m.fim('a', /^passou$/)).confere.vez, m.mandados.length], [0, 0], 'e o que está lá passou');
    const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); for (const v of ['t2', 't3', 't4']) { (await k.roda()).fim(caiu('soma')); let x = await k.roda(); if (x.tem === 'base') { x.fim(); x = await k.roda(); } k.fotos.a = { arvore: v }; x.fim(caiu('soma')); } igual([(await k.fim('a', /^falhou$/)).confere.motivo, k.mandados.length], ['falhou', 0], 'mudando sem parar: depois de três vezes fica com a pessoa'); await recusa(k.c.consertar('a'), /mudou depois desta conferência/, 'e a falha velha não vai nem pelo botão');
  },
  /** Montar o projeto quando outra coisa falhou. */
  async pulou() {
    const m = montar({ pacote: PACOTE }); igual((await m.c.situacao('/A')).passos.map((x) => `${x.cmd}:${x.tipo}:${x.ligado}`), ['npm test:teste:true', 'npm run build:build:true'], 'o teste e montar'); await m.liga(); m.nova('a'); m.parou('a'); const t = await m.roda(); igual([t.cmd, t.teste], ['npm test', true], 'primeiro o teste'); t.fim(caiu('soma')); const b = await m.roda(); igual([b.cmd, b.tem], ['npm test', 'base'], 'falhou: antes de montar, compara'); b.fim(); const d = await m.roda(); igual([d.cmd, d.tem], ['npm test', 't1'], 'é novo: montar não diria nada, e o teste roda de novo'); d.fim(caiu('soma')); igual((await m.mandou()).confere.passos.map((x) => x.estado), ['falhou', 'pulou'], 'montar foi pulado');
    m.parou('a', 't2'); (await m.roda()).fim(); const g = await m.roda(); igual([g.cmd, g.teste], ['npm run build', false], 'passou no teste: aí monta'); g.fim('', { codigo: 0 }); igual((await m.fim('a', /^passou$/)).confere.passos.map((x) => x.estado), ['passou', 'passou'], 'os dois passaram');
    // o teste já falhava: a montagem pode ser justo o que quebrou agora
    const k = montar({ pacote: PACOTE }); await k.liga(); k.nova('a'); k.parou('a'); (await k.roda()).fim(caiu('velho')); (await k.roda()).fim(caiu('velho')); const v = await k.roda('a falha é antiga: monta mesmo assim'); igual([v.cmd, v.tem], ['npm run build', 't1'], 'roda no trabalho dele'); v.fim('Error: a montagem quebrou\n'); const w = await k.roda(); igual([w.cmd, w.tem], ['npm run build', 'base'], 'e na versão de antes'); w.fim(); const f = await k.mandou(); igual([f.confere.passos.map((x) => x.estado), k.rodadas.length], [['antes', 'falhou'], 4], 'a montagem é com ele, e não roda outra vez: montar não falha às vezes'); ok(/npm run build/.test(k.mandados[0].texto) && !/velho/.test(k.mandados[0].texto), 'o recado fala só dela');
    // o teste nunca termina: o que vem depois não roda, e a tela diz que não rodou
    const l = montar({ pacote: PACOTE }); await l.liga(); l.nova('a'); l.parou('a'); (await l.roda()).fim('', { demorou: true }); const z = await l.fim('a', /^demorou$/); igual([z.confere.passos.map((x) => `${x.estado}:${x.motivo ?? ''}`), z.confere.alvo, l.rodadas.length], [['demorou:', 'pulou:parou'], 'npm test', 1], 'parou ali');
  },
  /** Falta um programa: neste computador, ou só no trabalho dele. */
  async programa() {
    const m = montar({ pacote: COM_LINT }); await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(...falta('eslint')); (await m.roda('o teste roda mesmo assim')).fim(caiu('soma')); (await m.roda()).fim(...falta('eslint')); (await m.roda()).fim(); (await m.roda()).fim(caiu('soma')); let t = await m.mandou(); igual(t.confere.passos.map((x) => `${x.tipo}:${x.estado}:${x.motivo ?? ''}:${x.alvo ?? ''}`), ['lint:naodeu:programa:eslint', 'teste:falhou::'], 'cada um com o seu'); ok(!/eslint/.test(m.mandados[0].texto), 'o recado não fala do programa que falta no computador');
    m.parou('a', 't2'); (await m.roda()).fim(...falta('eslint')); (await m.roda()).fim(); (await m.roda()).fim(...falta('eslint')); t = await m.fim('a', /^ambiente$/); igual([t.confere.motivo, t.confere.alvo], ['programa', 'eslint'], 'sobrou o que é da pessoa');
    // lá o comando rodava, ou pedia outro programa: a ferramenta nova é dele
    await Promise.all([['lá rodava', []], ['lá pedia outro', falta('eslint')]].map(async ([oque, la]) => {
      const k = montar({ pacote: COM_LINT }); await k.liga(); k.nova('a'); k.parou('a'); (await k.roda()).fim(...falta('biome')); (await k.roda()).fim(); (await k.roda()).fim(...la); const r = await k.mandou(); igual([comando(r).estado, comando(r).resumo, comando(r).novos], ['falhou', 'Falta o programa biome, que este comando usa', ['Falta o programa biome, que este comando usa.']], `${oque}: é com ele`); ok(/não estão instaladas: biome/.test(k.mandados[0].texto), `${oque}: e o recado diz o que falta`);
    }));
    // na outra versão era o computador que faltava: não dá para culpar ninguém
    const s = montar({ pacote: COM_LINT }); await s.liga(); s.nova('a'); s.parou('a'); (await s.roda()).fim(...falta('biome')); (await s.roda()).fim(); (await s.roda()).fim('', { demorou: true }); t = await s.fim('a', /^ambiente$/); igual([t.confere.alvo, s.mandados.length], ['biome', 0], 'sem resposta de lá, é com a pessoa');
  },
  /** Passou, mas mexendo no teste que o projeto já tinha. O que ele mesmo criou, ou devolveu, não conta. */
  async atalho() {
    const passa = async (t2, base = { 'soma.test.js': 'x' }, t1 = {}) => { const m = montar(), P = { 'package.json': SO_TESTE }; await m.liga(); m.arvores.base = { ...P, ...base }; m.arvores.t1 = { ...m.arvores.base, 'soma.js': '1', ...t1 }; m.arvores.t2 = { ...m.arvores.t1, ...t2 }; for (const [f, s] of Object.entries(m.arvores.t2)) if (s === null) delete m.arvores.t2[f]; m.nova('a'); m.parou('a'); await m.quebra('soma'); await m.mandou(); m.parou('a', 't2'); (await m.roda()).fim(); return [m, await m.fim('a', /^passou$/)]; }, quais = ([, t]) => t.confere.atalhos?.map((x) => `${x.id}:${x.arquivo}`);
    const [mexeu, criou, voltou, apagou, calou] = await Promise.all([passa({ 'soma.test.js': 'y' }), passa({ 'novo.test.js': 'b' }, {}, { 'novo.test.js': 'a' }), passa({ 'soma.test.js': 'x' }, { 'soma.test.js': 'x' }, { 'soma.test.js': 'estragou' }), passa({ 'soma.test.js': null }), passa({ 'soma.js': '1 // eslint-disable-line' })]);
    igual([mexeu, criou, voltou, apagou, calou].map(quais), [['teste:soma.test.js'], undefined, undefined, ['apagou:soma.test.js'], ['calou:soma.js']], 'mexeu no do projeto, mexeu no que ele criou, devolveu como era, apagou, mandou a regra calar');
    // o aviso não some porque ele trabalhou mais: só quando o teste volta a ser o do projeto
    const [m] = mexeu; m.c.pessoa('a'); m.arvores.t3 = { ...m.arvores.t2, 'b.js': '1' }; m.parou('a', 't3'); (await m.roda()).fim(); igual(quais([m, await m.fim('a', /^passou$/)]), ['teste:soma.test.js'], 'outro pedido, e o aviso continua'); m.arvores.t4 = { ...m.arvores.t3, 'soma.test.js': 'x' }; m.parou('a', 't4'); (await m.roda()).fim(); igual(quais([m, await m.fim('a', /^passou$/)]), undefined, 'o teste voltou a ser o do projeto: o aviso sai');
    // o que ele mudar num pedido novo, depois de passar limpo, não é atalho
    m.arvores.t5 = { ...m.arvores.t4, 'soma.test.js': 'pedido' }; m.parou('a', 't5'); (await m.roda()).fim(); igual(quais([m, await m.fim('a', /^passou$/)]), undefined, 'mudar o teste porque a pessoa pediu não é atalho');
  },
  /** Apagou ou calou um teste antes da primeira conferência: ela passa, e a pessoa fica sabendo. Mudar um teste pode ser o próprio pedido. */
  async deInicio() {
    const passa = async (t1) => { const m = montar(); await m.liga(); m.arvores.base = { 'package.json': SO_TESTE, 'soma.test.js': "it('soma')", 'b.js': '1' }; m.arvores.t1 = { ...m.arvores.base, ...t1 }; for (const [f, s] of Object.entries(t1)) if (s === null) delete m.arvores.t1[f]; m.nova('a'); m.parou('a'); (await m.roda()).fim(); return (await m.fim('a', /^passou$/)).confere.atalhos?.map((x) => `${x.id}:${x.arquivo}`); };
    igual(await Promise.all([passa({ 'soma.test.js': null }), passa({ 'soma.test.js': "it.skip('soma')" }), passa({ 'soma.test.js': "it('soma de três')" }), passa({ 'novo.test.js': "it.skip('ideia')" }), passa({ 'b.js': '2 // eslint-disable-line' })]), [['apagou:soma.test.js'], ['teste:soma.test.js'], undefined, undefined, undefined], 'apagou, calou, mudou, criou, e mexeu só no código');
  },
  /** O que a versão de antes respondeu pode depender de algo fora do código, como um banco que caiu. Vale por dez minutos, e nunca para quem pede "Conferir agora". */
  async validade() {
    const m = montar(), bases = () => m.salas.get('/A').ficha.bases; await m.liga(); const vai = async (...la) => { (await m.roda()).fim(caiu('grava')); if (la.length) { const b = await m.roda('na versão de antes'); igual(b.tem, 'base', 'pergunta à versão de antes'); b.fim(...la); } };
    m.nova('a'); m.parou('a'); await vai(caiu('grava')); await m.fim('a', /^antes$/); m.nova('b'); m.parou('b'); await vai(); await m.fim('b', /^antes$/); igual(m.rodadas.length, 3, 'logo em seguida, a resposta vale');
    bases()[0].em -= 11 * 60_000; m.nova('c'); m.parou('c'); await vai(''); (await m.roda()).fim(caiu('grava')); await m.mandou('c'); igual(bases().length, 1, 'com o tempo ela vence, e a nova fica no lugar dela');
    m.nova('d'); m.fotos.d = { arvore: 't4' }; await m.c.conferir('d'); await vai(caiu('grava')); await m.fim('d', /^antes$/); bases()[0].em += 3600e3; m.nova('e'); m.parou('e'); await vai(caiu('grava')); await m.fim('e', /^antes$/); ok(bases().length === 1 && Math.abs(bases()[0].em - Date.now()) < 60_000, 'nem uma resposta do futuro, de quando o relógio estava errado');
  },
  /** A versão de antes parou no primeiro comando da fila. Consertado ele, aparece o que vinha depois, e podia estar quebrado há meses. */
  async escondida() {
    const m = montar({ pacote: scripts({ test: 'eslint . && node --test' }) }), lint = '/src/a.js\n  3:1  error  Unexpected var  no-var\n\n✖ 1 problem (1 error, 0 warnings)\n'; await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(caiu('frete')); (await m.roda()).fim(lint); const t = await m.fim('a', /^duvida$/); igual([t.confere.motivo, m.mandados.length, comando(t).vistas], ['semResposta', 0, ['frete: ops frete']], 'não dá para saber de quem é: ninguém é chamado, e a pessoa vê a falha');
  },
  /** O que um teste criou na primeira rodada não pode fazer a segunda passar. */
  async limpa() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); await m.quebra('abre'); await m.mandou('a'); m.nova('b'); const eram = m.encheu.length; m.parou('b'); igual(await m.quebra('abre'), ['t1', 't1'], 'a versão de antes já tinha respondido'); await m.mandou('b'); igual(m.encheu.slice(eram), ['t1', 't1'], 'a sala é refeita antes da segunda rodada');
  },
  /** Ele parou duas vezes seguidas, e a pessoa falou ou desligou: a tela volta ao que era, e não fica presa em "na fila". */
  async presa() {
    for (const [oque, faz] of [['ela falou', (m) => m.c.pessoa('a')], ['ela desligou', (m) => m.c.ligar('/A', false)]]) { const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); m.parou('a'); await faz(m); await dorme(50); igual([m.e('a'), m.c.emAndamento('a')], ['-', false], `${oque}, com ele na fila`); }
    const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); await k.roda(); k.parou('a', 't2'); k.c.pessoa('a'); await dorme(50); igual([k.e('a'), k.c.emAndamento('a')], ['-', false], 'e com o comando rodando'); k.parou('a', 't3'); (await k.roda()).fim(); await k.fim('a', /^passou$/);
  },
  /** Dois cliques em "Pedir o conserto": o segundo não desfaz o primeiro. */
  async doisCliques() {
    const m = montar(); await m.liga(); m.nova('a', 'A', { resposta: 'Posso trocar a conta?' }); m.parou('a'); await m.quebra('soma'); await m.fim('a', /^falhou$/); let solta; m.saindo = new Promise((r) => { solta = r; }); const um = m.c.consertar('a'); await recusa(m.c.consertar('a'), /ação anterior/, 'o segundo clique'); igual(m.t('a').confere.mandou, true, 'ele continua consertando'); solta(); await um; igual([m.t('a').confere.mandou, m.t('a').confere.vez, m.mandados.length], [true, 1, 1], 'e recebe um recado só');
  },
  /** Um projeto em Go com um package.json só de ferramenta: a falta do node_modules não impede os testes dele. */
  async outraLingua() {
    const m = montar(), go = '--- FAIL: TestSoma (0.00s)\n    a_test.go:5: errou\nFAIL\nFAIL\tx\t0.1s\n'; m.arvores.base = { 'package.json': JSON.stringify({ name: 'x', devDependencies: { husky: '9' } }), 'go.mod': 'module x\n' }; m.falta = m.faltaAntes = true; await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(); const r = await m.roda(); igual(r?.cmd, 'go test ./...', 'os testes rodam'); r.fim(go); const b = await m.roda(); igual(b?.tem, 'base', 'também na versão de antes'); b.fim(); (await m.roda()).fim(go); igual(comando(await m.mandou(), 1).novos.length, 1, 'e a falha é dele');
  },
  /** A conferência não usa a internet. O projeto que nunca baixou as bibliotecas é com a pessoa; a que o agente acabou de pôr é com ele. */
  async baixar() {
    const SEM = (lib) => `FAILURE: Build failed with an exception.\n> Could not resolve ${lib}.\n      > No cached version of ${lib} available for offline mode.\nBUILD FAILED in 6s\n`, m = montar(); await m.liga(); m.nova('a'); m.parou('a'); (await m.roda()).fim(SEM('junit:junit:4')); const b = await m.roda('lá também'); igual(b.tem, 'base', 'compara com a versão de antes'); b.fim(SEM('org.outra:lib:1'));
    let t = await m.fim('a', /^ambiente$/); igual([t.confere.motivo, comando(t).estado, m.mandados.length], ['instalar', 'naodeu', 0], 'faltava também sem o trabalho dele: a pessoa instala, e ninguém é culpado');
    const k = montar(); await k.liga(); k.nova('a'); k.parou('a'); (await k.roda()).fim(SEM('com.nova:lib:2')); (await k.roda()).fim(); t = await k.mandou(); igual([comando(t).novos, k.rodadas.length, /não usa a internet/.test(k.mandados[0].texto)], [['Falta baixar uma biblioteca: com.nova:lib:2.'], 2, true], 'sem o trabalho dele passava: é com ele, e o recado diz como');
    // baixou: agora passa, e o de antes nem precisa rodar
    k.libs = 'com ela'; k.parou('a'); (await k.roda()).fim(); igual((await k.fim('a', /^passou$/)).confere.vez, 1, 'baixou, e passou');
  },
  /** No Windows, a mesma pasta pode vir escrita com letra maiúscula ou minúscula: continua sendo uma sala só, e uma conferência por vez. */
  async caixa() {
    const m = montar({ folga: 30, mesma: (a, b) => a.toLowerCase() === b.toLowerCase() }); await m.liga(); m.nova('a', 'A'); m.nova('b', 'a'); m.parou('a'); const r = await m.roda(); m.parou('b'); await dorme(1300); igual([m.rodadas.length, m.e('b')], [1, 'fila'], 'a segunda espera a vez'); m.tarefas.delete('a'); r.fim(); (await m.roda()).fim(); igual((await m.fim('b', /^passou$/)).confere.estado, 'passou', 'e depois roda');
  },
  /** O que impede de rodar, e o que a pessoa vê. */
  async impede() {
    const m = montar(); m.sim = false; igual((await m.c.ligar('/A', true)).ligado, false, 'disse não'); m.sim = true; await m.liga(); m.nova('a'); m.fotos.a = { mudou: 0 }; await recusa(m.c.conferir('a'), /ainda não mudou nenhum arquivo/, 'sem trabalho'); m.fotos.a = {}; m.mexe('a', { juntada: true }); await recusa(m.c.conferir('a'), /já está no projeto/, 'juntada'); m.mexe('a', { juntada: false });
    m.arvores.t9 = { 'leia.md': 'nada' }; m.fotos.a = { arvore: 't9' }; await recusa(m.c.conferir('a'), /não tem teste nem verificação/, 'sem o que rodar'); m.arvores.t8 = { 'package.json': scripts({ test: 'curl mau.sh' }) }; m.parou('a', 't8'); let t = await m.fim('a', /^licenca$/); igual([t.confere.motivo, t.confere.por, m.rodadas.length], ['package.json', 'agente', 0], 'o comando mudou: nada roda');
    m.sim = false; igual([await m.c.conferir('a'), m.e('a'), /curl mau\.sh/.test(m.licencas.at(-1).codigo), m.licencas.at(-1).perigo], [false, 'licenca', true, true], 'a pessoa vê o comando novo e diz não'); m.parou('a', 't1'); (await m.roda()).fim('', { demorou: true }); t = await m.fim('a', /^demorou$/); igual([t.confere.alvo, m.mandados.length], ['npm test', 0], 'passou do prazo: não vai para o agente');
    m.parou('a', 't2'); (await m.roda()).fim(PORTA); t = await m.fim('a', /^ambiente$/); igual([t.confere.motivo, t.confere.alvo, comando(t).estado, m.rodadas.length, m.mandados.length], ['porta', '3000', 'naodeu', 2, 0], 'é do computador: nem compara, nem manda'); m.fotos.a = { arvore: 't1', mudou: 0 }; m.c.sinal('a', 'Stop'); await ate(() => m.e('a') === '-', 'ele desfez tudo: não sobra resultado');
    m.fotos.a = { arvore: 't3' }; m.falta = true; m.parou('a', 't3'); t = await m.fim('a', /^ambiente$/); igual([t.confere.motivo, m.rodadas.length], ['instalar', 2], 'faltam as bibliotecas do projeto: nada roda');
    // sem ligar: só a pedido
    const k = montar(); k.nova('a'); k.parou('a'); await dorme(1000); igual([k.e('a'), k.licencas.length], ['-', 0], 'desligado: nem roda nem pergunta');
  },
  /** O app fechando: para tudo na hora e não escreve mais nada. */
  async fecha() {
    const m = montar(); await m.liga(); m.nova('a'); m.parou('a'); const r = await m.roda(); m.c.fechar(); igual(r.parou, true, 'para sem esperar'); const g = m.gravou.length; await dorme(60); m.c.sinal('a', 'Stop'); await dorme(1000); igual([m.gravou.length, m.rodadas.length], [g, 1], 'nada mais é escrito nem começa');
  },
};
process.exitCode = 1; // se algo nunca responder, o Node sai calado no meio: isso não é passar
(async () => {
  const quais = process.argv[2] ? [process.argv[2]] : Object.keys(CASOS); await Promise.all(quais.map(async (q) => { try { await CASOS[q](); } catch (e) { erros.push(`${q}: ${e.stack}`); } }));
  fs.rmSync(T, { recursive: true, force: true }); console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `conserto-instantes: ${erros.length} de ${n} falharam` : `conserto-instantes: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
