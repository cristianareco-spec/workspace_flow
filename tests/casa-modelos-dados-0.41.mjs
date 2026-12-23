// Casas prontas, mobília e casa descrita (IA) (0.41). Uso: node tests/casa-modelos-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts');
const { casaDaPlanta, MODELOS_CASA, casaDeSpec, completar, specDaCasa, modeloDe, trocarPlanta } = await import('../src/data/casaModelos.ts');
const { orcar, avisosDaCasa, CUB, SINAPI } = await import('../src/data/casaCusto.ts');
// Régua: o SINAPI (média do país, todos os padrões) é o piso do padrão médio; o CUB médio, o piso do alto. O teto é o maior CUB.
const PISO = { economico: SINAPI.m2.brasil * 0.85, medio: SINAPI.m2.brasil, alto: CUB.medio[0] };
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const cx = (ps) => ({ x0: Math.min(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), x1: Math.max(...ps.map((p) => p[0])), y1: Math.max(...ps.map((p) => p[1])) });

/* Trocar de modelo: o nome que ninguém digitou acompanha a casa nova; o digitado fica */
for (const a of MODELOS_CASA) for (const b of MODELOS_CASA) { const x = trocarPlanta(a.faz(), b.faz()).title, y = trocarPlanta({ ...a.faz(), title: 'Casa da praia' }, b.faz()).title; t(`${a.nome} → ${b.nome}: o nome acompanha`, x === b.faz().title, x); t(`${a.nome} → ${b.nome}: o nome digitado fica`, y === 'Casa da praia', y); }
t('do modelo para o papel em branco', trocarPlanta(MODELOS_CASA[4].faz(), C.novaCasa()).title === C.novaCasa().title);
for (const m of MODELOS_CASA) {
  const c = m.faz(), o = orcar(c), a = C.areasDaCasa(c);
  console.log(m.nome.padEnd(30), a.construida.toFixed(0).padStart(4) + ' m²', ('R$ ' + Math.round(o.total).toLocaleString('pt-BR')).padStart(12), 'R$/m² ' + Math.round(o.m2) + ' eq ' + Math.round(o.m2eq), c.niveis.map((n) => `${n.paredes.length}p ${n.aberturas.length}a ${n.pilares.length}i ${n.moveis.length}m`).join(' | '));
  t(m.nome + ': sem avisos', avisosDaCasa(c).length === 0, avisosDaCasa(c));
  t(m.nome + ': normalizar não muda nada', JSON.stringify(C.normCasa(JSON.parse(JSON.stringify(c)))) === JSON.stringify(c));
  t(m.nome + ': preço por m² plausível', o.m2eq > PISO[c.padrao] && o.m2eq < CUB[c.padrao][1], o.m2eq);
  for (const [ni, n] of c.niveis.entries()) {
    const amb = C.ambientes(n);
    t(`${m.nome} ${n.nome}: todo cômodo tem área`, amb.length === n.comodos.length, [amb.length, n.comodos.length]);
    // móveis dentro de um cômodo, sem bater entre si nem tapar portas
    const ms = n.moveis.filter((q) => !['piscina', 'arvore'].includes(q.tipo)), cs = ms.map((q) => cx(C.caixaGirada(q.p, q.w, q.d, q.rot)));
    t(`${m.nome} ${n.nome}: móveis dentro dos cômodos`, ms.every((q) => amb.some((z) => C.dentroDe(q.p, z.f.poly))));
    t(`${m.nome} ${n.nome}: móveis não se atravessam`, cs.every((p, i) => cs.every((q, k) => k <= i || p.x0 >= q.x1 - 0.03 || p.x1 <= q.x0 + 0.03 || p.y0 >= q.y1 - 0.03 || p.y1 <= q.y0 + 0.03)));
    t(`${m.nome} ${n.nome}: quarto tem cama e banheiro tem vaso`, amb.every((z) => (z.c.uso === 'quarto' ? ms.some((q) => ['cama', 'solteiro'].includes(q.tipo) && C.dentroDe(q.p, z.f.poly)) : z.c.uso === 'banheiro' ? ms.some((q) => q.tipo === 'vaso' && C.dentroDe(q.p, z.f.poly)) : true)), amb.filter((z) => z.c.uso === 'quarto').map((z) => z.c.nome));
    // escada cabe no cômodo e chega num cômodo de cima
    for (const e of n.escadas) { const q = C.caixaDaEscada(e, C.alturaDaEscada(c, ni)); t(`${m.nome}: escada cabe`, q.every(([x, y]) => amb.some((z) => C.dentroDe([x + (e.p[0] - x) * 0.02, y + (e.p[1] - y) * 0.02], z.f.poly))), q); t(`${m.nome}: escada chega em cima sem furar parede`, C.ambientes(c.niveis[ni + 1]).some((z) => q.every(([x, y]) => C.dentroDe([x + (e.p[0] - x) * 0.02, y + (e.p[1] - y) * 0.02], z.f.poly)))); }
  }
}
/* O carro nasce na vaga: de frente para a rua, sem pilar, parede nem folha de portão no caminho */
{
  const { mobiliar } = await import('../src/data/casaModelos.ts');
  // Do lado do carro que dá para a rua, a faixa da largura dele sai pela frente aberta ou pelo portão sem bater em nada.
  const presa = (n, m) => {
    const g = (m.rot * Math.PI) / 180, v = [-Math.sin(g), Math.cos(g)], u = [v[1], -v[0]], f = C.ambientes(n).find((a) => C.dentroDe(m.p, a.f.poly)), em = (a, b) => [m.p[0] + u[0] * a + v[0] * b, m.p[1] + u[1] * a + v[1] * b];
    if (!f) return 'fora do cômodo';
    let k = m.d / 2; while (k < 12 && C.dentroDe(em(0, k), f.f.poly)) k += 0.02;
    const faixa = [-1, -0.5, 0, 0.5, 1].map((q) => em((q * m.w) / 2, k)), w = n.paredes.find((p) => C.noTrecho(faixa[2], p.a, p.b).d < 0.12);
    if (!w) return 'não chega na rua';
    if (n.pilares.some((p) => { const d = [p.p[0] - m.p[0], p.p[1] - m.p[1]], a = d[0] * u[0] + d[1] * u[1], b = d[0] * v[0] + d[1] * v[1]; return b > 0 && b < k + 0.3 && Math.abs(a) < m.w / 2 + 0.12; })) return 'pilar na frente';
    const L = C.compDe(w), r = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], o = n.aberturas.find((x) => x.parede === w.id && x.modelo === 'portao'), pos = faixa.map((q) => (q[0] - w.a[0]) * r[0] + (q[1] - w.a[1]) * r[1]);
    return w.tipo === 'aberto' ? (pos.every((x) => x > 0 && x < L) ? '' : 'passa da ponta') : o && pos.every((x) => Math.abs(x - o.pos) < o.w / 2) ? '' : 'parede na frente';
  };
  for (const m of MODELOS_CASA) for (const n of m.faz().niveis) for (const q of n.moveis.filter((x) => x.tipo === 'carro')) t(`${m.nome}: o carro sai da garagem`, !presa(n, q), presa(n, q));
  const ruins = [], semCarro = [];
  for (const giro of [0, 1]) for (const espelho of [0, 1]) for (const aberta of [true, false]) for (let L = 2.8; L <= 12; L += 0.4) for (const F of [5.2, 6]) {
    // Garagem no fim da casa, na frente ou ao lado, para cima ou para baixo.
    const y = espelho ? -F : 4, lados = giro ? [{ nome: 'Sala', x: 0, y: 0, w: 4, d: L }, { nome: 'Garagem', x: y, y: 0, w: F, d: L }] : [{ nome: 'Sala', x: 0, y: 0, w: L, d: 4 }, { nome: 'Garagem', x: 0, y, w: L, d: F }], c = C.casaDeComodos(lados), rua = espelho ? -F : 4 + F, k = giro ? 0 : 1;
    if (aberta) c.niveis[0].paredes = c.niveis[0].paredes.map((p) => (Math.abs(p.a[k] - rua) < 0.01 && Math.abs(p.b[k] - rua) < 0.01 ? { ...p, tipo: 'aberto' } : p));
    const h = C.abrirAutomatico(c), n = mobiliar({ ...h, niveis: [C.sugerirEstrutura(h.niveis[0])] }, 0), q = n.moveis.find((x) => x.tipo === 'carro'), nome = [giro, espelho, aberta ? 'aberta' : 'portão', L.toFixed(1), F].join(' ');
    if (!q) semCarro.push(nome); else if (presa(n, q)) ruins.push([nome, presa(n, q), q.p, q.rot]);
  }
  t('garagem de qualquer largura: o carro entra e sai reto', !ruins.length, [ruins.length, ruins.slice(0, 6)]); t('e sempre cabe um', !semCarro.length, [semCarro.length, semCarro.slice(0, 6)]);
}
/* Casa descrita */
{
  const c = casaDeSpec({ titulo: 'Casa da praia', padrao: 'Alto', regiao: 'Nordeste', telhado: 'quatro águas', telha: 'ceramica', comodos: [
    { nome: 'Sala', x_m: 0, y_m: 0, largura_m: 5, fundo_m: 4, integrado: 'Cozinha' }, { nome: 'Cozinha', x_m: 5, y_m: 0, largura_m: 3, fundo_m: 4 }, { nome: 'Quarto', x_m: 0, y_m: 4, largura_m: 4, fundo_m: 3.5 }, { nome: 'Banheiro', x_m: 4, y_m: 4, largura_m: 2, fundo_m: 3.5 }, { nome: 'Varanda', x_m: 0, y_m: -2, largura_m: 8, fundo_m: 2, aberto: ['norte', 'leste', 'oeste'] },
  ], aberturas: [{ comodo: 'Sala', lado: 'norte', tipo: 'porta de correr de vidro', largura_m: 2.4 }] });
  t('título, padrão, região e telhado', c.title === 'Casa da praia' && c.padrao === 'alto' && c.regiao === 'nordeste' && c.niveis[0].telhados[0].tipo === 'quatro');
  t('5 cômodos', C.ambientes(c.niveis[0]).length === 5);
  t('porta pedida está lá', c.niveis[0].aberturas.some((a) => a.modelo === 'correr' && Math.abs(a.w - 2.4) < 0.01));
  t('sem avisos', avisosDaCasa(c).length === 0, avisosDaCasa(c));
  const s = specDaCasa(c); t('volta para a IA', s.pavimentos[0].comodos.length === 5 && s.pavimentos[0].comodos.every((q) => q.area_m2 > 0));
  const so = casaDeSpec({ margem: 15, telha: 'metalica' }, c);
  t('mudar só a margem e a telha não mexe nas paredes', so.margin === 15 && so.niveis[0].telhados[0].telha === 'metalica' && so.niveis[0].paredes === c.niveis[0].paredes);
  const p2 = casaDeSpec({ pavimentos: [{ comodos: [{ nome: 'Sala', x: 0, y: 0, largura: 5, fundo: 6 }, { nome: 'Cozinha', x: 5, y: 0, largura: 3, fundo: 6 }] }, { comodos: [{ nome: 'Quarto', x: 0, y: 0, largura: 5, fundo: 6 }, { nome: 'Circulação', x: 5, y: 0, largura: 3, fundo: 6 }] }] });
  t('dois pavimentos ganham escada e laje', p2.niveis.length === 2 && p2.niveis[0].escadas.length === 1 && p2.niveis[0].laje === 'trelicada', p2.niveis.map((n) => [n.laje, n.escadas.length]));
  t('modelo pelo nome', casaDeSpec({ modelo_casa: 'sobrado' }).niveis.length === 2);
  t('lixo não quebra', casaDeSpec({ comodos: [{ nome: 'x' }, null, 3], telhado: 'marte', precos: { bloco14: 'abc' } }).niveis.length === 1);
  t('nomes de abertura', modeloDe('Porta de entrada') === 'externa' && modeloDe('janela grande') === 'correr4' && modeloDe('portão') === 'portao' && modeloDe('maxim-ar') === 'maximar');
}
/* Planta do quadro vira casa: paredes que quase se tocam viram uma, portas e móveis vão junto */
{
  const c = casaDaPlanta({ comodos: [{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }, { nome: 'Quarto', x: 5.08, y: 0, w: 3, d: 4 }, { nome: 'Varanda', x: 0, y: 4, w: 5, d: 2, aberto: true }],
    aberturas: [{ tipo: 'porta', x: 5.02, y: 2, w: 0.9 }, { tipo: 'janela', x: 6.5, y: 0.02, w: 1.4 }, { tipo: 'porta', x: 40, y: 40, w: 0.8 }], moveis: [{ tipo: 'cama', x: 6.5, y: 2.9, w: 1.6, d: 2, rot: 180 }, { tipo: 'inventado', x: 1, y: 1, w: 1, d: 1, rot: 0 }] });
  const n = c.niveis[0], amb = C.ambientes(n);
  t('planta: 3 cômodos com nome', amb.length === 3 && ['Sala', 'Quarto', 'Varanda'].every((q) => amb.some((a) => a.c.nome === q)), amb.map((a) => a.c.nome));
  t('planta: uma parede só entre sala e quarto', n.paredes.filter((p) => p.tipo !== 'aberto' && Math.abs(p.a[0] - p.b[0]) < 0.01 && p.a[0] > 4 && p.a[0] < 6).length === 1);
  const po = n.aberturas.filter((o) => o.tipo === 'porta'), ja = n.aberturas.filter((o) => o.tipo === 'janela');
  t('planta: a porta liga sala e quarto', po.length === 1 && C.ladosDaAbertura(n, po[0]).every((x) => x !== 'fora'), po);
  t('planta: a janela dá para fora', ja.length === 1 && ja[0].w === 1.4 && C.ladosDaAbertura(n, ja[0]).includes('fora'), ja);
  t('planta: varanda sem parede na rua', n.paredes.some((p) => p.tipo === 'aberto'));
  t('planta: só móvel conhecido', n.moveis.length === 1 && n.moveis[0].tipo === 'cama' && n.moveis[0].rot === 180, n.moveis);
  t('planta vazia não quebra', casaDaPlanta({ comodos: [], aberturas: [], moveis: [] }).niveis[0].paredes.length === 0);
}

/* Jardim e piscina da planta do quadro não são obra: viram terreno e piscina, sem parede nem custo de área. */
{
  const c = casaDaPlanta({ comodos: [{ nome: 'Sala', x: 10, y: 10, w: 5, d: 4 }], aberturas: [], moveis: [], fora: [{ tipo: 'jardim', x: 10, y: 14, w: 5, d: 3 }, { tipo: 'piscina', x: 16, y: 10, w: 3, d: 6 }] });
  t('jardim não vira cômodo', c.niveis[0].comodos.length === 1, c.niveis[0].comodos.map((x) => x.nome));
  t('o terreno abraça casa, jardim e piscina', c.lote && c.lote.x === 0 && c.lote.y === 0 && c.lote.w === 9 && c.lote.d === 7, c.lote);
  const p = c.niveis[0].moveis[0]; t('a piscina entra no lugar e no tamanho', p?.tipo === 'piscina' && p.p[0] === 7.5 && p.p[1] === 3 && p.w === 3 && p.d === 6, p);
}

/* Varanda aberta do quadro: só o lado da rua fica sem parede, com quantos cômodos ela encoste e qualquer que seja o nome deles. */
{
  const em = (c, x, y) => c.niveis[0].paredes.filter((p) => C.noTrecho([x, y], p.a, p.b).d < 0.02).map((p) => p.tipo).join(), de = (comodos) => casaDaPlanta({ comodos, aberturas: [], moveis: [] });
  const v = de([{ nome: 'Sala', x: 0, y: 0, w: 4, d: 4 }, { nome: 'Quarto', x: 4, y: 0, w: 3, d: 4 }, { nome: 'Varanda', x: 0, y: 4, w: 7, d: 2, aberto: true }]);
  t('varanda encostada em dois cômodos não tira a parede deles', em(v, 2, 4) === 'bloco14' && em(v, 5.5, 4) === 'bloco14', [em(v, 2, 4), em(v, 5.5, 4)]);
  t('e continua aberta para a rua', em(v, 3, 6) === 'aberto' && em(v, 0, 5) === 'aberto' && em(v, 7, 5) === 'aberto', [em(v, 3, 6), em(v, 0, 5), em(v, 7, 5)]);
  const q = de([{ nome: 'Quarto', x: 0, y: 0, w: 4, d: 4, piso: 'marmore' }, { nome: 'Quarto', x: 4, y: 0, w: 3, d: 4, piso: 'cimento', aberto: true }]), amb = C.ambientes(q.niveis[0]);
  t('nome repetido: o fechado continua fechado', em(q, 4, 2) === 'bloco14' && em(q, 0, 2) === 'bloco14' && em(q, 2, 0) === 'bloco14', [em(q, 4, 2), em(q, 0, 2), em(q, 2, 0)]);
  t('nome repetido: o aberto fica sem parede na rua', em(q, 7, 2) === 'aberto' && em(q, 5.5, 0) === 'aberto' && em(q, 5.5, 4) === 'aberto', [em(q, 7, 2), em(q, 5.5, 0), em(q, 5.5, 4)]);
  t('nome repetido: cada um com o seu piso', amb.length === 2 && amb.every((a) => a.c.nome === 'Quarto' && a.c.piso === (a.f.c[0] < 4 ? 'marmore' : 'cimento')), amb.map((a) => [a.c.nome, a.c.piso]));
  const d = de([{ nome: 'Varanda', x: 0, y: 0, w: 3, d: 3, aberto: true }, { nome: 'Garagem', x: 3, y: 0, w: 3, d: 3, aberto: true }, { nome: 'Varanda', x: 0, y: 3, w: 6, d: 4 }]);
  t('duas áreas abertas lado a lado não ganham parede entre elas', em(d, 3, 1.5) === 'aberto' && em(d, 1.5, 3) === 'bloco14' && em(d, 4.5, 3) === 'bloco14' && em(d, 3, 7) === 'bloco14', [em(d, 3, 1.5), em(d, 1.5, 3), em(d, 4.5, 3), em(d, 3, 7)]);
}

/* Outra planta no lugar da atual: as contas e o terreno são da pessoa e ficam */
{
  const { trocarPlanta } = await import('../src/data/casaModelos.ts'), { novaCasa } = await import('../src/data/casa.ts'), de = (id) => MODELOS_CASA.find((m) => m.id === id).faz(), recuos = (c) => { const ps = c.niveis[0].paredes.filter((p) => p.tipo !== 'muro').flatMap((p) => [p.a, p.b]), l = c.lote; return [l.y + l.d - Math.max(...ps.map((p) => p[1])), Math.min(...ps.map((p) => p[0])) - l.x].map((x) => Math.round(x * 100) / 100); };
  const dona = { ...de('dois'), regiao: 'norte', margin: 12, labor: false, currency: 'USD', rates: { USD: 5.1, EUR: 6 }, ratesAt: 1, prices: { tijolo: 9 }, extras: [{ t: 'Projeto', qty: 1, unit: 'vb', price: 5000 }], title: 'Casa nova', lote: { x: -1.5, y: -11.3, w: 10, d: 25 } }, nova = trocarPlanta(dona, de('tres'));
  t('trocar de casa pronta mantém região, margem, preços, moeda e itens', ['regiao', 'margin', 'labor', 'currency', 'rates', 'ratesAt', 'prices', 'extras', 'title'].every((k) => JSON.stringify(nova[k]) === JSON.stringify(dona[k])), nova);
  t('a planta é a da casa nova', nova.niveis[0].paredes.length === de('tres').niveis[0].paredes.length && nova.padrao === de('tres').padrao);
  const alta = trocarPlanta({ ...dona, padrao: 'alto', padraoMeu: true }, de('tres')); t('o padrão que a pessoa escolheu fica', alta.padrao === 'alto' && alta.padraoMeu === true && trocarPlanta(alta, de('kitnet')).padrao === 'alto', [alta.padrao]); t('o que veio com o modelo sai com ele', trocarPlanta(de('kitnet'), de('dois')).padrao === 'medio' && trocarPlanta(de('dois'), de('kitnet')).padrao === 'economico');
  t('o terreno fica do mesmo tamanho, com os mesmos recuos da frente e da esquerda', nova.lote.w === 10 && nova.lote.d === 25 && JSON.stringify(recuos(nova)) === JSON.stringify(recuos(dona)), [recuos(dona), recuos(nova), nova.lote]);
  t('o terreno que veio com a casa em L sai com ela', !trocarPlanta(de('ele'), de('dois')).lote && trocarPlanta(de('dois'), de('ele')).lote?.w === 17 && trocarPlanta(dona, de('ele')).lote.w === 10, [trocarPlanta(de('ele'), de('dois')).lote, trocarPlanta(de('dois'), de('ele')).lote]);
  t('começar do zero dentro do mesmo terreno', JSON.stringify(trocarPlanta(dona, novaCasa()).lote) === JSON.stringify(dona.lote)); t('planta do quadro traz o terreno dela', trocarPlanta(dona, { ...de('dois'), lote: { x: 0, y: 0, w: 8, d: 20 } }).lote.w === 8);
}
/* Móvel que o trama põe: em cômodo de qualquer uso e tamanho, não entra mais de 2 cm na parede. */
{
  let s = 7, quantos = 0; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), furam = [], usos = ['quarto', 'sala', 'cozinha', 'banheiro', 'servico', 'escritorio', 'garagem', 'varanda'];
  for (let i = 0; i < 1500; i++) { const uso = usos[i % 8], w = +(1.5 + r() * 4).toFixed(2), d = +(1.5 + r() * 4.5).toFixed(2), n = completar(C.casaDeComodos([{ nome: uso, uso, x: 0, y: 0, w, d }]), { moveis: true }).niveis[0], f = C.ambientes(n)[0].f.poly, xs = f.map((q) => q[0]), ys = f.map((q) => q[1]); for (const m of n.moveis) { quantos++; if (C.caixaGirada(m.p, m.w, m.d, m.rot).some((q) => q[0] < Math.min(...xs) - 0.021 || q[0] > Math.max(...xs) + 0.021 || q[1] < Math.min(...ys) - 0.021 || q[1] > Math.max(...ys) + 0.021)) furam.push([uso, w, d, m.tipo]); } }
  t(`${quantos} móveis postos pelo trama: nenhum dentro da parede`, quantos > 2000 && !furam.length, furam.slice(0, 5));
}
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-modelos: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
