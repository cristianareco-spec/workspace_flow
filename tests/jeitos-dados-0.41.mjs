// Jeitos de trabalhar (0.41): as estratégias de uso das duas frentes da primeira pergunta (src/data/jeitos.ts).
// - só promete o que existe: cada foto é um card do menu ou um logo de verdade, cada botão leva a uma tela que existe
// - o fio só puxa com fato: agente pronto, projeto trazido, tarefa criada. Nada é marcado por suposição
// - o modelo de pedido não apaga o que a pessoa escreveu
// Uso: node --experimental-strip-types tests/jeitos-dados-0.41.mjs
import fs from 'node:fs'; import path from 'node:path';
import { GUIA } from '../src/docs/guia.ts';
import { JEITOS, FRENTES, BOTAO, SEM_FATOS, andamento, buscarJeitos, buscarTopicos, jeito, jeitosDe, MODELO_PEDIDO, comModelo, paraIA } from '../src/data/jeitos.ts';
const raiz = path.resolve(import.meta.dirname, '..'), le = (f) => fs.readFileSync(path.join(raiz, f), 'utf8');
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);

/* o conteúdo cabe na tela e não promete o que não há */
const criar = le('src/data/criar.ts'), guia = le('src/docs/guia.ts'), ferr = le('src/data/ferramentas.ts'), agentes = le('src/components/AgenteIcone.tsx');
ok(new Set(JEITOS.map((j) => j.id)).size === JEITOS.length, 'ids repetidos');
for (const f of FRENTES) ok(jeitosDe(f.id).length >= 4, `poucos jeitos em ${f.id}`);
for (const j of JEITOS) {
  ok(/^[a-z][a-z-]+$/.test(j.id), `id de ${j.id}`);
  ok(j.nome.length <= 40, `${j.id}: nome com ${j.nome.length} letras`); ok(j.quando.length <= 76 && /\.$/.test(j.quando), `${j.id}: quando com ${j.quando.length} letras`);
  ok(j.passos.length >= 3 && j.passos.length <= 5, `${j.id}: ${j.passos.length} passos`);
  ok(j.faca.length >= 1 && j.faca.length <= 3 && j.evite.length >= 1 && j.evite.length <= 3, `${j.id}: faça e evite, de 1 a 3`);
  for (const x of [...j.faca, ...j.evite]) ok(x.length <= 100, `${j.id}: dica longa (${x.length}) ${x}`);
  ok(j.passos.some((p) => p.ir), `${j.id}: nenhum passo abre uma tela`);
  for (const p of j.passos) {
    ok(p.titulo.length <= 34, `${j.id}: título do passo com ${p.titulo.length} letras (${p.titulo})`); ok(p.texto.length <= 118, `${j.id}/${p.titulo}: ${p.texto.length} letras`);
    if (p.ir) ok(!!BOTAO[p.ir], `${j.id}: destino ${p.ir} sem botão`);
    const { foto } = p;
    if ('card' in foto) ok(new RegExp(`^  '?${foto.card}'?: `, 'm').test(criar), `${j.id}: o card ${foto.card} não existe no menu`);
    if ('ferramentas' in foto) for (const x of foto.ferramentas) ok(new RegExp(`id: '${x}'`).test(ferr), `${j.id}: a ferramenta ${x} não existe`);
    if ('agentes' in foto) for (const x of foto.agentes) ok(new RegExp(`\\b${x}\\b`).test(agentes), `${j.id}: o agente ${x} não existe`);
  }
  for (const t of j.guia) ok(guia.includes(`id: '${t}'`), `${j.id}: o guia não tem ${t}`);
  if (j.fonte) ok(/^https:\/\/[^ ]+$/.test(j.fonte.url) && j.fonte.nome.length > 4, `${j.id}: fonte`);
}

/* o fio só puxa com fato */
const p1 = jeito('primeira-tarefa');
igual(andamento(p1, SEM_FATOS), { feitos: [false, false, false, false], proximo: 0 }, 'sem nada, começa no primeiro');
igual(andamento(p1, { ...SEM_FATOS, agentes: 1 }), { feitos: [true, false, false, false], proximo: 1 }, 'agente pronto');
igual(andamento(p1, { ...SEM_FATOS, agentes: 1, tarefas: 2 }), { feitos: [true, false, true, false], proximo: 1 }, 'fora de ordem, o próximo é o que falta');
igual(andamento(p1, { ...SEM_FATOS, agentes: 2, projetos: 1, tarefas: 3, juntas: 1 }), { feitos: [true, true, true, true], proximo: -1 }, 'tudo feito');
igual(andamento(jeito('pedido-claro'), { ...SEM_FATOS, agentes: 5, tarefas: 9 }).proximo, -1, 'jeito sem fato para medir não aponta próximo');
igual(andamento(jeito('limite'), { ...SEM_FATOS, agentes: 1 }).feitos[0], false, 'um agente só não basta para trocar no meio'); igual(andamento(jeito('limite'), { ...SEM_FATOS, agentes: 2 }).feitos[0], true, 'dois agentes prontos');
igual(andamento(jeito('atrasos'), { ...SEM_FATOS, plantonista: true }).feitos.filter(Boolean).length, 1, 'o Plantonista criado conta');

/* busca, com as palavras de quem usa */
for (const [q, id] of [['acabou o limite do claude', 'limite'], ['WHATSAPP', 'conversa-tarefa'], ['briga entre agentes', 'agentes-juntos'], ['nao sei programar', 'conferir'], ['reuniao', 'reuniao'], ['pedido', 'pedido-claro'], ['crm', 'clientes'], ['parado atrasado', 'atrasos']])
  ok(buscarJeitos(q)[0]?.id === id, `busca "${q}" deu ${buscarJeitos(q).map((x) => x.id)}`);
ok(buscarJeitos('xyzxyz').length === 0 && buscarJeitos('').length === 0, 'busca sem resultado'); ok(buscarJeitos('o a de para').length === 0, 'palavra de ligação não acha nada'); ok(buscarJeitos('agente').length <= 3, 'no máximo três');

/* o modelo de pedido */
ok(MODELO_PEDIDO.split('\n').filter(Boolean).length === 4, 'quatro linhas'); igual(comModelo(''), MODELO_PEDIDO, 'campo vazio recebe o modelo');
ok(comModelo('Arrume a busca').startsWith('Arrume a busca') && comModelo('Arrume a busca').includes('Está certo quando'), 'o que a pessoa escreveu fica');
igual(comModelo(MODELO_PEDIDO), MODELO_PEDIDO, 'duas vezes não repete');

/* a IA procura no guia com as palavras da pessoa, e não inventa quando não há nada */
for (const [q, id] of [['como ligo o whatsapp', 'conversas'], ['quero ver o cronograma por colunas', 'cronograma-colunas'], ['ligar várias assinaturas de agentes', 'varias-assinaturas'], ['importar planilha para o pipe', 'pipe-importar']]) { const l = buscarTopicos(q, GUIA).map((t) => t.id); ok(l.length <= 3 && l.includes(id), `guia: "${q}" devia achar ${id}, veio ${l.join(', ') || 'nada'}`); }
for (const q of ['', 'xyzw', 'de para com']) igual(buscarTopicos(q, GUIA), [], `guia: "${q}" não acha nada`);

/* para a IA do trama: curto, com o caminho dos cliques */
const ia = paraIA(jeito('limite')); ok(ia.nome === jeito('limite').nome && ia.passos.length === jeito('limite').passos.length && /Ajuda/.test(ia.onde_ver) && JSON.stringify(ia).length < 1800, 'para a IA');
console.log(JSON.stringify({ n, erros }, null, 1)); process.exit(erros.length ? 1 : 0);
