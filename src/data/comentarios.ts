/**
 * Comentários em qualquer lugar do trama: num elemento do quadro, no espaço inteiro, num card de
 * pipe ou numa tela ao vivo. Regras puras, sem tela e sem rede (testadas em tests/comentarios-dados.mjs):
 * - criar, responder, resolver e reabrir;
 * - @menções (o apelido é o primeiro nome sem acento, ou o id da pessoa);
 * - filtros Todos / Abertos / Meus / Menções e contagem de abertos por alvo;
 * - o comando "/editar <texto>", que vira um pedido pronto para a IA.
 * Inspirado no comment-thread do affectUI (MIT). Ver THIRD_PARTY_NOTICES.md.
 */

/** 'tela' = a tela ao vivo de um card; 'pagina' = uma tela do próprio trama (Novelos, Pessoas, Ajustes…). */
export type AlvoTipo = 'elemento' | 'espaco' | 'pipecard' | 'tela' | 'pagina';
export type Alvo = { tipo: AlvoTipo; id: string; espaco?: string };
/** Pedido para a IA que nasceu de um "/editar". */
export type PedidoIA = { texto: string; rodadoEm?: number };
export type Resposta = { id: string; autor: string; texto: string; mencoes: string[]; criado: number; pedido?: PedidoIA };
export type Comentario = {
  id: string; alvo: Alvo; autor: string; texto: string; mencoes: string[];
  respostas: Resposta[]; resolvido: boolean; resolvidoPor?: string; resolvidoEm?: number;
  criado: number; pedido?: PedidoIA;
};
export type Filtro = 'todos' | 'abertos' | 'meus' | 'mencoes';
export type Eu = { id: string; nome?: string };

export const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: 'todos', rotulo: 'Todos' }, { id: 'abertos', rotulo: 'Abertos' }, { id: 'meus', rotulo: 'Meus' }, { id: 'mencoes', rotulo: 'Menções' },
];
const TIPOS: AlvoTipo[] = ['elemento', 'espaco', 'pipecard', 'tela', 'pagina'];

/** Telas do trama fora do quadro: comentários ficam no escopo "pagina:/rota". */
const NOMES_PAGINA: Record<string, string> = { '/': 'Espaços', '/trilhas': 'Trilhas', '/materiais': 'Materiais', '/novelos': 'Novelos', '/frota': 'Frota', '/debug': 'Debug', '/apk-star': 'APK Star', '/pessoas': 'Pessoas', '/ajuda': 'Ajuda', '/ajustes': 'Ajustes' };
const rotaLimpa = (rota: string) => (rota.replace(/\/+$/, '') || '/');
export const chavePagina = (rota: string) => `pagina:${rotaLimpa(rota)}`;
export const alvoDaPagina = (rota: string): Alvo => ({ tipo: 'pagina', id: rotaLimpa(rota), espaco: chavePagina(rota) });
export const nomeDaPagina = (rota: string) => NOMES_PAGINA[rotaLimpa(rota)] ?? 'esta tela';
const MAX_TEXTO = 4000;

const novoId = (base: string, agora: number) => `${base}-${agora.toString(36)}${Math.random().toString(36).slice(2, 7)}`;
// Tira caracteres de controle (menos quebra de linha e tabulação) e corta o tamanho.
// oxlint-disable-next-line no-control-regex
const limpa = (t: unknown) => String(t ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, MAX_TEXTO);

/** Apelido usado nas menções: primeiro nome, minúsculo e sem acento ("Ana Lúcia" → "ana"). */
export function apelido(nome: string) {
  return (nome.trim().split(/\s+/)[0] ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

/** @menções do texto, sem repetir, em minúsculas e sem acento. Ignora e-mails (ana@x.com). */
export function extrairMencoes(texto: string): string[] {
  const out: string[] = [];
  const re = /(^|[^\p{L}\p{N}_.@])@([\p{L}\p{N}][\p{L}\p{N}._-]*)/gu;
  for (const m of texto.matchAll(re)) {
    const h = m[2].replace(/[._-]+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (h && !out.includes(h)) out.push(h);
  }
  return out;
}

/** "/editar <texto>": devolve o pedido, ou null se o texto não é o comando. */
export function comandoEditar(texto: string): string | null {
  const m = /^\/editar(?:\s+([\s\S]*))?$/i.exec(texto.trim());
  if (!m) return null;
  return (m[1] ?? '').trim();
}

/** Pedaços do texto para mostrar: texto comum, @menção e o comando. */
export type Pedaco = { t: 'texto' | 'mencao' | 'comando'; v: string };
export function pedacos(texto: string): Pedaco[] {
  const out: Pedaco[] = [];
  let resto = texto;
  const cmd = /^\s*\/editar\b/i.exec(resto);
  if (cmd) { out.push({ t: 'comando', v: '/editar' }); resto = resto.slice(cmd[0].length); }
  const re = /(^|[^\p{L}\p{N}_.@])(@[\p{L}\p{N}][\p{L}\p{N}._-]*)/gu;
  let i = 0;
  for (const m of resto.matchAll(re)) {
    const ini = (m.index ?? 0) + m[1].length;
    if (ini > i) out.push({ t: 'texto', v: resto.slice(i, ini) });
    out.push({ t: 'mencao', v: m[2] });
    i = ini + m[2].length;
  }
  if (i < resto.length) out.push({ t: 'texto', v: resto.slice(i) });
  return out;
}

export const chaveAlvo = (a: Alvo) => `${a.tipo}:${a.id}`;
export const mesmoAlvo = (a: Alvo, b: Alvo) => a.tipo === b.tipo && a.id === b.id && (!a.espaco || !b.espaco || a.espaco === b.espaco);

/** Cria um comentário. Texto vazio não vira comentário (null). */
export function criar(p: { alvo: Alvo; autor: string; texto: string; agora: number; id?: string }): Comentario | null {
  const texto = limpa(p.texto);
  if (!texto || !p.alvo?.id || !TIPOS.includes(p.alvo.tipo)) return null;
  const ped = comandoEditar(texto);
  return {
    id: p.id ?? novoId('cm', p.agora), alvo: { ...p.alvo }, autor: p.autor, texto, mencoes: extrairMencoes(texto),
    respostas: [], resolvido: false, criado: p.agora, ...(ped ? { pedido: { texto: ped } } : {}),
  };
}

const troca = (lista: Comentario[], id: string, f: (c: Comentario) => Comentario) => lista.map((c) => (c.id === id ? f(c) : c));

/** Responde a um comentário. Responder um resolvido não reabre (a pessoa reabre se quiser). */
export function responder(lista: Comentario[], id: string, p: { autor: string; texto: string; agora: number; id?: string }): Comentario[] {
  const texto = limpa(p.texto);
  if (!texto || !lista.some((c) => c.id === id)) return lista;
  const ped = comandoEditar(texto);
  const r: Resposta = { id: p.id ?? novoId('rp', p.agora), autor: p.autor, texto, mencoes: extrairMencoes(texto), criado: p.agora, ...(ped ? { pedido: { texto: ped } } : {}) };
  return troca(lista, id, (c) => ({ ...c, respostas: [...c.respostas, r] }));
}

export function resolver(lista: Comentario[], id: string, quem: string, agora: number): Comentario[] {
  return troca(lista, id, (c) => (c.resolvido ? c : { ...c, resolvido: true, resolvidoPor: quem, resolvidoEm: agora }));
}

export function reabrir(lista: Comentario[], id: string): Comentario[] {
  return troca(lista, id, (c) => {
    if (!c.resolvido) return c;
    const { resolvidoPor: _p, resolvidoEm: _e, ...resto } = c; void _p; void _e;
    return { ...resto, resolvido: false };
  });
}

export function apagar(lista: Comentario[], id: string): Comentario[] { return lista.filter((c) => c.id !== id); }

/** Marca o "/editar" (do comentário ou de uma resposta) como enviado à IA. */
export function marcarRodado(lista: Comentario[], id: string, agora: number, respostaId?: string): Comentario[] {
  return troca(lista, id, (c) => {
    if (!respostaId) return c.pedido ? { ...c, pedido: { ...c.pedido, rodadoEm: agora } } : c;
    return { ...c, respostas: c.respostas.map((r) => (r.id === respostaId && r.pedido ? { ...r, pedido: { ...r.pedido, rodadoEm: agora } } : r)) };
  });
}

/** Texto que vai para a IA quando a pessoa clica em Rodar. */
export function promptDoPedido(pedido: string, alvo: Alvo, nomeAlvo?: string): string {
  const onde = alvo.tipo === 'elemento' ? `no elemento ${nomeAlvo ? `"${nomeAlvo}" ` : ''}(id ${alvo.id})`
    : alvo.tipo === 'pipecard' ? `no card de pipe ${nomeAlvo ? `"${nomeAlvo}" ` : ''}(id ${alvo.id})`
      : alvo.tipo === 'tela' ? `na tela ao vivo ${nomeAlvo ? `"${nomeAlvo}" ` : ''}(id ${alvo.id})`
        : alvo.tipo === 'pagina' ? `na tela ${nomeAlvo ?? nomeDaPagina(alvo.id)} do trama (rota ${alvo.id})`
          : 'no espaço inteiro';
  const esp = alvo.tipo === 'pagina' ? undefined : alvo.espaco ?? (alvo.tipo === 'espaco' ? alvo.id : undefined);
  return `Pedido vindo de um comentário ${onde}${esp ? `, espaço ${esp}` : ''}: ${pedido || 'revise e melhore este conteúdo.'}`;
}

/** A pessoa foi citada (no comentário ou em alguma resposta)? */
export function citaMe(c: Comentario, eu: Eu): boolean {
  const meus = [eu.id.toLowerCase(), ...(eu.nome ? [apelido(eu.nome)] : [])].filter(Boolean);
  return [c.mencoes, ...c.respostas.map((r) => r.mencoes)].some((ms) => ms.some((m) => meus.includes(m)));
}
/** Comentário "meu": eu escrevi ou respondi. */
export const participo = (c: Comentario, eu: Eu) => c.autor === eu.id || c.respostas.some((r) => r.autor === eu.id);

export function filtrar(lista: Comentario[], filtro: Filtro, eu: Eu): Comentario[] {
  if (filtro === 'abertos') return lista.filter((c) => !c.resolvido);
  if (filtro === 'meus') return lista.filter((c) => participo(c, eu));
  if (filtro === 'mencoes') return lista.filter((c) => citaMe(c, eu));
  return lista;
}

export const doAlvo = (lista: Comentario[], alvo: Alvo) => lista.filter((c) => mesmoAlvo(c.alvo, alvo));
/** Tudo o que é de um espaço: o espaço em si e o que está dentro dele. */
export const doEspaco = (lista: Comentario[], espaco: string) => lista.filter((c) => c.alvo.espaco === espaco || (c.alvo.tipo === 'espaco' && c.alvo.id === espaco));
export const contarAbertos = (lista: Comentario[]) => lista.reduce((n, c) => n + (c.resolvido ? 0 : 1), 0);

/** Quantos abertos em cada alvo (chave "tipo:id"). */
export function abertosPorAlvo(lista: Comentario[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of lista) if (!c.resolvido) { const k = chaveAlvo(c.alvo); out[k] = (out[k] ?? 0) + 1; }
  return out;
}

export const ultimaAtividade = (c: Comentario) => Math.max(c.criado, ...c.respostas.map((r) => r.criado), c.resolvidoEm ?? 0);
/** Mais recente primeiro; abertos antes dos resolvidos. */
export function ordenar(lista: Comentario[]): Comentario[] {
  return [...lista].sort((a, b) => Number(a.resolvido) - Number(b.resolvido) || ultimaAtividade(b) - ultimaAtividade(a));
}

/** Limpa o que vem do disco (dados antigos, editados à mão). */
export function normComentario(x: unknown): Comentario | null {
  const o = x as Partial<Comentario> | null;
  if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !o.alvo || !TIPOS.includes(o.alvo.tipo) || typeof o.alvo.id !== 'string') return null;
  const texto = limpa(o.texto);
  if (!texto) return null;
  const criado = Number.isFinite(o.criado) ? Number(o.criado) : 0;
  const respostas = (Array.isArray(o.respostas) ? o.respostas : []).flatMap((r): Resposta[] => {
    const t = limpa(r?.texto);
    return t && typeof r.id === 'string' ? [{ id: r.id, autor: String(r.autor ?? ''), texto: t, mencoes: extrairMencoes(t), criado: Number(r.criado) || criado, ...(r.pedido ? { pedido: { texto: limpa(r.pedido.texto), ...(r.pedido.rodadoEm ? { rodadoEm: Number(r.pedido.rodadoEm) } : {}) } } : {}) }] : [];
  });
  return {
    id: o.id, alvo: { tipo: o.alvo.tipo, id: o.alvo.id, ...(typeof o.alvo.espaco === 'string' ? { espaco: o.alvo.espaco } : {}) },
    autor: String(o.autor ?? ''), texto, mencoes: extrairMencoes(texto), respostas, resolvido: !!o.resolvido,
    ...(o.resolvido && o.resolvidoPor ? { resolvidoPor: String(o.resolvidoPor) } : {}), ...(o.resolvido && o.resolvidoEm ? { resolvidoEm: Number(o.resolvidoEm) } : {}),
    criado, ...(o.pedido ? { pedido: { texto: limpa(o.pedido.texto), ...(o.pedido.rodadoEm ? { rodadoEm: Number(o.pedido.rodadoEm) } : {}) } } : {}),
  };
}

/** "agora", "há 5 min", "há 2 h", "há 3 dias". */
export function haQuanto(t: number, agora: number): string {
  const s = Math.max(0, Math.round((agora - t) / 1000));
  if (s < 45) return 'agora';
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return d === 1 ? 'ontem' : `há ${d} dias`;
  const me = Math.round(d / 30);
  return me < 12 ? `há ${me} ${me === 1 ? 'mês' : 'meses'}` : `há ${Math.round(d / 365)} ano${Math.round(d / 365) > 1 ? 's' : ''}`;
}
