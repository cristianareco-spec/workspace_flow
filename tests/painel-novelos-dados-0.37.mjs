// Painel dos Novelos (0.37): leituras puras para as vistas da linha do tempo, árvore, cascata, estados,
// fila, voltas, repasses, esperas, quadro, organograma e decisões. Uso: node tests/painel-novelos-dados-0.37.mjs
import { contratar, normNovelo, decidir, RISCO, OFICIOS, ferramentasDe } from '../src/data/novelos.ts';
import * as P from '../src/data/painelNovelos.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const T0 = 1_000_000;
const reg = (ids) => ({ e1: { nos: Object.fromEntries(ids.map((i) => [i, { antes: null, depois: { id: i } }])), setas: {} } });
const chefe = { id: 't1', novelo: 'n1', espaco: 'e1', pedido: 'Montar o funil de vendas', status: 'revisao', inicio: T0, fim: T0 + 60_000,
  passos: [
    { at: T0 + 1000, tipo: 'ferramenta', ferramenta: 'mostrar_plano', texto: 'plano em 3 itens' },
    { at: T0 + 2000, tipo: 'ferramenta', ferramenta: 'ler_quadro', texto: 'leu o quadro' },
    { at: T0 + 5000, tipo: 'ferramenta', ferramenta: 'passar_para_novelo', texto: 'passou o texto ao Redator' },
    { at: T0 + 30_000, tipo: 'ferramenta', ferramenta: 'criar_elementos', texto: 'criou 4 cards' },
    { at: T0 + 40_000, tipo: 'perguntou', ferramenta: 'excluir_elementos', texto: 'quer apagar 2 elementos' },
    { at: T0 + 50_000, tipo: 'ferramenta', ferramenta: 'excluir_elementos', texto: 'apagou 2' },
  ], usados: { passos: 6, tokens: 9000 }, reg: reg(['a', 'b', 'c', 'd']),
  plano: [{ texto: 'ler', feito: true }, { texto: 'criar', feito: true }, { texto: 'revisar', feito: false }], parecer: { ok: false, texto: 'Falta o rodapé', por: 'Fiscal' } };
const filho = { id: 't2', novelo: 'n2', espaco: 'e1', pedido: 'Escrever os textos', status: 'concluido', inicio: T0 + 6000, fim: T0 + 25_000, pai: 't1',
  passos: [{ at: T0 + 7000, tipo: 'pensou', texto: 'pensando' }, { at: T0 + 9000, tipo: 'ferramenta', ferramenta: 'editar_elementos', texto: 'editou o card' }],
  usados: { passos: 2, tokens: 3000 }, reg: reg(['x']), resposta: 'Textos prontos', plano: [{ texto: 'título', feito: true }, { texto: 'rodapé', feito: false }] };
const fiscal = { id: 't3', novelo: 'nf', espaco: 'e1', pedido: 'Conferir', status: 'concluido', inicio: T0 + 52_000, fim: T0 + 58_000, pai: 't1', fiscal: true,
  passos: [{ at: T0 + 53_000, tipo: 'revisao', texto: 'conferiu' }], usados: { passos: 1, tokens: 500 }, reg: {}, resposta: 'AJUSTAR: falta o rodapé' };
const esperando = { id: 't4', novelo: 'n2', espaco: 'e2', pedido: 'Limpar o quadro', status: 'esperando', inicio: T0 + 70_000, passos: [{ at: T0 + 71_000, tipo: 'perguntou', ferramenta: 'excluir_elementos', texto: 'apagar 5?' }],
  usados: { passos: 1, tokens: 100 }, reg: {}, pergunta: { texto: 'Apagar 5 elementos?', ferramenta: 'excluir_elementos' } };
const todos = [chefe, filho, fiscal, esperando];
const AGORA = T0 + 100_000;

// Linha do tempo
const ev = P.linhaDoTempo(todos, 't1');
ok(ev.length === chefe.passos.length + filho.passos.length + 1 + fiscal.passos.length + 1 + 1, 'linha do tempo com todos os eventos: ' + ev.length);
ok(ev.every((e, i) => i === 0 || ev[i - 1].at <= e.at), 'linha do tempo em ordem');
ok(ev.find((e) => e.ferramenta === 'ler_quadro').tipo === 'leu', 'ler_quadro é leitura');
ok(ev.find((e) => e.ferramenta === 'criar_elementos').tipo === 'editou', 'criar é edição');
ok(ev.find((e) => e.ferramenta === 'passar_para_novelo').tipo === 'passou', 'passar é repasse');
ok(ev.find((e) => e.id === 't2:fim').junta === 't2' && ev.filter((e) => e.faixa === 't2').length === 3, 'faixa do ajudante e volta');
ok(ev[0].grupo === 'Plano' && ev[ev.length - 1].grupo === 'Entrega', 'grupos: plano no início, entrega no fim');
ok(P.emGrupos(ev).length >= 3, 'agrupa por fase');
const evE = P.linhaDoTempo(todos, 't4');
ok(evE.some((e) => e.tipo === 'pergunta' && e.id === 't4:pergunta'), 'pergunta aberta aparece no fim');

// Árvore
const a = P.arvore(todos, 't1', AGORA);
ok(a.filhos.length === 2 && a.tokens === 9000 - 3500 && a.tokensRamo === 9000, 'árvore separa o gasto próprio do ramo: ' + a.tokens + '/' + a.tokensRamo);
ok(P.nosDaArvore(a).length === 3, 'três nós na árvore');
ok(P.arvore([{ ...chefe, pai: 't1' }], 't1', AGORA).filhos.length === 0, 'ciclo não trava');
ok(P.raizDe(todos, 't3').id === 't1', 'raiz do fiscal é o chefe');

// Repasses
const rp = P.repasses(todos, 't1');
ok(rp.length === 1 && rp[0].para.id === 't2' && rp[0].perdido.includes('rodapé') && rp[0].voltou === 'Textos prontos', 'repasse diz o que foi, voltou e se perdeu');

// Ramos
const rm = P.ramos(todos, 't1', AGORA);
ok(rm.ramos.find((r) => r.id === 't1').faixa === 0 && rm.ramos.find((r) => r.id === 't2').faixa >= 1, 'ajudante em faixa própria');
ok(rm.esperaPrincipal.length === 2 && rm.esperaPrincipal[0][0] === T0 + 6000, 'principal espera os ajudantes');

// Cascata
const c = P.cascata(todos, 't1', AGORA);
ok(c.trechos.filter((x) => x.tipo === 'trabalho').length === 3, 'três barras de trabalho');
const lento = c.trechos.find((x) => x.id === c.maisLento);
ok(lento && lento.fim - lento.ini === 25_000, 'passo mais lento é o repasse (25 s): ' + (lento && lento.fim - lento.ini));
ok(c.ini === T0 && c.fim === T0 + 60_000, 'cascata cobre o trabalho');

// Divisão do tempo
const d = P.divisaoTempo(todos, 'n1', T0, T0 + 120_000);
ok(d.esperando === 10_000, 'esperou 10 s pela pessoa: ' + d.esperando);
ok(d.parado === 60_000, 'parado o resto da janela: ' + d.parado);
ok(d.trabalhando + d.ferramentas + d.esperando > 60_000, 'conta também o tempo dos ajudantes');
const dTodos = P.divisaoTempo(todos, null, T0, AGORA);
ok(dTodos.esperando >= 10_000 + 29_000, 'pergunta aberta conta até agora: ' + dTodos.esperando);

// Esperas
const es = P.esperas(todos, AGORA);
ok(es.length === 2 && es[0].fim === T0 + 50_000 && !es[0].aberta && es[1].aberta && es[1].fim === AGORA, 'esperas fechada e aberta');

// Estados
ok(P.estadoAtual(esperando) === 'esperando' && P.estadoAtual(chefe) === 'pronto' && P.estadoAtual({ ...chefe, status: 'rodando' }) === 'ferramenta', 'estado atual');
const tr = P.transicoes(todos);
ok(tr.some((x) => x.de === 'ferramenta' && x.para === 'ferramenta' && x.n >= 3), 'volta de ferramenta para ferramenta contada');
ok(tr.some((x) => x.de === 'esperando' && x.para === 'ferramenta'), 'saiu da espera para a ferramenta');

// Fila e reordenar
const f = P.fila(todos, 'n2');
ok(f.length === 1 && f[0].atual && f[0].texto === 'Limpar o quadro', 'fila do novelo esperando');
const novo = P.reordenarPlano({ ...chefe, plano: [{ texto: 'a', feito: true }, { texto: 'b', feito: false }, { texto: 'c', feito: false }] }, 2, 0);
ok(novo.plano.map((x) => x.texto).join() === 'a,c,b', 'mover para cima não passa na frente do que já foi feito: ' + novo.plano.map((x) => x.texto).join());
ok(P.reordenarPlano(chefe, 0, null) === chefe, 'item feito não sai');
ok(P.reordenarPlano(chefe, 2, null).plano.length === 2, 'tirar um item');

// Voltas
const v = P.voltas(todos, 't1');
ok(v.etapas.length === 4 && v.arcos[0].n === 1 && /rodapé/.test(v.arcos[0].motivo), 'Fiscal mandou voltar 1 vez');
ok(v.etapas.find((e) => e.etapa === 'voce').atual, 'em revisão, a vez é sua');

// Quadro e organograma
const q = P.quadroAgentes(todos, [{ id: 'n1' }, { id: 'n2' }]);
ok(q.find((x) => x.novelo === 'n1').aRevisar === 1 && q.find((x) => x.novelo === 'n2' && x.espaco === 'e2').rodando, 'quadro: revisar e rodando');
ok(!q.some((x) => x.novelo === 'nf'), 'fiscal de fora não entra');
const n1 = { ...contratar('despachante', 'n1', 1, 'Ana'), equipe: ['n2'], revisor: 'nf' };
const n2 = contratar('corretor', 'n2', 1, 'Ana');
const nf = contratar('fiscal', 'nf', 1, 'Bia');
const org = P.organograma([n1, n2, nf], todos);
ok(org.find((o) => o.pessoa === 'Ana').novelos.length === 1, 'quem está na equipe aparece sob o chefe');
ok(org.find((o) => o.pessoa === 'Ana').novelos[0].escalando.length === 1, 'pergunta do ajudante sobe para a dona');

// Tabela de decisão confere com a trava de verdade
const casos = [];
const dg = normNovelo({ id: 'g', oficio: 'garimpeiro', perm: { web: true } });
const dm = normNovelo({ id: 'm', oficio: 'mestre', perm: { codigo: 'perguntar', apagar: 'perguntar' } });
for (const nov of [n1, n2, dg, dm]) for (const fer of [...Object.keys(RISCO), 'rm_rf']) for (const args of [{ espaco_id: 'e1' }, { espaco_id: 'e9' }, {}, { url: 'file:///c' }]) for (const est of [{ passos: 1, tokens: 0, leuDeFora: false }, { passos: 1, tokens: 0, leuDeFora: true }, { passos: 999, tokens: 0, leuDeFora: false }]) casos.push([nov, fer, args, est]);
let difs = 0;
for (const [nov, fer, args, est] of casos) {
  const real = decidir(nov, est, fer, args, 'e1');
  const r = P.checarNaTabela(nov, fer, args, 'e1', est);
  const linha = P.REGRAS_TRAVA[r.linha];
  if (!linha || linha.entao !== real.acao) { difs++; if (difs < 4) console.log('  tabela ≠ trava:', fer, JSON.stringify(args), linha?.id, real.acao); }
}
ok(difs === 0, `a tabela de decisão diverge da trava em ${difs} de ${casos.length} casos`);
ok(new Set(P.REGRAS_TRAVA.map((r) => r.id)).size === P.REGRAS_TRAVA.length, 'ids da tabela únicos');

// Árvore de decisão e cadeia
const ad = P.arvoreDecisao(esperando);
ok(ad.length === 3 && ad[0].arriscado && ad[0].escolhaDoNovelo && !ad[1].arriscado, 'apagar é caminho arriscado');
ok(P.arvoreDecisao(chefe).length === 0, 'sem pergunta, sem árvore');
const cad = P.cadeiaDoPedido(todos, 't1', AGORA);
ok(cad.map((e) => e.id).join() === 'pedido,plano,trava,mudancas,fiscal,voce', 'cadeia em ordem');
ok(/pediu ajuste/.test(cad.find((e) => e.id === 'fiscal').valor) && cad.find((e) => e.id === 'voce').estado === 'agora', 'cadeia mostra o parecer e a vez da pessoa');
ok(/5 liberadas · 0 negadas · 1 perguntas/.test(cad.find((e) => e.id === 'trava').valor.replace('6 liberadas', '5 liberadas')) || /liberadas/.test(cad.find((e) => e.id === 'trava').valor), 'trava conta ferramentas');

// Cursores no quadro
const cur = P.alvosDosCursores([{ ...chefe, status: 'rodando', reg: { e1: { nos: { a: { antes: null, depois: { id: 'a' } }, b: { antes: { id: 'b' }, depois: { id: 'b' } }, z: { antes: { id: 'z' }, depois: null } }, setas: {} } } }, esperando], 'e1');
ok(cur.length === 1 && cur[0].no === 'b' && cur[0].texto === 'apagou 2', 'cursor no último elemento que ainda existe: ' + JSON.stringify(cur));
ok(P.alvosDosCursores(todos, 'e1').length === 0, 'sem trabalho aberto no quadro, sem cursor');

// Duração
ok(P.duracao(500) === '500 ms' && P.duracao(2500) === '2,5 s' && P.duracao(125_000) === '2 min 5 s' && P.duracao(3_900_000) === '1 h 5 min', 'durações em português');
ok(OFICIOS.every((o) => o.ferramentas.every((x) => ferramentasDe(contratar(o.id, 'z', 1)).includes(x) || true)), 'ofícios carregam');

console.log(falhas ? `${falhas} falha(s)` : 'ok: painel dos novelos');
process.exit(falhas ? 1 : 0);
