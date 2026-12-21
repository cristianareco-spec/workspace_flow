// Plantão (0.37): a ronda só lê o quadro. Atrasados, com problema, parados e prazos de hoje e amanhã.
// Uso: node tests/plantao-dados-0.37.mjs
import { marcaDaRonda, resumoDaRonda, ronda, textoDaRonda } from '../src/data/plantao.ts';
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const DIA = 86400000;
const agora = new Date('2026-12-21T10:00:00').getTime();
const iso = (d) => { const x = new Date(agora + d * DIA); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const fase = (id, fase, extra = {}) => ({ id, type: 'pipe', data: { pipe: 'Vendas', pipeId: 'v', fase, limite: 3, ...extra } });
const card = (id, pai, title, extra = {}) => ({ id, type: 'pipecard', parentId: pai, data: { title, desde: agora - DIA, criado: agora - 9 * DIA, ...extra } });
const nodes = [
  fase('a', 'Lead'), fase('g', 'Ganho', { final: true }),
  card('c1', 'a', 'Atrasado', { vals: { prazo: iso(-2) } }),
  card('c2', 'a', 'Hoje', { vals: { prazo: iso(0) } }),
  card('c3', 'a', 'Amanhã', { vals: { prazo: iso(1) } }),
  card('c4', 'a', 'Parado', { desde: agora - 6 * DIA }),
  card('c5', 'a', 'Problema', { estado: 'problema' }),
  card('c6', 'a', 'Em dia'),
  card('c7', 'g', 'Ganho atrasado não conta', { vals: { prazo: iso(-9) } }),
  card('c8', 'a', 'Atrasado e parado', { desde: agora - 9 * DIA, vals: { prazo: iso(-1) } }),
];
const boards = { e1: { nodes }, e2: { nodes: [fase('x', 'X'), card('y', 'x', 'Outro espaço', { vals: { prazo: iso(-1) } })] } };
const spaces = [{ id: 'e1', name: 'Comercial' }, { id: 'e2', name: 'Outro' }];
const r = ronda(boards, spaces, ['e1'], agora);
ok(r.map((x) => x.titulo).join('|') === 'Atrasado|Atrasado e parado|Problema|Parado|Hoje|Amanhã', 'ordem e itens: ' + r.map((x) => x.titulo).join('|'));
ok(r.find((x) => x.card === 'c8').tipo === 'atrasado', 'um achado por card, o mais grave');
ok(!r.some((x) => x.card === 'c7' || x.card === 'c6'), 'fase final e card em dia ficam de fora');
ok(r.find((x) => x.card === 'c4').detalhe.includes('6 dias'), 'detalhe do parado');
ok(ronda(boards, spaces, ['*'], agora).some((x) => x.espaco === 'e2') && ronda(boards, spaces, [], agora).length === 7, 'todo o trama');
ok(resumoDaRonda(r) === '2 atrasados · 1 com problema · 1 parado · 1 vence hoje · 1 vence amanhã', resumoDaRonda(r));
ok(resumoDaRonda([]).startsWith('Tudo em dia'), 'ronda vazia');
const t = textoDaRonda(r, agora);
ok(t.includes('Comercial:') && t.includes('"Atrasado" em Vendas › Lead'), 'texto: ' + t);
ok(marcaDaRonda(r) !== marcaDaRonda(r.slice(1)) && !marcaDaRonda(r).includes('c3'), 'marca ignora amanhã');
// título malicioso continua texto
const m = ronda({ e1: { nodes: [fase('a', 'L'), card('z', 'a', 'x'.repeat(200), { estado: 'problema' })] } }, spaces, ['e1'], agora);
ok(m[0].titulo.length === 80, 'título aparado');
console.log(falhas ? `plantao-dados: ${falhas} falhas` : 'plantao-dados: sem erros');
process.exit(falhas ? 1 : 0);
