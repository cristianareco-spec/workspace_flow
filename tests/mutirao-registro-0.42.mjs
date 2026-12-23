// Mutirão (0.42), base: vários novelos mexendo no mesmo quadro. Cada mudança fica no nome de quem fez, e desfazer
// volta ao começo mesmo com as mudanças intercaladas, sem passar por cima do que a pessoa mexeu.
// Só regras puras.  node tests/mutirao-registro-0.42.mjs
import { desfazer, registrar } from '../src/data/novelos.ts';

let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };
const no = (id, v, extra = {}) => ({ id, type: 'note', position: { x: 0, y: 0 }, data: { text: v }, ...extra });
const quadro = (...nodes) => ({ q: { nodes, edges: [] } });
const texto = (b, id) => b.q.nodes.find((x) => x.id === id)?.data.text;
/**
 * Roda uma história: [quem, id, valor]; quem = 'pessoa' não registra. Valor null apaga.
 * Cada novelo tem o registro dele; `tudo` é o do mutirão inteiro.
 */
function historia(inicio, passos) {
  let b = inicio, tudo = {}; const regs = {};
  for (const [quem, id, valor] of passos) {
    const antes = b;
    const tem = b.q.nodes.some((x) => x.id === id);
    const nodes = valor === null ? b.q.nodes.filter((x) => x.id !== id) : tem ? b.q.nodes.map((x) => (x.id === id ? no(id, valor) : x)) : [...b.q.nodes, no(id, valor)];
    b = { q: { ...b.q, nodes } };
    if (quem !== 'pessoa') { regs[quem] = registrar(regs[quem] ?? {}, antes, b); tudo = registrar(tudo, antes, b); }
  }
  return { b, regs, tudo };
}
const volta = (h, so) => { const r = desfazer(h.b, so ? h.regs[so] : h.tudo); return { b: { ...h.b, ...r.boards }, mantidos: [...new Set(r.mantidos)] }; };

// 1. Um depois do outro no mesmo card: volta ao original.
let h = historia(quadro(no('x', 'orig')), [['A', 'x', 'a1'], ['B', 'x', 'b1']]);
let r = volta(h);
ok(texto(r.b, 'x') === 'orig' && !r.mantidos.length, 'em sequência: ' + texto(r.b, 'x'));
// 2. Intercalado e cruzado.
h = historia(quadro(no('x', 'orig')), [['A', 'x', 'a1'], ['B', 'x', 'b1'], ['A', 'x', 'a2'], ['B', 'x', 'b2']]);
r = volta(h); ok(texto(r.b, 'x') === 'orig' && !r.mantidos.length, 'A, B, A, B: ' + texto(r.b, 'x'));
// 3. B criou, A mexeu: some. A mudou, B apagou: volta com o texto original.
h = historia(quadro(), [['B', 'y', 'novo'], ['A', 'y', 'mexido']]);
r = volta(h); ok(r.b.q.nodes.length === 0, 'criado por um e mexido por outro some');
h = historia(quadro(no('x', 'orig')), [['A', 'x', 'a1'], ['B', 'x', null]]);
r = volta(h); ok(texto(r.b, 'x') === 'orig', 'mudado e depois apagado volta: ' + texto(r.b, 'x'));
// 4. A pessoa mexeu por último: fica como ela deixou.
h = historia(quadro(no('x', 'orig')), [['A', 'x', 'a1'], ['B', 'x', 'b1'], ['pessoa', 'x', 'meu']]);
r = volta(h); ok(texto(r.b, 'x') === 'meu' && r.mantidos.join() === 'x', 'o que a pessoa mexeu fica: ' + texto(r.b, 'x'));
// 5. A pessoa mexeu no meio: volta até a versão dela, não até a antiga (antes, a dela sumia).
h = historia(quadro(no('x', 'orig')), [['A', 'x', 'a1'], ['pessoa', 'x', 'meu'], ['A', 'x', 'a2']]);
r = volta(h); ok(texto(r.b, 'x') === 'meu' && r.mantidos.join() === 'x', 'volta até a mudança da pessoa: ' + texto(r.b, 'x') + ' ' + r.mantidos);
// 6. Só uma tarefa: o que a outra fez depois não se perde.
h = historia(quadro(no('x', 'orig'), no('z', 'z0')), [['A', 'x', 'a1'], ['A', 'z', 'za'], ['B', 'x', 'b1']]);
r = volta(h, 'A'); ok(texto(r.b, 'x') === 'b1' && texto(r.b, 'z') === 'z0' && r.mantidos.join() === 'x', 'só A: ' + texto(r.b, 'x') + ' ' + texto(r.b, 'z') + ' ' + r.mantidos);
r = volta(h, 'B'); ok(texto(r.b, 'x') === 'a1' && texto(r.b, 'z') === 'za' && !r.mantidos.length, 'só B: ' + texto(r.b, 'x'));
h = historia(quadro(no('x', 'orig')), [['A', 'x', 'a1'], ['B', 'x', 'b1'], ['A', 'x', 'a2'], ['B', 'x', 'b2']]);
r = volta(h, 'B'); ok(texto(r.b, 'x') === 'a2' && r.mantidos.join() === 'x', 'cruzado, só B: volta até a última de A: ' + texto(r.b, 'x'));
// 7. Criou e apagou no mesmo trabalho: não sobra nada.
h = historia(quadro(), [['A', 'y', 'novo'], ['A', 'y', null]]);
ok(!Object.keys(h.tudo).length, 'criou e apagou: ' + JSON.stringify(h.tudo));
// 8. O que um desfaz de uma tarefa também sai do registro do mutirão inteiro.
h = historia(quadro(no('x', 'orig')), [['A', 'x', 'a1'], ['B', 'w', 'novo']]);
r = volta(h, 'A'); const depois = registrar(h.tudo, h.b, r.b);
ok(!depois.q.nos.x && depois.q.nos.w, 'o registro do mutirão acompanha: ' + JSON.stringify(Object.keys(depois.q.nos)));

// 9. Prova por sorteio: 3 novelos e, às vezes, a pessoa; 6 cards; 40 mudanças ao acaso; 600 histórias.
// Desfazer tudo deixa cada card como a pessoa deixou por último ou, se ela não mexeu, como era no começo.
let semente = 7; const sorte = (k) => { semente = (semente * 1103515245 + 12345) % 2147483648; return Math.floor(semente / 65536) % k; };
let erros = 0;
for (let k = 0; k < 600; k++) {
  const inicio = quadro(...Array.from({ length: 3 }, (_, i) => no('n' + i, 'orig' + i)));
  const comPessoa = k % 2 === 1;
  const passos = Array.from({ length: 40 }, (_, i) => [comPessoa && sorte(5) === 0 ? 'pessoa' : 'ABC'[sorte(3)], 'n' + sorte(6), sorte(6) === 0 ? null : 'v' + i]);
  // A pessoa não recria um elemento com o mesmo id (no app, cada elemento novo ganha um id novo).
  const la = new Set(inicio.q.nodes.map((q) => q.id));
  for (const p of passos) { if (p[0] === 'pessoa' && !la.has(p[1])) p[0] = 'A'; if (p[2] === null) la.delete(p[1]); else la.add(p[1]); }
  const x = historia(inicio, passos), y = volta(x);
  const espera = Object.fromEntries(inicio.q.nodes.map((q) => [q.id, q.data.text]));
  // (apagar o que já não estava lá não é uma mudança da pessoa)
  const vivos = new Set(Object.keys(espera));
  for (const [quem, id, valor] of passos) {
    if (quem === 'pessoa' && (valor !== null || vivos.has(id))) { if (valor === null) delete espera[id]; else espera[id] = valor; }
    if (valor === null) vivos.delete(id); else vivos.add(id);
  }
  const como = (o) => Object.entries(o).map((q) => q.join('=')).sort().join();
  const veio = Object.fromEntries(y.b.q.nodes.map((q) => [q.id, q.data.text]));
  if (como(veio) !== como(espera) || (!comPessoa && y.mantidos.length)) { erros++; if (erros < 4) console.log('   história', k, como(veio), '|', como(espera), '|', y.mantidos.join()); }
}
ok(erros === 0, `${erros} de 600 histórias não voltaram como deviam`);

// Um card seu que estava numa fase criada pelo novelo: a fase fica, e o card volta para ela. Nunca sobra card sem fase.
{
  const fase = (id) => ({ id, type: 'pipe', position: { x: 0, y: 0 }, data: { fase: id } }), cd = (pai) => no('meu', 'card', { type: 'pipecard', parentId: pai });
  const passo = (reg, a, b) => registrar(reg, a, b);
  const q0 = quadro(fase('Q')), q1 = quadro(fase('Q'), fase('P')), q2 = quadro(fase('Q'), fase('P'), cd('P'));
  for (const [nome, q3] of [['moveu', quadro(fase('Q'), fase('P'), cd('Q'))], ['apagou', quadro(fase('Q'), fase('P'))]]) {
    let reg = passo({}, q0, q1); reg = passo(reg, q2, q3);
    const d = desfazer(q3, reg), nos = d.boards.q.nodes, meu = nos.find((x) => x.id === 'meu');
    ok(meu?.parentId === 'P' && nos.some((x) => x.id === 'P') && d.mantidos.includes('P'), `o novelo ${nome} um card seu que estava na fase dele: ` + JSON.stringify(nos.map((x) => [x.id, x.parentId])));
    ok(nos.findIndex((x) => x.id === 'P') < nos.findIndex((x) => x.id === 'meu'), 'a fase vem antes do card');
  }
}

// O espaço foi apagado depois: não há onde desfazer, e recriar o quadro deixaria um espaço fantasma.
{
  const reg = registrar(registrar({}, quadro(), quadro(no('a', '1'))), { z: { nodes: [no('b', '1')], edges: [] } }, { z: { nodes: [], edges: [] } });
  const d = desfazer({ q: quadro(no('a', '1')).q }, reg);
  ok(Object.keys(d.boards).join() === 'q' && !d.boards.q.nodes.length, 'só mexe no quadro que ainda existe: ' + Object.keys(d.boards));
}

console.log(ruim ? `\n${ruim} de ${n} falharam` : `\n${n} verificações ok`);
process.exit(ruim ? 1 : 0);
