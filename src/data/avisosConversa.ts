/**
 * Filtro dos avisos das conversas (WhatsApp, Telegram, Slack…), sem tela: regras puras e testáveis.
 *
 * Por que existe: a página do WhatsApp fica aberta por trás no trama. Toda vez que o app abre (ou a
 * página recarrega), o WhatsApp sincroniza com o celular e repete os avisos das mensagens que
 * chegaram com o app fechado, mesmo as que a pessoa já leu e respondeu no celular.
 *
 * Regras:
 * 1. Carência: durante a sincronização inicial (CARENCIA_MS depois de a página carregar), nada
 *    vira aviso. O contador do título é só anotado.
 * 2. Sem repetição: um aviso já mostrado (mesma conversa e mesmo texto, ou mesma marca do site) não
 *    aparece de novo, nem depois de reabrir o app. A memória guarda só uma impressão curta (hash),
 *    nunca o texto da mensagem.
 * 3. Lido em outro lugar: quando o contador do título cai, os cartões daquele serviço saem da tela.
 */

/** Tempo de sincronização depois de a página carregar (o WhatsApp leva até ~1 min para alcançar o celular). */
export const CARENCIA_MS = 60_000;
/** Quantas impressões de avisos já mostrados ficam guardadas. */
export const MAX_VISTOS = 400;
const CHAVE = 'trama.avisos.vistos';

/** Impressão curta (FNV-1a, 32 bits) do aviso: dá para comparar sem guardar o texto. */
export function impressao(svc: string, title: string, body: string, tag?: string): string {
  const base = tag ? `${svc}|t|${tag}` : `${svc}|${title.trim().toLowerCase()}|${body.trim().toLowerCase()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < base.length; i++) { h ^= base.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${svc}:${h.toString(36)}`;
}

export type EstadoFiltro = { carregouEm: Record<string, number>; vistos: string[] };

export const estadoInicial = (vistos: string[] = []): EstadoFiltro => ({ carregouEm: {}, vistos: vistos.slice(-MAX_VISTOS) });

/** A página do serviço começou a carregar (abrir o app, recarregar, trocar de conta). */
export const paginaCarregou = (e: EstadoFiltro, svc: string, agora: number): EstadoFiltro => ({ ...e, carregouEm: { ...e.carregouEm, [svc]: agora } });

/** Ainda sincronizando? Sem registro de carga, conta como sincronizando (a página nem avisou que carregou). */
export const emCarencia = (e: EstadoFiltro, svc: string, agora: number): boolean => {
  const t = e.carregouEm[svc];
  return t === undefined || agora - t < CARENCIA_MS;
};

/** Aviso entregue pelo site: decide se mostra e devolve o estado novo (com a impressão anotada). */
export function avaliarAvisoDoSite(e: EstadoFiltro, a: { svc: string; title: string; body: string; tag?: string }, agora: number): { mostrar: boolean; estado: EstadoFiltro } {
  const imp = impressao(a.svc, a.title, a.body, a.tag);
  const visto = e.vistos.includes(imp);
  // Mesmo na carência, anota: o mesmo aviso repetido depois da carência continua sem aparecer.
  const vistos = visto ? e.vistos : [...e.vistos, imp].slice(-MAX_VISTOS);
  return { mostrar: !visto && !emCarencia(e, a.svc, agora), estado: { ...e, vistos } };
}

/** Mudou o contador do título ("(3) WhatsApp"). */
export type Contador = 'subiu' | 'caiu' | 'igual';
export function avaliarContador(e: EstadoFiltro, svc: string, antes: number, agora_n: number, agora: number): { tipo: Contador; avisar: boolean } {
  const tipo: Contador = agora_n > antes ? 'subiu' : agora_n < antes ? 'caiu' : 'igual';
  return { tipo, avisar: tipo === 'subiu' && !emCarencia(e, svc, agora) };
}

/** Memória das impressões (só no computador da pessoa). */
export function lerVistos(): string[] {
  try { const v = JSON.parse(localStorage.getItem(CHAVE) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(-MAX_VISTOS) : []; } catch { return []; }
}
export function gravarVistos(v: string[]) {
  try { localStorage.setItem(CHAVE, JSON.stringify(v.slice(-MAX_VISTOS))); } catch { /* sem espaço */ }
}
