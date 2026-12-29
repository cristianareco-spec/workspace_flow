// Jornada (0.48): as saídas. PowerPoint (pacote, relações, encaixes e o caminho de cada seta refeito pela conta do Office), PDF com letra
// (aberto pelo pdf.js, com o texto copiado de volta), draw.io e Mermaid. Também o quadro com os elementos comuns, texto difícil e emoji.
// Uso: node --experimental-strip-types --no-warnings tests/jornada-saidas-0.48.mjs [pasta para guardar os arquivos] · com .json na linha, confere também essas jornadas.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DOMParser } from '@xmldom/xmldom';
import { getSmoothStepPath } from '@xyflow/system';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { lerCaminho, shapePath } from '../src/data/formas.ts';
import { JORNADA_PADRAO, normJornada } from '../src/data/jornada.ts';
import { desenhar } from '../src/data/jornadaDesenho.ts';
import { drawioDaJornada, mermaidDaJornada, textoMermaid } from '../src/data/jornadaSaida.ts';
import { pdfDe } from '../src/data/pdfVetor.ts';
import { paginaHtml, validarPacote } from '../src/data/manualHtml.ts';
import { conector, emendar, pptxDe, xml } from '../src/data/pptx.ts';
import { formasDaJornada, formasDoQuadro, limparPontos, soVetor } from '../src/data/quadroFormas.ts';

let n = 0; const erros = [], ok = (c, m) => { n++; if (!c && erros.length < 40) erros.push(m); }, conta = { jornadas: 0, conectores: 0, linhasPdf: 0 };
const pasta = process.argv.slice(2).find((a) => !a.endsWith('.json')), extras = process.argv.slice(2).filter((a) => a.endsWith('.json'));
const EMU = 9525, perto = (a, b, f = 1.5) => Math.abs(a - b) <= f;

/* ---------- ler de volta ---------- */
function abrirZip(b) {
  const fim = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), out = new Map(); let p = b.readUInt32LE(fim + 16);
  for (let i = 0; i < b.readUInt16LE(fim + 10); i++) {
    const met = b.readUInt16LE(p + 10), crc = b.readUInt32LE(p + 16), z = b.readUInt32LE(p + 20), cru = b.readUInt32LE(p + 24), ln = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42), nome = b.toString('utf8', p + 46, p + 46 + ln), ini = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), dado = b.subarray(ini, ini + z), c = met === 8 ? zlib.inflateRawSync(dado) : dado;
    ok(c.length === cru, `zip: tamanho de ${nome}`); if (zlib.crc32) ok(zlib.crc32(c) === crc, `zip: soma de ${nome}`); out.set(nome, c.toString('utf8')); p += 46 + ln + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
function lerXml(t, nome) { let ruim = ''; let d = null; try { d = new DOMParser({ onError: (nivel, m) => { ruim ||= `${nivel} ${m}`; } }).parseFromString(t, 'text/xml'); } catch (e) { ruim ||= String(e.message); } ok(d && !ruim, `${nome}: XML quebrado (${ruim.slice(0, 160)})`); return d; }
const els = (d, tag) => (d ? Array.from(d.getElementsByTagName(tag)) : []);
/** O caminho de um conector, refeito só com o que está escrito no arquivo: caixa, giro, espelho e ajustes. */
function caminho(c) {
  const x = els(c, 'a:xfrm')[0], off = els(x, 'a:off')[0], ext = els(x, 'a:ext')[0], w = +ext.getAttribute('cx'), h = +ext.getAttribute('cy'), g = els(c, 'a:prstGeom')[0].getAttribute('prst'), a = els(c, 'a:gd').map((q) => +q.getAttribute('fmla').slice(4) / 100000), k = +g.at(-1);
  const p = g.startsWith('straight') ? [[0, 0], [w, h]] : k === 2 ? [[0, 0], [w, 0], [w, h]] : k === 3 ? [[0, 0], [w * a[0], 0], [w * a[0], h], [w, h]] : k === 4 ? [[0, 0], [w * a[0], 0], [w * a[0], h * a[1]], [w, h * a[1]], [w, h]] : [[0, 0], [w * a[0], 0], [w * a[0], h * a[1]], [w * a[2], h * a[1]], [w * a[2], h], [w, h]];
  const giro = (+(x.getAttribute('rot') || 0) / 60000) * Math.PI / 180, ex = x.getAttribute('flipH') === '1' ? -1 : 1, ey = x.getAttribute('flipV') === '1' ? -1 : 1, cx = +off.getAttribute('x') + w / 2, cy = +off.getAttribute('y') + h / 2;
  return p.map(([u, v]) => { const a1 = (u - w / 2) * ex, b1 = (v - h / 2) * ey; return [(cx + a1 * Math.cos(giro) - b1 * Math.sin(giro)) / EMU, (cy + a1 * Math.sin(giro) + b1 * Math.cos(giro)) / EMU]; });
}
/** Onde fica o encaixe `i` de uma forma, em pixels. */
function encaixe(sp, i) {
  const o = els(sp, 'a:off')[0], e = els(sp, 'a:ext')[0], [x, y, w, h] = [o.getAttribute('x'), o.getAttribute('y'), e.getAttribute('cx'), e.getAttribute('cy')].map((v) => +v / EMU), prst = els(sp, 'a:prstGeom')[0]?.getAttribute('prst');
  const base = prst === 'ellipse' ? [[0.5, 0], [0.15, 0.15], [0, 0.5], [0.15, 0.85], [0.5, 1], [0.85, 0.85], [1, 0.5], [0.85, 0.15]] : prst === 'hexagon' ? [[1, 0.5], null, null, [0, 0.5], null, null] : prst === 'can' ? [[0.5, 0.2], [0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5]] : prst === 'parallelogram' ? [[0.5, 1], [0.59, 0], [1, 0.5], [0.41, 1], [0.5, 0], [0, 0.5]] : [[0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5]];
  if (i >= base.length) { const g = Object.fromEntries(els(sp, 'a:gd').map((q) => [q.getAttribute('name'), q.getAttribute('fmla')])), c = els(sp, 'a:cxn')[i], pos = c && els(c, 'a:pos')[0]; if (!pos) return null; base[i] = [+g[pos.getAttribute('x')].split(' ')[2] / 100000, +g[pos.getAttribute('y')].split(' ')[2] / 100000]; }
  return [x + base[i][0] * w, y + base[i][1] * h];
}

function conferirPptx(b, nome) {
  const z = abrirZip(Buffer.from(b)), docs = new Map(); for (const [k, v] of z) docs.set(k, lerXml(v, `${nome} ${k}`));
  ok([...z.keys()][0] === '[Content_Types].xml', `${nome}: a lista de tipos vem primeiro`);
  for (const o of els(docs.get('[Content_Types].xml'), 'Override')) ok(z.has(o.getAttribute('PartName').slice(1)), `${nome}: falta a parte ${o.getAttribute('PartName')}`);
  const alcancadas = new Set(['[Content_Types].xml']);
  for (const [k, d] of docs) if (k.endsWith('.rels')) { alcancadas.add(k); const base = path.posix.dirname(path.posix.dirname(k)); for (const r of els(d, 'Relationship')) { const alvo = path.posix.normalize(path.posix.join(base, r.getAttribute('Target'))); alcancadas.add(alvo); ok(z.has(alvo), `${nome}: relação para ${alvo}, que não existe`); } const dono = path.posix.join(base, path.posix.basename(k, '.rels')), usados = [...(z.get(dono) ?? '').matchAll(/r:id="([^"]+)"/g)].map((m) => m[1]), ids = els(d, 'Relationship').map((r) => r.getAttribute('Id')); ok(usados.every((u) => ids.includes(u)), `${nome}: ${dono} cita relação que falta`); }
  for (const k of z.keys()) ok(alcancadas.has(k), `${nome}: ${k} solto no pacote`);
  const s = docs.get('ppt/slides/slide1.xml'), t = z.get('ppt/slides/slide1.xml'), ids = els(s, 'p:cNvPr').map((c) => c.getAttribute('id')), sz = els(docs.get('ppt/presentation.xml'), 'p:sldSz')[0];
  ok(new Set(ids).size === ids.length, `${nome}: id repetido no slide`); ok(!/NaN|undefined|Infinity/.test(t), `${nome}: conta quebrada no slide`);
  for (const k of ['cx', 'cy']) ok(+sz.getAttribute(k) >= 914400 && +sz.getAttribute(k) <= 51206400, `${nome}: slide fora do tamanho que o PowerPoint aceita`);
  const formas = new Map(els(s, 'p:sp').map((f) => [els(f, 'p:cNvPr')[0].getAttribute('id'), f])), fios = els(s, 'p:cxnSp');
  const reduzido = Math.max(+sz.getAttribute('cx'), +sz.getAttribute('cy')) >= 51200000;
  for (const c of fios) {
    conta.conectores++; const p = caminho(c); for (const [tag, ponta] of [['a:stCxn', p[0]], ['a:endCxn', p.at(-1)]]) for (const e of els(c, tag)) { const f = formas.get(e.getAttribute('id')); ok(f, `${nome}: conector preso em forma que não existe`); if (!f || reduzido) continue; const q = encaixe(f, +e.getAttribute('idx')); ok(q && perto(q[0], ponta[0], 2) && perto(q[1], ponta[1], 2), `${nome}: ponta do conector longe do encaixe ${q} ${ponta}`); }
    for (const g of els(c, 'a:gd')) ok(Math.abs(+g.getAttribute('fmla').slice(4)) < 2 ** 31, `${nome}: ajuste grande demais`);
  }
  return { s, z, formas, fios, texto: [...formas.values()].map((f) => els(f, 'a:t').map((q) => q.textContent).join(' ')).join('\n') };
}
const retrato = () => ({ w: 2, h: 2, rgb: new Uint8Array(12).fill(200), alfa: new Uint8Array(4).fill(255), larg: 1.2, sobe: 0.9, desce: 0.3 });
async function lerPdf(b) {
  const tarefa = getDocument({ data: new Uint8Array(b), verbosity: 0, useSystemFonts: false }), d = await tarefa.promise, p = await d.getPage(1), t = await p.getTextContent(), v = p.getViewport({ scale: 1 }), m = await d.getMetadata(), ops = await p.getOperatorList();
  const r = { linhas: t.items.filter((i) => i.str).map((i) => ({ t: i.str, x: i.transform[4], y: i.transform[5], w: i.width, tam: i.height })), tudo: t.items.map((i) => i.str).join('\u0001'), w: v.width, h: v.height, titulo: m.info.Title, ops: ops.fnArray.length }; await tarefa.destroy(); return r;
}
/** A tabela de objetos do PDF tem de apontar para cada objeto. */
function conferirXref(b, nome) {
  const s = Buffer.from(b).toString('latin1'), em = +/startxref\n(\d+)\n%%EOF\n$/.exec(s)?.[1]; ok(s.slice(em, em + 4) === 'xref', `${nome}: começo da tabela errado`);
  const l = s.slice(em).split('\n').slice(3).filter((q) => / n $/.test(q)); l.forEach((q, i) => ok(s.slice(+q.slice(0, 10)).startsWith(`${i + 1} 0 obj`), `${nome}: objeto ${i + 1} fora do lugar`));
  for (const m of s.matchAll(/\/Length (\d+)[^>]*>>\nstream\n/g)) { const f = m.index + m[0].length + +m[1]; ok(s.slice(f, f + 10) === '\nendstream', `${nome}: tamanho de um trecho errado`); }
}

/* ---------- uma jornada em todas as saídas ---------- */
const semEspaco = (s) => s.normalize('NFC').replace(/[\s\u200b-\u200d\ufe0f]+/g, '');
async function jornada(cru, nome) {
  conta.jornadas++; const d = normJornada(cru), z = desenhar(d), f = formasDoQuadro([{ id: 'j', type: 'jornada', data: d, x: 100, y: -40, w: z.w, h: z.h }], [], () => ({ d, z }), () => []);
  ok(f.w === z.w && f.h === z.h, `${nome}: a folha não tem o tamanho do desenho`);
  const b = await pptxDe(f, d.titulo), p = conferirPptx(b, nome), tudo = semEspaco(p.texto), frases = [d.titulo, d.sub, ...d.fases.flatMap((q) => [q.t, q.certo]), ...d.papeis.flatMap((q) => [q.t, q.sub]), ...d.passos.flatMap((q) => [q.nome, q.t, q.sub]), ...d.ligas.map((q) => q.rotulo)].filter(Boolean);
  for (const q of frases) ok(tudo.includes(semEspaco(q)), `${nome}: "${q}" sumiu do PowerPoint`);
  // o caminho de cada seta é o do desenho
  if (z.w <= 5376) { const pecas = formasDaJornada(d, z).flatMap((q) => (q.k === 'fio' ? emendar(q) : [])); ok(pecas.length === p.fios.length, `${nome}: número de fios`); pecas.forEach((q, i) => { const c = limparPontos(caminho(p.fios[i])), e = limparPontos(q.pontos); ok(c.length === e.length && c.every((v, k) => perto(v[0], e[k][0]) && perto(v[1], e[k][1])), `${nome}: a seta ${q.id} faz outro caminho: ${JSON.stringify(c.map((v) => v.map(Math.round)))} e devia ${JSON.stringify(e.map((v) => v.map(Math.round)))}`); }); }
  // toda ligação sai de um passo e chega em outro
  const presas = p.fios.filter((c) => els(c, 'a:stCxn').length + els(c, 'a:endCxn').length === 2).length; ok(presas >= d.ligas.length, `${nome}: ligação solta no PowerPoint`);

  const pdf = await pdfDe(f, d.titulo, { retrato }), l = await lerPdf(pdf); conferirXref(pdf, nome); ok(perto(l.w, z.w * Math.min(0.75, 14400 / z.w), 0.1) && l.titulo === d.titulo, `${nome}: tamanho ou título do PDF (${l.titulo})`);
  const lido = semEspaco(l.tudo.replaceAll('\u0001', '')); for (const t of z.textos) for (const q of t.linhas) { conta.linhasPdf++; ok(lido.includes(semEspaco(q.t)), `${nome}: "${q.t}" não se copia do PDF`); }

  const di = drawioDaJornada('j', d, z), doc = lerXml(`<root>${di.join('')}</root>`, `${nome} drawio`), cel = els(doc, 'mxCell'), ids = new Set(cel.map((c) => c.getAttribute('id')));
  ok(ids.size === cel.length, `${nome}: id repetido no draw.io`);
  for (const c of cel) { for (const a of ['source', 'target', 'parent']) { const v = c.getAttribute(a); if (v && v !== '1') ok(ids.has(v), `${nome}: draw.io aponta para ${v}, que não existe`); } ok(!/NaN|undefined/.test(c.getAttribute('style')), `${nome}: estilo quebrado`); }
  ok(cel.filter((c) => c.getAttribute('source') && c.getAttribute('target')).length === d.ligas.length, `${nome}: ligações presas no draw.io`);
  // o texto do draw.io é HTML dentro do XML: nenhuma marca da pessoa pode virar etiqueta
  for (const c of cel) ok(!/<(?!\/?(?:b|br|font)\b)/i.test(c.getAttribute('value') ?? ''), `${nome}: marca solta no texto do draw.io`);
  const mm = mermaidDaJornada(d, z); ok((mm.match(/ (-->|-\.->)/g) ?? []).length === d.ligas.length && !/\n\s*undefined|NaN/.test(mm), `${nome}: Mermaid`); ok((mm.match(/\[?"/g) ?? []).length % 1 === 0 && mm.split('\n').slice(3).every((q) => (q.match(/"/g) ?? []).length % 2 === 0), `${nome}: aspas do Mermaid`);
  if (pasta) { fs.writeFileSync(path.join(pasta, `${nome}.pptx`), b); fs.writeFileSync(path.join(pasta, `${nome}.pdf`), pdf); fs.writeFileSync(path.join(pasta, `${nome}.mmd`), mm); }
}

/* ---------- pedaços ---------- */
for (const [de, para] of [[[0, 0], [100, 0]], [[100, 50], [0, 0]]]) ok(conector([de, para]).geo === 'straightConnector1', 'reta');
// ida e volta de um conector com saída em pé e chegada do mesmo lado
ok(conector([[0, 0], [30, 0], [30, 80], [0, 80]]).w === 12700, 'conector sem largura ganha a menor largura');
ok(xml('a\u0000b\ud800c<&">\'é🚀') === 'abc&lt;&amp;&quot;&gt;&#39;é🚀', 'escape do XML');
ok(textoMermaid('a "b" #1 <x>\n`c`') === 'a #34;b#34; #35;1 #60;x#62;<br/>#96;c#96;', `escape do Mermaid ${textoMermaid('a "b" #1 <x>\n`c`')}`);
for (const k of ['rect', 'round', 'pill', 'ellipse', 'diamond', 'hexagon', 'parallelogram', 'cylinder', 'document']) { const c = lerCaminho(shapePath(k, 160, 88).d), xs = c.flatMap((q) => q.slice(1).filter((_, i) => i % 2 === 0)), fim = c.at(-1)[0]; ok(fim === 'Z' && xs.every((v) => v >= -0.01 && v <= 160.01) && Math.min(...xs) < 0.01 && Math.max(...xs) > 159.9, `contorno de ${k}`); }
{ const c = lerCaminho('m10 10 l5 0 5 5 h-10 v5 q5 5 10 0 t10 0 s5 5 5 0 a5 5 0 0 1 10 0 z'); ok(c.length > 9 && c.every((q) => q.slice(1).every(Number.isFinite)), 'caminho relativo'); }

{
  // fio com mais dobras do que o conector do Office faz: vira pedaços emendados, sem perder nenhum ponto
  const pontos = [[0, 0], [40, 0], [40, 60], [90, 60], [90, 20], [150, 20], [150, 90], [220, 90]], q = emendar({ k: 'fio', id: 'f', nome: 'f', pontos, cor: '#000000', esp: 1, fim: 'triangle', de: ['a', 3], para: ['b', 1] }), fios = q.filter((v) => v.k === 'fio'), em = q.filter((v) => v.k === 'forma');
  ok(fios.length === em.length + 1 && fios.every((v) => v.pontos.length <= 6) && JSON.stringify(limparPontos(fios.flatMap((v) => v.pontos))) === JSON.stringify(pontos), `emenda: ${JSON.stringify(fios.map((v) => v.pontos))}`); ok(fios[0].de[0] === 'a' && fios.at(-1).para[0] === 'b' && fios[0].para[0] === em[0].id && fios[1].de[0] === em[0].id && !fios[0].fim && fios.at(-1).fim, 'emenda presa dos dois lados, com a ponta só no fim');
  conferirPptx(await pptxDe({ x: -50, y: -50, w: 400, h: 200, fora: 0, pecas: [{ k: 'forma', id: 'a', nome: 'a', geo: 'rect', x: -40, y: -20, w: 40, h: 40 }, { k: 'forma', id: 'b', nome: 'b', geo: 'rect', x: 220, y: 70, w: 40, h: 40 }, { k: 'fio', id: 'f', nome: 'f', pontos, cor: '#000000', esp: 1, fim: 'triangle', de: ['a', 3], para: ['b', 1] }] }), 'emenda');
}

/* ---------- jornadas ---------- */
await jornada(JORNADA_PADRAO, 'padrao');
await jornada({ titulo: 'Peças & prazos <b>"já"</b> › coração º ª — “aspas” (a) \\ 100%', sub: "d'água · ação; ñ ü ß ő 😀 👩‍🔧 🇧🇷 漢字 Привет → fim", numeros: true, fases: [{ id: 'a', t: 'Início & <fim>', certo: 'x < y && y > z' }, { id: 'b', t: 'Emoji 🚀' }], papeis: [{ id: 'r', t: 'Ação "á"', sub: '<script>alert(1)</script>' }, { id: 's', t: 'Olá 🌻' }],
  passos: [{ id: 'p1', fase: 'a', papel: 'r', nome: '<img src=x onerror=1>', t: 'Confere [item] {id} |a| #1 `x` _y_ *z*', sub: 'nº 1ª via' }, { id: 'p"2', fase: 'b', papel: 's', t: '✓ Feito & entregue 🚚', tipo: 'fim' }, { id: 'p3', fase: 'b', papel: 'r', t: 'end', tipo: 'erro' }], ligas: [{ de: 'p1', para: 'p"2', rotulo: '"sim" & <vai>' }, { de: 'p1', para: 'p3', tipo: 'erro', rotulo: 'não 😬' }, { de: 'p"2', para: 'p1', tipo: 'alternativo' }] }, 'texto-dificil');
await jornada({ titulo: '', fases: [{ t: 'Só' }], papeis: [{ t: 'Eu' }], passos: [] }, 'vazia');
let semente = 48; const sorte = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), qual = (l) => l[Math.floor(sorte() * l.length)], FR = ['Confere o pedido', 'Separa os itens e fecha a caixa com a nota dentro', 'Avisa', 'Registra a entrada do material no sistema', 'Peça em falta: chama o responsável'];
for (let i = 0; i < 40; i++) {
  const nf = 1 + Math.floor(sorte() * 6), np = 1 + Math.floor(sorte() * 5), ns = 2 + Math.floor(sorte() * 24), fases = Array.from({ length: nf }, (_, k) => ({ id: `f${k}`, t: `Fase ${k}`, certo: sorte() > 0.5 ? qual(FR) : undefined })), papeis = Array.from({ length: np }, (_, k) => ({ id: `r${k}`, t: `Papel ${k}` })), passos = Array.from({ length: ns }, (_, k) => ({ id: `p${k}`, fase: qual(fases).id, papel: qual(papeis).id, t: qual(FR), nome: sorte() > 0.7 ? 'Título' : undefined, tipo: qual([undefined, undefined, 'erro', 'fim']) }));
  await jornada({ titulo: `Sorteada ${i}`, fases, papeis, passos, ligas: Array.from({ length: Math.floor(ns * 1.4) }, () => ({ de: qual(passos).id, para: qual(passos).id, tipo: qual([undefined, 'alternativo', 'erro']), rotulo: sorte() > 0.6 ? qual(['sim', 'não aparece', 'depois da conferência']) : undefined })) }, `sorteada-${i}`);
}
for (const e of extras) await jornada(JSON.parse(fs.readFileSync(e, 'utf8')), path.basename(e, '.json'));

/* ---------- o quadro com os elementos comuns ---------- */
{
  const POS = { t: 'top', r: 'right', b: 'bottom', l: 'left' }, rota = (a, la, b, lb) => limparPontos(lerCaminho(getSmoothStepPath({ sourceX: a[0], sourceY: a[1], sourcePosition: POS[la], targetX: b[0], targetY: b[1], targetPosition: POS[lb], borderRadius: 0, offset: 20 })[0]).flatMap((c) => (c[0] === 'Z' ? [] : [[c.at(-2), c.at(-1)]])));
  const dj = normJornada(JORNADA_PADRAO), zj = desenhar(dj), N = (id, type, x, y, w, h, data) => ({ id, type, x, y, w, h, data });
  const nos = [
    N('fase', 'phase', 0, 0, 700, 400, { title: 'Fase A' }), N('raia', 'lanes', 0, 450, 700, 260, { title: 'Quem faz', lanes: ['Vendas & apoio', 'Estoque'], color: 'azul' }), N('comodo', 'room', 760, 0, 200, 160, { name: 'Sala', floor: 'madeira', scale: 40 }),
    ...['rect', 'round', 'pill', 'ellipse', 'diamond', 'hexagon', 'parallelogram', 'cylinder', 'document'].map((s, i) => N(`s${i}`, 'shape', 20 + (i % 5) * 180, 760 + Math.floor(i / 5) * 130, 160, 100, { shape: s, text: `Forma ${s}\nduas linhas`, color: ['azul', 'verde', 'rosa'][i % 3], sub: i === 2 ? 'miúdo' : undefined })),
    N('nota', 'note', 20, 40, 220, 160, { text: '## Título\n- [x] feito\n- item **forte**', color: 'amarelo', label: 'Lembrar' }), N('texto', 'text', 260, 40, 300, 60, { text: 'Texto livre & 😀', size: 'l' }), N('dec', 'decision', 260, 120, 200, 60, { title: 'Aprovado?' }), N('etapa', 'step', 480, 120, 200, 110, { n: '1', title: 'Conferir', minutes: 20 }), N('marco', 'milestone', 20, 260, 200, 60, { title: 'Entrega', date: '10/02' }), N('lista', 'checklist', 260, 220, 200, 120, { title: 'Lista', items: [{ t: 'a', done: true }, { t: 'b' }] }), N('elo', 'link', 480, 260, 200, 60, { title: 'Site', url: 'https://exemplo.com/?a=1&b=2' }),
    N('tabela', 'table', 980, 0, 230, 140, { title: 'pedido', fields: [{ n: 'id', t: 'uuid', k: 'pk' }, { n: 'cliente' }] }), N('card', 'card', 980, 160, 230, 150, { title: 'Card', text: 'Descrição longa '.repeat(20), tags: [{ t: 'novo' }], status: 'Em dia', dark: true }), N('hub', 'hub', 980, 330, 130, 130, { title: 'Central', shape: 'hexagono' }), N('app', 'app', 1230, 0, 240, 160, { title: 'E-mail', content: 'Assunto <x>\nOutro' }), N('grupo', 'group', 1230, 180, 240, 120, { title: 'Serviços', rows: [{ t: 'API', sub: 'porta 1' }] }), N('pin', 'pin', 1230, 330, 40, 40, { label: 'Câmera' }), N('w1', 'widget', 1300, 330, 180, 100, { kind: 'metrica', title: 'Vendas', value: 52.5, unit: '%' }), N('w2', 'widget', 1300, 440, 180, 130, { kind: 'barras', title: 'Semana', values: [1, 2], labels: ['Seg', 'Ter'] }),
    N('l1', 'line', 760, 200, 200, 100, { points: [[0, 0], [180, 80]], end: 'triangle', label: 'reta' }), N('l2', 'line', 760, 320, 200, 100, { points: [[0, 0], [60, 80], [180, 20]], shape: 'curve', start: 'dot' }), N('l3', 'line', 760, 440, 200, 100, { points: [[0, 0], [180, 80]], shape: 'elbow', strokeStyle: 'dashed' }), N('mao', 'draw', 760, 560, 200, 100, { d: 'M0 0 Q50 50 100 0 T200 0', vw: 200, vh: 100 }), N('foto', 'image', 760, 680, 100, 60, {}), N('porta', 'opening', 780, 150, 60, 20, { kind: 'porta', rot: 90 }), N('jor', 'jornada', 0, 1100, zj.w / 2, zj.h / 2, dj),
  ];
  const L = (id, source, target, sh, th, data = {}) => ({ id, source, target, sourceHandle: sh, targetHandle: th, data });
  const ligas = [L('e1', 's0', 's1', 'r', 'l', { label: 'sim', color: 'azul' }), L('e2', 's3', 's4', 'r', 'l', { shape: 'curve', dashed: true }), L('e3', 's5', 's2', 'l', 't', { arrows: 'both' }), L('e4', 'etapa', 'dec', 'l', 'r', { shape: 'straight' }), L('e5', 's6', 's7', 'r', 'l'), L('e6', 'nota', 'jor', 'b', 't'), L('e7', 's8', 's0', 'r', 'r'), L('e8', 'etapa', 'elo', undefined, undefined, { dotted: true }), L('e9', 'x', 'dec'), L('e10', 'nota', 'dec', 't', 'b', { attach: true })];
  const f = formasDoQuadro(nos, ligas, () => ({ d: dj, z: zj }), rota), b = await pptxDe(f, 'Quadro & cia'), p = conferirPptx(b, 'quadro');
  ok(f.fora === 1, `quadro: ${f.fora} fora, devia ser só a imagem sem nome`); for (const q of ['Vendas & apoio', 'Título', '☑ feito', 'item forte', 'Texto livre & 😀', 'Aprovado?', 'uuid', '52,5 %', 'Assunto <x>', '☐ b', 'Anota o pedido e confere os dados', '20,00 m²']) ok(p.texto.includes(q), `quadro: faltou "${q}"`);
  ok(els(p.s, 'a:prstGeom').some((g) => g.getAttribute('prst') === 'curvedConnector3'), 'quadro: a curva saiu reta'); ok(p.fios.length >= 8 + 2, 'quadro: ligações');
  const pdf = await pdfDe(f, 'Quadro & cia', { retrato }), l = await lerPdf(pdf); conferirXref(pdf, 'quadro'); ok(l.tudo.includes('Aprovado?'), 'quadro: PDF');
  const so = nos.filter((q) => ['shape', 'text', 'jornada', 'line'].includes(q.type)); ok(soVetor(so, ligas) && !soVetor(nos, ligas) && !soVetor([], []), 'quadro: quando o PDF sai com letra'); ok(!soVetor([{ ...so[0], data: { ...so[0].data, rough: 1 } }], []) && !soVetor([{ ...so[0], data: { ...so[0].data, icon: 'x' } }], []), 'quadro: forma rabiscada ou com ícone segue como imagem');
  const g = formasDoQuadro([N('a', 'shape', 0, 0, 100, 50, { text: 'a' }), N('b', 'shape', 60000, 0, 100, 50, { text: 'b' })], [L('e', 'a', 'b', 'r', 'l')], () => null, rota), gp = conferirPptx(await pptxDe(g), 'quadro enorme'), gl = await lerPdf(await pdfDe(g)); ok(gp.formas.size === 2 && gl.w <= 14400.1, 'quadro enorme cabe no slide e na página');
  ok((await pptxDe(formasDoQuadro([], [], () => null, rota))).length > 1000, 'quadro vazio não quebra');
  if (pasta) { fs.writeFileSync(path.join(pasta, 'quadro.pptx'), b); fs.writeFileSync(path.join(pasta, 'quadro.pdf'), pdf); }
}
/* ---------- o manual ---------- */
{
  const mal = { ...JORNADA_PADRAO, titulo: 'Pedido <script>alert(1)</script> & "x"' }, no = (id, y, data, type) => ({ id, type, position: { x: 0, y }, data }), h = paginaHtml(validarPacote({ formato: 'trama-espaco', versao: 2, exportadoEm: '2026-01-01', space: { id: 'x', name: 'Manual' }, pessoas: {}, arquivos: {}, board: { nodes: [no('e', 0, { n: '1', title: 'Etapa', body: 'Texto' }, 'step')], edges: [] }, sub: { e: { nodes: [no('j', 0, mal, 'jornada')], edges: [] } } }));
  ok(/<div class="jor"[^>]*><svg /.test(h) && h.includes('Anota o pedido'), 'manual: o desenho da jornada na página'); ok(!/<script>alert/.test(h), 'manual: texto da pessoa virou código'); if (pasta) fs.writeFileSync(path.join(pasta, 'manual.html'), h);
}
console.log(JSON.stringify(conta)); console.log(erros.length ? `FALHOU ${erros.length} de ${n}\n- ${erros.join('\n- ')}` : `ok: ${n} conferências`); process.exit(erros.length ? 1 : 0);
