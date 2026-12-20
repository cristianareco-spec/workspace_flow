// Pipes no quadro (0.34), regras sem tela: fases, cards como elementos, mover, termômetro,
// pipes ligados, processo do card, propriedades, fórmulas e menções.
// Uso: node tests/pipes-dados-0.34.mjs
import { normPipe, normCard, moverCard, termometro, destinos, cardsLigados, processoDoCard, progressoPipe, fasesDoPipe, diasNaFase, lugarLivre, valorDe, formulaTxt, textoDoCard, mencoes, CARD_H, TOPO, GAP, normRegras, aplicarRegras, faltamParaEntrar, fraseRegra } from '../src/data/pipes.ts';
import { calcular, mostrarFormula, dataLocal } from '../src/data/formula.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const DIA = 86400000, agora = Date.UTC(2026, 11, 20, 12);
const card = (title, dias, extra = {}) => ({ title, vals: {}, desde: agora - dias * DIA, criado: agora - 10 * DIA, ...extra });

// normalização
const f0 = normPipe({ fase: 'Triagem', cor: 'neon', props: [{ id: 'v', nome: 'Valor', tipo: 'moeda' }, { id: 'v', nome: 'dup' }, { nome: 'x', tipo: 'hack' }] });
ok(f0.pipe === 'Pipe' && !f0.cor && f0.props.length === 2 && f0.props[1].tipo === 'texto', 'normPipe devia limpar cor fora da paleta, ids repetidos e tipos estranhos: ' + JSON.stringify(f0));
ok(normPipe({}).props.map((p) => p.id).join() === 'quem,prazo,tags', 'pipe novo começa com Responsáveis, Prazo e Tags');
const c0 = normCard({ t: 'x', estado: 'zzz', vals: { quem: ['ana', 3], prazo: 'amanhã', obj: { a: 1 } } }, agora);
ok(c0.title === 'x' && !c0.estado && c0.vals.quem.join() === 'ana,3' && typeof c0.vals.obj === 'string', 'normCard devia limpar: ' + JSON.stringify(c0));

// mover e termômetro
const a = normPipe({ pipe: 'Vendas', pipeId: 'v', fase: 'Proposta', limite: 3 });
const b = normPipe({ pipe: 'Vendas', pipeId: 'v', fase: 'Ganho', final: true });
const c1 = card('Loja Azul', 5, { estado: 'problema' }), c2 = card('Padaria', 1, { vals: { prazo: '2026-12-01' } });
const t0 = termometro(a, [c1, c2], agora);
ok(t0.parados === 1 && t0.problemas === 1 && t0.atrasados === 1 && t0.nivel === 'quente', 'termômetro devia esquentar: ' + JSON.stringify(t0));
const m = moverCard(a, b, c1, agora, 'Ana');
ok(m.stats.passaram === 1 && m.stats.problemas === 1 && Math.round(m.stats.dias) === 5, 'saída soma o que passou: ' + JSON.stringify(m.stats));
ok(m.card.desde === agora && !m.card.estado && diasNaFase(m.card, agora) === 0, 'card recomeça a contar, sem problema');
ok(m.card.hist.length === 2 && m.card.hist[0].problema && m.card.hist[0].por === 'Ana' && m.card.hist[1].fase === 'Ganho', 'histórico: ' + JSON.stringify(m.card.hist));
const t1 = termometro({ ...a, stats: m.stats }, [c2], agora);
ok(t1.passaram === 1 && t1.pctProblema === 100, 'termômetro lembra o que passou');
ok(termometro(b, [m.card], agora).nivel === 'calmo', 'fase final fica calma');

// caminho, destinos e pipes ligados (cards são filhos da fase)
const nodes = [
  { id: 'p1', type: 'pipe', data: { ...a, fase: 'Lead' } }, { id: 'p2', type: 'pipe', data: a }, { id: 'p3', type: 'pipe', data: b },
  { id: 'p4', type: 'pipe', data: { pipe: 'Vendas', pipeId: 'v', fase: 'Perdido' } }, { id: 'i1', type: 'pipe', data: { pipe: 'Implantação', pipeId: 'imp', fase: 'Kickoff' } },
  { id: 'k1', type: 'pipecard', parentId: 'p3', data: m.card }, { id: 'nota', type: 'note', data: {} },
];
const edges = [{ source: 'p1', target: 'p2' }, { source: 'p2', target: 'p3' }, { source: 'p2', target: 'p4' }, { source: 'p3', target: 'i1' }, { source: 'p3', target: 'nota' }];
ok(fasesDoPipe(nodes, edges, 'v').map((n) => n.id).join() === 'p1,p2,p3,p4', 'ordem das fases pelas setas');
const ds = destinos(nodes, edges, 'p2');
ok(ds.length === 3 && ds[0].proxima && ds[1].proxima && !ds[2].proxima, 'destinos: próximas primeiro: ' + JSON.stringify(ds));
const lig = cardsLigados(nodes, edges, 'p3', 'k1', { ...m.card, vals: { valor: 12000 } }, agora);
ok(lig.length === 1 && lig[0].faseId === 'i1' && lig[0].card.raiz === 'k1' && lig[0].card.veio === 'Vendas · Ganho' && lig[0].card.vals.valor === 12000, 'seta para outro pipe cria card com os valores: ' + JSON.stringify(lig));
const nodes2 = [...nodes, { id: 'k2', type: 'pipecard', parentId: 'i1', data: lig[0].card }];
ok(cardsLigados(nodes2, edges, 'p3', 'k1', m.card, agora).length === 0, 'não cria o mesmo card duas vezes');
ok(cardsLigados(nodes, [{ source: 'p3', target: 'i1', data: { processo: true } }], 'p3', 'k1', m.card, agora).length === 0, 'seta de processo não cria card');

// lugar livre: sem encostar
const l1 = lugarLivre([], 300), l2 = lugarLivre([{ x: l1.x, y: l1.y, w: 264, h: CARD_H }], 300);
ok(l1.y === TOPO && l2.y === TOPO + CARD_H + GAP, 'próximo card vai abaixo, com folga: ' + JSON.stringify([l1, l2]));

// processo do card
const pc = processoDoCard('k1', { ...m.card, check: [{ t: 'Contrato', done: true }, { t: 'Treinar equipe', done: false }] }, { id: 'p3', x: 0, y: 0, w: 300, h: 300 }, 'roxo', agora);
ok(pc.fases.length === 3 && pc.cards.length === 2 && pc.cards[0].parentId === pc.fases[0].id && pc.cards[0].data.title === 'Treinar equipe' && pc.cards[1].parentId === pc.fases[2].id, 'checklist vira cards nas fases certas');
ok(pc.edges[0].source === 'k1' && pc.edges[0].data.processo, 'seta do processo sai do próprio card');
ok(progressoPipe([...pc.fases, ...pc.cards], pc.pipeId).feitos === 1, 'progresso do processo');

// propriedades e fórmulas
const props = [
  { id: 'quem', nome: 'Responsáveis', tipo: 'pessoa' }, { id: 'valor', nome: 'Valor', tipo: 'moeda' }, { id: 'prazo', nome: 'Prazo', tipo: 'data' },
  { id: 'seg', nome: 'Segmento', tipo: 'selecao', opcoes: [{ id: 'o1', t: 'Varejo', cor: 'azul' }] },
  { id: 'com', nome: 'Comissão', tipo: 'formula', formula: 'prop("Valor") * 0.1' },
  { id: 'tam', nome: 'Porte', tipo: 'formula', formula: 'if(prop("Valor") > 10000, "Grande", "Normal")' },
  { id: 'loop', nome: 'Loop', tipo: 'formula', formula: 'prop("Loop") + 1' },
];
const cc = { title: 'Loja Azul', vals: { quem: ['u1'], valor: 12000, prazo: '2026-12-25', seg: 'o1' }, desde: agora, criado: agora };
ok(valorDe(props[4], cc, props) === 1200, 'fórmula com prop');
ok(valorDe(props[5], cc, props) === 'Grande', 'fórmula com if');
ok(valorDe(props[3], cc, props) === 'Varejo' && valorDe(props[0], cc, props, (id) => (id === 'u1' ? 'Ana' : id)) === 'Ana', 'seleção e pessoa viram texto');
ok(valorDe(props[6], cc, props) === null, 'fórmula que chama a si mesma não trava');
ok(formulaTxt(props[4], cc, props).texto === '1.200', 'resultado formatado em pt-BR: ' + formulaTxt(props[4], cc, props).texto);
ok(textoDoCard(cc, props, () => 'Ana').includes('Comissão: 1200'), 'texto do card inclui fórmulas: ' + textoDoCard(cc, props, () => 'Ana'));
ok(calcular('dias(prop("Prazo"))', () => '2026-12-25', agora) === 5, 'dias até o prazo');
ok(calcular('round(10 / 3, 2)', () => null) === 3.33 && calcular('concat("a", 1, "b")', () => null) === 'a1b' && calcular('2 + 3 * 4', () => null) === 14, 'aritmética e funções');
ok(calcular('1 / 0', () => null) === null, 'divisão por zero vira vazio');
ok(!mostrarFormula('alert(1)', () => null).ok && !mostrarFormula('prop("x"', () => null).ok && !mostrarFormula('constructor', () => null).ok, 'fórmula estranha dá erro em palavras, nada roda');

// menções
ok(mencoes('Fala com @Ana Souza e @Bruno.', ['Ana Souza', 'Bruno', 'Carla']).join() === 'Ana Souza,Bruno', 'menções pelos nomes');

// revisão 0.34: fórmulas encadeadas não explodem (cada uma é calculada uma vez por avaliação)
{
  const ps = [{ id: 'v', nome: 'V', tipo: 'numero' }];
  for (let i = 1; i <= 6; i++) ps.push({ id: 'f' + i, nome: 'F' + i, tipo: 'formula', formula: Array.from({ length: 40 }, () => `prop("${i === 1 ? 'V' : 'F' + (i - 1)}")`).join(' + ') });
  const t0 = Date.now();
  const r = valorDe(ps[6], { title: 'x', vals: { v: 1 }, desde: 0, criado: 0 }, ps);
  ok(r === 40 ** 6, 'fórmulas encadeadas: valor ' + r);
  ok(Date.now() - t0 < 200, 'fórmulas encadeadas demoraram ' + (Date.now() - t0) + ' ms');
}
// revisão 0.34: hoje() é o dia local, não o de UTC (22h30 em São Paulo ainda é o mesmo dia)
{
  const noite = new Date(2026, 11, 20, 22, 30).getTime();
  ok(dataLocal(noite) === '2026-12-20', 'dataLocal: ' + dataLocal(noite));
  ok(calcular('hoje()', () => null, noite) === '2026-12-20', 'hoje() à noite');
  ok(calcular('dias(hoje())', () => null, noite) === 0, 'dias(hoje()) à noite');
}

// regras automáticas por fase
{
  const props = [{ id: 'quem', nome: 'Responsáveis', tipo: 'pessoa' }, { id: 'prazo', nome: 'Prazo', tipo: 'data' }, { id: 'tags', nome: 'Tags', tipo: 'tags', opcoes: [{ id: 'q', t: 'Quente', cor: 'coral' }] },
    { id: 'v', nome: 'Valor', tipo: 'moeda' }, { id: 'ok', nome: 'Contrato assinado', tipo: 'caixa' }, { id: 'pr', nome: 'Prioridade', tipo: 'selecao', opcoes: [{ id: 'a', t: 'Alta', cor: 'rosa' }] }, { id: 'f', nome: 'Total', tipo: 'formula', formula: 'prop("Valor")*2' }];
  const regras = normRegras([
    { quando: 'entrar', acao: { k: 'valor', prop: 'prazo', dias: 3 } },
    { quando: 'entrar', acao: { k: 'valor', prop: 'quem', v: ['ana'] } },
    { quando: 'entrar', acao: { k: 'valor', prop: 'tags', v: ['q', 'fantasma'] } },
    { quando: 'entrar', acao: { k: 'valor', prop: 'pr', v: 'a' } },
    { quando: 'entrar', acao: { k: 'estado', v: 'atencao' } },
    { quando: 'entrar', acao: { k: 'subtarefas', itens: ['Ligar', 'Mandar proposta', 'ligar'] } },
    { quando: 'entrar', acao: { k: 'avisar', pessoas: ['bia'] } },
    { quando: 'entrar', acao: { k: 'exigir', props: ['v', 'ok', 'f'] } },
    { quando: 'sair', acao: { k: 'exigir', props: ['v'] } },
    { quando: 'sair', acao: { k: 'limpar', prop: 'pr' } },
    { quando: 'entrar', acao: { k: 'hack' } },
    { quando: 'entrar', acao: { k: 'valor', prop: 'f', v: 9 } },
    { quando: 'entrar', off: true, acao: { k: 'estado', v: 'problema' } },
  ]);
  ok(regras.length === 11, 'normRegras tira ação desconhecida e "exigir" ao sair: ' + regras.length);
  const fase = normPipe({ pipe: 'V', pipeId: 'v', fase: 'Proposta', props, regras });
  ok(fase.regras?.length === 11, 'normPipe guarda as regras');
  const c = { title: 'Loja', vals: { quem: ['ana'] }, check: [{ t: 'Ligar', done: true }], desde: agora, criado: agora };
  ok(faltamParaEntrar(fase, c).join() === 'Valor,Contrato assinado', 'faltam: ' + faltamParaEntrar(fase, c).join());
  ok(faltamParaEntrar(fase, { ...c, vals: { v: 0, ok: true } }).length === 0, 'zero conta como preenchido; caixa marcada');
  ok(faltamParaEntrar(fase, { ...c, vals: { v: 10, ok: false } }).join() === 'Contrato assinado', 'caixa desmarcada falta');
  const r = aplicarRegras(fase, 'entrar', c, agora);
  ok(r.card.vals.prazo === '2026-12-23', 'prazo = hoje + 3: ' + r.card.vals.prazo);
  ok(r.card.vals.quem.join() === 'ana', 'pessoa não repete');
  ok(r.card.vals.tags.join() === 'q', 'tag que não existe é ignorada');
  ok(r.card.vals.pr === 'a' && r.card.estado === 'atencao', 'seleção e estado');
  ok(r.card.check.length === 2 && r.card.check[1].t === 'Mandar proposta', 'subtarefas sem repetir: ' + JSON.stringify(r.card.check));
  ok(r.avisos.length === 1 && r.avisos[0].pessoas[0] === 'bia' && /Loja.*chegou em Proposta/.test(r.avisos[0].texto), 'aviso: ' + JSON.stringify(r.avisos));
  ok(!('f' in r.card.vals), 'fórmula não é preenchida por regra');
  ok(c.vals.prazo === undefined && c.check.length === 1, 'aplicarRegras não muda o card original');
  const s = aplicarRegras(fase, 'sair', r.card, agora);
  ok(!('pr' in s.card.vals) && s.card.estado === 'atencao', 'sair limpa a prioridade');
  ok(fraseRegra(regras[0], props) === 'Prazo = hoje + 3 dias', 'frase: ' + fraseRegra(regras[0], props));
  ok(fraseRegra(regras[7], props) === 'Exigir: Valor, Contrato assinado, Total', 'frase exigir: ' + fraseRegra(regras[7], props));
  ok(fraseRegra(regras[1], props, (id) => id.toUpperCase()) === 'Pôr em Responsáveis: ANA', 'frase pessoa');
  const n = aplicarRegras(fase, 'entrar', { ...c, vals: { v: 'abc' } }, agora);
  ok(n.card.vals.v === 'abc', 'valor do card que já estava fica');
  const fn = normPipe({ fase: 'x', props, regras: [{ acao: { k: 'valor', prop: 'v', v: '12,5' } }, { acao: { k: 'estado', v: 'nenhum' } }] });
  const n2 = aplicarRegras(fn, 'entrar', { ...c, estado: 'problema' }, agora);
  ok(n2.card.vals.v === 12.5 && !n2.card.estado, 'moeda com vírgula e tirar estado: ' + JSON.stringify(n2.card));
}

{ // hoje + 1 dia no fim do horário de verão (rodar também com TZ=America/New_York): conta no calendário, não em 24 h
  const fase = normPipe({ pipe: 'P', fase: 'F', regras: [{ id: 'r', quando: 'entrar', acao: { k: 'valor', prop: 'prazo', dias: 1 } }] });
  const c = normCard({ title: 'x' });
  const meiaNoite = new Date(2026, 10, 1, 0, 30).getTime();
  const r = aplicarRegras(fase, 'entrar', c, meiaNoite);
  ok(r.card.vals.prazo === '2026-11-02', 'hoje + 1 no fim do horário de verão: ' + r.card.vals.prazo);
}

console.log(erros.length ? `pipes-dados: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-dados: sem erros');
process.exit(erros.length ? 1 : 0);
