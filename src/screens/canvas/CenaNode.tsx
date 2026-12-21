/**
 * Cena 3D no quadro: a foto da cena (fundo transparente, flutua no quadro como nas referências) com
 * rótulos e linhas guia em HTML nítido, legenda numerada ao lado e faixa de etapas embaixo.
 * Botões: girar, vistas, estilo, rótulos. Duplo clique abre o estúdio (órbita livre e edição).
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui';
import { normScene, SCENE_STYLES, type SceneData } from '../../data/scene';
import type { SceneAnchor } from '../../three/scene';
import { useNodes } from '@xyflow/react';
import { comEstoque, fontesDaCena, valorDaFonte } from '../../data/estoque';
import type { TramaNode } from '../../data/types';
import { useCanvasActions } from './context';
import { Ports, Resizer, useBorn, type P } from './nodes';
import { Esqueleto3D } from '../../components/agentes/Esqueleto';

export const openCena = (id: string) => window.dispatchEvent(new CustomEvent('trama:cena', { detail: { id } }));

/* Fila de fotos: uma por vez, sem travar o quadro; resultado guardado por conteúdo + tamanho. */
type Shot = { url: string; anchors: SceneAnchor[] };
const cache = new Map<string, Shot>();
const queue: { key: string; run: () => Promise<Shot>; done: ((s: Shot | null) => void)[] }[] = [];
let busy = false;
function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const job = queue.shift()!;
  const go = () => job.run().then((s) => { cache.set(job.key, s); if (cache.size > 60) cache.delete(cache.keys().next().value as string); job.done.forEach((f) => f(s)); })
    .catch(() => job.done.forEach((f) => f(null)))
    .finally(() => { busy = false; setTimeout(pump, 16); });
  const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (ric) ric(go, { timeout: 300 }); else setTimeout(go, 30);
}
function requestShot(d: SceneData, w: number, h: number): Promise<Shot | null> {
  const key = JSON.stringify([d.items, d.plats, d.links, d.style, d.accent, d.az, d.el, d.zoom, d.persp, d.bg, !!d.bgImg, d.ceu, d.contato, d.particulas, Math.round(w), Math.round(h)]);
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  return new Promise((res) => {
    const q = queue.find((j) => j.key === key);
    if (q) { q.done.push(res); return; }
    queue.push({ key, run: () => import('../../three/scene').then((m) => m.renderSceneImage(d, w, h, Math.min(2, window.devicePixelRatio || 1) * 1.25)), done: [res] });
    pump();
  });
}

/* Ao vivo: poucas cenas em movimento ao mesmo tempo (cada uma usa um contexto 3D do computador). */
const VIVAS_MAX = 3;
const vivas = new Set<string>();

/** Rótulos sem se sobrepor: cada um sobe pela linha guia até achar espaço. */
function layoutLabels(list: { id: string; ax: number; ay: number; t: string; s?: string }[], W: number) {
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const out: { id: string; ax: number; ay: number; x: number; y: number; w: number; h: number; L: number; t: string; s?: string }[] = [];
  for (const a of [...list].sort((p, q) => p.ay - q.ay)) {
    const w = Math.min(190, Math.max(a.t.length * 7.2, (a.s?.length ?? 0) * 5.6 > 190 ? 190 : (a.s?.length ?? 0) * 5.6) + 14);
    const lines = a.s ? Math.min(3, Math.ceil((a.s.length * 5.6) / (w - 12))) : 0;
    const h = 20 + lines * 13;
    let L = 30, x = Math.max(4, Math.min(W - w - 4, a.ax - w / 2));
    const hits = (y: number, xx: number) => placed.some((b) => xx < b.x1 + 6 && xx + w > b.x0 - 6 && y < b.y1 + 4 && y + h > b.y0 - 4);
    for (let k = 0; k < 14 && hits(a.ay - L - h, x); k++) {
      // tenta ao lado antes de subir
      const alt = [x + w * 0.6, x - w * 0.6].map((v) => Math.max(4, Math.min(W - w - 4, v))).find((v) => !hits(a.ay - L - h, v));
      if (alt != null) { x = alt; break; }
      L += 16;
    }
    const y = a.ay - L - h;
    placed.push({ x0: x, x1: x + w, y0: y, y1: y + h });
    out.push({ ...a, x, y, w, h, L });
  }
  return out;
}

/** Só escuta o quadro inteiro quando a cena tem estoque ligado a uma fonte; e só redesenha quando o número muda. */
export const CenaNode = memo(function CenaNode(props: P<Partial<SceneData>>) {
  const cru = useMemo(() => normScene(props.data), [props.data]);
  const temFonte = useMemo(() => fontesDaCena(cru).length > 0, [cru]);
  const semFonte = useMemo(() => comEstoque(cru, []), [cru]);
  return temFonte ? <CenaComFonte {...props} cru={cru} /> : <CenaCorpo {...props} d={semFonte} />;
});
function CenaComFonte(props: P<Partial<SceneData>> & { cru: SceneData }) {
  const nos = useNodes<TramaNode>();
  const valores = props.cru.items.map((i) => (i.fonte ? valorDaFonte(nos, i.fonte) : '')).join('|');
  const d = useMemo(() => comEstoque(props.cru, nos), [props.cru, valores]); // eslint-disable-line react-hooks/exhaustive-deps
  return <CenaCorpo {...props} d={d} />;
}
const CenaCorpo = memo(function CenaCorpo({ id, data, selected, width, height, d }: P<Partial<SceneData>> & { d: SceneData }) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const W = width || 640, H = height || 460;
  const side = (d.legend?.length ?? 0) > 0 || (d.labels === 'numeros' && d.items.some((i) => i.label));
  const legW = side ? Math.min(230, Math.max(170, W * 0.3)) : 0;
  const stepsH = d.steps?.length ? 58 : 0;
  const titleH = d.bg !== 'nenhum' && d.title ? 34 : 0;
  const imgW = Math.max(120, W - legW), imgH = Math.max(100, H - stepsH - titleH);
  const [shot, setShot] = useState<Shot | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      requestShot(d, imgW, imgH).then((s) => { if (!alive) return; if (s) { setShot(s); setErr(false); } else setErr(true); });
    }, 60);
    return () => { alive = false; clearTimeout(t); };
  }, [d, imgW, imgH]);
  // Ao vivo: monta o visualizador 3D dentro do card. O mouse não pega nele, então o card arrasta normal.
  const palco = useRef<HTMLDivElement>(null);
  const [aoVivo, setAoVivo] = useState(false);
  const [cheio, setCheio] = useState(false);
  const dRef = useRef(d); dRef.current = d;
  const viewer = useRef<{ set(d: SceneData): void; dispose(): void } | null>(null);
  useEffect(() => {
    if (!d.vivo) { setCheio(false); return; }
    if (vivas.size >= VIVAS_MAX && !vivas.has(id)) { setCheio(true); return; }
    let alive = true;
    vivas.add(id); setCheio(false);
    import('../../three/scene').then((m) => {
      if (!alive || !palco.current) return;
      try { const v = m.createSceneViewer(palco.current); v.setAnimate(true); v.set(dRef.current); viewer.current = v; setAoVivo(true); }
      catch { vivas.delete(id); setErr(true); }
    });
    return () => { alive = false; vivas.delete(id); viewer.current?.dispose(); viewer.current = null; setAoVivo(false); };
  }, [d.vivo, id]);
  useEffect(() => { viewer.current?.set(d); }, [d]);
  const dark = d.style === 'neon' || d.bg === 'escuro' || d.ceu === 'noite';
  const numbered = d.labels === 'numeros';
  const anchors = (shot?.anchors ?? []).filter((a) => a.visible);
  const labels = useMemo(() => (d.labels === 'nomes'
    ? layoutLabels(anchors.filter((a) => a.label).map((a) => ({ id: a.id, ax: a.x * imgW, ay: a.y * imgH, t: a.label!, s: a.sub })), imgW)
    : []), [anchors, imgW, imgH, d.labels]); // eslint-disable-line react-hooks/exhaustive-deps
  const legend = [
    ...(numbered ? anchors.filter((a) => a.label && a.n).sort((a, b) => a.n - b.n).map((a) => ({ n: a.n, t: a.label!, s: a.sub })) : []),
    ...(d.legend ?? []).map((l, i) => ({ n: numbered ? 0 : i + 1, t: l.t, s: l.s })),
  ];
  const turn = (k: number) => update(id, { az: (((d.az ?? 45) + k) % 360 + 360) % 360 });
  const setView = (az: number, el: number) => update(id, { az, el });
  const nextStyle = () => { const i = SCENE_STYLES.findIndex((s) => s.v === d.style); update(id, { style: SCENE_STYLES[(i + 1) % SCENE_STYLES.length].v }); };

  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={260} minHeight={200} />
      <div className={`el cena-el sel-able${born}${dark ? ' dark' : ''}${d.bg === 'nenhum' && !d.bgImg ? ' float' : ''}${d.bgImg ? ' photo' : ''}${selected ? ' on' : ''}`} style={{ width: W, height: H, ['--acc' as string]: d.accent, ...(d.bgImg ? { backgroundImage: `url("${d.bgImg}")` } : {}) }}
        onDoubleClick={(e) => { e.stopPropagation(); openCena(id); }}>
        <Ports />
        {titleH > 0 && <div className="cena-title"><b>{d.title}</b></div>}
        <div className="cena-body" style={{ height: H - stepsH - titleH }}>
          {side && (
            <ol className="cena-legend" style={{ width: legW }}>
              {legend.map((l, i) => (
                <li key={i}>{l.n > 0 && <u>{l.n}</u>}<span><b>{l.t}</b>{l.s && <small>{l.s}</small>}</span></li>
              ))}
            </ol>
          )}
          <div className="cena-img" style={{ width: imgW, height: imgH }}>
            {d.vivo && <div ref={palco} className="cena-vivo" aria-hidden />}
            {aoVivo && <span className="cena-vivo-tag"><i />AO VIVO</span>}
            {aoVivo ? null : shot ? <img src={shot.url} alt={d.title} draggable={false} /> : (err ? <div className="cena-wait">Não foi possível desenhar o 3D neste computador.</div> : <Esqueleto3D texto="Montando a cena…" />)}
            {shot && !aoVivo && numbered && anchors.filter((a) => a.n && a.label).map((a) => (
              <u key={a.id} className={`cena-num${a.hi ? ' hi' : ''}`} style={{ left: a.x * imgW, top: a.y * imgH }}>{a.n}</u>
            ))}
            {shot && !aoVivo && labels.length > 0 && (
              <svg className="cena-lines" width={imgW} height={imgH} aria-hidden>
                {labels.map((l) => <g key={l.id}><line x1={l.ax} y1={l.ay} x2={Math.max(l.x + 8, Math.min(l.x + l.w - 8, l.ax))} y2={l.y + l.h} /><circle cx={l.ax} cy={l.ay} r={2.6} /></g>)}
              </svg>
            )}
            {shot && !aoVivo && labels.map((l) => {
              const a = anchors.find((x) => x.id === l.id);
              return <div key={l.id} className={`cena-lab${a?.hi ? ' hi' : ''}`} style={{ left: l.x, top: l.y, width: l.w }}><b>{l.t}</b>{l.s && <span>{l.s}</span>}</div>;
            })}
          </div>
        </div>
        {stepsH > 0 && (
          <div className="cena-steps">
            {d.steps!.map((s, i) => <span key={i} className="cena-step"><u>{i + 1}</u>{s}{i < d.steps!.length - 1 && <Icon name="chev-r" size={12} />}</span>)}
          </div>
        )}
        {selected && (
          <div className="cena-tools nodrag" onDoubleClick={(e) => e.stopPropagation()}>
            <button title="Girar para a esquerda" aria-label="Girar para a esquerda" onClick={() => turn(-45)}><Icon name="undo" size={13} /></button>
            <button title="Girar para a direita" aria-label="Girar para a direita" onClick={() => turn(45)}><Icon name="redo" size={13} /></button>
            <span className="sep" />
            <button onClick={() => setView(d.az ?? 45, 35)} title="Vista isométrica">Iso</button>
            <button onClick={() => setView(d.az ?? 0, 89)} title="Vista de cima">Cima</button>
            <button onClick={() => setView(0, 12)} title="Vista de frente">Frente</button>
            <button onClick={() => setView(90, 12)} title="Vista de lado">Lado</button>
            <span className="sep" />
            <button onClick={nextStyle} title="Trocar estilo">{SCENE_STYLES.find((s) => s.v === d.style)?.t}</button>
            <button onClick={() => update(id, { labels: d.labels === 'nomes' ? 'numeros' : d.labels === 'numeros' ? 'off' : 'nomes' })} title="Rótulos: nomes, números ou nenhum">{d.labels === 'nomes' ? 'Nomes' : d.labels === 'numeros' ? 'Números' : 'Sem rótulos'}</button>
            <button className={d.vivo ? 'on' : ''} aria-pressed={!!d.vivo} onClick={() => update(id, { vivo: !d.vivo })} title={cheio ? `Só ${VIVAS_MAX} cenas ficam ao vivo ao mesmo tempo. Desligue outra para ligar esta.` : 'Mostrar a cena em movimento aqui no quadro'}>{cheio ? 'Ao vivo (cheio)' : 'Ao vivo'}</button>
            <button className="pri" onClick={() => openCena(id)}><Icon name="cube" size={13} />Abrir em 3D</button>
          </div>
        )}
      </div>
    </>
  );
});
