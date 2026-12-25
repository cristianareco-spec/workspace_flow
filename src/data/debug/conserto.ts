/**
 * O conserto que saiu do Debug, depois que entrou no projeto (0.45): o que foi pedido sumiu? O Debug acha, o agente conserta na
 * cópia dele, a pessoa junta, e o trama abre as mesmas telas outra vez para responder isso.
 *
 * Só diz que sumiu com a prova na mão: a tela apareceu inteira, depois do conserto, e sem o problema. Uma tela em branco também
 * não mostra o texto cortado de antes, e isso não quer dizer que alguém o consertou.
 */
import type { TarefaFrota } from '../../platform';
import { achadosApi, provou, respondeuApi } from './api.ts';
import { respondeu } from './passada.ts';
import { inteira, problemas, type Problema, type TelaPronta } from './saude.ts';
import type { Achado, ApiLigada, Sistema } from './tipos.ts';

/** Quando o trabalho entrou no projeto, e em que ponto do histórico. */
export type Entrada = { em: number; commit: string };
/** O que um pedido de conserto atinge. O que só a API mostrou se confere pela chamada. */
export type Alvos = { telas: string[]; apis: string[]; /** Os problemas pedidos (o id de cada um em saude.ts). */ quais: string[]; /** De cada problema, em que telas ele estava: a posição de cada uma em `telas`. */ onde: number[][] };
/** Um conserto pedido daqui: a tarefa da Frota e o que ela conserta. `quais`, `onde` e `apis` faltam nos mais antigos. */
export type Conserto = { tarefa: string; telas: string[]; apis?: string[]; quais?: string[]; onde?: number[][]; quando: number; /** Anotado quando a Frota conta que entrou: a tarefa pode sair da lista dela depois. */ junto?: Entrada };

export function alvosDoConserto(quais: Problema[]): Alvos {
  const telas = [...new Set(quais.flatMap((x) => (x.soApi ? [] : x.telas)))], n = new Map(telas.map((k, i) => [k, i]));
  return { telas, apis: [...new Set(quais.flatMap((x) => x.api ?? []))], quais: quais.map((x) => x.id), onde: quais.map((x) => (x.soApi ? [] : x.telas.map((k) => n.get(k)!))) };
}

/* ---------- o mesmo problema, antes e depois ---------- */
/** O que foi pedido, lido de volta do id dele: "regra", as marcas de cada pedaço, e a chamada quando só a API mostrava. */
type Pedido = { regra: string; marcas: string[]; api?: string };
function lerId(id: string): Pedido {
  const [regra, ...marcas] = id.split('\n'); if (marcas.length) return { regra, marcas: marcas.filter(Boolean) };
  const i = id.indexOf('|'); return { regra: i < 0 ? id : id.slice(0, i), marcas: [], ...(i < 0 ? {} : { api: id.slice(i + 1) }) };
}
/** Sobrou um dos três textos cortados: ainda é o mesmo problema. A linha do arquivo pode ter mudado: ela não entra na marca. */
const ehEle = (p: Pedido, a: Achado) => a.regra === p.regra && (!p.marcas.length || a.itens.some((i) => p.marcas.includes(i.marca)));
/** O problema de agora é o que foi pedido? O que só a API mostrava pode agora aparecer numa tela também. */
const foiPedido = (p: Pedido, q: Problema) => (p.api === undefined ? !q.soApi && ehEle(p, q.achado) : q.api === p.api && q.achado.regra === p.regra);

const viuTela = (t: TelaPronta | undefined, em: number) => !!t && respondeu(t) && (t.prova?.quando ?? 0) > em;
const chamadaDe = (api: ApiLigada | null, nome: string) => api?.chamadas.find((c) => c.nome === nome);
const viuApi = (api: ApiLigada | null, nome: string, em: number) => { const r = api?.respostas[nome]; return !!r && !!chamadaDe(api, nome) && respondeuApi(r) && r.quando > em; };
const ondeDe = (x: Conserto, i: number) => x.onde?.[i]?.flatMap((k) => x.telas[k] ?? []) ?? x.telas;

type Lista = Pick<TarefaFrota, 'id' | 'juntada'>[];
/** Quando este conserto entrou no projeto. Sem resposta: o agente ainda trabalha, ou a tarefa foi descartada. */
export const entrada = (x: Conserto, lista: Lista): Entrada | undefined => lista.find((t) => t.id === x.tarefa)?.juntada ?? x.junto;
/** Os que já entraram no projeto, com alguma tela ou chamada que ninguém olhou depois disso. */
export const esperam = (l: Conserto[], telas: TelaPronta[], api: ApiLigada | null, lista: Lista): Conserto[] => {
  const por = new Map(telas.map((t) => [t.chave, t]));
  return l.flatMap((x) => { const junto = entrada(x, lista); return junto && (x.telas.some((k) => por.has(k) && !viuTela(por.get(k), junto.em)) || (x.apis ?? []).some((k) => chamadaDe(api, k) && !viuApi(api, k, junto.em))) ? [{ ...x, junto }] : []; });
};

/** Os consertos destas tarefas que já entraram no projeto. */
export const dasTarefas = (l: Conserto[], quais: ReadonlySet<string>, lista: Lista): Conserto[] => l.flatMap((x) => { const junto = quais.has(x.tarefa) ? entrada(x, lista) : undefined; return junto ? [{ ...x, junto }] : []; });
/** O que abrir para saber deles: as telas e as chamadas que ninguém olhou depois de cada um entrar. `tudo`: também as já olhadas. */
export function paraOlhar(l: Conserto[], telas: TelaPronta[], api: ApiLigada | null, tudo = false): { telas: string[]; apis: string[] } {
  const por = new Map(telas.map((t) => [t.chave, t])), em = (x: Conserto) => x.junto?.em ?? x.quando;
  return {
    telas: [...new Set(l.flatMap((x) => x.telas.filter((k) => por.has(k) && (tudo || !viuTela(por.get(k), em(x))))))],
    apis: [...new Set(l.flatMap((x) => (x.apis ?? []).filter((k) => chamadaDe(api, k) && (tudo || !viuApi(api, k, em(x))))))],
  };
}

/* ---------- deu certo? ---------- */
export type Veredito = {
  /** Quantos problemas foram pedidos, quantos sumiram, quantos continuam e de quantos não deu para saber. */ pedidos: number; sumiram: number; ficou: number; semVer: number;
  /** Os que continuam, como estão agora: é isto que vai no próximo pedido. */ ficaram: string[]; /** Os que não havia nessas telas. De quem é a culpa o trama não sabe, e não diz. */ novos: string[];
};
/** O que estes consertos resolveram. `antes`: como as telas e a API estavam na véspera da primeira olhada. */
export function vereditoDe(l: Conserto[], telas: TelaPronta[], api: ApiLigada | null, antes: { telas: TelaPronta[]; api: ApiLigada | null }): Veredito {
  const por = new Map(telas.map((t) => [t.chave, t])), pedidos = new Map<string, { p: Pedido; onde: Set<string>; em: number }>(), alvo = new Map<string, number>(), alvoApi = new Set<string>();
  for (const x of l) {
    const em = x.junto?.em ?? x.quando; for (const k of x.telas) alvo.set(k, Math.max(alvo.get(k) ?? 0, em)); for (const k of x.apis ?? []) alvoApi.add(k);
    (x.quais ?? []).forEach((id, i) => { const ja = pedidos.get(id), onde = ondeDe(x, i); pedidos.set(id, { p: lerId(id), onde: new Set([...(ja?.onde ?? []), ...onde]), em: Math.max(ja?.em ?? 0, em) }); });
  }
  const como = ({ p, onde, em }: { p: Pedido; onde: Set<string>; em: number }): 'sumiu' | 'ficou' | 'semVer' => {
    if (p.api !== undefined) {
      const c = chamadaDe(api, p.api), r = api?.respostas[p.api]; if (!c || !r || r.recusa || r.quando <= em) return 'semVer';
      return achadosApi(c, r).some((a) => a.regra === p.regra) ? 'ficou' : provou(p.regra, r) ? 'sumiu' : 'semVer';
    }
    const dele = [...onde].flatMap((k) => por.get(k) ?? []); if (dele.some((t) => viuTela(t, em) && t.achados.some((a) => ehEle(p, a)))) return 'ficou';
    return dele.length && dele.every((t) => viuTela(t, em) && inteira(t)) ? 'sumiu' : 'semVer';
  };
  const conta = { sumiu: 0, ficou: 0, semVer: 0 }, ficaram_: { p: Pedido; onde: Set<string> }[] = []; for (const x of pedidos.values()) { const q = como(x); conta[q]++; if (q === 'ficou') ficaram_.push(x); }
  const havia = new Set(antes.telas.flatMap((t) => t.achados.flatMap((a) => a.itens.map((i) => i.marca)))), conhecidas = new Set(antes.telas.flatMap((t) => (respondeu(t) ? [t.chave] : []))), agora = problemas(telas, api), foiUm = (q: Problema) => [...pedidos.values()].some((x) => foiPedido(x.p, q));
  const jaNaApi = (q: Problema) => { const r = antes.api?.respostas[q.api!], c = chamadaDe(antes.api, q.api!); return !r || !c || achadosApi(c, r).some((a) => a.regra === q.achado.regra); };
  const novo = (q: Problema) => q.achado.peso !== 'dica' && !foiUm(q) && (q.soApi ? alvoApi.has(q.api!) && !jaNaApi(q) : !q.achado.itens.some((i) => havia.has(i.marca)) && q.telas.some((k) => alvo.has(k) && conhecidas.has(k) && viuTela(por.get(k), alvo.get(k)!)));
  return {
    pedidos: pedidos.size, sumiram: conta.sumiu, ficou: conta.ficou, semVer: conta.semVer,
    ficaram: agora.filter((q) => ficaram_.some((x) => foiPedido(x.p, q) && (q.soApi || x.p.api !== undefined || q.telas.some((k) => x.onde.has(k))))).map((q) => q.id), novos: agora.filter(novo).map((q) => q.id),
  };
}

/* ---------- quando olhar ---------- */
/** Quanto esperar antes de cada olhada (ms). O projeto leva um instante para recarregar, e um servidor que reinicia leva mais. */
export const ESPERAS = [3500, 12_000];
/** Antes de dizer que o conserto não bastou, olha mais uma vez: o que apareceu pode ser só o projeto recarregando. `v` vazio: nada respondeu. */
export const olhaDeNovo = (v: Veredito | null, vez: number, de = ESPERAS.length) => vez + 1 < de && (!v || v.ficou > 0 || v.semVer > 0 || v.novos.length > 0);
/** Só o que roda neste computador muda na hora em que a pessoa junta. Nos outros, o conserto só chega depois de publicado, e quem sabe disso é ela. */
export const confereSozinho = (s: Pick<Sistema, 'ambiente'>) => s.ambiente === 'maquina';

/* ---------- não bastou ---------- */
/** Os consertos que entraram no projeto para este problema, e ele continua lá: a tela, ou a chamada, foi olhada depois de cada um. Do mais velho para o mais novo. */
export function naoBastaram(l: Conserto[], q: Problema, telas: TelaPronta[], api: ApiLigada | null, lista: Lista): Entrada[] {
  const por = new Map(telas.map((t) => [t.chave, t]));
  return l.flatMap((x) => {
    const e = entrada(x, lista); if (!e) return [];
    const resistiu = (x.quais ?? []).some((id, i) => { const p = lerId(id); if (!foiPedido(p, q)) return false; if (p.api !== undefined) return viuApi(api, p.api, e.em) || (api?.respostas[p.api]?.quando ?? 0) > e.em; const onde = ondeDe(x, i); return q.telas.some((k) => onde.includes(k) && viuTela(por.get(k), e.em)); });
    return resistiu ? [e] : [];
  }).sort((a, b) => a.em - b.em);
}

/** O mesmo, para um pedido com vários problemas: cada conserto entra uma vez. */
export const jaTentaram = (l: Conserto[], quais: Problema[], telas: TelaPronta[], api: ApiLigada | null, lista: Lista): Entrada[] => [...new Map(quais.flatMap((q) => naoBastaram(l, q, telas, api, lista)).map((e) => [e.commit || e.em, e])).values()].sort((a, b) => a.em - b.em);

/* ---------- em palavras ---------- */
/** O resultado, para a faixa, o aviso e o painel. Curto, e sem dizer mais do que se viu. */
export function dizVeredito(v: Veredito): { tom: 'ok' | 'atencao'; texto: string } {
  const { pedidos: de, sumiram, ficou, semVer } = v, um = de === 1, n = v.novos.length, outro = n === 1 ? 'apareceu outro' : `apareceram outros ${n}`, Outro = n ? ` ${outro.charAt(0).toUpperCase()}${outro.slice(1)}.` : '', falta = semVer ? ` Falta ver ${semVer}.` : '';
  if (ficou) return { tom: 'atencao', texto: `${ficou === de ? `O conserto entrou, e ${um ? 'o problema continua' : `os ${de} problemas continuam`}.` : `${ficou} de ${de} problemas ${ficou === 1 ? 'continua' : 'continuam'}.${falta}`}${Outro}` };
  if (semVer) return { tom: 'atencao', texto: `${sumiram ? `${sumiram} de ${de} problemas ${sumiram === 1 ? 'sumiu' : 'sumiram'}.${falta}` : `Não deu para ver se ${um ? 'o problema sumiu' : 'os problemas sumiram'}.`}${Outro}` };
  return { tom: n ? 'atencao' : 'ok', texto: `${um ? 'O problema sumiu' : `Os ${de} problemas sumiram`}${n ? `, mas ${outro}` : ''}.` };
}
