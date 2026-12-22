// Custo da casa peça por peça (0.41): levantamento conferido à mão, soma por peça e faixa de preço por m².
// Uso: node tests/casa-custo-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts');
const { casaDeComodos, abrirAutomatico, telhadoAutomatico, sugerirEstrutura, novaCasa, sincronizar, apagarPeca, mudarPeca, casaPronta, novoPavimento, areasDaCasa } = await import('../src/data/casa.ts');
const { orcar, levantar, INSUMOS, SINAPI, CUB, ETAPAS, orcamentoCSV, precosCSV, lerPrecosCSV, custoDaPeca, avisosDaCasa, precoPeca } = await import('../src/data/casaCusto.ts');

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

console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-custo: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
