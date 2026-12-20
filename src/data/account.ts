import { useMemo } from 'react';
/**
 * Conta local (sem servidor): quem está usando o trama neste computador, o papel de cada pessoa
 * e o PIN opcional. O PIN é embaralhado com PBKDF2 (100 mil rodadas e sal próprio) antes de ser
 * guardado; o texto do PIN nunca é salvo.
 */
import { useTrama } from './store';
import type { PinHash, Role } from './types';

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer)).map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)));

export const pinSupported = () => typeof crypto !== 'undefined' && !!crypto.subtle;

async function derive(pin: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 100_000 }, key, 256));
}
export async function hashPin(pin: string): Promise<PinHash> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { h: await derive(pin, salt), s: hex(salt) };
}
export async function checkPin(pin: string, p: PinHash) {
  return (await derive(pin, unhex(p.s))) === p.h;
}

/** Papel de uma pessoa: o dono é sempre "dono"; quem não tem papel é editor. */
export const roleOf = (id: string, s = useTrama.getState()): Role => (id === (s.owner ?? s.me) ? 'dono' : s.people[id]?.role === 'dono' ? 'admin' : s.people[id]?.role ?? 'editor');
/** Papel de quem está usando o app agora. */
export const useMyRole = () => useTrama((s) => roleOf(s.me, s));
export const canManageTeam = (r: Role) => r === 'dono' || r === 'admin';
export const canEdit = (r: Role) => r !== 'leitor';

/** Quem enxerga um espaço: todos, menos nos reservados (só quem cuida dele e quem administra a equipe). */
export const podeVer = (sp: { owner: string; reservado?: boolean }, me: string, r: Role) => !sp.reservado || sp.owner === me || canManageTeam(r);
/** Os espaços que a pessoa logada pode ver. */
export const useEspacosVisiveis = () => {
  const spaces = useTrama((s) => s.spaces);
  const me = useTrama((s) => s.me);
  const r = useMyRole();
  return useMemo(() => spaces.filter((sp) => podeVer(sp, me, r)), [spaces, me, r]);
};
