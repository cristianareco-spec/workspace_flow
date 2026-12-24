/**
 * O que a vista Telas guarda neste computador, por projeto (0.43): onde a pessoa pôs os cartões, o exemplo que ela escolheu
 * para cada endereço com um pedaço que muda, o último endereço em que o projeto esteve no ar, e a assinatura do código que
 * os retratos guardados mostram. Fica no armazenamento do app, neste computador. O exemplo é da pessoa: a IA só fica sabendo
 * que ele existe (data/telasParaIA.ts).
 */
import type { XY } from '../../data/telasProjeto';

type Guardado<T> = Record<string, T>;
export const LUGARES = 'trama.telas.lugares', EXEMPLOS = 'trama.telas.exemplos', ENDERECO = 'trama.telas.endereco', RODADA = 'trama.telas.rodada';
/** Por tela, o valor de cada pedaço do endereço. */
export type Exemplos = Record<string, Record<string, string>>;

export const ler = <T>(chave: string): Guardado<T> => { try { const x = JSON.parse(localStorage.getItem(chave) ?? '{}'); return x && typeof x === 'object' ? (x as Guardado<T>) : {}; } catch { return {}; } };
/** Quantos projetos cada lista guarda. Passou disso, saem os que foram guardados há mais tempo. */
export const MAX_PROJETOS = 200;
export const guardar = <T>(chave: string, root: string, v: T | undefined) => {
  try {
    const tudo = ler<T>(chave);
    delete tudo[root]; // o que é mexido agora volta para o fim da fila
    if (v !== undefined) { tudo[root] = v; const ks = Object.keys(tudo); for (const k of ks.slice(0, Math.max(0, ks.length - MAX_PROJETOS))) delete tudo[k]; }
    localStorage.setItem(chave, JSON.stringify(tudo));
  } catch { /* sem armazenamento: vale até fechar */ }
};

/** Só o que tem cara de lugar: o que veio estragado do armazenamento não move cartão nenhum. */
export const soPontos = (m: unknown): Record<string, XY> => (m && typeof m === 'object' ? Object.fromEntries(Object.entries(m as Record<string, XY>).filter(([, v]) => Number.isFinite(v?.x) && Number.isFinite(v?.y))) : {});
/** Só textos curtos, por tela. */
export const soTextos = (m: unknown): Exemplos => (m && typeof m === 'object' ? Object.fromEntries(Object.entries(m as Exemplos).flatMap(([id, v]) => (v && typeof v === 'object' ? [[id, Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string').map(([k, x]) => [k, x.slice(0, 200)]))]] : []))) : {});

/** Os exemplos que a pessoa escolheu para as telas deste projeto. */
export const exemplosGuardados = (root: string): Exemplos => soTextos(ler<Exemplos>(EXEMPLOS)[root]);
/** O último endereço em que o trama viu este projeto no ar. Vazio quando nunca viu. */
export const enderecoGuardado = (root: string): string => { const x = ler<unknown>(ENDERECO)[root]; return typeof x === 'string' ? x : ''; };

/** A pessoa já sabe das telas deste projeto? Viu o aviso das pastas, dispensou, ou abriu a vista Telas. */
const AVISOU = 'trama.telas.avisou';
export const jaSabeDasTelas = (root: string): boolean => !!ler<unknown>(AVISOU)[root];
export function marcarTelasVistas(root: string) { if (root && !jaSabeDasTelas(root)) guardar(AVISOU, root, 1); }
