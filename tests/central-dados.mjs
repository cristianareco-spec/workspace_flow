// Central de notificações: tipo, prioridade, ordem, histórico e trabalhos de Novelos que esperam a pessoa.
import { tipoDoAviso, prioridadeDoAviso, avisoParaItem, trabalhoParaItem, ordenar, montarCentral, naoVistos, guardarHistorico, proximo, anterior, haQuanto } from '../src/data/central.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

const av = (o) => ({ id: 'a', svc: 'whatsapp', title: 'Marina', body: 'Oi', at: 1000, ...o });

// 1) Tipo e prioridade.
ok(tipoDoAviso(av({ svc: 'github' })) === 'deploy' && tipoDoAviso(av({ svc: 'n8n' })) === 'automacao' && tipoDoAviso(av({ svc: 'trama' })) === 'lembrete' && tipoDoAviso(av({ svc: 'crm' })) === 'crm' && tipoDoAviso(av()) === 'mensagem', 'tipos');
ok(prioridadeDoAviso(av({ svc: 'github', tone: 'erro' })) === 'alta', 'falha é alta');
ok(prioridadeDoAviso(av({ svc: 'github', tone: 'ok' })) === 'baixa', 'deploy ok é baixa');
ok(prioridadeDoAviso(av({ svc: 'github', tone: 'andamento' })) === 'baixa', 'em andamento é baixa');
ok(prioridadeDoAviso(av()) === 'media', 'mensagem é média');

// 2) Ação: a rota do aviso tem prioridade sobre o link.
const iR = avisoParaItem(av({ rota: '/novelos', url: 'https://x' }));
ok(iR.acao.rota === '/novelos' && !iR.acao.url && iR.acao.rotulo === 'Ver' && iR.acao.aviso === 'a', 'rota: ' + JSON.stringify(iR.acao));
const iU = avisoParaItem(av({ svc: 'github', url: 'https://gh/run' }));
ok(iU.acao.url === 'https://gh/run' && iU.acao.rotulo === 'Ver execução' && iU.origem === 'GitHub', 'link do deploy');
ok(avisoParaItem(av()).acao.rotulo === 'Responder', 'mensagem: Responder');
ok(avisoParaItem(av(), 'WhatsApp').origem === 'WhatsApp', 'nome do serviço');
ok(avisoParaItem(av({ body: '' })).texto === 'Nova mensagem', 'sem texto');

// 3) Trabalhos de Novelos: só esperando e revisão.
const tb = (o) => ({ id: 't', novelo: 'n1', espaco: 'e1', pedido: 'Organize o quadro', status: 'esperando', inicio: 500, ...o });
ok(trabalhoParaItem(tb({ status: 'rodando' })) === null && trabalhoParaItem(tb({ status: 'aprovado' })) === null && trabalhoParaItem(tb({ status: 'falhou' })) === null, 'só o que espera a pessoa');
const p = trabalhoParaItem(tb({ pergunta: { texto: 'Posso apagar 3 elementos?' } }), 'Novelo Despachante');
ok(p.tipo === 'pergunta' && p.prioridade === 'alta' && p.texto === 'Posso apagar 3 elementos?' && p.acao.rota === '/novelos' && /Despachante precisa de você/.test(p.titulo), 'pergunta: ' + JSON.stringify(p));
const r = trabalhoParaItem(tb({ status: 'revisao', fim: 900 }));
ok(r.tipo === 'revisao' && r.prioridade === 'media' && r.em === 900 && r.acao.rotulo === 'Revisar', 'revisão');
ok(trabalhoParaItem(tb({ pedido: 'x'.repeat(200) })).texto.length === 90, 'pedido longo é cortado');

// 4) Ordem: prioridade e depois o mais recente.
const lista = montarCentral({
  avisos: [av({ id: 'm1', at: 3000 }), av({ id: 'g1', svc: 'github', tone: 'ok', at: 9000 }), av({ id: 'f1', svc: 'n8n', tone: 'erro', at: 100 })],
  trabalhos: [tb({ id: 't1', status: 'revisao', inicio: 2000 }), tb({ id: 't2', inicio: 50 }), tb({ id: 't3', status: 'rodando' })],
  nomeNovelo: (id) => (id === 'n1' ? 'Novelo Ana' : undefined),
});
ok(lista.map((i) => i.id).join() === 'av:f1,tb:t2,av:m1,tb:t1,av:g1', 'ordem: ' + lista.map((i) => i.id).join());
ok(lista.find((i) => i.id === 'tb:t2').origem === 'Novelo Ana', 'nome do novelo');
ok(ordenar([]).length === 0, 'lista vazia');
ok(montarCentral({ avisos: [av({ id: 'x' }), av({ id: 'x' })], trabalhos: [] }).length === 1, 'sem repetidos');
ok(naoVistos(lista, 2500) === 2, 'não vistos depois de 2500');

// 5) Histórico: 50 no máximo, mesma mensagem não repete.
let h = [];
for (let i = 0; i < 60; i++) h = guardarHistorico(h, av({ id: 'h' + i, title: 'T' + i, at: i }));
ok(h.length === 50 && h[0].id === 'h59', 'histórico com os 50 últimos');
h = guardarHistorico(h, av({ id: 'novo', title: 'T59', at: 99 }));
ok(h.length === 50 && h[0].id === 'novo' && !h.some((x) => x.id === 'h59'), 'mesma conversa e texto: troca em vez de repetir');

// 6) Pilha e tempo.
ok(proximo(2, 3) === 0 && anterior(0, 3) === 2 && proximo(0, 0) === 0, 'setas dão a volta');
ok(haQuanto(0, 1000) === 'agora' && haQuanto(0, 120_000) === 'há 2 min' && haQuanto(0, 2 * 86400_000) === 'há 2 dias', 'há quanto');

console.log(falhas ? `${falhas} falha(s)` : 'central: 0 falhas');
process.exit(falhas ? 1 : 0);
