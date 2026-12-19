/**
 * Abas de espaços, como num navegador: cada espaço aberto vira uma aba no topo. Troca com
 * Ctrl+Tab (próxima) e Ctrl+Shift+Tab (anterior), fecha com Ctrl+W ou no ×. As abas abertas
 * ficam guardadas neste computador.
 */
import { useEspacosVisiveis } from '../data/account';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { create } from 'zustand';
import { useTrama } from '../data/store';
import { Icon } from './ui';

const KEY = 'trama.abas';
const load = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 12) : []; } catch { return []; } };
export const useTabs = create<{ ids: string[]; open: (id: string) => void; close: (id: string) => void }>((set) => ({
  ids: load(),
  open: (id) => set((s) => { if (!id || s.ids.includes(id)) return s; const ids = [...s.ids, id].slice(-12); localStorage.setItem(KEY, JSON.stringify(ids)); return { ids }; }),
  close: (id) => set((s) => { const ids = s.ids.filter((x) => x !== id); localStorage.setItem(KEY, JSON.stringify(ids)); return { ids }; }),
}));

const DOTS = ['#5B6CF0', '#E5479B', '#F0603C', '#1FA971', '#E0A106', '#8B5CF6', '#0EA5C6', '#D6455D'];
export const spaceDot = (id: string) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return DOTS[h % DOTS.length]; };

/** Espaço aberto agora (pela rota), ou ''. */
export const activeSpace = (path: string) => /^\/espacos\/([^/]+)/.exec(path)?.[1] ?? '';

/** Lista de abas válidas (espaços que ainda existem). */
export function useOpenTabs() {
  const ids = useTabs((s) => s.ids);
  const spaces = useEspacosVisiveis();
  return ids.map((id) => spaces.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s);
}

/** Atalhos globais das abas. Montado uma vez, no App. */
export function useTabKeys() {
  const navigate = useNavigate();
  const loc = useLocation();
  useEffect(() => {
    const cur = activeSpace(loc.pathname);
    if (cur) useTabs.getState().open(cur);
  }, [loc.pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const st = useTrama.getState();
      const tabs = useTabs.getState().ids.filter((id) => st.spaces.some((s) => s.id === id));
      const cur = activeSpace(window.location.hash.replace(/^#/, '') || window.location.pathname);
      if (e.key === 'Tab' && tabs.length) {
        e.preventDefault(); e.stopPropagation();
        const i = tabs.indexOf(cur);
        const next = tabs[(i + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length] ?? tabs[0];
        if (next !== cur) navigate(`/espacos/${next}`);
      } else if (e.key.toLowerCase() === 'w' && !e.shiftKey && !e.altKey && cur) {
        const t = e.target as HTMLElement | null;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName))) return;
        e.preventDefault();
        closeTab(cur, navigate);
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [navigate]);
}

function closeTab(id: string, navigate: (to: string) => void) {
  const st = useTrama.getState();
  const tabs = useTabs.getState().ids.filter((x) => st.spaces.some((s) => s.id === x));
  const i = tabs.indexOf(id);
  const cur = activeSpace(window.location.hash.replace(/^#/, '') || window.location.pathname);
  useTabs.getState().close(id);
  if (cur === id) { const next = tabs[i + 1] ?? tabs[i - 1]; navigate(next ? `/espacos/${next}` : '/'); }
}

export function SpaceTabs({ className = '', onRename }: { className?: string; onRename?: () => void }) {
  const tabs = useOpenTabs();
  const navigate = useNavigate();
  const loc = useLocation();
  const reduce = useReducedMotion();
  const cur = activeSpace(loc.pathname);
  if (!tabs.length) return null;
  return (
    <LayoutGroup id="space-tabs">
      <div className={`sp-tabs ${className}`} role="tablist" aria-label="Espaços abertos">
        <AnimatePresence initial={false}>
          {tabs.map((s) => {
            const on = s.id === cur;
            return (
              <motion.div key={s.id} layout={!reduce} className={`sp-tab${on ? ' on' : ''}`} role="tab" aria-selected={on} tabIndex={0} title={`${s.name} · Ctrl+Tab troca de aba${on && onRename ? ' · dois cliques renomeiam' : ''}`}
                onDoubleClick={() => { if (on) onRename?.(); }}
                initial={reduce ? false : { opacity: 0, scale: 0.8, width: 0 }} animate={{ opacity: 1, scale: 1, width: 'auto' }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8, width: 0 }}
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                onClick={() => { if (!on) navigate(`/espacos/${s.id}`); }}
                onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); closeTab(s.id, navigate); } }}
                onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/espacos/${s.id}`); }}>
                {on && <motion.i className="sp-tab-bg" layoutId="sp-tab-on" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }} />}
                <i className="sp-tab-dot" style={{ background: spaceDot(s.id) }} />
                <span className="ell">{s.name}</span>
                <button className="sp-tab-x" aria-label={`Fechar a aba ${s.name}`} title="Fechar aba (Ctrl+W)" onClick={(e) => { e.stopPropagation(); closeTab(s.id, navigate); }}><Icon name="x" size={11} /></button>
              </motion.div>
            );
          })}
        </AnimatePresence>
        <button className="sp-tab-add" aria-label="Abrir outro espaço" title="Abrir outro espaço" onClick={() => navigate('/')}><Icon name="plus" size={14} /></button>
      </div>
    </LayoutGroup>
  );
}
