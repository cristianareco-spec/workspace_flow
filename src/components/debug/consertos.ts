/** Os consertos que saíram do Debug: quem está mexendo em cada tela, e em que pé está. Quem sabe do trabalho é a Frota. */
import { useMemo } from 'react';
import { situacao } from '../../data/frota';
import { useFrota } from '../../data/frotaStore';
import { respondeu, type TelaDebug } from '../../data/debug/passada';
import { respondeuApi } from '../../data/debug/api';
import { entrada, type Conserto } from '../../data/debug/conserto';
import type { ApiLigada } from '../../data/debug/tipos';
import type { AgenteFrota, TarefaFrota } from '../../platform';
import { useDebug } from './corrida';

/** `consertando`: o agente trabalha. `espera`: ele precisa da pessoa na Frota. `pronto`: já entrou no projeto, e falta conferir. */
export type EstadoConserto = { tarefa: string; agente: AgenteFrota; estado: 'consertando' | 'espera' | 'pronto' };
/** No exemplo não há agente de verdade: o conserto leva alguns segundos e entra no projeto (vigia.ts). */
export const TAREFA_EXEMPLO = 'exemplo-';
const doExemplo = (x: Conserto) => x.tarefa.startsWith(TAREFA_EXEMPLO);

/** Quando esta tela respondeu pela última vez. Abrir com o sistema fora do ar, ou cair na página de entrar, não confere conserto nenhum. */
const viuTela = (t?: TelaDebug) => (t && respondeu(t) ? t.prova?.quando ?? 0 : 0);
/** `viu`: quando ela foi vista pela última vez. Conferida depois do conserto, ela volta a ser só o que é. */
function estadoDe(x: Conserto, viu: number, t?: TarefaFrota): EstadoConserto | null {
  const junto = entrada(x, t ? [t] : []); if (junto ? viu > junto.em : !t && !doExemplo(x)) return null; // já conferida, ou descartada na Frota
  return { tarefa: x.tarefa, agente: t?.agente ?? 'claude', estado: junto ? 'pronto' : t && situacao(t).precisa ? 'espera' : 'consertando' };
}

/** O conserto mais novo desta tela, enquanto ninguém a conferiu depois dele. */
export function useConserto(id: string, chave: string): EstadoConserto | null {
  const x = useDebug((s) => s.corridas[id]?.consertos.findLast((y) => y.telas.includes(chave))), viu = useDebug((s) => viuTela(s.corridas[id]?.passada?.telas.find((t) => t.chave === chave))), t = useFrota((s) => (x && !doExemplo(x) ? s.lista.find((y) => y.id === x.tarefa) : undefined));
  return x ? estadoDe(x, viu, t) : null;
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
  const consertos = useDebug((s) => s.corridas[id]?.consertos), telas = useDebug((s) => s.corridas[id]?.passada?.telas), api = useDebug((s) => s.corridas[id]?.api), lista = useFrota((s) => s.lista);
  return useMemo(() => consertosDe(consertos, telas, lista, api), [consertos, telas, lista, api]);
}
