/**
 * Os retratos das telas, na vista Telas (0.43). Quem tira as fotos é o app (electron/retratos.cjs). Aqui fica o que a tela
 * sabe delas: a foto de cada tela, qual está sendo tirada agora, em que pé está a rodada, e o que a câmera lembra de cada
 * projeto para não fotografar de novo o que já está em dia (a regra é data/telasProjeto.ts → rodadaDevida).
 */
import { create } from 'zustand';
import { desktop, type Retrato } from '../../platform';
import { guardar, ler, RODADA } from './guardado';

export type DoProjeto = {
  fotos: Record<string, Retrato>; /** A tela que está sendo fotografada agora. */ agora: string;
  /** A rodada em curso: quantas telas, e quantas já passaram pela câmera. */ rodada: { total: number; feitos: number } | null;
  /** Por que a última rodada não chegou ao fim: o projeto não respondeu (`calado`), ou o app não aceitou o pedido (`recusou`). */ parou: '' | 'calado' | 'recusou';
  /** As fotos guardadas já chegaram do app. */ visto: boolean;
};
const VAZIO: DoProjeto = { fotos: {}, agora: '', rodada: null, parou: '', visto: false };
const loja = create<Record<string, DoProjeto>>(() => ({}));
const por = (root: string, f: (a: DoProjeto) => Partial<DoProjeto>) => loja.setState((s) => { const a = s[root] ?? VAZIO; return { [root]: { ...a, ...f(a) } }; });
export const useRetratos = (root: string): DoProjeto => loja((s) => s[root]) ?? VAZIO;
/** O mesmo, fora de um componente: o que se sabe agora dos retratos deste projeto. */
export const retratosDe = (root: string): DoProjeto => loja.getState()[root] ?? VAZIO;
/** Há fotos de verdade para tirar? Só no app para computador. */
export const temCamera = !!desktop?.retratos;

/** As telas da rodada em curso que ainda não passaram pela câmera. Uma foto avulsa, de outra tela, não entra nessa conta. */
const faltam = new Map<string, Set<string>>();
let ouvindo = false;
function ouvir() {
  if (ouvindo || !desktop?.retratos) return; ouvindo = true;
  desktop.retratos.onRetrato((root, id, r) => {
    if (!loja.getState()[root]) return;
    if ('andando' in r) { por(root, () => ({ agora: id })); return; }
    const daRodada = !!faltam.get(root)?.delete(id);
    por(root, (a) => ({ agora: a.agora === id ? '' : a.agora, fotos: { ...a.fotos, [id]: r }, rodada: a.rodada && daRodada ? { ...a.rodada, feitos: Math.min(a.rodada.total, a.rodada.feitos + 1) } : a.rodada }));
  });
}
const vendo = new Set<string>();
/** As fotos que o app guardou da última vez: aparecem na hora, antes de a rodada nova começar. */
export async function verRetratos(root: string) {
  ouvir(); if (!desktop?.retratos || vendo.has(root) || loja.getState()[root]?.visto) return;
  vendo.add(root);
  // só conta como visto quando as fotos chegam: se o app não respondeu, a próxima visita pede de novo
  try { const f = await desktop.retratos.ver(root); por(root, (a) => ({ fotos: { ...f, ...a.fotos }, visto: true })); } catch { /* sem resposta do app */ } finally { vendo.delete(root); }
}

/** Como uma rodada acabou: todas as telas passaram pela câmera, o projeto não respondeu, o app não aceitou, ou outra rodada entrou no lugar (ou alguém mandou parar). */
export type Fim = 'feita' | 'calado' | 'recusou' | 'trocada';
const vez = new Map<string, number>();
/**
 * Uma rodada: fotografa estas telas, na ordem. Uma rodada nova do mesmo projeto fica no lugar da que ainda esperava.
 * `aoFim` roda antes de a tela saber que a rodada acabou: quem pediu fecha as contas dele, e a tela decide a próxima já com elas.
 * `comeco`: o começo do endereço do projeto servido num caminho (`/loja`); o app precisa dele para saber qual é a tela de sair.
 */
export async function tirarRetratos(root: string, itens: { id: string; url: string }[], aoFim?: (fim: Fim) => void, comeco = '') {
  ouvir(); if (!desktop?.retratos || !itens.length) return;
  const n = (vez.get(root) ?? 0) + 1; vez.set(root, n); faltam.set(root, new Set(itens.map((x) => x.id)));
  por(root, () => ({ rodada: { total: itens.length, feitos: 0 }, parou: '' }));
  let fim: Fim;
  try { const r = await desktop.retratos.tirar(root, itens, false, comeco); fim = r.parou === 'sem-resposta' ? 'calado' : r.parou ? 'trocada' : 'feita'; } catch { fim = 'recusou'; }
  aoFim?.(fim);
  if (vez.get(root) !== n) return;
  faltam.delete(root); por(root, () => ({ agora: '', rodada: null, parou: fim === 'calado' || fim === 'recusou' ? fim : '' }));
}
/** Só esta tela, sem mexer na rodada: a pessoa trocou o exemplo do endereço, ou pediu para tentar de novo. */
export function tirarUm(root: string, id: string, url: string, comeco = '') { ouvir(); por(root, () => ({})); void desktop?.retratos?.tirar(root, [{ id, url }], true, comeco).catch(() => undefined); }
/** Larga o que ainda esperava. A foto que está sendo tirada termina. */
export function pararRetratos(root: string) { void desktop?.retratos?.parar(root).catch(() => undefined); }

/** O que a câmera lembra de um projeto enquanto o trama está aberto. */
export type Conta = {
  /** A hora em que a última rodada começou, e quantas seguidas não chegaram ao fim. */ ultima: number; falhas: number;
  /** As telas que a câmera já tentou sozinha. */ tentadas: Set<string>;
  /** Quantas mudanças de estilo o vigia tinha contado na última rodada inteira. */ visual?: number;
  /** Desde quando o código e o estilo são os de agora (`chave` junta os dois). */ desde: { chave: string; quando: number };
};
const contas = new Map<string, Conta>();
export function contaDe(root: string): Conta { let c = contas.get(root); if (!c) contas.set(root, c = { ultima: 0, falhas: 0, tentadas: new Set(), desde: { chave: '', quando: 0 } }); return c; }
/**
 * A assinatura do código que os retratos guardados mostram: a da última rodada inteira. Fica guardada neste computador, como
 * as fotos. Ao voltar à aba, ou ao abrir o trama no outro dia, é por ela que se sabe se os retratos ainda valem.
 */
export const codigoDosRetratos = (root: string): string => { const x = ler<unknown>(RODADA)[root]; return typeof x === 'string' ? x : ''; };
export const retratosValem = (root: string, codigo: string) => guardar(RODADA, root, codigo);
/** As fotos deste projeto eram de outro, que respondia no endereço dele: somem da tela, da memória e do disco. */
export function esquecerRetratos(root: string) {
  guardar(RODADA, root, undefined); contas.delete(root); faltam.delete(root); vez.set(root, (vez.get(root) ?? 0) + 1);
  if (loja.getState()[root]) por(root, () => ({ fotos: {}, agora: '', rodada: null, parou: '' }));
  void desktop?.retratos?.esquecer?.(root)?.catch(() => undefined);
}
