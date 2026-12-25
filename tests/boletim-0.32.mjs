// Boletim de atualização (0.32): regras. Rodar: node tests/boletim-0.32.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const b = await import('../src/data/boletim.ts');
const h = await import('../src/data/boletimHtml.ts');
let ok = 0, falhas = 0; const t = (n, v) => { if (v) ok++; else { falhas++; console.log('FALHOU:', n); } };
const O = 'https://sis.exemplo.com.br';
let n = 0;
const it = (nome, tipo = 'botao', mais = {}) => ({ id: `m${++n}`, nome, tipo, regiao: 'conteudo', texto: `Texto de ${nome}.`, x: 0.3, y: 0.2, w: 0.08, h: 0.03, ...mais });
const mapa = (itens, em = 1000) => ({ em, foto: `trama://arquivos/f${em}-${itens.length}.jpg`, fw: 1000, fh: 2000, itens });
const tela = (id, url, itens, em = 1000, mais = {}) => ({ id, title: id, url: O + url, mapa: mapa(itens, em), ...mais });
const tipos = (ms) => ms.map((m) => `${m.tipo}:${m.nome}`).join('|');

// ---------- uma tela ----------
t('telas iguais não têm mudança', b.compararTela(mapa([it('Salvar'), it('Nome', 'campo')]), mapa([it('Nome', 'campo'), it('Salvar')])).length === 0);
t('número que muda não é mudança', b.compararTela(mapa([it('Pedidos (12)', 'link'), it('Em atraso 3', 'indicador')]), mapa([it('Pedidos (48)', 'link'), it('Em atraso 0', 'indicador')])).length === 0);
const m1 = b.compararTela(mapa([it('Salvar'), it('Exportar')]), mapa([it('Salvar'), it('Exportar'), it('Relatórios', 'link')]));
t('elemento novo', tipos(m1) === 'novo:Relatórios' && /Novo link/.test(m1[0].texto) && /Texto de Relatórios/.test(m1[0].texto));
const m2 = b.compararTela(mapa([it('Salvar'), it('Exportar')]), mapa([it('Salvar')]));
t('elemento que saiu', tipos(m2) === 'saiu:Exportar' && /não aparece mais/.test(m2[0].texto) && !!m2[0].antes && !m2[0].item);
const m3 = b.compararTela(mapa([it('Novo cliente'), it('Salvar')]), mapa([it('Cadastrar cliente'), it('Salvar')]));
t('nome parecido vira troca de nome, sem afirmar que faz o mesmo', tipos(m3) === 'renomeado:Cadastrar cliente' && m3[0].de === 'Novo cliente' && /No lugar de “Novo cliente” agora aparece “Cadastrar cliente”/.test(m3[0].texto) && /Confira/.test(m3[0].texto));
const m4 = b.compararTela(mapa([it('Gravar', 'botao', { x: 0.5 }), it('Voltar', 'botao', { x: 0.1 })]), mapa([it('Confirmar', 'botao', { x: 0.5 }), it('Voltar', 'botao', { x: 0.1 })]));
t('nome diferente no mesmo lugar: único que sobrou do mesmo tipo vira troca de nome', tipos(m4) === 'renomeado:Confirmar');
const m5 = b.compararTela(mapa([it('Gravar', 'botao', { x: 0.1 }), it('Faturar', 'botao', { x: 0.2 })]), mapa([it('Imprimir etiqueta', 'botao', { x: 0.7 }), it('Zerar fila', 'botao', { x: 0.8 })]));
t('mesmo ponto na largura mas longe na altura: não é troca de nome', tipos(b.compararTela(mapa([it('Gravar', 'botao', { y: 0.1 })]), mapa([it('Confirmar', 'botao', { y: 0.5 })]))) === 'novo:Confirmar|saiu:Gravar');
t('nomes sem relação e lugares diferentes: saiu e novo, não troca de nome', tipos(m5) === 'novo:Imprimir etiqueta|novo:Zerar fila|saiu:Gravar|saiu:Faturar');
const m6 = b.compararTela(mapa([it('Relatórios', 'link', { regiao: 'conteudo' })]), mapa([it('Relatórios', 'link', { regiao: 'menu', x: 0.02 })]));
t('mudou de lugar diz de onde para onde', tipos(m6) === 'movido:Relatórios' && /estava em Conteúdo/.test(m6[0].texto) && /agora está em Menu/.test(m6[0].texto));
t('mudar só de altura não é mudança de lugar (a página cresceu)', b.compararTela(mapa([it('Salvar', 'botao', { y: 0.2 })]), mapa([it('Salvar', 'botao', { y: 0.6 })])).length === 0);
const m7 = b.compararTela(mapa([it('CPF', 'campo')]), mapa([it('CPF', 'campo', { obrigatorio: true })]));
t('campo passou a ser obrigatório', tipos(m7) === 'regra:CPF' && /agora é obrigatório/.test(m7[0].texto));
t('deixou de ser obrigatório', /deixou de ser obrigatório/.test(b.compararTela(mapa([it('CPF', 'campo', { obrigatorio: true })]), mapa([it('CPF', 'campo')]))[0].texto));
const m8 = b.compararTela(mapa([it('A', 'botao', { x: 0.8 }), it('Salvar')]), mapa([it('Salvar'), it('CEP', 'campo', { obrigatorio: true }), it('Filtros', 'botao'), it('B2', 'botao', { regiao: 'topo' })]));
t('ordem: o que é novo primeiro, o que saiu por último', m8[0].tipo === 'novo' && m8[m8.length - 1].tipo === 'saiu');
// repetidos: dois botões com o mesmo nome
t('botão repetido por linha (Editar em cada linha) é dado, não mudança', b.compararTela(mapa([it('Editar'), it('Editar')]), mapa([it('Editar'), it('Editar'), it('Editar')])).length === 0 && b.dadosMudaram(mapa([it('Editar'), it('Editar')]), mapa([it('Editar'), it('Editar'), it('Editar')])));
t('lista que cresce de 10 para 25 linhas não gera 15 botões novos', b.compararTela(mapa(Array.from({ length: 10 }, () => it('Editar'))), mapa([...Array.from({ length: 25 }, () => it('Editar')), it('Importar')])).map((m) => m.nome).join('|') === 'Importar');
t('um segundo botão com nome que já existia é novo', tipos(b.compararTela(mapa([it('Salvar')]), mapa([it('Salvar'), it('Salvar')]))) === 'novo:Salvar');
t('botão que vira link com o mesmo nome não é mudança', b.compararTela(mapa([it('Relatórios', 'botao')]), mapa([it('Relatórios', 'link')])).length === 0);
t('três atalhos novos no conteúdo são mudança (não são linhas de lista)', tipos(b.compararTela(mapa([it('Salvar')]), mapa([it('Salvar'), it('Fiscal', 'link'), it('Estoque', 'link'), it('Compras', 'link')]))) === 'novo:Fiscal|novo:Estoque|novo:Compras');
t('lista que só cresceu (linhas levam à mesma ficha) é dado', b.compararTela(mapa([it('Ana', 'link', { leva: 'f' })]), mapa([it('Ana', 'link', { leva: 'f' }), it('Bia', 'link', { leva: 'f' }), it('Caio', 'link', { leva: 'f' }), it('Duda', 'link', { leva: 'f' })])).length === 0);
// lista de dados: linhas que mudam todo dia não são mudança do sistema
const linhas = (nomes) => nomes.map((x) => it(x, 'link'));
const m9 = b.compararTela(mapa([...linhas(['Ana Lima', 'Bruno Sá', 'Carla Reis', 'Davi Luz']), it('Novo')]), mapa([...linhas(['Eva Sol', 'Fábio Rui', 'Gil Paz', 'Hugo Mar']), it('Novo'), it('Importar')]));
t('linhas de uma lista de dados ficam de fora', tipos(m9) === 'novo:Importar');
t('e a tela avisa que os dados mudaram', b.dadosMudaram(mapa([...linhas(['Ana Lima', 'Bruno Sá', 'Carla Reis', 'Davi Luz'])]), mapa([...linhas(['Eva Sol', 'Fábio Rui', 'Gil Paz', 'Hugo Mar'])])) === true);
t('um link novo no menu não é dado', tipos(b.compararTela(mapa([it('Painel', 'link', { regiao: 'menu' })]), mapa([it('Painel', 'link', { regiao: 'menu' }), it('Estoque', 'link', { regiao: 'menu' })]))) === 'novo:Estoque');
t('chave da mudança é estável', m1[0].k === b.compararTela(mapa([it('Salvar')]), mapa([it('Relatórios', 'link'), it('Salvar')]))[0].k);

// ---------- o sistema inteiro ----------
n = 0;
const v1 = [tela('Painel', '/', [it('Atualizar'), it('Clientes', 'link', { regiao: 'menu' })], 1000), tela('Clientes', '/clientes', [it('Novo cliente'), it('Exportar')], 1000), tela('Pedidos', '/pedidos', [it('Novo pedido')], 1000), tela('Antiga', '/antiga', [it('X')], 1000)];
const v2 = [tela('Painel', '/', [it('Atualizar'), it('Clientes', 'link', { regiao: 'menu' }), it('Estoque', 'link', { regiao: 'menu' })], 2000), tela('Clientes', '/clientes', [it('Cadastrar cliente'), it('Exportar'), it('Importar')], 2000), tela('Pedidos', '/pedidos', [it('Novo pedido')], 2000),
  tela('Antiga', '/antiga', [it('X')], 1000, { fora: 2000 }), tela('Estoque', '/estoque', [it('Entrada'), it('Saída')], 2000)];
const bol = b.compararSistema({ em: 1000, telas: v1 }, v2);
t('só as telas que mudaram entram', bol.telas.map((x) => `${x.title}:${x.estado}`).join('|') === 'Estoque:nova|Painel:mudou|Clientes:mudou|Antiga:saiu' && bol.iguais === 1);
t('datas de e para', bol.de === 1000 && bol.para === 2000);
t('contagem', bol.total.novo === 2 && bol.total.renomeado === 1 && bol.total.telasNovas === 1 && bol.total.telasSairam === 1 && bol.total.saiu === 0);
t('tela que mudou leva antes e depois', !!bol.telas[1].antes && !!bol.telas[1].depois && bol.telas[0].antes === undefined && bol.telas[3].depois === undefined);
t('frase de resumo', /2 telas mudaram/.test(b.resumoBoletim(bol)) && /1 tela nova/.test(b.resumoBoletim(bol)) && /1 tela saiu/.test(b.resumoBoletim(bol)));
t('sistema igual: boletim vazio', b.compararSistema({ em: 1000, telas: v1 }, v1).telas.length === 0 && b.vazio(b.compararSistema({ em: 1000, telas: v1 }, v1)));
t('tela comparada pelo tipo de endereço, não pelo id', b.compararSistema({ em: 1, telas: [tela('a', '/clientes/1', [it('Salvar')])] }, [tela('b', '/clientes/77', [it('Salvar')])]).telas.length === 0);
// o instrutor tira o que não é mudança e escreve o próprio texto
const kImp = bol.telas[2].mudancas.find((m) => m.nome === 'Importar').k, kRen = bol.telas[2].mudancas.find((m) => m.tipo === 'renomeado').k;
const bol2 = b.compararSistema({ em: 1000, telas: v1 }, v2, { fora: [kImp, bol.telas[1].mudancas[0].k], notas: { [kRen]: 'O botão de cadastro mudou de nome. Faz a mesma coisa.' } });
t('mudança dispensada some; tela sem mudança sai do boletim', bol2.telas.map((x) => x.title).join('|') === 'Estoque|Clientes|Antiga' && bol2.telas[1].mudancas.length === 1);
t('texto do instrutor vale', bol2.telas[1].mudancas[0].texto === 'O botão de cadastro mudou de nome. Faz a mesma coisa.' && bol2.telas[1].mudancas[0].rev === true);

// a mesma mudança de menu em todas as telas entra uma vez só
n = 0;
const mn = (extra = []) => [it('Painel', 'link', { regiao: 'menu', x: 0.02, y: 0.02 }), it('Pedidos', 'link', { regiao: 'menu', x: 0.02, y: 0.05 }), ...extra];
const g1 = [tela('A', '/a', [...mn(), it('Salvar')]), tela('B', '/b', [...mn(), it('Novo')]), tela('C', '/c', [...mn(), it('Filtrar')])];
const g2 = [tela('A', '/a', [...mn([it('Estoque', 'link', { regiao: 'menu', x: 0.02, y: 0.08 })]), it('Salvar')], 2), tela('B', '/b', [...mn([it('Estoque', 'link', { regiao: 'menu', x: 0.02, y: 0.08 })]), it('Novo'), it('Importar')], 2), tela('C', '/c', [...mn([it('Estoque', 'link', { regiao: 'menu', x: 0.02, y: 0.08 })]), it('Filtrar')], 2)];
const bg = b.compararSistema({ em: 1, telas: g1 }, g2);
t('mudança repetida no menu aparece uma vez, dizendo em quantas telas', bg.telas.map((x) => `${x.title}:${x.mudancas.map((m) => m.nome).join('+')}`).join('|') === 'A:Estoque|B:Importar' && bg.telas[0].mudancas[0].geral === 3 && /3 telas/.test(bg.telas[0].mudancas[0].texto) && bg.iguais === 1 && bg.total.novo === 2);
t('dispensar a mudança geral tira de todas as telas', b.compararSistema({ em: 1, telas: g1 }, g2, { fora: [bg.telas[0].mudancas[0].k] }).telas.map((x) => x.title).join('|') === 'B');
t('link que troca no mesmo lugar do menu não é troca de nome (leva a outro lugar)', tipos(b.compararTela(mapa([it('Pedidos', 'link', { regiao: 'menu' })]), mapa([it('Estoque', 'link', { regiao: 'menu' })]))) === 'novo:Estoque|saiu:Pedidos');

// tirar a tela inteira do boletim
t('tirar do boletim uma tela que mudou', b.compararSistema({ em: 1000, telas: v1 }, v2, { fora: [bol.telas[2].k] }).telas.map((x) => x.title).join('|') === 'Estoque|Painel|Antiga');
t('tirada a primeira tela, a mudança geral do menu passa para a seguinte', b.compararSistema({ em: 1, telas: g1 }, g2, { fora: [bg.telas[0].k] }).telas.map((x) => `${x.title}:${x.mudancas.map((m) => m.nome).join('+')}`).join('|') === 'B:Estoque+Importar');
t('texto apagado pelo instrutor fica apagado', b.compararSistema({ em: 1000, telas: v1 }, v2, { notas: { [kRen]: '' } }).telas[2].mudancas.find((m) => m.tipo === 'renomeado').texto === '');

// ---------- qual tela saiu de verdade ----------
const cf = (id, codigo, destino, chave = `${O}/${id}`) => ({ id, chave, codigo, destino: destino ?? chave });
t('404 é tela que saiu', [...b.quemSaiu([cf('a', 404), cf('b', 200)], 6).fora].join() === 'a');
t('410 também; 401, 403 e 500 não dizem nada', [...b.quemSaiu([cf('a', 410), cf('b', 403), cf('c', 500), cf('d', 401)], 8).fora].join() === 'a');
t('um desvio para outra tela: saiu', [...b.quemSaiu([cf('a', 200, O + '/inicio')], 6).fora].join() === 'a');
const exp = b.quemSaiu([cf('a', 200, O + '/users/sign_in'), cf('b', 200, O + '/users/sign_in'), cf('c', 200, O + '/users/sign_in')], 6);
t('várias telas desviadas para o mesmo lugar: parece sessão vencida, nenhuma é marcada', exp.fora.size === 0 && exp.duvida === 3);
t('desvio para tela de login nunca marca', b.quemSaiu([cf('a', 200, O + '/login')], 6).fora.size === 0 && b.quemSaiu([cf('a', 200, O + '/login')], 6).duvida === 1);
t('ficha de um registro (endereço com número) não é marcada: o registro pode ter sido apagado', b.quemSaiu([cf('a', 404, undefined, O + '/clientes/:id')], 6).fora.size === 0);
t('mais da metade do sistema sumindo de uma vez: desconfia e não marca', b.quemSaiu([cf('a', 404), cf('b', 404), cf('c', 404), cf('d', 404)], 6).fora.size === 0 && b.quemSaiu([cf('a', 404), cf('b', 404), cf('c', 404), cf('d', 404)], 6).duvida === 4);
t('tela que abriu normal não entra', b.quemSaiu([cf('a', 200), cf('b', 0)], 6).fora.size === 0 && b.quemSaiu([cf('a', 200)], 6).duvida === 0);
const mp = await import('../src/data/mapear.ts');
t('endereços de login conhecidos', ['/users/sign_in', '/Account/LogOn', '/login', '/auth/realms/x', '/entrar', '/session/new', '/log-in'].every((u) => mp.pareceLogin(O + u)) && !mp.pareceLogin(O + '/clientes') && !mp.pareceLogin(O + '/logistica'));

// ---------- quando guardar a referência ----------
t('primeiro levantamento não cria referência', b.referencia(undefined, [], v1) === undefined);
t('refazer sem mudança não cria referência', b.referencia(undefined, v1, v1.map((x) => ({ ...x, mapa: { ...x.mapa, em: 5000 } }))) === undefined);
t('levantar mais telas (sem nada mudar) não é atualização do sistema', b.referencia(undefined, [v1[0]], v1) === undefined);
const ref = b.referencia(undefined, v1, v2);
t('sistema mudou: o mapa de antes vira referência', ref && ref.telas === v1 && ref.em === 1000);
t('referência que já existe não é trocada (as mudanças vão se somando)', b.referencia(ref, v2, [...v2, tela('Nova', '/nova', [it('Z')], 3000)]) === ref);
// concluir: descarta a referência e as telas que saíram
const fim = b.concluir(v2);
t('concluir tira as telas que saíram', fim.map((x) => x.title).join('|') === 'Painel|Clientes|Pedidos|Estoque');
// telas que o levantamento não reencontrou
t('marcar e desmarcar tela que saiu', b.marcarFora(v1, new Set([v1[3].id]), 9).filter((x) => x.fora === 9).length === 1 && b.marcarFora(v2, new Set(), 9).every((x) => !x.fora));

// ---------- prova ----------
const pr = b.perguntas(bol);
t('prova só com o que é novo ou mudou e dá para clicar', pr.length === 3 && pr.every((p) => p.tela && p.alvo && p.frase));
t('pergunta de troca de nome não entrega o nome novo', (() => { const p = pr.find((x) => x.tipo === 'renomeado'); return /Novo cliente/.test(p.frase) && !/Cadastrar/.test(p.frase); })());
t('pergunta de novo cita o nome', /“Importar”/.test(pr.find((x) => x.alvo && x.tipo === 'novo' && /Importar/.test(x.frase))?.frase ?? ''));
t('prova tem limite', b.perguntas(b.compararSistema({ em: 1, telas: [tela('G', '/g', [])] }, [tela('G', '/g', Array.from({ length: 30 }, (_, i) => it(`Botão ${String.fromCharCode(65 + i)}x`, 'botao', { x: i / 40 })), 2)])).length === 10);
t('não pergunta por um nome que aparece duas vezes na tela (não dá para saber qual)', b.perguntas(b.compararSistema({ em: 1, telas: [tela('G', '/g', [it('Salvar')])] }, [tela('G', '/g', [it('Salvar'), it('Salvar')], 2)])).length === 0);
t('seção nova não vira pergunta de clique', b.perguntas(b.compararSistema({ em: 1, telas: [tela('G', '/g', [it('A')])] }, [tela('G', '/g', [it('A'), it('Resumo fiscal', 'secao')], 2)])).length === 0);
t('avaliação da prova', b.nota(5, 5, 0).passou && b.nota(5, 4, 1).passou === true && !b.nota(5, 2, 6).passou && /5 de 5/.test(b.nota(5, 5, 0).frase));

// ---------- o arquivo exportado ----------
const fotos = Object.fromEntries([...v1, ...v2].map((x) => [x.mapa.foto, 'data:image/jpeg;base64,AAAA']));
const html = h.htmlBoletim(bol2, { nome: 'Oficina <Gestão>', autor: 'Ana', recado: 'Pessoal, o sistema atualiza na segunda.\nLeiam antes.' }, fotos);
t('um arquivo só, sem rede', /<meta http-equiv="Content-Security-Policy" content="default-src 'none'/.test(html) && !/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/<p class="end">[^<]*<\/p>/g, '')));
t('texto perigoso é neutralizado', html.includes('Oficina &lt;Gestão&gt;') && !html.includes('Oficina <Gestão>'));
t('recado do instrutor com quebra de linha', /Pessoal, o sistema atualiza na segunda\.<br>Leiam antes\./.test(html));
t('só as telas do boletim', (html.match(/<article class="tela/g) || []).length === 3);
t('antes e agora lado a lado na tela que mudou', /<figure class="antes">/.test(html) && /<figure class="agora">/.test(html));
t('marcador só nas diferenças', (html.match(/class="mk mk-/g) || []).length === 2 /* renomeado: um no antes e um no agora */);
t('etiquetas escritas, não só cor', />Mudou de nome</.test(html) && />Tela nova</.test(html) && />Saiu do sistema</.test(html));
t('prova embutida', /id="prova"/.test(html) && /"frase":/.test(html));
t('sem prova quando não há o que perguntar', !/id="prova"/.test(h.htmlBoletim(b.compararSistema({ em: 1, telas: [tela('G', '/g', [it('A'), it('B')])] }, [tela('G', '/g', [it('A')], 2)]), { nome: 'S' }, {})));
const zero = h.htmlBoletim(b.compararSistema({ em: 1000, telas: v1 }, v1), { nome: 'S' }, {});
t('boletim vazio diz que nada mudou', /Nenhuma mudança/.test(zero));

console.log(falhas ? `${falhas} falha(s), ${ok} ok` : `boletim: ${ok} ok`);
process.exit(falhas ? 1 : 0);
