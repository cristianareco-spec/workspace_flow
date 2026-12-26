/** Os consertos que saíram do Debug: quem está mexendo em cada tela, e em que pé está. Quem sabe do trabalho é a Frota. */
import { useMemo } from 'react';
import { situacao } from '../../data/frota';
import { useFrota } from '../../data/frotaStore';
import { falhaDe } from '../../data/debug/achados';
import { chamadaDe } from '../../data/debug/descricao';
import { respondeu, type TelaDebug } from '../../data/debug/passada';
import { entrada, faltaPublicar, naoBastaram, nomesDoPedido, pedidosDe, soDaqui, soPublicado, valeDesde, viuApi, type Conserto } from '../../data/debug/conserto';
import type { Problema, TelaPronta } from '../../data/debug/saude';
import type { ApiLigada, Sistema } from '../../data/debug/tipos';
import type { AgenteFrota, TarefaFrota } from '../../platform';
import { useDebug, type Corrida } from './corrida';
import { EXEMPLO } from './motorExemplo';

/** `consertando`: o agente trabalha. `espera`: ele precisa da pessoa na Frota. `pronto`: já entrou no projeto, e falta conferir. */
export type EstadoConserto = { tarefa: string; /** Quem fez. Vazio num conserto antigo, de uma tarefa que saiu da Frota: aí não se sabe, e não se chuta. */ agente?: AgenteFrota; estado: 'consertando' | 'espera' | 'pronto'; /** O trama vai olhar isto sozinho, em instantes. */ vai?: true; /** Fica em outro endereço, e o sistema roda aqui: ali o conserto só chega depois de publicado. */ fora?: true };
/** No exemplo não há agente de verdade: o conserto leva alguns segundos e entra no projeto (vigia.ts). */
export const TAREFA_EXEMPLO = 'exemplo-';
const doExemplo = (x: Conserto) => x.tarefa.startsWith(TAREFA_EXEMPLO);
export type Alvo = { telas: string[]; apis: string[] };
export const haAlvo = (x: Alvo) => x.telas.length > 0 || x.apis.length > 0;
/** Destes alvos, o que o trama olha sem ninguém pedir. No exemplo nada é de verdade. */
export const sozinho = (s: Sistema, x: Alvo, telas: Pick<TelaDebug, 'chave' | 'url'>[], api: ApiLigada | null): Alvo => (s.id === EXEMPLO ? x : soDaqui(s, x, telas, api));

/** Quando esta tela respondeu pela última vez. Abrir com o sistema fora do ar, ou cair na página de entrar, não confere conserto nenhum. */
const viuTela = (t?: TelaDebug) => (t && respondeu(t) ? t.prova?.quando ?? 0 : 0);
/** `viu`: quando ela foi vista pela última vez. Conferida depois do conserto, ela volta a ser só o que é. */
function estadoDe(x: Conserto, viu: number, t: TarefaFrota | undefined, vai: boolean, fora: boolean): EstadoConserto | null {
  const junto = entrada(x, t ? [t] : []); if (junto ? viu > valeDesde(x, junto) : !t && !doExemplo(x)) return null; // já conferida, ou descartada na Frota
  return { tarefa: x.tarefa, agente: t?.agente ?? x.agente ?? (doExemplo(x) ? 'claude' : undefined), estado: junto ? 'pronto' : t && situacao(t).precisa ? 'espera' : 'consertando', ...(junto && vai ? { vai } : junto && fora ? { fora } : {}) };
}

/** O conserto mais novo desta tela, enquanto ninguém a conferiu depois dele. */
export function useConserto(id: string, chave: string): EstadoConserto | null {
  const x = useDebug((s) => s.corridas[id]?.consertos.findLast((y) => y.telas.includes(chave))), viu = useDebug((s) => viuTela(s.corridas[id]?.passada?.telas.find((t) => t.chave === chave))), t = useFrota((s) => (x && !doExemplo(x) ? s.lista.find((y) => y.id === x.tarefa) : undefined));
  // cada cartão pergunta isto a cada passo da caça: sem conserto, a conta nem é feita
  const vai = useDebug((s) => { const c = s.corridas[id], y = x && c?.esperando && s.sistemas.find((z) => z.id === id); return !!y && haAlvo(sozinho(y, { telas: [chave], apis: [] }, c.passada?.telas ?? [], c.api)); }), fora = useDebug((s) => { const l = x && s.corridas[id]?.passada?.telas; return !!l && soPublicado(l[0]?.url, l.find((y) => y.chave === chave)?.url); });
  return x ? estadoDe(x, viu, t, vai, fora) : null;
}
/** O conserto deste problema. O que veio de uma chamada também é achado por ela: a mesma chamada em outro endereço é outro problema. */
export const doProblema = (m: Map<string, EstadoConserto>, x: Problema) => m.get(x.id) ?? (x.api ? m.get(`${x.achado.regra}|${x.api}`) : undefined);
export type ConsertosDoSistema = { telas: Map<string, EstadoConserto>; /** Por chamada da API. */ apis: Map<string, EstadoConserto>; problemas: Map<string, EstadoConserto> };
/** O mesmo, para o sistema inteiro: por tela, por chamada da API e por problema pedido. `esperando`: o sistema em que o trama vai conferir sozinho, em instantes. */
export function consertosDe(consertos: Conserto[] | undefined, telas: TelaDebug[] = [], lista: TarefaFrota[], api: ApiLigada | null = null, esperando?: Sistema): ConsertosDoSistema {
  const r: ConsertosDoSistema = { telas: new Map(), apis: new Map(), problemas: new Map() }, chama = new Set(api?.chamadas.map((c) => c.nome)), tela = new Map(telas.map((t) => [t.chave, t])), por = new Map(lista.map((t) => [t.id, t])), casa = telas[0]?.url, quandoApi = (x: Conserto, k: string) => (viuApi(api, k, 0, x) ? api!.respostas[k].quando : 0);
  const vai = (x: Alvo) => !!esperando && haAlvo(sozinho(esperando, x, telas, api)), poe = (m: Map<string, EstadoConserto>, l: Map<string, EstadoConserto | null>) => { for (const [k, e] of l) if (e) m.set(k, e); };
  /** Uma tela daqui já fez esta chamada depois do conserto, e foi bem atendida: não há o que publicar, só o que conferir. */
  const chegou = (k: string, em: number) => telas.some((t) => !!t.prova && t.prova.quando > em && t.prova.pedidos.some((p) => !falhaDe(p) && !!api && chamadaDe(api, p.metodo, p.url)?.nome === k));
  for (const x of consertos ?? []) {
    const t = por.get(x.tarefa), dasTelas = new Map(x.telas.filter((k) => tela.has(k)).map((k) => [k, estadoDe(x, viuTela(tela.get(k)), t, vai({ telas: [k], apis: [] }), soPublicado(casa, tela.get(k)?.url))])), dasApis = new Map((x.apis ?? []).filter((k) => chama.has(k)).map((k) => [k, estadoDe(x, quandoApi(x, k), t, vai({ telas: [], apis: [k] }), soPublicado(casa, api?.base) && !chegou(k, valeDesde(x, entrada(x, lista))))]));
    poe(r.telas, dasTelas); poe(r.apis, dasApis);
    // cada problema pelo que é dele: a tela e a chamada em que ele estava. O que o trama vai olhar sozinho diz isso primeiro
    for (const u of pedidosDe(x)) { const l = [...u.onde.map((k) => dasTelas.get(k)), ...u.chamadas.map((k) => dasApis.get(k))].filter((e) => !!e), e = l.find((y) => y.vai) ?? l.find((y) => !y.fora) ?? l[0]; if (e) for (const k of nomesDoPedido(u)) r.problemas.set(k, e); }
  }
  return r;
}
export function useConsertos(id: string): ConsertosDoSistema {
  const consertos = useDebug((s) => s.corridas[id]?.consertos), telas = useDebug((s) => s.corridas[id]?.passada?.telas), api = useDebug((s) => s.corridas[id]?.api), esperando = useDebug((s) => (s.corridas[id]?.esperando ? s.sistemas.find((x) => x.id === id) : undefined)), lista = useFrota((s) => s.lista);
  return useMemo(() => consertosDe(consertos, telas, lista, api, esperando), [consertos, telas, lista, api, esperando]);
}
/** O que já foi tentado para um problema. `n`: consertos que entraram no projeto e não bastaram. `publicar`: os que só chegam a ele depois de publicados. */
export type Tentado = { n: number; publicar: number };
const NADA: Tentado = { n: 0, publicar: 0 };
/** O mesmo, para cada um destes problemas. */
export function useTentado(c: Corrida, telas: TelaPronta[], pr: Problema[]): (x: Problema) => Tentado {
  const { consertos, api } = c, lista = useFrota((s) => s.lista), m = useMemo(() => new Map(consertos.length ? pr.map((x) => [x.id, { n: naoBastaram(consertos, x, telas, api, lista).length, publicar: faltaPublicar(consertos, x, telas, api, lista).length }]) : []), [consertos, api, telas, pr, lista]); return (x) => m.get(x.id) ?? NADA;
}
/** O pior de vários problemas, para dizer uma vez só na tela ou na chamada deles. */
export const maisTentado = (l: Tentado[]): Tentado => ({ n: Math.max(0, ...l.map((x) => x.n)), publicar: Math.max(0, ...l.map((x) => x.publicar)) });

/* ---------- em palavras: as mesmas na faixa, no painel, nos cartões e na aba APIs ---------- */
export const REINICIE = 'Se o projeto não recarrega sozinho, reinicie e confira de novo.', PUBLICADO = 'Aqui ele só chega depois de publicado.';
/** O conserto que ainda não foi conferido. */
export const noConserto = (e: EstadoConserto) => (e.estado === 'consertando' ? 'consertando' : e.estado === 'espera' ? 'espera você na Frota' : e.vai ? 'confiro já' : e.fora ? 'espera a publicação' : 'falta conferir');
/** O que já foi conferido, e ainda está lá. */
export const jaTentado = ({ n, publicar }: Tentado) => (n > 1 ? `continua depois de ${n} consertos` : n ? 'continua depois do conserto' : publicar ? 'espera a publicação' : '');
