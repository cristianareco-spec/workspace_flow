/** Os consertos que saíram do Debug: quem está mexendo em cada tela, e em que pé está. Quem sabe do trabalho é a Frota. */
import { useEffect, useMemo, useState } from 'react';
import { situacao } from '../../data/frota';
import { useFrota } from '../../data/frotaStore';
import { respondeu, type TelaDebug } from '../../data/debug/passada';
import { respondeuApi } from '../../data/debug/api';
import type { Problema } from '../../data/debug/saude';
import type { ApiLigada } from '../../data/debug/tipos';
import type { AgenteFrota, TarefaFrota } from '../../platform';
import { useDebug, type Conserto } from './corrida';

/** O que um pedido de conserto atinge: as telas e as chamadas que provam, depois, que ele deu certo. O que só a API mostrou se confere pela chamada. */
export const alvosDoConserto = (quais: Problema[]) => ({ telas: [...new Set(quais.flatMap((x) => (x.soApi ? [] : x.telas)))], apis: [...new Set(quais.flatMap((x) => x.api ?? []))], quais: quais.map((x) => x.id) });

/** `consertando`: o agente trabalha. `espera`: ele precisa da pessoa na Frota. `pronto`: já entrou no projeto, e falta conferir. */
export type EstadoConserto = { tarefa: string; agente: AgenteFrota; estado: 'consertando' | 'espera' | 'pronto' };
/** No exemplo não há agente de verdade: o conserto leva alguns segundos e fica pronto. */
export const TAREFA_EXEMPLO = 'exemplo-', LEVA = 5200;
const doExemplo = (x: Conserto) => x.tarefa.startsWith(TAREFA_EXEMPLO), falta = (x?: Conserto) => (x && doExemplo(x) ? x.quando + LEVA - Date.now() : 0);

/** Quando esta tela respondeu pela última vez. Abrir com o sistema fora do ar, ou cair na página de entrar, não confere conserto nenhum. */
const viuTela = (t?: TelaDebug) => (t && respondeu(t) ? t.prova?.quando ?? 0 : 0);
/** `viu`: quando ela foi vista pela última vez. Conferida depois do conserto, ela volta a ser só o que é. */
function estadoDe(x: Conserto, viu: number, t?: TarefaFrota): EstadoConserto | null {
  if (doExemplo(x)) return viu > x.quando ? null : { tarefa: x.tarefa, agente: 'claude', estado: falta(x) > 0 ? 'consertando' : 'pronto' };
  if (!t || (t.juntada && viu > t.juntada.em)) return null; // descartada na Frota, ou já conferida
  return { tarefa: t.id, agente: t.agente, estado: t.juntada ? 'pronto' : situacao(t).precisa ? 'espera' : 'consertando' };
}
/** Bate de novo quando o conserto do exemplo termina. */
function useBatida(ms: number) { const [, bate] = useState(0); useEffect(() => { if (ms <= 0) return; const h = window.setTimeout(() => bate((n) => n + 1), ms + 30); return () => window.clearTimeout(h); }); }

/** O conserto mais novo desta tela, enquanto ninguém a conferiu depois dele. */
export function useConserto(id: string, chave: string): EstadoConserto | null {
  const x = useDebug((s) => s.corridas[id]?.consertos.findLast((y) => y.telas.includes(chave))), viu = useDebug((s) => viuTela(s.corridas[id]?.passada?.telas.find((t) => t.chave === chave))), t = useFrota((s) => (x && !doExemplo(x) ? s.lista.find((y) => y.id === x.tarefa) : undefined));
  useBatida(falta(x)); return x ? estadoDe(x, viu, t) : null;
}
export type ConsertosDoSistema = { telas: Map<string, EstadoConserto>; /** Por chamada da API. */ apis: Map<string, EstadoConserto>; problemas: Map<string, EstadoConserto> };
/** O mesmo, para o sistema inteiro: por tela, por chamada da API e por problema pedido. */
export function consertosDe(consertos: Conserto[] | undefined, telas: TelaDebug[] | undefined, lista: TarefaFrota[], api?: ApiLigada | null): ConsertosDoSistema {
  const r: ConsertosDoSistema = { telas: new Map(), apis: new Map(), problemas: new Map() }, chama = new Set(api?.chamadas.map((c) => c.nome)), viu = new Map((telas ?? []).map((t) => [t.chave, viuTela(t)])), por = new Map(lista.map((t) => [t.id, t]));
  for (const x of consertos ?? []) {
    const ve = (onde: Map<string, EstadoConserto>, quando: (k: string) => number) => (k: string) => { const e = estadoDe(x, quando(k), por.get(x.tarefa)); if (e) onde.set(k, e); return e ? [e] : []; };
    const l = [...x.telas.flatMap(ve(r.telas, (k) => viu.get(k) ?? 0)), ...(x.apis ?? []).filter((k) => chama.has(k)).flatMap(ve(r.apis, (k) => { const y = api?.respostas[k]; return y && respondeuApi(y) ? y.quando : 0; }))]; if (l.length) for (const q of x.quais ?? []) r.problemas.set(q, l[0]);
  }
  return r;
}
export function useConsertos(id: string): ConsertosDoSistema {
  const consertos = useDebug((s) => s.corridas[id]?.consertos), telas = useDebug((s) => s.corridas[id]?.passada?.telas), api = useDebug((s) => s.corridas[id]?.api), lista = useFrota((s) => s.lista), batida = consertos?.filter((x) => falta(x) > 0).length ?? 0;
  useBatida(consertos?.map(falta).filter((ms) => ms > 0).sort((a, b) => a - b)[0] ?? 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `batida`: um conserto do exemplo terminou
  return useMemo(() => consertosDe(consertos, telas, lista, api), [consertos, telas, lista, api, batida]);
}
