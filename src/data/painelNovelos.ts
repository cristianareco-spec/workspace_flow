/**
 * Painel dos Novelos (0.37): leituras puras dos trabalhos para as vistas inspiradas no affectUI
 * (linha do tempo, árvore, cascata de tempo, divisão do tempo, estados, fila, voltas, repasses,
 * esperas, quadro de agentes, organograma, tabela e árvore de decisão, cadeia de decisão).
 * Nada aqui muda dados: entra a lista de trabalhos e de novelos, sai o que cada vista desenha.
 */
import { CONFERINDO, daCasa, decidir, decidirAbrir, decidirGravar, espacoDe, lerParecer, ferramentasDe, normNovelo, resumir, RISCO, TODO_TRAMA, type EstadoTrabalho, type Novelo, type Passo, type Risco, type StatusTrabalho, type Trabalho } from './novelos.ts';

// ---------- comuns ----------

export const STATUS_TXT: Record<StatusTrabalho, string> = { rodando: 'Trabalhando', esperando: 'Esperando você', revisao: 'Para revisar', aprovado: 'Aprovado', desfeito: 'Desfeito', concluido: 'Concluído', falhou: 'Não deu certo', parado: 'Parado' };
export const ABERTO = (s: StatusTrabalho) => s === 'rodando' || s === 'esperando';
/** Fim de um trabalho para contar tempo: o fim gravado, o último passo ou agora. */
export const fimDe = (t: Trabalho, agora: number) => t.fim ?? (ABERTO(t.status) ? agora : Math.max(t.inicio, ...t.passos.map((p) => p.at)));
export const filhosDe = (todos: Trabalho[], id: string) => todos.filter((x) => x.pai === id);
/** O trabalho e toda a equipe dele, em qualquer nível (com trava contra ciclos). */
export function familia(todos: Trabalho[], id: string): Trabalho[] {
  const vistos = new Set<string>();
  const ir = (x: string): Trabalho[] => {
    if (vistos.has(x)) return [];
    vistos.add(x);
    const t = todos.find((y) => y.id === x);
    return t ? [t, ...filhosDe(todos, x).flatMap((f) => ir(f.id))] : [];
  };
  return ir(id);
}
/** Sobe pelos pais até o trabalho que a pessoa pediu. */
export function raizDe(todos: Trabalho[], id: string): Trabalho | undefined {
  let t = todos.find((x) => x.id === id);
  for (let i = 0; t?.pai && i < 10; i++) { const p = todos.find((x) => x.id === t!.pai); if (!p) break; t = p; }
  return t;
}
/** Uma pergunta que espera a pessoa: quem perguntou, a entrega a que pertence e quando nasceu. */
export type PerguntaAberta = { t: Trabalho; raiz: Trabalho; em: number };
/** A hora da pergunta. Trabalho guardado sem ela: a do último passo em que ele perguntou. */
const horaDaPergunta = (t: Trabalho) => t.pergunta?.em ?? t.passos.filter((p) => p.tipo === 'perguntou').at(-1)?.at ?? t.inicio;
/**
 * Tudo o que espera a resposta da pessoa agora, de quem trabalha e do próprio mutirão, na ordem em que chegou.
 * O aviso, a pilha de pedidos e o card leem daqui: é uma pergunta por vez, nunca uma por cima da outra.
 */
export function perguntasAbertas(todos: Trabalho[]): PerguntaAberta[] {
  return todos.filter((t) => t.status === 'esperando' && t.pergunta).map((t) => ({ t, raiz: raizDe(todos, t.id) ?? t, em: horaDaPergunta(t) })).sort((a, b) => a.em - b.em);
}

/** Como uma entrega terminou, para o aviso: `bem`, `confira` (há o que ver antes de aprovar) ou `mal`. */
export type Fecho = { tom: 'bem' | 'confira' | 'mal'; titulo: string; nota?: string };
/** A primeira linha, inteira quando cabe num aviso; comprida, termina numa palavra. */
const primeiraLinha = (s: string | undefined, n = 180) => {
  const l = (s ?? '').trim().split('\n')[0].trim();
  return l.length <= n ? l || undefined : `${l.slice(0, n).replace(/\s+\S*$/, '')}…`;
};
/** A última linha: na resposta de quem bateu no limite, é onde o app diz por que encerrou. */
const ultimaLinha = (s: string | undefined) => primeiraLinha((s ?? '').trim().split('\n').at(-1));
export function comoTerminou(t: Trabalho, novelos: Pick<Novelo, 'id' | 'nome'>[]): Fecho {
  const m = t.mutirao, nome = novelos.find((n) => n.id === t.novelo)?.nome ?? 'O novelo', p = t.parecer;
  const k = m?.tarefas.filter((x) => x.estado === 'pronta').length ?? 0, n = m?.tarefas.length ?? 0, soltas = m?.tarefas.filter((x) => x.estado === 'pronta' && x.ressalvas?.length).length ?? 0;
  const parte = !!m && k < n;
  const f: Fecho = m
    ? m.parado ? { tom: 'confira', titulo: `Você parou a turma com ${k} de ${n} ${n === 1 ? 'tarefa pronta' : 'tarefas prontas'}.` }
      : !k ? { tom: 'mal', titulo: 'A turma não terminou nenhuma tarefa.' }
        : parte ? { tom: 'confira', titulo: `A turma terminou ${k} de ${n} tarefas.` }
          : soltas ? { tom: 'confira', titulo: 'A turma terminou.', nota: `Ficou algo por arrumar em ${soltas} ${soltas === 1 ? 'tarefa' : 'tarefas'}.` }
            : { tom: 'bem', titulo: 'A turma terminou.' }
    : t.acabou === 'falhou' ? { tom: 'mal', titulo: `${nome} não conseguiu terminar.`, nota: primeiraLinha(t.resposta) }
      : t.acabou === 'limite' ? { tom: 'confira', titulo: `${nome} parou antes do fim.`, nota: ultimaLinha(t.resposta) }
        : t.acabou === 'fechou' ? { tom: 'confira', titulo: `O trama fechou antes de ${nome === 'O novelo' ? 'o novelo' : nome} terminar.` }
          : t.acabou === 'parado' ? { tom: 'confira', titulo: `Você parou ${nome === 'O novelo' ? 'o novelo' : nome} no meio.` }
            : { tom: 'bem', titulo: `${nome} terminou.` };
  if (!p) return f;
  // O parecer nunca melhora o que já não estava bem: aprovar o que ficou pronto não é aprovar o que falta.
  if (p.texto === CONFERINDO) return { tom: f.tom === 'mal' ? 'mal' : 'confira', titulo: f.titulo, nota: `${p.por} está conferindo.` };
  if (!p.ok) return { tom: f.tom === 'mal' ? 'mal' : 'confira', titulo: f.titulo, nota: `${p.por} achou o que ver: ${primeiraLinha(p.texto, 140) ?? 'abra para ler.'}` };
  return { ...f, nota: f.nota ?? `${p.por} conferiu ${f.tom === 'bem' ? 'e aprovou' : 'o que ficou pronto'}.` };
}
/** Numa linha, o que há para saber antes de aprovar. Nada quando está tudo bem. "Terminou." não diz o problema: aí vale a nota. */
export const resumoDoFecho = (f: Fecho) => (f.tom === 'bem' ? undefined : / terminou\.$/.test(f.titulo) ? f.nota : f.titulo);

export function duracao(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '–';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s < 10 ? s.toFixed(1).replace('.', ',') : Math.round(s)} s`;
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  if (m < 60) return r ? `${m} min ${r} s` : `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}
export const milTokens = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10} mil`.replace('.', ',') : String(n));

// ---------- 1. Linha do tempo (agent-activity-log) ----------

export type TipoEvento = 'leu' | 'editou' | 'ferramenta' | 'pensou' | 'pergunta' | 'negado' | 'erro' | 'revisao' | 'pronto' | 'passou';
export type Evento = {
  id: string; tipo: TipoEvento; at: number; novelo: string; texto: string; ferramenta?: string;
  /** Trabalho de ajudante a que o evento pertence (fora o trabalho principal). */
  faixa?: string;
  /** Neste evento a faixa de um ajudante volta para o principal. */
  junta?: string;
  /** Grupo de fase: Plano, Trabalho, Conferência, Entrega. */
  grupo: string;
  /** Trabalho a que o evento pertence (para aprovar ou responder). */
  trabalho: string;
  /** Só na pergunta aberta: qual é (a resposta vale para ela e para nenhuma outra). */
  em?: number;
};
const RISCO_TIPO: Record<Risco, TipoEvento> = { leitura: 'leu', externo: 'leu', escrita: 'editou', apagar: 'editou', codigo: 'editou', fora: 'ferramenta', equipe: 'passou' };
export function tipoDoPasso(p: Passo): TipoEvento {
  if (p.tipo === 'pensou') return 'pensou';
  if (p.tipo === 'perguntou') return 'pergunta';
  if (p.tipo === 'negado' || p.tipo === 'recusado') return 'negado';
  if (p.tipo === 'erro') return 'erro';
  if (p.tipo === 'revisao') return 'revisao';
  const r = p.ferramenta && Object.hasOwn(RISCO, p.ferramenta) ? RISCO[p.ferramenta] : undefined;
  if (p.ferramenta === 'mostrar_plano' || p.ferramenta === 'marcar_passo') return 'pensou';
  return r ? RISCO_TIPO[r] : 'ferramenta';
}
function grupoDe(tipo: TipoEvento, ferramenta?: string): string {
  if (ferramenta === 'mostrar_plano' || ferramenta === 'marcar_passo') return 'Plano';
  if (tipo === 'revisao') return 'Conferência';
  if (tipo === 'pronto') return 'Entrega';
  return 'Trabalho';
}
/** Tudo o que o trabalho e a equipe dele fizeram, em ordem, como frases. */
export function linhaDoTempo(todos: Trabalho[], raiz: string): Evento[] {
  const fam = familia(todos, raiz);
  if (!fam.length) return [];
  const ev: Evento[] = [];
  for (const t of fam) {
    const faixa = t.id === raiz ? undefined : t.id;
    t.passos.forEach((p, i) => {
      const tipo = tipoDoPasso(p);
      ev.push({ id: `${t.id}:${i}`, tipo, at: p.at, novelo: t.novelo, texto: p.texto, ferramenta: p.ferramenta, faixa, grupo: grupoDe(tipo, p.ferramenta), trabalho: t.id });
    });
    if (faixa && t.fim && !ABERTO(t.status)) ev.push({ id: `${t.id}:fim`, tipo: 'pronto', at: t.fim, novelo: t.novelo, texto: t.resposta ? `devolveu: ${t.resposta.slice(0, 140)}` : 'devolveu o trabalho', faixa, junta: t.id, grupo: 'Trabalho', trabalho: t.id });
  }
  const r = fam[0];
  if (r.pergunta && r.status === 'esperando') ev.push({ id: `${r.id}:pergunta`, tipo: 'pergunta', at: Math.max(r.inicio, ...r.passos.map((p) => p.at)) + 1, novelo: r.novelo, texto: r.pergunta.texto, ferramenta: r.pergunta.ferramenta, grupo: 'Entrega', trabalho: r.id, em: r.pergunta.em });
  if (r.fim && !ABERTO(r.status)) ev.push({ id: `${r.id}:fim`, tipo: r.status === 'falhou' ? 'erro' : 'pronto', at: r.fim, novelo: r.novelo, texto: `${STATUS_TXT[r.status]}${r.resposta ? `: ${r.resposta.slice(0, 160)}` : ''}`, grupo: 'Entrega', trabalho: r.id });
  return ev.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}
/** Agrupa eventos seguidos com o mesmo grupo (para os títulos da linha do tempo). */
export function emGrupos(ev: Evento[]): { grupo: string; eventos: Evento[] }[] {
  const out: { grupo: string; eventos: Evento[] }[] = [];
  for (const e of ev) { const u = out[out.length - 1]; if (u && u.grupo === e.grupo) u.eventos.push(e); else out.push({ grupo: e.grupo, eventos: [e] }); }
  return out;
}

// ---------- 2. Árvore e repasses (agent-tree, agent-handoff, agent-branches) ----------

export type NoArvore = { t: Trabalho; filhos: NoArvore[]; tokens: number; tokensRamo: number; ms: number; fundo: number };
export function arvore(todos: Trabalho[], raiz: string, agora: number): NoArvore | null {
  const vistos = new Set<string>();
  const ir = (id: string, fundo: number): NoArvore | null => {
    const t = todos.find((x) => x.id === id);
    if (!t || vistos.has(id) || fundo > 8) return null;
    vistos.add(id);
    const filhos = filhosDe(todos, id).sort((a, b) => a.inicio - b.inicio).map((f) => ir(f.id, fundo + 1)).filter((x): x is NoArvore => !!x);
    // O gasto de um ajudante já entra no de quem passou (ficha): aqui separamos o próprio do ramo.
    const dosFilhos = filhos.reduce((s, f) => s + f.t.usados.tokens, 0);
    const proprio = Math.max(0, t.usados.tokens - dosFilhos);
    return { t, filhos, tokens: proprio, tokensRamo: Math.max(t.usados.tokens, proprio + filhos.reduce((s, f) => s + f.tokensRamo, 0)), ms: fimDe(t, agora) - t.inicio, fundo };
  };
  return ir(raiz, 0);
}
export const nosDaArvore = (n: NoArvore | null): NoArvore[] => (n ? [n, ...n.filhos.flatMap(nosDaArvore)] : []);

export type Repasse = { de: Trabalho; para: Trabalho; levou: string; voltou?: string; perdido: string[] };
/** Cada vez que um novelo passou parte do trabalho a outro: o que foi junto e o que se perdeu no caminho. */
export function repasses(todos: Trabalho[], raiz: string): Repasse[] {
  return familia(todos, raiz).filter((t) => t.pai && !t.fiscal).map((t) => {
    const de = todos.find((x) => x.id === t.pai)!;
    const perdido = (t.plano ?? []).filter((i) => !i.feito).map((i) => i.texto);
    if (t.status === 'falhou' || t.status === 'parado') perdido.unshift('o ajudante parou antes de terminar');
    return { de, para: t, levou: t.pedido, voltou: t.resposta, perdido };
  });
}

/** Faixas do gráfico de ramos: o principal e cada ajudante saindo e voltando. */
export type Ramo = { id: string; novelo: string; faixa: number; ini: number; fim: number; aberto: boolean; pai?: string };
export function ramos(todos: Trabalho[], raiz: string, agora: number): { ramos: Ramo[]; ini: number; fim: number; esperaPrincipal: [number, number][] } {
  const fam = familia(todos, raiz).filter((t) => !t.fiscal || t.pai);
  if (!fam.length) return { ramos: [], ini: 0, fim: 0, esperaPrincipal: [] };
  const rs: Ramo[] = [];
  const livres: number[] = []; // fim de cada faixa ocupada (faixa 0 é a principal)
  for (const t of [...fam].sort((a, b) => a.inicio - b.inicio)) {
    const fim = fimDe(t, agora);
    let faixa = 0;
    if (t.id !== raiz) { faixa = livres.findIndex((f, i) => i > 0 && f <= t.inicio); if (faixa < 1) faixa = Math.max(1, livres.length); }
    livres[faixa] = fim;
    rs.push({ id: t.id, novelo: t.novelo, faixa, ini: t.inicio, fim, aberto: ABERTO(t.status), pai: t.pai });
  }
  // O principal espera enquanto há ajudante rodando: trechos tracejados.
  const filhos = rs.filter((r) => r.faixa > 0).map((r) => [r.ini, r.fim] as [number, number]).sort((a, b) => a[0] - b[0]);
  const espera: [number, number][] = [];
  for (const [a, b] of filhos) { const u = espera[espera.length - 1]; if (u && a <= u[1]) u[1] = Math.max(u[1], b); else espera.push([a, b]); }
  return { ramos: rs, ini: Math.min(...rs.map((r) => r.ini)), fim: Math.max(...rs.map((r) => r.fim)), esperaPrincipal: espera };
}

// ---------- 3. Cascata de tempo (trace-waterfall) ----------

export type Trecho = { id: string; nome: string; tipo: TipoEvento | 'trabalho'; ini: number; fim: number; fundo: number; tokens?: number; aberto: boolean };
/** Cada passo vira uma barra do momento em que começou até o próximo; ajudantes entram como barras com os passos dentro. */
export function cascata(todos: Trabalho[], raiz: string, agora: number): { trechos: Trecho[]; ini: number; fim: number; maisLento?: string } {
  const out: Trecho[] = [];
  const ir = (t: Trabalho, fundo: number) => {
    const fim = fimDe(t, agora);
    out.push({ id: t.id, nome: t.pedido, tipo: 'trabalho', ini: t.inicio, fim, fundo, tokens: t.usados.tokens, aberto: ABERTO(t.status) });
    const filhos = filhosDe(todos, t.id).sort((a, b) => a.inicio - b.inicio);
    const marcos = [...t.passos.map((p, i) => ({ p, i }))].sort((a, b) => a.p.at - b.p.at);
    marcos.forEach(({ p, i }, k) => {
      const prox = marcos[k + 1]?.p.at ?? fim;
      out.push({ id: `${t.id}:${i}`, nome: p.ferramenta ? `${p.ferramenta.replace(/_/g, ' ')} · ${p.texto}` : p.texto, tipo: tipoDoPasso(p), ini: p.at, fim: Math.max(p.at, prox), fundo: fundo + 1, aberto: ABERTO(t.status) && k === marcos.length - 1 });
    });
    if (fundo < 6) filhos.forEach((f) => ir(f, fundo + 1));
  };
  const r = todos.find((x) => x.id === raiz);
  if (!r) return { trechos: [], ini: 0, fim: 0 };
  ir(r, 0);
  const passos = out.filter((x) => x.tipo !== 'trabalho');
  const lento = passos.reduce<Trecho | undefined>((m, x) => (!m || x.fim - x.ini > m.fim - m.ini ? x : m), undefined);
  return { trechos: out, ini: Math.min(...out.map((x) => x.ini)), fim: Math.max(...out.map((x) => x.fim)), maisLento: lento?.id };
}

// ---------- 4. Divisão do tempo (agent-time-split) e esperas (blocked-on-you) ----------

export type Fatia = 'trabalhando' | 'ferramentas' | 'esperando' | 'parado';
export const FATIA_TXT: Record<Fatia, string> = { trabalhando: 'Pensando', ferramentas: 'Usando ferramentas', esperando: 'Esperando você', parado: 'Parado' };
/** Onde foi o tempo de um novelo numa janela [desde, ate]: pensando, em ferramentas, esperando você e parado. */
export function divisaoTempo(todos: Trabalho[], novelo: string | null, desde: number, ate: number): Record<Fatia, number> {
  const r: Record<Fatia, number> = { trabalhando: 0, ferramentas: 0, esperando: 0, parado: 0 };
  const corte = (a: number, b: number) => Math.max(0, Math.min(b, ate) - Math.max(a, desde));
  let ocupado = 0;
  for (const t of todos.filter((x) => (novelo == null || x.novelo === novelo) && !x.pai)) {
    const fam = familia(todos, t.id);
    for (const x of fam) {
      const fim = fimDe(x, ate);
      const ps = [...x.passos].sort((a, b) => a.at - b.at);
      if (!ps.length) { r.trabalhando += corte(x.inicio, fim); continue; }
      r.trabalhando += corte(x.inicio, ps[0].at);
      ps.forEach((p, i) => {
        const prox = ps[i + 1]?.at ?? fim;
        const d = corte(p.at, prox);
        if (p.tipo === 'perguntou') r.esperando += d;
        else if (p.tipo === 'ferramenta') r.ferramentas += d;
        else r.trabalhando += d;
      });
      if (x.id === t.id) ocupado += corte(x.inicio, fim);
    }
    if (t.status === 'esperando' && t.pergunta) {
      const ult = Math.max(t.inicio, ...t.passos.map((p) => p.at));
      if (!t.passos.some((p) => p.tipo === 'perguntou' && p.at === ult)) r.esperando += corte(ult, ate);
    }
  }
  r.parado = Math.max(0, (ate - desde) - ocupado);
  return r;
}
export type Espera = { trabalho: string; novelo: string; ini: number; fim: number; aberta: boolean; texto: string };
/** Os trechos em que cada trabalho ficou parado esperando a pessoa responder. */
export function esperas(todos: Trabalho[], agora: number): Espera[] {
  const out: Espera[] = [];
  for (const t of todos) {
    const ps = [...t.passos].sort((a, b) => a.at - b.at);
    ps.forEach((p, i) => {
      if (p.tipo !== 'perguntou') return;
      const prox = ps[i + 1]?.at;
      const aberta = prox == null && t.status === 'esperando';
      out.push({ trabalho: t.id, novelo: t.novelo, ini: p.at, fim: prox ?? (aberta ? agora : fimDe(t, agora)), aberta, texto: p.texto });
    });
    if (t.status === 'esperando' && t.pergunta && !out.some((e) => e.trabalho === t.id && e.aberta)) {
      const ini = Math.max(t.inicio, ...ps.map((p) => p.at));
      out.push({ trabalho: t.id, novelo: t.novelo, ini, fim: agora, aberta: true, texto: t.pergunta.texto });
    }
  }
  return out.sort((a, b) => a.ini - b.ini);
}

// ---------- 5. Máquina de estados (agent-state-machine) ----------

export type Estado = 'inicio' | 'pensando' | 'ferramenta' | 'esperando' | 'conferindo' | 'pronto' | 'falhou';
export const ESTADO_TXT: Record<Estado, string> = { inicio: 'Pedido', pensando: 'Pensando', ferramenta: 'Usando ferramenta', esperando: 'Esperando você', conferindo: 'Fiscal conferindo', pronto: 'Entregue', falhou: 'Não deu certo' };
export const ESTADOS: Estado[] = ['inicio', 'pensando', 'ferramenta', 'esperando', 'conferindo', 'pronto', 'falhou'];
const estadoDoPasso = (p: Passo): Estado => (p.tipo === 'perguntou' ? 'esperando' : p.tipo === 'ferramenta' ? 'ferramenta' : p.tipo === 'revisao' ? 'conferindo' : p.tipo === 'erro' ? 'falhou' : 'pensando');
export function estadoAtual(t: Trabalho): Estado {
  if (t.status === 'esperando') return 'esperando';
  if (t.status === 'falhou' || t.status === 'parado') return 'falhou';
  if (!ABERTO(t.status)) return 'pronto';
  const u = [...t.passos].sort((a, b) => a.at - b.at).pop();
  return u ? estadoDoPasso(u) : 'inicio';
}
/** Conta quantas vezes cada passagem de estado aconteceu (voltas incluídas). */
export function transicoes(todos: Trabalho[]): { de: Estado; para: Estado; n: number }[] {
  const m = new Map<string, number>();
  for (const t of todos) {
    const seq: Estado[] = ['inicio', ...[...t.passos].sort((a, b) => a.at - b.at).map(estadoDoPasso)];
    if (!ABERTO(t.status)) seq.push(t.status === 'falhou' || t.status === 'parado' ? 'falhou' : 'pronto');
    for (let i = 1; i < seq.length; i++) { const k = `${seq[i - 1]}>${seq[i]}`; m.set(k, (m.get(k) ?? 0) + 1); }
  }
  return [...m].map(([k, n]) => { const [de, para] = k.split('>') as [Estado, Estado]; return { de, para, n }; }).sort((a, b) => b.n - a.n);
}

// ---------- 6. Fila (agent-task-queue) e voltas (agent-loop) ----------

export type ItemFila = { id: string; texto: string; trabalho: string; atual: boolean; feito: boolean };
/** O que o novelo está fazendo agora e o que vem depois: os itens do plano em aberto, de todos os trabalhos dele. */
export function fila(todos: Trabalho[], novelo: string): ItemFila[] {
  const abertos = todos.filter((t) => t.novelo === novelo && ABERTO(t.status)).sort((a, b) => a.inicio - b.inicio);
  const out: ItemFila[] = [];
  for (const t of abertos) {
    const plano = t.plano?.length ? t.plano : [{ texto: t.pedido, feito: false }];
    plano.forEach((i, k) => out.push({ id: `${t.id}:${k}`, texto: i.texto, trabalho: t.id, atual: false, feito: i.feito }));
  }
  const primeiro = out.find((i) => !i.feito);
  if (primeiro) primeiro.atual = true;
  return out.filter((i) => !i.feito);
}
/** Muda a ordem do plano (o que ainda não foi feito): mover um item para cima ou tirar. */
export function reordenarPlano(t: Trabalho, de: number, para: number | null): Trabalho {
  const plano = [...(t.plano ?? [])];
  if (de < 0 || de >= plano.length || plano[de].feito) return t;
  const [it] = plano.splice(de, 1);
  if (para != null) plano.splice(Math.max(plano.findIndex((x) => !x.feito), Math.min(para, plano.length)), 0, it);
  return { ...t, plano };
}

export type Etapa = 'plano' | 'trabalho' | 'fiscal' | 'voce';
export const ETAPA_TXT: Record<Etapa, string> = { plano: 'Plano', trabalho: 'Trabalho', fiscal: 'Fiscal', voce: 'Você aprova' };
/** As etapas de uma entrega e quantas vezes ela voltou: Fiscal pediu ajuste → voltou ao Trabalho. */
export type Volta = { etapas: { etapa: Etapa; feita: boolean; atual: boolean; nota: string }[]; arcos: { de: Etapa; para: Etapa; n: number; motivo: string }[] };
export function voltas(todos: Trabalho[], raiz: string): Volta {
  const t = todos.find((x) => x.id === raiz);
  const etapas: Etapa[] = ['plano', 'trabalho', 'fiscal', 'voce'];
  if (!t) return { etapas: [], arcos: [] };
  const conferencias = todos.filter((x) => x.pai === raiz && x.fiscal).sort((a, b) => a.inicio - b.inicio);
  // O parecer fica no trabalho conferido; cada conferência guarda a resposta do Fiscal.
  const ajustes = conferencias.filter((c) => !ABERTO(c.status)).map((c) => lerParecer(c.resposta ?? '', '')).filter((p) => !p.ok);
  const vivo = t.status === 'rodando' || t.status === 'esperando' || t.status === 'revisao';
  const atual: Etapa = t.status !== 'rodando' ? 'voce' : conferencias.some((c) => ABERTO(c.status)) ? 'fiscal' : t.plano?.length ? 'trabalho' : 'plano';
  const feitoAte = etapas.indexOf(atual) + (vivo ? 0 : 1);
  const lista = etapas.map((e, i) => ({
    etapa: e, feita: i < feitoAte, atual: e === atual && vivo,
    nota: e === 'plano' ? (t.plano?.length ? `${t.plano.filter((x) => x.feito).length} de ${t.plano.length} itens` : 'sem plano mostrado')
      : e === 'trabalho' ? (() => { const r = resumir(t.reg); return `${r.criados} criados, ${r.mudados} mudados`; })()
      : e === 'fiscal' ? (t.parecer ? (t.parecer.texto === CONFERINDO ? 'conferindo' : t.parecer.ok ? 'aprovou' : 'pediu ajuste') : conferencias.length ? `${conferencias.length} conferência${conferencias.length > 1 ? 's' : ''}` : 'sem fiscal')
      : STATUS_TXT[t.status],
  }));
  const arcos = ajustes.length ? [{ de: 'fiscal' as Etapa, para: 'trabalho' as Etapa, n: ajustes.length, motivo: (t.parecer && !t.parecer.ok && t.parecer.texto !== CONFERINDO ? t.parecer.texto : ajustes[ajustes.length - 1].texto).slice(0, 120) }] : [];
  return { etapas: lista, arcos };
}

// ---------- 7. Quadro de agentes (agent-board), frota e organograma ----------

export type CelulaQuadro = { novelo: string; espaco: string; trabalhos: number; mudancas: number; aRevisar: number; rodando: boolean; ultimo: number };
export function quadroAgentes(todos: Trabalho[], novelos: Pick<Novelo, 'id'>[]): CelulaQuadro[] {
  const m = new Map<string, CelulaQuadro>();
  for (const t of todos) {
    if (!novelos.some((n) => n.id === t.novelo) || t.fiscal) continue;
    const k = `${t.novelo}|${t.espaco}`;
    const c = m.get(k) ?? { novelo: t.novelo, espaco: t.espaco, trabalhos: 0, mudancas: 0, aRevisar: 0, rodando: false, ultimo: 0 };
    const r = resumir(t.reg);
    c.trabalhos++; c.mudancas += r.criados + r.mudados + r.apagados;
    if (!t.pai && (t.status === 'revisao' || t.status === 'esperando')) c.aRevisar++;
    if (ABERTO(t.status)) c.rodando = true;
    c.ultimo = Math.max(c.ultimo, t.inicio);
    m.set(k, c);
  }
  return [...m.values()].sort((a, b) => b.ultimo - a.ultimo);
}
export type Organo = { pessoa: string; novelos: { n: Novelo; equipe: Novelo[]; revisor?: Novelo; escalando: Trabalho[] }[] };
/** Quem é dono de quais novelos, quem está na equipe de quem e o que está subindo para a pessoa. */
export function organograma(novelos: Novelo[], todos: Trabalho[], semDono = 'Você'): Organo[] {
  const naEquipe = new Set(novelos.flatMap((n) => n.equipe ?? []));
  const m = new Map<string, Organo>();
  for (const n of novelos) {
    if (naEquipe.has(n.id) && novelos.some((c) => c.equipe?.includes(n.id) && c.id !== n.id)) continue;
    const p = n.por || semDono;
    const o = m.get(p) ?? { pessoa: p, novelos: [] };
    o.novelos.push({ n, equipe: (n.equipe ?? []).map((id) => novelos.find((x) => x.id === id)).filter((x): x is Novelo => !!x), revisor: novelos.find((x) => x.id === n.revisor), escalando: todos.filter((t) => t.status === 'esperando' && (t.novelo === n.id || (n.equipe ?? []).includes(t.novelo))) });
    m.set(p, o);
  }
  return [...m.values()];
}

// ---------- 8. Decisões: tabela (decision-table), árvore (decision-tree) e cadeia (decision-pipeline) ----------

export type Regra = { id: string; quando: string; entao: 'rodar' | 'perguntar' | 'negar'; porque: string };
/** As regras da trava (função decidir) escritas como tabela, na mesma ordem em que ela checa. */
export const REGRAS_TRAVA: Regra[] = [
  { id: 'inexistente', quando: 'A ferramenta não existe no trama', entao: 'negar', porque: 'o que não está na lista nunca roda' },
  { id: 'contrato', quando: 'O contrato do novelo não libera a ferramenta', entao: 'negar', porque: 'só os poderes que você deu' },
  { id: 'passos', quando: 'Passou do limite de passos', entao: 'negar', porque: 'orçamento acabou' },
  { id: 'tokens', quando: 'Passou do limite de tokens', entao: 'negar', porque: 'orçamento acabou' },
  { id: 'espaco', quando: 'Mexe num espaço fora do contrato', entao: 'negar', porque: 'fora do alcance' },
  { id: 'mapaSemEspaco', quando: 'Desenhar sem dizer o espaço', entao: 'negar', porque: 'criar espaço é outro poder' },
  { id: 'enderecoEstranho', quando: 'Ler endereço que não é http ou https', entao: 'negar', porque: 'só páginas da web' },
  { id: 'enderecoNovo', quando: 'Abrir um endereço que você não escreveu', entao: 'perguntar', porque: 'um endereço pode levar dados para fora' },
  { id: 'lerFora', quando: 'Ler uma página da web', entao: 'rodar', porque: 'leitura, com o conteúdo embrulhado' },
  { id: 'frota', quando: 'Ver a Frota sem ter o trama todo no contrato', entao: 'perguntar', porque: 'ela mostra as tarefas de todos os seus projetos' },
  { id: 'ler', quando: 'Só ler o quadro ou os arquivos', entao: 'rodar', porque: 'ler é seguro' },
  { id: 'passarDepoisDeFora', quando: 'Passar trabalho depois de ler conteúdo de fora', entao: 'perguntar', porque: 'a página pode ter mandado' },
  { id: 'passar', quando: 'Passar parte do trabalho a outro novelo', entao: 'rodar', porque: 'a equipe trabalha dentro do mesmo contrato' },
  { id: 'dadosEspaco', quando: 'Mudar nome, saúde ou andamento do espaço', entao: 'perguntar', porque: 'isso não tem desfazer' },
  { id: 'criarEspaco', quando: 'Criar um espaço novo', entao: 'perguntar', porque: 'o espaço criado não entra no desfazer' },
  { id: 'apagar', quando: 'Apagar elementos', entao: 'perguntar', porque: 'apagar sempre pede a sua confirmação' },
  { id: 'codigo', quando: 'Editar código ou rodar o projeto', entao: 'perguntar', porque: 'código sempre pergunta' },
  { id: 'enderecoNoQuadro', quando: 'Pôr no quadro um endereço que você não escreveu', entao: 'perguntar', porque: 'o card abre esse endereço' },
  { id: 'escreverDepoisDeFora', quando: 'Mudar o quadro depois de ler conteúdo de fora', entao: 'perguntar', porque: 'conteúdo de fora pode trazer instrução escondida' },
  { id: 'escrever', quando: 'Criar ou mudar elementos', entao: 'rodar', porque: 'roda com prévia tracejada; você aprova ou desfaz' },
];
/** Qual linha da tabela acende para esta chamada (mesma ordem da função decidir; o teste confere as duas). */
export function regraAplicada(n: Novelo, est: EstadoTrabalho, ferramenta: string, args: Record<string, unknown>, chamadoEm: string): string {
  const risco = Object.hasOwn(RISCO, ferramenta) ? RISCO[ferramenta] : undefined;
  if (!risco) return 'inexistente';
  if (!ferramentasDe(n).includes(ferramenta)) return 'contrato';
  // Mostrar o plano, entregar e consultar campos não gastam passo: o limite não vale para eles.
  const livre = daCasa(ferramenta);
  if (!livre && est.passos > n.maxPassos) return 'passos';
  if (!livre && est.tokens > n.maxTokens) return 'tokens';
  const esp = espacoDe(args);
  if (esp && !n.espacos.includes(TODO_TRAMA) && !new Set([chamadoEm, ...n.espacos].filter(Boolean)).has(esp)) return 'espaco';
  if (ferramenta === 'desenhar_mapa' && !esp) return 'mapaSemEspaco';
  if (risco === 'externo') { const d = decidirAbrir(n.nome, est, args, risco); return d.acao === 'negar' ? 'enderecoEstranho' : d.acao === 'perguntar' ? 'enderecoNovo' : 'lerFora'; }
  if (!n.espacos.includes(TODO_TRAMA) && /_frota$/.test(ferramenta)) return 'frota';
  if (risco === 'leitura') return 'ler';
  if (risco === 'equipe') return est.leuDeFora ? 'passarDepoisDeFora' : 'passar';
  if (ferramenta === 'editar_espaco') return 'dadosEspaco';
  if (risco === 'fora') return 'criarEspaco';
  if (risco === 'apagar') return 'apagar';
  if (risco === 'codigo') return 'codigo';
  if (decidirGravar(n.nome, est, args, risco)) return 'enderecoNoQuadro';
  return est.leuDeFora ? 'escreverDepoisDeFora' : 'escrever';
}
/** Roda a trava de verdade e diz qual linha acendeu e quantas foram checadas até ela. */
export function checarNaTabela(n: Novelo, ferramenta: string, args: Record<string, unknown>, espaco: string, est: EstadoTrabalho = { passos: 1, tokens: 0, leuDeFora: false }) {
  const d = decidir(n, est, ferramenta, args, espaco);
  const regra = regraAplicada(n, est, ferramenta, args, espaco);
  return { ...d, regra, linha: REGRAS_TRAVA.findIndex((x) => x.id === regra) };
}

export type Ramo3 = { id: 'sim' | 'nao' | 'desfazer'; titulo: string; consequencias: string[]; arriscado: boolean; escolhaDoNovelo: boolean };
/** Quando o novelo para numa pergunta: os caminhos possíveis e o que cada um muda. */
export function arvoreDecisao(t: Trabalho): Ramo3[] {
  if (!t.pergunta) return [];
  const r = Object.hasOwn(RISCO, t.pergunta.ferramenta) ? RISCO[t.pergunta.ferramenta] : 'desconhecido';
  const muda = resumir(t.reg);
  const ja = muda.criados + muda.mudados + muda.apagados;
  return [
    { id: 'sim', titulo: 'Permitir', consequencias: [r === 'apagar' ? 'os elementos somem do quadro (dá para desfazer o trabalho inteiro depois)' : r === 'codigo' ? 'o arquivo de código é alterado' : 'o novelo usa a ferramenta e continua', 'o trabalho volta a rodar'], arriscado: r === 'apagar' || r === 'codigo', escolhaDoNovelo: true },
    { id: 'nao', titulo: 'Recusar', consequencias: ['o novelo segue sem esse passo', 'nada é apagado nem alterado por ele'], arriscado: false, escolhaDoNovelo: false },
    { id: 'desfazer', titulo: 'Parar e desfazer tudo', consequencias: [ja ? `${ja} mudanças voltam ao que eram` : 'não há mudanças para voltar', 'o trabalho termina'], arriscado: ja > 0, escolhaDoNovelo: false },
  ];
}

export type ElosCadeia = { id: string; nome: string; valor: string; ms?: number; tokens?: number; estado: 'feito' | 'agora' | 'espera' };
/** O caminho de um pedido: pedido → plano → trava → mudanças → fiscal → você, com o valor que cada um passa adiante. */
export function cadeiaDoPedido(todos: Trabalho[], raiz: string, agora: number): ElosCadeia[] {
  const t = todos.find((x) => x.id === raiz);
  if (!t) return [];
  const fam = familia(todos, raiz);
  const negados = fam.reduce((s, x) => s + x.passos.filter((p) => p.tipo === 'negado' || p.tipo === 'recusado').length, 0);
  const perguntas = fam.reduce((s, x) => s + x.passos.filter((p) => p.tipo === 'perguntou').length, 0);
  const ferramentas = fam.reduce((s, x) => s + x.passos.filter((p) => p.tipo === 'ferramenta').length, 0);
  const r = fam.reduce((s, x) => { const q = resumir(x.reg); return { c: s.c + q.criados, m: s.m + q.mudados, a: s.a + q.apagados }; }, { c: 0, m: 0, a: 0 });
  const fiscal = fam.filter((x) => x.fiscal);
  const fim = ABERTO(t.status) ? null : t.status;
  const primeiroPlano = t.passos.find((p) => p.ferramenta === 'mostrar_plano')?.at;
  const elos: ElosCadeia[] = [
    { id: 'pedido', nome: 'Pedido', valor: t.pedido.slice(0, 90), estado: 'feito' },
    { id: 'plano', nome: 'Plano', valor: t.plano?.length ? `${t.plano.length} itens` : 'sem plano', ms: primeiroPlano ? primeiroPlano - t.inicio : undefined, estado: t.plano?.length || fim ? 'feito' : 'agora' },
    { id: 'trava', nome: 'Trava', valor: `${ferramentas} liberadas · ${negados} negadas · ${perguntas} perguntas`, estado: ferramentas + negados + perguntas || fim ? 'feito' : 'espera' },
    { id: 'mudancas', nome: 'Mudanças', valor: `${r.c} criadas · ${r.m} mudadas · ${r.a} apagadas`, tokens: t.usados.tokens, ms: fimDe(t, agora) - t.inicio, estado: fim ? 'feito' : ABERTO(t.status) ? 'agora' : 'espera' },
    { id: 'fiscal', nome: 'Fiscal', valor: t.parecer ? (t.parecer.texto === CONFERINDO ? 'conferindo' : t.parecer.ok ? 'aprovou' : `pediu ajuste: ${t.parecer.texto.slice(0, 60)}`) : fiscal.length ? 'conferindo' : 'sem fiscal', estado: t.parecer && t.parecer.texto !== CONFERINDO ? 'feito' : fiscal.some((x) => ABERTO(x.status)) ? 'agora' : fim ? 'feito' : 'espera' },
    { id: 'voce', nome: 'Você', valor: STATUS_TXT[t.status], estado: t.status === 'revisao' || t.status === 'esperando' ? 'agora' : fim ? 'feito' : 'espera' },
  ];
  return elos;
}

/** Um contrato padrão para a tabela de decisão quando ainda não há novelo (mostra as regras mesmo assim). */
export const NOVELO_EXEMPLO = (): Novelo => normNovelo({ id: 'exemplo', oficio: 'despachante', nome: 'Novelo exemplo', espacos: [TODO_TRAMA] })!;

// ---------- 9. Cursores no quadro (agent-cursors) ----------

/** Onde o novelo está mexendo neste quadro: o último elemento que ele tocou (e que ainda existe).
 *  O registro guarda os elementos na ordem do primeiro toque; entre ajudantes, vale o passo mais recente. */
export function alvosDosCursores(todos: Trabalho[], chave: string): { trabalho: string; novelo: string; no: string; texto: string; at: number }[] {
  const out: { trabalho: string; novelo: string; no: string; texto: string; at: number }[] = [];
  for (const t of todos) {
    if (!ABERTO(t.status)) continue;
    const r = t.reg[chave];
    if (!r) continue;
    const ids = Object.keys(r.nos).filter((id) => r.nos[id].depois);
    if (!ids.length) continue;
    const u = [...t.passos].sort((a, b) => b.at - a.at)[0];
    out.push({ trabalho: t.id, novelo: t.novelo, no: ids[ids.length - 1], texto: t.status === 'esperando' ? (t.pergunta?.texto ?? 'esperando você') : u?.texto ?? 'trabalhando', at: u?.at ?? t.inicio });
  }
  return out;
}
