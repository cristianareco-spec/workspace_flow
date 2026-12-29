/**
 * "Soltar em peças" (0.48): a jornada vira formas, textos e ligações comuns do quadro, no mesmo lugar e com a mesma cara. Puro.
 * Medidas, letra, quebras e o caminho de cada fio vêm do desenho do motor: aqui nada é medido nem traçado de novo.
 * Card reduzido sai no tamanho natural do desenho, para a letra das peças dar para ler.
 */
import { corDoPapel, type CorJornada, type JornadaData } from '../../data/jornada.ts';
import type { Caixa, Desenho } from '../../data/jornadaDesenho.ts';
import type { ColorName, TramaEdge, TramaNode } from '../../data/types.ts';

const COR: Record<CorJornada, ColorName> = { azul: 'azul', laranja: 'laranja', verde: 'verde', petroleo: 'petroleo', roxo: 'roxo', rosa: 'rosa', ambar: 'amarelo', cinza: 'cinza' };
type Pt = [number, number]; type Lado = 't' | 'r' | 'b' | 'l';
const FOLGA = 6; // a da linha solta: a ponta e o traço cabem na caixa dela

export function emPecas(d: JornadaData, z: Desenho, n: Pick<TramaNode, 'position' | 'parentId'>, escala = 1): { nodes: TramaNode[]; edges: TramaEdge[] } {
  const k = Math.max(1, escala), n2 = (v: number) => Math.round(v * 100) / 100, pre = `j-${Math.random().toString(36).slice(2, 8)}`, fundo: TramaNode[] = [], frente: TramaNode[] = [], idDe = new Map<string, string>(); let q = 0;
  const no = (type: TramaNode['type'], x: number, y: number, w: number, h: number | undefined, data: Record<string, unknown>, atras = false): string => {
    const id = `${pre}-${++q}`;
    (atras ? fundo : frente).push({ id, type, position: { x: n.position.x + x * k, y: n.position.y + y * k }, width: w * k, ...(h === undefined ? {} : { height: h * k }), data, ...(n.parentId ? { parentId: n.parentId } : {}), ...(atras ? { zIndex: -1 } : n.parentId ? { zIndex: 2 } : {}) } as TramaNode); return id;
  };
  /** O texto de um campo da caixa, inteiro, e o tamanho da letra dele. */
  const campo = (c: Caixa, f: string) => { const t = z.textos.find((x) => x.de === c.id && x.campo === f); return t && { t: t.linhas.map((l) => l.t).join(' '), tam: n2(t.tam * k) }; };
  const forma = (c: Caixa, shape: string, color: ColorName, campos: [string?, string?] = [], mais: Record<string, unknown> = {}) => {
    const t = campos[0] ? campo(c, campos[0]) : undefined, s = campos[1] ? campo(c, campos[1]) : undefined;
    return no('shape', c.x, c.y, c.w, c.h, { shape, color, text: t?.t ?? '', ...(s ? { sub: s.t } : {}), ...(t ? { letra: t.tam } : {}), ...mais }, c.tipo === 'raia');
  };
  const cor = (papel: string) => { const i = d.papeis.findIndex((p) => p.id === papel); return COR[corDoPapel(d.papeis[i], Math.max(0, i))]; };
  const letra = (nome: 'titulo' | 'sub', size: string, mais = {}) => { const t = z.textos.find((x) => !x.de && x.campo === nome); if (t) no('text', t.linhas[0].x - 6, t.linhas[0].y - t.tam - 4, Math.max(...t.linhas.map((l) => l.w)) + 60, undefined, { text: t.linhas.map((l) => l.t).join(' '), size, ...mais }); };
  letra('titulo', 'l'); letra('sub', 's', { ink: 'cinza' });
  const CHEIO = { fill: 'forte', negrito: true };
  for (const c of z.caixas) {
    if (c.tipo === 'fase') forma(c, (c.pontos?.length ?? 0) > 5 ? 'divisa' : 'seta', COR[d.cor ?? 'azul'], ['fase'], CHEIO);
    else if (c.tipo === 'raia') forma(c, 'rect', cor(c.de), [], { opacity: 60 });
    else if (c.tipo === 'papel') forma(c, 'rect', cor(c.de), ['papel', 'papelSub'], { ...CHEIO, edges: 'round' });
    else if (c.tipo === 'certoNome') forma(c, 'rect', 'cinza', ['certoNome'], { ...CHEIO, edges: 'round' });
    else if (c.tipo === 'certo') forma(c, 'rect', 'cinza', ['certo']);
    else if (c.tipo === 'passo') {
      const p = d.passos.find((x) => x.id === c.de)!, fim = p.tipo === 'fim', nome = campo(c, 'nome'), t = campo(c, 't'), s = campo(c, 'passoSub');
      idDe.set(c.de, forma(c, fim ? 'pill' : 'round', p.tipo === 'erro' ? 'rosa' : fim ? cor(p.papel) : 'branco', [], { text: [nome?.t, t?.t].filter(Boolean).join('\n'), letra: (t ?? nome)?.tam ?? n2(13 * k), ...(s ? { sub: s.t } : {}), ...(fim ? CHEIO : nome ? (t ? { cabeca: true } : { negrito: true }) : {}) }));
    }
  }
  // a legenda com as linhas de verdade: três tracinhos e o nome de cada um
  const nomes = z.textos.filter((t) => t.campo === 'legenda');
  z.legenda.forEach((l, i) => {
    const erro = l.tipo === 'erro', w = l.x2 - l.x1 + 2 * FOLGA, t = nomes[i];
    no('line', l.x1 - FOLGA, l.y1 - FOLGA, w, 2 * FOLGA, { points: [[FOLGA * k, FOLGA * k], [(w - FOLGA) * k, FOLGA * k]], shape: 'straight', start: 'none', end: 'none', strokeWidth: 1, ink: erro ? 'rosa' : 'cinza', ...(l.tracejado ? { strokeStyle: 'dashed' } : {}) });
    if (t) no('text', t.linhas[0].x - 4, l.y1 - 14, t.linhas[0].w * 1.14 + 14, undefined, { text: t.linhas[0].t, size: 's', ink: erro ? 'rosa' : 'cinza' });
  });

  // a ligação guarda o caminho do motor, contado dos encaixes: a ida, a volta e os desvios ficam onde estavam
  const caixa = (id: string) => z.caixas.find((c) => c.tipo === 'passo' && c.de === id)!;
  /** O lado sai da direção do primeiro trecho: perto do canto, a borda mais próxima engana. */
  const lado = ([x, y]: Pt, [a, b]: Pt): Lado => (Math.abs(a - x) > Math.abs(b - y) ? (a > x ? 'r' : 'l') : b > y ? 'b' : 't');
  const encaixe = (c: Caixa, l: Lado): Pt => (l === 't' ? [c.x + c.w / 2, c.y] : l === 'b' ? [c.x + c.w / 2, c.y + c.h] : l === 'l' ? [c.x, c.y + c.h / 2] : [c.x + c.w, c.y + c.h / 2]);
  const edges = z.fios.map((f): TramaEdge => {
    const l = d.ligas.find((x) => x.id === f.id)!, p = f.pontos, u = p.length - 1, ls = lado(p[0], p[1]), lt = lado(p[u], p[u - 1]), s = encaixe(caixa(f.de), ls), t = encaixe(caixa(f.para), lt), r = l.rotulo && z.caixas.find((c) => c.tipo === 'rotulo' && c.de === f.id);
    return { id: `${pre}-${++q}`, source: idDe.get(f.de)!, target: idDe.get(f.para)!, sourceHandle: ls, targetHandle: lt, type: 'flow', ...(n.parentId ? { zIndex: 1 } : {}),
      data: { shape: 'smooth', head: 'triangle', pontos: p.map(([x, y], i): Pt => { const [a, b] = i === u ? t : s; return [n2((x - a) * k), n2((y - b) * k)]; }), ...(l.rotulo ? { label: l.rotulo, letra: n2(11 * k), ...(r ? { em: fracao(p, [r.x + r.w / 2, r.y + r.h / 2]) } : {}) } : {}),
        ...(f.tipo === 'principal' ? {} : { dashed: true }), ...(f.tipo === 'erro' ? { color: 'rosa' as const } : {}) } };
  });
  return { nodes: [...fundo, ...frente], edges };
}
/** A que fração do comprimento do caminho fica o ponto dele mais perto de `c`. */
function fracao(p: Pt[], c: Pt): number {
  let feito = 0, melhor = Infinity, onde = 0; const total = p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0) || 1;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = p[i - 1], w = p[i][0] - a, h = p[i][1] - b, comp = Math.hypot(w, h) || 1, t = Math.max(0, Math.min(1, ((c[0] - a) * w + (c[1] - b) * h) / comp ** 2)), dist = Math.hypot(a + w * t - c[0], b + h * t - c[1]);
    if (dist < melhor) { melhor = dist; onde = feito + comp * t; } feito += comp;
  }
  return Math.round((onde / total) * 10000) / 10000;
}
