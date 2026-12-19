import { create } from 'zustand';

/** Qual perfil está aberto no pop-up e de onde ele nasce na tela. */
export const usePerfil = create<{ aberto: { id: string; x: number; y: number } | null; abrir: (id: string, el?: Element | null) => void; fechar: () => void }>((set) => ({
  aberto: null,
  abrir: (id, el) => { const r = el?.getBoundingClientRect(); set({ aberto: { id, x: r ? r.left + r.width / 2 : window.innerWidth / 2, y: r ? r.bottom + 8 : window.innerHeight / 3 } }); },
  fechar: () => set({ aberto: null }),
}));
