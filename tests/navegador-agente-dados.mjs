// Navegador dos agentes: passos de navegação, cursor e capturas de um trabalho (src/data/navegadorAgente.ts).
// Uso: node tests/navegador-agente-dados.mjs
import { passosDoTrabalho, capturasDoTrabalho, alvoPadrao, pontoNaTela, passoEmFoco, telaAte, ehNavegacao, acaoDe } from '../src/data/navegadorAgente.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

ok(ehNavegacao('capturar_pagina') && ehNavegacao('abrir_pagina') && !ehNavegacao('ler_quadro') && !ehNavegacao(undefined), 'ferramentas do navegador');
ok(acaoDe('capturar_pagina') === 'capturar' && acaoDe('abrir_pagina') === 'abrir' && acaoDe('xyz') === 'ler', 'ação de cada ferramenta');

// alvo do cursor: fixo por passo, dentro da tela
const a1 = alvoPadrao('ler', 'p1'), a2 = alvoPadrao('ler', 'p1'), a3 = alvoPadrao('ler', 'p2');
ok(a1.x === a2.x && a1.y === a2.y, 'mesmo passo, mesmo ponto');
ok(a1.x !== a3.x || a1.y !== a3.y, 'passos diferentes variam');
for (const ac of ['abrir', 'capturar', 'ler', 'clicar', 'digitar', 'rolar']) { const p = alvoPadrao(ac, 'z'); ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, 'alvo dentro da tela: ' + ac); }
ok(alvoPadrao('abrir', 'q').y < 0.06, 'abrir mira a barra de endereço');
ok(JSON.stringify(pontoNaTela({ x: 50, y: 120 })) === '{"x":0.5,"y":1}', 'ponto em % preso na tela');
ok(pontoNaTela({ x: NaN, y: 1 }) === null && pontoNaTela(null) === null, 'ponto inválido');

// capturas: só imagens novas com página de origem
const img = (id, src, url = 'file:///x/' + id + '.png') => ({ id, type: 'image', position: { x: 0, y: 0 }, data: { url, source: src, title: 'Página ' + id } });
const reg = {
  e1: { nos: {
    a: { antes: null, depois: img('a', 'https://site.com/precos') },
    b: { antes: img('b', 'https://velho.com'), depois: img('b', 'https://velho.com') },
    c: { antes: null, depois: { id: 'c', type: 'note', position: { x: 0, y: 0 }, data: { title: 'nota' } } },
    d: { antes: null, depois: img('d', 'https://site.com/planos') },
  }, setas: {} },
};
const caps = capturasDoTrabalho(reg);
ok(caps.length === 2 && caps[0].url === 'https://site.com/precos' && caps[1].imagem.endsWith('d.png'), 'capturas novas: ' + JSON.stringify(caps));
ok(capturasDoTrabalho(undefined).length === 0, 'sem registro');

// passos do trabalho
const passos = [
  { at: 1, tipo: 'pensou', texto: 'Vou olhar os preços' },
  { at: 2, tipo: 'ferramenta', texto: 'Capturou Preços', ferramenta: 'capturar_pagina' },
  { at: 3, tipo: 'ferramenta', texto: 'Criou 3 cards', ferramenta: 'criar_elementos' },
  { at: 4, tipo: 'negado', texto: 'Abrir página de fora', ferramenta: 'abrir_pagina' },
  { at: 5, tipo: 'ferramenta', texto: 'Capturou Planos', ferramenta: 'capturar_pagina' },
];
const t = { id: 't1', passos, status: 'rodando', reg };
const pn = passosDoTrabalho(t);
ok(pn.length === 3, 'só os passos do navegador: ' + pn.length);
ok(pn[0].estado === 'feito' && pn[1].estado === 'parado' && pn[2].estado === 'atual', 'estados: ' + pn.map((p) => p.estado).join());
ok(pn[0].captura?.url === 'https://site.com/precos' && pn[2].captura?.url === 'https://site.com/planos' && !pn[1].captura, 'cada fotografia com a sua captura');
ok(pn[0].acao === 'capturar' && pn[0].alvo.x === 0.5, 'capturar mira o meio');
ok(passoEmFoco(pn) === 2, 'foco no passo atual');
const feito = passosDoTrabalho({ ...t, status: 'concluido' });
ok(feito.every((p) => p.estado !== 'atual') && passoEmFoco(feito) === 2, 'trabalho concluído: foco no último');
ok(passoEmFoco([]) === -1, 'sem passos');
ok(telaAte(pn, 1)?.url === 'https://site.com/precos', 'tela até o passo 1 é a primeira captura');
ok(telaAte(pn, 2)?.url === 'https://site.com/planos', 'tela até o passo 2 é a segunda');
ok(telaAte([], 0) === undefined, 'sem tela');
ok(new Set(pn.map((p) => p.id)).size === pn.length, 'ids únicos');

console.log(falhas ? `navegador-agente-dados: ${falhas} falha(s)` : 'navegador-agente-dados: sem falhas');
process.exit(falhas ? 1 : 0);
