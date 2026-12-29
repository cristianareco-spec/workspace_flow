// Jornada (0.48): "Soltar em peças". As formas ficam com a medida e a letra do desenho, e cada ligação solta guarda o caminho do motor:
// nenhuma passa por cima de uma forma alheia nem anda em cima de outra. Também o que chega de fora nesses campos e as saídas das peças.
// Uso: node --experimental-strip-types --no-warnings tests/jornada-pecas-0.48.mjs · com arquivos .json na linha, confere também essas jornadas.
import fs from 'node:fs'; import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, prox) { try { return prox(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return prox(s + '.ts', c); throw e; } } });
const M = (f) => import(new URL(`../src/${f}`, import.meta.url).href);
const { CORES_JORNADA, normJornada } = await M('data/jornada.ts'), { desenhar } = await M('data/jornadaDesenho.ts'), { caminhoPreso, pontoEm, pontosOk } = await M('data/formas.ts'), { emPecas } = await M('screens/canvas/jornadaPecas.ts');
const { higienizar } = await M('data/manualHtml.ts'), { CORES_CLARAS, formasDoQuadro } = await M('data/quadroFormas.ts'), { pptxDe } = await M('data/pptx.ts'), { pdfDe } = await M('data/pdfVetor.ts');
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c && erros.length < 40) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)?.slice(0, 300)} ≠ ${JSON.stringify(b)?.slice(0, 300)}`);

/* ---------- as peças contra o desenho ---------- */
const encaixe = (f, l) => (l === 't' ? [f.x + f.w / 2, f.y] : l === 'b' ? [f.x + f.w / 2, f.y + f.h] : l === 'l' ? [f.x, f.y + f.h / 2] : [f.x + f.w, f.y + f.h / 2]);
let ligadas = 0;
function conferir(d, nome, { escala = 1, em = [40, 70] } = {}) {
  const z = desenhar(d), k = Math.max(1, escala), { nodes, edges } = emPecas(d, z, { position: { x: em[0], y: em[1] } }, escala), ruim = [], ret = (x) => ({ id: x.id, x: x.position.x, y: x.position.y, w: x.width, h: x.height ?? 0, d: x.data });
  const formas = nodes.filter((x) => x.type === 'shape').map(ret), de = new Map(formas.map((f) => [f.id, f])), naoRaia = formas.filter((f) => f.d.opacity !== 60);
  // medida: toda caixa do desenho é uma forma do mesmo tamanho, no mesmo lugar
  for (const c of z.caixas) if (c.tipo !== 'rotulo' && !formas.some((f) => Math.abs(f.x - em[0] - c.x * k) < 0.02 && Math.abs(f.y - em[1] - c.y * k) < 0.02 && Math.abs(f.w - c.w * k) < 0.02 && Math.abs(f.h - c.h * k) < 0.02)) ruim.push(`${c.id} saiu do lugar`);
  const caminhos = edges.map((e, i) => {
    const f = z.fios[i], s = encaixe(de.get(e.source), e.sourceHandle), t = encaixe(de.get(e.target), e.targetHandle), c = caminhoPreso(e.data.pontos, s, t, e.sourceHandle, e.targetHandle); ligadas++;
    if (!c) { ruim.push(`ligação ${f.id} perdeu o caminho`); return []; }
    if (c.length !== f.pontos.length || c.some(([x, y], j) => Math.abs(x - em[0] - f.pontos[j][0] * k) > 0.1 || Math.abs(y - em[1] - f.pontos[j][1] * k) > 0.1)) ruim.push(`ligação ${f.id} mudou de caminho`);
    return c;
  });
  caminhos.forEach((c, i) => {
    const e = edges[i]; for (let j = 1; j < c.length; j++) {
      const [ax, bx] = [c[j - 1][0], c[j][0]].sort((a, b) => a - b), [ay, by] = [c[j - 1][1], c[j][1]].sort((a, b) => a - b);
      for (const f of naoRaia) if (f.id !== e.source && f.id !== e.target && bx > f.x + 0.5 && ax < f.x + f.w - 0.5 && by > f.y + 0.5 && ay < f.y + f.h - 0.5) ruim.push(`ligação ${i} passa por cima de "${f.d.text}"`);
      // duas ligações só dividem o mesmo traço quando saem ou chegam no mesmo cartão
      for (let o = i + 1; o < caminhos.length; o++) { const g = edges[o]; if ([g.source, g.target].some((x) => x === e.source || x === e.target)) continue; for (let q = 1; q < caminhos[o].length; q++) {
        const [cx, dx] = [caminhos[o][q - 1][0], caminhos[o][q][0]].sort((a, b) => a - b), [cy, dy] = [caminhos[o][q - 1][1], caminhos[o][q][1]].sort((a, b) => a - b), vert = bx - ax < 0.1 && dx - cx < 0.1 && Math.abs(ax - cx) < 1.5, hor = by - ay < 0.1 && dy - cy < 0.1 && Math.abs(ay - cy) < 1.5;
        if ((vert && Math.min(by, dy) - Math.max(ay, cy) > 4) || (hor && Math.min(bx, dx) - Math.max(ax, cx) > 4)) ruim.push(`ligação ${i} anda em cima da ${o}`);
      } }
    }
    const r = z.caixas.find((x) => x.tipo === 'rotulo' && x.de === z.fios[i].id); if (r && c.length) { const [x, y] = pontoEm(c, e.data.em); if (Math.hypot(x - em[0] - (r.x + r.w / 2) * k, y - em[1] - (r.y + r.h / 2) * k) > 14 * k) ruim.push(`rótulo "${e.data.label}" longe do lugar`); }
  });
  ok(!ruim.length, `${nome}: ${ruim.slice(0, 3).join('; ')}`); return { d, z, nodes, edges, formas };
}
const dado = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
function sorteia(s, passos, ligas) {
  const r = dado(s * 77 + 5), q = (k) => Math.floor(r() * k), PAL = 'separa confere pedido cliente caixa entrega nota estoque avisa prazo assina recebe'.split(' '), frase = (a) => Array.from({ length: 1 + q(a) }, () => PAL[q(PAL.length)]).join(' '), F = 1 + q(5), R = 1 + q(5);
  return normJornada({ titulo: frase(4), sub: frase(5), cor: CORES_JORNADA[s % 8], fases: Array.from({ length: F }, (_, i) => ({ id: `f${i}`, t: frase(3), certo: frase(12) })), papeis: Array.from({ length: R }, (_, i) => ({ id: `r${i}`, t: frase(2), sub: frase(2) })),
    passos: Array.from({ length: passos }, (_, i) => ({ id: `p${i}`, fase: `f${Math.floor((i / passos) * F)}`, papel: `r${q(R)}`, t: frase(9), ...(r() < 0.3 ? { nome: frase(2) } : {}), ...(r() < 0.4 ? { sub: frase(5) } : {}), ...(r() < 0.15 ? { tipo: 'erro' } : r() < 0.1 ? { tipo: 'fim' } : {}) })),
    ligas: Array.from({ length: ligas }, () => ({ de: `p${q(passos)}`, para: `p${q(passos)}`, ...(r() < 0.3 ? { tipo: 'alternativo' } : r() < 0.2 ? { tipo: 'erro' } : {}), ...(r() < 0.4 ? { rotulo: frase(2) } : {}) })) });
}
for (let s = 1; s <= 120; s++) conferir(sorteia(s, 4 + (s % 24), 3 + (s % 26)), `sorteada ${s}`, { escala: [0.5, 1, 1.7][s % 3] });
for (const a of process.argv.slice(2).filter((x) => x.endsWith('.json'))) conferir(normJornada(JSON.parse(fs.readFileSync(a, 'utf8'))), a.split('/').pop());

/* ---------- a ida e a volta entre dois passos, e o desvio que passa atrás de outro cartão ---------- */
const D = normJornada({ titulo: 'Conserto', fases: [{ id: 'a', t: 'Receber', certo: 'Curto' }, { id: 'b', t: 'Consertar', certo: 'A máquina liga, o cliente viu e assinou, e a peça trocada voltou para o estoque com a etiqueta.' }], papeis: [{ id: 'r', t: 'Oficina', cor: 'petroleo' }, { id: 's', t: 'Cliente', sub: 'no balcão', cor: 'verde' }],
  passos: [{ id: 'p', fase: 'a', papel: 'r', t: 'Confere a máquina', nome: 'Entrada', sub: 'Com foto' }, { id: 'q', fase: 'a', papel: 'r', t: 'Pede a peça', tipo: 'erro' }, { id: 'u', fase: 'b', papel: 'r', t: 'Troca a peça' }, { id: 'v', fase: 'b', papel: 's', t: 'Leva a máquina', tipo: 'fim' }],
  ligas: [{ de: 'p', para: 'q', tipo: 'erro', rotulo: 'falta peça' }, { de: 'q', para: 'p' }, { de: 'p', para: 'u' }, { de: 'u', para: 'v' }, { de: 'q', para: 'u', tipo: 'alternativo', rotulo: 'chegou' }] });
{
  const { formas, nodes, edges, z } = conferir(D, 'conserto'), f = (t) => formas.find((x) => x.d.text === t), so = (o, ...k) => k.map((c) => o.d[c]);
  igual(so(f('1 · Receber'), 'shape', 'fill', 'negrito', 'color'), ['seta', 'forte', true, 'azul'], 'a primeira fase é seta cheia'); igual(so(f('2 · Consertar'), 'shape', 'fill'), ['divisa', 'forte'], 'e a seguinte encaixa nela');
  igual(so(f('Oficina'), 'color', 'fill'), ['petroleo', 'forte'], 'petróleo é petróleo, em cor cheia'); igual(so(f('Cliente'), 'color', 'fill', 'sub'), ['verde', 'forte', 'no balcão'], 'o papel com o detalhe'); igual(so(f('Leva a máquina'), 'shape', 'fill', 'color'), ['pill', 'forte', 'verde'], 'o fim, na cor do papel');
  igual(so(f('Entrada\nConfere a máquina'), 'cabeca', 'sub', 'color'), [true, 'Com foto', 'branco'], 'o nome do passo em negrito, em cima do texto'); igual(f('Pede a peça').d.color, 'rosa', 'a recusa');
  const c = formas.filter((x) => x.d.text === 'Curto' || /^A máquina liga/.test(x.d.text)); ok(c.length === 2 && c[0].h === c[1].h && c[0].y === c[1].y, `as caixas do certo têm a mesma altura: ${c.map((x) => x.h)}`);
  igual([nodes.filter((x) => x.type === 'line').length, nodes.filter((x) => x.type === 'text').length], [z.legenda.length, z.legenda.length + 1], 'a legenda vira tracinho e nome, e não frase');
  ok(formas.every((x) => !x.d.text || x.d.letra >= 10), 'a letra é a do desenho'); ok(edges.filter((e) => e.data.label).every((e) => e.data.letra === 11 && e.data.em >= 0 && e.data.em <= 1), 'o rótulo leva letra e lugar');
  // mudou uma peça de lugar: o caminho acompanha, e quando não serve mais, a rota volta a ser a automática
  const e = edges.at(-2), a = formas.find((x) => x.id === e.source), b = formas.find((x) => x.id === e.target), anda = (dx, dy) => caminhoPreso(e.data.pontos, encaixe(a, e.sourceHandle), encaixe({ ...b, x: b.x + dx, y: b.y + dy }, e.targetHandle), e.sourceHandle, e.targetHandle);
  ok(anda(0, 60) && anda(0, 60).every(([x, y], i, l) => !i || Math.abs(x - l[i - 1][0]) < 1.1 || Math.abs(y - l[i - 1][1]) < 1.1), 'com a peça um pouco adiante, continua em ângulo reto'); igual(anda(0, -900), null, 'com a peça do outro lado, o caminho antigo não serve');
  for (const x of [null, 3, [], [[0, 0]], [[0, 0], [1, 'a']], [[0, 0], [NaN, 1]], [[0, 0], [1e9, 1]], Array(41).fill([0, 0])]) ok(!pontosOk(x) && caminhoPreso(x, [0, 0], [9, 9], 'r', 'l') === null, `caminho torto não serve: ${JSON.stringify(x)?.slice(0, 40)}`);
}

/* ---------- saídas das peças ---------- */
{
  const { nodes, edges } = conferir(D, 'saídas'), rota = (s, l, t) => [s, t], plano = (l) => l.map((x) => ({ id: x.id, type: x.type, data: x.data, x: x.position.x, y: x.position.y, w: x.width, h: x.height ?? 24 })), jornada = () => { throw new Error('não há jornada aqui'); }, folha = formasDoQuadro(plano(nodes), edges, jornada, rota), cheias = folha.pecas.filter((f) => f.k === 'forma' && Object.values(CORES_CLARAS.cor).some((c) => c.forte === f.fundo));
  ok(cheias.length >= 6, `fase, papel e fim saem em cor cheia: ${cheias.length}`); const z = await pptxDe(folha), p = await pdfDe(folha); ok(z.length > 2000 && p.length > 2000, 'PowerPoint e PDF saem');
  // cor e forma com nome de função do JavaScript não derrubam a saída
  for (const mau of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const ns = [{ id: 'a', type: 'shape', position: { x: 0, y: 0 }, width: 90, height: 60, data: { shape: mau, color: mau, ink: mau, fill: mau, size: mau, strokeStyle: mau, text: 'um' } }, { id: 'b', type: 'note', position: { x: 200, y: 0 }, width: 90, height: 60, data: { color: mau, text: 'dois' } }], es = [{ id: 'e', source: 'a', target: 'b', sourceHandle: 'r', targetHandle: 'l', data: { color: mau, head: mau, label: 'x' } }];
    let e = ''; try { const q = formasDoQuadro(plano(ns), es, jornada, rota); await pptxDe(q); await pdfDe(q); } catch (x) { e = x.message; } ok(!e, `cor "${mau}": ${e}`);
  }
}

/* ---------- o que chega de fora ---------- */
{
  const entra = (e, s = {}) => higienizar({ nodes: ['a', 'b'].map((id) => ({ id, type: 'shape', position: { x: 0, y: 0 }, data: { shape: 'seta', text: id, ...s } })), edges: [{ id: 'e', source: 'a', target: 'b', data: e }] }, new Set(['shape']));
  const bom = entra({ pontos: [[0, 0], [10, 0]], em: 0.4, letra: 11 }).edges[0].data; igual([bom.pontos, bom.em, bom.letra], [[[0, 0], [10, 0]], 0.4, 11], 'caminho certo entra');
  for (const pontos of ['x', [[0, 0], ['a', 1]], [[0, 0], [1e9, 0]], [[0, 0], { x: 1 }]]) igual(entra({ pontos }).edges[0].data.pontos, undefined, `caminho torto sai: ${JSON.stringify(pontos)}`);
  igual([entra({ em: 'x' }).edges[0].data.em, entra({ em: 9, letra: 9999 }).edges[0].data.letra, entra({}, { letra: 1e6 }).nodes[0].data.letra], [undefined, undefined, undefined], 'lugar e letra fora da medida saem');
}
console.log(`ligações soltas conferidas: ${ligadas}`); console.log(erros.length ? `jornada-pecas: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `jornada-pecas: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
