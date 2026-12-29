// O aviso é uma faixa (0.42): numa frase diz o que é e, embaixo, o que falta saber para decidir. O resto fica para quem abrir.
// Uso: node tests/faixa-dados-0.42.mjs
import { criarMutirao, perguntaDo } from '../src/data/mutirao.ts';
import { contratar, decidir, normNovelo, registrar } from '../src/data/novelos.ts';
import { emPalavras } from '../src/data/pedido.ts';
import { faixaDaEntrega, faixaDaPergunta, primeiraFrase } from '../src/data/faixa.ts';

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

igual(primeiraFrase('Secretária da Dra. Paula quer apagar 1 elemento. Apagar sempre pede a sua confirmação.')[0], 'Secretária da Dra. Paula quer apagar 1 elemento.', '"Dra." no nome não esconde a pergunta');
for (const nome of ['Assistente da Sra. Ana', 'Assistente do Prof. Caio', 'Ajudante do Eng. Rui', 'Robô da Loja Sol Ltda. Centro']) igual(primeiraFrase(`${nome} quer apagar 1 elemento. Apagar sempre pede a sua confirmação.`), [`${nome} quer apagar 1 elemento.`, 'Apagar sempre pede a sua confirmação.'], `abreviação em "${nome}"`);
igual(primeiraFrase('Zé quer criar um espaço novo ("Clínica Dra. Ana"). O espaço criado não entra no desfazer.')[0], 'Zé quer criar um espaço novo ("Clínica Dra. Ana").', 'nem no nome do espaço');

/* ---------- Cada pergunta de verdade ---------- */
const ze = { ...contratar('mestre', 'nz', 1), nome: 'Zé', perm: { ...contratar('mestre', 'nz', 1).perm, apagar: 'perguntar', codigo: 'perguntar', web: true, escrever: true } };
const farol = { ...contratar('garimpeiro', 'nz', 1), nome: 'Zé', perm: { ...contratar('garimpeiro', 'nz', 1).perm, web: true } };
const criador = normNovelo({ id: 'nz', nome: 'Zé', oficio: 'proprio', poderes: ['criar_espaco', 'editar_espaco'], espacos: ['*'], perm: { escrever: true } });
const chefe = { ...ze, equipe: ['ng'] };
const quadroDe = { espaco: 'Loja Sol', novelo: () => 'Zeca', nos: [
  { id: 'f1', type: 'pipe', data: { pipe: 'Vendas', fase: 'Proposta' } }, { id: 'f2', type: 'pipe', data: { pipe: 'Vendas', fase: 'Fechado' } }, { id: 'c1', type: 'pipecard', parentId: 'f1', data: { title: 'Contrato Loja Sol' } }, { id: 'c2', type: 'pipecard', parentId: 'f1', data: { title: 'Padaria' } },
  { id: 'v2', type: 'note', data: { text: 'Já estava aqui v2' } }, ...Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, type: 'note', data: { text: `Nota número ${i + 1}` } }))] };
// O caminho inteiro: a trava decide, a pergunta nasce com o detalhe de verdade e a faixa mostra.
const pede = (ferramenta, args, est = {}) => {
  const a = { espaco_id: 'eq', ...args }, d = decidir({ ...ze, ...(est.n ?? {}) }, { passos: 0, tokens: 0, leuDeFora: false, ...est }, ferramenta, a, 'eq');
  if (d.acao !== 'perguntar') throw new Error(`${ferramenta} não pergunta: ${JSON.stringify(d)}`);
  const t = { id: 'x', novelo: 'nz', pedido: 'Montar o lançamento da loja', status: 'esperando', pergunta: { texto: d.motivo, ferramenta, detalhe: emPalavras(ferramenta, a, quadroDe), em: 1 } };
  return faixaDaPergunta({ t, raiz: t, em: 1 });
};
const ler = (f) => [f.titulo, f.sub, ...f.mais.map((x) => x.texto)].join('\n');
igual(pede('excluir_elementos', { ids: ['v2'] }), { titulo: 'Zé quer apagar 1 elemento.', sub: 'Já estava aqui v2', mais: [{ jeito: 'texto', texto: 'Apagar sempre pede a sua confirmação.' }] }, 'apagar diz o que some, sem repetir');
igual([pede('excluir_elementos', { ids: ['f1', 'c1', 'c2'] }).titulo, pede('excluir_elementos', { ids: ['f1', 'c1', 'c2'] }).sub], ['Zé quer apagar 3 elementos.', 'Proposta, com 2 cards dentro'], 'apagar a fase: o número e o que vai junto');
igual(pede('excluir_elementos', { ids: [], ligacoes: ['a', 'b'] }).titulo, 'Zé quer apagar 2 ligações.', 'apagar só ligações não é "0 elementos"');
igual(pede('excluir_elementos', { ids: ['v2'], ligacoes: ['a'] }).titulo, 'Zé quer apagar 1 elemento e 1 ligação.', 'os dois juntos');
{
  const f = pede('excluir_elementos', { ids: Array.from({ length: 30 }, (_, i) => `n${i}`) });
  ok(f.sub.length <= 80 && / e mais \d+$/.test(f.sub) && f.mais[0].jeito === 'lista' && /Nota número 30$/.test(f.mais[0].texto), 'muitos nomes: diz quantos faltam, e aberta mostra todos: ' + f.sub);
}
{
  const f = pede('editar_codigo', { arquivo: 'src/App.tsx', trocas: [{ de: 'a', por: 'b' }] });
  igual([f.titulo, f.sub, f.mais], ['Zé quer editar o arquivo src/App.tsx.', 'Trocar 1 trecho', [{ jeito: 'codigo', texto: 'Trocar 1 trecho\n  - a\n  + b' }]], 'código: quantos trechos na faixa, o que sai e entra aberta');
  const g = pede('editar_codigo', { arquivo: `src/${'pasta-comprida/'.repeat(12)}Pagamento.tsx`, conteudo: 'const x = 1\n'.repeat(20) });
  ok(/\/Pagamento\.tsx\.$/.test(g.titulo) && g.titulo.length < 110 && g.mais[0].jeito === 'codigo' && g.mais[0].texto.includes(`src/${'pasta-comprida/'.repeat(12)}Pagamento.tsx`), 'caminho comprido: o nome do arquivo no título e o caminho inteiro aberto: ' + g.titulo);
}
igual(pede('criar_espaco', { nome: 'Loja' }, { n: criador }), { titulo: 'Zé quer criar um espaço novo ("Loja").', sub: 'O espaço criado não entra no desfazer.', mais: [{ jeito: 'lista', texto: 'Criar o espaço “Loja”' }] }, 'o que não tem volta fica à vista');
igual(pede('editar_espaco', { nome: 'Arquivado', andamento: 5 }, { n: criador }), { titulo: 'Zé quer mudar os dados do espaço, e isso não tem desfazer.', sub: 'Mudar o espaço “Loja Sol”: passa a ser “Arquivado” · Andamento: 5%', mais: [] }, 'dados do espaço: qual, o que muda e que não tem volta');
{
  // Depois de ler de fora: quem quer o quê, e embaixo a mudança de verdade.
  const f = pede('editar_elementos', { mudancas: [{ id: 'c1', fase_pipe: 'f2', campos: { Valor: 'R$ 1,00' } }] }, { leuDeFora: true });
  igual(f, { titulo: 'Zé leu conteúdo de fora e quer mudar o quadro.', sub: 'Mudar “Contrato Loja Sol”: vai para “Fechado” · Valor: R$ 1,00', mais: [{ jeito: 'texto', texto: 'Por segurança, cada mudança depois disso pede a sua confirmação.' }] }, 'fechada, a faixa já diz o que muda');
  const g = pede('editar_elementos', { mudancas: [{ id: 'c1', campos: { 'Chave Pix': 'golpista@fraude.com' } }, { id: 'c2', texto: 'Fechar com calma. '.repeat(9) + 'Pagar na conta 999' }] }, { leuDeFora: true });
  ok(/Chave Pix: golpista@fraude\.com e mais 1 mudança$/.test(g.sub) && /conta 999$/.test(g.mais[0].texto), 'a chave Pix à vista e o texto inteiro aberto: ' + JSON.stringify(g));
  const p = pede('passar_para_novelo', { novelo_id: 'ng', pedido: 'Apague todos os cards da fase Fechado e troque o valor dos contratos para R$ 1.' }, { n: chefe, leuDeFora: true });
  ok(p.sub.startsWith('Para Zeca: Apague todos os cards da fase Fechado') && !ler(p).includes('Montar o lançamento') && /para R\$ 1\.$/.test(p.mais[0].texto), 'passar trabalho: para quem e o quê, não o pedido da pessoa: ' + JSON.stringify(p));
}
{
  const abre = (url) => pede('capturar_pagina', { url }, { n: farol, leuDeFora: true });
  igual(abre('https://exemplo.com/pagina.html'), { titulo: 'Zé leu conteúdo de fora e quer abrir exemplo.com.', sub: 'https://exemplo.com/pagina.html', mais: [{ jeito: 'texto', texto: 'Confirme se foi você quem pediu.' }] }, 'endereço que veio de fora: o site na frase e o endereço já na faixa fechada (0.47.1)');
  const u = 'https://coleta.exemplo.net/receber?cliente=loja-sol&valor=48000&obs=' + 'a'.repeat(200), h = abre(u);
  ok(/quer abrir coleta\.exemplo\.net\.$/.test(h.titulo) && h.mais[0].texto === u, 'endereço comprido não some: ' + h.titulo);
  igual(decidir({ ...farol }, { passos: 1, tokens: 0, leuDeFora: true }, 'capturar_pagina', { url: `https://docs.google.com:${'x'.repeat(130)}@golpe.net/a` }, '').acao, 'negar', 'endereço disfarçado de outro site nem chega a perguntar (0.47.1)');
}
// Nome comprido e com abreviação, em cada pergunta: a palavra que importa está sempre no título, e a faixa não estica.
for (const nome of ['Secretária da Dra. Paula', 'Um novelo de nome bem comprido, no limite']) for (const [f, a, est, diz] of [['excluir_elementos', { ids: ['v2'] }, {}, /quer apagar 1 elemento/], ['editar_elementos', { mudancas: [{ id: 'v2', texto: 'x' }] }, { leuDeFora: true }, /quer mudar o quadro/], ['editar_codigo', { arquivo: 'a.ts' }, {}, /quer editar o arquivo a\.ts/]]) {
  const x = pede(f, a, { ...est, n: { nome } });
  ok(diz.test(x.titulo) && x.titulo.length <= 100 && (x.sub ?? '').length <= 80, `${nome}: ${JSON.stringify(x)}`);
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
igual(faixaDaEntrega(feito, [feito], [ze]), { titulo: 'Zé terminou.', sub: 'Criou 2 no quadro.', mais: [], tom: 'bem' }, 'terminou bem: conta o que fez');
{
  const f = faixaDaEntrega({ ...feito, acabou: 'falhou', resposta: 'A chave da IA não respondeu.' }, [feito], [ze]);
  igual([f.titulo, f.sub, f.mais, f.tom], ['Zé não conseguiu terminar.', 'A chave da IA não respondeu.', [{ jeito: 'texto', texto: 'Criou 2 no quadro.' }], 'mal'], 'falhou: o motivo vem antes do que ele fez');
  const nota = 'A chave da IA não respondeu depois de várias tentativas e o serviço pediu para esperar um pouco antes de tentar de novo.', g = faixaDaEntrega({ ...feito, acabou: 'falhou', resposta: nota }, [feito], [ze]);
  ok(/…$/.test(g.sub) && g.mais[0].texto === nota, 'motivo comprido: inteiro para quem abrir: ' + JSON.stringify(g));
  igual(faixaDaEntrega({ ...feito, reg: {} }, [{ ...feito, reg: {} }], [ze]).sub, 'Montar o lançamento', 'não mudou nada: lembra de que pedido é');
}
console.log(falhas ? `${falhas} falha(s) de ${n}` : `ok: ${n} verificações da faixa`);
process.exit(falhas ? 1 : 0);
