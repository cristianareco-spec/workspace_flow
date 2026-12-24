// Frota (0.42.1): falar com o agente pela conversa da tarefa. Só regra, sem tela.
// - para onde vai o que a pessoa escreve: direto, para a fila, ou só pelo terminal;
// - a fila vai sozinha só quando a vez do agente acaba bem, com o app olhando;
// - a parte que abre primeiro: a conversa enquanto o agente trabalha, o resumo para decidir;
// - o tamanho do cartão aberto e o tamanho da letra, lidos do que ficou guardado.
// Uso: node --experimental-strip-types --no-warnings tests/frota-fala-0.42.mjs
import { situacao } from '../src/data/frota.ts';
import { ondeVai, entregaSozinho, comRecado, semRecado, juntarRecados, cabemJuntos, vaiSozinha, lerFila, limparFila, MAX_FILA, MAX_RECADO, abaInicial, lerAcompanhar, pedeTerminal } from '../src/data/frotaFala.ts';
import { ABERTO, LIMITE_ABERTO, tamanhoAberto, lerTamanhos, semTamanhosDe, montarTeia, LARG } from '../src/data/frotaTeia.ts';
import { LETRAS, lerLetra, letraDoTerminal } from '../src/data/frotaLetra.ts';
const erros = []; let feitas = 0; const ok = (c, m) => { feitas++; if (!c) erros.push(m); };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`);
const AGORA = 10_000_000;
const T = (x = {}) => ({ id: 'a', root: '/p/loja', raiz: '/p/loja', projeto: 'loja', titulo: 'Pix', pedido: 'Pix no checkout', agente: 'claude', ramo: 'trama/a', base: 'main', criada: AGORA - 60_000, viva: true, atividade: 'trabalhando', desde: AGORA - 5000, ultimoSinal: AGORA - 1000, turnos: 0, mudou: { arquivos: 0, mais: 0, menos: 0 }, ...x });
const onde = (x) => { const t = T(x); return ondeVai(t, situacao(t, AGORA)); };

/* ---------- para onde vai o que a pessoa escreve ---------- */
igual(onde({}), 'fila', 'trabalhando: espera a vez acabar');
igual(onde({ atividade: 'conferindo' }), 'fila', 'conferindo: espera a vez acabar');
igual(onde({ atividade: 'abrindo' }), 'fila', 'abrindo: espera');
igual(onde({ atividade: 'permissao', antes: 'trabalhando', permissao: { id: 'p', ferramenta: 'Bash', oque: 'rodar um comando', texto: 'npm i', motivo: '', perigo: '', sempre: false, em: AGORA } }), 'fila', 'com um pedido de permissão na tela, o recado espera');
igual(onde({ atividade: 'parado', mudou: { arquivos: 2, mais: 3, menos: 1 } }), 'agora', 'pronto para revisar: vai na hora');
igual(onde({ atividade: 'parado' }), 'agora', 'respondeu sem mudar arquivos: vai na hora');
igual(onde({ atividade: 'parado', interrompida: true }), 'agora', 'interrompida: vai na hora');
igual(onde({ atividade: 'parado', conflito: ['a.ts'] }), 'agora', 'com conflito: vai na hora');
igual(onde({ atividade: 'falhou', falha: 'Limite do plano.' }), 'agora', 'depois de um erro, a pessoa manda quando quiser (o agente reabre)');
igual(onde({ viva: false, atividade: 'trabalhando' }), 'agora', 'parou no meio: o recado reabre o agente');
igual(onde({ atividade: 'pergunta', pergunta: 'Qual banco?' }), 'terminal', 'com uma pergunta do programa, só o terminal responde');
igual(onde({ confianca: true }), 'terminal', 'confia na pasta: terminal');
igual(onde({ naTela: 'conta' }), 'terminal', 'falta entrar na conta: terminal');
igual(onde({ naTela: 'ferramentas' }), 'terminal', 'ferramentas do projeto: terminal');
igual(onde({ naTela: 'comeco' }), 'terminal', 'primeira vez do programa: terminal');
igual(onde({ atividade: 'abrindo', desde: AGORA - 60_000 }), 'terminal', 'abriu e não deu sinal: pode estar esperando no terminal');
igual(onde({ atividade: 'parado', viva: false, juntada: { em: AGORA, commit: 'abc' } }), 'pronta', 'já está no projeto: não há com quem falar');
igual(onde({ exemplo: true }), 'exemplo', 'na demonstração ninguém recebe');
igual(onde({ exemplo: true, atividade: 'parado', juntada: { em: AGORA, commit: 'abc' } }), 'pronta', 'exemplo que já entrou no projeto');

/* ---------- a fila vai sozinha só quando a vez acaba bem, com o app olhando ---------- */
for (const antes of ['trabalhando', 'conferindo', 'abrindo', 'permissao', 'pergunta', 'sem_sinal']) for (const agora of ['revisar', 'respondeu']) ok(entregaSozinho(antes, agora), `${antes} → ${agora}: a vez acabou bem, a fila vai`);
for (const agora of ['revisar', 'respondeu']) ok(!entregaSozinho(undefined, agora), `app acabou de abrir e a tarefa está em ${agora}: nada vai sozinho`);
for (const antes of ['revisar', 'respondeu', 'interrompida', 'conflito', 'parou', 'falhou', 'pronta', 'conta', 'confianca', 'ferramentas', 'comeco']) ok(!entregaSozinho(antes, 'revisar'), `${antes} → revisar: não é o fim de uma vez`);
for (const agora of ['falhou', 'parou', 'interrompida', 'conflito', 'pergunta', 'permissao', 'trabalhando', 'conferindo', 'pronta', 'conta', 'sem_sinal']) ok(!entregaSozinho('trabalhando', agora), `trabalhando → ${agora}: nada vai sozinho`);

/* ---------- a fila ---------- */
let f = comRecado([], '  Deixe o botão verde.  ', 100);
igual(f, [{ n: 1, texto: 'Deixe o botão verde.', em: 100 }], 'o recado entra limpo');
f = comRecado(f, 'E maior.', 200); igual(f.map((r) => r.n), [1, 2], 'cada um com o seu número');
igual(comRecado(f, '   ', 300), f, 'vazio não entra');
igual(juntarRecados(f), 'Deixe o botão verde.\n\nE maior.', 'vão juntos, na ordem, com uma linha entre eles');
igual(semRecado(f, 1).map((r) => r.texto), ['E maior.'], 'dá para tirar um');
igual(comRecado(semRecado(f, 1), 'Outro.', 400).map((r) => r.n), [2, 3], 'o número não se repete depois de tirar');
let cheia = []; for (let i = 0; i < MAX_FILA + 3; i++) cheia = comRecado(cheia, `recado ${i}`, i);
igual(cheia.length, MAX_FILA, 'a fila tem limite');
igual(cheia.at(-1).texto, `recado ${MAX_FILA - 1}`, 'cheia, o novo não entra (e quem chama avisa a pessoa)');
igual(comRecado([], 'x'.repeat(MAX_RECADO + 50), 1)[0].texto.length, MAX_RECADO, 'recado enorme é cortado no limite');
// o que ficou guardado
igual(lerFila('{"a":[{"n":2,"texto":"oi","em":5,"erro":"caiu"}],"b":[]}'), { a: [{ n: 2, texto: 'oi', em: 5, erro: 'caiu' }] }, 'lê o que ficou guardado, sem listas vazias');
for (const torto of ['', 'null', '[]', '{"a":7}', '{"a":[{"n":"x","texto":"oi"}]}', '{"a":[{"n":1,"texto":""}]}', '{"a":[null]}', 'isto não é json']) igual(lerFila(torto), {}, `guardado torto (${torto.slice(0, 20)}) vira fila vazia`);
igual(lerFila(JSON.stringify({ a: Array.from({ length: 30 }, (_, i) => ({ n: i + 1, texto: 'x', em: 1 })) })).a.length, MAX_FILA, 'o guardado também respeita o limite');
igual(limparFila({ a: f, z: f }, new Set(['a'])), { a: f }, 'tarefa que saiu da frota leva a fila junto');
{ const m = { a: f }; ok(limparFila(m, new Set(['a'])) === m, 'sem nada para tirar, devolve o mesmo objeto'); }

/* ---------- o cartão aberto estica, e a teia abre espaço ---------- */
igual(tamanhoAberto('t:a', {}), ABERTO.tarefa, 'sem tamanho guardado, o de sempre');
igual(tamanhoAberto('a:/p|x.ts', {}), ABERTO.arquivo, 'arquivo: o de sempre');
igual(tamanhoAberto('t:a', { 't:a': { w: 700, h: 640 } }), { w: 700, h: 640 }, 'usa o que a pessoa deixou');
igual(tamanhoAberto('t:a', { 't:a': { w: 50, h: 50 } }), { w: 420, h: 400 }, 'tarefa pequena demais vira o mínimo dela');
igual(tamanhoAberto('a:/p|x.ts', { 'a:/p|x.ts': { w: 50, h: 50 } }), { w: 380, h: 280 }, 'arquivo pequeno demais vira o mínimo dele, que é menor');
igual(lerTamanhos('{"t:a":{"w":50,"h":50},"a:/p|x.ts":{"w":50,"h":50}}'), { 't:a': { w: 420, h: 400 }, 'a:/p|x.ts': { w: 380, h: 280 } }, 'o que está guardado também respeita o mínimo de cada um');
igual(tamanhoAberto('t:a', { 't:a': { w: 9999, h: 9999 } }), { w: LIMITE_ABERTO.maxW, h: LIMITE_ABERTO.maxH }, 'grande demais vira o máximo');
igual(lerTamanhos('{"t:a":{"w":700,"h":640},"t:b":{"w":"x"},"t:c":null}'), { 't:a': { w: 700, h: 640 } }, 'lê só o que é tamanho de verdade');
for (const torto of ['', '[]', 'null', '7', '{']) igual(lerTamanhos(torto), {}, `tamanhos tortos (${torto})`);
ok(ABERTO.tarefa.w >= 500 && ABERTO.tarefa.h >= 520, 'o cartão aberto já nasce maior que antes (460 x 440)');
{
  const A = (arquivo) => ({ arquivo, mais: 1, menos: 0, novo: false });
  const base = { propostas: [], agora: AGORA, alturas: new Map(), movidos: {} }, l = [T({ id: 'a', arquivos: [A('src/x.ts')], mudou: { arquivos: 1, mais: 1, menos: 0 } }), T({ id: 'b', criada: AGORA - 50_000 })];
  const fechado = montarTeia(l, base), normal = montarTeia(l, { ...base, abertos: new Set(['t:a']) }), largo = montarTeia(l, { ...base, abertos: new Set(['t:a']), tamanhos: { 't:a': { w: 760, h: 700 } } });
  const no = (x, id) => x.nos.find((n) => n.id === id), arq = (x) => x.nos.find((n) => n.type === 'arquivo');
  igual(no(normal, 't:a').data.altura, ABERTO.tarefa.h, 'aberto, o cartão ocupa a altura dele');
  igual(no(largo, 't:a').data.altura, 700, 'esticado, ocupa a altura nova');
  ok(no(largo, 't:b').position.y - no(normal, 't:b').position.y === 700 - ABERTO.tarefa.h, `o cartão de baixo desce o que o de cima cresceu: ${no(normal, 't:b').position.y} → ${no(largo, 't:b').position.y}`);
  const lado = no(fechado, 't:a').position.x > 0 ? 1 : -1;
  ok(lado * (arq(normal).position.x - arq(fechado).position.x) === ABERTO.tarefa.w - LARG.tarefa, 'aberto, os arquivos se afastam a largura que o cartão ganhou');
  ok(lado * (arq(largo).position.x - arq(fechado).position.x) === 760 - LARG.tarefa, `esticado, os arquivos se afastam mais: ${arq(fechado).position.x} → ${arq(largo).position.x}`);
}

/* ---------- a parte que abre primeiro ---------- */
{
  const aba = (x, gosto = 'conversa', arquivo = '') => { const t = T(x); return abaInicial(t, situacao(t, AGORA), gosto, arquivo); };
  const pede = { atividade: 'permissao', antes: 'trabalhando', permissao: { id: 'p', ferramenta: 'Bash', oque: 'rodar um comando', texto: 'npm i', motivo: '', perigo: '', sempre: false, em: AGORA } };
  igual(aba({}), 'conversa', 'trabalhando: abre na conversa');
  igual(aba({ atividade: 'abrindo' }), 'conversa', 'abrindo: conversa');
  igual(aba({}, 'terminal'), 'terminal', 'quem preferiu o terminal continua nele');
  igual(aba({ atividade: 'parado', mudou: { arquivos: 2, mais: 3, menos: 1 } }, 'terminal'), 'resumo', 'pronto para revisar: o resumo, mesmo para quem acompanha pelo terminal');
  igual(aba(pede), 'resumo', 'pedido de permissão: o resumo, onde fica a decisão');
  igual(aba({ viva: false, atividade: 'trabalhando' }), 'resumo', 'parou no meio: resumo');
  igual(aba({ atividade: 'falhou', falha: 'Limite do plano.' }), 'resumo', 'falhou: resumo');
  igual(aba({ atividade: 'pergunta', pergunta: 'Qual banco?' }), 'terminal', 'pergunta do programa: terminal, seja qual for o gosto');
  igual(aba({ confianca: true }), 'terminal', 'confiar na pasta: terminal');
  igual(aba({ naTela: 'conta' }), 'terminal', 'entrar na conta: terminal');
  igual(aba({}, 'conversa', 'src/a.ts'), 'mudancas', 'aberta por um arquivo: as mudanças dele');
  igual(aba({ atividade: 'pergunta', pergunta: 'x' }, 'conversa', '*'), 'mudancas', 'o arquivo pedido vem antes do terminal');
  ok(pedeTerminal({ id: 'pergunta' }) && pedeTerminal({ id: 'sem_sinal' }) && !pedeTerminal({ id: 'trabalhando' }) && !pedeTerminal({ id: 'permissao' }), 'quem pede o terminal');
  igual(['terminal', 'conversa', 'resumo', null, '', 'mudancas', 'x'].map(lerAcompanhar), ['terminal', 'conversa', 'conversa', 'conversa', 'conversa', 'conversa', 'conversa'], 'o gosto guardado é conversa ou terminal, e o que vier torto vira conversa');
}

/* ---------- o tamanho da letra ---------- */
igual(LETRAS.map((x) => x.id), ['normal', 'maior', 'grande'], 'três tamanhos');
ok(LETRAS[0].vezes === 1 && LETRAS[1].vezes > 1 && LETRAS[2].vezes > LETRAS[1].vezes && LETRAS[2].vezes <= 1.3, 'cada um maior que o outro, sem exagero');
igual(lerLetra('maior'), 'maior', 'lê o que ficou guardado'); for (const x of [null, '', 'gigante', '2']) igual(lerLetra(x), 'normal', `letra guardada torta (${x})`);
ok(letraDoTerminal('normal') === 12.5 && letraDoTerminal('maior') > 12.5 && letraDoTerminal('grande') > letraDoTerminal('maior'), 'o terminal acompanha');

/* ---------- revisão independente: o que cabe numa mensagem só, e o que não vai sozinho ---------- */
{
  const R = (n, tam, erro) => ({ n, texto: 'x'.repeat(tam), em: n, ...(erro ? { erro } : {}) }), ns = (l) => l.map((r) => r.n);
  igual(cabemJuntos([]), [], 'fila vazia: nada vai');
  igual(ns(cabemJuntos([R(1, 10), R(2, 20)])), [1, 2], 'cabem todos: vão todos');
  igual(ns(cabemJuntos([R(1, 25_000), R(2, 25_000), R(3, 10)])), [1], 'juntos passam do que o agente aceita numa mensagem: vai o começo da fila, e ninguém fura a ordem');
  igual(ns(cabemJuntos([R(1, 20_000), R(2, 19_998)])), [1, 2], 'a linha entre um recado e outro entra na conta: 20000 + 2 + 19998 cabe');
  igual(ns(cabemJuntos([R(1, 20_000), R(2, 19_999)])), [1], 'e uma letra a mais já não cabe');
  igual(ns(cabemJuntos([R(1, MAX_RECADO), R(2, 1)])), [1], 'um recado do tamanho máximo vai sozinho');
  ok(juntarRecados(cabemJuntos([R(1, 15_000), R(2, 15_000), R(3, 15_000)])).length <= MAX_RECADO, 'o que vai nunca passa do que o agente aceita');
  igual(ns(cabemJuntos([R(1, MAX_RECADO + 5), R(2, 1)])), [1], 'a fila nunca trava: o primeiro sempre vai, e o motor diz o que achou dele');
  ok(!vaiSozinha([]), 'sem fila, nada vai sozinho');
  ok(vaiSozinha([R(1, 5), R(2, 5)]), 'fila sem erro vai sozinha quando a vez acaba bem');
  ok(!vaiSozinha([R(1, 5, 'O agente não confirmou o recado.'), R(2, 5)]), 'depois de uma entrega que falhou, quem manda de novo é a pessoa: o agente pode ter lido');
  igual(semTamanhosDe({ 't:a': { w: 500, h: 500 }, 't:z': { w: 600, h: 500 }, 'a:/p|x.ts': { w: 400, h: 300 } }, new Set(['a'])), { 't:a': { w: 500, h: 500 }, 'a:/p|x.ts': { w: 400, h: 300 } }, 'tarefa que saiu da frota leva o tamanho do cartão dela, e o dos arquivos fica');
  { const m = { 't:a': { w: 500, h: 500 } }; ok(semTamanhosDe(m, new Set(['a'])) === m, 'sem tamanho para tirar, devolve o mesmo objeto'); }
}

console.log(erros.length ? `- ${erros.join('\n- ')}\nfrota-fala: ${erros.length} de ${feitas} falharam` : `frota-fala: ${feitas} conferências, tudo certo`); process.exitCode = erros.length ? 1 : 0;
