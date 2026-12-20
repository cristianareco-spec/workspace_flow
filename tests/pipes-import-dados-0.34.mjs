// Pipes (0.34), sem tela: ler CSV (Pipefy, Jira, Notion, Excel, o próprio trama), adivinhar colunas,
// montar o pipe, juntar num pipe que já existe, e a tabela (filtrar, ordenar, somar, CSV de volta).
// Uso: node tests/pipes-import-dados-0.34.mjs
import { lerCsv, detectarMapa, montarPipe, juntarNoPipe, lerData, lerNumero, tipoDaColuna, tabelaDoNotion } from '../src/data/pipesImport.ts';
import { linhasDoPipe, filtrar, ordenar, somas, csvDoPipe } from '../src/data/pipesTabela.ts';
import { normPipe } from '../src/data/pipes.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const agora = new Date(2026, 11, 20, 12).getTime();

// CSV
const t1 = lerCsv('\uFEFFa;b;c\r\n1;"x;y";"diz ""oi""\nlinha 2"\r\n\r\n2;;\n');
ok(t1.length === 3 && t1[1][1] === 'x;y' && t1[1][2] === 'diz "oi"\nlinha 2' && t1[2].length === 3, 'lerCsv ; aspas e quebra: ' + JSON.stringify(t1));
ok(lerCsv('a\tb\n1\t2').at(-1)[1] === '2', 'tab');
ok(lerCsv('a,b\n1,2').at(-1)[1] === '2', 'vírgula sem quebra no fim');
// datas e números
for (const [s, d] of [['20/12/2026', '2026-12-20'], ['2026-12-20T10:00:00Z', '2026-12-20'], ['20/Dec/26 10:00 AM', '2026-12-20'], ['December 20, 2026', '2026-12-20'], ['20 de dezembro de 2026', '2026-12-20'], ['31/02/2026', '2026-02-31'], ['abc', undefined], ['', undefined]])
  if (s !== '31/02/2026') ok(lerData(s) === d, `lerData(${s}) = ${lerData(s)}`);
for (const [s, n] of [['R$ 1.234,56', 1234.56], ['1,234.56', 1234.56], ['12,5', 12.5], ['-3', -3], ['1.500', 1500], ['$ 10', 10], ['12a', undefined], ['', undefined]])
  ok(lerNumero(s) === n, `lerNumero(${s}) = ${lerNumero(s)}`);
ok(tipoDaColuna(['R$ 10', 'R$ 1.200,00', '']) === 'moeda', 'moeda');
ok(tipoDaColuna(['Alta', 'Baixa', 'Alta', 'Média', 'Alta', 'Baixa']) === 'selecao', 'seleção');
ok(tipoDaColuna(['sim', 'não', 'sim']) === 'caixa', 'caixa');
ok(tipoDaColuna(['https://a.com', 'https://b.com']) === 'url', 'url');

// Pipefy
{
  const csv = 'Título,Fase atual,Responsáveis,Vencimento,Etiquetas,Valor do contrato,Cliente,Criado em\n' +
    'Loja Azul,Proposta,"Ana, Bruno",20/12/2026,"Quente, VIP","R$ 12.000,00",Loja Azul LTDA,01/12/2026\n' +
    'Padaria,Lead,Carla,,,R$ 2.400,Padaria SA,02/12/2026\n' +
    'Ótica,Ganho,Ana,25/12/2026,VIP,"R$ 5.000,00",Ótica Visão,03/12/2026\n';
  const [cab, ...linhas] = lerCsv(csv);
  const m = detectarMapa(cab, linhas);
  ok(m.origem === 'pipefy', 'origem pipefy: ' + m.origem);
  ok(m.papeis.join() === 'titulo,fase,pessoa,prazo,tags,prop,prop,criado', 'papéis pipefy: ' + m.papeis.join());
  ok(m.tipos[5] === 'moeda' && m.tipos[6] === 'texto', 'tipos: ' + m.tipos.join());
  const pessoas = { Ana: 'u-ana' };
  const p = montarPipe(cab, linhas, m, (n) => pessoas[n] ?? n, agora);
  ok(p.fases.map((f) => f.nome).join() === 'Proposta,Lead,Ganho' && p.fases[2].final && !p.fases[0].final, 'fases: ' + JSON.stringify(p.fases));
  ok(p.cards.length === 3 && p.cards[0].card.vals.quem.join() === 'u-ana,Bruno', 'pessoas: ' + JSON.stringify(p.cards[0].card.vals));
  ok(p.cards[0].card.vals.prazo === '2026-12-20', 'prazo');
  const val = p.props.find((x) => x.nome === 'Valor do contrato');
  ok(val?.tipo === 'moeda' && p.cards[0].card.vals[val.id] === 12000, 'valor moeda');
  const tg = p.props.find((x) => x.id === 'tags');
  ok(tg.opcoes.map((o) => o.t).join() === 'Quente,VIP' && p.cards[2].card.vals.tags.length === 1 && p.cards[2].card.vals.tags[0] === tg.opcoes[1].id, 'tags sem repetir: ' + JSON.stringify(tg.opcoes));
  ok(new Date(p.cards[0].card.criado).getDate() === 1, 'criado em');
  // juntar num pipe existente: Valor do contrato (mesmo nome) vira o mesmo; VIP já existe
  const exist = [{ id: 'quem', nome: 'Responsáveis', tipo: 'pessoa' }, { id: 'prazo', nome: 'Prazo', tipo: 'data' }, { id: 'tags', nome: 'Tags', tipo: 'tags', opcoes: [{ id: 'vip0', t: 'vip', cor: 'roxo' }] }, { id: 'vc', nome: 'valor do contrato', tipo: 'moeda' }, { id: 'cli', nome: 'Cliente', tipo: 'numero' }];
  const j = juntarNoPipe(exist, p);
  ok(j.props.length === 5 && j.props.find((x) => x.id === 'tags').opcoes.length === 2, 'props juntadas: ' + JSON.stringify(j.props.map((x) => x.nome)));
  ok(j.cards[0].card.vals.vc === 12000 && j.cards[2].card.vals.tags[0] === 'vip0', 'valores remapeados: ' + JSON.stringify(j.cards[2].card.vals));
  ok(!('cli' in j.cards[0].card.vals) && /Cliente: Loja Azul LTDA/.test(j.cards[0].card.notas), 'tipo diferente vai para anotações');
}
// Jira (colunas repetidas, data em inglês)
{
  const csv = 'Summary,Issue key,Issue Type,Status,Assignee,Due Date,Labels,Labels,Story Points,Description\n' +
    'Login quebrado,APP-1,Bug,In Progress,Diego,20/Dec/26 10:00 AM,front,urgente,3,"Tela branca\nno Safari"\n' +
    'Exportar PDF,APP-2,Story,Done,Elisa,,back,,5,\n' + 'Ajustar cores,APP-3,Task,To Do,,,front,,1,\n' + 'Cache,APP-4,Task,In Progress,Diego,,,,2,\n';
  const [cab, ...linhas] = lerCsv(csv);
  const m = detectarMapa(cab, linhas);
  ok(m.origem === 'jira', 'origem jira');
  ok(m.papeis[6] === 'tags' && m.papeis[7] === 'tags' && m.papeis[3] === 'fase' && m.papeis[9] === 'notas', 'papéis jira: ' + m.papeis.join());
  ok(m.tipos[8] === 'numero', 'story points número');
  const p = montarPipe(cab, linhas, m, undefined, agora);
  ok(p.fases.map((f) => f.nome).join() === 'In Progress,To Do,Done' && p.fases[2].final, 'fases jira: ' + JSON.stringify(p.fases));
  ok(p.cards[0].card.vals.tags.length === 2 && p.cards[0].card.notas === 'Tela branca\nno Safari' && p.cards[0].card.vals.prazo === '2026-12-20', 'card jira: ' + JSON.stringify(p.cards[0].card));
  ok(p.props.some((x) => x.nome === 'Issue key'), 'chave do Jira vira propriedade');
}
// Notion (pela conexão) e planilha sem coluna de fase
{
  const n = tabelaDoNotion({ props: [{ name: 'Nome do cliente', type: 'title' }, { name: 'Etapa', type: 'status' }, { name: 'Valor', type: 'number' }, { name: 'Dono', type: 'people' }],
    rows: [{ cells: { 'Nome do cliente': 'A', Etapa: 'Novo', Valor: '10', Dono: 'Ana' } }, { cells: { 'Nome do cliente': 'B', Etapa: 'Fechado', Valor: '20' } }] });
  ok(n.mapa.papeis.join() === 'titulo,fase,prop,pessoa' && n.mapa.tipos[2] === 'numero', 'notion: ' + n.mapa.papeis.join() + ' ' + n.mapa.tipos.join());
  const p = montarPipe(n.cab, n.linhas, n.mapa, undefined, agora);
  ok(p.cards[1].card.title === 'B' && p.fases[1].final, 'notion montado');
  const [cab, ...linhas] = lerCsv('Tarefa;Horas\nComprar;2\nPagar;3');
  const q = montarPipe(cab, linhas, detectarMapa(cab, linhas), undefined, agora);
  ok(q.fases.length === 1 && q.fases[0].nome === 'Entrada' && q.cards.length === 2, 'sem coluna de fase vai para Entrada');
  // limite
  const muitas = [['Título'], ...Array.from({ length: 620 }, (_, i) => [`c${i}`])];
  const g = montarPipe(muitas[0], muitas.slice(1), detectarMapa(muitas[0], muitas.slice(1)), undefined, agora);
  ok(g.cards.length === 500 && g.cortados === 120, 'limite de 500 cards: ' + g.cards.length + ' ' + g.cortados);
}

// Tabela e CSV de volta (ida e volta pelo trama)
{
  const props = [{ id: 'quem', nome: 'Responsáveis', tipo: 'pessoa' }, { id: 'prazo', nome: 'Prazo', tipo: 'data' }, { id: 'tags', nome: 'Tags', tipo: 'tags', opcoes: [] }, { id: 'v', nome: 'Valor', tipo: 'moeda' }, { id: 'f', nome: 'Comissão', tipo: 'formula', formula: 'prop("Valor") * 0.1' }];
  const fase = (id, nome, extra = {}) => ({ id, type: 'pipe', data: { pipe: 'V', pipeId: 'v', fase: nome, props, ...extra } });
  const card = (id, pai, title, vals, y, extra = {}) => ({ id, type: 'pipecard', parentId: pai, position: { y }, data: { title, vals, desde: agora - 2 * 86400000, criado: agora - 5 * 86400000, ...extra } });
  const nodes = [fase('a', 'Lead', { limite: 1 }), fase('b', 'Ganho', { final: true }), card('1', 'a', 'Zeta', { v: 100, quem: ['eu'] }, 200, { estado: 'problema' }), card('2', 'a', 'Alfa', { v: 300 }, 100), card('3', 'b', 'Beta, "SA"', { v: 50 }, 0, { notas: '=HYPERLINK("x")' })];
  const edges = [{ source: 'a', target: 'b' }];
  const { linhas, fases } = linhasDoPipe(nodes, edges, 'v');
  ok(linhas.map((l) => l.card.title).join() === 'Alfa,Zeta,Beta, "SA"' && fases.length === 2, 'linhas na ordem das fases e de cima para baixo');
  ok(filtrar(linhas, { busca: 'zeta' }, props).length === 1, 'busca');
  ok(filtrar(linhas, { fases: ['b'] }, props).length === 1, 'filtro fase');
  ok(filtrar(linhas, { estado: 'problema' }, props).length === 1 && filtrar(linhas, { estado: 'ok' }, props).length === 2, 'filtro estado');
  ok(filtrar(linhas, { estado: 'parados' }, props, undefined, agora).length === 2, 'parados (limite 1 dia, final não conta)');
  ok(filtrar(linhas, { pessoa: 'eu' }, props).length === 1, 'meus cards');
  ok(ordenar(linhas, 'v', -1, props).map((l) => l.card.title)[0] === 'Alfa', 'ordenar por valor desc');
  ok(ordenar(linhas, 'f', 1, props).map((l) => l.card.title)[0] === 'Beta, "SA"', 'ordenar por fórmula');
  ok(ordenar(linhas, 'card', 1, props)[0].card.title === 'Alfa', 'ordenar por título');
  const s = somas(linhas, props);
  ok(s.v === 450 && s.f === 45, 'somas: ' + JSON.stringify(s));
  const csv = csvDoPipe(linhas, props, (id) => (id === 'eu' ? 'Eu Mesmo' : id), agora);
  ok(csv.includes('"Beta, ""SA"""') && csv.includes(`'=HYPERLINK`), 'csv escapa e neutraliza fórmula de planilha: ' + csv);
  ok(csv.includes('Zeta;Lead;Deu problema;2;Eu Mesmo;;;100;10'), 'linha do csv: ' + csv.split('\r\n')[2]);
  // volta: o CSV do trama é lido como trama e mantém fase, estado e valores
  const [cab, ...ls] = lerCsv(csv);
  const m = detectarMapa(cab, ls);
  ok(m.origem === 'trama' && m.papeis.join() === 'titulo,fase,estado,ignorar,pessoa,prazo,tags,prop,prop,subtarefas,notas,criado', 'ida e volta: ' + m.origem + ' ' + m.papeis.join());
  const p = montarPipe(cab, ls, m, undefined, agora);
  ok(p.cards[1].card.estado === 'problema' && p.fases.map((f) => f.nome).join() === 'Lead,Ganho', 'estado e fases de volta');
}

// ---- achados da revisão independente ----
ok(lerNumero('1,234') === 1.234 && lerNumero('1234,5') === 1234.5, 'número com vírgula decimal (como o CSV do trama sai)');
{
  // juntar: coluna de seleção indo para um campo de texto do pipe leva o texto, não o id
  const cab = ['Título', 'Prioridade', 'Rótulos'];
  const linhas = [['A', 'Alta', 'x, y'], ['B', 'Baixa', ''], ['C', 'Alta', '']];
  const mapa = detectarMapa(cab, linhas); mapa.papeis = ['titulo', 'prop', 'prop']; mapa.tipos = [undefined, 'selecao', 'tags'];
  const imp = montarPipe(cab, linhas, mapa, undefined, agora);
  const ex = [{ id: 'pr', nome: 'Prioridade', tipo: 'texto' }, { id: 'ro', nome: 'Rótulos', tipo: 'texto' }];
  const j = juntarNoPipe(ex, imp);
  ok(j.cards[0].card.vals.pr === 'Alta' && j.cards[1].card.vals.pr === 'Baixa', 'seleção virou id no campo texto: ' + JSON.stringify(j.cards[0].card.vals));
  ok(j.cards[0].card.vals.ro === 'x, y', 'tags viraram ids no campo texto: ' + JSON.stringify(j.cards[0].card.vals.ro));
}
{
  // coluna com nome de campo base marcada como Propriedade: lista continua lista
  const cab = ['Título', 'Responsáveis', 'Tags'];
  const linhas = [['A', 'Ana, Bruno', 'front, back']];
  const mapa = detectarMapa(cab, linhas); mapa.papeis = ['titulo', 'prop', 'prop'];
  const imp = montarPipe(cab, linhas, mapa, undefined, agora);
  const v = imp.cards[0].card.vals;
  ok(Array.isArray(v.quem) && v.quem.join() === 'Ana,Bruno', 'Responsáveis como propriedade virou texto: ' + JSON.stringify(v.quem));
  ok(Array.isArray(v.tags) && v.tags.length === 2, 'Tags como propriedade virou texto: ' + JSON.stringify(v.tags));
}
{
  // datas: impossível não entra; mês primeiro (planilha americana) reconhecido pela coluna; prazo ilegível vai para as anotações
  ok(lerData('31/02/2026') === undefined, '31/02 aceito');
  ok(lerData('29/02/2028') === '2028-02-29', 'ano bissexto');
  ok(lerData('12/20/2026') === '2026-12-20', '12/20/2026 não lido');
  ok(lerData('03/04/2026', 'md') === '2026-03-04' && lerData('03/04/2026') === '2026-04-03', 'ordem dia/mês');
  const cab = ['Título', 'Due Date'];
  const linhas = [['A', '03/04/2026'], ['B', '12/25/2026'], ['C', 'semana que vem']];
  const mapa = detectarMapa(cab, linhas); mapa.papeis = ['titulo', 'prazo'];
  const imp = montarPipe(cab, linhas, mapa, undefined, agora);
  ok(imp.cards[0].card.vals.prazo === '2026-03-04', 'coluna americana: ' + imp.cards[0].card.vals.prazo);
  ok(!imp.cards[2].card.vals.prazo && /Prazo: semana que vem/.test(imp.cards[2].card.notas ?? ''), 'prazo ilegível sumiu');
}
{
  // CSV: espaço antes da aspa; apóstrofo de proteção tirado na volta
  const t = lerCsv("a,b,c\n1, \"x,y\",'+55 11 9999\n");
  ok(t[1][1] === 'x,y', 'aspas depois de espaço: ' + JSON.stringify(t[1]));
  ok(t[1][2] === '+55 11 9999', 'apóstrofo não saiu: ' + t[1][2]);
}
console.log(erros.length ? `pipes-import-dados: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-import-dados: sem erros');
process.exit(erros.length ? 1 : 0);
