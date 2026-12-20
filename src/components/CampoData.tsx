/**
 * Campo de data do trama: o botão mostra a data por extenso ("20 dez 2026") e abre o calendário
 * da marca (no lugar do calendário genérico do navegador). Dá para digitar (20/12/2026), andar
 * pelos dias com as setas, trocar de mês e de ano, e usar atalhos (Hoje, Amanhã, +1 semana, Limpar).
 * O calendário abre por cima de tudo (fora do zoom do quadro e fora de tabelas que cortam).
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './ui';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dd = (n: number) => String(n).padStart(2, '0');
export const isoDe = (d: Date) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
const deIso = (s?: string | null) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : undefined; };
const somar = (d: Date, dias: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);
/** "20 dez 2026" (o ano some quando é o ano corrente, se `curto`). */
export function dataCurta(iso?: string | null, curto = false) {
  const d = deIso(iso);
  if (!d) return '';
  const mes = MESES[d.getMonth()].slice(0, 3);
  return curto && d.getFullYear() === new Date().getFullYear() ? `${d.getDate()} ${mes}` : `${d.getDate()} ${mes} ${d.getFullYear()}`;
}
/** Texto digitado: 20/12/2026, 20/12/26, 20/12 (ano corrente), 2026-12-20. */
function lerDigitado(s: string): string | undefined {
  const t = s.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return valida(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(t);
  if (m) return valida(m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : new Date().getFullYear(), +m[2], +m[1]);
  return undefined;
}
function valida(a: number, m: number, d: number) { if (a < 1900 || a > 2200) return undefined; const x = new Date(a, m - 1, d); return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d ? isoDe(x) : undefined; }

export function CampoData({ valor, onMudar, rotulo, min, max, vazio = 'Sem data', className, ruim, sem }: {
  valor?: string | null; onMudar: (v: string | null) => void; rotulo: string; min?: string; max?: string;
  vazio?: string; className?: string; ruim?: boolean; /** sem o botão Limpar (data obrigatória) */ sem?: 'limpar';
}) {
  const [aberto, setAberto] = useState(false);
  const bt = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={bt} type="button" className={`tcal nodrag${valor ? '' : ' vazio'}${ruim ? ' ruim' : ''} ${className ?? ''}`} aria-label={`${rotulo}: ${valor ? dataCurta(valor) : vazio}`} aria-haspopup="dialog" aria-expanded={aberto}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAberto((v) => !v); }} onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setAberto(true); } }}>
        <Icon name="cal" size={13} /><span>{valor ? dataCurta(valor) : vazio}</span>
      </button>
      {aberto && <Calendario ancora={bt} rotulo={rotulo} valor={valor ?? undefined} min={min} max={max} limpar={sem !== 'limpar'}
        onFechar={() => { setAberto(false); bt.current?.focus({ preventScroll: true }); }}
        onEscolher={(v) => { onMudar(v); setAberto(false); bt.current?.focus({ preventScroll: true }); }} />}
    </>
  );
}

function Calendario({ ancora, rotulo, valor, min, max, limpar, onFechar, onEscolher }: {
  ancora: React.RefObject<HTMLButtonElement | null>; rotulo: string; valor?: string; min?: string; max?: string; limpar: boolean;
  onFechar: () => void; onEscolher: (v: string | null) => void;
}) {
  const hoje = new Date();
  const sel = deIso(valor);
  const [foco, setFoco] = useState<Date>(sel ?? new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()));
  const [meses, setMeses] = useState(false);
  const [txt, setTxt] = useState(valor ? `${valor.slice(8, 10)}/${valor.slice(5, 7)}/${valor.slice(0, 4)}` : '');
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const grade = useRef<HTMLDivElement>(null);
  const acabouDeFocar = useRef(false);
  const fechar = useRef(onFechar);
  fechar.current = onFechar;
  const fora = (iso: string) => (!!min && iso < min) || (!!max && iso > max);

  // posição: embaixo do botão; sem espaço, em cima; nunca fora da janela
  useLayoutEffect(() => {
    const r = ancora.current?.getBoundingClientRect();
    if (!r) return;
    const W = 296, H = 372;
    const x = Math.max(8, Math.min(window.innerWidth - W - 8, r.left));
    const y = r.bottom + 6 + H > window.innerHeight - 8 ? Math.max(8, r.top - 6 - H) : r.bottom + 6;
    setPos({ x, y });
  }, [ancora]);
  useEffect(() => {
    const clique = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node) && !ancora.current?.contains(e.target as Node)) fechar.current(); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fechar.current(); } };
    const t = window.setTimeout(() => window.addEventListener('pointerdown', clique, true), 0);
    window.addEventListener('keydown', esc, true);
    return () => { window.clearTimeout(t); window.removeEventListener('pointerdown', clique, true); window.removeEventListener('keydown', esc, true); };
  }, [ancora]);
  // o dia em foco recebe o foco do teclado
  // (menos enquanto a pessoa digita a data: "20/1" já é válido e o foco não pode pular no meio)
  useEffect(() => { if (pos && !meses && !(document.activeElement instanceof HTMLElement && document.activeElement.closest('.tcal-digitar'))) grade.current?.querySelector<HTMLButtonElement>(`[data-dia="${isoDe(foco)}"]`)?.focus({ preventScroll: true }); }, [foco, pos, meses]);

  const ini = new Date(foco.getFullYear(), foco.getMonth(), 1);
  const dias = Array.from({ length: 42 }, (_, i) => somar(ini, i - ini.getDay()));
  const tecla = (e: KeyboardEvent) => {
    const passo: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in passo) { e.preventDefault(); setFoco(somar(foco, passo[e.key])); }
    else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); const d = e.key === 'PageUp' ? -1 : 1; setFoco(new Date(foco.getFullYear() + (e.shiftKey ? d : 0), foco.getMonth() + (e.shiftKey ? 0 : d), Math.min(foco.getDate(), 28))); }
    else if (e.key === 'Home') { e.preventDefault(); setFoco(somar(foco, -foco.getDay())); }
    else if (e.key === 'End') { e.preventDefault(); setFoco(somar(foco, 6 - foco.getDay())); }
  };
  const mes = (d: number) => setFoco(new Date(foco.getFullYear(), foco.getMonth() + d, 1));
  const escolher = (iso: string) => { if (!fora(iso)) onEscolher(iso); };
  const digitado = lerDigitado(txt);
  const atalhos: [string, number][] = [['Hoje', 0], ['Amanhã', 1], ['+1 semana', 7]];

  if (!pos) return null;
  return createPortal(
    <div ref={caixa} className="tcal-pop" role="dialog" aria-label={`Calendário: ${rotulo}`} style={{ left: pos.x, top: pos.y }}
      onKeyDown={(e) => { e.stopPropagation(); }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <div className="tcal-digitar">
        <input aria-label="Digitar data" placeholder="dd/mm/aaaa" value={txt} inputMode="numeric"
          // ao entrar no campo, o texto fica selecionado: digitar troca a data em vez de somar ao fim
          onFocus={(e) => { e.currentTarget.select(); acabouDeFocar.current = true; }}
          onMouseUp={(e) => { if (acabouDeFocar.current) { e.preventDefault(); acabouDeFocar.current = false; } }}
          onChange={(e) => { setTxt(e.target.value); const v = lerDigitado(e.target.value); const dv = v ? deIso(v) : undefined; if (dv) setFoco(dv); }}
          onKeyDown={(e) => { if (e.key === 'Enter' && digitado) { e.preventDefault(); escolher(digitado); } }} />
        {txt && !digitado && <span className="tcal-aviso">data inválida</span>}
      </div>
      <div className="tcal-topo">
        <button type="button" className="tcal-mes" onClick={() => setMeses((v) => !v)} aria-expanded={meses} aria-label={`${MESES[foco.getMonth()]} de ${foco.getFullYear()}, escolher mês`}>
          <span>{MESES[foco.getMonth()]}</span> {foco.getFullYear()}<Icon name="chev-d" size={12} />
        </button>
        <span className="tcal-setas">
          <button type="button" aria-label={meses ? 'Ano anterior' : 'Mês anterior'} onClick={() => (meses ? setFoco(new Date(foco.getFullYear() - 1, foco.getMonth(), 1)) : mes(-1))}><Icon name="chev-r" size={14} className="tcal-esq" /></button>
          <button type="button" aria-label={meses ? 'Próximo ano' : 'Próximo mês'} onClick={() => (meses ? setFoco(new Date(foco.getFullYear() + 1, foco.getMonth(), 1)) : mes(1))}><Icon name="chev-r" size={14} /></button>
        </span>
      </div>
      {meses ? (
        <div className="tcal-meses" role="grid" aria-label={`Meses de ${foco.getFullYear()}`}>
          {MESES.map((m, i) => <button key={m} type="button" className={i === foco.getMonth() ? 'on' : ''} onClick={() => { setFoco(new Date(foco.getFullYear(), i, 1)); setMeses(false); }}>{m.slice(0, 3)}</button>)}
        </div>
      ) : (
        <div ref={grade} className="tcal-grade" role="grid" aria-label={`${MESES[foco.getMonth()]} de ${foco.getFullYear()}`} onKeyDown={tecla}>
          {SEMANA.map((s, i) => <span key={i} className="tcal-sem" aria-hidden title={SEMANA_LONGA[i]}>{s}</span>)}
          {dias.map((d) => {
            const iso = isoDe(d);
            const outro = d.getMonth() !== foco.getMonth();
            const eHoje = iso === isoDe(hoje), eSel = iso === valor, eFoco = iso === isoDe(foco);
            return (
              <button key={iso} type="button" data-dia={iso} tabIndex={eFoco ? 0 : -1} disabled={fora(iso)} aria-pressed={eSel} aria-current={eHoje ? 'date' : undefined}
                aria-label={`${SEMANA_LONGA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`}
                className={`tcal-dia${outro ? ' outro' : ''}${eHoje ? ' hoje' : ''}${eSel ? ' sel' : ''}${d.getDay() === 0 || d.getDay() === 6 ? ' fds' : ''}`}
                onClick={() => escolher(iso)} onFocus={() => { if (!eFoco) setFoco(d); }}>{d.getDate()}</button>
            );
          })}
        </div>
      )}
      <div className="tcal-pe">
        {atalhos.map(([t, n]) => { const iso = isoDe(somar(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()), n)); return <button key={t} type="button" disabled={fora(iso)} onClick={() => escolher(iso)}>{t}</button>; })}
        {limpar && valor && <button type="button" className="tcal-limpar" onClick={() => onEscolher(null)}>Limpar</button>}
      </div>
    </div>,
    document.body,
  );
}
