/**
 * O código lido pelo trama na Frota (0.43): uma loja só para o mapa do projeto, a cópia de cada agente e o cartão "O que mudou".
 * No navegador não há pasta para ler. Quem responde é um projetinho de exemplo, lido antes pelo mesmo leitor (tests/apoio/loja.cjs).
 */
import { useEffect, useMemo } from 'react';
import { create, useStore } from 'zustand';
import { desktop } from '../../platform';
import { mesmaPasta } from '../../data/comecar';
import { useModoLeve } from '../../data/modoLeve';
import type { Leitura } from '../../data/porDentro';
import { fraseDoErro } from '../../data/voz';
import { criarLeituras, type DaPasta, type Ponte } from '../pordentro/leituras';

const proj = desktop?.proj;
const IGUAL = { arquivos: 0, antigas: [], semDestino: [], fios: { entrou: [], saiu: [] }, pecas: { entrou: [], saiu: [], mudou: [] } };
const exemplo: Ponte = {
  sistema: async (pasta, antes) => {
    const tudo = (await import('../../data/porDentroExemplo.json')).default as unknown as Record<string, Omit<Leitura, 'ms' | 'quando'>>, l = tudo[pasta.replace(/^frota:/, '')] ?? tudo.projeto;
    return { ...l, ms: 0, quando: Date.now(), mudou: antes ? l.mudou ?? { desde: antes, ...IGUAL } : null };
  },
  pararSistema: async () => undefined, onSistema: () => undefined,
};
/** No app para computador a leitura é de verdade; no navegador, a do exemplo. */
export const leReal = !!proj;
export const leituras = criarLeituras(proj ?? exemplo, (e) => fraseDoErro(e, 'ler o projeto'));
export const useDaPasta = (pasta: string): DaPasta | undefined => useStore(leituras.st, (s) => (pasta ? s[pasta] : undefined));

/** O vigia do projeto que está na tela. `ok`: ele abriu, e o código está sendo acompanhado. `vistas`: quantas mudanças ele já viu em cada pasta. */
export const useVigia = create<{ vez: number; root: string; ok: boolean; vistas: Record<string, number>; /** Mudanças só de estilo: não refazem o mapa, renovam os retratos das telas. */ visuais: Record<string, number> }>(() => ({ vez: 0, root: '', ok: false, vistas: {}, visuais: {} }));
let vezes = 0;
/**
 * Devolve o sinal desta pasta: um texto que troca quando o código muda. Cada vez que alguém abre a tela também é um sinal novo:
 * ninguém viu o que mudou com ela fechada, então o mapa se refaz. No modo leve não: ele só avisa o que viu mudar de verdade.
 */
export function useVigiar(root: string): string {
  const vez = useMemo(() => (root ? ++vezes : 0), [root]), n = useVigia((s) => s.vistas[root] ?? 0), leve = useModoLeve((s) => s.leve);
  useEffect(() => {
    if (!proj || !root) return;
    const eu = () => useVigia.getState().vez === vez;
    useVigia.setState({ vez, root, ok: false });
    const off = proj.onMexeu((r) => { if (eu() && mesmaPasta(r, root)) useVigia.setState((s) => ({ vistas: { ...s.vistas, [root]: (s.vistas[root] ?? 0) + 1 } })); });
    const offVisual = proj.onVisual?.((r) => { if (eu() && mesmaPasta(r, root)) useVigia.setState((s) => ({ visuais: { ...s.visuais, [root]: (s.visuais[root] ?? 0) + 1 } })); });
    proj.vigiar(root).then((ok) => { if (eu()) useVigia.setState({ ok }); }, () => undefined);
    // Ao trocar de vista, a cena nova chega antes de a velha sair: só larga a pasta se ninguém mais ficou com ela.
    return () => { off(); offVisual?.(); if (!eu()) return; useVigia.setState({ vez: 0, root: '', ok: false }); void proj.desvigiar(root).catch(() => undefined); };
  }, [root, vez]);
  return `${leve ? '' : vez}:${n}`;
}

/**
 * Lê a pasta que está na tela e acompanha: quando o código muda, o mapa se refaz sozinho. No modo leve ele não lê sem alguém pedir.
 * `sinal`: um texto que troca a cada mudança. `desde`: com que ponto comparar. `pede` falso: mostra o que houver, sem começar a ler.
 */
export function useLido(pasta: string, sinal: string, desde?: string, pede = true): DaPasta | undefined {
  const e = useDaPasta(pasta), leve = useModoLeve((s) => s.leve);
  useEffect(() => (pasta ? leituras.olhar(pasta) : undefined), [pasta]);
  useEffect(() => { if (pasta) leituras.acompanhar(pasta, sinal, { desde, sozinho: !leve }); }, [pasta, sinal, desde, leve]);
  const falta = !!pasta && pede && !e?.lendo && !(e?.parou && e.parou.desde === desde) && (!e?.leitura || (!!desde && !!e.leitura.git && e.leitura.mudou?.desde !== desde));
  useEffect(() => { if (falta) leituras.ler(pasta, desde); }, [falta, pasta, desde]);
  return e;
}

/**
 * Lê a pasta uma vez, no fundo, se ninguém leu ainda: para quem só quer saber o que há nela (as telas, contadas nas pastas).
 * Não acompanha as mudanças nem lê de novo: isso é de quem mostra o mapa. `pede` falso: usa o que houver, sem começar a ler.
 */
export function useLidoUmaVez(pasta: string, pede = true): DaPasta | undefined {
  const e = useDaPasta(pasta);
  useEffect(() => (pasta ? leituras.olhar(pasta) : undefined), [pasta]);
  const falta = !!pasta && pede && !e?.leitura && !e?.lendo && !e?.parou && !e?.erro;
  useEffect(() => { if (falta) void leituras.ler(pasta); }, [falta, pasta]);
  return e;
}
