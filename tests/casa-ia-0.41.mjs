// A IA e o projeto de casa (0.41): as opções da ferramenta são as do app, o pedido vira casa e a edição não perde o que a pessoa fez.
// Uso: node tests/casa-ia-0.41.mjs
import { createRequire, registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts'), M = await import('../src/data/casaModelos.ts'), K = await import('../src/data/casaCusto.ts');
const { TOOLS } = createRequire(import.meta.url)('../electron/tools.cjs');
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const acha = (o, nome) => { if (!o || typeof o !== 'object') return null; if (o.casa?.properties?.pavimentos) return o.casa; for (const v of Object.values(o)) { const r = acha(v, nome); if (r) return r; } return null; };
const casa = acha(TOOLS), P = casa?.properties ?? {};
t('a ferramenta tem o projeto de casa', !!casa);
const igual = (nome, lista, aceita) => t(`opções de ${nome} são as do app`, JSON.stringify([...(lista ?? [])].sort()) === JSON.stringify([...aceita].sort()), [lista, aceita]);
igual('telha', P.telha?.enum, Object.keys(C.TELHAS)); igual('telhado', P.telhado?.enum, [...Object.keys(C.TELHADOS), 'nenhum']); igual('padrão', P.padrao?.enum, Object.keys(C.PADROES)); igual('região', P.regiao?.enum, Object.keys(C.REGIOES)); igual('fundação', P.fundacao?.enum, Object.keys(C.FUNDACOES));
igual('modelo', P.modelo_casa?.enum, M.MODELOS_CASA.map((m) => m.id)); igual('uso', P.comodos?.items.properties.uso.enum, Object.keys(C.USOS)); igual('piso', P.comodos?.items.properties.piso.enum, Object.keys(C.PISOS)); igual('abertura', P.aberturas?.items.properties.tipo.enum, [...Object.keys(C.PORTAS), ...Object.keys(C.JANELAS)]);
const nova = M.casaDeSpec({ titulo: 'Casa da praia', telhado: 'quatro', comodos: [{ nome: 'Sala', x_m: 0, y_m: 3, largura_m: 5, fundo_m: 4 }, { nome: 'Quarto', x_m: 0, y_m: 0, largura_m: 3, fundo_m: 3 }, { nome: 'Banheiro', x_m: 3, y_m: 0, largura_m: 2, fundo_m: 3 }], aberturas: [{ comodo: 'Sala', lado: 'sul', tipo: 'correr', largura_m: 2 }] });
t('o pedido vira casa com três cômodos, porta de vidro na frente e telhado', C.ambientes(nova.niveis[0]).length === 3 && nova.niveis[0].aberturas.some((o) => o.modelo === 'correr') && nova.niveis[0].telhados[0]?.tipo === 'quatro', nova.niveis[0].aberturas.map((o) => o.modelo));
t('sai com custo', K.orcar(nova).total > 40000, K.orcar(nova).total);
const n = nova.niveis[0], w = n.paredes.find((p) => p.a[0] === p.b[0] && p.a[0] > 4.9), mexida = { ...nova, niveis: [C.moverParede(n, w.id, [1, 0])] };
const depois = M.casaDeSpec({ padrao: 'alto' }, C.normCasa(mexida));
t('mudar só o padrão mantém a parede que a pessoa esticou', JSON.stringify(depois.niveis[0].paredes) === JSON.stringify(C.normCasa(mexida).niveis[0].paredes) && depois.padrao === 'alto');
const lida = M.specDaCasa(nova); t('a IA lê as medidas de cada cômodo', lida.pavimentos[0].comodos.every((c) => c.largura_m > 1 && c.area_m2 > 1));
const volta = M.casaDeSpec(lida); t('o que a IA lê ela consegue devolver', C.ambientes(volta.niveis[0]).length === 3, C.ambientes(volta.niveis[0]).map((a) => a.c.nome));
t('pedido torto não quebra', !!M.casaDeSpec({ comodos: [null, {}, { nome: 'X', largura_m: -1 }], pavimentos: 'x', telhado: 5 }).niveis.length);

/* ---- Ler e devolver não muda a casa ---- */
const copia = (o) => JSON.parse(JSON.stringify(o)), total = (c) => K.orcar(c).total, perto = (a, b, f) => Math.abs(a - b) <= Math.abs(b) * f;
const quartos = (c) => c.niveis.map((x) => Object.fromEntries(C.ambientes(x).map((a) => [a.c.nome, a.f.area]))), comodo = (c, nome, ni = 0) => C.ambientes(c.niveis[ni]).find((a) => a.c.nome === nome);
const iguais = (a, b, f = 0.005) => a.length === b.length && a.every((x, i) => Object.keys(x).length === Object.keys(b[i]).length && Object.entries(x).every(([k, v]) => k in b[i] && perto(b[i][k], v, f)));
for (const m of M.MODELOS_CASA) for (const [como, com] of [['no mesmo card', true], ['num card novo', false]]) {
  const c = m.faz(); let v = c;
  for (let i = 0; i < 4; i++) v = M.casaDeSpec(copia(M.specDaCasa(v)), com ? v : undefined);
  t(`${m.nome}, ${como}: lida e devolvida quatro vezes, mesmos cômodos e mesma área`, iguais(quartos(c), quartos(v)), [C.areasDaCasa(c).construida, C.areasDaCasa(v).construida]);
  t(`${m.nome}, ${como}: o total fica igual`, perto(total(v), total(c), 0.02), [total(c), total(v)]);
  t(`${m.nome}, ${como}: a leitura também`, JSON.stringify(M.specDaCasa(v).pavimentos.map((p) => p.comodos)) === JSON.stringify(M.specDaCasa(c).pavimentos.map((p) => p.comodos)));
}
{
  const le = (id) => M.specDaCasa(M.MODELOS_CASA.find((m) => m.id === id).faz()), dois = le('dois').pavimentos[0].comodos, q = (nome, em = dois) => em.find((x) => x.nome === nome);
  t('a medida é de eixo a eixo, a mesma que a ferramenta pede', [q('Quarto 1'), q('Sala')].every((x, i) => JSON.stringify([x.x_m, x.y_m, x.largura_m, x.fundo_m]) === JSON.stringify([[0, 0, 3.2, 3.2], [0, 4.3, 4.3, 3.8]][i])), [q('Quarto 1'), q('Sala')]);
  t('a IA lê os lados sem parede e os cômodos integrados', JSON.stringify([...(q('Varanda').aberto ?? [])].sort()) === '["leste","oeste","sul"]' && q('Sala').junto?.join() === 'Cozinha' && q('Cozinha').junto?.join() === 'Sala' && !q('Quarto 1').aberto && !q('Quarto 1').junto, [q('Varanda'), q('Sala')]);
  t('lê uso, piso, parede e teto', q('Banheiro').uso === 'banheiro' && q('Banheiro').piso === 'ceramica' && q('Banheiro').paredes === 'azulejo' && q('Garagem', le('tres').pavimentos[0].comodos).teto === 'nenhum' && q('Quarto 1').teto === undefined);
  t('lê o telhado por inteiro e os extras', le('ele').telha === 'metalica' && le('ele').inclinacao === 12 && M.specDaCasa({ ...nova, extras: [{ t: 'Piscina', qty: 1, unit: 'un', price: 30000 }] }).extras?.[0].preco === 30000, le('ele').inclinacao);
  const doTraco = (ps, nomes) => { const x = C.sincronizar({ ...C.novaCasa().niveis[0], paredes: ps.map(([a, b, c, d], i) => ({ id: 'e' + i, a: [a, b], b: [c, d], tipo: 'bloco14' })) }); return { ...C.novaCasa(), niveis: [{ ...x, comodos: x.comodos.map((k, i) => ({ ...k, nome: nomes[i] })) }] }; };
  const casaL = doTraco([[0, 0, 6, 0], [6, 0, 6, 3], [6, 3, 3, 3], [3, 3, 3, 6], [3, 6, 0, 6], [0, 6, 0, 0]], ['Sala']), sL = M.specDaCasa(casaL).pavimentos[0].comodos[0];
  t('cômodo em L sai com o retângulo que o contém e o aviso de irregular', sL.formato === 'irregular' && sL.largura_m === 6 && sL.fundo_m === 6 && dois.every((x) => x.formato === undefined), sL);
  const vL = M.casaDeSpec({ comodos: [...M.specDaCasa(casaL).pavimentos[0].comodos, { nome: 'Quarto', x_m: 6, y_m: 0, largura_m: 3, fundo_m: 3 }] }, casaL);
  t('devolvido sem mexer, o L continua L', C.ambientes(vL.niveis[0]).length === 2 && perto(comodo(vL, 'Sala').f.area, C.ambientes(casaL.niveis[0])[0].f.area, 0.01), quartos(vL));
  // canto cortado na diagonal: retângulo nenhum descreve
  const corte = doTraco([[0, 0, 5, 0], [5, 0, 6, 1], [6, 1, 6, 4], [6, 4, 0, 4], [0, 4, 0, 0], [0, 4, 0, 7], [0, 7, 6, 7], [6, 7, 6, 4]], ['Sala', 'Quarto']), sC = M.specDaCasa(corte).pavimentos[0].comodos, vC = M.casaDeSpec({ comodos: copia(sC) }, corte), des = (x) => JSON.stringify(x.niveis[0].paredes.map((p) => [p.a, p.b, p.tipo]));
  t('cômodo com parede inclinada também é irregular', q('Sala', sC).formato === 'irregular' && !q('Quarto', sC).formato, sC);
  t('devolvida sem mexer, a parede inclinada fica', des(vC) === des(corte) && iguais(quartos(vC), quartos(corte)), [quartos(corte), quartos(vC)]);
  const vD = M.casaDeSpec({ comodos: [...copia(sC), { nome: 'Depósito', x_m: 6, y_m: 4, largura_m: 2, fundo_m: 3 }] }, corte);
  t('com um cômodo a mais, o de canto cortado quase não muda de tamanho', C.ambientes(vD.niveis[0]).length === 3 && perto(comodo(vD, 'Sala').f.area, comodo(corte, 'Sala').f.area, 0.05), quartos(vD));
  // parede que a pessoa passou por cima da geladeira
  const cz = M.MODELOS_CASA.find((m) => m.id === 'dois').faz(), meia = C.acompanhar(cz, { ...cz, niveis: [C.inserirParede(cz.niveis[0], [5.7, 4.3], [5.7, 6.6], 'bloco9')] }), vM = M.casaDeSpec(copia(M.specDaCasa(meia)), meia), saiu = meia.niveis[0].moveis.filter((m) => !vM.niveis[0].moveis.some((x) => x.id === m.id));
  t('devolvida sem mexer, nenhum móvel sai, nem o que uma parede atravessa', C.ambientes(meia.niveis[0]).length === 9 && !saiu.length, saiu.map((m) => m.tipo));
}

/* ---- Redesenhar mantém o que a pessoa fez ---- */
/** O que a IA manda quando só pensa na planta: nome e retângulo de cada cômodo. */
const planta = (c, ni = 0) => copia(M.specDaCasa(c).pavimentos[ni].comodos).map(({ nome, x_m, y_m, largura_m, fundo_m }) => ({ nome, x_m, y_m, largura_m, fundo_m }));
const dois = () => M.MODELOS_CASA.find((m) => m.id === 'dois').faz(), centro = (x, o) => C.centroAbertura(x.paredes.find((p) => p.id === o.parede), o), noPonto = (x, p, f = 0.21) => x.aberturas.find((o) => C.dist(centro(x, o), p) <= f);
{
  let c = dois(), n = c.niveis[0]; const id = (nome) => comodo(c, nome).c.id, parede = (nome, i, v) => C.ambientes(n).find((a) => a.c.nome === nome).f.lados.map((l) => n.paredes.find((p) => p.id === l.parede)).find((p) => p.tipo !== 'aberto' && Math.abs(p.a[i] - v) < 0.01 && Math.abs(p.b[i] - v) < 0.01);
  n = C.mudarPeca(n, id('Quarto 2'), { piso: 'madeira', parede: 'meia', forro: 'madeira' }); n = C.mudarPeca(n, id('Sala'), { uso: 'escritorio', piso: 'marmore' });
  // fachada e divisórias trocadas, um pano de vidro só na frente da área de serviço, porta e janela fora do lugar automático
  n = { ...n, h: 3.1, laje: 'macica', paredes: n.paredes.map((p) => (p.tipo === 'bloco14' ? { ...p, tipo: 'macico' } : p.tipo === 'bloco9' ? { ...p, tipo: 'drywall' } : p)) }; n = C.sincronizar(n);
  const vidro = parede('Área de serviço', 1, 8.1); n = C.mudarPeca(n, vidro.id, { tipo: 'vidro', cor: '#112233' });
  const jan = n.aberturas.find((o) => o.tipo === 'janela' && C.ladosDaAbertura(n, o).includes(id('Quarto 2'))); n = C.mudarPeca(n, jan.id, { modelo: 'fixo', w: 1.5, h: 1.7, peit: 0.4, pos: jan.pos + 0.35 });
  const por = n.aberturas.find((o) => o.tipo === 'porta' && C.ladosDaAbertura(n, o).includes(id('Quarto 1'))); n = C.mudarPeca(n, por.id, { modelo: 'aluminio', w: 0.9, lado: true, pos: por.pos + 0.6 });
  const sofa = n.moveis.find((m) => m.tipo === 'sofa'); n = C.mudarPeca(n, sofa.id, { p: [2.2, 6.6], rot: 90, w: 1.7 }); n = { ...n, moveis: [...n.moveis, { id: 'arv', tipo: 'arvore', p: [-3, 11], w: 2, d: 2, rot: 0 }] };
  n = { ...n, pilares: [...n.pilares, { id: 'meu', p: [2.1, 9.7], w: 0.3, d: 0.3 }], paredes: [...n.paredes, { id: 'muro', a: [-2, 13], b: [10, 13], tipo: 'muro' }], aberturas: [...n.aberturas, { id: 'pm', parede: 'muro', pos: 3, tipo: 'porta', modelo: 'portao', w: 2.6, h: 2.2, peit: 0 }] };
  n = C.telhadoAutomatico(n, { tipo: 'quatro', telha: 'concreto', incl: 42, beiral: 0.85 });
  c = C.casaPronta({ ...c, title: 'Casa da serra', niveis: [C.sincronizar(n)], prices: { bloco14: 9 }, extras: [{ t: 'Poço', qty: 1, unit: 'un', price: 9000 }], lote: { x: -2, y: -1, w: 12, d: 14 }, rates: { USD: 6.1, EUR: 7 }, margin: 12, labor: true }); n = c.niveis[0];
  const cJ = centro(n, n.aberturas.find((o) => o.id === jan.id)), cP = centro(n, n.aberturas.find((o) => o.id === por.id));
  const d = M.casaDeSpec({ comodos: [...planta(c), { nome: 'Depósito', x_m: -2, y_m: 0, largura_m: 2, fundo_m: 3.2 }] }, c), z = d.niveis[0], de = (nome) => comodo(d, nome)?.c;
  t('o cômodo novo entra', C.ambientes(z).length === 9 && !!de('Depósito'), quartos(d));
  t('cômodo de mesmo nome mantém piso, parede e teto', de('Quarto 2').piso === 'madeira' && de('Quarto 2').parede === 'meia' && de('Quarto 2').forro === 'madeira', de('Quarto 2'));
  t('e o uso que a pessoa escolheu', de('Sala').uso === 'escritorio' && de('Sala').piso === 'marmore', de('Sala'));
  t('a varanda continua aberta e a sala continua integrada', z.paredes.filter((p) => p.tipo === 'aberto').length === n.paredes.filter((p) => p.tipo === 'aberto').length, z.paredes.filter((p) => p.tipo === 'aberto').map((p) => [p.a, p.b]));
  t('telhado mantém formato, telha, inclinação e beiral', z.telhados.length > 0 && z.telhados.every((q) => q.tipo === 'quatro' && q.telha === 'concreto' && q.incl === 42 && q.beiral === 0.85), z.telhados);
  t('laje e pé-direito ficam', z.laje === 'macica' && z.h === 3.1, [z.laje, z.h]);
  const o1 = noPonto(z, cJ, 0.02), o2 = noPonto(z, cP, 0.02);
  t('a janela volta para o lugar com modelo e medida', o1?.modelo === 'fixo' && o1.w === 1.5 && o1.h === 1.7 && o1.peit === 0.4, z.aberturas.filter((o) => o.tipo === 'janela').map((o) => [o.modelo, o.w, centro(z, o)]));
  t('a porta também, abrindo para o mesmo lado', o2?.modelo === 'aluminio' && o2.w === 0.9 && o2.lado === true, [cP, z.aberturas.filter((o) => o.tipo === 'porta').map((o) => [o.modelo, o.w, centro(z, o)])]);
  t('nada se repete: só entram as portas e janelas do cômodo novo', z.aberturas.length <= n.aberturas.length + 2 && z.aberturas.length > n.aberturas.length, [n.aberturas.length, z.aberturas.length]);
  t('os móveis ficam onde estavam', n.moveis.every((m) => z.moveis.some((q) => q.id === m.id && C.dist(q.p, m.p) < 0.01 && q.rot === m.rot && q.w === m.w)), n.moveis.filter((m) => !z.moveis.some((q) => q.id === m.id && C.dist(q.p, m.p) < 0.01)).map((m) => [m.tipo, m.p]));
  t('fachada e divisória seguem o que mais aparece na casa', (() => { const deq = C.ambientes(z).find((a) => a.c.nome === 'Depósito'), dele = deq.f.lados.map((l) => z.paredes.find((p) => p.id === l.parede).tipo); return dele.filter((q) => q === 'macico').length === 3 && dele.includes('drywall'); })(), z.paredes.map((p) => [p.tipo, p.a, p.b]));
  t('o pano de vidro continua de vidro, com a cor', z.paredes.some((p) => p.tipo === 'vidro' && p.cor === '#112233' && Math.abs(p.a[1] - 8.1) < 0.01), z.paredes.map((p) => p.tipo));
  t('muro, portão do muro e pilar posto à mão ficam', z.paredes.some((p) => p.tipo === 'muro') && z.aberturas.some((o) => o.id === 'pm') && z.pilares.some((p) => p.id === 'meu' && !p.auto), [z.paredes.filter((p) => p.tipo === 'muro').length, z.pilares.length]);
  t('preços, extras, lote, cotação, margem e nome são da pessoa', d.prices.bloco14 === 9 && d.extras.length === 1 && d.lote.w === 12 && d.lote.x === -2 && d.rates.USD === 6.1 && d.margin === 12 && d.title === 'Casa da serra');
  const e = M.casaDeSpec(copia(M.specDaCasa(c)), c);
  t('ler e devolver a casa mexida não muda o total', perto(total(e), total(c), 0.005), [total(c), total(e)]);
  // o pedido manda: o que ele diz troca, o resto fica
  const f = M.casaDeSpec({ telha: 'metalica', comodos: planta(c).map((q) => (q.nome === 'Quarto 2' ? { ...q, piso: 'ceramica' } : q.nome === 'Sala' ? { ...q, junto: [] } : q)) }, c), fz = f.niveis[0];
  t('o que o pedido diz troca', comodo(f, 'Quarto 2').c.piso === 'ceramica' && comodo(f, 'Quarto 2').c.parede === 'meia' && fz.telhados.every((q) => q.telha === 'metalica' && q.tipo === 'quatro' && q.beiral === 0.85));
  t('junto vazio fecha a cozinha', fz.paredes.filter((p) => p.tipo === 'aberto').length === n.paredes.filter((p) => p.tipo === 'aberto').length - 1, fz.paredes.filter((p) => p.tipo === 'aberto').map((p) => [p.a, p.b]));
  // planta recomeçada do zero, com um cômodo novo na esquerda: a casa não sai do lugar
  const g = M.casaDeSpec({ comodos: [{ nome: 'Depósito', x_m: 0, y_m: 0, largura_m: 2, fundo_m: 3.2 }, ...planta(c).map((q) => ({ ...q, x_m: q.x_m + 2 }))] }, c), gz = g.niveis[0];
  t('planta que recomeça do zero volta para onde a casa está', noPonto(gz, cJ, 0.02)?.modelo === 'fixo' && gz.moveis.some((m) => m.id === sofa.id && C.dist(m.p, [2.2, 6.6]) < 0.01) && Math.min(...gz.paredes.filter((p) => p.tipo !== 'muro').flatMap((p) => [p.a[0], p.b[0]])) === -2, gz.paredes.map((p) => [p.a, p.b]));
  // parede que andou: a porta e a janela dela vão junto, com modelo e medida
  const h = M.casaDeSpec({ comodos: planta(c).map((q) => (q.nome === 'Quarto 2' ? { ...q, largura_m: q.largura_m + 1 } : q)) }, c), hj = h.niveis[0].aberturas.filter((o) => o.modelo === 'fixo');
  t('a parede da janela andou um metro: a janela vai com ela', hj.length === 1 && hj[0].w === 1.5 && C.dist(centro(h.niveis[0], hj[0]), [cJ[0] + 1, cJ[1]]) < 0.01, hj.map((o) => centro(h.niveis[0], o)));
}
{
  // duas paredes na mesma linha, uma por cima da outra: custo em dobro
  const dobradas = (n) => n.paredes.filter((p, i) => p.tipo !== 'muro' && n.paredes.some((q, k) => k !== i && q.tipo !== 'muro' && [0.02, 0.25, 0.5, 0.75, 0.98].filter((f) => { const x = C.noTrecho([p.a[0] + (p.b[0] - p.a[0]) * f, p.a[1] + (p.b[1] - p.a[1]) * f], q.a, q.b); return x.d < 0.05 && x.t > 0 && x.t < 1; }).length > 1)).map((p) => [p.a, p.b]);
  const vazia = C.novaCasa(), comeco = { ...vazia, niveis: [C.inserirParede(C.inserirParede(vazia.niveis[0], [0, 0], [4, 0]), [4, 0], [4, 2])] }, so = M.casaDeSpec({ comodos: [{ nome: 'Sala', x_m: 0, y_m: 0, largura_m: 5, fundo_m: 4 }] }, comeco);
  t('desenho que nem fechou um cômodo dá lugar à planta nova', so.niveis[0].paredes.length === 4, so.niveis[0].paredes.map((p) => [p.a, p.b]));
  const c = dois(), n = c.niveis[0], meia = { id: 'meia', a: [2, 5.4], b: [3, 5.4], tipo: 'bloco9', h: 1.1 }, com = { ...c, niveis: [{ ...n, paredes: [...n.paredes, meia, { id: 'ponta', a: [7.7, 0], b: [10, 0], tipo: 'bloco14' }] }] };
  const z = M.casaDeSpec({ comodos: [...planta(com), { nome: 'Quarto 3', x_m: 7.7, y_m: 0, largura_m: 3, fundo_m: 3.2 }] }, com).niveis[0];
  t('parede solta vira a do cômodo novo, sem ficar uma em cima da outra', !dobradas(z).length && !z.paredes.some((p) => p.id === 'ponta'), dobradas(z));
  t('meia parede no meio da sala fica', JSON.stringify(z.paredes.find((p) => p.id === 'meia')) === JSON.stringify(meia), z.paredes.filter((p) => p.h != null));
}
{
  // sobrado: escada, garagem coberta à parte e o andar de cima
  const sobrado = () => M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz(), s = sobrado(), t0 = s.niveis[0];
  const c = C.casaPronta({ ...s, niveis: [{ ...t0, laje: 'macica', escadas: t0.escadas.map((e) => ({ ...e, p: [7.2, 5.4] })), telhados: t0.telhados.map((q) => ({ ...q, tipo: 'uma', telha: 'metalica', incl: 8, beiral: 0.3 })) }, { ...s.niveis[1], h: 2.9 }] });
  const d = M.casaDeSpec({ pavimentos: c.niveis.map((x, i) => ({ nome: x.nome, comodos: planta(c, i) })) }, c), [a, b] = d.niveis;
  t('sobrado redesenhado: escada, laje e pé-direito de cada andar ficam', a.escadas.length === 1 && a.escadas[0].p[1] === 5.4 && a.laje === 'macica' && b.h === 2.9 && b.laje === 'trelicada', [a.escadas, a.laje, b.h, b.laje]);
  t('a cobertura da garagem fica como a pessoa pôs', a.telhados.length === t0.telhados.length && a.telhados.every((q) => q.tipo === 'uma' && q.telha === 'metalica' && q.incl === 8), a.telhados);
  const so = M.casaDeSpec({ comodos: planta(c).map((q) => (q.nome === 'Garagem' ? { ...q, fundo_m: 5.4 } : q)) }, c);
  t('redesenhar só o térreo não tira o andar de cima', so.niveis.length === 2 && so.niveis[1].comodos.length === s.niveis[1].comodos.length && comodo(so, 'Garagem').f.area > comodo(c, 'Garagem').f.area, so.niveis.map((x) => x.comodos.length));
  const cima2 = { pavimentos: [{ nome: 'Superior', comodos: [{ nome: 'Suíte', x_m: 0, y_m: 0, largura_m: 4, fundo_m: 4.3 }, { nome: 'Circulação de cima', x_m: 4, y_m: 0, largura_m: 3.7, fundo_m: 4.3 }] }] }, sobe = M.casaDeSpec(cima2, dois());
  t('andar de cima pedido sozinho sobe na casa térrea, sem tirar o térreo', sobe.niveis.length === 2 && C.ambientes(sobe.niveis[0]).length === 8 && !!comodo(sobe, 'Suíte', 1) && sobe.niveis[0].escadas.length === 1 && sobe.niveis[0].laje === 'trelicada', sobe.niveis.map((x) => [x.nome, x.comodos.length, x.escadas.length, x.laje]));
  const cx4 = (qs) => [Math.min(...qs.map((p) => p[0])), Math.min(...qs.map((p) => p[1])), Math.max(...qs.map((p) => p[0])), Math.max(...qs.map((p) => p[1]))], bate = (a, b) => a[0] < b[2] - 0.05 && a[2] > b[0] + 0.05 && a[1] < b[3] - 0.05 && a[3] > b[1] + 0.05;
  for (const m of M.MODELOS_CASA.filter((x) => x.faz().niveis.length === 1)) {
    const c = m.faz(), qs = M.specDaCasa(c).pavimentos[0].comodos.filter((q) => !['varanda', 'garagem'].includes(q.uso)), [x0, y0, x1, y1] = cx4(qs.flatMap((q) => [[q.x_m, q.y_m], [q.x_m + q.largura_m, q.y_m + q.fundo_m]])), w = (x1 - x0) / 2;
    const d = M.casaDeSpec({ pavimentos: [{ nome: 'Superior', comodos: ['Suíte', 'Circulação de cima'].map((nome, i) => ({ nome, x_m: x0 + w * i, y_m: y0, largura_m: w, fundo_m: y1 - y0 })) }] }, c), n = d.niveis[0], [e] = n.escadas; t(`${m.nome} com mais um andar: ganha a escada`, d.niveis.length === 2 && !!e, d.niveis.map((x) => [x.nome, x.escadas.length])); if (!e) continue;
    const cs = C.caixaDaEscada(e, C.alturaDaEscada(d, 0)), onde = (x) => C.ambientes(x).find((a) => cs.every(([p, q]) => C.dentroDe([p + (e.p[0] - p) * 0.05, q + (e.p[1] - q) * 0.05], a.f.poly)))?.c;
    t(`${m.nome} com mais um andar: a escada sai de dentro da casa e chega num cômodo de cima`, !!onde(d.niveis[1]) && !!onde(n) && !['varanda', 'garagem', 'banheiro'].includes(onde(n).uso), [e.p, e.tipo, onde(n)?.nome, onde(d.niveis[1])?.nome]);
    const portas = n.aberturas.filter((o) => o.tipo === 'porta' && (([p, q]) => bate(cx4(cs), [p - 0.4, q - 0.4, p + 0.4, q + 0.4]))(C.centroAbertura(n.paredes.find((p) => p.id === o.parede), o))), moveis = n.moveis.filter((x) => bate(cx4(cs), cx4(C.caixaGirada(x.p, x.w, x.d, x.rot))));
    t(`${m.nome} com mais um andar: a escada não tapa porta, e o móvel que estava ali vai para outro canto`, !portas.length && n.moveis.length === c.niveis[0].moveis.length && !moveis.length, [portas.map((o) => o.modelo), moveis.map((x) => x.tipo), n.moveis.length]);
    const { pe, chega } = C.patamaresDaEscada(e, C.alturaDaEscada(d, 0)), em = (nv, q) => nv.moveis.filter((x) => bate(cx4(q), cx4(C.caixaGirada(x.p, x.w, x.d, x.rot)))).map((x) => x.tipo);
    t(`${m.nome} com mais um andar: dá para começar a subir e para chegar em cima, sem móvel no caminho`, C.vagoEm(n, pe) && C.vagoEm(d.niveis[1], chega) && !em(n, pe).length && !em(d.niveis[1], chega).length && !em(d.niveis[1], cs).length, [C.vagoEm(n, pe), C.vagoEm(d.niveis[1], chega), em(n, pe), em(d.niveis[1], chega), em(d.niveis[1], cs)]);
  }
  t('casa mobiliada ganha móveis no andar novo; casa sem móveis, não', sobe.niveis[1]?.moveis.length > 0 && M.casaDeSpec(cima2, { ...dois(), niveis: dois().niveis.map((x) => ({ ...x, moveis: [] })) }).niveis.every((x) => !x.moveis.length), sobe.niveis.map((x) => x.moveis.length));
  const andares = (x) => x.niveis.map((z) => [z.nome, C.ambientes(z).map((a) => a.c.nome).join('+')]), refaz = (nome, em) => andares(M.casaDeSpec({ pavimentos: [{ nome, comodos: [{ nome: 'Ateliê', x_m: 0, y_m: 0, largura_m: 6, fundo_m: 6 }] }] }, em));
  for (const x of ['Andar térreo', 'Pavimento 1', '1º pavimento', 'Casa']) { const r = refaz(x, dois()); t(`"${x}" na casa térrea é o térreo, não um andar novo`, r.length === 1 && r[0][1] === 'Ateliê', r); }
  const cima = refaz('Andar de cima', sobrado()); t('no sobrado, "Andar de cima" é o que já existe, e o térreo fica', cima.length === 2 && cima[1][1] === 'Ateliê' && cima[0][1] === andares(s)[0][1], cima);
  const doTopo = M.casaDeSpec({ pe_direito: 3, pavimentos: [{ nome: 'Superior', pe_direito: 2.6, comodos: [{ nome: 'Suíte', x_m: 0, y_m: 0, largura_m: 6, fundo_m: 5 }] }, { nome: 'Térreo', comodos: [{ nome: 'Sala', x_m: 0, y_m: 0, largura_m: 6, fundo_m: 5 }] }] });
  t('lista de cima para baixo monta a casa na ordem certa', JSON.stringify(andares(doTopo)) === '[["Térreo","Sala"],["Superior","Suíte"]]' && doTopo.niveis[1].telhados.length > 0 && doTopo.niveis[0].escadas.length === 1, andares(doTopo));
  t('pé-direito da casa vale onde o andar não diz o dele', doTopo.niveis.every((x) => x.h === (x.nome === 'Térreo' ? 3 : 2.6)), doTopo.niveis.map((x) => x.h));
  const um = M.casaDeSpec({ pavimentos: [{ nome: 'Térreo', comodos: planta(c) }] }, c);
  t('andar que sai da lista sai da casa, e a escada dele também', um.niveis.length === 1 && um.niveis[0].escadas.length === 0 && um.niveis[0].telhados.length > 0, um.niveis.map((x) => [x.nome, x.escadas.length]));
}

/* ---- Mudar um cômodo sem redesenhar ---- */
{
  const it = P.mudar_comodos?.items?.properties ?? {};
  igual('uso em mudar_comodos', it.uso?.enum, Object.keys(C.USOS)); igual('piso em mudar_comodos', it.piso?.enum, Object.keys(C.PISOS)); igual('paredes', it.paredes?.enum, Object.keys(C.ACABAMENTOS)); igual('teto', it.teto?.enum, Object.keys(C.FORROS));
  igual('paredes do cômodo', P.comodos?.items.properties.paredes?.enum, Object.keys(C.ACABAMENTOS)); igual('teto do cômodo', P.comodos?.items.properties.teto?.enum, Object.keys(C.FORROS)); igual('lado', P.aberturas?.items.properties.lado.enum, ['norte', 'sul', 'leste', 'oeste']);
  t('a ferramenta tem os campos de mudar um cômodo', ['nome', 'novo_nome', 'largura_livre_m', 'fundo_livre_m'].every((k) => k in it) && !('largura_m' in it), Object.keys(it));
  t('a ferramenta manda preferir mudar_comodos', /mudar_comodos/.test(casa?.description ?? '') && /mudar_comodos/.test(createRequire(import.meta.url)('../electron/tools.cjs').CHAT_SYSTEM));

  const c = dois(), n = c.niveis[0], a = M.casaDeSpec({ mudar_comodos: [{ nome: 'quarto 2', piso: 'madeira', paredes: 'meia', teto: 'gesso' }, { nome: 'Cozinha', novo_nome: 'Copa' }, { nome: 'Não existe', piso: 'marmore' }, null] }, c), q = comodo(a, 'Quarto 2').c;
  t('acabamento muda no próprio cômodo, e o resto fica igual', q.piso === 'madeira' && q.parede === 'meia' && q.forro === 'gesso' && a.niveis[0].paredes === n.paredes && a.niveis[0].moveis === n.moveis && !!comodo(a, 'Copa') && !comodo(a, 'Cozinha'), q);
  t('e o custo muda', total(a) > total(c), [total(c), total(a)]);
  const u = comodo(M.casaDeSpec({ mudar_comodos: [{ nome: 'Quarto 2', uso: 'banheiro' }] }, c), 'Quarto 2').c; t('trocar o uso traz o acabamento do uso novo', u.uso === 'banheiro' && u.parede === 'azulejo' && u.piso === 'ceramica', u);
  const inteira = (nome, d, era, muda) => {
    const z = d.niveis[0], amb = C.ambientes(z), e = era.niveis[0], quem = (x, o) => C.ladosDaAbertura(x, o).map((i) => x.comodos.find((k) => k.id === i)?.nome ?? i).sort().join('|');
    t(`${nome}: nenhum cômodo some`, amb.length === C.ambientes(e).length && C.ambientes(e).every((x) => amb.some((y) => y.c.id === x.c.id && y.c.nome === x.c.nome)), quartos(d));
    t(`${nome}: nenhuma porta ou janela some nem muda de cômodo`, e.aberturas.every((o) => { const k = z.aberturas.find((x) => x.id === o.id); return k && k.modelo === o.modelo && (quem(z, k) === quem(e, o) || o.modelo === muda); }), e.aberturas.map((o) => { const k = z.aberturas.find((x) => x.id === o.id); return k ? quem(z, k) === quem(e, o) || [quem(e, o), quem(z, k)] : [o.modelo, quem(e, o), 'sumiu']; }).filter((x) => x !== true));
    t(`${nome}: nenhum móvel some nem fica de fora`, e.moveis.every((m) => { const k = z.moveis.find((x) => x.id === m.id), em = (x, p) => C.ambientes(x).find((y) => C.dentroDe(p, y.f.poly))?.c.id; return k && em(z, k.p) === em(e, m.p); }), e.moveis.filter((m) => !z.moveis.some((x) => x.id === m.id)).map((m) => m.tipo));
    t(`${nome}: nenhuma porta fica estreita demais para passar`, z.aberturas.every((o) => o.tipo !== 'porta' || o.w >= 0.6), z.aberturas.map((o) => [o.modelo, o.w]));
    t(`${nome}: porta e janela não se atravessam`, z.aberturas.every((o, i) => z.aberturas.every((x, k) => k <= i || x.parede !== o.parede || Math.abs(x.pos - o.pos) >= (x.w + o.w) / 2 - 0.001)), z.aberturas.map((o) => [o.parede, o.pos, o.w]));
  };
  const le = (d, nome) => M.specDaCasa(d).pavimentos[0].comodos.find((x) => x.nome === nome);
  const b = M.casaDeSpec({ mudar_comodos: [{ nome: 'Sala', largura_m: 4.9 }] }, c);
  t('largura_m anda a parede do leste, de eixo a eixo, e a vizinha cede', le(b, 'Sala').largura_m === 4.9 && le(b, 'Sala').x_m === 0 && Math.abs(le(b, 'Cozinha').largura_m - 2.8) < 0.001 && le(b, 'Quarto 1').largura_m === 3.2, [le(b, 'Sala'), le(b, 'Cozinha')]); inteira('sala mais larga', b, c);
  const g = M.casaDeSpec({ mudar_comodos: [{ nome: 'Quarto 2', largura_m: 4 }] }, c);
  t('parede da rua que anda leva telhado, pilares e custo', le(g, 'Quarto 2').largura_m === 4 && Math.max(...g.niveis[0].telhados.map((x) => x.x + x.w)) > Math.max(...n.telhados.map((x) => x.x + x.w)) + 0.5 && g.niveis[0].pilares.some((x) => x.p[0] > 8.5) && total(g) > total(c), [le(g, 'Quarto 2'), g.niveis[0].telhados]); inteira('quarto que cresce para a rua', g, c);
  const h = M.casaDeSpec({ mudar_comodos: [{ nome: 'Quarto 1', largura_m: 4.2 }] }, c);
  t('vizinho estreito não é esmagado: anda junto', le(h, 'Quarto 1').largura_m === 4.2 && le(h, 'Banheiro').largura_m === 1.5, [le(h, 'Quarto 1'), le(h, 'Banheiro'), le(h, 'Quarto 2')]); inteira('quarto que empurra o banheiro', h, c);
  const f = M.casaDeSpec({ mudar_comodos: [{ nome: 'Quarto 1', fundo_m: 4 }] }, c); t('fundo_m anda a parede do sul', le(f, 'Quarto 1').fundo_m === 4 && le(f, 'Circulação').fundo_m === 1.1, [le(f, 'Quarto 1'), le(f, 'Circulação')]); inteira('quarto mais fundo', f, c, 'aluminio');
  const serve = f.niveis[0].aberturas.find((o) => o.modelo === 'aluminio'), ls = C.ladosDaAbertura(f.niveis[0], serve); t('porta que não passaria mais na parede dela vai para outra do mesmo cômodo', serve.w === 0.8 && ls.includes(comodo(f, 'Área de serviço').c.id) && ls.includes(comodo(f, 'Cozinha').c.id), [serve, ls]);
  // A pessoa pede a medida que vê na tela: por dentro, de parede a parede.
  const dentro = (x, nome) => C.medidaLivre(comodo(x, nome).f), k = M.casaDeSpec({ mudar_comodos: [{ nome: 'Quarto 1', largura_livre_m: 4, fundo_livre_m: 3.5 }] }, c);
  t('largura_livre_m e fundo_livre_m são a medida por dentro', perto(dentro(k, 'Quarto 1').w, 4, 0.006) && perto(dentro(k, 'Quarto 1').d, 3.5, 0.006), dentro(k, 'Quarto 1'));
  t('ler_quadro devolve a mesma medida do painel', ['Quarto 1', 'Sala', 'Varanda'].every((q) => { const v = dentro(c, q), z = le(c, q); return perto(z.largura_livre_m, v.w, 0.006) && perto(z.fundo_livre_m, v.d, 0.006) && z.largura_m >= z.largura_livre_m; }), le(c, 'Quarto 1'));
  t('pedir de volta a medida lida não mexe em nada', JSON.stringify(M.casaDeSpec({ mudar_comodos: ['Quarto 1', 'Sala', 'Cozinha'].map((nome) => ({ nome, largura_livre_m: le(c, nome).largura_livre_m, fundo_livre_m: le(c, nome).fundo_livre_m })) }, c).niveis[0].paredes) === JSON.stringify(n.paredes));
  const e = M.casaDeSpec({ mudar_comodos: [{ nome: 'Sala', largura_m: 3.4, fundo_m: 3 }] }, c); t('também encolhe', le(e, 'Sala').largura_m === 3.4 && le(e, 'Sala').fundo_m === 3, le(e, 'Sala')); inteira('sala menor', e, c);
  t('medida que não faz sentido é ignorada', [0, -2, null, '', 'grande', 900].every((v) => JSON.stringify(M.casaDeSpec({ mudar_comodos: [{ nome: 'Sala', largura_m: v }] }, c).niveis[0].paredes) === JSON.stringify(n.paredes)));
  const j = M.casaDeSpec({ aberturas: [{ comodo: 'Quarto 2', lado: 'norte', tipo: 'fixo', largura_m: 0.5 }, { comodo: 'Sala', lado: 'oeste', tipo: 'correr2' }, null, { comodo: 'Sala' }] }, c), nb = j.niveis[0].aberturas;
  t('aberturas sozinhas acrescentam, sem mexer no que já havia', nb.length === n.aberturas.length + 2 && n.aberturas.every((o) => nb.includes(o)) && j.niveis[0].paredes === n.paredes && nb.some((o) => o.modelo === 'fixo' && o.w === 0.5), [n.aberturas.length, nb.length]);
  const s = M.MODELOS_CASA.find((m) => m.id === 'sobrado').faz(), sc = M.casaDeSpec({ mudar_comodos: [{ nome: 'Suíte', piso: 'madeira' }, { nome: 'Circulação', pavimento: 'Superior', piso: 'vinilico' }], aberturas: [{ comodo: 'Suíte', lado: 'oeste', tipo: 'maximar' }] }, s);
  t('acha o cômodo no andar dele', comodo(sc, 'Suíte', 1).c.piso === 'madeira' && comodo(sc, 'Circulação', 1).c.piso === 'vinilico' && comodo(sc, 'Circulação', 0).c.piso !== 'vinilico' && sc.niveis[1].aberturas.length === s.niveis[1].aberturas.length + 1 && sc.niveis[0].aberturas.length === s.niveis[0].aberturas.length);
}

/* ---- Pedido torto: nulo e vazio usam o padrão ---- */
{
  const c = { ...dois(), extras: [{ t: 'Poço', qty: 1, unit: 'un', price: 9000, cat: 'Geral' }], lote: { x: -2, y: -1, w: 12, d: 14 }, margin: 15, prices: { bloco14: 9 } }, vazios = [null, '', '   ', 'abc', {}, []];
  let quebrou = ''; const tenta = (p, at = c) => { try { return M.casaDeSpec(p, at); } catch (e) { quebrou += JSON.stringify(p) + ' ' + e.message + '; '; return at; } };
  t('extras com item nulo ou sem nome não quebram', JSON.stringify(tenta({ extras: [null, 3, {}, { nome: 'Poço', preco: 8000 }, { preco: 50, qtd: 2 }] }).extras.map((x) => [x.t, x.qty, x.price])) === '[["Poço",1,8000],["Item",2,50]]', tenta({ extras: [null, 3, {}, { nome: 'Poço', preco: 8000 }, { preco: 50, qtd: 2 }] }).extras);
  t('lista de extras só com lixo não apaga os da pessoa', tenta({ extras: [null] }).extras.length === 1 && tenta({ extras: [] }).extras.length === 0);
  for (const v of vazios) {
    const d = tenta({ pe_direito: v, margem: v, lote_largura_m: v, lote_fundo_m: v, inclinacao: v, mao_de_obra: v, titulo: v === 'abc' ? '' : v, precos: { bloco14: v }, extras: [{ nome: 'Poço', qtd: v, preco: v }], telhado: v, telha: v, padrao: v, mobiliada: v, moeda: v });
    t(`${JSON.stringify(v)} não muda número nenhum`, d.niveis[0].h === 2.7 && d.margin === 15 && d.lote.w === 12 && d.lote.x === -2 && d.labor === true && d.title === c.title && d.prices.bloco14 === 9 && d.extras[0].qty === 1 && d.extras[0].price === 9000 && d.niveis[0].telhados[0].incl === c.niveis[0].telhados[0].incl && d.niveis[0].moveis.length === c.niveis[0].moveis.length, [d.niveis[0].h, d.margin, d.lote, d.labor, d.title, d.prices, d.extras, d.niveis[0].telhados[0]?.incl]);
    const r = tenta({ comodos: [{ nome: 'Sala', x_m: 0, y_m: 0, largura_m: 5, fundo_m: 4 }, { nome: 'Quarto', x_m: v, y_m: v, largura_m: 3, fundo_m: 4 }], aberturas: [{ comodo: 'Sala', lado: 'sul', tipo: 'correr2', largura_m: v }], pavimentos: v }, undefined);
    t(`${JSON.stringify(v)} em posição e largura: o cômodo não cai em cima do outro e a janela sai na medida dela`, C.ambientes(r.niveis[0]).length === 2 && r.niveis[0].aberturas.some((o) => o.modelo === 'correr2' && o.w === 1.2), quartos(r));
  }
  const d = tenta({ pe_direito: -3, margem: 900, lote_largura_m: -5, lote_fundo_m: 20, inclinacao: 9999, extras: [{ nome: 'x', qtd: -3, preco: -8 }] });
  t('número fora da faixa não estraga a casa', d.niveis[0].h === 2.7 && d.margin === 200 && d.lote.w === 12 && d.lote.d === 20 && d.niveis[0].telhados[0].incl <= 200 && d.extras[0].qty === 1 && d.extras[0].price === 0, [d.niveis[0].h, d.margin, d.lote, d.niveis[0].telhados[0].incl, d.extras]);
  t('texto com vírgula vale como número', tenta({ pe_direito: '3,1', margem: '12,5' }).niveis[0].h === 3.1 && tenta({ margem: '12,5' }).margin === 12.5);
  for (const p of [null, 'x', [], { casa: 1 }, { comodos: {} }, { mudar_comodos: 'x' }, { mudar_comodos: [1, null, {}] }, { aberturas: {} }, { aberturas: [null] }, { pavimentos: [{ nome: null, comodos: [{ nome: null, x_m: 1e9, y_m: 0, largura_m: 3, fundo_m: 3, aberto: 'constructor', junto: [null] }] }] }]) { const x = tenta(p); t('não quebra com ' + JSON.stringify(p), x.niveis.length > 0 && x.niveis.every((k) => k.paredes.every((w) => [...w.a, ...w.b].every((z) => Math.abs(z) < 1000)))); }
  t('nada quebrou', !quebrou, quebrou);
}

/* ---- O que a pessoa tirou não volta quando a IA redesenha ---- */
{
  const lista = (c, ni = 0) => M.specDaCasa(c).pavimentos[ni].comodos, refaz = (c, mais = []) => M.casaDeSpec(c.niveis.length > 1 ? { pavimentos: M.specDaCasa(c).pavimentos.map((p, i) => ({ nome: p.nome, comodos: [...p.comodos, ...(i ? [] : mais)] })) } : { comodos: [...lista(c), ...mais] }, c);
  const onde = (n, o) => C.centroAbertura(n.paredes.find((p) => p.id === o.parede), o), noLugar = (n, o, p) => n.aberturas.some((x) => x.tipo === o.tipo && C.dist(onde(n, x), p) < 0.4), dep = { nome: 'Depósito', x_m: 7.7, y_m: 5, largura_m: 2, fundo_m: 2 };
  const sem1 = (c, ni, muda) => ({ ...c, niveis: c.niveis.map((n, i) => (i === ni ? muda(n) : n)) });
  // cada porta e cada janela das casas prontas, tirada uma por vez
  const voltou = []; let quantas = 0;
  for (const m of M.MODELOS_CASA) { const c = m.faz(); c.niveis.forEach((n, ni) => n.aberturas.forEach((o) => { quantas++; const x = refaz(sem1(c, ni, (z) => C.apagarPeca(z, o.id))); if (noLugar(x.niveis[ni], o, onde(n, o)) || x.niveis[ni].aberturas.length !== n.aberturas.length - 1) voltou.push([m.id, o.modelo, x.niveis[ni].aberturas.length, n.aberturas.length]); })); }
  t('porta ou janela tirada continua fora na mesma planta', quantas > 50 && !voltou.length, [voltou.length, quantas, voltou.slice(0, 6)]);
  const d = M.MODELOS_CASA.find((m) => m.id === 'dois').faz(), n = d.niveis[0], jan = n.aberturas.filter((o) => o.tipo === 'janela'), comDep = jan.map((o) => { const x = refaz(sem1(d, 0, (z) => C.apagarPeca(z, o.id)), [dep]).niveis[0]; return [noLugar(x, o, onde(n, o)), C.ambientes(x).length]; });
  t('com um cômodo a mais do outro lado, também', comDep.every(([v, q]) => !v && q === C.ambientes(n).length + 1), comDep);
  const novo = refaz(d, [dep]).niveis[0], idDep = C.ambientes(novo).find((a) => a.c.nome === 'Depósito').c.id; t('o cômodo novo ganha a porta dele', novo.aberturas.some((o) => o.tipo === 'porta' && C.ladosDaAbertura(novo, o).includes(idDep)));
  // o cômodo que o redesenho deixou sem passagem ganha outra
  const l0 = lista(d), semCirc = M.casaDeSpec({ comodos: l0.filter((c) => !/circula/i.test(c.nome)).concat([]) }, d), presos = C.acessoDosComodos(semCirc, 0); t('sem a circulação, ninguém fica preso', !presos.presos.length, presos.presos);
  // casa desenhada à mão, sem porta nenhuma: ali a IA completa
  const nua = sem1(d, 0, (z) => ({ ...z, aberturas: [] })), cheia = refaz(nua, [dep]).niveis[0]; t('casa que ainda não tinha porta nem janela é completada', cheia.aberturas.length > 8, cheia.aberturas.length);
  // pilar e telhado
  const canto = n.pilares.find((p) => C.dist(p.p, [0, 0]) < 0.3), semP = refaz(sem1(d, 0, (z) => C.apagarPeca(z, canto.id)), [dep]).niveis[0], comP = refaz(d, [dep]).niveis[0];
  t('pilar tirado do outro lado não volta', !semP.pilares.some((p) => C.dist(p.p, canto.p) < 0.3) && semP.pilares.length === comP.pilares.length - 1 && semP.pilares.some((p) => p.p[0] > 9), [semP.pilares.length, comP.pilares.length]);
  const viga = n.vigas.find((v) => v.auto), semV = refaz(sem1(d, 0, (z) => C.apagarPeca(z, viga.id)), [dep]).niveis[0]; t('viga tirada também não', semV.vigas.length === comP.vigas.length - 1, [semV.vigas.length, comP.vigas.length]);
  const nenhum = refaz(sem1(d, 0, (z) => ({ ...z, pilares: [], vigas: [] })), [dep]).niveis[0]; t('casa sem estrutura nenhuma é completada', nenhum.pilares.length === comP.pilares.length, nenhum.pilares.length);
  const solto = refaz(sem1(d, 0, (z) => ({ ...z, pilares: [{ id: 'solto', p: [2.2, 1.6], w: 0.2, d: 0.2 }], vigas: [] })), [dep]).niveis[0]; t('com um pilar solto, posto à mão, também, e ele fica', solto.pilares.some((p) => p.id === 'solto') && solto.pilares.length === comP.pilares.length + 1 && solto.vigas.length === comP.vigas.length, [solto.pilares.length, comP.pilares.length, solto.vigas.length, comP.vigas.length]);
  const menor = [...n.telhados].sort((a, b) => a.w * a.d - b.w * b.d)[0], semT = refaz(sem1(d, 0, (z) => C.apagarPeca(z, menor.id)), [dep]).niveis[0], comT = refaz(d, [dep]).niveis[0], area = (z) => C.areaTelhado(z.telhados.map((x) => ({ ...x, beiral: 0 }))).planta;
  t('pedaço de telhado tirado não volta, e o cômodo novo fica coberto', Math.abs(area(comT) - area(semT) - (area(n) - area(C.apagarPeca(n, menor.id)))) < 0.1 && area(comT) - area(semT) > 5 && semT.telhados.some((x) => x.x + x.w > 9.5), [n.telhados.length, semT.telhados.map((x) => [x.x, x.y, x.w, x.d]), area(comT), area(semT)]);
}

/* ---- A IA fica sabendo do que não deu ---- */
{
  const c = M.casaDeSpec({ comodos: [{ nome: 'Quarto', x_m: 0, y_m: 0, largura_m: 3, fundo_m: 3 }, { nome: 'Banheiro', x_m: 3, y_m: 0, largura_m: 2, fundo_m: 3 }, { nome: 'Sala', x_m: 0, y_m: 3, largura_m: 5, fundo_m: 4 }] }), diz = (p) => { const l = []; const x = M.casaDeSpec(p, c, l); return [l, JSON.stringify(x.niveis) === JSON.stringify(c.niveis)]; };
  let r = diz({ mudar_comodos: [{ nome: 'Cozinha', largura_livre_m: 4 }] }); t('cômodo que não existe: diz qual e lista os que há', r[1] && r[0].length === 1 && /Cozinha/.test(r[0][0]) && /Quarto, Banheiro, Sala/.test(r[0][0]), r[0]);
  r = diz({ aberturas: [{ comodo: 'Lavabo', lado: 'norte', tipo: 'correr2' }] }); t('porta ou janela em cômodo que não existe', r[1] && r[0].length === 1 && /Lavabo/.test(r[0][0]), r[0]);
  r = diz({ mudar_comodos: [{ nome: 'Banheiro', largura_livre_m: 0.1 }] }); t('medida impossível', r[1] && r[0].length === 1 && /Banheiro/.test(r[0][0]) && /0,1/.test(r[0][0]), r[0]);
  r = diz({ mudar_comodos: [{ nome: 'Quarto', largura_livre_m: 90 }] }); t('medida grande demais', r[1] && r[0].length === 1 && /Quarto/.test(r[0][0]) && /90/.test(r[0][0]), r[0]);
  r = diz({ aberturas: [{ comodo: 'Sala', lado: 'norte', tipo: 'correr4', largura_m: 9 }] }); t('abertura que não cabe no lado pedido', r[0].length === (r[1] ? 1 : 0), r);
  r = diz({ mudar_comodos: [{ nome: 'Quarto', largura_livre_m: 3.4, piso: 'vinilico' }], aberturas: [{ comodo: 'Sala', lado: 'sul', tipo: 'fixo' }] }); t('o que deu certo não aparece na lista', !r[1] && !r[0].length, r[0]);
  { const l = [], x = M.casaDeSpec({ precos: { concreto: 1e30, areia: -3, bloco14: 9.9 } }, c, l); t('preço absurdo não entra, e a IA sabe', l.length === 2 && /concreto/.test(l[0]) && /areia/.test(l[1]) && x.prices.concreto === undefined && x.prices.areia === undefined && x.prices.bloco14 === 9.9, [l, x.prices]); }
  r = diz({ comodos: [{ nome: 'Quarto' }, { nome: 'Banheiro' }, { nome: 'Sala' }, { nome: 'Ateliê' }] }); t('cômodo novo sem medida fica de fora e a IA sabe', r[0].length === 1 && /Ateliê/.test(r[0][0]), r[0]);
}

console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-ia: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
