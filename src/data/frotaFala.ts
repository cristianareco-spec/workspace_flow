/**
 * Falar com o agente pela conversa da tarefa (0.42.1). O programa do agente só recebe um recado quando está parado. Enquanto
 * ele trabalha, o que a pessoa escreve espera numa fila e vai sozinho quando a vez dele acaba bem. Depois de erro, de
 * interrupção, de o app fechar ou de uma entrega que falhou, nada vai sozinho: quem manda é a pessoa.
 * Aqui fica só a regra. Quem guarda e entrega é src/data/frotaFilaStore.ts.
 */
import type { TarefaFrota } from '../platform';
import type { Situacao, SituacaoId } from './frota.ts';

export type Recado = { n: number; texto: string; em: number; /** Por que não foi entregue. */ erro?: string };
export type Fila = Record<string, Recado[]>;
/** `agora`: vai direto. `fila`: espera a vez acabar. `terminal`: o programa espera uma resposta lá. `pronta` e `exemplo`: não há com quem falar. */
export type OndeVai = 'agora' | 'fila' | 'terminal' | 'pronta' | 'exemplo';
export const MAX_FILA = 5, MAX_RECADO = 40_000;

const NO_TERMINAL: ReadonlySet<SituacaoId> = new Set(['pergunta', 'confianca', 'conta', 'ferramentas', 'comeco', 'sem_sinal']);
const NA_VEZ: ReadonlySet<SituacaoId> = new Set(['abrindo', 'trabalhando', 'conferindo', 'permissao']);
export function ondeVai(t: Pick<TarefaFrota, 'juntada' | 'exemplo'>, s: Pick<Situacao, 'id'>): OndeVai {
  if (t.juntada) return 'pronta';
  if (t.exemplo) return 'exemplo';
  return NO_TERMINAL.has(s.id) ? 'terminal' : NA_VEZ.has(s.id) ? 'fila' : 'agora';
}
/** As partes de uma tarefa aberta, e por onde a pessoa prefere acompanhar o agente enquanto ele trabalha. */
export type AbaTarefa = 'conversa' | 'resumo' | 'mudancas' | 'terminal';
/** O resumo não entra: quem passa por ele para ler o pedido não deixou de acompanhar pela conversa. */
export type Acompanhar = 'conversa' | 'terminal';
export const CHAVE_ACOMPANHAR = 'trama.frota.acompanhar';
export const lerAcompanhar = (cru: string | null | undefined): Acompanhar => (cru === 'terminal' ? cru : 'conversa');
/** O programa espera a pessoa no terminal (confiar na pasta, entrar na conta, responder a uma pergunta dele). */
export const pedeTerminal = (s: Pick<Situacao, 'id'>) => NO_TERMINAL.has(s.id);
/**
 * A parte que abre primeiro. Com o agente trabalhando, a que a pessoa escolheu da última vez (de saída, a conversa).
 * Para decidir ou revisar, o resumo, que é onde ficam as decisões e a conferência do trama.
 */
export function abaInicial(t: Pick<TarefaFrota, 'viva'>, s: Pick<Situacao, 'id' | 'precisa'>, gosto: Acompanhar, arquivo = ''): AbaTarefa {
  if (arquivo) return 'mudancas';
  if (pedeTerminal(s)) return 'terminal';
  return t.viva && !s.precisa && s.id !== 'conferencia' ? gosto : 'resumo';
}
/** A vez do agente acabou bem agora mesmo, com o app olhando. `antes` vazio = o app acabou de abrir. Com o conserto automático ligado, o fim da vez é o começo da conferência: o que a pessoa escreveu vai antes dela. */
export const entregaSozinho = (antes: SituacaoId | undefined, agora: SituacaoId) =>
  (agora === 'revisar' || agora === 'respondeu' || agora === 'conferencia') && !!antes && (NA_VEZ.has(antes) || antes === 'pergunta' || antes === 'sem_sinal');

/** Cheia, ou com texto vazio, devolve a mesma lista. */
export function comRecado(l: Recado[], texto: string, em: number): Recado[] {
  const x = texto.trim().slice(0, MAX_RECADO);
  return !x || l.length >= MAX_FILA ? l : [...l, { n: Math.max(0, ...l.map((r) => r.n)) + 1, texto: x, em }];
}
export const semRecado = (l: Recado[], n: number) => l.filter((r) => r.n !== n);
/** A fila vai numa mensagem só, na ordem em que foi escrita. */
export const juntarRecados = (l: Pick<Recado, 'texto'>[]) => l.map((r) => r.texto).join('\n\n');
/**
 * O que vai agora: o começo da fila que, junto, cabe no que o agente aceita numa mensagem. O resto espera a vez seguinte, e
 * ninguém fura a ordem. O primeiro sempre vai: se ele sozinho não couber, quem diz é o motor.
 */
export function cabemJuntos<T extends Pick<Recado, 'texto'>>(l: T[], max = MAX_RECADO): T[] {
  let n = 0, tam = 0;
  for (const r of l) { tam += (n ? 2 : 0) + r.texto.length; if (n && tam > max) break; n++; }
  return l.slice(0, n);
}
/** Depois de uma entrega que falhou, a fila não vai mais sozinha: o agente pode ter lido, e mandar duas vezes é pior do que esperar a pessoa. */
export const vaiSozinha = (l: Pick<Recado, 'erro'>[]) => l.length > 0 && !l.some((r) => r.erro);
/** O que ficou guardado no computador. Qualquer coisa torta vira fila vazia. */
export function lerFila(cru: string | null): Fila {
  let x: unknown; try { x = JSON.parse(cru ?? ''); } catch { return {}; }
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {};
  const f: Fila = {};
  for (const [id, l] of Object.entries(x as Record<string, unknown>)) {
    if (!Array.isArray(l)) continue;
    const bons = l.filter((r): r is Recado => !!r && typeof r === 'object' && Number.isFinite((r as Recado).n) && typeof (r as Recado).texto === 'string' && !!(r as Recado).texto.trim())
      .slice(0, MAX_FILA).map((r) => ({ n: r.n, texto: r.texto.slice(0, MAX_RECADO), em: Number.isFinite(r.em) ? r.em : 0, ...(typeof r.erro === 'string' && r.erro ? { erro: r.erro } : {}) }));
    if (bons.length) f[id] = bons;
  }
  return f;
}
/** Tarefa que saiu da frota leva a fila junto. Sem nada para tirar, devolve o mesmo objeto. */
export function limparFila(f: Fila, vivas: ReadonlySet<string>): Fila {
  const ids = Object.keys(f); return ids.every((id) => vivas.has(id)) ? f : Object.fromEntries(ids.filter((id) => vivas.has(id)).map((id) => [id, f[id]]));
}
