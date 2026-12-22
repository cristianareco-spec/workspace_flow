// Frota (0.41): os workspaces de dentro (a tarefa passo a passo e o mapa do projeto). Só lógica. Uso: node tests/frota-dentro-0.41.mjs
import { dizPasso, MEDIDA, montarProjeto, montarTarefa, pastaDe, PASTA_ABERTA, recadoDoErro } from '../src/data/frotaDentro.ts';
import { voltaDeCarreira } from '../src/data/frotaFios.ts';
const M = (nome, linhas, area = 'front') => ({ nome, arquivos: Math.ceil(linhas / 90), linhas, area, linguagem: 'TypeScript' }), L = (de, para, n) => ({ de, para, n });
const DEMO_INDEX = { arquivos: 312, linhas: 48210, linguagens: [], areas: [], maiores: [], modulos: [M('src/components', 12400), M('app', 9800), M('src/lib', 5200, 'back'), M('server', 7400, 'back'), M('prisma', 900, 'dados'), M('tests', 3900, 'testes'), M('worker', 2100, 'back')], ligacoes: [L('app', 'src/components', 96), L('app', 'src/lib', 41), L('src/components', 'src/lib', 33), L('server', 'src/lib', 27), L('server', 'prisma', 18), L('tests', 'app', 12)] };
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const T = (x = {}) => ({ id: 't1', root: '/p', raiz: '/p', projeto: 'loja', titulo: 'T', pedido: 'P', agente: 'claude', ramo: 'r', base: 'main', criada: 1, viva: true, atividade: 'trabalhando', desde: 1, ultimoSinal: 5, turnos: 0, mudou: { arquivos: 1, mais: 1, menos: 0 }, arquivos: [{ arquivo: 'src/components/A.tsx', mais: 1, menos: 0, novo: false }], ...x });
const op = { agora: 10, alturas: new Map() };
const livre = (nos, larg, m) => { const r = nos.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y, w: larg(n), h: n.data.altura })); for (const p of r) for (const q of r) if (p.id < q.id && p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) erros.push(`${m}: ${p.id} em cima de ${q.id}`); };
const inteiro = (x, m) => { const s = new Set(x.nos.map((n) => n.id)); ok(s.size === x.nos.length && new Set(x.fios.map((f) => f.id)).size === x.fios.length && x.fios.every((f) => s.has(f.source) && s.has(f.target)), m + ': fios e nós sem furo'); };
const passos = (k) => Array.from({ length: k }, (_, i) => ({ n: i + 1, tipo: i ? 'editou' : 'voce', alvo: i ? `f${i}.ts` : '', em: i + 1, ...(i ? { ok: true } : {}) }));

for (const k of [0, 1, 3, 4, 7, 12, 13, 80]) { const x = montarTarefa(T({ passos: passos(k) }), op); inteiro(x, `tarefa ${k}`); livre(x.nos, (n) => MEDIDA[n.type], `tarefa ${k}`); ok(x.nos.filter((n) => n.type === 'passo').length === Math.min(k, k > 12 ? 11 : 12), `mostra os últimos (${k})`); }
ok(montarTarefa(T({ passos: passos(80) }), { ...op, tudo: true }).nos.filter((n) => n.type === 'passo').length === 80 && montarTarefa(T({ passos: passos(80) }), op).nos.find((n) => n.type === 'antes').data.n === 69, 'os antigos ficam atrás de um botão');
{ // o fio passa por todos os passos, na ordem, no sentido da leitura
  const x = montarTarefa(T({ passos: passos(7) }), op); let em = 'pedido', visto = []; for (let i = 0; i < 20; i++) { const f = x.fios.find((y) => y.source === em && y.target !== 'terminal'); if (!f) break; em = f.target; visto.push(em); }
  ok(visto.join() === 'p:1,p:2,p:3,p:4,p:5,p:6,p:7,mudou,entrega', 'um fio só, do pedido à entrega: ' + visto);
  const px = (i) => x.nos.find((n) => n.id === 'p:' + i).position; ok(px(1).x < px(3).x && px(4).x === px(1).x && px(4).y > px(3).y && px(6).x === px(3).x, 'carreira por carreira, da esquerda para a direita');
  { const v = voltaDeCarreira(200, 30, 0, 130); ok(v.meio.y === 80 && /^M200,30 C.* L0,80 C/.test(v.d), 'no fim da linha o fio volta pelo vão entre as duas'); }
  ok(x.fios.find((f) => f.target === 'p:7').data.jeito === 'corre' && x.fios.find((f) => f.target === 'p:3').data.jeito === 'passou', 'a luz está no passo de agora'); }
{ const p = passos(3); p[2] = { n: 3, tipo: 'conferiu', alvo: 'npm test', em: 3, ok: false, erro: '1 falhou' };
  const x = montarTarefa(T({ atividade: 'parado', turnos: 1, passos: p }), op); ok(x.fios.find((f) => f.target === 'p:3').data.jeito === 'erro' && dizPasso(p[2]) === 'Conferiu e falhou' && /npm test[\s\S]*1 falhou/.test(recadoDoErro(p[2])), 'passo que falhou arrebenta o fio e vira recado');
  p[2] = { n: 3, tipo: 'rodou', alvo: 'x', em: 3, pediu: true }; const y = montarTarefa(T({ atividade: 'permissao', permissao: { id: '1', texto: 'x' }, passos: p }), op); ok(y.fios.find((f) => f.target === 'p:3').data.jeito === 'espera' && dizPasso(p[2], true) === 'Pede permissão', 'esperando você'); }
ok(dizPasso({ tipo: 'leu', vezes: 6, ok: true }) === 'Leu 6 arquivos' && dizPasso({ tipo: 'editou' }, true) === 'Editando' && dizPasso({ tipo: 'rodou', negado: true }) === 'Você negou', 'passo em palavras');
const j = montarTarefa(T({ juntada: { em: 1, commit: 'x' }, viva: false, atividade: 'parado', turnos: 1, passos: passos(3) }), op); ok(!j.nos.some((n) => n.type === 'terminal') && j.fios.find((f) => f.target === 'entrega').data.jeito === 'feito', 'juntada: sem terminal, fio costurado');

// projeto: pastas ligadas, agentes na ponta e luz na pasta certa
const t1 = T({ fazendo: 'Editando src/components/A.tsx' }), op2 = { alturas: new Map(), abertos: new Set() }, m = montarProjeto(DEMO_INDEX, '/p', [t1, T({ id: 't2', arquivos: [{ arquivo: 'server/x.ts', mais: 1, menos: 0 }], atividade: 'parado', turnos: 1 })], op2);
inteiro(m, 'projeto'); livre(m.nos, (n) => MEDIDA[n.type], 'projeto');
ok(m.nos.filter((n) => n.type === 'pasta').length === DEMO_INDEX.modulos.length && m.nos.find((n) => n.id === 'd:src/components').data.donas.length === 1 && m.fios.find((f) => f.id === 'g:t1>d:src/components').data.vivo && !m.fios.find((f) => f.id === 'g:t2>d:server').data.vivo, 'agente em cima da pasta em que mexe');
const nx = (n) => m.nos.find((y) => y.id === 'd:' + n).position.x; ok(nx('app') < nx('src/components') && nx('src/components') < nx('src/lib'), 'quem usa fica antes de quem é usado');
const ab = montarProjeto(DEMO_INDEX, '/p', [t1], { alturas: new Map(), abertos: new Set(['d:app', 'd:src/lib']) }); livre(ab.nos, (n) => (n.data.aberto ? PASTA_ABERTA.w : MEDIDA[n.type]), 'pasta aberta');
ok(pastaDe('src/lib/a/b.ts', ['src', 'src/lib', 'app']) === 'src/lib' && pastaDe('x.ts', ['src']) === '' && pastaDe('srcx/a.ts', ['src']) === '' && pastaDe('package.json', ['src', '(raiz)']) === '(raiz)' && pastaDe('outra/a.ts', ['src', '(raiz)']) === '', 'pasta mais funda');
{ const ciclo = { ...DEMO_INDEX, modulos: DEMO_INDEX.modulos.slice(0, 3), ligacoes: [{ de: 'app', para: 'src/lib', n: 1 }, { de: 'src/lib', para: 'app', n: 2 }, { de: 'app', para: 'fora', n: 9 }] }, c = montarProjeto(ciclo, '/p', [], op2); inteiro(c, 'ciclo'); livre(c.nos, (n) => MEDIDA[n.type], 'ciclo'); }
inteiro(montarProjeto({ ...DEMO_INDEX, modulos: [], ligacoes: [] }, '/p', [], op2), 'projeto vazio');
console.log(JSON.stringify({ erros }, null, 1)); process.exitCode = erros.length ? 1 : 0;
