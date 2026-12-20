import type { CSSProperties, ReactNode } from 'react';
import { ICONS, type IconName } from './icons';
import { HEALTH, type Health, type PersonId } from '../data/types';
import { usePerson } from '../data/store';
import { initials } from '../config';
import { usePerfil } from '../data/perfil';
import { fotoValida } from '../data/foto';

export function Icon({ name, size, className = '', style }: { name: IconName; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg
      className={`ic ${className}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={size ? { width: size, height: size, ...style } : style}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

export function Avatar({ id, sm, style }: { id: PersonId | 'claude'; sm?: boolean; style?: CSSProperties }) {
  if (id === 'claude') {
    return <span className={`av ${sm ? 'sm' : ''}`} style={{ background: 'var(--solid-bg)', color: 'var(--solid-fg)', ...style }} title="Claude">C</span>;
  }
  return <PersonAvatar id={id} sm={sm} style={style} />;
}

function PersonAvatar({ id, sm, style }: { id: PersonId; sm?: boolean; style?: CSSProperties }) {
  const p = usePerson(id);
  // Clicar no avatar abre o perfil da pessoa (a não ser que o avatar já esteja dentro de um botão).
  const abrir = (e: React.MouseEvent<HTMLElement>) => { if (!p || e.currentTarget.closest('button')) return; e.preventDefault(); e.stopPropagation(); usePerfil.getState().abrir(id, e.currentTarget); };
  return <span className={`av ${sm ? 'sm' : ''}${p ? ' clicavel' : ''}`} style={style} title={p ? `${p.name} · ver perfil` : undefined} onClick={abrir}>{fotoValida(p?.foto) ? <img src={p.foto} alt="" draggable={false} /> : (p?.name ? initials(p.name) : '') || String(id ?? '?').slice(0, 2).toUpperCase()}</span>;
}

export function PersonName({ id }: { id: PersonId }) {
  return <>{usePerson(id)?.name ?? id}</>;
}

export function HealthTag({ health, children }: { health: Health; children?: ReactNode }) {
  const h = HEALTH[health];
  return (
    <span className="health" style={{ color: h.color, background: h.bg }}>
      <span className="dot" />
      {health}
      {children}
    </span>
  );
}

export function Toast({ text, onUndo }: { text: string; onUndo?: () => void }) {
  return (
    <div className="toast pop" role="status">
      {text}
      {onUndo && (
        <button className="btn g" onClick={onUndo}>
          <Icon name="undo" />Desfazer
        </button>
      )}
    </div>
  );
}
