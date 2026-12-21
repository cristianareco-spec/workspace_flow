/**
 * Onde os comentários ficam guardados: um store próprio (chave "trama-comentarios"), separado do
 * store principal, para não mexer no formato de dados.json. O autor é sempre a pessoa que está
 * usando o trama agora (useTrama.me).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useTrama } from './store';
import { apagar, criar, marcarRodado, normComentario, reabrir, resolver, responder, type Alvo, type Comentario } from './comentarios';

type St = {
  lista: Comentario[];
  comentar: (alvo: Alvo, texto: string) => Comentario | null;
  responder: (id: string, texto: string) => void;
  resolver: (id: string) => void;
  reabrir: (id: string) => void;
  apagar: (id: string) => void;
  rodado: (id: string, respostaId?: string) => void;
};
const MAX = 2000;

export const useComentarios = create<St>()(
  persist(
    (set, get) => ({
      lista: [],
      comentar: (alvo, texto) => {
        const c = criar({ alvo, autor: useTrama.getState().me, texto, agora: Date.now() });
        if (c) set({ lista: [c, ...get().lista].slice(0, MAX) });
        return c;
      },
      responder: (id, texto) => set((s) => ({ lista: responder(s.lista, id, { autor: useTrama.getState().me, texto, agora: Date.now() }) })),
      resolver: (id) => set((s) => ({ lista: resolver(s.lista, id, useTrama.getState().me, Date.now()) })),
      reabrir: (id) => set((s) => ({ lista: reabrir(s.lista, id) })),
      apagar: (id) => set((s) => ({ lista: apagar(s.lista, id) })),
      rodado: (id, respostaId) => set((s) => ({ lista: marcarRodado(s.lista, id, Date.now(), respostaId) })),
    }),
    {
      name: 'trama-comentarios', version: 1,
      partialize: (s) => ({ lista: s.lista }),
      merge: (salvo, atual) => {
        const l = (salvo as { lista?: unknown[] } | undefined)?.lista;
        return { ...atual, lista: Array.isArray(l) ? l.map(normComentario).filter((c): c is Comentario => !!c) : [] };
      },
    },
  ),
);

/** Painel de comentários aberto (não fica salvo). `foco`: só a conversa de um alvo. */
export const useComentariosUI = create<{
  aberto: boolean; espaco: string | null; foco: Alvo | null;
  abrir: (espaco: string, foco?: Alvo | null) => void; alternar: (espaco: string) => void; fechar: () => void; focar: (foco: Alvo | null) => void;
}>((set, get) => ({
  aberto: false, espaco: null, foco: null,
  abrir: (espaco, foco = null) => set({ aberto: true, espaco, foco }),
  alternar: (espaco) => set(get().aberto && get().espaco === espaco ? { aberto: false, foco: null } : { aberto: true, espaco, foco: null }),
  fechar: () => set({ aberto: false, foco: null }),
  focar: (foco) => set({ foco }),
}));
