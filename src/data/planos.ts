/**
 * Planos (0.41): Grátis e Pro. Regras puras, sem rede.
 *
 * - O Grátis tem o quadro completo. Limita o que cresce com uma empresa: equipe com acesso, espaços
 *   ativos, novelos e o Plantonista.
 * - Nada que já existe some ou trava: o limite só vale para criar coisa nova.
 * - Na demonstração do navegador não há limite (é para conhecer).
 */
export type PlanoId = 'gratis' | 'pro';
export type Recurso = 'espaco' | 'novelo' | 'equipe' | 'plantonista';

export type Plano = {
  nome: string;
  /** Espaços ativos (os arquivados não contam). */
  espacos: number;
  novelos: number;
  /** Outras pessoas que entram no app (PIN, papel, login da empresa). Responsáveis nos cards não contam. */
  equipe: boolean;
  plantonista: boolean;
};

export const PLANOS: Record<PlanoId, Plano> = {
  gratis: { nome: 'Grátis', espacos: 1, novelos: 2, equipe: false, plantonista: false },
  pro: { nome: 'Pro', espacos: Infinity, novelos: 40, equipe: true, plantonista: true },
};

/** O que o Pro acrescenta, na ordem em que aparece na tela. Só o que existe hoje no app. */
export const NO_PRO: { icone: string; titulo: string; texto: string }[] = [
  { icone: 'users', titulo: 'Equipe com acesso', texto: 'Cada pessoa entra com o próprio PIN e papel, ou pelo login da empresa.' },
  { icone: 'grid', titulo: 'Espaços sem limite', texto: 'Quantos processos, pipes e projetos a empresa tiver.' },
  { icone: 'spark', titulo: 'Até 40 novelos', texto: 'Uma equipe de ajudantes para cada área.' },
  { icone: 'bell', titulo: 'Plantonista', texto: 'Vigia atrasados, parados e prazos enquanto ninguém olha.' },
];

export type Uso = { espacos: number; novelos: number };

type Estado = { spaces: { arquivado?: string }[]; novelos: { oficio?: string }[] };
export const usoDe = (s: Estado): Uso => ({ espacos: s.spaces.filter((x) => !x.arquivado).length, novelos: s.novelos.length });

/**
 * Pode criar mais um? Devolve null quando pode, ou o texto curto que explica o limite e o que fazer.
 * `semLimite` é a demonstração do navegador.
 */
export function checar(recurso: Recurso, plano: PlanoId, uso: Uso, semLimite = false): string | null {
  if (semLimite) return null;
  const p = PLANOS[plano];
  if (recurso === 'espaco' && uso.espacos >= p.espacos) return p.espacos === 1 ? `No ${p.nome}, 1 espaço ativo. Arquive o atual para abrir outro, ou passe para o Pro.` : `No ${p.nome}, até ${p.espacos} espaços ativos. Arquive um para abrir outro, ou passe para o Pro.`;
  if (recurso === 'novelo' && uso.novelos >= p.novelos) return plano === 'pro' ? `Até ${p.novelos} novelos. Demita um para contratar outro.` : `No ${p.nome}, até ${p.novelos} novelos. Demita um para contratar outro, ou passe para o Pro.`;
  if (recurso === 'equipe' && !p.equipe) return `No ${p.nome}, só você entra no app. A equipe com acesso é do Pro.`;
  if (recurso === 'plantonista' && !p.plantonista) return 'O Plantonista é do Pro.';
  return null;
}

/** Plano que vale agora: Pro só com licença conferida e dentro da validade. */
export const planoAtual = (licenca: { ok: boolean; dados?: { ate?: number } } | null | undefined, agora = Date.now()): PlanoId =>
  licenca?.ok && !(licenca.dados?.ate && licenca.dados.ate < agora) ? 'pro' : 'gratis';
