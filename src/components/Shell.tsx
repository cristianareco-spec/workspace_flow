import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { config } from '../config';
import { BrandLogo } from './Brand';
import { useMyRole } from '../data/account';
import { ROLE_LABEL } from '../data/types';
import { useTrama } from '../data/store';
import { Avatar, Icon } from './ui';
import type { IconName } from './icons';

const NAV: [string, IconName, string][] = [
  ['Espaços', 'grid', '/'], ['Trilhas', 'route', '/trilhas'], ['Materiais', 'folder', '/materiais'], ['Pessoas', 'users', '/pessoas'],
];

/** Barra lateral (72px) + área principal, igual nas telas fora do canvas. */
export function Shell({ children, onKeyDown }: { children: ReactNode; onKeyDown?: React.KeyboardEventHandler }) {
  const me = useTrama((s) => s.me);
  const name = useTrama((s) => s.people[s.me]?.name ?? '');
  const signOut = useTrama((s) => s.signOut);
  const role = useMyRole();
  const cls = ({ isActive }: { isActive: boolean }) => `nav ${isActive ? 'on' : ''}`;
  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--canvas)' }} onKeyDown={onKeyDown}>
      <nav aria-label="Principal" style={{ width: 72, flex: 'none', background: 'var(--surface)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0', gap: 4 }}>
        <span style={{ marginBottom: 12, display: 'flex' }}><BrandLogo size={32} /></span>
        {NAV.map(([label, icon, to]) => (
          <NavLink key={label} to={to} end className={cls}><Icon name={icon} className="lg" />{label}</NavLink>
        ))}
        <NavLink to="/ajuda" className={cls} style={{ marginTop: 'auto' }}><Icon name="book" className="lg" />Ajuda</NavLink>
        <NavLink to="/ajustes" className={cls}><Icon name="cog" className="lg" />Ajustes</NavLink>
        <button className="nav" onClick={signOut} title="Sair e trocar de pessoa"><Icon name="lock" className="lg" />Sair</button>
        <NavLink to="/pessoas" title={`${name} · ${ROLE_LABEL[role]}`} style={{ marginTop: 8 }}><Avatar id={me} style={{ width: 28, height: 28 }} /></NavLink>
      </nav>
      <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>{children}</main>
    </div>
  );
}

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <header className="row page-hd" style={{ height: 72, padding: '0 32px', justifyContent: 'space-between', flex: 'none' }}>
      <div>
        <div className="mono t3">{config.team.toUpperCase()}</div>
        <h1 className="h1" style={{ marginTop: 2 }}>{title}</h1>
      </div>
      <div className="row" style={{ gap: 8 }}>{actions}</div>
    </header>
  );
}
