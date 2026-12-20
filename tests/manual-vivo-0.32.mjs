// Manual vivo (0.32): regras da conferência e do treinamento guiado. Rodar: node tests/manual-vivo-0.32.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const c = await import('../src/data/conferir.ts');
let ok = 0, falhas = 0; const t = (n, v) => { if (v) ok++; else { falhas++; console.log('FALHOU:', n); } };
const nota = (id, target, extra = {}) => ({ id, title: target, text: '', target, ...extra });

// ---- conferência ----
const notas = [nota('a', 'Novo pedido'), nota('b', 'Exportar'), nota('c', 'Excluir')];
const pagina = ['Novo pedido', 'Exportar planilha', 'Filtros', 'Sair', 'Relatórios'];
const r1 = c.avaliar(notas, { url: 'x', achados: ['Novo pedido', 'Exportar planilha', ''], nomes: pagina });
t('achado igual fica ok', r1.itens[0].st === 'ok');
t('primeira conferência: achado por parte do nome fica ok e guarda o nome real', r1.itens[1].st === 'ok' && r1.itens[1].nome === 'Exportar planilha');
t('não achou e nada parecido: sumiu', r1.itens[2].st === 'sumiu' && r1.sumiu === 1 && r1.ok === 2);
const g1 = c.aplicar(notas, r1, 1000);
t('ok guarda a referência', g1[0].ref === 'Novo pedido' && g1[1].ref === 'Exportar planilha' && !g1[0].chk);
t('sumiu grava o aviso com a hora', g1[2].chk.st === 'sumiu' && g1[2].chk.em === 1000);

// depois o sistema muda: "Novo pedido" virou "Criar pedido", "Exportar planilha" virou "Exportar relatório"
const r2 = c.avaliar(g1, { url: 'x', achados: ['', 'Exportar relatório', ''], nomes: ['Criar pedido', 'Exportar relatório', 'Filtros', 'Sair'] });
t('nome parecido na página vira sugestão', r2.itens[0].st === 'mudou' && r2.itens[0].sug === 'Criar pedido');
t('achou, mas o nome guardado era outro: mudou', r2.itens[1].st === 'mudou' && r2.itens[1].sug === 'Exportar relatório');
const g2 = c.aplicar(g1, r2, 2000);
const ac = c.aceitar(g2[0]);
t('aceitar troca o alvo, o título igual ao alvo e limpa o aviso', ac.target === 'Criar pedido' && ac.title === 'Criar pedido' && !ac.chk && ac.ref === 'Criar pedido');
t('aceitar mantém título escrito à mão', c.aceitar({ ...g2[0], title: 'Como abrir um pedido' }).title === 'Como abrir um pedido');
const ig = c.ignorar(g2[2]);
t('ignorar marca como escondido e some da conferência', ig.oculto === true && !ig.chk && c.conferiveis([ig]).length === 0);
t('voltou a aparecer: o aviso some', !c.aplicar(g2, c.avaliar(g2, { url: 'x', achados: ['', 'Exportar planilha', 'Excluir'], nomes: pagina }), 3000)[2].chk);

t('contador muda e continua o mesmo botão', c.mesmoNome('Pedidos (12)', 'Pedidos (15)') && c.avaliar([nota('p', 'Pedidos (12)', { ref: 'Pedidos (12)' })], { url: 'x', achados: ['Pedidos (15)'], nomes: ['Pedidos (15)', 'a', 'b'] }).itens[0].st === 'ok');
t('acento e maiúscula não contam', c.mesmoNome('Relatórios', 'RELATORIOS'));
t('nada achado em várias explicações: inconclusivo, não acusa', (() => { const r = c.avaliar(notas, { url: 'login', achados: ['', '', ''], nomes: ['Entrar', 'E-mail', 'Senha', 'Esqueci'] }); return r.inconclusivo && r.itens.length === 0 && c.aplicar(notas, r, 9) === notas; })());
t('página vazia: inconclusivo', c.avaliar([nota('a', 'X')], { url: 'x', achados: [''], nomes: [] }).inconclusivo);
t('uma explicação só, página cheia: pode acusar', c.avaliar([nota('a', 'Faturar')], { url: 'x', achados: [''], nomes: ['Sair', 'Menu', 'Ajuda'] }).itens[0].st === 'sumiu');
t('sem alvo ou escondida não entra', c.conferiveis([{ id: 'z', title: 'a', text: '' }, nota('o', 'X', { oculto: true }), nota('v', 'Y')]).length === 1);
t('sugestão não repete nome já usado por outra explicação', c.avaliar([nota('a', 'Salvar'), nota('b', 'Salvar rascunho')], { url: 'x', achados: ['Salvar', ''], nomes: ['Salvar', 'Cancelar', 'Fechar'] }).itens[1].st === 'sumiu');
t('parecido: erro de letra e palavra a mais', c.parecido('Relatorio', 'Relatórios') > 0.8 && c.parecido('Novo pedido', 'Criar pedido') >= 0.5 && c.parecido('Excluir', 'Filtros') < 0.5);
t('resumo conta as desatualizadas', c.resumoConf([{ id: 't', title: '', url: '', notes: g2, conf: { em: 2000 } }]).ruins === 3);
t('há quanto tempo', c.haQuanto(0, 1) === 'nunca conferido' && c.haQuanto(1000, 1000 + 5 * 60000) === 'conferido há 5 min' && c.haQuanto(1000, 1000 + 3 * 86400000) === 'conferido há 3 dias');

t('primeira conferência não tem novidade', c.novidades(undefined, ['A', 'B'], []).length === 0);
t('botão que apareceu depois é novidade', c.novidades(['Sair', 'Ajuda'], ['Sair', 'Ajuda', 'Importar'], []).join() === 'Importar');
t('botão novo já explicado não é novidade', c.novidades(['Sair'], ['Sair', 'Importar'], [nota('i', 'Importar')]).length === 0);
t('contador mudando não é novidade', c.novidades(['Pedidos (12)'], ['Pedidos (15)'], []).length === 0);
t('novidade antiga continua enquanto estiver na tela e some quando sai', c.novidades(['Sair', 'Importar'], ['Sair', 'Importar'], [], ['Importar']).join() === 'Importar' && c.novidades(['Sair'], ['Sair'], [], ['Importar']).length === 0);

// ---- treinamento ----
t('ação padrão é clicar; sem alvo nem posição é só ler', c.acaoDe(nota('a', 'X')) === 'clicar' && c.acaoDe({ id: 'b', title: 't', text: '' }) === 'ver' && c.acaoDe(nota('c', 'X', { acao: 'apontar' })) === 'apontar');
const caixa = { x: 100, y: 50, w: 80, h: 30 };
t('clique dentro do alvo (com folga) vale', c.dentroDe({ x: 140, y: 60 }, caixa) && c.dentroDe({ x: 96, y: 48 }, caixa) && !c.dentroDe({ x: 300, y: 60 }, caixa) && !c.dentroDe({ x: 1, y: 1 }, null));
let a = c.comecar(0);
a = c.errou(a);
t('guiado mostra onde; prova esconde até 2 erros', c.mostraOnde('guiado', a) && !c.mostraOnde('prova', a) && c.mostraOnde('prova', c.errou(a)));
a = c.avancar(c.errou(a), 'certo', 'prova');
t('acertar depois de 2 erros na prova conta como ajuda', a.i === 1 && a.certos === 1 && a.erros === 2 && a.ajuda === 1 && a.errosNoPasso === 0);
a = c.avancar(a, 'pulou', 'prova');
const tr = c.fechar(a, 2, 'Ana', 'aba1', 'prova', 65000, 'id1');
t('resultado fechado', tr.passos === 2 && tr.certos === 1 && tr.pulados === 1 && tr.seg === 65 && tr.quem === 'Ana');
t('pular não passa', !c.passou(tr));
const bom = { ...tr, id: 'id2', certos: 5, passos: 5, pulados: 0, erros: 1, em: 70000 };
t('prova com 1 erro em 5 passos passa; com 2 não', c.passou(bom) && !c.passou({ ...bom, erros: 2 }));
t('guiado completo passa mesmo com erros', c.passou({ ...bom, modo: 'guiado', erros: 9 }));
const lista = c.porPessoa([tr, bom, { ...bom, id: 'id3', quem: 'ana', modo: 'guiado', em: 99999 }, { ...bom, id: 'id4', quem: 'João', aba: 'aba2' }]);
t('melhor resultado por pessoa e aba', lista.length === 2 && lista.find((x) => x.quem.toLowerCase() === 'ana').id === 'id2');
t('guardar limita a 200', c.guardar(Array.from({ length: 200 }, (_, i) => ({ ...bom, id: 'x' + i })), bom).length === 200);
t('tempo legível', c.tempo(45) === '45 s' && c.tempo(130) === '2 min 10 s' && c.tempo(120) === '2 min');
console.log(`manual-vivo-0.32: ${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
