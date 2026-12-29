/**
 * PowerPoint escrito à mão, sem biblioteca (0.48): um slide do tamanho do desenho, com formas do próprio Office. O texto mora dentro da forma,
 * e cada ligação é um conector preso aos dois cartões: mover um cartão leva a seta junto. Puro, roda igual no Node e no navegador.
 */
import { zip } from './compactar.ts';
import { lerCaminho } from './formas.ts';
import { formasDaJornada, limparPontos, type Folha, type Forma, type FioForma, type Lado, type Paragrafo } from './quadroFormas.ts';

/** Um pixel em EMU, a unidade do Office, e o maior lado que um slide aceita (56 polegadas). */
const EMU = 9525, MAIOR = 51206400, MENOR = 914400;
/** Arial está em todo computador e é mais estreita que o Inter: o que coube no desenho cabe no slide. */
const FONTE = 'Arial';
/** Texto seguro em XML: escapa os sinais e tira o que o XML 1.0 proíbe (controle, metade de símbolo). */
// eslint-disable-next-line no-control-regex
export const xml = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const nomeXml = (t: string) => xml([...t.replace(/\s+/g, ' ').trim()].slice(0, 120).join('')) || 'Forma';
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"', CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** Um caminho em ângulo reto na conta do Office: qual conector, os ajustes, e a caixa com giro e espelho. Em unidades de saída. */
export function conector(p: [number, number][], curvo = false): { geo: string; aj: number[]; x: number; y: number; w: number; h: number; giro: number; ex: boolean; ey: boolean } {
  const n = p.length - 1, [x0, y0] = p[0], [x1, y1] = p[n], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (n < 2) return { geo: 'straightConnector1', aj: [], x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), giro: 0, ex: x1 < x0, ey: y1 < y0 };
  // o conector do Office sempre sai deitado: quem sai em pé é o mesmo desenho girado um quarto de volta
  const pe = Math.abs(p[1][1] - y0) > Math.abs(p[1][0] - x0), q = pe ? p.map(([x, y]): [number, number] => [y - cy, cx - x]) : p.map(([x, y]): [number, number] => [x - cx, y - cy]);
  const dx = q[n][0] - q[0][0], dy = q[n][1] - q[0][1], ex = dx < 0, ey = dy < 0, w = Math.max(Math.abs(dx), 12700), h = Math.max(Math.abs(dy), 12700);
  const fx = (k: number) => Math.round(((q[k][0] - q[0][0]) * (ex ? -1 : 1) * 100000) / w), fy = (k: number) => Math.round(((q[k][1] - q[0][1]) * (ey ? -1 : 1) * 100000) / h);
  return { geo: `${curvo ? 'curved' : 'bent'}Connector${n}`, aj: n === 2 ? [] : n === 3 ? [fx(1)] : n === 4 ? [fx(1), fy(2)] : [fx(1), fy(2), fx(3)], x: cx - w / 2, y: cy - h / 2, w, h, giro: pe ? 5400000 : 0, ex, ey };
}

type Saida = { x0: number; y0: number; k: number };
const LADO_ANG: Record<Lado, string> = { t: '3cd4', l: 'cd2', b: 'cd4', r: '0' };
/** O mesmo cartão de canto redondo do Office, escrito por extenso para levar encaixes a mais: o canto continua ajustável pela alça amarela. */
const cartaoComPortas = (aj: number, portas: [number, number, Lado][]) => `<a:custGeom><a:avLst><a:gd name="adj" fmla="val ${aj}"/></a:avLst><a:gdLst><a:gd name="a" fmla="pin 0 adj 50000"/><a:gd name="x1" fmla="*/ ss a 100000"/><a:gd name="x2" fmla="+- r 0 x1"/><a:gd name="y2" fmla="+- b 0 x1"/><a:gd name="il" fmla="*/ x1 29289 100000"/><a:gd name="ir" fmla="+- r 0 il"/><a:gd name="ib" fmla="+- b 0 il"/>${portas.map(([x, y], i) => `<a:gd name="px${i}" fmla="*/ w ${Math.round(x * 100000)} 100000"/><a:gd name="py${i}" fmla="*/ h ${Math.round(y * 100000)} 100000"/>`).join('')}</a:gdLst><a:ahLst><a:ahXY gdRefX="adj" minX="0" maxX="50000"><a:pos x="x1" y="t"/></a:ahXY></a:ahLst><a:cxnLst><a:cxn ang="3cd4"><a:pos x="hc" y="t"/></a:cxn><a:cxn ang="cd2"><a:pos x="l" y="vc"/></a:cxn><a:cxn ang="cd4"><a:pos x="hc" y="b"/></a:cxn><a:cxn ang="0"><a:pos x="r" y="vc"/></a:cxn>${portas.map(([, , l], i) => `<a:cxn ang="${LADO_ANG[l]}"><a:pos x="px${i}" y="py${i}"/></a:cxn>`).join('')}</a:cxnLst><a:rect l="il" t="il" r="ir" b="ib"/><a:pathLst><a:path><a:moveTo><a:pt x="l" y="x1"/></a:moveTo><a:arcTo wR="x1" hR="x1" stAng="cd2" swAng="cd4"/><a:lnTo><a:pt x="x2" y="t"/></a:lnTo><a:arcTo wR="x1" hR="x1" stAng="3cd4" swAng="cd4"/><a:lnTo><a:pt x="r" y="y2"/></a:lnTo><a:arcTo wR="x1" hR="x1" stAng="0" swAng="cd4"/><a:lnTo><a:pt x="x1" y="b"/></a:lnTo><a:arcTo wR="x1" hR="x1" stAng="cd4" swAng="cd4"/><a:close/></a:path></a:pathLst></a:custGeom>`;
function livre(f: Forma): string {
  const u = 100, pt = (x: number, y: number) => `<a:pt x="${Math.round(x * u)}" y="${Math.round(y * u)}"/>`;
  return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${Math.max(1, Math.round(f.w * u))}" h="${Math.max(1, Math.round(f.h * u))}"${f.fundo ? '' : ' fill="none"'}>${lerCaminho(f.d ?? '').map((c) => (c[0] === 'Z' ? '<a:close/>' : c[0] === 'C' ? `<a:cubicBezTo>${pt(c[1], c[2])}${pt(c[3], c[4])}${pt(c[5], c[6])}</a:cubicBezTo>` : c[0] === 'M' ? `<a:moveTo>${pt(c[1], c[2])}</a:moveTo>` : `<a:lnTo>${pt(c[1], c[2])}</a:lnTo>`)).join('')}</a:path></a:pathLst></a:custGeom>`;
}
const AJUSTE: Record<string, string[]> = { hexagon: ['adj', 'vf'] };
const pronta = (geo: string, aj: number[] = []) => `<a:prstGeom prst="${geo}"><a:avLst>${aj.map((v, i) => `<a:gd name="${AJUSTE[geo]?.[i] ?? (/Connector/.test(geo) ? `adj${i + 1}` : 'adj')}" fmla="val ${v}"/>`).join('')}</a:avLst></a:prstGeom>`;
const cor = (c: string, op?: number) => `<a:solidFill><a:srgbClr val="${c.replace('#', '').toUpperCase()}"${op == null ? '/>' : `><a:alpha val="${Math.round(op * 100000)}"/></a:srgbClr>`}</a:solidFill>`;
const linha = (c: string | undefined, esp: number, s: Saida, o: { pontilhado?: string; ini?: string; fim?: string; op?: number } = {}) => (c ? `<a:ln w="${Math.max(3175, Math.round(esp * s.k))}">${cor(c, o.op)}${o.pontilhado ? `<a:prstDash val="${o.pontilhado}"/>` : ''}<a:round/>${o.ini ? `<a:headEnd type="${o.ini}" w="med" len="med"/>` : ''}${o.fim ? `<a:tailEnd type="${o.fim}" w="med" len="med"/>` : ''}</a:ln>` : '<a:ln><a:noFill/></a:ln>');
/** Tamanho em centésimos de ponto. */
const pt100 = (px: number, s: Saida) => Math.round((px * s.k) / 127);
function corpo(f: Forma, s: Saida): string {
  const m = f.margem ?? [0, 0, 0, 0], par = (p: Paragrafo) => `<a:p><a:pPr algn="${p.al ?? 'l'}">${p.alt ? `<a:lnSpc><a:spcPts val="${Math.max(0, Math.min(158400, pt100(p.alt, s)))}"/></a:lnSpc>` : ''}<a:spcBef><a:spcPts val="0"/></a:spcBef><a:buNone/></a:pPr>${p.r.filter((r) => r.t).map((r) => `<a:r><a:rPr lang="pt-BR" sz="${Math.max(100, Math.min(400000, pt100(r.tam, s)))}"${(r.peso ?? 400) > 400 ? ' b="1"' : ' b="0"'}${r.i ? ' i="1"' : ''} dirty="0">${cor(r.cor, f.op)}<a:latin typeface="${FONTE}"/><a:cs typeface="${FONTE}"/></a:rPr><a:t>${xml(r.t)}</a:t></a:r>`).join('')}${p.r.some((r) => r.t) ? '' : `<a:endParaRPr lang="pt-BR" sz="${Math.max(100, pt100(p.r[0]?.tam ?? 13, s))}" dirty="0"/>`}</a:p>`;
  return `<p:txBody><a:bodyPr wrap="square" lIns="${Math.round(m[0] * s.k)}" tIns="${Math.round(m[1] * s.k)}" rIns="${Math.round(m[2] * s.k)}" bIns="${Math.round(m[3] * s.k)}" rtlCol="0" anchor="${f.ancora ?? 'ctr'}"><a:noAutofit/></a:bodyPr><a:lstStyle/>${f.texto?.length ? f.texto.map(par).join('') : '<a:p><a:endParaRPr lang="pt-BR" dirty="0"/></a:p>'}</p:txBody>`;
}
function xmlForma(f: Forma, n: number, s: Saida): string {
  const caixaTexto = !f.fundo && !f.traco && f.geo === 'rect', geo = f.geo === 'livre' ? livre(f) : f.portas?.length ? cartaoComPortas(f.aj?.[0] ?? 0, f.portas) : pronta(f.geo, f.aj), giro = f.giro ? ((Math.round(f.giro * 60000) % 21600000) + 21600000) % 21600000 : 0;
  return `<p:sp><p:nvSpPr><p:cNvPr id="${n}" name="${nomeXml(f.nome)}"/><p:cNvSpPr${caixaTexto ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${giro ? ` rot="${giro}"` : ''}><a:off x="${Math.round((f.x - s.x0) * s.k)}" y="${Math.round((f.y - s.y0) * s.k)}"/><a:ext cx="${Math.max(1, Math.round(f.w * s.k))}" cy="${Math.max(1, Math.round(f.h * s.k))}"/></a:xfrm>${geo}${f.fundo ? cor(f.fundo, f.op) : '<a:noFill/>'}${linha(f.traco, f.esp ?? 1, s, { pontilhado: f.pontilhado, op: f.op })}</p:spPr>${corpo(f, s)}</p:sp>`;
}
function xmlFio(f: FioForma, n: number, s: Saida, ids: Map<string, number>): string {
  const p = limparPontos(f.pontos).map(([x, y]): [number, number] => [(x - s.x0) * s.k, (y - s.y0) * s.k]), c = conector(p, f.curvo), preso = (t: 'stCxn' | 'endCxn', e?: [string, number]) => (e && ids.has(e[0]) ? `<a:${t} id="${ids.get(e[0])}" idx="${e[1]}"/>` : '');
  return `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${n}" name="${nomeXml(f.nome)}"/><p:cNvCxnSpPr>${preso('stCxn', f.de)}${preso('endCxn', f.para)}</p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm${c.giro ? ` rot="${c.giro}"` : ''}${c.ex ? ' flipH="1"' : ''}${c.ey ? ' flipV="1"' : ''}><a:off x="${Math.round(c.x)}" y="${Math.round(c.y)}"/><a:ext cx="${Math.round(c.w)}" cy="${Math.round(c.h)}"/></a:xfrm>${pronta(c.geo, c.aj)}${linha(f.cor, f.esp, s, f)}</p:spPr></p:cxnSp>`;
}
/** O conector do Office faz no máximo quatro dobras. Fio mais comprido vira dois ou mais, emendados num ponto invisível. */
export function emendar(f: FioForma): (Forma | FioForma)[] {
  let p = limparPontos(f.pontos); if (p.length <= 6) return [{ ...f, pontos: p }];
  const out: (Forma | FioForma)[] = []; let de = f.de, i = 0;
  while (p.length > 6) {
    const m: [number, number] = [(p[3][0] + p[4][0]) / 2, (p[3][1] + p[4][1]) / 2], id = `${f.id}/emenda${i}`;
    out.push({ k: 'forma', id, nome: 'Emenda da ligação', geo: 'ellipse', x: m[0] - 0.5, y: m[1] - 0.5, w: 1, h: 1 });
    // o encaixe da emenda é o lado por onde o fio entra e sai: 2 e 6 deitado, 0 e 4 em pé
    const deitado = p[3][1] === p[4][1], vai = deitado ? p[4][0] > p[3][0] : p[4][1] > p[3][1], entra = deitado ? (vai ? 2 : 6) : vai ? 0 : 4, sai = deitado ? (vai ? 6 : 2) : vai ? 4 : 0;
    out.push({ ...f, id: `${f.id}/${i}`, pontos: [...p.slice(0, 4), m], de, para: [id, entra], fim: undefined, ini: i ? undefined : f.ini }); de = [id, sai]; p = [m, ...p.slice(4)]; i++;
  }
  out.push({ ...f, pontos: p, de, ini: undefined }); return out;
}

/** O arquivo .pptx inteiro. */
export async function pptxDe(folha: Folha, titulo = 'trama', em = new Date()): Promise<Uint8Array<ArrayBuffer>> {
  const k = Math.min(EMU, MAIOR / folha.w, MAIOR / folha.h), W = Math.max(MENOR, Math.round(folha.w * k)), H = Math.max(MENOR, Math.round(folha.h * k)), s: Saida = { x0: folha.x - (W / k - folha.w) / 2, y0: folha.y - (H / k - folha.h) / 2, k };
  const pecas = folha.pecas.flatMap((p) => (p.k === 'jornada' ? formasDaJornada(p.d, p.z, p.x, p.y, p.e, `${p.id}/`) : [p])).flatMap((p) => (p.k === 'fio' ? emendar(p) : [p]));
  const ids = new Map(pecas.map((p, i) => [p.id, i + 2])), nome = xml(titulo) || 'trama', quando = em.toISOString().replace(/\.\d+Z$/, 'Z');
  const grupo = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const slide = `${CAB}<p:sld ${NS}><p:cSld name="${nome}"><p:spTree>${grupo}${pecas.map((p, i) => (p.k === 'fio' ? xmlFio(p, i + 2, s, ids) : xmlForma(p, i + 2, s))).join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  const T = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', rels = (l: [string, string][]) => `${CAB}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([t, a], i) => `<Relationship Id="rId${i + 1}" Type="${t.startsWith('http') ? t : T + t}" Target="${a}"/>`).join('')}</Relationships>`;
  const P = 'application/vnd.openxmlformats-officedocument.presentationml.', nivel = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<a:lvl${n}pPr marL="0" algn="l" defTabSz="914400" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:defRPr sz="1800" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${n}pPr>`).join('');
  const c2 = (n: string, v: string) => `<a:${n}><a:srgbClr val="${v}"/></a:${n}>`, fonte = (n: string) => `<a:${n}><a:latin typeface="${FONTE}"/><a:ea typeface=""/><a:cs typeface=""/></a:${n}>`, ph = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', ln = (w: number) => `<a:ln w="${w}" cap="flat" cmpd="sng" algn="ctr">${ph}<a:prstDash val="solid"/></a:ln>`, ef = '<a:effectStyle><a:effectLst/></a:effectStyle>';
  const tema = `${CAB}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="trama"><a:themeElements><a:clrScheme name="trama">${c2('dk1', '1A2233')}${c2('lt1', 'FFFFFF')}${c2('dk2', '33415C')}${c2('lt2', 'F3F5F9')}${c2('accent1', '1546E8')}${c2('accent2', 'B45A00')}${c2('accent3', '1B7F46')}${c2('accent4', '0B7285')}${c2('accent5', '6B3FB5')}${c2('accent6', 'D93A17')}${c2('hlink', '1546E8')}${c2('folHlink', '6B3FB5')}</a:clrScheme><a:fontScheme name="trama">${fonte('majorFont')}${fonte('minorFont')}</a:fontScheme><a:fmtScheme name="trama"><a:fillStyleLst>${ph.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${ln(6350)}${ln(12700)}${ln(19050)}</a:lnStyleLst><a:effectStyleLst>${ef.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${ph.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
  const parte = (n: string, t: string) => `<Override PartName="${n}" ContentType="${t}"/>`;
  return zip([
    ['[Content_Types].xml', `${CAB}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${parte('/ppt/presentation.xml', `${P}presentation.main+xml`)}${parte('/ppt/slideMasters/slideMaster1.xml', `${P}slideMaster+xml`)}${parte('/ppt/slideLayouts/slideLayout1.xml', `${P}slideLayout+xml`)}${parte('/ppt/slides/slide1.xml', `${P}slide+xml`)}${parte('/ppt/presProps.xml', `${P}presProps+xml`)}${parte('/ppt/viewProps.xml', `${P}viewProps+xml`)}${parte('/ppt/tableStyles.xml', `${P}tableStyles+xml`)}${parte('/ppt/theme/theme1.xml', 'application/vnd.openxmlformats-officedocument.theme+xml')}${parte('/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml')}${parte('/docProps/app.xml', 'application/vnd.openxmlformats-officedocument.extended-properties+xml')}</Types>`],
    ['_rels/.rels', rels([['officeDocument', 'ppt/presentation.xml'], ['http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'], ['extended-properties', 'docProps/app.xml']])],
    ['docProps/core.xml', `${CAB}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${nome}</dc:title><dc:creator>trama</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${quando}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${quando}</dcterms:modified></cp:coreProperties>`],
    ['docProps/app.xml', `${CAB}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>trama</Application><Slides>1</Slides></Properties>`],
    ['ppt/presentation.xml', `${CAB}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:defPPr><a:defRPr lang="pt-BR"/></a:defPPr>${nivel}</p:defaultTextStyle></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels', rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['slide', 'slides/slide1.xml'], ['presProps', 'presProps.xml'], ['viewProps', 'viewProps.xml'], ['theme', 'theme/theme1.xml'], ['tableStyles', 'tableStyles.xml']])],
    ['ppt/slides/slide1.xml', slide],
    ['ppt/slides/_rels/slide1.xml.rels', rels([['slideLayout', '../slideLayouts/slideLayout1.xml']])],
    ['ppt/slideLayouts/slideLayout1.xml', `${CAB}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Em branco"><p:spTree>${grupo}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['slideMaster', '../slideMasters/slideMaster1.xml']])],
    ['ppt/slideMasters/slideMaster1.xml', `${CAB}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${grupo}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${nivel}</p:titleStyle><p:bodyStyle>${nivel}</p:bodyStyle><p:otherStyle>${nivel}</p:otherStyle></p:txStyles></p:sldMaster>`],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml']])],
    ['ppt/theme/theme1.xml', tema],
    ['ppt/presProps.xml', `${CAB}<p:presentationPr ${NS}/>`], ['ppt/viewProps.xml', `${CAB}<p:viewPr ${NS}/>`], ['ppt/tableStyles.xml', `${CAB}<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`],
  ], em);
}
