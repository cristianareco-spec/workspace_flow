/**
 * Onde cada recurso pago é travado dentro do quadro e na criação de espaços.
 * Regra: trava só CRIAR coisa nova. Abrir, ver, editar e exportar o que já existe nunca passa por aqui.
 */
import { PLANOS, RECURSOS, abrirBloqueio, cobre, useAssinatura, type Recurso } from './planos.ts';

const AUTOMACAO = new Set(['n8n', 'passo']);
/** Conexões e CRM que são do tipo "dev" por dentro, mas não são modo desenvolvedor para quem usa. */
const LIVRES = new Set(['notion', 'clickup']);

/** Que recurso um card do quadro usa (null = livre). `sub` é o `data.kind` dos cards do tipo "dev". */
export function recursoDoCard(tipo?: string, sub?: unknown): Recurso | null {
  if (tipo === 'novelo') return 'novelos';
  if (tipo === 'pipe' || tipo === 'crm') return 'pipes';
  if (tipo === 'build' || tipo === 'cena') return 'cena3d';
  if (tipo !== 'dev') return null;
  const k = String(sub ?? '');
  if (k === 'crm') return 'pipes';
  if (AUTOMACAO.has(k)) return 'automacoes';
  return LIVRES.has(k) ? null : 'dev';
}

/** Pode criar? Se não puder, abre a janela do bloqueio e devolve false. */
export function liberado(r: Recurso | null): boolean {
  if (!r || cobre(useAssinatura.getState().plano, r)) return true;
  abrirBloqueio(r);
  return false;
}

/** O mesmo para vários cards de uma vez (modelo pronto): para no primeiro recurso que falta. */
export const cardsLiberados = (nos: { type?: string; data: unknown }[]) =>
  nos.every((n) => liberado(recursoDoCard(n.type, (n.data as { kind?: unknown } | undefined)?.kind)));

/** A IA também cria. Em vez de abrir a janela no meio da conversa, ela recebe esta frase e conta para a pessoa (null = pode criar). */
export function recusaDaIA(r: Recurso | null): string | null {
  if (!r || cobre(useAssinatura.getState().plano, r)) return null;
  const x = RECURSOS[r];
  return `Nada foi criado: "${x.nome}" faz parte do plano ${PLANOS[x.exige].nome}, e a pessoa não tem esse plano agora. Conte isso a ela e siga com o que não precisa desse recurso. O que já existe no quadro continua podendo ser aberto, editado e exportado.`;
}
/** Os cards novos que a IA quer pôr no quadro: a primeira recusa, ou null se todos cabem no plano. */
export function recusaDosCards(novos: { type?: string; data: unknown }[]): string | null {
  for (const n of novos) { const r = recusaDaIA(recursoDoCard(n.type, (n.data as { kind?: unknown } | undefined)?.kind)); if (r) return r; }
  return null;
}

/** Quantos espaços o plano grátis dá. */
export const ESPACOS_GRATIS = 1;
/** Cria um espaço se couber no plano. `ativos` = espaços não arquivados de agora. */
export function comEspaco(ativos: number, criar: () => void) {
  if (useAssinatura.getState().plano === 'semente' && ativos < ESPACOS_GRATIS) criar();
  else if (liberado('espacos')) criar();
}
/** A mesma conta, para quando é a IA que cria o espaço. */
export const recusaDeEspaco = (ativos: number) => (useAssinatura.getState().plano === 'semente' && ativos < ESPACOS_GRATIS ? null : recusaDaIA('espacos'));
