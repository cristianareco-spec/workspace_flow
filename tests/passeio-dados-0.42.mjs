// Passeio dos novelos (0.42): para onde cada um vai e por qual caminho, sem tela. node tests/passeio-dados-0.42.mjs
import { contratar } from '../src/data/novelos.ts';
import { criarMutirao } from '../src/data/mutirao.ts';
import {
  alvoDaGravacao, alvoDaLeitura, arrumaFalas, assento, curva, destino, duracao, espalhar, falaCurta, FICA, juntarAlvo, MAX_NOS, PARADA, ponto, quemAnda, recorte, solta, trecho, voltasDaBola,
} from '../src/data/passeio.ts';
import { ramos, temasDe } from '../src/data/ramos.ts';

let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const perto = (a, b, m, k = 0.01) => ok(Math.abs(a - b) <= k, `${m}: ${a} ≠ ${b}`);
const no = (id, x = {}) => ({ id, type: 'note', position: { x: 0, y: 0 }, data: { text: id }, ...x });
const seta = (id, source, target) => ({ id, source, target });
const T0 = 1_000_000;
const trab = (id, novelo, x = {}) => ({ id, novelo, espaco: 'eq', pedido: 'p', status: 'rodando', inicio: T0, passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, ...x });
const fez = (at, alvo, texto = 'Fez algo') => ({ at, tipo: 'ferramenta', texto, ferramenta: 'x', ...(alvo ? { alvo } : {}) });

/* ---------- O que uma ferramenta tocou de verdade ---------- */
{
  const a = no('a'), b = no('b'), c = no('c');
  igual(alvoDaGravacao('q', { nodes: [a], edges: [] }, { nodes: [a, b, c], edges: [] }), { quadro: 'q', nos: ['b', 'c'], fez: 'criou' }, 'o que nasceu');
  igual(alvoDaGravacao('q', { nodes: [a, b], edges: [] }, { nodes: [a, { ...b, data: { text: 'outro' } }], edges: [] }), { quadro: 'q', nos: ['b'], fez: 'mudou' }, 'o que mudou');
  igual(alvoDaGravacao('q', { nodes: [a, b], edges: [] }, { nodes: [{ ...a }, { ...b, selected: true }], edges: [] }), undefined, 'copiar ou selecionar não é mudar');
  igual(alvoDaGravacao('q', { nodes: [a, b], edges: [] }, { nodes: [a, { ...b, position: { x: 9, y: 0 } }, c], edges: [] }), { quadro: 'q', nos: ['c'], fez: 'criou' }, 'criou e empurrou: vale o que criou');
  igual(alvoDaGravacao('q', { nodes: [a, b, c], edges: [] }, { nodes: [a, b, c], edges: [seta('1', 'a', 'b'), seta('2', 'b', 'c')] }), { quadro: 'q', nos: ['a', 'b', 'c'], fez: 'ligou' }, 'ligou: anda de uma ponta à outra, sem parar duas vezes no mesmo lugar');
  igual(alvoDaGravacao('q', { nodes: [a, b], edges: [seta('1', 'a', 'b')] }, { nodes: [a], edges: [] }), undefined, 'apagou: não há mais aonde ir');
  igual(alvoDaGravacao('q', { nodes: [a, b], edges: [seta('1', 'a', 'b')] }, { nodes: [a, b], edges: [] }), undefined, 'tirou só a ligação: também não');
  igual(alvoDaGravacao('q', { nodes: [], edges: [] }, { nodes: [], edges: [] }), undefined, 'gravou sem mudar nada: não anda');
  const muitos = Array.from({ length: 60 }, (_, i) => no('n' + i));
  const g = alvoDaGravacao('q', { nodes: [], edges: [] }, { nodes: muitos, edges: [] });
  ok(g.nos.length === MAX_NOS && g.nos[0] === 'n0' && g.nos.at(-1) === 'n59', 'criou sessenta: guarda poucos, espalhados, do primeiro ao último');
  const ligs = Array.from({ length: 30 }, (_, i) => seta('s' + i, 'n' + i * 2, 'n' + (i * 2 + 1)));
  const l = alvoDaGravacao('q', { nodes: muitos, edges: [] }, { nodes: muitos, edges: ligs });
  ok(l.nos.length <= MAX_NOS && l.nos.every((x, i) => (i % 2 ? l.nos[i - 1] === 'n' + (Number(x.slice(1)) - 1) : true)), 'muitas ligações: guarda pares inteiros, nunca meia ligação');
}
{
  igual(alvoDaLeitura('q', ['a', 'b', 'a']), { quadro: 'q', nos: ['a', 'b'], fez: 'leu' }, 'leitura guarda o que a ferramenta devolveu, sem repetir');
  igual(alvoDaLeitura('q', []), { quadro: 'q', fez: 'leu' }, 'leu um quadro vazio: sabe só o quadro');
  igual(espalhar([1, 2, 3], 5), [1, 2, 3], 'poucos: todos');
  igual(espalhar([0, 1, 2, 3, 4, 5, 6, 7, 8], 3), [0, 4, 8], 'muitos: o primeiro, o do meio e o último');
  igual(espalhar([1, 2, 3], 1), [1], 'um só: o primeiro');
  igual(espalhar([], 3), [], 'nenhum');
  igual(juntarAlvo({ quadro: 'q', nos: ['a'], fez: 'criou' }, { quadro: 'q', nos: ['b'], fez: 'mudou' }), { quadro: 'q', nos: ['a', 'b'], fez: 'criou' }, 'duas gravações na mesma ferramenta somam');
  igual(juntarAlvo(undefined, { quadro: 'q', nos: ['b'], fez: 'mudou' }), { quadro: 'q', nos: ['b'], fez: 'mudou' }, 'a primeira gravação');
  igual(juntarAlvo({ quadro: 'q', nos: ['b'], fez: 'mudou' }, undefined), { quadro: 'q', nos: ['b'], fez: 'mudou' }, 'gravação sem nada não apaga o que já sabia');
  igual(juntarAlvo({ quadro: 'q', nos: ['a'], fez: 'criou' }, { quadro: 'z', nos: ['b'], fez: 'criou' }), { quadro: 'z', nos: ['b'], fez: 'criou' }, 'mexeu em dois quadros: vale o último');
}

/* ---------- Quem está andando ---------- */
{
  const q = quemAnda([trab('1', 'z', { passos: [fez(T0 + 5, { quadro: 'eq', nos: ['a'], fez: 'leu' }, 'Leu a'), { at: T0 + 9, tipo: 'pensou', texto: 'hum' }] }), trab('2', 'p', { status: 'revisao' }), trab('3', 'g', { status: 'concluido' })]);
  ok(q.length === 1 && q[0].novelo === 'z' && q[0].trabalho === '1', 'só quem tem trabalho aberto');
  igual(q[0].passo, { at: T0 + 5, texto: 'Leu a', alvo: { quadro: 'eq', nos: ['a'], fez: 'leu' } }, 'o último passo que aconteceu em algum lugar; pensar não tem lugar');
  igual(q[0].quadro, 'eq', 'o quadro do passo');
  // Depois do lugar, fez outra coisa em lugar nenhum: aquela leitura já passou.
  const outra = (tipo) => quemAnda([trab('1', 'z', { passos: [fez(T0 + 5, { quadro: 'eq', nos: ['a'], fez: 'leu' }), { at: T0 + 6, tipo: 'pensou', texto: 'hum' }, { at: T0 + 9, tipo, texto: 'x' }, { at: T0 + 12, tipo: 'ferramenta', texto: 'y' }] })])[0].passo;
  ok(['perguntou', 'ferramenta', 'erro', 'negado', 'recusado'].every((x) => outra(x).ate === T0 + 9), 'sabe quando ele passou a fazer outra coisa: a primeira depois do lugar');
  ok(q[0].passo.ate === undefined, 'só pensar não encerra o que ele estava fazendo');
  const m = criarMutirao({ objetivo: 'x', lider: 'z', participantes: ['z', 'p'] });
  igual(quemAnda([trab('r', 'z', { mutirao: m })]).length, 0, 'quem lidera e só espera a turma não anda');
  const r = quemAnda([trab('r', 'z', { mutirao: m, status: 'esperando', pergunta: { texto: 'Aprova?', ferramenta: 'aprovar_plano', em: T0 + 7 } })]);
  ok(r.length === 1 && r[0].pede === T0 + 7, 'mas vai até você quando precisa da sua resposta');
  const dois = quemAnda([trab('1', 'z', { passos: [fez(T0 + 5, { quadro: 'eq', nos: ['a'], fez: 'leu' })] }), trab('2', 'z', { passos: [fez(T0 + 50, { quadro: 'eq', nos: ['b'], fez: 'leu' })] })]);
  ok(dois.length === 1 && dois[0].trabalho === '2', 'um corpo só por novelo: vale o passo mais novo');
  const pede = quemAnda([trab('1', 'z', { status: 'esperando', pergunta: { texto: 'Posso?', ferramenta: 'excluir_elementos', em: T0 + 2 } }), trab('2', 'z', { passos: [fez(T0 + 50, { quadro: 'eq', nos: ['b'], fez: 'leu' })] })]);
  ok(pede.length === 1 && pede[0].pede === T0 + 2, 'e a pergunta para você vem antes de qualquer passo');
  const cinco = quemAnda(['a', 'b', 'c', 'd', 'e', 'f'].map((x, i) => trab(x, x, { inicio: T0 + i, passos: [fez(T0 + 10 + i, { quadro: 'eq', nos: ['a'], fez: 'leu' })] })), 4);
  igual(cinco.map((x) => x.novelo).sort(), ['c', 'd', 'e', 'f'], 'no máximo quatro: os que mexeram por último');
  // Seis trabalham, cabem quatro: quem está andando guarda a vaga, senão um passo de fora mandaria alguém para casa no meio do caminho.
  const seis = ['a', 'b', 'c', 'd', 'e', 'f'].map((x, i) => trab(x, x, { passos: [fez(T0 + 10 + i, { quadro: 'eq', nos: ['a'], fez: 'leu' })] })), nomes = (l) => l.map((x) => x.novelo).sort().join('');
  ok(nomes(quemAnda(seis, 4, { a: true, b: true })) === 'abef', 'quem já está fora fica; as outras vagas são de quem mexeu por último');
  ok(nomes(quemAnda(seis, 4, { a: true, b: true, c: true, d: true })) === 'abcd', 'com as quatro ocupadas, ninguém mais entra');
  ok(nomes(quemAnda(seis, 4, { a: true, b: true, c: true, x: true })) === 'abc', 'quem acabou ainda está voltando para casa: a vaga dele só abre depois');
  ok(nomes(quemAnda([...seis, trab('p', 'p', { status: 'esperando', pergunta: { texto: 'Posso?', ferramenta: 'x', em: T0 } })], 4, { a: true, b: true, c: true, d: true })) === 'bcdp', 'quem precisa de você passa na frente');
  // O aviso fala da entrega inteira: numa turma, cada um sabe de que entrega faz parte.
  const turma = [trab('r', 'l', { mutirao: m }), trab('t', 'z', { pai: 'r' }), trab('s', 'p', { pai: 't' })];
  igual(quemAnda(turma).map((x) => [x.novelo, x.trabalho, x.raiz]).sort(), [['p', 's', 'r'], ['z', 't', 'r']], 'cada andante conhece o trabalho que a pessoa pediu');
  igual(quemAnda([trab('1', 'z')])[0].raiz, '1', 'trabalho avulso: a raiz é ele mesmo');
  const novo = quemAnda([trab('1', 'z')]);
  ok(novo.length === 1 && !novo[0].passo && novo[0].quadro === 'eq', 'acabou de começar: anda, ainda sem lugar');
  // Trabalho salvo por uma versão antiga ou estragado: nunca derruba a tela.
  const velho = quemAnda([trab('1', 'z', { passos: [fez(T0 + 1), { at: T0 + 2, tipo: 'ferramenta', texto: 'x', alvo: 'quebrado' }, { at: T0 + 3, tipo: 'ferramenta', texto: 'y', alvo: { quadro: 5, nos: 'a' } }] })]);
  ok(velho.length === 1 && !velho[0].passo, 'passo sem alvo, ou com alvo estragado, não leva a lugar nenhum');
}

/* ---------- Para onde vai ---------- */
{
  const cena = (x = {}) => ({ tela: 'quadro', quadro: 'eq', aviso: false, casa: true, ve: () => 'dentro', espaco: () => true, ...x });
  const a = (alvo, x = {}) => ({ novelo: 'z', trabalho: '1', quadro: alvo?.quadro ?? 'eq', ...(alvo ? { passo: { at: T0, texto: 'x', alvo } } : {}), ...x });
  const leu3 = a({ quadro: 'eq', nos: ['a', 'b', 'c'], fez: 'leu' });
  const em = (d) => (d.em === 'no' ? d.no : d.em);
  const rota = (x, c = cena()) => [0, PARADA, PARADA * 2, PARADA * 3 - 1].map((t) => em(destino(x, c, T0 + t)));
  const r0 = rota(leu3), roda = ['a', 'b', 'c', 'a', 'b'].slice('abc'.indexOf(r0[0])).slice(0, 3);
  igual(r0, [...roda, roda[2]], 'passa por cada elemento que leu, na ordem, uma vez');
  ok(new Set(['z', 'p', 'nz', 'np', 'nl', 'x1'].map((novelo) => rota({ ...leu3, novelo })[0])).size > 1, 'dois que leram o mesmo não andam colados: cada um começa por um lado');
  igual(rota(a({ quadro: 'eq', nos: ['a', 'b', 'c'], fez: 'ligou' })), ['a', 'b', 'c', 'c'], 'quem ligou vai de ponta a ponta, sempre na ordem');
  igual(rota(a({ quadro: 'eq', nos: ['a', 'b', 'c'], fez: 'criou' })), ['a', 'b', 'c', 'c'], 'e quem criou também');
  igual(em(destino(leu3, cena(), T0 + PARADA * 3 + FICA.leu + 1)), 'casa', 'leu tudo: volta para casa pensar');
  igual(em(destino(leu3, cena({ casa: false }), T0 + 1e6)), roda[2], 'sem casa à vista: fica onde parou');
  // Cards que a rolagem da fase escondeu: ele senta na fase, uma vez só, e diz que está nela.
  const naFase = cena({ onde: (x) => (x === 'fora' ? x : 'fase') });
  igual(rota(a({ quadro: 'eq', nos: ['a', 'b', 'c'], fez: 'mudou' }), naFase), ['fase', 'fase', 'fase', 'fase'], 'três cards escondidos na mesma fase são uma parada só');
  igual(new Set([0, PARADA, PARADA * 2].map((t) => destino(a({ quadro: 'eq', nos: ['a', 'b', 'c'], fez: 'mudou' }), naFase, T0 + t).vez)).size, 1, 'e a fase responde uma vez, não três');
  const criou = a({ quadro: 'eq', nos: ['a'], fez: 'criou' });
  ok(FICA.fez > FICA.leu && em(destino(criou, cena(), T0 + PARADA + FICA.leu + 1)) === 'a', 'quem mudou algo fica mais tempo ao lado do que fez');
  igual(em(destino(criou, cena(), T0 + PARADA + FICA.fez + 1)), 'casa', 'e depois volta');
  // Leu, pediu licença para apagar, apagou: não volta a passear pelo que tinha lido antes.
  const foi = (ate) => { const x = structuredClone(leu3); x.passo.ate = ate; return x; };
  igual(em(destino(foi(T0 + PARADA + 200), cena(), T0 + PARADA + 100)), roda[1], 'até lá, segue o passeio');
  igual(em(destino(foi(T0 + PARADA + 200), cena(), T0 + PARADA + 201)), 'casa', 'passou a fazer outra coisa: larga o passeio e volta');
  igual(em(destino(foi(T0 + PARADA + 200), cena({ casa: false }), T0 + PARADA + 201)), 'pilula', 'sem casa à vista: pílula');
  igual(em(destino(foi(T0 + 30), cena(), T0 + 40)), roda[0], 'duas ferramentas coladas: a encostada ainda aparece inteira');
  igual(em(destino(foi(T0 + 30), cena(), T0 + PARADA + 1)), 'casa', 'e só uma');
  igual(destino(foi(T0 + 30), cena({ tela: 'espacos', quadro: undefined, casa: false }), T0 + 1e6), { em: 'espaco', id: 'eq' }, 'em Espaços, continua no espaço em que trabalha');
  // Só anda para o que a pessoa está vendo.
  igual(em(destino(leu3, cena({ ve: (x) => (x === 'b' ? 'dentro' : 'fora') }), T0)), 'b', 'vai direto ao que está à vista');
  igual(em(destino(leu3, cena({ ve: () => 'fora' }), T0)), 'casa', 'nada à vista e a casa à vista: não sai de casa');
  igual(em(destino(leu3, cena({ ve: () => 'fora', casa: false }), T0)), 'a', 'nem casa: fica na beira, olhando para o lado de onde está mexendo');
  igual(em(destino(leu3, cena({ ve: () => undefined }), T0)), 'casa', 'elemento que não existe mais não chama ninguém');
  igual(em(destino(leu3, cena({ ve: () => undefined, casa: false }), T0)), 'pilula', 'e sem casa, espera na pílula');
  const longo = a({ quadro: 'eq', nos: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], fez: 'leu' });
  igual(new Set(Array.from({ length: 40 }, (_, i) => em(destino(longo, cena(), T0 + i * 200)))).size, 4, 'leu muita coisa: três paradas e casa, sem ziguezague sem fim');
  // Cada encostada é uma: o elemento responde uma vez por parada.
  const v1 = destino(leu3, cena(), T0), v2 = destino(leu3, cena(), T0 + 100), v3 = destino(a({ quadro: 'eq', nos: ['a'], fez: 'leu' }, { passo: { at: T0 + 9, texto: 'x', alvo: { quadro: 'eq', nos: ['a'], fez: 'leu' } } }), cena(), T0 + 100);
  ok(v1.vez === v2.vez && v1.vez !== v3.vez, 'ler de novo o mesmo elemento é outra encostada');
  // Precisa da pessoa.
  igual(em(destino(leu3 && { ...leu3, pede: T0 }, cena({ aviso: true }), T0)), 'aviso', 'precisa de você: corre até o aviso');
  igual(em(destino({ ...leu3, pede: T0 }, cena({ aviso: false }), T0)), 'casa', 'a pergunta está no card dele: espera em casa');
  igual(em(destino({ ...leu3, pede: T0 }, cena({ aviso: false, casa: false }), T0)), 'pilula', 'você deixou para depois: espera na pílula');
  igual(em(destino({ ...leu3, pede: T0 }, cena({ tela: 'outra', quadro: undefined, aviso: true, casa: false }), T0)), 'aviso', 'em qualquer tela');
  // Outras telas.
  igual(destino(leu3, cena({ tela: 'espacos', quadro: undefined, casa: false }), T0), { em: 'espaco', id: 'eq' }, 'em Espaços: senta no espaço em que está mexendo');
  igual(destino(a({ quadro: 'eq~e1', nos: ['a'], fez: 'leu' }), cena({ tela: 'espacos', quadro: undefined, casa: false }), T0), { em: 'espaco', id: 'eq' }, 'etapa: o espaço dela');
  igual(em(destino(leu3, cena({ tela: 'espacos', quadro: undefined, casa: false, espaco: () => false }), T0)), 'pilula', 'o espaço não está à vista: pílula');
  igual(em(destino(leu3, cena({ tela: 'outra', quadro: undefined, casa: false }), T0)), 'pilula', 'nas outras telas: pílula');
  igual(em(destino(leu3, cena({ tela: 'novelos', quadro: undefined }), T0)), 'nada', 'na tela Novelos ele já está lá, inteiro');
  igual(em(destino({ ...leu3, pede: T0 }, cena({ tela: 'novelos', quadro: undefined, aviso: true }), T0)), 'aviso', 'mas se o aviso está na tela, é nele que ele espera');
  igual(em(destino(leu3, cena({ quadro: 'outro', casa: false }), T0)), 'pilula', 'trabalha em outro quadro: não finge que mexe neste');
  igual(em(destino(leu3, cena({ quadro: 'outro' }), T0)), 'casa', 'a não ser que a casa dele seja aqui');
  igual(em(destino(a(undefined), cena(), T0)), 'casa', 'ainda não fez nada: em casa');
  igual(em(destino(a({ quadro: 'eq', fez: 'leu' }), cena({ casa: false }), T0)), 'pilula', 'leu um quadro vazio: pílula');
  // O relógio do computador voltou, ou o passo veio "do futuro": não quebra.
  igual(em(destino(leu3, cena(), T0 - 5000)), roda[0], 'hora para trás: primeira parada');
}

/* ---------- O caminho ---------- */
{
  ok(duracao(0) >= 380 && duracao(540) > 560 && duracao(540) < 760 && duracao(5000) <= 950, 'curto é rápido, longo não arrasta');
  ok([0, 100, 300, 700, 1500].every((d, i, l) => !i || duracao(d) >= duracao(l[i - 1])), 'mais longe nunca é mais rápido');
  perto(solta(0), 0, 'sai do zero'); perto(solta(1), 1, 'chega inteiro'); perto(solta(-1), 0, 'antes da hora'); perto(solta(2), 1, 'depois da hora');
  const v = Array.from({ length: 101 }, (_, i) => solta(i / 100)), ganho = v.slice(1).map((x, i) => x - v[i]);
  ok(ganho.every((g) => g >= 0), 'nunca volta no caminho');
  const pico = ganho.indexOf(Math.max(...ganho));
  ok(pico > 25 && pico < 45, `o mais rápido é antes do meio (${pico}%)`);
  ok(ganho.at(-1) < 0.002 && ganho[0] < 0.004, 'sai macio e pousa macio');
  const A = [0, 0], B = [600, 0], c = curva(A, B);
  ok(c[1] < 0 && c[1] > -260, 'na horizontal, faz um arco por cima');
  ok(Math.abs(curva([0, 0], [0, 600])[0]) > 10, 'na vertical, o arco vai para o lado: o fio não vira uma linha dura');
  ok(Math.abs(curva([0, 0], [20, 0])[1]) < 20, 'perto, quase não sobe');
  igual(ponto(A, c, B, 0), A, 'o caminho começa onde ele está'); igual(ponto(A, c, B, 1), B, 'e termina no destino');
  const meio = trecho(A, c, B, 0, 0.5);
  igual(meio[0], A, 'o fio começa na saída'); igual(meio[2], ponto(A, c, B, 0.5), 'e vai até onde a bola está');
  const resto = trecho(A, c, B, 0.5, 1);
  igual(resto[0], ponto(A, c, B, 0.5), 'recolhendo: a ponta de trás anda'); igual(resto[2], B, 'até o novelo');
  const t1 = ponto(A, c, B, 0.25), t2 = ponto(...trecho(A, c, B, 0, 0.5), 0.5);
  perto(t1[0], t2[0], 'o fio passa por onde a bola passou'); perto(t1[1], t2[1], 'nos dois eixos');
  ok(voltasDaBola(600, 18) > 180 && voltasDaBola(-600, 18) < -180, 'rola para o lado em que vai');
  ok(Number.isFinite(voltasDaBola(0, 18)), 'subindo reto também gira sem erro');
}

/* ---------- Onde senta ---------- */
{
  const area = { x: 0, y: 48, w: 1600, h: 820 }, tam = 60;
  const el = { x: 400, y: 300, w: 300, h: 160 };
  const s = assento(el, area, 0, tam);
  ok(s.p[0] > 600 && s.p[0] < 700 && s.p[1] >= 300 && s.p[1] <= 312 && s.fora == null, 'na borda de cima, à direita, com os pés no elemento');
  const [s1, s2, s3] = [0, 1, 2].map((i) => assento(el, area, i, tam, 3));
  ok(s1.p[0] === s.p[0] && s1.p[0] - s2.p[0] > 30 && s2.p[0] - s3.p[0] > 30 && s2.p[1] === s.p[1], 'três no mesmo lugar ficam lado a lado, e quem já estava ali não sai do lugar');
  const alto = assento({ x: 400, y: -200, w: 300, h: 600 }, area, 0, tam);
  ok(alto.p[1] >= area.y + tam * 0.86, 'elemento que passa do topo: ele fica inteiro na tela');
  const largo = assento({ x: -500, y: 300, w: 3000, h: 400 }, area, 0, tam);
  ok(largo.p[0] <= area.x + area.w - tam / 2 && largo.p[0] > 1400, 'elemento maior que a tela: senta na parte que se vê');
  const fino = assento({ x: 400, y: 300, w: 40, h: 40 }, area, 0, tam);
  perto(fino.p[0], 420, 'elemento pequeno: no meio dele', 1);
  const fora = assento({ x: 2400, y: 300, w: 300, h: 160 }, area, 0, tam);
  ok(fora.p[0] <= area.x + area.w && fora.p[0] > 1500 && fora.fora != null && Math.abs(fora.fora) < 25, 'elemento à direita da tela: na beira direita, apontando para lá');
  const acima = assento({ x: 700, y: -900, w: 300, h: 160 }, area, 0, tam);
  ok(acima.p[1] <= area.y + 104 && acima.fora < -60 && acima.fora > -120, 'elemento acima: na beira de cima, apontando para cima');
  // A fala (62 px, duas linhas) fica 14 px acima dos pés de quem está sentado e 40 px acima de quem espera na beira: nunca passa da barra de cima.
  ok(acima.p[1] - 40 - 62 >= area.y, `na beira de cima a fala cabe inteira abaixo da barra (${acima.p[1]})`);
  for (const y of [-200, 48, 60, 90, 130]) { const q = assento({ x: 400, y, w: 300, h: 600 }, area, 0, tam); ok(q.p[1] - 14 - 62 >= area.y, `elemento com o topo em ${y}: a fala não entra na barra de cima (${q.p[1]})`); }
  const fila = (e, n) => Array.from({ length: n }, (_, i) => assento(e, area, i, tam, n).p[0]), separados = (l) => l.every((x, i) => x >= area.x + tam / 2 && x <= area.x + area.w - tam / 2 && (!i || l[i - 1] - x > tam * 0.6));
  const estreito = fila({ x: 400, y: 300, w: 120, h: 80 }, 4);
  ok(separados(estreito), 'quatro num elemento estreito: nenhum em cima do outro, nenhum fora da tela');
  perto((estreito[0] + estreito[3]) / 2, 460, 'e a fila fica no meio dele', 1);
  ok(separados(fila({ x: -200, y: 300, w: 240, h: 80 }, 4)), 'elemento na beira esquerda: a fila inteira anda para dentro da tela');
  ok(separados(fila({ x: 1590, y: 300, w: 240, h: 80 }, 4)), 'na beira direita também');
}

/* ---------- O elemento responde só no pedaço que se vê ---------- */
{
  const area = { x: 6, y: 52, w: 1588, h: 832 }, canto = { x: 0, y: 760, w: 212, h: 190 }, nums = (s) => [...s.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])]);
  igual(recorte({ x: 400, y: 300, w: 300, h: 160 }, area, canto), 'none', 'inteiro à vista: sem recorte');
  const alto = nums(recorte({ x: 400, y: -100, w: 300, h: 1400 }, area));
  igual(alto, [[-24, 152], [324, 152], [324, 984], [-24, 984]], 'maior que a tela: do fim da barra de cima até o começo das ferramentas');
  const tapado = nums(recorte({ x: 100, y: 600, w: 300, h: 260 }, area, canto));
  igual(tapado, [[-24, -24], [324, -24], [324, 284], [112, 284], [112, 160], [-24, 160]], 'em cima do minimapa: sem o canto dele');
  const atras = nums(recorte({ x: 20, y: 790, w: 100, h: 60 }, area, canto));
  ok(atras.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)) && Math.max(...atras.map((x) => x[1])) <= 84, 'inteiro atrás do minimapa: recorte válido');
}

/* ---------- Ramos ---------- */
{
  const s = [seta('1', 'a', 'b'), seta('2', 'b', 'c'), seta('3', 'c', 'b'), seta('4', 'x', 'x'), seta('5', 'd', 'e')], r = ramos(s, [{ id: 'a', fechado: true }, { id: 'd', fechado: false }, { id: 'z', fechado: true }]);
  igual([r.abaixo, [...r.escondidos].sort()], [{ a: 2, d: 1 }, ['b', 'c']], 'ramo fechado esconde tudo abaixo dele, mesmo com volta; aberto só conta');
  igual(temasDe([{ id: 'a', type: 'card', data: { collapsed: true } }, { id: 'b', type: 'hub', data: {} }, { id: 'c', type: 'note', data: { collapsed: true } }]), [{ id: 'a', fechado: true }, { id: 'b', fechado: false }], 'só cartões e centros são temas');
}

/* ---------- O que fala ---------- */
{
  igual(falaCurta('Leu 4 elementos'), 'Leu 4 elementos', 'frase curta: inteira');
  const longa = falaCurta('Editou 8 elementos; "Padaria da Ana" foi para Proposta enviada; "Oficina do Beto" foi para Proposta enviada; "Loja" foi para Fechado');
  ok(longa.length <= 90 && longa.endsWith('…') && !/[\s,;:.]…$/.test(longa), `frase longa: uma palavra inteira e reticências (${longa})`);
  ok(falaCurta('a'.repeat(300)).length <= 90, 'uma palavra enorme também é cortada');
}

/* ---------- Para que lado cada um fala ---------- */
{
  const area = { x: 0, y: 0, w: 1200, h: 800 }, tam = 62, q = (x, y = 300, mais = {}) => ({ p: [x, y], tam, limite: area, ...mais }), falas = (...l) => arrumaFalas(l), so = (l) => l.map((f) => f.lado + (f.larg ? '' : '0')).join(' ');
  const um = falas(q(300))[0];
  ok(um.lado === 'd' && um.larg === 230, 'sozinho: fala para a direita, com a largura toda');
  const beira = falas(q(1100))[0];
  ok(beira.lado === 'e' && beira.larg === 230, 'perto da beira direita: fala para a esquerda');
  igual(so(falas(q(300), q(254))), 'd e', 'dois lado a lado: cada um fala para fora, sem cobrir o rosto do outro');
  igual(so(falas(q(254), q(300))), 'e d', 'tanto faz quem chegou primeiro');
  igual(so(falas(q(346), q(300), q(254))), 'd d0 e', 'três: quem ficou no meio não fala');
  igual(so(falas(q(1160), q(1114))), 'd0 e', 'dois na beira direita: quem não tem lado livre fica quieto, o outro fala');
  igual(so(falas(q(300, 300), q(254, 420))), 'd d', 'um bem acima do outro: não se atrapalham');
  const viz = falas(q(400), q(560));
  ok(viz[0].lado === 'e' && viz[1].lado === 'd', 'vizinho perto, à direita: a fala vai para o lado livre');
  const face = falas(q(300), q(700));
  ok(face[0].lado === 'd' && face[1].lado === 'd', 'com espaço para os dois, cada um fala para a direita');
  const meio = falas(q(300, 300), q(500, 300), q(300, 330));
  ok(meio.every((f) => f.larg >= 0), 'nunca devolve largura negativa');
  // Duas falas também não se cobrem: a de um vai para a direita e a do outro, à direita dele, não pode voltar por cima.
  const caixa = (a, f) => { const x = f.lado === 'd' ? a.p[0] + 33 : a.p[0] - 33 - f.larg; return [x, x + f.larg]; };
  for (const [a, b] of [[300, 560], [300, 600], [200, 640], [900, 1150], [40, 90]]) {
    const [f, g] = falas(q(a), q(b)), [m, n2] = [caixa(q(a), f), caixa(q(b), g)];
    ok(!f.larg || !g.larg || m[1] <= n2[0] + 1 || n2[1] <= m[0] + 1, `as falas de ${a} e ${b} não se cobrem (${m} e ${n2})`);
    ok(!f.larg || m[1] <= b - tam / 2 + 1 || m[0] >= b + tam / 2 - 1, `a fala de ${a} não cobre o rosto de ${b} (${m})`);
  }
  // Na lista de espaços o limite é o card: a fala nunca passa para o card do lado.
  const card = falas(q(255, 200, { limite: { x: 0, y: 0, w: 300, h: 240 } }))[0];
  ok(card.lado === 'e' && card.larg <= 255 - 33 && card.larg > 180, `dentro de um card estreito, usa só o espaço do card (${card.larg})`);
  igual(falas(q(40, 200, { limite: { x: 0, y: 0, w: 90, h: 240 } }))[0].larg, 0, 'sem espaço nem para o nome: não fala');
}

console.log(ruim ? `${ruim} de ${n} falharam` : `passeio-dados: ${n} verificações ok`);
process.exit(ruim ? 1 : 0);
