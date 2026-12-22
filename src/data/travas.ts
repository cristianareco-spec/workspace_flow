/**
 * Onde cada recurso pago é travado dentro do quadro e na criação de espaços.
 * Regra: trava só CRIAR coisa nova. Abrir, ver, editar e exportar o que já existe nunca passa por aqui.
 */
import { abrirBloqueio, cobre, useAssinatura, type Recurso } from './planos';

const AUTOMACAO = new Set(['n8n', 'passo']);
/** Conexões e CRM que são do tipo "dev" por dentro, mas não são modo desenvolvedor para quem usa. */
const LIVRES = new Set(['notion', 'clickup']);

/** Que recurso um card do quadro usa (null = livre). `sub` é o `data.kind` dos cards do tipo "dev". */
export function recursoDoCard(tipo?: string, sub?: unknown): Recurso | null {
  if (tipo === 'novelo' || tipo === 'mutirao') return 'novelos';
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

/** Quantos espaços o plano grátis dá. */
export const ESPACOS_GRATIS = 1;
/** Cria um espaço se couber no plano. `ativos` = espaços não arquivados de agora. */
export function comEspaco(ativos: number, criar: () => void) {
  if (useAssinatura.getState().plano === 'semente' && ativos < ESPACOS_GRATIS) criar();
  else if (liberado('espacos')) criar();
}
