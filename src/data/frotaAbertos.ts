/** Frota (0.41): o que está aberto no Workspace e onde. Cada coisa fica num lugar só: no quadro ou numa janela. */
import { create } from 'zustand';
import type { DevData, DevKind } from './dev';
import type { Coberto } from './frotaEspaco';

/** Um card de código do trama numa janela, ou a interface do projeto rodando. */
export type DadoCard = Omit<DevData, 'kind'> & { kind: DevKind | 'interface'; url?: string };

export type Conteudo =
  | { k: 'tarefa'; id: string; arquivo?: string }
  | { k: 'arquivo'; id: string; arquivo: string }
  | { k: 'passo'; id: string; n: number }
  | { k: 'card'; /** De onde veio (título da tarefa ou nome do projeto). */ de: string; d: DadoCard };
type Lugar = { x: number; y: number; w: number; h: number; /** De onde a conversa com a IA tirou a janela: para lá ela volta quando a conversa fecha. */ casa?: { x: number; w: number } };
export type Janela = Lugar & { id: string; c: Conteudo; z: number };
/** O tamanho da área e quanto a conversa com a IA cobre dela. */
export type Tela = { w: number; h: number } & Partial<Coberto>;
const faixa = ({ w, esq = 0, dir = 0 }: Tela) => ({ x: esq, w: w - esq - dir });
const TAM: Record<Conteudo['k'], [number, number]> = { tarefa: [520, 560], arquivo: [680, 480], passo: [560, 380], card: [760, 520] };
export const idDe = (c: Conteudo) => (c.k === 'tarefa' ? `t:${c.id}` : c.k === 'arquivo' ? `f:${c.id}|${c.arquivo}` : c.k === 'passo' ? `p:${c.id}|${c.n}` : `c-${Math.random().toString(36).slice(2, 9)}`);

/** Janela nova: em cascata e sempre dentro da área visível, ao lado da conversa com a IA. */
export function lugarDaJanela(l: Janela[], c: Conteudo, tela: Tela): Pick<Janela, 'x' | 'y' | 'w' | 'h'> {
  const f = faixa(tela), w = Math.min(TAM[c.k][0], f.w - 24), h = Math.min(TAM[c.k][1], tela.h - 24), i = l.length % 6;
  return { w, h, x: f.x + Math.max(12, Math.min(f.w - w - 12, f.w - w - 32 - i * 34)), y: Math.max(12, Math.min(tela.h - h - 12, 24 + i * 34)) };
}
/** Arrastada ou esticada, a barra dela nunca sai da área. */
export const conter = (j: Pick<Janela, 'x' | 'y' | 'w' | 'h'>, tela: Tela) => {
  const w = Math.max(Math.min(320, faixa(tela).w - 24), Math.min(j.w, tela.w)), h = Math.max(200, Math.min(j.h, tela.h));
  return { w, h, x: Math.max(80 - w, Math.min(tela.w - 80, j.x)), y: Math.max(0, Math.min(tela.h - 40, j.y)) };
};
/** Tira a janela de baixo da conversa com a IA, ou devolve ao lugar de antes quando ele fica livre de novo. */
export function aoLado<J extends Lugar>(j: J, tela: Tela): J {
  const f = faixa(tela), casa = j.casa ?? { x: j.x, w: j.w }, livre = f.w === tela.w || (tela.dir ? casa.x + casa.w <= f.x + f.w : casa.x >= f.x);
  if (livre) return j.casa ? { ...j, ...casa, casa: undefined } : j;
  const cheia = casa.w >= tela.w, w = cheia ? f.w : Math.min(casa.w, f.w - 24);
  return { ...j, w, x: cheia ? f.x : Math.max(f.x + 12, Math.min(f.x + f.w - w - 12, casa.x)), casa };
}

type Abertos = {
  janelas: Janela[]; /** Cartões abertos no próprio quadro. */ aqui: ReadonlySet<string>; tela: Tela;
  /** `sai`: o cartão do quadro que vira esta janela, para não ficar aberto nos dois lugares. */ janela: (c: Conteudo, sai?: string) => string; fechar: (id: string) => void; frente: (id: string) => void; /** A pessoa pôs a janela aqui. `sai`: mas não embaixo da conversa. */ por: (id: string, x: Partial<Janela>, sai?: boolean) => void;
  /** A área mudou de tamanho, ou a conversa com a IA abriu, fechou ou mudou de lado. */ medir: (tela: Tela) => void;
  mudarCard: (id: string, d: Partial<DadoCard>) => void; abrirAqui: (id: string, sim?: boolean) => void; limpar: (vivas: ReadonlySet<string>, copias: ReadonlySet<string>) => void;
};
export const useAbertos = create<Abertos>((set, get) => ({
  janelas: [], aqui: new Set(), tela: { w: 1200, h: 700 },
  janela: (c, sai) => {
    const id = idDe(c), l = get().janelas, z = Math.max(0, ...l.map((j) => j.z)) + 1;
    const aqui = new Set(get().aqui); aqui.delete(id); if (sai) aqui.delete(sai);
    // o mesmo arquivo em dois lugares seriam dois editores no mesmo texto: o cartão da teia (a:pasta|arquivo) recolhe
    if (c.k === 'arquivo') for (const x of aqui) if (x.startsWith('a:') && x.endsWith(`|${c.arquivo}`)) aqui.delete(x);
    if (l.some((j) => j.id === id)) { set({ aqui, janelas: l.map((j) => (j.id === id ? { ...aoLado(j, get().tela), c, z } : j)) }); return id; }
    set({ aqui, janelas: [...l, { id, c, z, ...lugarDaJanela(l, c, get().tela) }] });
    return id;
  },
  fechar: (id) => set({ janelas: get().janelas.filter((j) => j.id !== id) }),
  frente: (id) => { const l = get().janelas, z = Math.max(0, ...l.map((j) => j.z)); if (l.find((j) => j.id === id)?.z !== z) set({ janelas: l.map((j) => (j.id === id ? { ...j, z: z + 1 } : j)) }); },
  por: (id, x, sai) => { const { janelas, tela } = get(); set({ janelas: janelas.map((j) => { if (j.id !== id) return j; const n = { ...j, ...conter({ ...j, ...x }, tela), casa: undefined }; return sai ? aoLado(n, tela) : n; }) }); },
  medir: (tela) => {
    // só quando o espaço muda: a janela que a pessoa deixou embaixo da conversa de propósito fica onde está
    const { janelas, tela: a } = get(), mudou = a.w !== tela.w || (a.esq ?? 0) !== (tela.esq ?? 0) || (a.dir ?? 0) !== (tela.dir ?? 0);
    set({ tela, janelas: janelas.map((j) => { const n = { ...j, ...conter(j, tela) }; return mudou ? aoLado(n, tela) : n; }) });
  },
  mudarCard: (id, d) => set({ janelas: get().janelas.map((j) => (j.id === id && j.c.k === 'card' ? { ...j, c: { ...j.c, d: { ...j.c.d, ...d } } } : j)) }),
  abrirAqui: (id, sim = true) => { const aqui = new Set(get().aqui); if (sim) aqui.add(id); else aqui.delete(id); set({ aqui, janelas: sim ? get().janelas.filter((j) => j.id !== id) : get().janelas }); },
  /** Tarefa que saiu da frota leva as janelas dela junto; `copias` são as que ainda têm cópia no computador. */
  limpar: (vivas, copias) => {
    const l = get().janelas, f = l.filter((j) => (j.c.k === 'card' ? !j.c.d.root?.startsWith('frota:') || copias.has(j.c.d.root.slice(6)) : vivas.has(j.c.id)));
    if (f.length !== l.length) set({ janelas: f });
  },
}));
