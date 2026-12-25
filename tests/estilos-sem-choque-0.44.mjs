/** Duas peças diferentes não podem dividir o mesmo nome de classe com regra solta (0.44.1).
 *  As folhas de estilo do trama valem para o app inteiro: `.ag-item { … }` escrito para as Sessões mudava também o Relatório de QA.
 *  Regra solta é `.nome { … }`, sem mais nada no seletor. Para dividir um nome, prenda a regra ao lugar dela:
 *  `.dv-qa .nome`, `div.nome`, `button.nome`…
 *  O mesmo vale para palavra de estado ("escolhido", "aberto"): se uma peça já se chama `sel` com regra solta, o card que ganha `sel` ao ser
 *  escolhido ganha junto o leiaute da peça. Era assim que escolher um card empurrava tudo dentro dele.
 *   node tests/estilos-sem-choque-0.44.mjs */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
const raiz = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const todos = (p) => readdirSync(p).flatMap((n) => { const f = join(p, n); return statSync(f).isDirectory() ? todos(f) : [f]; });
const arquivos = todos(raiz);

/** Peça de base que uma folha posterior ajusta de propósito (é a mesma peça nos dois lugares). */
const DE_PROPOSITO = {
  av: 'avatar: base e estado', btn: 'botão: base e movimento', card: 'cartão: base e movimento', field: 'campo: base e movimento', tag: 'etiqueta: base e movimento',
  'cena-tools': 'ferramentas da cena: base e barra nova', guia: 'página do guia: base e largura',
  'guia-hero': 'alto do guia', 'guia-ic': 'ícone do guia', 'guia-titulo': 'título do guia: tamanho e letra da marca', h3: 'título: tamanho e letra da marca', note: 'nota: base e estilos de card', seg: 'botões em linha: base e tela ao vivo',
  pop: 'janelinha: base e entrada', 'tr-linha': 'linha de passo: treino e Tear, em telas separadas', xcard: 'card de projeto: base e estilos',
};

/** Seletores de uma folha, com a linha e o corpo de cada um. A vírgula dentro de :is(…) não separa. */
function seletores(css) {
  const t = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')), r = []; let ini = 0, fundo = 0, grupo = [];
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '(' || c === '[') fundo++; else if (c === ')' || c === ']') fundo--;
    else if (!fundo && (c === ',' || c === '{')) {
      const s = t.slice(ini, i); grupo.push({ s: s.trim(), linha: t.slice(0, i - s.length + s.search(/\S|$/)).split('\n').length }); ini = i + 1;
      if (c === '{') { const corpo = /^[^{}]*/.exec(t.slice(i + 1))[0]; r.push(...grupo.map((g) => ({ ...g, corpo }))); grupo = []; }
    } else if (!fundo && (c === '}' || c === ';')) { ini = i + 1; grupo = []; }
  }
  return r.filter((x) => x.s && !x.s.startsWith('@'));
}
/** Regras soltas que mexem no leiaute (só cor, sombra, movimento ou variável não empurra ninguém). */
const LEIAUTE = /(^|[;{])\s*(display|padding|margin|width|height|min-|max-|gap|align|justify|flex|grid|position|inset|top|left|right|bottom|font|white-space|border)[\w-]*\s*:/, comLeiaute = new Map();
const soltas = new Map();
for (const f of arquivos.filter((x) => x.endsWith('.css'))) for (const { s, linha, corpo } of seletores(readFileSync(f, 'utf8'))) { const m = /^\.([A-Za-z][\w-]*)$/.exec(s); if (m && LEIAUTE.test(corpo)) comLeiaute.set(m[1], `${basename(f)}:${linha}`); if (m) (soltas.get(m[1]) ?? soltas.set(m[1], []).get(m[1])).push([basename(f), linha]); }
const uso = new Map();
for (const f of arquivos.filter((x) => x.endsWith('.tsx'))) for (const m of readFileSync(f, 'utf8').matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`|\{([^}]*)\})/g)) for (const [c] of `${m[1] ?? ''} ${m[2] ?? ''} ${m[3] ?? ''}`.matchAll(/[A-Za-z][\w-]*/g)) (uso.get(c) ?? uso.set(c, new Set()).get(c)).add(basename(f));

const erros = [], vistos = new Set(); let n = 0;
for (const [c, onde] of soltas) {
  n++; if (new Set(onde.map(([f]) => f)).size < 2 || (uso.get(c)?.size ?? 0) < 2) continue; // uma folha só, ou uma peça só: ninguém se atrapalha
  if (DE_PROPOSITO[c]) { vistos.add(c); continue; }
  erros.push(`.${c} tem regra solta em ${onde.map(([f, l]) => `${f}:${l}`).join(' e ')} e é usada em ${[...uso.get(c)].join(', ')}: prenda cada regra ao lugar dela`);
}
/** Estado posto por condição (`${escolhido ? ' sel' : ''}`) numa peça que tem outro nome, quando esse nome já é de uma peça com regra solta. */
const ESTADO_DE_PROPOSITO = {
  mini: 'bolinha de cor menor: .tp-cor vem depois e manda', esq: 'canto esquerdo: o tamanho e o lugar são do .tt-canto', float: 'cena 3D sem fundo: .cena-el.float tira o fundo, a borda e a sombra',
  'esq-sobre': 'esqueleto por cima do conteúdo', 'fcv-novo': 'fala nova na conversa', 'dg-faixa-i': 'botão da faixa do Debug', 'pf-certeza': 'botão que confirma', 'trama-fade-out': 'saída da abertura', 'wg-dark': 'gráfico no escuro',
}, estados = new Map(); let condicoes = 0;
for (const f of arquivos.filter((x) => x.endsWith('.tsx'))) for (const [, c] of readFileSync(f, 'utf8').matchAll(/className=\{`((?:[^`\\]|\\.)*)`/g)) {
  const [peca] = c.replace(/\$\{[^}]*\}/g, ' ').trim().split(/\s+/); if (!peca) continue;
  for (const [, dentro] of c.matchAll(/\$\{([^}]*)\}/g)) for (const [, textos] of dentro.replace(/[!=]==\s*'[^']*'/g, '').matchAll(/'([^']*)'/g)) for (const x of textos.split(/\s+/).filter((y) => /^[A-Za-z][\w-]*$/.test(y))) { condicoes++; if (x !== peca && !x.startsWith(peca) && comLeiaute.has(x) && !ESTADO_DE_PROPOSITO[x]) (estados.get(x) ?? estados.set(x, new Set()).get(x)).add(`${peca} (${basename(f)})`); }
}
for (const [x, onde] of estados) erros.push(`.${x} é uma peça com regra solta que mexe no leiaute (${comLeiaute.get(x)}), e também um estado de ${[...onde].join(', ')}: troque o nome do estado ou prenda a regra da peça`);
if (condicoes < 400) erros.push(`li poucos estados (${condicoes}): o leitor de telas deste teste quebrou`);
for (const c of Object.keys(DE_PROPOSITO)) if (!vistos.has(c)) erros.push(`${c} não divide mais o nome: tire da lista deste teste`);
if (n < 1500) erros.push(`li poucas regras (${n}): o leitor de estilos deste teste quebrou`);
console.log(erros.length ? `estilos-sem-choque: ${erros.length} FALHA(S)\n- ${erros.join('\n- ')}` : `estilos-sem-choque: ${n} nomes de classe, nenhum choque`);
process.exit(erros.length ? 1 : 0);
