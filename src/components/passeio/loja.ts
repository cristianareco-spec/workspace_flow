/**
 * Onde cada novelo está agora (0.42). Um corpo só: enquanto ele anda pela tela, o lugar dele no card fica vago; quando
 * corre até o aviso, a pelúcia grande de lá espera ele chegar. Quem escreve aqui é só o próprio passeio (ator.ts).
 */
import { create } from 'zustand';

type Loja = {
  /** Fora de casa: o card dele mostra o lugar vago. */
  fora: Record<string, true>;
  /** A caminho do aviso embaixo da tela. */
  vem: Record<string, true>;
  /** Em que elemento do quadro ele está encostado. */
  onde: Record<string, string>;
};
export const usePasseio = create<Loja>(() => ({ fora: {}, vem: {}, onde: {} }));

function por<K extends keyof Loja>(k: K, id: string, v: Loja[K][string] | undefined) {
  const m = usePasseio.getState()[k];
  if (m[id] === v) return;
  const novo = { ...m } as Record<string, unknown>;
  if (v === undefined) delete novo[id]; else novo[id] = v;
  usePasseio.setState({ [k]: novo } as Partial<Loja>);
}
export const saiDeCasa = (id: string, fora: boolean) => por('fora', id, fora || undefined);
export const encostaEm = (id: string, no: string | undefined) => por('onde', id, no);
const prazos = new Map<string, number>();
/** O aviso nunca fica sem a pelúcia: se ele não chegar a tempo, ela aparece assim mesmo. */
export function vaiAoAviso(id: string, vai: boolean) {
  window.clearTimeout(prazos.get(id));
  prazos.delete(id);
  por('vem', id, vai || undefined);
  if (vai) prazos.set(id, window.setTimeout(() => por('vem', id, undefined), 1800));
}
/** Saiu da tela por qualquer motivo: tudo volta ao normal. */
export function esquece(id: string) { saiDeCasa(id, false); encostaEm(id, undefined); vaiAoAviso(id, false); }
