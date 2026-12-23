// O menu "Criar aqui": nomes, busca com palavras do dia a dia, o que combina com a origem, onde o menu abre e onde o card nasce.
// node --experimental-strip-types tests/criar-dados-0.41.mjs
import { readFileSync } from 'node:fs';
import { QUICK, GRUPOS, buscarCriar, combina, lugarDoMenu, lugarDoBotao, lugarLigado, vizinho } from '../src/data/criar.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const chaves = Object.keys(QUICK);

// nomes: curtos, únicos, com explicação para quem nunca usou
ok(chaves.length === 111, `são 111 opções, vieram ${chaves.length}`);
const nomes = new Map();
for (const k of chaves) {
  const q = QUICK[k];
  ok(q.label.length <= 24, `${k}: nome comprido (${q.label})`);
  ok(q.diz.length >= 12 && q.diz.length <= 64 && q.diz.endsWith('.') && !/[!…—]/.test(q.diz), `${k}: explicação fora do tom (${q.diz})`);
  ok(GRUPOS.some((g) => g.nome === q.group), `${k}: grupo desconhecido`); ok(q.w > 0 && q.h > 0, `${k}: sem tamanho`);
  ok(!nomes.has(q.label), `${q.label} aparece duas vezes: ${nomes.get(q.label)} e ${k}`); nomes.set(q.label, k);
}
ok(GRUPOS.map((g) => g.nome).join('|') === 'Fluxo|Novelos|Vendas|Cards|Dev|Apps|Conectar|Automação|Dia a dia|Widgets|Marketing|3D e orçamento|Horta e sítio', 'os grupos mudaram de nome ou de ordem');
for (const g of GRUPOS) ok(chaves.some((k) => QUICK[k].group === g.nome) && g.diz && g.icone && g.cor, `grupo ${g.nome} incompleto`);

// o guia manda a pessoa por este caminho: ele tem de existir
const guia = readFileSync(new URL('../src/docs/guia.ts', import.meta.url), 'utf8');
const caminhos = [...guia.matchAll(/Criar aqui → ([^→.'"\n]+) → ([^→.,'"\n]+)/g)];
ok(caminhos.length >= 6, `achei só ${caminhos.length} caminhos no guia`);
for (const [, g, i] of caminhos) ok(chaves.some((k) => QUICK[k].group === g.trim() && QUICK[k].label === i.trim()), `o guia cita "${g} → ${i}", que não existe no menu`);

// busca
const acha = (t) => buscarCriar(t); const primeiro = (t, k) => ok(acha(t)[0] === k, `"${t}" devia trazer ${k} primeiro, veio ${acha(t).slice(0, 4)}`);
// no meio da digitação a lista não pode sumir: a última palavra ainda está pela metade
for (const [t, k] of [['frota (ag', 'dev-frota'], ['frota a', 'dev-frota'], ['frota ag', 'dev-frota'], ['grafico de l', 'w-linha'], ['grafico de li', 'w-linha'], ['lista de t', 'checklist'], ['banco d', 'dev-banco']]) primeiro(t, k);
const tem = (t, ...ks) => { const l = acha(t); for (const k of ks) ok(l.includes(k), `"${t}" devia trazer ${k}, veio ${l.slice(0, 8)}`); };
ok(acha('').length === 111 && acha('   ').length === 111, 'busca vazia mostra tudo');
primeiro('zap', 'com-whatsapp'); tem('zap', 'au-whatsapp'); primeiro('nota', 'note'); primeiro('post it', 'note'); primeiro('checkl', 'checklist'); ok(acha('checkl').length === 1, 'checkl traz um só');
tem('grafico', 'w-barras', 'w-linha', 'w-rosca'); ok(acha('gráfico').join() === acha('GRAFICO').join(), 'acento e maiúscula não mudam a busca');
tem('cliente', 'crm-vivo', 'w-persona'); primeiro('pizza', 'w-rosca'); tem('excel', 'app-planilha', 'embed', 'au-planilha'); primeiro('frota', 'dev-frota'); primeiro('raio x', 'dev-raiox'); primeiro('raio-x', 'dev-raiox');
primeiro('crm vivo', 'crm-vivo'); primeiro('terminal', 'dev-terminal'); primeiro('estufa', 'b-estufa'); tem('horta', 'b-horta', 'canteiro'); tem('claude', 'dev-terminal', 'au-claude'); primeiro('n8n', 'au-n8n'); tem('instagram', 'w-calendario');
for (const q of ['casa', 'projeto de casa', 'planta baixa', 'construir uma casa', 'orçamento da obra', 'sobrado', 'engenharia', 'reforma']) primeiro(q, 'casa'); tem('planta', 'casa', 'canteiro');
// frase inteira, do jeito que se fala
primeiro('gráfico de linha', 'w-linha'); primeiro('criar uma nota', 'note'); primeiro('quero fazer um checklist', 'checklist'); primeiro('lista de tarefas', 'checklist'); primeiro('lista', 'checklist'); primeiro('lista do clickup', 'dev-clickup'); primeiro('clickup', 'dev-clickup'); primeiro('base do notion', 'dev-notion'); primeiro('agenda', 'w-mes'); primeiro('tarefa', 'step'); tem('orçamento', 'b-estufa', 'cena'); primeiro('vendas', 'crm-vivo'); primeiro('slack', 'com-slack'); tem('enviar', 'au-slack', 'au-gmail'); tem('banco de dados', 'dev-banco', 'table'); tem('mandar zap', 'au-whatsapp'); tem('mandar e-mail', 'au-gmail');
tem('dinheiro', 'w-metrica', 'crm-vivo'); tem('faturamento', 'w-metrica', 'w-barras'); tem('reunião', 'w-agenda'); tem('bug', 'dev-qa'); tem('site', 'dev-ambientes', 'app-navegador'); tem('ideia', 'note'); tem('vendas', 'crm-vivo', 'w-funil'); ok(acha('de').length > 0 && acha('nova').length > 0, 'só palavra de ligação ainda mostra alguma coisa');
primeiro('mutirão', 'mutirao'); tem('turma', 'mutirao'); tem('equipe', 'mutirao'); primeiro('novelo', 'novelo'); tem('dev', 'dev-codigo', 'dev-frota'); tem('automação', 'au-n8n', 'au-webhook'); tem('lista tarefas', 'checklist');
// erro de digitação só entra quando nada bate
primeiro('wattsapp', 'com-whatsapp'); tem('telegran', 'au-telegram'); tem('planilia', 'app-planilha'); tem('checlist', 'checklist'); primeiro('kamban', 'app-kanban');
ok(acha('xyzabc').length === 0 && acha('qq').length === 0, 'palavra sem sentido não traz nada');

// o que combina com o card de onde a linha saiu
const c = (o) => combina(o);
ok(c({ tipo: 'step' })[0] === 'step' && c({ tipo: 'step' }).includes('decision'), 'depois da etapa vem outra etapa');
ok(c({ tipo: 'dev', sub: 'passo', passo: 'agente' }).includes('au-claude'), 'o agente da automação pede um modelo');
ok(c({ tipo: 'dev', sub: 'notion' }).includes('w-rosca') && c({ tipo: 'pipe' }).includes('w-barras'), 'de uma base sai um gráfico');
for (const o of ['step', 'decision', 'shape', 'note', 'checklist', 'card', 'hub', 'group', 'table', 'app', 'widget', 'embed', 'novelo', 'mutirao', 'crm', 'pipe', 'pipecard', 'build', 'casa', 'cena', 'canteiro', 'milestone', 'image', 'doc', 'coisa'].map((tipo) => ({ tipo })).concat(['passo', 'n8n', 'terminal', 'codigo', 'arquivos', 'tela', 'notion', 'banco', 'agente', 'frota', 'github'].map((sub) => ({ tipo: 'dev', sub })))) {
  const l = c(o); ok(l.length === 4 && l.every((k) => QUICK[k]) && new Set(l).size === 4, `combina ${JSON.stringify(o)}: ${l}`);
}

// onde o menu abre: sempre inteiro na tela e, quando cabe, sem tapar o lugar onde o card nasce
const cobre = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
for (const area of [{ w: 1440, h: 860 }, { w: 1180, h: 760 }, { w: 1000, h: 640 }, { w: 720, h: 700 }, { w: 390, h: 640 }]) for (let x = 0; x <= area.w; x += area.w / 12) for (let y = 0; y <= area.h; y += area.h / 8) {
  const nasce = { x, y, w: 240, h: 110 }, tam = { w: Math.min(664, area.w - 16), h: Math.min(540, area.h - 16) }, p = lugarDoMenu(nasce, tam, area), eu = { ...p, ...tam };
  ok(p.x >= 8 && p.y >= 8 && p.x + tam.w <= area.w - 8 + 0.01 && p.y + tam.h <= area.h - 8 + 0.01, `menu fora da tela em ${x},${y} de ${area.w}x${area.h}: ${JSON.stringify(p)}`);
  if (area.w >= 1440) ok(cobre(eu, nasce) < 240 * 110 * 0.35, `menu em cima do card que nasce em ${Math.round(x)},${Math.round(y)}: ${JSON.stringify(p)}`);
}

// o topo do espaço e a barra ficam livres quando a janela tem altura para isso; em janela baixa, só a borda
{
  const tam = { w: 684, h: 560 }, fora = { topo: 56, pe: 72 };
  for (let y = 0; y <= 860; y += 86) { const p = lugarDoMenu({ x: 300, y, w: 240, h: 110 }, tam, { w: 1440, h: 860 }, 16, fora); ok(p.y >= 56 && p.y + tam.h <= 860 - 72, `cobriu o topo ou a barra com o card em ${y}: ${p.y}`); }
  const b = lugarDoMenu({ x: 300, y: 600, w: 240, h: 110 }, tam, { w: 1440, h: 620 }, 16, fora); ok(b.y >= 8 && b.y + tam.h <= 612, 'janela baixa: ' + b.y);
}
// pelo botão Criar, o menu e o card que vai nascer ficam lado a lado, no meio da área livre
for (const area of [{ w: 1920, h: 1032 }, { w: 1440, h: 852 }, { w: 1366, h: 720 }, { w: 1100, h: 700 }]) {
  const tam = { w: Math.min(684, area.w - 16), h: Math.min(560, area.h - 16) }, card = { w: 275, h: 112 }, fora = { topo: 56, pe: 72 };
  const n = lugarDoBotao(card, tam, area, 16, fora), m = lugarDoMenu({ ...n, ...card }, tam, area, 16, fora);
  ok(cobre({ ...m, ...tam }, { ...n, ...card }) === 0, `botão em ${area.w}: menu ${JSON.stringify(m)} em cima do card ${JSON.stringify(n)}`);
  ok(n.x >= 8 && n.x + card.w <= area.w - 8 && n.y >= 56 && n.y + card.h <= area.h - 72, `botão em ${area.w}: card fora da área livre ${JSON.stringify(n)}`);
}
{ const n = lugarDoBotao({ w: 275, h: 112 }, { w: 374, h: 560 }, { w: 390, h: 640 }); ok(n.x >= 8 && n.x + 275 <= 382 && n.y >= 8, 'tela de celular: ' + JSON.stringify(n)); }

// onde o card nasce quando vem de uma linha: do lado de fora da bolinha, em fila quando já há irmãos
const eta = { w: 280, h: 104 };
ok(JSON.stringify(lugarLigado(eta, 'r', { x: 500, y: 300 })) === '{"x":500,"y":248}', 'saindo pela direita'); ok(JSON.stringify(lugarLigado(eta, 'l', { x: 500, y: 300 })) === '{"x":220,"y":248}', 'saindo pela esquerda');
ok(JSON.stringify(lugarLigado(eta, 'b', { x: 500, y: 300 })) === '{"x":360,"y":300}', 'saindo por baixo'); ok(JSON.stringify(lugarLigado(eta, 't', { x: 500, y: 300 })) === '{"x":360,"y":196}', 'saindo por cima');
ok(JSON.stringify(lugarLigado(eta, 'x', { x: 500, y: 300 })) === '{"x":500,"y":248}', 'bolinha desconhecida vale como direita');
const fila = lugarLigado(eta, 'r', { x: 500, y: 300 }, [{ x: 500, y: 248, w: 280, h: 104 }]); ok(fila.x === 500 && fila.y >= 248 + 104 + 12, 'irmão nasce embaixo: ' + JSON.stringify(fila));
const lado = lugarLigado(eta, 'b', { x: 500, y: 300 }, [{ x: 360, y: 300, w: 280, h: 104 }]); ok(lado.y === 300 && Math.abs(lado.x - 360) >= 280 + 12, 'irmão nasce ao lado: ' + JSON.stringify(lado));

// setas do teclado numa grade com seções de tamanhos diferentes
const r = (x, y) => ({ x, y, w: 100, h: 90 }), grade = [r(0, 0), r(110, 0), r(220, 0), r(330, 0), r(0, 100), r(0, 230), r(110, 230)];
ok(vizinho(grade, 1, 'baixo') === 4 && vizinho(grade, 0, 'baixo') === 4 && vizinho(grade, 4, 'baixo') === 5 && vizinho(grade, 5, 'cima') === 4, 'desce e sobe de seção');
ok(vizinho(grade, 3, 'direita') === 4 && vizinho(grade, 4, 'esquerda') === 3 && vizinho(grade, 0, 'esquerda') === 0 && vizinho(grade, 6, 'direita') === 6 && vizinho(grade, 6, 'baixo') === 6 && vizinho(grade, 2, 'cima') === 2, 'anda na leitura e para nas pontas');
ok(vizinho(grade, -1, 'baixo') === 0 && vizinho([], 0, 'baixo') === -1, 'sem escolha, começa no primeiro');

// Dois nomes de ícone com o mesmo desenho confundem quando ficam lado a lado ("tela cheia" e "abrir no Chrome" eram iguais).
// Só os apelidos do mesmo desenho podem repetir: a seta de abrir, a de voltar, a de avançar e a letra de texto.
const desenhos = new Map(); for (const [n, d] of Object.entries((await import('../src/components/icons.ts')).ICONS)) desenhos.set(d, [...(desenhos.get(d) ?? []), n]);
const iguais = [...desenhos.values()].filter((l) => l.length > 1).map((l) => l.sort().join(' ')).filter((l) => !['back chev-l', 'chevron-right fwd', 'text type', 'chev-d chevron-down'].includes(l)); ok(!iguais.length, `ícones com nomes diferentes e o mesmo desenho: ${iguais.join(' · ')}`);

console.log(erros.length ? `${erros.length} problemas:\n- ${erros.slice(0, 40).join('\n- ')}` : 'criar-dados: tudo certo'); process.exit(erros.length ? 1 : 0);
