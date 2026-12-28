import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { config, marcaPadrao } from '../config';
import { TramaLogo } from './TramaLogo';
import { BrandLogo } from './Brand';
import { useMyRole } from '../data/account';
import { ROLE_LABEL } from '../data/types';
import { useTrama } from '../data/store';
import { Avatar, Icon } from './ui';
import '../styles/titulo.css';
import type { IconName } from './icons';
import { spaceDot, useOpenTabs } from './SpaceTabs';
import { useIntegrar } from '../data/ferramentasStore';
import { PainelComentarios } from './agentes/PainelComentarios';
import { Topo } from './Topo';
import { LINK_DOWNLOAD, useCompartilhar } from './Compartilhar';
import { useFrotaEspera } from '../data/frotaStore';
import { useComentariosUI } from '../data/comentariosStore';
import { SeloPlano } from './plano/Bloqueio';
import { LogoDev } from './LogoDev';
import { abrirPlanoDev } from '../data/planos';
import { alvoDaPagina, chavePagina, nomeDaPagina } from '../data/comentarios';

const NAV: [string, IconName, string][] = [
  ['Espaços', 'grid', '/'], ['Trilhas', 'route', '/trilhas'], ['Materiais', 'folder', '/materiais'], ['Novelos', 'spark', '/novelos'], ['Pessoas', 'users', '/pessoas'],
];
/** A área do tramapify. dev: o que envolve desenvolvimento fica aqui, separado do resto. */
const DEV: [string, IconName, string][] = [['Frota', 'terminal', '/frota'], ['Debug', 'debug', '/debug'], ['APK Star', 'phone', '/apk-star']];
const OTHER: [string, IconName, string][] = [['Ajuda', 'book', '/ajuda'], ['Ajustes', 'cog', '/ajustes']];
const SPRING = { type: 'spring', stiffness: 380, damping: 34 } as const;

/** Item da barra: ícone, rótulo (some ao recolher) e dica ao passar o mouse quando recolhida. */
function Item({ icon, label, to, wide, on, badge, onClick, end }: { icon: IconName; label: string; to?: string; wide: boolean; on?: boolean; badge?: number; onClick?: () => void; end?: boolean }) {
  const body = (active: boolean) => (
    <>
      {/* só as telas trocam o marcador animado; um painel aberto (Comentários, Conversas) tem o seu, sem layoutId
          (dividir o layoutId deixava o marcador preso no painel depois de fechar) */}
      {active && (to ? <motion.i className="sb-on" layoutId="sb-on" transition={SPRING} /> : <i className="sb-on" />)}
      <Icon name={icon} className="lg" />
      <AnimatePresence initial={false}>
        {wide && <motion.span className="sb-label" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -6 }} transition={{ duration: 0.16 }}>{label}</motion.span>}
      </AnimatePresence>
      {wide && to === '/novelos' && <SeloPlano recurso="novelos" />}
      {!!badge && <span className="sb-badge">{badge}</span>}
      {!wide && <span className="sb-tip">{label}</span>}
    </>
  );
  if (to) return <NavLink to={to} end={end} className={({ isActive }) => `sb-item${isActive ? ' on' : ''}`} aria-label={label}>{({ isActive }) => body(isActive)}</NavLink>;
  return <button className={`sb-item${on ? ' on' : ''}`} onClick={onClick} aria-label={label} aria-pressed={on}>{body(false)}</button>;
}

/** Barra lateral (recolhível) + área principal, igual nas telas fora do canvas. */
export function Shell({ children, onKeyDown }: { children: ReactNode; onKeyDown?: React.KeyboardEventHandler }) {
  const me = useTrama((s) => s.me);
  const name = useTrama((s) => s.people[s.me]?.name ?? '');
  const peopleCount = useTrama((s) => Object.keys(s.people).length);
  const signOut = useTrama((s) => s.signOut);
  const role = useMyRole();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const tabs = useOpenTabs();
  const frotaEspera = useFrotaEspera();
  // Comentários desta tela (qualquer tela fora do quadro): escopo "pagina:/rota". O botão que abre fica no alto (Topo).
  const rota = useLocation().pathname;
  const chaveCm = chavePagina(rota);
  const cmAberto = useComentariosUI((s) => s.aberto && s.espaco === chaveCm);
  const [wide, setWide] = useState(() => localStorage.getItem('trama.barra') !== '0');
  const [openSub, setOpenSub] = useState(true);
  const flip = () => setWide((w) => { localStorage.setItem('trama.barra', w ? '0' : '1'); return !w; });
  useEffect(() => {
    document.documentElement.style.setProperty('--side-w', `${wide ? 244 : 68}px`);
    return () => { document.documentElement.style.removeProperty('--side-w'); };
  }, [wide]);
  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--canvas)' }} onKeyDown={onKeyDown}>
      <motion.nav aria-label="Principal" className={`sb${wide ? ' wide' : ''}`} initial={false} animate={{ width: wide ? 244 : 68 }} transition={reduce ? { duration: 0 } : SPRING}>
        <div className="sb-top">
          {marcaPadrao && wide
            ? <motion.span className="sb-marca trama-hover-zone" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><TramaLogo height={22} /></motion.span>
            : <>
              <span className="trama-hover-zone" style={{ display: 'flex' }}><BrandLogo size={30} /></span>
              {wide && <motion.b className="sb-brand ell" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{config.name}</motion.b>}
            </>}
          <button className="sb-flip" onClick={flip} aria-label={wide ? 'Recolher a barra' : 'Abrir a barra'} title={wide ? 'Recolher' : 'Abrir'}>
            <motion.span animate={{ rotate: wide ? 180 : 0 }} transition={SPRING} style={{ display: 'grid' }}><Icon name="chev-r" size={14} /></motion.span>
          </button>
        </div>
        <LayoutGroup id="sidebar">
          <div className="sb-sec">{wide ? 'MENU' : '·'}</div>
          <div className="sb-group">
            <Item icon="grid" label="Espaços" to="/" end wide={wide} />
            {wide && tabs.length > 0 && (
              <button className={`sb-caret${openSub ? ' on' : ''}`} onClick={() => setOpenSub((o) => !o)} aria-label={openSub ? 'Esconder os espaços abertos' : 'Mostrar os espaços abertos'}><Icon name="chev-d" size={13} /></button>
            )}
          </div>
          <AnimatePresence initial={false}>
            {(openSub || !wide) && tabs.length > 0 && (
              <motion.div className="sb-sub" initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }} transition={SPRING}>
                {tabs.slice(0, 6).map((s, i) => (
                  <motion.button key={s.id} className="sb-subit" onClick={() => navigate(`/espacos/${s.id}`)} aria-label={`Abrir ${s.name}`}
                    initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }}>
                    <i style={{ background: spaceDot(s.id) }} />
                    {wide && <span className="ell">{s.name}</span>}
                    {!wide && <span className="sb-tip">{s.name}</span>}
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          {NAV.slice(1).map(([label, icon, to]) => <Item key={to} icon={icon} label={label} to={to} wide={wide} badge={to === '/pessoas' && peopleCount > 1 ? peopleCount : undefined} />)}
          {wide && marcaPadrao
            ? <button className="sb-dev ld-zona" onClick={abrirPlanoDev} title="Ver tudo o que o plano inclui"><LogoDev altura={20} /><Icon name="chev-r" size={14} /></button>
            : <div className="sb-sec">{wide ? 'DESENVOLVIMENTO' : '·'}</div>}
          {DEV.map(([label, icon, to]) => <Item key={to} icon={icon} label={label} to={to} wide={wide} badge={(to === '/frota' && frotaEspera) || undefined} />)}
          {/* 0.42.1: os atalhos saíram daqui. IA, conversas, comentários, sino e tema ficam no alto de toda tela (Topo). */}
          <div className="sb-sec" style={{ marginTop: 'auto' }}>{wide ? 'OUTROS' : '·'}</div>
          <Item icon="plug" label="Integrações" wide={wide} onClick={() => useIntegrar.getState().show()} />
          {OTHER.map(([label, icon, to]) => <Item key={to} icon={icon} label={label} to={to} wide={wide} />)}
          {LINK_DOWNLOAD && <Item icon="share" label="Compartilhar o trama" wide={wide} onClick={() => useCompartilhar.getState().abrir()} />}
        </LayoutGroup>
        <div className="sb-me">
          <NavLink to="/pessoas" title={`${name} · ${ROLE_LABEL[role]}`} className="sb-av"><Avatar id={me} style={{ width: 30, height: 30 }} /></NavLink>
          {wide && (
            <motion.span className="sb-who" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <b className="ell">{name}</b><small>{ROLE_LABEL[role]}</small>
            </motion.span>
          )}
          {wide && <button className="sb-out" onClick={signOut} title="Sair e trocar de pessoa" aria-label="Sair"><Icon name="lock" size={15} /></button>}
        </div>
      </motion.nav>
      <motion.main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}
        initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26, ease: [0.2, 0, 0, 1] }}>
        {children}
      </motion.main>
      {cmAberto && <PainelComentarios espaco={chaveCm} pagina={{ alvo: alvoDaPagina(rota), nome: nomeDaPagina(rota) }} />}
    </div>
  );
}

/**
 * `icon`: o mesmo do menu, para a pessoa saber onde está (regra dos títulos, ver Titulo.tsx).
 * À direita, depois dos botões da tela, vem sempre o grupo do alto (Topo): IA, conversas, comentários, sino e tema.
 */
export function PageHeader({ title, icon, actions }: { title: string; icon: IconName; actions?: ReactNode }) {
  return (
    <header className="row page-hd" style={{ height: 72, padding: '0 32px', justifyContent: 'space-between', flex: 'none' }}>
      <div className="pg-tit">
        <span className="tit-m" aria-hidden><Icon name={icon} /></span>
        <div>
          {config.team && <div className="mono t3">{config.team.toUpperCase()}</div>}
          <h1 className="h1" style={config.team ? { marginTop: 2 } : undefined}>{title}</h1>
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>{actions}<Topo /></div>
    </header>
  );
}
