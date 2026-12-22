// Passeio dos novelos (0.42): para onde cada um vai e por qual caminho, sem tela. node tests/passeio-dados-0.42.mjs
import { contratar } from '../src/data/novelos.ts';
import { criarMutirao } from '../src/data/mutirao.ts';
import {
  alvoDaGravacao, alvoDaLeitura, assento, curva, destino, duracao, espalhar, FICA, juntarAlvo, MAX_NOS, PARADA, ponto, quemAnda, solta, trecho, voltasDaBola,
} from '../src/data/passeio.ts';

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
  igual([0, PARADA, PARADA * 2, PARADA * 3 - 1].map((t) => em(destino(leu3, cena(), T0 + t))), ['a', 'b', 'c', 'c'], 'passa por cada elemento que leu, na ordem');
  igual(em(destino(leu3, cena(), T0 + PARADA * 3 + FICA.leu + 1)), 'casa', 'leu tudo: volta para casa pensar');
  igual(em(destino(leu3, cena({ casa: false }), T0 + 1e6)), 'c', 'sem casa à vista: fica onde parou');
  const criou = a({ quadro: 'eq', nos: ['a'], fez: 'criou' });
  ok(FICA.fez > FICA.leu && em(destino(criou, cena(), T0 + PARADA + FICA.leu + 1)) === 'a', 'quem mudou algo fica mais tempo ao lado do que fez');
  igual(em(destino(criou, cena(), T0 + PARADA + FICA.fez + 1)), 'casa', 'e depois volta');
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
  igual(em(destino(leu3, cena(), T0 - 5000)), 'a', 'hora para trás: primeira parada');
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
  const s2 = assento(el, area, 1, tam), s3 = assento(el, area, 2, tam);
  ok(s.p[0] - s2.p[0] > 30 && s2.p[0] - s3.p[0] > 30 && s2.p[1] === s.p[1], 'dois no mesmo lugar ficam lado a lado');
  const alto = assento({ x: 400, y: -200, w: 300, h: 600 }, area, 0, tam);
  ok(alto.p[1] >= area.y + tam * 0.86, 'elemento que passa do topo: ele fica inteiro na tela');
  const largo = assento({ x: -500, y: 300, w: 3000, h: 400 }, area, 0, tam);
  ok(largo.p[0] <= area.x + area.w - tam / 2 && largo.p[0] > 1400, 'elemento maior que a tela: senta na parte que se vê');
  const fino = assento({ x: 400, y: 300, w: 40, h: 40 }, area, 0, tam);
  perto(fino.p[0], 420, 'elemento pequeno: no meio dele', 1);
  const fora = assento({ x: 2400, y: 300, w: 300, h: 160 }, area, 0, tam);
  ok(fora.p[0] <= area.x + area.w && fora.p[0] > 1500 && fora.fora != null && Math.abs(fora.fora) < 25, 'elemento à direita da tela: na beira direita, apontando para lá');
  const acima = assento({ x: 700, y: -900, w: 300, h: 160 }, area, 0, tam);
  ok(acima.p[1] < 140 && acima.fora < -60 && acima.fora > -120, 'elemento acima: na beira de cima, apontando para cima');
  ok(assento(el, area, 0, tam).lado === 'd' && assento({ ...el, x: 1250 }, area, 0, tam).lado === 'e', 'a fala vai para o lado em que cabe');
  const cheio = Array.from({ length: 6 }, (_, i) => assento({ x: 400, y: 300, w: 120, h: 80 }, area, i, tam).p[0]);
  ok(cheio.every((x) => x >= area.x + tam / 2) && new Set(cheio).size === 6, 'muitos num elemento estreito: nenhum em cima do outro, nenhum fora da tela');
}

console.log(ruim ? `${ruim} de ${n} falharam` : `passeio-dados: ${n} verificações ok`);
process.exit(ruim ? 1 : 0);
