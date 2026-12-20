// CRM vivo (0.32): regras. Rodar: node tests/crm-0.32.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const c = await import('../src/data/crm.ts');
let ok = 0, falhas = 0; const t = (n, v) => { if (v) ok++; else { falhas++; console.log('FALHOU:', n); } };
const AG = new Date(2026, 11, 15, 10, 0).getTime(), DIA = 86400000;
let d = c.novoCrm();
t('nasce com 4 etapas e vista Hoje', d.etapas.length === 4 && d.vista === 'hoje' && d.negocios.length === 0);
d = c.criar(d, { nome: '  Padaria  ', valor: 5000, fone: '(11) 98765-4321', contato: 'Marina Silva' }, AG - 3 * DIA);
const id = d.negocios[0].id;
t('criar limpa o nome e entra na primeira etapa', d.negocios[0].nome === 'Padaria' && d.negocios[0].etapa === 'novo');
t('negócio sem próximo passo aparece em Hoje', c.hoje(d, AG)[0].motivo === 'sem-passo');
d = c.feito(d, id, 'Enviar proposta', c.maisDias(AG, -1), AG - 2 * DIA);
t('feito grava o próximo passo, a data e a nota', d.negocios[0].prox === 'Enviar proposta' && d.negocios[0].notas.length === 1);
t('passo com data vencida vira atrasado', c.hoje(d, AG)[0].motivo === 'atrasado' && /atrasado 1 dia/.test(c.hoje(d, AG)[0].texto));
d = c.adiar(d, id, 0, AG);
t('adiar para hoje vira "para hoje"', c.hoje(d, AG)[0].motivo === 'hoje');
d = c.adiar(d, id, 3, AG);
d = c.editar(d, id, { mexido: AG });
t('com passo futuro e contato recente, sai da lista', c.hoje(d, AG).length === 0);
t('sem contato há muitos dias vira parado', c.hoje(c.editar(d, id, { mexido: AG - 9 * DIA }), AG)[0].motivo === 'parado');
t('amanhã aparece, no fim', c.hoje(c.adiar(d, id, 1, AG), AG)[0].motivo === 'amanha');

// ordem: atrasado > hoje > sem passo; dentro do grupo, o que vale mais
let o = c.novoCrm();
o = c.criar(o, { nome: 'Pequeno hoje', valor: 100, prox: 'x', quando: c.hojeISO(AG) }, AG);
o = c.criar(o, { nome: 'Grande sem passo', valor: 900000 }, AG);
o = c.criar(o, { nome: 'Atrasado', valor: 50, prox: 'x', quando: c.maisDias(AG, -4) }, AG);
o = c.criar(o, { nome: 'Grande hoje', valor: 50000, prox: 'x', quando: c.hojeISO(AG) }, AG);
t('ordem do dia', c.hoje(o, AG).map((x) => x.n.nome).join('|') === 'Atrasado|Grande hoje|Pequeno hoje|Grande sem passo');

// mover, ganhar, perder
d = c.mover(d, id, 'proposta', AG);
t('mover troca a etapa e zera o tempo na etapa', d.negocios[0].etapa === 'proposta' && c.diasNaEtapa(d.negocios[0], AG) === 0);
t('mover para etapa que não existe não faz nada', c.mover(d, id, 'xyz', AG) === d);
const g = c.ganhar(d, id, AG);
t('ganho sai de Hoje e limpa o próximo passo', g.negocios[0].st === 'ganho' && !g.negocios[0].prox && c.hoje(g, AG).length === 0);
const p = c.perder(d, id, 'Preço', AG);
t('perdido guarda o motivo', p.negocios[0].st === 'perdido' && p.negocios[0].motivo === 'Preço');
t('mover um fechado reabre', !c.mover(g, id, 'negociacao', AG).negocios[0].st);

// WhatsApp
t('telefone brasileiro ganha 55', c.foneLimpo('(11) 98765-4321') === '5511987654321' && c.foneLimpo('+55 11 98765-4321') === '5511987654321');
t('telefone inválido não gera link', c.foneLimpo('123') === '' && c.linkWhats(d, { ...d.negocios[0], fone: 'abc' }) === '');
const lk = c.linkWhats(d, d.negocios[0]);
t('link do WhatsApp Web com a mensagem da etapa e o primeiro nome', lk.startsWith('https://web.whatsapp.com/send?phone=5511987654321&text=') && decodeURIComponent(lk).includes('Oi Marina, conseguiu olhar a proposta'));
t('mensagem não deixa passar caractere solto no link', !/[ "<>]/.test(c.linkWhats(d, { ...d.negocios[0], contato: 'A"<b> c' })));

// números
const ex = c.exemplo(AG), nm = c.numeros(ex, AG);
t('exemplo: 7 abertos, 2 ganhos, 3 perdidos', nm.qtdAberto === 7 && ex.negocios.filter((n) => n.st === 'ganho').length === 2);
t('valor em aberto e previsão ponderada', nm.aberto === 58300 && Math.round(nm.previsao) === Math.round(4800 * 0.6 + 18500 * 0.8 + 9200 * 0.3 + 3100 * 0.1 + 12600 * 0.6 + 2400 * 0.3 + 7700 * 0.1));
t('taxa de ganho sobre os fechados', nm.taxa === 40);
t('ganho do mês e quanto falta para a meta', nm.ganhoMes === 25900 && nm.faltaMeta === 60000 - 25900);
t('funil conta quem está em cada etapa', nm.funil.map((f) => f.qtd).join() === '2,2,2,1');
t('funil: todos passaram pela primeira etapa', nm.funil[0].passou === 12);
t('conversão da etapa "Em conversa": 6 seguiram de 8 decididos', nm.funil[1].passou === 10 && nm.funil[1].conv === 75);
t('motivos de perda em ordem', nm.motivos[0].nome === 'Sem resposta' && nm.motivos[0].qtd === 2);
t('origens somam ganho e aberto', nm.origens.find((x) => x.nome === 'Indicação').ganho === 22000);
t('8 semanas no gráfico', nm.semanas.length === 8 && nm.semanas.reduce((s, x) => s + x.ganho, 0) === 25900);
t('gargalo só fala com dados', c.gargalo(c.numeros(c.novoCrm(), AG)) === '' && typeof c.gargalo(nm) === 'string');
t('resumo do card', c.resumoCrm(ex, AG).fazer === 6 && c.resumoCrm(ex, AG).atrasados === 1);

// normalização
const sujo = c.normCrm({ title: 'X', etapas: [{ nome: 'A', prob: 500 }, { nome: '' }], negocios: [{ nome: 'Ok', valor: -5, etapa: 'nao-existe', st: 'talvez', quando: 'amanhã', fone: 12 }, { valor: 3 }, null], meta: -1, vista: 'grafico', diasParado: 999 });
t('normaliza etapas e limita a chance', sujo.etapas.length === 1 && sujo.etapas[0].prob === 100);
t('negócio inválido sai; o válido é corrigido', sujo.negocios.length === 1 && sujo.negocios[0].valor === 0 && sujo.negocios[0].etapa === sujo.etapas[0].id && !sujo.negocios[0].st && !sujo.negocios[0].quando && !sujo.negocios[0].fone);
t('vista, meta e dias parados voltam ao padrão', sujo.vista === 'hoje' && sujo.meta === undefined && sujo.diasParado === 60);
t('ida e volta mantém', JSON.stringify(c.normCrm(ex)) === JSON.stringify(c.normCrm(c.normCrm(ex))));
t('valores legíveis', c.brl(12345.6) === 'R$ 12.346' && c.curto(58300) === '58 mil' && c.curto(1500000) === '1,5 mi');
// o CRM como fonte dos gráficos do quadro
const bd = await import('../src/data/boardData.ts');
const nos = [{ id: 'c1', type: 'crm', data: c.exemplo(Date.now()) }, { id: 'n', type: 'note', data: {} }];
const base = bd.rowsOf(nos, 'c1');
t('CRM aparece entre as fontes do quadro', bd.boardSources(nos).some((f) => f.id === 'c1' && /CRM · Vendas \(12\)/.test(f.nome)));
t('uma linha por negócio, na ordem do funil', base.rows.length === 12 && base.rows[0].Etapa === 'Novo contato' && base.rows[11].Etapa === 'Perdido');
const porEtapa = bd.boardResult(base, { p: 'quadro', conta: 'c1', metrica: 'somar', campo: 'Valor', agrupar: 'Etapa' });
t('soma do valor por etapa', porEtapa.funil.find((f) => f.nome === 'Proposta enviada').valor === 17400 && porEtapa.funil.find((f) => f.nome === 'Ganho').valor === 25900);
t('funil segue a ordem das etapas', porEtapa.funil.map((f) => f.nome).join('|') === 'Novo contato|Em conversa|Proposta enviada|Negociação|Ganho|Perdido');
const cont = bd.boardResult(base, { p: 'quadro', conta: 'c1', metrica: 'contar', agrupar: 'Motivo da perda' });
t('contagem por motivo de perda', cont.itens.find((i) => i.nome === 'Sem resposta').valor === 2);
const prev = bd.boardResult(base, { p: 'quadro', conta: 'c1', metrica: 'somar', campo: 'Previsão', agrupar: 'Situação' });
t('previsão: aberto ponderado, ganho inteiro, perdido zero', prev.itens.find((i) => i.nome === 'Ganho').valor === 25900 && prev.itens.find((i) => i.nome === 'Perdido').valor === 0 && prev.itens.find((i) => i.nome === 'Em aberto').valor === Math.round(c.numeros(nos[0].data, Date.now()).previsao));
t('CRM vazio ainda é fonte (sem linhas)', bd.rowsOf([{ id: 'v', type: 'crm', data: {} }], 'v').rows.length === 0);
console.log(`crm-0.32: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
