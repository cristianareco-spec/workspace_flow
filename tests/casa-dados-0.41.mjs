// Projeto de casa (0.41): geometria das paredes, cômodos, encaixe e edição. Roda sem navegador.
// Uso: node tests/casa-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts');
const { contornos, comodosDe, areaDe, novaCasa, casaDeComodos, sincronizar, moverParede, moverPonto, inserirRetangulo, grudar, telhadoAutomatico, areaTelhado, areasDaCasa, escadaMedidas, encostar, sugerirEstrutura, normCasa, apagarPeca, abrirAutomatico, novoPavimento, inserirParede, posicaoLivre } = C;

let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const perto = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const P = (id, a, b, tipo = 'bloco14', x = {}) => ({ id, a, b, tipo, ...x });
const nivel = (paredes, x = {}) => ({ ...novaCasa().niveis[0], paredes, comodos: [], ...x });
const ret = (w, d) => [P('n', [0, 0], [w, 0]), P('l', [w, 0], [w, d]), P('s', [w, d], [0, d]), P('o', [0, d], [0, 0])];

/* 1. Cantos: em L a parede fecha em meia-esquadria, sem buraco e sem sobrepor */
{
  const ps = ret(4, 3), c = contornos(ps), esp = 0.15;
  const soma = ps.reduce((s, p) => s + areaDe(c.get(p.id)), 0);
  // anel exato: retângulo de fora menos o de dentro
  t('cantos: a soma das paredes é o anel exato', perto(soma, (4 + esp) * (3 + esp) - (4 - esp) * (3 - esp), 1e-6), soma);
}
/* 2. Encontro em T: a que chega para na face da que passa */
{
  const ps = [P('a', [0, 0], [6, 0]), P('b', [3, 0], [3, 4])], c = contornos(ps);
  t('T: a parede que passa continua inteira', perto(areaDe(c.get('a')), 6 * 0.15, 1e-6));
  t('T: a que chega começa na face', perto(areaDe(c.get('b')), (4 - 0.075) * 0.15, 1e-6), areaDe(c.get('b')));
}
/* 3. Encontro de três e de quatro pontas: sem buraco no miolo */
{
  const tres = [P('a', [0, 0], [3, 0]), P('b', [3, 0], [6, 0]), P('c', [3, 0], [3, 3])], c = contornos(tres);
  const s = tres.reduce((q, p) => q + areaDe(c.get(p.id)), 0);
  t('três pontas: soma sem sobrepor', perto(s, 6 * 0.15 + (3 - 0.075) * 0.15, 1e-6), s);
  const quatro = [P('a', [0, 0], [3, 0]), P('b', [3, 0], [6, 0]), P('c', [3, 0], [3, 3]), P('d', [3, 0], [3, -3])], c4 = contornos(quatro);
  const s4 = quatro.reduce((q, p) => q + areaDe(c4.get(p.id)), 0);
  t('quatro pontas: soma sem sobrepor', perto(s4, 6 * 0.15 + 2 * (3 - 0.075) * 0.15, 1e-6), s4);
}
/* 4. Ângulo muito fechado não vira espeto */
{
  const ps = [P('a', [0, 0], [5, 0]), P('b', [0, 0], [5, 0.2])], c = contornos(ps);
  const longe = Math.max(...[...c.values()].flat().map(([x, y]) => Math.hypot(x, y)));
  t('ângulo fechado: sem espeto', longe < 6, longe);
}
/* 5. Cômodos saem das paredes, com a área de dentro */
{
  const f = comodosDe(ret(4, 3));
  t('um cômodo', f.length === 1, f.length);
  t('área útil é a de dentro', perto(f[0].area, 3.85 * 2.85, 1e-6), f[0]?.area);
  t('perímetro de dentro', perto(f[0].per, 2 * (3.85 + 2.85), 1e-6));
  const g = comodosDe([...ret(6, 4), P('m', [3, 0], [3, 4], 'bloco9')]);
  t('parede no meio vira dois cômodos', g.length === 2 && perto(g[0].area + g[1].area, (6 - 0.15 - 0.12) * 3.85, 1e-6), g.map((x) => x.area));
  t('parede solta não atrapalha', comodosDe([...ret(6, 4), P('m', [3, 0], [3, 2])]).length === 1);
  const cruz = comodosDe([...ret(6, 4), P('v', [3, 0], [3, 4]), P('h', [0, 2], [6, 2])]);
  t('paredes que se cruzam fazem quatro', cruz.length === 4, cruz.length);
  t('aberto não fecha', comodosDe(ret(4, 3).slice(0, 3)).length === 0);
}
/* 6. Cômodo dentro de cômodo vira furo */
{
  const dentro = ret(2, 2).map((p) => ({ ...p, id: 'i' + p.id, a: [p.a[0] + 2, p.a[1] + 2], b: [p.b[0] + 2, p.b[1] + 2] }));
  const f = comodosDe([...ret(8, 8), ...dentro]).sort((a, b) => b.area - a.area);
  t('ilha: desconta o de dentro', f.length === 2 && perto(f[0].area, 7.85 * 7.85 - 2.15 * 2.15, 1e-6), f.map((x) => x.area));
}
/* 7. O nome do cômodo sobrevive à edição */
{
  let n = sincronizar(nivel([...ret(6, 4), P('m', [3, 0], [3, 4], 'bloco9')]));
  t('nasce com metadados', n.comodos.length === 2);
  const esq = n.comodos.find((c) => c.p[0] < 3);
  n = { ...n, comodos: n.comodos.map((c) => (c.id === esq.id ? { ...c, nome: 'Suíte', piso: 'madeira' } : c)) };
  // a parede anda para perto da esquerda, passando do antigo centro
  const m = moverParede(n, 'm', [-2, 0]);
  const s = m.comodos.find((c) => c.nome === 'Suíte');
  t('nome acompanha a parede movida', s && s.p[0] < 1 && s.piso === 'madeira', m.comodos);
  t('continua com dois cômodos', comodosDe(m.paredes).length === 2);
  // apagar e refazer a parede devolve o nome
  const sem = apagarPeca(n, 'm'), de = sincronizar({ ...sem, paredes: [...sem.paredes, P('m2', [3, 0], [3, 4], 'bloco9')] }, sem);
  t('refazer a parede devolve o nome', de.comodos.some((c) => c.nome === 'Suíte'), de.comodos.map((c) => c.nome));
}
/* 8. Mover parede leva as vizinhas junto, sem entortar */
{
  const n = sincronizar(nivel(ret(4, 3))), m = moverParede(n, 'l', [1, 0]);
  const f = comodosDe(m.paredes);
  t('mover parede: cômodo cresce', f.length === 1 && perto(f[0].area, 4.85 * 2.85, 1e-6), f[0]?.area);
  // vizinha em linha reta não entorta: nasce uma ligação
  const col = sincronizar(nivel([P('a', [0, 0], [3, 0]), P('b', [3, 0], [6, 0]), P('c', [6, 0], [6, 4]), P('d', [6, 4], [0, 4]), P('e', [0, 4], [0, 0])]));
  const r = moverParede(col, 'a', [0, 1]);
  t('vizinha em linha reta fica reta', r.paredes.every((p) => perto(p.a[0], p.b[0]) || perto(p.a[1], p.b[1])), r.paredes);
  t('e o cômodo continua fechado', comodosDe(r.paredes).length === 1);
  // parede em T acompanha
  const te = sincronizar(nivel([...ret(6, 4), P('m', [3, 0], [3, 4], 'bloco9')])), u = moverParede(te, 'n', [0, -1]);
  t('parede em T acompanha', comodosDe(u.paredes).length === 2, comodosDe(u.paredes).length);
  const c = moverPonto(n, [4, 0], [5, 0]);
  t('mover um canto leva as duas paredes', comodosDe(c.paredes).length === 1 && c.paredes.filter((p) => p.a[0] === 5 || p.b[0] === 5).length === 2);
}
/* 9. Portas e janelas: presas à parede */
{
  const n = sincronizar({ ...nivel(ret(4, 3)), aberturas: [{ id: 'j', parede: 'n', pos: 3.2, tipo: 'janela', modelo: 'correr2', w: 1.2, h: 1, peit: 1.1 }] });
  const curto = moverParede(n, 'l', [-1.5, 0]);
  const j = curto.aberturas[0];
  t('janela volta para dentro da parede encurtada', j && j.pos + j.w / 2 <= 2.5 + 1e-6, j);
  t('apagar a parede apaga a janela', apagarPeca(n, 'n').aberturas.length === 0);
  t('não coloca porta em cima da janela', posicaoLivre(n, 'n', 3.2, 0.8) === null || Math.abs(posicaoLivre(n, 'n', 3.2, 0.8) - 3.2) >= 1);
}
/* 10. Desenhar por retângulo reaproveita paredes */
{
  let n = inserirRetangulo(nivel([]), [0, 0], [3, 4]);
  t('retângulo faz 4 paredes', n.paredes.length === 4 && comodosDe(n.paredes).length === 1);
  n = inserirRetangulo(n, [3, 0], [6, 4]);
  t('o vizinho usa a mesma parede', comodosDe(n.paredes).length === 2 && !n.paredes.some((p, i) => n.paredes.some((q, k) => k > i && perto(p.a[0], q.a[0]) && perto(p.b[0], q.b[0]) && perto(p.a[1], q.a[1]) && perto(p.b[1], q.b[1]))), n.paredes.length);
  const area = comodosDe(n.paredes).reduce((s, f) => s + f.area, 0);
  t('sem parede dobrada', perto(area, 2.85 * 3.85 * 2, 1e-6), area);
  const soma = [...contornos(n.paredes).values()].reduce((s, c) => s + areaDe(c), 0);
  t('sem volume repetido', perto(soma, 6.15 * 4.15 - 2 * 2.85 * 3.85, 1e-6), soma);
  t('parede sobre parede não duplica', inserirParede(n, [0, 0], [3, 0], 'bloco14').paredes.length === n.paredes.length);
}
/* 11. Encaixe: ponta, meio, corpo da parede, grade e ângulo */
{
  const ps = ret(4, 3);
  t('gruda na ponta', grudar([3.9, 0.12], ps, { raio: 0.25 }).tipo === 'ponta');
  const m = grudar([2.05, 0.1], ps, { raio: 0.25 });
  t('gruda no meio', m.tipo === 'meio' && perto(m.p[0], 2), m);
  const c = grudar([1.13, 0.1], ps, { raio: 0.25 });
  t('gruda no corpo', c.tipo === 'parede' && perto(c.p[1], 0) && perto(c.p[0], 1.15), c);
  const g = grudar([8.02, 7.98], ps, { raio: 0.25 });
  t('fora de tudo, usa a grade', g.tipo === 'grade' && perto(g.p[0], 8) && perto(g.p[1], 8), g);
  const a = grudar([9, 5.2], [], { raio: 0.25, de: [5, 5] });
  t('quase reto fica reto', perto(a.p[1], 5) && a.reta === 'h', a);
  const l = grudar([6.02, 2.9], ps, { raio: 0.25, de: [6, 1] });
  t('alinha com a ponta de outra parede', perto(l.p[1], 3) && l.guias?.length > 0, l);
}
/* 12. Casa a partir de retângulos (usada pelos modelos, pela IA e pela planta do quadro) */
const AMB = [
  { nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Cozinha', x: 4, y: 0, w: 3, d: 4 },
  { nome: 'Circulação', x: 0, y: 4, w: 7, d: 1.1 },
  { nome: 'Quarto 1', x: 0, y: 5.1, w: 3, d: 3.2 }, { nome: 'Banheiro', x: 3, y: 5.1, w: 1.4, d: 3.2 }, { nome: 'Quarto 2', x: 4.4, y: 5.1, w: 2.6, d: 3.2 },
];
{
  const casa = casaDeComodos(AMB), n = casa.niveis[0], f = comodosDe(n.paredes);
  t('6 ambientes', f.length === 6, f.length);
  t('com os nomes certos', AMB.every((a) => n.comodos.some((c) => c.nome === a.nome)), n.comodos.map((c) => c.nome));
  t('uso adivinhado pelo nome', n.comodos.find((c) => c.nome === 'Banheiro').uso === 'banheiro' && n.comodos.find((c) => c.nome === 'Quarto 1').uso === 'quarto');
  t('fachada de 14, divisória de 9', n.paredes.some((p) => p.tipo === 'bloco9') && n.paredes.filter((p) => perto(p.a[1], 0) && perto(p.b[1], 0)).every((p) => p.tipo === 'bloco14'));
  const cheio = abrirAutomatico(casa).niveis[0];
  const portas = cheio.aberturas.filter((a) => a.tipo === 'porta');
  // todo cômodo é alcançável a partir da rua
  const pares = portas.map((a) => C.ladosDaAbertura(cheio, a));
  const vis = new Set(['fora']); for (let k = 0; k < 9; k++) for (const [x, y] of pares) { if (vis.has(x)) vis.add(y); if (vis.has(y)) vis.add(x); }
  t('dá para entrar em todos os cômodos', cheio.comodos.every((c) => vis.has(c.id)), { vis: [...vis].length, pares });
  t('toda área com fachada tem janela', ['Sala', 'Cozinha', 'Quarto 1', 'Banheiro', 'Quarto 2'].every((nm) => { const c = cheio.comodos.find((x) => x.nome === nm); return cheio.aberturas.some((a) => a.tipo === 'janela' && C.ladosDaAbertura(cheio, a).includes(c.id)); }));
  t('nenhuma abertura encavalada', cheio.aberturas.every((a, i) => cheio.aberturas.every((b, k) => k <= i || a.parede !== b.parede || Math.abs(a.pos - b.pos) >= (a.w + b.w) / 2 - 1e-6)));
  const r = areasDaCasa(casa);
  t('área construída: por fora das paredes', perto(r.construida, 7.15 * 8.45, 0.02), r.construida);
  t('área útil menor que a construída', r.util < r.construida && r.util > r.construida * 0.8, r.util);
}
/* 13. Telhado: área inclinada sem contar duas vezes onde as águas se cruzam */
{
  const casa = casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 8, d: 6 }]);
  const n = telhadoAutomatico(casa.niveis[0], { tipo: 'duas', incl: 30, beiral: 0.5 });
  t('um telhado para um retângulo', n.telhados.length === 1);
  const planta = (8.15 + 1) * (6.15 + 1), fator = Math.hypot(1, 0.3);
  t('área inclinada', perto(areaTelhado(n.telhados).inclinada, planta * fator, 0.05), areaTelhado(n.telhados));
  const L = casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 8, d: 6 }, { nome: 'Quarto', x: 0, y: 6, w: 4, d: 4 }]);
  const nl = telhadoAutomatico(L.niveis[0], { tipo: 'duas', incl: 30, beiral: 0.5 });
  const a = areaTelhado(nl.telhados), soma = nl.telhados.reduce((s, x) => s + areaTelhado([x]).planta, 0);
  t('casa em L: cobre tudo com mais de uma peça', nl.telhados.length >= 2);
  t('casa em L: não soma a sobreposição', a.planta <= soma + 1e-6 && a.planta > 8 * 6 + 16, { a, soma });
}
/* 14. Escada: degraus pela altura, dentro da regra de conforto */
{
  const e = escadaMedidas({ tipo: 'reta', w: 0.9 }, 2.85);
  t('degraus', e.degraus === 16 && e.espelho <= 0.18, e);
  t('conforto 2e+p', 2 * e.espelho + e.piso >= 0.6 && 2 * e.espelho + e.piso <= 0.65, e);
  const u = escadaMedidas({ tipo: 'U', w: 0.9 }, 2.85);
  t('escada em U é mais curta e mais larga', u.comp < e.comp && u.larg > e.larg);
  t('escada em U: os dois lances, o patamar e a chegada somam os degraus', [2.4, 2.85, 2.92, 3.1, 3.3].every((h) => { const m = escadaMedidas({ tipo: 'U', w: 0.9 }, h); return m.lance + m.volta + 2 === m.degraus && m.lance - m.volta >= 0 && m.lance - m.volta <= 1; }));
}
/* 15. Estrutura sugerida: pilar nos cantos e no máximo a cada 4 m */
{
  const n = sugerirEstrutura(casaDeComodos([{ nome: 'Salão', x: 0, y: 0, w: 10, d: 6 }]).niveis[0]);
  t('pilares nos 4 cantos', [[0, 0], [10, 0], [10, 6], [0, 6]].every(([x, y]) => n.pilares.some((p) => perto(p.p[0], x, 0.05) && perto(p.p[1], y, 0.05))), n.pilares.map((p) => p.p));
  const topo = n.pilares.filter((p) => perto(p.p[1], 0, 0.05)).map((p) => p.p[0]).sort((a, b) => a - b);
  t('vão máximo de 4 m', topo.every((x, i) => !i || x - topo[i - 1] <= 4.001), topo);
  t('viga em cada parede', n.vigas.length >= 4);
  const deitados = n.pilares.filter((p) => perto(p.p[1], 0, 0.02) && p.p[0] > 0.5 && p.p[0] < 9.5); t('pilar no meio da parede deitada corre ao longo dela, e na parede em pé também', deitados.length > 0 && deitados.every((p) => p.w === 0.26 && p.d === 0.14) && n.pilares.filter((p) => perto(p.p[0], 0, 0.02) && p.p[1] > 0.5 && p.p[1] < 5.5).every((p) => p.w === 0.14 && p.d === 0.26), n.pilares);
  t('sugerir de novo não duplica', sugerirEstrutura(n).pilares.length === n.pilares.length && sugerirEstrutura(n).vigas.length === n.vigas.length);
}
/* 16. Outro pavimento e dados estragados */
{
  const casa = novoPavimento(casaDeComodos(AMB));
  t('novo pavimento copia a fachada', casa.niveis.length === 2 && casa.niveis[1].paredes.length > 0 && comodosDe(casa.niveis[1].paredes).length === 1);
  t('ids não se repetem', new Set(casa.niveis.flatMap((n) => n.paredes.map((p) => p.id))).size === casa.niveis.flatMap((n) => n.paredes).length);
  const v = normCasa({ niveis: [{ paredes: [P('x', [0, 0], [0, 0]), P('y', [0, 0], [NaN, 2]), P('z', [0, 0], [3, 0], 'inventado')], aberturas: [{ id: 'k', parede: 'sumiu', pos: 1, w: 1, h: 1 }] }] });
  t('normaliza lixo', v.niveis[0].paredes.length === 1 && v.niveis[0].paredes[0].tipo === 'bloco14' && v.niveis[0].aberturas.length === 0, v.niveis[0]);
  t('vazio vira casa nova', normCasa({}).niveis.length === 1 && normCasa(undefined).title.length > 0);
}

/* 17. Móvel encosta as costas na parede mais perto */
{
  const n = casaDeComodos([{ nome: 'Quarto', x: 0, y: 0, w: 4, d: 3 }]).niveis[0];
  const cima = encostar(n, [2, 0.8], 1.6, 2), baixo = encostar(n, [2, 2.4], 1.6, 0.6), esq = encostar(n, [0.5, 1.5], 1.8, 0.6), meio = encostar(n, [2, 1.5], 0.4, 0.4);
  t('encosta em cima, sem girar', cima && cima.rot === 0 && perto(cima.p[1], 0.075 + 1 + 0.02, 0.011), cima);
  t('encosta embaixo, virado', baixo && Math.abs(baixo.rot) === 180 && perto(baixo.p[1], 3 - 0.075 - 0.3 - 0.02, 0.011), baixo);
  t('encosta na esquerda', esq && ((esq.rot % 360) + 360) % 360 === 270 && perto(esq.p[0], 0.075 + 0.3 + 0.02, 0.011), esq);
  t('longe de tudo não encosta', meio === null, meio);
}

/* Telhado, pilares e vigas acompanham a parede que se mexe */
{
  const { MODELOS_CASA } = await import('../src/data/casaModelos.ts'), { acompanhar, dist, noTrecho } = C;
  const tres = MODELOS_CASA.find((m) => m.id === 'tres').faz(), n = tres.niveis[0], X = Math.max(...n.paredes.map((p) => p.a[0])), dir = n.paredes.find((p) => p.a[0] === X && p.b[0] === X);
  const muda = (c, ni, m) => acompanhar(c, { ...c, niveis: c.niveis.map((x, i) => (i === ni ? m : x)) }), borda = (ts) => Math.max(...ts.map((t) => t.x + t.w));
  const larga = muda(tres, 0, moverParede(n, dir.id, [1.2, 0])), m = larga.niveis[0];
  t('o telhado cresce com a parede de fora', perto(borda(m.telhados), borda(n.telhados) + 1.2, 0.02), [borda(n.telhados), borda(m.telhados)]);
  t('telhado que acompanha mantém formato, telha e identidade', m.telhados.every((x) => x.tipo === n.telhados[0].tipo && x.telha === n.telhados[0].telha && x.beiral === n.telhados[0].beiral) && m.telhados.some((x) => n.telhados.some((y) => y.id === x.id)));
  t('nenhum pilar fica para trás', !m.pilares.some((p) => Math.abs(p.p[0] - X) < 0.05 && !m.paredes.some((w) => noTrecho(p.p, w.a, w.b).d < 0.1)) && m.pilares.filter((p) => perto(p.p[0], X + 1.2, 0.02)).length === n.pilares.filter((p) => perto(p.p[0], X, 0.02)).length, m.pilares.map((p) => p.p));
  t('a viga estica junto', m.vigas.every((v) => [v.a, v.b].every((p) => m.paredes.some((w) => noTrecho(p, w.a, w.b).d < 0.1))));
  const sem = { ...tres, niveis: [{ ...n, pilares: n.pilares.slice(1) }] }, sumiu = muda(sem, 0, moverParede(sem.niveis[0], dir.id, [1.2, 0])).niveis[0].pilares; t('pilar apagado não volta', muda(sem, 0, moverParede(n, dir.id, [1.2, 0])).niveis[0].pilares.length <= n.pilares.length && sumiu.length === m.pilares.length - 1 && !sumiu.some((p) => dist(p.p, n.pilares[0].p) < 0.3), [sumiu.length, m.pilares.length]);
  // telhado mexido à mão: não é refeito, só a borda que está em cima da parede anda
  const t0 = n.telhados.find((x) => perto(x.x + x.w, borda(n.telhados))), mao = { ...tres, niveis: [{ ...n, telhados: n.telhados.map((x) => (x === t0 ? { ...x, x: x.x + 0.5, w: x.w - 0.5 } : x)) }] };
  const m2 = muda(mao, 0, moverParede(mao.niveis[0], dir.id, [1, 0])).niveis[0], t2 = m2.telhados.find((x) => x.id === t0.id); t('telhado ajustado à mão só anda na borda', t2 && perto(t2.x, t0.x + 0.5) && perto(t2.x + t2.w, borda(n.telhados) + 1, 0.02), t2);
  const comMais = muda(tres, 0, inserirRetangulo(n, [X, 0], [X + 3, 3])).niveis[0]; t('cômodo novo colado na casa ganha telhado', borda(comMais.telhados) > X + 2.9, borda(comMais.telhados));
  const vazio = novaCasa(); t('primeiro cômodo não ganha telhado sozinho', muda(vazio, 0, inserirRetangulo(vazio.niveis[0], [0, 0], [4, 3])).niveis[0].telhados.length === 0);
  const sob = MODELOS_CASA.find((x) => x.id === 'sobrado').faz(), s0 = sob.niveis[0], X0 = Math.max(...s0.paredes.flatMap((p) => [p.a[0], p.b[0]])), d0 = s0.paredes.filter((p) => p.a[0] === X0 && p.b[0] === X0).sort((a, b) => Math.abs(b.a[1] - b.b[1]) - Math.abs(a.a[1] - a.b[1]))[0];
  const s1 = muda(sob, 0, moverParede(s0, d0.id, [2, 0])); t('no sobrado, o pedaço que saiu de baixo ganha cobertura e o de cima não muda', s1.niveis[0].telhados.length > s0.telhados.length && s1.niveis[1] === sob.niveis[1], [s0.telhados.length, s1.niveis[0].telhados.length]);
  t('mudança que não mexe em parede devolve a mesma casa', acompanhar(tres, tres) === tres);
}

/* ===== Editar sem desmontar a casa ===== */
const K = await import('../src/data/casaCusto.ts'), { MODELOS_CASA } = await import('../src/data/casaModelos.ts');
const { acompanhar, ambientes, analisar, compDe, dentroDe, dist, medirParede, moverCanto, mudarPeca, novoId, removerPavimento, TELHADOS } = C;
const bloco = (nome, f) => { try { f(); } catch (e) { erros.push(`${nome}: ${e.message}`); } };
const copia = (o) => JSON.parse(JSON.stringify(o)), igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pronta = (id) => normCasa(MODELOS_CASA.find((m) => m.id === id).faz()), comUm = (n) => ({ ...novaCasa(), niveis: [n] }), total = (h) => K.orcar(h).total, etapa = (h, e) => K.orcar(h).etapas.find((x) => x.etapa === e)?.total ?? 0;
const troca = (h, m, ni = 0) => acompanhar(h, { ...h, niveis: h.niveis.map((x, i) => (i === ni ? m : x)) });
const entre = (n, a, b) => n.paredes.find((p) => (dist(p.a, a) < 0.01 && dist(p.b, b) < 0.01) || (dist(p.a, b) < 0.01 && dist(p.b, a) < 0.01));
const noEsquadro = (p) => perto(p.a[0], p.b[0], 0.0015) || perto(p.a[1], p.b[1], 0.0015), pontas = (n) => n.paredes.map((p) => [p.a, p.b]), nomes = (n) => ambientes(n).map((a) => a.c.nome);
/** Todos os cômodos de antes continuam lá, e nenhum novo apareceu. */
const mesmos = (n, m) => { const a = new Set(ambientes(n).map((x) => x.c.id)), b = ambientes(m); return b.length === a.size && b.every((x) => a.has(x.c.id)); };
const separadas = (n) => n.aberturas.every((a, i) => n.aberturas.every((b, k) => k <= i || a.parede !== b.parede || Math.abs(a.pos - b.pos) >= (a.w + b.w) / 2 - 0.0121));

/* 18. Digitar o comprimento estica a parede e leva o que está preso na ponta, reto */
bloco('comprimento', () => {
  const dois = pronta('dois'), n = dois.niveis[0], fundo = entre(n, [0, 0], [7.7, 0]).id, lado = entre(n, [7.7, 0], [7.7, 8.1]).id, m = medirParede(n, fundo, 8.7), digitado = troca(dois, m), puxado = troca(dois, moverParede(n, lado, [1, 0]));
  t('digitar 8,70 no fundo mantém os 8 cômodos', nomes(n).length === 8 && mesmos(n, m), nomes(m));
  t('a parede fica com a medida pedida', perto(compDe(m.paredes.find((p) => p.id === fundo)), 8.7, 0.001));
  t('digitar 8,70 custa o mesmo que puxar a lateral 1 m', perto(total(digitado), total(puxado), total(puxado) * 0.005) && total(digitado) > total(dois) * 1.05, [dois, digitado, puxado].map(total));
  t('digitar o comprimento não entorta nada', m.paredes.every(noEsquadro), m.paredes.filter((p) => !noEsquadro(p)));
  t('digitar uma medida menor também mantém os cômodos', mesmos(n, medirParede(n, fundo, 7.2)) && medirParede(n, fundo, 7.2).paredes.every(noEsquadro));
  const r = medirParede(sincronizar(nivel(ret(4, 3))), 'n', 5);
  t('retângulo 4×3 com 5 no comprimento vira 5×3', igual(pontas(r), [[[0, 0], [5, 0]], [[5, 0], [5, 3]], [[5, 3], [0, 3]], [[0, 3], [0, 0]]]), pontas(r));
  const partida = sincronizar(nivel([P('n', [0, 0], [4, 0]), P('l1', [4, 0], [4, 3]), P('l2', [4, 3], [4, 6]), P('s', [4, 6], [0, 6]), P('o', [0, 6], [0, 0]), P('m', [0, 3], [4, 3], 'bloco9')])), q = medirParede(partida, 'n', 5);
  t('fachada em dois pedaços anda inteira, sem degrau', mesmos(partida, q) && q.paredes.length === 6 && ['l1', 'l2'].every((id) => { const p = q.paredes.find((x) => x.id === id); return perto(p.a[0], 5) && perto(p.b[0], 5); }), pontas(q));
  const so = medirParede(nivel([P('a', [0, 0], [3, 0])]), 'a', 4), linha = medirParede(sincronizar(nivel([P('a', [0, 0], [3, 0]), P('b', [3, 0], [6, 0]), P('c', [6, 0], [6, 4]), P('d', [6, 4], [0, 4]), P('e', [0, 4], [0, 0])])), 'a', 4);
  t('ponta livre: só ela anda', igual(pontas(so), [[[0, 0], [4, 0]]]), pontas(so));
  t('emendada em linha reta: a vizinha cede o lugar', igual(pontas(linha).slice(0, 2), [[[0, 0], [4, 0]], [[4, 0], [6, 0]]]) && comodosDe(linha.paredes).length === 1, pontas(linha));
});
/* 19. Entortar um canto (com Shift): quem encostava nas paredes que giraram continua encostado */
bloco('entortar', () => {
  const n = pronta('dois').niveis[0], m = moverPonto(n, [0, 0], [-0.3, -0.3]);
  t('canto entortado não abre os outros cômodos', mesmos(n, m), nomes(m));
  const te = sincronizar(nivel([...ret(6, 4), P('m', [3, 0], [3, 4], 'bloco9')])), g = moverPonto(te, [6, 0], [6, -1]), x = g.paredes.find((p) => p.id === 'm');
  t('quem encosta no meio corre na própria direção até a parede girada', perto(x.a[0], 3, 0.001) && perto(x.a[1], -0.5, 0.001) && mesmos(te, g), x);
  t('a ponta puxada pode se soltar', comodosDe(moverPonto(te, [3, 4], [3, 2]).paredes).length === 1);
});
/* 20. Puxar o canto sem Shift: as paredes continuam retas */
bloco('canto', () => {
  const r = moverCanto(sincronizar(nivel(ret(4, 3))), [4, 3], [5, 3.5]);
  t('canto de 4×3 puxado por 1 e 0,5 vira 5×3,5', igual(pontas(r), [[[0, 0], [5, 0]], [[5, 0], [5, 3.5]], [[5, 3.5], [0, 3.5]], [[0, 3.5], [0, 0]]]), pontas(r));
  const ruins = [];
  for (const mod of MODELOS_CASA) for (const n of pronta(mod.id).niveis) for (const e of n.paredes.flatMap((p) => [p.a, p.b])) {
    const aqui = n.paredes.filter((p) => dist(p.a, e) < 0.08 || dist(p.b, e) < 0.08); if (!aqui.some((p) => perto(p.a[0], p.b[0], 0.002)) || !aqui.some((p) => perto(p.a[1], p.b[1], 0.002))) continue;
    for (const [x, y] of [[0.3, 0.3], [0.3, -0.3], [-0.3, 0.3], [-0.3, -0.3]]) { const m = moverCanto(n, e, [e[0] + x, e[1] + y]); if (!mesmos(n, m) || !m.paredes.every(noEsquadro)) ruins.push([mod.id, e, x, y]); }
  }
  t('nas casas prontas nenhum canto puxado abre nem entorta cômodo', !ruins.length, ruins.slice(0, 4));
  const te = sincronizar(nivel([...ret(6, 4), P('m', [3, 0], [3, 4], 'bloco9')])), tri = sincronizar(nivel([P('a', [0, 0], [4, 0]), P('b', [4, 0], [2, 3]), P('c', [2, 3], [0, 0])]));
  t('ponta única ou fora do esquadro: igual a entortar', [[te, [3, 4], [3, 2]], [tri, [4, 0], [5, 1]]].every(([n, a, b]) => igual(moverCanto(n, a, b).paredes, moverPonto(n, a, b).paredes)));
});
/* 21. Mover parede não deixa buraco, nem de uma vez nem aos poucos */
bloco('vãos', () => {
  const dois = pronta('dois'), n = dois.niveis[0], f = troca(dois, moverParede(n, entre(n, [0, 0], [0, 8.1]).id, [-0.5, 0])), v = entre(f.niveis[0], [0, 8.1], [0, 9.7]) ?? entre(f.niveis[0], [-0.5, 8.1], [0, 9.7]), g = troca(f, moverParede(f.niveis[0], v.id, [-0.8, 0]));
  t('fachada e depois a varanda para fora: a varanda fica', mesmos(n, g.niveis[0]), nomes(g.niveis[0]));
  t('e o custo só sobe', total(dois) < total(f) && total(f) < total(g), [dois, f, g].map(total));
  const ele = pronta('ele'), w = entre(ele.niveis[0], [5.2, 0], [5.2, 8.8]).id, vai = (h, d) => troca(h, moverParede(h.niveis[0], w, [d, 0])), a = vai(vai(ele, 0.05), 0.4), b = vai(ele, 0.45);
  t('5 cm e depois 40 cm é o mesmo que 45 cm', mesmos(ele.niveis[0], a.niveis[0]) && mesmos(ele.niveis[0], b.niveis[0]) && perto(total(a), total(b), total(b) * 0.001), [ele, a, b].map(total));
  const ruins = [];
  for (const mod of MODELOS_CASA) for (const n of pronta(mod.id).niveis) for (const w of n.paredes) for (const s of [0.01, -0.01]) {
    const L = compDe(w), d = [(-(w.b[1] - w.a[1]) / L) * s, ((w.b[0] - w.a[0]) / L) * s]; let m = n;
    for (let i = 0; i < 12; i++) m = moverParede(m, w.id, d); const la = m; for (let i = 0; i < 12; i++) m = moverParede(m, w.id, [-d[0], -d[1]]);
    if (!mesmos(n, la) || !mesmos(n, m) || m.paredes.length !== n.paredes.length || !igual(pontas(m), pontas(n))) ruins.push([mod.id, w.a, w.b, s, nomes(la).length, m.paredes.length - n.paredes.length]);
  }
  t('12 passos de 1 cm e a volta: mesmos cômodos, mesmas paredes', !ruins.length, ruins.slice(0, 4));
});
/* 21b. Pilar sugerido não atrapalha: nem no meio da entrada do carro, nem no meio da sala aberta, nem dentro de um portão largo */
bloco('pilar no meio', () => {
  const noMeio = (n, w) => { const L = C.compDe(w); return n.pilares.filter((p) => { const k = C.noTrecho(p.p, w.a, w.b); return k.d < 0.2 && k.t * L > 0.5 && k.t * L < L - 0.5; }).map((p) => p.p); };
  const lados = (n, w, q) => { const L = C.compDe(w), v = [-(w.b[1] - w.a[1]) / L, (w.b[0] - w.a[0]) / L]; return [0.2, -0.2].map((k) => C.ambientes(n).find((a) => C.dentroDe([q[0] + v[0] * k, q[1] + v[1] * k], a.f.poly))?.c.uso ?? 'fora'); };
  const viga = (n, w) => n.vigas.find((v) => (dist(v.a, w.a) < 0.02 && dist(v.b, w.b) < 0.02) || (dist(v.a, w.b) < 0.02 && dist(v.b, w.a) < 0.02));
  const emPe = MODELOS_CASA.flatMap((mod) => pronta(mod.id).niveis.flatMap((n) => n.paredes.filter((w) => w.tipo === 'aberto').flatMap((w) => noMeio(n, w).filter((q) => !lados(n, w, q).includes('fora') && !n.paredes.some((o) => o !== w && C.noTrecho(q, o.a, o.b).d < 0.2)).map((q) => [mod.id, q]))));
  t('casa pronta não tem pilar solto no meio de dois cômodos', !emPe.length, emPe);
  // Garagem esticada: a entrada passa de 4 m e continua livre, com viga mais alta. De volta, tudo como era.
  const tres = pronta('tres'), n = tres.niveis[0], X = Math.max(...n.paredes.map((w) => w.a[0])), dir = n.paredes.find((w) => w.a[0] === X && w.b[0] === X), frente = (m) => m.paredes.find((w) => w.tipo === 'aberto' && Math.abs(w.a[1] - w.b[1]) < 0.01 && Math.max(w.a[0], w.b[0]) > X - 0.5);
  const larga = troca(tres, moverParede(n, dir.id, [1.25, 0])), m = larga.niveis[0], w = frente(m);
  t('entrada da garagem larga fica sem pilar no meio', C.compDe(w) > 4 && !noMeio(m, w).length, [C.compDe(w), noMeio(m, w)]);
  t('e a viga dela fica mais alta', viga(m, w).h > 0.4 && viga(m, w).auto && viga(n, frente(n)).h === 0.3, [viga(m, w), viga(n, frente(n))]);
  const volta = troca(larga, moverParede(m, dir.id, [-1.25, 0])); t('de volta à medida, viga e total de antes', viga(volta.niveis[0], frente(volta.niveis[0])).h === 0.3 && perto(total(volta), total(tres), 0.5), [total(volta), total(tres)]);
  // Quem faz a varanda da frente virar garagem vê o pilar sair na hora, e o contrário também.
  const caixa = (uso, w, h = 2.7, x = {}) => { const c = casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w, d: 4 }, { nome: uso, x: 0, y: 4, w, d: 5 }]), a = c.niveis[0]; return comUm(sugerirEstrutura({ ...a, h, paredes: a.paredes.map((p) => (perto(p.a[1], 9) && perto(p.b[1], 9) ? { ...p, tipo: 'aberto', ...x } : p)) })); }, da = (h) => h.niveis[0].paredes.find((p) => p.tipo === 'aberto');
  const muda = (h, de, uso) => troca(h, { ...h.niveis[0], comodos: h.niveis[0].comodos.map((c) => (c.uso === de ? { ...c, uso } : c)) });
  const var5 = caixa('Varanda', 5), gar5 = muda(var5, 'varanda', 'garagem'), var5b = muda(gar5, 'garagem', 'varanda');
  t('varanda de 5 m tem pilar no meio; garagem não', noMeio(var5.niveis[0], da(var5)).length === 1 && !noMeio(gar5.niveis[0], da(gar5)).length && noMeio(var5b.niveis[0], da(var5b)).length === 1, [var5, gar5, var5b].map((h) => noMeio(h.niveis[0], da(h))));
  t('garagem de 8 m tem um pilar só', noMeio(caixa('Garagem', 8).niveis[0], da(caixa('Garagem', 8))).length === 1);
  t('com teto baixo a viga alta não passa: volta o pilar', noMeio(caixa('Garagem', 5, 2.4).niveis[0], da(caixa('Garagem', 5, 2.4))).length === 1);
  t('mudar o pé-direito refaz a viga', (() => { const g = caixa('Garagem', 5), b = troca(g, { ...g.niveis[0], h: 2.4 }); return noMeio(b.niveis[0], da(b)).length === 1 && viga(b.niveis[0], da(b)).h === 0.3; })());
  // Portão que toma a parede inteira: não cabe pilar, e a viga cresce.
  const g = casaDeComodos([{ nome: 'Garagem', x: 0, y: 0, w: 5, d: 5.5 }]).niveis[0], p = g.paredes.find((q) => perto(q.a[1], 0) && perto(q.b[1], 0)), por = (w) => sugerirEstrutura({ ...g, aberturas: [{ id: 'pt', parede: p.id, pos: 2.5, tipo: 'porta', modelo: 'portao', w, h: 2.2, peit: 0 }] });
  t('pilar nunca fica dentro do portão', [3, 4, 4.4, 4.6, 4.7].every((q) => !noMeio(por(q), p).some((x) => Math.abs(x[0] - 2.5) < q / 2 + 0.05)), [3, 4, 4.4, 4.6, 4.7].map((q) => noMeio(por(q), p)));
  t('portão de 4,6 m pede viga mais alta', viga(por(4.6), p).h > 0.4 && viga(por(3), p).h === 0.3, [viga(por(4.6), p).h, viga(por(3), p).h]);
  // A viga cresce até encostar no portão, nunca para dentro dele: o topo dela é o topo da laje.
  const larga6 = casaDeComodos([{ nome: 'Garagem', x: 0, y: 0, w: 6.6, d: 5.5 }]).niveis[0], q6 = larga6.paredes.find((q) => perto(q.a[1], 0) && perto(q.b[1], 0));
  const entra = [2.4, 2.5, 2.7, 3].flatMap((h) => [3, 4.5, 5, 6].flatMap((w) => ['trelicada', 'nenhuma'].flatMap((laje) => { const m = sugerirEstrutura({ ...larga6, h, laje, aberturas: [{ id: 'pt', parede: q6.id, pos: 3.3, tipo: 'porta', modelo: 'portao', w, h: 2.2, peit: 0 }] }), v = viga(m, q6), alto = h + C.ESP_LAJE[laje] - v.h; return alto < 2.2 - 1e-6 ? [[h, w, laje, v.h]] : []; })));
  t('viga nunca entra no portão', !entra.length, entra);
});
/* 22. A estrutura sugerida acompanha parede nova e parede apagada */
bloco('estrutura', () => {
  let h = pronta('kitnet'); for (const p of h.niveis[0].paredes) h = troca(h, apagarPeca(h.niveis[0], p.id));
  t('sem parede não sobra pilar, viga nem custo', total(h) === 0 && !h.niveis[0].pilares.length && !h.niveis[0].vigas.length, [total(h), h.niveis[0].pilares.length, h.niveis[0].vigas.length]);
  const dois = pronta('dois'), n = dois.niveis[0], com = troca(dois, inserirRetangulo(n, [7.7, 0], [11.7, 3.2])), m = com.niveis[0], sug = sugerirEstrutura({ ...m, pilares: [], vigas: [] }), onde = (x) => x.pilares.map((p) => p.p.join()).sort().join('|');
  t('quarto novo entra na estrutura sugerida', onde(m) === onde(sug) && m.vigas.length === sug.vigas.length && etapa(com, 'Estrutura') > etapa(dois, 'Estrutura'), [n, m, sug].map((x) => [x.pilares.length, x.vigas.length]));
  t('as peças que já estavam lá são as mesmas', n.pilares.filter((p) => m.pilares.some((q) => q.id === p.id)).length >= n.pilares.length - 1);
  let sem = com; for (const p of m.paredes.filter((x) => !n.paredes.some((y) => y.id === x.id))) sem = troca(sem, apagarPeca(sem.niveis[0], p.id));
  t('tirar o quarto devolve o total', perto(total(sem), total(dois), 1), [dois, sem].map(total));
  t('acompanhar duas vezes dá o mesmo', acompanhar(dois, com) === com || igual(acompanhar(dois, com), com));
  // o que a pessoa apagou ou fez à mão
  const canto = n.pilares.find((p) => dist(p.p, [0, 0]) < 0.3), viga = n.vigas[0], base = { ...dois, niveis: [{ ...n, pilares: [...n.pilares.filter((p) => p !== canto), { id: 'mao', p: [2, 6.8], w: 0.2, d: 0.2 }], vigas: n.vigas.slice(1) }] }, r = troca(base, inserirRetangulo(base.niveis[0], [7.7, 0], [11.7, 3.2])).niveis[0];
  t('pilar e viga apagados não voltam, e o feito à mão fica', r.pilares.length === m.pilares.length && !r.pilares.some((p) => dist(p.p, canto.p) < 0.3) && r.vigas.length === m.vigas.length - 1 && !r.vigas.some((v) => dist(v.a, viga.a) + dist(v.b, viga.b) < 0.3) && r.pilares.some((p) => p.id === 'mao'), [r.pilares.length, m.pilares.length, r.vigas.length, m.vigas.length]);
  const nua = { ...dois, niveis: [{ ...n, pilares: [], vigas: [] }] }; t('sem estrutura sugerida nada aparece sozinho', !troca(nua, inserirRetangulo(nua.niveis[0], [7.7, 0], [11.7, 3.2])).niveis[0].pilares.length);
  t('redesenho que já trouxe os pilares é respeitado', troca(dois, { ...m, pilares: [], vigas: [] }).niveis[0].pilares.length === 0);
});
/* 23. Pôr e tirar pavimento */
bloco('pavimento', () => {
  for (const mod of MODELOS_CASA) { const h = pronta(mod.id), v = removerPavimento(novoPavimento(h)), v2 = removerPavimento(removerPavimento(novoPavimento(novoPavimento(h)))); t(`${mod.nome}: pôr e tirar pavimento devolve o total`, v.niveis.length === h.niveis.length && perto(total(v), total(h), 1) && perto(total(v2), total(h), 1), [h, v, v2].map(total)); }
  const dois = pronta('dois'), alta = novoPavimento(dois), [baixo, cima] = alta.niveis;
  t('a laje de cima sobe e a de baixo vira piso', dois.niveis[0].laje === 'nenhuma' && baixo.laje === 'trelicada' && cima.laje === 'nenhuma' && novoPavimento({ ...dois, niveis: [{ ...dois.niveis[0], laje: 'macica' }] }).niveis.every((n) => n.laje === 'macica'), [baixo.laje, cima.laje]);
  t('o pavimento novo já nasce com estrutura', cima.pilares.length > 3 && cima.pilares.every((p) => p.auto) && cima.vigas.length > 3);
  const sob = pronta('sobrado'), t0 = removerPavimento(sob).niveis[0], fora = analisar(t0.paredes).fora; let livre = 0, dentro = 0;
  for (let x = -1; x < 15; x += 0.2) for (let y = -1; y < 15; y += 0.2) if (fora.some((f) => dentroDe([x, y], f.poly))) { dentro++; if (!t0.telhados.some((r) => x > r.x - 0.03 && x < r.x + r.w + 0.03 && y > r.y - 0.03 && y < r.y + r.d + 0.03)) livre++; }
  t('sobrado sem o Superior fica todo coberto', dentro > 1000 && !livre, [dentro, livre]);
  const mao = { ...sob, niveis: [sob.niveis[0], { ...sob.niveis[1], telhados: sob.niveis[1].telhados.map((x, i) => (i ? x : { ...x, w: x.w + 0.7, incl: 12 })) }] }, d = removerPavimento(mao).niveis[0].telhados;
  t('telhado feito à mão desce como está', mao.niveis[1].telhados.every((x) => d.some((y) => ['x', 'y', 'w', 'd', 'incl', 'tipo', 'telha', 'beiral'].every((k) => x[k] === y[k]))), d);
  t('um pavimento só: a mesma casa', removerPavimento(dois) === dois);
});
/* 24. Cômodo estreito, em anel ou em L, tem nome, área e custo */
bloco('anel', () => {
  const casa = inserirRetangulo(nivel([]), [1, 1], [16, 13]), anel = inserirRetangulo(casa, [0, 0], [17, 14], 'aberto'), v = ambientes(anel).find((a) => a.f.furos.length);
  t('varanda em volta da casa é um cômodo', ambientes(anel).length === 2 && comodosDe(anel.paredes).length === 2 && v && perto(v.f.area, 17 * 14 - 15.15 * 12.15, 0.01), ambientes(anel).map((a) => a.f.area));
  const h = comUm(mudarPeca(anel, v?.c.id, { nome: 'Varanda', uso: 'varanda' })); t('e entra na conta', total(h) > total(comUm(casa)) * 1.1, [total(comUm(casa)), total(h)]);
  let z = h; for (let i = 0; i < 4; i++) z = normCasa(copia(z)); t('abrir e fechar o projeto não cria cômodo', z.niveis[0].comodos.length === 2 && perto(total(z), total(h), 0.01), z.niveis[0].comodos.map((c) => c.nome));
  const feitio = (ps, tipo) => sincronizar(nivel(ps.map((a, i) => P('w' + i, a, ps[(i + 1) % ps.length], tipo))));
  for (const [nome, ps] of [['L de 1 m', [[0, 0], [12, 0], [12, 1], [1, 1], [1, 12], [0, 12]]], ['L de 40 cm', [[0, 0], [9, 0], [9, 0.4], [0.4, 0.4], [0.4, 9], [0, 9]]], ['U', [[0, 0], [10, 0], [10, 9], [9.4, 9], [9.4, 0.6], [0.6, 0.6], [0.6, 9], [0, 9]]], ['faixa inclinada', [[0, 0], [9, 6], [8.7, 6.45], [-0.3, 0.45]]]])
    for (const tipo of ['bloco9', 'aberto']) { const n = feitio(ps, tipo), [f] = comodosDe(n.paredes); t(`${nome} (${tipo}): o ponto do cômodo cai dentro dele`, f && dentroDe(f.c, f.poly) && ambientes(n).length === 1 && sincronizar(n) === n, f?.c); }
  const cola = comodosDe([...ret(6, 3), P('x', [6, 2.35], [6.1, 1], 'aberto'), P('y', [6, 2.4], [6.05, 1.4], 'vidro')]); t('paredes quase uma em cima da outra não criam cômodo fora da casa', cola.length === 1 && perto(cola[0].area, 16.7, 0.2), cola.map((f) => [f.area, f.c]));
});
/* 25. Duas paredes no mesmo lugar viram uma */
bloco('sobrepostas', () => {
  const n = inserirRetangulo(inserirRetangulo(nivel([]), [0, 0], [4, 3]), [4, 0], [8, 3]), m = moverParede(n, entre(n, [4, 0], [4, 3]).id, [4, 0]), limpo = inserirRetangulo(nivel([]), [0, 0], [8, 3]);
  t('divisória levada até a fachada é cobrada uma vez', m.paredes.filter((p) => perto(p.a[0], 8) && perto(p.b[0], 8)).length === 1 && perto(total(comUm(m)), total(comUm(limpo)), 1), [m, limpo].map((x) => total(comUm(x))));
  const jan = (id, parede, pos, w = 1) => ({ id, parede, pos, tipo: 'janela', modelo: 'correr2', w, h: 1, peit: 1.1 }), sobre = (x, y, aberturas = []) => moverParede({ ...nivel([P('x', [0, 0], [6, 0], x), P('y', [2, 1], [4, 1], y)]), aberturas }, 'y', [0, -1]), quem = (k) => k.paredes.map((p) => [p.tipo, Math.min(p.a[0], p.b[0]), Math.max(p.a[0], p.b[0])]).sort((a, b) => a[1] - b[1]);
  const cx = (k, id) => { const o = k.aberturas.find((a) => a.id === id), p = o && k.paredes.find((q) => q.id === o.parede); return p && p.a[0] + ((p.b[0] - p.a[0]) / compDe(p)) * o.pos; };
  const grossa = sobre('bloco9', 'bloco14', [jan('j', 'x', 5), jan('k', 'x', 3)]); t('vence a mais grossa e a outra fica com o que sobra', igual(quem(grossa), [['bloco9', 0, 2], ['bloco14', 2, 4], ['bloco9', 4, 6]]), quem(grossa));
  t('as janelas continuam no mesmo lugar do mundo', perto(cx(grossa, 'j'), 5) && perto(cx(grossa, 'k'), 3), grossa.aberturas);
  const comprida = sobre('bloco9', 'bloco9', [jan('j', 'y', 1)]); t('no empate vence a mais comprida, e a janela passa para ela', igual(quem(comprida), [['bloco9', 0, 6]]) && perto(cx(comprida, 'j'), 3), [quem(comprida), comprida.aberturas]);
  t('parede de verdade vence o limite aberto', igual(quem(sobre('aberto', 'drywall')), [['aberto', 0, 2], ['drywall', 2, 4], ['aberto', 4, 6]]) && igual(quem(sobre('drywall', 'aberto')), [['drywall', 0, 6]]));
});
/* 26. Portas e janelas não ficam uma em cima da outra */
bloco('aberturas', () => {
  const o = (id, tipo, pos, w) => ({ id, parede: 'n', pos, tipo, modelo: tipo === 'porta' ? 'externa' : 'correr2', w, h: tipo === 'porta' ? 2.1 : 1, peit: tipo === 'porta' ? 0 : 1.1 }), n = sincronizar({ ...nivel(ret(6, 3)), aberturas: [o('p', 'porta', 2.2, 0.9), o('j', 'janela', 3.4, 1.2)] });
  const g = mudarPeca(n, 'p', { w: 2.4 }), de = (m, id) => m.aberturas.find((a) => a.id === id);
  t('porta alargada fica onde está e a janela dá lugar', separadas(g) && de(g, 'p').w === 2.4 && de(g, 'p').pos === 2.2 && de(g, 'j')?.w === 1.2, g.aberturas);
  const curta = moverParede(n, 'l', [-2.7, 0]), menor = moverParede(n, 'l', [-4.2, 0]), minima = moverParede(n, 'l', [-5, 0]);
  t('parede encurtada: as duas cabem lado a lado', separadas(curta) && curta.aberturas.length === 2 && de(curta, 'j').w === 1.2, curta.aberturas);
  t('sem espaço, a outra encolhe', separadas(menor) && menor.aberturas.length === 2 && menor.aberturas.every((a) => a.w >= 0.4) && menor.aberturas.some((a) => a.w < (a.id === 'p' ? 0.9 : 1.2)), menor.aberturas);
  t('e se nem assim couber, sai', separadas(minima) && minima.aberturas.length === 1, minima.aberturas);
  t('casa pronta já está certa: nada muda', MODELOS_CASA.every((m) => { const h = m.faz(); return igual(copia(normCasa(copia(h)).niveis), copia(h.niveis)); }));
});
/* 27. Campo vazio não é número */
bloco('números', () => {
  const abre = (x) => normCasa({ niveis: [{ paredes: ret(4, 3), h: x }], prices: { bloco14: x, porta: 900 } });
  for (const x of [null, undefined, '', ' ', true, false, [], {}]) { const h = abre(x); t(`altura ${JSON.stringify(x)} usa o padrão, e o preço é ignorado`, h.niveis[0].h === 2.7 && igual(h.prices, { porta: 900 }), [h.niveis[0].h, h.prices]); }
  t('número de verdade continua valendo', abre(3.1).niveis[0].h === 3.1 && abre('3.1').niveis[0].h === 3.1 && abre(12).prices.bloco14 === 12);
});
/* 28. Móvel encostado anda com a parede */
bloco('móveis', () => {
  const n = sincronizar(nivel(ret(6, 5))), mv = (id, tipo, p, w, d, rot = 0) => ({ id, tipo, p, w, d, rot }), topo = (d) => 0.095 + d / 2;
  const h = comUm({ ...n, moveis: [mv('cama', 'cama', [1.5, topo(2)], 1.6, 2), mv('pia', 'pia', [6 - topo(0.6), 3], 1.6, 0.6, 90), mv('mesa', 'mesa', [3, topo(0.8)], 1.2, 0.8), mv('arvore', 'arvore', [4, topo(1)], 1, 1), mv('longe', 'sofa', [4.5, 2.5], 1.8, 0.9)] });
  const andou = (id, d) => { const g = troca(h, moverParede(h.niveis[0], id, d)), v = acompanhar(h, g); return { r: g.niveis[0].moveis.flatMap((x, i) => { const p = h.niveis[0].moveis[i].p; return dist(x.p, p) > 1e-6 ? [[x.id, +(x.p[0] - p[0]).toFixed(3), +(x.p[1] - p[1]).toFixed(3)]] : []; }), duas: igual(v, g) }; };
  const cima = andou('n', [0, -0.6]), dir = andou('l', [1, 0]);
  t('a cama vai com a parede de trás; mesa, árvore e móvel longe ficam', igual(cima.r, [['cama', 0, -0.6]]), cima.r);
  t('a pia vai com a parede da direita', igual(dir.r, [['pia', 1, 0]]), dir.r);
  t('acompanhar duas vezes não anda o dobro', cima.duas && dir.duas);
});
/* 29. O telhado não dá salto quando a parede sai do alinhamento */
bloco('telhado', () => {
  const planta = (h) => areaTelhado(h.niveis[0].telhados).planta, ele = pronta('ele'), n = ele.niveis[0], w = entre(n, [5.2, 0], [5.2, 8.8]).id, cinco = troca(ele, moverParede(n, w, [0.05, 0]));
  t('5 cm na parede mudam pouco o telhado', Math.abs(planta(cinco) - planta(ele)) < 1.5, [planta(ele), planta(cinco)]);
  const dois = pronta('dois'), torta = troca(dois, moverPonto(dois.niveis[0], [7.7, 0], [7.7, -0.05]));
  t('contorno um pouco torto não vira uma caixa só', torta.niveis[0].telhados.length === dois.niveis[0].telhados.length && Math.abs(planta(torta) - planta(dois)) < 3, [dois, torta].map((h) => [h.niveis[0].telhados.length, planta(h)]));
});
/* 30. Sorteio de semente fixa: sequências de edições e, em cada estado, o que nenhuma edição pode quebrar */
bloco('sorteio', () => {
  let s = 0; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const r05 = (v) => Math.round(v * 20) / 20, um = (xs) => xs[Math.floor(rnd() * xs.length)], falhas = new Map(), conta = {}, nota = (k, ...x) => falhas.set(k, [...(falhas.get(k) ?? []), x]), fez = (k) => { conta[k] = (conta[k] ?? 0) + 1; };
  const ao = (a, b) => { const L = dist(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, esc = (u, v) => u[0] * v[0] + u[1] * v[1], menos = (a, b) => [a[0] - b[0], a[1] - b[1]], toca = (e, w) => C.noTrecho(e, w.a, w.b).d <= 0.081;
  /** Pedaço da parede `q` dentro da faixa por onde `w` passa ao andar `d` (com folga de 10 cm). */
  const varre = (w, d, q) => { const u = ao(w.a, w.b), k = [-u[1], u[0]], K1 = esc(d, k), p = [q.a, q.b].map((e) => menos(e, w.a)).map((e) => [esc(e, u), esc(e, k)]); let t0 = 0, t1 = 1; for (const [i, lo, hi] of [[0, -0.1, compDe(w) + 0.1], [1, Math.min(0, K1) - 0.1, Math.max(0, K1) + 0.1]]) { const a = p[0][i], v = p[1][i] - a; if (Math.abs(v) < 1e-9) { if (a < lo || a > hi) return 0; continue; } const x = (lo - a) / v, y = (hi - a) / v; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); } return Math.max(0, t1 - t0) * compDe(q); };
  /** As paredes `ws` andam `d` sem passar por cima de outra, sem consumir vizinha e sem espremer cômodo. */
  const livre = (n, ws, d) => !ws.length || (n.paredes.every((q) => ws.includes(q) || q.tipo === 'muro' || ws.every((w) => { const x = varre(w, d, q), u = ao(w.a, w.b), v = ao(q.a, q.b); return !x || (toca(q.a, w) || toca(q.b, w) ? x < compDe(q) - 0.3 && (x < 0.2 || Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.5) : toca(w.a, q) || toca(w.b, q)); })) && ambientes(n).every(({ f }) => f.area - f.lados.reduce((a, l) => a + (ws.some((w) => w.id === l.parede) ? l.len * Math.hypot(...d) : 0), 0) > 0.4));
  /** Paredes que o gesto levou inteiras, por deslocamento. */
  const levou = (n, m) => { const g = new Map(); for (const p of n.paredes) { const q = m.paredes.find((x) => x.id === p.id), u = ao(p.a, p.b), d = q && menos(q.a, p.a), k = q && esc(d, [-u[1], u[0]]); if (q && Math.abs(k) > 0.004 && perto(k, esc(menos(q.b, p.b), [-u[1], u[0]]), 0.002)) { const v = [-u[1] * k, u[0] * k].map((x) => +x.toFixed(2)); g.set(v.join(), [...(g.get(v.join()) ?? []), p]); } } return [...g].map(([v, ws]) => [ws, v.split(',').map(Number)]); };
  const perdeu = (n, m) => ambientes(n).some((a) => !ambientes(m).some((b) => b.c.id === a.c.id)), retas = (n, m) => m.paredes.every((p) => { const q = n.paredes.find((x) => x.id === p.id); return !q || !noEsquadro(q) || noEsquadro(p); }), tam = (m, id) => compDe(m.paredes.find((p) => p.id === id) ?? { a: [0, 0], b: [0, 0] });
  const confere = (h, op) => {
    const o = K.orcar(h), soma = [...o.porPeca.values()].reduce((a, x) => a + x.total, 0), ids = h.niveis.flatMap((n) => ['paredes', 'aberturas', 'comodos', 'pilares', 'vigas', 'moveis', 'telhados'].flatMap((k) => n[k].map((x) => x.id)));
    if (JSON.stringify([h, o.total]).includes('null')) nota('número inválido', op); if (new Set(ids).size !== ids.length) nota('id repetido', op); if (Math.abs(soma - o.total) > 0.5) nota('soma das peças diferente do total', op, soma, o.total);
    for (const n of h.niveis) {
      if (!separadas(n) || n.aberturas.some((a) => { const p = n.paredes.find((x) => x.id === a.parede); return !p || a.pos - a.w / 2 < -0.002 || a.pos + a.w / 2 > compDe(p) + 0.002; })) nota('abertura fora da parede ou sobre outra', op);
      n.paredes.forEach((p, i) => n.paredes.slice(i + 1).forEach((q) => { const u = ao(p.a, p.b), [x, y] = [q.a, q.b].map((e) => menos(e, p.a)).map((e) => [esc(e, u), Math.abs(e[0] * u[1] - e[1] * u[0])]); if (x[1] < 0.03 && y[1] < 0.03 && Math.min(compDe(p), Math.max(x[0], y[0])) - Math.max(0, Math.min(x[0], y[0])) > 0.1 && !igual([p.tipo, q.tipo].sort(), ['aberto', 'muro'])) nota('parede sobre parede', op, p, q); }));
      if (ambientes(n).length !== comodosDe(n.paredes).length || sincronizar(n) !== n) nota('cômodo sem nome', op);
    }
    let v = h; for (let i = 0; i < 3; i++) v = normCasa(copia(v)); if (!igual(copia(v), copia(h))) nota('abrir o projeto de novo muda alguma coisa', op);
  };
  const provas = (h) => {
    const n = h.niveis[0], w = um(n.paredes), u = ao(w.a, w.b), k = r05(rnd() * 2.4 - 1.2) || 0.05, k1 = r05(k * rnd()), v = (x) => [-u[1] * x, u[0] * x], m = moverParede(n, w.id, v(k)), solta = compDe(w) > 0.3 && livre(n, [w], v(k));
    if (!retas(n, m)) nota('mover entortou', w, k);
    if (solta && w.tipo !== 'muro') {
      fez('mover'); if (perdeu(n, m)) nota('mover perdeu cômodo', w, k, n.paredes);
      const a = troca(h, m), z = troca(a, moverParede(a.niveis[0], w.id, v(-k))), d2 = troca(h, moverParede(n, w.id, v(k1))), b = troca(d2, moverParede(d2.niveis[0], w.id, v(k - k1))), vaos = (x) => x.niveis[0].aberturas.map((o) => o.w).join();
      if (vaos(a) === vaos(h)) { fez('volta'); if (!perto(total(z), total(h), total(h) * 0.005) || z.niveis[0].paredes.length !== n.paredes.length) nota('ir e voltar não devolve a casa', w, k, total(h), total(z), h, z, n.paredes); }
      if (vaos(a) === vaos(b)) { fez('dois passos'); if (!perto(total(a), total(b), total(a) * 0.01)) nota('dois passos diferentes de um', w, k1, k, total(a), total(b), a, b, n.paredes); }
    }
    const q = um(n.paredes), L = Math.max(0.5, +(compDe(q) + rnd() * 2 - 0.9).toFixed(2)), r = medirParede(n, q.id, L), g = levou(n, r);
    if (!retas(n, r)) nota('medir entortou', q, L); if (q.tipo !== 'muro' && compDe(q) > 0.3) { fez('medir'); if (!perto(tam(r, q.id), L, 0.0011)) nota('comprimento diferente do digitado', q, L, tam(r, q.id), n.paredes); }
    if (g.length && g.every(([ws, d]) => livre(n, ws, d)) && q.tipo !== 'muro') { fez('medir com cômodos'); if (perdeu(n, r)) nota('medir perdeu cômodo', q, L, n.paredes); }
    const e = um(n.paredes).a, aqui = n.paredes.filter((p) => dist(p.a, e) < 0.081 || dist(p.b, e) < 0.081);
    if (aqui.every(noEsquadro) && aqui.some((p) => perto(p.a[0], p.b[0], 0.002)) && aqui.some((p) => perto(p.a[1], p.b[1], 0.002))) {
      const c = moverCanto(n, e, [r05(e[0] + rnd() * 1.6 - 0.8), r05(e[1] + rnd() * 1.6 - 0.8)]), g = levou(n, c); fez('canto'); if (!retas(n, c)) nota('canto entortou', e, n.paredes);
      if (aqui.every((p) => c.paredes.some((x) => x.id === p.id)) && g.every(([ws, d], i) => livre(n, ws, d) && (!i || g[0][0].every((x) => ws.every((y) => toca(x.a, y) || toca(x.b, y)))))) { fez('canto com cômodos'); if (perdeu(n, c)) nota('canto perdeu cômodo', e, pontas(c), n.paredes); }
    }
  };
  const desenhada = () => { let n = nivel([]); for (let i = 0, x = 0, y = 0; i < 3 + rnd() * 3; i++) { const w = r05(1.5 + rnd() * 4), d = r05(1.5 + rnd() * 4); n = inserirRetangulo(n, [x, y], [r05(x + w), r05(y + d)], um(['bloco14', 'bloco14', 'bloco9', 'drywall', 'aberto'])); if (rnd() < 0.5) x = r05(x + w); else y = r05(y + d); } const h = abrirAutomatico(comUm(n)); return { ...h, niveis: [telhadoAutomatico(sugerirEstrutura(h.niveis[0]), { tipo: um(Object.keys(TELHADOS)) })] }; };
  let edicoes = 0;
  for (let i = 0; i < 18; i++) {
    s = 41000 + i * 97; let h = i < 5 ? pronta(MODELOS_CASA[i].id) : i < 7 ? abrirAutomatico(casaDeComodos(AMB)) : desenhada();
    for (let j = 0; j < 20 && h.niveis[0].paredes.length; j++) {
      const n = h.niveis[0], x = rnd(), w = um(n.paredes), u = ao(w.a, w.b), k = r05(rnd() * 2 - 1) || 0.1, e = um([w.a, w.b]), p = [r05(e[0] + rnd() * 1.4 - 0.7), r05(e[1] + rnd() * 1.4 - 0.7)];
      const [op, m] = x < 0.4 ? ['mover', moverParede(n, w.id, [-u[1] * k, u[0] * k])] : x < 0.55 ? ['medir', medirParede(n, w.id, Math.max(0.3, compDe(w) + k))] : x < 0.7 ? ['canto', moverCanto(n, e, p)] : x < 0.75 ? ['entortar', moverPonto(n, e, p)] : x < 0.83 ? ['cômodo', inserirRetangulo(n, p, [r05(p[0] + 1 + rnd() * 3), r05(p[1] + 1 + rnd() * 3)], um(['bloco14', 'bloco9', 'aberto']))]
        : x < 0.88 ? ['apagar', apagarPeca(n, w.id)] : x < 0.92 ? ['tipo', mudarPeca(n, w.id, { tipo: um(['bloco14', 'bloco9', 'drywall', 'aberto']) })] : n.aberturas.length ? ['alargar', mudarPeca(n, um(n.aberturas).id, { w: 0.5 + rnd() * 2.5 })] : ['estrutura', sugerirEstrutura(n)];
      const b = troca(h, m); if (!igual(acompanhar(h, b), b)) nota('acompanhar duas vezes muda', op); h = b; edicoes++; confere(h, op); if (h.niveis[0].paredes.length) provas(h);
    }
  }
  t(`sorteio de ${edicoes} edições sem nenhuma regra quebrada`, !falhas.size, [...falhas].map(([k, x]) => [k, x.length, JSON.stringify(x[0]).slice(0, 1200)]));
  t('o sorteio provou de verdade', edicoes > 300 && ['mover', 'volta', 'dois passos', 'medir com cômodos', 'canto com cômodos'].every((k) => conta[k] >= 40), [edicoes, conta]);
});

/* ===== Parede que anda não deixa a casa aberta: o limite aberto entre dois cômodos não estica para a rua ===== */
{
  const { divisas, ambientes } = C, foraDe = (z) => { const uso = new Map(ambientes(z).map((a) => [a.c.id, a.c])), rua = (q) => q === 'fora' || ['varanda', 'garagem'].includes(uso.get(q).uso); return divisas(z, 0.02).filter((d) => d.w.tipo === 'aberto' && rua(d.x) !== rua(d.y)).map((d) => uso.get(rua(d.x) ? d.y : d.x).nome + ' ' + (d.ate - d.de).toFixed(2)); };
  const abriu = [], voltou = []; let casos = 0;
  for (const m of MODELOS_CASA) for (const n of m.faz().niveis) for (const p of n.paredes) for (const k of [0.7, -0.7, 0.2, -0.2]) {
    const L = C.compDe(p), d = [(-(p.b[1] - p.a[1]) / L) * k, ((p.b[0] - p.a[0]) / L) * k], z = moverParede(n, p.id, d), antes = new Set(foraDe(n).map((x) => x.split(' ')[0])), r = foraDe(z).filter((x) => !antes.has(x.split(' ')[0])); casos++;
    if (r.length) abriu.push([m.id, p.a, p.b, k, r]);
    if (z.paredes.some((w) => w.id === p.id)) { const v = moverParede(z, p.id, [-d[0], -d[1]]), soma = (q) => q.paredes.filter((w) => w.tipo !== 'aberto').reduce((s, w) => s + C.compDe(w), 0); if (Math.abs(soma(v) - soma(n)) > 0.02 || v.paredes.length !== n.paredes.length) voltou.push([m.id, p.a, p.b, k, n.paredes.length, v.paredes.length, +(soma(v) - soma(n)).toFixed(2)]); }
  }
  // O mesmo pelo canto e pela medida digitada: são três jeitos de levar a mesma parede. Ponta puxada para longe junta dois cômodos porque a pessoa quis: não conta.
  for (const m of MODELOS_CASA) for (const n of m.faz().niveis) { const antes = new Set(foraDe(n).map((x) => x.split(' ')[0])), prova = (z, ...quem) => { casos++; const r = foraDe(z).filter((x) => !antes.has(x.split(' ')[0])); if (r.length && ambientes(z).length === ambientes(n).length) abriu.push([m.id, ...quem, r]); };
    for (const p of n.paredes) { for (const e of [p.a, p.b]) for (const d of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) prova(C.moverCanto(n, e, [e[0] + d[0], e[1] + d[1]]), 'canto', e, d); for (const k of [0.6, -0.6]) { prova(C.medirParede(n, p.id, C.compDe(p) + k), 'medida', p.a, p.b, k); const v = { ...n, paredes: n.paredes.map((q) => (q.id === p.id ? { ...q, a: q.b, b: q.a } : q)), aberturas: [] }; prova(C.medirParede(v, p.id, C.compDe(p) + k), 'medida pela outra ponta', p.a, p.b, k); } } }
  t(`${casos} paredes levadas: nenhum cômodo de dentro abre para fora`, !abriu.length, abriu.slice(0, 6)); t('levar e trazer de volta não deixa parede a mais', !voltou.length, voltou.slice(0, 6));
}

/* ===== Telhado automático em L, T, Z e U: cobre a casa, não o jardim, e nenhuma cumeeira fica aberta acima da outra ===== */
{
  let s = 7; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }, e = (a, b) => Math.round((a + rnd() * (b - a)) * 2) / 2;
  const plantas = {
    L: () => { const A = [0, 0, e(6, 13), e(3, 8)], w = e(2.5, A[2] - 1); return [A, [rnd() < 0.5 ? 0 : A[2] - w, A[3], w, e(2, 8)]]; }, T: () => { const A = [0, 0, e(6, 13), e(3, 8)], w = e(2.5, A[2] - 2); return [A, [e(0.5, A[2] - w - 0.5), A[3], w, e(2, 8)]]; },
    Z: () => { const A = [0, 0, e(4, 9), e(3, 6)], k = e(1.5, A[2] - 1); return [A, [k, A[3], Math.max(e(4, 9), A[2] - k + 1), e(3, 6)]]; }, U: () => { const A = [0, 0, e(8, 14), e(3, 6)], a = e(2.5, A[2] / 2 - 0.5), b = e(2.5, A[2] / 2 - 0.5); return [A, [0, A[3], a, e(2, 8)], [A[2] - b, A[3], b, e(2, 8)]]; },
  };
  const alt = (q, [x, y]) => { if (x < q.x - 1e-6 || x > q.x + q.w + 1e-6 || y < q.y - 1e-6 || y > q.y + q.d + 1e-6) return -1; const [v, m, vao] = q.eixo === 'x' ? [y, q.y + q.d / 2, q.d] : [x, q.x + q.w / 2, q.w]; return ((vao / 2 - Math.abs(v - m)) * q.incl) / 100; };
  for (const [k, f] of Object.entries(plantas)) {
    const fora = [], aberta = [];
    for (let i = 0; i < 150; i++) {
      const rs = f(), n = C.nivelDeComodos(rs.map(([x, y, w, d], j) => ({ nome: 'Sala ' + j, x, y, w, d }))), ts = telhadoAutomatico(n, { tipo: 'duas', incl: 30, beiral: 0 }).telhados, chao = C.analisar(n.paredes).fora.reduce((a, c) => a + areaDe(c.poly), 0), cobre = C.areaTelhado(ts).planta;
      if (Math.abs(cobre - chao) > 0.5) fora.push([rs, +(cobre - chao).toFixed(1)]);
      for (const q of ts) C.pontasLivres(q, ts).forEach((livre, j) => { if (livre) return; const p = q.eixo === 'x' ? [q.x + (j ? q.w : 0), q.y + q.d / 2] : [q.x + q.w / 2, q.y + (j ? q.d : 0)], h = alt(q, p) - Math.max(...ts.filter((o) => o !== q).map((o) => alt(o, p))); if (h > 0.03) aberta.push([rs, +h.toFixed(2)]); });
    }
    t(`telhado em ${k}: só em cima da casa`, !fora.length, [fora.length, fora[0]]); t(`telhado em ${k}: nenhuma cumeeira aberta`, !aberta.length, [aberta.length, aberta[0]]);
  }
}

/* Entortar um canto encolhe a parede: a porta que não cabe mais sai, nunca fica com largura negativa. */
{
  const kit = (await import('../src/data/casaModelos.ts')).MODELOS_CASA, ruins = []; let r = 7; const s = () => ((r = (r * 48271) % 2147483647) / 2147483647);
  for (const m of kit) for (let k = 0; k < 60; k++) {
    const c = m.faz(), n = c.niveis[0], w = n.paredes[Math.floor(s() * n.paredes.length)], pt = s() < 0.5 ? w.a : w.b, x = moverPonto(n, pt, [pt[0] + (s() - 0.5) * 5, pt[1] + (s() - 0.5) * 5]);
    for (const o of x.aberturas) { const p = x.paredes.find((q) => q.id === o.parede), L = p ? C.compDe(p) : 0; if (o.w < 0.39 || o.pos - o.w / 2 < -0.01 || o.pos + o.w / 2 > L + 0.01) ruins.push([m.id, o.modelo, o.w, o.pos, +L.toFixed(2)]); }
  }
  t('puxar canto em 300 casas: toda abertura cabe na parede dela', !ruins.length, ruins.slice(0, 5));
}
/* Esticar 5 cm não põe um pilar a mais por causa do degrau de 5 cm no contorno. */
{
  const base = casaDeComodos([{ nome: 'Quarto 1', x: 0, y: 0, w: 3, d: 4 }, { nome: 'Quarto 2', x: 3, y: 0, w: 3, d: 4 }, { nome: 'Sala', x: 0, y: 4, w: 6, d: 4 }]).niveis[0], w = base.paredes.find((p) => Math.abs(p.a[1]) < 0.01 && Math.abs(p.b[1]) < 0.01 && Math.max(p.a[0], p.b[0]) < 3.1), q = (n) => sugerirEstrutura(n).pilares.length;
  if (w) { const m = moverParede(base, w.id, [0, -0.05]); t('degrau de 5 cm no contorno não soma pilar', q(m) <= q(base), [q(base), q(m)]); }
}
/* O nome leva o uso junto até a pessoa dizer outro; acabamento escolhido à mão fica. */
{
  const { comNome, comUso, novoComodo } = C, b = novoComodo('Banheiro', [0, 0]), q = comNome(b, 'Quarto 2'), v = comNome(q, 'Banheiro social');
  t('Banheiro que vira Quarto muda de uso e de acabamento', q.uso === 'quarto' && q.parede === 'pintura' && q.piso === novoComodo('Quarto', [0, 0]).piso, q); t('e volta a ser banheiro', v.uso === 'banheiro' && v.parede === 'azulejo', v);
  t('nome que não diz o uso não mexe nele', comNome(b, 'Espaço da Ana').uso === 'banheiro'); const e = comUso(novoComodo('Quarto 3', [0, 0]), 'escritorio'); t('uso escolhido na lista vale mais do que o nome', comNome(e, 'Quarto da Ana').uso === 'escritorio');
  const p = comNome({ ...b, piso: 'madeira' }, 'Quarto'); t('piso escolhido à mão fica', p.piso === 'madeira' && p.parede === 'pintura', p); t('trocar o uso mantém a parede escolhida', comUso({ ...novoComodo('Sala', [0, 0]), parede: 'nenhum' }, 'cozinha').parede === 'nenhum'); t('garagem começa sem forro e volta a ter', comUso(comUso(novoComodo('Sala', [0, 0]), 'garagem'), 'sala').forro === 'auto' && comUso(b, 'garagem').forro === 'nenhum');
}
/* Canto cortado: a parede de dentro acompanha a inclinada, e para na fachada quando a inclinada passa dela. Puxada e devolvida, a planta é a mesma. */
for (const [nome, corte, dentro] of [['de dentro termina na inclinada', [[8, 2.2], [3.7, 6.5]], [7, 3.2]], ['de dentro termina na fachada', [[8, 4], [5.5, 6.5]], [8, 3.2]]]) {
  let n = novaCasa().niveis[0]; const [p, q] = corte; for (const [a, b] of [[[0, 0], [8, 0]], [[8, 0], p], [p, q], [q, [0, 6.5]], [[0, 6.5], [0, 0]], [[0, 3.2], dentro]]) n = inserirParede(n, a, b, 'bloco14');
  const torta = n.paredes.find((w) => Math.abs(w.a[0] - w.b[0]) > 1 && Math.abs(w.a[1] - w.b[1]) > 1), k = Math.SQRT1_2, chao = (m) => comodosDe(m.paredes).map((f) => +f.area.toFixed(1)).sort().join(' '), ws = (m) => m.paredes.map((w) => [w.a, w.b].map((e) => e.map((v) => +v.toFixed(2)).join()).sort().join(' ')).sort().join(' | ');
  for (const d of [0.3, 0.8, 1.3, 1.8, -0.5, -0.9, -1.3]) {
    const m = moverParede(n, torta.id, [k * d, k * d]), pts = m.paredes.flatMap((w) => [w.a, w.b]), v = m.paredes.some((w) => w.id === torta.id) ? moverParede(m, torta.id, [-k * d, -k * d]) : null;
    t(`${nome}, inclinada ${d} m: nada passa da fachada`, pts.every((e) => e[0] <= 8.001 && e[1] <= 6.501) && comodosDe(m.paredes).length === 2, [ws(m), chao(m)]); if (v) t(`${nome}, inclinada ${d} m e de volta: a mesma planta`, chao(v) === chao(n) && v.paredes.length === n.paredes.length, [ws(n), ws(v)]);
  }
}
/* Canto cortado puxado além do canto: as duas fachadas se encontram e ele vira canto reto. Fundo de uma casa que afunila: acaba em ponta. */
{
  let n = novaCasa().niveis[0], t0 = n; const k = Math.SQRT1_2, faz = (n0, ps) => ps.reduce((m, a, i) => inserirParede(m, a, ps[(i + 1) % ps.length], 'bloco14'), n0), max = (m, i) => Math.max(...m.paredes.flatMap((w) => [w.a[i], w.b[i]]));
  n = faz(n, [[0, 0], [8, 0], [8, 4], [5.5, 6.5], [0, 6.5]]); const torta = n.paredes.find((w) => Math.abs(w.a[0] - w.b[0]) > 1 && Math.abs(w.a[1] - w.b[1]) > 1);
  for (const d of [1.75, 1.9, 2.5, 4]) { const m = moverParede(n, torta.id, [k * d, k * d]), [f] = comodosDe(m.paredes); t(`canto cortado puxado ${d} m: vira canto reto`, m.paredes.length === 4 && perto(max(m, 0), 8, 0.03) && perto(max(m, 1), 6.5, 0.03) && perto(f.area, 7.85 * 6.35, 0.1), [m.paredes.map((w) => [w.a, w.b]), f?.area]); }
  t0 = faz(t0, [[0, 0], [8, 0], [6, 5], [2, 5]]); const fundo = t0.paredes.find((w) => w.a[1] > 4.9 && w.b[1] > 4.9);
  for (const d of [5, 6, 9]) { const m = moverParede(t0, fundo.id, [0, d]); t(`casa que afunila puxada ${d} m: acaba em ponta`, m.paredes.length === 3 && perto(max(m, 1), 10, 0.05), m.paredes.map((w) => [w.a, w.b])); }
}
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-dados: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
