/**
 * Estúdio da Cena 3D: catálogo de peças à esquerda, cena no meio (girar, aproximar, ver de qualquer
 * lado, clicar para escolher, arrastar para mover) e propriedades à direita (rótulo, destaque,
 * quantidade, giro, tamanho, plataforma e ligações com fluxo).
 */
import { PhotoPick } from './PhotoPick';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui';
import {
  ACCENTS, autoPlace, ESTOQUE, nivelEstoque, desmontar, DESMONTAVEIS, KIT_MATS, KIT_MAT_LABEL, kitDims, LINK_LABEL, newItemId, newLinkId, newPlatId, normScene, PROP_GROUPS, PROP_KINDS, PROPS, SCENE_STYLES,
  type LinkKind, type PropKind, type SceneData, type SceneItem, type ScenePlat,
} from '../../data/scene';
import type { SceneViewer } from '../../three/scene';
import { comEstoque, fmtQtd, valorDaFonte } from '../../data/estoque';
import { boardSources, rowsOf } from '../../data/boardData';
import type { TramaNode } from '../../data/types';
import { Esqueleto3D } from '../../components/agentes/Esqueleto';

const BUILDINGS = new Set<PropKind>(['predio', 'hospital', 'casa', 'casa_moderna', 'fabrica', 'armazem', 'loja']);
const TONES: { v: NonNullable<ScenePlat['tone']>; t: string }[] = [
  { v: 'claro', t: 'Claro' }, { v: 'destaque', t: 'Destaque' }, { v: 'escuro', t: 'Escuro' }, { v: 'grama', t: 'Grama' }, { v: 'asfalto', t: 'Asfalto' }, { v: 'vidro', t: 'Vidro' },
];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="sc-f"><span className="v3-lb">{label}</span>{children}</label>;
}
const stop = (e: React.KeyboardEvent) => e.stopPropagation();

export function CenaStudio({ data, nodes = [], onChange, onClose, onInsertImage }: {
  data: Partial<SceneData>;
  /** elementos do quadro: de onde o estoque das peças pode vir */
  nodes?: TramaNode[];
  onChange: (patch: Partial<SceneData>) => void;
  onClose: () => void;
  onInsertImage: (png: string) => void;
}) {
  const d = useMemo(() => normScene(data), [data]);
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<SceneViewer | null>(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [anim, setAnim] = useState(true);
  const [q, setQ] = useState('');
  const dref = useRef(d); dref.current = d;
  // o que vai para o 3D: a mesma cena, com as quantidades de estoque já lidas da fonte
  const vista = useMemo(() => comEstoque(d, nodes), [d, nodes]);
  const vref = useRef(vista); vref.current = vista;

  useEffect(() => {
    let dead = false;
    import('../../three/scene').then(({ createSceneViewer }) => {
      if (dead || !host.current) return;
      try {
        const v = createSceneViewer(host.current);
        viewer.current = v;
        v.onPick((id) => setSel(id));
        v.onMove((id, x, z, done) => {
          if (!done) return;
          const cur = dref.current;
          if (cur.items.some((i) => i.id === id)) onChange({ items: cur.items.map((i) => (i.id === id ? { ...i, x, z } : i)) });
          else {
            const p = cur.plats.find((pp) => pp.id === id); if (!p) return;
            const dx = x - p.x, dz = z - p.z;
            // a plataforma leva junto as peças que estão nela
            onChange({ plats: cur.plats.map((pp) => (pp.id === id ? { ...pp, x, z } : pp)), items: cur.items.map((i) => (i.p === id ? { ...i, x: i.x + dx, z: i.z + dz } : i)) });
          }
        });
        v.onView((vw) => onChange({ az: vw.az, el: vw.el, zoom: vw.zoom }));
        setReady(true);
      } catch (e) { setErr('Não foi possível iniciar o 3D neste computador (WebGL indisponível). ' + (e as Error).message); }
    });
    return () => { dead = true; viewer.current?.dispose(); viewer.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // a vista (az/el/zoom) vem do próprio estúdio: não reconstrói por ela
  const sceneKey = JSON.stringify([vista.items, d.plats, d.links, d.style, d.accent, d.persp, d.labels, d.bg, d.ceu, d.contato, d.particulas]);
  useEffect(() => { if (ready) viewer.current?.set(vref.current); }, [ready, sceneKey]);
  useEffect(() => { viewer.current?.select(sel); }, [sel, ready, sceneKey]);
  useEffect(() => { viewer.current?.setAnimate(anim); }, [anim, ready]);

  const item = d.items.find((i) => i.id === sel);
  const plat = d.plats.find((p) => p.id === sel);
  const setItem = (patch: Partial<SceneItem>) => item && onChange({ items: d.items.map((i) => (i.id === item.id ? { ...i, ...patch } : i)) });
  const setPlat = (patch: Partial<ScenePlat>) => plat && onChange({ plats: d.plats.map((p) => (p.id === plat.id ? { ...p, ...patch } : p)) });
  const add = (t: PropKind) => {
    const c = viewer.current?.centerPoint() ?? { x: 0, z: 0 };
    const onPlat = plat ?? (item?.p ? d.plats.find((p) => p.id === item.p) : undefined);
    // sem plataforma: procura lugar livre perto do centro da tela (área provisória de 60 × 60 m)
    const area: ScenePlat = onPlat ?? { id: '__tmp', x: c.x, z: c.z, w: 60, d: 60 };
    const fresh = { id: newItemId(), t, p: area.id, ...(PROPS[t].kit ? {} : { label: PROPS[t].label }) } as Omit<SceneItem, 'x' | 'z'>;
    const placed = autoPlace([...d.items, fresh], [...d.plats, area]);
    const it = { ...placed.find((i) => i.id === fresh.id)!, ...(onPlat ? {} : { p: undefined }) };
    onChange({ items: [...d.items, it] }); setSel(it.id);
  };
  const addPlat = () => {
    const c = viewer.current?.centerPoint() ?? { x: 0, z: 0 };
    const p: ScenePlat = { id: newPlatId(), x: c.x, z: c.z + (d.plats.length ? 4 : 0), w: 8, d: 6, tone: 'claro', label: 'Nova área' };
    onChange({ plats: [...d.plats, p] }); setSel(p.id);
  };
  const remove = (id: string) => {
    onChange({ items: d.items.filter((i) => i.id !== id).map((i) => (i.p === id ? { ...i, p: undefined } : i)), plats: d.plats.filter((p) => p.id !== id), links: d.links.filter((l) => l.a !== id && l.b !== id) });
    setSel(null);
  };
  const duplicate = () => {
    if (item) { const n = { ...item, id: newItemId(), x: item.x + 1.5, z: item.z + 1.5 }; onChange({ items: [...d.items, n] }); setSel(n.id); }
  };
  /** Troca a construção pronta pelas peças soltas (piso, paredes, cobertura) no mesmo lugar. */
  const desmontarItem = () => {
    if (!item) return;
    const pecas = desmontar(item);
    onChange({ items: [...d.items.filter((i) => i.id !== item.id), ...pecas], links: d.links.filter((l) => l.a !== item.id && l.b !== item.id) });
    setSel(pecas[0].id);
  };
  const links = d.links.filter((l) => sel && (l.a === sel || l.b === sel));
  const nameOf = (id: string) => { const i = d.items.find((x) => x.id === id); if (i) return i.label || PROPS[i.t].label; return d.plats.find((p) => p.id === id)?.label ?? 'Área'; };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.key === 'Escape') { e.stopPropagation(); if (sel) setSel(null); else onClose(); return; }
      if (!sel) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); remove(sel); }
      else if (e.key.toLowerCase() === 'd' && item) { e.preventDefault(); e.stopPropagation(); duplicate(); }
      else if (e.key.toLowerCase() === 'r' && item) { e.stopPropagation(); const g = e.altKey ? 5 : 45; setItem({ ry: (((item.ry ?? 0) + (e.shiftKey ? -g : g)) % 360 + 360) % 360 }); }
      else if ((e.key === 'PageUp' || e.key === 'PageDown') && item) { e.preventDefault(); e.stopPropagation(); const st = e.altKey ? 0.05 : e.shiftKey ? 1 : 0.25; setItem({ y: Math.max(0, +((item.y ?? 0) + (e.key === 'PageUp' ? st : -st)).toFixed(2)) }); }
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault(); e.stopPropagation();
        const st = e.altKey ? 0.05 : e.shiftKey ? 2 : 0.5, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dz = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
        if (item) setItem({ x: item.x + dx, z: item.z + dz });
        else if (plat) onChange({ plats: d.plats.map((p) => (p.id === plat.id ? { ...p, x: p.x + dx, z: p.z + dz } : p)), items: d.items.map((i) => (i.p === plat.id ? { ...i, x: i.x + dx, z: i.z + dz } : i)) });
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const lines = (arr?: { t: string; s?: string }[]) => (arr ?? []).map((l) => (l.s ? `${l.t} — ${l.s}` : l.t)).join('\n');
  const parse = (txt: string) => txt.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => { const [t, ...s] = x.split(/\s+[—-]\s+/); return { t, ...(s.length ? { s: s.join(' — ') } : {}) }; });
  const filtered = (g: string) => PROP_KINDS.filter((k) => PROPS[k].group === g && (!q || PROPS[k].label.toLowerCase().includes(q.toLowerCase())));

  return (
    <motion.div className={`v3d sc-studio${d.style === 'neon' || d.bg === 'escuro' || d.ceu === 'noite' ? ' dark' : ''}`} role="dialog" aria-label="Estúdio da cena 3D" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <div className="v3-top">
        <div className="v3-title">
          <input className="bs-title" value={d.title} aria-label="Nome da cena" onChange={(e) => onChange({ title: e.target.value })} onKeyDown={stop} />
          <span>{d.items.length} peças · {d.links.length} ligações</span>
        </div>
        <div className="v3-tabs sc-styles" role="radiogroup" aria-label="Estilo">
          {SCENE_STYLES.map((s) => <button key={s.v} role="radio" aria-checked={d.style === s.v} className={d.style === s.v ? 'on' : ''} title={s.d} onClick={() => onChange({ style: s.v })}>{s.t}</button>)}
        </div>
        <div className="v3-acts">
          <div className="sc-swatches" role="radiogroup" aria-label="Cor de destaque">
            {ACCENTS.map((c) => <button key={c} role="radio" aria-checked={d.accent === c} aria-label={`Destaque ${c}`} className={d.accent === c ? 'on' : ''} style={{ background: c }} onClick={() => onChange({ accent: c })} />)}
          </div>
          <div className="v3-mode" role="group" aria-label="Vista">
            <button onClick={() => viewer.current?.view(d.az ?? 45, 35)}>Iso</button>
            <button onClick={() => viewer.current?.view(0, 89)}>Cima</button>
            <button onClick={() => viewer.current?.view(0, 12)}>Frente</button>
            <button onClick={() => viewer.current?.view(90, 12)}>Lado</button>
          </div>
          <button className={`btn g ${d.persp ? 'on' : ''}`} aria-pressed={!!d.persp} onClick={() => onChange({ persp: !d.persp })} title="Perspectiva (desligada: isométrica, como as ilustrações técnicas)">Perspectiva</button>
          <button className={`btn g ${anim ? 'on' : ''}`} aria-pressed={anim} onClick={() => setAnim((v) => !v)} title="Cena viva: caixas andando nas esteiras, veículos indo e voltando pelas rotas, fluxo nas ligações e turbinas girando"><Icon name="play" size={13} />Animar</button>
          <button className="btn" disabled={!ready} onClick={() => { const png = viewer.current?.snapshot(1600); if (png) onInsertImage(png); }}><Icon name="img" />Inserir imagem</button>
          <button className="btn g i" aria-label="Fechar estúdio" title="Fechar (Esc)" onClick={onClose}><Icon name="x" /></button>
        </div>
      </div>
      <div className="v3-stage">
        <div ref={host} className="bs-gl" />
        {!ready && !err && <Esqueleto3D texto="Montando a cena 3D…" />}
        {err && <div className="bs-err" role="alert">{err}</div>}
        {!d.items.length && !d.plats.length && <div className="sc-empty">Comece pelas Peças de construção (piso, paredes, telhado) e monte parte por parte. Ou peça à IA: “monte um data center com suporte, processamento, armazenamento e distribuição”.</div>}

        <aside className="v3-panel left sc-cat" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
          <input className="sc-search" placeholder="Procurar peça…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={stop} aria-label="Procurar peça" />
          <button className="btn sm" onClick={addPlat}><Icon name="plus" size={13} />Plataforma / área</button>
          {PROP_GROUPS.map((g) => filtered(g).length > 0 && (
            <div key={g} className="sc-grp">
              <div className="v3-h">{g}</div>
              <div className="sc-items">
                {filtered(g).map((k) => <button key={k} className="sc-add" onClick={() => add(k)} title={PROPS[k].hint ?? `Adicionar ${PROPS[k].label}`}>{PROPS[k].label}</button>)}
              </div>
            </div>
          ))}
        </aside>

        <aside className="v3-panel right sc-props v3-card" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
          {item ? <>
            <div className="v3-h">{PROPS[item.t].label}</div>
            <Field label="Rótulo"><input value={item.label ?? ''} onChange={(e) => setItem({ label: e.target.value || undefined })} onKeyDown={stop} /></Field>
            <Field label="Detalhe"><textarea rows={2} value={item.sub ?? ''} onChange={(e) => setItem({ sub: e.target.value || undefined })} onKeyDown={stop} /></Field>
            <div className="v3-ctl">
              <button className={`sp-tg${item.hi ? ' on' : ''}`} role="switch" aria-checked={!!item.hi} onClick={() => setItem({ hi: !item.hi })}><i />Destaque</button>
              {(item.t === 'esteira') && <button className={`sp-tg${item.on !== false ? ' on' : ''}`} role="switch" aria-checked={item.on !== false} onClick={() => setItem({ on: item.on === false })}><i />Caixas andando</button>}
              {(item.t === 'turbina') && <button className={`sp-tg${item.on !== false ? ' on' : ''}`} role="switch" aria-checked={item.on !== false} onClick={() => setItem({ on: item.on === false })}><i />Girando</button>}
            </div>
            {PROPS[item.t].n && <Field label={`${PROPS[item.t].nLabel} · ${item.n ?? PROPS[item.t].n![2]}`}><input type="range" min={PROPS[item.t].n![0]} max={PROPS[item.t].n![1]} value={item.n ?? PROPS[item.t].n![2]} onChange={(e) => setItem({ n: Number(e.target.value) })} /></Field>}
            {ESTOQUE[item.t] && <Estoque item={item} nodes={nodes} setItem={setItem} />}
            {BUILDINGS.has(item.t) && <Field label={`Placas no telhado · ${item.solar ?? 0} fileiras`}><input type="range" min={0} max={6} value={item.solar ?? 0} onChange={(e) => setItem({ solar: Number(e.target.value) })} /></Field>}
            {PROPS[item.t].kit ? (() => {
              const k = kitDims(item), lim = PROPS[item.t].kit!;
              const lado = (rot: string, c: 'w' | 'h' | 'd', v: number) => (
                <Field label={`${rot} · ${v.toFixed(2).replace('.', ',')} m`}>
                  <div className="sc-med">
                    <input type="range" min={lim.min} max={Math.min(lim.max, Math.max(4, v * 2.5))} step={0.05} value={v} aria-label={rot} onChange={(e) => setItem({ [c]: Number(e.target.value) })} />
                    <input type="number" min={lim.min} max={lim.max} step={0.05} value={v} aria-label={`${rot} em metros`} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n > 0) setItem({ [c]: n }); }} onKeyDown={stop} />
                  </div>
                </Field>
              );
              return <>
                {lado('Largura', 'w', k.w)}
                {item.t !== 'placa_solar' && lado('Altura', 'h', k.h)}
                {lado(item.t.startsWith('parede') ? 'Espessura' : 'Profundidade', 'd', k.d)}
                {item.t === 'placa_solar'
                  ? <Field label={`Inclinação · ${item.inc ?? 15}°`}><input type="range" min={0} max={80} step={1} value={item.inc ?? 15} onChange={(e) => setItem({ inc: Number(e.target.value) })} /></Field>
                  : item.t !== 'caixa' && <div className="v3-ctl sc-mats" role="radiogroup" aria-label="Material">{KIT_MATS.map((m) => <button key={m} role="radio" aria-checked={item.mat === m} className={`sp-chip${item.mat === m ? ' on' : ''}`} onClick={() => setItem({ mat: item.mat === m ? undefined : m })}>{KIT_MAT_LABEL[m]}</button>)}</div>}
              </>;
            })() : <Field label={`Tamanho · ${Math.round((item.s ?? 1) * 100)}%`}><input type="range" min={0.4} max={3} step={0.1} value={item.s ?? 1} onChange={(e) => setItem({ s: Number(e.target.value) })} /></Field>}
            <Field label={`Elevação · ${(item.y ?? 0).toFixed(2).replace('.', ',')} m do chão`}><input type="range" min={0} max={Math.max(12, (item.y ?? 0) * 1.5)} step={0.05} value={item.y ?? 0} onChange={(e) => setItem({ y: Number(e.target.value) || undefined })} /></Field>
            <Field label={`Giro · ${Math.round(item.ry ?? 0)}°`}>
              <div className="sc-med">
                <input type="range" min={0} max={359} step={1} value={item.ry ?? 0} aria-label="Giro" onChange={(e) => setItem({ ry: Number(e.target.value) })} />
                <button className="btn sm g" title="Girar 45° para a esquerda" onClick={() => setItem({ ry: ((item.ry ?? 0) - 45 + 360) % 360 })}><Icon name="undo" size={12} /></button>
                <button className="btn sm g" title="Girar 45° para a direita (tecla R)" onClick={() => setItem({ ry: ((item.ry ?? 0) + 45) % 360 })}><Icon name="redo" size={12} /></button>
              </div>
            </Field>
            {DESMONTAVEIS.includes(item.t) && <button className="btn sm sc-desm" onClick={desmontarItem} title="Troca esta construção por piso, paredes e cobertura soltos, para mexer em cada parte"><Icon name="frame" size={13} />Desmontar em peças</button>}
            {d.plats.length > 0 && <Field label="Sobre a área">
              <select value={item.p ?? ''} onChange={(e) => setItem({ p: e.target.value || undefined })}>
                <option value="">Chão</option>
                {d.plats.map((p) => <option key={p.id} value={p.id}>{p.label || 'Área'}</option>)}
              </select>
            </Field>}
          </> : plat ? <>
            <div className="v3-h">Plataforma / área</div>
            <Field label="Nome"><input value={plat.label ?? ''} onChange={(e) => setPlat({ label: e.target.value || undefined })} onKeyDown={stop} /></Field>
            <Field label="Detalhe"><textarea rows={2} value={plat.sub ?? ''} onChange={(e) => setPlat({ sub: e.target.value || undefined })} onKeyDown={stop} /></Field>
            <Field label={`Largura · ${plat.w} m`}><input type="range" min={2} max={60} step={0.5} value={plat.w} onChange={(e) => setPlat({ w: Number(e.target.value) })} /></Field>
            <Field label={`Profundidade · ${plat.d} m`}><input type="range" min={2} max={60} step={0.5} value={plat.d} onChange={(e) => setPlat({ d: Number(e.target.value) })} /></Field>
            <Field label={`Altura (andar) · ${plat.y ?? 0} m`}><input type="range" min={0} max={30} step={0.5} value={plat.y ?? 0} onChange={(e) => { const y = Number(e.target.value); setPlat({ y }); }} /></Field>
            <div className="v3-ctl">{TONES.map((t) => <button key={t.v} className={`sp-chip${(plat.tone ?? 'claro') === t.v ? ' on' : ''}`} onClick={() => setPlat({ tone: t.v })}>{t.t}</button>)}</div>
          </> : <>
            <div className="v3-h">Cena</div>
            <div className="v3-note">Clique numa peça para editar. Arraste a peça escolhida para mover. Teclas: R gira, D duplica, Delete apaga, setas movem, PageUp e PageDown sobem e descem. Com Alt, o passo fica fino (5 cm, 5°).</div>
            <Field label="Rótulos">
              <div className="v3-ctl">{(['nomes', 'numeros', 'off'] as const).map((m) => <button key={m} className={`sp-chip${d.labels === m ? ' on' : ''}`} onClick={() => onChange({ labels: m })}>{m === 'nomes' ? 'Nomes' : m === 'numeros' ? 'Números' : 'Nenhum'}</button>)}</div>
            </Field>
            <Field label="Fundo do card">
              <div className="v3-ctl">{(['nenhum', 'claro', 'escuro'] as const).map((m) => <button key={m} className={`sp-chip${(d.bg ?? 'nenhum') === m ? ' on' : ''}`} onClick={() => onChange({ bg: m })}>{m === 'nenhum' ? 'Transparente' : m === 'claro' ? 'Claro' : 'Escuro'}</button>)}</div>
              <div className="v3-ctl"><PhotoPick value={d.bgImg} onChange={(bgImg) => onChange({ bgImg })} /></div>
            </Field>
            <Field label="Céu">
              <div className="v3-ctl">{([undefined, 'dia', 'tarde', 'noite'] as const).map((m) => <button key={m ?? 'sem'} className={`sp-chip${d.ceu === m ? ' on' : ''}`} aria-pressed={d.ceu === m} onClick={() => onChange({ ceu: m })}>{m === undefined ? 'Sem céu' : m === 'dia' ? 'Dia' : m === 'tarde' ? 'Fim de tarde' : 'Noite'}</button>)}</div>
            </Field>
            <Field label="Sombra de contato">
              <div className="v3-ctl"><button className={`sp-chip${d.contato ? ' on' : ''}`} aria-pressed={!!d.contato} onClick={() => onChange({ contato: !d.contato || undefined })} title="Mancha suave sob cada peça: assenta a peça no chão e acompanha os veículos">{d.contato ? 'Ligada' : 'Desligada'}</button></div>
            </Field>
            <Field label="Partículas no ar">
              <div className="v3-ctl">{([undefined, 'poeira', 'chuva', 'neve', 'vagalumes'] as const).map((m) => <button key={m ?? 'sem'} className={`sp-chip${d.particulas === m ? ' on' : ''}`} aria-pressed={d.particulas === m} onClick={() => onChange({ particulas: m })}>{m === undefined ? 'Nenhuma' : m === 'poeira' ? 'Poeira' : m === 'chuva' ? 'Chuva' : m === 'neve' ? 'Neve' : 'Vagalumes'}</button>)}</div>
            </Field>
            <Field label="Legenda (uma por linha: título — detalhe)"><textarea rows={4} defaultValue={lines(d.legend)} onBlur={(e) => onChange({ legend: parse(e.target.value) })} onKeyDown={stop} /></Field>
            <Field label="Etapas do fluxo (uma por linha)"><textarea rows={3} defaultValue={(d.steps ?? []).join('\n')} onBlur={(e) => onChange({ steps: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} onKeyDown={stop} /></Field>
          </>}
          {(item || plat) && <>
            <div className="v3-h sc-lk">Ligações</div>
            {links.map((l) => (
              <div key={l.id} className="sc-link">
                <span className="ell">{l.a === sel ? '→ ' : '← '}{nameOf(l.a === sel ? l.b : l.a)}</span>
                <select value={l.kind ?? 'dados'} aria-label="Tipo de ligação" onChange={(e) => onChange({ links: d.links.map((x) => (x.id === l.id ? { ...x, kind: e.target.value as LinkKind } : x)) })}>
                  {(Object.keys(LINK_LABEL) as LinkKind[]).map((k) => <option key={k} value={k}>{LINK_LABEL[k]}</option>)}
                </select>
                <button className="btn g i sm" aria-label="Remover ligação" onClick={() => onChange({ links: d.links.filter((x) => x.id !== l.id) })}><Icon name="x" size={12} /></button>
              </div>
            ))}
            <select className="sc-linkto" value="" aria-label="Ligar a" onChange={(e) => { const b = e.target.value; if (b && sel) onChange({ links: [...d.links, { id: newLinkId(), a: sel, b, kind: 'dados' }] }); }}>
              <option value="">Ligar a…</option>
              {[...d.items.filter((i) => i.id !== sel).map((i) => ({ id: i.id, t: i.label || PROPS[i.t].label })), ...d.plats.filter((p) => p.id !== sel).map((p) => ({ id: p.id, t: `Área: ${p.label || ''}` }))].map((o) => <option key={o.id} value={o.id}>{o.t}</option>)}
            </select>
            <div className="v3-ctl sc-acts">
              {item && <button className="btn sm g" onClick={duplicate}><Icon name="copy" size={12} />Duplicar</button>}
              <button className="btn sm g danger" onClick={() => sel && remove(sel)}><Icon name="trash" size={12} />Excluir</button>
            </div>
          </>}
        </aside>
      </div>
    </motion.div>
  );
}

/** Estoque da peça: número digitado ou lido de uma tabela/checklist do quadro. */
function Estoque({ item, nodes, setItem }: { item: SceneItem; nodes: TramaNode[]; setItem: (p: Partial<SceneItem>) => void }) {
  const e = ESTOQUE[item.t]!;
  const ligado = item.qtd != null || !!item.fonte;
  const fontes = useMemo(() => boardSources(nodes), [nodes]);
  const f = item.fonte;
  const base = f ? rowsOf(nodes, f.conta) : null;
  const lido = f ? valorDaFonte(nodes, f) : null;
  const nivel = nivelEstoque(f ? { ...item, qtd: lido ?? undefined } : item);
  const n = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v.replace(',', '.'))) ? undefined : Math.max(0, Number(v.replace(',', '.'))));
  const colunas = base ? (base.numeric.length ? base.numeric : base.cols.filter((c) => c !== base.title)) : [];
  return (
    <div className="sc-estq">
      <div className="v3-ctl">
        <button className={`sp-tg${ligado ? ' on' : ''}`} role="switch" aria-checked={ligado} onClick={() => setItem(ligado ? { qtd: undefined, cap: undefined, min: undefined, fonte: undefined } : { qtd: Math.round(e.max / 2), cap: e.max })}><i />Mostrar estoque</button>
      </div>
      {ligado && <>
        <Field label="De onde vem a quantidade">
          <select aria-label="Fonte do estoque" value={f?.conta ?? ''} onChange={(ev) => setItem(ev.target.value ? { fonte: { conta: ev.target.value, modo: 'contar' } } : { fonte: undefined, qtd: item.qtd ?? lido ?? 0 })}>
            <option value="">Número digitado</option>
            {fontes.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            {f && !fontes.some((s) => s.id === f.conta) && <option value={f.conta}>Fonte que não existe mais</option>}
          </select>
        </Field>
        {!f && <Field label={`Quantidade (${e.un})`}><input type="number" min={0} aria-label="Quantidade em estoque" value={item.qtd ?? 0} onChange={(ev) => setItem({ qtd: n(ev.target.value) ?? 0 })} onKeyDown={stop} /></Field>}
        {f && base && <>
          <Field label="Como contar">
            <select aria-label="Como contar" value={f.modo} onChange={(ev) => setItem({ fonte: { ...f, modo: ev.target.value as 'contar' | 'somar' | 'linha', campo: f.campo ?? colunas[0], linha: f.linha ?? base.rows[0]?.[base.title] } })}>
              <option value="contar">Contar as linhas</option>
              {colunas.length > 0 && <option value="somar">Somar uma coluna</option>}
              {colunas.length > 0 && <option value="linha">Valor de uma linha</option>}
            </select>
          </Field>
          {f.modo !== 'contar' && <Field label="Coluna"><select aria-label="Coluna do estoque" value={f.campo ?? colunas[0]} onChange={(ev) => setItem({ fonte: { ...f, campo: ev.target.value } })}>{colunas.map((c) => <option key={c}>{c}</option>)}</select></Field>}
          {f.modo === 'linha' && <Field label="Linha"><select aria-label="Linha do estoque" value={f.linha ?? ''} onChange={(ev) => setItem({ fonte: { ...f, linha: ev.target.value } })}>{base.rows.map((r, i) => <option key={i}>{r[base.title]}</option>)}</select></Field>}
        </>}
        <div className="sc-estq-2">
          <Field label="Capacidade"><input type="number" min={1} aria-label="Capacidade" placeholder={String(e.max)} value={item.cap ?? ''} onChange={(ev) => setItem({ cap: n(ev.target.value) || undefined })} onKeyDown={stop} /></Field>
          <Field label="Repor ao chegar em"><input type="number" min={0} aria-label="Ponto de reposição" placeholder="sem aviso" value={item.min ?? ''} onChange={(ev) => setItem({ min: n(ev.target.value) })} onKeyDown={stop} /></Field>
        </div>
        <div className={`sc-estq-agora${nivel?.baixo ? ' baixo' : ''}`} role="status">
          {nivel ? <><b>{fmtQtd(nivel.qtd)}</b> de {fmtQtd(nivel.cap)} {e.un}<i><i style={{ width: `${nivel.frac * 100}%` }} /></i>{nivel.baixo && <span>Hora de repor</span>}</>
            : <span>Sem dados: a fonte não existe mais ou não tem esse valor.</span>}
        </div>
      </>}
    </div>
  );
}
