import { useEffect, useMemo, useRef, useState } from 'react';
import { Markdown } from '../../components/Markdown';
import { renderPage } from './pdf';
import { motion, useReducedMotion } from 'motion/react';
import { Avatar, Icon, PersonName } from '../../components/ui';
import { useTrama } from '../../data/store';
import { KIND, type DocData, type ImageData, type MediaData, type PersonId, type StepData, type TramaNode } from '../../data/types';

export type Rect = { x: number; y: number; w: number; h: number };
export type Annotation = { who: PersonId; page: number; when: string; text: string };

type Props = {
  node: TramaNode;
  from: Rect;
  closing: boolean;
  /** Etapa de onde o conteúdo foi aberto (para "Etapa anterior / Próxima etapa"). */
  step: TramaNode | null;
  flowSteps: TramaNode[];
  usedIn: { step: TramaNode; meta: string }[];
  onClose: () => void;
  onStep: (id: string) => void;
  onCrop: (page: number) => void;
  onAnnotate: (a: Annotation) => void;
  onUpdate: (patch: Record<string, unknown>) => void;
  onCropImage: (dataUrl: string, page: number) => void;
  phaseName?: string;
};

const EASE = [0.2, 0, 0, 1] as const;
const INSET = { x: 64, y: 40 };

/** Painel de foco: o card se expande a partir da posição dele no canvas (520ms) sobre o canvas escurecido. */
export function FocusPanel(p: Props) {
  const reduce = useReducedMotion();
  const W = window.innerWidth - INSET.x * 2;
  const H = window.innerHeight - INSET.y * 2;
  const collapsed = {
    x: p.from.x - INSET.x, y: p.from.y - INSET.y,
    scaleX: p.from.w / W, scaleY: p.from.h / H, opacity: 0.4, borderRadius: 40,
  };
  const kind = KIND[p.node.type as keyof typeof KIND];
  const d = p.node.data as Record<string, unknown>;
  const stepIdx = p.step ? p.flowSteps.findIndex((s) => s.id === p.step!.id) : -1;
  const prev = stepIdx > 0 ? p.flowSteps[stepIdx - 1] : null;
  const next = stepIdx >= 0 && stepIdx < p.flowSteps.length - 1 ? p.flowSteps[stepIdx + 1] : null;
  const sd = p.step?.data as StepData | undefined;

  const meta = p.node.type === 'step' ? `ETAPA ${String(d.n)} · ${String(d.minutes)} MIN` : p.node.type === 'doc' ? `${d.pages} PÁG.` : p.node.type === 'media' ? `${d.minutes} MIN` : kind.label.toUpperCase();

  return (
    <>
      <motion.button
        className="focus-dim" aria-label="Fechar e voltar ao canvas" onClick={p.onClose}
        initial={{ opacity: 0 }} animate={{ opacity: p.closing ? 0 : 1 }}
        transition={{ duration: reduce ? 0.12 : 0.38, ease: [0, 0, 0.2, 1] }}
      />
      <motion.section
        className="focus-panel" role="dialog" aria-label={String(d.title)}
        style={{ left: INSET.x, top: INSET.y, width: W, height: H }}
        initial={reduce ? { opacity: 0 } : collapsed}
        animate={p.closing ? (reduce ? { opacity: 0 } : collapsed) : { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, borderRadius: 16 }}
        transition={{ duration: reduce ? 0.12 : p.closing ? 0.38 : 0.52, ease: EASE }}
      >
        <motion.div
          style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
          initial={{ opacity: 0 }} animate={{ opacity: p.closing ? 0 : 1 }}
          transition={{ duration: p.closing ? 0.12 : 0.2, delay: p.closing || reduce ? 0 : 0.38, ease: [0, 0, 0.2, 1] }}
        >
          <header className="row" style={{ height: 56, padding: '0 12px 0 16px', borderBottom: '1px solid var(--border)', justifyContent: 'space-between', flex: 'none' }}>
            <div className="row" style={{ gap: 10 }}>
              <span style={{ width: 32, height: 32, borderRadius: 8, background: `color-mix(in srgb, ${kind.color} 8%, transparent)`, color: kind.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={kind.icon} />
              </span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, lineHeight: '20px' }}>{String(d.title)}</div>
                <div className="mono t3">{meta}{sd && p.node.type !== 'step' ? ` · ABERTO DA ETAPA ${sd.n} · ${sd.title}` : ''}</div>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <span className="divider-v" />
              <button className="btn g" aria-label="Fechar" onClick={p.onClose}><span className="mono t3">ESC</span><Icon name="x" /></button>
            </div>
          </header>

          {(p.node.type === 'step' || (p.node.type === 'doc' && !d.url && typeof d.body === 'string')) && <TextBody key={p.node.id} {...p} />}
          {p.node.type === 'doc' && (d.url || typeof d.body !== 'string') && <DocBody key={p.step?.id ?? 'none'} {...p} />}
          {p.node.type === 'image' && <MediaShell aside={<UsedIn {...p} />}><ImageView data={d as ImageData} /></MediaShell>}
          {p.node.type === 'media' && <MediaShell aside={<UsedIn {...p} />}><VideoView data={d as MediaData} /></MediaShell>}

          <footer className="row" style={{ height: 52, padding: '0 12px', borderTop: '1px solid var(--border)', justifyContent: 'space-between', flex: 'none' }}>
            <button className="btn g" disabled={!prev} onClick={() => prev && p.onStep(prev.id)}>
              <Icon name="chev-r" style={{ transform: 'scaleX(-1)' }} />Etapa anterior
              {prev && <span className="t3">· {(prev.data as StepData).title}</span>}
            </button>
            <span className="mono t3">{sd ? `ETAPA ${sd.n} DE ${String(p.flowSteps.length).padStart(2, '0')}${p.phaseName ? ' · ' + p.phaseName.toUpperCase() : ''}` : 'FORA DO FLUXO'}</span>
            <button className="btn g" disabled={!next} onClick={() => next && p.onStep(next.id)}>
              Próxima etapa{next && <span className="t3">· {(next.data as StepData).title}</span>}<Icon name="chev-r" />
            </button>
          </footer>
        </motion.div>
      </motion.section>
    </>
  );
}

/* ---------- Documento (PDF) ---------- */
/** O número da seção é a marca do título no papel. Mais escuro que o coral puro: o papel é branco nos dois temas. */
const SECAO = { color: 'color-mix(in srgb, var(--accent) 80%, var(--ink))' };
function firstPage(meta: string) {
  const m = meta.match(/(\d+)/);
  return m ? Number(m[1]) : 1;
}

function DocBody(p: Props) {
  const d = p.node.data as DocData & { notes?: Annotation[] };
  const fromStep = p.step ? (p.step.data as StepData).attachments.find((a) => a.ref === p.node.id) : undefined;
  const [page, setPage] = useState(() => (fromStep ? firstPage(fromStep.meta) : 1));
  const [crop, setCrop] = useState(false);
  const [cuts, setCuts] = useState<number[]>([]);
  const thumbsRef = useRef<HTMLElement>(null);
  const linkedRange = useMemo(() => {
    const m = d.linked?.match(/(\d+)\D+(\d+)/);
    return m ? [Number(m[1]), Number(m[2])] : null;
  }, [d.linked]);

  useEffect(() => {
    thumbsRef.current?.querySelector(`[data-page="${page}"]`)?.scrollIntoView({ block: 'center' });
  }, [page]);

  const notes: Annotation[] = d.notes ?? [];
  const pages = Array.from({ length: d.pages || 1 }, (_, i) => i + 1);

  return (
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '148px minmax(0,1fr) 320px', minHeight: 0 }}>
      <nav ref={thumbsRef} aria-label="Páginas" style={{ borderRight: '1px solid var(--border)', overflow: 'auto', padding: '16px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, background: 'var(--canvas)' }}>
        {pages.map((n) => {
          const linked = linkedRange ? n >= linkedRange[0] && n <= linkedRange[1] : false;
          return (
            <button key={n} data-page={n} className="pdf-th" onClick={() => { setPage(n); setCrop(false); }} aria-label={`Página ${n}`} aria-current={n === page}>
              {d.url ? (
                <span style={{ position: 'relative', width: 76, borderRadius: 2, boxShadow: n === page ? '0 0 0 2px var(--accent)' : '0 0 0 1px var(--border)', background: '#fff', display: 'block' }}>
                  <PdfCanvas url={d.url} page={n} width={76} />
                  {linked && <span style={{ position: 'absolute', right: -5, top: -5, width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)', border: '2px solid var(--canvas)' }} />}
                </span>
              ) : (
              <span style={{ position: 'relative', width: 76, height: 98, background: '#fff', borderRadius: 2, padding: 7, display: 'flex', flexDirection: 'column', gap: 4, boxShadow: n === page ? '0 0 0 2px var(--accent)' : '0 0 0 1px var(--border)' }}>
                <span style={{ height: 4, width: '60%', background: 'var(--ink)', opacity: 0.6 }} />
                <span style={{ height: 2, background: '#DDE1EA' }} /><span style={{ height: 2, background: '#DDE1EA' }} />
                <span style={{ height: 2, width: '80%', background: '#DDE1EA' }} />
                <span style={{ height: 24, background: '#ECEEF3', marginTop: 2 }} />
                <span style={{ height: 2, background: '#DDE1EA' }} />
                {linked && <span style={{ position: 'absolute', right: -5, top: -5, width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)', border: '2px solid var(--canvas)' }} />}
              </span>
              )}
              <span className="mono" style={{ color: n === page ? 'var(--accent)' : 'var(--text-3)' }}>{n}</span>
            </button>
          );
        })}
        <span className="row mono t3" style={{ gap: 4, padding: '0 8px' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)' }} />VINCULADA</span>
      </nav>

      <div style={{ position: 'relative', overflow: 'auto', background: 'var(--surface-2)', display: 'flex', justifyContent: 'center', padding: '28px 0 40px' }}>
        <div style={{ position: 'absolute', right: 16, top: 16, zIndex: 2 }}>
          <button className={`btn ${crop ? 'on' : ''}`} onClick={() => { setCrop(!crop); if (!d.url) setPage(12); }} disabled={!d.url && !d.title.startsWith('Manual do executor')}>
            <Icon name="scissors" />Recortar trecho
          </button>
        </div>
        {d.url ? (
          <PdfPage url={d.url} page={page} crop={crop} onCancel={() => setCrop(false)}
            onCropped={(img) => { setCrop(false); setCuts((c) => [...c, page]); p.onCropImage(img, page); }} />
        ) : (
          <article className="paper" style={{ position: 'relative', width: 560, minHeight: 724, background: '#fff', boxShadow: 'var(--e1)', padding: '48px 56px', fontSize: 13, lineHeight: '20px', color: '#44506E', flex: 'none' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="mono t3">4 · EXECUÇÃO DA ORDEM DE SERVIÇO</span><span className="mono t3">PÁG. {page}</span>
            </div>
            {page === 12 && d.title.startsWith('Manual do executor') ? (
              <>
                <h3 style={{ margin: '20px 0 8px', fontSize: 17, lineHeight: '24px', color: 'var(--ink)', fontWeight: 600 }}><span style={SECAO}>4.2</span> Preenchimento do checklist</h3>
                <p style={{ margin: '0 0 10px' }}>O checklist abre quando a ordem entra em execução. Os itens variam conforme o Tipo de Nota e o Centro de Trabalho do equipamento.</p>
                <p style={{ margin: '0 0 10px' }}>Cada item deve ser marcado como Conforme, Não conforme ou Não se aplica.</p>
                <p style={{ margin: '0 0 14px', background: 'color-mix(in srgb, var(--accent) 8%, transparent)', boxShadow: 'inset 2px 0 0 var(--accent)', color: 'var(--ink)', padding: '6px 10px', borderRadius: 2 }}>
                  Itens marcados como Não se aplica exigem observação com no mínimo 10 caracteres. Sem a observação, o app não libera a etapa de medição.
                </p>
                <figure style={{ margin: '0 0 14px', position: 'relative' }}>
                  <div style={{ height: 200, background: '#F4F4F5', border: '1px solid rgb(var(--ink-rgb) / .10)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <PhoneFigure />
                  </div>
                  <figcaption className="mono t3" style={{ marginTop: 6 }}>FIGURA 12 · ITEM NÃO SE APLICA COM OBSERVAÇÃO</figcaption>
                  {crop && (
                    <>
                      <div className="crop" style={{ left: 150, top: 6, width: 150, height: 188 }}>
                        <span className="hd" style={{ position: 'absolute', left: -5, top: -5, width: 8, height: 8, background: '#fff', border: '1.5px solid var(--accent)', borderRadius: 2 }} />
                        <span className="hd" style={{ position: 'absolute', right: -5, bottom: -5, width: 8, height: 8, background: '#fff', border: '1.5px solid var(--accent)', borderRadius: 2 }} />
                      </div>
                      <div className="float pop row" style={{ position: 'absolute', left: 310, top: 120, padding: 4, borderRadius: 12, gap: 4 }}>
                        <button className="btn p" onClick={() => { setCrop(false); setCuts((c) => [...c, 12]); p.onCrop(12); }}><Icon name="img" />Criar card de imagem</button>
                        <button className="btn g" onClick={() => setCrop(false)}>Cancelar</button>
                      </div>
                    </>
                  )}
                </figure>
                <h3 style={{ margin: '18px 0 8px', fontSize: 15, lineHeight: '22px', color: 'var(--ink)', fontWeight: 600 }}><span style={SECAO}>4.3</span> Itens não conformes</h3>
                <p style={{ margin: 0 }}>Um item Não conforme gera uma nota de manutenção vinculada à ordem. O executor anexa foto e descreve o desvio antes de seguir.</p>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 24 }}>
                <div style={{ height: 12, width: '55%', background: '#DDE1EA', borderRadius: 2 }} />
                <div style={{ height: 6, background: '#ECEEF3' }} /><div style={{ height: 6, background: '#ECEEF3' }} />
                <div style={{ height: 6, width: '85%', background: '#ECEEF3' }} />
                <div style={{ height: 160, background: '#F4F4F5', margin: '8px 0' }} />
                <div style={{ height: 6, background: '#ECEEF3' }} /><div style={{ height: 6, width: '70%', background: '#ECEEF3' }} />
              </div>
            )}
            <div className="mono t3" style={{ position: 'absolute', left: 56, right: 56, bottom: 24, display: 'flex', justifyContent: 'space-between' }}>
              <span>{d.title.replace(/\.pdf$/i, '').toUpperCase()}</span><span>{page} / {d.pages}</span>
            </div>
          </article>
        )}
      </div>

      <aside style={{ borderLeft: '1px solid var(--border)', overflow: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <UsedIn {...p} range={d.linked ? `PÁG. ${d.linked}` : undefined} />
        {cuts.length > 0 && (
          <div className="pop">
            <span className="mono t3">RECORTES · {cuts.length}</span>
            {cuts.map((c, i) => (
              <div key={i} className="card" style={{ marginTop: 8, padding: 6, display: 'flex', gap: 10, alignItems: 'center' }}>
                <span style={{ width: 44, height: 56, borderRadius: 6, background: 'var(--canvas)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--k-image)' }}><Icon name="img" /></span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{d.url ? `Recorte da pág. ${c}` : `Figura ${c} · Não se aplica`}</div>
                  <div className="mono t3">ORIGEM PÁG. {c}{p.step ? ` · LIGADO À ETAPA ${(p.step.data as StepData).n}` : ''}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        <div>
          <div className="row" style={{ justifyContent: 'space-between' }}><span className="h3" style={{ fontSize: 14 }}>Anotações</span><span className="mono t3">{notes.length}</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10, fontSize: 13, lineHeight: '18px' }}>
            {notes.map((a, i) => (
              <div key={i} style={{ display: 'flex', gap: 10 }}>
                <Avatar id={a.who} />
                <div>
                  <div className="row" style={{ gap: 6 }}><span style={{ fontWeight: 500 }}><PersonName id={a.who} /></span><span className="mono t3">PÁG. {a.page} · {a.when}</span></div>
                  <p style={{ margin: '2px 0 0' }}>{a.text}</p>
                </div>
              </div>
            ))}
          </div>
          <label className="row" style={{ marginTop: 12, height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
            <span className="sr">Nova anotação</span>
            <input placeholder={`Anotar na pág. ${page}`} style={{ flex: 1, border: 0, outline: 0, font: '400 13px var(--font)', background: 'transparent' }}
              onKeyDown={(e) => {
                e.stopPropagation();
                const v = e.currentTarget.value.trim();
                if (e.key === 'Enter' && v) { p.onAnnotate({ who: useTrama.getState().me, page, when: 'AGORA', text: v }); e.currentTarget.value = ''; }
              }} />
          </label>
        </div>
      </aside>
    </div>
  );
}

function PhoneFigure() {
  const row = (style: React.CSSProperties) => (
    <div className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, ...style }} /><span style={{ flex: 1, height: 4, background: '#DDE1EA' }} /></div>
  );
  return (
    <div style={{ width: 118, height: 180, borderRadius: 14, background: '#fff', border: '1px solid rgb(var(--ink-rgb) / .16)', padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ height: 6, width: '70%', background: 'var(--ink)', opacity: 0.7, borderRadius: 2 }} />
      {row({ background: '#3E4784' })}{row({ background: '#3E4784' })}{row({ border: '1.5px solid #B54708' })}
      <div style={{ height: 30, borderRadius: 6, border: '1px solid #B54708', background: 'rgba(181,71,8,.05)' }} />
      <div style={{ marginTop: 'auto', height: 18, borderRadius: 5, background: '#DDE1EA' }} />
    </div>
  );
}

/* ---------- Imagem e mídia ---------- */
function MediaShell({ children, aside }: { children: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', minHeight: 0 }}>
      <div style={{ background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32, minHeight: 0 }}>{children}</div>
      <aside style={{ borderLeft: '1px solid var(--border)', overflow: 'auto', padding: 16 }}>{aside}</aside>
    </div>
  );
}

function ImageView({ data }: { data: ImageData }) {
  if (data.url) return <img src={data.url} alt={data.title} style={{ maxWidth: '100%', maxHeight: '100%', boxShadow: 'var(--e2)', borderRadius: 4 }} />;
  return <div style={{ transform: 'scale(2.2)' }}><PhoneFigure /></div>;
}

function VideoView({ data }: { data: MediaData }) {
  if (data.url) return <video src={data.url} controls style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 8, background: '#000' }} />;
  return (
    <div style={{ width: 'min(880px, 100%)', aspectRatio: '16 / 9', background: '#1A2242', borderRadius: 8, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(255,255,255,.9)', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="play" size={22} /></span>
      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 16 }}>
        <div style={{ position: 'relative', height: 4, background: 'rgba(255,255,255,.2)', borderRadius: 2 }}>
          <div style={{ position: 'absolute', left: '24%', width: '35%', height: 4, background: '#fff', borderRadius: 2 }} />
        </div>
        <div className="row mono" style={{ justifyContent: 'space-between', color: 'rgba(255,255,255,.8)', marginTop: 8 }}>
          <span>TRECHO {data.clip ?? '—'}</span><span>{data.minutes}:00</span>
        </div>
      </div>
    </div>
  );
}

function UsedIn(p: Props & { range?: string }) {
  if (p.usedIn.length === 0) {
    return <div><span className="h3" style={{ fontSize: 14 }}>Fora do fluxo</span><p className="t3" style={{ fontSize: 13, margin: '6px 0 0' }}>Ligue este material a uma etapa arrastando uma porta do card.</p></div>;
  }
  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="h3" style={{ fontSize: 14 }}>Usado em {p.usedIn.length} {p.usedIn.length === 1 ? 'etapa' : 'etapas'}</span>
        {p.range && <span className="mono t3">{p.range}</span>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
        {p.usedIn.map(({ step, meta }) => {
          const sd = step.data as StepData;
          const on = p.step?.id === step.id;
          return (
            <button key={step.id} className="row" onClick={() => p.onStep(step.id)}
              style={{ gap: 10, padding: '8px 10px', borderRadius: 8, border: on ? '1.5px solid var(--accent)' : '1px solid var(--border)', background: on ? 'color-mix(in srgb, var(--accent) 4%, transparent)' : 'var(--surface)', cursor: 'pointer', textAlign: 'left' }}>
              <span className="tag step mono">{sd.n}</span>
              <span style={{ flex: 1, fontSize: 13, fontWeight: on ? 500 : 400 }}>{sd.title}</span>
              <span className="mono t3">{meta.replace(/^PÁG\.\s*/, '')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- PDF real (pdf.js) com recorte ---------- */
function PdfCanvas({ url, page, width }: { url: string; page: number; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) renderPage(url, page, ref.current, width).catch(() => {});
  }, [url, page, width]);
  return <canvas ref={ref} style={{ display: 'block', width }} />;
}

function PdfPage({ url, page, crop, onCropped, onCancel }: { url: string; page: number; crop: boolean; onCropped: (dataUrl: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const [sel, setSel] = useState<{ x0: number; y0: number; x1: number; y1: number; done: boolean } | null>(null);
  const width = Math.min(820, Math.max(360, window.innerWidth - 2 * 64 - 148 - 320 - 64));
  useEffect(() => {
    if (!ref.current) return;
    renderPage(url, page, ref.current, width).then(() => setError(false)).catch(() => setError(true));
  }, [url, page, width]);
  useEffect(() => { if (!crop) setSel(null); }, [crop]);
  const pos = (e: React.MouseEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) };
  };
  const box = sel && { left: Math.min(sel.x0, sel.x1), top: Math.min(sel.y0, sel.y1), width: Math.abs(sel.x1 - sel.x0), height: Math.abs(sel.y1 - sel.y0) };
  const cut = () => {
    const c = ref.current;
    if (!c || !box) return;
    const k = c.width / c.getBoundingClientRect().width;
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(box.width * k));
    out.height = Math.max(1, Math.round(box.height * k));
    out.getContext('2d')!.drawImage(c, box.left * k, box.top * k, out.width, out.height, 0, 0, out.width, out.height);
    onCropped(out.toDataURL('image/png'));
  };
  if (error) return <div className="t2" style={{ alignSelf: 'center' }}>Não foi possível abrir este PDF.</div>;
  return (
    <div ref={wrap} style={{ position: 'relative', alignSelf: 'flex-start', boxShadow: 'var(--e1)', background: '#fff', cursor: crop ? 'crosshair' : 'default', userSelect: 'none' }}
      onMouseDown={(e) => { if (!crop) return; const p0 = pos(e); setSel({ x0: p0.x, y0: p0.y, x1: p0.x, y1: p0.y, done: false }); }}
      onMouseMove={(e) => { if (crop && sel && !sel.done) { const p1 = pos(e); setSel({ ...sel, x1: p1.x, y1: p1.y }); } }}
      onMouseUp={() => { if (sel && !sel.done) setSel(box && box.width > 8 && box.height > 8 ? { ...sel, done: true } : null); }}>
      <canvas ref={ref} style={{ display: 'block' }} />
      {crop && !sel && <div className="float pop mono" style={{ position: 'absolute', left: 12, top: 12, padding: '6px 10px', borderRadius: 8 }}>ARRASTE PARA MARCAR O TRECHO</div>}
      {box && (
        <div className="crop" style={{ left: box.left, top: box.top, width: box.width, height: box.height }}>
          <span className="hd" style={{ position: 'absolute', left: -5, top: -5, width: 8, height: 8, background: '#fff', border: '1.5px solid var(--accent)', borderRadius: 2 }} />
          <span className="hd" style={{ position: 'absolute', right: -5, bottom: -5, width: 8, height: 8, background: '#fff', border: '1.5px solid var(--accent)', borderRadius: 2 }} />
        </div>
      )}
      {box && sel?.done && (
        <div className="float pop row" style={{ position: 'absolute', left: Math.min(box.left + box.width + 10, width - 280), top: box.top + box.height / 2 - 20, padding: 4, borderRadius: 12, gap: 4 }}
          onMouseDown={(e) => e.stopPropagation()}>
          <button className="btn p" onClick={cut}><Icon name="img" />Criar card de imagem</button>
          <button className="btn g" onClick={() => { setSel(null); onCancel(); }}>Cancelar</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Conteúdo em texto (etapas e documentos escritos) ---------- */
function TextBody(p: Props) {
  const d = p.node.data as { body?: string; title?: string };
  const [edit, setEdit] = useState(!d.body);
  return (
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', minHeight: 0 }}>
      <div style={{ overflow: 'auto', background: 'var(--surface-2)', padding: '28px 0 40px', display: 'flex', justifyContent: 'center' }}>
        <article style={{ width: 'min(760px, 92%)', background: 'var(--surface)', boxShadow: 'var(--e1)', padding: '36px 48px', borderRadius: 4, alignSelf: 'flex-start' }}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <span className="mono t3">{p.node.type === 'step' ? 'CONTEÚDO DA ETAPA' : 'DOCUMENTO'}</span>
            <button className="btn g" onClick={() => setEdit(!edit)}>{edit ? 'Ver como leitura' : 'Editar'}</button>
          </div>
          {edit ? (
            <textarea className="field" defaultValue={d.body ?? ''} rows={24} autoFocus aria-label="Conteúdo" placeholder="Escreva em Markdown: # título, - lista, **negrito**"
              style={{ width: '100%', fontFamily: 'var(--mono)', fontSize: 13 }} onKeyDown={(e) => e.stopPropagation()}
              onBlur={(e) => e.currentTarget.value !== (d.body ?? '') && p.onUpdate({ body: e.currentTarget.value })} />
          ) : <Markdown text={d.body ?? ''} />}
        </article>
      </div>
      <aside style={{ borderLeft: '1px solid var(--border)', overflow: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {p.node.type === 'step' ? (
          <div>
            <span className="h3" style={{ fontSize: 14 }}>Materiais da etapa</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
              {(p.node.data as StepData).attachments.length === 0 && <span className="t3" style={{ fontSize: 13 }}>Nenhum anexo. Use “Anexar” no inspetor.</span>}
              {(p.node.data as StepData).attachments.map((a, i) => (
                <div key={i} className="row" style={{ gap: 8, fontSize: 13 }}><Icon name={a.kind === 'image' ? 'img' : a.kind === 'checklist' ? 'check' : a.kind} /><span className="ell" style={{ flex: 1 }}>{a.title}</span><span className="mono t3">{a.meta}</span></div>
              ))}
            </div>
          </div>
        ) : <UsedIn {...p} />}
      </aside>
    </div>
  );
}
