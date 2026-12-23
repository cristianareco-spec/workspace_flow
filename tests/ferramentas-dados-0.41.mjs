/**
 * Ferramentas que o trama conecta e o tear que mostra o que está ligado (0.41): dados e contas de desenho.
 *
 *   node --experimental-strip-types tests/ferramentas-dados-0.41.mjs
 */
import { readdirSync, readFileSync } from 'node:fs';
import { FERRAMENTAS, GRUPOS, buscarFerramentas, ferramenta, ferramentasPara, gaiola, porGrupo, temFerramenta } from '../src/data/ferramentas.ts';
import { carreiras, cruzamentos, fioFirme, fioSolto } from '../src/data/tear.ts';

let erros = 0, feitos = 0;
const ok = (v, o) => { feitos++; if (!v) { erros++; console.error('FALHOU:', o); } };
const igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);

/* ---------- os dados ---------- */
igual(FERRAMENTAS.length, 15, 'as 15 ferramentas continuam na lista');
igual(new Set(FERRAMENTAS.map((f) => f.id)).size, 15, 'nenhuma repetida');
const desenho = readFileSync(new URL('../src/components/FerramentaIcone.tsx', import.meta.url), 'utf8');
for (const f of FERRAMENTAS) {
  ok(desenho.includes(`case '${f.id}':`), `${f.nome} tem o logo desenhado`);
  ok(GRUPOS.includes(f.grupo), `${f.nome} está num grupo da tela`);
  ok(f.pode.length && f.nunca.length, `${f.nome} diz o que o trama pode e o que nunca faz`);
  ok(f.via !== 'chave' || (f.rotulo && /^https:\/\//.test(f.link ?? '')), `${f.nome} liga com chave: diz qual é e onde pegar`);
  ok(f.via !== 'ajustes' || f.secao, `${f.nome} abre uma seção de Ajustes`);
  ok(!f.fio || /^#[0-9A-F]{6}$/i.test(f.fio), `${f.nome}: cor do fio válida`);
}
ok(!('mark' in FERRAMENTAS[0]), 'as letras no lugar do logo saíram');
const src = new URL('../src/', import.meta.url), codigo = readdirSync(src, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f));
ok(codigo.length > 200, 'leu o código do app inteiro');
for (const f of codigo) ok(!/\bmark: ['"][A-Z][a-z]?['"]/.test(readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8')), `${f} trouxe de volta as letras no lugar dos logos`);
ok(temFerramenta('figma') && !temFerramenta('orkut') && !temFerramenta('constructor'), 'só o que existe tem ícone');
igual(ferramenta('gads').nome, 'Google Ads', 'acha pelo nome curto');
igual(buscarFerramentas('AUTOMAÇÃO').map((f) => f.id), ['claude', 'n8n'], 'a busca não liga para acento nem maiúscula');
igual(buscarFerramentas('automacao').map((f) => f.id), ['claude', 'n8n'], 'a busca aceita sem acento');
igual(buscarFerramentas('  ').length, 15, 'busca vazia mostra tudo');
igual(buscarFerramentas('zzz'), [], 'nada encontrado');

/* ---------- a parede: cada uma na sua raia ---------- */
const TAM = 48, o = { larg: 440, topo: 50, passo: 74, margem: 32 };
const g = gaiola({ notion: true, slack: true }, o);
igual(g.length, 15, 'todas têm pino');
igual(g.filter((p) => p.ligada).map((p) => p.id), ['notion', 'slack'], 'só as conectadas ficam firmes');
ok(new Set(g.map((p) => p.x)).size === 15, 'cada uma tem a sua raia');
ok(g.every((p) => p.x - TAM / 2 >= 0 && p.x + TAM / 2 <= o.larg), 'nenhum logo sai da parede');
for (const a of g) for (const b of g) if (a !== b && b.y > a.y) ok(Math.abs(a.x - b.x) > TAM / 2, `o fio de ${a.id} não passa por trás do logo de ${b.id}: ${Math.abs(a.x - b.x)} px`);
for (const a of g) for (const b of g) if (a.id < b.id && a.y === b.y) ok(Math.abs(a.x - b.x) > TAM + 8, `${a.id} e ${b.id} não encostam`);

/* ---------- cada porta mostra o que faz sentido ali ---------- */
const ids = (l) => l.map((f) => f.id), dia = ferramentasPara('trabalho'), dev = ferramentasPara('dev');
igual(dia.length, 14, 'a primeira abertura do trama traz 14 ferramentas'); ok(!ids(dia).includes('github') && dia.every((f) => f.recurso !== 'dev' && f.grupo !== 'Desenvolvimento'), 'e nenhuma é de desenvolvimento');
igual([...ids(dev)].sort(), [...ids(FERRAMENTAS)].sort(), 'quem assina o Dev vê todas'); igual([dev[0].id, porGrupo(dev)[0][0]], ['github', 'Desenvolvimento'], 'com as de desenvolvimento primeiro');
ok(FERRAMENTAS.every((f) => (f.grupo === 'Desenvolvimento') === (f.recurso === 'dev')), 'o que é do plano Dev está no grupo Desenvolvimento, e só ele'); igual(ids(ferramentasPara()), ids(FERRAMENTAS), 'em Integrações aparecem todas');
igual(porGrupo(FERRAMENTAS).map(([n]) => n), [...GRUPOS], 'os grupos saem na ordem da tela'); igual(porGrupo(dia).flatMap(([, l]) => ids(l)).sort(), [...ids(dia)].sort(), 'agrupar não perde nenhuma'); igual(ids(buscarFerramentas('git', dia)), [], 'a busca olha só a lista daquela porta');
const g14 = gaiola({ notion: true }, o, dia); igual([g14.length, g14.filter((p) => p.ligada).length, new Set(g14.map((p) => p.x)).size], [14, 1, 14], 'a parede acompanha a lista'); igual([g14[0].x, g14.at(-1).x], [o.margem, o.larg - o.margem], 'e usa a largura toda');
for (const a of g14) for (const b of g14) if (a !== b && b.y > a.y) ok(Math.abs(a.x - b.x) > TAM / 2, `com 14, o fio de ${a.id} não passa por trás do logo de ${b.id}`);

/* ---------- os fios ---------- */
const comandos = (d) => d.replace(/[^A-Za-z]/g, ''), nums = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);
const firme = fioFirme(100, 40, 400), solto = fioSolto(100, 40, 60, 1);
igual(comandos(firme), 'MCCC', 'fio firme tem três curvas'); igual(comandos(solto), comandos(firme), 'solto e firme têm o mesmo desenho por dentro: um vira o outro esticando');
igual(nums(firme).length, nums(solto).length, 'mesma quantidade de números');
ok(nums(firme).filter((_, i) => i % 2 === 0).every((x) => x === 100), 'esticado é reto');
igual(nums(firme).slice(-2), [100, 400], 'esticado chega até o fim');
ok(Math.max(...nums(solto).filter((_, i) => i % 2)) <= 40 + 60 + 8, 'solto não chega no pente');
ok(nums(fioFirme(100, 40, 400, 5)).some((x, i) => i % 2 === 0 && x === 105), 'tocado, ele sai do lugar no meio'); igual(nums(fioFirme(100, 40, 400, 5)).slice(-2), [100, 400], 'e continua preso nas pontas');
ok(fioSolto(100, 40, 60, 0) !== fioSolto(100, 40, 60, 1), 'cada fio solto cai de um jeito');

/* ---------- a trama ---------- */
igual((carreiras(20, 300, 100, 10, 4).match(/H/g) ?? []).length, 4, 'vai e volta quatro vezes'); igual((carreiras(20, 300, 100, 10, 4).match(/a/g) ?? []).length, 3, 'vira três vezes nas beiradas');
const c = cruzamentos([50, 90, 130], 100, 10, 4);
igual(c.length, 12, 'cada fio firme cruza cada carreira');
ok(c.filter((p) => p.x === 50).every((p, i, l) => !i || p.cima !== l[i - 1].cima), 'descendo, o mesmo fio alterna por cima e por baixo');
ok(c.filter((p) => p.y === 100).every((p, i, l) => !i || p.cima !== l[i - 1].cima), 'na mesma carreira, vizinhos alternam');
igual(cruzamentos([], 100, 10, 4), [], 'sem nada ligado não há tecido');

console.log(erros ? `${erros} de ${feitos} falharam` : `ferramentas-dados: ${feitos} conferências certas`); process.exit(erros ? 1 : 0);
