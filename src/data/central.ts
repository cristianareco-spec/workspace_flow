/**
 * Central de notificações: junta os avisos que já passaram pela tela (mensagens, deploys, n8n,
 * lembretes, CRM) e os trabalhos de Novelos que esperam a pessoa (pergunta ou revisão).
 * Regras puras de tipo, prioridade e ordem (testadas em tests/central-dados.mjs).
 * Comportamento inspirado no agent-issue-stack do affectUI; código próprio.
 */

export type Prioridade = 'alta' | 'media' | 'baixa';
export type TipoItem = 'mensagem' | 'deploy' | 'automacao' | 'lembrete' | 'crm' | 'pergunta' | 'revisao';
export type AcaoItem = { rotulo: string; rota?: string; url?: string; aviso?: string };
export type ItemCentral = {
  id: string; tipo: TipoItem; origem: string; titulo: string; texto: string;
  prioridade: Prioridade; em: number; acao: AcaoItem; tom?: 'ok' | 'erro' | 'andamento';
};

/** O que a central precisa de um aviso (o tipo Aviso de components/Avisos.tsx serve). */
export type AvisoLike = { id: string; svc: string; title: string; body: string; at: number; url?: string; ref?: string; rota?: string; tone?: 'ok' | 'erro' | 'andamento' };
/** O que a central precisa de um trabalho de Novelos (o tipo Trabalho serve). */
export type TrabalhoLike = { id: string; pai?: string; novelo: string; espaco: string; pedido: string; status: string; inicio: number; fim?: number; pergunta?: { texto: string } };

export const ROTULO_TIPO: Record<TipoItem, string> = {
  mensagem: 'Mensagem', deploy: 'Deploy', automacao: 'Automação', lembrete: 'Lembrete', crm: 'CRM', pergunta: 'Pergunta', revisao: 'Revisão',
};
export const ROTULO_PRIORIDADE: Record<Prioridade, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
const PESO: Record<Prioridade, number> = { alta: 3, media: 2, baixa: 1 };
const ORIGEM: Record<string, string> = { github: 'GitHub', n8n: 'n8n', trama: 'Lembrete', crm: 'CRM', frota: 'Frota' };

export function tipoDoAviso(a: AvisoLike): TipoItem {
  if (a.svc === 'github') return 'deploy';
  if (a.svc === 'n8n') return 'automacao';
  if (a.svc === 'trama') return 'lembrete';
  if (a.svc === 'crm') return 'crm';
  if (a.svc === 'frota') return 'revisao';
  return 'mensagem';
}

/** Falha é alta; mensagem, lembrete e CRM são médias; deploy que deu certo ou em andamento é baixa. */
export function prioridadeDoAviso(a: AvisoLike): Prioridade {
  if (a.tone === 'erro') return 'alta';
  if (a.svc === 'frota') return 'media'; // o agente parou e espera a pessoa, mesmo quando deu certo
  if (a.tone === 'ok' || a.tone === 'andamento') return 'baixa';
  const t = tipoDoAviso(a);
  return t === 'deploy' || t === 'automacao' ? 'baixa' : 'media';
}

export function avisoParaItem(a: AvisoLike, nomeServico?: string): ItemCentral {
  const tipo = tipoDoAviso(a);
  const rotulo = a.rota ? 'Ver' : tipo === 'mensagem' ? 'Responder' : tipo === 'deploy' || tipo === 'automacao' ? 'Ver execução' : 'Abrir';
  return {
    id: `av:${a.id}`, tipo, origem: nomeServico || ORIGEM[a.svc] || a.svc, titulo: a.title, texto: a.body || 'Nova mensagem',
    prioridade: prioridadeDoAviso(a), em: a.at, tom: a.tone,
    acao: { rotulo, aviso: a.id, ...(a.rota ? { rota: a.rota } : a.url ? { url: a.url } : {}) },
  };
}

/** Só o que espera a pessoa: pergunta (esperando) é alta, revisão é média. O resto não entra. */
export function trabalhoParaItem(t: TrabalhoLike, nomeNovelo?: string): ItemCentral | null {
  if (t.status !== 'esperando' && t.status !== 'revisao') return null;
  // Quem se aprova é a entrega inteira: a parte de cada ajudante só aparece quando ele pergunta algo (0.42).
  if (t.pai && t.status === 'revisao') return null;
  const quem = nomeNovelo || 'Novelo';
  const pede = t.pedido.length > 90 ? `${t.pedido.slice(0, 89)}…` : t.pedido;
  return t.status === 'esperando'
    ? { id: `tb:${t.id}`, tipo: 'pergunta', origem: quem, titulo: `${quem} precisa de você`, texto: t.pergunta?.texto || pede, prioridade: 'alta', em: t.fim ?? t.inicio, acao: { rotulo: 'Responder', rota: '/novelos' } }
    : { id: `tb:${t.id}`, tipo: 'revisao', origem: quem, titulo: `${quem} terminou: revise`, texto: pede, prioridade: 'media', em: t.fim ?? t.inicio, acao: { rotulo: 'Revisar', rota: '/novelos' } };
}

/** Prioridade primeiro; dentro dela, o mais recente. */
export function ordenar(itens: ItemCentral[]): ItemCentral[] {
  return [...itens].sort((a, b) => PESO[b.prioridade] - PESO[a.prioridade] || b.em - a.em);
}

/** Lista final da central, sem repetidos. */
export function montarCentral(p: { avisos: AvisoLike[]; trabalhos: TrabalhoLike[]; nomeNovelo?: (id: string) => string | undefined; nomeServico?: (svc: string) => string | undefined }): ItemCentral[] {
  const vistos = new Set<string>();
  const out: ItemCentral[] = [];
  const poe = (i: ItemCentral | null) => { if (i && !vistos.has(i.id)) { vistos.add(i.id); out.push(i); } };
  for (const t of p.trabalhos) poe(trabalhoParaItem(t, p.nomeNovelo?.(t.novelo)));
  for (const a of p.avisos) poe(avisoParaItem(a, p.nomeServico?.(a.svc)));
  return ordenar(out);
}

/** Quantos chegaram depois da última vez que a central foi aberta. */
export const naoVistos = (itens: ItemCentral[], vistoEm: number) => itens.filter((i) => i.em > vistoEm).length;

/** Guarda o histórico de avisos: o novo na frente, mesma conversa substitui, no máximo `max`. */
export function guardarHistorico<A extends AvisoLike>(hist: A[], novo: A, max = 50): A[] {
  return [novo, ...hist.filter((x) => x.id !== novo.id && !(x.svc === novo.svc && x.title === novo.title && x.body === novo.body))].slice(0, max);
}

/** Navegação da pilha (dá a volta nas pontas). */
export const proximo = (i: number, n: number) => (n <= 0 ? 0 : (i + 1) % n);
export const anterior = (i: number, n: number) => (n <= 0 ? 0 : (i - 1 + n) % n);

export function haQuanto(t: number, agora: number): string {
  const s = Math.max(0, Math.round((agora - t) / 1000));
  if (s < 45) return 'agora';
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}
