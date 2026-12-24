// Janelas do Workspace da Frota (0.41): cada coisa num lugar só, sempre dentro da área e sem sobrar janela de tarefa que saiu.
// Uso: node --experimental-strip-types tests/frota-abertos-0.41.mjs
import assert from 'node:assert/strict';
import { abrirTelas, conter, encaixarCodigo, idDe, lugarDaJanela, soltarCodigo, useAbertos } from '../src/data/frotaAbertos.ts';
const A = () => useAbertos.getState(), ids = () => A().janelas.map((j) => j.id), topo = () => [...A().janelas].sort((a, b) => b.z - a.z)[0].id;
const zera = (tela = { w: 1200, h: 700 }) => useAbertos.setState({ janelas: [], aqui: new Set(), tela, medida: true }); // `medida`: o Workspace já está na tela

// a mesma coisa não abre duas vezes: vem para a frente
zera(); const t = A().janela({ k: 'tarefa', id: 'a' }), f = A().janela({ k: 'arquivo', id: 'a', arquivo: 'src/x.ts' });
assert.deepEqual([t, f], ['t:a', 'f:a|src/x.ts']); assert.equal(topo(), f);
assert.equal(A().janela({ k: 'tarefa', id: 'a', arquivo: 'src/y.ts' }), t); assert.equal(ids().length, 2); assert.equal(topo(), t);
assert.equal(A().janelas.find((j) => j.id === t).c.arquivo, 'src/y.ts', 'reaberta, mostra o arquivo pedido agora');
A().frente(f); assert.equal(topo(), f); const antes = A().janelas; A().frente(f); assert.equal(A().janelas, antes, 'quem já está na frente não redesenha tudo');

// aberto no quadro ou na janela, nunca nos dois
A().abrirAqui(t); assert.deepEqual([ids(), [...A().aqui]], [[f], [t]]);
A().janela({ k: 'tarefa', id: 'a' }); assert.deepEqual([...A().aqui], []);
A().abrirAqui('i:src/x.ts'); A().janela({ k: 'arquivo', id: 'a', arquivo: 'src/x.ts' }, 'i:src/x.ts'); assert.deepEqual([...A().aqui], [], 'o cartão do quadro que virou janela fecha no quadro');
A().abrirAqui('a:/p/loja|src/x.ts'); A().abrirAqui('a:/p/loja|src/xx.ts'); A().janela({ k: 'arquivo', id: 'b', arquivo: 'src/x.ts' }); assert.deepEqual([...A().aqui], ['a:/p/loja|src/xx.ts'], 'o mesmo arquivo pedido por outro caminho também recolhe na teia');
A().abrirAqui('a:/p/loja|src/xx.ts', false); A().fechar('f:b|src/x.ts'); A().fechar(f); assert.deepEqual(ids(), [t]);

// cards de código podem repetir (dois terminais), e mudar um não mexe no outro
zera(); const card = (root) => ({ k: 'card', de: 'Tela', d: { kind: 'term', root } }); const c1 = A().janela(card('frota:a')), c2 = A().janela(card('frota:a')); assert.notEqual(c1, c2);
A().mudarCard(c1, { cmd: 'npm test' }); assert.deepEqual(A().janelas.map((j) => j.c.d.cmd), ['npm test', undefined]);

// dez janelas em telas de tamanhos bem diferentes: todas inteiras à vista
for (const tela of [{ w: 1200, h: 700 }, { w: 900, h: 480 }, { w: 390, h: 640 }]) {
  zera(tela); for (let i = 0; i < 10; i++) A().janela({ k: ['tarefa', 'arquivo', 'passo'][i % 3], id: `x${i}`, arquivo: 'a', n: i });
  for (const j of A().janelas) assert.ok(j.x >= 0 && j.y >= 0 && j.x + j.w <= tela.w && j.y + j.h <= tela.h, `${tela.w}x${tela.h}: ${JSON.stringify([j.x, j.y, j.w, j.h])}`);
}
// arrastada para longe, sobra a barra para puxar de volta; esticada, não passa da área
const tela = { w: 1000, h: 600 }; let j = conter({ x: 5000, y: 5000, w: 520, h: 400 }, tela); assert.ok(j.x <= 920 && j.y <= 560);
j = conter({ x: -5000, y: -5000, w: 520, h: 400 }, tela); assert.ok(j.x + j.w >= 80 && j.y === 0, 'a barra fica em cima, nunca acima da tela');
j = conter({ x: 0, y: 0, w: 9000, h: 10 }, tela); assert.deepEqual([j.w, j.h], [1000, 200]);
assert.equal(lugarDaJanela([], { k: 'tarefa', id: 'a' }, tela).x + lugarDaJanela([], { k: 'tarefa', id: 'a' }, tela).w <= 1000, true);
assert.notEqual(idDe({ k: 'card', de: '', d: { kind: 'term' } }), idDe({ k: 'card', de: '', d: { kind: 'term' } }));

// tarefa descartada leva as janelas dela; a que já entrou no projeto perde só o que mexia na cópia
zera(); A().janela({ k: 'tarefa', id: 'fica' }); A().janela({ k: 'tarefa', id: 'saiu' }); A().janela({ k: 'passo', id: 'saiu', n: 1 }); A().janela(card('frota:fica')); A().janela(card('frota:juntada')); A().janela(card('/casa/loja'));
A().limpar(new Set(['fica', 'juntada']), new Set(['fica'])); assert.deepEqual(A().janelas.map((x) => x.c.d?.root ?? x.id), ['t:fica', 'frota:fica', '/casa/loja']);
const igual = A().janelas; A().limpar(new Set(['fica']), new Set(['fica'])); assert.equal(A().janelas, igual, 'nada saiu, nada redesenha');

// Editor de telas (0.42): uma janela por projeto; o código solto sai de dentro dela, fica sempre à vista e volta para o lugar
zera(); const tl = abrirTelas('/casa/loja', 'Loja'), J = (id) => A().janelas.find((x) => x.id === id); assert.equal(abrirTelas('/casa/loja', 'Loja'), tl); assert.notEqual(abrirTelas('/casa/site', 'Site'), tl); assert.equal(A().janelas.length, 2);
A().frente(tl); const largura = J(tl).w, cod = soltarCodigo(tl, 360); assert.equal(soltarCodigo(tl, 360), '', 'o código não sai duas vezes');
assert.deepEqual([J(tl).c.d.par, J(cod).c.d.par, J(cod).c.d.root], [cod, tl, '/casa/loja']); assert.ok(J(tl).w <= largura - 340 && J(cod).x >= J(tl).x + J(tl).w && J(cod).x + J(cod).w <= 1200, JSON.stringify([J(tl), J(cod)].map((x) => [x.x, x.w])));
const outra = A().janela({ k: 'tarefa', id: 'a' }); A().frente(tl); assert.equal(topo(), cod, 'clicar na página não esconde o código'); assert.ok(J(tl).z > J(outra).z); const duas = A().janelas; A().frente(tl); assert.equal(A().janelas, duas, 'as duas já estão na frente');
encaixarCodigo(cod); assert.deepEqual([J(cod), J(tl).c.d.par], [undefined, undefined]); assert.ok(J(tl).w >= largura - 20 && J(tl).x + J(tl).w <= 1200, `${J(tl).w} de ${largura}`); assert.equal(topo(), tl);
// a janela aberta no fundo (0.43, o terminal que a vista Telas põe para rodar): existe, mas não aparece nem conta como a da frente
zera(); { const vista = A().janela({ k: 'tarefa', id: 'a' }), term = A().janela({ k: 'card', de: 'Loja', d: { kind: 'terminal', title: 'npm run dev', preset: 'rodar', root: '/casa/loja' } }, undefined, true);
  assert.equal(J(term).fundo, true, 'abre sem aparecer'); assert.ok(!J(vista).fundo, 'as outras continuam à vista');
  A().frente(term); assert.ok(!J(term).fundo, 'vir para a frente mostra a janela'); assert.equal(topo(), term);
  A().janela({ k: 'tarefa', id: 'a' }, undefined, true); assert.ok(!J(vista).fundo, 'pedir no fundo uma janela que já aparece não a esconde');
  const outro = A().janela({ k: 'card', de: 'Loja', d: { kind: 'terminal', title: 'npm run dev', preset: 'rodar', root: '/casa/outra' } }, undefined, true), z = J(outro).z; A().frente(outro); assert.ok(!J(outro).fundo && J(outro).z >= z, 'a que estava no fundo aparece por cima'); }
// aberta antes de a área existir (0.43: a IA abre uma tela com a pessoa em outra parte do trama): o lugar de verdade vem na primeira medida
{ useAbertos.setState({ janelas: [], aqui: new Set(), tela: { w: 1200, h: 700 }, medida: false });
  const id = abrirTelas('/casa/loja', 'loja', 'http://localhost:3000/clientes'), outra = A().janela({ k: 'tarefa', id: 'q' }), J = (x = id) => A().janelas.find((j) => j.id === x), cx = (j) => [j.x, j.y, j.w, j.h];
  const area = { w: 1000, h: 560 }; A().medir(area);
  for (const j of [J(), J(outra)]) assert.ok(j.x >= 12 && j.x + j.w <= area.w - 12 && j.y >= 12 && j.y + j.h <= area.h - 12, `na primeira medida a janela cabe inteira na área, com folga: ${cx(j)}`);
  assert.deepEqual(cx(J()), cx(lugarDaJanela([], J().c, area)), 'no lugar de uma janela aberta com a área à vista');
  assert.notDeepEqual(cx(J()).slice(0, 2), cx(J(outra)).slice(0, 2), 'e duas abertas antes não ficam uma em cima da outra');
  assert.ok(!('semLugar' in J()) && A().medida, 'daí em diante ela é uma janela como as outras');
  // depois disso o lugar é da pessoa: outra medida não a devolve ao lugar de saída
  A().por(id, { x: 40, y: 30, w: 500, h: 400 }); A().medir({ w: 1100, h: 600 }); assert.deepEqual(cx(J()), [40, 30, 500, 400], 'mudar o tamanho da área não tira a janela de onde a pessoa pôs');
  // e a que abre com a área já medida fica onde abriu
  const t2 = A().janela({ k: 'tarefa', id: 'z' }), antes = cx(J(t2)); A().medir({ w: 1100, h: 600, dir: 0 }); assert.deepEqual(cx(J(t2)), antes, 'a aberta com a área medida não muda de lugar na medida seguinte');
  // a conversa com a IA aberta na primeira medida: a janela já nasce ao lado dela
  useAbertos.setState({ janelas: [], aqui: new Set(), tela: { w: 1200, h: 700 }, medida: false }); const e = abrirTelas('/casa/loja', 'loja'); A().medir({ w: 1300, h: 700, dir: 420 });
  assert.ok(J(e).x >= 12 && J(e).x + J(e).w <= 1300 - 420 - 12, `com a conversa aberta, a janela nasce ao lado dela: ${cx(J(e))}`); }
console.log(JSON.stringify({ erros: [] }));
