// Camadas ao soltar (0.34): o menor sempre fica por cima de um maior em que encosta, para continuar pegável.
// Uso: node tests/camadas-0.34.mjs
import { empilharAoSoltar, paraFrenteAoPegar } from '../src/screens/canvas/arrange.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const no = (id, x, y, w, h, extra = {}) => ({ id, type: 'card', position: { x, y }, width: w, height: h, data: {}, ...extra });
const zDe = (ns) => Object.fromEntries(ns.map((n) => [n.id, n.zIndex ?? 0]));
const cima = (ns, a, b) => { const z = zDe(ns), i = Object.fromEntries(ns.map((n, k) => [n.id, k])); return z[a] > z[b] || (z[a] === z[b] && i[a] > i[b]); };

// 1) texto pequeno solto sobre card de dev criado depois: o texto sobe
let ns = [no('txt', 100, 100, 120, 40), no('dev', 0, 0, 800, 600)];
let r = empilharAoSoltar(ns, new Set(['txt']));
ok(cima(r, 'txt', 'dev'), 'texto solto sobre o card grande ficou escondido');
ok(zDe(r).dev === 0, 'o maior não devia mudar de camada');
// 2) card grande solto sobre pequenos: os pequenos ficam por cima
ns = [no('a', 50, 50, 100, 40), no('b', 300, 300, 100, 40), no('big', 0, 0, 800, 600, { zIndex: 9 })];
r = empilharAoSoltar(ns, new Set(['big']));
ok(cima(r, 'a', 'big') && cima(r, 'b', 'big'), 'pequenos ficaram debaixo do grande solto em cima deles');
// 3) sem esconder nada: não muda a ordem escolhida
ns = [no('dev', 0, 0, 800, 600), no('txt', 100, 100, 120, 40)];
r = empilharAoSoltar(ns, new Set(['txt']));
ok(r === ns, 'mexeu nas camadas sem precisar');
ns = [no('x', 0, 0, 100, 100), no('y', 500, 500, 100, 100)];
ok(empilharAoSoltar(ns, new Set(['x'])) === ns, 'mexeu sem sobreposição');
// 4) fundo (fase) e filhos (cards de pipe) ficam fora
ns = [no('f', 0, 0, 1000, 900, { type: 'phase', zIndex: -1 }), no('c', 10, 10, 100, 40, { parentId: 'p' }), no('n', 20, 20, 100, 40)];
r = empilharAoSoltar(ns, new Set(['n']));
ok(zDe(r).f === -1 && zDe(r).c === 0, 'mexeu na fase de fundo ou no filho');
// 5) quem já estava em cima do grande continua visível depois de ele subir
ns = [no('base', 0, 0, 1200, 900), no('mid', 100, 100, 500, 400), no('nota', 120, 120, 80, 30)];
// mid e nota já estão em cima da base; solta a base de novo no mesmo lugar: nada muda
ok(empilharAoSoltar(ns, new Set(['base'])) === ns, 'base solta mexeu sem precisar');
// mid (escondido) debaixo da base: sobe e leva a nota junto, nota acima do mid
ns = [no('nota', 120, 120, 80, 30, { zIndex: 3 }), no('mid', 100, 100, 500, 400), no('base', 0, 0, 1200, 900, { zIndex: 2 })];
r = empilharAoSoltar(ns, new Set(['mid']));
ok(cima(r, 'mid', 'base') && cima(r, 'nota', 'mid'), 'nota ficou escondida pelo card que subiu: ' + JSON.stringify(zDe(r)));
// 6) ao pegar, o que está na mão vem para a frente
ns = [no('a', 0, 0, 100, 100), no('b', 0, 0, 100, 100, { zIndex: 4 })];
r = paraFrenteAoPegar(ns, new Set(['a']));
ok(cima(r, 'a', 'b'), 'ao pegar, não veio para a frente');
ok(paraFrenteAoPegar(r, new Set(['a'])) === r, 'já na frente: não devia mudar');
console.log(erros.length ? `camadas: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'camadas: sem erros');
process.exit(erros.length ? 1 : 0);
