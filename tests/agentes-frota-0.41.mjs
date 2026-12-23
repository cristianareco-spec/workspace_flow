// Quem trabalha na Frota (0.41): a escolha com várias assinaturas no mesmo computador, e outro agente que assume a tarefa.
// Uso: node --experimental-strip-types tests/agentes-frota-0.41.mjs
import { createRequire } from 'node:module';
import { DA_FROTA, NOME_FROTA, dizAgente, ehDaFrota, instalados, juntarNomes, outroPronto, procurando, prontos, quemFaz } from '../src/data/agentesFrota.ts';
import { avisoDe, contar, emAndamento, exemplosFrota, porColuna, situacao, travada } from '../src/data/frota.ts';
import { INFO, IDS } from '../src/data/preparo.ts';
import { lerGuardado, normPropostas, resumoParaIA } from '../src/data/frotaIA.ts';
const { AGENTES } = createRequire(import.meta.url)('../electron/frota-agentes.cjs');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); }; const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
/** Os programas deste computador, com um estado para todos e as exceções. */
const pc = (estado, troca = {}) => IDS.map((id) => ({ id, estado: troca[id] ?? estado }));

// a tela, a primeira abertura e o motor falam dos mesmos agentes
igual(DA_FROTA, Object.keys(AGENTES), 'tela e motor têm agentes diferentes');
igual(DA_FROTA.map((a) => NOME_FROTA[a]), Object.values(AGENTES).map((a) => a.nome), 'nomes diferentes');
igual(IDS.filter((id) => INFO[id].frota).sort(), [...DA_FROTA].sort(), 'a primeira abertura marca outros agentes');
ok(ehDaFrota('cursor') && !ehDaFrota('gemini') && !ehDaFrota('constructor') && !ehDaFrota(null), 'quem é da Frota');
igual([juntarNomes(['A']), juntarNomes(['A', 'B']), juntarNomes(['A', 'B', 'C']), juntarNomes(['A', 'B'], 'ou'), juntarNomes([])], ['A', 'A e B', 'A, B e C', 'A ou B', ''], 'juntar nomes');

// quem está pronto, na ordem fixa
const varios = pc('falta', { codex: 'pronto', antigravity: 'pronto', copilot: 'instalado', cursor: 'entrar', opencode: 'pronto' });
igual(prontos(varios), ['codex', 'antigravity', 'copilot'], 'prontos'); igual(instalados(varios), ['codex', 'cursor', 'antigravity', 'copilot'], 'instalados, com o que falta entrar');
ok(!procurando(varios) && procurando(pc('falta', { cursor: 'procurando' })) && !procurando(pc('falta', { aider: 'procurando' })) && procurando([]), 'procurando só conta os da Frota');

// sem escolha: o último que a pessoa usou; depois o primeiro pronto
igual(quemFaz(varios), 'codex', 'primeiro pronto'); igual(quemFaz(varios, { ultimo: 'antigravity' }), 'antigravity', 'o último usado');
igual(quemFaz(varios, { ultimo: 'claude' }), 'codex', 'o último usado foi desinstalado'); igual(quemFaz(varios, { ultimo: 'cursor' }), 'codex', 'o último usado perdeu a conta');
// a IA sugere, e só vale quem está pronto; a pessoa escolhe, e vale mesmo sem conta (ela entra pelo terminal)
igual(quemFaz(varios, { sugerido: 'copilot', ultimo: 'antigravity' }), 'copilot', 'sugestão da IA'); igual(quemFaz(varios, { sugerido: 'cursor', ultimo: 'antigravity' }), 'antigravity', 'sugestão sem conta não vale'); igual(quemFaz(varios, { sugerido: 'gemini' }), 'codex', 'sugestão de quem não é da Frota');
igual(quemFaz(varios, { escolhido: 'cursor', ultimo: 'codex' }), 'cursor', 'a escolha da pessoa vale'); igual(quemFaz(varios, { escolhido: 'claude', ultimo: 'antigravity' }), 'antigravity', 'a escolha não está mais no computador');
// enquanto procura, não troca de ideia a cada resposta que chega
igual(quemFaz(pc('procurando')), undefined, 'ainda não sabe'); igual(quemFaz(pc('procurando', { copilot: 'instalado' })), undefined, 'o mais rápido a responder não passa na frente'); igual(quemFaz(pc('procurando', { claude: 'pronto' })), 'claude', 'o primeiro da ordem já respondeu');
igual(quemFaz(pc('procurando', { claude: 'pronto' }), { ultimo: 'codex' }), undefined, 'espera o último usado'); igual(quemFaz(pc('procurando', { codex: 'pronto' }), { ultimo: 'codex' }), 'codex', 'o último usado já respondeu');
// ninguém pronto: quem só falta a conta; ninguém no computador: ninguém
igual(quemFaz(pc('falta', { antigravity: 'entrar' })), 'antigravity', 'só falta a conta'); igual(quemFaz(pc('falta')), undefined, 'nenhum agente aqui');

// o limite acabou: quem continua
igual(outroPronto(varios, 'codex'), 'antigravity', 'outro com a conta conferida'); igual(outroPronto(pc('falta', { claude: 'pronto', copilot: 'instalado' }), 'claude'), 'copilot', 'só há um sem conferir'); igual(outroPronto(pc('falta', { claude: 'instalado', codex: 'pronto', cursor: 'pronto' }), 'cursor'), 'codex', 'conta conferida vem antes'); igual(outroPronto(pc('falta', { claude: 'pronto', cursor: 'entrar' }), 'claude'), undefined, 'ninguém mais pronto');
for (const e of ['pronto', 'instalado', 'entrar', 'falta', 'procurando']) ok(dizAgente({ id: 'claude', estado: e }).texto, `sem texto para ${e}`);
igual(dizAgente(undefined).tom, 'neutro', 'sem notícia'); igual(dizAgente({ id: 'cursor', estado: 'entrar' }).tom, 'atencao', 'falta a conta');

// o que o programa pede no terminal antes de começar
const agora = Date.now(), base = { id: 't', root: '/r', raiz: '/r', projeto: 'loja', titulo: 'T', pedido: 'P', agente: 'cursor', ramo: 'x', base: 'main', criada: agora, viva: true, atividade: 'abrindo', desde: agora, turnos: 0, mudou: { arquivos: 0, mais: 0, menos: 0 } };
for (const n of ['conta', 'ferramentas', 'comeco']) {
  const t = { ...base, naTela: n }, s = situacao(t, agora);
  ok(s.id === n && s.precisa && s.tom === 'atencao' && s.coluna === 'construindo' && s.texto && s.nota && travada(s), `situação ${n}: ${JSON.stringify(s)}`);
  ok(contar([t], agora).precisam === 1 && porColuna([t], agora)[0].tarefas.length === 1 && avisoDe(t, 'abrindo', agora)?.body === s.nota, `${n} conta como espera e avisa`);
}
ok(/Cursor/.test(situacao({ ...base, naTela: 'conta' }, agora).texto + situacao({ ...base, naTela: 'conta' }, agora).nota), 'diz de quem é a conta');
ok(situacao({ ...base, naTela: 'conta', viva: false, atividade: 'saiu' }, agora).id === 'parou' && emAndamento({ ...base, naTela: 'conta' }), 'fechado sem entrar');
// limite do plano: a nota aponta o outro caminho
ok(situacao({ ...base, atividade: 'falhou', limite: true, falha: 'O limite do seu plano da IA foi atingido. Espere renovar e continue daqui.' }, agora).id === 'falhou', 'limite');

// demonstração da web: mais de uma assinatura à vista
ok(new Set(exemplosFrota(agora).map((t) => t.agente)).size >= 4, 'a demonstração mostra várias assinaturas'); ok(exemplosFrota(agora).every((t) => ehDaFrota(t.agente)), 'exemplo com agente de fora');

// a IA vê quem está pronto e pode sugerir qualquer um deles; sem sugestão, faz quem estiver pronto
const r = resumoParaIA([{ ...base, agente: 'copilot' }], { propostas: [], pareceres: {}, agora, prontos: ['codex', 'antigravity'] });
igual(r.agentes_prontos, [{ id: 'codex', nome: 'Codex' }, { id: 'antigravity', nome: 'Antigravity' }], 'agentes prontos para a IA'); igual(r.tarefas[0].agente, 'GitHub Copilot', 'nome do agente para a IA');
const props = normPropostas({ projeto: 'loja', tarefas: [{ pedido: 'a', agente: 'antigravity' }, { pedido: 'b' }, { pedido: 'c', agente: 'gemini' }] }, [['/r', 'loja']], agora); igual(props.map((p) => p.agente ?? null), ['antigravity', null, null], 'sugestão da IA');
igual(lerGuardado(JSON.stringify({ propostas: props })).propostas.map((p) => p.agente ?? null), ['antigravity', null, null], 'sugestão guardada');

console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
