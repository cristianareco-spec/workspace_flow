/** Miniatura real de um espaço: desenha os elementos que existem no quadro, nas posições e proporções de verdade.
 *  Cada tipo leva a própria cor (a mesma do quadro). Quadros muito largos mostram o trecho com mais conteúdo. */
import { useMemo } from 'react';
import type { Board, TramaNode } from '../data/types';
import { varsDoEspaco, type CoresEspaco } from '../data/cores';

const PADRAO: Record<string, [number, number]> = { step: [240, 88], decision: [210, 96], milestone: [190, 40], doc: [240, 150], image: [240, 110], media: [240, 150], note: [280, 60], checklist: [240, 150], phase: [1000, 880], novelo: [360, 460], mutirao: [1120, 640] };
const COR: Record<string, string> = { step: 'var(--k-step)', decision: 'var(--k-decision)', milestone: 'var(--k-milestone)', doc: 'var(--k-doc)', image: 'var(--k-image)', media: 'var(--k-media)', link: 'var(--k-link)', checklist: 'var(--k-checklist)', note: 'var(--k-note)', novelo: 'var(--brand)' };
const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && /^\d/.test(v) ? parseFloat(v) : undefined);

type Caixa = { id: string; x: number; y: number; w: number; h: number; tipo: string; grupo: boolean };

export function medir(board: Board | undefined): Caixa[] {
  const nodes = (board?.nodes ?? []).filter((n) => !n.hidden).slice(0, 600);
  const porId = new Map<string, TramaNode>(nodes.map((n) => [n.id, n]));
  const pais = new Set(nodes.map((n) => n.parentId).filter(Boolean) as string[]);
  const abs = (n: TramaNode, fundo = 0): { x: number; y: number } => {
    const p = n.parentId && fundo < 8 ? porId.get(n.parentId) : undefined;
    const b = p ? abs(p, fundo + 1) : { x: 0, y: 0 };
    return { x: b.x + (n.position?.x ?? 0), y: b.y + (n.position?.y ?? 0) };
  };
  return nodes.map((n) => {
    const tipo = String(n.type ?? '');
    const pad = PADRAO[tipo] ?? [220, 110];
    const st = (n.style ?? {}) as { width?: unknown; height?: unknown };
    const w = num(n.width) ?? num(n.measured?.width) ?? num(st.width) ?? pad[0];
    const h = num(n.height) ?? num(n.measured?.height) ?? num(st.height) ?? pad[1];
    return { id: n.id, ...abs(n), w, h, tipo, grupo: pais.has(n.id) || tipo === 'phase' };
  });
}

export function MiniBoard({ board, height = 148, cores }: { board: Board | undefined; height?: number; cores?: CoresEspaco }) {
  const d = useMemo(() => {
    const cx = medir(board);
    if (!cx.length) return null;
    let x0 = Math.min(...cx.map((c) => c.x)), x1 = Math.max(...cx.map((c) => c.x + c.w));
    const y0 = Math.min(...cx.map((c) => c.y)), y1 = Math.max(...cx.map((c) => c.y + c.h));
    const alt = Math.max(120, y1 - y0);
    // Quadro largo demais: mostra a janela em volta do grupo com mais elementos dentro.
    if ((x1 - x0) / alt > 2.8) {
      const folhas = cx.filter((c) => !c.grupo);
      const grupos = cx.filter((c) => c.grupo);
      const dentro = (g: Caixa) => folhas.filter((f) => f.x >= g.x && f.x + f.w <= g.x + g.w + 1 && f.y >= g.y - 1 && f.y + f.h <= g.y + g.h + 1).length;
      const melhor = grupos.map((g) => ({ g, n: dentro(g) })).sort((a, b) => b.n - a.n)[0];
      const ordem = folhas.map((f) => f.x + f.w / 2).sort((a, b) => a - b);
      const meio = melhor && melhor.n > 0 ? melhor.g.x + melhor.g.w / 2 : ordem.length ? ordem[Math.floor(ordem.length / 2)] : (x0 + x1) / 2;
      const larg = alt * 2.4;
      const ini = Math.min(Math.max(meio - larg / 2, x0), x1 - larg);
      x0 = ini; x1 = ini + larg;
    }
    const m = Math.max(x1 - x0, alt) * 0.045;
    const centro = new Map(cx.map((c) => [c.id, [c.x + c.w / 2, c.y + c.h / 2] as const]));
    const fios = (board?.edges ?? []).slice(0, 400).map((e) => [centro.get(e.source), centro.get(e.target)] as const).filter((p): p is readonly [readonly [number, number], readonly [number, number]] => !!p[0] && !!p[1]);
    return { cx, fios, vb: `${x0 - m} ${y0 - m} ${x1 - x0 + 2 * m} ${alt + 2 * m}`, esc: (alt + 2 * m) / height };
  }, [board, height]);

  if (!d) return <div className="mini mini-vazio" style={{ height }} />;
  const t = d.esc; // quantas unidades do quadro valem 1 px da miniatura
  return (
    <div className="mini" style={{ height, ...(varsDoEspaco(cores) as React.CSSProperties) }}>
      <svg viewBox={d.vb} preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true">
        {d.cx.filter((c) => c.grupo).map((c) => <rect key={c.id} className="mini-grupo" x={c.x} y={c.y} width={c.w} height={c.h} rx={10 * t} strokeWidth={t} />)}
        {d.fios.map(([a, b], i) => <line key={i} className="mini-fio" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth={t} />)}
        {d.cx.filter((c) => !c.grupo).map((c) => c.tipo === 'mutirao' ? <Tear key={c.id} c={c} t={t} /> : (
          <g key={c.id}>
            <rect className={`mini-el${c.tipo === 'note' ? ' nota' : ''}`} x={c.x} y={c.y} width={c.w} height={c.h} rx={Math.min(3 * t, c.h / 3)} strokeWidth={t} />
            <rect x={c.x} y={c.y} width={Math.max(2.5 * t, c.w * 0.04)} height={c.h} rx={1.2 * t} fill={COR[c.tipo] ?? 'var(--text-3)'} />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** O mutirão em miniatura: os fios de cada um e a malha que eles tecem. */
const FIOS = ['var(--c-azul-ln)', 'var(--brand)', 'var(--c-amarelo-ln)'];
function Tear({ c, t }: { c: Caixa; t: number }) {
  const linha = (i: number) => c.y + c.h * (0.3 + 0.2 * i);
  return (
    <g>
      <rect className="mini-el" x={c.x} y={c.y} width={c.w} height={c.h} rx={Math.min(3 * t, c.h / 3)} strokeWidth={t} />
      {FIOS.map((cor, i) => <g key={cor}>
        <line x1={c.x + c.w * 0.07} x2={c.x + c.w * 0.68} y1={linha(i)} y2={linha(i)} stroke={cor} strokeWidth={Math.max(1.6 * t, c.h * 0.03)} strokeLinecap="round" />
        <rect x={c.x + c.w * 0.77} y={linha(i) - c.h * 0.1} width={c.w * 0.16} height={c.h * 0.2} fill={cor} />
      </g>)}
    </g>
  );
}
