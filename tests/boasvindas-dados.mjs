// Boas-vindas (primeira abertura): passos, concluídos, pular e retomar (src/data/boasvindas.ts). Uso: node tests/boasvindas-dados.mjs
import { PASSOS_BV, CHAVE_BOASVINDAS, novoEstado, lerEstado, gravarEstado, proximoPendente, progresso, tudoFeito, concluir, pular, pularTudo, retomar, esconderLista, sincronizar, deveAbrir, mostraLista, perguntaCaminho, escolherCaminho } from '../src/data/boasvindas.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

ok(CHAVE_BOASVINDAS === 'trama-boasvindas', 'chave do localStorage');
ok(PASSOS_BV.map((p) => p.id).join() === 'espaco,ferramentas,pessoas,novelo', 'quatro passos na ordem');

// 1) começo
const e0 = novoEstado(1000);
ok(e0.atual === 'espaco' && !e0.terminado && e0.concluidos.length === 0 && e0.inicio === 1000, 'estado novo');
ok(progresso(e0).feitos === 0 && progresso(e0).total === 4 && progresso(e0).pct === 0, 'progresso zero');

// 2) concluir avança e termina no fim
let e = concluir(e0, 'espaco');
ok(e.atual === 'ferramentas' && e.concluidos.join() === 'espaco', 'concluir avança');
ok(concluir(e, 'espaco') .concluidos.length === 1, 'concluir duas vezes não duplica');
e = concluir(concluir(concluir(e, 'ferramentas'), 'pessoas'), 'novelo');
ok(tudoFeito(e) && e.terminado && progresso(e).pct === 100, 'tudo feito termina');
ok(proximoPendente(e) === null, 'nada pendente');

// 3) pular deixa pendente e segue; no último sai do fluxo
let p = pular(e0, 'espaco');
ok(p.atual === 'ferramentas' && p.pulados.join() === 'espaco' && !p.terminado, 'pular segue');
p = pular(pular(pular(p, 'ferramentas'), 'pessoas'), 'novelo');
ok(p.terminado && p.pulados.length === 4 && p.concluidos.length === 0, 'pular o último sai do fluxo');
ok(proximoPendente(p) === 'espaco', 'pulado continua pendente');
const c = concluir(pular(e0, 'espaco'), 'espaco');
ok(!c.pulados.includes('espaco') && c.concluidos.includes('espaco'), 'concluir tira dos pulados');
// pular depois de concluir os próximos: vai ao próximo que falta
const q = pular(concluir(concluir(e0, 'ferramentas'), 'pessoas'), 'espaco');
ok(q.atual === 'novelo', 'pular vai ao próximo que falta: ' + q.atual);

// 4) pular tudo e retomar
const t = pularTudo(concluir(e0, 'espaco'));
ok(t.terminado && t.pulados.join() === 'ferramentas,pessoas,novelo', 'pular tudo');
const r = retomar(t);
ok(!r.terminado && r.atual === 'ferramentas' && !r.listaEscondida, 'retomar no primeiro que falta');
ok(retomar(t, 'novelo').atual === 'novelo', 'retomar num passo escolhido');
ok(retomar(null, undefined, 5).atual === 'espaco' && retomar(null, undefined, 5).inicio === 5, 'retomar sem estado começa do zero');

// 5) guardar e ler
const g = lerEstado(gravarEstado(r));
ok(JSON.stringify(g) === JSON.stringify(r), 'ida e volta pelo localStorage');
ok(lerEstado(null) === null && lerEstado('') === null && lerEstado('{quebrado') === null && lerEstado('7') === null, 'estado ausente ou estragado');
const sujo = lerEstado(JSON.stringify({ concluidos: ['espaco', 'hackear', 'espaco'], pulados: ['espaco', 'novelo'], atual: 'xyz', terminado: 1 }));
ok(sujo.concluidos.join() === 'espaco' && sujo.pulados.join() === 'novelo' && sujo.atual === 'espaco' && sujo.terminado === true, 'limpa o que vem estragado: ' + JSON.stringify(sujo));

// 6) sincronizar com o que já existe
const s = sincronizar(e0, { espacos: 2, pessoas: 3, novelos: 0 });
ok(s.concluidos.join() === 'espaco,pessoas' && s.atual === 'ferramentas', 'espaço e pessoas já feitos: ' + JSON.stringify(s));
ok(sincronizar(e0, { espacos: 0, pessoas: 1, novelos: 0 }) === e0, 'sem nada novo, mesmo estado');
ok(sincronizar(e0, { espacos: 0, pessoas: 1, novelos: 1, ferramentas: true }).concluidos.join() === 'ferramentas,novelo', 'novelo e ferramentas');

// 8) a pergunta que vem antes dos passos (0.41)
ok(perguntaCaminho(e0), 'quem começa responde o que quer fazer primeiro');
const org = escolherCaminho(e0, 'trabalho'), sw = escolherCaminho(e0, 'software');
ok(org.caminho === 'trabalho' && !org.terminado && org.atual === 'espaco' && !perguntaCaminho(org), 'organizar segue para os passos');
ok(sw.caminho === 'software' && sw.terminado && mostraLista(sw, false) && !deveAbrir(sw, { logado: true, espacos: 0 }), 'criar software sai do fluxo, e os passos ficam na lista');
ok(!perguntaCaminho(concluir(e0, 'espaco')) && !perguntaCaminho(pular(org, 'espaco')), 'quem já andou não volta para a pergunta');
ok(perguntaCaminho(retomar(pularTudo(e0))), 'quem fechou sem responder vê a pergunta de novo ao reabrir');
ok(perguntaCaminho(retomar(sincronizar(pularTudo(e0), { espacos: 0, pessoas: 0, novelos: 0, ferramentas: true }))), 'uma conta que já estava ligada no computador não responde no lugar da pessoa');
ok(!perguntaCaminho(retomar(sincronizar(pularTudo(e0), { espacos: 1, pessoas: 0, novelos: 0, ferramentas: true }))), 'quem já tem espaço não volta para a pergunta');
ok(perguntaCaminho(retomar(null)) && !perguntaCaminho(retomar(null, 'novelo')), 'pedir um passo certo vai direto a ele');
ok(!perguntaCaminho(retomar(sw)) && retomar(sw).atual === 'espaco', 'quem escolheu software e reabre os primeiros passos vê os passos');
ok(lerEstado(gravarEstado(sw)).caminho === 'software' && !('caminho' in lerEstado(JSON.stringify({ caminho: 'outro' }))), 'o caminho fica guardado, e só os dois valem');

// 7) quando abre sozinho
ok(deveAbrir(null, { logado: true, espacos: 0 }), 'primeira vez sem espaço abre');
ok(!deveAbrir(null, { logado: true, espacos: 3 }), 'quem já tem espaços não é interrompido depois de atualizar');
ok(!deveAbrir(null, { logado: false, espacos: 0 }), 'antes do login não abre');
ok(deveAbrir(e0, { logado: true, espacos: 0 }), 'sem espaços e sem terminar abre');
ok(!deveAbrir(e0, { logado: true, espacos: 1 }), 'com espaço e já começado não insiste');
ok(!deveAbrir(t, { logado: true, espacos: 0 }), 'pulou tudo: não abre de novo sozinho');

// 8) lista "Primeiros passos"
ok(mostraLista(t, false), 'lista aparece depois de pular');
ok(!mostraLista(t, true), 'lista some com o fluxo aberto');
ok(!mostraLista(esconderLista(t), false), 'lista escondida');
ok(!mostraLista(e, false), 'tudo feito: sem lista');
ok(!mostraLista(null, false), 'sem estado: sem lista');

console.log(falhas ? `boasvindas-dados: ${falhas} falha(s)` : 'boasvindas-dados: sem falhas');
process.exit(falhas ? 1 : 0);
