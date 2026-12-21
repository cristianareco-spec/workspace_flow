// 0.40: fase do pipe com rolagem própria (regra pura).
import { aplicarRolagem, deslocMax, prender, deslocParaVer, ALT_ROLAGEM, PASSO, TOPO, VISIVEIS } from '../src/data/rolagemFase.ts';
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const fase = (id, n) => {
  const f = { id, type: 'pipe', position: { x: 0, y: 0 }, width: 300, height: TOPO + n * PASSO + 64, data: { fase: id } };
  const cards = Array.from({ length: n }, (_, j) => ({ id: `${id}-${j}`, type: 'pipecard', parentId: id, position: { x: 18, y: TOPO + j * PASSO }, width: 264, height: 136, data: { title: 'C' + j } }));
  return [f, ...cards];
};
// 1) fase pequena não muda nada (mesma lista)
const pequena = fase('a', VISIVEIS);
ok(aplicarRolagem(pequena, {}).lista === pequena, 'fase com 6 cards não devia ter rolagem');
// 2) fase grande: altura fixa, só 6 cards desenhados
const grande = fase('b', 400);
let r = aplicarRolagem(grande, {});
ok(r.lista[0].height === ALT_ROLAGEM, 'altura da fase com rolagem: ' + r.lista[0].height);
ok(r.lista.filter((n) => n.type === 'pipecard' && !n.hidden).length === VISIVEIS, 'cards visíveis: ' + r.lista.filter((n) => n.type === 'pipecard' && !n.hidden).length);
ok(r.info.b.acima === 0 && r.info.b.abaixo === 394, 'contagem acima/abaixo: ' + JSON.stringify(r.info.b));
ok(r.lista[0].data.__rolagem && !grande[0].data.__rolagem, 'o original não pode ganhar dados de tela');
// 3) rolar 10 linhas: mostra do 10 ao 15, deslocados para a janela
r = aplicarRolagem(grande, { b: 10 * PASSO + 40 });
const vis = r.lista.filter((n) => n.type === 'pipecard' && !n.hidden).map((n) => n.id);
ok(vis[0] === 'b-10' && vis.length === VISIVEIS, 'janela depois de rolar: ' + vis.join(','));
ok(r.lista.find((n) => n.id === 'b-10').position.y === TOPO, 'card do topo da janela no lugar do primeiro');
ok(grande.find((n) => n.id === 'b-10').position.y === TOPO + 10 * PASSO, 'a posição real do card não muda');
// 4) não passa do fim nem do começo
const max = deslocMax(grande.slice(1));
ok(prender(1e9, max) === max && prender(-50, max) === 0, 'limites da rolagem');
r = aplicarRolagem(grande, { b: 1e9 });
ok(!r.lista.find((n) => n.id === 'b-399').hidden && r.info.b.abaixo === 0, 'no fim aparece o último card');
// 5) mostrar um card: rola até ele, sem mexer se já está à vista
ok(deslocParaVer(TOPO + 2 * PASSO, 0, max) === 0, 'card visível: não rola');
ok(deslocParaVer(TOPO + 50 * PASSO, 0, max) === 50 * PASSO, 'card longe: rola até ele');
ok(deslocParaVer(TOPO + 399 * PASSO, 0, max) === max, 'último card: rola até o fim');
console.log(falhas ? `rolagem-fase: ${falhas} falha(s)` : 'rolagem-fase: sem erros');
process.exit(falhas ? 1 : 0);
