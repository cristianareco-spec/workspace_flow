/**
 * Os retratos das telas, na vista Telas (0.43). Quem tira as fotos é o app (electron/retratos.cjs). Aqui fica o que a tela
 * sabe delas: a foto de cada tela, qual está sendo tirada agora e em que pé está a rodada.
 */
import { create } from 'zustand';
import { desktop, type Retrato } from '../../platform';

export type DoProjeto = {
  fotos: Record<string, Retrato>; /** A tela que está sendo fotografada agora. */ agora: string;
  /** A rodada em curso: quantas telas, e quantas já passaram pela câmera. */ rodada: { total: number; feitos: number } | null;
  /** A última rodada parou porque o projeto não respondeu. */ calado: boolean; /** As fotos guardadas já foram pedidas ao app. */ visto: boolean;
};
const VAZIO: DoProjeto = { fotos: {}, agora: '', rodada: null, calado: false, visto: false };
const loja = create<Record<string, DoProjeto>>(() => ({}));
const por = (root: string, f: (a: DoProjeto) => Partial<DoProjeto>) => loja.setState((s) => { const a = s[root] ?? VAZIO; return { [root]: { ...a, ...f(a) } }; });
export const useRetratos = (root: string): DoProjeto => loja((s) => s[root]) ?? VAZIO;
/** O mesmo, fora de um componente: o que se sabe agora dos retratos deste projeto. */
export const retratosDe = (root: string): DoProjeto => loja.getState()[root] ?? VAZIO;
/** Há fotos de verdade para tirar? Só no app para computador. */
export const temCamera = !!desktop?.retratos;

let ouvindo = false;
function ouvir() {
  if (ouvindo || !desktop?.retratos) return; ouvindo = true;
  desktop.retratos.onRetrato((root, id, r) => {
    if (!loja.getState()[root]) return;
    if ('andando' in r) por(root, () => ({ agora: id }));
    else por(root, (a) => ({ agora: a.agora === id ? '' : a.agora, fotos: { ...a.fotos, [id]: r }, rodada: a.rodada && { ...a.rodada, feitos: Math.min(a.rodada.total, a.rodada.feitos + 1) } }));
  });
}
/** As fotos que o app guardou da última vez: aparecem na hora, antes de a rodada nova começar. */
export async function verRetratos(root: string) {
  ouvir(); if (!desktop?.retratos || loja.getState()[root]?.visto) return;
  por(root, () => ({ visto: true }));
  try { const f = await desktop.retratos.ver(root); por(root, (a) => ({ fotos: { ...f, ...a.fotos } })); } catch { /* sem fotos guardadas: a rodada traz as novas */ }
}
const vez = new Map<string, number>();
/** Uma rodada: fotografa estas telas, na ordem. Uma rodada nova do mesmo projeto fica no lugar da que ainda esperava. */
export async function tirarRetratos(root: string, itens: { id: string; url: string }[]) {
  ouvir(); if (!desktop?.retratos || !itens.length) return;
  const n = (vez.get(root) ?? 0) + 1; vez.set(root, n);
  por(root, () => ({ rodada: { total: itens.length, feitos: 0 }, calado: false, visto: true }));
  let parou: string | undefined; try { parou = (await desktop.retratos.tirar(root, itens)).parou; } catch { /* o app recusou: fica o que já havia */ }
  if (vez.get(root) === n) por(root, () => ({ agora: '', rodada: null, calado: parou === 'sem-resposta' }));
}
/** Só esta tela, sem mexer na rodada: a pessoa trocou o exemplo do endereço, ou pediu para tentar de novo. */
export function tirarUm(root: string, id: string, url: string) { ouvir(); por(root, () => ({ visto: true })); void desktop?.retratos?.tirar(root, [{ id, url }], true).catch(() => undefined); }
/** Larga o que ainda esperava. A foto que está sendo tirada termina. */
export function pararRetratos(root: string) { void desktop?.retratos?.parar(root).catch(() => undefined); }
