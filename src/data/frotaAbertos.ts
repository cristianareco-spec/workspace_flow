/** Frota (0.41): o que está aberto no Workspace e onde. Cada coisa fica num lugar só: no quadro ou numa janela. */
import { create } from 'zustand';
import type { DevData, DevKind } from './dev';

/** Um card de código do trama numa janela, ou a interface do projeto rodando. */
export type DadoCard = Omit<DevData, 'kind'> & { kind: DevKind | 'interface'; url?: string };

export type Conteudo =
  | { k: 'tarefa'; id: string; arquivo?: string }
  | { k: 'arquivo'; id: string; arquivo: string }
  | { k: 'passo'; id: string; n: number }
  | { k: 'card'; /** De onde veio (título da tarefa ou nome do projeto). */ de: string; d: DadoCard };
export type Janela = { id: string; c: Conteudo; x: number; y: number; w: number; h: number; z: number };
const TAM: Record<Conteudo['k'], [number, number]> = { tarefa: [520, 560], arquivo: [680, 480], passo: [560, 380], card: [760, 520] };
export const idDe = (c: Conteudo) => (c.k === 'tarefa' ? `t:${c.id}` : c.k === 'arquivo' ? `f:${c.id}|${c.arquivo}` : c.k === 'passo' ? `p:${c.id}|${c.n}` : `c-${Math.random().toString(36).slice(2, 9)}`);

/** Janela nova: em cascata e sempre dentro da área visível. */
export function lugarDaJanela(l: Janela[], c: Conteudo, tela: { w: number; h: number }): Pick<Janela, 'x' | 'y' | 'w' | 'h'> {
  const w = Math.min(TAM[c.k][0], tela.w - 24), h = Math.min(TAM[c.k][1], tela.h - 24), i = l.length % 6;
  return { w, h, x: Math.max(12, Math.min(tela.w - w - 12, tela.w - w - 32 - i * 34)), y: Math.max(12, Math.min(tela.h - h - 12, 24 + i * 34)) };
}
/** Arrastada ou esticada, a barra dela nunca sai da área. */
export const conter = (j: Pick<Janela, 'x' | 'y' | 'w' | 'h'>, tela: { w: number; h: number }) => {
  const w = Math.max(320, Math.min(j.w, tela.w)), h = Math.max(200, Math.min(j.h, tela.h));
  return { w, h, x: Math.max(80 - w, Math.min(tela.w - 80, j.x)), y: Math.max(0, Math.min(tela.h - 40, j.y)) };
};

type Abertos = {
  janelas: Janela[]; /** Cartões abertos no próprio quadro. */ aqui: ReadonlySet<string>; tela: { w: number; h: number };
  /** `sai`: o cartão do quadro que vira esta janela, para não ficar aberto nos dois lugares. */ janela: (c: Conteudo, sai?: string) => string; fechar: (id: string) => void; frente: (id: string) => void; por: (id: string, x: Partial<Janela>) => void;
  mudarCard: (id: string, d: Partial<DadoCard>) => void; abrirAqui: (id: string, sim?: boolean) => void; limpar: (vivas: ReadonlySet<string>, copias: ReadonlySet<string>) => void;
};
export const useAbertos = create<Abertos>((set, get) => ({
  janelas: [], aqui: new Set(), tela: { w: 1200, h: 700 },
  janela: (c, sai) => {
    const id = idDe(c), l = get().janelas, z = Math.max(0, ...l.map((j) => j.z)) + 1;
    const aqui = new Set(get().aqui); aqui.delete(id); if (sai) aqui.delete(sai);
    // o mesmo arquivo em dois lugares seriam dois editores no mesmo texto: o cartão da teia (a:pasta|arquivo) recolhe
    if (c.k === 'arquivo') for (const x of aqui) if (x.startsWith('a:') && x.endsWith(`|${c.arquivo}`)) aqui.delete(x);
    if (l.some((j) => j.id === id)) { set({ aqui, janelas: l.map((j) => (j.id === id ? { ...j, c, z } : j)) }); return id; }
    set({ aqui, janelas: [...l, { id, c, z, ...lugarDaJanela(l, c, get().tela) }] });
    return id;
  },
  fechar: (id) => set({ janelas: get().janelas.filter((j) => j.id !== id) }),
  frente: (id) => { const l = get().janelas, z = Math.max(0, ...l.map((j) => j.z)); if (l.find((j) => j.id === id)?.z !== z) set({ janelas: l.map((j) => (j.id === id ? { ...j, z: z + 1 } : j)) }); },
  por: (id, x) => set({ janelas: get().janelas.map((j) => (j.id === id ? { ...j, ...conter({ ...j, ...x }, get().tela) } : j)) }),
  mudarCard: (id, d) => set({ janelas: get().janelas.map((j) => (j.id === id && j.c.k === 'card' ? { ...j, c: { ...j.c, d: { ...j.c.d, ...d } } } : j)) }),
  abrirAqui: (id, sim = true) => { const aqui = new Set(get().aqui); if (sim) aqui.add(id); else aqui.delete(id); set({ aqui, janelas: sim ? get().janelas.filter((j) => j.id !== id) : get().janelas }); },
  /** Tarefa que saiu da frota leva as janelas dela junto; `copias` são as que ainda têm cópia no computador. */
  limpar: (vivas, copias) => {
    const l = get().janelas, f = l.filter((j) => (j.c.k === 'card' ? !j.c.d.root?.startsWith('frota:') || copias.has(j.c.d.root.slice(6)) : vivas.has(j.c.id)));
    if (f.length !== l.length) set({ janelas: f });
  },
}));
