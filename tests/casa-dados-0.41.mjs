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
}
/* 15. Estrutura sugerida: pilar nos cantos e no máximo a cada 4 m */
{
  const n = sugerirEstrutura(casaDeComodos([{ nome: 'Salão', x: 0, y: 0, w: 10, d: 6 }]).niveis[0]);
  t('pilares nos 4 cantos', [[0, 0], [10, 0], [10, 6], [0, 6]].every(([x, y]) => n.pilares.some((p) => perto(p.p[0], x, 0.05) && perto(p.p[1], y, 0.05))), n.pilares.map((p) => p.p));
  const topo = n.pilares.filter((p) => perto(p.p[1], 0, 0.05)).map((p) => p.p[0]).sort((a, b) => a - b);
  t('vão máximo de 4 m', topo.every((x, i) => !i || x - topo[i - 1] <= 4.001), topo);
  t('viga em cada parede', n.vigas.length >= 4);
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
  const { MODELOS_CASA } = await import('../src/data/casaModelos.ts'), { acompanhar, noTrecho } = C;
  const tres = MODELOS_CASA.find((m) => m.id === 'tres').faz(), n = tres.niveis[0], X = Math.max(...n.paredes.map((p) => p.a[0])), dir = n.paredes.find((p) => p.a[0] === X && p.b[0] === X);
  const muda = (c, ni, m) => acompanhar(c, { ...c, niveis: c.niveis.map((x, i) => (i === ni ? m : x)) }), borda = (ts) => Math.max(...ts.map((t) => t.x + t.w));
  const larga = muda(tres, 0, moverParede(n, dir.id, [1.2, 0])), m = larga.niveis[0];
  t('o telhado cresce com a parede de fora', perto(borda(m.telhados), borda(n.telhados) + 1.2, 0.02), [borda(n.telhados), borda(m.telhados)]);
  t('telhado que acompanha mantém formato, telha e identidade', m.telhados.every((x) => x.tipo === n.telhados[0].tipo && x.telha === n.telhados[0].telha && x.beiral === n.telhados[0].beiral) && m.telhados.some((x) => n.telhados.some((y) => y.id === x.id)));
  t('nenhum pilar fica para trás', !m.pilares.some((p) => Math.abs(p.p[0] - X) < 0.05 && !m.paredes.some((w) => noTrecho(p.p, w.a, w.b).d < 0.1)) && m.pilares.filter((p) => perto(p.p[0], X + 1.2, 0.02)).length === n.pilares.filter((p) => perto(p.p[0], X, 0.02)).length, m.pilares.map((p) => p.p));
  t('a viga estica junto', m.vigas.every((v) => [v.a, v.b].every((p) => m.paredes.some((w) => noTrecho(p, w.a, w.b).d < 0.1))));
  const sem = { ...tres, niveis: [{ ...n, pilares: n.pilares.slice(1) }] }; t('pilar apagado não volta', muda(sem, 0, moverParede(n, dir.id, [1.2, 0])).niveis[0].pilares.length <= n.pilares.length && acompanhar(sem, { ...sem, niveis: [{ ...moverParede(sem.niveis[0], dir.id, [1.2, 0]) }] }).niveis[0].pilares.length === n.pilares.length - 1);
  // telhado mexido à mão: não é refeito, só a borda que está em cima da parede anda
  const t0 = n.telhados.find((x) => perto(x.x + x.w, borda(n.telhados))), mao = { ...tres, niveis: [{ ...n, telhados: n.telhados.map((x) => (x === t0 ? { ...x, x: x.x + 0.5, w: x.w - 0.5 } : x)) }] };
  const m2 = muda(mao, 0, moverParede(mao.niveis[0], dir.id, [1, 0])).niveis[0], t2 = m2.telhados.find((x) => x.id === t0.id); t('telhado ajustado à mão só anda na borda', t2 && perto(t2.x, t0.x + 0.5) && perto(t2.x + t2.w, borda(n.telhados) + 1, 0.02), t2);
  const comMais = muda(tres, 0, inserirRetangulo(n, [X, 0], [X + 3, 3])).niveis[0]; t('cômodo novo colado na casa ganha telhado', borda(comMais.telhados) > X + 2.9, borda(comMais.telhados));
  const vazio = novaCasa(); t('primeiro cômodo não ganha telhado sozinho', muda(vazio, 0, inserirRetangulo(vazio.niveis[0], [0, 0], [4, 3])).niveis[0].telhados.length === 0);
  const sob = MODELOS_CASA.find((x) => x.id === 'sobrado').faz(), s0 = sob.niveis[0], X0 = Math.max(...s0.paredes.flatMap((p) => [p.a[0], p.b[0]])), d0 = s0.paredes.filter((p) => p.a[0] === X0 && p.b[0] === X0).sort((a, b) => Math.abs(b.a[1] - b.b[1]) - Math.abs(a.a[1] - a.b[1]))[0];
  const s1 = muda(sob, 0, moverParede(s0, d0.id, [2, 0])); t('no sobrado, o pedaço que saiu de baixo ganha cobertura e o de cima não muda', s1.niveis[0].telhados.length > s0.telhados.length && s1.niveis[1] === sob.niveis[1], [s0.telhados.length, s1.niveis[0].telhados.length]);
  t('mudança que não mexe em parede devolve a mesma casa', acompanhar(tres, tres) === tres);
}

console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-dados: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
