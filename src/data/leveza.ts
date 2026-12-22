/**
 * 0.40: o trama leve. Duas regras puras, sem React:
 * - modo leve: liga sozinho em computador com 4 GB de memória ou menos (ou quando a pessoa escolhe);
 * - conversas que dormem: cada conversa aberta (WhatsApp, Telegram…) é um navegador inteiro, de 150 a 300 MB.
 *   As paradas dormem (a página sai da memória; o login fica guardado no disco) e acordam quando abertas.
 */
export type EscolhaLeve = 'auto' | 'sempre' | 'nunca';
/** Memória do computador em GB, como o Chromium informa (arredondada: 0,5, 1, 2, 4, 8). */
export const memoriaDoComputador = (): number | undefined => (typeof navigator !== 'undefined' ? (navigator as { deviceMemory?: number }).deviceMemory : undefined);
export function modoLeveLigado(escolha: EscolhaLeve, memoriaGB = memoriaDoComputador()) {
  if (escolha === 'sempre') return true;
  if (escolha === 'nunca') return false;
  return memoriaGB !== undefined && memoriaGB <= 4;
}
/** Quantas conversas ficam acordadas ao mesmo tempo. */
export const limiteAcordadas = (leve: boolean, memoriaAlta = false) => (memoriaAlta ? 1 : leve ? 2 : 4);
/**
 * Quantos novelos trabalham ao mesmo tempo (0.42). Cada um pela assinatura abre um programa à parte, de 200 a 400 MB:
 * modo leve ou memória apertada, um; computador comum, dois; forte (8 GB ou mais e 8 núcleos ou mais), três.
 */
export const limiteNovelos = (p: { leve: boolean; memoriaAlta?: boolean; memoriaGB?: number; nucleos?: number }) => (p.leve || p.memoriaAlta ? 1 : (p.memoriaGB ?? 0) >= 8 && (p.nucleos ?? 0) >= 8 ? 3 : 2);
/** Conversa sem aviso ligado e sem uso por este tempo dorme. */
export const OCIOSA_MS = 10 * 60_000;

/**
 * Quais conversas continuam acordadas. A aberta na tela e as que dão aviso sempre ficam
 * (dormindo, o aviso não chegaria). Depois, as usadas há menos tempo, até o limite.
 * Conversa sem aviso parada há mais de 10 minutos dorme mesmo dentro do limite.
 */
export function quemFicaAcordada(p: { abertas: string[]; usadoEm: Record<string, number>; comAviso: Set<string>; ativa: string | null; agora: number; limite: number }): string[] {
  const { abertas, usadoEm, comAviso, ativa, agora, limite } = p;
  const fica = new Set<string>();
  if (ativa && abertas.includes(ativa)) fica.add(ativa);
  for (const id of abertas) if (comAviso.has(id)) fica.add(id);
  const resto = abertas
    .filter((id) => !fica.has(id) && agora - (usadoEm[id] ?? 0) < OCIOSA_MS)
    .sort((a, b) => (usadoEm[b] ?? 0) - (usadoEm[a] ?? 0));
  for (const id of resto) { if (fica.size >= Math.max(1, limite)) break; fica.add(id); }
  return abertas.filter((id) => fica.has(id));
}

/** Memória alta: o app inteiro (todas as janelas e páginas) passou deste tanto do computador. */
export const memoriaAlta = (usadoMB: number, totalMB: number) => totalMB > 0 && usadoMB > Math.max(900, totalMB * (totalMB <= 4096 ? 0.35 : 0.25));
