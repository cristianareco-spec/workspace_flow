import { create } from 'zustand';
import { config } from '../config';
import { lerLicenca, type LeituraLicenca } from './licenca';
import { CHAVE_PUBLICA_LICENCA } from './licencaPublica';
import { checar, PLANOS, planoAtual, usoDe, type PlanoId, type Recurso } from './planos';
import { useTrama } from './store';
import { desktop } from '../platform';
import { notify } from '../components/Notice';

/**
 * Plano em uso (0.41). A licença guardada só vale depois de conferida pela assinatura; até lá, é o Grátis.
 * A demonstração do navegador não tem limite.
 */
export const SEM_LIMITE = config.demo;

/** A chave que confere as licenças: a do app; rodando do código, a de teste quando houver. */
export const CHAVE_LICENCA = CHAVE_PUBLICA_LICENCA || (() => { try { const v = desktop?.licencaChaveTeste?.(); return typeof v === 'string' ? v : ''; } catch { return ''; } })();

const useLeitura = create<{ texto?: string; leitura: LeituraLicenca | null }>(() => ({ leitura: null }));

let ultima = '';
async function conferir(texto?: string) {
  ultima = texto ?? '';
  if (!texto) { useLeitura.setState({ texto, leitura: null }); return; }
  const r = await lerLicenca(texto, CHAVE_LICENCA);
  if (ultima === texto) useLeitura.setState({ texto, leitura: r });
}
void conferir(useTrama.getState().licenca);
useTrama.subscribe((s, antes) => { if (s.licenca !== antes.licenca) void conferir(s.licenca); });
// Uma licença com data passa a valer como Grátis quando vence, mesmo com o app aberto.
if (typeof window !== 'undefined') window.setInterval(() => { const l = useLeitura.getState(); if (l.leitura?.ok) useLeitura.setState({ ...l }); }, 60 * 60 * 1000);

export const planoAgora = (): PlanoId => planoAtual(useLeitura.getState().leitura);
export const ativacaoDisponivel = !!CHAVE_LICENCA;

/** Plano, uso e a licença conferida, para as telas. */
export function usePlano() {
  const leitura = useLeitura((s) => s.leitura);
  const espacos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const novelos = useTrama((s) => s.novelos.length);
  const uso = { espacos, novelos };
  const id = planoAtual(leitura);
  return { id, plano: PLANOS[id], uso, leitura, semLimite: SEM_LIMITE };
}

/** Pode criar? Sem vaga, avisa na tela (com o caminho para resolver) e devolve false. */
export function pedirVaga(recurso: Recurso, avisar = true): boolean {
  const motivo = checar(recurso, planoAgora(), usoDe(useTrama.getState()), SEM_LIMITE);
  if (motivo && avisar) notify(motivo, 'info');
  return !motivo;
}

/** O texto do limite, sem avisar (para desenhar o botão travado). */
export const motivoLimite = (recurso: Recurso) => checar(recurso, planoAgora(), usoDe(useTrama.getState()), SEM_LIMITE);
