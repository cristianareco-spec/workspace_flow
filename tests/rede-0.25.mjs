// Regras da Rede: montar a partir dos quadros e simular forças. Roda sem navegador.
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const { montarRede, criarSim, posicoes, passo, vizinhos, limites, rotuloDe } = await import('../src/graph/rede.ts');
let ok = 0; const erros = [];
const t = (nome, cond) => { if (cond) ok++; else erros.push(nome); };

const spaces = [{ id: 's1', name: 'Obra' }, { id: 's2', name: 'Velho', arquivado: '2026-01-01' }];
const people = { ana: { name: 'Ana' } };
const boards = {
  s1: { nodes: [
    { id: 'a', type: 'step', data: { title: 'Fundação', owner: 'ana' } },
    { id: 'b', type: 'step', data: { title: 'Paredes', owner: 'ana' } },
    { id: 'c', type: 'note', data: { text: '## Lembrar\ncomprar cimento' } },
    { id: 'd', type: 'draw', data: {} },
    { id: 'r', type: 'card', data: { title: 'Rascunho', draft: true } },
  ], edges: [{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'a', target: 'zzz' }] },
  's1~a': { nodes: [{ id: 'x', type: 'checklist', data: { title: 'Sondagem' } }], edges: [] },
  s2: { nodes: [{ id: 'q', type: 'note', data: { text: 'antigo' } }], edges: [] },
};
const r = montarRede(spaces, boards, people);
const id = (s) => r.nos.findIndex((n) => n.id === s);
t('arquivado fica de fora', id('e:s2') === -1 && id('s2/q') === -1);
t('centro do espaço', r.nos[id('e:s1')]?.tipo === 'espaco');
t('desenho solto e rascunho não viram ponto', id('s1/d') === -1 && id('s1/r') === -1);
t('rótulo da nota sem marcação', r.nos[id('s1/c')].rotulo === 'Lembrar');
t('ligação entre etapas', r.elos.some((e) => e.tipo === 'liga' && [e.a, e.b].includes(id('s1/a')) && [e.a, e.b].includes(id('s1/b'))));
t('ligação para elemento que não existe é ignorada', r.elos.filter((e) => e.tipo === 'liga').length === 1);
t('subtela presa à etapa', r.elos.some((e) => e.tipo === 'subtela' && [e.a, e.b].includes(id('s1~a/x')) && [e.a, e.b].includes(id('s1/a'))));
t('pessoa vira ponto uma vez só', r.nos.filter((n) => n.tipo === 'pessoa').length === 1 && r.nos[id('p:ana')].grau === 2);
t('grau conta ligações reais', r.nos[id('s1/a')].grau === 3 && r.nos[id('s1/c')].grau === 0);
t('sem pessoas', montarRede(spaces, boards, people, { pessoas: false }).nos.every((n) => n.tipo !== 'pessoa'));
t('só um espaço', montarRede(spaces, boards, people, { so: 's2' }).nos.length === 2);
t('rótulo longo é cortado', rotuloDe('card', { title: 'x'.repeat(90) }).length === 60);
t('vizinhos ignoram o elo de pertencer', vizinhos(r)[id('s1/c')].length === 0 && vizinhos(r)[id('s1/a')].length === 3);

// menções [[nome]] entre notas, inclusive de um espaço para outro
const bm = { a: { nodes: [{ id: 'n1', type: 'note', data: { text: 'Ver [[Plano de obra]] e [[não existe]] e [[plano de obra]]' } }, { id: 'n2', type: 'card', data: { title: 'Plano de obra' } }], edges: [] },
  b: { nodes: [{ id: 'n3', type: 'note', data: { text: 'Depende de [[Plano de obra]]' } }], edges: [] } };
const rm = montarRede([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], bm, {});
const im = (s) => rm.nos.findIndex((n) => n.id === s);
t('menção vira fio, uma vez só', rm.elos.filter((e) => e.tipo === 'mencao' && [e.a, e.b].includes(im('a/n1'))).length === 1);
t('menção atravessa espaços', rm.elos.some((e) => e.tipo === 'mencao' && [e.a, e.b].includes(im('b/n3')) && [e.a, e.b].includes(im('a/n2'))));
t('menção conta no grau', rm.nos[im('a/n2')].grau === 2);

// simulação: sem número inválido, acalma, e ligados ficam mais perto que soltos
const s = criarSim(r);
let e = 0; for (let i = 0; i < 400; i++) e = passo(s);
t('posições finitas', [...s.x, ...s.y].every(Number.isFinite));
t('acalma', e < 0.5);
const dist = (a, b) => Math.hypot(s.x[a] - s.x[b], s.y[a] - s.y[b]);
t('ligados ficam perto', dist(id('s1/a'), id('s1/b')) < 140);
t('pontos não se empilham', r.nos.every((_, i) => r.nos.every((__, j) => i === j || dist(i, j) > 4)));
const s2 = criarSim(r); for (let i = 0; i < 400; i++) passo(s2);
t('mesma rede, mesmo desenho', s.x.every((v, i) => v === s2.x[i]));

// 0.26: a rede reabre como ficou, e o ponto arrastado não sai do lugar
const s3 = criarSim(r); for (let i = 0; i < 400; i++) passo(s3);
const ia = id('s1/a'); s3.x[ia] = 900; s3.y[ia] = -700; s3.fixo[ia] = 1;
for (let i = 0; i < 200; i++) passo(s3);
t('ponto fixado resiste às forças', s3.x[ia] === 900 && s3.y[ia] === -700);
const guard = JSON.parse(JSON.stringify(posicoes(r, s3)));
t('guarda todos os pontos e o fixo', Object.keys(guard.p).length === r.nos.length && guard.f.length === 1);
const s4 = criarSim(r, guard);
t('reabre nas mesmas posições', r.nos.every((n, i) => s4.x[i] === guard.p[n.id][0] && s4.y[i] === guard.p[n.id][1]));
t('reabre com o ponto fixo e calma', s4.fixo[ia] === 1 && s4.alfa <= 0.02);
for (let i = 0; i < 100; i++) passo(s4);
t('depois de reabrir o fixo continua', s4.x[ia] === 900 && [...s4.x].every(Number.isFinite));
t('guardado estragado não quebra', [...criarSim(r, { p: { [r.nos[0].id]: ['x', null] }, f: 'nada' }).x].every(Number.isFinite) && [...criarSim(r, {}).x].every(Number.isFinite));

// volume: 5.000 pontos, 6.000 ligações
const nodes = Array.from({ length: 5000 }, (_, i) => ({ id: 'n' + i, type: 'note', data: { text: 'n' + i } }));
const edges = Array.from({ length: 6000 }, (_, i) => ({ id: 'e' + i, source: 'n' + (i % 5000), target: 'n' + ((i * 37 + 11) % 5000) }));
const g = montarRede([{ id: 'g', name: 'Grande' }], { g: { nodes, edges } }, {});
const sg = criarSim(g);
const t0 = performance.now(); for (let i = 0; i < 30; i++) passo(sg); const ms = (performance.now() - t0) / 30;
t('5.000 pontos finitos', [...sg.x].every(Number.isFinite));
t(`5.000 pontos em tempo de animação (${ms.toFixed(1)} ms por passo)`, ms < 40);
const l = limites(sg); t('limites', l.x1 > l.x0 && l.y1 > l.y0);
// todos no mesmo lugar não trava
const emp = criarSim(g); emp.x.fill(0); emp.y.fill(0); passo(emp); t('pontos empilhados não travam', [...emp.x].every(Number.isFinite));

if (erros.length) { console.error('rede-0.25 FALHOU:', erros); process.exit(1); }
console.log(`rede-0.25: ${ok} verificações ok (${ms.toFixed(1)} ms por passo com 5.000 pontos)`);
