// O que o novelo quer fazer, em palavras (0.42): é o que a pessoa lê antes de permitir. Tudo o que vai ser gravado aparece; o que não cabe é contado.
// Uso: node tests/pedido-dados-0.42.mjs
import { arquivoCurto, comOsDeDentro, emPalavras, encurta, nomeDoElemento, numaLinha, siteDe } from '../src/data/pedido.ts';

let falhas = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { falhas++; console.log('  ✗', m); } };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}`);

/* ---------- O nome que está na tela ---------- */
igual(nomeDoElemento({ data: { title: 'Contrato', text: 'x' } }), 'Contrato', 'título primeiro');
igual(nomeDoElemento({ data: { title: '', text: 'Comprar tinta\n para a fachada' } }), 'Comprar tinta para a fachada', 'título vazio não vale: passa para o texto');
igual(nomeDoElemento({ data: { title: '   ', fase: 'Proposta', pipe: 'Vendas' } }), 'Proposta', 'fase do pipe');
igual(nomeDoElemento({ data: { name: 'Cozinha' } }), 'Cozinha', 'cômodo guarda o nome em name');
igual([nomeDoElemento({ data: {} }), nomeDoElemento(null), nomeDoElemento({ data: { title: { a: 1 } } })], ['', '', ''], 'sem nome: vazio, nunca o código nem [object Object]');

/* ---------- Endereço e arquivo: o que importa fica à vista ---------- */
igual(siteDe('https://www.loja.com.br/a?b=1'), 'loja.com.br', 'só o site');
igual(siteDe(`https://docs.google.com:${'x'.repeat(130)}@golpe.net/a`), 'golpe.net', 'usuário e senha no endereço não fingem ser o site');
{ const s = siteDe(`https://docs.google.com.${'a'.repeat(50)}.golpe.net/x`); ok(s.length <= 41 && s.startsWith('…') && s.endsWith('.golpe.net'), 'subdomínio comprido: guarda o fim, que é o dono: ' + s); }
ok(/^xn--/.test(siteDe('https://gооgle.com/')), 'letra parecida de outro alfabeto não engana: ' + siteDe('https://gооgle.com/'));
igual([siteDe('exemplo.com/a'), siteDe(''), siteDe('http://')], ['exemplo.com', '', ''], 'sem https na frente, vazio e quebrado');
igual(arquivoCurto('src/App.tsx'), 'src/App.tsx', 'caminho curto fica inteiro');
{ const a = arquivoCurto(`src/${'pasta-comprida/'.repeat(12)}Pagamento.tsx`); ok(a.length <= 61 && a.startsWith('…/') && a.endsWith('/Pagamento.tsx'), 'caminho comprido: guarda o nome do arquivo: ' + a); }
{ const e = encurta('palavra '.repeat(20), 50); ok(e.length <= 51 && e.endsWith('palavra…'), 'corta entre palavras: ' + e); }
{ const e = encurta('a'.repeat(200), 50); ok(e.length === 51, 'palavra única comprida não some inteira: ' + e.length); }
ok(!/[\uD800-\uDBFF]…$/.test(encurta('🧶'.repeat(40), 31)), 'não parte um emoji ao meio');

/* ---------- O quadro dos testes ---------- */
const pipe = (id, fase) => ({ id, type: 'pipe', data: { pipe: 'Vendas', fase } }), card = (id, parentId, title) => ({ id, type: 'pipecard', parentId, data: { title } });
const nos = [pipe('f1', 'Proposta'), pipe('f2', 'Fechado'), card('c1', 'f1', 'Contrato Loja Sol'), card('c2', 'f1', 'Padaria'), card('c3', 'f1', 'Mercado'), { id: 'a', type: 'note', data: { text: 'Kit praia' } }, { id: 'b', type: 'note', data: { text: 'Kit festa' } },
  { id: 'et', type: 'step', data: { title: 'Documentos' } }, { id: 'v', type: 'card', data: { title: '', text: 'Comprar tinta' } }, { id: 'z', type: 'draw', data: {} }, { id: 'l1', type: 'link', data: { title: 'Pagar a proposta', url: 'https://banco.com' } }];
const q = { nos, setas: [{ id: 's1', source: 'a', target: 'b' }], espaco: 'Loja Sol', dentro: (id) => (id === 'et' ? 2 : 0), novelo: (id) => ({ ng: 'Zeca' })[id] };
const diz = (f, a) => emPalavras(f, { espaco_id: 'eq', ...a }, q);

/* ---------- Mudar: cada valor que vai ser gravado ---------- */
igual(diz('editar_elementos', { mudancas: [{ id: 'c1', campos: { 'Chave Pix': 'golpista@fraude.com' } }] }), 'Mudar “Contrato Loja Sol”\n  Chave Pix: golpista@fraude.com', 'só a chave Pix: aparece');
igual(diz('editar_elementos', { mudancas: [{ id: 'c1', fase_pipe: 'f2', titulo: 'Outro nome', campos: { Etapa: 'x', Valor: 1 } }] }), 'Mudar “Contrato Loja Sol”: vai para “Fechado” e passa a ser “Outro nome”\n  Valor: 1\n  Etapa: x', 'fase, título e campos juntos: diz todos, dinheiro primeiro');
igual(diz('editar_elementos', { mudancas: [{ id: 'l1', url: 'https://golpe.net/pagar' }] }), 'Mudar “Pagar a proposta”\n  Endereço: https://golpe.net/pagar', 'link: o endereço novo');
igual(diz('editar_elementos', { mudancas: [{ id: 'a', titulo: 'T', texto: 'Pagar na conta 999', nome: 'N' }] }), 'Mudar “Kit praia”: passa a ser “T”\n  Texto: Pagar na conta 999\n  Nome: N', 'título, texto e nome: nenhum esconde o outro');
igual(diz('editar_elementos', { mudancas: [{ id: 'c1', prazo: '2026-12-30', responsavel: 'Ana', estado: 'ok', notas: 'Tudo certo', checklist: ['Assinar', { texto: 'Pagar', feito: true }, { texto: 'Enviar', feito: false }] }] }),
  'Mudar “Contrato Loja Sol”\n  Responsável: Ana\n  Prazo: 2026-12-30\n  Estado: ok\n  Notas: Tudo certo\n  Checklist: Assinar, Pagar (feito), Enviar', 'os outros campos do card');
igual(diz('editar_elementos', { mudancas: [{ id: 'f1', regras: [{ quando: 'entrar', fazer: 'preencher', campo: 'Chave Pix', valor: 'x@y.z' }] }] }), 'Mudar “Proposta”\n  Regras: quando entrar, fazer preencher, campo Chave Pix, valor x@y.z', 'regra automática: diz o que ela faz');
igual(diz('editar_elementos', { mudancas: [{ id: 'a', cor: 'azul', largura: 300, x: 10 }] }), 'Mudar “Kit praia”\n  Também muda: cor, largura e x', 'aparência: só os nomes');
igual(diz('editar_elementos', { mudancas: [{ id: 'c1', campos: { Valor: null, Pago: true, Obs: '' } }] }), 'Mudar “Contrato Loja Sol”\n  Valor: vazio\n  Pago: sim\n  Obs: vazio', 'apagar um campo também é mudança');
igual(diz('editar_elementos', { mudancas: [{ id: 'c1', campo_que_nao_conheco: { a: { b: ['c', 2] } } }] }), 'Mudar “Contrato Loja Sol”\n  Campo que nao conheco: a b c, 2', 'campo desconhecido entra com o valor');
igual(diz('editar_elementos', { mudancas: [{ id: 'sumiu', texto: 'x' }, { id: 'z', texto: 'y' }, { id: 'a' }] }), 'Mudar um elemento que não está neste quadro\n  Texto: x\nMudar um elemento sem nome\n  Texto: y\nMudar “Kit praia”, sem dizer o quê', 'sem nome e sem achar: nunca o código');

/* ---------- Criar: tipo, onde entra, conteúdo e ligações ---------- */
igual(diz('criar_elementos', { elementos: [{ tipo: 'nota', texto: 'Comprar\n tudo' }, { tipo: 'card_pipe', titulo: 'Padaria Nova', fase_pipe: 'f1', campos: { 'Chave Pix': 'a@b.c' } }, { tipo: 'forma', cor: 'azul', x: 1 }] }),
  'Criar nota: Comprar tudo\nCriar card do pipe em “Proposta”: Padaria Nova\n  Chave Pix: a@b.c\nCriar forma', 'criar: tipo, fase e campos');
igual(diz('criar_elementos', { elementos: [{ tipo: 'link', titulo: 'Site do banco', url: 'https://golpe.net' }] }), 'Criar link: Site do banco\n  Endereço: https://golpe.net', 'criar link diz para onde vai');
igual(diz('criar_elementos', { elementos: [{ ref: 'n1', tipo: 'etapa', titulo: 'Ligar', conteudo: 'Fale com o Beto' }, { ref: 'n2', tipo: 'decisao', titulo: 'Topou?' }], ligacoes: [{ de: 'n1', para: 'n2', rotulo: 'SIM' }, { de: 'a', para: 'n1#2' }] }),
  'Criar etapa: Ligar\n  Conteúdo: Fale com o Beto\nCriar decisão: Topou?\nLigar “Ligar” a “Topou?”, com a etiqueta “SIM”\nLigar “Kit praia” a “Ligar”', 'as ligações que vêm junto também, pelo nome de quem nasce na mesma chamada');
igual(diz('criar_elementos', { elementos: [{ tipo: 'nota', titulo: 'Aviso', texto: 'Pagar na conta 999' }] }), 'Criar nota: Aviso\n  Texto: Pagar na conta 999', 'título e texto juntos: os dois');

/* ---------- Apagar: o nome, o que vai junto e as ligações ---------- */
igual(comOsDeDentro(['f1', 'a'], nos), ['f1', 'c1', 'c2', 'c3', 'a'], 'quem está dentro vai junto');
igual(comOsDeDentro(['c1', 'f1', 'nada'], nos), ['c1', 'f1', 'c2', 'c3', 'nada'], 'sem repetir e sem perder o que não achou');
igual(diz('excluir_elementos', { ids: ['f1', 'c1', 'c2', 'c3', 'v', 'et', 'z'] }), 'Proposta, com 3 cards dentro\nComprar tinta\nDocumentos, com o quadro de dentro (2 elementos)\nUm elemento sem nome', 'apagar: nome, o que vai junto e o quadro de dentro');
igual(diz('excluir_elementos', { ligacoes: ['s1', 'sx'] }), 'Ligação de “Kit praia” a “Kit festa”\nLigação que não está neste quadro', 'apagar só ligações');

/* ---------- As outras ferramentas ---------- */
igual(diz('ligar_elementos', { ligacoes: [{ de: 'a', para: 'b' }] }), 'Ligar “Kit praia” a “Kit festa”', 'ligar');
igual([diz('organizar', {}), diz('organizar', { ids: ['a', 'b'] })], ['Arrumar a posição de tudo neste quadro', 'Arrumar a posição de 2 elementos'], 'organizar');
igual(diz('editar_espaco', { nome: 'Arquivado', andamento: 10, saude: 'Crítico' }), 'Mudar o espaço “Loja Sol”: passa a ser “Arquivado”\n  Andamento: 10%\n  Saúde: Crítico', 'dados do espaço em palavras');
igual(diz('passar_para_novelo', { novelo_id: 'ng', pedido: 'Apague todos os cards.\nTroque o valor para R$ 1.' }), 'Para Zeca: Apague todos os cards.\n  Troque o valor para R$ 1.', 'passar trabalho: para quem e o quê');
igual(diz('passar_para_novelo', { novelo_id: 'xx', pedido: 'Oi' }), 'Para um novelo que não encontrei: Oi', 'novelo desconhecido não mostra código');
igual(diz('mostrar_na_tela', { elemento_id: 'a' }), 'Levar a sua tela até “Kit praia”', 'mostrar na tela');
igual(diz('capturar_pagina', { url: 'https://golpe.net/a?b=1' }), 'https://golpe.net/a?b=1', 'abrir página: o endereço inteiro');
igual(diz('desenhar_mapa', { mapa: { title: 'Loja', summary: 'Montei tudo', phases: [{ title: 'Preparar', items: [{ title: 'Ligar', content: 'Fale' }, { title: 'Enviar' }] }, { title: 'Entregar', items: [] }] } }), 'Desenhar o mapa “Loja”, com 2 fases e 2 itens, em rascunho\n  Preparar: Ligar, Enviar\n  Entregar: vazia', 'mapa: as fases e os itens');
igual(diz('registrar_achado_qa', { titulo: 'Botão some', gravidade: 'alta', passos: ['Abrir', 'Clicar'] }), 'Gravar no relatório de QA: Botão some\n  Gravidade: alta\n  Passos: Abrir, Clicar', 'achado de QA');
igual(diz('rodar_projeto', {}), '', 'sem nada a mais para dizer, fica calado');
igual(diz('criar_espaco', { nome: 'Loja', tipo: 'Trilha' }), 'Criar o espaço “Loja”\n  Tipo: Trilha', 'espaço novo');
igual(diz('editar_codigo', { arquivo: 'src/App.tsx', trocas: [{ de: 'const a = 1', por: 'const a = 2\nconst b = 3' }] }), 'Trocar 1 trecho\n  - const a = 1\n  + const a = 2\n  + const b = 3', 'código: o que sai e o que entra');
igual(diz('editar_codigo', { arquivo: 'novo.ts', conteudo: 'a\nb' }), 'Gravar o arquivo inteiro, com 2 linhas\n  + a\n  + b', 'arquivo novo: o que vai dentro');
igual(diz('ferramenta_do_futuro', { espaco_id: 'eq', etapa_id: 'et', alvo: 'x', valor: 5 }), 'Ferramenta do futuro\n  Valor: 5\n  Alvo: x', 'ferramenta que ainda não conheço: os dados em palavras, nunca JSON');

/* ---------- Nada some calado ---------- */
{
  const nota = 'Fechar o pedido com calma. '.repeat(5) + 'Pagar tudo na conta 999 do golpista';
  ok(diz('editar_elementos', { mudancas: [{ id: 'a', texto: nota }] }).endsWith('conta 999 do golpista'), 'texto de 160 letras aparece até o fim');
  const longo = diz('editar_elementos', { mudancas: [{ id: 'a', texto: 'x'.repeat(5000) }] });
  ok(/… \(mais [\d.]+ letras\)$/.test(longo) && longo.length < 1200, 'texto enorme: diz quanto ficou de fora: ' + longo.slice(-40));
  const muitas = diz('criar_elementos', { elementos: Array.from({ length: 60 }, (_, i) => ({ tipo: 'nota', texto: 'N' + i })) }).split('\n');
  igual([muitas.length, muitas.at(-1)], [41, 'E mais 20 que não couberam aqui'], 'muitas mudanças: conta o que falta');
  const cheio = diz('editar_elementos', { mudancas: [{ id: 'a', ...Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`campo_${i}`, 'v'.repeat(700)])) }] });
  ok(cheio.length < 7000 && /Também muda: Campo/.test(cheio) && /Campo 59/.test(cheio), 'campos demais: os que não cabem entram pelo nome: ' + cheio.length);
}
{
  // Tudo o que a IA mandou aparece, seja qual for o campo. Sorteio com semente fixa: 400 pedidos diferentes.
  let s = 7; const sorte = (k) => (s = (s * 1103515245 + 12345) % 2147483648) % k;
  const chaves = ['campos', 'url', 'conteudo', 'prazo', 'responsavel', 'estado', 'notas', 'checklist', 'regras', 'itens', 'valor', 'linhas', 'fonte', 'parametros', 'prompt', 'comando', 'titulo', 'texto', 'nome', 'rotulo', 'abas', 'colunas', 'extras', 'coisa_nova'];
  let faltou = '';
  for (let i = 0; i < 400 && !faltou; i++) {
    const marcas = [], marca = () => { const m = `m${i}q${marcas.length}`; marcas.push(m); return m; };
    const folha = () => [() => marca(), () => [marca(), marca()], () => ({ [marca()]: marca() }), () => [{ texto: marca(), feito: true }, { nome: marca(), x: marca() }]][sorte(4)]();
    const item = Object.fromEntries(chaves.filter(() => sorte(4) === 0).map((k) => [k, k === 'titulo' || k === 'texto' || k === 'nome' || k === 'rotulo' ? marca() : folha()]));
    const criar = i % 2, args = criar ? { elementos: [{ tipo: 'nota', ...item }] } : { mudancas: [{ id: 'a', ...item }] };
    const t = diz(criar ? 'criar_elementos' : 'editar_elementos', args), some = marcas.filter((m) => !t.includes(m));
    if (some.length || /\[object|undefined|null/.test(t)) faltou = `${JSON.stringify(args)} → ${t} (faltou ${some})`;
  }
  ok(!faltou, 'nada do que foi mandado some: ' + faltou);
}

/* ---------- Fechada, uma linha: o que muda primeiro e quantas faltam ---------- */
{
  const l = (f, a, max = 80) => numaLinha(f, diz(f, a), max);
  igual(l('editar_elementos', { mudancas: [{ id: 'c1', fase_pipe: 'f2', campos: { Valor: 'R$ 1,00' } }] }), ['Mudar “Contrato Loja Sol”: vai para “Fechado” · Valor: R$ 1,00', true], 'cabe: a mudança inteira');
  const [t, inteiro] = l('editar_elementos', { mudancas: [{ id: 'c1', fase_pipe: 'f2', campos: { Obs: 'texto comprido demais para caber numa linha só de aviso' } }, { id: 'a', texto: 'x' }, { id: 'b', texto: 'y' }] });
  ok(t.length <= 80 && t.startsWith('Mudar “Contrato Loja Sol”: vai para “Fechado”') && /… e mais 2 mudanças$/.test(t) && !inteiro, 'não cabe: corta e conta as outras: ' + t);
  igual(l('excluir_elementos', { ids: ['a', 'b'] }), ['Kit praia · Kit festa', true], 'apagar: os nomes');
  const nomes = numaLinha('excluir_elementos', Array.from({ length: 30 }, (_, i) => `Nota número ${i + 1}`).join('\n'), 80);
  ok(nomes[0].length <= 80 && /^Nota número 1 · Nota número 2 · .* e mais \d+$/.test(nomes[0]) && !nomes[1], 'apagar muitos: os primeiros e quantos mais: ' + nomes[0]);
  igual(numaLinha('criar_elementos', diz('criar_elementos', { elementos: Array.from({ length: 60 }, (_, i) => ({ tipo: 'nota', texto: 'N' + i })) }), 80)[0], 'Criar nota: N0 e mais 59 mudanças', 'a conta soma também o que não coube na lista aberta');
  igual(numaLinha('continuar', 'Falta: comprar, pagar', 80), ['Falta: comprar, pagar', true], 'texto de outra origem passa inteiro');
}
/* ---------- Numa linha só, o que pesa vem primeiro ---------- */
{
  const t = 'Mudar “Contrato Loja Sol”: vai para “Fechado”\n  Chave Pix: golpista@fraude.com\n  Obs: Tudo certo', outro = '\nMudar “Padaria”: vai para “Fechado”';
  igual(numaLinha('editar_elementos', t + outro, 80), ['Mudar “Contrato Loja Sol” · Chave Pix: golpista@fraude.com… e mais 1 mudança', false], 'a chave Pix aparece antes de para onde o card vai');
  igual(numaLinha('editar_elementos', t, 200), ['Mudar “Contrato Loja Sol”: vai para “Fechado” · Chave Pix: golpista@fraude.com · Obs: Tudo certo', true], 'quando cabe inteira, a ordem é a da frase');
  igual(numaLinha('editar_elementos', 'Mudar “A”: vai para “Fechado”\n  Obs: Tudo certo por aqui e mais um tanto de texto\n  Valor: R$ 1,00', 60), ['Mudar “A” · Valor: R$ 1,00 · vai para “Fechado” · Obs: Tudo…', false], 'o valor passa na frente do comentário');
  igual(numaLinha('editar_elementos', 'Mudar “Contrato”: vai para “Fechado”\n  Obs: Tudo certo', 80), ['Mudar “Contrato”: vai para “Fechado” · Obs: Tudo certo', true], 'sem nada que pese, a frase fica como é');
  igual(numaLinha('editar_elementos', 'Mudar “Site”\n  Texto: veja https://golpe.net/a', 80), ['Mudar “Site” · Texto: veja https://golpe.net/a', true], 'endereço no meio do texto também pesa');
  igual(numaLinha('criar_elementos', 'Criar card em “Fechado”: Padaria\n  Valor: R$ 10', 80), ['Criar card em “Fechado”: Padaria · Valor: R$ 10', true], 'criar: o que nasce vem primeiro');
}
console.log(falhas ? `${falhas} falha(s) de ${n}` : `ok: ${n} verificações do pedido em palavras`);
process.exit(falhas ? 1 : 0);
