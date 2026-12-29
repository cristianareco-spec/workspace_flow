// Jornada (0.48): o motor. Dados que chegam de fora, edição, texto ida e volta e o desenho conferido por conta: texto dentro da caixa,
// fio longe de cartão, rótulo sem cobrir nada e fio que não anda por cima de outro, em jornadas sorteadas com semente fixa.
// Uso: node --experimental-strip-types --no-warnings tests/jornada-dados-0.48.mjs · com arquivos .json na linha, confere também essas jornadas.
import fs from 'node:fs';
import { acrescentarFase, acrescentarPapel, acrescentarPasso, CORES_JORNADA, editar, FORMATO_JORNADA, inserirNaLiga, JORNADA_PADRAO, lerTexto, ligar, moverPasso, normJornada, reordenar, soltarLugar, TETO, textoDaJornada, tirar } from '../src/data/jornada.ts';
import { celulaEm, desenhar, desenhoSvg, PALETA_CLARA, PALETA_ESCURA } from '../src/data/jornadaDesenho.ts';
import { largura, quebrar } from '../src/data/jornadaLetra.ts';
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c && erros.length < 40) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}:\n    veio     ${JSON.stringify(a)?.slice(0, 600)}\n    esperado ${JSON.stringify(b)?.slice(0, 600)}`);

/* ---------- a conferência do desenho ---------- */
const EPS = 0.6, conta = { desenhos: 0, passos: 0, fios: 0, rotulos: 0, sobreFio: 0, cruzamentos: 0 };
function conferir(d, nome) {
  const z = desenhar(d), cx = new Map(z.caixas.map((c) => [c.id, c])), casas = z.caixas.filter((c) => c.tipo === 'passo'), rot = z.caixas.filter((c) => c.tipo === 'rotulo'), ruim = [];
  const bate = (p, q, f = 0) => p.x < q.x + q.w + f && q.x < p.x + p.w + f && p.y < q.y + q.h + f && q.y < p.y + p.h + f;
  for (const t of z.textos) for (const l of t.linhas) {
    if (!l.t || ![l.x, l.y, l.w].every(Number.isFinite)) ruim.push(`texto vazio ou sem lugar em ${t.de}`);
    const e = t.alinha === 'middle' ? l.x - l.w / 2 : l.x, c = cx.get(t.de) ?? { x: 0, y: 0, w: z.w, h: z.h };
    if (e < c.x + (t.de ? 2 : 0) || e + l.w > c.x + c.w - (t.de ? 2 : 0) || l.y - t.tam * 0.75 < c.y || l.y + t.tam * 0.22 > c.y + c.h) ruim.push(`texto fora da caixa ${t.de}: "${l.t}"`);
  }
  const retas = [];
  z.fios.forEach((f, i) => {
    f.pontos.slice(1).forEach(([x, y], k) => {
      const [a, b] = f.pontos[k], v = Math.abs(a - x) < 0.02, h = Math.abs(b - y) < 0.02; if (v === h) ruim.push(`fio ${f.id} torto ou parado`);
      const r = { i, v, at: v ? x : y, lo: v ? Math.min(b, y) : Math.min(a, x), hi: v ? Math.max(b, y) : Math.max(a, x) }; retas.push(r);
      const cr = v ? { x: x - 0.1, y: r.lo, w: 0.2, h: r.hi - r.lo } : { x: r.lo, y: y - 0.1, w: r.hi - r.lo, h: 0.2 };
      // a pílula é uma linha no meio com um raio em volta; o cartão, um retângulo
      for (const c of casas) if (c.r > 8 ? Math.hypot(Math.max(c.x + c.r - cr.x - cr.w, cr.x - c.x - c.w + c.r, 0), Math.max(c.y + c.r - cr.y - cr.h, cr.y - c.y - c.r, 0)) < c.r - EPS : bate(cr, { x: c.x + EPS, y: c.y + EPS, w: c.w - 2 * EPS, h: c.h - 2 * EPS })) ruim.push(`fio ${f.de}→${f.para} por cima de ${c.de}`);
      for (const c of rot) if (c.de !== f.id && bate(cr, c)) conta.sobreFio++;
      if (cr.x < -0.1 || cr.y < 0 || cr.x + cr.w > z.w || cr.y + cr.h > z.h) ruim.push(`fio ${f.id} fora da folha`);
    });
    for (const [p, id] of [[f.pontos[0], f.de], [f.pontos.at(-1), f.para]]) { const c = cx.get(`passo:${id}`), fora = Math.max(c.x - p[0], p[0] - c.x - c.w, c.y - p[1], p[1] - c.y - c.h); if (fora > 0.1 || (fora < -0.1 && c.r < 8)) ruim.push(`fio ${f.id} não encosta em ${id}`); }
  });
  for (let a = 0; a < retas.length; a++) for (let b = 0; b < a; b++) {
    const p = retas[a], q = retas[b]; if (p.i === q.i) continue; const f = z.fios[p.i], g = z.fios[q.i];
    if (p.v !== q.v) { if (p.at > q.lo + 1 && p.at < q.hi - 1 && q.at > p.lo + 1 && q.at < p.hi - 1) conta.cruzamentos++; continue; }
    if (f.de !== g.de && f.para !== g.para && Math.abs(p.at - q.at) < 3 && Math.min(p.hi, q.hi) - Math.max(p.lo, q.lo) > 1) ruim.push(`fios ${f.de}→${f.para} e ${g.de}→${g.para} no mesmo trecho`);
  }
  for (const [i, c] of casas.entries()) {
    const p = d.passos.find((x) => x.id === c.de), r = cx.get(`raia:${p.papel}`), f = cx.get(`fase:${p.fase}`), l = z.lugares[c.de];
    for (const o of casas.slice(0, i)) if (bate(c, o, 8)) ruim.push(`cartões ${c.de} e ${o.de} colados`);
    if (c.y < r.y + 4 || c.y + c.h > r.y + r.h - 4 || c.x < f.x || c.x + c.w > f.x + f.w) ruim.push(`cartão ${c.de} fora da raia ou da fase`);
    if ((p.col !== undefined && l.col !== p.col) || (p.lin !== undefined && p.col !== undefined && l.lin < p.lin)) ruim.push(`cartão ${c.de} saiu do lugar fixado`);
    igual(celulaEm(z, c.x + c.w / 2, c.y + c.h / 2), l, `${nome}: soltar no meio de ${c.de} acha o lugar dele`);
  }
  for (const [i, c] of rot.entries()) {
    for (const o of casas) if (bate(c, o)) ruim.push(`rótulo ${c.de} em cima do cartão ${o.de}`);
    for (const o of rot.slice(0, i)) if (bate(c, o)) ruim.push(`rótulos ${c.de} e ${o.de} um no outro`);
  }
  if (rot.length !== d.ligas.filter((l) => l.rotulo).length) ruim.push(`${d.ligas.filter((l) => l.rotulo).length - rot.length} rótulos sem lugar`);
  for (let i = 0, y = -1; i < d.papeis.length; i++) { const r = cx.get(`raia:${d.papeis[i].id}`); if (r.y <= y) ruim.push('raias uma na outra'); y = r.y + r.h; }
  conta.desenhos++; conta.passos += casas.length; conta.fios += z.fios.length; conta.rotulos += rot.length;
  ok(!ruim.length, `${nome}: ${ruim.length} problemas: ${[...new Set(ruim)].slice(0, 4).join(' · ')}`); return z;
}

/* ---------- conteúdo inventado ---------- */
const MANUT = lerTexto(`# Manutenção de equipamento: do aviso à entrega
Subtítulo: da foto do defeito até a máquina ligar
Papéis:
- Supervisor (web) {azul}
- Planejador (web) {laranja}
- Técnico (celular) {verde}
- Sistema (automático) {petroleo}

## Entender o aviso
Certo: O defeito tem nome e foto.
- abre [Sistema] Mostra o aviso na lista // Atualiza sozinho
- some [Sistema] (erro) Aviso sem foto volta para quem mandou
- acha [Supervisor] Abre o aviso e vê a foto do defeito

## Planejar
Certo: O plano tem peça, prazo e ferramenta.
- busca [Planejador] Procura se a tarefa já existe
- cria [Planejador] *Criar tarefa* Modelo › lista de peças // Uma para cada peça
- grava [Sistema] Guarda a tarefa, ainda sem dono

## Executar
Certo: A máquina ligou e o teste passou.
- indica [Planejador] Escolhe o técnico
- faz [Técnico] Executa e conclui // Anota as horas
- testa [Técnico] Liga o equipamento e testa
- trava [Técnico] Registra a peça em falta
- fim [Sistema] (fim) Equipamento liberado

Ligações:
abre x> some
abre -> acha
acha -> busca
busca -> cria
busca ~> indica: já existe
cria -> grava
grava -> indica
indica -> faz
faz ~> trava: falta peça
trava -> faz
faz -> testa
testa -> fim`).dados;
const zm = conferir(MANUT, 'manutenção'), zp = conferir(normJornada(JORNADA_PADRAO), 'padrão');
igual(normJornada(JORNADA_PADRAO), JORNADA_PADRAO, 'a jornada nova já nasce limpa');
{ // o jeito das referências
  const l = zm.lugares, c = (id) => zm.caixas.find((x) => x.id === `passo:${id}`), f = (de, para) => zm.fios.find((x) => x.de === de && x.para === para);
  ok(l.some.lin === 0 && l.some.col === l.abre.col + 1, 'o erro da própria raia fica ao lado'); ok(l.abre.col === l.acha.col && f('abre', 'acha').pontos.length === 2, 'quem passa para outra raia sobe reto');
  ok(l.trava.lin === l.faz.lin + 1 && l.trava.col === l.faz.col && f('faz', 'trava').pontos.length === 2 && f('trava', 'faz').pontos.length === 2, 'o desvio que volta fica embaixo, com ida e volta retas');
  ok(l.busca.lin === 0 && l.cria.lin === 0 && f('busca', 'indica').pontos.length === 4 && f('busca', 'indica').pontos[1][1] < Math.min(c('cria').y, c('busca').y), 'o atalho passa por cima do passo do meio');
  ok(c('cria').h > c('busca').h, 'cartão com mais texto é mais alto'); ok(zm.fios.every((x) => (x.tipo === 'principal') === !x.tracejado), 'só o caminho principal é cheio'); ok(zm.legenda.length === 3 && zp.legenda.length === 2, 'a legenda diz o que há');
  const h = zm.caixas.filter((x) => x.tipo === 'raia').map((x) => x.h); ok(h[2] > h[0], 'a raia com duas linhas é mais alta');
}
for (const a of process.argv.slice(2)) { const z = conferir(normJornada(JSON.parse(fs.readFileSync(a, 'utf8'))), a.split('/').pop()); console.log(a.split('/').pop(), z.w, z.h); }

/* ---------- sorteadas, sempre as mesmas ---------- */
const dado = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const PAL = 'confere o pedido e avisa a loja quando falta item no estoque antes de fechar caixa entrega cliente documento assinatura responsável programação anticonstitucionalmente'.split(' ');
function sorteia(semente, { passos, fases, papeis, ligas, fixos = 0, longe = 0.1 }) {
  const r = dado(semente), q = (k) => Math.floor(r() * k), frase = (a, b) => Array.from({ length: a + q(b) }, () => PAL[q(PAL.length)]).join(' ');
  const F = Array.from({ length: fases }, (_, i) => ({ id: `f${i}`, t: frase(1, 4), ...(r() < 0.7 ? { certo: frase(3, 14) } : {}) })), R = Array.from({ length: papeis }, (_, i) => ({ id: `r${i}`, t: frase(1, 2), ...(r() < 0.5 ? { sub: frase(1, 2) } : {}) }));
  const P = Array.from({ length: passos }, (_, i) => ({ id: `p${i}`, fase: `f${Math.min(fases - 1, Math.floor((i / passos) * fases))}`, papel: `r${q(papeis)}`, t: frase(2, 12), ...(r() < 0.3 ? { nome: frase(1, 3) } : {}), ...(r() < 0.5 ? { sub: frase(2, 8) } : {}), ...(r() < 0.12 ? { tipo: 'erro' } : r() < 0.05 ? { tipo: 'fim' } : {}), ...(r() < fixos ? { col: q(4), lin: q(3) } : {}) }));
  const L = Array.from({ length: ligas }, (_, i) => { const de = q(passos), para = r() < longe ? q(passos) : Math.max(0, Math.min(passos - 1, de + (r() < 0.15 ? -1 - q(4) : 1 + q(3)))); return { id: `l${i}`, de: `p${de}`, para: `p${para}`, ...(r() < 0.2 ? { tipo: 'alternativo' } : r() < 0.2 ? { tipo: 'erro' } : {}), ...(r() < 0.35 ? { rotulo: frase(1, 3).slice(0, 40) } : {}) }; });
  return normJornada({ titulo: frase(3, 5), fases: F, papeis: R, passos: P, ligas: L });
}
for (let s = 1; s <= 160; s++) conferir(sorteia(s, { passos: 4 + (s % 30), fases: 1 + (s % 6), papeis: 1 + (s % 5), ligas: 3 + Math.round((s % 30) * 1.2), fixos: s % 4 ? 0 : 0.25 }), `sorteada ${s}`);
for (let s = 201; s <= 230; s++) conferir(sorteia(s, { passos: 12, fases: 3, papeis: 3, ligas: 45, longe: 1 }), `muitas ligações ${s}`);
for (let s = 301; s <= 306; s++) conferir(sorteia(s, { passos: 200, fases: 12, papeis: 6, ligas: 260, longe: 0.04 }), `duzentos passos ${s}`);
{ // tudo saindo de um só, tudo chegando em um só, um círculo e casos vazios
  const base = (k, L) => normJornada({ titulo: 'x', fases: [{ id: 'a', t: 'A' }, { id: 'b', t: 'B' }], papeis: [{ id: 'r', t: 'R' }, { id: 's', t: 'S' }], passos: Array.from({ length: k }, (_, i) => ({ id: `p${i}`, fase: i % 2 ? 'b' : 'a', papel: i % 3 ? 'r' : 's', t: `Passo ${i}` })), ligas: L });
  conferir(base(26, Array.from({ length: 25 }, (_, i) => ({ de: 'p0', para: `p${i + 1}`, rotulo: `vai ${i}` }))), 'um para todos'); conferir(base(26, Array.from({ length: 25 }, (_, i) => ({ de: `p${i + 1}`, para: 'p0' }))), 'todos para um');
  conferir(base(8, Array.from({ length: 8 }, (_, i) => ({ de: `p${i}`, para: `p${(i + 1) % 8}`, rotulo: 'segue' }))), 'círculo');
  conferir(normJornada({}), 'vazia'); conferir(normJornada({ passos: Array.from({ length: 200 }, (_, i) => ({ t: `Passo ${i}` })) }), 'duzentos soltos numa fase só');
  conferir(normJornada({ titulo: 'A'.repeat(160), fases: [{ t: 'W'.repeat(60), certo: 'W'.repeat(240) }], papeis: [{ t: 'W'.repeat(40), sub: '漢字'.repeat(30) }], passos: [{ id: 'a', t: '😀'.repeat(100), nome: 'W'.repeat(60), sub: 'ﷺ'.repeat(50) }, { id: 'b', t: 'https://exemplo.test/um/endereco/que/nao/tem/espaco/nenhum', tipo: 'fim' }], ligas: [{ de: 'a', para: 'b', rotulo: 'W'.repeat(40) }] }), 'texto sem espaço');
}
{ // igual sempre, e rápido
  const g = sorteia(777, { passos: 200, fases: 12, papeis: 6, ligas: 260, longe: 0.04 }), a = JSON.stringify(desenhar(g)); ok(a === JSON.stringify(desenhar(structuredClone(g))), 'o mesmo dado dá o mesmo desenho');
  const medir = (d) => { const t = []; for (let i = 0; i < 15; i++) { const t0 = performance.now(); desenhar(d); t.push(performance.now() - t0); } return t.sort((x, y) => x - y)[7]; };
  const t200 = medir(g), t10 = medir(MANUT); ok(t200 < 120, `200 passos em ${t200.toFixed(1)} ms`); console.log(`tempo no meio de 15: 200 passos e ${g.ligas.length} ligações ${t200.toFixed(1)} ms · ${MANUT.passos.length} passos ${t10.toFixed(1)} ms`);
}

/* ---------- letra ---------- */
ok(Math.abs(largura('Entra e confere', 13, 400) - 96.5) < 8 && largura('WWW', 13, 700) > largura('iii', 13, 700) * 2, 'larguras de letra plausíveis');
ok(quebrar('Catálogo da oficina › bomba › revisão', 120, 13).every((l) => !l.startsWith('›')), 'sinal solto não começa linha'); igual(quebrar('  ', 100, 13), [], 'texto vazio não tem linha');
ok(quebrar('a'.repeat(90), 100, 13).every((l) => largura(l, 13) <= 100) && quebrar('a'.repeat(90), 100, 13).join('') === 'a'.repeat(90), 'palavra enorme parte sem perder letra');

/* ---------- o que chega de fora ---------- */
for (const v of [undefined, null, 1, 'x', [], [1], { fases: 'a', papeis: {}, passos: [null, 1, 'x', []], ligas: [null] }, { passos: [{ col: NaN, lin: 1e9, tipo: {}, t: {} }], fases: [{ t: 5 }] }, { fases: [{ id: {} }], cor: '__proto__' }]) { let d; try { d = normJornada(v); desenhar(d); } catch (e) { ok(false, `lançou com ${JSON.stringify(v)}: ${e.message}`); continue; } ok(d.fases.length > 0 && d.papeis.length > 0 && d.passos.every((p) => d.fases.some((f) => f.id === p.fase) && d.papeis.some((r) => r.id === p.papel)), `válida com ${JSON.stringify(v)}`); igual(normJornada(d), d, 'limpar duas vezes não muda'); }
{
  const d = normJornada({ fases: Array.from({ length: 50 }, () => ({ id: 'x', t: 'y'.repeat(999) })), papeis: Array.from({ length: 50 }, () => ({ t: 'P' })), passos: Array.from({ length: 500 }, (_, i) => ({ id: `p${i}`, t: 'z'.repeat(9999) })), ligas: Array.from({ length: 900 }, (_, i) => ({ de: `p${i % 199}`, para: `p${(i * 7) % 230}`, rotulo: String(i) })) });
  igual([d.fases.length, d.papeis.length, d.passos.length, d.ligas.length <= TETO.ligas], [24, 16, 200, true], 'tetos'); ok(new Set(d.fases.map((f) => f.id)).size === 24, 'ids únicos'); ok(d.fases[0].t.length === 60 && d.passos[0].t.length === 240, 'texto no tamanho'); ok(d.ligas.every((l) => d.passos.some((p) => p.id === l.de) && d.passos.some((p) => p.id === l.para) && l.de !== l.para), 'ligação só entre passos que existem');
  igual(normJornada({ fases: [{ id: 'a', t: 'Receber' }], papeis: [{ id: 'z', t: 'Loja' }, { id: 'q', t: 'Estoque' }], passos: [{ id: 1, fase: 'receber', papel: 'ESTOQUE', t: 'x' }, { id: 2, t: 'y' }], ligas: [{ de: 1, para: 2 }] }).passos[0], { id: '1', fase: 'a', papel: 'q', t: 'x' }, 'aceita o nome no lugar do id');
  const svg = desenhoSvg(desenhar(normJornada({ titulo: '<script>alert(1)</script>', passos: [{ t: '"><img src=x onerror=1>' }] }))); ok(!/<script|<img/i.test(svg), 'texto nunca vira marcação'); igual(normJornada({ opacity: 50, locked: true, onClick: 'x', style: {} }), { ...normJornada({}), opacity: 50, locked: true }, 'só passa estilo conhecido');
}

/* ---------- edição ---------- */
{
  const antes = JSON.stringify(MANUT), ids = (d, l = 'passos') => d[l].map((x) => x.id);
  const a = acrescentarPasso(MANUT, { t: 'Avisa a equipe' }, 'faz', 'alternativo'); ok(a.dados.ligas.some((l) => l.de === 'faz' && l.para === a.id && l.tipo === 'alternativo') && ids(a.dados)[ids(MANUT).indexOf('faz') + 1] === a.id, 'passo novo nasce depois do outro e ligado');
  const m = moverPasso(MANUT, 'cria', { fase: MANUT.fases[2].id, papel: MANUT.papeis[2].id, col: 2, lin: 1 }), zz = conferir(m, 'movida'); igual(zz.lugares.cria, { fase: m.fases[2].id, papel: m.papeis[2].id, col: 2, lin: 1 }, 'o passo fica onde a pessoa soltou');
  const m2 = moverPasso(m, 'trava', { col: 2, lin: 1 }); ok(m2.passos.find((p) => p.id === 'cria').col === undefined && desenhar(m2).lugares.trava.col === 2, 'quem chega fica com a casa'); ok(soltarLugar(m2).passos.every((p) => p.col === undefined && p.lin === undefined), 'soltar todos');
  igual(tirar(MANUT, 'passos', 'cria').ligas.filter((l) => l.de === 'busca').map((l) => l.para), ['grava', 'indica'], 'tirar o do meio liga as pontas'); ok(tirar(MANUT, 'fases', MANUT.fases[1].id).passos.length === MANUT.passos.length, 'tirar fase não perde passo'); ok(tirar(normJornada({}), 'fases', 'f1').fases.length === 1, 'a última fase fica');
  const l = ligar(MANUT, 'busca', 'cria', 'erro', 'não'); ok(l.dados.ligas.length === MANUT.ligas.length && l.dados.ligas.find((x) => x.id === l.id).rotulo === 'não', 'ligar de novo muda a mesma'); igual([ligar(MANUT, 'busca', 'busca').id, ligar(MANUT, 'busca', 'nada').id], ['', ''], 'ligação impossível não entra');
  const i = inserirNaLiga(MANUT, MANUT.ligas[3].id); ok(i.dados.ligas.some((x) => x.de === 'busca' && x.para === i.id) && i.dados.ligas.some((x) => x.de === i.id && x.para === 'cria') && !i.dados.ligas.some((x) => x.de === 'busca' && x.para === 'cria'), 'passo no meio da ligação');
  igual(ids(reordenar(MANUT, 'fases', MANUT.fases[2].id, 0), 'fases'), [MANUT.fases[2].id, MANUT.fases[0].id, MANUT.fases[1].id], 'reordenar'); ok(editar(MANUT, 'passos', 'fim', { tipo: 'passo', sub: '' }).passos.at(-1).tipo === undefined, 'editar tira o campo'); ok(acrescentarFase(MANUT, 'Nova', MANUT.fases[0].id).dados.fases[1].t === 'Nova', 'fase no meio');
  ok(!MANUT.papeis.map((p) => p.cor).includes(acrescentarPapel(MANUT).dados.papeis.at(-1).cor), 'papel novo ganha cor que ainda não há'); ok(JSON.stringify(MANUT) === antes, 'nenhuma operação mexe no dado de antes');
  let c = normJornada({}); while (acrescentarFase(c).id) c = acrescentarFase(c).dados; ok(c.fases.length === TETO.fases, 'acrescentar para no teto');
}

/* ---------- texto ida e volta ---------- */
const semId = (d) => { const f = new Map(d.fases.map((x, i) => [x.id, i])), r = new Map(d.papeis.map((x, i) => [x.id, i])); return { ...d, fases: d.fases.map(({ id, ...x }) => x), papeis: d.papeis.map(({ id, ...x }) => x), passos: d.passos.map((p) => ({ ...p, fase: f.get(p.fase), papel: r.get(p.papel) })).sort((a, b) => a.fase - b.fase), ligas: d.ligas.map(({ id, ...x }) => x) }; };
const chaves = (v) => (Array.isArray(v) ? v.map(chaves) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, chaves(v[k])])) : v);
const volta = (d, m) => { const { dados, avisos } = lerTexto(textoDaJornada(d)); igual(chaves(semId(dados)), chaves(semId(d)), `ida e volta: ${m}`); igual(avisos, [], `sem aviso: ${m}`); igual(chaves(lerTexto(textoDaJornada(d), d).dados.ligas), chaves(d.ligas), `mesmos ids: ${m}`); };
volta(MANUT, 'manutenção'); volta(normJornada(JORNADA_PADRAO), 'padrão'); volta(normJornada({}), 'vazia'); for (let s = 401; s < 440; s++) volta(sorteia(s, { passos: 3 + (s % 12), fases: 1 + (s % 4), papeis: 1 + (s % 4), ligas: s % 14, fixos: 0.2 }), `sorteada ${s}`);
{
  const r = dado(9), SUJO = ['*', '**', '//', ' // ', '(erro)', '(fim)', '[x]', ']', '[', '{azul}', '\\', '\\\\', ':', ': ', '->', 'x>', '#', '##', '-', '- ', '@1,2', '1 · ', '2. ', 'https://a.b/c', 'Certo:', 'Papéis:', '#1', 'á', 'a', ' ', '(', ')', '```'], s = () => Array.from({ length: 1 + Math.floor(r() * 5) }, () => SUJO[Math.floor(r() * SUJO.length)]).join('');
  for (let i = 0; i < 400; i++) volta(normJornada({ titulo: s(), sub: s(), certo: s(), legenda: r() < 0.5, numeros: r() < 0.5 ? false : undefined, cor: CORES_JORNADA[i % 8], fases: [{ id: 'a', t: s(), certo: s() }, { id: 'b', t: s() }], papeis: [{ id: 'r', t: s(), sub: s(), cor: 'rosa' }, { id: 's', t: s() }], passos: [{ id: 'p', fase: 'a', papel: 'r', t: s(), nome: s(), sub: s(), tipo: 'erro' }, { id: 'q', fase: 'b', papel: 's', t: s(), col: 2, lin: 1 }], ligas: [{ de: 'p', para: 'q', rotulo: s() }] }), `símbolos ${i}`);
  const f = lerTexto(FORMATO_JORNADA); igual([f.avisos, f.dados.fases.length, f.dados.passos.map((p) => p.tipo ?? ''), f.dados.passos[0].nome, f.dados.ligas.map((l) => l.tipo ?? '')], [[], 2, ['', 'erro', 'fim'], 'Confere', ['', 'erro']], 'o exemplo do formato é lido');
  const mao = lerTexto('Admissão de pessoa\n\nFase 1: Escolher\n- RH: separa os currículos\n- [Gestor] conversa com a pessoa\n## Contratar\n1. [RH] assina o contrato // em papel\n'); igual([mao.dados.titulo, mao.dados.fases.map((x) => x.t), mao.dados.papeis.map((x) => x.t), mao.dados.ligas.length], ['Admissão de pessoa', ['Escolher', 'Contratar'], ['Papel', 'Gestor', 'RH'], 2], 'texto à mão, sem código nem ligação, vira um caminho em ordem');
  const ia = lerTexto('Aqui está:\n```\n# T\nPapéis:\n- Loja\n## A\n- a [Loja] Um\n- b [Loja] Dois\n  -> a: volta\nLigações:\nUm -> Dois\na -> nada\n```\nPronto.'); igual([ia.dados.ligas.map((l) => [l.de, l.para]), ia.avisos], [[['b', 'a'], ['a', 'b']], ['Linha 10: não achei o passo "nada".']], 'resposta de IA dentro de cerca, ligação pelo texto e aviso com a linha');
  igual(lerTexto('```json\n' + JSON.stringify(MANUT) + '\n```').dados, MANUT, 'JSON também serve'); for (const x of [undefined, null, '', '###', '- ', '->', '{', 'x'.repeat(300000)]) { let e; try { desenhar(lerTexto(x).dados); } catch (z) { e = z.message; } ok(!e, `ler ${String(x).slice(0, 8)}: ${e}`); }
}

/* ---------- o que chega torto de fora ---------- */
{ // cada linha maldosa é lida depressa: nenhuma busca volta atrás letra por letra
  const E = ' '.repeat(60000), MAUS = { papel: `Papéis:\n- a${E}(b`, papelAberto: `Papéis:\n- a${'('.repeat(60000)}`, cor: `Papéis:\n- a${E}{azul`, titulo: `# a${E}#`, fase: `## a${E}·`, passo: `## A\n- a [b]${E}(`, miuda: `## A\n- a${E}/`, liga: `Ligações:\na${E}->`, cerca: '```'.repeat(20000), linhas: '- \n'.repeat(60000), certo: `## A\nCerto:${E}x${E}:` };
  for (const [k, t] of Object.entries(MAUS)) { const i = performance.now(); let e = ''; try { lerTexto(t); } catch (x) { e = x.message; } const ms = performance.now() - i; ok(!e && ms < 700, `texto maldoso "${k}": ${ms.toFixed(0)} ms ${e}`); }
}
{ // de, para e id: só texto ou número vale, e nada derruba a leitura
  const P = [{ id: 'p1', t: 'Um' }, { id: 'p2', t: 'Dois' }], le = (ligas) => { try { return normJornada({ passos: P, ligas }).ligas.length; } catch (e) { return e.message; } };
  for (const x of [{ toString: null }, { toString: 1, valueOf: null }, Object.create(null), [], ['p1'], true, null, undefined, NaN, () => 'p1']) { igual(le([{ de: x, para: 'p2' }]), 0, `"de" ${typeof x} não vale`); igual(le([{ de: 'p1', para: x }]), 0, `"para" ${typeof x} não vale`); }
  igual(le([{ de: 'p1', para: 'p2' }]), 1, 'texto vale'); igual(normJornada({ passos: [{ id: 1, t: 'a' }, { id: 2, t: 'b' }], ligas: [{ de: 1, para: 2 }] }).ligas.length, 1, 'número também');
  const L = 'x'.repeat(95), g = normJornada({ fases: [{ id: `${L}f`, t: 'F' }, { id: 'outra', t: 'G' }], papeis: [{ id: 'r0', t: 'Q' }, { id: `${L}r`, t: 'R' }], passos: [{ id: `${L}a`.slice(5), fase: `${L}f`, papel: `${L}r`, t: 'a' }, { id: 'b', fase: 'outra', papel: 'r0', t: 'b' }], ligas: [{ de: `${L}a`.slice(5), para: 'b' }] });
  igual([g.ligas.length, g.passos[0].fase === g.fases[0].id, g.passos[0].papel === g.papeis[1].id, g.passos[0].id.length <= 80], [1, true, true, true], 'id comprido é cortado do mesmo jeito nos dois lados');
}
{ // o caminho alternativo segue para a frente dentro da fase, mesmo ganhando coluna; só a recusa pode voltar
  const J = (extra) => normJornada({ titulo: 'Conserto sem ordem', fases: [{ id: 'a', t: 'Achar' }, { id: 'b', t: 'Examinar' }, { id: 'c', t: 'Pedir' }], papeis: ['Chefe', 'Perito', 'Oficina', 'Sistema', 'Compras'].map((t, i) => ({ id: `r${i}`, t })),
    passos: [{ id: 'acha', fase: 'a', papel: 'r0', t: 'Acha a máquina' }, { id: 'cria', fase: 'b', papel: 'r0', t: 'Cria a ficha' }, { id: 'faz', fase: 'b', papel: 'r1', t: 'Faz o exame' }, { id: 'le', fase: 'b', papel: 'r0', t: 'Lê o resultado' }, { id: 'abre', fase: 'b', papel: 'r4', t: 'Abre a ordem' }, { id: 'junta', fase: 'b', papel: 'r3', t: 'Junta a ficha' }, { id: 'pede', fase: 'c', papel: 'r0', t: 'Pede a peça' }],
    ligas: [{ de: 'acha', para: 'cria' }, { de: 'cria', para: 'faz' }, { de: 'faz', para: 'le' }, { de: 'le', para: 'pede' }, { de: 'faz', para: 'abre', tipo: 'alternativo', rotulo: 'depois' }, { de: 'abre', para: 'junta' }, ...extra] });
  const z = desenhar(J([])), col = (i) => z.lugares[i].col; ok(col('abre') >= col('faz') && col('junta') >= col('abre') && col('le') >= col('faz'), `nenhum passo fica antes de quem o chama: ${['cria', 'faz', 'le', 'abre', 'junta'].map(col)}`);
}

/* ---------- cores ---------- */
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const [nome, P] of [['clara', PALETA_CLARA], ['escura', PALETA_ESCURA]]) {
  for (const c of CORES_JORNADA) { for (const t of ['forte', 'fase']) ok(contraste(P.claro, P[`${c}.${t}`]) >= 4.5, `${nome}: letra em ${c}.${t} ${contraste(P.claro, P[`${c}.${t}`]).toFixed(2)}`); ok(contraste(P.fio, P[`${c}.fraco`]) >= 4.5 && contraste(P['erro.borda'], P[`${c}.fraco`]) >= 3 && contraste(P[`${c}.borda`], P[`${c}.fraco`]) >= 2.5, `${nome}: fio e borda na raia ${c}`); }
  for (const [a, b] of [['tinta', 'cartao'], ['suave', 'cartao'], ['tinta', 'erro.fraco'], ['suave', 'erro.fraco'], ['suave', 'folha'], ['erro', 'folha'], ['tinta', 'certo.fraco'], ['claro', 'certo']]) ok(contraste(P[a], P[b]) >= 4.5, `${nome}: ${a} em ${b} ${contraste(P[a], P[b]).toFixed(2)}`);
}
console.log(`desenhos ${conta.desenhos} · passos ${conta.passos} · fios ${conta.fios} · rótulos ${conta.rotulos} (${conta.sobreFio} por cima de fio alheio) · cruzamentos ${conta.cruzamentos}`);
console.log(erros.length ? `jornada: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `jornada: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
