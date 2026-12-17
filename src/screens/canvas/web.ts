import { create } from 'zustand';
import type { Hotspot, TramaNode, WebData, WebTab } from '../../data/types';

/** Qual tela ao vivo está aberta por cima do canvas. */
export const useLiveView = create<{ open: { id: string; tab?: number } | null; show: (id: string, tab?: number) => void; hide: () => void }>((set) => ({
  open: null,
  show: (id, tab) => set({ open: { id, tab } }),
  hide: () => set({ open: null }),
}));

export const wid = (p = 'w') => `${p}-${Math.random().toString(36).slice(2, 9)}`;
export const newTab = (url = '', title = '', extra: Partial<WebTab> = {}): WebTab => ({ id: wid('aba'), url, title: title || hostOf(url) || 'Nova aba', notes: [], ...extra });
export const newNote = (p: Partial<Hotspot> = {}): Hotspot => ({ id: wid('exp'), title: '', text: '', ...p });

export function hostOf(url: string) {
  try {
    const u = new URL(url);
    return u.host.replace(/^www\./, '');
  } catch { return ''; }
}
export function shortUrl(url: string) {
  try {
    const u = new URL(url);
    return (u.host.replace(/^www\./, '') + u.pathname + u.hash).replace(/\/$/, '');
  } catch { return url; }
}
/** Mesma tela: mesmo endereço sem considerar consulta nem barra final (o hash conta, por causa de SPAs). */
export function sameScreen(a: string, b: string) {
  try {
    const x = new URL(a), y = new URL(b);
    const clean = (u: URL) => (u.origin + u.pathname.replace(/\/$/, '') + u.hash.split('?')[0]).toLowerCase();
    return clean(x) === clean(y);
  } catch { return a === b; }
}

/** Transforma uma captura (imagem com endereço de origem) numa tela ao vivo, sem perder o print. */
export function imageToWeb(n: TramaNode): TramaNode {
  const d = n.data as { title?: string; url?: string; source?: string };
  const data: WebData = { title: d.title ?? 'Tela', tabs: [newTab(d.source ?? '', d.title ?? '', { thumb: d.url })], active: 0 };
  return { ...n, type: 'web', data: data as unknown as Record<string, unknown>, width: Math.max(n.width ?? 0, 420), height: undefined };
}
export const canGoLive = (n: TramaNode) => n.type === 'image' && /^https?:/i.test(String((n.data as { source?: string }).source ?? ''));
