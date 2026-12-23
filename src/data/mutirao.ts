/**
 * Mutirão (0.42): um objetivo grande dividido em tarefas, cada uma com um novelo dono.
 * Regras puras, sem tela, sem rede e sem IA. Quem coordena é o app: escolher a próxima tarefa, esperar, tentar de
 * novo, somar o gasto e conferir o básico é conta comum e custa zero. A IA só planeja, faz e (no fim) confere.
 *
 * Toda função recebe o mutirão e devolve outro: nada é alterado no lugar. Se nada muda, devolve o mesmo objeto.
 */
import { emTokens } from './gasto.ts';
import { embrulharDeFora, ferramentasDe, oficio, poder, poderesDe, RISCO, soLeitura, TOKENS, type Novelo } from './novelos.ts';

/** Nome num lugar só (o dono ainda pode trocar). */
export const NOME_MUTIRAO = { um: 'mutirão', uns: 'mutirões', Um: 'Mutirão' } as const;

export const MAX_TAREFAS = 12;
/** Letras do nome de uma tarefa: o mesmo tanto na conferência do plano, no arquivo e no campo da tela. */
export const MAX_TITULO = 80;
/** Quantas vezes uma falha passageira (rede, IA sobrecarregada) é tentada no total. */
export const MAX_TENTATIVAS = 3;
/** Quantas vezes a tarefa volta para consertar o que a conferência achou. */
export const MAX_CONSERTOS = 2;
/** Quantas rodadas de ajuste o Fiscal pode pedir no fim. */
export const MAX_RODADAS = 1;
/** Espera antes de tentar de novo, por tentativa. */
export const ESPERAS_MS = [20_000, 90_000];
/** Orçamento do mutirão inteiro, em tokens. */
export const ORCAMENTO = { min: 50_000, max: 10_000_000, padrao: 1_500_000 };
/** Com menos do que isto uma tarefa não faz nada de útil: não vale começar. */
export const MIN_POR_TAREFA = TOKENS.min;

export type OQue = 'criou' | 'mudou' | 'na_fase' | 'campo' | 'texto';
/** Uma checagem que o app faz sozinho quando a tarefa termina. */
export type Checagem = { o_que: OQue; tipo?: string; minimo?: number; fase?: string; campo?: string; contem?: string };
export type EstadoTarefa = 'esperando' | 'fazendo' | 'pronta' | 'falhou' | 'pulada';
export type Tarefa = {
  id: string; titulo: string; pedido: string; novelo: string; depende: string[];
  /** Como saber que acabou, em palavras (o novelo e o Fiscal leem). */
  pronto?: string;
  conferir: Checagem[];
  estado: EstadoTarefa;
  /** Falhas passageiras seguidas (tentar de novo por conferência não conta aqui). */
  tentativas: number;
  /** Não começar antes desta hora (espera entre tentativas). */
  depoisDe?: number;
  /** O trabalho que está rodando agora. */
  trabalho?: string;
  /** Todos os trabalhos desta tarefa, do primeiro ao último. */
  trabalhos: string[];
  /** O que a conferência ou o Fiscal pediu para arrumar: a próxima vez continua de onde está. */
  consertar?: string[]; consertos?: number;
  /** O orçamento acabou no meio dela: a próxima vez termina o que falta, sem refazer. */
  continuar?: true;
  /** A próxima vez começa limpa: o que a tentativa interrompida deixou é desfeito antes. */
  recomecar?: true;
  /** Ficou pronta, mas com isto por arrumar (a pessoa decide). */
  ressalvas?: string[];
  motivo?: string;
  resumo?: string; ids?: string[]; leuDeFora?: true;
};
/** O motivo de quem a própria pessoa mandou parar. Para o plano conta como não feita; na tela, não é erro de ninguém. */
export const PARADA_POR_VOCE = 'Parada por você.';
export const foiParada = (t: Pick<Tarefa, 'estado' | 'motivo'>) => t.estado === 'falhou' && t.motivo === PARADA_POR_VOCE;
export type MotivoPausa = 'voce' | 'limite' | 'conta' | 'orcamento' | 'fechou';
export type Pausa = { motivo: MotivoPausa; /** Quando a assinatura volta, se ela disse. */ volta?: number; detalhe?: string };
export type FaseMutirao = 'planejando' | 'aprovar' | 'rodando' | 'conferindo' | 'fim';
export type Mutirao = {
  fase: FaseMutirao; objetivo: string; lider: string; participantes: string[]; fiscal?: string;
  orcamento: number; usados: number;
  /** O tanto combinado com a pessoa no começo: é o que cada "continuar" libera, mesmo que ela já tenha dado mais. */
  combinado: number;
  tarefas: Tarefa[]; rodada: number;
  pausa?: Pausa;
  /** A pessoa mandou parar tudo: nada mais começa, e a entrega é o que já ficou pronto. */
  parado?: true;
  /** De onde veio: uma receita salva ou um ritual (fases 4 e 5). */
  receita?: { id: string; versao: number }; ritual?: string;
  /** O que aconteceu para este trabalho começar (o card que chegou, por exemplo). Vai junto de cada tarefa. */
  contexto?: string;
  /** Quem montou o plano leu conteúdo de fora: um pedido do plano pode ter vindo de lá, então toda tarefa começa com a trava ligada. */
  leuDeFora?: true;
};

const txt = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').trim().slice(0, n).trimEnd();
const linha = (v: unknown, n: number) => txt(v, n * 2).replace(/\s+/g, ' ').slice(0, n).trimEnd();
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, a: number, b: number, d: number) => { const x = Math.round(Number(v)); return v != null && v !== '' && Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; };
/** Compara nomes escritos por gente: sem acento, sem maiúscula, sem espaço sobrando. */
export const chaveDe = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
/** Tira campos vazios (o arquivo salvo fica igual ao que está na memória). */
function semVazio<T extends object>(o: T): T { for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k]; return o; }

export function criarMutirao(p: { objetivo: string; lider: string; participantes: string[]; fiscal?: string; orcamento?: number; receita?: Mutirao['receita']; ritual?: string; contexto?: string }): Mutirao {
  const orcamento = num(p.orcamento, ORCAMENTO.min, ORCAMENTO.max, ORCAMENTO.padrao);
  return semVazio({
    fase: 'planejando', objetivo: txt(p.objetivo, 4000), lider: p.lider, participantes: [...new Set(p.participantes)].slice(0, 12), fiscal: p.fiscal || undefined,
    orcamento, combinado: orcamento, usados: 0, tarefas: [], rodada: 0, receita: p.receita, ritual: p.ritual, contexto: txt(p.contexto, 1000) || undefined,
  } as Mutirao);
}

/* ---------- O plano que a IA entrega ---------- */
const O_QUE: OQue[] = ['criou', 'mudou', 'na_fase', 'campo', 'texto'];
/** Checagem que o app sabe fazer; a que falta dado ou não existe sai (não vira erro para a IA). */
export function normChecagem(c0: unknown): Checagem | null {
  const c = (c0 && typeof c0 === 'object' ? c0 : {}) as Record<string, unknown>;
  const o = O_QUE.find((x) => x === c.o_que);
  if (!o) return null;
  const tipo = linha(c.tipo, 30) || undefined, fase = linha(c.fase, 80) || undefined, campo = linha(c.campo, 80) || undefined, contem = linha(c.contem, 120) || undefined;
  const minimo = num(c.minimo, 1, 500, 1);
  if ((o === 'na_fase' && !fase) || (o === 'campo' && !campo) || (o === 'texto' && !contem)) return null;
  return semVazio(o === 'campo' ? { o_que: o, campo } : o === 'texto' ? { o_que: o, contem } : o === 'na_fase' ? { o_que: o, fase, minimo } : { o_que: o, tipo, minimo });
}

/** Quem pode receber tarefa: existe, tem ofício pronto e não é dos que só conferem ou vigiam. */
export const podeReceber = (n: Novelo) => !!oficio(n.oficio)?.pronto && !soLeitura(n.oficio);
const escreve = (n: Novelo) => ferramentasDe(n).some((f) => RISCO[f] === 'escrita');

/**
 * Lê o plano que o líder entregou e diz tudo o que está errado de uma vez, em palavras que a IA consegue corrigir.
 * Um plano com qualquer erro não vale: `tarefas` só serve quando `erros` está vazio.
 */
export function planoDe(plano: unknown, ctx: { novelos: Novelo[]; participantes: string[] }): { tarefas: Tarefa[]; erros: string[] } {
  const brutas = lista((plano as { tarefas?: unknown } | null)?.tarefas).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  const erros: string[] = [];
  if (!brutas.length) return { tarefas: [], erros: ['O plano veio sem tarefas.'] };
  if (brutas.length > MAX_TAREFAS) return { tarefas: [], erros: [`São ${brutas.length} tarefas: junte até ficar com até ${MAX_TAREFAS}.`] };
  // Os ids da IA viram t1, t2… (nome inventado por ela não vira chave de nada).
  const novo = new Map<string, string>();
  brutas.forEach((b, i) => {
    const id = linha(b.id, 60) || `t${i + 1}`;
    if (novo.has(id)) erros.push(`O id "${id}" está repetido.`); else novo.set(id, `t${i + 1}`);
  });
  const tarefas = brutas.map((b, i): Tarefa => {
    const nome = linha(b.titulo, MAX_TITULO), quem = `Tarefa ${i + 1}${nome ? ` ("${nome}")` : ''}`;
    const pedido = txt(b.pedido, 4000);
    if (!nome) erros.push(`${quem}: falta o título.`);
    if (!pedido) erros.push(`${quem}: falta o pedido.`);
    const dono = linha(b.novelo_id, 60), n = ctx.novelos.find((x) => x.id === dono);
    const conferir = lista(b.conferir).map(normChecagem).filter((x): x is Checagem => !!x).slice(0, 6);
    if (!ctx.participantes.includes(dono) || !n) erros.push(`${quem}: o novelo "${dono}" não participa. Use um destes: ${ctx.participantes.join(', ')}.`);
    else if (!podeReceber(n)) erros.push(`${quem}: ${n.nome} só confere ou vigia, não recebe tarefa.`);
    else if (conferir.some((c) => c.o_que === 'criou' || c.o_que === 'mudou') && !escreve(n)) erros.push(`${quem}: ${n.nome} só lê, então não pode criar nem mudar nada. Dê a outro.`);
    const depende: string[] = [];
    for (const d of lista(b.depende)) {
      const alvo = novo.get(linha(d, 60));
      if (!alvo) erros.push(`${quem}: depende de "${linha(d, 60)}", que não existe.`);
      else if (!depende.includes(alvo)) depende.push(alvo);
    }
    return semVazio({ id: `t${i + 1}`, titulo: nome, pedido, novelo: dono, depende, pronto: txt(b.pronto, 400) || undefined, conferir, estado: 'esperando', tentativas: 0, trabalhos: [] } as Tarefa);
  });
  const volta = acharVolta(tarefas);
  if (volta) erros.push(`As tarefas dão uma volta sem fim: ${volta.map((id) => `"${tarefas.find((t) => t.id === id)!.titulo || id}"`).join(' espera ')}.`);
  return { tarefas, erros: [...new Set(erros)] };
}

/* ---------- O que a pessoa escreve no plano antes de aprovar ---------- */
/** O plano no formato que `planoDe` recebe. */
export const planoBruto = (ts: Tarefa[]) => ({ tarefas: ts.map((t) => ({ id: t.id, titulo: t.titulo, pedido: t.pedido, novelo_id: t.novelo, depende: t.depende, pronto: t.pronto, conferir: t.conferir })) });
/** O que está escrito na ficha de uma tarefa e ainda não entrou no plano. */
export type Rascunho = { tarefa: string; titulo: string; pedido: string; novelo: string; pronto: string };
export const rascunhoDe = (t: Tarefa): Rascunho => ({ tarefa: t.id, titulo: t.titulo, pedido: t.pedido, novelo: t.novelo, pronto: t.pronto ?? '' });
/** As tarefas com o rascunho no lugar. Nada quando ele não muda o plano: guardar por guardar tiraria a receita dele. */
export function comRascunho(ts: Tarefa[], r?: Rascunho): Tarefa[] | null {
  const t = r && ts.find((x) => x.id === r.tarefa);
  if (!t) return null;
  const titulo = linha(r.titulo, MAX_TITULO), pedido = txt(r.pedido, 4000), pronto = txt(r.pronto, 400);
  if (titulo === t.titulo && pedido === t.pedido && r.novelo === t.novelo && pronto === (t.pronto ?? '')) return null;
  return ts.map((x) => (x === t ? { ...t, titulo, pedido, novelo: r.novelo, pronto: pronto || undefined } : x));
}

/** Uma volta no "depende de", se houver (o caminho dela). */
function acharVolta(ts: Tarefa[]): string[] | null {
  const porId = new Map(ts.map((t) => [t.id, t]));
  const visto = new Map<string, 'agora' | 'ok'>();
  const ir = (id: string, caminho: string[]): string[] | null => {
    if (visto.get(id) === 'ok') return null;
    if (visto.get(id) === 'agora') return [...caminho.slice(caminho.indexOf(id)), id];
    visto.set(id, 'agora');
    for (const d of porId.get(id)?.depende ?? []) { const v = ir(d, [...caminho, id]); if (v) return v; }
    visto.set(id, 'ok');
    return null;
  };
  for (const t of ts) { const v = ir(t.id, []); if (v) return v; }
  return null;
}

/* ---------- A ordem ---------- */
/** Todas as tarefas que, direta ou indiretamente, esperam por esta. */
export function dependentes(ts: Tarefa[], id: string): Set<string> {
  const out = new Set<string>();
  const ir = (x: string) => { for (const t of ts) if (t.depende.includes(x) && !out.has(t.id)) { out.add(t.id); ir(t.id); } };
  ir(id);
  return out;
}
/** Quantas tarefas ainda vêm em fila depois desta (o caminho mais comprido). */
function altura(ts: Tarefa[], id: string, memo: Map<string, number>): number {
  const m = memo.get(id);
  if (m !== undefined) return m;
  memo.set(id, 0); // plano salvo com volta não trava o app
  const h = 1 + Math.max(0, ...ts.filter((t) => t.depende.includes(id)).map((t) => altura(ts, t.id, memo)));
  memo.set(id, h);
  return h;
}

export const faltaPara = (m: Mutirao) => Math.max(0, m.orcamento - m.usados);
export const usadosDe = (m: Mutirao) => m.usados;

/**
 * As tarefas que podem começar agora. Sai na frente quem tem o caminho mais comprido depois (é ele que decide quando
 * tudo acaba) e, no empate, a ordem do plano. Um novelo faz uma tarefa por vez.
 */
export function prontas(m: Mutirao, c: { ocupados: string[]; vagas: number; agora: number }): Tarefa[] {
  if (m.pausa || m.fase !== 'rodando' || c.vagas <= 0 || faltaPara(m) < MIN_POR_TAREFA) return [];
  const feita = new Set(m.tarefas.filter((t) => t.estado === 'pronta').map((t) => t.id));
  const memo = new Map<string, number>();
  const podem = m.tarefas
    .map((t, i) => ({ t, i, h: altura(m.tarefas, t.id, memo) }))
    .filter(({ t }) => t.estado === 'esperando' && (t.depoisDe ?? 0) <= c.agora && t.depende.every((d) => feita.has(d)))
    .sort((a, b) => b.h - a.h || a.i - b.i);
  const ocupados = new Set([...c.ocupados, ...m.tarefas.filter((t) => t.estado === 'fazendo').map((t) => t.novelo)]);
  const out: Tarefa[] = [];
  for (const { t } of podem) {
    if (out.length >= c.vagas) break;
    if (ocupados.has(t.novelo)) continue;
    ocupados.add(t.novelo);
    out.push(t);
  }
  // Volta na ordem do plano: é a ordem em que a pessoa leu.
  return out.sort((a, b) => m.tarefas.indexOf(a) - m.tarefas.indexOf(b));
}
/** A próxima hora em que uma espera acaba (para o app acordar), se houver. */
export function proximaHora(m: Mutirao): number | null {
  const h = m.tarefas.filter((t) => t.estado === 'esperando' && t.depoisDe).map((t) => t.depoisDe!);
  return h.length ? Math.min(...h) : null;
}

const FINAL: EstadoTarefa[] = ['pronta', 'falhou', 'pulada'];
export type Situacao = 'anda' | 'pausado' | 'acabou';
export function situacao(m: Mutirao): Situacao {
  if (m.tarefas.length && m.tarefas.every((t) => FINAL.includes(t.estado))) return 'acabou';
  return m.pausa ? 'pausado' : 'anda';
}

/* ---------- O que acontece com uma tarefa ---------- */
const trocar = (m: Mutirao, id: string, f: (t: Tarefa) => Tarefa): Mutirao => ({ ...m, tarefas: m.tarefas.map((t) => (t.id === id ? semVazio(f(t)) : t)) });

export function comecou(m: Mutirao, id: string, trabalho: string, _agora: number): Mutirao {
  void _agora;
  // Recomeçar limpo: o que a tentativa anterior deixou já saiu do quadro, então não se fala mais dele.
  return trocar(m, id, (t) => ({ ...t, ...(t.recomecar ? { ids: undefined, resumo: undefined } : {}), estado: 'fazendo', trabalho, trabalhos: [...t.trabalhos, trabalho], depoisDe: undefined, recomecar: undefined, motivo: undefined }));
}

export type TipoErro = 'passageiro' | 'limite' | 'conta' | 'definitivo';
/** O que fazer com um erro da IA: tentar de novo, esperar a assinatura, pedir a pessoa ou desistir. Na dúvida, desiste. */
export function classificarErro(erro: string): TipoErro {
  const e = chaveDe(erro);
  // As frases do próprio trama (chat.cjs, agents.cjs) vêm primeiro: elas dizem mais que o código do erro.
  if (/tente de novo em instantes|terminou sem resposta/.test(e)) return 'passageiro';
  if (/chave.{0,30}(recusada|invalida)|sem chave|ainda nao entrou na sua conta|escolha (um|o) modelo/.test(e)) return 'conta';
  if (/\b40[13]\b|invalid.{0,12}(api.?key|x-api-key)|authentication|unauthorized|credit balance|insufficient.{0,10}(credit|quota|fund)|billing|sessao.{0,12}(venceu|expirou)|nenhuma ia conectada|(instalado|conectado) ou logado|entre na (sua )?(conta|assinatura)|entrar de novo|not logged in|please run \/login/.test(e)) return 'conta';
  if (/usage limit|limit reached|hit your.{0,20}limit|quota|limite (de uso|da assinatura|do plano)|limite.{0,20}(atingido|acabou)/.test(e)) return 'limite';
  if (/fetch failed|failed to fetch|econn|etimedout|enotfound|eai_again|epipe|socket|network|sem (internet|conexao)|overloaded|sobrecarregad|\b(408|409|429|5\d\d)\b|too many requests|rate.?limit|timed? ?out|tempo esgotado|demorou demais|internal server error|bad gateway|service unavailable/.test(e)) return 'passageiro';
  return 'definitivo';
}

export type FimDeTarefa = {
  /** `limite` = acabou o limite do novelo antes do fim. `orcamento` = o que acabou foi a sobra do mutirão: a tarefa não tem culpa. */
  fim: 'concluido' | 'falhou' | 'parado' | 'limite' | 'orcamento';
  tokens: number;
  /** O que a conferência sem IA achou de errado. */
  problemas: string[];
  resumo?: string; ids?: string[]; leuDeFora?: boolean; erro?: string; volta?: number;
};

/** A tarefa terminou de rodar: decide se está pronta, se conserta, se tenta de novo ou se falhou. */
export function terminou(m: Mutirao, id: string, f: FimDeTarefa, agora: number): Mutirao {
  const t = m.tarefas.find((x) => x.id === id);
  // Só vale para quem está rodando: um aviso repetido não soma o gasto outra vez.
  if (!t || t.estado !== 'fazendo') return m;
  let out: Mutirao = { ...m, usados: m.usados + Math.max(0, Math.round(f.tokens) || 0) };
  const contou = { resumo: txt(f.resumo, 2000) || t.resumo, ids: f.ids?.length ? [...new Set([...(t.ids ?? []), ...f.ids])].slice(0, 60) : t.ids, leuDeFora: f.leuDeFora || t.leuDeFora ? (true as const) : undefined };
  const muda = (x: Partial<Tarefa>) => { out = trocar(out, id, (y) => ({ ...y, trabalho: undefined, ...contou, ...x })); };
  /** A próxima vez aproveita o que já está no quadro (conserto ou continuação) ou começa limpa. */
  const recomecar = t.consertar || t.continuar ? undefined : (true as const);
  const falha = (motivo: string) => {
    // Um conserto que não deu certo não apaga a tarefa, que já estava feita: entrega dizendo o que falta. Quem decide é a pessoa.
    if (t.consertar?.length) { muda({ estado: 'pronta', tentativas: 0, consertar: undefined, consertos: undefined, ressalvas: t.consertar, motivo: linha(`O conserto não terminou: ${motivo}`, 300) }); return; }
    muda({ estado: 'falhou', motivo: linha(motivo, 300), consertar: undefined, continuar: undefined }); out = pular(out, id);
  };

  if (f.fim === 'concluido') {
    const problemas = f.problemas.map((p) => linha(p, 240)).filter(Boolean).slice(0, 8);
    if (!problemas.length) muda({ estado: 'pronta', tentativas: 0, consertar: undefined, consertos: undefined, continuar: undefined, ressalvas: undefined, motivo: undefined });
    else if ((t.consertos ?? 0) < MAX_CONSERTOS) muda({ estado: 'esperando', tentativas: 0, consertar: problemas, continuar: undefined, consertos: (t.consertos ?? 0) + 1 });
    // Não consertou: entrega mesmo assim, dizendo o que falta. Quem decide é a pessoa.
    else muda({ estado: 'pronta', tentativas: 0, consertar: undefined, consertos: undefined, continuar: undefined, ressalvas: problemas });
  } else if (f.fim === 'parado') falha(PARADA_POR_VOCE);
  else if (f.fim === 'orcamento') {
    // O que já está no quadro custou caro: com mais orçamento, continua dali em vez de refazer.
    muda({ estado: 'esperando', tentativas: 0, ...(t.consertar ? {} : contou.ids?.length ? { continuar: true as const } : { recomecar: true as const }) });
    if (!out.pausa || out.pausa.motivo === 'voce') out = { ...out, pausa: { motivo: 'orcamento' } };
  } else if (f.fim === 'limite') falha(f.erro || 'O limite do novelo acabou antes do fim.');
  else {
    const tipo = classificarErro(f.erro ?? '');
    if (tipo === 'definitivo') falha(f.erro || 'Falhou sem dizer o motivo.');
    else if (tipo === 'passageiro') {
      const k = t.tentativas + 1;
      if (k >= MAX_TENTATIVAS) { muda({ tentativas: k }); falha(`Tentei ${k} vezes: ${f.erro}`); }
      else muda({ estado: 'esperando', tentativas: k, depoisDe: agora + ESPERAS_MS[Math.min(k - 1, ESPERAS_MS.length - 1)], recomecar, motivo: linha(f.erro, 300) });
    } else {
      // Assinatura no limite ou IA desconectada: não é culpa da tarefa. Tudo para e espera, sem gastar tentativa.
      muda({ estado: 'esperando', recomecar });
      if (!out.pausa) out = { ...out, pausa: semVazio({ motivo: tipo, volta: f.volta, detalhe: linha(f.erro, 300) || undefined }) };
    }
  }
  return semOrcamento(out);
}

/** Orçamento gasto e ainda há o que fazer: pausa para a pessoa decidir (nunca passa do combinado em silêncio). */
export function semOrcamento(m: Mutirao): Mutirao {
  if (m.pausa || m.fase !== 'rodando' || situacao(m) === 'acabou') return m;
  return faltaPara(m) < MIN_POR_TAREFA ? { ...m, pausa: { motivo: 'orcamento' } } : m;
}

/** Quem dependia da que falhou não tem como começar. */
function pular(m: Mutirao, id: string): Mutirao {
  const deps = dependentes(m.tarefas, id), nome = m.tarefas.find((t) => t.id === id)?.titulo ?? id;
  return { ...m, tarefas: m.tarefas.map((t) => (deps.has(t.id) && t.estado === 'esperando' ? semVazio({ ...t, estado: 'pulada' as const, motivo: `Dependia de "${nome}", que não deu certo.`, consertar: undefined, depoisDe: undefined }) : t)) };
}

/** Nenhuma tarefa chegou a rodar: o plano ainda não foi aprovado (ou foi jogado fora antes). */
export const nuncaRodou = (m: Pick<Mutirao, 'tarefas'>) => m.tarefas.length > 0 && m.tarefas.every((t) => !t.trabalhos.length);

/**
 * A pessoa mandou tentar de novo: a que falhou recomeça limpa, e as que foram puladas por causa dela voltam. A que
 * ficou pronta com algo por arrumar volta só para o conserto. Um plano que nunca rodou volta inteiro para ela ver:
 * jogar fora e voltar atrás não é o mesmo que aprovar.
 */
export function repetir(m: Mutirao, id: string): Mutirao {
  const t = m.tarefas.find((x) => x.id === id);
  if (t?.estado === 'pronta' && t.ressalvas?.length) return { ...m, fase: 'rodando', tarefas: m.tarefas.map((x) => (x.id === id ? semVazio({ ...x, estado: 'esperando' as const, consertar: x.ressalvas, consertos: undefined, ressalvas: undefined, motivo: undefined }) : x)) };
  if (!t || (t.estado !== 'falhou' && t.estado !== 'pulada')) return m;
  const limpa = (x: Tarefa) => semVazio({ ...x, estado: 'esperando' as const, tentativas: 0, motivo: undefined, depoisDe: undefined, consertos: undefined, continuar: undefined, ...(x.estado === 'falhou' ? { recomecar: true as const } : {}) });
  if (nuncaRodou(m)) return { ...m, fase: 'aprovar', tarefas: m.tarefas.map(limpa) };
  const de = new Map(m.tarefas.map((x) => [x.id, x])), naoFoi = (x?: Tarefa) => x?.estado === 'falhou' || x?.estado === 'pulada';
  // Voltam: ela, o que ela precisa e não ficou pronto, e o que foi pulado por causa delas.
  const precisa = new Set<string>(), subir = (x: string) => { if (precisa.has(x) || !naoFoi(de.get(x))) return; precisa.add(x); de.get(x)!.depende.forEach(subir); };
  subir(id);
  const volta = new Set(precisa);
  for (const x of precisa) for (const d of dependentes(m.tarefas, x)) if (de.get(d)?.estado === 'pulada') volta.add(d);
  // Quem ainda depende de outra que não foi (e não volta agora) continua fora: senão esperaria para sempre.
  for (let mudou = true; mudou;) { mudou = false; for (const x of volta) if (de.get(x)!.depende.some((d) => naoFoi(de.get(d)) && !volta.has(d))) { volta.delete(x); mudou = true; } }
  return { ...m, fase: 'rodando', tarefas: m.tarefas.map((x) => (volta.has(x.id) ? limpa(x) : x)) };
}

/** Parar tudo: o que está na fila sai dela; o que está rodando termina parado (quem manda parar é o motor). */
export function pararTudo(m: Mutirao): Mutirao {
  const { pausa: _p, ...resto } = m;
  void _p;
  return { ...resto, parado: true, tarefas: m.tarefas.map((t) => (t.estado === 'esperando' ? semVazio({ ...t, estado: 'pulada' as const, motivo: 'Você parou antes de começar.', consertar: undefined, depoisDe: undefined, recomecar: undefined }) : t)) };
}

/** A pausa da pessoa vale mais que a espera da assinatura (que voltaria sozinha). As outras já esperam por ela. */
export function pausar(m: Mutirao, p: Pausa): Mutirao { return m.pausa && !(p.motivo === 'voce' && m.pausa.motivo === 'limite') ? m : { ...m, pausa: semVazio({ ...p }) }; }
/** Quanto "continuar" libera depois que o orçamento acaba: o combinado, até o máximo do trama. Zero = não cabe mais nem uma tarefa. */
export function maisUmTanto(m: Pick<Mutirao, 'usados' | 'combinado'>): number {
  const cabe = Math.min(ORCAMENTO.max - m.usados, m.combinado);
  return cabe < MIN_POR_TAREFA ? 0 : cabe;
}
/** Continua. Com mais orçamento, se a pessoa deu. */
export function continuar(m: Mutirao, orcamento?: number): Mutirao {
  const o = orcamento == null ? m.orcamento : num(orcamento, ORCAMENTO.min, ORCAMENTO.max, m.orcamento);
  if (!m.pausa && o === m.orcamento) return m;
  const { pausa: _p, ...resto } = m;
  void _p;
  return semOrcamento({ ...resto, orcamento: o, tarefas: m.tarefas.map((t) => (t.depoisDe ? semVazio({ ...t, depoisDe: undefined }) : t)) });
}

/** O app fechou no meio: o que rodava volta para a fila e recomeça limpo. O que foi gasto continua contado. */
export function interromper(m: Mutirao, gastos: Record<string, number>): Mutirao {
  const vivas = m.tarefas.filter((t) => t.estado === 'fazendo');
  if (m.parado) return { ...m, usados: m.usados + vivas.reduce((s, t) => s + (gastos[t.trabalho ?? ''] ?? 0), 0), tarefas: m.tarefas.map((t) => (t.estado === 'fazendo' ? semVazio({ ...t, estado: 'falhou' as const, trabalho: undefined, motivo: PARADA_POR_VOCE }) : t)) };
  if (!vivas.length && (m.pausa || m.fase === 'fim' || m.fase === 'aprovar')) return m;
  return {
    ...m, usados: m.usados + vivas.reduce((s, t) => s + (gastos[t.trabalho ?? ''] ?? 0), 0),
    tarefas: m.tarefas.map((t) => (t.estado === 'fazendo' ? semVazio({ ...t, estado: 'esperando' as const, trabalho: undefined, recomecar: t.consertar || t.continuar ? undefined : (true as const) }) : t)),
    pausa: m.pausa ?? { motivo: 'fechou' },
  };
}

/** O Fiscal pediu ajuste: só as tarefas citadas voltam, para consertar o que já está lá. */
export function corrigir(m: Mutirao, ajustes: { tarefa: string; motivo: string }[]): Mutirao {
  const por = new Map<string, string[]>();
  for (const a of ajustes) if (m.tarefas.some((t) => t.id === a.tarefa && t.estado === 'pronta') && linha(a.motivo, 300)) por.set(a.tarefa, [...(por.get(a.tarefa) ?? []), linha(a.motivo, 300)]);
  if (!por.size) return m;
  return { ...m, fase: 'rodando', rodada: m.rodada + 1, tarefas: m.tarefas.map((t) => (por.has(t.id) ? semVazio({ ...t, estado: 'esperando' as const, consertar: por.get(t.id), consertos: undefined, ressalvas: undefined, motivo: undefined }) : t)) };
}

/* ---------- O que cada tarefa recebe ---------- */
/**
 * O contrato de um novelo numa tarefa: o dele mesmo, só no espaço do mutirão, sem criar espaço e sem passar adiante
 * (quem distribui é o plano que a pessoa aprovou). O teto de tokens é o que sobra do mutirão, já tirando o que as
 * tarefas que rodam ao mesmo tempo reservaram.
 */
export function contratoDaTarefa(n: Novelo, m: Mutirao, reservado: number): Novelo {
  const { equipe: _e, revisor: _r, ...resto } = n;
  void _e; void _r;
  return { ...resto, espacos: [], maxTokens: Math.max(0, Math.min(n.maxTokens, faltaPara(m) - reservado)) };
}

/** O que as tarefas anteriores deixaram, como dado. Só as que esta espera (o resto não interessa a ela). */
export function resultadosPara(m: Mutirao, t: Tarefa): { texto: string; leuDeFora: boolean } {
  const antes = t.depende.map((d) => m.tarefas.find((x) => x.id === d)).filter((x): x is Tarefa => !!x && x.estado === 'pronta');
  if (!antes.length) return { texto: '', leuDeFora: false };
  const bloco = antes.map((x) => [`Tarefa "${x.titulo}":`, (x.resumo ?? 'sem relatório').slice(0, 1500), x.ids?.length ? `Elementos no quadro: ${x.ids.slice(0, 30).join(', ')}` : '', x.ressalvas?.length ? `Ficou por arrumar: ${x.ressalvas.join('; ')}` : ''].filter(Boolean).join('\n'));
  return { texto: `O que as tarefas anteriores deixaram:\n${embrulharDeFora(bloco.join('\n\n'))}`, leuDeFora: antes.some((x) => !!x.leuDeFora) };
}

/** O texto que o novelo recebe junto do pedido da tarefa. */
export function contextoDaTarefa(m: Mutirao, t: Tarefa, onde: string, jaFeito = ''): string {
  const fila = m.tarefas.filter((x) => x.id !== t.id).map((x) => `- ${x.titulo}`).join('\n');
  return [
    onde,
    `Você faz uma tarefa de um ${NOME_MUTIRAO.um}. O objetivo do grupo: ${m.objetivo.slice(0, 1200)}`,
    m.contexto ?? '',
    fila ? `Outros cuidam destas, não faça por eles:\n${fila}` : '',
    resultadosPara(m, t).texto,
    jaFeito,
    t.pronto ? `Está pronto quando: ${t.pronto}` : '',
    t.continuar && !t.consertar ? `Você já começou esta tarefa e o orçamento acabou no meio. Veja o que já está no quadro e termine só o que falta, sem refazer.${t.ids?.length ? `\nO que já foi feito está nestes elementos: ${t.ids.slice(0, 40).join(', ')}` : ''}` : '',
    t.consertar?.length ? `Esta tarefa já foi feita, mas a conferência achou o que arrumar. Leia o que está no quadro e conserte só isto, sem refazer o resto:\n${t.consertar.map((x) => `- ${x}`).join('\n')}${t.ids?.length ? `\nO que já foi feito está nestes elementos: ${t.ids.slice(0, 40).join(', ')}` : ''}` : '',
    'Termine com um relatório de até 5 linhas: o que fez, o que achou e o que faltou. O que for longo, deixe no quadro.',
  ].filter(Boolean).join('\n\n');
}

/* ---------- Conferência sem IA ---------- */
/** O elemento como a IA lê (tipo, título, texto, fase, campos): a conferência olha o mesmo que ela. */
export type ElementoLido = { id: string; tipo: string; titulo?: string; texto?: string; fase?: string; fase_pipe?: string; campos?: Record<string, unknown>; [k: string]: unknown };
export type Entregue = { elementos: ElementoLido[]; ligacoes: { id?: string; de: string; para: string }[]; criados: string[]; mudados: string[]; apagados: string[]; setas: string[] };

const plural = (k: number, um: string, varios: string) => `${k} ${k === 1 ? um : varios}`;
const nomeDo = (e: ElementoLido) => linha(e.titulo || e.texto || e.id, 60);

/** Diz o que está errado na entrega, em frases que o novelo entende. Lista vazia = passou. */
export function conferirTarefa(t: Pick<Tarefa, 'conferir'>, q: Entregue): string[] {
  const out: string[] = [];
  const por = new Map(q.elementos.map((e) => [e.id, e]));
  const criados = q.criados.map((id) => por.get(id)).filter((e): e is ElementoLido => !!e);
  const mudados = q.mudados.map((id) => por.get(id)).filter((e): e is ElementoLido => !!e);
  const doTipo = (l: ElementoLido[], tipo?: string) => (tipo ? l.filter((e) => chaveDe(e.tipo) === chaveDe(tipo)) : l);

  // Sempre: o que ninguém quer receber.
  const vazias = criados.filter((e) => e.tipo === 'nota' && !String(e.texto ?? '').trim());
  if (vazias.length) out.push(`${plural(vazias.length, 'nota sem texto', 'notas sem texto')} (${vazias.map((e) => e.id).slice(0, 5).join(', ')}).`);
  const semNome = criados.filter((e) => e.tipo === 'card_pipe' && !String(e.titulo ?? '').trim());
  if (semNome.length) out.push(`${plural(semNome.length, 'card sem nome', 'cards sem nome')} (${semNome.map((e) => e.id).slice(0, 5).join(', ')}).`);
  const minhas = new Set(q.setas);
  const soltas = q.ligacoes.filter((l) => l.id && minhas.has(l.id) && (!por.has(l.de) || !por.has(l.para)));
  if (soltas.length) out.push(`${plural(soltas.length, 'ligação solta', 'ligações soltas')}, sem elemento em uma das pontas.`);
  const igualA = (a: ElementoLido, b: ElementoLido) => a.id !== b.id && a.tipo === 'card_pipe' && b.tipo === 'card_pipe' && a.fase_pipe === b.fase_pipe && !!chaveDe(a.titulo) && chaveDe(a.titulo) === chaveDe(b.titulo) && JSON.stringify(a.campos ?? {}) === JSON.stringify(b.campos ?? {});
  const novos = new Set(q.criados);
  const repetidos = criados.filter((e) => q.elementos.some((x) => igualA(e, x) && (!novos.has(x.id) || x.id < e.id)));
  if (repetidos.length) out.push(`${plural(repetidos.length, 'card repetido', 'cards repetidos')} na mesma fase: ${repetidos.map(nomeDo).slice(0, 5).join(', ')}.`);

  // O que o plano combinou.
  for (const c of t.conferir) {
    const min = c.minimo ?? 1;
    if (c.o_que === 'criou' || c.o_que === 'mudou') {
      const k = doTipo(c.o_que === 'criou' ? criados : mudados, c.tipo).length;
      if (k < min) out.push(`Era para ${c.o_que === 'criou' ? 'criar' : 'mudar'} pelo menos ${min}${c.tipo ? ` do tipo ${c.tipo}` : ''}: ${c.o_que === 'criou' ? 'criou' : 'mudou'} ${k}.`);
    } else if (c.o_que === 'na_fase') {
      const fases = q.elementos.filter((e) => (e.tipo === 'fase_pipe' || e.tipo === 'fase') && chaveDe(e.titulo) === chaveDe(c.fase));
      if (!fases.length) { out.push(`A fase "${c.fase}" não existe no quadro.`); continue; }
      const ids = new Set(fases.map((f) => f.id));
      const k = q.elementos.filter((e) => ids.has(String(e.fase_pipe ?? '')) || ids.has(String(e.fase ?? ''))).length;
      if (k < min) out.push(`A fase "${c.fase}" devia ter pelo menos ${min}: tem ${k}.`);
    } else if (c.o_que === 'campo') {
      const falta = [...criados, ...mudados].filter((e) => e.tipo === 'card_pipe').filter((e) => {
        const v = Object.entries(e.campos ?? {}).find(([k]) => chaveDe(k) === chaveDe(c.campo))?.[1] ?? Object.entries(e).find(([k]) => k !== 'campos' && chaveDe(k) === chaveDe(c.campo))?.[1];
        return v == null || String(v).trim() === '' || (Array.isArray(v) && !v.length);
      });
      if (falta.length) out.push(`Sem "${c.campo}": ${falta.map(nomeDo).slice(0, 8).join(', ')}.`);
    } else if (c.o_que === 'texto') {
      const alvo = chaveDe(c.contem);
      if (![...criados, ...mudados].some((e) => chaveDe(JSON.stringify(e)).includes(alvo))) out.push(`Não achei "${c.contem}" no que foi feito.`);
    }
  }
  return out;
}

/* ---------- Pedidos para a IA: planejar e conferir ---------- */
/** O contrato de quem planeja: só lê o trama e entrega o plano. Não escreve, não abre página, não vê código. */
export function contratoDoPlano(lider: Novelo, m: Mutirao): Novelo {
  const { equipe: _e, revisor: _r, ...resto } = lider;
  void _e; void _r;
  return { ...resto, espacos: [], poderes: ['listar_espacos', 'ler_quadro', 'ler_material'], perm: { escrever: false, apagar: 'nunca', web: false, codigo: 'nunca' }, entrega: 'entregar_plano', maxTokens: Math.min(lider.maxTokens, faltaPara(m)) };
}
export function contratoDoFiscal(fiscal: Novelo, m: Mutirao): Novelo {
  return { ...fiscal, espacos: [], entrega: 'dar_parecer', maxTokens: Math.min(fiscal.maxTokens, faltaPara(m)) };
}
/** Instruções de quem planeja. As pessoas da equipe vêm aqui com o que cada uma pode: é o que evita tarefa impossível. */
export function sistemaDoPlano(lider: Novelo, participantes: Novelo[], espaco: { id: string; nome: string }, hoje: string): string {
  return [
    `# Você é ${lider.nome} e vai planejar um ${NOME_MUTIRAO.um} no trama.`,
    'Você não executa nada: lê o que precisar e entrega o plano com entregar_plano. A pessoa vê e aprova antes de começar.',
    lider.funcao ? `Sua função: ${lider.funcao}` : '',
    lider.jeito ? `Jeito da casa: ${lider.jeito}` : '',
    '## Quem participa',
    ...participantes.map((n) => `- ${n.nome} (novelo_id ${n.id}): ${n.funcao || oficio(n.oficio)!.faz} Pode: ${poderesDe(n).map((p) => poder(p)!.nome.toLowerCase()).join(', ')}.`),
    '## Como montar o plano',
    `- De 1 a ${MAX_TAREFAS} tarefas. Prefira poucas: cada tarefa custa. Pedido simples vira uma tarefa só.`,
    '- Cada tarefa é de um novelo só e cabe no que ele pode fazer.',
    '- Em depende, ponha só o que a tarefa realmente precisa esperar. O que não depende de nada roda ao mesmo tempo.',
    '- Duas tarefas ao mesmo tempo não podem mexer nos mesmos elementos: separe por fase ou por assunto.',
    '- O pedido é tudo o que o novelo vai receber, junto do objetivo e do relatório das tarefas de que ela depende. Escreva completo: o que fazer, onde (nome e id da fase) e o que não fazer.',
    '- Em conferir, ponha só o que dá para contar ou ver no quadro. O app confere sozinho.',
    '- Nunca invente dados. Se faltar informação, a tarefa deve deixar isso claro no quadro.',
    `- O trabalho acontece no espaço "${espaco.nome}" (espaco_id ${espaco.id}). Leia o quadro antes de planejar.`,
    '- Se entregar_plano devolver erro, corrija e entregue de novo. Quando for aceito, termine com uma frase.',
    `- Hoje é ${hoje}.`,
  ].filter(Boolean).join('\n');
}
/** O que o Fiscal recebe no fim: o objetivo, o que cada tarefa prometeu e o que mudou. O que vem do quadro é dado. */
export function pedidoDoFiscalMutirao(m: Mutirao, itens: Record<string, string[]>): string {
  const bloco = m.tarefas.filter((t) => t.estado === 'pronta').map((t) => [
    `Tarefa ${t.id}: ${t.titulo}`, `Pedido: ${t.pedido.slice(0, 600)}`, t.pronto ? `Pronto quando: ${t.pronto}` : '',
    `Mudou no quadro:\n${(itens[t.id] ?? []).slice(0, 25).map((x) => `- ${x}`).join('\n') || '- nada'}`, t.resumo ? `Relatório: ${t.resumo.slice(0, 700)}` : '',
    t.ressalvas?.length ? `O app já achou: ${t.ressalvas.join(' ')}` : '',
  ].filter(Boolean).join('\n'));
  return [
    `Confira a entrega de um ${NOME_MUTIRAO.um}.`,
    `Objetivo da pessoa:\n${m.objetivo.slice(0, 2000)}`,
    embrulharDeFora(bloco.join('\n\n')),
    'Leia o quadro para conferir se o objetivo foi cumprido, se as partes combinam entre si e se não há dado inventado. Depois chame dar_parecer uma vez: aprovado, um texto de até 5 linhas e, se algo precisa mudar, os ajustes com o id da tarefa (t1, t2…) e o que arrumar. Só peça ajuste do que impede a entrega.',
  ].join('\n\n');
}
export type Parecer = { ok: boolean; texto: string; ajustes: { tarefa: string; motivo: string }[] };
/** O parecer que o Fiscal deu pela ferramenta. Aprovado com ajuste na lista conta como ajuste (falha fechada). */
export function normParecer(a0: unknown, m: Mutirao): Parecer {
  const a = (a0 && typeof a0 === 'object' ? a0 : {}) as Record<string, unknown>;
  const ajustes = lista(a.ajustes).map((x) => ({ tarefa: linha((x as Record<string, unknown> | null)?.tarefa_id, 40), motivo: linha((x as Record<string, unknown> | null)?.o_que, 300) })).filter((x) => x.motivo && m.tarefas.some((t) => t.id === x.tarefa)).slice(0, 12);
  const ok = a.aprovado === true && !lista(a.ajustes).length;
  return { ok, texto: txt(a.texto, 1200) || (ok ? 'Sem observações.' : 'O Fiscal pediu ajustes.'), ajustes };
}

/* ---------- O que a pessoa vê e responde ---------- */
/** A pergunta aberta do mutirão: aprovar o plano, continuar depois de uma pausa ou encerrar. As mesmas telas de hoje mostram. */
export function perguntaDo(m: Mutirao, novelos: Pick<Novelo, 'id' | 'nome'>[]): { texto: string; ferramenta: string; detalhe?: string } | undefined {
  if (m.fase === 'aprovar') {
    const nome = (id: string) => novelos.find((n) => n.id === id)?.nome ?? '?', num1 = (id: string) => m.tarefas.findIndex((t) => t.id === id) + 1;
    return {
      texto: `O plano ficou com ${plural(m.tarefas.length, 'tarefa', 'tarefas')}. ${m.leuDeFora ? 'Quem montou leu conteúdo de fora: confira os pedidos. ' : ''}Posso começar?`, ferramenta: 'aprovar_plano',
      // O pedido vai inteiro: é ele que o novelo cumpre, e só aprova de verdade quem pode ler.
      detalhe: m.tarefas.map((t, i) => `${i + 1}. ${t.titulo} (${nome(t.novelo)})${t.depende.length ? `, depois de ${t.depende.map(num1).join(' e ')}` : ''}\n${t.pedido}`).join('\n\n'),
    };
  }
  if (!m.pausa || m.fase === 'fim') return undefined;
  const falta = m.tarefas.filter((t) => t.estado === 'esperando').map((t) => t.titulo), mais = m.pausa.motivo === 'orcamento' ? maisUmTanto(m) : null;
  // No máximo do trama não há o que liberar: oferecer "continuar" seria um botão que não faz nada.
  const texto = mais === 0 ? `Este ${NOME_MUTIRAO.um} chegou no máximo de gasto, ${emTokens(ORCAMENTO.max)}. Encerro com o que já ficou pronto?` : `${textoDaPausa(m.pausa)} ${mais ? `Continuo com mais ${emTokens(mais)}?` : 'Continuo?'}`;
  return { texto, ferramenta: mais === 0 ? 'encerrar' : 'continuar', detalhe: [m.pausa.detalhe, falta.length ? `Falta: ${falta.join(', ')}` : ''].filter(Boolean).join('\n') || undefined };
}

/* ---------- Relatório e previsão ---------- */
const DIZ: Record<EstadoTarefa, string> = { esperando: 'ainda na fila', fazendo: 'em andamento', pronta: 'pronta', falhou: 'não deu certo', pulada: 'pulada' };
/** O relatório da entrega, escrito pelo app (sem IA): o que ficou pronto, o que não, e por quê. */
export function relatorioDoMutirao(m: Mutirao, novelos: Pick<Novelo, 'id' | 'nome'>[]): string {
  const k = m.tarefas.filter((t) => t.estado === 'pronta').length;
  const nome = (id: string) => novelos.find((n) => n.id === id)?.nome ?? 'novelo dispensado';
  const linhas = m.tarefas.map((t) => `- ${t.titulo} (${nome(t.novelo)}): ${DIZ[t.estado]}.${t.estado === 'pronta' ? (t.ressalvas?.length ? ` Falta arrumar: ${t.ressalvas.join(' ')}${t.motivo ? ` ${t.motivo}` : ''}` : '') : t.motivo ? ` ${t.motivo}` : ''}`);
  return [`${k} de ${m.tarefas.length} ${m.tarefas.length === 1 ? 'tarefa pronta' : 'tarefas prontas'}.`, ...linhas].join('\n');
}

const PAUSA: Record<MotivoPausa, string> = {
  voce: 'Pausado por você.', limite: 'A sua assinatura de IA chegou no limite.', conta: 'A IA está desconectada.',
  orcamento: 'O orçamento combinado acabou.', fechou: 'O trama fechou no meio do trabalho.',
};
export function textoDaPausa(p: Pausa): string {
  const hora = p.volta ? ` Volta ${new Date(p.volta).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}.` : '';
  return PAUSA[p.motivo] + hora;
}

/** Quanto o plano deve gastar, pela mediana do que cada novelo já gastou. Sem histórico, diz que não sabe (null). */
export function preverGasto(m: Pick<Mutirao, 'tarefas'>, historico: { novelo: string; tokens: number }[]): { tokens: number | null; semBase: string[] } {
  let soma = 0; const semBase = new Set<string>();
  for (const t of m.tarefas) {
    const h = historico.filter((x) => x.novelo === t.novelo && x.tokens > 0).map((x) => x.tokens).sort((a, b) => a - b);
    if (h.length < 3) { semBase.add(t.novelo); continue; }
    soma += h.length % 2 ? h[(h.length - 1) / 2] : (h[h.length / 2 - 1] + h[h.length / 2]) / 2;
  }
  return { tokens: semBase.size ? null : Math.round(soma), semBase: [...semBase] };
}

/* ---------- Arquivo ---------- */
const ESTADOS: EstadoTarefa[] = ['esperando', 'fazendo', 'pronta', 'falhou', 'pulada'];
const FASES: FaseMutirao[] = ['planejando', 'aprovar', 'rodando', 'conferindo', 'fim'];
const PAUSAS = Object.keys(PAUSA) as MotivoPausa[];
const textos = (v: unknown, n: number, max: number) => { const l = lista(v).map((x) => txt(x, n)).filter(Boolean).slice(0, max); return l.length ? l : undefined; };
const hora = (v: unknown) => (Number.isFinite(v) && (v as number) > 0 ? (v as number) : undefined);

export function normTarefa(t0: unknown): Tarefa | null {
  const t = (t0 && typeof t0 === 'object' ? t0 : {}) as Record<string, unknown>;
  const id = linha(t.id, 40);
  if (!id) return null;
  return semVazio({
    id, titulo: linha(t.titulo, MAX_TITULO) || id, pedido: txt(t.pedido, 4000), novelo: linha(t.novelo, 60), depende: lista(t.depende).map((x) => linha(x, 40)).filter(Boolean),
    pronto: txt(t.pronto, 400) || undefined, conferir: lista(t.conferir).map(normChecagem).filter((x): x is Checagem => !!x).slice(0, 6),
    estado: ESTADOS.find((e) => e === t.estado) ?? 'esperando', tentativas: num(t.tentativas, 0, 99, 0), depoisDe: hora(t.depoisDe), trabalho: linha(t.trabalho, 60) || undefined,
    trabalhos: lista(t.trabalhos).map((x) => linha(x, 60)).filter(Boolean).slice(-20), consertar: textos(t.consertar, 300, 8), consertos: num(t.consertos, 0, 99, 0) || undefined,
    continuar: t.continuar === true || undefined, recomecar: t.recomecar === true || undefined, ressalvas: textos(t.ressalvas, 300, 8), motivo: linha(t.motivo, 300) || undefined,
    resumo: txt(t.resumo, 2000) || undefined, ids: textos(t.ids, 60, 60), leuDeFora: t.leuDeFora === true || undefined,
  } as Tarefa);
}
/** Mutirão lido do arquivo: tudo conferido; o que não dá para entender não derruba o app. */
export function normMutirao(m0: unknown): Mutirao | null {
  const m = (m0 && typeof m0 === 'object' ? m0 : null) as Record<string, unknown> | null;
  if (!m || !Array.isArray(m.tarefas)) return null;
  const tarefas = m.tarefas.map(normTarefa).filter((x): x is Tarefa => !!x).slice(0, MAX_TAREFAS);
  const vivos = new Set(tarefas.map((t) => t.id));
  for (const t of tarefas) t.depende = t.depende.filter((d) => vivos.has(d) && d !== t.id);
  const p = (m.pausa && typeof m.pausa === 'object' ? m.pausa : null) as Record<string, unknown> | null;
  const orcamento = num(m.orcamento, ORCAMENTO.min, ORCAMENTO.max, ORCAMENTO.padrao);
  const motivo = PAUSAS.find((x) => x === p?.motivo), rec = (m.receita && typeof m.receita === 'object' ? m.receita : null) as Record<string, unknown> | null;
  return semVazio({
    fase: FASES.find((f) => f === m.fase) ?? 'fim', objetivo: txt(m.objetivo, 4000), lider: linha(m.lider, 60), participantes: lista(m.participantes).map((x) => linha(x, 60)).filter(Boolean).slice(0, 12), fiscal: linha(m.fiscal, 60) || undefined,
    orcamento, combinado: num(m.combinado, ORCAMENTO.min, ORCAMENTO.max, orcamento), usados: num(m.usados, 0, Number.MAX_SAFE_INTEGER, 0), tarefas, rodada: num(m.rodada, 0, 9, 0),
    parado: m.parado === true || undefined, pausa: motivo ? semVazio({ motivo, volta: hora(p!.volta), detalhe: linha(p!.detalhe, 300) || undefined }) : undefined, receita: rec && linha(rec.id, 60) ? { id: linha(rec.id, 60), versao: num(rec.versao, 0, 1e9, 0) } : undefined, contexto: txt(m.contexto, 1000) || undefined, leuDeFora: m.leuDeFora === true || undefined, ritual: linha(m.ritual, 60) || undefined,
  } as Mutirao);
}
