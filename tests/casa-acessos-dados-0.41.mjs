// Regras de projeto da casa (0.41): por onde se entra em cada cômodo, escada com chegada livre e lavabo sem chuveiro. Roda sem navegador.
// Uso: node tests/casa-acessos-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts'), Q = await import('../src/data/casaComodo.ts'), M = await import('../src/data/casaModelos.ts');
const { avisosDaCasa } = await import('../src/data/casaCusto.ts');
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const uso = (n, q) => (q === 'fora' ? 'fora' : n.comodos.find((c) => c.id === q).uso), nome = (n, q) => (q === 'fora' ? 'rua' : n.comodos.find((c) => c.id === q).nome);
/** com quem cada cômodo se liga por porta ou limite aberto */
const ligas = (n) => { const m = new Map(), liga = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) m.set(x, [...(m.get(x) ?? []), y]); }; n.aberturas.filter((o) => o.tipo === 'porta').forEach((o) => liga(...C.ladosDaAbertura(n, o))); C.divisas(n).filter((d) => d.w.tipo === 'aberto').forEach((d) => liga(d.x, d.y)); return m; };
const daSuite = (c) => c.uso === 'banheiro' && /su[ií]te|casal/i.test(c.nome);
/** o que está errado no acesso aos cômodos de um pavimento */
function acessos(casa, ni, onde) {
  const n = casa.niveis[ni], m = ligas(n), r = [];
  for (const { c } of C.ambientes(n)) {
    const de = (m.get(c.id) ?? []).map((q) => uso(n, q));
    if (!de.length) { r.push([onde, c.nome, 'sem entrada']); continue; }
    if (daSuite(c) && de.some((u) => u !== 'quarto')) r.push([onde, c.nome, 'aberto para', de]);
    if (c.uso === 'banheiro' && !daSuite(c) && !de.some((u) => u === 'circulacao' || u === 'sala' || (u === 'cozinha' && n.comodos.length < 4))) r.push([onde, c.nome, 'entra por', de]);
    if (c.uso === 'quarto' && !de.some((u) => u === 'circulacao' || u === 'sala' || (u === 'cozinha' && n.comodos.length < 4))) r.push([onde, c.nome, 'entra por', de]);
  }
  return r;
}
/** pé e chegada da escada: 80 cm livres, dentro de um cômodo só, no pavimento dela e no de cima */
function patamares(casa, ni, onde) {
  const n = casa.niveis[ni], cima = casa.niveis[ni + 1], r = [];
  for (const e of n.escadas) {
    const H = C.alturaDaEscada(casa, ni), k = C.escadaMedidas(e, H), g = (e.rot * Math.PI) / 180, pt = (x, y) => [e.p[0] + x * Math.cos(g) - y * Math.sin(g), e.p[1] + x * Math.sin(g) + y * Math.cos(g)], y = k.comp / 2, f = 0.04;
    const pe = e.tipo === 'U' ? [[-k.larg / 2, y], [-0.05, y], [-0.05, y + 0.8], [-k.larg / 2, y + 0.8]] : [[-e.w / 2, y], [e.w / 2, y], [e.w / 2, y + 0.8], [-e.w / 2, y + 0.8]];
    const chega = e.tipo === 'U' ? pe.map(([a, b]) => [-a, b]) : pe.map(([a, b]) => [a, -b]);
    // Amostra de 7 em 7 cm: cada ponto dentro de um cômodo, ou em cima de um limite aberto (sem parede). Corredor e hall abertos um para o outro contam como um só.
    const livre = (nv, q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs) + f, Math.max(...xs) - f, Math.min(...ys) + f, Math.max(...ys) - f], amb = C.ambientes(nv); for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const p = pt(x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * j) / 12); if (!amb.some((a) => C.dentroDe(p, a.f.poly)) && !nv.paredes.some((w) => w.tipo === 'aberto' && C.noTrecho(p, w.a, w.b).d < 0.08 && !nv.paredes.some((k) => k.tipo !== 'aberto' && C.noTrecho(p, k.a, k.b).d < C.espDe(k) / 2))) return false; } return true; };
    if (!livre(n, pe)) r.push([onde, 'pé da escada sem espaço', e.p, e.rot]); if (cima?.paredes.length && !livre(cima, chega)) r.push([onde, 'chegada da escada sem espaço', e.p, e.rot]);
    const cx = C.caixaDaEscada(e, H); for (const nv of [n, cima].filter((x) => x?.paredes.length)) if (!C.ambientes(nv).some((a) => cx.every((p) => C.dentroDe([p[0] + (e.p[0] - p[0]) * 0.03, p[1] + (e.p[1] - p[1]) * 0.03], a.f.poly)))) r.push([onde, 'escada atravessa parede', nv.nome]);
    // Porta de frente para a lateral da escada (ou para o buraco dela, em cima) não abre passagem.
    for (const nv of [n, cima].filter(Boolean)) for (const o of nv.aberturas.filter((x) => x.tipo === 'porta')) { const w = nv.paredes.find((p) => p.id === o.parede), c = C.centroAbertura(w, o), L = C.compDe(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; for (const s of [-1, 1]) for (const d of [0.25, 0.5, 0.7]) for (const k2 of [-0.35, 0, 0.35]) if (C.dentroDe([c[0] - u[1] * d * s + u[0] * k2 * o.w, c[1] + u[0] * d * s + u[1] * k2 * o.w], cx)) { r.push([onde, nv.nome, 'porta na lateral da escada', nome(nv, C.ladosDaAbertura(nv, o)[0]), nome(nv, C.ladosDaAbertura(nv, o)[1])]); return r; } }
  }
  return r;
}
/* 1. Modelos prontos */
for (const md of M.MODELOS_CASA) {
  const h = md.faz(), r = h.niveis.flatMap((n, ni) => [...acessos(h, ni, n.nome), ...patamares(h, ni, n.nome)]);
  t(`${md.nome}: cada cômodo com a entrada certa, escada livre`, !r.length, r); t(`${md.nome}: nenhum aviso de passagem`, !avisosDaCasa(h).some((a) => a.id.startsWith('passa')), avisosDaCasa(h).filter((a) => a.id.startsWith('passa')));
}
t('o sobrado tem escada', M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz().niveis[0].escadas.length === 1);
/* 2. Lavabo não tem chuveiro; banheiro tem */
{
  const h = M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz(), tem = (n, nm, tipo) => { const f = C.ambientes(n).find((a) => a.c.nome === nm).f; return n.moveis.some((m) => m.tipo === tipo && C.dentroDe(m.p, f.poly)); };
  t('lavabo: vaso e pia, sem chuveiro', tem(h.niveis[0], 'Lavabo', 'vaso') && tem(h.niveis[0], 'Lavabo', 'pia') && !tem(h.niveis[0], 'Lavabo', 'chuveiro')); t('banheiro de cima com chuveiro', tem(h.niveis[1], 'Banheiro', 'chuveiro'));
}
/* 3. Casa em L sem portas: a circulação vem antes da varanda e da cozinha */
{
  const casa = (ambs) => C.abrirAutomatico({ ...C.novaCasa(), niveis: [C.nivelDeComodos(ambs)] });
  const a = casa([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Corredor', x: 5, y: 0, w: 1.2, d: 6 }, { nome: 'Quarto', x: 6.2, y: 0, w: 3, d: 3 }, { nome: 'Suíte', x: 6.2, y: 3, w: 3, d: 3 }, { nome: 'Banheiro da suíte', x: 9.2, y: 3, w: 1.5, d: 3 }, { nome: 'Varanda', x: 0, y: 6, w: 10.7, d: 2, aberto: ['s', 'l', 'o'] }, { nome: 'Cozinha', x: 0, y: 4, w: 5, d: 2 }]);
  const r = acessos(a, 0, 'corredor e varanda'); t('quarto entra pelo corredor mesmo com varanda ao lado', !r.length, r);
  // Banheiro sem nome de suíte, entre o corredor e o quarto: do corredor.
  const b = casa([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Quarto', x: 5.2, y: 0, w: 3, d: 3 }, { nome: 'Circulação', x: 4, y: 0, w: 1.2, d: 5 }, { nome: 'Banheiro', x: 5.2, y: 3, w: 3, d: 2 }]); t('banheiro da casa entra pelo corredor', !acessos(b, 0, 'b').length, acessos(b, 0, 'b'));
  // Suíte sem quarto vizinho: melhor uma entrada qualquer do que nenhuma.
  const c = casa([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Banheiro da suíte', x: 4, y: 0, w: 2, d: 2 }]); t('banheiro da suíte sem suíte ao lado ainda tem porta', (ligas(c.niveis[0]).get(c.niveis[0].comodos.find((x) => x.nome === 'Banheiro da suíte').id) ?? []).length === 1);
  // Cozinha ligada à sala, serviço ligado à cozinha.
  const s = casa([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Cozinha', x: 5, y: 0, w: 3, d: 4 }, { nome: 'Área de serviço', x: 5, y: 4, w: 3, d: 2 }, { nome: 'Quarto', x: 0, y: 4, w: 5, d: 3 }]), n = s.niveis[0], viz = (nm) => (ligas(n).get(n.comodos.find((x) => x.nome === nm).id) ?? []).map((q) => nome(n, q)).sort().join(); t('serviço entra pela cozinha', viz('Área de serviço') === 'Cozinha', viz('Área de serviço'));
}
/* 4. Cômodos prontos, em qualquer ordem: quem encosta na sala ou no corredor entra por eles */
{
  let s = 9; const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }, tipos = Object.keys(Q.PRONTOS), ruins = []; let vistos = 0;
  for (let k = 0; k < 25; k++) {
    let h = C.novaCasa(); const ordem = ['sala', ...Array.from({ length: 6 }, () => tipos[Math.floor(rnd() * tipos.length)])]; for (const u of ordem) { const r = Q.porPronto(h, 0, u); if (r) h = { ...h, niveis: [r.n] }; }
    const n = h.niveis[0], m = ligas(n), div = C.divisas(n); for (const { c } of C.ambientes(n)) if (c.uso === 'quarto') { vistos++; const de = (m.get(c.id) ?? []).map((q) => uso(n, q)), podia = div.some((d) => d.w.tipo !== 'aberto' && d.ate - d.de >= 1.1 && (d.x === c.id || d.y === c.id) && ['sala', 'circulacao'].includes(uso(n, d.x === c.id ? d.y : d.x))); if (!de.length || (podia && !de.some((u) => u === 'sala' || u === 'circulacao'))) ruins.push([ordem.join(), c.nome, de]); }
  }
  t(`prontos: ${vistos} quartos com a entrada certa`, vistos > 20 && !ruins.length, ruins.slice(0, 4));
}
/* 5. Escada automática de dois pavimentos: pé e chegada livres, sem porta na lateral */
{
  const ruins = []; let com = 0;
  for (const [L, P] of [[8, 9], [7, 10], [9, 8], [10, 10], [7.5, 8.5]]) for (const hall of [2.2, 2.6, 3]) {
    const terreo = [{ nome: 'Sala', x: 0, y: 0, w: L - hall, d: P / 2 }, { nome: 'Cozinha', x: 0, y: P / 2, w: L - hall, d: P / 2 }, { nome: 'Circulação', x: L - hall, y: 0, w: hall, d: P - 2 }, { nome: 'Lavabo', x: L - hall, y: P - 2, w: hall, d: 2 }], cima = [{ nome: 'Suíte', x: 0, y: 0, w: L - hall, d: P / 2 }, { nome: 'Quarto 2', x: 0, y: P / 2, w: L - hall, d: P / 2 }, { nome: 'Circulação', x: L - hall, y: 0, w: hall, d: P - 2 }, { nome: 'Banheiro', x: L - hall, y: P - 2, w: hall, d: 2 }];
    const h = M.casaDeSpec({ pavimentos: [{ nome: 'Térreo', comodos: terreo }, { nome: 'Superior', comodos: cima }].map((p) => ({ ...p, comodos: p.comodos.map((c) => ({ nome: c.nome, x_m: c.x, y_m: c.y, largura_m: c.w, fundo_m: c.d })) })) });
    com += h.niveis[0].escadas.length; const r = [...patamares(h, 0, `${L}×${P}, hall ${hall}`), ...acessos(h, 0, 'térreo'), ...acessos(h, 1, 'superior')]; if (!h.niveis[0].escadas.length) r.push(['sem escada', L, P, hall]); if (r.length) ruins.push(...r.slice(0, 2));
  }
  t(`escada automática: ${com} casas com pé e chegada livres`, com === 15 && !ruins.length, ruins.slice(0, 6));
}
/* 6. Quando o desenho só deixa passar por dentro de um quarto, a casa avisa e mostra onde */
{
  const n = C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Quarto 1', x: 4, y: 0, w: 3, d: 4 }, { nome: 'Quarto 2', x: 7, y: 0, w: 3, d: 4 }]), h = C.abrirAutomatico({ ...C.novaCasa(), niveis: [n] }), a = avisosDaCasa(h).find((x) => x.id === 'passagem'), q2 = h.niveis[0].comodos.find((c) => c.nome === 'Quarto 2');
  t('quarto atrás de quarto: aviso com o cômodo', a && a.t === 'Quarto 2 só tem entrada por dentro de Quarto 1.' && a.acao === 'ver' && a.peca === q2.id, a);
  const su = C.abrirAutomatico({ ...C.novaCasa(), niveis: [C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Suíte', x: 4, y: 0, w: 3, d: 4 }, { nome: 'Banheiro da suíte', x: 7, y: 0, w: 2, d: 2 }, { nome: 'Closet', x: 7, y: 2, w: 2, d: 2 }])] }); t('banheiro e closet da suíte: sem aviso', !avisosDaCasa(su).some((x) => x.id === 'passagem'), avisosDaCasa(su));
}
/* 7. Avisos de escada, de casa sem entrada e de cômodo sem porta no andar da escada */
{
  const h = M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz(), com = (e) => ({ ...h, niveis: h.niveis.map((n, i) => (i ? n : { ...n, escadas: [{ ...n.escadas[0], ...e }] })) }), av = (c) => avisosDaCasa(c).filter((a) => a.id === 'escada-presa');
  t('escada do modelo: sem aviso', !av(h).length, av(h));
  const virada = av(com({ rot: 0 }))[0]; t('escada virada para a parede: avisa e aponta para ela', virada?.t === 'A escada começa colada numa parede.' && virada.acao === 'ver' && virada.peca === h.niveis[0].escadas[0].id, virada);
  const quarto = av(com({ p: [2, 6.2], rot: 180 }))[0]; t('escada que sai dentro de parede em cima: avisa', quarto?.t === 'A escada não tem onde chegar no superior.', quarto);
  const semPortas = { ...h, niveis: h.niveis.map((n) => ({ ...n, aberturas: n.aberturas.filter((o) => o.tipo !== 'porta') })) }, a = avisosDaCasa(semPortas); t('sem portas: avisa nos dois andares, menos o hall da escada', a.find((x) => x.id === 'sem-porta' && x.ni === 0)?.t === '2 cômodos estão sem porta.' && a.find((x) => x.id === 'sem-porta' && x.ni === 1)?.t === '5 cômodos estão sem porta.', a.filter((x) => /porta/.test(x.t)));
  const dois = C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Quarto', x: 4, y: 0, w: 3, d: 4 }]), w = dois.paredes.find((p) => p.tipo === 'bloco9'), so = { ...C.novaCasa(), niveis: [{ ...dois, aberturas: [C.novaAbertura(w.id, 2, 'interna')] }] }, e = avisosDaCasa(so).find((x) => x.id === 'sem-entrada'); t('porta só por dentro: falta a da rua', e?.t === 'A casa está sem porta para a rua.' && e.acao === 'abrir' && !avisosDaCasa(C.abrirAutomatico(so)).some((x) => /porta/.test(x.t)), e);
}
/* 8. A escada não parte a casa ao meio: quem está de um lado chega ao outro */
{
  // anda pela planta com um corpo de meio metro de largura, passo de 10 cm: parede (menos o vão das portas) e escada barram
  const anda = (casa, ni, barras, partida) => {
    const n = casa.niveis[ni], b = C.limites(n), h = 0.1, nx = Math.ceil((b.x1 - b.x0 + 2) / h), ny = Math.ceil((b.y1 - b.y0 + 2) / h), P = (i, k) => [b.x0 - 1 + i * h, b.y0 - 1 + k * h], co = [...C.contornos(n.paredes)].filter(([id]) => n.paredes.find((w) => w.id === id).tipo !== 'aberto').map((x) => x[1]);
    const vaos = n.aberturas.filter((o) => o.tipo === 'porta').map((o) => { const w = n.paredes.find((x) => x.id === o.parede), c = C.centroAbertura(w, o), L = C.compDe(w); return { c, u: [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], w: o.w }; }), noVao = (p) => vaos.some((v) => { const d = [p[0] - v.c[0], p[1] - v.c[1]]; return Math.abs(d[0] * v.u[0] + d[1] * v.u[1]) < v.w / 2 && Math.abs(d[1] * v.u[0] - d[0] * v.u[1]) < 0.3; });
    const disco = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * 0.25, Math.sin((i * Math.PI) / 4) * 0.25])], livre = (i, k) => disco.every(([x, y]) => { const p = P(i, k), q = [p[0] + x, p[1] + y]; return !barras.some((z) => C.dentroDe(q, z)) && (!co.some((z) => C.dentroDe(q, z)) || noVao(q)); });
    const visto = new Map(), chave = (i, k) => i * 10000 + k, fila = []; const [si, sk] = partida ? [Math.round((partida[0] - P(0, 0)[0]) / h), Math.round((partida[1] - P(0, 0)[1]) / h)] : [0, 0]; fila.push([si, sk]); visto.set(chave(si, sk), P(si, sk));
    while (fila.length) { const [i, k] = fila.pop(); for (const [a, z] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) if (a >= 0 && z >= 0 && a <= nx && z <= ny && !visto.has(chave(a, z)) && livre(a, z)) { visto.set(chave(a, z), P(a, z)); fila.push([a, z]); } }
    const ps = [...visto.values()]; return C.ambientes(n).filter(({ f }) => ps.filter((p) => C.dentroDe(p, f.poly)).length * h * h < Math.min(0.4, f.area * 0.1)).map((a) => a.c.nome);
  };
  const meio = (q) => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], confere = (nome, d, mobiliada = true) => { const [e] = d.niveis[0].escadas, H = C.alturaDaEscada(d, 0), cx = C.caixaDaEscada(e, H), r = [anda(d, 0, [cx]), anda(d, 1, [cx], meio(C.patamaresDaEscada(e, H).chega))]; t(nome + ': da rua e da escada dá para andar até todo cômodo', !r[0].length && !r[1].length, r);
    const cheia = (ni) => d.niveis[ni].moveis.map((m) => C.caixaGirada(m.p, m.w, m.d, m.rot)), q = [anda(d, 0, [cx, ...cheia(0)]), anda(d, 1, [cx, ...cheia(1)], meio(C.patamaresDaEscada(e, H).chega))]; if (mobiliada) t(nome + ': com os móveis no lugar também', !q[0].length && !q[1].length, q); };
  for (const m of M.MODELOS_CASA) { const c = m.faz(); if (c.niveis.length === 1) { const r = anda(c, 0, c.niveis[0].moveis.map((x) => C.caixaGirada(x.p, x.w, x.d, x.rot))); t(m.nome + ': mobiliada, dá para andar até todo cômodo', !r.length, r); } }
  confere('Sobrado pronto', M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz());
  for (const m of M.MODELOS_CASA.filter((x) => x.faz().niveis.length === 1)) {
    const c = m.faz(), qs = M.specDaCasa(c).pavimentos[0].comodos.filter((q) => !['varanda', 'garagem'].includes(q.uso)), x0 = Math.min(...qs.map((q) => q.x_m)), y0 = Math.min(...qs.map((q) => q.y_m)), x1 = Math.max(...qs.map((q) => q.x_m + q.largura_m)), y1 = Math.max(...qs.map((q) => q.y_m + q.fundo_m)), w = (x1 - x0) / 2;
    confere(m.nome + ' com mais um andar', M.casaDeSpec({ pavimentos: [{ nome: 'Superior', comodos: ['Suíte', 'Circulação de cima'].map((nome, i) => ({ nome, x_m: x0 + w * i, y_m: y0, largura_m: w, fundo_m: y1 - y0 })) }] }, c), ['tres', 'ele'].includes(m.id)); // na sala da kitnet e da de 2 quartos não cabe tudo com a escada: o móvel fica onde menos atrapalha
  }
  // posta à mão: no corredor estreito fecha o caminho e avisa; no largo, encostada, não
  const casaCorredor = (larg) => { const n0 = C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 3, d: larg }, { nome: 'Circulação', x: 3, y: 0, w: 8, d: larg }, { nome: 'Quarto', x: 11, y: 0, w: 3, d: larg }]), dentro = n0.paredes.filter((p) => p.tipo === 'bloco9'), fora = n0.paredes.find((p) => p.tipo !== 'bloco9' && Math.min(p.a[0], p.b[0]) < 0.1 && Math.abs(p.a[0] - p.b[0]) < 0.1); return { ...C.novaCasa(), niveis: [{ ...n0, aberturas: [...dentro.map((w) => C.novaAbertura(w.id, C.compDe(w) / 2, 'interna')), C.novaAbertura(fora.id, C.compDe(fora) / 2, 'externa')], escadas: [{ id: 'e1', p: [7, larg / 2 - (larg > 2 ? larg / 2 - 0.55 : 0)], w: 0.9, tipo: 'reta', rot: 90 }] }] }; }, fecha = (c) => avisosDaCasa(c).filter((a) => a.id === 'escada-fecha');
  const f = fecha(casaCorredor(1.3))[0]; t('escada no meio do corredor estreito: avisa e aponta para ela', f?.t === 'A escada fecha o caminho até uma porta.' && f.acao === 'ver' && f.peca === 'e1', f);
  t('escada encostada num corredor largo: sem aviso', !fecha(casaCorredor(2.4)).length, fecha(casaCorredor(2.4)));
  for (const m of M.MODELOS_CASA) t(m.nome + ': a escada não fecha caminho nenhum', !fecha(m.faz()).length, fecha(m.faz()));
}
/* 9. "Pôr as que faltam" não põe onde já tem: quem entra pela varanda ou pela garagem aberta já tem entrada */
{
  for (const m of M.MODELOS_CASA) { const a = m.faz(), b = C.abrirAutomatico(a), novas = b.niveis.flatMap((n, i) => n.aberturas.filter((o) => !a.niveis[i].aberturas.some((x) => x.id === o.id)).map((o) => [o.modelo, C.ladosDaAbertura(n, o).map((q) => nome(n, q))])); t(m.nome + ': nada a pôr', !novas.length, novas); }
  const sem = (c, modelo) => ({ ...c, niveis: c.niveis.map((n) => ({ ...n, aberturas: n.aberturas.filter((o) => o.modelo !== modelo) })) }), d = C.abrirAutomatico(sem(M.MODELOS_CASA.find((m) => m.id === 'dois').faz(), 'correr')); t('sem a porta da varanda, a entrada volta', d.niveis[0].aberturas.some((o) => o.tipo === 'porta' && C.ladosDaAbertura(d.niveis[0], o).map((q) => uso(d.niveis[0], q)).sort().join() === 'sala,varanda'), d.niveis[0].aberturas.length);
  // Portão fechado não é a entrada da casa: a sala ganha a porta dela.
  const g = C.abrirAutomatico({ ...C.novaCasa(), niveis: [C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 5 }, { nome: 'Garagem', x: 5, y: 0, w: 3, d: 5 }])] }), portas = g.niveis[0].aberturas.filter((o) => o.tipo === 'porta').map((o) => C.ladosDaAbertura(g.niveis[0], o).map((q) => uso(g.niveis[0], q)).sort().join()); t('garagem de portão: a sala tem porta para a rua', portas.includes('fora,sala') && portas.includes('fora,garagem'), portas);
}
/* 10. Sala, quarto, cozinha e escritório sem janela: quem desenha à mão e esquece é avisado, porque o orçamento sai menor que a obra */
{
  const faz = (cs) => ({ ...C.novaCasa(), niveis: [C.nivelDeComodos(cs)] }), so = (casa, tira) => ({ ...casa, niveis: casa.niveis.map((n) => ({ ...n, aberturas: n.aberturas.filter((o) => !tira(o, n)) })) }), aviso = (casa) => avisosDaCasa(casa).filter((a) => a.id === 'sem-janela'), vidro = (o) => o.tipo === 'janela' || o.modelo === 'correr';
  const simples = C.abrirAutomatico(faz([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Quarto', x: 5, y: 0, w: 3, d: 4 }, { nome: 'Banheiro', x: 0, y: 4, w: 2, d: 2 }, { nome: 'Corredor', x: 2, y: 4, w: 6, d: 1.2 }])), cega = so(simples, vidro);
  t('casa com janela em tudo não tem aviso', !aviso(simples).length, avisosDaCasa(simples)); t('sem as janelas, avisa da sala e do quarto; banheiro e corredor não contam', aviso(cega)[0]?.t === '2 cômodos estão sem janela.' && aviso(cega)[0].acao === 'abrir', aviso(cega));
  const uma = so(simples, (o, n) => vidro(o) && C.ladosDaAbertura(n, o).some((q) => uso(n, q) === 'quarto')); t('um só: diz qual', aviso(uma)[0]?.t === 'Quarto está sem janela.', aviso(uma)); t('Resolver põe as que faltam e o aviso some', !aviso(C.abrirAutomatico(cega)).length && !aviso(C.abrirAutomatico(uma)).length, [aviso(C.abrirAutomatico(cega)), aviso(C.abrirAutomatico(uma))]);
  t('enquanto falta porta, só o aviso da porta: resolver ela já põe a janela', (() => { const nada = so(simples, () => true); return !aviso(nada).length && avisosDaCasa(nada).some((a) => a.id === 'sem-porta') && !aviso(C.abrirAutomatico(nada)).length; })());
  // Escritório no miolo: nenhuma parede dele dá para fora, então mostra onde é em vez de prometer resolver.
  const miolo = C.abrirAutomatico(faz([{ nome: 'Sala', x: 0, y: 0, w: 9, d: 3 }, { nome: 'Quarto', x: 0, y: 3, w: 3, d: 3 }, { nome: 'Escritório', x: 3, y: 3, w: 3, d: 3 }, { nome: 'Cozinha', x: 6, y: 3, w: 3, d: 3 }, { nome: 'Corredor', x: 0, y: 6, w: 9, d: 1.2 }])), m = aviso(miolo)[0];
  t('cômodo no miolo: avisa e mostra qual é', m?.t === 'Escritório está sem janela: nenhuma parede dá para fora.' && m.acao === 'ver' && nome(miolo.niveis[0], m.peca) === 'Escritório', aviso(miolo));
  // Cozinha aberta para a sala usa a janela dela; pano de vidro, varanda aberta e vão livre também deixam a luz entrar.
  const aberta = (tipo) => { const n = C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Cozinha', x: 5, y: 0, w: 3, d: 4 }]), meio = n.paredes.find((p) => Math.abs(p.a[0] - 5) < 0.01 && Math.abs(p.b[0] - 5) < 0.01), casa = C.abrirAutomatico({ ...C.novaCasa(), niveis: [{ ...n, paredes: n.paredes.map((p) => (p === meio && tipo ? { ...p, tipo } : p)) }] }); return so(casa, (o, x) => vidro(o) && C.ladosDaAbertura(x, o).some((q) => uso(x, q) === 'cozinha')); };
  t('cozinha aberta para a sala não precisa de janela própria', !aviso(aberta('aberto')).length && aviso(aberta(null))[0]?.t === 'Cozinha está sem janela.', [aviso(aberta('aberto')), aviso(aberta(null))]);
  const frente = (casa, y, tipo) => ({ ...casa, niveis: casa.niveis.map((n) => ({ ...n, paredes: n.paredes.map((p) => (Math.abs(p.a[1] - y) < 0.01 && Math.abs(p.b[1] - y) < 0.01 ? { ...p, tipo } : p)) })) }), sala = so(C.abrirAutomatico(faz([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }])), vidro);
  t('pano de vidro vale como janela', aviso(sala).length === 1 && !aviso(frente(sala, 0, 'vidro')).length, [aviso(sala), aviso(frente(sala, 0, 'vidro'))]);
  t('nenhuma casa pronta tem cômodo sem janela', M.MODELOS_CASA.every((x) => !aviso(x.faz()).length), M.MODELOS_CASA.map((x) => [x.id, aviso(x.faz()).map((a) => a.t)]));
}
/* Avisos do que falta: porta para o resto da casa, telhado em parte, terreno, móvel atravessado e escada na rua. */
{
  const mk = (rs) => ({ ...C.novaCasa(), niveis: [C.nivelDeComodos(rs)] }), tem = (c, id) => avisosDaCasa(c).find((a) => a.id === id), poe = (c, x) => ({ ...c, niveis: c.niveis.map((n, i) => (i ? n : { ...n, ...x })) });
  const entre = (c, a, b, m) => { const n = c.niveis[0], de = (x) => (x === 'fora' ? x : n.comodos.find((k) => k.nome === x).id), d = C.divisas(n).find((d) => [d.x, d.y].includes(de(a)) && [d.x, d.y].includes(de(b)) && d.w.tipo !== 'aberto'); return poe(c, { aberturas: [...n.aberturas, C.novaAbertura(d.w.id, (d.de + d.ate) / 2, m)] }); };
  // Varanda aberta colada na casa, sem porta entre as duas: da rua se chega à varanda, e só.
  const v = entre(mk([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Quarto', x: 4, y: 0, w: 3, d: 4 }, { nome: 'Varanda', x: 0, y: 4, w: 4, d: 2, aberto: ['s', 'l', 'o'] }]), 'Sala', 'Quarto', 'interna');
  t('varanda aberta sem porta para a casa: avisa que falta a porta da rua', !!tem(v, 'sem-entrada'), avisosDaCasa(v).map((a) => a.t)); t('com a porta da varanda, o aviso sai', !tem(entre(v, 'Sala', 'Varanda', 'correr'), 'sem-entrada'));
  const so = mk([{ nome: 'Varanda', x: 0, y: 0, w: 4, d: 2, aberto: ['s', 'l', 'o'] }]); t('só varanda e garagem não pedem porta', !tem(so, 'sem-entrada') && !tem(so, 'sem-porta'), avisosDaCasa(so).map((a) => a.t));
  // Dois quartos ligados só entre si.
  const ilha = entre(entre(mk([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Quarto 1', x: 4, y: 0, w: 3, d: 4 }, { nome: 'Quarto 2', x: 7, y: 0, w: 3, d: 4 }]), 'Sala', 'fora', 'externa'), 'Quarto 1', 'Quarto 2', 'interna'), ai = tem(ilha, 'sem-porta');
  t('dois quartos ligados só entre si: avisa', /2 cômodos/.test(ai?.t ?? '') && ai.acao === 'abrir', ai); t('Resolver liga os dois quartos à casa', !tem(C.abrirAutomatico(ilha), 'sem-porta'), avisosDaCasa(C.abrirAutomatico(ilha)).map((a) => a.t));
  // Telhado em parte: a conta sai menor do que a obra.
  for (const id of ['tres', 'ele']) { const m = M.MODELOS_CASA.find((x) => x.id === id) ?? M.MODELOS_CASA.find((x) => /em L/.test(x.nome)), c = m.faz(), n = c.niveis[0], falta = poe(c, { telhados: n.telhados.slice(1) }), a = tem(falta, 'sem-telhado'); t(`${m.nome}: com um telhado a menos, avisa que parte está descoberta`, n.telhados.length > 1 && /Parte/.test(a?.t ?? '') && a.acao === 'telhado', [n.telhados.length, a]); t(`${m.nome}: inteira, não avisa`, !tem(c, 'sem-telhado')); const r = C.completarTelhado(falta.niveis[0]); t(`${m.nome}: completar o telhado cobre tudo com a mesma telha`, !tem(poe(falta, { telhados: r.telhados }), 'sem-telhado') && r.telhados.every((x) => x.telha === n.telhados[1].telha && x.tipo === n.telhados[1].tipo), r.telhados.length); }
  const mao = poe(mk([{ nome: 'Sala', x: 0, y: 0, w: 6, d: 4 }]), { telhados: [{ id: 't', x: 0, y: 0, w: 6, d: 4, tipo: 'duas', eixo: 'x', incl: 30, beiral: 0.3, telha: 'ceramica' }] }); t('telhado desenhado no eixo das paredes conta como casa coberta', !tem(mao, 'sem-telhado'));
  const mais = { ...mao, niveis: [C.inserirRetangulo(mao.niveis[0], [6, 0], [10, 4])] }; t('cômodo novo ao lado do telhado feito à mão: avisa', /Parte/.test(tem(mais, 'sem-telhado')?.t ?? ''), tem(mais, 'sem-telhado')); const doisT = { ...mao.niveis[0], telhados: [mao.niveis[0].telhados[0], { id: 'u', x: 20, y: 0, w: 3, d: 3, tipo: 'laje', eixo: 'x', incl: 2, beiral: 0, telha: 'ceramica' }] }, rm = C.completarTelhado(C.inserirRetangulo(doisT, [6, 0], [10, 4])); t('com telhados diferentes, completar não mexe nos que já existem', rm.telhados.length === 3 && rm.telhados.slice(0, 2).every((x, i) => x === doisT.telhados[i]), rm.telhados.map((x) => [x.tipo, x.x, x.w]));
  // Terreno menor do que a casa.
  const c = M.MODELOS_CASA.find((x) => x.id === 'tres').faz(), xs = c.niveis[0].paredes.flatMap((p) => [p.a[0], p.b[0]]), ys = c.niveis[0].paredes.flatMap((p) => [p.a[1], p.b[1]]), lote = (w, d = 40) => ({ ...c, lote: { x: Math.min(...xs) - 1.5, y: Math.max(...ys) + 4 - d, w, d } }), larg = Math.max(...xs) - Math.min(...xs);
  t('casa que passa do terreno: avisa quanto', /passa .*do terreno/.test(tem(lote(10), 'fora-do-terreno')?.t ?? ''), tem(lote(10), 'fora-do-terreno')); t('casa dentro do terreno não avisa', !tem(lote(larg + 3), 'fora-do-terreno') && !tem(c, 'fora-do-terreno'));
  const L = C.loteDaCasa(c.niveis[0]); t('Marcar o terreno começa com lugar para a casa e os recuos', !tem({ ...c, lote: L }, 'fora-do-terreno') && L.w >= larg + 3 - 0.01, L); const k = C.loteDaCasa(M.MODELOS_CASA.find((x) => x.id === 'kitnet')?.faz().niveis[0] ?? C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 5 }])); t('casa pequena continua no lote de 10 × 25', k.w === 10 && k.d === 25, k);
  // Móvel atravessado por parede.
  const sala = mk([{ nome: 'Sala', x: 0, y: 0, w: 6, d: 4 }]), cama = (x, y) => poe(sala, { moveis: [{ id: 'cama', tipo: 'cama', p: [x, y], w: 1.6, d: 2, rot: 0 }] }); t('móvel atravessado na parede: avisa e mostra qual', tem(cama(6, 2), 'movel-parede')?.peca === 'cama', avisosDaCasa(cama(6, 2)).map((a) => a.t)); t('móvel encostado na parede não avisa', !tem(cama(0.075 + 0.8, 0.075 + 1), 'movel-parede'));
  t('nenhuma casa pronta tem móvel atravessado, telhado faltando ou cômodo solto', M.MODELOS_CASA.every((x) => !['movel-parede', 'movel-porta', 'sem-telhado', 'sem-porta', 'sem-entrada'].some((q) => tem(x.faz(), q))), M.MODELOS_CASA.map((x) => avisosDaCasa(x.faz()).map((a) => a.t)));
  // Móvel na frente da porta: o aviso mostra qual. Porta nova: o móvel que o trama pôs dá lugar; do que a pessoa pôs, é a porta que foge.
  {
    const dois = mk([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Quarto', x: 5, y: 0, w: 4, d: 4 }]), com = (c, ms) => poe(c, { moveis: ms }), arm = (y, x = 5.45) => ({ id: 'arm', tipo: 'geladeira', p: [x, y], w: 0.7, d: 0.7, rot: 90 });
    const ab = C.abrirAutomatico(dois), porta = ab.niveis[0].aberturas.find((o) => o.modelo === 'interna'), w = ab.niveis[0].paredes.find((p) => p.id === porta.parede), y = C.centroAbertura(w, porta)[1];
    t('móvel na frente da porta: avisa e mostra qual', tem(com(ab, [arm(y)]), 'movel-porta')?.peca === 'arm', avisosDaCasa(com(ab, [arm(y)])).map((a) => a.t)); t('móvel longe da porta não avisa', !tem(com(ab, [arm(y > 2 ? 1 : 3, 8.6)]), 'movel-porta'));
    const mao = M.abrirTudo(com(dois, [arm(y)])); t('porta nova foge do móvel que a pessoa pôs', !tem(mao, 'movel-porta') && !tem(mao, 'sem-porta') && mao.niveis[0].moveis[0].p[1] === y, [avisosDaCasa(mao).map((a) => a.t), mao.niveis[0].moveis]);
    const mob = { ...dois, niveis: [M.mobiliar(dois, 0)] }, ms = mob.niveis[0].moveis, dep = M.abrirTudo(mob); t('casa mobiliada antes das portas: ao pôr as portas, nada fica na frente delas', ms.length > 3 && ms.every((m) => m.auto) && !tem(dep, 'movel-porta') && !tem(dep, 'sem-porta'), avisosDaCasa(dep).map((a) => a.t));
    t('os móveis continuam os mesmos, só mudam de lugar', dep.niveis[0].moveis.map((m) => m.id + m.tipo).join() === ms.map((m) => m.id + m.tipo).join()); const m0 = ms[0]; t('móvel mexido pela pessoa deixa de se arrumar sozinho', !C.mudarPeca(mob.niveis[0], m0.id, { p: [1, 1] }).moveis[0].auto); t('a marca sobrevive a gravar e abrir', C.normCasa(JSON.parse(JSON.stringify(mob))).niveis[0].moveis.every((m) => m.auto));
  }
  // Escada fora da casa.
  const fora = poe(sala, { escadas: [{ id: 'e', p: [12, 3], w: 0.9, tipo: 'reta', rot: 0 }] }); t('escada fora da casa: o aviso diz isso', /fora da casa/.test(tem(fora, 'escada-presa')?.t ?? ''), tem(fora, 'escada-presa'));
}
/* Porta que uma parede estreitou: a tela avisa, e ela volta à largura de antes quando a parede sai. */
{
  const sob = M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz(), n = sob.niveis[0], w = n.paredes.find((p) => Math.abs(p.a[0] - 5.7) < 0.01 && Math.abs(p.b[0] - 5.7) < 0.01), larg = (x) => x.aberturas.map((o) => `${o.id}:${o.w}`).sort().join(), estreita = (x) => avisosDaCasa({ ...sob, niveis: [x, sob.niveis[1]] }).find((a) => a.id === 'porta-estreita');
  const a = C.moverParede(n, w.id, [1.5, 0]), b = C.moverParede(a, w.id, [-1.5, 0]), o = a.aberturas.find((x) => x.w < 0.6);
  t('a parede estreitou a porta e a tela avisa qual', !!o && estreita(a)?.peca === o.id && /47 cm/.test(estreita(a).t), [o?.w, estreita(a)]); t('a parede volta e a porta volta à largura dela', larg(b) === larg(n) && !estreita(b), b.aberturas.filter((x) => n.aberturas.find((y) => y.id === x.id)?.w !== x.w)); t('sem sobra de marca', !b.aberturas.some((x) => 'quer' in x && x.quer !== undefined));
  const g = C.normCasa(JSON.parse(JSON.stringify({ ...sob, niveis: [a, sob.niveis[1]] }))).niveis[0]; t('vale depois de fechar e abrir', larg(C.moverParede(g, w.id, [-1.5, 0])) === larg(n));
  const minha = C.mudarPeca(a, o.id, { w: 0.42 }), depois = C.moverParede(minha, w.id, [-1.5, 0]); t('a largura que a pessoa digita vale mais', depois.aberturas.find((x) => x.id === o.id).w === 0.42, depois.aberturas.find((x) => x.id === o.id)?.w);
  t('nas casas prontas nenhuma porta é estreita', M.MODELOS_CASA.every((m) => !avisosDaCasa(m.faz()).some((x) => x.id === 'porta-estreita')));
}
console.log(`casa-acessos: ${erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'sem erros'} (${ok} ok)`);
process.exit(erros.length ? 1 : 0);
