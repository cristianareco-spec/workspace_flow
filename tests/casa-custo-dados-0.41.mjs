// Custo da casa peça por peça (0.41): levantamento conferido à mão, soma por peça e faixa de preço por m².
// Uso: node tests/casa-custo-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts');
const { casaDeComodos, abrirAutomatico, telhadoAutomatico, sugerirEstrutura, novaCasa, sincronizar, apagarPeca, mudarPeca, casaPronta, novoPavimento, areasDaCasa } = await import('../src/data/casa.ts');
const { MODELOS_CASA } = await import('../src/data/casaModelos.ts'), modelo = (id) => MODELOS_CASA.find((m) => m.id === id).faz();
const { orcar, levantar, INSUMOS, SINAPI, CUB, ETAPAS, orcamentoCSV, precosCSV, lerPrecosCSV, custoDaPeca, avisosDaCasa, precoPeca, qtdTexto, orcamentoNoQuadro } = await import('../src/data/casaCusto.ts');

let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const perto = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const P = (id, a, b, tipo = 'bloco14') => ({ id, a, b, tipo });
const com = (x, casa = {}) => { const b = novaCasa(); return casaPronta({ ...b, ...casa, niveis: [sincronizar({ ...b.niveis[0], ...x })] }); };
const qtd = (casa, insumo, peca) => levantar(casa).filter((u) => u.insumo === insumo && (!peca || u.peca === peca)).reduce((s, u) => s + u.qtd, 0);
const caixa = [P('n', [0, 0], [4, 0]), P('l', [4, 0], [4, 3]), P('s', [4, 3], [0, 3]), P('o', [0, 3], [0, 0])];

/* 1. Parede: blocos contados pela área certa, com o canto uma vez só */
{
  const casa = com({ paredes: caixa });
  const anel = 4.15 * 3.15 - 3.85 * 2.85, area = (anel / 0.15) * 2.7;
  t('blocos = área × 12,5 + perda', perto(qtd(casa, 'bloco14'), area * 12.5 * 1.05, 0.5), { tem: qtd(casa, 'bloco14'), quer: area * 12.5 * 1.05 });
  t('reboco de dentro', perto(qtd(casa, 'reboco'), 2 * (3.85 + 2.85) * 2.7, 0.01), qtd(casa, 'reboco'));
  t('reboco de fora', perto(qtd(casa, 'reboco_ext'), 2 * (4.15 + 3.15) * 2.7, 0.01), qtd(casa, 'reboco_ext'));
  // porta de 0,80 × 2,10 tira 1,68 m² de bloco e dos dois lados do reboco
  const porta = com({ paredes: caixa, aberturas: [{ id: 'd', parede: 'n', pos: 2, tipo: 'porta', modelo: 'externa', w: 0.8, h: 2.1, peit: 0 }] });
  t('porta desconta bloco', perto(qtd(casa, 'bloco14') - qtd(porta, 'bloco14'), 1.68 * 12.5 * 1.05, 0.01));
  t('porta desconta reboco dos dois lados', perto(qtd(casa, 'reboco') - qtd(porta, 'reboco'), 1.68) && perto(qtd(casa, 'reboco_ext') - qtd(porta, 'reboco_ext'), 1.68));
  t('porta tem verga; janela tem verga e contraverga', perto(qtd(porta, 'verga', 'd'), 1.1), qtd(porta, 'verga'));
}
/* 2. Azulejo tira pintura, não reboco */
{
  const casa = com({ paredes: caixa }), c = casa.niveis[0].comodos[0];
  const b = casaPronta({ ...casa, niveis: [mudarPeca(casa.niveis[0], c.id, { parede: 'meia' })] });
  const per = 2 * (3.85 + 2.85);
  t('azulejo até 1,50', perto(qtd(b, 'azulejo'), per * 1.5 * 1.1, 0.01), qtd(b, 'azulejo'));
  t('pintura diminui o mesmo tanto', perto(qtd(casa, 'pintura') - qtd(b, 'pintura'), per * 1.5, 0.01));
  t('reboco igual', perto(qtd(casa, 'reboco'), qtd(b, 'reboco')));
}
/* 3. Elétrica pela NBR 5410: uma tomada a cada 5 m na sala, a cada 3,5 m na cozinha */
{
  const sala = casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5.15, d: 5.15 }]), coz = casaDeComodos([{ nome: 'Cozinha', x: 0, y: 0, w: 5.15, d: 5.15 }]);
  // perímetro 20 m, área 25 m²
  t('sala: 4 tomadas, 1 interruptor, 3 luzes', qtd(sala, 'ponto_eletrico') === 4 + 1 + 3, qtd(sala, 'ponto_eletrico'));
  t('cozinha: 6 tomadas', qtd(coz, 'ponto_eletrico') === 6 + 1 + 3, qtd(coz, 'ponto_eletrico'));
}
/* 4. Casa completa: soma das peças = total, etapas = total, faixa de preço por m² */
const AMB = [
  { nome: 'Sala', x: 0, y: 0, w: 4, d: 4, junto: ['Cozinha'] }, { nome: 'Cozinha', x: 4, y: 0, w: 3, d: 4 },
  { nome: 'Circulação', x: 0, y: 4, w: 7, d: 1.1 },
  { nome: 'Quarto 1', x: 0, y: 5.1, w: 3, d: 3.2 }, { nome: 'Banheiro', x: 3, y: 5.1, w: 1.4, d: 3.2 }, { nome: 'Quarto 2', x: 4.4, y: 5.1, w: 2.6, d: 3.2 },
];
const cheia = () => { const c = abrirAutomatico(casaDeComodos(AMB)); return casaPronta({ ...c, niveis: c.niveis.map((n) => sugerirEstrutura(telhadoAutomatico({ ...n, laje: 'trelicada' }, { tipo: 'duas' }))) }); };
{
  const casa = cheia(), o = orcar(casa);
  const pecas = [...o.porPeca.values()].reduce((s, p) => s + p.total, 0), et = o.etapas.reduce((s, e) => s + e.total, 0), li = o.linhas.reduce((s, l) => s + l.total, 0);
  t('soma das peças = total', perto(pecas, o.total, 0.05), { pecas, total: o.total });
  t('soma das etapas = total', perto(et, o.total, 0.05));
  t('soma das linhas = subtotal', perto(li, o.subtotal, 0.05));
  t('material + mão de obra = subtotal', perto(o.mat + o.mo, o.subtotal, 0.05));
  t('nada com NaN ou negativo', o.linhas.every((l) => Number.isFinite(l.total) && l.total >= 0 && l.qtd > 0), o.linhas.filter((l) => !(l.total >= 0)));
  t('toda linha é de um insumo conhecido', levantar(casa).every((u) => INSUMOS[u.insumo] && ETAPAS.includes(INSUMOS[u.insumo].etapa)), levantar(casa).filter((u) => !INSUMOS[u.insumo]).map((u) => u.insumo));
  const m2 = (pad, reg = 'brasil') => orcar(casaPronta({ ...casa, padrao: pad, regiao: reg })).m2;
  const v = { eco: m2('economico'), med: m2('medio'), alto: m2('alto') };
  console.log('R$/m²:', Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.round(x)])), 'área', areasDaCasa(casa).construida.toFixed(1), 'mão de obra', Math.round((o.mo / o.subtotal) * 100) + '%');
  t('padrão econômico perto da referência', v.eco > SINAPI.m2.brasil * 0.85 && v.eco < CUB.economico[1] * 1.05, v.eco);
  t('padrão médio dentro da faixa do CUB', v.med > CUB.medio[0] * 0.92 && v.med < CUB.medio[1] * 1.05, v.med);
  t('padrão alto dentro da faixa do CUB', v.alto > CUB.alto[0] * 0.92 && v.alto < CUB.alto[1] * 1.1, v.alto);
  t('mão de obra perto do SINAPI (43,5%)', o.mo / o.subtotal > 0.35 && o.mo / o.subtotal < 0.52, o.mo / o.subtotal);
  t('região muda o preço', m2('medio', 'nordeste') < v.med && m2('medio', 'sul') > v.med);
  // a ordem de grandeza das etapas
  const pct = Object.fromEntries(o.etapas.map((e) => [e.etapa, Math.round((e.total / o.total) * 100)]));
  console.log('etapas %:', pct);
  t('nenhuma etapa passa de um terço', Object.values(pct).every((x) => x <= 33), pct);
}
/* 5. Tirar uma peça baixa o total exatamente pelo que ela mostra (peça independente) */
{
  const casa = cheia(), antes = orcar(casa), pil = casa.niveis[0].pilares[0], jan = casa.niveis[0].aberturas.find((a) => a.tipo === 'janela');
  const sem = orcar(casaPronta({ ...casa, niveis: [apagarPeca(casa.niveis[0], pil.id)] }));
  t('tirar o pilar baixa o custo do pilar', perto(antes.total - sem.total, custoDaPeca(antes, pil.id).total, 0.01));
  t('pilar custa mais que zero e traz fundação', custoDaPeca(antes, pil.id).linhas.some((l) => l.etapa === 'Fundação') && custoDaPeca(antes, pil.id).linhas.some((l) => l.etapa === 'Estrutura'));
  t('janela tem preço', custoDaPeca(antes, jan.id).total > 200);
  t('peça que não existe custa zero', custoDaPeca(antes, 'nada').total === 0);
}
/* 6. Margem, mão de obra, preço próprio, extras */
{
  const casa = cheia(), b = orcar(casa), m = orcar(casaPronta({ ...casa, margin: 20 }));
  t('margem', perto(m.total, b.total * 1.2, 0.05) && perto([...m.porPeca.values()].reduce((s, p) => s + p.total, 0), m.total, 0.05));
  const s = orcar(casaPronta({ ...casa, labor: false }));
  t('sem mão de obra sobra o material', perto(s.total, b.mat, 0.05) && s.mo === 0);
  const pr = orcar(casaPronta({ ...casa, prices: { bloco14: 10 } })), l = pr.linhas.find((x) => x.id === 'bloco14');
  t('preço próprio vale como digitado', l.mat === 10 && l.manual === true, l);
  const ex = orcar(casaPronta({ ...casa, extras: [{ t: 'Projeto arquitetônico', qty: 1, unit: 'un', price: 5000 }] }));
  t('extra soma', perto(ex.total - b.total, 5000, 0.01));
}
/* 7. Dois pavimentos: laje, escada e fundação só embaixo */
{
  let c = novoPavimento(cheia());
  c = { ...c, niveis: [{ ...c.niveis[0], escadas: [{ id: 'esc', p: [3, 4.5], w: 0.9, tipo: 'reta', rot: 90 }] }, sugerirEstrutura(c.niveis[1])] };
  c = casaPronta(c);
  const o = orcar(c), a = areasDaCasa(c);
  t('dobra a área', perto(a.construida, 2 * a.chao, 0.01));
  t('escada custa', custoDaPeca(o, 'esc').total > 500);
  const esc = qtd(c, 'laje_trelicada', `laje:${c.niveis[0].id}`);
  t('a laje perde o buraco da escada', esc < a.chao - 3 && esc > a.chao - 5, { esc, chao: a.chao });
  t('fundação só no térreo', levantar(c).filter((u) => INSUMOS[u.insumo].etapa === 'Fundação').every((u) => !c.niveis[1].paredes.some((p) => p.id === u.peca) && !c.niveis[1].pilares.some((p) => p.id === u.peca)));
}
/* 8. Planilhas: vai e volta */
{
  const casa = cheia(), csv = orcamentoCSV(casa);
  t('orçamento em planilha', csv.split('\n')[0].startsWith('Etapa;') && csv.includes('Bloco cerâmico') && csv.includes('Total'));
  const pc = precosCSV(casa).replace(/^(bloco14;[^;]*;[^;]*;)[^;]*/m, '$1' + '3,75');
  const r = lerPrecosCSV(pc, casa);
  t('importa só o que mudou', r.mudou === 1 && r.prices.bloco14 === 3.75, r);
  t('planilha errada não quebra', lerPrecosCSV('qualquer coisa\n1;2;3', casa).mudou === 0);
  { const abs = '9'.repeat(30), r2 = lerPrecosCSV(`codigo;material\nconcreto;${abs}\nbloco14;9,90`, casa); t('número absurdo na tabela não vira preço', r2.mudou === 1 && r2.lidos === 2 && r2.prices.concreto === undefined && r2.prices.bloco14 === 9.9, r2);
    const g = C.normCasa({ ...casa, prices: { concreto: 1e30, bloco14: 9.9, areia: 1e9 } }); t('nem no projeto que chega de fora', g.prices.concreto === undefined && g.prices.bloco14 === 9.9 && g.prices.areia === 1e9, g.prices); }
  t('preço com milhar', lerPrecosCSV('codigo;item;unidade;material;mao\npiso_porcelanato;x;m²;1.234,50;10', casa).prices.piso_porcelanato === 1234.5);
}
/* 9. Avisos que ajudam a não errar o custo */
{
  const nua = com({ paredes: caixa });
  const tp = avisosDaCasa(nua).map((a) => a.id);
  t('avisa que falta porta, telhado e estrutura', ['sem-porta', 'sem-telhado', 'sem-estrutura'].every((x) => tp.includes(x)), tp);
  t('casa completa não reclama', avisosDaCasa(cheia()).length === 0, avisosDaCasa(cheia()));
  t('casa vazia não reclama', avisosDaCasa(casaPronta(novaCasa())).length === 0);
}
/* Catálogo: preço de cada peça antes de pôr, e o valor da obra reage a cada mudança */
{
  const base = casaDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 5, d: 4 }]), T = (c) => orcar(c).total, so = (m) => ({ ...base, niveis: [m] }), n = base.niveis[0], w0 = n.paredes[0];
  t('porta de correr custa mais que a interna', precoPeca(base, 'porta', 'correr').v > precoPeca(base, 'porta', 'interna').v && precoPeca(base, 'porta', 'interna').v > 100, [precoPeca(base, 'porta', 'correr'), precoPeca(base, 'porta', 'interna')]);
  t('parede tem preço por m²', precoPeca(base, 'parede', 'bloco14').un === 'm²' && precoPeca(base, 'parede', 'bloco14').v > 50 && precoPeca(base, 'parede', 'aberto').v === 0, precoPeca(base, 'parede', 'bloco14'));
  t('móvel tem preço mesmo fora do orçamento', precoPeca(base, 'movel', 'sofa').v > 0);
  t('telhado e escada têm preço', precoPeca(base, 'telhado', 'ceramica').v > 50 && precoPeca(base, 'escada', 'reta').v > 500 && precoPeca(base, 'pilar', '').v > 50, [precoPeca(base, 'telhado', 'ceramica'), precoPeca(base, 'escada', 'reta'), precoPeca(base, 'pilar', '')]);
  t('cada pilar do catálogo tem o preço dele: o mais grosso custa mais', Object.keys(C.PILARES).length >= 4 && Object.keys(C.PILARES).every((k) => precoPeca(base, 'pilar', k).v > 50) && precoPeca(base, 'pilar', 'p30x30').v > precoPeca(base, 'pilar', 'p14x26').v + 50 && precoPeca(base, 'pilar', 'p14x26').v === precoPeca(base, 'pilar', '').v, Object.keys(C.PILARES ?? {}).map((k) => [k, precoPeca(base, 'pilar', k).v]));
  t('preço próprio muda o catálogo', precoPeca({ ...base, padrao: 'alto' }, 'porta', 'interna').v > precoPeca(base, 'porta', 'interna').v);
  const esticada = C.moverParede(n, n.paredes.find((p) => p.a[0] === p.b[0] && p.a[0] > 4).id, [2, 0]);
  t('esticar a casa aumenta o valor', T(so(esticada)) > T(base) * 1.15, [T(base), T(so(esticada))]);
  const porta = C.novaAbertura(w0.id, 2.5, 'interna'), comPorta = so({ ...n, aberturas: [porta] });
  t('pôr uma porta muda o valor', Math.abs(T(comPorta) - T(base)) > 50);
  t('trocar o modelo muda o valor', T(so(C.mudarPeca(comPorta.niveis[0], porta.id, { modelo: 'correr', w: 2 }))) > T(comPorta));
  t('apagar volta ao valor de antes', Math.abs(T(so(C.apagarPeca(comPorta.niveis[0], porta.id))) - T(base)) < 0.01);
  t('trocar o material da parede muda o valor', T(so(C.mudarPeca(n, w0.id, { tipo: 'vidro' }))) !== T(base));
  t('subir o pé-direito aumenta o valor', T(so({ ...n, h: 3.5 })) > T(base));
}

/* Parede que passa do cômodo: o pedaço solto ganha os dois lados, na proporção, e o valor sobe sem salto */
{
  const passa = (L, x = {}) => com({ paredes: [P('n', [0, 0], [L, 0]), P('l', [4, 0], [4, 3]), P('s', [4, 3], [0, 3]), P('o', [0, 3], [0, 0])], ...x }), T = (L) => orcar(passa(L)).total;
  t('16,0 e 16,2 m custam quase o mesmo', T(16.2) - T(16) > 0 && T(16.2) - T(16) < 250, [T(16), T(16.2)]);
  // 10 m de parede têm 20 m de lado: 3,85 são do cômodo, 4,15 da rua e 0,15 é onde a outra parede encosta; os 11,85 que sobram estão soltos.
  t('o pedaço solto ganha reboco e pintura dos dois lados', perto(qtd(passa(10), 'reboco', 'n'), (3.85 + 11.85) * 2.7) && perto(qtd(passa(10), 'pintura', 'n'), (3.85 + 11.85) * 2.7), [qtd(passa(10), 'reboco', 'n'), (3.85 + 11.85) * 2.7]);
  t('o lado da rua não muda', perto(qtd(passa(10), 'reboco_ext', 'n'), 4.15 * 2.7), qtd(passa(10), 'reboco_ext', 'n'));
  t('até a ponta do cômodo não sobra nada', perto(qtd(passa(4), 'reboco'), 2 * (3.85 + 2.85) * 2.7) && perto(qtd(passa(4.2), 'reboco'), 2 * (3.85 + 2.85) * 2.7, 0.7), [qtd(passa(4), 'reboco'), qtd(passa(4.2), 'reboco')]);
  // porta de 0,80 × 2,10 no pedaço solto: 1,68 m² de cada lado
  const porta = passa(10, { aberturas: [{ id: 'd', parede: 'n', pos: 7, tipo: 'porta', modelo: 'interna', w: 0.8, h: 2.1, peit: 0 }] });
  t('porta no pedaço solto desconta os dois lados dele', perto(qtd(passa(10), 'reboco') - qtd(porta, 'reboco'), 2 * 1.68) && perto(qtd(passa(10), 'reboco_ext'), qtd(porta, 'reboco_ext')), qtd(passa(10), 'reboco') - qtd(porta, 'reboco'));
  // o que não pode mudar: parede toda solta, muro e parede com os dois lados ocupados
  const so = (tipo, L = 4) => com({ paredes: [P('p', [0, 0], [L, 0], tipo)] });
  t('parede toda solta: dois lados de 4,00 × 2,70', perto(qtd(so('bloco14'), 'reboco'), 21.6) && perto(qtd(so('bloco14'), 'pintura'), 21.6) && perto(qtd(so('bloco14'), 'assentar'), 10.8) && perto(qtd(so('bloco14', 0.2), 'reboco'), 1.08), qtd(so('bloco14'), 'reboco'));
  t('muro: dois lados de 6,00 × 2,00, por fora', perto(qtd(so('muro', 6), 'reboco_ext'), 24) && perto(qtd(so('muro', 6), 'pintura_ext'), 24) && qtd(so('muro', 6), 'reboco') === 0);
  t('drywall solto pinta e não reboca', perto(qtd(so('drywall'), 'pintura'), 21.6) && qtd(so('drywall'), 'reboco') === 0);
  const dois = com({ paredes: [P('n', [0, 0], [8, 0]), P('l', [8, 0], [8, 3]), P('s', [8, 3], [0, 3]), P('o', [0, 3], [0, 0]), P('m', [4, 0], [4, 3])] });
  t('divisória encostada no meio não vira lado solto', perto(qtd(dois, 'reboco', 'n'), 2 * 3.85 * 2.7) && perto(qtd(dois, 'reboco', 'm'), 2 * 2.85 * 2.7) && perto(qtd(dois, 'reboco_ext', 'n'), 8.15 * 2.7), [qtd(dois, 'reboco', 'n'), qtd(dois, 'reboco', 'm')]);
}
/* Parede desenhada em cima de outra: conta uma vez */
{
  const T = (...ps) => orcar({ ...novaCasa(), niveis: [{ ...novaCasa().niveis[0], paredes: ps }] }).total, uma = T(P('a', [0, 0], [10, 0]));
  t('duas paredes no mesmo lugar custam uma', perto(T(P('a', [0, 0], [10, 0]), P('b', [10, 0], [0, 0])), uma, uma * 0.01), [uma, T(P('a', [0, 0], [10, 0]), P('b', [10, 0], [0, 0]))]);
  t('pedaço repetido conta uma vez', perto(T(P('a', [0, 0], [6, 0]), P('b', [4, 0], [10, 0])), uma, uma * 0.01), [uma, T(P('a', [0, 0], [6, 0]), P('b', [4, 0], [10, 0]))]);
  t('na casa também', perto(T(...caixa, P('x', [4, 3], [4, 0])), T(...caixa), T(...caixa) * 0.01), [T(...caixa), T(...caixa, P('x', [4, 3], [4, 0]))]);
  const muro = P('m', [-3, 0], [4, 0], 'muro'), so = T(P('m', [-3, 0], [0, 0], 'muro')); t('muro em cima da parede da casa: só conta o que passa dela', [T(...caixa, muro), T(muro, ...caixa)].every((v) => perto(v, T(...caixa) + so, so * 0.05)), [T(...caixa) + so, T(...caixa, muro), T(muro, ...caixa)]);
  // a mesma janela, de 4,40 a 5,60: na parede única, na que foi desenhada em cima e na que começa em 4,60
  const jan = (parede, pos, ...ps) => orcar({ ...novaCasa(), niveis: [{ ...novaCasa().niveis[0], paredes: ps, aberturas: [{ id: 'j', parede, pos, tipo: 'janela', modelo: 'correr2', w: 1.2, h: 1, peit: 1.1 }] }] }).total, a = P('a', [0, 0], [10, 0]), certo = jan('a', 5, a);
  t('janela na parede de cima desconta da de baixo', perto(jan('b', 5, a, P('b', [10, 0], [0, 0])), certo, 1), [certo, jan('b', 5, a, P('b', [10, 0], [0, 0]))]);
  t('janela que passa da emenda desconta das duas', perto(jan('b', 0.4, P('a', [0, 0], [4.6, 0]), P('b', [4.6, 0], [10, 0])), certo, 1), [certo, jan('b', 0.4, P('a', [0, 0], [4.6, 0]), P('b', [4.6, 0], [10, 0]))]);
}
/* Viga em parte da parede: a alvenaria só fica mais baixa onde a viga está */
{
  const casa = com({ paredes: [P('p', [0, 0], [10, 0])], vigas: [{ id: 'v', a: [0, 0], b: [6, 0], h: 0.3 }] });
  t('6 m com viga e 4 m sem', perto(qtd(casa, 'assentar'), 6 * 2.4 + 4 * 2.7), qtd(casa, 'assentar'));
}
/* Vãos: desconta o que existe de parede, e uma vez só */
{
  const J = (id, pos, w, h, peit, tipo = 'janela') => ({ id, parede: 'n', pos, tipo, modelo: tipo === 'janela' ? 'correr2' : 'interna', w, h, peit }), casa = (...ab) => com({ paredes: caixa, aberturas: ab });
  const menos = (c, i) => qtd(casa(), i) - qtd(c, i), tres = (c) => ['assentar', 'reboco', 'reboco_ext'].map((i) => menos(c, i)), todos = (c, ...v) => tres(c).every((x, i) => perto(x, v[i] ?? v[0]));
  // de 0,90 a 2,10 e de 1,50 a 2,70: juntas, 1,80 m de largura
  const lado = casa(J('a', 1.5, 1.2, 1, 1.1), J('b', 2.1, 1.2, 1, 1.1)); t('janelas que se sobrepõem descontam a união', todos(lado, 1.8), tres(lado));
  const igual = casa(J('a', 1.5, 1.2, 1, 1.1), J('b', 1.5, 1.2, 1, 1.1)); t('janela em cima da outra desconta uma vez', todos(igual, 1.2), tres(igual));
  const cruz = casa(J('a', 1.5, 1.2, 1, 1.1), J('d', 1.5, 0.8, 2.1, 0, 'porta')); t('porta e janela cruzadas: 1,20 + 1,68 − 0,80', todos(cruz, 2.08), tres(cruz));
  const alta = casa(J('a', 2, 1, 3, 1.1)); t('janela mais alta que a parede desconta até o teto', todos(alta, 1.6), tres(alta));
  // porta de 3,30 a 4,30 numa parede de 4 m: a parede acaba em 4,00, o cômodo em 3,925 e a rua em 4,075
  const ponta = casa(J('d', 3.8, 1, 2.1, 0, 'porta')); t('porta que passa da ponta desconta até a ponta', todos(ponta, 0.7 * 2.1, 0.625 * 2.1, 0.775 * 2.1), tres(ponta));
  t('nada fica negativo', [casa(J('a', 2, 12, 6, 0)), casa(J('a', 2, 9, 9, 0), J('b', 2, 9, 9, 0))].every((c) => levantar(c).every((u) => u.qtd >= 0)));
  const azul = (c) => casaPronta({ ...c, niveis: [mudarPeca(c.niveis[0], c.niveis[0].comodos[0].id, { parede: 'meia' })] });
  t('azulejo até 1,50 também', perto(qtd(azul(casa()), 'azulejo') - qtd(azul(lado), 'azulejo'), 1.8 * 0.4 * 1.1), qtd(azul(casa()), 'azulejo') - qtd(azul(lado), 'azulejo'));
}
/* Contas à mão: rodapé, verga e pontos elétricos */
{
  const J = (x) => ({ id: 'a', parede: 'n', pos: 2, tipo: 'janela', modelo: 'correr2', w: 1.2, h: 1, peit: 1.1, ...x }), porta = (id, pos) => J({ id, pos, tipo: 'porta', modelo: 'interna', w: 0.8, h: 2.1, peit: 0 }), casa = (...ab) => com({ paredes: caixa, aberturas: ab });
  t('rodapé: 13,40 m em volta', perto(qtd(casa(), 'rodape'), 13.4), qtd(casa(), 'rodape'));
  t('rodapé para na porta', perto(qtd(casa(porta('d', 2)), 'rodape'), 12.6) && perto(qtd(casa(porta('d', 2), porta('e', 2.4)), 'rodape'), 12.2), qtd(casa(porta('d', 2), porta('e', 2.4)), 'rodape'));
  t('rodapé passa embaixo da janela e para na que vai até o chão', perto(qtd(casa(J({})), 'rodape'), 13.4) && perto(qtd(casa(J({ peit: 0 })), 'rodape'), 12.2), qtd(casa(J({ peit: 0 })), 'rodape'));
  const cru = casa(); t('só contrapiso não leva rodapé', qtd(casaPronta({ ...cru, niveis: [mudarPeca(cru.niveis[0], cru.niveis[0].comodos[0].id, { piso: 'nenhum' })] }), 'rodape') === 0);
  t('verga e contraverga: 2 × (1,20 + 0,30)', perto(qtd(casa(J({})), 'verga'), 3), qtd(casa(J({})), 'verga'));
  const pt = (nome, w, d) => qtd(casaDeComodos([{ nome, x: 0, y: 0, w, d }]), 'ponto_eletrico');
  // quarto de 3 × 3 m por dentro: 12 m em volta → 3 tomadas; banheiro: 2; garagem de 3 × 5: 1 e duas luzes (15 m²)
  t('pontos: quarto 3+1+1, banheiro 2+1+1, garagem 1+2+1', pt('Quarto', 3.15, 3.15) === 5 && pt('Banheiro', 1.65, 2.15) === 4 && pt('Garagem', 3.15, 5.15) === 4, [pt('Quarto', 3.15, 3.15), pt('Banheiro', 1.65, 2.15), pt('Garagem', 3.15, 5.15)]);
}
/* Contas à mão: telhado de 8 × 6 m com beiral de 0,60 */
{
  const cobre = (tel, x = {}) => com({ telhados: tel.map((t, i) => ({ id: 't' + i, x: 0, y: 0, w: 8, d: 6, tipo: 'duas', eixo: 'x', incl: 30, beiral: 0.6, telha: 'ceramica', ...t })), ...x });
  const f = Math.hypot(1, 0.3), duas = cobre([{}]), quatro = cobre([{ tipo: 'quatro' }]), uma = cobre([{ tipo: 'uma', telha: 'fibrocimento', incl: 10 }]);
  t('telhas: 9,20 × 7,20 na inclinação', perto(qtd(duas, 'telhar'), 9.2 * 7.2 * f) && perto(qtd(duas, 'telha_ceramica'), 9.2 * 7.2 * f * 16 * 1.05), qtd(duas, 'telhar'));
  t('duas águas: cumeeira de 9,20 e calha nos dois beirais', perto(qtd(duas, 'cumeeira'), 9.2) && perto(qtd(duas, 'calha'), 18.4), [qtd(duas, 'cumeeira'), qtd(duas, 'calha')]);
  t('duas águas: dois oitões de 6,00 × 0,90 ÷ 2', perto(qtd(duas, 'assentar'), 5.4), qtd(duas, 'assentar'));
  t('uma água: calha embaixo, parede alta e dois triângulos', perto(qtd(uma, 'calha'), 9.2) && perto(qtd(uma, 'assentar'), 8 * 0.6 + 2 * (6 * 0.6) / 2), [qtd(uma, 'calha'), qtd(uma, 'assentar')]);
  t('quatro águas: cumeeira de 2,00 e quatro espigões', perto(qtd(quatro, 'cumeeira'), 2 + 4 * Math.hypot(3.6, 3.6, 3.6 * 0.3)) && qtd(quatro, 'assentar') === 0, qtd(quatro, 'cumeeira'));
  t('quatro águas: calha na volta toda', perto(qtd(quatro, 'calha'), 2 * (9.2 + 7.2)), qtd(quatro, 'calha'));
  // cumeeira virada para o lado curto: vira pirâmide, os espigões vão do canto ao centro
  const vira = cobre([{ tipo: 'quatro', eixo: 'y' }]); t('quatro águas com a cumeeira virada', perto(qtd(vira, 'cumeeira'), 4 * Math.hypot(3.6, 4.6, 4.6 * 0.3)), qtd(vira, 'cumeeira'));
  // Braço de 4 m que sai 4 m do corpo, rente à lateral. A calha segue a borda de fora do L e sobe pelos dois rincões, do canto dos beirais à cumeeira do braço.
  const ele = [{}, { y: 3, w: 4, d: 7, eixo: 'y' }], sobe = (m) => Math.hypot(m, m, m * 0.3), hip = (ts) => cobre(ts.map((x) => ({ ...x, tipo: 'quatro' }))), linhas = (c, cum, cal) => perto(qtd(c, 'cumeeira'), cum, 0.03) && perto(qtd(c, 'calha'), cal, 0.03), viu = (c) => [qtd(c, 'cumeeira'), qtd(c, 'calha')];
  // A cumeeira do braço fica a 0,60 m: só aparece onde a água do corpo está mais baixa, de y = 4,00 à ponta do beiral, em 10,60.
  t('casa em L: cumeeira do braço à vista, borda de fora e dois rincões', linhas(cobre(ele), 9.2 + 6.6, 9.2 + 4 + 4 + 4 + 2 * sobe(2.6)), viu(cobre(ele)));
  t('casa em L: a ordem das peças não muda a conta', linhas(cobre([...ele].reverse()), 15.8, 21.2 + 2 * sobe(2.6)), viu(cobre([...ele].reverse())));
  // Rente à ponta do corpo as duas águas são uma só: some um rincão, e do espigão daquele canto sobra 1 m acima da cumeeira do braço.
  t('quatro águas em L: um rincão e espigão cortado', linhas(hip(ele), 2 + 3 * sobe(3.6) + sobe(1) + 4 + 2 * sobe(2.6), 2 * (9.2 + 11.2) + sobe(2.6)), viu(hip(ele)));
  const ponta = [{}, { x: 4, y: 1, w: 8, d: 4 }]; t('quatro águas com braço na ponta: dois rincões na água da ponta', linhas(hip(ponta), 2 + 4 * sobe(3.6) + 4 + 2 * sobe(2.6), 2 * (13.2 + 7.2) + 2 * sobe(2.6)), viu(hip(ponta)));
  const par = [{ d: 4 }, { y: 4, d: 4 }]; t('dois telhados lado a lado: duas cumeeiras e uma calha no meio', linhas(cobre(par), 2 * 9.2, 3 * 9.2), viu(cobre(par)));
  t('duas peças iguais no mesmo lugar contam uma vez', linhas(cobre([{}, {}]), 9.2, 18.4) && linhas(hip([{}, {}]), 2 + 4 * sobe(3.6), 32.8), [viu(cobre([{}, {}])), viu(hip([{}, {}]))]);
  const lajes = ele.map((x) => ({ ...x, tipo: 'laje', incl: 2, beiral: 0 })); t('laje em L: platibanda na volta de fora, 36 m', perto(qtd(cobre(lajes), 'platibanda'), 36), qtd(cobre(lajes), 'platibanda'));
  // garagem de laje encostada no pavimento de cima: ali já existe parede
  const ret = (y) => [P('n' + y, [0, 0], [8, 0]), P('l' + y, [8, 0], [8, y]), P('s' + y, [8, y], [0, y]), P('o' + y, [0, y], [0, 0])], b = novaCasa().niveis[0], gar = { ...cobre([{ x: -0.075, y: 6.075, w: 8.15, d: 3, tipo: 'laje', incl: 2, beiral: 0 }], { paredes: ret(9) }).niveis[0], laje: 'trelicada' };
  t('platibanda não encosta no andar de cima', perto(qtd({ ...novaCasa(), niveis: [gar, { ...b, id: 'cima', paredes: ret(6) }] }, 'platibanda'), 8.15 + 3 + 3), qtd({ ...novaCasa(), niveis: [gar, { ...b, id: 'cima', paredes: ret(6) }] }, 'platibanda'));
  // laje com platibanda numa casa sem laje: a laje entra na conta; com laje no pavimento, não repete
  const plana = (laje) => cobre([{ tipo: 'laje', incl: 2, beiral: 0 }], { laje }); t('telhado de laje traz a laje quando não há', perto(qtd(plana('nenhuma'), 'laje_trelicada'), 48) && qtd(plana('trelicada'), 'laje_trelicada') === 0, qtd(plana('nenhuma'), 'laje_trelicada'));
}
/* Contas à mão: escada de 2,82 m com 16 espelhos de 17,6 cm e piso de 27,8 cm */
{
  const e = (tipo) => com({ laje: 'trelicada', escadas: [{ id: 'e', p: [2, 2], w: 0.9, tipo, rot: 0 }] }), passo = Math.hypot(0.2775, 0.17625), tri = (0.2775 * 0.17625) / 2, reta = 15 * (passo * 0.12 + tri) * 0.9, u = 14 * (passo * 0.12 + tri) * 0.9 + 0.9 * 1.9 * 0.12;
  t('escada reta: 15 degraus de concreto sobre a laje inclinada', perto(qtd(e('reta'), 'concreto'), reta * 1.05, 0.001), [qtd(e('reta'), 'concreto') / 1.05, reta]);
  t('escada em U: 14 degraus e o patamar', perto(qtd(e('U'), 'concreto'), u * 1.05, 0.001), [qtd(e('U'), 'concreto') / 1.05, u]);
  t('guarda-corpo acompanha os degraus', perto(qtd(e('reta'), 'corrimao'), 15 * passo) && perto(qtd(e('U'), 'corrimao'), 14 * passo), [qtd(e('reta'), 'corrimao'), 15 * passo]);
  t('forma: fundo, laterais, espelhos e patamar', perto(qtd(e('reta'), 'forma'), 15 * passo * 1.26 + 15 * 0.17625 * 0.9) && perto(qtd(e('U'), 'forma'), 14 * passo * 1.26 + 15 * 0.17625 * 0.9 + 0.9 * 1.9), [qtd(e('reta'), 'forma'), qtd(e('U'), 'forma')]);
  // o buraco: 4,1625 × 0,90 m sai do teto de baixo e do piso de cima, como já saía da laje
  const cx = caixa.map((p) => ({ ...p, a: [p.a[0] * 2, p.a[1] * 2], b: [p.b[0] * 2, p.b[1] * 2] })), nv = (id, x) => sincronizar({ ...novaCasa().niveis[0], id, laje: 'trelicada', paredes: cx.map((p) => ({ ...p, id: id + p.id })), ...x }), sob = (es) => ({ ...novaCasa(), niveis: [nv('a', { escadas: es }), nv('b')] }), com1 = sob([{ id: 'e', p: [4, 3], w: 0.9, tipo: 'reta', rot: 0 }]), furo = 4.1625 * 0.9;
  t('o buraco da escada sai do piso de cima e do teto de baixo', ['contrapiso', 'forro_laje', 'laje_trelicada'].every((i) => perto(qtd(sob([]), i) - qtd(com1, i), furo)) && perto(qtd(sob([]), 'lastro'), qtd(com1, 'lastro')), ['contrapiso', 'forro_laje', 'laje_trelicada'].map((i) => qtd(sob([]), i) - qtd(com1, i)));
  t('escada do lado de fora não fura a laje', perto(qtd(sob([{ id: 'e', p: [12, 3], w: 0.9, tipo: 'reta', rot: 0 }]), 'laje_trelicada'), qtd(sob([]), 'laje_trelicada')));
}
/* Planilha que sai: texto não vira fórmula, número continua número */
{
  const extras = ['=1+1', '+55 11', '-desconto', '@SUM(A1)', '\tcom tabulação', '\rcom retorno', 'fim; com "aspas"', '-12,5'].map((x) => ({ t: x, qty: 1, unit: 'un', price: 10 })), csv = orcamentoCSV({ ...cheia(), extras, margin: -10 }), Geral = csv.split('\n').filter((l) => l.startsWith('Geral'));
  t('texto com cara de fórmula ganha apóstrofo', ["'=1+1", "'+55 11", "'-desconto", "'@SUM(A1)", '"\'\tcom tabulação"', '"\'\rcom retorno"'].every((x) => csv.includes(`;${x};`)), Geral);
  t('número negativo continua número', csv.includes(';-12,5;') && /;Margem \(-10%\);;;;;-\d+,\d\d$/m.test(csv), Geral);
  t('separador e aspas dentro do texto', csv.includes(';"fim; com ""aspas""";'), Geral);
}
/* Planilha que volta: como o Excel e o Google Planilhas salvam */
{
  const casa = cheia(), cab = ['codigo', 'item', 'unidade', 'material', 'mao_de_obra'], lin = ['bloco14', 'Bloco de 14, "comum"', 'un.', '1.500,00', '2,50'];
  const salva = (s, ...rs) => rs.map((r) => r.map((c) => (/["\n]/.test(c) || c.includes(s) ? `"${c.replace(/"/g, '""')}"` : c)).join(s)).join('\n'), le = (x) => { const r = lerPrecosCSV(x, casa); return [r.mudou, r.prices.bloco14, r.prices['bloco14:mo']]; };
  const veio = (nome, x, quer = [2, 1500, 2.5]) => t('volta da planilha: ' + nome, le(x).every((v, i) => v === quer[i]), le(x));
  veio('vírgula e aspas', salva(',', cab, lin)); veio('tabulação', salva('\t', cab, lin)); veio('ponto e vírgula', salva(';', cab, lin));
  veio('BOM e fim de linha do Windows', '\uFEFF' + salva(',', cab, lin).replace(/\n/g, '\r\n'));
  veio('quebra de linha dentro das aspas', salva(',', cab, ['bloco9', 'Bloco\nde 9', 'un.', '', ''], ['bloco14', 'Bloco\nde 14; comum', 'un.', '1.500,00', '2,50']));
  veio('colunas trocadas e sem a do nome', salva(',', ['mao_de_obra', 'codigo', 'material'], ['2,50', 'bloco14', '1.500,00']));
  veio('cabeçalho reescrito e uma linha em cima', salva(';', ['Preços da obra', '', ''], ['Código', 'Mão de obra', 'Material (R$)'], ['bloco14', '2,50', '1.500,00']));
  veio('só a coluna do material', salva(';', ['codigo', 'material'], ['bloco14', '3,75']), [1, 3.75, undefined]);
  veio('sem cabeçalho vale a posição', salva(',', lin));
  const tabela = [cab, ...Object.entries(INSUMOS).map(([id, i]) => { const l = precosCSV(casa).split('\n').find((x) => x.startsWith(id + ';')).split(';'); return [id, i.t, i.un, ...l.slice(-2)]; })];
  t('vai e volta sem mudar nada', [';', ',', '\t'].every((s) => lerPrecosCSV(salva(s, ...tabela), casa).mudou === 0) && lerPrecosCSV(precosCSV(casa), casa).mudou === 0);
  const n = (x) => lerPrecosCSV(`${cab.join(';')}\nbloco14;Bloco;un.;${x};`, casa), certos = [['1.500', 1500], ['12.500', 12500], ['1.234.567', 1234567], ['1.500,50', 1500.5], ['1500,5', 1500.5], ['1500', 1500], ['15.5', 15.5], ['1.25', 1.25], ['0.125', 0.125], ['R$ 1.500,00', 1500], ['R$\u00a01.500', 1500], ['2 500,00', 2500], ['0', 0]];
  t('número escrito à brasileira', certos.every(([x, v]) => n(x).prices.bloco14 === v), certos.map(([x]) => [x, n(x).prices.bloco14]));
  const nada = ['', 'abc', '12 reais', '5%', '1e5', '1.2.3', '1,234.50', ',', 'R$', '-5', '-1.500,00', '=1+1', "'=1+1", 'Infinity', '0x10'];
  t('texto, vazio e negativo não mexem no preço', nada.every((x) => n(x).mudou === 0 && n(x).prices.bloco14 === undefined), nada.filter((x) => n(x).mudou));
}
/* Casas prontas, peça por peça: a soma é o total e o que se vê tem preço */
for (const m of MODELOS_CASA) for (const moveis of [false, true]) {
  const h = m.faz(), casa = { ...h, incl: { ...h.incl, moveis } }, o = orcar(casa), soma = [...o.porPeca.values()].reduce((s, c) => s + c.total, 0);
  // Sem preço de propósito: limite aberto não é parede, vaso e pia vêm no kit do cômodo, carro não é da obra.
  const pecas = casa.niveis.flatMap((n) => [...n.paredes.filter((p) => p.tipo !== 'aberto'), ...n.aberturas, ...n.comodos, ...n.pilares, ...n.vigas, ...n.escadas, ...n.telhados, ...n.moveis.filter((q) => moveis && !['vaso', 'pia', 'carro'].includes(q.tipo))]), zero = pecas.filter((p) => !(custoDaPeca(o, p.id).total > 0)).map((p) => p.tipo ?? p.nome);
  t(`${m.nome}${moveis ? ' com móveis' : ''}: soma das peças é o total e nenhuma sai de graça`, perto(soma, o.total) && !zero.length, [soma, o.total, zero]);
}
/* Louça solta: a que o cômodo não inclui, ou em dobro, tem custo próprio. A hidráulica do cômodo já traz uma de cada. */
{
  const casa = modelo('dois'), n = casa.niveis[0], em = (uso) => C.ambientes(n).find((a) => a.c.uso === uso).f.c, T = (h) => orcar(h).total, poe = (tipo, p, h = casa) => ({ ...h, niveis: h.niveis.map((q, i) => (i ? q : { ...q, moveis: [...q.moveis, { id: 'x' + q.moveis.length, tipo, p, w: C.MOVEIS[tipo].w, d: C.MOVEIS[tipo].d, rot: 0 }] })) }), un = (id) => INSUMOS[id].mat + INSUMOS[id].mo;
  for (const tipo of ['pia', 'vaso', 'chuveiro']) {
    const custa = un('louca_' + tipo) + un('ponto_agua') + un('ponto_esgoto'), sobe = (p, h = casa) => T(poe(tipo, p, h)) - T(h);
    t(`${tipo} na sala soma louça e pontos`, perto(sobe(em('sala')), custa, 1), [sobe(em('sala')), custa]); t(`${tipo} no quintal também`, perto(sobe([-6, 3]), custa, 1), sobe([-6, 3])); t(`${tipo} a mais no banheiro também`, perto(sobe(em('banheiro')), custa, 1), sobe(em('banheiro')));
    t(`${tipo}: com a hidráulica fora da conta, nada`, perto(sobe(em('sala'), { ...casa, incl: { ...casa.incl, hidraulica: false } }), 0, 0.01));
    const h = poe(tipo, em('sala')), o = orcar(h), id = h.niveis[0].moveis.at(-1).id; t(`${tipo} na sala: o custo está na peça`, perto(custoDaPeca(o, id).total, custa, 1) && custoDaPeca(o, id).linhas.length === 3, custoDaPeca(o, id));
  }
  const vazia = { ...casa, niveis: casa.niveis.map((q) => ({ ...q, moveis: [] })) }, uma = poe('pia', em('banheiro'), vazia), duas = poe('pia', em('banheiro'), uma); t('a primeira pia do banheiro já está na conta, a segunda não', perto(T(uma), T(vazia), 0.01) && T(duas) - T(uma) > 1000, [T(vazia), T(uma), T(duas)]); t('vaso na cozinha não vem na conta dela', T(poe('vaso', em('cozinha'), vazia)) - T(vazia) > 800);
  const k = { ...C.novaCasa(), niveis: [C.nivelDeComodos([{ nome: 'Cozinha', x: 0, y: 0, w: 3, d: 3, junto: ['Sala'] }, { nome: 'Sala', x: 3, y: 0, w: 4, d: 3 }])] }; t('cozinha aberta para a sala: a pia vale em qualquer lado', perto(T(poe('pia', [5, 1.5], k)), T(k), 0.01) && T(poe('pia', [5, 1.5], poe('pia', [1.5, 1.5], k))) - T(k) > 1000, [T(k), T(poe('pia', [5, 1.5], k))]);
}
/* Telhado do térreo encostado no pavimento de cima: termina na parede dele, sem beiral, sem oitão e sem calha daquele lado. */
{
  const terreo = C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 8, d: 6 }, { nome: 'Varanda', x: 0, y: 6, w: 8, d: 3 }]), cima = C.nivelDeComodos([{ nome: 'Quarto', x: 0, y: 0, w: 8, d: 6 }], { nome: 'Superior' }), acima = C.analisar(cima.paredes).fora.map((f) => f.poly);
  const com = (tipo, eixo) => { const n = C.telhadoAutomatico({ ...terreo, laje: 'trelicada' }, { tipo, telha: 'ceramica', incl: 30, beiral: 0.6 }, cima); return { ...n, telhados: n.telhados.map((t) => ({ ...t, ...(eixo ? { eixo } : {}) })) }; }, casa = (n) => ({ ...C.novaCasa(), niveis: [n, cima] });
  for (const [tipo, eixo] of [['uma', 'x'], ['duas', 'x'], ['duas', 'y'], ['quatro', 'x']]) {
    const n = com(tipo, eixo), pt = n.telhados[0], r = C.comBeiral(pt, acima), a = C.areaTelhado(n.telhados, acima), borda = Math.max(...acima.flat().map((p) => p[1])), o = orcar(casa(n)), usa = (id) => custoDaPeca(o, pt.id).linhas.find((l) => l.id === id)?.qtd ?? 0;
    t(`telhado ${tipo}/${eixo} encostado: não passa para dentro do andar de cima`, n.telhados.length === 1 && r.y >= borda - 0.08 && perto(r.y + r.d, pt.y + pt.d + 0.6, 0.01) && perto(r.w, pt.w + 1.2, 0.01), [r, borda]); t(`telhado ${tipo}/${eixo} encostado: a área paga é a que se vê`, perto(a.planta, r.w * r.d, 0.01), [a.planta, r.w * r.d]);
    // Onde a água desce, há calha, mesmo contra a parede de cima. Na ponta encostada nela, não.
    const calha = { 'uma/x': r.w, 'duas/x': 2 * r.w, 'duas/y': 2 * r.d, 'quatro/x': 2 * r.w + 2 * r.d }[`${tipo}/${eixo}`]; t(`telhado ${tipo}/${eixo} encostado: calha onde a água desce`, perto(usa('calha'), calha, 0.05), [usa('calha'), calha]);
    if (eixo === 'y') t('duas águas de topo para a parede: um oitão só', C.pontasLivres(pt, n.telhados, acima).join() === 'false,true', C.pontasLivres(pt, n.telhados, acima));
  }
  const so = C.telhadoAutomatico(terreo, { tipo: 'duas', telha: 'ceramica' }); t('sem andar em cima, o beiral dá a volta', C.areaTelhado(so.telhados).planta === C.areaTelhado(so.telhados, []).planta && C.comBeiral(so.telhados[0]).d === so.telhados[0].d + 1.2);
}
/* Catálogo: o preço de cada item é o que o total sobe quando ele entra na casa de dois quartos */
{
  const casa = modelo('dois'), n = casa.niveis[0], poe = (x, h = casa) => ({ ...h, niveis: h.niveis.map((q, i) => (i ? q : { ...q, ...x })) }), T = (h) => orcar(h).total;
  const igual = (nome, preco, sobe, folga = 0.1) => t(`catálogo: ${nome}`, Math.abs(sobe - preco) <= Math.abs(preco) * folga, [preco, sobe]);
  for (const tipo of Object.keys(C.PAREDES).filter((k) => k !== 'aberto')) igual('parede ' + tipo, precoPeca(casa, 'parede', tipo).v, (T(poe(C.inserirParede(n, [2, 4.3], [2, 8.1], tipo))) - T(casa)) / (3.8 * (tipo === 'muro' ? 2 : n.h)));
  // Louça: o preço do catálogo é o de pôr no banheiro a que falta nele.
  const mob = { ...casa, incl: { ...casa.incl, moveis: true } }, wc = C.ambientes(n).find((a) => a.c.uso === 'banheiro').f, louca = ['pia', 'vaso', 'chuveiro'];
  for (const [k, m] of Object.entries(C.MOVEIS)) { const eLouca = louca.includes(k), sem = eLouca ? poe({ moveis: n.moveis.filter((x) => !(x.tipo === k && C.dentroDe(x.p, wc.poly))) }, mob) : mob; igual('móvel ' + k, precoPeca(casa, 'movel', k).v, T(poe({ moveis: [...sem.niveis[0].moveis, { id: 'x', tipo: k, p: eLouca ? wc.c : [2, 6], w: m.w, d: m.d, rot: 0 }] }, mob)) - T(sem), 0.001); }
  // Porta e janela: o preço é o da peça. O total sobe menos porque a parede deixa de gastar bloco, reboco, pintura e rodapé no vão.
  const na = n.paredes.find((p) => p.tipo === 'bloco14' && C.compDe(p) > 4 && Math.abs(p.a[1]) < 0.01).id, sem = poe({ aberturas: [] });
  for (const [g, ms] of [['porta', C.PORTAS], ['janela', C.JANELAS]]) for (const k of Object.keys(ms)) { const o = { ...C.novaAbertura(na, 2, k), id: 'x' }, h = poe({ aberturas: [o] }); igual(`${g} ${k}`, precoPeca(casa, g, k).v, custoDaPeca(orcar(h), 'x').total, 0.001); t(`catálogo: ${g} ${k} poupa parede`, T(h) - T(sem) < precoPeca(casa, g, k).v); }
  const nu = poe({ telhados: [], laje: 'nenhuma' }), cob = (h, op) => { const x = telhadoAutomatico(h.niveis[0], op); return (T(poe(x, h)) - T(h)) / C.areaTelhado(x.telhados).planta; };
  for (const k of Object.keys(C.TELHAS)) for (const tipo of ['duas', 'quatro']) igual(`telha ${k}, ${tipo} águas`, precoPeca(casa, 'telhado', k).v, cob(nu, { tipo, telha: k }));
  const comLaje = { ...nu, niveis: [{ ...nu.niveis[0], laje: 'trelicada' }] }; igual('laje com platibanda, com a laje junto', precoPeca(nu, 'telhado', 'laje').v, cob(nu, { tipo: 'laje' })); igual('laje com platibanda, sobre laje pronta', precoPeca(comLaje, 'telhado', 'laje').v, cob(comLaje, { tipo: 'laje' }));
  // No sobrado o pilar leva a sapata maior, e a escada é a do pé-direito e da laje de lá.
  const sob = modelo('sobrado'), s0 = sob.niveis[0], semEsc = poe({ escadas: [] }, sob); igual('pilar no sobrado', precoPeca(sob, 'pilar', '').v, T(poe({ pilares: [...s0.pilares, { id: 'x', p: [2, 6], w: 0.14, d: 0.26 }] }, sob)) - T(sob), 0.001); igual('pilar na casa térrea', precoPeca(casa, 'pilar', '').v, T(poe({ pilares: [...n.pilares, { id: 'x', p: [2, 6], w: 0.14, d: 0.26 }] })) - T(casa), 0.001);
  for (const tipo of ['reta', 'U']) igual('escada ' + tipo, precoPeca(sob, 'escada', tipo).v, custoDaPeca(orcar(poe({ escadas: [{ id: 'x', p: [2, 6], w: 0.9, tipo, rot: 0 }] }, semEsc)), 'x').total, 0.001);
  const alta = (h) => ({ ...casa, niveis: [{ ...n, h }] }), par = (h) => (T(poe(C.inserirParede({ ...n, h }, [2, 4.3], [2, 8.1], 'bloco9'), alta(h))) - T(alta(h))) / (3.8 * h); igual('parede com pé-direito de 4 m', precoPeca(alta(4), 'parede', 'bloco9').v, par(4), 0.04);
}
/* Esticar de 5 em 5 cm, de 1 a 20 m: o valor nunca pula mais que um pilar */
{
  let s = 20260727; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), um = (v) => v[Math.floor(r() * v.length)], pior = { v: 0 };
  const limite = precoPeca(novaCasa(), 'pilar', '').v, estica = (nome, de, faz) => { let antes = null; for (let k = Math.round(de * 20); k <= 400; k++) { const L = k / 20, v = orcar({ ...novaCasa(), niveis: [{ ...novaCasa().niveis[0], ...faz(L) }] }).total, d = antes == null ? 0 : Math.abs(v - antes); if (d > pior.v) Object.assign(pior, { v: d, nome, L }); antes = v; } };
  for (let i = 0; i < 3; i++) {
    const g = r() * Math.PI, gira = ([x, y]) => [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g)], tipo = um(['bloco14', 'bloco9', 'macico', 'drywall']), a = 2 + r() * 5, b = 2 + r() * 3, viga = 1 + r() * 9, solta = um(['bloco14', 'muro', 'drywall', 'vidro', 'macico']);
    const reta = (L, x = {}) => ({ vigas: [{ id: 'v', a: gira([0, 0]), b: gira([viga, 0]), h: 0.35 }], aberturas: [{ id: 'j', parede: 'p', pos: a / 2, tipo: 'janela', modelo: 'correr2', w: 1.2, h: 1, peit: 1.1 }], ...x, paredes: [P('p', gira([0, 0]), gira([L, 0]), tipo), ...(x.paredes ?? [])] });
    estica(`${solta} solta`, 1, (L) => ({ paredes: [P('p', gira([0, 0]), gira([L, 0]), solta)] }));
    // A parede passa do cômodo; e o cômodo inteiro cresce com ela.
    const em = (L) => [P('l', gira([L, 0]), gira([L, b])), P('s', gira([L, b]), gira([0, b])), P('o', gira([0, b]), gira([0, 0]))];
    estica(`${tipo} que passa do cômodo de ${a.toFixed(2)} m`, a + 0.1, (L) => reta(L, { paredes: em(a) }));
    estica(`cômodo de ${tipo} que cresce`, 1, (L) => sincronizar({ ...novaCasa().niveis[0], ...reta(L, { paredes: em(L), aberturas: [] }) }));
  }
  t('esticar não dá salto', pior.v < limite, { pior, limite });
}

/* Quantidade na tela: o que se compra por peça aparece inteiro, para cima; a conta segue exata. */
{
  const h = modelo('tres'), o = orcar(h), b = o.linhas.find((l) => l.id === 'bloco14'), pt = (v) => v.toLocaleString('pt-BR');
  t('bloco aparece inteiro, para cima', !Number.isInteger(b.qtd) && qtdTexto(b) === pt(Math.ceil(b.qtd)), [b.qtd, qtdTexto(b)]);
  t('a conta e a planilha baixada usam o valor exato', perto(b.total, b.qtd * (b.mat + b.mo), 0.01) && orcamentoCSV(h).includes(`;${b.qtd.toFixed(2).replace('.', ',')};un;`));
  t('metro continua com casas', qtdTexto({ id: 'reboco', qtd: 1234.567, un: 'm²' }) === '1.234,57' && qtdTexto({ id: 'reboco', qtd: 12, un: 'm²' }) === '12');
  t('peça certa não ganha uma a mais', qtdTexto({ id: 'porta', qtd: 7.0000001, un: 'un' }) === '7' && qtdTexto({ id: 'porta', qtd: 7, un: 'un' }) === '7');
  t('item da pessoa fica como ela escreveu', qtdTexto({ id: 'extra:0', qtd: 1.5, un: 'un' }) === '1,5');
}
/* Preço do catálogo no andar de cima: parede e pilar lá não têm baldrame nem sapata, e o cartão tem de dizer o que a peça custa ali. */
{
  const { nivelDeComodos, inserirParede, novaAbertura } = C, uma = nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 8, d: 6 }]), casa = { ...novaCasa(), niveis: [uma, { ...nivelDeComodos([{ nome: 'Quarto', x: 0, y: 0, w: 8, d: 6 }]), nome: 'Superior', h: 2.6 }] };
  for (const ni of [0, 1]) {
    const n = casa.niveis[ni], poe = (m) => ({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? m : x)) }), onde = ni ? 'no andar de cima' : 'no térreo';
    for (const tipo of ['bloco14', 'drywall']) { const m = inserirParede(n, [4, 0], [4, 6], tipo), w = m.paredes.find((q) => !n.paredes.some((y) => y.id === q.id)), real = custoDaPeca(orcar(poe(m)), w.id).total / (6 * n.h), v = precoPeca(casa, 'parede', tipo, ni).v; t(`${onde}, o cartão da parede ${tipo} diz o que ela custa`, Math.abs(v - real) < real * 0.02, [v, real]); }
    const pilar = { id: 'px', p: [4, 3], w: 0.14, d: 0.26 }, real = custoDaPeca(orcar(poe({ ...n, pilares: [pilar] })), 'px').total, v = precoPeca(casa, 'pilar', '', ni).v; t(`${onde}, o cartão do pilar diz o que ele custa`, Math.abs(v - real) < real * 0.02, [v, real]);
    const o = novaAbertura(n.paredes[0].id, 4, 'interna'), dr = custoDaPeca(orcar(poe({ ...n, aberturas: [o] })), o.id).total, dv = precoPeca(casa, 'porta', 'interna', ni).v; t(`${onde}, o cartão da porta diz o que ela custa`, Math.abs(dv - dr) < dr * 0.02, [dv, dr]);
  }
}
/* Porta e janela fora da medida padrão: custa mais ou menos, mas continua sendo uma. */
{
  const h = modelo('dois'), n = h.niveis[0], de = (c, id) => orcar(c).linhas.find((l) => l.id === id), quantas = (m) => String(n.aberturas.filter((o) => o.modelo === m).length), troca = (m, x) => ({ ...h, niveis: [n.aberturas.filter((o) => o.modelo === m).reduce((a, o) => mudarPeca(a, o.id, x), n)] });
  const larga = { ...h, niveis: [mudarPeca(n, n.aberturas.find((o) => o.modelo === 'interna').id, { w: 0.9 })] }, L = de(larga, 'porta_interna');
  t('uma porta mais larga encarece e a contagem não muda', qtdTexto(L) === quantas('interna') && L.total > de(h, 'porta_interna').total * 1.03, [quantas('interna'), qtdTexto(L)]);
  t('na peça, a porta mais larga é uma', qtdTexto(custoDaPeca(orcar(larga), larga.niveis[0].aberturas.find((o) => o.w === 0.9).id).linhas.find((l) => l.id === 'porta_interna')) === '1');
  for (const w of [0.6, 2]) { const l = de(troca('correr2', { w }), 'janela_correr2'); t(`janelas de ${w} m contam certo`, qtdTexto(l) === quantas('correr2'), [quantas('correr2'), qtdTexto(l)]); }
  t('piscina grande continua sendo uma', qtdTexto(de({ ...h, incl: { ...h.incl, moveis: true }, niveis: [{ ...n, moveis: [{ id: 'x', tipo: 'piscina', p: [20, 6], w: 8, d: 4, rot: 0 }] }] }, 'movel_piscina')) === '1');
  // Na planilha baixada, quantidade × preço de cada linha fecha com o total dela.
  const num = (x) => Number(x.replace(/\./g, '').replace(',', '.')), abre = orcamentoCSV(larga).split('\n').slice(1).map((r) => r.split(';')).filter((r) => r[0]).filter((r) => Math.abs(num(r[2]) * (num(r[4]) + num(r[5])) - num(r[6])) > 0.02 + num(r[2]) * 0.01 + (num(r[4]) + num(r[5])) * 0.006);
  t('planilha: quantidade × preço = total em cada linha', !abre.length && orcamentoCSV(larga).includes(`;${quantas('interna')},00;un;`), abre);
}
/* Fundação: cada pavimento a mais pesa no chão, seja qual for o tipo. */
for (const fundacao of ['baldrame', 'estacas', 'radier']) {
  const c1 = { ...modelo('dois'), fundacao }, c2 = novoPavimento(c1), c3 = novoPavimento(c2), F = (c) => orcar(c).etapas.find((e) => e.etapa === 'Fundação').total;
  t(`fundação com ${fundacao} cresce com o segundo e o terceiro pavimento`, F(c2) > F(c1) * 1.1 && F(c3) > F(c2) * 1.1, [F(c1), F(c2), F(c3)].map(Math.round));
}
/* Baixar uma parede nunca encarece: a viga passa em cima dela do mesmo jeito. */
{
  const h = modelo('dois'), n = h.niveis[0], T = (p, x) => orcar({ ...h, niveis: [mudarPeca(n, p, { h: x })] }).total, sobe = [];
  for (const p of n.paredes.filter((q) => q.tipo !== 'aberto')) { let antes = orcar(h).total; for (const a of [2.69, 2.65, 2.6, 2.4, 2.2]) { const v = T(p.id, a); if (v > antes + 0.01) sobe.push([p.id, a, Math.round(v - antes)]); antes = v; } }
  t('baixar a parede nunca aumenta o total', !sobe.length, sobe);
}
/* Dois andares sem laje no meio: a conta fica menor do que a obra, e a pessoa precisa saber. */
{
  const s = modelo('sobrado'), sem = { ...s, niveis: s.niveis.map((n, i) => (i ? n : { ...n, laje: 'nenhuma' })) }, A = (c) => avisosDaCasa(c).find((x) => x.id === 'sem-laje');
  t('sem laje entre os andares avisa e oferece resolver', A(sem)?.ni === 0 && A(sem).acao === 'laje' && /laje/i.test(A(sem).t), A(sem)); t('sobrado com laje e casa térrea sem laje não avisam', !A(s) && !A({ ...modelo('dois'), niveis: modelo('dois').niveis.map((n) => ({ ...n, laje: 'nenhuma' })) }));
}
/* Planilhas: margem quebrada inteira, e um jeito só de escrever número em qualquer moeda. */
{
  const h = modelo('dois'), fmt = (c) => orcamentoNoQuadro(c).split('\n').slice(1).flatMap((r) => r.split(';').filter((_, i) => i === 2 || i === 4)).map((x) => x.replace('*', '')).filter(Boolean);
  for (const [m, quer] of [[12.5, '12,5'], [0.5, '0,5'], [10, '10']]) t(`margem de ${quer}% aparece assim na planilha`, orcamentoCSV({ ...h, margin: m }).includes(`;Margem (${quer}%);`) && orcamentoNoQuadro({ ...h, margin: m }).includes(`;Margem ${quer}%;`));
  for (const currency of ['BRL', 'USD', 'EUR']) { const ruim = fmt({ ...h, currency }).filter((x) => !/^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(x)); t(`planilha do quadro em ${currency}: números à brasileira`, !ruim.length && fmt({ ...h, currency }).length > 60, ruim.slice(0, 6)); }
}
/* A laje que veio com a platibanda sai com ela, mesmo depois de fechar e abrir. A que a pessoa escolheu, fica. */
{
  const M = await import('../src/data/casaModelos.ts'), T = (c) => Math.round(orcar(c).total), c = modelo('dois'), n = c.niveis[0], tl = n.telhados[0], op = { tipo: tl.tipo, telha: tl.telha, incl: tl.incl, beiral: tl.beiral };
  const poe = (x) => ({ ...c, niveis: [x] }), guarda = (x) => C.normCasa(JSON.parse(JSON.stringify(x))), plati = guarda(poe(M.cobrir(n, { tipo: 'laje' }))), volta = poe(M.cobrir(plati.niveis[0], op));
  t('platibanda traz a laje', plati.niveis[0].laje === 'trelicada'); t('voltar para a telha devolve o valor, com o projeto fechado no meio', volta.niveis[0].laje === 'nenhuma' && T(volta) === T(c), [T(c), T(plati), T(volta)]);
  const sua = guarda(poe(C.comLaje(plati.niveis[0], 'trelicada'))); t('a laje escolhida pela pessoa fica quando ela volta para a telha', M.cobrir(sua.niveis[0], op).laje === 'trelicada'); const ja = guarda(poe(M.cobrir(C.comLaje(n, 'trelicada'), { tipo: 'laje' }))); t('a laje que já existia também fica', M.cobrir(ja.niveis[0], op).laje === 'trelicada');
  const alto = C.novoPavimento(plati), desce = C.removerPavimento(alto); t('com um pavimento em cima a laje vira o piso dele e fica', alto.niveis[0].laje === 'trelicada' && M.cobrir(alto.niveis[0], op, alto.niveis[1]).laje === 'trelicada', alto.niveis.map((x) => x.laje)); t('tirado o pavimento, ela volta a sair com a platibanda', M.cobrir(desce.niveis[0], op).laje === 'nenhuma', desce.niveis.map((x) => [x.laje, x.lajeAuto]));
}
/* Parede no andar de cima passando sobre o vão da escada: cada cômodo perde só a parte dele do vão. */
{
  const c = modelo('sobrado'), e = c.niveis[0].escadas[0], q = C.caixaDaEscada(e, C.alturaDaEscada(c, 0)), [x0, x1, y0, y1] = [0, 1].flatMap((k) => [Math.min(...q.map((p) => p[k])), Math.max(...q.map((p) => p[k]))]), n = c.niveis[1], hall = C.ambientes(n).find((a) => C.dentroDe([(x0 + x1) / 2, (y0 + y1) / 2], a.f.poly)).f.poly, xs = hall.map((p) => p[0]), ys = hall.map((p) => p[1]);
  const com = (a, b) => ({ ...c, niveis: [c.niveis[0], C.inserirParede(n, a, b, 'bloco9')] }), casos = { inteiro: c, 'parede deitada': com([Math.min(...xs) - 0.06, y0 + (y1 - y0) * 0.35], [Math.max(...xs) + 0.06, y0 + (y1 - y0) * 0.35]), 'parede em pé': com([x0 + (x1 - x0) * 0.62, Math.min(...ys) - 0.06], [x0 + (x1 - x0) * 0.62, Math.max(...ys) + 0.06]) };
  for (const [nome, d] of Object.entries(casos)) {
    // O vão de cada cômodo, medido em quadradinhos de 2 cm, sem usar o recorte da conta.
    const vao = (f) => { let s = 0; for (let x = x0 + 0.01; x < x1; x += 0.02) for (let y = y0 + 0.01; y < y1; y += 0.02) if (C.naFace([x, y], f)) s += 0.0004; return s; }, ls = levantar(d), errados = C.ambientes(d.niveis[1]).flatMap(({ c: k, f }) => { const paga = ls.filter((l) => l.peca === k.id && l.insumo === 'contrapiso').reduce((s, l) => s + l.qtd, 0), quer = f.area - vao(f); return Math.abs(paga - quer) > 0.06 ? [[k.nome, +paga.toFixed(2), +quer.toFixed(2)]] : []; });
    t(`vão da escada com ${nome}: cada cômodo de cima paga o piso que tem`, !errados.length, errados);
    const laje = ls.filter((l) => l.peca === 'laje:' + d.niveis[0].id && /^laje_/.test(l.insumo)).reduce((s, l) => s + l.qtd, 0), quer = C.areasDoNivel(d.niveis[0]).construida - (x1 - x0) * (y1 - y0); t(`vão da escada com ${nome}: a laje perde o vão inteiro`, Math.abs(laje - quer) < 0.05, [laje, quer]);
  }
}
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-custo: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
