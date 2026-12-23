import { scryptSync, timingSafeEqual } from 'node:crypto';

export function confere(senha: string, guardada: string) {
  const [sal, resumo] = guardada.split(':');
  return timingSafeEqual(scryptSync(senha, sal, 32), Buffer.from(resumo, 'hex'));
}
