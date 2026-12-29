/**
 * Mutirão no app (0.42): liga o motor (mutiraoMotor.ts) ao que é de verdade: o store, os novelos, o quadro e o relógio.
 * As regras estão em data/mutirao.ts e a coordenação no motor; aqui só se traduz um mundo para o outro.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { desktop, type AgentId } from '../platform';
import { useAvisos } from '../components/Avisos';
import { notify } from '../components/Notice';
import { useTrama } from '../data/store';
import { useModoLeve, memoriaGB } from '../data/modoLeve';
import { limiteNovelos } from '../data/leveza';
import { recusaDaIA } from '../data/travas';
import { chaveDe, comRascunho, conferirTarefa, contratoDoFiscal, contratoDoPlano, classificarErro, NOME_MUTIRAO, normParecer, pedidoDoFiscalMutirao, planoBruto, planoDe, podeReceber, sistemaDoPlano, type ElementoLido, type Parecer, type Rascunho, type Tarefa } from '../data/mutirao';
import { itensDoRegistro, lerParecer, type Novelo, type Registro, type Trabalho } from '../data/novelos';
import { enderecosDaPessoa } from '../data/enderecos';
import type { Board } from '../data/types';
import { MAX_RECEITAS, montarReceita, receitaAprovada, receitaDe, todasAsReceitas, type Receita } from '../data/receitas';
import { coordenador, desfazerTarefa, executar, nomeCurto, ocupadosAgora, pararTrabalho, type Opcoes } from './novelos';
import { criarMotor, type FimDeEntrega, type PedidoMutirao } from './mutiraoMotor';
import { descreverElemento, servicos } from './tools';

const uid = () => Math.random().toString(36).slice(2, 10);
const ler = (id: string) => useTrama.getState().trabalhos.find((x) => x.id === id);
const novelo = (id: string) => useTrama.getState().novelos.find((x) => x.id === id);
const espaco = (id: string) => useTrama.getState().spaces.find((x) => x.id === id);
const vivo = (t: Trabalho) => t.status === 'rodando' || t.status === 'esperando';
const hoje = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

function vagas() {
  const l = useModoLeve.getState();
  const max = limiteNovelos({ leve: l.leve, memoriaAlta: l.memoriaAlta, memoriaGB: memoriaGB(), nucleos: navigator.hardwareConcurrency });
  return max - useTrama.getState().trabalhos.filter((t) => vivo(t) && !t.mutirao).length;
}

/** Quando a assinatura volta, se o erro foi o limite dela (o Claude Code e o Codex dizem a hora). */
async function voltaDoLimite(t: Trabalho): Promise<number | undefined> {
  if (classificarErro(t.resposta ?? '') !== 'limite') return undefined;
  const l = (await desktop?.agents?.limites?.().catch(() => undefined))?.[t.motor as AgentId];
  return l?.renova && l.renova > Date.now() ? l.renova : undefined;
}

/** Registros de todas as vezes em que uma tarefa rodou e deixou algo (a tentativa desfeita já não tem nada). */
const registrosDa = (tar: Tarefa): Registro[] => tar.trabalhos.map(ler).filter((t): t is Trabalho => !!t && t.status !== 'desfeito').map((t) => t.reg);

/** O que a tarefa deixou no quadro, como a conferência sem IA lê. */
function entregueDe(raiz: Trabalho, tar: Tarefa) {
  const regs = registrosDa(tar);
  const criados = new Set<string>(), mudados = new Set<string>(), apagados = new Set<string>(), setas = new Set<string>();
  for (const r of regs) for (const q of Object.values(r)) {
    for (const [id, m] of Object.entries(q.nos)) (!m.depois ? apagados : !m.antes ? criados : mudados).add(id);
    for (const [id, m] of Object.entries(q.setas)) if (m.depois) setas.add(id);
  }
  // O conserto mexe no que a primeira vez criou: continua sendo criação desta tarefa.
  for (const id of criados) mudados.delete(id);
  const boards = useTrama.getState().boards;
  const quadros = Object.keys(boards).filter((k) => k === raiz.espaco || k.startsWith(raiz.espaco + '~') || regs.some((r) => Object.hasOwn(r, k))).map((k) => boards[k]).filter((b): b is Board => !!b);
  const elementos: ElementoLido[] = [], ligacoes: { id: string; de: string; para: string }[] = [];
  for (const b of quadros) {
    // Só descreve por inteiro o que a conferência olha; do resto basta saber que existe.
    for (const n of b.nodes) elementos.push((criados.has(n.id) || mudados.has(n.id) || n.type === 'pipecard' || n.type === 'pipe' || n.type === 'phase' ? descreverElemento(n, b.nodes) : { id: n.id, tipo: String(n.type), ...(n.parentId ? { fase: n.parentId } : {}) }) as ElementoLido);
    for (const e of b.edges) ligacoes.push({ id: e.id, de: e.source, para: e.target });
  }
  return { elementos, ligacoes, criados: [...criados], mudados: [...mudados], apagados: [...apagados], setas: [...setas] };
}

/** Uma conversa que só entrega algo por ferramenta: o plano ou o parecer. */
async function conversar<T>(filho: Trabalho, contexto: string | undefined, op: Opcoes, valor: () => T | undefined, semValor: (t: Trabalho) => T | string): Promise<FimDeEntrega<T>> {
  useTrama.getState().salvarTrabalho(filho);
  const saida: NonNullable<Opcoes['saida']> = { leuDeFora: false };
  const t = await executar(filho, contexto, { ...op, saida });
  const base = { tokens: t.usados.tokens, passos: t.usados.passos }, v = valor();
  // O que já foi entregue e aceito vale, mesmo que a conversa tenha caído logo depois.
  if (v !== undefined && saida.fim !== 'parado') return { ...base, valor: v, leuDeFora: saida.leuDeFora };
  if (saida.fim === 'parado') return { ...base, erro: 'Parado por você.', parado: true };
  if (saida.fim === 'falhou') return { ...base, erro: t.resposta ?? 'Falhou sem dizer o motivo.', volta: await voltaDoLimite(t) };
  const x = semValor(t);
  return typeof x === 'string' ? { ...base, erro: x } : { ...base, valor: x, leuDeFora: saida.leuDeFora };
}
const filhoDe = (raiz: Trabalho, id: string, quem: string, pedido: string, x: Partial<Trabalho> = {}): Trabalho => ({ id, novelo: quem, espaco: raiz.espaco, pedido, status: 'rodando', inicio: Date.now(), passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, pai: raiz.id, ...x });

/** Mutirões cujo objetivo a própria pessoa escreveu. Fica só na memória: na dúvida (chamado pela IA, ou o trama reabriu), todo endereço pergunta. */
const daPessoa = new Set<string>();
let chamando = false;
const escritosEm = (id: string, objetivo: string) => (daPessoa.has(id) || chamando ? enderecosDaPessoa(objetivo) : []);

export const mutiroes = criarMotor({
  agora: () => Date.now(),
  novoId: () => 'tb-' + uid(),
  ler,
  // A raiz é sempre relida antes de gravar (regra do motor), então o registro da entrega nunca volta no tempo.
  gravar: (t) => useTrama.getState().salvarTrabalho(t),
  abertos: () => useTrama.getState().trabalhos.filter((t) => t.mutirao && t.mutirao.fase !== 'fim').sort((a, b) => a.inicio - b.inicio),
  novelos: () => useTrama.getState().novelos,
  vagas, ocupados: ocupadosAgora,
  onde: (raiz) => `[O trabalho acontece no espaço "${espaco(raiz.espaco)?.name ?? ''}" (espaco_id ${raiz.espaco}).]`,
  planejar: async (raiz, id) => {
    const m = raiz.mutirao!, st = useTrama.getState(), lider = novelo(m.lider), esp = espaco(raiz.espaco);
    const participantes = m.participantes.map(novelo).filter((n): n is Novelo => !!n && podeReceber(n));
    if (!lider) return { tokens: 0, passos: 0, erro: `Quem lidera este ${NOME_MUTIRAO.um} foi dispensado.` };
    if (!participantes.length) return { tokens: 0, passos: 0, erro: 'Nenhum novelo que faz tarefas foi convidado.' };
    if (!esp) return { tokens: 0, passos: 0, erro: 'O espaço deste trabalho não existe mais.' };
    let tarefas: Tarefa[] | undefined, erros: string[] = [];
    return conversar(filhoDe(raiz, id, lider.id, m.objetivo, { planeja: true }), ['Monte o plano para este objetivo. Não execute nada.', m.contexto].filter(Boolean).join('\n\n'), {
      contrato: contratoDoPlano(lider, m), cadeia: [lider.id], leuDeFora: !!m.leuDeFora, urlsLivres: escritosEm(raiz.id, m.objetivo), sistema: sistemaDoPlano(lider, participantes, { id: esp.id, nome: esp.name }, hoje()),
      aoEntregar: (args) => {
        const r = planoDe(args, { novelos: st.novelos, participantes: participantes.map((n) => n.id) });
        erros = r.erros;
        if (erros.length) return { ok: false, texto: `O plano ainda não vale. Corrija tudo e entregue de novo:\n${erros.map((e) => `- ${e}`).join('\n')}` };
        tarefas = r.tarefas;
        return { ok: true, texto: `Plano aceito: ${r.tarefas.length} tarefas. A pessoa vai ver e aprovar. Termine com uma frase, sem fazer mais nada.` };
      },
    }, () => tarefas, () => (erros.length ? `O plano não ficou válido: ${erros.join(' ')}` : 'A IA respondeu sem entregar o plano.'));
  },
  rodar: async (raiz, tar, p) => {
    const filho = filhoDe(raiz, p.trabalhoId, tar.novelo, tar.pedido);
    useTrama.getState().salvarTrabalho(filho);
    const saida: NonNullable<Opcoes['saida']> = { leuDeFora: false };
    const t = await executar(filho, p.contexto, { contrato: p.contrato, cadeia: [tar.novelo], leuDeFora: p.leuDeFora, urlsLivres: escritosEm(raiz.id, raiz.mutirao!.objetivo), saida });
    const ids = Object.values(t.reg).flatMap((q) => Object.entries(q.nos).filter(([, m]) => m.depois).map(([id]) => id));
    const fim = saida.encerrou ? 'limite' as const : saida.fim === 'falhou' ? 'falhou' as const : saida.fim === 'parado' ? 'parado' as const : 'concluido' as const;
    return {
      fim, tokens: t.usados.tokens, passos: t.usados.passos, problemas: [], resumo: t.resposta, ids, leuDeFora: saida.leuDeFora,
      ...(fim === 'limite' ? { erro: saida.encerrou, porque: saida.porque } : fim === 'falhou' ? { erro: t.resposta, volta: await voltaDoLimite(t) } : {}),
    };
  },
  conferir: (raiz, tar) => conferirTarefa(tar, entregueDe(raiz, tar)),
  fiscalizar: async (raiz, id) => {
    const m = raiz.mutirao!, fiscal = novelo(m.fiscal ?? '');
    if (!fiscal) return { tokens: 0, passos: 0, erro: 'O Fiscal foi dispensado.' };
    const itens = Object.fromEntries(m.tarefas.map((t) => [t.id, registrosDa(t).flatMap(itensDoRegistro)]));
    let parecer: Parecer | undefined;
    return conversar(filhoDe(raiz, id, fiscal.id, pedidoDoFiscalMutirao(m, itens).slice(0, 14000), { fiscal: true }), undefined, {
      contrato: contratoDoFiscal(fiscal, m), cadeia: [fiscal.id], leuDeFora: true,
      aoEntregar: (args) => { parecer = normParecer(args, m); return { ok: true, texto: 'Parecer anotado. Termine com uma frase.' }; },
    }, () => parecer, (t) => { const l = lerParecer(t.resposta ?? '', fiscal.nome); return { ok: l.ok, texto: l.texto, ajustes: [] }; });
  },
  desfazer: desfazerTarefa,
  parar: pararTrabalho,
  mudou: (id) => { const r = ler(id); return Object.keys(r?.regTudo ?? {}).length > 0; },
  acordar: (ms, f) => { const t = window.setTimeout(f, ms); return () => window.clearTimeout(t); },
  // Plano para aprovar, pausa e entrega já aparecem na central como tudo que espera a pessoa. Falta contar o que acabou sem nada para revisar.
  avisar: (t, o) => {
    if (o !== 'fim' || t.status === 'revisao' || t.status === 'parado') return;
    useAvisos.getState().push({ svc: 'trama', title: t.status === 'falhou' ? `O ${NOME_MUTIRAO.um} não deu certo` : `${NOME_MUTIRAO.Um} pronto`, body: (t.resposta ?? '').split('\n')[0].slice(0, 200), rota: '/novelos', tone: t.status === 'falhou' ? 'erro' : 'ok' });
  },
});

/**
 * O que a pessoa escreveu numa tarefa do plano e ainda não guardou, por mutirão. Mora fora da ficha: ela fecha, o card
 * sai da tela, e o sim (no card ou no aviso) tem de valer para o que está escrito.
 */
export type RascunhoAberto = Rascunho & { /** Por que não deu para guardar. */ erros?: string[] };
export const useRascunho = create<{ de: Record<string, RascunhoAberto> }>(() => ({ de: {} }));
const porRascunho = (id: string, r?: RascunhoAberto) => useRascunho.setState((s) => { const de = { ...s.de }; if (r) de[id] = r; else delete de[id]; return { de }; });
export const esquecerRascunho = (id: string) => { if (useRascunho.getState().de[id]) porRascunho(id); };
/** A pessoa digitou. Com outra tarefa pela metade (dois cards do mesmo mutirão), aquela entra no plano antes. */
export function escreverNoPlano(id: string, r: Rascunho) {
  const antes = useRascunho.getState().de[id];
  if (antes && antes.tarefa !== r.tarefa) guardarRascunho(id);
  porRascunho(id, r);
}
/** Passa para o plano o que está escrito (`mudou`: havia o que guardar). O que não vale continua no rascunho, com o motivo. */
export function guardarRascunho(id: string): { ok: boolean; mudou: boolean; erros: string[] } {
  const r = useRascunho.getState().de[id], m = ler(id)?.mutirao, ts = m?.fase === 'aprovar' ? comRascunho(m.tarefas, r) : null;
  const x = ts ? mutiroes.editarPlano(id, planoBruto(ts)) : { ok: true, erros: [] };
  if (x.ok) esquecerRascunho(id); else porRascunho(id, { ...r!, erros: x.erros });
  return { ...x, mudou: !!ts };
}

// As telas de hoje respondem e param pelo mesmo caminho de sempre; quando é a raiz de um mutirão, quem atende é o motor.
coordenador.responder = (id, sim) => {
  if (ler(id)?.mutirao?.fase === 'aprovar') {
    if (!sim) esquecerRascunho(id);
    else {
      const r = guardarRascunho(id);
      if (!r.ok) { notify(`O plano ainda não começou. ${r.erros.join(' ')}`, 'erro'); return true; }
    }
  }
  return mutiroes.responder(id, sim);
};
coordenador.aprovou = (t) => {
  const m = t.mutirao, r = m?.receita && todasAsReceitas(useTrama.getState().receitas).find((x) => x.id === m.receita!.id);
  // Só conta para o plano que rodou de verdade, e se ele chegou até o fim.
  if (m && r && r.versao === m.receita!.versao && m.tarefas.every((x) => x.estado === 'pronta')) useTrama.getState().contarReceita(receitaAprovada(r, m.usados));
};
coordenador.parar = (id) => { const t = ler(id); if (!t?.mutirao) return false; mutiroes.parar(id); return true; };

/** Chama um mutirão. Devolve o id do trabalho, ou o motivo de não dar (plano, espaço, quem participa). */
export type Chamada = { ok: true; id: string } | { ok: false; motivo: string };
export function chamarMutirao(q: PedidoMutirao, daIA = false): Chamada {
  const nao = recusaDaIA('novelos');
  if (nao) return { ok: false, motivo: 'Os novelos fazem parte do plano trama.' };
  if (!q.objetivo.trim()) return { ok: false, motivo: 'Diga o que você quer que fique pronto.' };
  if (!espaco(q.espaco)) return { ok: false, motivo: 'Esse espaço não existe mais.' };
  const lider = novelo(q.lider);
  if (!lider || !podeReceber(lider)) return { ok: false, motivo: 'Escolha um novelo para liderar. Fiscal e Plantonista não lideram.' };
  const participantes = [...new Set(q.participantes)].filter((id) => { const n = novelo(id); return !!n && podeReceber(n); });
  if (!participantes.length) return { ok: false, motivo: 'Convide pelo menos um novelo que faz tarefas.' };
  const f = novelo(q.fiscal ?? '');
  // O motor já começa a planejar dentro da chamada, antes de haver id para anotar.
  chamando = !daIA;
  try { const id = mutiroes.comecar({ ...q, participantes, fiscal: f?.oficio === 'fiscal' ? f.id : undefined }); if (!daIA) daPessoa.add(id); return { ok: true, id }; } finally { chamando = false; }
}

/**
 * Usa uma receita: preenche os campos, escolhe quem faz e abre o mutirão com o plano pronto, sem gastar IA para planejar.
 * O plano ainda passa pela pessoa, a não ser quando `aprovado` (só o ritual manda, e só com receita que ela já aprovou).
 */
export function usarReceita(id: string, q: { espaco: string; valores?: Record<string, unknown>; ritual?: string; contexto?: string; aprovado?: boolean; leuDeFora?: boolean }, daIA = false): Chamada {
  const st = useTrama.getState(), r = todasAsReceitas(st.receitas).find((x) => x.id === id);
  if (!r) return { ok: false, motivo: 'Essa receita não existe mais.' };
  const m = montarReceita(r, { valores: q.valores, novelos: st.novelos });
  if (!m.ok) return { ok: false, motivo: m.erros.join(' ') };
  return chamarMutirao({ ...m.pedido, espaco: q.espaco, receita: { id: r.id, versao: r.versao }, ritual: q.ritual, contexto: q.contexto, aprovado: !!q.aprovado && r.aprovadas > 0, leuDeFora: q.leuDeFora }, daIA);
}

/** Guarda um mutirão aprovado como receita. `trocas`: o que muda de uma vez para outra e o nome do campo. */
export function guardarReceita(trabalhoId: string, q: { nome: string; descricao?: string; area?: string; trocas?: { texto: string; campo: string }[] }): { ok: true; receita: Receita } | { ok: false; motivo: string } {
  const st = useTrama.getState(), t = ler(trabalhoId);
  if (!t) return { ok: false, motivo: 'Este trabalho não está mais guardado.' };
  if (st.receitas.filter((x) => x.origem === 'sua').length >= MAX_RECEITAS) return { ok: false, motivo: `São até ${MAX_RECEITAS} receitas. Apague uma que não usa mais.` };
  // Os ids do quadro de hoje não valem amanhã: viram o nome do que eram.
  const nomes: Record<string, string> = {}, por = (n: { id: string; data?: unknown } | null) => { if (n) nomes[n.id] ??= nomeCurto(n); };
  for (const [k, b] of Object.entries(st.boards)) if (k === t.espaco || k.startsWith(t.espaco + '~')) b?.nodes.forEach(por);
  for (const q2 of Object.values(t.regTudo ?? t.reg)) for (const m of Object.values(q2.nos)) por(m.depois ?? m.antes);
  for (const n of st.novelos) nomes[n.id] = n.nome;
  nomes[t.espaco] = espaco(t.espaco)?.name ?? 'este espaço';
  const r = receitaDe(t, { ...q, id: 'rc-' + uid(), novelos: st.novelos, nomes, agora: Date.now() });
  if (r.ok) st.salvarReceita(r.receita);
  return r;
}

/** A IA do chat (ou o Claude Code da pessoa, pelo MCP) chama um mutirão. Ela só pede: quem começa é a pessoa, aprovando o plano. */
servicos.chamarMutirao = (args, leuDeFora = false) => {
  const st = useTrama.getState(), esp = espaco(String(args.espaco_id ?? ''));
  if (!esp) throw new Error('Diga o espaço (espaco_id).');
  const aberto = st.trabalhos.find((t) => t.espaco === esp.id && t.mutirao && (t.mutirao.fase === 'planejando' || t.mutirao.fase === 'aprovar'));
  if (aberto) throw new Error(`Já existe um plano deste espaço esperando a pessoa ("${aberto.pedido.slice(0, 80)}"). Peça para ela olhar em Novelos antes de chamar outro.`);
  let r: Chamada;
  if (args.receita) {
    const todas = todasAsReceitas(st.receitas), q = chaveDe(args.receita), rec = todas.find((x) => x.id === args.receita || chaveDe(x.nome) === q);
    if (!rec) throw new Error(`Não achei a receita. As que existem: ${todas.map((x) => `${x.nome}${x.campos.length ? ` (preencher: ${x.campos.map((c) => c.nome).join(', ')})` : ''}`).join('; ')}.`);
    r = usarReceita(rec.id, { espaco: esp.id, valores: args.valores as Record<string, unknown>, leuDeFora }, true);
  } else {
    // Quem é da equipe e faz tarefas entra; quem lidera é quem tem a maior equipe, senão o primeiro.
    const faz = st.novelos.filter(podeReceber), lider = [...faz].sort((a, b) => (b.equipe?.length ?? 0) - (a.equipe?.length ?? 0))[0];
    if (!lider) throw new Error('A pessoa ainda não tem novelos que fazem tarefas. Ela cria em Novelos.');
    r = chamarMutirao({ objetivo: String(args.objetivo ?? ''), espaco: esp.id, lider: lider.id, participantes: faz.map((n) => n.id), fiscal: st.novelos.find((n) => n.oficio === 'fiscal')?.id, leuDeFora }, true);
  }
  if (!r.ok) throw new Error(r.motivo);
  const m = ler(r.id)!.mutirao!, nome = (id: string) => novelo(id)?.nome ?? id;
  return {
    output: { trabalho_id: r.id, participam: m.participantes.map(nome), ...(m.tarefas.length ? { tarefas: m.tarefas.map((x) => x.titulo) } : {}), aviso: 'Nada começou ainda. O plano aparece em Novelos e só anda depois que a pessoa aprovar: diga isso a ela.' },
    summary: `Chamou um ${NOME_MUTIRAO.um} em ${esp.name}`,
  };
};

const SEM_ESPACO = 'O espaço deste trabalho foi apagado.', parando = new Set<string>();
/** Apagaram um espaço com trabalho dentro: quem estava rodando para, e a entrega que esperava fecha, porque o quadro dela não existe mais. */
function encerrarSemEspaco() {
  const st = useTrama.getState(), tem = new Set(st.spaces.map((s) => s.id));
  // A ronda do Plantonista olha todos os quadros: o espaço dela é só um endereço.
  for (const { id } of st.trabalhos.filter((t) => !t.pai && !t.plantao && t.espaco && !tem.has(t.espaco))) {
    const t = ler(id);
    // Parar pode levar um instante (alguém no meio de uma resposta): pede uma vez e volta aqui quando ele acabar.
    if (t && vivo(t) && !parando.has(id)) { parando.add(id); pararTrabalho(id); }
    const f = ler(id);
    if (!f || vivo(f)) continue;
    if (parando.delete(id) || f.status === 'revisao') st.salvarTrabalho({ ...f, status: 'parado', resposta: SEM_ESPACO });
  }
}

let retomou = false;
/** Liga os mutirões enquanto o trama está aberto: retoma os que ficaram no meio e acorda quando alguém fica livre. */
export function useMutiroes() {
  useEffect(() => {
    if (!retomou) { retomou = true; mutiroes.retomar(); encerrarSemEspaco(); }
    const quantos = () => ocupadosAgora().length;
    let antes = quantos();
    return useTrama.subscribe((s, a) => {
      if (s.spaces !== a.spaces || (s.trabalhos !== a.trabalhos && parando.size)) queueMicrotask(encerrarSemEspaco);
      if (s.trabalhos === a.trabalhos && s.novelos === a.novelos) return;
      const agora = quantos();
      // Alguém terminou (até um trabalho que não é de mutirão): pode ter aberto vaga.
      if (agora < antes || s.novelos !== a.novelos) queueMicrotask(() => mutiroes.girar());
      antes = agora;
    });
  }, []);
}
