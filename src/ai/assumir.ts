/**
 * Assumir e devolver (navegador dos agentes): a pessoa toma a tela do agente e ele espera, sem perder o trabalho.
 * - assumir(id): marca o trabalho como assumido; o executor, antes do próximo passo, espera em aguardarDevolver(id).
 * - devolver(id): solta quem estava esperando e o agente continua de onde parou.
 * Não guarda nada no disco: fechar o app devolve tudo.
 */
import { create } from 'zustand';

type Estado = { assumidos: Record<string, number>; assumir: (id: string) => void; devolver: (id: string) => void };
const esperando = new Map<string, (() => void)[]>();

export const useAssumir = create<Estado>((set) => ({
  assumidos: {},
  assumir: (id) => set((s) => (s.assumidos[id] ? s : { assumidos: { ...s.assumidos, [id]: Date.now() } })),
  devolver: (id) => {
    set((s) => { if (!s.assumidos[id]) return s; const { [id]: _x, ...resto } = s.assumidos; void _x; return { assumidos: resto }; });
    for (const ok of esperando.get(id) ?? []) ok();
    esperando.delete(id);
  },
}));

export const assumir = (id: string) => useAssumir.getState().assumir(id);
export const devolver = (id: string) => useAssumir.getState().devolver(id);
export const assumido = (id: string) => !!useAssumir.getState().assumidos[id];

/** O executor chama antes de cada ferramenta: se a pessoa assumiu, espera ela devolver (ou o trabalho parar). */
export function aguardarDevolver(id: string, parou?: () => boolean): Promise<void> {
  if (!assumido(id)) return Promise.resolve();
  return new Promise((ok) => {
    const lista = esperando.get(id) ?? [];
    let feito = false;
    const fim = () => { if (feito) return; feito = true; window.clearInterval(t); ok(); };
    lista.push(fim); esperando.set(id, lista);
    // parar o trabalho enquanto está assumido também solta a espera
    const t = window.setInterval(() => { if (parou?.() || !assumido(id)) fim(); }, 400);
  });
}
