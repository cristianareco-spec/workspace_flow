/**
 * Onde cada novelo está agora (0.42). Um corpo só: enquanto ele anda pela tela, o lugar dele no card fica vago; quando
 * corre até o aviso, a pelúcia grande de lá espera ele chegar. Quem escreve aqui é só o próprio passeio (ator.ts).
 */
import { create } from 'zustand';

type Loja = {
  /** Fora de casa: o card dele mostra o lugar vago. */
  fora: Record<string, true>;
  /** A caminho do aviso embaixo da tela (ou saindo dele): a pelúcia do aviso não aparece, senão seriam dois. */
  vem: Record<string, true>;
};
export const usePasseio = create<Loja>(() => ({ fora: {}, vem: {} }));

function por(k: keyof Loja, id: string, sim: boolean) {
  const m = usePasseio.getState()[k];
  if (!!m[id] === sim) return;
  const novo = { ...m };
  if (sim) novo[id] = true; else delete novo[id];
  usePasseio.setState({ [k]: novo } as Partial<Loja>);
}
export const saiDeCasa = (id: string, fora: boolean) => por('fora', id, fora);
const prazos = new Map<string, number>();
/** O aviso nunca fica sem a pelúcia: se ele não chegar a tempo, ela aparece assim mesmo. */
export function vaiAoAviso(id: string, vai: boolean) {
  window.clearTimeout(prazos.get(id));
  prazos.delete(id);
  por('vem', id, vai);
  if (vai) prazos.set(id, window.setTimeout(() => por('vem', id, false), 2600));
}
/** Saiu da tela por qualquer motivo: tudo volta ao normal. */
export function esquece(id: string) { saiDeCasa(id, false); vaiAoAviso(id, false); }

/** O lugar deste novelo está vago porque ele saiu andando? Quem usa marca o elemento com `data-casa` ou `data-mini-de`. */
export const useVago = (id?: string) => usePasseio((s) => !!id && !!s.fora[id]);
