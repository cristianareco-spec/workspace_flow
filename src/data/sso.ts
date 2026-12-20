/**
 * Login da empresa → pessoa do trama. A identidade chega já conferida pelo processo principal
 * (assinatura, emissor, domínio). Aqui só se acha ou cria a pessoa e se aplica o papel vindo da empresa.
 * - O vínculo é pela identidade fixa da conta (chave), nunca pelo e-mail, que pode mudar.
 * - O dono deste computador nunca entra pelo login da empresa: entra pela lista, com o PIN.
 */
import { useTrama } from './store';
import type { Role } from './types';

export type IdentidadeEmpresa = { email: string; nome: string; papel: Exclude<Role, 'dono'>; provedor: string; chave: string };

export function pessoaDaEmpresa(r: IdentidadeEmpresa): string {
  const s = useTrama.getState();
  const dono = s.owner ?? s.me;
  if (!r.chave) throw new Error('O login da empresa não identificou a conta.');
  let id = Object.keys(s.people).find((k) => s.people[k].ssoId === r.chave);
  if (id === dono) throw new Error('Esta conta é do dono deste computador. O dono entra pela lista, com o PIN.');
  if (!id) id = s.addPerson(r.nome || r.email.split('@')[0]);
  useTrama.getState().updatePerson(id, { email: r.email.trim().toLowerCase(), sso: r.provedor, ssoId: r.chave, role: r.papel });
  return id;
}

/** Login da empresa desligado: quem veio dela e não tem PIN vira Leitor, para não ficar aberto na lista. */
export function rebaixarSemPin(): number {
  const s = useTrama.getState();
  const dono = s.owner ?? s.me;
  let n = 0;
  for (const [id, p] of Object.entries(s.people)) if (id !== dono && p.sso && !p.pin && p.role !== 'leitor') { s.updatePerson(id, { role: 'leitor' }); n++; }
  return n;
}
