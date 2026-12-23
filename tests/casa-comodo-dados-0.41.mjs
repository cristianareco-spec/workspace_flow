// O cômodo como peça (0.41): pegar, levar, girar, copiar, apagar e medir por dentro, com o custo junto. Roda sem navegador.
// Uso: node tests/casa-comodo-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts'), Q = await import('../src/data/casaComodo.ts');
const { avisosDaCasa, orcar } = await import('../src/data/casaCusto.ts'), { MODELOS_CASA } = await import('../src/data/casaModelos.ts');
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const perto = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const casa = (n) => ({ ...C.novaCasa(), niveis: [n] }), total = (n) => orcar(casa(n)).total, amb = (n, nome) => C.ambientes(n).find((a) => a.c.nome === nome);
const nomes = (n) => C.ambientes(n).map((a) => a.c.nome).sort().join(), id = (n, nome) => n.comodos.find((c) => c.nome === nome).id;

// Sala 4 × 3 com um quarto 3 × 3 encostado à direita, porta entre os dois, janela do quarto para a rua e uma cama.
let base = C.inserirRetangulo(C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [4, 3]), [4, 0], [7, 3]);
base = { ...base, comodos: base.comodos.map((c) => (c.p[0] > 4 ? { ...c, nome: 'Quarto', uso: 'quarto', piso: 'madeira' } : { ...c, nome: 'Sala', uso: 'sala' })) };
const parede = (n, a, b) => n.paredes.find((w) => (C.dist(w.a, a) < 0.01 && C.dist(w.b, b) < 0.01) || (C.dist(w.b, a) < 0.01 && C.dist(w.a, b) < 0.01));
base = { ...base, aberturas: [{ ...C.novaAbertura(parede(base, [4, 0], [4, 3]).id, 1.5, 'interna'), id: 'po' }, { ...C.novaAbertura(parede(base, [7, 0], [7, 3]).id, 1.5, 'correr2'), id: 'ja' }], moveis: [{ id: 'cama', tipo: 'cama', p: [5.5, 1.2], w: 1.6, d: 2, rot: 0 }] };
const q = id(base, 'Quarto'), T = total(base);

/* 1. Levar para longe */
{
  const m = Q.moverComodo(base, q, [3, 5]);
  t('levar: os dois cômodos continuam, com a mesma área', nomes(m) === 'Quarto,Sala' && perto(amb(m, 'Quarto').f.area, 2.85 * 2.85) && perto(amb(m, 'Sala').f.area, 3.85 * 2.85), C.ambientes(m).map((a) => [a.c.nome, a.f.area]));
  t('levar: nome, uso e piso vão junto', amb(m, 'Quarto').c.id === q && amb(m, 'Quarto').c.piso === 'madeira');
  t('levar: porta, janela e cama vão junto', m.aberturas.length === 2 && m.aberturas.every((o) => { const w = m.paredes.find((p) => p.id === o.parede); return C.centroAbertura(w, o)[1] > 5; }) && m.moveis[0].p[0] === 8.5 && m.moveis[0].p[1] === 6.2, m.aberturas);
  t('levar: a sala continua fechada, com a parede que era dos dois', !!parede(m, [4, 0], [4, 3]));
  t('levar: a parede a mais entra na conta', total(m) > T + 1500 && total(m) < T + 9000, [T, total(m)]);
  const v = Q.moverComodo(m, q, [-3, -5]);
  t('levar e trazer de volta dá a mesma casa', perto(total(v), T, 1) && v.paredes.length === base.paredes.length && v.aberturas.length === 2, [T, total(v), v.paredes.length, v.aberturas.length]);
}
/* 2. Encostar do outro lado: a parede é uma só */
{
  const m = Q.moverComodo(base, q, [-7, 0]);
  const sem = (n) => total({ ...n, aberturas: [] });
  t('encostar do outro lado: as paredes custam o mesmo', m && perto(sem(m), sem(base), 1) && m.paredes.length === base.paredes.length, m && [sem(base), sem(m)]);
  t('encostar: a janela que ficaria entre dois cômodos sai, a porta fica', m.aberturas.length === 1 && m.aberturas[0].id === 'po', m.aberturas);
  t('encostar: nenhuma parede em cima da outra', m.paredes.every((a, i) => m.paredes.every((b, k) => k <= i || C.sobra(a.a, a.b, [b]).reduce((s, [x, y]) => s + C.dist(x, y), 0) > C.compDe(a) - 0.06)));
  const e = Q.encaixeDoComodo(base, q, [-6.9, 0.08], 0.25); t('encaixe: gruda na parede da casa e alinha', perto(e[0], -7) && perto(e[1], 0), e);
  const z = Q.encaixeDoComodo(base, q, [0.1, -0.09], 0.25); t('encaixe: perto do lugar de antes, volta', z[0] === 0 && z[1] === 0, z);
  // Encostar ganha de alinhar: a varanda a um palmo da parede gruda nela, mesmo com outra parede mais perto para alinhar.
  { const cz = C.casaDeComodos([{ nome: 'Quarto', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Sala', x: 6, y: 0, w: 4, d: 6.15 }]), solta = (dy) => { const r = Q.porPronto(cz, 0, 'varanda', { p: [2, 4 + 1 + dy], raio: 0.2 }), f = C.ambientes(r.n).find((a) => a.c.id === r.id).f; return Math.min(...f.lados.map((l) => l.a[1])) - 4; }, ys = [0.17, 0.1, 0, -0.1].map(solta); t('encaixe: perto da parede, encosta em vez de deixar uma fresta', ys.every((y) => perto(y, 0.075, 0.001)) && perto(solta(0.45), 0.45, 0.03), [ys, solta(0.45)]); }
  const g = Q.encaixeDoComodo(base, q, [9.03, 6.01], 0.25); t('encaixe: longe de tudo, anda de 5 em 5 cm', perto(g[0], 9.05, 1e-6) && perto(g[1], 6, 1e-6), g);
}
/* 3. Lugar ocupado */
{
  t('atravessado na sala: não pousa', Q.moverComodo(base, q, [-1.5, 1.5]) === null);
  t('20 cm para dentro da sala: não pousa', Q.moverComodo(base, q, [-0.2, 0]) === null);
  const salao = C.inserirRetangulo(C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [8, 6]), [10, 0], [12, 2]), dois = { ...salao, comodos: salao.comodos.map((c) => (c.p[0] > 9 ? { ...c, nome: 'Banheiro', uso: 'banheiro' } : { ...c, nome: 'Salão', uso: 'sala' })) }, b = id(dois, 'Banheiro');
  const la = Q.moverComodo(dois, b, [-4, 0]); t('dentro de um cômodo maior, no canto: pousa e o salão fica em L', la && perto(amb(la, 'Banheiro').f.area, 1.85 * 1.85) && perto(amb(la, 'Salão').f.area, 7.85 * 5.85 - 2 * 2, 0.35), la && C.ambientes(la).map((a) => [a.c.nome, a.f.area]));
  const fora = Q.moverComodo(la, b, [4, 0]); t('sair do canto devolve o salão inteiro', fora && perto(amb(fora, 'Salão').f.area, 7.85 * 5.85) && C.ambientes(fora).length === 2 && perto(total(fora), total(dois), 5), fora && [total(fora), total(dois), C.ambientes(fora).map((a) => [a.c.nome, a.f.area])]);
  const ilha = Q.moverComodo(dois, b, [-7, 2]); t('solto no meio do salão também', ilha && C.ambientes(ilha).length === 2 && perto(amb(ilha, 'Salão').f.area, 7.85 * 5.85 - 2.15 * 2.15), ilha && C.ambientes(ilha).map((a) => [a.c.nome, a.f.area]));
}
/* 3b. Em cima de outro cômodo, ele encosta sozinho no lado livre mais perto */
{
  const centro = (n, nome) => { const f = amb(n, nome).f, xs = f.poly.map((p) => p[0]), ys = f.poly.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }, c0 = centro(base, 'Quarto'), ruins = [];
  for (const d of [[-0.6, 0.2], [-1.5, 1.5], [-2, -1.6], [-3.4, 1.7], [-5.2, 0.4], [-3, -1.9]]) { const e = Q.encaixeDoComodo(base, q, d, 0.2), m = Q.moverComodo(base, q, e); if (!m) { ruins.push([d, 'não pousou']); continue; } const c = centro(m, 'Quarto'); if (C.ambientes(m).length !== 2 || !perto(amb(m, 'Sala').f.area, amb(base, 'Sala').f.area, 0.05) || Math.abs(c[0] - c0[0] - d[0]) > 1.85 || Math.abs(c[1] - c0[1] - d[1]) > 1.85) ruins.push([d, e, c, C.ambientes(m).length]); }
  t('levado para cima da sala: encosta ao lado, debaixo da mão', !ruins.length, ruins);
  t('lugar livre: o encaixe não puxa', JSON.stringify(Q.encaixeDoComodo(base, q, [3.02, 0.01], 0.05)) === '[3,0]', Q.encaixeDoComodo(base, q, [3.02, 0.01], 0.05));
  const h = casa(Q.porPronto(C.novaCasa(), 0, 'sala').n), topo = amb(h.niveis[0], 'Sala').f.lados.map((l) => l.a).sort((a, b) => a[1] - b[1])[0], r = Q.porPronto(h, 0, 'varanda', { p: [centro(h.niveis[0], 'Sala')[0], topo[1] - 0.2], raio: 0.2 });
  t('varanda solta quase em cima da parede: encosta nela', r && C.ambientes(r.n).length === 2 && C.analisar(r.n.paredes).fora.length === 1, r && [C.ambientes(r.n).length, C.analisar(r.n.paredes).fora.length]);
  let g = C.novaCasa().niveis[0]; for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) g = C.inserirRetangulo(g, [x * 3, y * 3], [x * 3 + 3, y * 3 + 3]);
  // Dois quartos do mesmo tamanho: um por cima do outro não apaga nenhum.
  let g2 = C.inserirRetangulo(C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [3, 3]), [6, 0], [9, 3]); g2 = { ...g2, comodos: g2.comodos.map((c) => ({ ...c, nome: c.p[0] > 5 ? 'Quarto B' : 'Quarto A', uso: 'quarto' })) };
  t('exatamente em cima de outro do mesmo tamanho: não cabe', Q.moverComodo(g2, id(g2, 'Quarto B'), [-6, 0]) === null);
  { const e = Q.encaixeDoComodo(g2, id(g2, 'Quarto B'), [-4.6, 0.1], 0.2), m = Q.moverComodo(g2, id(g2, 'Quarto B'), e); t('levado para cima de outro do mesmo tamanho: os dois continuam', m && nomes(m) === 'Quarto A,Quarto B', [e, m && nomes(m)]); }
  t('no meio de uma casa cheia: continua ocupado', Q.porPronto(casa(g), 0, 'garagem', { p: [7.5, 7.5], raio: 0.2 }) === null);
}
/* 3c. O vão que o cômodo deixa para trás não prende a volta */
{
  const modelo = (t) => MODELOS_CASA.map((m) => m.faz()).find((h) => h.title === t), soma = (h, n) => orcar({ ...h, niveis: h.niveis.map((x, i) => (i ? x : n)) }).total;
  // No sobrado, a sala leva a parede do lavabo e ela cai na passagem aberta: essa parede fica, e o total muda um pouco.
  for (const [titulo, nome, d] of [['Casa de 3 quartos', 'Área de serviço', [0.5, 0]], ['Sobrado', 'Sala', [-3.3, 0]]]) {
    const h = modelo(titulo), n = h.niveis[0], i = id(n, nome), m = Q.moverComodo(n, i, d), v = m && Q.moverComodo(m, i, [-d[0], -d[1]]), novo = m && C.ambientes(m).find((a) => !n.comodos.some((c) => c.id === a.c.id));
    t(`${titulo}: ${nome} sai e volta para o lugar`, v && nomes(v) === nomes(n) && Math.abs(soma(h, v) - soma(h, n)) < soma(h, n) * (titulo === 'Sobrado' ? 0.01 : 0.003), [!!m, v && nomes(v), Math.round(soma(h, n)), v && Math.round(soma(h, v))]);
    t(`${titulo}: o vão que sobrou fica marcado e sobrevive ao salvar`, novo?.c.sobra === true && C.normCasa({ ...h, niveis: [m] }).niveis[0].comodos.find((c) => c.id === novo.c.id)?.sobra === true, novo?.c);
    // A pessoa deu nome: virou cômodo dela, e nada o desmancha.
    const dela = novo && C.mudarPeca(m, novo.c.id, { nome: 'Depósito' }); t(`${titulo}: com nome, o vão vira cômodo de verdade`, dela && !dela.comodos.find((c) => c.id === novo.c.id).sobra && Q.moverComodo(dela, i, [-d[0], -d[1]]) === null, dela && Q.moverComodo(dela, i, [-d[0], -d[1]]) === null);
  }
  { const n = modelo('Casa de 3 quartos').niveis[0], m = Q.moverComodo(n, id(n, 'Área de serviço'), [0.5, 0]), v = m.comodos.find((c) => c.sobra); t('vão pequeno se chama Vão', v?.nome === 'Vão', v?.nome);
    const s2 = modelo('Sobrado').niveis[0], m2 = Q.moverComodo(s2, id(s2, 'Sala'), [-3.3, 0]), v2 = m2.comodos.find((c) => c.sobra); t('vão grande continua com nome de cômodo', /^Cômodo/.test(v2?.nome), v2?.nome);
    const l = Q.moverComodo(m2, v2.id, [0, 20]); t('quem leva o vão fica com um cômodo de verdade', l && l.comodos.some((c) => c.id === v2.id) && !l.comodos.find((c) => c.id === v2.id).sobra, l && l.comodos.find((c) => c.id === v2.id)); }
}
/* 4. Copiar, girar, apagar, medir */
{
  const c = Q.copiarComodo(base, q), n = c.n;
  t('copiar: três cômodos, com nome seguinte', nomes(n) === 'Quarto,Quarto 2,Sala' && amb(n, 'Quarto 2').c.id === c.id && c.id !== q, nomes(n));
  t('copiar: leva porta, janela e cama, com ids novos', n.moveis.length === 2 && new Set([...n.moveis, ...n.aberturas, ...n.paredes].map((x) => x.id)).size === n.moveis.length + n.aberturas.length + n.paredes.length && n.aberturas.length >= 3, [n.moveis.length, n.aberturas.map((o) => o.modelo)]);
  t('copiar soma no custo', total(n) > T + 8000, [T, total(n)]);
  const c2 = Q.copiarComodo(n, c.id); t('copiar de novo segue a conta', c2.n.comodos.some((x) => x.nome === 'Quarto 3'));
  const longo = C.inserirRetangulo(C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [4, 3]), [4, 0], [8, 2]), l = longo.comodos.find((x) => x.p[0] > 4).id, g = Q.girarComodo(longo, l), f = C.ambientes(g).find((x) => x.c.id === l).f, M = Q.medidaLivre(f);
  t('girar troca largura e fundo', g && perto(M.w, 1.85) && perto(M.d, 3.85), M);
  const a = Q.apagarComodo(base, q); t('apagar: fica só a sala, fechada, e o custo cai', nomes(a) === 'Sala' && a.comodos.length === 1 && a.moveis.length === 0 && a.paredes.length === 4 && total(a) < T - 8000, [nomes(a), a.paredes.length, T, total(a)]);
  const m = Q.medirComodo(base, q, { w: 3.5, d: 4 }), L = Q.medidaLivre(amb(m, 'Quarto').f); t('medir: fica com a medida pedida por dentro', perto(L.w, 3.5, 1e-3) && perto(L.d, 4, 1e-3) && total(m) > T, L);
  t('medir para a rua não aperta o vizinho na largura', perto(Q.medidaLivre(amb(Q.medirComodo(base, q, { w: 3.5 }), 'Sala').f).w, 3.85, 1e-3));
  // Parede mais grossa num pedaço do lado, ou varanda mais larga que a casa: o degrau é da parede, a medida continua uma só.
  { const h = MODELOS_CASA.find((m) => m.id === 'tres').faz().niveis[0], g = Q.medidaLivre(amb(h, 'Garagem').f); t('garagem entre paredes de espessuras diferentes tem medida', g && perto(g.w, 3.06, 0.02) && perto(g.d, 4.94, 0.02), g); }
  for (const [mod, nome, w] of [['ele', 'Varanda gourmet', 8.8], ['dois', 'Varanda', 5], ['sobrado', 'Garagem', 8.45]]) { const h = MODELOS_CASA.find((m) => m.id === mod).faz().niveis[0], a = amb(h, nome), antes = Q.medidaLivre(a.f), dep = Q.medidaLivre(amb(Q.medirComodo(h, a.c.id, { w }), nome).f); t(`${nome} mais larga que a casa fica com a medida pedida`, dep && perto(dep.w, w, 2e-3) && perto(dep.d, antes.d, 0.02), [antes, dep]); }
  { const poli = (...p) => ({ poly: p, furos: [], lados: [], area: 1, c: [0, 0] }); t('em L, com canto cortado ou com furo: sem medida única', Q.medidaLivre(poli([0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4])) === null && Q.medidaLivre(poli([0, 0], [3.5, 0], [4, 0.5], [4, 3], [0, 3])) === null && Q.medidaLivre({ ...poli([0, 0], [4, 0], [4, 3], [0, 3]), furos: [[[1, 1], [2, 1], [2, 2]]] }) === null); t('degrau perto do canto não vira a medida do outro lado', JSON.stringify(Q.medidaLivre(poli([0, 0], [0.05, 0], [0.05, -0.06], [4, -0.06], [4, 3], [0, 3]))) === '{"w":4,"d":3.06}', Q.medidaLivre(poli([0, 0], [0.05, 0], [0.05, -0.06], [4, -0.06], [4, 3], [0, 3]))); }
}
/* 5. Nas casas prontas: todo cômodo pode ser levado, copiado e apagado */
for (const md of MODELOS_CASA) {
  const h = md.faz();
  h.niveis.forEach((n, ni) => {
    const as = C.ambientes(n), com = (x) => orcar(C.acompanhar(h, { ...h, niveis: h.niveis.map((y, i) => (i === ni ? x : y)) })).total, ruins = [];
    for (const a of as) {
      const longe = Q.moverComodo(n, a.c.id, [30, 0]), la = longe && C.ambientes(longe), eu = la?.find((x) => x.c.id === a.c.id);
      if (!eu || la.length !== as.length || !perto(eu.f.area, a.f.area, 0.02) || longe.moveis.length !== n.moveis.length || longe.aberturas.length !== n.aberturas.length || !(com(longe) > 0)) ruins.push(['levar', a.c.nome, la?.length, eu?.f.area, a.f.area]);
      const cp = Q.copiarComodo(n, a.c.id); if (C.ambientes(cp.n).length !== as.length + 1) ruins.push(['copiar', a.c.nome, C.ambientes(cp.n).length]);
      const ap = C.ambientes(Q.apagarComodo(n, a.c.id)); if (ap.length !== as.length - 1 || ap.some((x) => x.c.id === a.c.id)) ruins.push(['apagar', a.c.nome, ap.length]);
    }
    t(`${md.nome}, ${n.nome}: levar, copiar e apagar cada cômodo`, !ruins.length, ruins);
  });
}
/* 6. Sorteio curto: nenhum movimento some com cômodo, repete id ou põe abertura fora da parede */
{
  let s = 41; const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const casas = MODELOS_CASA.map((m) => m.faz()), ruins = []; let feitos = 0;
  for (let k = 0; k < 400; k++) {
    const h = casas[Math.floor(rnd() * casas.length)], n = h.niveis[Math.floor(rnd() * h.niveis.length)], as = C.ambientes(n), a = as[Math.floor(rnd() * as.length)], d = Q.encaixeDoComodo(n, a.c.id, [rnd() * 16 - 8, rnd() * 16 - 8], 0.3), m = Q.moverComodo(n, a.c.id, d);
    if (!m) continue; feitos++;
    const z = C.ambientes(m), ids = m.paredes.map((w) => w.id);
    if (as.some((o) => !z.some((x) => x.c.id === o.c.id)) || new Set(ids).size !== ids.length || m.aberturas.some((o) => { const w = m.paredes.find((p) => p.id === o.parede); return !w || o.pos - o.w / 2 < -1e-6 || o.pos + o.w / 2 > C.compDe(w) + 1e-6; })) ruins.push([h.title, a.c.nome, d]);
  }
  t(`sorteio: ${feitos} movimentos sem perder nada`, feitos > 200 && !ruins.length, ruins.slice(0, 4));
}
const meio = (f) => [0, 1].map((k) => (Math.min(...f.poly.map((q) => q[k])) + Math.max(...f.poly.map((q) => q[k]))) / 2);
/* 7. Cômodos prontos: um toque põe o cômodo encostado, com porta, janela e móveis que cabem */
{
  // Cadeira passa 50 cm do tampo: a mesa só serve onde as cadeiras também cabem.
  const pe = (m) => { const e = m.tipo === 'mesa' ? 1 : 0, [w, d] = [m.w + (e && m.w >= 1.5 ? 1 : 0), m.d + e], r = (m.rot * Math.PI) / 180; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [m.p[0] + (x * w * Math.cos(r) - y * d * Math.sin(r)) / 2, m.p[1] + (x * w * Math.sin(r) + y * d * Math.cos(r)) / 2]); };
  const saiu = (n) => C.ambientes(n).flatMap((a) => n.moveis.filter((m) => C.dentroDe(m.p, a.f.poly) && !pe(m).every((q) => C.dentroDe([q[0] + (m.p[0] - q[0]) * 0.02, q[1] + (m.p[1] - q[1]) * 0.02], a.f.poly))).map((m) => [a.c.nome, m.tipo]));
  const nova = () => C.novaCasa(), junta = (h, r) => C.acompanhar(h, { ...h, niveis: [r.n] });
  for (const tipo of Object.keys(Q.PRONTOS)) {
    const x = Q.PRONTOS[tipo], so = Q.porPronto(nova(), 0, tipo), f = C.ambientes(so.n)[0].f, M = Q.medidaLivre(f);
    t(`pronto ${tipo}: sai com a medida, o uso e o nome certos`, so.n.comodos.length === 1 && so.n.comodos[0].id === so.id && so.n.comodos[0].uso === x.uso && perto(Math.min(M.w, M.d), Math.min(x.w, x.d), 0.01) && perto(Math.max(M.w, M.d), Math.max(x.w, x.d), 0.01), [M, so.n.comodos[0]]);
    t(`pronto ${tipo}: os móveis cabem, com cadeira e tudo`, !saiu(so.n).length, saiu(so.n));
    const h = junta(nova(), Q.porPronto(nova(), 0, 'sala')), r = Q.porPronto(h, 0, tipo), k = junta(h, r), liga = k.niveis[0].aberturas.some((o) => o.tipo === 'porta' && C.ladosDaAbertura(k.niveis[0], o).includes(r.id) && !C.ladosDaAbertura(k.niveis[0], o).includes('fora'));
    t(`pronto ${tipo}: encosta na sala, ligado por dentro, e soma no total`, C.ambientes(k.niveis[0]).length === 2 && (liga || tipo === 'varanda') && orcar(k).total > orcar(h).total + 1000, [C.ambientes(k.niveis[0]).length, liga, orcar(k).total - orcar(h).total]);
  }
  let h = nova(); for (const x of ['sala', 'cozinha', 'casal', 'quarto', 'banheiro', 'servico', 'varanda', 'garagem', 'escritorio']) h = junta(h, Q.porPronto(h, 0, x));
  t('nove toques: nove cômodos, nenhum a mais', C.ambientes(h.niveis[0]).length === 9, C.ambientes(h.niveis[0]).map((a) => a.c.nome));
  t('nove toques: nenhum móvel para fora do cômodo', !saiu(h.niveis[0]).length, saiu(h.niveis[0]));
  const c = C.limites(h.niveis[0]), w = Q.porPronto(h, 0, 'quarto', { p: [c.x1 + 6, c.y0 + 3], raio: 0.2 }), aq = w && C.ambientes(w.n).find((a) => a.c.id === w.id).f; t('largado longe: fica onde foi solto', aq && perto(meio(aq)[0], c.x1 + 6, 0.2) && perto(meio(aq)[1], c.y0 + 3, 0.2), aq && meio(aq));
  { const r = Q.porPronto(h, 0, 'quarto', { p: C.ambientes(h.niveis[0])[0].f.lados[0].a, raio: 0.02 }); t('largado em cima do canto da casa: encosta do lado de fora', r && C.ambientes(r.n).length === C.ambientes(h.niveis[0]).length + 1, r && C.ambientes(r.n).length); }
}
/* 7b. Garagem: o carro entra de frente. Vão estreito entre dois cômodos não aparece sozinho */
{
  const portaoDe = (h, id) => { const n = h.niveis[0], o = n.aberturas.find((x) => x.modelo === 'portao'), w = o && n.paredes.find((p) => p.id === o.parede), f = C.ambientes(n).find((a) => a.c.id === id).f, X = Math.abs(w.a[1] - w.b[1]) < 0.01, k = X ? 1 : 0; return { o, fundo: Math.max(...f.poly.map((q) => q[k])) - Math.min(...f.poly.map((q) => q[k])) }; };
  const so = Q.porPronto(C.novaCasa(), 0, 'garagem'), g0 = portaoDe({ ...C.novaCasa(), niveis: [so.n] }, so.id); t('garagem sozinha: portão na ponta, com fundo para o carro', g0.fundo > 5 && g0.o.w <= 2.9, g0);
  let h = C.novaCasa(); for (const x of ['sala', 'cozinha', 'casal', 'quarto', 'banheiro', 'servico', 'varanda']) h = C.acompanhar(h, { ...h, niveis: [Q.porPronto(h, 0, x).n] });
  const r = Q.porPronto(h, 0, 'garagem'), g = portaoDe({ ...h, niveis: [r.n] }, r.id); t('garagem encostada: portão na ponta, dando para a rua', g.fundo > 5 && C.ladosDaAbertura(r.n, g.o).includes('fora'), g);
  // Duas paredes paralelas com menos de 90 cm de rua entre elas: vão que ninguém usa.
  const vaos = (n) => { const ps = n.paredes.filter((w) => w.tipo !== 'aberto'), am = C.ambientes(n), dentro = (p) => am.some((a) => C.dentroDe(p, a.f.poly)), out = []; ps.forEach((a, i) => ps.forEach((b, k) => { for (const e of [0, 1]) { const f = 1 - e; if (k <= i || Math.abs(a.a[e] - a.b[e]) > 0.01 || Math.abs(b.a[e] - b.b[e]) > 0.01) continue; const v = Math.abs(a.a[e] - b.a[e]), de = Math.max(Math.min(a.a[f], a.b[f]), Math.min(b.a[f], b.b[f])), ate = Math.min(Math.max(a.a[f], a.b[f]), Math.max(b.a[f], b.b[f])); if (v < 0.2 || v > 0.9 || ate - de < 0.4) continue; const m = []; m[e] = (a.a[e] + b.a[e]) / 2; m[f] = (de + ate) / 2; if (!dentro(m)) out.push([v, ate - de]); } })); return out; };
  const seqs = [['sala', 'cozinha', 'casal', 'quarto', 'banheiro', 'servico', 'varanda', 'garagem'], ['sala', 'banheiro', 'servico', 'quarto'], ['cozinha', 'servico', 'banheiro', 'sala', 'quarto', 'quarto'], ['sala', 'corredor', 'quarto', 'quarto', 'banheiro', 'escritorio']];
  const ruins = seqs.map((q) => { let c = C.novaCasa(); for (const x of q) c = C.acompanhar(c, { ...c, niveis: [Q.porPronto(c, 0, x).n] }); return [q.join(), vaos(c.niveis[0])]; }).filter(([, v]) => v.length); t('sem vão estreito entre dois cômodos', !ruins.length, ruins);
}
/* 7c. Portas que fazem sentido: a garagem com portão não abre para o quarto, a varanda tem saída da casa */
{
  const junta = (...tipos) => { let c = C.novaCasa(), id; for (const x of tipos) { const r = Q.porPronto(c, 0, x); c = C.acompanhar(c, { ...c, niveis: [r.n] }); id = r.id; } return { c, n: c.niveis[0], id }; };
  const portasDe = (n, id) => n.aberturas.filter((o) => o.tipo === 'porta' && C.ladosDaAbertura(n, o).includes(id)).map((o) => ({ m: o.modelo, para: n.comodos.find((k) => k.id === C.ladosDaAbertura(n, o).find((q) => q !== id))?.uso ?? 'fora' }));
  const q = junta('casal', 'garagem'), pq = portasDe(q.n, q.id); t('garagem ao lado do quarto: só o portão', pq.length === 1 && pq[0].m === 'portao', pq);
  const s = junta('sala', 'garagem'), ps = portasDe(s.n, s.id); t('garagem ao lado da sala: portão e porta para dentro', ps.length === 2 && ps.some((o) => o.m === 'portao' && o.para === 'fora') && ps.some((o) => o.m === 'aluminio' && o.para === 'sala'), ps);
  const v = junta('sala', 'varanda'), pv = portasDe(v.n, v.id); t('varanda encostada na sala: porta de correr', pv.length === 1 && pv[0].para === 'sala' && pv[0].m === 'correr', pv);
  t('varanda com porta ainda recebe a mesa', v.n.moveis.some((m) => C.dentroDe(m.p, C.ambientes(v.n).find((x) => x.c.id === v.id).f.poly)));
  const z = junta('cozinha', 'varanda'), pz = portasDe(z.n, z.id); t('varanda encostada na cozinha: uma porta', pz.length === 1 && pz[0].para === 'cozinha', pz);
  const b = junta('banheiro', 'varanda'), pb = portasDe(b.n, b.id); t('varanda só com o banheiro do lado: sem porta', !pb.length, pb);
  const d = C.abrirAutomatico(v.c); t('pôr as portas de novo não repete nenhuma', d.niveis[0].aberturas.length === v.n.aberturas.length, [d.niveis[0].aberturas.length, v.n.aberturas.length]);
}
/* 7e. Para onde a porta abre: da rua para dentro, da passagem para dentro do cômodo, com a dobradiça do lado da parede mais perto */
const giram = (n) => n.aberturas.filter((o) => o.tipo === 'porta' && !['correr', 'portao', 'vao'].includes(o.modelo));
/** no mundo: ponto da dobradiça e para que lado a folha vai */
const giro = (n, o) => { const w = n.paredes.find((x) => x.id === o.parede), L = C.compDe(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], c = C.centroAbertura(w, o), s = o.inv ? 1 : -1, l = o.lado ? -1 : 1; return { dob: [c[0] + (u[0] * s * o.w) / 2, c[1] + (u[1] * s * o.w) / 2], vai: [-u[1] * l, u[0] * l] }; };
{
  const posto = (n, q) => (q === 'fora' ? -3 : { varanda: -2, garagem: -1 }[n.comodos.find((c) => c.id === q).uso] ?? C.PASSAGEM[n.comodos.find((c) => c.id === q).uso]);
  const confere = (n, onde) => giram(n).flatMap((o) => {
    const [x, y] = C.ladosDaAbertura(n, o), entra = o.lado ? y : x, sai = o.lado ? x : y, g = giro(n, o), f = C.ambientes(n).find((a) => a.c.id === entra)?.f, r = [];
    if (posto(n, entra) < posto(n, sai)) r.push([onde, 'abre para o lado errado', n.comodos.find((c) => c.id === entra)?.nome ?? 'fora']);
    if (f) { const w = n.paredes.find((k) => k.id === o.parede), L = C.compDe(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], outra = [g.dob[0] * -1 + 2 * C.centroAbertura(w, o)[0], g.dob[1] * -1 + 2 * C.centroAbertura(w, o)[1]], q = [C.centroAbertura(w, o)[0] + g.vai[0] * 0.3, C.centroAbertura(w, o)[1] + g.vai[1] * 0.3];
      const ate = (s) => { for (let k = 0.05; k < 12; k += 0.05) if (!C.dentroDe([q[0] + u[0] * k * s, q[1] + u[1] * k * s], f.poly)) return k; return 12; }, daDob = ate(o.inv ? 1 : -1), daOutra = ate(o.inv ? -1 : 1); if (daDob > daOutra + 0.11) r.push([onde, 'dobradiça longe da parede', f && n.comodos.find((c) => c.id === entra)?.nome, daDob, daOutra, outra]); }
    return r;
  });
  const ruins = MODELOS_CASA.flatMap((m) => m.faz().niveis.flatMap((n) => confere(n, `${m.nome}, ${n.nome}`))); t('modelos: toda porta abre para dentro do cômodo, encostando na parede', !ruins.length, ruins.slice(0, 6));
  let h = C.novaCasa(); for (const u of ['sala', 'cozinha', 'casal', 'banheiro', 'quarto', 'servico', 'garagem', 'varanda']) h = casa(Q.porPronto(h, 0, u).n); const r2 = confere(h.niveis[0], 'prontos'); t('cômodos prontos: a mesma regra', giram(h.niveis[0]).length >= 5 && !r2.length, r2.slice(0, 6));
  // A parede onde o cômodo encosta pode estar desenhada ao contrário: a porta continua do mesmo jeito.
  const dois = C.inserirRetangulo(C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [4, 4]), [6, 0], [9, 3]), esq = dois.paredes.find((w) => Math.abs(w.a[0] - 6) < 0.01 && Math.abs(w.b[0] - 6) < 0.01), quarto = C.ambientes(dois).find((a) => a.f.c[0] > 5).c.id, falhas = [];
  for (const lado of [false, true]) for (const inv of [false, true]) { const o = { ...C.novaAbertura(esq.id, 1.1, 'interna'), ...(lado ? { lado } : {}), ...(inv ? { inv } : {}) }, n = { ...dois, aberturas: [o] }, m = Q.moverComodo(n, quarto, [-2, 0]), v = m?.aberturas.find((x) => x.id === o.id); if (!v) { falhas.push([lado, inv, 'sumiu']); continue; } const de = giro(n, o), para = giro(m, v); if (Math.hypot(para.dob[0] - de.dob[0] + 2, para.dob[1] - de.dob[1]) > 0.02 || Math.hypot(para.vai[0] - de.vai[0], para.vai[1] - de.vai[1]) > 0.02) falhas.push([lado, inv, de, para]); }
  t('porta passa para a parede do vizinho sem trocar de lado nem de dobradiça', !falhas.length, falhas);
}
/* 7d. A abertura começa na face da parede da ponta, não no eixo; janela que ficou para dentro vira aviso */
{
  const ret = C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [6, 4], 'bloco14'), curta = C.inserirParede(C.inserirParede(C.inserirParede(ret, [2, 0], [2, 4], 'bloco14'), [3, 0], [3, 4], 'bloco14'), [2, 2], [3, 2], 'bloco14');
  const p = curta.paredes.find((w) => Math.abs(w.a[1] - 2) < 0.01 && Math.abs(w.b[1] - 2) < 0.01);
  const fora = (n, o) => { const w = n.paredes.find((x) => x.id === o.parede), u = [(w.b[0] - w.a[0]) / C.compDe(w), (w.b[1] - w.a[1]) / C.compDe(w)], pt = (s) => [w.a[0] + u[0] * s, w.a[1] + u[1] * s]; return n.paredes.some((q) => q.id !== w.id && q.tipo !== 'aberto' && Math.abs(u[0] * (q.b[1] - q.a[1]) - u[1] * (q.b[0] - q.a[0])) > 0.01 && [o.pos - o.w / 2, o.pos + o.w / 2].some((s) => C.noTrecho(pt(s), q.a, q.b).d < C.espDe(q) / 2 - 0.006)); };
  { const o = C.novaAbertura(p.id, 0.5, 'externa'), n = C.fechar({ ...curta, aberturas: [o] }, curta), f = n.aberturas[0]; t('parede de 1 m entre duas de 15 cm: a porta de 90 encolhe até as faces', Math.abs(C.compDe(p) - 1) < 0.01 && f && f.w <= 0.86 && f.w > 0.7 && !fora(n, f), f); }
  // Parede que termina no meio de outra: a porta encostada na ponta não entra na parede que cruza.
  const te = C.inserirParede(ret, [3, 0], [3, 4], 'bloco14'), m = te.paredes.find((w) => Math.abs(w.a[0] - 3) < 0.01 && Math.abs(w.b[0] - 3) < 0.01), ruins = [];
  for (const pos of [0, 0.3, 0.45, 2, 3.6, 4]) for (const modelo of ['interna', 'correr2']) { const o = { ...C.novaAbertura(m.id, pos, modelo) }, n = C.fechar({ ...te, aberturas: [o] }, te), livre = C.posicaoLivre(te, m.id, pos, o.w); if (!n.aberturas[0] || fora(n, n.aberturas[0])) ruins.push(['fechar', pos, modelo, n.aberturas[0]]); if (livre == null || fora(te, { ...o, pos: livre })) ruins.push(['posicaoLivre', pos, modelo, livre]); }
  t('porta e janela não entram na parede que cruza a ponta', !ruins.length, ruins.slice(0, 4));
  // Ponta solta continua como era: 5 cm de sobra.
  const solta = C.inserirParede(C.novaCasa().niveis[0], [0, 0], [3, 0], 'bloco14'), so = solta.paredes[0]; t('ponta solta: 5 cm de sobra', C.posicaoLivre(solta, so.id, 0, 0.8) === 0.45, C.posicaoLivre(solta, so.id, 0, 0.8));
}
{
  const s = Q.porPronto(C.novaCasa(), 0, 'sala'), casa = { ...C.novaCasa(), niveis: [s.n] }, j = s.n.aberturas.find((o) => o.tipo === 'janela'), c = C.centroAbertura(s.n.paredes.find((w) => w.id === j.parede), j), meioS = C.ambientes(s.n)[0].f.c, d = [Math.sign(Math.round((c[0] - meioS[0]) * 10)), Math.sign(Math.round((c[1] - meioS[1]) * 10))];
  const por = (uso) => { const x = Q.PRONTOS[uso], m = [c[0] + d[0] * ((d[0] ? x.w : 0) / 2 + 0.1), c[1] + d[1] * ((d[1] ? x.d : 0) / 2 + 0.1)], r = Q.porPronto(casa, 0, uso, { p: m, raio: 0.3 }); return r && avisosDaCasa({ ...casa, niveis: [r.n] }).find((a) => a.id === 'janela-interna'); };
  const a = por('quarto'); t('quarto na frente da janela da sala: aviso com a janela', a && a.peca === j.id && a.t === '1 janela dá para dentro de outro cômodo.', a); t('varanda na frente da janela: sem aviso', por('varanda') === undefined, por('varanda'));
}
/* 8. Copiar e apagar a cópia devolve a casa: não sobra porta para a rua */
{
  let h = C.novaCasa(); for (const x of ['sala', 'banheiro']) h = C.acompanhar(h, { ...h, niveis: [Q.porPronto(h, 0, x).n] });
  const n = h.niveis[0], b = id(n, 'Banheiro'), v = (m) => orcar(C.acompanhar(h, { ...h, niveis: [m] })).total, portas = (m) => m.aberturas.filter((o) => o.tipo === 'porta').length;
  const c = Q.copiarComodo(n, b), a = Q.apagarComodo(c.n, c.id); t('apagar a cópia leva a porta dela', portas(a) === portas(n) && v(a) <= v(n) + 1, [portas(n), portas(c.n), portas(a), v(n), v(a)]);
  const l = Q.moverComodo(c.n, c.id, [12, 0]); t('levar a cópia leva a porta dela', l && portas(l) === portas(c.n) && l.aberturas.filter((o) => o.tipo === 'porta' && C.ladosDaAbertura(l, o).includes(b)).length === 1, l && l.aberturas.map((o) => [o.tipo, C.ladosDaAbertura(l, o)]));
  // Quem só tem uma porta não fica preso: ela passa a dar para a rua.
  const so = { ...base, aberturas: [{ id: 'u', parede: parede(base, [4, 0], [4, 3]).id, tipo: 'porta', modelo: 'madeira', pos: 1.5, w: 0.8, h: 2.1, peitoril: 0 }] }, s = Q.apagarComodo(so, id(so, 'Sala')); t('apagar a sala não tranca o quarto', s.aberturas.length === 1 && C.ambientes(s).length === 1, s.aberturas);
}
/* 9. Setas do teclado: um passo de cada vez, e o cômodo passa por cima da parede sem sumir */
{
  const p = Q.empurrarComodo(base, q, [0.05, 0]), f = p && amb(p, 'Quarto').f; t('seta: o quarto sai 5 cm ou pula o trecho que cruzaria a parede', p && f && meio(f)[0] > meio(amb(base, 'Quarto').f)[0] + 0.04 && C.ambientes(p).length === 2, f && meio(f));
  let n = base, passos = 0; for (let k = 0; k < 40 && n; k++) { const m = Q.empurrarComodo(n, q, [0.05, 0]); if (!m) break; n = m; passos++; } t('40 setas seguidas: o quarto se afasta inteiro', passos === 40 && C.ambientes(n).length === 2 && perto(amb(n, 'Quarto').f.area, amb(base, 'Quarto').f.area, 0.02), [passos, amb(n, 'Quarto')?.f.area]);
}
/* 10. Paredes mais juntas do que a espessura delas cruzam o contorno do cômodo: o piso do 3D não pode cobrir o vizinho */
{
  const area = (r) => C.areaDe(r.poly) - r.furos.reduce((v, b) => v + C.areaDe(b), 0), soma = (rs) => rs.reduce((v, r) => v + area(r), 0), dentro = (rs, p) => rs.some((r) => C.dentroDe(p, r.poly) && !r.furos.some((b) => C.dentroDe(p, b)));
  const n = C.inserirRetangulo(C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [5.2, 4], 'bloco9'), [2.9, 0.1], [5.2, 2.8], 'bloco9'), as = C.ambientes(n), g = as.find((x) => C.dentroDe([1, 3], x.f.poly)).f, v = C.voltas?.(g.poly) ?? [];
  t('contorno cruzado: o piso fica só no que é dele', v.length === 1 && perto(area(v[0]), g.area, 0.12) && dentro(v, [1, 1]) && dentro(v, [4, 3.4]) && !dentro(v, [4, 1.5]), v);
  t('contorno que não se cruza volta igual', as.filter((x) => x.f !== g).every((x) => { const r = C.voltas?.(x.f.poly) ?? []; return r.length === 1 && perto(area(r[0]), x.f.area, 1e-6); }));
  const oito = C.voltas?.([[0, 0], [4, 0], [4, 3], [6, 3], [6, 5], [3, 5], [3, 2.95], [4, 2.95], [4, 3], [0, 3]]) ?? []; t('sala que encosta em si mesma num ponto não perde piso', perto(soma(oito), 12 + 6, 0.3) && dentro(oito, [1, 1]) && dentro(oito, [5, 4]), oito);
  const preso = C.voltas([[0, 0], [4, 0], [4, 2], [3, 2], [3, 1], [2, 1], [2, 2], [3, 2], [4, 2], [4, 4], [0, 4]]); t('cômodo preso a outro por uma linha vira buraco no piso dele', perto(soma(preso), 15, 1e-6) && !dentro(preso, [2.5, 1.5]) && dentro(preso, [3.5, 1]) && dentro(preso, [1, 3]), preso);
}
/* Quarto com um banheiro no canto: quem abraça é o quarto. Levar, girar ou apagar o quarto não aumenta o banheiro. */
{
  let n = C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [4, 5]); n = { ...n, comodos: n.comodos.map((c) => ({ ...c, nome: 'Quarto', uso: 'quarto' })) };
  n = C.inserirRetangulo(n, [0, 0], [1.5, 2.5]); n = { ...n, comodos: n.comodos.map((c) => (c.nome === 'Quarto' ? c : { ...c, nome: 'Banheiro', uso: 'banheiro' })) };
  const area = (m, nome) => amb(m, nome)?.f.area ?? 0, B = area(n, 'Banheiro'), A = area(n, 'Quarto'), leva = Q.moverComodo(n, id(n, 'Quarto'), [6, 0]), gira = Q.girarComodo(n, id(n, 'Quarto')), tira = Q.apagarComodo(n, id(n, 'Quarto'));
  t('banheiro no canto: levar o quarto deixa o banheiro como era', perto(area(leva, 'Banheiro'), B, 0.05) && perto(area(leva, 'Quarto'), A, 0.05), [B, area(leva, 'Banheiro'), A, area(leva, 'Quarto')]);
  t('banheiro no canto: apagar o quarto deixa só o banheiro, do tamanho dele', nomes(tira) === 'Banheiro' && perto(area(tira, 'Banheiro'), B, 0.05), C.ambientes(tira).map((a) => [a.c.nome, a.f.area]));
  if (gira) t('banheiro no canto: girar o quarto não aumenta o banheiro', perto(area(gira, 'Banheiro'), B, 0.05), area(gira, 'Banheiro'));
  const sem = Q.apagarComodo(n, id(n, 'Banheiro')); t('banheiro no canto: apagar o banheiro devolve o canto ao quarto', nomes(sem) === 'Quarto' && perto(area(sem, 'Quarto'), 3.85 * 4.85, 0.05), area(sem, 'Quarto'));
  // Corredor em L em volta do quarto: tirar o corredor não faz o quarto crescer por cima dele.
  let L = C.inserirRetangulo(C.novaCasa().niveis[0], [0, 0], [5, 5]); L = C.inserirRetangulo(L, [0, 0], [4, 4]); L = { ...L, comodos: L.comodos.map((c) => (C.ambientes(L).find((a) => a.c.id === c.id).f.area > 10 ? { ...c, nome: 'Quarto', uso: 'quarto' } : { ...c, nome: 'Corredor', uso: 'circulacao' })) };
  const q0 = area(L, 'Quarto'), semL = Q.apagarComodo(L, id(L, 'Corredor')); t('corredor em L: apagar o corredor não aumenta o quarto', nomes(semL) === 'Quarto' && perto(area(semL, 'Quarto'), q0, 0.05), [q0, C.ambientes(semL).map((a) => [a.c.nome, a.f.area])]);
}
/* Copiar e apagar a cópia devolve a casa de antes, com a porta da rua no lugar. */
{
  for (const nome of ['Área de serviço', 'Sala', 'Cozinha', 'Garagem']) {
    let n = C.nivelDeComodos([{ nome: 'Quarto', x: 0, y: 0, w: 3, d: 4 }, { nome, x: 3, y: 0, w: 3, d: 6 }]); n = C.abrirAutomatico(casa(n)).niveis[0]; const conta = (m) => m.aberturas.map((o) => o.modelo).sort().join(), eu = id(n, nome), c = Q.copiarComodo(n, eu), v = Q.apagarComodo(c.n, c.id);
    t(`copiar ${nome} e apagar a cópia devolve as aberturas`, conta(v) === conta(n) && perto(total(v), total(n), 1), [conta(n), conta(v), Math.round(total(n)), Math.round(total(v))]);
  }
  let c = casa(C.novaCasa().niveis[0]); for (const p of ['varanda', 'servico', 'casal']) c = C.acompanhar(c, casa(Q.porPronto(c, 0, p).n));
  const n = c.niveis[0], conta = (m) => m.aberturas.map((o) => o.modelo).sort().join(), k = Q.copiarComodo(n, id(n, 'Área de serviço')), v = Q.apagarComodo(k.n, k.id); t('cômodos prontos: copiar a área de serviço e apagar a cópia deixa a porta da rua', conta(v) === conta(n), [conta(n), conta(v)]);
}
/* A medida digitada é a de dentro, igual à do cômodo pronto e à do painel, encoste ele no que encostar. */
{
  const vazio = C.novaCasa().niveis[0], livre = (n, p) => { const a = C.ambientes(n).find((x) => C.dentroDe(p, x.f.poly)); return a && { ...C.medidaLivre(a.f), area: a.f.area }; };
  for (const [tipo, a, s] of [['bloco14', [0, 0], [1, 1]], ['bloco9', [2, 3], [-1, 1]], ['drywall', [1, 1], [1, -1]], ['aberto', [0, 0], [1, 1]]]) { const b = Q.cantoPara(vazio, a, s, 4, 3, tipo), n = C.inserirRetangulo(vazio, a, b, tipo), m = livre(n, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); t(`4×3 com ${tipo} dá 4×3 por dentro`, m && perto(m.w, 4, 0.003) && perto(m.d, 3, 0.003) && perto(m.area, 12, 0.03), m); const v = Q.medidaAoDesenhar(vazio, a, b, tipo); t(`e o balão diz o mesmo com ${tipo}`, v && perto(v.w, 4, 0.003) && perto(v.area, 12, 0.03), v); }
  const casa1 = C.inserirRetangulo(vazio, [0, 0], [5, 4], 'bloco14'), ao = Q.cantoPara(casa1, [5, 0], [1, 1], 3, 3, 'bloco9'), n = C.inserirRetangulo(casa1, [5, 0], ao, 'bloco9'), m = livre(n, [6, 1]); t('encostado numa parede de outra espessura, também', m && perto(m.w, 3, 0.003) && perto(m.d, 3, 0.003), m);
  const dentro = Q.cantoPara(casa1, [0, 0], [1, 1], 2, 1.5, 'drywall'), n2 = C.inserirRetangulo(casa1, [0, 0], dentro, 'drywall'), m2 = livre(n2, [1, 1]); t('dentro de outro cômodo, também', m2 && perto(m2.w, 2, 0.003) && perto(m2.d, 1.5, 0.003), m2); t('cômodo que não fecha não tem medida', Q.medidaAoDesenhar(vazio, [0, 0], [0.1, 3], 'bloco14') === null && Q.medidaAoDesenhar(vazio, [0, 0], [4, 3], 'muro') === null);
}
/* Apagar a parede entre dois cômodos: um deles some da conta, e o trama diz qual e como só integrar. */
{
  let n = C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Cozinha', x: 5, y: 0, w: 3, d: 4 }]); const w = parede(n, [5, 0], [5, 4]), m = C.apagarPeca(n, w.id), quem = nomes(m), diz = Q.avisoDeJuncao(n, m), some = quem === 'Sala' ? 'Cozinha' : 'Sala';
  t('apagar a parede do meio avisa quem virou parte de quem', diz?.startsWith(`${some} virou parte de ${quem}.`) && /Limite aberto/.test(diz), diz); t('mudança que não mexe em parede não avisa', Q.avisoDeJuncao(n, n) === null && Q.avisoDeJuncao(n, { ...n, moveis: [{ id: 'x', tipo: 'cama', p: [2, 2], w: 1.6, d: 2, rot: 0 }] }) === null);
  const semFora = C.apagarPeca(n, parede(n, [0, 0], [0, 4]).id), d0 = Q.avisoDeJuncao(n, semFora); t('sem a parede de fora, o recado diz qual cômodo abriu e saiu da conta', !nomes(semFora).includes('Sala') && /^Sala perdeu uma parede e saiu da conta\. Desfazer traz de volta\.$/.test(d0), [nomes(semFora), d0]);
  // A divisa de baixo para 15 cm antes do canto: trocada a parede por muro, sobra uma fresta e os três cômodos abrem.
  const fr = C.casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5.15, d: 4 }, { nome: 'Cozinha', x: 0, y: 4, w: 3, d: 3 }, { nome: 'Banheiro', x: 3, y: 4, w: 1.85, d: 3 }]).niveis[0], fm = fr.paredes.filter((p) => Math.abs(p.a[1] - 4) < 0.01 && Math.abs(p.b[1] - 4) < 0.01).reduce((k, p) => C.mudarPeca(k, p.id, { tipo: 'muro' }), fr), d5 = Q.avisoDeJuncao(fr, fm);
  t('parede trocada por muro com fresta no canto: o recado diz os três que abriram', nomes(fr) === 'Banheiro,Cozinha,Sala' && nomes(fm) === '' && /perderam uma parede e saíram da conta/.test(d5) && ['Sala', 'Cozinha', 'Banheiro'].every((k) => d5.includes(k)), [nomes(fr), nomes(fm), d5]);
  // Uma parede que divide a sala de dois cômodos: o recado diz os dois e ensina a abrir só um trecho.
  const tres = C.casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Cozinha', x: 0, y: 4, w: 3, d: 3 }, { nome: 'Banheiro', x: 3, y: 4, w: 2, d: 3 }]).niveis[0], meio = tres.paredes.filter((p) => Math.abs(p.a[1] - 4) < 0.01 && Math.abs(p.b[1] - 4) < 0.01), sem = meio.reduce((k, p) => C.apagarPeca(k, p.id), tres), d2 = Q.avisoDeJuncao(tres, sem);
  t('parede que servia dois cômodos: o recado cita os dois', /Cozinha/.test(d2) && /Banheiro/.test(d2) && /viraram parte de Sala/.test(d2) && /trecho/.test(d2), d2); const muro = meio.reduce((k, p) => C.mudarPeca(k, p.id, { tipo: 'muro' }), tres); t('trocada por muro, o recado é o mesmo', Q.avisoDeJuncao(tres, muro) === d2, Q.avisoDeJuncao(tres, muro));
  const topo = tres.paredes.find((p) => p.a[1] < 0.01 && p.b[1] < 0.01), curta = C.medirParede(tres, topo.id, 2), d3 = Q.avisoDeJuncao(tres, curta), foram = tres.comodos.filter((k) => !C.ambientes(curta).some((a) => a.c.id === k.id)).map((k) => k.nome); t('parede encurtada que engole um cômodo: o recado diz quem saiu', foram.length > 0 && foram.every((k) => d3?.includes(k)), [foram, d3]);
  t('tirar o cômodo de propósito não gera recado', Q.avisoDeJuncao(tres, Q.apagarComodo(tres, tres.comodos.find((k) => k.nome === 'Banheiro').id), tres.comodos.find((k) => k.nome === 'Banheiro').id) === null);
  // Limite aberto desenhado por cima da parede abre só aquele trecho.
  const porta = tres.aberturas.length, tr = C.abrirTrecho(tres, [0, 4], [3, 4]), larg = (k, tipo) => k.paredes.filter((p) => Math.abs(p.a[1] - 4) < 0.01 && Math.abs(p.b[1] - 4) < 0.01 && (tipo === 'aberto') === (p.tipo === 'aberto')).reduce((s, p) => s + C.compDe(p), 0);
  t('abrir um trecho: a cozinha se integra, o banheiro continua fechado', C.ambientes(tr).length === 3 && perto(larg(tr, 'aberto'), 3, 0.02) && perto(larg(tr, 'bloco14'), 2, 0.02), [porta, larg(tr, 'aberto'), larg(tr, 'bloco14')]); t('abrir um trecho custa menos', total(tr) < total(tres) - 500, [total(tres), total(tr)]);
  const lisa = C.casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 6, d: 4 }, { nome: 'Cozinha', x: 0, y: 4, w: 6, d: 3 }]).niveis[0], w6 = parede(lisa, [0, 4], [6, 4]), pos = (x) => Math.abs(x - w6.a[0]), com = { ...lisa, aberturas: [{ ...C.novaAbertura(w6.id, pos(0.8), 'interna'), id: 'p1' }, { ...C.novaAbertura(w6.id, pos(3), 'interna'), id: 'p2' }, { ...C.novaAbertura(w6.id, pos(5.2), 'interna'), id: 'p3' }] }, ab3 = C.abrirTrecho(com, [2, 4], [4, 4]);
  t('no meio de uma parede com três portas: sai só a do trecho, as outras ficam no lugar', ab3.aberturas.map((o) => o.id).sort().join() === 'p1,p3' && ab3.aberturas.every((o) => perto(C.centroAbertura(ab3.paredes.find((p) => p.id === o.parede), o)[0], o.id === 'p1' ? 0.8 : 5.2, 0.02)) && perto(larg(ab3, 'aberto'), 2, 0.02), ab3.aberturas); t('fora de parede, não muda nada', C.abrirTrecho(tres, [0.5, 1], [2, 1]) === tres);
  // Trecho no começo, no meio ou no fim da parede, nas cinco casas prontas: a porta e a janela que sobram ficam no lugar, do mesmo tamanho.
  { let casos = 0; const andou = []; for (const m of MODELOS_CASA) for (const nv of m.faz().niveis) for (const w of nv.paredes) { const L = C.compDe(w); if (w.tipo === 'aberto' || w.tipo === 'muro' || L < 1.6) continue; const pt = (k) => [w.a[0] + ((w.b[0] - w.a[0]) * k) / L, w.a[1] + ((w.b[1] - w.a[1]) * k) / L]; for (const [de, ate] of [[0, 0.6], [0.6, 0], [L / 2 - 0.3, L / 2 + 0.3], [L - 0.6, L]]) { const r = C.abrirTrecho(nv, pt(de), pt(ate)); for (const o of nv.aberturas) { if (o.parede !== w.id || (o.pos + o.w / 2 > Math.min(de, ate) - 0.1 && o.pos - o.w / 2 < Math.max(de, ate) + 0.1)) continue; const k = r.aberturas.find((x) => x.id === o.id), p = k && r.paredes.find((x) => x.id === k.parede); casos++; if (!p || k.w !== o.w || C.dist(C.centroAbertura(w, o), C.centroAbertura(p, k)) > 0.02) andou.push([m.id, de, o.modelo, k && C.centroAbertura(p, k)]); } } } t('trecho em qualquer ponto da parede: as aberturas que sobram não andam', casos > 100 && !andou.length, [casos, andou.length, andou.slice(0, 3)]); }
  const ab = C.mudarPeca(n, w.id, { tipo: 'aberto' }); t('trocar por limite aberto mantém os dois', C.ambientes(ab).length === 2 && Q.avisoDeJuncao(n, ab) === null);
}
/* Dois cômodos que viraram um (parede do meio apagada): o que sobrou é levado, girado ou empurrado, e continua sendo ele. */
for (const [A, B] of [['Quarto', 'Banheiro'], ['Banheiro', 'Quarto'], ['Sala', 'Cozinha']]) {
  let n = C.nivelDeComodos([{ nome: A, x: 0, y: 0, w: 4, d: 3 }, { nome: B, x: 4, y: 0, w: 2, d: 3 }]); n = C.apagarPeca(n, parede(n, [4, 0], [4, 3]).id);
  const antes = C.ambientes(n)[0].c, T0 = total(n), diz = (m) => m && C.ambientes(m).map((a) => [a.c.nome, a.c.uso, a.c.piso, a.c.parede].join()).join(' | ');
  let anda = n; for (let i = 0; i < 20; i++) anda = Q.empurrarComodo(anda, antes.id, [0.05, 0]) ?? anda;
  for (const [como, m] of [['levar', Q.moverComodo(n, antes.id, [3, 0])], ['uma seta', Q.empurrarComodo(n, antes.id, [0.05, 0])], ['vinte setas', anda], ['Shift e seta', Q.empurrarComodo(n, antes.id, [0.5, 0])], ['girar', Q.girarComodo(n, antes.id)]]) t(`${A} que engoliu ${B}: ${como} não troca o nome, o uso nem o preço`, m && diz(m) === diz(n) && C.ambientes(m)[0].c.id === antes.id && perto(total(m), T0, 1), [diz(n), diz(m), T0, m && total(m)]);
}
/* Encostar no muro da divisa: o muro fica, e o cômodo ganha a parede dele. */
{
  const muro = C.inserirParede(C.novaCasa().niveis[0], [0, 0], [0, 12], 'muro'), solto = C.inserirRetangulo(muro, [2, 2], [6, 6]), c = C.ambientes(solto)[0].c, no = (n) => ({ ...C.novaCasa(), niveis: [n] });
  const m = Q.moverComodo(solto, c.id, [-2, 0]), am = m && C.ambientes(m);
  t('cômodo levado até o muro continua inteiro, na planta e na conta', am?.length === 1 && am[0].c.id === c.id && perto(am[0].f.area, C.ambientes(solto)[0].f.area, 0.05) && perto(total(m), total(C.inserirRetangulo(muro, [0, 2], [4, 6])), 1), [am?.map((a) => [a.c.nome, a.f.area]), m && total(m), total(C.inserirRetangulo(muro, [0, 2], [4, 6]))]);
  t('o muro só dá lugar à parede do cômodo, como no desenho', m && perto(m.paredes.filter((w) => w.tipo === 'muro').reduce((s, w) => s + C.compDe(w), 0), 8), m?.paredes.map((w) => [w.tipo, w.a, w.b]));
  const r = Q.porPronto(no(muro), 0, 'quarto', { p: [1.6, 4], raio: 0.24 }); t('cômodo pronto solto junto do muro nasce inteiro', r && C.ambientes(r.n).some((a) => a.c.id === r.id && a.f.area > 5), r && C.ambientes(r.n).map((a) => [a.c.nome, a.f.area]));
  const volta = Q.moverComodo(m, c.id, [2, 0]); t('e sai de lá inteiro, sem levar o muro', volta && C.ambientes(volta).length === 1 && perto(C.ambientes(volta)[0].f.area, C.ambientes(solto)[0].f.area) && volta.paredes.filter((w) => w.tipo === 'muro').every((w) => w.a[0] === 0 && w.b[0] === 0), volta && [total(volta), volta.paredes.map((w) => [w.tipo, w.a, w.b])]);
}
/* Levar meio metro: porta e janela continuam enquanto couberem na parede em que o cômodo encostou. */
{
  const some = [];
  for (const m of MODELOS_CASA) { const c = C.normCasa(JSON.parse(JSON.stringify(m.faz()))), n = c.niveis[0]; for (const { c: q } of C.ambientes(n)) for (const dx of [-1, -0.5, 0.5, 1]) for (const dy of [-1, -0.5, 0, 0.5, 1]) { const x = Q.moverComodo(n, q.id, [dx, dy]); if (!x) continue; const fica = new Set(x.aberturas.map((o) => o.id)), foi = n.aberturas.filter((o) => !fica.has(o.id)); if (foi.length) some.push([m.id, q.nome, dx, dy, foi.map((o) => o.modelo).join('+')].join(' ')); } }
  t('levar um cômodo até 1 m não some com porta nem janela', !some.length, [some.length, some.slice(0, 8)]);
}
/* As setas, em todos os modelos: seis passos para cada lado, e ninguém some nem muda de tamanho. Depois, levado para longe, sai inteiro. */
{
  const some = [], area = [], longe = []; let passos = 0;
  for (const m of MODELOS_CASA) for (const [ni, n0] of C.normCasa(JSON.parse(JSON.stringify(m.faz()))).niveis.entries()) for (const { c: q, f } of C.ambientes(n0)) for (const d of [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) {
    let n = n0; const quem = [m.id, ni, q.nome, d].join(' '), eram = C.ambientes(n0).map((a) => a.c.id);
    for (let k = 1; k <= 6; k++) { const x = Q.empurrarComodo(n, q.id, d); if (!x) break; n = x; passos++; const as = C.ambientes(n), eu = as.find((a) => a.c.id === q.id); if (!eu || eram.some((i) => !as.some((a) => a.c.id === i))) { some.push(quem + ' no passo ' + k); break; } if (!perto(eu.f.area, f.area, 0.06)) { area.push(quem + ` ${f.area.toFixed(2)} → ${eu.f.area.toFixed(2)}`); break; } }
    const y = Q.moverComodo(n, q.id, [40, 0]), b = y && C.ambientes(y).find((a) => a.c.id === q.id); if (!y || !b || !perto(b.f.area, f.area, 0.06)) longe.push(quem);
  }
  t(`${passos} passos de seta: nenhum cômodo some`, passos > 300 && !some.length, [passos, some.length, some.slice(0, 6)]); t('nem muda de tamanho', !area.length, area.slice(0, 6)); t('depois das setas, ele ainda sai inteiro para longe', !longe.length, [longe.length, longe.slice(0, 6)]);
}
/* Cômodo pronto posto com um clique: respeita o terreno marcado e não cai em cima da piscina */
{
  const fora = [], molha = [], passaDe = (c, n) => C.foraDoLote({ ...c, niveis: [n, ...c.niveis.slice(1)] }); let postos = 0;
  for (const m of MODELOS_CASA) for (const lista of [['garagem', 'varanda', 'garagem'], ['varanda', 'quarto', 'garagem'], ['sala', 'banheiro', 'varanda']]) {
    let c = m.faz();
    for (const p of lista) {
      const antes = passaDe(c, c.niveis[0]), r = Q.porPronto(c, 0, p); if (!r) continue; postos++;
      const a = C.ambientes(r.n).find((k) => k.c.id === r.id), quintal = c.niveis[0].moveis.filter((k) => ['piscina', 'carro', 'mesa'].includes(k.tipo) && !C.ambientes(c.niveis[0]).some((z) => C.dentroDe(k.p, z.f.poly)));
      if (['garagem', 'varanda'].includes(p) && antes < 0.1 && passaDe(c, r.n) > 0.1) fora.push([m.id, lista.join('+'), p, +passaDe(c, r.n).toFixed(2)]);
      if (quintal.some((k) => C.seCruzam(C.caixaGirada(k.p, k.w, k.d, k.rot), [[a.f.x0, a.f.y0], [a.f.x1, a.f.y0], [a.f.x1, a.f.y1], [a.f.x0, a.f.y1]]))) molha.push([m.id, lista.join('+'), p]);
      c = { ...c, niveis: [r.n, ...c.niveis.slice(1)] };
    }
  }
  t(`${postos} cômodos prontos: garagem e varanda ficam dentro do terreno`, postos > 40 && !fora.length, fora); t('nenhum cai em cima da piscina ou da mesa do quintal', !molha.length, molha);
}
/* O uso escolhido na lista dá o nome, enquanto o nome for o que o app pôs */
{
  const c = (nome, uso = C.usoDe(nome)) => ({ ...C.novoComodo(nome, [1, 1]), uso }), v = (k, uso, ...outros) => Q.trocarUso(k, uso, outros).nome;
  t('Cômodo 3 vira Quarto', v(c('Cômodo 3'), 'quarto', 'Sala', 'Cozinha') === 'Quarto'); t('Cômodo sem número também', v(c('Cômodo'), 'banheiro') === 'Banheiro');
  t('já há um Quarto: o nome sai numerado', v(c('Cômodo 3'), 'quarto', 'Quarto', 'Quarto 2') === 'Quarto 3', v(c('Cômodo 3'), 'quarto', 'Quarto', 'Quarto 2'));
  t('Banheiro escolhido por engano e trocado para Quarto muda de novo', v(c('Banheiro 2'), 'quarto', 'Banheiro') === 'Quarto');
  t('nome que a pessoa escreveu fica', v(c('Ateliê da Ana'), 'escritorio') === 'Ateliê da Ana' && v(c('Quarto da Bia'), 'escritorio') === 'Quarto da Bia'); t('uso "outro" não muda o nome', v(c('Sala'), 'outro') === 'Sala');
  const k = Q.trocarUso(c('Cômodo 3'), 'banheiro', []); t('o acabamento acompanha o uso', k.uso === 'banheiro' && k.parede === 'azulejo' && k.piso === C.USOS.banheiro.piso);
}
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-comodo: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
