/** O tamanho da letra nos cartões de tarefa da Frota (0.42.1). É uma escolha da pessoa, e vale para todos os cartões. */
export type LetraId = 'normal' | 'maior' | 'grande';
export const LETRAS: { id: LetraId; nome: string; vezes: number; terminal: number }[] = [
  { id: 'normal', nome: 'Normal', vezes: 1, terminal: 12.5 },
  { id: 'maior', nome: 'Maior', vezes: 1.12, terminal: 14 },
  { id: 'grande', nome: 'Grande', vezes: 1.25, terminal: 15.5 },
];
export const CHAVE_LETRA = 'trama.frota.letra';
export const lerLetra = (cru: string | null | undefined): LetraId => LETRAS.find((x) => x.id === cru)?.id ?? 'normal';
export const letraDoTerminal = (id: LetraId) => LETRAS.find((x) => x.id === id)!.terminal;
export const vezesDaLetra = (id: LetraId) => LETRAS.find((x) => x.id === id)!.vezes;
