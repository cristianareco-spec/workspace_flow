/**
 * A faixa que aparece por cima de uma página de dentro do trama (0.45): entrada recusada pelo Google, ou janela que o site quis
 * abrir sozinho. Ela não empurra a página, e some quando a página muda de endereço.
 */
import { useEffect, useState, type RefObject } from 'react';
import { create } from 'zustand';
import { depoisDoAviso, dizerFaixa, semFaixa, type AcaoDaFaixa, type AvisoDePagina, type FaixaDePagina } from '../data/faixas';
import { desktop } from '../platform';
import { Icon } from './ui';

export const useFaixas = create<{ faixas: Record<number, FaixaDePagina> }>(() => ({ faixas: {} }));
/** Quem mostra a página pode levar nela mesma o link que pede outra aba. Sem dono, ele abre na gaveta. */
const donos = new Map<number, (url: string) => void>();
/** Diz que os links desta página abrem nela mesma. Devolve como desfazer. */
export function linksNaPagina(id: number, leva: (url: string) => void) { donos.set(id, leva); return () => { if (donos.get(id) === leva) donos.delete(id); }; }
export function receberAviso(a: AvisoDePagina, naGaveta: (url: string) => void) {
  if (a.tipo === 'link') { if (a.url) (donos.get(a.id) ?? naGaveta)(a.url); return; }
  useFaixas.setState((s) => ({ faixas: depoisDoAviso(s.faixas, a) }));
}
const fechar = (id: number) => useFaixas.setState((s) => ({ faixas: semFaixa(s.faixas, id) }));

/** A página está na recusa do Google? Quem guarda o último endereço visitado não guarda este: o site da pessoa se perderia. */
export const naRecusa = (id: number | undefined) => id != null && useFaixas.getState().faixas[id]?.tipo === 'recusa';

/** O número de uma página de dentro, quando ela nasce: é por ele que os avisos dela chegam. `vez` muda quando a página é refeita. */
export function useNumeroDaPagina(ref: RefObject<HTMLElement | null>, vez?: unknown) {
  const [num, setNum] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current as (HTMLElement & { getWebContentsId?: () => number }) | null; if (!el || !desktop) return;
    const nasceu = () => { try { setNum(el.getWebContentsId?.() ?? null); } catch { /* ainda chegando */ } };
    el.addEventListener('dom-ready', nasceu); return () => el.removeEventListener('dom-ready', nasceu);
  }, [ref, vez]);
  return num;
}

type Props = { /** O número da página, ou nada enquanto ela nasce. */ id: number | null | undefined; /** Só vale entrar aqui dentro. */ aqui?: boolean };
export function FaixaNavegador({ id, aqui }: Props) {
  const f = useFaixas((s) => (id == null ? undefined : s.faixas[id]));
  if (!f || id == null) return null;
  const { titulo, texto, botoes } = dizerFaixa(f, aqui), faz = (acao: AcaoDaFaixa) => { if (acao !== 'fora') fechar(id); void desktop?.browser?.pagina?.(id, acao).catch(() => undefined); };
  return (
    <div className="float nav-faixa nodrag" role="status" onDoubleClick={(e) => e.stopPropagation()}>
      <Icon name={f.tipo === 'recusa' ? 'alert' : 'open'} />
      <span><b>{titulo}</b> {texto}</span>
      {botoes.map((b, i) => <button key={b.acao} className={`btn sm${i ? '' : ' p'}`} onClick={() => faz(b.acao)}>{b.nome}</button>)}
      <button className="btn i g sm" aria-label="Fechar aviso" onClick={() => fechar(id)}><Icon name="x" /></button>
    </div>
  );
}
