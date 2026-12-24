// A conversa com a IA ao lado do Workspace da Frota (0.41): quanto ela cobre, o que cabe no que sobrou e onde ficam as janelas.
// As medidas são as da tela de verdade, com o menu aberto (244 px) e a conversa pequena, expandida e arrastada para a esquerda,
// em três janelas de computador: a de 1024 por 640 é a menor que o app deixa.
// Uso: node --experimental-strip-types tests/frota-espaco-0.41.mjs
import { camadaQueCabe, camadasDaTarefa, camadasDaTeia, camadasDasPropostas, camadasDoProjeto, coberto, LEGIVEL, LIVRE_MIN, trazer } from '../src/data/frotaEspaco.ts';
import { aoLado, lugarDaJanela, useAbertos } from '../src/data/frotaAbertos.ts';
import { montarTeia } from '../src/data/frotaTeia.ts';
import { montarProjeto, montarTarefa } from '../src/data/frotaDentro.ts';
const erros = [], ok = (c, m) => { if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const caixa = (left, top, right, bottom) => ({ left, top, right, bottom }), nada = { esq: 0, dir: 0 };

/* ---------- quanto a conversa cobre ---------- */
const QUADROS = { 1440: caixa(244, 104, 1440, 900), 1180: caixa(244, 104, 1180, 760), 1024: caixa(244, 104, 1024, 640) };
for (const [w, nome, conversa, espera] of [
  [1440, 'pequena', caixa(1014, 282, 1422, 882), { esq: 0, dir: 426 }], [1440, 'expandida', caixa(602, 66, 1422, 882), { esq: 0, dir: 838 }], [1440, 'à esquerda', caixa(8, 202, 416, 802), { esq: 172, dir: 0 }], [1440, 'expandida à esquerda', caixa(8, 8, 828, 824), { esq: 584, dir: 0 }],
  [1180, 'pequena', caixa(754, 142, 1162, 742), { esq: 0, dir: 426 }], [1180, 'expandida', caixa(342, 66, 1162, 742), nada], [1180, 'à esquerda', caixa(8, 62, 416, 662), { esq: 172, dir: 0 }], [1180, 'expandida à esquerda', caixa(8, 8, 828, 684), { esq: 584, dir: 0 }],
  [1024, 'pequena', caixa(598, 78, 1006, 622), { esq: 0, dir: 426 }], [1024, 'expandida', caixa(186, 66, 1006, 622), nada], [1024, 'à esquerda', caixa(8, 8, 416, 552), { esq: 172, dir: 0 }], [1024, 'expandida à esquerda', caixa(8, 8, 828, 564), nada],
]) {
  const p = QUADROS[w], c = coberto(p, conversa); igual(c, espera, `${w} px, conversa ${nome}`);
  // o que sobra nunca encosta na conversa e nunca é estreito demais
  if (c !== nada && (c.esq || c.dir)) { ok(p.right - c.dir - (p.left + c.esq) >= LIVRE_MIN, `${w} px, ${nome}: sobrou menos que o mínimo`); ok(p.right - c.dir <= conversa.left || p.left + c.esq >= conversa.right, `${w} px, ${nome}: o que sobrou ainda encosta na conversa`); }
}
const Q = QUADROS[1440];
igual(coberto(Q, null), nada, 'conversa fechada'); igual(coberto(Q, undefined), nada, 'conversa que ainda não está na tela');
igual(coberto(Q, caixa(1014, 0, 1422, 104)), nada, 'conversa acima do quadro, só encostando'); igual(coberto(Q, caixa(0, 200, 244, 800)), nada, 'conversa em cima do menu, sem tocar o quadro');
igual(coberto(Q, caixa(600, 200, 1008, 800)), { esq: 764, dir: 0 }, 'conversa no meio: fica o lado maior'); igual(coberto(Q, caixa(638, 200, 1046, 800)), { esq: 0, dir: 802 }, 'lados iguais: fica o da esquerda, onde a leitura começa');
igual(coberto(caixa(0, 0, 745, 900), caixa(319, 100, 727, 700)), nada, `sobra ${LIVRE_MIN - 1}: a conversa só flutua por cima`); igual(coberto(caixa(0, 0, 746, 900), caixa(320, 100, 728, 700)), { esq: 0, dir: 426 }, `sobra ${LIVRE_MIN}: já abre espaço`);
igual(coberto(QUADROS[1024], caixa(598, 78, 1006, 622), 380), nada, 'o mínimo pode ser outro'); igual(coberto(Q, caixa(1013.6, 281.9, 1421.6, 881.9)), { esq: 0, dir: 426 }, 'medida quebrada da animação');
igual(coberto(caixa(0, 0, 1440, 900), caixa(1014, 282, 1422, 882)), { esq: 0, dir: 426 }, 'a mesma conta para a janela inteira, com o painel da tarefa');

/* ---------- trazer um trecho para dentro de outro ---------- */
igual([trazer(100, 200, 0, 700), trazer(650, 800, 0, 700), trazer(-40, 60, 0, 700), trazer(-50, 900, 0, 700), trazer(20, 900, 0, 700)], [0, -100, 40, 50, -20], 'o cartão anda só o que falta; maior que o espaço, encosta no começo');

/* ---------- o que fica quando não cabe tudo ---------- */
const agora = Date.now(), tarefa = (id, x = {}) => ({ id, root: '/p/loja', raiz: '/p/loja', projeto: 'loja', titulo: id, pedido: id, agente: 'claude', ramo: '', base: 'main', criada: agora - 1000 + id.charCodeAt(0), viva: true, atividade: 'trabalhando', desde: agora, ultimoSinal: agora, turnos: 0, mudou: { arquivos: 1, mais: 1, menos: 0 }, arquivos: [{ arquivo: `src/${id}.ts`, mais: 1, menos: 0, novo: false }], passos: [], ...x });
const proposta = (id, root = '/p/loja') => ({ id, root, projeto: 'loja', titulo: id, pedido: id, agente: 'claude', em: agora });
const teia = (l, propostas = []) => camadasDaTeia(montarTeia(l, { propostas, agora, alturas: new Map(), movidos: {} }).nos, agora).map((c) => c.toSorted().join(' '));
const pede = { atividade: 'permissao', permissao: { id: 'p', oque: 'rodar', texto: 'x' } };
igual(teia([tarefa('a'), tarefa('b', pede), tarefa('c')], [proposta('x')]), ['i:x r:/p/loja t:a t:b t:c', 'i:x r:/p/loja t:b', 'r:/p/loja t:b', 'r:/p/loja t:b', 'i:x t:b', 't:b'], 'primeiro saem os arquivos, depois o outro lado, depois quem não espera a pessoa');
igual(teia([tarefa('a'), tarefa('b')], [proposta('x'), proposta('y')]).slice(2), ['i:x i:y r:/p/loja', 'i:x r:/p/loja', 'i:x t:a', 'i:x'], 'sem ninguém esperando, as propostas'); igual(teia([tarefa('a'), tarefa('b', { juntada: { em: agora, commit: 'c' }, viva: false, atividade: 'parado' })]).slice(1), ['r:/p/loja t:a t:b', 'r:/p/loja t:a', 'r:/p/loja t:a', 't:a t:b', 't:a'], 'sem nada para decidir, quem está em andamento');
igual(teia([tarefa('a', pede), tarefa('b', { ...pede, root: '/p/site', raiz: '/p/site' })]).slice(1, 3), ['r:/p/loja t:a', 'r:/p/loja r:/p/site t:a t:b'], 'cada uma com o projeto dela, e o lado é só o do primeiro projeto');
// as propostas que acabaram de chegar; quando os dois lados não cabem, o que tem mais delas
const comLados = (l, ids, todas) => camadasDasPropostas(montarTeia([], { propostas: l.map((x) => proposta(x)), agora, alturas: new Map(), movidos: {} }).nos, ids, todas).map((c) => c.toSorted().join(' '));
igual(comLados(['x', 'y', 'w'], ['i:x', 'i:y', 'i:w']), ['i:w i:x i:y r:/p/loja', 'i:w i:x r:/p/loja', 'i:x r:/p/loja', 'i:x'], 'três propostas, duas à direita'); igual(comLados(['x', 'y'], ['i:y'])[0], 'i:y r:/p/loja', 'só as novas');
igual(comLados(['x', 'y', 'w'], ['i:y'], ['i:x', 'i:y', 'i:w']).slice(0, 2), ['i:w i:x i:y r:/p/loja', 'i:y r:/p/loja'], 'pediu a que não coube: se agora cabem, vêm todas'); igual(comLados(['x'], ['i:sumiu']).join(''), '', 'a proposta que já saiu não leva a câmera a lugar nenhum');
// por dentro de uma tarefa: trabalhando, os passos; parada, o que mudou e a entrega
const passos = [1, 2].map((n) => ({ n, tipo: 'leu', alvo: 'a', em: agora, fim: agora, ok: true })), daTarefa = (t, trabalha) => camadasDaTarefa(montarTarefa(t, { agora, alturas: new Map() }).nos, trabalha).map((c) => c.join(' '));
igual(daTarefa(tarefa('a', { passos }), true), ['p:1 p:2 mudou entrega', 'p:1 p:2', 'mudou entrega', 'entrega'], 'tarefa em andamento por dentro'); igual(daTarefa(tarefa('a', { passos, atividade: 'parado' }), false), ['p:1 p:2 mudou entrega', 'mudou entrega', 'entrega'], 'tarefa parada por dentro');
// por dentro de um projeto: as pastas; as que os agentes mexem; os números com a primeira coluna
const mod = (nome) => ({ nome, arquivos: 1, linhas: 10, area: 'front', linguagem: 'TS' }), ix = { name: 'loja', modulos: ['src', 'ui', 'server'].map(mod), ligacoes: [{ de: 'src', para: 'ui', n: 2 }, { de: 'ui', para: 'server', n: 1 }] }, doProjeto = (l) => camadasDoProjeto(montarProjeto(ix, '/p/loja', l, { alturas: new Map(), abertos: new Set() }).nos).map((c) => c.toSorted().join(' '));
igual(doProjeto([tarefa('a')]), ['d:server d:src d:ui g:a', 'd:src g:a', 'd:src numeros', 'numeros'], 'projeto por dentro, com um agente'); igual(doProjeto([])[1], '', 'projeto sem agente: esse grupo fica vazio e é pulado');
const camadas = [['tudo'], ['meio'], ['um']], z = (x) => (ids) => x[ids[0]];
igual([camadaQueCabe(camadas, z({ tudo: 0.7, meio: 1, um: 1 })), camadaQueCabe(camadas, z({ tudo: LEGIVEL - 0.01, meio: LEGIVEL, um: 1 })), camadaQueCabe(camadas, z({ tudo: 0.2, meio: 0.3, um: 0.4 })), camadaQueCabe([['tudo'], [], []], z({ tudo: 0.2 }))], [['tudo'], ['meio'], ['um'], ['tudo']], 'fica a primeira que dá para ler; se nenhuma dá, a menor');

/* ---------- janelas ---------- */
const A = () => useAbertos.getState(), dentro = (j, t) => j.x >= (t.esq ?? 0) && j.x + j.w <= t.w - (t.dir ?? 0) && j.y >= 0 && j.y + j.h <= t.h;
for (const t of [{ w: 1196, h: 796, esq: 0, dir: 426 }, { w: 1196, h: 796, esq: 584, dir: 0 }, { w: 936, h: 656, esq: 0, dir: 426 }, { w: 780, h: 536, esq: 0, dir: 426 }]) {
  useAbertos.setState({ janelas: [], aqui: new Set(), tela: t, medida: true }); for (let i = 0; i < 9; i++) A().janela({ k: ['tarefa', 'arquivo', 'passo'][i % 3], id: `x${i}`, arquivo: 'a', n: i });
  for (const j of A().janelas) ok(dentro(j, t), `janela nova em ${JSON.stringify(t)} ficou em ${[j.x, j.y, j.w, j.h]}`);
  if (t.h > 700) ok(new Set(A().janelas.slice(0, 6).map((j) => `${j.x},${j.y}`)).size === 6, `em ${JSON.stringify(t)} as janelas nascem uma em cima da outra`);
}
igual(lugarDaJanela([], { k: 'tarefa', id: 'a' }, { w: 1200, h: 700 }), { w: 520, h: 560, x: 648, y: 24 }, 'com a conversa fechada, o lugar de sempre');
// a conversa abriu: a janela sai de baixo e, se a pessoa não mexeu nela, volta para casa depois
const cheia = { w: 1196, h: 796 }, meia = { ...cheia, esq: 0, dir: 426 }, outra = { ...cheia, esq: 584, dir: 0 };
const j0 = { x: 644, y: 24, w: 520, h: 560 }, j1 = aoLado(j0, meia), j2 = aoLado(j1, outra), j3 = aoLado(j2, cheia);
ok(dentro(j1, meia) && j1.w === 520, `a janela não saiu de baixo da conversa: ${JSON.stringify(j1)}`); ok(dentro(j2, outra), `a conversa mudou de lado e a janela ficou em ${JSON.stringify(j2)}`); igual([j3.x, j3.y, j3.w, j3.h, 'casa' in j3 && j3.casa], [644, 24, 520, 560, undefined], 'a conversa fechou e a janela não voltou para casa');
const livre = { x: 40, y: 24, w: 520, h: 560 }; ok(aoLado(livre, meia) === livre, 'janela que já está livre não sai do lugar');
const grande = aoLado({ x: 0, y: 0, w: 1196, h: 796 }, meia); igual([grande.x, grande.w], [0, 770], 'a janela em tela cheia ocupa o que sobrou'); igual((({ x, w }) => [x, w])(aoLado(grande, cheia)), [0, 1196], 'e volta a ocupar tudo');
// a pessoa arrastou: a casa agora é onde ela pôs
useAbertos.setState({ janelas: [], aqui: new Set(), tela: cheia, medida: true }); const id = A().janela({ k: 'tarefa', id: 'a' }); A().medir(meia); ok(dentro(A().janelas[0], meia), 'medir com a conversa aberta não tirou a janela de baixo');
A().por(id, { x: 100, y: 60 }); A().medir(cheia); igual([A().janelas[0].x, A().janelas[0].y], [100, 60], 'a janela que a pessoa arrastou voltou sozinha para outro lugar');
// de propósito embaixo da conversa: ali fica, até o espaço mudar de novo ou a pessoa pedir a mesma janela outra vez
A().medir(meia); A().por(id, { x: 700, y: 60 }); A().medir({ ...meia }); ok(A().janelas[0].x === 700, `sem mudar o espaço, a janela andou para ${A().janelas[0].x}`); A().janela({ k: 'tarefa', id: 'a' }); ok(dentro(A().janelas[0], meia), 'pedida de novo, a janela continuou escondida embaixo da conversa');
// tela cheia com a conversa aberta ocupa a faixa livre, e a tela toda quando ela fecha
A().por(id, { x: 0, y: 0, w: 9999, h: 9999 }, true); igual([A().janelas[0].x, A().janelas[0].w], [0, 770], 'tela cheia com a conversa aberta'); A().medir(cheia); igual([A().janelas[0].x, A().janelas[0].w], [0, 1196], 'tela cheia depois que a conversa fechou');

console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
