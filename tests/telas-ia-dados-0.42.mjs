/**
 * Editor de telas (0.42.1): o caminho da IA. Ela escolhe pelo texto que a pessoa vê, lê as medidas prontas e manda os
 * valores. Aqui, só as regras, sem tela: arrumar o pedido dela e achar na lista da tela quem ela quis dizer.
 *   node --experimental-strip-types --no-warnings tests/telas-ia-dados-0.42.mjs
 */
import { acharCoisa, agoraLimpo, alcasLimpas, coisasLimpas, escolhaDaIA, linhasDaTela, pedidoDaIA, relato, valoresDaIA, DA_TELA } from '../src/data/telas/paraIA.ts';
import { valoresLimpos } from '../src/data/telas/aviso.ts';

const erros = []; let n = 0;
const ok = (v, o, x) => { n++; if (!v) { erros.push(o); console.log('FALHOU', o, x === undefined ? '' : JSON.stringify(x)); } };
const eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });
const erro = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
const V = (x) => valoresDaIA(x).valores, R = (x) => valoresDaIA(x).recusados.map((r) => r.o_que);

/* ---------- os valores, do jeito que uma IA costuma mandar ---------- */
eq(V({ width: '300px' }), { width: '300px' }, 'a medida em px entra como veio');
eq(V({ width: 300, height: '48' }), { width: '300px', height: '48px' }, 'número solto numa medida vira px');
eq(V({ paddingLeft: 12, margin_top: '8px', 'Font-Size': '18' }), { 'padding-left': '12px', 'margin-top': '8px', 'font-size': '18px' }, 'o nome pode vir como no JavaScript, com sublinhado ou com maiúscula');
eq(V({ padding: '8px 16px' }), { 'padding-top': '8px', 'padding-right': '16px', 'padding-bottom': '8px', 'padding-left': '16px' }, 'padding de dois valores abre nos quatro lados');
eq(V({ padding: 4 }), { 'padding-top': '4px', 'padding-right': '4px', 'padding-bottom': '4px', 'padding-left': '4px' }, 'e um número só vale para os quatro');
eq(V({ margin: '0 auto' }), { 'margin-top': '0px', 'margin-right': 'auto', 'margin-bottom': '0px', 'margin-left': 'auto' }, 'margin aceita auto');
eq(V({ margin: '1px 2px 3px' }), { 'margin-top': '1px', 'margin-right': '2px', 'margin-bottom': '3px', 'margin-left': '2px' }, 'três valores: o do meio vale para os lados');
eq(V({ 'padding-x': 10, paddingBlock: '6px' }), { 'padding-left': '10px', 'padding-right': '10px', 'padding-top': '6px', 'padding-bottom': '6px' }, 'os atalhos de dois lados');
eq(V({ gap: 12 }), { 'row-gap': '12px', 'column-gap': '12px' }, 'gap vale para as duas direções');
eq(V({ gap: '4px 20px' }), { 'row-gap': '4px', 'column-gap': '20px' }, 'e com dois valores, linha e depois coluna');
eq(V({ borderRadius: 8 }), { 'border-top-left-radius': '8px', 'border-top-right-radius': '8px', 'border-bottom-right-radius': '8px', 'border-bottom-left-radius': '8px' }, 'o arredondado abre nos quatro cantos');
eq(V({ 'border-width': '2px' }), { 'border-top-width': '2px', 'border-right-width': '2px', 'border-bottom-width': '2px', 'border-left-width': '2px' }, 'a espessura da borda também');
eq(V({ color: '#FFF', backgroundColor: 'rgb(245, 74, 0)', 'border-color': 'black' }), { color: '#ffffff', 'background-color': '#f54a00', 'border-color': '#000000' }, 'cor curta, em rgb ou pelo nome vira #rrggbb');
eq(V({ background: '#f54a00' }), { 'background-color': '#f54a00' }, 'background com uma cor é a cor de fundo');
eq(V({ fontWeight: 'bold', opacity: 0.5, lineHeight: 1.4, flexGrow: 1 }), { 'font-weight': '700', opacity: '0.5', 'line-height': '1.4', 'flex-grow': '1' }, 'o que não é medida continua sem px');
eq(V({ 'box-shadow': '0 4px 12px rgba(0,0,0,.2)' }), { 'box-shadow': '0 4px 12px 0 rgba(0, 0, 0, 0.2)' }, 'a sombra é reescrita do jeito que o editor grava');
eq(V({ 'box-shadow': 'none', 'background-image': 'none' }), { 'box-shadow': 'none', 'background-image': 'none' }, 'tirar a sombra e o degradê');
eq(V({ backgroundImage: 'linear-gradient(90deg, #ff0000, #0000ff)' }), { 'background-image': 'linear-gradient(to right, #ff0000, #0000ff)' }, 'o degradê também');
eq(V({ width: '100%', height: 'auto' }), { width: '100%', height: 'auto' }, 'as palavras que a largura aceita');
eq(V({ width: ' 320px ; ', height: '40px !important' }), { width: '320px', height: '40px' }, 'ponto e vírgula e !important sobrando saem');
eq(V({ textAlign: 'center', justifyContent: 'space-between', alignItems: 'center', flexDirection: 'column', borderStyle: 'dashed' }), { 'text-align': 'center', 'justify-content': 'space-between', 'align-items': 'center', 'flex-direction': 'column', 'border-style': 'dashed' }, 'as palavras de alinhar');
// tudo o que sai daqui passa pela porta do editor: o que a IA manda nunca vale mais do que o que o painel pede
for (const x of [{ width: 300 }, { padding: '8px 16px' }, { color: '#FFF' }, { 'box-shadow': '0 4px 12px rgba(0,0,0,.2)' }, { gap: 12 }, { borderRadius: 8 }]) { const v = V(x); eq(valoresLimpos(v), v, `o editor aceita o que foi arrumado: ${Object.keys(x)[0]}`); }

/* ---------- o que não entra, com o jeito certo de pedir ---------- */
{ const r = valoresDaIA({ width: '10rem', colour: 'red', color: 'red', display: 'none', padding: '-4px', 'font-size': '0', position: 'absolute' });
  eq(r.valores, {}, 'nada torto entra');
  eq(r.recusados.map((x) => x.o_que), ['width: 10rem', 'colour: red', 'color: red', 'display: none', 'padding: -4px', 'font-size: 0', 'position: absolute'], 'cada recusa diz o que foi pedido');
  ok(/px/.test(r.recusados[0].motivo) && /não mexe/.test(r.recusados[1].motivo) && /#rrggbb/.test(r.recusados[2].motivo) && /não mexe/.test(r.recusados[3].motivo), 'e o motivo ensina o jeito certo', r.recusados); }
eq(R({ width: { a: 1 }, height: null, padding: ['8px'] }), ['width', 'height', 'padding'], 'valor que não é texto nem número é recusado');
eq(R({ padding: '1px 2px 3px 4px 5px' }), ['padding: 1px 2px 3px 4px 5px'], 'atalho com valores demais é recusado inteiro');
eq(V({ padding: '8px', width: 'javascript:alert(1)', 'background-image': 'url(https://x.test/a.png)' }), { 'padding-top': '8px', 'padding-right': '8px', 'padding-bottom': '8px', 'padding-left': '8px' }, 'o que é bom entra mesmo com vizinho ruim, e endereço de fora não entra');
eq([valoresDaIA(null), valoresDaIA('width: 3px'), valoresDaIA([1])].map((x) => [Object.keys(x.valores).length, x.recusados.length]), [[0, 0], [0, 1], [0, 1]], 'sem objeto de valores não há valores');
eq(Object.keys(V({ __proto__: { width: '3px' }, constructor: '1px', toString: '2px' })), [], 'nome que todo objeto tem de nascença não vira propriedade');
ok(valoresDaIA(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`x-${i}`, '1px']))).recusados.length <= 41, 'um pedido enorme não vira uma resposta enorme');

/* ---------- quem a IA quis escolher ---------- */
eq(escolhaDaIA({ texto: ' Fechar pedido ' }), { texto: 'Fechar pedido' }, 'pelo texto');
eq(escolhaDaIA('Fechar pedido'), { texto: 'Fechar pedido' }, 'o texto solto também vale');
eq(escolhaDaIA({ texto: 'Comprar', tag: 'BUTTON' }), { texto: 'Comprar', tag: 'button' }, 'com a tag para desempatar');
eq([escolhaDaIA({ item: 3 }), escolhaDaIA({ item: '3' }), escolhaDaIA({ subir: 1 })], [{ item: 3 }, { item: 3 }, { subir: 1 }], 'pelo número da lista, ou subindo para o de fora');
eq([escolhaDaIA(undefined), escolhaDaIA(null), escolhaDaIA({})], [null, null, null], 'sem escolha, fica o que já estava escolhido');
ok(/texto/.test(erro(() => escolhaDaIA({ cor: 'azul' }))) && /item/.test(erro(() => escolhaDaIA({ item: 0 }))) && /subir/.test(erro(() => escolhaDaIA({ subir: 99 }))) && /tag/.test(erro(() => escolhaDaIA({ tag: 'a b' }))), 'escolha torta vira erro com o jeito certo');

const TELA = coisasLimpas([
  { lugar: [1, 0, 0], tag: 'h1', texto: 'Loja & obra', w: 900, h: 38 }, { lugar: [1, 0, 1], tag: 'button', texto: 'Fechar pedido', w: 111.4, h: 42 }, { lugar: [1, 0, 2], tag: 'input', texto: 'Buscar produto', w: 385, h: 40 },
  { lugar: [1, 1, 0, 2], tag: 'button', texto: 'Comprar', w: 96, h: 36 }, { lugar: [1, 1, 1, 2], tag: 'button', texto: 'Comprar', w: 96, h: 36 }, { lugar: [1, 1, 0, 0], tag: 'h3', texto: 'Cimento 50 kg', w: 200, h: 24 }, { lugar: [1, 2], tag: 'a', texto: 'Comprar no atacado', w: 160, h: 20 }, { lugar: [1, 3], tag: 'p', texto: 'Promoção só até sábado', w: 400, h: 20 },
]);
eq(TELA.length, 8, 'a lista da tela passa inteira quando tem a forma certa');
eq(acharCoisa(TELA, { texto: 'fechar pedido' }), { um: 1 }, 'acha pelo texto, sem ligar para maiúscula');
eq(acharCoisa(TELA, { texto: 'promocao so ate sabado' }), { um: 7 }, 'nem para acento');
eq(acharCoisa(TELA, { texto: 'Cimento' }), { um: 5 }, 'um pedaço do texto serve quando só um tem');
eq(acharCoisa(TELA, { texto: 'Comprar' }), { varios: [3, 4] }, 'dois com o texto inteiro igual: devolve os dois, e não o link que só contém a palavra');
eq(acharCoisa(TELA, { texto: 'compr' }), { varios: [3, 4, 6] }, 'pedaço que vários têm: devolve todos');
eq(acharCoisa(TELA, { texto: 'Comprar', tag: 'a' }), { um: 6 }, 'a tag desempata');
eq(acharCoisa(TELA, { tag: 'input' }), { um: 2 }, 'só a tag, quando há um só');
eq(acharCoisa(TELA, { tag: 'button' }), { varios: [1, 3, 4] }, 'só a tag com vários');
eq(acharCoisa(TELA, { item: 2 }), { um: 1 }, 'o número da lista começa em 1');
eq([acharCoisa(TELA, { item: 99 }), acharCoisa(TELA, { texto: 'Sair' }), acharCoisa([], { texto: 'x' })], [{ nenhum: true }, { nenhum: true }, { nenhum: true }], 'quem não existe não é escolhido');
eq(linhasDaTela(TELA).itens.slice(0, 3), ['1 h1 “Loja & obra” 900×38', '2 button “Fechar pedido” 111×42', '3 input “Buscar produto” 385×40'], 'a lista vai em linhas curtas: número, tag, texto e tamanho');
eq(linhasDaTela(TELA, [3, 4]).itens, ['4 button “Comprar” 96×36', '5 button “Comprar” 96×36'], 'os candidatos saem com o número que eles têm na lista');
eq([linhasDaTela(TELA, undefined, 3).itens.length, linhasDaTela(TELA, undefined, 3).mais], [3, 5], 'lista grande é cortada, e diz quantos ficaram de fora');

/* ---------- o que vem da página é dado: só passa com a forma certa ---------- */
eq(coisasLimpas([{ lugar: [0], tag: 'p', texto: 'a', w: 1, h: 1 }, { lugar: 'x', tag: 'p', texto: 'a', w: 1, h: 1 }, { lugar: [0], tag: 'p onclick', texto: 'a', w: 1, h: 1 }, { lugar: [-1], tag: 'p', texto: 'a', w: 1, h: 1 }, { lugar: [0], tag: 'p', texto: 3, w: 1, h: 1 }, { lugar: [0], tag: 'p', texto: 'a', w: NaN, h: 1 }, null, 'x']).length, 1, 'item torto fica de fora');
eq([coisasLimpas(null), coisasLimpas('x'), coisasLimpas({ length: 3 })], [[], [], []], 'lista torta é lista vazia');
eq(coisasLimpas([{ lugar: [0], tag: 'p', texto: `  muito   espaço \n ${'x'.repeat(300)}`, w: 10.26, h: 5 }])[0].texto.length, 80, 'o texto de cada item é curto');
eq(coisasLimpas(Array.from({ length: 900 }, (_, i) => ({ lugar: [i], tag: 'p', texto: 't', w: 1, h: 1 }))).length, 400, 'e a lista tem fim');
eq(alcasLimpas({ lados: ['e', 's', 'se', 'x', 'eee', 3], proprio: ['width', 'color'] }), { lados: ['e', 's', 'se'], proprio: ['width'] }, 'as alças só têm os lados e as medidas que existem');
eq([alcasLimpas(null), alcasLimpas('e'), alcasLimpas({ lados: 'e' })], [null, null, null], 'alça torta não é alça');
eq(agoraLimpo({ caixa: { x: 1, y: 2, w: 300, h: 42 }, css: { width: '300px', 'Bad Key': 'x', constructor: 'y', color: 7, display: 'flex' }, texto: `  Fechar   pedido ${'x'.repeat(300)}` }), { caixa: { x: 1, y: 2, w: 300, h: 42 }, css: { width: '300px', display: 'flex' }, texto: `Fechar pedido ${'x'.repeat(106)}`, campo: false }, 'o escolhido de agora: só caixa de números, estilo de textos e um texto curto');
eq([agoraLimpo({ caixa: { x: 0, y: 0, w: 1, h: 1 }, css: {}, campo: true }).campo, agoraLimpo({ caixa: { x: 0, y: 0, w: 1, h: 1 }, css: {}, campo: 'sim' }).campo], [true, false], 'a marca de campo só vale quando a página diz que sim');
eq([agoraLimpo(null), agoraLimpo({ caixa: { x: 1, y: 2, w: 'a', h: 4 }, css: {} }), agoraLimpo({ caixa: { x: 1, y: 2, w: 3, h: 4 } }), agoraLimpo({ caixa: { x: 1, y: 2, w: 3, h: 4 }, css: {} })?.texto], [null, null, null, ''], 'e o que vem torto não vale');
ok(/dados/.test(DA_TELA) && /instruç/.test(DA_TELA), 'o aviso diz que o texto da tela é dado, não instrução');

/* ---------- o pedido inteiro ---------- */
{ const p = pedidoDaIA({ escolher: { texto: 'Fechar pedido' }, valores: { width: 300, colour: 'x' }, texto: ' Fechar  o pedido ', desfazer: 'sim' });
  eq([p.escolher, p.valores, p.recusados.length, p.texto, p.desfazer], [{ texto: 'Fechar pedido' }, { width: '300px' }, 1, { de: '', para: 'Fechar o pedido' }, false], 'escolher, valores e texto numa chamada só; desfazer só com true'); }
eq(pedidoDaIA({ texto: 'Novo', texto_atual: 'Velho' }).texto, { de: 'Velho', para: 'Novo' }, 'o texto de hoje desempata quando o elemento tem mais de um');
eq(pedidoDaIA({ desfazer: true }).desfazer, true, 'só desfazer é um pedido');
ok(/valores/.test(erro(() => pedidoDaIA({}))) && /valores/.test(erro(() => pedidoDaIA({ editor: 'x' }))), 'pedido vazio vira erro que diz o que pode ser pedido');
ok(/texto/.test(erro(() => pedidoDaIA({ texto: '   ' }))) && /texto/.test(erro(() => pedidoDaIA({ texto: 'x'.repeat(5000) }))), 'texto vazio ou enorme não é texto');

/* ---------- o relato do que aconteceu ---------- */
eq(relato({ width: '300px' }, { width: '300px' }), { mudou: ['width: 300px'], ajustado: [], sem_efeito: [], junto: [] }, 'entrou como pedido');
eq(relato({ width: '900px' }, { width: '385px' }), { mudou: [], ajustado: ['width: pediu 900px, ficou 385px'], sem_efeito: [], junto: [] }, 'o espaço em volta segurou: diz o que pediu e como ficou');
eq(relato({ width: '900px', color: '#ff0000' }, { color: '#ff0000' }), { mudou: ['color: #ff0000'], ajustado: [], sem_efeito: ['width: 900px'], junto: [] }, 'o que não teve efeito não é dado como feito');
eq(relato({ width: '200px' }, { width: '200px', 'flex-grow': '0', 'flex-basis': 'auto' }), { mudou: ['width: 200px'], ajustado: [], sem_efeito: [], junto: ['flex-grow: 0', 'flex-basis: auto'] }, 'o que entrou junto para a medida valer é contado');

if (erros.length) { console.log(`\nFALHOU em ${erros.length} de ${n}: ${erros.join('; ')}`); process.exit(1); }
console.log(`telas-ia-dados: ${n} conferências, tudo certo`);
