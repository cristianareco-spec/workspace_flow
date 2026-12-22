// O aviso é uma faixa (0.42): numa frase diz o que é e, embaixo, o que falta saber para decidir. O resto fica para quem abrir.
// Uso: node tests/faixa-dados-0.42.mjs
import { criarMutirao, perguntaDo } from '../src/data/mutirao.ts';
import { contratar, decidir, normNovelo, registrar } from '../src/data/novelos.ts';
import { faixaDaEntrega, faixaDaPergunta, oQueMuda, primeiraFrase } from '../src/data/faixa.ts';

let falhas = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { falhas++; console.log('  ✗', m); } };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}`);

/* ---------- A primeira frase ---------- */
igual(primeiraFrase('Pingo quer apagar 1 elemento. Apagar sempre pede a sua confirmação.'), ['Pingo quer apagar 1 elemento.', 'Apagar sempre pede a sua confirmação.'], 'separa a pergunta da explicação');
igual(primeiraFrase('O plano ficou com 3 tarefas. Posso começar?'), ['O plano ficou com 3 tarefas. Posso começar?'], 'o que cabe fica inteiro');
igual(primeiraFrase('Dr. Zé quer apagar 1 elemento. Apagar sempre pede a sua confirmação.')[0], 'Dr. Zé quer apagar 1 elemento.', 'ponto de abreviação no nome não corta');
igual(primeiraFrase('Faro já leu conteúdo de fora neste trabalho e quer abrir https://site.com.br/a.html. Confirme se foi você quem pediu.'), ['Faro já leu conteúdo de fora neste trabalho e quer abrir https://site.com.br/a.html.', 'Confirme se foi você quem pediu.'], 'ponto dentro do endereço não corta');
igual(primeiraFrase('Uma frase só, comprida, que passa do tamanho e não tem outro ponto para cortar em lugar nenhum'), ['Uma frase só, comprida, que passa do tamanho e não tem outro ponto para cortar em lugar nenhum'], 'sem segunda frase, fica inteira');
igual(primeiraFrase('Zé quer editar o arquivo src/v1.2 final.tsx. Confira antes de deixar, por favor, porque ele é grande.')[0], 'Zé quer editar o arquivo src/v1.2 final.tsx.', 'ponto no nome do arquivo não corta');

/* ---------- Cada pergunta de verdade ---------- */
const ze = { ...contratar('mestre', 'nz', 1), nome: 'Zé', perm: { ...contratar('mestre', 'nz', 1).perm, apagar: 'perguntar', codigo: 'perguntar', web: true, escrever: true } };
const farol = { ...contratar('garimpeiro', 'nz', 1), nome: 'Zé', perm: { ...contratar('garimpeiro', 'nz', 1).perm, web: true } };
const criador = normNovelo({ id: 'nz', nome: 'Zé', oficio: 'proprio', poderes: ['criar_espaco', 'editar_espaco'], espacos: ['*'], perm: { escrever: true } });
const pede = (ferramenta, args, est = {}, detalhe) => {
  const d = decidir({ ...ze, ...(est.n ?? {}) }, { passos: 0, tokens: 0, leuDeFora: false, ...est }, ferramenta, args, 'eq');
  if (d.acao !== 'perguntar') throw new Error(`${ferramenta} não pergunta: ${JSON.stringify(d)}`);
  const t = { id: 'x', novelo: 'nz', pedido: 'Montar o lançamento da loja', status: 'esperando', pergunta: { texto: d.motivo, ferramenta, detalhe, em: 1 } };
  return faixaDaPergunta({ t, raiz: t, em: 1 });
};
igual(pede('excluir_elementos', { espaco_id: 'eq', ids: ['v2'] }, {}, 'Já estava aqui v2'), { titulo: 'Zé quer apagar 1 elemento.', sub: 'Já estava aqui v2', resto: 'Apagar sempre pede a sua confirmação.', cortou: false }, 'apagar diz o que some');
{ const f = pede('excluir_elementos', { espaco_id: 'eq', ids: ['1', '2'] }, {}, 'Kit praia\nKit festa.\nFim'); igual([f.sub, f.cortou], ['Kit praia, Kit festa. Fim', false], 'uma linha só, sem emendar palavras, e sem dizer que faltou algo'); }
const muitos = pede('excluir_elementos', { espaco_id: 'eq', ids: ['1', '2'] }, {}, Array.from({ length: 30 }, (_, i) => `Nota número ${i + 1}`).join(', '));
ok(muitos.sub.length <= 82 && /…$/.test(muitos.sub) && muitos.cortou, 'muitos nomes: mostra os primeiros e avisa que há mais: ' + JSON.stringify(muitos));
igual(pede('editar_codigo', { arquivo: 'src/App.tsx' }, {}, 'src/App.tsx'), { titulo: 'Zé quer editar o arquivo src/App.tsx.', sub: 'Montar o lançamento da loja', resto: undefined, cortou: false }, 'sem mais o que dizer, lembra de que pedido é');
igual(pede('criar_espaco', { nome: 'Loja' }, { n: criador }, 'Loja').sub, 'O espaço criado não entra no desfazer.', 'o que não tem volta fica à vista');
igual(pede('editar_espaco', { espaco_id: 'eq', nome: 'X' }, { n: criador }).sub, 'Isso não tem desfazer.', 'idem para os dados do espaço');
{
  const f = pede('criar_elementos', { espaco_id: 'eq', elementos: [] }, { leuDeFora: true }, 'Nota: comprar tudo');
  ok(/leu conteúdo de fora/.test(f.titulo) && /quer mudar o quadro/.test(f.titulo), 'depois de ler de fora: diz o que quer e por que pergunta: ' + JSON.stringify(f));
  const g = pede('capturar_pagina', { url: 'https://exemplo.com/pagina.html' }, { n: farol, leuDeFora: true });
  ok(/quer abrir https:\/\/exemplo\.com\/pagina\.html\.$/.test(g.titulo) && g.sub === 'Confirme se foi você quem pediu.', 'endereço que veio de fora: ' + JSON.stringify(g));
  const h = pede('capturar_pagina', { url: 'https://exemplo.com/' + 'a'.repeat(400) }, { n: farol, leuDeFora: true });
  ok(h.titulo.length <= 170 && h.cortou, 'endereço enorme não estica o aviso, e ele avisa que há mais: ' + h.titulo.length);
}

/* ---------- O que a mudança faz, em palavras ---------- */
{
  const nomes = { a: 'Kit praia', b: 'Kit festa', f2: 'Proposta' }, diz = (f, a) => oQueMuda(f, { espaco_id: 'eq', ...a }, (id) => nomes[id] ?? '');
  igual(diz('criar_elementos', { elementos: [{ tipo: 'nota', texto: 'Comprar\n tudo' }, { tipo: 'card_pipe', titulo: 'Loja Sol' }, { tipo: 'forma' }] }), 'Criar nota: Comprar tudo\nCriar card pipe: Loja Sol\nCriar forma', 'criar: tipo e texto');
  igual(diz('editar_elementos', { mudancas: [{ id: 'a', titulo: 'Kit verão' }, { id: 'b', fase_pipe: 'f2' }, { id: 'sumiu', cor: 'azul' }] }), 'Mudar “Kit praia”: passa a ser “Kit verão”\nMudar “Kit festa”: vai para “Proposta”\nMudar “elemento”', 'mudar: o quê e para o quê');
  igual(diz('ligar_elementos', { ligacoes: [{ de: 'a', para: 'b' }] }), 'Ligar “Kit praia” a “Kit festa”', 'ligar');
  igual(diz('criar_elementos', { elementos: Array.from({ length: 15 }, (_, i) => ({ tipo: 'nota', texto: 'N' + i })) }).split('\n').slice(-2), ['Criar nota: N11', 'E mais 3'], 'muitos: diz quantos faltam');
  ok(diz('desenhar_mapa', { mapa: {} }) === undefined && diz('criar_elementos', {}) === undefined && diz('editar_elementos', { mudancas: 'x' }) === undefined, 'o que não sabe dizer, não inventa');
}

/* ---------- O plano e as pausas da turma ---------- */
const m0 = criarMutirao({ objetivo: 'Lançamento de verão', lider: 'nz', participantes: ['nz'] });
const plano = { ...m0, fase: 'aprovar', tarefas: ['a', 'b', 'c'].map((id) => ({ id, titulo: id, pedido: 'p', novelo: 'nz', depende: [], conferir: [], estado: 'esperando', tentativas: 0, trabalhos: [] })) };
const daRaiz = (m) => { const t = { id: 'r', novelo: 'nz', pedido: 'Lançamento de verão', status: 'esperando', mutirao: m, pergunta: { ...perguntaDo(m, [ze]), em: 1 } }; return faixaDaPergunta({ t, raiz: t, em: 1 }); };
igual([daRaiz(plano).titulo, daRaiz(plano).sub], ['O plano ficou com 3 tarefas. Posso começar?', 'Pode gastar até 1,5 milhão de tokens.'], 'plano: o que é e quanto pode gastar');
ok(/leu conteúdo de fora/.test(daRaiz({ ...plano, leuDeFora: true }).sub), 'plano de quem leu de fora: o cuidado fica à vista: ' + JSON.stringify(daRaiz({ ...plano, leuDeFora: true })));
for (const motivo of ['voce', 'limite', 'conta', 'orcamento', 'fechou']) {
  const f = daRaiz({ ...plano, fase: 'rodando', usados: 1_500_000, pausa: { motivo, desde: 1, volta: motivo === 'limite' ? 1_800_000_000_000 : undefined } });
  ok(f.titulo.length <= 100 && (!f.sub || f.sub.length <= 82), `pausa "${motivo}" cabe na faixa: ${JSON.stringify(f)}`);
}

/* ---------- A entrega ---------- */
const no = (id) => ({ id, type: 'note', position: { x: 0, y: 0 }, data: { text: id } }), quadro = (l) => ({ nodes: l.map(no), edges: [] });
const feito = { id: 'e', novelo: 'nz', pedido: 'Montar o lançamento', status: 'revisao', passos: [], reg: registrar({}, { eq: quadro([]) }, { eq: quadro(['a', 'b']) }) };
igual(faixaDaEntrega(feito, [feito], [ze]), { titulo: 'Zé terminou.', sub: 'Criou 2 no quadro.', resto: undefined, cortou: false, tom: 'bem' }, 'terminou bem: conta o que fez');
{
  const f = faixaDaEntrega({ ...feito, acabou: 'falhou', resposta: 'A chave da IA não respondeu.' }, [feito], [ze]);
  igual([f.titulo, f.sub, f.resto, f.tom], ['Zé não conseguiu terminar.', 'A chave da IA não respondeu.', 'Criou 2 no quadro.', 'mal'], 'falhou: o motivo vem antes do que ele fez');
  igual(faixaDaEntrega({ ...feito, reg: {} }, [{ ...feito, reg: {} }], [ze]).sub, 'Montar o lançamento', 'não mudou nada: lembra de que pedido é');
}
console.log(falhas ? `${falhas} falha(s) de ${n}` : `ok: ${n} verificações da faixa`);
process.exit(falhas ? 1 : 0);
