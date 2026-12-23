/**
 * Por dentro na Frota (0.43): as contas que ligam o leitor do código às tarefas dos agentes. O endereço guarda onde a pessoa
 * está; cada agente aparece na peça em que mexe; e "pedir mudança aqui" nunca apaga o que a pessoa já escreveu.
 *   node --experimental-strip-types --no-warnings tests/por-dentro-frota-0.43.mjs
 */
import { caminhoNoProjeto, comPedido, daPeca, desdeDe, escreverOlhar, fimDoTexto, lerOlhar, pedidoAqui, pedidoDe, quemMexe } from '../src/data/frotaPorDentro.ts';
import { chaveDoFio, indice, marcaDoTraco, novidades } from '../src/data/porDentro.ts';

const erros = []; let n = 0;
const igual = (a, b, o) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${o}: ${JSON.stringify(a)} em vez de ${JSON.stringify(b)}`); };

/* ---------- o endereço ---------- */
const ida = (o) => lerOlhar(new URLSearchParams(escreverOlhar(o)));
for (const o of [{}, { ver: 'mapa' }, { ver: 'dados', lente: 'a1b2-c3' }, { ver: 'mapa', foco: 'api:POST /api/pix?x=1&y', cena: 'clicar:“Pagar”' }, { ver: 'mudou', desde: 'HEAD' }]) igual(ida(o), o, `vai e volta: ${JSON.stringify(o)}`);
igual(escreverOlhar({}), {}, 'nas pastas o endereço continua como era');
igual(lerOlhar(new URLSearchParams('ver=outra&foco=x&cena=y')), {}, 'vista que não existe: volta às pastas');
igual(lerOlhar(new URLSearchParams('ver=mapa&cena=y')), { ver: 'mapa' }, 'momento sem a tela dele não vale');
igual(lerOlhar(new URLSearchParams('ver=mudou&desde=--upload-pack')), { ver: 'mudou' }, 'ponto de comparação estranho não passa');
igual(lerOlhar(new URLSearchParams('ver=mudou&desde=a1b2c3d4e5f6')), { ver: 'mudou', desde: 'a1b2c3d4e5f6' }, 'commit passa');

/* ---------- o caminho do arquivo ---------- */
const topo = { root: '/p/loja', raiz: '/p/loja' }, dentro = { root: '/p/mono', raiz: '/p/mono/apps/web' }, win = { root: 'C:\\p\\mono', raiz: 'C:\\p\\mono\\apps\\web' };
igual(caminhoNoProjeto(topo, 'src/a.ts'), 'src/a.ts', 'projeto no topo do git: igual');
igual(caminhoNoProjeto(dentro, 'apps/web/src/a.ts'), 'src/a.ts', 'projeto numa pasta de dentro: sem o começo');
igual(caminhoNoProjeto(dentro, 'packages/ui/b.ts'), null, 'arquivo de fora do projeto não conta');
igual(caminhoNoProjeto(dentro, 'apps/web2/c.ts'), null, 'pasta de nome parecido não conta');
igual(caminhoNoProjeto(win, 'apps/web/src/a.ts'), 'src/a.ts', 'barras do Windows');

/* ---------- quem mexe em quê ---------- */
const prova = (arquivo, linha = 1, via) => ({ arquivo, linha, trecho: 'x', ...(via ? { via } : {}) });
const pecas = [
  { id: 'tela:/checkout', tipo: 'tela', nome: 'Checkout', arquivo: 'src/checkout/Checkout.tsx', linha: 3 },
  { id: 'tela:/clientes', tipo: 'tela', nome: 'Clientes', arquivo: 'src/clientes/Lista.tsx', linha: 5 },
  { id: 'api:POST /api/pix', tipo: 'api', nome: 'POST /api/pix', arquivo: 'server/pix.ts', linha: 9 },
  { id: 'api:GET /api/clientes', tipo: 'api', nome: 'GET /api/clientes', arquivo: 'server/clientes.ts', linha: 4 },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `tabela:t${i}`, tipo: 'tabela', nome: `t${i}`, arquivo: 'prisma/schema.prisma', linha: i })),
];
const fios = [
  { de: 'tela:/checkout', para: 'api:POST /api/pix', tipo: 'chama', provas: [prova('src/checkout/Pix.tsx', 20)], selo: 'certo' },
  { de: 'tela:/clientes', para: 'api:GET /api/clientes', tipo: 'chama', provas: [prova('src/api.ts', 7, [{ arquivo: 'src/clientes/usar.ts', linha: 2 }])], selo: 'certo' },
  { de: 'api:GET /api/clientes', para: 'tabela:t0', tipo: 'le', provas: [prova('server/clientes.ts', 6)], selo: 'certo' },
];
const ix = indice({ modo: 'sistema', pecas, fios, lacunas: [] });
const t = (id, arquivos, x = {}) => ({ id, agente: 'claude', titulo: `Tarefa ${id}`, root: '/p/loja', raiz: '/p/loja', arquivos: arquivos.map((a) => ({ arquivo: a, mais: 1, menos: 0 })), viva: true, atividade: 'trabalhando', fazendo: '', ...x });
const de = (...l) => Object.fromEntries([...quemMexe(ix, l)].map(([id, q]) => [id, q.map((x) => `${x.id}${x.vivo ? '*' : ''}`).join(' ')]));

igual(de(t('a', ['src/checkout/Checkout.tsx'])), { 'tela:/checkout': 'a' }, 'mexeu no arquivo da tela: aparece nela');
igual(de(t('a', ['src/checkout/Pix.tsx'])), { 'tela:/checkout': 'a' }, 'mexeu numa parte da tela: aparece na tela, e não na API que ela chama');
igual(de(t('a', ['src/clientes/usar.ts'])), { 'tela:/clientes': 'a' }, 'mexeu no caminho entre a tela e a API: aparece na tela');
igual(de(t('a', ['server/clientes.ts'])), { 'api:GET /api/clientes': 'a' }, 'mexeu na API: aparece nela, uma vez só');
igual(de(t('a', ['prisma/schema.prisma'])), {}, 'um arquivo que define tudo não marca tudo: não dá para saber qual');
igual(de(t('a', ['README.md'])), {}, 'arquivo que não é peça de nada');
igual(de(t('a', ['src/checkout/Checkout.tsx', 'server/pix.ts'], { fazendo: 'Editando server/pix.ts' })), { 'tela:/checkout': 'a', 'api:POST /api/pix': 'a*' }, 'onde ele está agora fica vivo');
igual(de(t('a', ['src/checkout/Checkout.tsx'], { fazendo: 'Editando src/checkout/Check…' })), { 'tela:/checkout': 'a*' }, 'nome cortado também serve');
igual(de(t('a', ['src/checkout/Checkout.tsx'], { fazendo: 'Editando src/checkout/Checkout.tsx', atividade: 'parado' })), { 'tela:/checkout': 'a' }, 'parou: continua na peça, sem o sinal de vivo');
igual(de(t('a', ['src/clientes/Lista.tsx']), t('b', ['src/clientes/Lista.tsx', 'server/pix.ts'])), { 'tela:/clientes': 'a b', 'api:POST /api/pix': 'b' }, 'dois agentes na mesma peça');
igual(de(t('a', ['src/clientes/Lista.tsx'], { juntada: { em: 1, commit: 'x' } })), {}, 'já entrou no projeto: não está mais mexendo');
igual(de(t('a', undefined ?? [], { arquivos: undefined })), {}, 'ainda não mudou nada');
igual(de(t('a', ['apps/web/server/pix.ts', 'server/clientes.ts'], { root: '/p/mono', raiz: '/p/mono/apps/web', fazendo: 'Editando apps/web/server/pix.ts' })), { 'api:POST /api/pix': 'a*' }, 'projeto numa pasta de dentro: só o que é dele');
igual(de(t('a', ['src/checkout/Checkout.tsx', 'src/checkout/Pix.tsx'], { fazendo: 'Editando src/checkout/Pix.tsx' })), { 'tela:/checkout': 'a*' }, 'dois arquivos da mesma tela: um agente só, e vivo');
igual(de(t('a', ['src/checkout/Checkout.tsx', 'src/checkout/Novo.tsx'], { fazendo: 'Editando src/checkout/Novo.tsx' })), { 'tela:/checkout': 'a*' }, 'arquivo novo, que o projeto ainda não conhece: vivo na peça da mesma pasta em que ele já mexeu');
igual(de(t('a', ['src/checkout/Checkout.tsx', 'server/clientes.ts', 'src/checkout/Novo.tsx'], { fazendo: 'Editando src/checkout/No…' })), { 'tela:/checkout': 'a*', 'api:GET /api/clientes': 'a' }, 'e só nela, mesmo com o nome cortado');
igual(de(t('a', ['src/checkout/Checkout.tsx', 'src/outra/Novo.tsx'], { fazendo: 'Editando src/outra/Novo.tsx' })), { 'tela:/checkout': 'a' }, 'arquivo novo em outra pasta: ninguém fica vivo');
igual(de(t('a', ['src/clientes/Lista.tsx', 'server/clientes.ts'], { fazendo: 'Editando server/pix.ts' })), { 'tela:/clientes': 'a', 'api:GET /api/clientes': 'a' }, 'arquivo conhecido, de outra peça: a vizinha de pasta não fica viva por engano');

/* ---------- o que mudou nesta peça ---------- */
{
  const agora = indice({ modo: 'sistema', pecas, fios, lacunas: [] }), m = { desde: 'origem', arquivos: 2, antigas: [], semDestino: [], fios: { entrou: [fios[0], fios[2]], saiu: [] }, pecas: { entrou: [], saiu: [], mudou: [{ id: 'api:GET /api/clientes', guarda: 'saiu' }] } }, l = novidades(agora, m);
  igual([l.length, daPeca(l, 'tela:/checkout').length, daPeca(l, 'api:POST /api/pix').length, daPeca(l, 'api:GET /api/clientes').length, daPeca(l, 'tela:/clientes').length], [3, 1, 1, 2, 0], 'cada peça com o que fala dela, dos dois lados da ligação');
  const sinal = new Map([[chaveDoFio(fios[0]), 'entrou'], [chaveDoFio(fios[1]), 'saiu']]), tr = (...f) => marcaDoTraco({ fios: f }, sinal);
  igual([tr(fios[0]), tr(fios[0], fios[2]), tr(fios[1]), tr(fios[1], fios[2]), tr(fios[2])].map((x) => x ?? '-'), ['entrou', 'entrou', 'saiu', '-', '-'], 'a linha do mapa entrou se alguma ligação entrou; saiu só se todas saíram');
}

/* ---------- desde quando comparar ---------- */
{
  const com = (n, base = null) => ({ git: { ramo: 'main', base, commits: Array.from({ length: n }, (_, i) => ({ sha: `c${i}` })) } });
  igual(['mapa', 'dados', undefined].map((ver) => desdeDe({ ver }, false, com(3)) ?? '-'), ['-', '-', '-'], 'nas outras vistas não há comparação: a leitura sai mais rápida');
  igual(desdeDe({ ver: 'mudou' }, false) ?? '-', '-', 'antes da primeira leitura não dá para saber com o que comparar');
  igual(desdeDe({ ver: 'mudou' }, false, com(3)), 'c1', 'no ramo principal: o commit anterior');
  igual(desdeDe({ ver: 'mudou' }, false, com(3, 'b0')), 'b0', 'num ramo de trabalho: onde ele saiu do principal');
  igual([desdeDe({ ver: 'mudou' }, false, com(1)), desdeDe({ ver: 'mudou' }, false, { git: null })], ['HEAD', 'HEAD'], 'um commit só, ou pasta sem git: o que ainda não foi gravado');
  igual(desdeDe({ ver: 'mudou', desde: 'c2' }, false, com(3)), 'c2', 'a pessoa escolheu: vale a escolha dela');
  igual(['mapa', 'dados', 'mudou'].map((ver) => desdeDe({ ver, desde: 'c2' }, true, com(3))), ['origem', 'origem', 'origem'], 'na cópia de um agente é sempre desde que ela saiu do projeto');
}

/* ---------- pedir mudança aqui ---------- */
igual(pedidoAqui(pecas[0]), 'Onde: tela Checkout (src/checkout/Checkout.tsx:3)', 'diz a tela e o lugar');
igual(pedidoAqui(pecas[2]), 'Onde: API POST /api/pix (server/pix.ts:9)', 'diz a API');
igual(pedidoAqui({ id: 'externo:resend', tipo: 'externo', nome: 'Resend' }), 'Onde: serviço de fora Resend', 'sem arquivo, só o nome');
const A = pedidoAqui(pecas[0]), B = pedidoAqui(pecas[1]);
igual(comPedido('', A), `\n${A}`, 'campo vazio: a primeira linha fica para a pessoa, e o lugar vai embaixo');
igual(comPedido(`\n${A}`, B), `\n${B}`, 'só apontou outra peça: troca');
igual(comPedido(`\n${A}`, A), `\n${A}`, 'a mesma peça de novo: nada muda');
igual(comPedido(`Ponha o frete\n${A}`, B), `Ponha o frete\n${A}\n${B}`, 'com o pedido escrito, a outra peça se soma');
igual(comPedido(`Ponha o frete\n${A}`, A), `Ponha o frete\n${A}`, 'já aponta esta peça: nada se repete');
igual(comPedido('Arrume o rodapé  \n\n', A), `Arrume o rodapé\n${A}`, 'junta logo abaixo do que ela escreveu');
igual(comPedido(`${A}\nPonha o frete`, B), `Ponha o frete\n${A}\n${B}`, 'escreveu embaixo do lugar: o pedido volta para cima');
igual([fimDoTexto(`\n${A}`), fimDoTexto(`Ponha o frete\n${A}`), fimDoTexto('Ponha o frete')], [0, 13, 13], 'o cursor fica no fim do que a pessoa escreveu, antes do lugar');
igual(pedidoDe(`Ponha o frete\n${A}`), `Ponha o frete\n${A}`, 'o pedido sai com a primeira linha da pessoa: é ela que dá nome à tarefa');
igual(pedidoDe(`${A}\n\nPonha o frete\ne o prazo\n`), `Ponha o frete\ne o prazo\n${A}`, 'mesmo que ela tenha escrito embaixo');
igual([pedidoDe(''), pedidoDe(`\n${A}`), pedidoDe('  \n ')], ['', '', ''], 'só o lugar, sem pedido nenhum: não há o que mandar');
igual(pedidoDe('  Troque a cor\n  do botão  '), 'Troque a cor\n  do botão', 'sem lugar nenhum: o texto como ela escreveu');

if (erros.length) { console.log(erros.join('\n')); console.log(`\npor-dentro-frota: ${erros.length} de ${n} falharam`); process.exit(1); }
console.log(`por-dentro-frota: ${n} verificações ok`);
