/**
 * O que os cards já mostram na tela agora. O aviso de aprovação e a pílula de andamento não repetem uma pergunta que
 * está à vista num card; quando o card sai da tela, ou fica pequeno demais para ler, o aviso volta.
 */
import { useEffect, useState, type RefObject } from 'react';
import { create } from 'zustand';

const useCards = create<{ v: Record<string, number> }>(() => ({ v: {} }));
const soma = (chave: string, k: number) => useCards.setState((s) => {
  const n = (s.v[chave] ?? 0) + k, v = { ...s.v };
  if (n > 0) v[chave] = n; else delete v[chave];
  return { v };
});

/** A pergunta de um trabalho e o estado dele (andamento, entrega) têm chaves separadas: um pode estar à vista e o outro não. */
export const chavePede = (trabalho: string) => `pede:${trabalho}`;
export const chaveFaz = (trabalho: string) => `faz:${trabalho}`;
export const useAVista = () => useCards((s) => s.v);
export const estaAVista = (chave: string) => !!useCards.getState().v[chave];

/** O quadro aberto agora. Nele, o aviso oferece aprovar ou desfazer o que está tracejado, sem precisar do card. */
export const useQuadroAberto = create<{ chave?: string }>(() => ({}));

/** Este pedaço da tela mostra `chave` enquanto estiver quase inteiro à vista (fora da barra de cima e das ferramentas). */
export function useMostra(ref: RefObject<HTMLElement | null>, chave: string | string[] | undefined, legivel = true) {
  const [ve, setVe] = useState(false), chaves = Array.isArray(chave) ? chave.join('\n') : chave;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const o = new IntersectionObserver((es) => setVe(es[es.length - 1].intersectionRatio > 0.85), { threshold: [0, 0.86, 1], rootMargin: '-48px 0px -62px 0px' });
    o.observe(el);
    return () => o.disconnect();
  }, [ref]);
  useEffect(() => {
    if (!ve || !legivel || !chaves) return;
    const l = chaves.split('\n');
    l.forEach((k) => soma(k, 1));
    return () => l.forEach((k) => soma(k, -1));
  }, [ve, legivel, chaves]);
}
