/**
 * Editor de telas (0.42.1): quem preenche o espaço que sobra ganha tamanho próprio quando é esticado. Só regras, sem tela.
 *   node --experimental-strip-types --no-warnings tests/telas-esticar-dados-0.42.mjs
 */
import { comTamanhoProprio, semMedidaPresa, resumoParaIA } from '../src/data/telas/esticar.ts';
import { ler } from '../src/data/telas/codigo.ts';
import { acharRegra, mudarBloco } from '../src/data/telas/css.ts';
import { temaPadrao, trocasPara } from '../src/data/telas/tailwind.ts';
import { resultado, valido } from '../src/data/telas/planejar.ts';
import { valoresLimpos } from '../src/data/telas/aviso.ts';
import { PROPS } from '../src/data/telas/pagina.ts';

const erros = []; let n = 0;
const ok = (v, o, x) => { n++; if (!v) { erros.push(o); console.log('FALHOU', o, x === undefined ? '' : JSON.stringify(x)); } };
const eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });

/* ---------- 1. a regra: quando a medida precisa de companhia ---------- */
{
  const el = (pai, css = {}) => ({ pai, css: { 'flex-grow': '0', 'flex-basis': 'auto', position: 'static', ...css } }), cheio = { 'flex-grow': '1', 'flex-basis': '0%' };
  eq(comTamanhoProprio({ width: '240px' }, el('flex row', cheio)), { width: '240px', 'flex-grow': '0', 'flex-basis': 'auto' }, 'flex: 1 numa linha: a largura leva junto o que faz ela valer');
  eq(comTamanhoProprio({ width: '240px' }, el('flex row')), { width: '240px' }, 'quem já tem tamanho próprio não ganha nada a mais');
  eq(comTamanhoProprio({ width: '240px' }, el('inline-flex row-reverse', { 'flex-grow': '2' })), { width: '240px', 'flex-grow': '0' }, 'só cresce (grow), sem base: muda só o que precisa');
  eq(comTamanhoProprio({ width: '240px' }, el('flex row', { 'flex-basis': '200px' })), { width: '240px', 'flex-basis': 'auto' }, 'base fixa (basis) manda mais que a largura: ela sai');
  eq(comTamanhoProprio({ height: '90px' }, el('flex row', cheio)), { height: '90px' }, 'numa linha, a altura não é o eixo que o flex reparte');
  eq(comTamanhoProprio({ height: '90px', width: '50px' }, el('flex column', cheio)), { height: '90px', width: '50px', 'flex-grow': '0', 'flex-basis': 'auto' }, 'numa coluna, é a altura que leva');
  eq(comTamanhoProprio({ width: '240px' }, el('block row', cheio)), { width: '240px' }, 'fora de um flex, flex: 1 não quer dizer nada');
  eq(comTamanhoProprio({ width: '240px' }, el('grid row', cheio)), { width: '240px' }, 'numa grade também não');
  eq(comTamanhoProprio({ width: '240px' }, el('flex row', { ...cheio, position: 'absolute' })), { width: '240px' }, 'elemento solto da linha (absolute) não é item dela');
  eq(comTamanhoProprio({ width: '100%' }, el('flex row', cheio)), { width: '100%' }, 'só medida em pontos pede tamanho próprio');
  eq(comTamanhoProprio({ 'padding-left': '8px' }, el('flex row', cheio)), { 'padding-left': '8px' }, 'o que não é tamanho passa direto');
  eq(comTamanhoProprio({ width: '240px', 'flex-grow': '1' }, el('flex row', cheio)), { width: '240px', 'flex-grow': '1', 'flex-basis': 'auto' }, 'quem pediu o próprio crescimento é obedecido');
  eq(comTamanhoProprio({ width: '240px' }, { pai: 'flex row', css: {} }), { width: '240px' }, 'página antiga, que não conta o flex do elemento: nada a mais');
  // a medida que o espaço em volta recusou sai, e a companhia dela sai junto: sozinha, ela encolheria o elemento
  eq(semMedidaPresa({ 'flex-grow': '0', 'flex-basis': 'auto' }, el('flex row', cheio)), {}, 'sem a largura, a companhia não fica');
  eq(semMedidaPresa({ width: '200px', 'flex-grow': '0', 'flex-basis': 'auto' }, el('flex row', cheio)), { width: '200px', 'flex-grow': '0', 'flex-basis': 'auto' }, 'com a largura, fica tudo');
  eq(semMedidaPresa({ height: '40px', 'flex-grow': '0', 'flex-basis': 'auto' }, el('flex row', cheio)), { height: '40px' }, 'ficou só a altura, que não é o eixo da linha');
  eq(semMedidaPresa({ 'flex-grow': '0', color: '#000000' }, el('block row')), { 'flex-grow': '0', color: '#000000' }, 'fora de um flex, não mexe em nada');
}

/* ---------- 2. o que pode ser pedido ---------- */
{
  ok(PROPS.includes('flex-grow') && PROPS.includes('flex-basis'), 'a página lê e conta quem manda no flex do elemento');
  eq([valido('flex-grow', '0'), valido('flex-grow', '1'), valido('flex-grow', '2.5'), valido('flex-grow', '-1'), valido('flex-grow', 'calc(1)'), valido('flex-basis', 'auto'), valido('flex-basis', '200px'), valido('flex-basis', '0%'), valido('flex-basis', 'content'), valido('flex-basis', '50%')], [true, true, true, false, false, true, true, true, false, false], 'só valores que o editor sabe escrever');
  eq(valoresLimpos({ width: '240px', 'flex-grow': '0', 'flex-basis': 'auto', 'flex-shrink': '0', flex: 'none' }), { width: '240px', 'flex-grow': '0', 'flex-basis': 'auto' }, 'a porta deixa passar a medida e a companhia dela, e mais nada');
}

/* ---------- 3. Tailwind ---------- */
{
  const t = (val, manda, ativas, v = 4) => { const r = trocasPara(val, { tema: temaPadrao(v), manda, ativas, css: {} }); return [r.trocas.map((y) => `${y.sai ?? (y.depois ? `${y.depois}+` : '+')}>${y.entra ?? ''}`).join(' '), r.tirar, r.nao]; }, proprio = { width: '240px', 'flex-grow': '0', 'flex-basis': 'auto' };
  eq(t(proprio, { 'flex-grow': 'flex-1', 'flex-basis': 'flex-1' }, ['flex-1', 'px-3']), ['+>w-60 flex-1>flex-initial', ['flex-1'], []], 'flex-1 vira flex-initial, e a largura entra');
  eq(t(proprio, { 'flex-grow': 'md:flex-1', 'flex-basis': 'md:flex-1' }, ['md:flex-1'], 3), ['+>w-60 md:flex-1>md:flex-initial', ['md:flex-1'], []], 'com a condição da classe (md:), no Tailwind 3 também');
  eq(t({ width: '240px', 'flex-grow': '0' }, { 'flex-grow': 'flex-auto' }, ['flex-auto']), ['+>w-60 flex-auto>flex-initial', ['flex-auto'], []], 'flex-auto (base automática): só o crescimento muda, e dá no mesmo flex-initial');
  eq(t({ width: '240px', 'flex-grow': '0' }, { 'flex-grow': 'grow' }, ['grow']), ['+>w-60 grow>grow-0', ['grow'], []], 'grow vira grow-0');
  eq(t({ width: '240px', 'flex-grow': '0' }, { 'flex-grow': 'flex-grow' }, ['flex-grow'], 3), ['+>w-60 flex-grow>grow-0', ['flex-grow'], []], 'o nome antigo (flex-grow) também');
  eq(t({ width: '240px', 'flex-basis': 'auto' }, { 'flex-basis': 'basis-1/3' }, ['basis-1/3']), ['+>w-60 basis-1/3>basis-auto', ['basis-1/3'], []], 'base fixa vira basis-auto');
  eq(t(proprio, { 'flex-grow': 'campo', 'flex-basis': 'campo' }, ['campo']), ['+>w-60 campo+>grow-0 campo+>basis-auto', [], []], 'classe de outro lugar (um plugin, um @apply): ela fica, e as do Tailwind entram ao lado');
  eq(t(proprio, {}, []), ['+>w-60 +>grow-0 +>basis-auto', [], []], 'ninguém manda: entram as três');
  eq(t({ 'flex-grow': '1' }, { 'flex-grow': 'grow-0' }, ['grow-0']), ['grow-0>grow', ['grow-0'], []], 'e a volta: preencher de novo');
  eq(t({ 'flex-basis': '200px' }, {}, []), ['+>basis-50', [], []], 'base em pontos usa a régua do tema');
}

/* ---------- 4. arquivo de estilo ---------- */
{
  const m = (t, val, cam = ['.a']) => { const l = ler(t, 'src/a.css'), b = acharRegra(l, cam); if (!b) return null; const e = mudarBloco(t, b, val); return e && resultado(t, 'src/a.css', e); }, proprio = { 'flex-grow': '0', 'flex-basis': 'auto', width: '240px' };
  eq(m('.a { flex: 1; }', proprio), '.a { flex: 0 1 auto; width: 240px; }', 'flex: 1 escrito numa linha só: as partes mudam ali mesmo');
  eq(m('.a { flex: 1 1 0%; color: red; }', proprio), '.a { flex: 0 1 auto; color: red; width: 240px; }', 'as três partes escritas');
  eq(m('.a { flex: auto; }', { 'flex-grow': '0' }), '.a { flex: 0 1 auto; }', 'flex: auto');
  eq(m('.a { flex: 2 0 120px; }', proprio), '.a { flex: 0 0 auto; width: 240px; }', 'guarda o que não foi pedido (o encolher)');
  eq(m('.a { flex: none; }', { 'flex-grow': '1' }), '.a { flex: 1 0 auto; }', 'flex: none');
  eq(m('.a { flex: 3; }', { 'flex-basis': 'auto' }), '.a { flex: 3 1 auto; }', 'um número só');
  eq(m('.a { flex: 1 200px; }', { 'flex-grow': '0' }), '.a { flex: 0 1 200px; }', 'número e base');
  eq(m('.a { flex: 200px; }', { 'flex-grow': '0' }), '.a { flex: 0 1 200px; }', 'só a base');
  eq(m('.a { flex-grow: 1; }', { 'flex-grow': '0' }), '.a { flex-grow: 0; }', 'parte escrita sozinha: troca o valor');
  eq(m('.a { flex: 1; flex-grow: 2; }', proprio), '.a { flex: 1 1 auto; flex-grow: 0; width: 240px; }', 'cada parte muda onde ela foi escrita por último');
  eq(m('.a { flex-grow: 2; flex: 1; }', proprio), '.a { flex-grow: 2; flex: 0 1 auto; width: 240px; }', 'a linha de baixo manda, e é ela que muda');
  eq(m('.a { flex: var(--f); }', { 'flex-grow': '0', 'flex-basis': 'auto' }), '.a { flex: var(--f); flex-grow: 0; flex-basis: auto; }', 'valor que só a página sabe (variável): as partes entram depois dele');
  eq(m('.a { color: red; }', { 'flex-grow': '0' }), '.a { color: red; flex-grow: 0; }', 'regra sem flex: a parte entra no fim');
  eq(m('.a { flex: 1; }', { 'flex-grow': '1', 'flex-basis': '0%' }), '.a { flex: 1; }', 'voltar ao que era não muda o arquivo');
}

/* ---------- 5. o que a IA lê do elemento escolhido ---------- */
{
  const el = { tag: 'input', componente: '', textos: [], caixa: { x: 10, y: 20, w: 371.4, h: 40 }, pai: 'flex row', filhos: 0, css: { display: 'block', position: 'static', 'flex-grow': '1', 'flex-basis': '0%', 'padding-top': '8px', 'padding-right': '12px', 'padding-bottom': '8px', 'padding-left': '12px', 'margin-top': '0px', 'margin-right': '0px', 'margin-bottom': '0px', 'margin-left': '0px', 'column-gap': 'normal', 'row-gap': 'normal', width: '371.4px', height: '40px' } };
  eq(resumoParaIA(el, { lados: ['e', 's', 'se'], proprio: ['width'] }), { tag: 'input', largura: 371, altura: 40, espaco_por_dentro: '8 12', dentro_de: 'linha (flex)', preenche: 'a largura que sobra na linha. Ao mudar a largura, ele passa a ter tamanho próprio.', lados_que_esticam: ['direita', 'baixo'] }, 'tamanho, espaço e para que lado ele estica, em palavras');
  const b = { tag: 'button', componente: 'Botao', textos: ['Fechar pedido'], caixa: { x: 0, y: 0, w: 143, h: 42 }, pai: 'grid row', filhos: 0, css: { display: 'block', position: 'static', 'flex-grow': '0', 'flex-basis': 'auto', 'padding-top': '12px', 'padding-right': '24px', 'padding-bottom': '12px', 'padding-left': '24px', 'column-gap': '8px', 'row-gap': '8px' } };
  eq(resumoParaIA(b, null), { tag: 'button', componente: 'Botao', texto: 'Fechar pedido', largura: 143, altura: 42, espaco_por_dentro: '12 24', dentro_de: 'grade' }, 'botão numa grade, sem a leitura dos lados');
  eq(resumoParaIA({ ...b, css: { ...b.css, display: 'flex', 'padding-left': '10px' }, filhos: 3, pai: 'flex column' }, { lados: ['e', 'w'], proprio: [] }), { tag: 'button', componente: 'Botao', texto: 'Fechar pedido', largura: 143, altura: 42, espaco_por_dentro: '12 24 12 10', vao_entre_filhos: 8, dentro_de: 'coluna (flex)', lados_que_esticam: ['direita', 'esquerda'] }, 'os quatro lados quando diferem, e o vão de quem tem filhos em flex');
}

console.log(erros.length ? `\nFALHOU em ${erros.length} de ${n}: ${erros.join('; ')}` : `telas-esticar-dados: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
