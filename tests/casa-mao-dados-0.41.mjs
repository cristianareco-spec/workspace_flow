// O que a mão faz com uma peça (0.41): a mesma conta serve à planta e ao 3D. Rodar: node tests/casa-mao-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts'), K = await import('../src/data/casaCusto.ts'), M = await import('../src/data/casaModelos.ts'), X = await import('../src/data/casaMao.ts');
const erros = []; let ok = 0; const t = (n, v, x) => { if (v) ok++; else erros.push(`${n}${x === undefined ? '' : ` → ${JSON.stringify(x)}`}`); };
const total = (c) => K.orcar(c).total, perto = (a, b, e = 0.002) => Math.abs(a - b) <= e, area = (c, nome, ni = 0) => C.ambientes(c.niveis[ni]).find((a) => a.c.nome === nome)?.f.area ?? 0;
const S = (nome, x, y, w, d) => ({ nome, x, y, w, d }), base = C.casaDeComodos([S('Sala', 0, 0, 5, 4), S('Quarto', 5, 0, 4, 4)]), n0 = base.niveis[0];
const parede = (c, vale, ni = 0) => c.niveis[ni].paredes.find((p) => vale(p.a, p.b)), direita = parede(base, (a, b) => perto(a[0], 9) && perto(b[0], 9));
const leva = (c, id, ini, p, op = {}) => X.levarPeca(c, { id, pega: op.pega ?? 'tudo', ini }, p, !!op.solto, op.raio ?? 0.24);

/* A parede inteira anda só de lado, de 5 em 5 cm, e leva junto quem encosta nela. */
{
  const r = leva(base, direita.id, [9, 2], [10.02, 2.7]), p = r.casa.niveis[0].paredes.find((x) => x.id === direita.id);
  t('parede: anda só de lado, de 5 em 5 cm', perto(p.a[0], 10) && perto(p.b[0], 10) && perto(Math.min(p.a[1], p.b[1]), 0) && perto(Math.max(p.a[1], p.b[1]), 4), p);
  t('parede: o quarto cresce e a sala não', area(r.casa, 'Quarto') > area(base, 'Quarto') + 3 && perto(area(r.casa, 'Sala'), area(base, 'Sala')), [area(base, 'Quarto'), area(r.casa, 'Quarto')]);
  t('parede: o custo sobe', total(r.casa) > total(base) + 500, [total(base), total(r.casa)]);
  t('parede: a casa de antes não muda', n0.paredes.find((x) => x.id === direita.id) === direita && direita.a[0] === 9);
  const s = leva(base, direita.id, [9, 2], [10.02, 2], { solto: true }).casa.niveis[0].paredes.find((x) => x.id === direita.id); t('parede: solta, para onde a mão parou', perto(s.a[0], 10.02), s);
  t('parede: devolvida ao lugar, é a mesma casa', leva(base, direita.id, [9, 2], [9.01, 2.4]).casa === base);
}
/* Pela ponta, o canto vai junto. */
{
  const q = perto(direita.a[1], 0) ? 'a' : 'b', r = leva(base, direita.id, [9, 0], [9.5, -1], { pega: q }), n = r.casa.niveis[0], p = n.paredes.find((x) => x.id === direita.id);
  t('ponta: a parede estica até a mão', C.compDe(p) > 4.9, C.compDe(p)); t('ponta: o quarto continua fechado', area(r.casa, 'Quarto') > area(base, 'Quarto') + 1, area(r.casa, 'Quarto')); t('ponta: devolvida ao canto, é a mesma casa', leva(base, direita.id, [9, 0], [9.02, 0.01], { pega: q }).casa === base);
}
/* Porta e janela correm na parede e pulam para outra. */
{
  const o = { ...C.novaAbertura(direita.id, 2, 'correr2'), id: 'j1' }, c = { ...base, niveis: [{ ...n0, aberturas: [...n0.aberturas.filter((x) => x.parede !== direita.id), o] }] }, w = direita, em = (s) => { const L = C.compDe(w); return [w.a[0] + ((w.b[0] - w.a[0]) * s) / L, w.a[1] + ((w.b[1] - w.a[1]) * s) / L]; };
  const r = leva(c, 'j1', em(2), em(2.6)), j = r.casa.niveis[0].aberturas.find((x) => x.id === 'j1'); t('janela: corre na parede dela', j.parede === w.id && perto(j.pos, 2.6, 0.06), j);
  const de = parede(c, (a, b) => perto(a[1], 0) && perto(b[1], 0) && Math.max(a[0], b[0]) > 8.9), r2 = leva(c, 'j1', em(2), [7, 0.1]), k = r2.casa.niveis[0].aberturas.find((x) => x.id === 'j1'); t('janela: pula para a parede mais perto da mão', k.parede === de.id, [k.parede, de.id]);
  t('janela: longe de qualquer parede, não sai', leva(c, 'j1', em(2), [30, 30]) === null);
  // No 3D a mão também sobe: a janela troca de peitoril, sem passar do teto nem do chão.
  const sobe = (v, p = em(2)) => X.levarPeca(c, { id: 'j1', pega: 'tudo', ini: em(2), sobe: v }, p, false, 0.24).casa, peit = (k) => k.niveis[0].aberturas.find((x) => x.id === 'j1').peit;
  t('janela puxada 40 cm para cima no 3D: o peitoril sobe 40 cm', perto(peit(sobe(0.4)), o.peit + 0.4, 0.03), [o.peit, peit(sobe(0.4))]); t('para baixo, desce até o chão e para', peit(sobe(-9)) === 0, peit(sobe(-9))); t('para cima, para no teto', perto(peit(sobe(9)) + o.h, n0.h), peit(sobe(9)));
  // A mão que corre de lado sai um pouco torta: quanto mais longe vai, mais ela pode subir sem levar o peitoril junto. Puxada reta para cima, vale a altura.
  t('mão torta ao correr de lado: a altura fica; reta para cima: vale', peit(sobe(0.2, em(2.6))) === o.peit && perto(peit(sobe(0.2)), o.peit + 0.2, 0.03), [peit(sobe(0.2, em(2.6))), peit(sobe(0.2))]);
  const pos = (k) => k.niveis[0].aberturas.find((x) => x.id === 'j1').pos, reta = sobe(0.4, em(2.08)), torto = sobe(0.4, em(2.5)); t('puxada para cima um pouco torta: sobe na mesma linha; puxada na diagonal, vai nas duas', pos(reta) === 2 && perto(peit(reta), o.peit + 0.4, 0.03) && perto(pos(torto), 2.5, 0.03) && perto(peit(torto), o.peit + 0.4, 0.03), [pos(reta), peit(reta), pos(torto), peit(torto)]);
  // No 3D quem diz a parede é o que está debaixo da mão, e não a mais perto na planta: a mão que sobe na fachada cai, na planta, dentro da casa.
  const nela = (na, p) => X.levarPeca(c, { id: 'j1', pega: 'tudo', ini: em(2), na }, p, false, 0.24)?.casa.niveis[0].aberturas.find((x) => x.id === 'j1').parede; t('com a parede dela debaixo da mão, a janela não vai para a vizinha', nela(w.id, [7, 0.1]) === w.id && nela(de.id, [7, 0.1]) === de.id && nela(undefined, [7, 0.1]) === de.id, [nela(w.id, [7, 0.1]), nela(de.id, [7, 0.1]), nela(undefined, [7, 0.1])]);
  t('um tremor da mão ao correr de lado não muda a altura', peit(sobe(0.06, em(2.6))) === o.peit && sobe(0.05) === c, peit(sobe(0.06, em(2.6)))); const p1 = { ...C.novaAbertura(direita.id, 2, 'interna'), id: 'p1' }, d = { ...base, niveis: [{ ...n0, aberturas: [p1] }] }; t('porta fica no chão', X.levarPeca(d, { id: 'p1', pega: 'tudo', ini: em(2), sobe: 1 }, em(2.6), false, 0.24).casa.niveis[0].aberturas[0].peit === 0);
}
/* Móvel encosta na parede; solto, fica onde a mão deixou. Pilar levado deixa de ser sugestão. */
{
  const m = { id: 'm1', tipo: 'armario', p: [2.5, 2], w: 1.6, d: 0.6, rot: 0 }, c = { ...base, niveis: [{ ...n0, moveis: [m], pilares: [{ id: 'c1', p: [0, 0], w: 0.14, d: 0.26, auto: true }] }] }, no = (r, l, id) => r.casa.niveis[0][l].find((x) => x.id === id);
  const e = no(leva(c, 'm1', [2.5, 2], [2.5, 0.5]), 'moveis', 'm1'); t('móvel: encosta as costas na parede', perto(e.p[1], C.PAREDES[parede(c, (a, b) => perto(a[1], 0) && perto(b[1], 0) && Math.min(a[0], b[0]) < 0.1).tipo].esp / 2 + 0.3, 0.03), e.p);
  const s = no(leva(c, 'm1', [2.5, 2], [2.5, 0.62], { solto: true }), 'moveis', 'm1'); t('móvel: solto, não procura a parede', perto(s.p[1], 0.6), s.p);
  const deita = no(leva(c, 'c1', [0, 0], [2.5, 0.02]), 'pilares', 'c1'), empe = no(leva({ ...c, niveis: [{ ...c.niveis[0], pilares: [deita] }] }, 'c1', deita.p, [5.02, 1.7]), 'pilares', 'c1'), solta = no(leva({ ...c, niveis: [{ ...c.niveis[0], pilares: [deita] }] }, 'c1', deita.p, [2.5, 2]), 'pilares', 'c1'); t('pilar: levado para outra parede, o lado comprido corre ao longo dela', perto(deita.w, 0.26) && perto(deita.d, 0.14) && perto(empe.p[0], 5) && perto(empe.w, 0.14) && perto(empe.d, 0.26), [deita, empe]); t('pilar: no meio do cômodo, fica como estava', perto(solta.w, 0.26) && perto(solta.d, 0.14) && !solta.auto, solta);
  const p = no(leva(c, 'c1', [0, 0], [5, 0.05]), 'pilares', 'c1'); t('pilar: gruda no canto e deixa de ser sugestão', perto(p.p[0], 5) && perto(p.p[1], 0) && !p.auto, p);
}
/* A parede andou: o pilar sugerido fica como a sugestão o poria ali, ao longo da parede em que está. */
{
  let vistos = 0; const tortos = [];
  for (const m of M.MODELOS_CASA) { const c = m.faz(); c.niveis.forEach((n, ni) => { for (const w of n.paredes) for (const k of [-0.5, 0.3, 1]) {
    const L = C.compDe(w), v = [(-(w.b[1] - w.a[1]) / L) * k, ((w.b[0] - w.a[0]) / L) * k], r = leva(c, w.id, w.a, [w.a[0] + v[0], w.a[1] + v[1]])?.casa; if (!r || r === c) continue;
    r.niveis.forEach((x, i) => { const s = C.sugerirEstrutura(x).pilares; for (const p of x.pilares.filter((q) => q.auto)) { const q = s.find((y) => perto(y.p[0], p.p[0], 0.01) && perto(y.p[1], p.p[1], 0.01)); if (!q) continue; vistos++; if (q.w !== p.w || q.d !== p.d) tortos.push([m.id, ni, i, p.p, `${p.w}x${p.d}`, `${q.w}x${q.d}`]); } });
  } }); }
  t(`pilar sugerido acompanha a parede em que ficou (${vistos} conferidos)`, vistos > 1000 && !tortos.length, [tortos.length, ...tortos.slice(0, 4)]);
}
/* Pilar posto à mão no encontro de paredes: fica como o sugerido ficaria ali, dentro da parede que passa dos dois lados. */
{
  const t14 = { w: 0.14, d: 0.26 }, dois = M.MODELOS_CASA.find((m) => m.id === 'dois').faz(), r = X.pilarEm(dois.niveis[0], [3.2, 0], t14, 0.2, false); t('pilar no encontro da divisória com a fachada: deitado, dentro da fachada', perto(r.p[0], 3.2) && perto(r.p[1], 0) && r.w === 0.26 && r.d === 0.14, r);
  let vistos = 0; const outros = []; for (const m of M.MODELOS_CASA) for (const n of m.faz().niveis) for (const p of n.pilares.filter((x) => x.auto)) { const q = X.pilarEm(n, p.p, t14, 0.05, false); vistos++; if (Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1]) > 0.03 || q.w !== p.w) outros.push([m.id, n.nome, p.p, `${p.w}x${p.d}`, `${q.w}x${q.d}`]); }
  t(`pilar posto à mão em cima do sugerido: igual a ele (${vistos} conferidos)`, vistos > 60 && !outros.length, [outros.length, ...outros.slice(0, 6)]);
}
/* Cômodo só entra onde cabe. */
{
  const so = C.casaDeComodos([S('Sala', 0, 0, 5, 4), S('Depósito', 8, 0, 2, 2)]), id = so.niveis[0].comodos.find((c) => c.nome === 'Depósito').id, r = leva(so, id, [9, 1], [12, 3]), f = C.ambientes(r.casa.niveis[0]).find((a) => a.c.id === id).f;
  t('cômodo: anda inteiro para o lugar livre', !r.sombra && perto(f.c[0], 12, 0.1) && perto(f.c[1], 3, 0.1), f.c);
  const dois = C.casaDeComodos([S('Sala', 0, 0, 5, 4), S('Garagem', 8, 0, 5, 4)]), g = dois.niveis[0].comodos.find((c) => c.nome === 'Garagem').id, o = leva(dois, g, [10, 2], [4, 3.4]); t('cômodo: em cima de outro do mesmo tamanho, mostra a sombra e a casa fica', o.casa === dois && !!o.sombra, o.sombra);
}
/* Telhado: a borda estica, o meio leva. */
{
  const c = { ...base, niveis: [M.cobrir(n0, { tipo: 'duas' })] }, r = c.niveis[0].telhados[0], b = X.bordasDoTelhado(r), no = (q) => q.casa.niveis[0].telhados[0];
  const l = no(leva(c, r.id, b.l, [b.l[0] + 2, b.l[1]], { pega: 'l' })); t('telhado: a borda estica só de um lado', perto(l.x, r.x) && perto(l.w, r.w + 2, 0.06) && perto(l.d, r.d), l);
  const m = no(leva(c, r.id, [4, 2], [5, 2.5])); t('telhado: pelo meio, anda inteiro', perto(m.x, r.x + 1, 0.01) && perto(m.y, r.y + 0.5, 0.01) && perto(m.w, r.w), m);
}
/* No sobrado, a peça de cima mexe no andar de cima. */
{
  const c = M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz(), xs = c.niveis[1].paredes.flatMap((p) => [p.a[0], p.b[0]]), x1 = Math.max(...xs), w = parede(c, (a, b) => perto(a[0], x1) && perto(b[0], x1), 1), y = (w.a[1] + w.b[1]) / 2, r = leva(c, w.id, [x1, y], [x1 + 0.5, y]);
  t('sobrado: a parede de cima anda no andar de cima', r.casa.niveis[1].paredes.find((p) => p.id === w.id).a[0] > x1 + 0.4 && JSON.stringify(r.casa.niveis[0].paredes) === JSON.stringify(c.niveis[0].paredes));
}
t('viga e peça que não existe não saem do lugar', leva({ ...base, niveis: [{ ...n0, vigas: [{ id: 'v1', a: [0, 0], b: [5, 0] }] }] }, 'v1', [1, 0], [1, 1]) === null && leva(base, 'nada', [0, 0], [1, 1]) === null);
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `casa mão: sem erros (${ok} ok)`); process.exit(erros.length ? 1 : 0);
