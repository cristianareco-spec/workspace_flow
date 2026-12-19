/** Tecla modificadora do sistema, para mostrar atalhos: ⌘ no Mac, Ctrl no Windows e no Linux. */
export const NO_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
/** Monta o rótulo de um atalho: `atalho('K')` devolve "⌘K" no Mac e "Ctrl K" nos demais. */
export const atalho = (tecla: string) => (NO_MAC ? `⌘${tecla}` : `Ctrl ${tecla}`);
