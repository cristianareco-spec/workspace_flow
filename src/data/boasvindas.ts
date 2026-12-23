/**
 * Boas-vindas (primeira abertura): regras puras do fluxo de 4 passos e da lista "Primeiros passos".
 * Estado guardado em localStorage `trama-boasvindas` (só neste computador). Testado em tests/boasvindas-dados.mjs.
 * - concluir / pular um passo, pular tudo (vira lista para retomar depois), retomar, esconder a lista.
 * - sincronizar: o que a pessoa já fez fora do fluxo (tem espaço, tem pessoas, tem novelo) conta como feito.
 * - deveAbrir: depois do login, só para quem ainda não tem nenhum espaço e não terminou o fluxo.
 * - caminho (0.41): antes dos passos, uma pergunta só: organizar o trabalho ou criar software com agentes.
 */

export const CHAVE_BOASVINDAS = 'trama-boasvindas';
export type PassoBV = 'espaco' | 'ferramentas' | 'pessoas' | 'novelo';
export const PASSOS_BV: { id: PassoBV; titulo: string; /** Nome curto, para quando os passos viram uma linha só. */ curto: string; resumo: string; icone: 'grid' | 'plug' | 'users' | 'spark' }[] = [
  { id: 'espaco', titulo: 'Seu espaço', curto: 'Espaço', resumo: 'Dê um nome ao espaço onde o trabalho acontece.', icone: 'grid' },
  { id: 'ferramentas', titulo: 'Conectar ferramentas', curto: 'Ferramentas', resumo: 'Ligue o que você já usa.', icone: 'plug' },
  { id: 'pessoas', titulo: 'Sua equipe', curto: 'Equipe', resumo: 'Quem trabalha com você no trama.', icone: 'users' },
  { id: 'novelo', titulo: 'Primeiro Novelo', curto: 'Novelo', resumo: 'Escolha um ofício e ganhe um ajudante de IA.', icone: 'spark' },
];
const IDS = PASSOS_BV.map((p) => p.id);

export type EstadoBV = {
  v: 1;
  concluidos: PassoBV[];
  pulados: PassoBV[];
  /** Passo aberto no fluxo. */
  atual: PassoBV;
  /** Saiu do fluxo (concluiu ou pulou tudo): não abre sozinho de novo. */
  terminado: boolean;
  /** Escondeu a lista "Primeiros passos" (dá para trazer de volta em Ajuda). */
  listaEscondida: boolean;
  /** Quando começou (ms). */
  inicio: number;
  /** O que a pessoa disse que quer fazer primeiro. Sem resposta, a pergunta vem antes dos passos. */
  caminho?: CaminhoBV;
};
export type CaminhoBV = 'trabalho' | 'software';

export function novoEstado(agora = Date.now()): EstadoBV {
  return { v: 1, concluidos: [], pulados: [], atual: 'espaco', terminado: false, listaEscondida: false, inicio: agora };
}

const soPassos = (x: unknown): PassoBV[] => (Array.isArray(x) ? [...new Set(x.filter((p): p is PassoBV => IDS.includes(p as PassoBV)))] : []);
/** Lê o que está guardado; null quando nunca começou (ou o texto está estragado). */
export function lerEstado(txt: string | null | undefined): EstadoBV | null {
  if (!txt) return null;
  let o: Record<string, unknown>;
  try { o = JSON.parse(txt); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  const concluidos = soPassos(o.concluidos);
  const pulados = soPassos(o.pulados).filter((p) => !concluidos.includes(p));
  const atual = IDS.includes(o.atual as PassoBV) ? (o.atual as PassoBV) : 'espaco';
  return { v: 1, concluidos, pulados, atual, terminado: !!o.terminado, listaEscondida: !!o.listaEscondida, inicio: Number(o.inicio) || 0, ...(o.caminho === 'trabalho' || o.caminho === 'software' ? { caminho: o.caminho } : {}) };
}
export const gravarEstado = (e: EstadoBV) => JSON.stringify(e);

/** Próximo passo ainda não concluído, a partir de `depois` (e dando a volta). Pulados contam como pendentes. */
export function proximoPendente(e: EstadoBV, depois?: PassoBV): PassoBV | null {
  const ini = depois ? IDS.indexOf(depois) + 1 : 0;
  for (let k = 0; k < IDS.length; k++) { const id = IDS[(ini + k) % IDS.length]; if (!e.concluidos.includes(id)) return id; }
  return null;
}

export const progresso = (e: EstadoBV) => ({ feitos: e.concluidos.length, total: IDS.length, pct: Math.round((e.concluidos.length / IDS.length) * 100) });
export const tudoFeito = (e: EstadoBV) => e.concluidos.length === IDS.length;

/** Marca o passo como feito e vai para o próximo pendente. Com tudo feito, termina. */
export function concluir(e: EstadoBV, id: PassoBV): EstadoBV {
  const concluidos = e.concluidos.includes(id) ? e.concluidos : IDS.filter((p) => p === id || e.concluidos.includes(p));
  const n = { ...e, concluidos, pulados: e.pulados.filter((p) => p !== id) };
  const prox = proximoPendente(n, id);
  return { ...n, atual: prox ?? id, terminado: prox ? e.terminado : true };
}

/** Pula o passo (fica pendente na lista) e vai para o próximo. No último, sai do fluxo. */
export function pular(e: EstadoBV, id: PassoBV): EstadoBV {
  const pulados = e.concluidos.includes(id) || e.pulados.includes(id) ? e.pulados : [...e.pulados, id];
  const n = { ...e, pulados };
  const i = IDS.indexOf(id);
  const resto = IDS.slice(i + 1).find((p) => !n.concluidos.includes(p));
  return resto ? { ...n, atual: resto } : { ...n, terminado: true };
}

/** Pula o resto: sai do fluxo; o que falta fica na lista "Primeiros passos" para retomar. */
export function pularTudo(e: EstadoBV): EstadoBV {
  return { ...e, pulados: IDS.filter((p) => !e.concluidos.includes(p)), terminado: true };
}

/** Volta ao fluxo no primeiro passo que falta (ou no passo escolhido) e mostra a lista de novo. */
export function retomar(e: EstadoBV | null, passo?: PassoBV, agora = Date.now()): EstadoBV {
  const b = e ?? novoEstado(agora);
  const alvo = passo ?? proximoPendente(b) ?? 'espaco';
  return { ...b, atual: alvo, terminado: false, listaEscondida: false, ...(passo && !b.caminho ? { caminho: 'trabalho' as const } : {}) };
}

/** A pergunta espera a resposta. Quem já fez algum passo ou pediu um deles vai direto. */
export const perguntaCaminho = (e: EstadoBV): boolean => !e.caminho && !e.concluidos.some((p) => p !== 'ferramentas'); // uma conta que já estava ligada no computador não responde pela pessoa
/** Organizar segue para os passos. Criar software abre a preparação dos agentes, e os passos ficam na lista. */
export const escolherCaminho = (e: EstadoBV, caminho: CaminhoBV): EstadoBV => (caminho === 'software' ? { ...e, caminho, terminado: true } : { ...e, caminho });

export const esconderLista = (e: EstadoBV): EstadoBV => ({ ...e, listaEscondida: true });

/** O que já existe no app conta como feito (espaço próprio, outra pessoa, um novelo, alguma IA ligada). */
export function sincronizar(e: EstadoBV, f: { espacos: number; pessoas: number; novelos: number; ferramentas?: boolean }): EstadoBV {
  let n = e;
  const marcar = (id: PassoBV) => { if (!n.concluidos.includes(id)) n = { ...n, concluidos: IDS.filter((p) => p === id || n.concluidos.includes(p)), pulados: n.pulados.filter((p) => p !== id) }; };
  if (f.espacos > 0) marcar('espaco');
  if (f.pessoas > 1) marcar('pessoas');
  if (f.novelos > 0) marcar('novelo');
  if (f.ferramentas) marcar('ferramentas');
  if (n !== e && n.concluidos.includes(n.atual)) n = { ...n, atual: proximoPendente(n, n.atual) ?? n.atual };
  return n;
}

/**
 * Abre sozinho? Só com a pessoa já dentro do app, sem nenhum espaço e com o fluxo não terminado.
 * Quem já usa o Trama (tem espaços) não é interrompido depois de atualizar: reabre em Ajuda → Primeiros passos.
 */
export function deveAbrir(e: EstadoBV | null, f: { logado: boolean; espacos: number }): boolean {
  if (!f.logado || f.espacos > 0) return false;
  return !e?.terminado;
}

/** Mostra a lista "Primeiros passos" (fora do fluxo, com passos faltando e sem ter sido escondida). */
export function mostraLista(e: EstadoBV | null, fluxoAberto: boolean): boolean {
  return !!e && !fluxoAberto && !e.listaEscondida && !tudoFeito(e);
}
