// Regra do dono (22/12/2026): "sempre que existe um título e um conteúdo abaixo, o título precisa ter alguma tag,
// destaque, cores, algo para uma melhor interpretação". Quem cumpre é src/components/Titulo.tsx (Titulo e Rotulo).
// - nas telas prontas, nenhum título cru; nas antigas, a conta de cada arquivo só pode cair; arquivo novo nasce com zero
// Uso: node tests/titulos-0.41.mjs            node tests/titulos-0.41.mjs --contar   (mostra a conta de hoje)
import fs from 'node:fs'; import path from 'node:path';
const raiz = path.resolve(import.meta.dirname, '..'), erros = [];
const arquivos = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? arquivos(path.join(d, x.name)) : x.name.endsWith('.tsx') ? [path.join(d, x.name)] : []));
const PRONTAS = [/^src\/components\/frota\//, /^src\/screens\/Frota\.tsx$/, /^src\/screens\/canvas\/FrotaCard\.tsx$/];
/** Títulos crus que já existiam quando a regra chegou. Ao passar uma tela para o Titulo, baixe o número dela. */
const ANTES = {};
/** Títulos com marca própria, maior que a do Titulo: quantos são e qual é a marca. */
const MARCA_PROPRIA = {
  'src/components/Jeitos.tsx': [2, 'o ícone grande da página, ao lado, e o nó numerado de cada passo, logo acima'],
  'src/screens/Ajuda.tsx': [1, 'o ícone grande do tópico, ao lado'],
  'src/components/LigarFerramenta.tsx': [1, 'os dois logos ligados pelo fio, logo acima'],
  'src/components/LigarConexao.tsx': [2, 'os dois logos ligados pelo fio, logo acima, e o ícone da tomada dentro do próprio título'],
  'src/components/Markdown.tsx': [2, 'o traço da cor da marca ao lado (.md h3 e h4): o texto é da IA ou da pessoa, não dá para escolher ícone'],
  'src/components/tear/Ficha.tsx': [1, 'o novelo que faz a tarefa, ao lado'],
  'src/components/tear/Rituais.tsx': [1, 'o Plantonista dormindo, logo acima'],
  'src/screens/canvas/MutiraoNode.tsx': [1, 'o ícone do mutirão na linha do pedido, logo acima: a frase é o estado do trabalho'],
  'src/components/agentes/Tempo.tsx': [1, 'o quadradinho com a cor da fatia, a mesma do gráfico logo acima'],
  'src/components/plano/Cobranca.tsx': [1, 'o emblema do plano, ao lado'],
  'src/components/plano/Planos.tsx': [3, 'o emblema de cada plano, no mesmo cabeçalho'],
  'src/screens/canvas/Boletim.tsx': [1, 'a etiqueta colorida antes do nome da tela: tela nova, mudou ou saiu'],
  'src/screens/canvas/CasaStudio.tsx': [1, 'o ponto coral da marca, que fecha a frase grande da primeira tela'],
  'src/screens/canvas/FocusPanel.tsx': [2, 'o número da seção em coral, dentro do papel do documento de exemplo'],
  'src/screens/canvas/MenuCriar.tsx': [1, 'o ícone colorido do grupo (.mcr-m)'],
  'src/screens/canvas/Modelos.tsx': [1, 'o ícone colorido da categoria (.mcr-m), o mesmo desenho do "Criar aqui"'],
};
const conta = {};
for (const f of arquivos(path.join(raiz, 'src'))) {
  const rel = path.relative(raiz, f).split(path.sep).join('/'); if (rel === 'src/components/Titulo.tsx') continue;
  const linhas = fs.readFileSync(f, 'utf8').split('\n'), crus = linhas.flatMap((l, i) => [...l.matchAll(/<(h[2-4]|dt|legend)\b/g)].map((m) => `${i + 1}:${m[1]}`));
  if (!crus.length) continue; conta[rel] = crus.length;
  if (PRONTAS.some((r) => r.test(rel))) erros.push(`${rel} tem título sem marca (${crus.join(', ')}). Use Titulo ou Rotulo.`);
  else if (crus.length > (ANTES[rel] ?? MARCA_PROPRIA[rel]?.[0] ?? 0)) erros.push(`${rel}: ${crus.length} títulos crus, eram ${ANTES[rel] ?? MARCA_PROPRIA[rel]?.[0] ?? 0}. Título novo usa Titulo ou Rotulo.`);
}
for (const [f, n] of Object.entries(ANTES)) if ((conta[f] ?? 0) < n) erros.push(`${f}: caiu de ${n} para ${conta[f] ?? 0}. Baixe o número em ANTES para não voltar.`);
if (process.argv.includes('--contar')) console.log(Object.entries(conta).filter(([f]) => !PRONTAS.some((r) => r.test(f))).map(([f, n]) => `  '${f}': ${n},`).join('\n'));
console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
