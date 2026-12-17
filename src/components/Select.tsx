import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from './ui';

export type Option<V extends string = string> = { value: V; label: string; icon?: ReactNode; hint?: string; danger?: boolean };

type Place = { left: number; top: number; width: number; up: boolean };

/** Posição do menu: abaixo do gatilho, ou acima quando não cabe. Fica num portal para não ser cortado. */
function usePlace(anchor: React.RefObject<HTMLElement | null>, open: boolean, minWidth: number, count: number) {
  const [place, setPlace] = useState<Place | null>(null);
  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const r = anchor.current.getBoundingClientRect();
    const h = Math.min(320, count * 32 + 10);
    const up = r.bottom + h + 8 > window.innerHeight && r.top > h + 8;
    const width = Math.max(r.width, minWidth);
    setPlace({ left: Math.min(r.left, window.innerWidth - width - 8), top: up ? r.top - 4 : r.bottom + 4, width, up });
  }, [open, anchor, minWidth, count]);
  return place;
}

function Menu<V extends string>({ options, value, active, setActive, onPick, place, id }: {
  options: Option<V>[]; value?: V; active: number; setActive: (i: number) => void; onPick: (v: V) => void; place: Place; id: string;
}) {
  const reduce = useReducedMotion();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);
  return createPortal(
    <motion.div
      ref={list}
      id={id}
      role="listbox"
      className="float sel-menu"
      initial={reduce ? false : { opacity: 0, y: place.up ? 4 : -4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: place.up ? 4 : -4, scale: 0.98, transition: { duration: 0.1 } }}
      transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
      style={{ left: place.left, width: place.width, ...(place.up ? { bottom: window.innerHeight - place.top } : { top: place.top }), transformOrigin: place.up ? 'bottom' : 'top' }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {options.map((o, i) => (
        <button key={o.value} type="button" role="option" aria-selected={o.value === value} data-i={i}
          className={`sel-opt${i === active ? ' act' : ''}${o.value === value ? ' on' : ''}${o.danger ? ' danger' : ''}`}
          onMouseEnter={() => setActive(i)} onClick={() => onPick(o.value)}>
          {o.icon}
          <span className="ell" style={{ flex: 1 }}>{o.label}</span>
          {o.hint && <span className="mono t3">{o.hint}</span>}
          {o.value === value && <Icon name="ok" size={14} style={{ color: 'var(--accent)' }} />}
        </button>
      ))}
      {options.length === 0 && <div className="t3" style={{ padding: '8px 10px', fontSize: 13 }}>Nada para mostrar.</div>}
    </motion.div>,
    document.body,
  );
}

let seq = 0;

/** Seleção no design system do app (substitui o <select> do sistema). Teclado: setas, Enter, Esc e letra inicial. */
export function Select<V extends string>({ value, options, onChange, label, className = '', style, minWidth = 160, placeholder = 'Escolher', disabled }: {
  value: V | undefined; options: Option<V>[]; onChange: (v: V) => void; label: string; className?: string; style?: CSSProperties; minWidth?: number; placeholder?: string; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const [id] = useState(() => `sel-${++seq}`);
  const place = usePlace(btn, open, minWidth, options.length);
  const cur = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!btn.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.(`#${id}`)) setOpen(false); };
    const blur = () => setOpen(false);
    window.addEventListener('mousedown', close, true);
    window.addEventListener('resize', blur);
    return () => { window.removeEventListener('mousedown', close, true); window.removeEventListener('resize', blur); };
  }, [open, id]);

  const show = () => { setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const pick = (v: V) => { setOpen(false); if (v !== value) onChange(v); btn.current?.focus(); };
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (options[active]) pick(options[active].value); }
    else if (e.key.length === 1) {
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <>
      <button ref={btn} type="button" className={`sel ${className}`} style={style} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={label}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        {cur?.icon}
        <span className="ell" style={{ flex: 1, textAlign: 'left' }}>{cur?.label ?? <span className="t3">{placeholder}</span>}</span>
        <Icon name="chev-d" size={14} className="sel-chev" />
      </button>
      <AnimatePresence>
        {open && place && <Menu options={options} value={value} active={active} setActive={setActive} onPick={pick} place={place} id={id} />}
      </AnimatePresence>
    </>
  );
}

/** Campo de texto com sugestões (por exemplo, nome do modelo de IA). Aceita qualquer valor digitado. */
export function Combobox({ value, onChange, suggestions, label, placeholder, style, className = '' }: {
  value: string; onChange: (v: string) => void; suggestions: string[]; label: string; placeholder?: string; style?: CSSProperties; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const [id] = useState(() => `cbx-${++seq}`);
  const q = value.trim().toLowerCase();
  const list = suggestions.filter((s) => !q || s.toLowerCase().includes(q) || suggestions.includes(value)).slice(0, 60);
  const place = usePlace(input, open && list.length > 0, 220, list.length);
  const pick = (v: string) => { onChange(v); setOpen(false); };
  return (
    <>
      <input ref={input} className={`field ${className}`} style={style} value={value} placeholder={placeholder} aria-label={label}
        role="combobox" aria-expanded={open} aria-controls={id} aria-autocomplete="list"
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(list.length - 1, a + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === 'Enter' && open && list[active]) { e.preventDefault(); pick(list[active]); }
          else if (e.key === 'Escape') setOpen(false);
        }} />
      <AnimatePresence>
        {open && list.length > 0 && place && (
          <Menu options={list.map((s) => ({ value: s, label: s }))} value={value} active={active} setActive={setActive} onPick={pick} place={place} id={id} />
        )}
      </AnimatePresence>
    </>
  );
}
