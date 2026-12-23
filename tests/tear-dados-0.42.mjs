// Tear (0.42): as contas do desenho do mutirão, sem tela. node tests/tear-dados-0.42.mjs
import { criarMutirao, foiParada, PARADA_POR_VOCE } from '../src/data/mutirao.ts';
import { contratar, CONFERINDO, relogioDePerguntas } from '../src/data/novelos.ts';
import { comoTerminou, perguntasAbertas, resumoDoFecho } from '../src/data/painelNovelos.ts';
import {
  alturaDaCarreira, caminhoDo, colunas, desenharTear, emTokens, duracao, historicoDeGasto, juntar, linhaDaTarefa, linhasDoPano, lugarDoNovelo, medirFio, numeroCurto, pedidosDo, situacaoDo, TEAR, torcao, turmaInicial,
} from '../src/data/tearMutirao.ts';

let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const T = (id, novelo, depende = [], x = {}) => ({ id, titulo: 'Tarefa ' + id, pedido: 'Faça ' + id, novelo, depende, conferir: [], estado: 'esperando', tentativas: 0, trabalhos: [], ...x });
const novelos = [{ ...contratar('despachante', 'z', 1), nome: 'Zé' }, { ...contratar('corretor', 'p', 1), nome: 'Pingo' }, { ...contratar('garimpeiro', 'g', 1), nome: 'Faro' }, { ...contratar('fiscal', 'l', 1), nome: 'Lupa' }];
const AGORA = new Date(2026, 11, 22, 15, 0).getTime();

/* ---------- Colunas ---------- */
{
  const c = colunas([T('a', 'z'), T('b', 'p', ['a']), T('c', 'z', ['a']), T('d', 'p', ['c'])]);
  igual([...c], [['a', 0], ['b', 1], ['c', 1], ['d', 2]], 'cada tarefa depois do que ela espera');
  const s = colunas([T('a', 'z'), T('b', 'z'), T('c', 'z')]);
  igual([...s.values()], [0, 1, 2], 'um novelo faz uma por vez: tarefas soltas dele ficam em fila');
  const j = colunas([T('a', 'z'), T('b', 'p')]);
  igual([...j.values()], [0, 0], 'novelos diferentes sem espera ficam na mesma coluna');
  // A ordem em que o plano foi escrito não pode por uma tarefa antes do que ela espera.
  const f = colunas([T('b', 'z', ['a']), T('a', 'z')]);
  ok(f.get('a') < f.get('b'), 'escrita fora de ordem, a que espera vem depois');
  const volta = colunas([T('a', 'z', ['b']), T('b', 'p', ['a'])]);
  ok(volta.size === 2 && [...volta.values()].every(Number.isFinite), 'plano estragado que dá volta não trava');
}

/* ---------- Desenho ---------- */
{
  const ts = [T('a', 'z'), T('b', 'p', ['a']), T('c', 'g', ['a']), T('d', 'z', ['b', 'c'])];
  const d = desenharTear(ts, ['z', 'p', 'g'], 1000);
  igual(d.faixas.length, 3, 'uma faixa por quem trabalha');
  igual(d.cols, 3, 'três momentos');
  ok(d.estacoes.a.x < d.estacoes.b.x && d.estacoes.b.x === d.estacoes.c.x && d.estacoes.c.x < d.estacoes.d.x, 'mesma coluna, mesmo x');
  ok(d.passo >= TEAR.passo.min && d.passo <= TEAR.passo.max, 'passo dentro do que dá para ler');
  igual(d.largura, 1000, 'os fios vão até a malha, na largura pedida');
  igual(desenharTear([T('a', 'z')], ['z'], 1000).largura, 1000, 'uma tarefa só também estica até a malha');
  const larga = desenharTear(Array.from({ length: 12 }, (_, i) => T('t' + i, 'z', i ? ['t' + (i - 1)] : [])), ['z'], 1000);
  ok(larga.largura > 1000 && larga.passo === TEAR.passo.min, 'doze em fila não espremem: a largura cresce e o texto continua inteiro');
  const xs = Object.values(larga.estacoes).map((e) => e.x);
  ok(xs.every((x, i) => !i || x - xs[i - 1] >= TEAR.passo.min), 'nenhum nó em cima do outro');
  ok(xs.at(-1) < larga.fim && larga.fim < larga.largura + 1, 'o último nó fica antes do pente');

  // Nome comprido: a faixa cresce para ele aparecer inteiro, em vez de cortar.
  const curto = desenharTear([T('a', 'z'), T('b', 'p')], ['z', 'p'], 1000), comprido = desenharTear([T('a', 'z', [], { titulo: 'Conferir com o fornecedor o prazo de entrega de cada peça da coleção de verão' }), T('b', 'p')], ['z', 'p'], 1000);
  ok(comprido.faixa > curto.faixa && comprido.altura === 2 * comprido.faixa, 'nome comprido abre a faixa');
  ok(curto.faixa >= TEAR.fio + 26 + 36 + 32, 'nome curto tem lugar para duas linhas e o que está acontecendo');
  ok(comprido.faixas[1].y - comprido.faixas[0].y === comprido.faixa, 'todas as faixas têm a mesma altura');
  ok(desenharTear([T('a', 'z', [], { titulo: 'x'.repeat(80) })], ['z'], 600).faixa <= TEAR.fio + 26 + 18 * 5 + 40, 'palavra sem espaço não abre a faixa sem fim');

  // Quem não tem tarefa não ocupa faixa, a não ser antes de haver plano.
  igual(desenharTear(ts, ['z', 'p', 'g', 'x'], 1000).faixas.length, 3, 'convidado sem tarefa não ocupa faixa');
  igual(desenharTear([], ['z', 'p'], 1000).faixas.map((f) => f.novelo), ['z', 'p'], 'sem plano, todos os convidados esperam na faixa deles');
}

/* ---------- Fios entre faixas ---------- */
{
  const ts = [T('a', 'z'), T('b', 'p', ['a']), T('c', 'z', ['a']), T('d', 'p', ['a', 'b']), T('e', 'g', ['a', 'd'])];
  const d = desenharTear(ts, ['z', 'p', 'g'], 1200);
  igual(d.ramais.map((r) => `${r.de}${r.para}`).sort(), ['ab', 'de'], 'só o que passa de um novelo para outro, e sem repetir o que já se vê pelo caminho');
  for (const r of d.ramais) {
    const a = d.estacoes[r.de], b = d.estacoes[r.para], p = r.pontos;
    igual([p[0], p.at(-1)], [[a.x, a.y], [b.x, b.y]], `o fio ${r.de}→${r.para} liga os dois nós`);
    ok(p.every((q, i) => !i || q[0] === p[i - 1][0] || q[1] === p[i - 1][1]), 'só anda reto e vira em ângulo reto (o canto é arredondado depois)');
    ok(p.every((q, i) => !i || q[0] >= p[i - 1][0]), 'nunca volta para trás no tempo');
  }
  // Muitos fios no mesmo vão: cada um tem o seu lugar.
  const muitos = [T('a', 'z'), T('b', 'p'), T('c', 'g', ['a', 'b']), T('d', 'z', ['b']), T('e', 'p', ['a'])];
  const m = desenharTear(muitos, ['z', 'p', 'g'], 1100);
  const verticais = m.ramais.flatMap((r) => r.pontos.flatMap((q, i, l) => (i && q[0] === l[i - 1][0] && q[1] !== l[i - 1][1] ? [{ x: q[0], a: Math.min(q[1], l[i - 1][1]), b: Math.max(q[1], l[i - 1][1]), de: r.de }] : [])));
  ok(verticais.length >= 4 && verticais.every((v, i) => verticais.every((w, k) => k <= i || v.x !== w.x || v.b <= w.a || w.b <= v.a)), 'dois fios que descem no mesmo vão não ficam um em cima do outro');
  // Pulando colunas, o fio não passa por cima de um nó de outra tarefa.
  const pulo = [T('a', 'z'), T('b', 'p'), T('c', 'p', ['b']), T('d', 'p', ['c']), T('e', 'p', ['d', 'a'])];
  const q = desenharTear(pulo, ['z', 'p'], 1200), r = q.ramais.find((x) => x.de === 'a' && x.para === 'e');
  const nos = Object.values(q.estacoes).filter((e) => e.id !== 'a' && e.id !== 'e');
  const passa = (e) => r.pontos.some((b, i, l) => i && (b[1] === l[i - 1][1] ? Math.abs(b[1] - e.y) < 10 && e.x > Math.min(b[0], l[i - 1][0]) && e.x < Math.max(b[0], l[i - 1][0]) : Math.abs(b[0] - e.x) < 10 && e.y > Math.min(b[1], l[i - 1][1]) && e.y < Math.max(b[1], l[i - 1][1])));
  ok(r && !nos.some(passa), 'um fio comprido passa entre as faixas, não por dentro dos nós');
}
{
  // Faixas na ordem que cruza menos fio.
  const ts = [T('a', 'z'), T('b', 'g', ['a']), T('c', 'g', ['b']), T('d', 'p', ['c'])];
  igual(desenharTear(ts, ['z', 'p', 'g'], 1000).faixas.map((f) => f.novelo), ['z', 'g', 'p'], 'quem passa trabalho um para o outro fica vizinho');
  igual(desenharTear([T('a', 'p'), T('b', 'z')], ['z', 'p'], 1000).faixas.map((f) => f.novelo), ['z', 'p'], 'sem motivo para trocar, fica a ordem em que foram chamados');
}

/* ---------- O caminho do fio ---------- */
{
  const p = [[0, 0], [50, 0], [50, 80], [120, 80]];
  const d = caminhoDo(p, 16);
  ok(/^M0 0/.test(d) && d.endsWith('120 80') && (d.match(/A/g) ?? []).length === 2, `dois cantos redondos: ${d}`);
  const reto = 50 + 80 + 70, L = medirFio(p, 16);
  ok(L < reto && L > reto - 16, `o canto redondo encurta um pouco: ${L}`);
  ok(caminhoDo([[0, 0], [6, 0], [6, 6]], 16).includes('A3 3'), 'canto apertado usa um raio que cabe');
  const marcas = (torcao(p, 16, 6, 7).match(/M/g) ?? []).length;
  ok(Math.abs(marcas - L / 6) <= 1, `uma marca de torção a cada 6 px: ${marcas}`);
  igual(caminhoDo([[0, 0], [90, 0]], 16), 'M0 0L90 0', 'sem canto, uma linha só');
}

/* ---------- Onde cada novelo está ---------- */
{
  const ts = [T('a', 'z', [], { estado: 'pronta' }), T('b', 'z', ['a'], { estado: 'fazendo', trabalho: 'f1', trabalhos: ['f1'] }), T('c', 'z', ['b'])];
  const d = desenharTear(ts, ['z', 'p'], 1000), { a, b, c } = d.estacoes;
  igual(lugarDoNovelo(d, ts, 'z'), { x: b.x, tarefa: 'b', ate: b.x }, 'em cima da tarefa que está fazendo');
  const entre = lugarDoNovelo(d, [ts[0], { ...ts[1], estado: 'esperando' }, ts[2]], 'z');
  ok(entre.tarefa === 'a' && entre.x > a.x + 30 && entre.x < b.x - 30 && entre.ate === entre.x, 'entre uma e outra, espera ao lado do nó pronto, sem tapar nenhum');
  ok(lugarDoNovelo(d, ts.map((t) => ({ ...t, estado: 'esperando' })), 'z').x < a.x - 30, 'antes de começar, fica na ponta do fio');
  // Voltou para arrumar a primeira: ele rola para trás, e o fio que já passou continua.
  const v = lugarDoNovelo(d, [{ ...ts[0], estado: 'fazendo' }, { ...ts[1], estado: 'pronta' }, ts[2]], 'z');
  igual([v.x, v.ate], [a.x, b.x], 'arrumar uma tarefa antiga não desmancha o fio');
  const tudo = lugarDoNovelo(d, ts.map((t) => ({ ...t, estado: 'pronta' })), 'z');
  ok(tudo.ate === d.fim && tudo.x > c.x + 30 && tudo.x <= d.fim, 'terminou tudo: leva o fio até a malha e fica ali');
  const falhou = lugarDoNovelo(d, [ts[0], { ...ts[1], estado: 'falhou' }, { ...ts[2], estado: 'pulada' }], 'z');
  ok(falhou.ate === b.x && falhou.x < b.x - 30 && falhou.x > a.x + 30, 'falhou: o fio para onde partiu, e o novelo fica em cima do que restou');
  const metade = lugarDoNovelo(d, [ts[0], { ...ts[1], estado: 'pronta' }, { ...ts[2], estado: 'pulada' }], 'z');
  ok(metade.ate < d.fim, 'com tarefa que não rodou, o fio não chega na malha');
}

/* ---------- O pano ---------- */
{
  const ts = [T('a', 'z', [], { estado: 'pronta' }), T('b', 'p', ['a'], { estado: 'pronta', ressalvas: ['falta preço'] }), T('c', 'z', ['b'], { estado: 'falhou' }), T('d', 'z', ['c'], { estado: 'pulada' }), T('e', 'p', ['b'], { estado: 'fazendo' }), T('f', 'p', ['e'])];
  igual(linhasDoPano(ts).map((x) => `${x.id}:${x.como}`), ['a:tecida', 'b:frouxa', 'c:partida', 'e:tecendo', 'd:vazia', 'f:vazia'], 'uma linha por tarefa, na ordem do tempo');
}

igual([alturaDaCarreira(1, 300), alturaDaCarreira(4, 200), alturaDaCarreira(12, 200), alturaDaCarreira(0, 200)], [50, 50, 20, 50], 'carreiras em pontos inteiros, nem gordas nem finas demais');

/* ---------- Chamar a turma ---------- */
{
  const t = turmaInicial(novelos);
  igual(t, { lider: 'z', participantes: ['z', 'p', 'g'], fiscal: 'l' }, 'quem faz tarefa já vem marcado; o Fiscal só confere');
  igual(turmaInicial(novelos.map((n) => (n.id === 'g' ? { ...n, equipe: ['z', 'p'] } : n))).lider, 'g', 'quem tem equipe lidera');
  igual(turmaInicial([]), { lider: undefined, participantes: [], fiscal: undefined }, 'sem novelos');
  const g = (x) => ({ id: 'x', novelo: 'z', espaco: 'e', pedido: 'x', status: 'concluido', inicio: 1, passos: [], usados: { passos: 1, tokens: 500 }, reg: {}, ...x });
  igual(historicoDeGasto([g({}), g({ planeja: true }), g({ fiscal: true }), g({ status: 'falhou' }), g({ usados: { passos: 0, tokens: 0 } }), g({ novelo: 'p', status: 'aprovado' })]), [{ novelo: 'z', tokens: 500 }, { novelo: 'p', tokens: 500 }], 'só o que se compara com uma tarefa entra na previsão');
}

/* ---------- A frase e quem precisa da pessoa ---------- */
const raiz = (m, x = {}) => ({ id: 'r', novelo: 'z', espaco: 'e', pedido: 'Montar a loja', status: 'rodando', inicio: AGORA - 600_000, passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, mutirao: { ...criarMutirao({ objetivo: 'Montar a loja', lider: 'z', participantes: ['z', 'p'], fiscal: 'l' }), ...m }, ...x });
const filho = (id, novelo, x = {}) => ({ id, novelo, espaco: 'e', pedido: 'x', status: 'rodando', inicio: AGORA - 60_000, passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, pai: 'r', ...x });
const sit = (r, fs = []) => situacaoDo(r, [r, ...fs], novelos, AGORA);
{
  const p = sit(raiz({}), [filho('f0', 'z', { planeja: true, passos: [{ at: 1, tipo: 'ferramenta', texto: 'Leu o quadro' }] })]);
  igual([p.momento, p.titulo, p.texto], ['planejando', 'Zé está montando o plano.', 'Leu o quadro.'], 'planejando, com o passo de verdade');
  igual(sit(raiz({})).texto, undefined, 'sem passo ainda, não inventa o que ele está fazendo');
  const ts = [T('a', 'z'), T('b', 'p', ['a'])];
  const a = sit(raiz({ fase: 'aprovar', tarefas: ts }, { status: 'esperando' }));
  igual([a.momento, a.titulo, a.texto], ['aprovar', 'O plano está pronto para você ver.', '2 tarefas para Zé e Pingo. Nada começa antes do seu sim.'], 'aprovar');
  const r = raiz({ fase: 'rodando', tarefas: [{ ...ts[0], estado: 'fazendo', trabalho: 'f1', trabalhos: ['f1'] }, ts[1]] });
  igual([sit(r, [filho('f1', 'z')]).titulo, sit(r, [filho('f1', 'z')]).texto], ['Zé está trabalhando.', 'Tarefa a.'], 'um trabalhando');
  const dois = raiz({ fase: 'rodando', tarefas: [{ ...ts[0], estado: 'fazendo', trabalho: 'f1', trabalhos: ['f1'] }, { ...ts[1], depende: [], estado: 'fazendo', trabalho: 'f2', trabalhos: ['f2'] }] });
  igual(sit(dois, [filho('f1', 'z'), filho('f2', 'p')]).titulo, 'Zé e Pingo estão trabalhando.', 'dois trabalhando');

  const pergunta = { texto: 'Pingo quer apagar 3 cards.', ferramenta: 'apagar_elementos', detalhe: 'Entrada, Saída e Teste' };
  const q = sit(dois, [filho('f1', 'z'), filho('f2', 'p', { status: 'esperando', pergunta, passos: [{ at: 5, tipo: 'perguntou', texto: 'x' }] })]);
  igual([q.momento, q.titulo, q.pedidos.length, q.pedidos[0].novelo, q.pedidos[0].tarefa], ['pergunta', 'Pingo precisa de você.', 1, 'p', 'b'], 'quem pergunta passa na frente de tudo');
  // Um ajudante chamado por quem faz a tarefa também conta.
  const neto = filho('f3', 'g', { pai: 'f2', status: 'esperando', pergunta, passos: [{ at: 3, tipo: 'perguntou', texto: 'x' }] });
  const pd = pedidosDo(dois, [dois, filho('f1', 'z'), filho('f2', 'p', { status: 'esperando', pergunta, passos: [{ at: 5, tipo: 'perguntou', texto: 'x' }] }), neto]);
  igual(pd.map((x) => [x.trabalho, x.novelo, x.tarefa]), [['f3', 'g', 'b'], ['f2', 'p', 'b']], 'quem perguntou primeiro é respondido primeiro, e o ajudante aponta a tarefa certa');

  // O que vale é a hora da pergunta: um passo que chega depois não muda a vez de ninguém.
  const pergunta2 = (em) => ({ ...pergunta, em });
  const tarde = filho('f1', 'z', { status: 'esperando', pergunta: pergunta2(20), passos: [{ at: 20, tipo: 'perguntou', texto: 'x' }] });
  const cedo = filho('f2', 'p', { status: 'esperando', pergunta: pergunta2(10), passos: [{ at: 10, tipo: 'perguntou', texto: 'x' }, { at: 90, tipo: 'ferramenta', texto: 'Passou para um ajudante' }] });
  igual(pedidosDo(dois, [dois, tarde, cedo]).map((x) => [x.trabalho, x.em]), [['f2', 10], ['f1', 20]], 'quem perguntou primeiro continua na frente, mesmo com passo novo');
  // A mesma lista serve ao aviso: todas as perguntas abertas, de qualquer entrega, inclusive a do próprio mutirão.
  const outro = { ...raiz({ fase: 'aprovar', tarefas: ts }, { status: 'esperando', pergunta: { texto: 'Posso começar?', ferramenta: 'aprovar_plano', em: 15 } }), id: 'r2' };
  const so = { ...filho('s1', 'g', { status: 'esperando', pergunta: pergunta2(5) }), pai: undefined };
  igual(perguntasAbertas([dois, tarde, cedo, outro, so]).map((x) => [x.t.id, x.raiz.id, x.em]), [['s1', 's1', 5], ['f2', 'r', 10], ['r2', 'r2', 15], ['f1', 'r', 20]], 'uma por pergunta, na ordem em que chegaram, com a entrega de cada uma');
  igual(perguntasAbertas([{ ...so, status: 'rodando' }, { ...so, id: 's2', pergunta: undefined }]).length, 0, 'sem pergunta aberta, nada');

  const pausa = (x) => sit(raiz({ fase: 'rodando', tarefas: ts, pausa: x }, { status: 'esperando' }));
  igual([pausa({ motivo: 'limite', volta: AGORA + 40 * 60_000 }).titulo, pausa({ motivo: 'limite', volta: AGORA + 40 * 60_000 }).texto], ['A sua assinatura chegou no limite.', 'Volta às 15:40 e o trabalho continua sozinho.'], 'limite com hora: volta sozinho');
  igual(pausa({ motivo: 'limite' }).texto, 'O trabalho espera por você para continuar.', 'limite sem hora: não promete que volta sozinho');
  igual(pausa({ motivo: 'conta' }).titulo, 'A IA está desconectada.', 'conta');
  igual(pausa({ motivo: 'orcamento' }).titulo, 'O gasto combinado acabou.', 'orçamento');
  igual(pausa({ motivo: 'fechou' }).titulo, 'O trama fechou no meio do trabalho.', 'fechou');
  igual(pausa({ motivo: 'voce' }).titulo, 'Pausado por você.', 'pausa da pessoa');
  const parando = sit(raiz({ fase: 'rodando', tarefas: [{ ...ts[0], estado: 'fazendo', trabalho: 'f1', trabalhos: ['f1'] }, ts[1]], pausa: { motivo: 'voce' } }), [filho('f1', 'z')]);
  igual(parando.texto, 'Zé termina o que começou e nada novo começa.', 'pausa com alguém no meio diz o que ainda anda');

  igual(sit(raiz({ fase: 'conferindo', tarefas: ts.map((t) => ({ ...t, estado: 'pronta' })) })).titulo, 'Lupa está conferindo a entrega.', 'conferindo');
  const espera = sit(raiz({ fase: 'rodando', tarefas: [{ ...ts[0], depoisDe: AGORA + 90_000, tentativas: 1 }, ts[1]] }));
  igual([espera.titulo, espera.texto], ['Uma pausa curta antes de tentar de novo.', 'Às 15:01.'], 'espera entre tentativas');
  igual(sit(raiz({ fase: 'rodando', tarefas: ts })).titulo, 'Esperando um novelo ficar livre.', 'sem ninguém livre, diz isso');
  const fim = (st, tt, x = {}) => sit(raiz({ fase: 'fim', tarefas: tt }, { status: st, fim: AGORA, ...x }));
  const feitas = ts.map((t) => ({ ...t, estado: 'pronta' }));
  igual([fim('revisao', feitas).momento, fim('revisao', feitas).titulo], ['revisar', 'Pronto para você revisar.'], 'revisar');
  igual(fim('revisao', [feitas[0], { ...ts[1], estado: 'falhou' }]).titulo, 'Ficou pronta 1 de 2 tarefas.', 'revisar com parte pronta');
  igual(fim('aprovado', feitas).titulo, 'Aprovado.', 'aprovado');
  igual(fim('desfeito', feitas).titulo, 'Tudo foi desfeito.', 'desfeito');
  igual([fim('falhou', [], { resposta: 'A IA respondeu sem entregar o plano.\nmais' }).momento, fim('falhou', [], { resposta: 'A IA respondeu sem entregar o plano.\nmais' }).texto], ['falhou', 'A IA respondeu sem entregar o plano.'], 'falhou diz o motivo');
  igual(fim('parado', feitas).titulo, 'Você parou este mutirão.', 'parado');
  igual(fim('concluido', feitas).titulo, 'Pronto.', 'pronto sem nada para revisar');
}

/* ---------- Como uma entrega terminou ---------- */
{
  const uma = (x) => { const c = comoTerminou({ ...filho('u', 'z', { status: 'revisao', ...x }), pai: undefined }, novelos); return [c.tom, c.titulo, c.nota]; };
  igual(uma({}), ['bem', 'Zé terminou.', undefined], 'terminou');
  igual(uma({ acabou: 'falhou', resposta: 'A IA respondeu com erro. Tente de novo.' }), ['mal', 'Zé não conseguiu terminar.', 'A IA respondeu com erro. Tente de novo.'], 'falhou no meio: não diz que terminou');
  igual(uma({ acabou: 'limite', resposta: 'Parei: o orçamento deste trabalho acabou.' }).slice(0, 2), ['confira', 'Zé parou antes do fim.'], 'bateu no limite');
  // Pela assinatura, a resposta é o que a IA disse e, no fim, por que o app encerrou: é essa a parte que interessa aqui.
  igual(uma({ acabou: 'limite', resposta: 'Criei os primeiros cards e vou seguir com as datas.\n\nO limite de tokens acabou antes do fim.' })[2], 'O limite de tokens acabou antes do fim.', 'bateu no limite: o motivo, não a fala da IA');
  igual(uma({ acabou: 'parado', resposta: 'Parado pela pessoa.' }), ['confira', 'Você parou Zé no meio.', undefined], 'parado por você não repete o motivo');
  igual(uma({ parecer: { ok: false, texto: CONFERINDO, por: 'Lupa' } }), ['confira', 'Zé terminou.', 'Lupa está conferindo.'], 'com o Fiscal ainda lendo');
  igual(uma({ parecer: { ok: false, texto: 'Faltou o preço em 2 cards.\nDetalhe', por: 'Lupa' } }), ['confira', 'Zé terminou.', 'Lupa achou o que ver: Faltou o preço em 2 cards.'], 'o Fiscal pediu ajuste');
  igual(uma({ parecer: { ok: true, texto: 'ok', por: 'Lupa' } }), ['bem', 'Zé terminou.', 'Lupa conferiu e aprovou.'], 'o Fiscal aprovou');
  const turma = (est, x = {}, y = {}) => { const c = comoTerminou(raiz({ fase: 'fim', tarefas: est.map((e, i) => T('t' + i, 'z', [], { estado: e, ...(e === 'pronta*' ? { estado: 'pronta', ressalvas: ['x'] } : {}) })), ...y }, { status: 'revisao', ...x }), novelos); return [c.tom, c.titulo, c.nota]; };
  igual(turma(['pronta', 'pronta']), ['bem', 'A turma terminou.', undefined], 'turma, tudo pronto');
  igual(turma(['pronta', 'falhou', 'pulada']), ['confira', 'A turma terminou 1 de 3 tarefas.', undefined], 'turma, parte');
  igual(turma(['falhou', 'pulada']), ['mal', 'A turma não terminou nenhuma tarefa.', undefined], 'turma, nada');
  igual(turma(['pronta', 'pronta*']), ['confira', 'A turma terminou.', 'Ficou algo por arrumar em 1 tarefa.'], 'turma, com ressalva');
  igual(turma(['pronta', 'falhou'], {}, { parado: true }), ['confira', 'Você parou a turma com 1 de 2 tarefas prontas.', undefined], 'turma parada por você');
  // O Fiscal aprovou o que ficou pronto, mas uma tarefa falhou: o que falta não some atrás da aprovação.
  igual(turma(['pronta', 'falhou'], { parecer: { ok: true, texto: 'ok', por: 'Lupa' } }), ['confira', 'A turma terminou 1 de 2 tarefas.', 'Lupa conferiu o que ficou pronto.'], 'aprovado pelo Fiscal com tarefa que falhou');
  // Arquivo salvo antes deste campo existir: sem saber, não inventa.
  igual(comoTerminou({ ...filho('u', 'sumiu', { status: 'revisao' }), pai: undefined }, novelos).titulo, 'O novelo terminou.', 'novelo dispensado');
  // Numa linha só (a barra do quadro): o que há para saber antes de aprovar. Quando está tudo bem, nada.
  igual(resumoDoFecho({ tom: 'bem', titulo: 'A turma terminou.', nota: 'Lupa conferiu e aprovou.' }), undefined, 'bem não tem o que avisar');
  igual(resumoDoFecho({ tom: 'mal', titulo: 'Zé não conseguiu terminar.', nota: 'A chave falhou.' }), 'Zé não conseguiu terminar.', 'o título já diz');
  igual(resumoDoFecho({ tom: 'confira', titulo: 'A turma terminou.', nota: 'Ficou algo por arrumar em 1 tarefa.' }), 'Ficou algo por arrumar em 1 tarefa.', 'título que não diz o problema dá lugar à nota');
}
{
  const r = relogioDePerguntas();
  igual([r(100), r(100), r(50), r(200)], [100, 101, 102, 200], 'a identidade da pergunta só cresce, mesmo no mesmo instante ou com o relógio atrasado');
}

/* ---------- A linha de cada tarefa ---------- */
{
  const m = (tarefas, x = {}) => ({ ...criarMutirao({ objetivo: 'x', lider: 'z', participantes: ['z', 'p'] }), fase: 'rodando', tarefas, ...x });
  const L = (mm, id, f) => linhaDaTarefa(mm, mm.tarefas.find((t) => t.id === id), f ?? [], novelos, AGORA);
  const ts = [T('a', 'z'), T('b', 'p', ['a']), T('c', 'z', ['a'])];
  igual([L(m(ts), 'a'), L(m(ts), 'b'), L(m(ts), 'c')].map((x) => x.texto), ['Na vez', 'Espera Zé', 'Em seguida'], 'esperando: de quem');
  igual(L(m([{ ...ts[0], depoisDe: AGORA + 90_000 }, ts[1]]), 'a').texto, 'Tenta de novo às 15:01', 'com hora de tentar de novo');
  const faz = m([{ ...ts[0], estado: 'fazendo', trabalho: 'f1', trabalhos: ['f1'] }, ts[1]]);
  igual([L(faz, 'a', [filho('f1', 'z', { passos: [{ at: 1, tipo: 'ferramenta', texto: 'Criou 3 cards' }, { at: 2, tipo: 'pensou', texto: 'hm' }] })]).texto, L(faz, 'a', [filho('f1', 'z')]).texto], ['Criou 3 cards', 'Começando'], 'fazendo mostra o último passo de verdade');
  igual(L(faz, 'a', [filho('f1', 'z', { status: 'esperando', pergunta: { texto: 'x', ferramenta: 'y' } })]).tom, 'pede', 'parado numa pergunta');
  const reg = { e: { nos: { n1: { depois: {} }, n2: { antes: {}, depois: {} }, n3: { depois: {} } }, setas: {} } };
  igual(L(m([{ ...ts[0], estado: 'pronta', trabalhos: ['f1'] }]), 'a', [filho('f1', 'z', { status: 'concluido', reg })]).texto, '2 criados e 1 mudado', 'pronta diz o que deixou');
  igual(L(m([{ ...ts[0], estado: 'pronta', trabalhos: ['f1'], ressalvas: ['a', 'b'] }]), 'a').texto, 'Faltou arrumar 2 pontos', 'pronta com ressalva');
  igual([L(m([{ ...ts[0], estado: 'falhou', motivo: 'x' }]), 'a').texto, L(m([{ ...ts[0], estado: 'pulada' }]), 'a').texto], ['Não deu certo', 'Não rodou'], 'as que não deram');
  // Quem parou foi a pessoa: não é erro de ninguém, então nada de vermelho.
  const parou = { ...ts[0], estado: 'falhou', motivo: PARADA_POR_VOCE };
  igual(L(m([parou]), 'a'), { texto: 'Parada', tom: 'calmo' }, 'a pessoa parou: não é erro');
  igual(linhasDoPano([parou])[0].como, 'vazia', 'e a malha não aparece rasgada');
  igual([foiParada(parou), foiParada({ ...parou, motivo: 'x' }), foiParada({ ...parou, estado: 'pronta' })], [true, false, false], 'só a que parou por você');
  igual(L(m([{ ...ts[0], consertar: ['x'] }]), 'a').texto, 'Vai voltar para arrumar', 'volta para arrumar');
}

/* ---------- Números de gente ---------- */
igual([juntar([]), juntar(['Zé']), juntar(['Zé', 'Pingo']), juntar(['Zé', 'Pingo', 'Faro'])], ['', 'Zé', 'Zé e Pingo', 'Zé, Pingo e Faro'], 'nomes');
igual([950, 12_340, 312_000, 1_000_000, 1_500_000, 2_000_000, 9_960_000].map(numeroCurto), ['950', '12 mil', '312 mil', '1 milhão', '1,5 milhão', '2 milhões', '10 milhões'], 'tokens');
igual([20_000, 4 * 60_000, 72 * 60_000, 120 * 60_000].map(duracao), ['menos de 1 min', '4 min', '1 h 12 min', '2 h'], 'tempo');

igual([950, 500_000, 1_500_000, 4_000_000].map(emTokens), ['950 tokens', '500 mil tokens', '1,5 milhão de tokens', '4 milhões de tokens'], 'tokens em português certo');

console.log(ruim ? `\n${ruim} de ${n} falharam` : `\n${n} verificações ok`);
process.exit(ruim ? 1 : 0);
