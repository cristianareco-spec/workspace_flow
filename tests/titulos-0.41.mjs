// Regra do dono (22/12/2026): "sempre que existe um título e um conteúdo abaixo, o título precisa ter alguma tag,
// destaque, cores, algo para uma melhor interpretação". Quem cumpre é src/components/Titulo.tsx (Titulo e Rotulo).
// - nas telas prontas, nenhum título cru; nas antigas, a conta de cada arquivo só pode cair; arquivo novo nasce com zero
// Uso: node tests/titulos-0.41.mjs            node tests/titulos-0.41.mjs --contar   (mostra a conta de hoje)
import fs from 'node:fs'; import path from 'node:path';
const raiz = path.resolve(import.meta.dirname, '..'), erros = [];
const arquivos = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? arquivos(path.join(d, x.name)) : x.name.endsWith('.tsx') ? [path.join(d, x.name)] : []));
const PRONTAS = [/^src\/components\/frota\//, /^src\/screens\/Frota\.tsx$/, /^src\/screens\/canvas\/FrotaCard\.tsx$/];
/** Títulos crus que já existiam quando a regra chegou. Ao passar uma tela para o Titulo, baixe o número dela. */
const ANTES = {
  'src/components/Avisos.tsx': 2,
  'src/components/CriarNovelo.tsx': 8,
  'src/components/Markdown.tsx': 2,
  'src/components/NoveloUI.tsx': 8,
  'src/components/agentes/Tempo.tsx': 1,
  'src/screens/Ajustes.tsx': 1,
  'src/screens/Conexoes.tsx': 1,
  'src/screens/Espacos.tsx': 1,
  'src/screens/LoginEmpresa.tsx': 1,
  'src/screens/Novelos.tsx': 13,
  'src/screens/RedeEmpresa.tsx': 1,
  'src/screens/canvas/Boletim.tsx': 3,
  'src/screens/canvas/CrmStudio.tsx': 8,
  'src/screens/canvas/FocusPanel.tsx': 2,
  'src/screens/canvas/LiveScreen.tsx': 5,
  'src/screens/canvas/ManualSistema.tsx': 1,
  'src/screens/canvas/NotionCard.tsx': 1,
  'src/screens/canvas/PipeCardModal.tsx': 6,
  'src/screens/canvas/PipeImportar.tsx': 7,
  'src/screens/canvas/PipeRegras.tsx': 2,
  'src/screens/canvas/views.tsx': 1,
};
/** Títulos com marca própria, maior que a do Titulo: quantos são e qual é a marca. */
const MARCA_PROPRIA = {
  'src/components/Jeitos.tsx': [2, 'o ícone grande da página, ao lado, e o nó numerado de cada passo, logo acima'],
  'src/screens/Ajuda.tsx': [1, 'o ícone grande do tópico, ao lado'],
  'src/components/LigarFerramenta.tsx': [1, 'os dois logos ligados pelo fio, logo acima'],
  'src/components/plano/Cobranca.tsx': [1, 'o emblema do plano, ao lado'],
  'src/components/plano/Planos.tsx': [3, 'o emblema de cada plano, no mesmo cabeçalho'],
  'src/screens/canvas/MenuCriar.tsx': [1, 'o ícone colorido do grupo (.mcr-m)'],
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
