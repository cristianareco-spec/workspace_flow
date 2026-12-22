// Fase 0 da orquestração (0.41): ferramentas enxutas, leitura por pedaço, relatório curto e medidor de gasto.
// Só regras puras (sem tela e sem IA). Mostra a medida de antes e depois.  node tests/novelos-leve-0.41.mjs
import { createRequire } from 'node:module';
import { aplicarPoderes, contratar, contratoDelegado, decidir, ferramentasDe, normNovelo, OFICIOS, relatorioCurto, RISCO, MAX_RELATORIO, avisoAjudante } from '../src/data/novelos.ts';
import { ATALHOS, traduzir } from '../src/data/atalhos.ts';
import { filtroDe, recortar } from '../src/data/recorte.ts';
import { anotarLeitura, somarGasto, tokensDe } from '../src/data/gasto.ts';
const require = createRequire(import.meta.url);
const { TOOLS, TOOLS_NOVELO, KINDS, CHAT_SYSTEM } = require('../electron/tools.cjs');
const { ferramentasDoNovelo, sistemaNovelo, verCampos, CAMPOS_DE, CURTOS } = require('../electron/tools-novelo.cjs');
const { gastoDoAgente } = require('../electron/gasto.cjs');

let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };
const letras = (x) => JSON.stringify(x).length;
const falha = (f) => { try { f(); return ''; } catch (e) { return e.message; } };

/* ---------- 1. Ferramentas enxutas ---------- */
const META = 15000;
console.log('Letras de ferramentas e instruções que vão em cada volta com a IA:');
for (const o of OFICIOS) {
  // Contrato no máximo: tudo o que o ofício pode ter ligado.
  const nv = normNovelo({ ...contratar(o.id, 'x', 1), espacos: ['*'], perm: { escrever: true, apagar: 'perguntar', web: true, codigo: 'perguntar' }, equipe: ['y'] });
  const nomes = ferramentasDe(nv);
  const antes = letras([...TOOLS, ...TOOLS_NOVELO].filter((t) => nomes.includes(t.name)));
  const agora = letras(ferramentasDoNovelo(nomes));
  console.log(`  ${o.nome.padEnd(16)} ferramentas ${String(antes).padStart(6)} -> ${String(agora).padStart(6)}   instruções ${CHAT_SYSTEM.length} -> ${sistemaNovelo(nomes).length}`);
  ok(agora < META, `${o.nome}: ${agora} letras de ferramentas (meta ${META})`);
  ok(sistemaNovelo(nomes).length < 3500, `${o.nome}: instruções curtas`);
  // Toda ferramenta do contrato chega na IA, e nada além dela.
  ok(JSON.stringify(ferramentasDoNovelo(nomes).map((t) => t.name).sort()) === JSON.stringify([...nomes].sort()), `${o.nome}: chegam exatamente as do contrato`);
}
ok(ferramentasDoNovelo(['nao_existe', 'ler_quadro']).length === 1, 'nome desconhecido não vira ferramenta');
ok(ferramentasDoNovelo([]).length === 0, 'sem contrato, sem ferramenta');

// Nada se perde: cada campo da ferramenta completa está no conjunto curto ou aparece em ver_campos.
const completos = TOOLS.find((t) => t.name === 'criar_elementos').input_schema.properties.elementos.items.properties;
const cobertos = new Set([...Object.keys(CURTOS), ...Object.values(CAMPOS_DE).flat(), 'id']);
ok(Object.keys(completos).every((k) => cobertos.has(k)), 'campos sem dono: ' + Object.keys(completos).filter((k) => !cobertos.has(k)));
ok(Object.values(CAMPOS_DE).flat().every((k) => k in completos), 'campos que não existem: ' + Object.values(CAMPOS_DE).flat().filter((k) => !(k in completos)));
ok(KINDS.every((k) => k in CAMPOS_DE), 'tipos sem ficha: ' + KINDS.filter((k) => !(k in CAMPOS_DE)));
for (const k of KINDS) { const f = verCampos([k]); ok(f.tipos.length === 1 && f.tipos[0].tipo === k && !f.nao_existem, `ficha de ${k}`); }
const cena = verCampos(['cena', 'estrutura', 'xpto']);
ok(cena.tipos[0].campos.pecas && /maquete/.test(JSON.stringify(cena.como_usar)), 'ficha traz os campos completos e a orientação do tipo');
ok(cena.nao_existem[0] === 'xpto', 'tipo que não existe é avisado');
ok(verCampos('tabela').tipos[0].campos.campos, 'aceita um nome só');
ok(verCampos(['ligacoes']).tipos[0].campos.saida, 'ligações também têm ficha');
ok(verCampos(undefined).tipos.length === 0 && verCampos(undefined).conhecidos.length >= KINDS.length, 'sem tipo, lista os que existem');
ok(verCampos(['__proto__', 'constructor']).tipos.length === 0, 'nome herdado não vira tipo');
for (const [k, v] of Object.entries(verCampos(KINDS.slice(0, 8)))) ok(v !== undefined, k);

/* ---------- 2. Atalhos: mesma trava, nada afrouxa ---------- */
const d = contratar('despachante', 'd', 1);
ok(['mover_card', 'criar_card', 'anotar', 'ver_campos'].every((f) => ferramentasDe(d).includes(f)), 'Despachante tem os atalhos');
ok(Object.keys(ATALHOS).every((a) => RISCO[a]), 'todo atalho tem risco (falha fechada)');
for (const [a, pai] of Object.entries(ATALHOS)) ok(RISCO[a] === RISCO[pai] || a === 'ver_campos', `${a} tem o mesmo risco de ${pai}`);
const so = normNovelo({ ...d, perm: { ...d.perm, escrever: false } });
ok(!ferramentasDe(so).some((f) => f in ATALHOS || f === 'ver_campos'), 'sem escrever, sem atalho: ' + ferramentasDe(so));
const forjado = { ...contratar('fiscal', 'f', 1), poderes: ['ler_quadro', 'mover_card', 'criar_card', 'anotar', 'ver_campos'] };
ok(!ferramentasDe(forjado).some((f) => f in ATALHOS), 'pôr o atalho à mão, sem o poder dele, não libera');
const soCria = aplicarPoderes({ ...contratar('proprio', 'p', 1), nome: 'P' }, ['construir']);
ok(ferramentasDe(soCria).includes('criar_card') && !ferramentasDe(soCria).includes('mover_card'), 'quem só cria não move');
const antigo = normNovelo({ ...d, poderes: ['listar_espacos', 'ler_quadro', 'editar_elementos'] });
ok(ferramentasDe(antigo).includes('mover_card') && !ferramentasDe(antigo).includes('anotar'), 'novelo antigo ganha o atalho do poder que já tinha');
const est = { passos: 1, tokens: 0, leuDeFora: false };
ok(decidir(d, est, 'mover_card', { espaco_id: 'e1' }, 'e1').acao === 'rodar', 'atalho roda no espaço');
ok(decidir(d, est, 'mover_card', { espaco_id: 'e2' }, 'e1').acao === 'negar', 'atalho fora do espaço é negado');
ok(decidir(d, { ...est, leuDeFora: true }, 'mover_card', { espaco_id: 'e1' }, 'e1').acao === 'perguntar', 'depois de ler de fora, o atalho pergunta');
ok(decidir(so, est, 'criar_card', { espaco_id: 'e1' }, 'e1').acao === 'negar', 'sem escrever, o atalho é negado');
const chefe = normNovelo({ ...contratar('fiscal', 'c', 1) }), dlg = contratoDelegado(chefe, d);
ok(!ferramentasDe(dlg).some((f) => f in ATALHOS), 'ajudante de quem só lê não ganha atalho');

const mv = traduzir('mover_card', { espaco_id: 'e1', cards: [{ card_id: 'c1', para_fase: 'f2', campos: { Valor: '10' } }, { card_id: 'c2', responsavel: 'Ana' }] });
ok(mv.nome === 'editar_elementos' && mv.args.espaco_id === 'e1', 'mover_card vira editar_elementos');
ok(mv.args.mudancas[0].id === 'c1' && mv.args.mudancas[0].fase_pipe === 'f2' && mv.args.mudancas[0].campos.Valor === '10', 'leva a fase e os campos');
ok(!('fase_pipe' in mv.args.mudancas[1]) && mv.args.mudancas[1].responsavel === 'Ana', 'sem fase, só preenche');
ok(/card_id/.test(falha(() => traduzir('mover_card', { espaco_id: 'e1', cards: [{ para_fase: 'f2' }] }))), 'sem card, diz o que falta');
ok(/cards/.test(falha(() => traduzir('mover_card', { espaco_id: 'e1' }))), 'sem lista, diz o que falta');
ok(traduzir('mover_card', { espaco_id: 'e1', card_id: 'c1', para_fase: 'f2' }).args.mudancas[0].id === 'c1', 'aceita um card solto');
const cc = traduzir('criar_card', { espaco_id: 'e1', cards: [{ fase_id: 'f1', titulo: 'Loja', tipo: 'cena' }] });
ok(cc.nome === 'criar_elementos' && cc.args.elementos[0].tipo === 'card_pipe' && cc.args.elementos[0].fase_pipe === 'f1' && cc.args.elementos[0].titulo === 'Loja', 'criar_card vira card_pipe (e o tipo não é trocado)');
ok(/fase_id/.test(falha(() => traduzir('criar_card', { espaco_id: 'e1', cards: [{ titulo: 'x' }] }))), 'card sem fase é recusado');
const an = traduzir('anotar', { espaco_id: 'e1', etapa_id: 's1', notas: [{ texto: 'oi', cor: 'azul' }, 'só texto'] });
ok(an.nome === 'criar_elementos' && an.args.etapa_id === 's1' && an.args.elementos.length === 2 && an.args.elementos.every((e) => e.tipo === 'nota') && an.args.elementos[1].texto === 'só texto', 'anotar vira notas');
ok(/texto/.test(falha(() => traduzir('anotar', { espaco_id: 'e1', notas: [{ cor: 'azul' }] }))), 'nota vazia é recusada');
const mais = traduzir('criar_elementos', { espaco_id: 'e1', elementos: [{ tipo: 'widget', titulo: 'A', mais: { widget: 'barras', titulo: 'B' } }] });
ok(mais.args.elementos[0].widget === 'barras' && mais.args.elementos[0].titulo === 'A' && !('mais' in mais.args.elementos[0]), '"mais" entra no elemento sem passar por cima do que foi dito');
const ed = traduzir('editar_elementos', { espaco_id: 'e1', mudancas: [{ id: 'a', mais: { id: 'nv-card', cor: 'azul' } }] });
ok(ed.args.mudancas[0].id === 'a', 'o id do "mais" nunca vale');
ok(!('id' in traduzir('criar_elementos', { elementos: [{ tipo: 'nota', mais: { id: 'x', tipo: 'novelo' } }] }).args.elementos[0]), 'criar não aceita id escondido');
ok(traduzir('criar_elementos', { elementos: [{ tipo: 'nota', mais: { tipo: 'cena' } }] }).args.elementos[0].tipo === 'nota', 'o tipo do "mais" nunca vale');
ok(traduzir('ligar_elementos', { ligacoes: [{ de: 'a', para: 'b', mais: { animada: true, de: 'z' } }] }).args.ligacoes[0].de === 'a', 'ligação: o "mais" não troca a origem');
ok(traduzir('excluir_elementos', { ids: ['a'] }).nome === 'excluir_elementos', 'o resto passa como veio');

/* ---------- 3. Ler só o pedaço ---------- */
const els = [
  { id: 'f1', tipo: 'fase_pipe', pipe: 'Vendas', titulo: 'Contato', x: 0, y: 0, cards: [{ id: 'c1', titulo: 'Loja Azul' }] },
  { id: 'f2', tipo: 'fase_pipe', pipe: 'Vendas', titulo: 'Proposta', x: 0, y: 0, cards: [] },
  { id: 'f3', tipo: 'fase_pipe', pipe: 'Entrega', titulo: 'Início', x: 0, y: 0, cards: [] },
  { id: 'c1', tipo: 'card_pipe', titulo: 'Loja Azul', fase: 'Contato', fase_pipe: 'f1', resumo: 'Valor: 10', dias_na_fase: 9, x: 1, y: 1 },
  { id: 's1', tipo: 'fase', titulo: 'Descoberta', x: 0, y: 0 },
  { id: 'n1', tipo: 'nota', texto: 'Ligar para o José amanhã', fase: 's1', x: 0, y: 0 },
  { id: 'n2', tipo: 'nota', texto: 'Outra', x: 0, y: 0 },
];
const ligs = [{ id: 'l1', de: 'f1', para: 'f2' }, { id: 'l2', de: 'n1', para: 'n2' }];
const ids = (r) => r.elementos.map((e) => e.id).join();
const R = (args, lim) => recortar(els, ligs, filtroDe(args), lim);
ok(ids(R({})) === els.map((e) => e.id).join() && R({}).ligacoes.length === 2 && R({}).elementos[0].cards.length === 1, 'sem filtro, igual a hoje');
ok(ids(R({ fase: 'f1' })) === 'f1,c1', 'fase pelo id traz os cards dela');
ok(!R({ fase: 'f1' }).elementos[0].cards && R({ fase: 'f1' }).elementos[0].total_cards === 1, 'o card não vem repetido dentro da fase');
ok(ids(R({ fase: 'proposta' })) === 'f2', 'fase pelo nome, sem ligar para maiúscula');
ok(ids(R({ fase: 'Vendas' })) === 'f1,f2,c1', 'nome do pipe traz as fases dele');
ok(ids(R({ fase: 'Descoberta' })) === 's1,n1', 'fase do mapa também');
ok(/Contato/.test(falha(() => R({ fase: 'xpto' }))), 'fase que não existe: diz quais existem');
ok(ids(R({ tipo: 'nota' })) === 'n1,n2' && R({ tipo: 'nota' }).ligacoes.map((l) => l.id).join() === 'l2', 'tipo traz só as ligações entre o que veio');
ok(ids(R({ tipo: ['nota', 'fase'] })) === 's1,n1,n2', 'lista de tipos');
ok(ids(R({ busca: 'jose AMANHA' })) === 'n1', 'busca sem acento, todas as palavras');
ok(ids(R({ busca: 'titulo' })) === '', 'busca olha o texto, não o nome do campo');
{
  const c = (i, texto) => ({ id: 'k' + i, tipo: 'card_pipe', titulo: 'Cliente ' + i, resumo: texto });
  const r = recortar([c(7, 'R$ 100'), c(17, 'R$ 700'), c(3, 'R$ 70')], [], filtroDe({ busca: 'cliente 7' }));
  ok(ids(r) === 'k7' && /Mais 2 /.test(r.aviso), 'busca com as palavras juntas vem primeiro, e o resto é contado: ' + JSON.stringify(r));
  ok(ids(recortar([c(17, 'R$ 700'), c(3, 'R$ 70')], [], filtroDe({ busca: 'cliente 70' }))) === 'k17,k3', 'sem o texto junto, valem as palavras separadas');
}
ok(ids(R({ ids: ['n2', 'zz'] })) === 'n2' && R({ ids: ['n2', 'zz'] }).nao_encontrados[0] === 'zz', 'ids');
ok(ids(R({ fase: 'Vendas', busca: 'azul' })) === 'f1,c1', 'filtros somam (a fase de quem foi achado vem junto quando casa)');
const rz = R({ resumo: true });
ok(rz.elementos.length === 7 && !('x' in rz.elementos[0]) && rz.elementos[3].dias_na_fase === 9 && rz.elementos[3].fase_pipe === 'f1', 'resumo: sem posição, com o que importa');
ok(R({ tipo: 'cena' }).elementos.length === 0 && /nota/.test(R({ tipo: 'cena' }).aviso), 'nada achado: conta o que existe');
// Quadro grande: índice em vez de um texto cortado no meio.
const muitos = Array.from({ length: 900 }, (_, i) => ({ id: 'k' + i, tipo: i % 3 ? 'nota' : 'card', texto: 'Texto comprido de verdade número ' + i + ' ' + 'x'.repeat(200), x: i, y: i, largura: 200, altura: 100 }));
const g = recortar([...els, ...muitos], ligs, filtroDe({}), 24000);
ok(letras(g) < 26000, `quadro grande cabe: ${letras(g)}`);
ok(/ler_quadro/.test(g.aviso) && g.total === 907 && g.por_tipo.nota === 602, 'e diz o total e como pedir o resto');
ok(g.elementos.some((e) => e.id === 'f1') && g.elementos.filter((e) => e.tipo === 'fase_pipe').length === 3, 'as fases sempre aparecem no índice');
ok(JSON.stringify(R({}, 24000)) === JSON.stringify(recortar(els, ligs, filtroDe({}), 24000)) && R({}, 24000).elementos.length === 7 && !R({}, 24000).aviso, 'quadro pequeno vem inteiro');
ok(!R({}, 24000).elementos[0].cards, 'para o novelo, o card não vem duas vezes');
const muito = recortar(muitos, [], filtroDe({ tipo: 'nota' }), 24000);
ok(letras(muito) < 26000 && muito.mostrando < muito.total, 'filtro largo demais também cabe');

/* ---------- 4. Relatório curto ---------- */
const no = (id, t) => ({ id, type: 'note', position: { x: 0, y: 0 }, data: { text: t } });
const reg = { e1: { nos: Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['n' + i, { antes: null, depois: no('n' + i, 'Nota ' + i) }])), setas: {} } };
const rel = relatorioCurto('Faro', { resposta: 'Linha útil.\n\n' + 'bla '.repeat(8000), reg }, 'concluido');
ok(rel.length <= MAX_RELATORIO && MAX_RELATORIO === 1500, `relatório com ${rel.length} letras`);
ok(/Faro/.test(rel) && /feito/i.test(rel) && /60 criados/.test(rel) && /Linha útil/.test(rel) && /n0/.test(rel), 'status, contagem, texto e ids');
ok(/mais \d+/.test(rel), 'diz que há mais ids');
ok(/cortado/.test(rel), 'diz que o texto foi cortado');
ok(/falhou/i.test(relatorioCurto('F', { resposta: 'Sem rede', reg: {} }, 'falhou')), 'falha aparece como falha');
ok(/parado/i.test(relatorioCurto('F', { resposta: '', reg }, 'parado')), 'parado com mudanças não vira feito');
ok(!/cortado/.test(relatorioCurto('F', { resposta: 'Ok.\nTudo certo.', reg: {} }, 'concluido')) && /Tudo certo/.test(relatorioCurto('F', { resposta: 'Ok.\nTudo certo.', reg: {} }, 'concluido')), 'relatório pequeno vai inteiro');

/* ---------- 5. Medidor de gasto ---------- */
ok(tokensDe({ entrada: 1000, gravado: 200, lido: 10000, saida: 50 }) === 2250, 'o que veio do cache conta um décimo');
ok(tokensDe({}) === 0 && tokensDe(undefined) === 0 && tokensDe({ entrada: NaN, saida: -5 }) === 0, 'sem número, zero');
let gs = somarGasto(undefined, { entrada: 10, gravado: 5, lido: 100, saida: 2 });
gs = somarGasto(gs, { entrada: 1, saida: 1 });
ok(gs.voltas === 2 && gs.entrada === 11 && gs.lido === 100 && gs.saida === 3, 'soma por volta');
gs = anotarLeitura(anotarLeitura(gs, 'ler_quadro', 500), 'ler_quadro', 300);
ok(gs.leitura.ler_quadro.vezes === 2 && gs.leitura.ler_quadro.letras === 800 && gs.voltas === 2, 'quanto cada ferramenta devolveu');
ok(!Object.hasOwn(anotarLeitura(gs, '__proto__', 1).leitura, 'letras'), 'nome estranho não estraga o medidor');
// O que cada programa de assinatura informa no fim.
const cl = gastoDoAgente('claude', { type: 'result', total_cost_usd: 0.12, num_turns: 4, usage: { input_tokens: 10, cache_creation_input_tokens: 2000, cache_read_input_tokens: 30000, output_tokens: 400 } });
ok(cl.entrada === 10 && cl.gravado === 2000 && cl.lido === 30000 && cl.saida === 400 && cl.custo === 0.12 && cl.voltas === 4, 'Claude Code: ' + JSON.stringify(cl));
const cx = gastoDoAgente('codex', { type: 'turn.completed', usage: { input_tokens: 9000, cached_input_tokens: 8000, output_tokens: 100 } });
ok(cx.entrada === 1000 && cx.lido === 8000 && cx.saida === 100, 'Codex: o do cache sai da entrada');
const gm = gastoDoAgente('gemini', { type: 'result', stats: { total_tokens: 700 } });
ok(gm.entrada === 700 && gm.saida === 0, 'Gemini só com o total');
const gm2 = gastoDoAgente('gemini', { type: 'result', stats: { total_tokens: 700, input_tokens: 600, output_tokens: 100, cached: 500 } });
ok(gm2.entrada === 100 && gm2.lido === 500 && gm2.saida === 100, 'Gemini com o detalhe');
ok(gastoDoAgente('claude', { type: 'assistant', usage: { input_tokens: 5 } }) === null && gastoDoAgente('claude', null) === null, 'linha que não é o fim não conta');
// Seta: de e para são campos próprios dela (vêm por "mais"); numa ligação, de e para são quem ela é.
{
  const s = traduzir('criar_elementos', { espaco_id: 'e', elementos: [{ tipo: 'seta', mais: { de: 'a', para: 'b', id: 'x', tipo: 'nota' } }], ligacoes: [{ de: 'a', para: 'b', mais: { de: 'z', espessura: 3 } }] }).args;
  ok(s.elementos[0].de === 'a' && s.elementos[0].para === 'b' && s.elementos[0].tipo === 'seta' && !s.elementos[0].id, 'seta perdeu de/para: ' + JSON.stringify(s.elementos[0]));
  ok(s.ligacoes[0].de === 'a' && s.ligacoes[0].espessura === 3, 'ligação trocou a origem: ' + JSON.stringify(s.ligacoes[0]));
}

// O que sai de verdade para cada IA (chave de API), com a internet simulada: novelo recebe o curto, a conversa comum o completo.
{
  const req2 = createRequire(import.meta.url), rede = req2.resolve('../electron/rede.cjs');
  let visto = null, volta = null;
  req2.cache[rede] = { id: rede, filename: rede, loaded: true, exports: { fetchRede: async (_u, i) => { visto = JSON.parse(i.body); return volta(); } } };
  const { chatTurn } = req2('../electron/chat.cjs');
  const { TOOLS: completas, CHAT_SYSTEM: tudo } = req2('../electron/tools.cjs');
  const json = (o) => () => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  const sse = (evs) => () => new Response(evs.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
  const IAS = {
    anthropic: { volta: sse([
      { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 40, cache_creation_input_tokens: 300, cache_read_input_tokens: 5000, output_tokens: 1 } } },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'oi' } }, { type: 'content_block_stop', index: 0 },
      { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 12 } }, { type: 'message_stop' }]),
      sistema: (b) => b.system, ferr: (b) => b.tools.map((t) => t.name), uso: { input: 40, written: 300, cached: 5000, output: 12 } },
    openai: { volta: json({ model: 'x', choices: [{ message: { content: 'oi' } }], usage: { prompt_tokens: 900, completion_tokens: 12, prompt_tokens_details: { cached_tokens: 700 } } }),
      sistema: (b) => b.messages[0].content, ferr: (b) => b.tools.map((t) => t.function.name), uso: { input: 200, cached: 700, output: 12 } },
    gemini: { volta: json({ candidates: [{ content: { parts: [{ text: 'oi' }] } }], usageMetadata: { promptTokenCount: 900, cachedContentTokenCount: 700, candidatesTokenCount: 12, thoughtsTokenCount: 8 } }),
      sistema: (b) => b.systemInstruction.parts[0].text, ferr: (b) => b.tools[0].functionDeclarations.map((t) => t.name), uso: { input: 200, cached: 700, output: 20 } },
  };
  const messages = [{ role: 'user', text: 'oi' }];
  for (const [provider, ia] of Object.entries(IAS)) {
    volta = ia.volta;
    const nv = await chatTurn({ provider, key: 'teste', model: 'x', messages, ferramentas: ['ler_quadro', 'editar_elementos', 'mover_card', 'ver_campos'], sistemaExtra: 'Você é o Zé.' });
    ok(JSON.stringify(visto).length < 9000 && ia.ferr(visto).sort().join() === 'editar_elementos,ler_quadro,mover_card,ver_campos' && /Você é o Zé/.test(ia.sistema(visto)) && !ia.sistema(visto).includes('Arquitetura de software'), `${provider}: pedido do novelo com ${JSON.stringify(visto).length} letras`);
    ok(Object.entries(ia.uso).every(([k, v]) => nv.usage[k] === v) && nv.usage.fixo > 1000, `${provider}: gasto ${JSON.stringify(nv.usage)}`);
    await chatTurn({ provider, key: 'teste', model: 'x', messages });
    ok(ia.sistema(visto) === tudo && ia.ferr(visto).join() === completas.map((t) => t.name).join(), `${provider}: a conversa comum continua com tudo`);
  }
}
// O servidor MCP sem novelo (Claude Desktop) continua completo; com novelo, só o contrato.
{
  const { spawn } = await import('node:child_process'), os = await import('node:os'), fs = await import('node:fs'), path = await import('node:path');
  const dados = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-mcp-'));
  const pergunta = (env) => new Promise((res, rej) => {
    const p = spawn(process.execPath, [new URL('../electron/mcp-stdio.cjs', import.meta.url).pathname, '--data', dados], { env: { ...process.env, TRAMA_NOVELO: '', TRAMA_FERRAMENTAS: '', ...env }, stdio: ['pipe', 'pipe', 'inherit'] });
    let b = ''; const t = setTimeout(() => { p.kill(); rej(new Error('MCP sem resposta')); }, 8000);
    p.stdout.on('data', (c) => { b += c; const l = b.split('\n').filter(Boolean); if (l.length >= 2 && b.endsWith('\n')) { clearTimeout(t); p.kill(); res(l.map((x) => JSON.parse(x).result)); } });
    p.stdin.write('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n');
  });
  const { TOOLS: completas, CHAT_SYSTEM: tudo } = createRequire(import.meta.url)('../electron/tools.cjs');
  const [i1, l1] = await pergunta({});
  ok(i1.instructions === tudo && l1.tools.length === completas.length && JSON.stringify(l1.tools.map((t) => t.inputSchema)) === JSON.stringify(completas.map((t) => t.input_schema)), 'Claude Desktop recebe tudo como antes');
  const [i2, l2] = await pergunta({ TRAMA_NOVELO: 'a'.repeat(32), TRAMA_FERRAMENTAS: 'ler_quadro,mover_card' });
  ok(i2.instructions.length < 200 && l2.tools.map((t) => t.name).sort().join() === 'ler_quadro,mover_card', 'novelo pelo MCP: ' + l2.tools.map((t) => t.name));
  fs.rmSync(dados, { recursive: true, force: true });
}

/* ---------- 6. O que a revisão independente achou ---------- */
{
  const T = createRequire(import.meta.url)('../electron/tools-novelo.cjs');
  // Quem só lê é quem não tem nenhuma ferramenta que mude algo.
  for (const f of Object.keys(RISCO)) {
    const s = T.sistemaNovelo(['ler_quadro', f]);
    if (['escrita', 'apagar', 'codigo', 'fora'].includes(RISCO[f])) ok(!/não muda/.test(s), `quem tem ${f} não pode ouvir que não muda nada`);
  }
  ok(/não muda/.test(T.sistemaNovelo(['ler_quadro', 'listar_espacos', 'mostrar_plano'])), 'quem só lê sabe disso');
  ok(/elemento_id/.test(T.sistemaNovelo(['ler_codigo'])) && !/elemento_id/.test(T.sistemaNovelo(['ler_quadro'])), 'a pasta do projeto é explicada uma vez, só para quem lê código');
  // ver_campos: nomes que o quadro usa, e nada cortado em silêncio.
  ok(traduzir('ver_campos', { tipos: ['qa', 'n8n', 'widget'] }).args.tipos.join() === 'relatorio_qa,automacao_n8n,widget', 'o nome que o quadro mostra serve na ficha');
  ok(traduzir('ver_campos', { tipos: 'raiox' }).args.tipos.join() === 'raio_x', 'um tipo solto também');
  const oito = T.verCampos(['nota', 'texto', 'forma', 'seta', 'fase', 'card', 'widget', 'hub']);
  ok(oito.tipos.length === 6 && oito.faltaram?.join() === 'widget,hub', 'pediu 8: diz quais faltaram: ' + JSON.stringify(oito.faltaram));
  const vc = T.ferramentasDoNovelo(['ver_campos'])[0].description;
  ok(['fase', 'card', 'seta'].every((t) => new RegExp(`\\b${t}\\b`).test(vc)), 'a descrição lembra de fase, card e seta');
  const st = T.ferramentasDoNovelo(['editar_elementos'])[0].input_schema.properties.mudancas.items.properties.status.description ?? '';
  ok(/estado/.test(st), 'status é da etapa; a fase usa estado: ' + st);
  ok(/raio_x/.test(T.ferramentasDoNovelo(['registrar_investigacao'])[0].input_schema.properties.elemento_id.description), 'atualizar um raio_x que já existe');
  // "mais" escrito como texto.
  ok(traduzir('criar_elementos', { elementos: [{ tipo: 'widget', mais: '{"widget":"barras"}' }] }).args.elementos[0].widget === 'barras', '"mais" como texto JSON vale');
  ok(/mais/.test(falha(() => traduzir('criar_elementos', { elementos: [{ tipo: 'widget', mais: 'barras' }] }))), '"mais" que não é objeto dá erro, não some');

  // Leitura: elemento grande, ligação que sai do pedaço, pipe dentro de fase, apelidos e o resto da lista.
  const ata = { id: 'ata', tipo: 'nota', texto: 'ata '.repeat(6500) };
  const so = recortar([...els, ata], ligs, filtroDe({ ids: ['ata'] }), 24000);
  ok(so.elementos[0].texto?.length === 26000, 'uma nota comprida vem inteira quando é pedida: ' + JSON.stringify(so).slice(0, 200));
  const livro = recortar([{ ...ata, texto: 'l'.repeat(300000) }], [], filtroDe({ ids: ['ata'] }), 24000);
  ok(letras(livro) < 100000 && livro.elementos[0].texto.length > 80000 && /200|2\d\d\.?\d{3}/.test(livro.aviso), 'grande demais: vem o começo e diz quanto faltou: ' + livro.aviso);
  const viz = R({ ids: ['f1'] });
  ok(viz.ligacoes.map((l) => l.id).join() === 'l1' && viz.vizinhos?.[0]?.id === 'f2' && viz.vizinhos[0].titulo, 'a seta que sai do pedaço aparece, com o nome de quem está do outro lado: ' + JSON.stringify(viz));
  const dentro = [{ id: 'g', tipo: 'fase', titulo: 'Etapa grande' }, { id: 'p', tipo: 'fase_pipe', titulo: 'Lead', pipe: 'V', fase: 'g', cards: [{ id: 'c' }] }, { id: 'c', tipo: 'card_pipe', titulo: 'Loja', fase: 'Lead', fase_pipe: 'p' }];
  ok(ids(recortar(dentro, [], filtroDe({ fase: 'Etapa grande' }), 24000)) === 'g,p,c', 'fase com pipe dentro traz os cards');
  const devs = [{ id: 'q', tipo: 'qa', titulo: 'QA' }, { id: 'n', tipo: 'nota', texto: 'x' }];
  ok(ids(recortar(devs, [], filtroDe({ tipo: ['nota', 'relatorio_qa'] }))) === 'q,n' && ids(recortar(devs, [], filtroDe({ tipo: 'qa' }))) === 'q', 'tipo pelo nome da ficha ou do quadro');
  ok(/cena/.test(recortar(devs, [], filtroDe({ tipo: ['nota', 'cena'] })).aviso ?? ''), 'tipo pedido que não existe no quadro é dito');
  // Lista comprida: dá para ver tudo, um pedaço por vez.
  const vistos = new Set(); let pular = 0, voltas = 0;
  do { const x = recortar(muitos, [], filtroDe({ tipo: 'nota', pular }), 24000); x.elementos.forEach((e) => vistos.add(e.id)); pular = x.proximo ?? 0; voltas++; } while (pular && voltas < 20);
  ok(vistos.size === 600 && voltas > 1, `lista comprida: ${vistos.size} de 600 em ${voltas} leituras`);
  const nv = Array.from({ length: 400 }, (_, i) => ({ id: 'k' + i, tipo: 'nota', texto: (i % 2 ? 'loja azul ' : 'azul da loja ') + 'x'.repeat(200) }));
  ok(/separadas/.test(recortar(nv, [], filtroDe({ busca: 'loja azul' }), 24000).aviso), 'o aviso das palavras separadas não se perde no índice');

  // Relatório de quem só pesquisou: não há nada no quadro, então cabe mais.
  const pesquisa = relatorioCurto('Faro', { resposta: 'achado '.repeat(700), reg: {} }, 'concluido');
  ok(pesquisa.length > 4000 && !/veja no quadro/.test(pesquisa), `pesquisa sem nada no quadro: ${pesquisa.length} letras`);
  const longa = relatorioCurto('Faro', { resposta: 'achado '.repeat(4000), reg: {} }, 'concluido');
  ok(longa.length <= 6000 && /cortado/.test(longa) && !/veja no quadro/.test(longa), 'cortado sem mandar olhar onde não há nada');
  ok(/quadro/.test(avisoAjudante('Zé', true)) && !/quadro/.test(avisoAjudante('Zé', false)), 'quem não escreve não ouve "deixe no quadro"');
}

// (0.42) O que é da casa (plano, entrega, consultar campos) não esbarra no limite; o resto esbarra.
{
  const { decidir: dec, contratar: con } = await import('../src/data/novelos.ts');
  const z = con('despachante', 'z', 1), cheio = { passos: 999, tokens: 9e9, leuDeFora: false };
  ok(dec(z, cheio, 'marcar_passo', {}, 'e').acao === 'rodar' && dec(z, cheio, 'ver_campos', {}, 'e').acao === 'rodar' && /passos acabou/.test(dec(z, cheio, 'criar_elementos', { espaco_id: 'e' }, 'e').motivo), 'limite cheio: marcar o plano ainda pode, mexer no quadro não');
}
console.log(ruim ? `\n${ruim} de ${n} falharam` : `\n${n} verificações ok`);
process.exit(ruim ? 1 : 0);
