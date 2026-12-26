/**
 * O conserto que saiu do Debug, depois que entrou no projeto (0.45): o que foi pedido sumiu? O Debug acha, o agente conserta na
 * cópia dele, a pessoa junta, e o trama abre as mesmas telas outra vez para responder isso.
 *
 * Só diz que sumiu com a prova na mão: a tela apareceu inteira, depois do conserto, e sem o problema. Uma tela em branco também
 * não mostra o texto cortado de antes, e isso não quer dizer que alguém o consertou.
 *
 * O conserto entra no projeto deste computador. O que vem de outro endereço só muda depois de publicado, e quem sabe disso é a
 * pessoa: isto se decide alvo por alvo (a tela, a chamada, o servidor de onde o erro veio), e não pelo sistema inteiro.
 */
import type { AgenteFrota, TarefaFrota } from '../../platform';
import { falhaDe, marca } from './achados.ts';
import { achadosApi, provou, respondeuApi } from './api.ts';
import { chamadaDe as chamadaDoPedido } from './descricao.ts';
import { respondeu } from './passada.ts';
import { inteira, problemas, type Problema, type TelaPronta } from './saude.ts';
import { ambienteDe, deVerdade } from './sistema.ts';
import type { Achado, ApiLigada, Pedido as PedidoRede, Sistema } from './tipos.ts';

/** Quando o trabalho entrou no projeto, e em que ponto do histórico. */
export type Entrada = { em: number; commit: string };
/** Um conserto que já entrou para um problema. `fora`: o erro vem de outro endereço, e ali o conserto pode só não ter sido publicado. */
export type Tentativa = Entrada & { fora?: boolean };
/** O que um pedido de conserto atinge. O que só a API mostrou se confere pela chamada. */
export type Alvos = { telas: string[]; apis: string[]; /** Os problemas pedidos (o id de cada um em saude.ts). */ quais: string[]; /** De cada problema, em que telas ele estava: a posição de cada uma em `telas`. */ onde: number[][]; /** De cada problema, a chamada da API por trás dele. Vazio: nenhuma. */ chamadas: string[] };
/** Um conserto pedido daqui: a tarefa da Frota e o que ela conserta. `quais`, `onde`, `apis`, `chamadas` e `agente` faltam nos mais antigos. */
export type Conserto = { tarefa: string; telas: string[]; apis?: string[]; quais?: string[]; onde?: number[][]; chamadas?: string[]; quando: number; /** Quem fez. Fica aqui porque a tarefa pode sair da lista da Frota. */ agente?: AgenteFrota; /** Anotado quando a Frota conta que entrou, pelo mesmo motivo. */ junto?: Entrada; /** O trama ia olhar mais uma vez a partir daqui: o que ele viu antes pode ser o projeto recarregando, e não prova nada. */ desde?: number };

export function alvosDoConserto(quais: Problema[]): Alvos {
  const telas = [...new Set(quais.flatMap((x) => (x.soApi ? [] : x.telas)))], n = new Map(telas.map((k, i) => [k, i]));
  return { telas, apis: [...new Set(quais.flatMap((x) => x.api ?? []))], quais: quais.map((x) => x.id), onde: quais.map((x) => (x.soApi ? [] : x.telas.map((k) => n.get(k)!))), chamadas: quais.map((x) => x.api ?? '') };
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

type Telas = Map<string, TelaPronta>;
const porChave = (telas: TelaPronta[]): Telas => new Map(telas.map((t) => [t.chave, t]));
const viuTela = (t: TelaPronta | undefined, em: number) => !!t && respondeu(t) && (t.prova?.quando ?? 0) > em;
const chamadaDe = (api: ApiLigada | null, nome: string) => api?.chamadas.find((c) => c.nome === nome);
/** A chamada disse alguma coisa deste conserto depois de `em`? Respondeu, ou mostrou outra vez o que foi pedido: para quem mandou consertar o 500, o 503 também é resposta. */
export const viuApi = (api: ApiLigada | null, nome: string, em: number, x: Conserto): boolean => { const r = api?.respostas[nome]; return !!r && !!chamadaDe(api, nome) && r.quando > em && (respondeuApi(r) || pedidosDe(x).some((u) => u.chamadas.includes(nome) && mostra(api, nome, u.p.regra, em))); };
/** A última resposta desta chamada mostra este problema? `em`: só vale a que veio depois disto. */
const mostra = (api: ApiLigada | null, nome: string, regra: string, em = 0) => { const c = chamadaDe(api, nome), r = api?.respostas[nome]; return !!c && !!r && r.quando > em && achadosApi(c, r).some((a) => a.regra === regra); };

/** Um problema pedido: em que telas ele estava, e a chamada da API por trás dele. */
type Um = { id: string; p: Pedido; onde: string[]; chamadas: string[] };
export const pedidosDe = (x: Conserto): Um[] => (x.quais ?? []).map((id, i, { length }) => {
  const p = lerId(id), apis = x.apis ?? []; if (p.api !== undefined) return { id, p, onde: [], chamadas: [p.api] };
  // os mais antigos não dizem de quem é cada chamada: com um problema só, todas são dele; com vários, a marca do problema tem o nome dela
  return { id, p, onde: x.onde?.[i]?.flatMap((k) => x.telas[k] ?? []) ?? x.telas, chamadas: x.chamadas ? [x.chamadas[i]].filter(Boolean) : length === 1 ? apis : apis.filter((k) => p.marcas.includes(marca(p.regra, k))) };
});
/** Os nomes que este problema pode ter na lista: o dele e, no que veio de uma chamada, o que a mesma falha tem vista só pela API ou por uma tela. */
export const nomesDoPedido = (x: Um) => [x.id, ...x.chamadas.flatMap((k) => [`${x.p.regra}|${k}`])];
/** "Abriu em branco" não diz o que foi: em outra tela pode ser outro defeito. O mesmo texto de erro, em qualquer tela, é o mesmo. */
const temNome = (p: Pedido) => p.regra !== 'nao-abriu' && p.marcas.some((m) => !m.endsWith('|'));
/** Em que telas o problema de agora é o que foi pedido. Só um pedaço dele, ou um defeito sem nome, conta nas telas pedidas. */
const emQueTelas = (x: Um, q: Problema) => (q.soApi || x.p.api !== undefined ? [] : q.id === x.id && temNome(x.p) ? q.telas : ehEle(x.p, q.achado) ? q.telas.filter((k) => x.onde.includes(k)) : []);
/** A tela mostrava, e agora só a API mostra, ou o contrário: a mesma falha da mesma chamada é o mesmo problema. */
const mesmaChamada = (x: Um, q: Problema) => !!q.api && q.achado.regra === x.p.regra && x.chamadas.includes(q.api);
const foiPedido = (x: Um, q: Problema) => emQueTelas(x, q).length > 0 || mesmaChamada(x, q);
/** O trama viu depois de `em` que ele ainda está lá, em qualquer lugar? O que ninguém olhou de novo é de antes, e não diz nada. */
const aindaVi = (x: Um, q: Problema, em: number, por: Telas, api: ApiLigada | null) => emQueTelas(x, q).some((k) => viuTela(por.get(k), em)) || (mesmaChamada(x, q) && ((!q.soApi && q.telas.some((k) => viuTela(por.get(k), em))) || mostra(api, q.api!, x.p.regra, em)));

/* ---------- onde o conserto chega ---------- */
const ondeMora = (u?: string) => ambienteDe((u ?? '').replace(/^ws/i, 'http'));
const daqui = (u?: string) => ondeMora(u) === 'maquina';
/** Fica em outro lugar? O que nem é um endereço ("data:", "blob:") não diz nada. */
const deLonge = (u?: string) => !['', 'maquina'].includes(ondeMora(u)) && !naRede(u);
/** Um endereço da rede de casa ou da empresa pode ser este mesmo computador. O trama não sabe, e não diz que falta publicar. */
function naRede(u?: string): boolean { try { const h = new URL((u ?? '').replace(/^ws/i, 'http')).hostname.toLowerCase(); return /^(0\.0\.0\.0|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}|169\.254(\.\d{1,3}){2})$/.test(h) || h.endsWith('.local') || !h.includes('.'); } catch { return false; } }
/** De que endereços veio o que este achado conta: a chamada que falhou, o arquivo que não chegou. Vazio: é da própria tela. */
function deQuem(t: TelaPronta, a: Achado): string[] {
  if (a.api) return (t.prova?.pedidos ?? []).filter((x) => x.nome === a.api && x.metodo !== 'OPTIONS' && (a.regra === 'api-lenta') === !falhaDe(x)).map((x) => x.url);
  return /^(arquivo-de-apoio|ao-vivo|imagem)$/.test(a.regra) ? a.prova.map((x) => x.split(' ')[0]) : [];
}
/** Só o defeito do servidor espera a publicação dele. O pedido errado, o endereço errado e a imagem que não existe são da tela, e a tela é daqui. */
const DO_SERVIDOR = /^api-(servidor|sem-resposta|barrada|lenta)$/;
/** O problema vem de um servidor que não está neste computador? O conserto está aqui, e ali ele só chega depois de publicado. */
function vemDeFora(q: Problema, por: Telas, api: ApiLigada | null): boolean {
  if (q.soApi) return deLonge(api?.respostas[q.api!]?.url || api?.base); const l = q.telas.flatMap((k) => por.get(k) ?? []);
  return l.length > 0 && l.every((t) => { if (deLonge(t.url)) return true; if (!DO_SERVIDOR.test(q.achado.regra)) return false; const a = t.achados.find((y) => y.regra === q.achado.regra && y.itens.some((i) => q.achado.itens.some((j) => j.marca === i.marca))), u = a ? deQuem(t, a) : []; return u.length > 0 && u.every(deLonge); });
}
/** O mesmo, num sistema que roda aqui: só nele faz diferença dizer qual erro vem de fora. */
const soPublicando = (q: Problema, telas: TelaPronta[], por: Telas, api: ApiLigada | null) => daqui(telas[0]?.url) && vemDeFora(q, por, api);
/** Num sistema que roda aqui, este endereço é de outro lugar: o conserto entrou no projeto, e ali ele ainda não chegou. `casa`: a primeira tela do sistema. */
export const soPublicado = (casa: string | undefined, url: string | undefined) => daqui(casa) && deLonge(url);
/**
 * Destes alvos, o que o trama olha sem ninguém pedir: a tela e a chamada que moram neste computador. Com o sistema ou a API de
 * verdade, nada: ali é a palavra da pessoa, a cada vez.
 */
export function soDaqui(s: Pick<Sistema, 'ambiente' | 'api'>, x: { telas: string[]; apis: string[] }, telas: Pick<TelaPronta, 'chave' | 'url'>[], api: Pick<ApiLigada, 'base'> | null): { telas: string[]; apis: string[] } {
  if (deVerdade(s)) return { telas: [], apis: [] }; const por = new Map(telas.map((t) => [t.chave, t]));
  // a primeira tela é aberta junto quando uma delas não responde, e quando a API usa a entrada das telas: ela também precisa ser daqui
  const casa = daqui(telas[0]?.url); return { telas: casa ? x.telas.filter((k) => daqui(por.get(k)?.url)) : [], apis: api && daqui(api.base) && (casa || s.api?.entrada === 'chave') ? x.apis : [] };
}

type Lista = Pick<TarefaFrota, 'id' | 'juntada'>[];
/** Quando este conserto entrou no projeto. Sem resposta: o agente ainda trabalha, ou a tarefa foi descartada. */
export const entrada = (x: Conserto, lista: Lista): Entrada | undefined => lista.find((t) => t.id === x.tarefa)?.juntada ?? x.junto;
/** Desde quando o que se vê prova alguma coisa deste conserto. */
export const valeDesde = (x: Conserto, junto: Entrada | undefined = x.junto) => Math.max(junto?.em ?? x.quando, x.desde ?? 0);
/** Os que já entraram no projeto, com alguma tela ou chamada que ninguém olhou depois disso. */
export const esperam = (l: Conserto[], telas: TelaPronta[], api: ApiLigada | null, lista: Lista): Conserto[] => {
  const por = porChave(telas);
  return l.flatMap((x) => { const junto = entrada(x, lista), em = valeDesde(x, junto); return junto && (x.telas.some((k) => por.has(k) && !viuTela(por.get(k), em)) || (x.apis ?? []).some((k) => chamadaDe(api, k) && !viuApi(api, k, em, x))) ? [{ ...x, junto }] : []; });
};

/** Os consertos destas tarefas que já entraram no projeto. */
export const dasTarefas = (l: Conserto[], quais: ReadonlySet<string>, lista: Lista): Conserto[] => l.flatMap((x) => { const junto = quais.has(x.tarefa) ? entrada(x, lista) : undefined; return junto ? [{ ...x, junto }] : []; });
/** O que abrir para saber deles: as telas e as chamadas que ninguém olhou depois de cada um entrar. `tudo`: também as já olhadas. */
export function paraOlhar(l: Conserto[], telas: TelaPronta[], api: ApiLigada | null, tudo = false): { telas: string[]; apis: string[] } {
  const por = porChave(telas);
  return {
    telas: [...new Set(l.flatMap((x) => x.telas.filter((k) => por.has(k) && (tudo || !viuTela(por.get(k), valeDesde(x))))))],
    apis: [...new Set(l.flatMap((x) => (x.apis ?? []).filter((k) => chamadaDe(api, k) && (tudo || !viuApi(api, k, valeDesde(x), x)))))],
  };
}

/* ---------- deu certo? ---------- */
export type Veredito = {
  /** Quantos problemas foram pedidos, quantos sumiram, quantos continuam e de quantos não deu para saber. */ pedidos: number; sumiram: number; ficou: number; semVer: number; /** Quantos vêm de outro endereço, e só mudam depois de publicados. */ fora?: number;
  /** Os que continuam, como estão agora: é isto que vai no próximo pedido. */ ficaram: string[]; /** Os que esperam a publicação, como estão agora. */ deFora?: string[]; /** Os que não havia nessas telas. De quem é a culpa o trama não sabe, e não diz. */ novos: string[];
};
/** O que estes consertos resolveram. `antes`: como as telas e a API estavam na véspera da primeira olhada. */
export function vereditoDe(l: Conserto[], telas: TelaPronta[], api: ApiLigada | null, antes: { telas: TelaPronta[]; api: ApiLigada | null }): Veredito {
  const por = porChave(telas), agora = problemas(telas, api), aqui = daqui(telas[0]?.url), pedidos = new Map<string, Um & { em: number }>(), alvo = new Map<string, number>(), alvoApi = new Set<string>(), junta = (a: string[] | undefined, b: string[]) => [...new Set([...(a ?? []), ...b])];
  // a API pode ter sido ligada depois do pedido: a véspera diz qual chamada estava por trás dele
  const vespera = new Map(problemas(antes.telas, antes.api).flatMap((q) => (q.api ? [[q.id, [q.api]] as [string, string[]]] : [])));
  for (const x of l) {
    const em = valeDesde(x); for (const k of x.telas) alvo.set(k, Math.max(alvo.get(k) ?? 0, em)); for (const k of x.apis ?? []) alvoApi.add(k);
    for (const y of pedidosDe(x)) { const u = y.chamadas.length ? y : { ...y, chamadas: vespera.get(y.id) ?? [] }, ja = pedidos.get(u.id); pedidos.set(u.id, { ...u, onde: junta(ja?.onde, u.onde), chamadas: junta(ja?.chamadas, u.chamadas), em: Math.max(ja?.em ?? 0, em) }); }
  }
  /** Ninguém olhou depois do conserto. O que mora longe espera a publicação; o que mora aqui, só uma olhada. */
  const semOlhar = (u?: string) => (aqui && deLonge(u) ? 'fora' : 'semVer'), urlDe = (k: string) => api?.respostas[k]?.url || api?.base;
  const falhou = (n: string, regra: string) => { const r = chamadaDe(api, n) && api?.respostas[n]; return !!r && !r.recusa && !provou(regra, r); };
  const como = (x: Um & { em: number }): 'sumiu' | 'ficou' | 'semVer' | 'fora' => {
    // antes de dizer que sumiu, procura o mesmo problema entre os de agora: na tela pedida, em outra, ou só na API
    const vivos = agora.filter((q) => aindaVi(x, q, x.em, por, api)); if (vivos.length) return vivos.every((q) => soPublicando(q, telas, por, api)) ? 'fora' : 'ficou';
    if (x.p.api !== undefined) { const r = chamadaDe(api, x.p.api) && api?.respostas[x.p.api]; return !r ? 'semVer' : r.quando <= x.em ? semOlhar(urlDe(x.p.api)) : !r.recusa && provou(x.p.regra, r) ? 'sumiu' : 'semVer'; }
    const dele = x.onde.flatMap((k) => por.get(k) ?? []), falta = dele.find((t) => !viuTela(t, x.em)); if (!dele.length || falta || !dele.every(inteira)) return semOlhar(falta?.url);
    // a chamada dele não foi feita de novo, e o que se sabe dela ainda é o erro: só a tela que a fez, e foi bem atendida, prova o contrário
    const bem = (p: PedidoRede) => !falhaDe(p) && (x.p.regra !== 'api-lenta' || p.ms <= 2500), k = x.chamadas.find((n) => falhou(n, x.p.regra) && !dele.some((t) => t.prova?.pedidos.some((p) => bem(p) && chamadaDoPedido(api!, p.metodo, p.url)?.nome === n)));
    // a mesma chamada falhou de outro jeito: o 500 que virou "não conectou" não prova que alguém consertou
    const trocou = /^api-/.test(x.p.regra) && dele.some((t) => t.achados.some((a) => !!a.api && a.peso !== 'dica' && a.regra !== x.p.regra && x.p.marcas.includes(marca(x.p.regra, a.api))));
    return k ? semOlhar(urlDe(k)) : trocou ? 'semVer' : 'sumiu';
  };
  const conta = { sumiu: 0, ficou: 0, semVer: 0, fora: 0 }, vivos: Um[] = []; for (const x of pedidos.values()) { const q = como(x); conta[q]++; if (q === 'ficou' || q === 'fora') vivos.push(x); }
  const havia = new Set(antes.telas.flatMap((t) => t.achados.flatMap((a) => a.itens.map((i) => i.marca)))), conhecidas = new Set(antes.telas.flatMap((t) => (respondeu(t) ? [t.chave] : []))), foiUm = (q: Problema) => [...pedidos.values()].some((x) => foiPedido(x, q) || (x.p.api === undefined && !q.soApi && ehEle(x.p, q.achado)));
  const jaNaApi = (q: Problema) => { const r = antes.api?.respostas[q.api!], c = chamadaDe(antes.api, q.api!); return !r || !c || achadosApi(c, r).some((a) => a.regra === q.achado.regra); };
  const novo = (q: Problema) => q.achado.peso !== 'dica' && !foiUm(q) && (q.soApi ? alvoApi.has(q.api!) && !jaNaApi(q) : !q.achado.itens.some((i) => havia.has(i.marca)) && q.telas.some((k) => alvo.has(k) && conhecidas.has(k) && viuTela(por.get(k), alvo.get(k)!)));
  const restam = agora.filter((q) => vivos.some((x) => foiPedido(x, q))), longe = new Set(restam.filter((q) => soPublicando(q, telas, por, api)));
  return {
    pedidos: pedidos.size, sumiram: conta.sumiu, ficou: conta.ficou, semVer: conta.semVer, fora: conta.fora,
    ficaram: restam.filter((q) => !longe.has(q)).map((q) => q.id), deFora: [...longe].map((q) => q.id), novos: agora.filter(novo).map((q) => q.id),
  };
}

/**
 * Destes consertos, os que têm um destes alvos e ainda devem uma resposta: ninguém olhou depois de entrarem, ou o que foi pedido
 * continuava lá. É por eles que a pessoa manda conferir de novo. O que já tem outro pedido andando fica com ele. `sumidos`: também o
 * que já sumiu, com uma chamada que ninguém fez depois dele. Quem faz essa chamada agora espera ouvir a resposta.
 */
export function devem(l: Conserto[], alvos: { telas: ReadonlySet<string>; apis: ReadonlySet<string> }, telas: TelaPronta[], api: ApiLigada | null, lista: Lista, sumidos = true): Conserto[] {
  const tocam = l.filter((x) => x.telas.some((k) => alvos.telas.has(k)) || x.apis?.some((k) => alvos.apis.has(k))); if (!tocam.length) return [];
  const andando = l.filter((x) => !entrada(x, lista) && lista.some((t) => t.id === x.tarefa)).flatMap(pedidosDe), agora = new Map(problemas(telas, api).map((q) => [q.id, q]));
  return tocam.flatMap((x) => {
    const junto = entrada(x, lista); if (!junto) return []; const y = { ...x, junto }, v = vereditoDe([y], telas, api, { telas, api }), vivos = [...v.ficaram, ...(v.deFora ?? [])];
    return (v.sumiram === v.pedidos && !(sumidos && esperam([x], telas, api, lista).length)) || (!v.semVer && vivos.length > 0 && vivos.every((id) => andando.some((u) => foiPedido(u, agora.get(id)!)))) ? [] : [y];
  });
}

/* ---------- quando olhar ---------- */
/** Quanto esperar antes de cada olhada (ms). O projeto leva um instante para recarregar, e um servidor que reinicia leva mais. */
export const ESPERAS = [3500, 12_000];
/**
 * Antes de dizer que o conserto não bastou, olha mais uma vez: o que apareceu pode ser só o projeto recarregando. Vale também para
 * a tela daqui que mostra um erro de fora. O que só a API de fora mostrou não muda por esperar. `v` vazio: nada respondeu.
 */
export const olhaDeNovo = (v: Veredito | null, vez: number, de = ESPERAS.length) => vez + 1 < de && (!v || v.ficou > 0 || v.semVer > 0 || v.novos.length > 0 || !!v.deFora?.some((id) => lerId(id).api === undefined));
/** O sistema em que o trama confere sem ninguém pedir: roda neste computador, e nada nele é de verdade. Dentro dele, cada alvo ainda se decide por si (`soDaqui`). */
export const confereSozinho = (s: Pick<Sistema, 'ambiente' | 'api'>) => s.ambiente === 'maquina' && !deVerdade(s);

/* ---------- não bastou ---------- */
/** Os consertos que entraram no projeto para este problema, e ele continua lá: o trama olhou depois de cada um. Do mais velho para o mais novo. O que só muda depois de publicado não entra: o conserto pode nem ter chegado. */
export function naoBastaram(l: Conserto[], q: Problema, telas: TelaPronta[], api: ApiLigada | null, lista: Lista): Entrada[] {
  const por = porChave(telas); if (soPublicando(q, telas, por, api)) return [];
  return l.flatMap((x) => { const e = entrada(x, lista); return e && pedidosDe(x).some((u) => aindaVi(u, q, valeDesde(x, e), por, api)) ? [e] : []; }).sort((a, b) => a.em - b.em);
}
/** Os que entraram para um problema que vem de outro endereço: ali eles só chegam depois de publicados. */
export function faltaPublicar(l: Conserto[], q: Problema, telas: TelaPronta[], api: ApiLigada | null, lista: Lista): Entrada[] {
  if (!soPublicando(q, telas, porChave(telas), api)) return [];
  return l.flatMap((x) => { const e = entrada(x, lista); return e && pedidosDe(x).some((u) => foiPedido(u, q)) ? [e] : []; }).sort((a, b) => a.em - b.em);
}

/** O que contar a quem vai tentar de novo, num pedido com vários problemas. O conserto que mexeu num erro daqui e num de fora aparece uma vez de cada jeito. */
export function jaTentaram(l: Conserto[], quais: Problema[], telas: TelaPronta[], api: ApiLigada | null, lista: Lista): Tentativa[] {
  const por = porChave(telas), m = new Map<string, Tentativa>();
  for (const q of quais) { const fora = vemDeFora(q, por, api); for (const e of [...naoBastaram(l, q, telas, api, lista), ...faltaPublicar(l, q, telas, api, lista)]) m.set(`${e.commit || e.em} ${fora}`, { ...e, fora }); }
  return [...m.values()].sort((a, b) => a.em - b.em);
}

/* ---------- em palavras ---------- */
/** O resultado, para a faixa, o aviso e o painel. Curto, e sem dizer mais do que se viu. */
export function dizVeredito(v: Veredito): { tom: 'ok' | 'atencao'; texto: string } {
  const { pedidos: de, sumiram, ficou, semVer, fora = 0 } = v, um = de === 1, n = v.novos.length, outro = n === 1 ? 'apareceu outro' : `apareceram outros ${n}`, Outro = n ? ` ${outro.charAt(0).toUpperCase()}${outro.slice(1)}.` : '';
  const falta = `${semVer ? ` Falta ver ${semVer}.` : ''}${fora ? ` ${fora} ${fora === 1 ? 'espera' : 'esperam'} a publicação.` : ''}`;
  if (ficou) return { tom: 'atencao', texto: `${ficou === de ? `O conserto entrou, e ${um ? 'o problema continua' : `os ${de} problemas continuam`}.` : `${ficou} de ${de} problemas ${ficou === 1 ? 'continua' : 'continuam'}.${falta}`}${Outro}` };
  if (sumiram && (semVer || fora)) return { tom: 'atencao', texto: `${sumiram} de ${de} problemas ${sumiram === 1 ? 'sumiu' : 'sumiram'}.${falta}${Outro}` };
  if (fora) return { tom: 'atencao', texto: `O conserto entrou.${semVer ? falta : ' Aqui ele só chega depois de publicado.'}${Outro}` };
  if (semVer) return { tom: 'atencao', texto: `Não deu para ver se ${um ? 'o problema sumiu' : 'os problemas sumiram'}.${Outro}` };
  return { tom: n ? 'atencao' : 'ok', texto: `${um ? 'O problema sumiu' : `Os ${de} problemas sumiram`}${n ? `, mas ${outro}` : ''}.` };
}
