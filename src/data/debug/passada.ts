/**
 * A passada: em que ordem as telas são abertas, o que cada uma ensina e quando acaba. Começa pela primeira tela, segue os
 * links do próprio sistema (menu antes do resto) e abre uma de cada tipo: `/clientes/1` e `/clientes/2` são a mesma tela.
 *
 * Só contas, sem relógio e sem tela: quem abre as janelas é o motor, e quem anda com a passada é components/debug/corrida.ts.
 */
import { chaveTela, escolherLinks, pareceLogin, perigoso } from '../mapear.ts';
import { dentroDaPasta, pastaDe } from './sistema.ts';
import type { Prova, Sistema } from './tipos.ts';

export type Leva = { para: string; nome: string; regiao: string };
export type TelaDebug = {
  chave: string; url: string; /** O nome do link que trouxe até aqui. Na primeira, o nome do sistema. */ link: string; /** A tela de onde veio o primeiro caminho. */ de?: string;
  estado: 'fila' | 'vendo' | 'vista'; prova?: Prova; /** Para onde ela leva, dentro do sistema. */ leva: Leva[];
  /** O sistema mostrou a entrada no lugar dela. */ pedeEntrada?: boolean; /** O motor não abriu, e disse por quê. */ recusa?: string;
};
/** `entrar`: o sistema pede a entrada. `caiu`: parou de responder. `limite`: sobraram telas. */
export type Fim = '' | 'completa' | 'limite' | 'parada' | 'entrar' | 'caiu';
export type Passada = {
  telas: TelaDebug[]; /** Endereços que dão numa tela que já está na lista. */ apelidos: Record<string, string>;
  casa: string; limite: number; comecou: number; acabou?: number; fim: Fim;
  /** O que parece apagar, enviar, baixar ou sair: nunca é aberto, e a pessoa fica sabendo. */ pulados: { nome: string; href: string }[];
  /** A pasta de que a passada não sai, e o que ficou fora dela (ver `pastaDe`). */ pasta?: string; alheios?: string[];
  /** A pessoa disse que o sistema não pede entrada, ou que é para seguir de fora. */ deFora?: boolean;
  /** Uma visita caiu na entrada, ou várias seguidas não responderam. Antes de seguir, a primeira tela é aberta de novo: ou é o sistema inteiro, ou são só estas. */ duvida?: { chaves: string[]; /** As que não responderam, uma atrás da outra: ou o servidor caiu, ou o defeito é delas. */ caladas?: string[]; conferindo: boolean };
  /** As últimas telas em que nada respondeu, seguidas. */ mudas: string[];
};
export type Proxima = { chave: string; url: string; primeira: boolean; /** Só para saber se a pessoa continua dentro. */ conferir?: boolean };
const MAX_LISTA = 600, MUDAS = 3;

export const novaPassada = (s: Pick<Sistema, 'url' | 'nome' | 'limite' | 'ambiente'>, agora: number, deFora = false): Passada => { const pasta = pastaDe(s); return { telas: [{ chave: chaveTela(s.url), url: s.url, link: s.nome, estado: 'fila', leva: [] }], apelidos: {}, casa: new URL(s.url).origin, limite: s.limite, comecou: agora, fim: '', pulados: [], mudas: [], ...(pasta ? { pasta } : {}), ...(deFora ? { deFora } : {}) }; };

/** O servidor não respondeu: a rede caiu, ele passou do tempo, ou o porteiro dele diz que não há ninguém atrás. */
const calado = (p: Prova): boolean => !!p.falhou || !!p.demorou || p.status === 502 || p.status === 503 || p.status === 504;
/** A visita acabou sem mostrar a tela: o servidor não respondeu, ou o programa dela não deixou. */
export const semResposta = (p: Prova): boolean => calado(p) || !!p.travou || !!p.recarrega || !!p.caiu;
/** A tela veio, boa ou quebrada, e dá para dizer alguma coisa dela. A de entrar, a que leva para fora e a que não respondeu não contam. */
export const mostrou = (t: TelaDebug): boolean => t.estado === 'vista' && !t.pedeEntrada && !t.recusa && !!t.prova?.olhar && !semResposta(t.prova);
/** Alguém foi até ela e voltou com uma resposta, mesmo que seja "agora leva a outro lugar". */
export const respondeu = (t: TelaDebug): boolean => t.estado === 'vista' && !t.pedeEntrada && (!!t.recusa || (!!t.prova && !semResposta(t.prova)));

/** O endereço sem o lugar: a mesma tela em http e https, ou com e sem www. Quem sai do sistema nunca chega até aqui (vem em `fora`). */
const rota = (k: string) => k.replace(/^https?:\/\/[^/]*/, '');
const troca = (p: Passada, chave: string, t: Partial<TelaDebug>): Passada => ({ ...p, telas: p.telas.map((x) => (x.chave === chave ? { ...x, ...t } : x)) });
export const vendo = (p: Passada) => p.telas.filter((t) => t.estado === 'vendo').length;
export const vistas = (p: Passada) => p.telas.filter((t) => t.estado === 'vista').length;
/** Quantas telas vieram. Sem nenhuma, ainda não há o que dizer do sistema. */
export const abertas = (p: Passada) => p.telas.filter(mostrou).length;
export const naFila = (p: Passada) => p.telas.filter((t) => t.estado === 'fila').length;

/** A próxima tela a abrir. Nada quando é hora de esperar as que estão abertas, ou quando acabou. */
export function proxima(p: Passada): Proxima | null {
  if (p.fim) return null; const andando = vendo(p), casa = p.telas[0];
  if (p.duvida) return andando || p.duvida.conferindo ? null : { chave: casa.chave, url: casa.url, primeira: false, conferir: true };
  if (casa.estado !== 'vista') return casa.estado === 'fila' ? { chave: casa.chave, url: casa.url, primeira: true } : null; // a primeira vai sozinha: é ela que diz se a pessoa está dentro
  if (vistas(p) + andando >= p.limite) return null;
  const t = p.telas.find((x) => x.estado === 'fila'); return t ? { chave: t.chave, url: t.url, primeira: false } : null;
}
export const abriu = (p: Passada, x: Proxima): Passada => (x.conferir ? { ...p, duvida: { ...p.duvida!, conferindo: true } } : troca(p, x.chave, { estado: 'vendo' }));

/* ---------- a página de entrada ---------- */
const HOST_ENTRADA = /^(login|auth|accounts?|sso|id|identity|idp|signin)[.-]/;
export const entradaFora = (u?: string) => { if (!u) return false; try { return HOST_ENTRADA.test(new URL(u).hostname) || pareceLogin(u); } catch { return false; } };
/** A visita a `url` terminou na página de entrada do sistema? Abrir a própria página de entrada não conta. */
export function caiuNaEntrada(p: Prova, url: string): boolean {
  if (entradaFora(p.fora)) return true; if (pareceLogin(url) || !p.foi) return false;
  const mudou = rota(chaveTela(p.foi)) !== rota(chaveTela(url));
  // sem mudar de endereço: há sistema que mostra a entrada no lugar da tela. Uma tela de verdade tem menu, com vários links
  return mudou ? !!p.olhar?.senha || pareceLogin(p.foi) : !!p.olhar?.senha && (p.links?.length ?? 0) < 4;
}

/** O que a primeira tela disse: `entrar`, ela pede a entrada, ou leva para um endereço que só pode ser o da entrada. `caiu`: ela não veio. */
export function daPorta(p: Passada, prova: Prova, url: string): '' | 'entrar' | 'caiu' {
  if (!p.deFora && (caiuNaEntrada(prova, url) || prova.status === 401 || (!!prova.fora && !prova.olhar))) return 'entrar';
  return semResposta(prova) ? 'caiu' : '';
}

/** Acabou? Sem nada aberto e sem nada na fila, ou no limite. */
function fecha(p: Passada, agora: number): Passada {
  if (p.fim || vendo(p) || p.duvida) return p; const fila = naFila(p);
  if (!fila) return { ...p, fim: 'completa', acabou: agora };
  return vistas(p) >= p.limite ? { ...p, fim: 'limite', acabou: agora } : p;
}
/** De volta à fila, como se nunca tivesse sido aberta. */
const deNovo = (t: TelaDebug): TelaDebug => ({ chave: t.chave, url: t.url, link: t.link, ...(t.de ? { de: t.de } : {}), estado: 'fila', leva: [] });
/** Para aqui. O que estava aberto volta para a fila, e também o que estava em dúvida: o que essas telas trouxeram é a página de entrar, ou nada. */
export const parar = (p: Passada, agora: number, fim: Fim = 'parada'): Passada => { const { duvida: d, ...r } = p, volta = new Set([...(d?.chaves ?? []), ...(d?.caladas ?? [])]); return p.fim ? p : { ...r, fim, acabou: agora, telas: p.telas.map((t) => (volta.has(t.chave) ? deNovo(t) : t.estado === 'vendo' ? { ...t, estado: 'fila' } : t)) }; };

/** Uma tela chegou: guarda o que ela trouxe, junta com outra igual e põe na fila as que ela aponta. */
export function chegou(p: Passada, x: Proxima, prova: Prova, agora: number): Passada {
  if (p.fim) return p;
  const entrada = !p.deFora && caiuNaEntrada(prova, x.url);
  if (x.conferir) {
    const porta = daPorta(p, prova, x.url); if (porta) return parar(p, agora, porta);
    const { duvida, ...r } = p; return fecha({ ...r, mudas: [], telas: p.telas.map((t) => (duvida?.chaves.includes(t.chave) ? { ...t, pedeEntrada: true } : t)) }, agora);
  }
  const t = p.telas.find((y) => y.chave === x.chave); if (!t) return p;
  const { links, mini: _m, ...guarda } = prova, primeira = p.telas[0].chave === t.chave;
  const porta = primeira ? daPorta(p, prova, x.url) : ''; if (porta) return parar(troca(p, t.chave, { estado: 'vista', prova: guarda, ...(porta === 'entrar' ? { pedeEntrada: true } : {}) }), agora, porta);
  if (entrada) return { ...troca(p, t.chave, { estado: 'vista', prova: guarda }), mudas: [], duvida: { ...p.duvida, chaves: [...(p.duvida?.chaves ?? []), t.chave], conferindo: false } };

  const casa = prova.casa ?? p.casa, mudas = calado(prova) ? [...p.mudas, t.chave] : [];
  // o endereço levou a outro: a tela passa a ser a de chegada. Se essa já está na lista, as duas viram uma
  let q: Passada = { ...p, casa, mudas }; let chave = t.chave; const fim = prova.foi ? chaveTela(prova.foi) : t.chave;
  if (fim !== t.chave && prova.foi && new URL(prova.foi).origin === casa) {
    // quem já apontava para o endereço velho passa a apontar para a tela de chegada
    const nova = (c: string) => (c === t.chave ? fim : c), ja = q.telas.find((y) => y.chave === fim), aponta = (y: TelaDebug): TelaDebug => (y.de === t.chave || y.leva.some((l) => l.para === t.chave) ? { ...y, ...(y.de ? { de: nova(y.de) } : {}), leva: y.leva.map((l) => ({ ...l, para: nova(l.para) })).filter((l, i, o) => l.para !== y.chave && o.findIndex((z) => z.para === l.para) === i) } : y);
    q = { ...q, apelidos: { ...Object.fromEntries(Object.entries(q.apelidos).map(([k, v]) => [k, nova(v)])), [t.chave]: fim }, telas: q.telas.map((y) => (y === t || y === ja ? y : aponta(y))) };
    if (ja && ja.estado !== 'fila') q = { ...q, telas: q.telas.filter((y) => y !== t) };
    else if (ja) q = { ...q, telas: q.telas.filter((y) => y !== (primeira ? ja : t)).map((y) => (y === t ? { ...t, chave: fim, url: prova.foi! } : y)) };
    else q = troca(q, t.chave, { chave: fim, url: prova.foi });
    chave = fim; if (ja && ja.estado !== 'fila') return fecha(q, agora);
  }
  const de = (h: string) => { const c = chaveTela(h); return q.apelidos[c] ?? c; }, sabidas = new Set([...q.telas.map((y) => y.chave), ...Object.keys(q.apelidos)]);
  // num sistema que mora numa pasta, o resto do endereço é de outro: nem entra na fila
  const dela = q.pasta ? (links ?? []).filter((l) => dentroDaPasta(l.href, q.pasta!)) : links ?? [], alheios = new Set(q.alheios);
  if (q.pasta) for (const l of links ?? []) if (alheios.size < 40 && !dela.includes(l)) { let u: URL; try { u = new URL(l.href); } catch { continue; } if (u.origin === casa) alheios.add(u.pathname); }
  const novas = escolherLinks(dela, casa, sabidas).slice(0, Math.max(0, MAX_LISTA - q.telas.length));
  q = { ...q, telas: [...q.telas, ...novas.map((l): TelaDebug => ({ chave: l.chave, url: l.href, link: l.nome, de: chave, estado: 'fila', leva: [] }))] };
  const tem = new Set(q.telas.map((y) => y.chave)), leva = new Map<string, Leva>(), pulados = [...q.pulados];
  for (const l of dela) {
    let u: URL; try { u = new URL(l.href); } catch { continue; } if (u.origin !== casa) continue;
    if (perigoso(l.nome, l.href)) { const href = u.pathname + u.search; if (pulados.length < 40 && !pulados.some((y) => y.href === href)) pulados.push({ nome: l.nome || href, href }); continue; }
    const c = de(l.href); if (c !== chave && tem.has(c) && !leva.has(c) && leva.size < 120) leva.set(c, { para: c, nome: l.nome, regiao: l.regiao });
  }
  q = troca({ ...q, pulados, ...(alheios.size ? { alheios: [...alheios] } : {}) }, chave, { estado: 'vista', prova: guarda, leva: [...leva.values()] });
  // várias seguidas sem resposta: se o servidor caiu, elas não têm culpa. A primeira tela diz
  return mudas.length >= MUDAS ? { ...q, duvida: { ...q.duvida, chaves: q.duvida?.chaves ?? [], caladas: mudas, conferindo: false } } : fecha(q, agora);
}
/** O motor não abriu esta tela (o endereço executa uma ação, por exemplo). */
export const recusou = (p: Passada, x: Proxima, porque: string, agora: number): Passada => (p.fim ? p : x.conferir ? parar(p, agora, 'caiu') : fecha(troca(p, x.chave, { estado: 'vista', recusa: porque }), agora));
/** Continua uma passada que parou: por causa do limite, porque a pessoa parou, ou porque ela precisou entrar de novo. */
export const seguir = (p: Passada, mais = 0): Passada => {
  const { acabou: _a, duvida: _d, ...r } = p, denovo = (p.fim === 'entrar' || p.fim === 'caiu') && vistas(p) <= 1;
  return { ...r, fim: '', mudas: [], limite: Math.max(p.limite, Math.min(vistas(p) + mais, MAX_LISTA)), telas: p.telas.map((t, i) => (i || !denovo ? t : deNovo(t))) };
};
/** Conferida de novo, só esta tela pediu a entrada: fica dito nela. */
export const pedeSoEsta = (p: Passada, chave: string, { links: _l, mini: _m, ...guarda }: Prova): Passada => troca(p, chave, { estado: 'vista', prova: guarda, pedeEntrada: true });
/** Uma tela só, de novo: a prova nova entra no lugar da velha. Se o endereço agora leva a outra tela, o que se viu é da outra. */
export function refez(p: Passada, chave: string, prova: Prova): Passada {
  const { links, mini: _m, ...guarda } = prova, t = p.telas.find((x) => x.chave === chave); if (!t) return p;
  const la = prova.foi && !semResposta(prova) ? chaveTela(prova.foi) : chave; if (rota(p.apelidos[la] ?? la) !== rota(chave)) return troca(p, chave, { estado: 'vista', prova: guarda, pedeEntrada: undefined, recusa: 'Agora este endereço leva a outra tela.' });
  const tem = new Set(p.telas.map((y) => y.chave)), leva = new Map<string, Leva>();
  for (const l of links ?? []) { const k = chaveTela(l.href), c = p.apelidos[k] ?? k; if (c !== chave && tem.has(c) && !leva.has(c)) leva.set(c, { para: c, nome: l.nome, regiao: l.regiao }); }
  const { recusa: _r, pedeEntrada: _p, ...u } = t; return { ...p, telas: p.telas.map((x) => (x === t ? { ...u, estado: 'vista', prova: guarda, leva: leva.size ? [...leva.values()] : t.leva } : x)) };
}
