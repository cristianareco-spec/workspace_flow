// Conserto automático (0.45): o que a tela conta da conferência que o trama faz quando o agente termina. Só regra, sem tela.
// - a situação e a coluna de cada resultado, e quem ainda vence dele (pergunta, permissão, interrupção, conflito, junção);
// - o aviso só no fim, e a fila da pessoa antes da conferência;
// - os fios da teia e o caminho por dentro da tarefa;
// - as frases: título, cor, selo e próximo passo de cada resultado.
// Uso: node --experimental-strip-types --no-warnings tests/conserto-tela-dados-0.45.mjs
import { avisoDe, COLUNAS, contar, emAndamento, exemploAnda, exemplosFrota, ocupada, porColuna, situacao, travada } from '../src/data/frota.ts';
import { abaInicial, entregaSozinho, ondeVai } from '../src/data/frotaFala.ts';
import { montarTeia } from '../src/data/frotaTeia.ts';
import { dizPasso, MEDIDA, montarTarefa } from '../src/data/frotaDentro.ts';
import { camadasDaTarefa } from '../src/data/frotaEspaco.ts';
import { falasDoExemplo, vezAberta } from '../src/data/frotaConversa.ts';
import { confereVale, conferindoAgora, dizAndamento, dizConferencia, dizFala, dizPassoConf, nomeConferencia, porQueNaoRoda, quebrou, seloDe, tempoPasso } from '../src/data/conserto.ts';
const erros = []; let feitas = 0; const ok = (c, m) => { feitas++; if (!c) erros.push(m); };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`);
const AGORA = 10_000_000, cheio = { arquivos: 2, mais: 5, menos: 1 };
const T = (p = {}) => ({ id: 'a', root: '/p', raiz: '/p', projeto: 'loja', titulo: 'Pix', pedido: 'x', agente: 'claude', ramo: 'trama/x', base: 'main', criada: 0, viva: true, atividade: 'parado', desde: AGORA - 9000, ultimoSinal: AGORA - 9000, turnos: 1, mudou: cheio, retrato: 'r1', arquivos: [{ arquivo: 'src/a.ts', mais: 5, menos: 1, novo: false }], ...p });
const F = (p = {}) => ({ cmd: 'npm test', tipo: 'teste', estado: 'falhou', ms: 3200, codigo: 1, resumo: '2 testes falharam', fim: 'AssertionError', novos: ['soma: esperava 5, veio 6', 'total: esperava 1, veio 2'], nNovos: 2, velhos: [], nVelhos: 0, ...p });
const C = (estado, p = {}) => ({ estado, vez: 0, de: 3, retrato: 'r1', em: AGORA - 500, passos: /^(?:falhou|desistiu)$/.test(estado) ? [{ cmd: 'npm run lint', tipo: 'lint', estado: 'passou', ms: 900 }, F()] : [], ...p });
const com = (estado, p, t) => T({ confere: C(estado, p), ...t });
const S = (t) => { const s = situacao(t, AGORA); return `${s.id}/${s.coluna}/${s.precisa ? 'precisa' : 'anda'}/${s.tom}`; }, texto = (t) => situacao(t, AGORA).texto;
const CURSO = ['fila', 'preparando', 'rodando'], FIM = ['passou', 'antes', 'duvida', 'licenca', 'ambiente', 'demorou', 'nada', 'parou'];

/* ---------- a situação ---------- */
for (const e of CURSO) igual(S(com(e)), 'conferencia/validando/anda/vivo', `${e}: o trama confere, e a vez não é da pessoa`);
igual(S(com('fila', { retrato: '' })), 'conferencia/validando/anda/vivo', 'na fila ainda não há foto do trabalho');
igual(S(com('rodando', {}, { viva: false })), 'conferencia/validando/anda/vivo', 'com o agente fechado, a conferência segue');
igual(texto(com('rodando')), 'O trama está conferindo', 'diz quem confere');
for (const e of FIM) igual(S(com(e)), 'revisar/revisao/precisa/vivo', `${e}: a vez é da pessoa, como sempre foi`);
for (const e of ['falhou', 'desistiu']) {
  igual(S(com(e)), 'quebrou/revisao/precisa/erro', `${e}: falhou por causa do trabalho`);
  igual(S(com(e, {}, { retrato: 'r2' })), 'revisar/revisao/precisa/vivo', `${e}, e o trabalho mudou depois: o resultado velho não manda na situação`);
  igual(S(com(e, { retrato: '' })), 'quebrou/revisao/precisa/erro', `${e} sem a impressão do trabalho: na dúvida, vale`);
  igual(S(com(e, {}, { viva: false })), 'quebrou/revisao/precisa/erro', `${e} com o agente fechado`);
}
// a falha voltou para o agente
igual(S(com('falhou', { mandou: true, vez: 1 })), 'trabalhando/construindo/anda/vivo', 'o recado está a caminho: ninguém precisa da pessoa');
igual(texto(com('falhou', { mandou: true, vez: 1 })), 'Consertando o que falhou', 'primeira volta, sem conta');
igual(texto(com('falhou', { mandou: true, vez: 2 })), 'Consertando de novo (2 de 3)', 'da segunda em diante, com a conta');
igual(S(com('falhou', { mandou: true, vez: 1 }, { atividade: 'trabalhando' })), 'trabalhando/construindo/anda/vivo', 'consertando');
igual(texto(com('falhou', { mandou: true, vez: 3 }, { atividade: 'trabalhando' })), 'Consertando de novo (3 de 3)', 'consertando pela terceira vez');
igual(S(com('falhou', { mandou: true, vez: 1 }, { atividade: 'conferindo' })), 'conferindo/validando/anda/vivo', 'o próprio agente roda os testes no meio do conserto');
igual(texto(com('falhou', {}, { atividade: 'trabalhando' })), 'Trabalhando', 'depois de um recado da pessoa, é trabalho dela');
// o que vence a conferência
igual(S(com('falhou', { mandou: true }, { atividade: 'permissao', antes: 'trabalhando', permissao: { id: '1', ferramenta: 'Bash', oque: 'rodar um comando', texto: 'rm x', motivo: '', perigo: '', sempre: false, em: 1 } })).split('/')[0], 'permissao', 'pedido de permissão vence');
igual(S(com('falhou', { mandou: true }, { atividade: 'pergunta', pergunta: 'Qual?' })).split('/')[0], 'pergunta', 'pergunta vence');
igual(S(com('falhou', { mandou: true }, { atividade: 'falhou', falha: 'Limite.' })).split('/')[0], 'falhou', 'o agente parou por um erro dele');
igual(S(com('falhou', { mandou: true }, { atividade: 'trabalhando', viva: false })).split('/')[0], 'parou', 'o agente fechou no meio do conserto');
igual(S(com('falhou', { mandou: true }, { interrompida: true })).split('/')[0], 'interrompida', 'a pessoa interrompeu');
for (const e of ['falhou', 'rodando', 'passou']) igual(S(com(e, {}, { conflito: ['a.ts'] })).split('/')[0], 'conflito', `conflito ao juntar vence ${e}`);
igual(S(com('falhou', {}, { juntada: { em: 1, commit: 'x' }, viva: false })), 'pronta/pronto/anda/ok', 'já está no projeto');
igual(S(T({ mudou: { arquivos: 0, mais: 0, menos: 0 } })).split('/')[0], 'respondeu', 'sem conferência, tudo como antes');

/* ---------- nota do cartão, conta e ordem ---------- */
const nota = (p, t) => situacao(com(p.estado ?? 'desistiu', p, t), AGORA).nota;
igual(nota({ motivo: 'limite' }), '2 testes falharam. O agente tentou 3 vezes.', 'nota: o limite');
igual(nota({ motivo: 'igual' }), '2 testes falharam. A mesma falha voltou depois do conserto.', 'nota: a mesma falha');
igual(nota({ motivo: 'parado' }), '2 testes falharam. O agente não mudou nada.', 'nota: ele não mudou nada');
igual(nota({ estado: 'falhou', motivo: 'pergunta' }), '2 testes falharam. O agente fez uma pergunta.', 'nota: ele perguntou');
igual(nota({ estado: 'falhou', motivo: 'fechado' }, { viva: false }), '2 testes falharam. O agente está fechado.', 'nota: ele fechou');
igual(nota({ estado: 'falhou', motivo: 'fechado' }), '2 testes falharam.', 'nota: ele já abriu de novo, e não está mais fechado');
igual(nota({ estado: 'falhou', motivo: 'digitando' }), '2 testes falharam. Há um texto seu sem enviar no terminal.', 'nota: a pessoa estava escrevendo no terminal'); igual(nota({ estado: 'falhou', motivo: 'noTerminal' }), '2 testes falharam. Pode haver algo seu aberto no terminal.', 'nota: um menu aberto, ou um texto que não dá para ver');
igual(nota({ estado: 'falhou', motivo: 'meio' }), '2 testes falharam. O agente parou no meio do conserto.', 'nota: ele parou no meio');
igual([nota({ motivo: 'limite', quem: 'codex' }), nota({ motivo: 'parado', quem: 'codex' })], ['2 testes falharam. O agente anterior tentou 3 vezes.', '2 testes falharam. O agente anterior não mudou nada.'], 'nota: quem fez isso foi o agente de antes, e não o que assumiu');
igual(['pergunta', 'fechado', 'naoFoi', 'digitando', 'noTerminal', 'meio'].map((motivo) => nota({ estado: 'falhou', motivo, quem: 'codex' }, { viva: false })), Array(6).fill('2 testes falharam.'), 'nota: o que era do agente de antes não vale para quem assumiu');
igual(nota({ estado: 'falhou', motivo: 'naoFoi', texto: 'x' }), '2 testes falharam. O recado não chegou ao agente.', 'nota: o recado não chegou');
igual(nota({ estado: 'falhou', motivo: 'falhou' }), '2 testes falharam.', 'nota: automático desligado, só o que falhou');
igual(nota({ estado: 'falhou', motivo: 'falhou', passos: [F({ resumo: '1 erro de tipo', tipo: 'tipos' }), F({ estado: 'antes', nNovos: 0, resumo: 'O projeto não monta' }), F()] }), '1 erro de tipo. 2 testes falharam.', 'nota: só o que o trabalho quebrou');
igual(nota({ estado: 'falhou', motivo: 'falhou', passos: [F({ resumo: '3 testes falharam', nNovos: 2, nVelhos: 1 })] }), '3 testes falharam, 2 por causa deste trabalho.', 'nota: separa o que já falhava');
igual(nota({ estado: 'falhou', motivo: 'falhou', passos: [] }), undefined, 'nota: sem passo guardado, nenhuma');
{ const l = [T({ id: 'r', criada: 5 }), com('rodando', {}, { id: 'c', criada: 4 }), com('falhou', {}, { id: 'q', criada: 1 }), com('falhou', { mandou: true, vez: 1 }, { id: 'm', criada: 2 })];
  igual(contar(l, AGORA), { trabalhando: 2, precisam: 1, revisar: 1, prontas: 0 }, 'conferindo e consertando contam como trabalho; a falha espera a pessoa');
  const col = Object.fromEntries(porColuna(l, AGORA).map((c) => [c.id, c.tarefas.map((t) => t.id).join()]));
  igual(col, { construindo: 'm', validando: 'c', revisao: 'q,r', pronto: '' }, 'a que falhou vem primeiro na revisão'); }
ok(travada(situacao(com('falhou'), AGORA)) && !travada(situacao(com('passou'), AGORA)), 'falhou é decisão da pessoa, e pronta para revisar não trava');

/* ---------- quem segura o fechar e a atualização ---------- */
ok(!emAndamento(com('rodando')) && ocupada(com('rodando')) && ocupada(com('fila', { retrato: '' })), 'o agente parou, mas a conferência ainda roda');
ok(ocupada(com('falhou', { mandou: true })) && !ocupada(com('falhou')) && !ocupada(com('passou')) && !ocupada(T()), 'a caminho do conserto segura; resultado pronto, não');
ok(!ocupada(com('falhou', { mandou: true }, { viva: false })) && !ocupada(com('falhou', { mandou: true }, { interrompida: true })) && !ocupada(com('rodando', {}, { juntada: { em: 1, commit: 'x' } })), 'com o agente fechado, interrompido ou já no projeto, não prende o app');
ok(ocupada(T({ atividade: 'trabalhando' })), 'agente trabalhando continua segurando');

/* ---------- o aviso ---------- */
const aviso = (t, antes) => { const a = avisoDe(t, antes, AGORA); return a && `${a.tone}: ${a.body}`; };
for (const e of CURSO) igual(aviso(com(e), 'trabalhando'), null, `${e}: nada a avisar ainda`);
igual(aviso(com('falhou', { mandou: true, vez: 1 }), 'conferencia'), null, 'a falha voltou para o agente: a pessoa não é chamada');
igual(aviso(com('passou'), 'conferencia'), 'ok: Conferido. Pronto para você revisar.', 'passou');
igual(aviso(com('antes'), 'conferencia'), 'ok: Nada novo falhou. Pronto para você revisar.', 'o que falha já falhava');
for (const motivo of ['env', 'antes', 'semResposta']) igual(aviso(com('duvida', { motivo }), 'conferencia'), 'ok: Não deu para saber se quebrou. Pronto para você revisar.', `não deu para saber (${motivo}): o aviso não promete que está tudo bem`);
igual(aviso(com('passou', { instavel: true }), 'conferencia'), 'ok: Passou, mas falha às vezes. Pronto para você revisar.', 'passou só na segunda vez');
igual(aviso(com('passou', { atalhos: [{ id: 'teste', arquivo: 'a.test.ts' }] }), 'conferencia'), 'ok: Passou, mas mexeu no teste. Pronto para você revisar.', 'passou mexendo no teste');
igual(aviso(com('licenca'), 'conferencia'), 'ok: Falta permitir a conferência. Pronto para você revisar.', 'falta a licença');
igual(aviso(com('passou', {}, { retrato: 'r2' }), 'conferencia'), 'ok: Pronto para você revisar', 'resultado de outro trabalho não entra no aviso');
igual(aviso(T(), 'trabalhando'), 'ok: Pronto para você revisar', 'sem conferência, o aviso de sempre');
igual(aviso(com('desistiu', { motivo: 'limite' }), 'conferencia'), 'erro: A conferência falhou. 2 testes falharam. O agente tentou 3 vezes.', 'desistiu');
igual(aviso(com('falhou', { motivo: 'falhou' }), 'quebrou'), null, 'não avisa duas vezes');

/* ---------- a fila da pessoa vem antes ---------- */
for (const antes of ['trabalhando', 'conferindo', 'abrindo', 'permissao', 'pergunta', 'sem_sinal']) ok(entregaSozinho(antes, 'conferencia'), `${antes} → conferencia: a vez acabou bem, a fila vai antes de conferir`);
ok(!entregaSozinho(undefined, 'conferencia') && !entregaSozinho('revisar', 'conferencia') && !entregaSozinho('quebrou', 'conferencia') && !entregaSozinho('interrompida', 'conferencia'), 'conferir por um clique não solta a fila');
ok(!entregaSozinho('conferencia', 'revisar') && !entregaSozinho('conferencia', 'quebrou') && !entregaSozinho('trabalhando', 'quebrou'), 'o fim da conferência não é fim de vez do agente');
igual(['conferencia', 'quebrou'].map((id) => ondeVai({}, { id })), ['agora', 'agora'], 'conferindo ou com falha, o recado da pessoa vai na hora');
igual(ondeVai({}, situacao(com('falhou', { mandou: true, vez: 1 }), AGORA)), 'fila', 'com a falha a caminho, o recado dela espera a vez');
igual([abaInicial({ viva: true }, { id: 'conferencia', precisa: false }, 'conversa'), abaInicial({ viva: true }, { id: 'conferencia', precisa: false }, 'terminal'), abaInicial({ viva: true }, { id: 'quebrou', precisa: true }, 'conversa')], ['resumo', 'resumo', 'resumo'], 'a conferência mora no resumo');

/* ---------- a teia ---------- */
const fio = (t) => montarTeia([t], { propostas: [], agora: AGORA, alturas: new Map(), movidos: {} }).fios.find((f) => f.target === 't:a').data;
igual(fio(com('rodando')), { jeito: 'corre', vivo: true, pulso: AGORA - 500, volta: true }, 'conferindo: a luz volta para o projeto');
igual(fio(com('falhou')), { jeito: 'erro', tarefa: 'a' }, 'falhou: o fio arrebenta');
igual(fio(com('falhou', { mandou: true, vez: 1 })).jeito, 'corre', 'consertando: a luz vai para o agente');
igual(fio(com('passou')).jeito, 'revisar', 'conferido: pronto para a pessoa');

/* ---------- por dentro da tarefa ---------- */
const op = { agora: AGORA, alturas: new Map() }, passos = [{ n: 1, tipo: 'voce', alvo: '', em: 1 }, { n: 2, tipo: 'editou', alvo: 'a.ts', em: 2, ok: true }];
const dentro = (t) => { const x = montarTarefa({ ...t, passos }, op), j = (a, b) => { const f = x.fios.find((y) => y.source === a && y.target === b); return f && `${f.data.jeito}${f.data.vivo ? ' vivo' : ''}${f.data.volta ? ' volta' : ''}`; }; return { x, nos: x.nos.map((n) => n.type).filter((k) => k !== 'passo').join(), a: j('mudou', 'confere'), b: j('confere', 'entrega'), c: j('mudou', 'entrega') }; };
{ const d = dentro(T()); igual([d.nos, d.a, d.b, d.c], ['pedido,mudou,entrega,terminal', undefined, undefined, 'revisar'], 'sem conferência, o caminho de sempre'); }
for (const [t, a, b, m] of [
  [com('fila', { retrato: '' }), 'corre vivo', 'parado', 'na fila'], [com('rodando'), 'corre vivo', 'parado', 'rodando'], [com('passou'), 'passou', 'revisar', 'passou'], [com('antes'), 'passou', 'revisar', 'já falhava'], [com('duvida', { motivo: 'env' }), 'passou', 'revisar', 'não deu para saber'],
  [com('falhou'), 'passou', 'erro', 'falhou'], [com('falhou', { mandou: true, vez: 1 }), 'corre vivo volta', 'parado', 'voltou para o agente'], [com('falhou', { mandou: true, vez: 1 }, { atividade: 'trabalhando' }), 'corre vivo volta', 'parado', 'consertando'],
  [com('licenca'), 'parado', 'revisar', 'sem licença'], [com('passou', {}, { retrato: 'r2' }), 'parado', 'revisar', 'mudou depois'], [com('passou', {}, { juntada: { em: 1, commit: 'x' }, viva: false }), 'passou', 'feito', 'já no projeto'],
]) {
  const d = dentro(t); igual([d.a, d.b, d.c], [a, b, undefined], `por dentro, ${m}`);
  const no = (k) => d.x.nos.find((n) => n.type === k), y = (k) => no(k).position.y; ok(no('confere') && y('mudou') + no('mudou').data.altura < y('confere') && y('confere') + no('confere').data.altura < y('entrega') && no('confere').position.x === no('mudou').position.x, `por dentro, ${m}: um embaixo do outro, sem encostar`);
  ok(MEDIDA.confere > 0 && new Set(d.x.fios.map((f) => f.id)).size === d.x.fios.length && d.x.fios.every((f) => d.x.nos.some((n) => n.id === f.source) && d.x.nos.some((n) => n.id === f.target)), `por dentro, ${m}: fios inteiros`);
}
igual(camadasDaTarefa(montarTarefa({ ...com('rodando'), passos }, op).nos, false).map((c) => c.join()), ['p:1,p:2,mudou,confere,entrega', 'mudou,confere,entrega', 'entrega'], 'a câmera mostra a conferência junto da entrega');
// o recado do trama não é da pessoa, e começa uma vez nova
igual([dizPasso({ n: 1, tipo: 'conserta', alvo: '', em: 1 }), dizPasso({ n: 1, tipo: 'voce', alvo: '', em: 1 })], ['O trama pediu o conserto', 'Você pediu'], 'quem pediu');
igual(vezAberta([...passos, { n: 3, tipo: 'terminou', alvo: '', em: 3 }, { n: 4, tipo: 'conserta', alvo: '', em: 4 }, { n: 5, tipo: 'leu', alvo: 'a.ts', em: 5 }]).map((p) => p.n), [5], 'a vez do conserto começa no recado do trama');

/* ---------- as frases ---------- */
igual([tempoPasso(300), tempoPasso(3200), tempoPasso(60_000), tempoPasso(83_400), tempoPasso(59_700)], ['menos de 1 s', '3 s', '1 min', '1 min 23 s', '1 min'], 'quanto durou');
igual([dizAndamento(C('fila')), dizAndamento(C('preparando')), dizAndamento(C('preparando', { copiados: 1200 })), dizAndamento(C('rodando', { passos: [{ cmd: 'npm run lint', tipo: 'lint', estado: 'passou' }, { cmd: 'npm test', tipo: 'teste', estado: 'rodando' }] })), dizAndamento(C('rodando', { antes: true, passos: [F()] })), dizAndamento(C('rodando', { denovo: true, passos: [F({ estado: 'rodando' })] })), dizAndamento(C('rodando'))],
  ['Na fila para conferir', 'Preparando uma cópia à parte', 'Copiando 1.200 arquivos', 'Rodando npm test', 'Comparando com a versão sem este trabalho', 'Rodando de novo o que falhou, para ter certeza', 'Conferindo'], 'o que ele faz agora');
igual(['tipos', 'lint', 'teste', 'build', 'geral', 'outro'].map((t) => nomeConferencia(t)), ['Tipos', 'Escrita', 'Testes', 'Montagem', 'Geral', 'Geral'], 'nome de cada conferência');
igual([{ estado: 'espera' }, { estado: 'rodando' }, { estado: 'passou', ms: 3200 }, { estado: 'passou' }, F(), F({ nVelhos: 3, nNovos: 1, resumo: '4 testes falharam' }), F({ estado: 'antes', nNovos: 0, nVelhos: 1, resumo: '1 teste falhou' }), { estado: 'pulou' }, { estado: 'demorou' }, { estado: 'falhou' }].map(dizPassoConf),
  ['Na fila', 'Rodando', 'Passou em 3 s', 'Passou', '2 testes falharam', '4 testes falharam, 1 por causa deste trabalho', '1 teste falhou, e já falhava antes', 'Não rodou: outra falhou antes', 'Demorou demais', 'Falhou'], 'cada passo em palavras');
{ const velha = (p) => F({ nNovos: 0, novos: [], nVelhos: 1, resumo: '1 teste falhou', ...p });
  igual([velha({ estado: 'duvida', motivo: 'env' }), velha({ estado: 'duvida', motivo: 'antes' }), velha({ estado: 'duvida', motivo: 'semResposta', nVelhos: 0, vistas: ['soma'], nVistas: 1 }), { estado: 'duvida', motivo: 'semResposta' }].map(dizPassoConf),
    ['1 teste falhou, e falha também sem este trabalho', '1 teste falhou, e falha também sem este trabalho', '1 teste falhou, e não deu para ver se já falhava antes', 'Falhou, e não deu para ver se já falhava antes'], 'passo sem certeza: não acusa e não absolve');
  igual([['programa', 'pytest'], ['programa', ''], ['porta', '4173'], ['porta', ''], ['memoria', ''], ['disco', ''], ['instalar', ''], ['outra', '']].map(([motivo, alvo]) => dizPassoConf(F({ estado: 'naodeu', motivo, alvo }))),
    ['Falta o programa pytest', 'Falta um programa neste computador', 'A porta 4173 está ocupada', 'Uma porta está ocupada', 'Faltou memória para conferir', 'Falta espaço no computador', 'Faltam as bibliotecas do projeto', 'Não deu para conferir'], 'passo que não rodou por causa deste computador');
  igual([dizPassoConf({ estado: 'pulou', motivo: 'parou' }), dizPassoConf({ estado: 'passou', ms: 3200, instavel: true })], ['Não rodou', 'Passou na segunda vez'], 'parou antes dele, e passou na outra vez'); }
const diz = (t) => { const d = dizConferencia(t, 'Claude Code'); return d && [d.tom, d.titulo, d.texto]; };
igual(diz(T()), null, 'nunca conferida');
igual(diz(com('passou')), ['ok', 'A conferência passou', 'O trama rodou tudo com este trabalho, e nada falhou.'], 'passou');
igual(diz(com('passou', { vez: 2 })), ['ok', 'A conferência passou', 'O Claude Code consertou o que falhava, e agora nada falha.'], 'passou depois do conserto');
igual(diz(com('antes')), ['ok', 'Nada novo falhou', 'O que falha também falha sem este trabalho.'], 'antes');
igual(diz(com('antes', { instavel: true })), ['ok', 'Nada novo falhou', 'O que falha também falha sem este trabalho. Um teste falhou uma vez e passou na outra.'], 'antes, com um teste que falha às vezes');
// falta o .env, ou a versão de antes não respondeu: não dá para dizer que não quebrou
igual(diz(com('duvida', { motivo: 'env', env: true })), ['atencao', 'Não deu para saber se algo quebrou', 'O que falha também falha sem este trabalho. Pode ser a falta do seu .env, que não vai para a conferência.'], 'sem o .env, não promete que está tudo bem');
igual(diz(com('duvida', { motivo: 'antes' })), ['atencao', 'Não deu para saber se algo quebrou', 'O que falha também falha sem este trabalho, e pode esconder outra falha.'], 'a falha velha pode esconder uma nova');
igual(diz(com('duvida', { motivo: 'semResposta' })), ['atencao', 'Não deu para saber se algo quebrou', 'Falhou, e o trama não conseguiu ver se já falhava antes.'], 'a versão de antes não respondeu');
igual(diz(com('passou', { instavel: true, vez: 1 })), ['atencao', 'Passou, mas falha às vezes', 'Um teste falhou uma vez e passou na outra, sem ninguém mudar nada.'], 'passou sem ninguém consertar');
igual(diz(com('passou', { vez: 1, atalhos: [{ id: 'teste', arquivo: 'a.test.ts' }] })), ['atencao', 'Passou, mas olhe antes', 'Para passar, o Claude Code mexeu no que confere o trabalho.'], 'passou com atalho');
{ const atalhos = [{ id: 'teste', arquivo: 'a.test.ts' }];
  igual(diz(com('passou', { atalhos, instavel: true })), ['atencao', 'Passou, mas olhe antes', 'Para passar, o Claude Code mexeu no que confere o trabalho. Um teste também falha às vezes.'], 'atalho, e um teste que falha às vezes');
  igual(diz(com('antes', { atalhos })), ['atencao', 'Nada novo falhou, mas olhe antes', 'O que falha também falha sem este trabalho. O Claude Code mexeu no que confere o trabalho.'], 'com falha velha, não diz que passou');
  igual(diz(com('duvida', { motivo: 'semResposta', atalhos })), ['atencao', 'Não deu para saber se algo quebrou', 'Falhou, e o trama não conseguiu ver se já falhava antes. O Claude Code mexeu no que confere o trabalho.'], 'dúvida e atalho'); }
igual(diz(com('desistiu', { motivo: 'limite', vez: 3 })), ['erro', 'A conferência falhou', 'O Claude Code tentou 3 vezes e ainda falha. Veja o que falta e decida.'], 'limite');
igual(diz(com('desistiu', { motivo: 'igual' })), ['erro', 'A conferência falhou', 'A mesma falha voltou depois do conserto. O trama parou de pedir.'], 'igual');
igual(diz(com('desistiu', { motivo: 'parado' })), ['erro', 'A conferência falhou', 'O Claude Code respondeu sem mudar nada, e a falha continua.'], 'parado');
igual(diz(com('falhou', { motivo: 'pergunta' })), ['erro', 'A conferência falhou', 'O Claude Code terminou com uma pergunta. Responda, ou peça o conserto.'], 'pergunta');
igual(diz(com('falhou', { motivo: 'fechado' }, { viva: false })), ['erro', 'A conferência falhou', 'O Claude Code está fechado. Peça o conserto, e ele abre de novo.'], 'fechado');
igual(diz(com('falhou', { motivo: 'fechado' })), ['erro', 'A conferência falhou', 'A falha ainda não foi para o Claude Code. Peça o conserto.'], 'estava fechado, e já abriu');
igual(diz(com('falhou', { motivo: 'noTerminal' })), ['erro', 'A conferência falhou', 'Pode haver um texto seu sem enviar, ou um menu aberto, no terminal do Claude Code. Veja lá, e peça o conserto.'], 'um menu aberto no terminal');
igual(diz(com('falhou', { motivo: 'digitando' })), ['erro', 'A conferência falhou', 'Há um texto seu sem enviar no terminal do Claude Code. Envie ou apague, e peça o conserto.'], 'a pessoa escrevia no terminal');
for (const [m, mais] of [['o programa fechou', { viva: false }], ['o limite do plano acabou', { atividade: 'falhou', falha: 'Limite.' }], ['a pessoa interrompeu', { interrompida: true }]]) igual(diz(com('falhou', { motivo: 'meio', vez: 1 }, mais)), ['erro', 'A conferência falhou', 'O Claude Code parou no meio do conserto. Peça o conserto de novo.'], `parou no meio: ${m}`);
// passou a tarefa: quem fez aquilo foi o agente de antes
for (const [motivo, texto] of [['limite', 'O Codex tentou 3 vezes e ainda falha.'], ['igual', 'A mesma falha voltou depois do conserto.'], ['parado', 'O Codex respondeu sem mudar nada, e a falha continua.'], ...['pergunta', 'fechado', 'naoFoi', 'digitando', 'noTerminal', 'meio', 'falhou'].map((m) => [m, 'Isto quebrou com o trabalho do Codex.'])])
  igual(diz(com(/^(?:limite|igual|parado)$/.test(motivo) ? 'desistiu' : 'falhou', { motivo, quem: 'codex' })), ['erro', 'A conferência falhou', `${texto} Peça o conserto, e a falha vai para o Claude Code.`], `passou a tarefa: ${motivo}`);
igual([diz(com('passou', { quem: 'codex', vez: 1 }))[2], diz(com('passou', { quem: 'codex', atalhos: [{ id: 'teste', arquivo: 'a' }] }))[2]], ['O Codex consertou o que falhava, e agora nada falha.', 'Para passar, o Codex mexeu no que confere o trabalho.'], 'o crédito e o atalho são de quem fez');
// com o agente trabalhando não há botão: a tela diz o fato, e não manda fazer nada
for (const atividade of ['abrindo', 'trabalhando', 'conferindo', 'permissao', 'pergunta']) {
  for (const [e, p] of [['passou', {}], ['antes', {}], ['duvida', { motivo: 'env' }], ['falhou', { motivo: 'pergunta' }], ['desistiu', { motivo: 'limite' }]]) for (const retrato of ['r1', 'r2'])
    igual(diz(com(e, p, { atividade, retrato })), ['neutro', 'Este resultado é de antes', 'O Claude Code voltou a trabalhar depois desta conferência.'], `${atividade}, ${e}: só o fato`);
  for (const e of ['licenca', 'ambiente', 'demorou', 'nada', 'parou']) igual(diz(com(e, { motivo: e === 'licenca' ? 'package.json' : '' }, { atividade })), ['neutro', 'Este trabalho ainda não foi conferido', 'O Claude Code está trabalhando agora.'], `${atividade}, ${e}: sem ordem que não dá para cumprir`);
  igual(diz(com('falhou', { mandou: true, vez: 1 }, { atividade }))[1], 'O Claude Code está consertando', `${atividade}: consertando continua dizendo que conserta`);
}
igual(diz(com('falhou', { motivo: 'limite' }, { atividade: 'trabalhando', viva: false }))[1], 'A conferência falhou', 'ele fechou: os botões voltam, e a frase também');
// já está no projeto: só o que aconteceu
{ const juntada = { em: 1, commit: 'x' }, la = (e, p, t) => diz(com(e, p, { juntada, viva: false, ...t })), falhou = ['erro', 'A conferência falhou', 'O trabalho entrou no projeto com esta falha.'], sem = (texto) => ['neutro', 'Entrou no projeto sem conferência', texto], mudou = ['neutro', 'Mudou depois da última conferência', 'O trabalho entrou no projeto sem conferir de novo.'];
  igual([la('passou'), la('antes'), la('duvida', { motivo: 'antes' })?.[1]], [['ok', 'A conferência passou', 'O trama rodou tudo com este trabalho, e nada falhou.'], ['ok', 'Nada novo falhou', 'O que falha também falha sem este trabalho.'], 'Não deu para saber se algo quebrou'], 'no projeto: o resultado que valia continua valendo');
  for (const motivo of ['limite', 'igual', 'parado', 'pergunta', 'fechado', 'naoFoi', 'digitando', 'noTerminal', 'meio', 'falhou']) igual(la('falhou', { motivo }), falhou, `no projeto, ${motivo}: nenhuma ordem que não dá mais para cumprir`);
  for (const e of ['passou', 'antes', 'duvida', 'falhou', 'desistiu']) { igual(la(e, {}, { juntada: { ...juntada, outra: true } }), mudou, `no projeto, ${e}: a versão que entrou não é a conferida`); igual(la(e, {}, { retrato: 'r2' }), la(e), `no projeto, ${e}: quem compara as versões é o motor, e salvar o mesmo texto de novo não conta`); }
  const junto = { juntada: { ...juntada, junto: true } }, sozinho = ['neutro', 'Conferido antes de entrar', 'O projeto já tinha recebido outro trabalho, e os dois juntos não foram conferidos.'];
  igual([la('passou', {}, junto), la('antes', {}, junto)], [sozinho, sozinho], 'conferido sozinho, e entrou com outro trabalho'); for (const [e, p] of [['falhou', {}], ['duvida', { motivo: 'env' }], ['passou', { atalhos: [{ id: 'teste', arquivo: 'x' }] }], ['licenca', {}]]) igual(la(e, p, junto), la(e, p), `${e}: o que já era aviso continua igual`);
  igual([la('licenca', { motivo: 'package.json', por: 'agente' }), la('ambiente', { motivo: 'instalar' }), la('demorou', { alvo: 'npm test' }), la('nada'), la('parou', { motivo: 'fechou' }), la('rodando')],
    [sem('Faltava a sua permissão para rodar os comandos.'), sem('Não deu para conferir neste computador.'), sem('O comando passou de 10 minutos, e o trama parou.'), sem('O projeto não tinha teste nem verificação ligados.'), sem('A conferência não terminou.'), sem('A conferência não terminou.')], 'no projeto sem conferência: por quê');
  igual([la('passou', { atalhos: [{ id: 'apagou', arquivo: 'x' }] }), la('antes', { atalhos: [{ id: 'teste', arquivo: 'x' }] })], [['atencao', 'Passou, mas apagou um teste', 'Para passar, o Claude Code mexeu no que confere o trabalho.'], ['atencao', 'Nada novo falhou, mas mexeu no teste', 'O que falha também falha sem este trabalho. O Claude Code mexeu no que confere o trabalho.']], 'no projeto com atalho: o fato, sem "olhe antes"'); }
igual(diz(com('falhou', { motivo: 'naoFoi', texto: 'O agente não respondeu.' })), ['erro', 'A conferência falhou', 'O recado não chegou ao Claude Code. Peça o conserto de novo.'], 'não chegou');
igual(diz(com('falhou', { motivo: 'falhou' })), ['erro', 'A conferência falhou', 'Isto quebrou com este trabalho.'], 'falhou');
igual(diz(com('falhou', { mandou: true, vez: 1 })), ['vivo', 'O Claude Code está consertando', 'O trama mandou a falha para ele, e confere de novo no fim.'], 'consertando');
igual(diz(com('falhou', { mandou: true, vez: 2 })), ['vivo', 'O Claude Code está consertando', 'Volta 2 de 3. O trama confere de novo no fim.'], 'consertando de novo');
igual(diz(com('rodando')), ['vivo', 'O trama está conferindo', 'Conferindo'], 'conferindo');
igual(diz(com('licenca', { motivo: '' })), ['atencao', 'Falta a sua permissão', 'Veja os comandos e permita uma vez neste projeto.'], 'licença');
igual(diz(com('licenca', { motivo: 'package.json', por: 'agente' })), ['atencao', 'Os comandos da conferência mudaram', 'O Claude Code mexeu em package.json, que decide o que eles fazem. Veja antes de permitir.'], 'licença com o comando mudado pelo agente');
igual(diz(com('licenca', { motivo: 'package.json', por: 'agente', quem: 'codex' }))[2], 'O Codex mexeu em package.json, que decide o que eles fazem. Veja antes de permitir.', 'licença: quem mexeu foi o agente de antes');
igual(diz(com('licenca', { motivo: 'package.json', por: 'projeto' })), ['atencao', 'Os comandos da conferência mudaram', 'O package.json do projeto mudou desde a sua permissão. Veja antes de permitir.'], 'licença: foi a pessoa que mudou, e o agente não leva a culpa');
igual(diz(com('licenca', { motivo: 'package.json' })), ['atencao', 'Os comandos da conferência mudaram', 'O package.json do projeto mudou desde a sua permissão. Veja antes de permitir.'], 'licença: sem saber quem mudou, não acusa ninguém');
igual(diz(com('ambiente', { motivo: 'instalar' })), ['atencao', 'Faltam as bibliotecas do projeto', 'Instale as bibliotecas na pasta do projeto e confira de novo.'], 'bibliotecas');
igual(diz(com('ambiente', { motivo: 'programa', alvo: 'pytest' })), ['atencao', 'Falta o programa pytest', 'Instale neste computador e confira de novo.'], 'programa');
igual(diz(com('ambiente', { motivo: 'programa', alvo: '' }))[1], 'Falta um programa neste computador', 'programa sem nome');
igual(diz(com('ambiente', { motivo: 'porta', alvo: '4173' })), ['atencao', 'A porta 4173 está ocupada', 'Feche o que usa esta porta e confira de novo.'], 'porta');
igual(diz(com('ambiente', { motivo: 'disco' })), ['atencao', 'Falta espaço no computador', 'Libere espaço e confira de novo. A conferência usa uma cópia das bibliotecas.'], 'disco');
igual(diz(com('ambiente', { motivo: 'memoria' })), ['atencao', 'Faltou memória para conferir', 'Feche outros programas e confira de novo.'], 'memória');
igual(diz(com('demorou', { alvo: 'npm test' })), ['atencao', 'A conferência demorou demais', 'O trama parou npm test depois de 10 minutos.'], 'demorou');
igual(diz(com('nada')), ['neutro', 'Nada para rodar neste projeto', 'Ele não tem teste nem verificação ligados.'], 'nada');
igual(diz(com('parou', { motivo: 'fechou' })), ['neutro', 'A conferência parou no meio', 'O trama fechou antes de ela terminar.'], 'parou');
igual(diz(com('parou', { texto: 'ENOENT: no such file or directory' })), ['neutro', 'A conferência não terminou', 'Não achei o arquivo ou a pasta. Ela pode ter mudado de lugar.'], 'parou por um erro, sem texto técnico');
igual(diz(com('parou', {}))[2], 'Tente de novo em instantes.', 'parou sem motivo');
igual(diz(com('passou', {}, { retrato: 'r2' })), ['neutro', 'O trabalho mudou depois da conferência', 'Confira de novo para o resultado valer.'], 'resultado velho');
igual(diz(com('falhou', {}, { retrato: 'r2' }))[1], 'O trabalho mudou depois da conferência', 'falha velha');
igual(diz(com('duvida', { motivo: 'env' }, { retrato: 'r2' }))[1], 'O trabalho mudou depois da conferência', 'dúvida velha');
// selo do cartão
const selo = (t) => { const s = seloDe(t); return s && `${s.tom}: ${s.texto}`; };
igual([selo(T()), selo(com('rodando')), selo(com('falhou')), selo(com('falhou', { mandou: true }))], [null, null, null, null], 'sem selo onde a situação já diz tudo');
igual(['passou', 'antes', 'duvida', 'licenca', 'ambiente', 'demorou', 'nada', 'parou'].map((e) => selo(com(e))), ['ok: Conferido', 'ok: Nada novo falhou', 'atencao: Não deu para saber se quebrou', 'atencao: Falta permitir a conferência', 'atencao: Não deu para conferir', 'atencao: Não deu para conferir', 'neutro: Sem teste para rodar', 'neutro: A conferência parou'], 'selo de cada resultado');
igual(['teste', 'apagou', 'regra', 'calou'].map((id) => selo(com('passou', { atalhos: [{ id, arquivo: 'x' }] }))), ['atencao: Passou, mas mexeu no teste', 'atencao: Passou, mas apagou um teste', 'atencao: Passou, mas mexeu na regra', 'atencao: Passou, mas calou um aviso'], 'selo de cada atalho');
igual(selo(com('passou', { atalhos: [{ id: 'calou', arquivo: 'x' }, { id: 'apagou', arquivo: 'y' }] })), 'atencao: Passou, mas apagou um teste', 'com dois atalhos, o mais grave');
igual(['antes', 'duvida'].flatMap((e) => ['teste', 'apagou', 'regra', 'calou'].map((id) => selo(com(e, { atalhos: [{ id, arquivo: 'x' }] })))), [...Array(2)].flatMap(() => ['atencao: Mexeu no teste', 'atencao: Apagou um teste', 'atencao: Mexeu na regra', 'atencao: Calou um aviso']), 'com falha velha ou dúvida, o selo do atalho não diz que passou');
igual([selo(com('passou', { instavel: true })), selo(com('passou', { instavel: true, atalhos: [{ id: 'teste', arquivo: 'x' }] }))], ['atencao: Passou, mas falha às vezes', 'atencao: Passou, mas mexeu no teste'], 'selo do teste que falha às vezes');
igual(['passou', 'antes', 'duvida', 'licenca', 'ambiente', 'nada'].map((e) => selo(com(e, {}, { atividade: 'trabalhando' }))), Array(6).fill(null), 'com o agente trabalhando, nenhum selo do resultado de antes');
igual(['passou', 'antes', 'duvida'].map((e) => selo(com(e, {}, { retrato: 'r2' }))), Array(3).fill('neutro: Mudou depois da conferência'), 'selo do resultado velho');
igual([selo(com('passou', {}, { juntada: { em: 1, commit: 'x' } })), selo(com('licenca', {}, { juntada: { em: 1, commit: 'x' } }))], [null, null], 'no projeto, sem selo');
// a conversa
const fala = (p) => { const d = dizFala({ em: 1, de: 'trama', texto: '2 testes falharam', ...p }, 'Codex'); return [d.tom, d.texto, d.detalhe]; };
igual(fala({ oque: 'conserta', vez: 1 }), ['vivo', 'O trama mandou a falha para o Codex', '2 testes falharam.'], 'conversa: mandou');
igual(fala({ oque: 'conserta', vez: 2 })[1], 'O trama mandou a falha de novo para o Codex (2 de 3)', 'conversa: mandou de novo');
igual(fala({ oque: 'conferiu', texto: '', vez: 0 }), ['ok', 'O trama conferiu, e passou', ''], 'conversa: passou');
igual(fala({ oque: 'conferiu', texto: '', vez: 1 })[1], 'O trama conferiu de novo, e agora passa', 'conversa: passou depois do conserto');
igual(fala({ oque: 'antes', texto: '' }), ['ok', 'O trama conferiu, e nada novo falhou', 'O que falha também falha sem este trabalho.'], 'conversa: antes');
igual([fala({ oque: 'conferiu', texto: '', vez: 1, motivo: 'instavel' }), fala({ oque: 'antes', texto: '', motivo: 'instavel' })[2]], [['atencao', 'O trama conferiu, e passou', 'Um teste falhou uma vez e passou na outra, sem ninguém mudar nada.'], 'O que falha também falha sem este trabalho. Um teste falhou uma vez e passou na outra.'], 'conversa: passou sem ninguém consertar');
igual(['env', 'antes', 'semResposta', undefined].map((motivo) => fala({ oque: 'duvida', texto: '', motivo })), ['O que falha também falha sem este trabalho. Pode ser a falta do seu .env, que não vai para a conferência.', 'O que falha também falha sem este trabalho, e pode esconder outra falha.', 'Falhou, e o trama não conseguiu ver se já falhava antes.', 'Falhou, e o trama não conseguiu ver se já falhava antes.'].map((x) => ['atencao', 'O trama conferiu, e não deu para saber se algo quebrou', x]), 'conversa: não deu para saber');
igual(fala({ oque: 'falhou' }), ['erro', 'O trama conferiu, e a conferência falhou', '2 testes falharam.'], 'conversa: falhou');
igual(['limite', 'igual', 'parado'].map((motivo) => fala({ oque: 'desistiu', motivo })[1]), ['O trama parou de pedir: o Codex tentou 3 vezes', 'O trama parou de pedir: a mesma falha voltou', 'O trama parou de pedir: o Codex não mudou nada'], 'conversa: desistiu');
igual(fala({ oque: 'passou', quem: 'codex' }), ['neutro', 'O Codex assumiu a tarefa', ''], 'conversa: trocou de agente');
igual([porQueNaoRoda('aberto'), porQueNaoRoda('fora'), porQueNaoRoda('escuro'), porQueNaoRoda()], ['Fica aberto e não termina sozinho.', 'Parece publicar, instalar ou mexer num banco de dados.', 'Parte do que ele roda está num arquivo que o trama não lê.', ''], 'por que um comando não vem ligado');
{ // a voz do trama em tudo: ponto no fim do texto, nenhum no título, sem exclamação
  const motivos = ['', 'limite', 'igual', 'parado', 'pergunta', 'fechado', 'falhou', 'naoFoi', 'instalar', 'programa', 'porta', 'disco', 'memoria', 'fechou', 'package.json', 'desconhecido', 'digitando', 'meio', 'env', 'semResposta', 'antes', 'parou'];
  for (const e of [...CURSO, ...FIM, 'falhou', 'desistiu', 'novo-estado']) for (const motivo of motivos) for (const [mais, t] of [[{}], [{ mandou: true, vez: 1 }], [{}, { atividade: 'trabalhando' }], [{}, { juntada: { em: 1, commit: 'x' } }], [{}, { juntada: { em: 1, commit: 'x', outra: true } }], [{ quem: 'codex' }], [{ instavel: true, atalhos: [{ id: 'teste', arquivo: 'x' }] }]]) {
    const d = dizConferencia(com(e, { motivo, ...mais }, t), 'Codex'); if (e === 'novo-estado') { ok(d === null, 'estado que esta versão não conhece não derruba a tela'); continue; }
    ok(!!d.titulo && !/[.!]$/.test(d.titulo) && !!d.texto && (conferindoAgora(com(e, {}, t)) || /\.$/.test(d.texto)) && !/!|undefined|null/.test(d.titulo + d.texto) && !!d.icone, `voz: ${e}/${motivo}/${JSON.stringify(t ?? mais)}: ${d.titulo} | ${d.texto}`);
    // sem botão na tela, nenhuma ordem na frase
    if (t) ok(!/\b(?:Peça|Confira|Veja|Responda|Envie|Instale|Feche|Libere)\b/.test(d.texto), `ordem sem botão: ${e}/${motivo}/${JSON.stringify(t)}: ${d.texto}`);
  } }
ok(confereVale(com('passou')) && !confereVale(com('passou', {}, { retrato: 'r2' })) && confereVale(com('passou', { retrato: '' })) && confereVale(com('passou', {}, { retrato: undefined })) && !confereVale(T()), 'quando o resultado vale');
ok(quebrou(com('falhou')) && !quebrou(com('falhou', { mandou: true })) && !quebrou(com('passou')) && !quebrou(T()), 'quando está quebrado');

/* ---------- a demonstração da versão web ---------- */
{ let l = exemplosFrota(AGORA); const inicio = l.map((t) => `${t.id}:${situacao(t, AGORA).id}`).join(' ');
  igual(inicio, 'ex1:trabalhando ex2:permissao ex3:conferindo ex4:revisar ex5:pronta', 'a primeira cena é a de sempre');
  igual(selo(l.find((t) => t.id === 'ex4')), 'ok: Conferido', 'a pronta para revisar já foi conferida');
  const visto = [], selos = []; for (let k = 0; k < 60; k++) { l = exemploAnda(l, k, AGORA + k * 2600); const t = l.find((x) => x.id === 'ex3'), s = situacao(t, AGORA + k * 2600).id; if (visto.at(-1) !== s) visto.push(s); const x = selo(t); if (x && selos.at(-1) !== x) selos.push(x); ok(new Set(t.passos.map((p) => p.n)).size === t.passos.length, 'passos da demonstração sem repetir número'); }
  const volta = visto.join(' '); ok(/conferencia trabalhando .*conferencia revisar/.test(volta), `o conserto inteiro passa na tela: ${volta}`);
  ok(volta.match(/conferencia revisar (?:trabalhando|conferindo)/), `e começa de novo: ${volta}`); ok(selos.includes('ok: Conferido'), `termina conferida: ${selos}`);
  const falas = falasDoExemplo(l.find((x) => x.id === 'ex4')); ok(falas.at(-1).de === 'trama' && falas.at(-1).oque === 'conferiu' && falas[1].de === 'agente', 'a conversa do exemplo conta a conferência'); }
{ const v = COLUNAS.find((c) => c.id === 'validando'); igual([v.dica, v.vazio], ['Os testes rodam', 'Quando o agente ou o trama rodar os testes, a tarefa aparece aqui.'], 'a coluna Validando fala dos dois'); }

if (erros.length) { console.log(`conserto-tela-dados: ${erros.length} de ${feitas} com erro\n- ${erros.join('\n- ')}`); process.exitCode = 1; } else console.log(`conserto-tela-dados: ${feitas} conferências, tudo certo`);
