/**
 * O motor do mutirão (0.42): começa as tarefas na ordem, várias ao mesmo tempo, espera, tenta de novo, confere,
 * pausa, retoma e junta a entrega. Não chama IA e não conhece a tela: tudo o que é de fora entra pelas `Portas`,
 * então o mesmo código roda no teste com IA e relógio de mentira.
 *
 * O mutirão é um Trabalho comum (a raiz) com o campo `mutirao`; cada tarefa roda como um Trabalho filho. Por isso a
 * prévia tracejada, a linha do tempo, aprovar e desfazer de hoje valem para ele sem nada especial.
 *
 * Regra de ouro: nunca guardar uma cópia da raiz entre dois passos. Sempre ler, mudar e gravar na mesma hora.
 */
import {
  comecou, contextoDaTarefa, contratoDaTarefa, continuar as continuarM, corrigir, classificarErro, criarMutirao, ESPERAS_MS, faltaPara, interromper, maisUmTanto, MAX_RODADAS, MAX_TENTATIVAS, MIN_POR_TAREFA, NOME_MUTIRAO,
  pararTudo, pausar as pausarM, perguntaDo, planoDe, prontas, proximaHora, relatorioDoMutirao, repetir, semOrcamento, situacao, terminou, textoDaPausa,
  type FimDeTarefa, type Mutirao, type Parecer, type Tarefa,
} from '../data/mutirao.ts';
import { relogioDePerguntas, type Novelo, type Passo, type Trabalho } from '../data/novelos.ts';

/** Como acabou uma conversa com a IA para planejar ou conferir. */
export type FimDeEntrega<T> = { tokens: number; passos: number; volta?: number } & ({ valor: T; /** Leu conteúdo de fora para chegar nisto. */ leuDeFora?: boolean } | { erro: string; parado?: boolean });
/** `porque` = qual limite acabou, quando `fim` é `limite`. */
type FimRodada = FimDeTarefa & { passos: number; porque?: 'passos' | 'tokens' | 'repetiu' };
export type Portas = {
  agora: () => number;
  novoId: () => string;
  ler: (id: string) => Trabalho | undefined;
  gravar: (t: Trabalho) => void;
  /** Mutirões abertos, do mais antigo ao mais novo. */
  abertos: () => Trabalho[];
  novelos: () => Novelo[];
  /** Quantos trabalhos de IA ainda cabem neste computador agora. */
  vagas: () => number;
  /** Novelos trabalhando agora em qualquer coisa. A raiz de um mutirão não conta: quem lidera só espera. */
  ocupados: () => string[];
  /** Onde o trabalho acontece, em uma frase, para o novelo. */
  onde: (raiz: Trabalho) => string;
  planejar: (raiz: Trabalho, trabalhoId: string) => Promise<FimDeEntrega<Tarefa[]>>;
  rodar: (raiz: Trabalho, tarefa: Tarefa, p: { trabalhoId: string; contrato: Novelo; contexto: string; leuDeFora: boolean }) => Promise<FimRodada>;
  /** O que a conferência sem IA achou de errado no que esta tarefa deixou (todas as tentativas dela). */
  conferir: (raiz: Trabalho, tarefa: Tarefa) => string[];
  fiscalizar: (raiz: Trabalho, trabalhoId: string) => Promise<FimDeEntrega<Parecer>>;
  /** Desfaz o que um trabalho interrompido deixou. Devolve o que não tem como voltar, em palavras. */
  desfazer: (trabalhoId: string) => string;
  parar: (trabalhoId: string) => void;
  /** Este mutirão mudou alguma coisa no quadro? */
  mudou: (raizId: string) => boolean;
  /** Acorda depois de um tempo. Devolve como cancelar. */
  acordar: (ms: number, f: () => void) => () => void;
  /** Conta para a pessoa: o plano ficou pronto, pausou ou terminou. */
  avisar?: (raiz: Trabalho, o: 'plano' | 'pausa' | 'fim') => void;
};
export type PedidoMutirao = {
  objetivo: string; espaco: string; lider: string; participantes: string[]; fiscal?: string; orcamento?: number;
  /** Plano já pronto (receita): não gasta IA para planejar. */
  tarefas?: Tarefa[];
  /** Plano que a pessoa já aprovou antes (receita aprovada): começa direto. */
  aprovado?: boolean;
  receita?: Mutirao['receita']; ritual?: string; contexto?: string;
  /** Quem chamou já tinha lido algo de fora: o aviso nasce com o plano. */ leuDeFora?: boolean;
};

export function criarMotor(p: Portas) {
  /** Quanto cada trabalho em andamento pode gastar: dois ao mesmo tempo não usam a mesma sobra. */
  const reservas = new Map<string, number>();
  const despertador = new Map<string, () => void>();
  /** Conversas de planejar e conferir em andamento, por mutirão. */
  const conversa = new Map<string, string>();
  let girando = false, denovo = false;
  const nasceu = relogioDePerguntas();

  /** O que as tarefas em andamento deste mutirão já separaram do orçamento. */
  const reservado = (m: Mutirao) => m.tarefas.reduce((a, x) => a + (x.trabalho ? reservas.get(x.trabalho) ?? 0 : 0), 0);
  const nome = (id: string) => p.novelos().find((n) => n.id === id)?.nome ?? 'Um novelo';
  /** Muda a raiz e grava, deixando status, pergunta e plano visível sempre de acordo com o mutirão. */
  function mudar(id: string, f: (m: Mutirao, t: Trabalho) => Mutirao, passos: Omit<Passo, 'at'>[] = [], extra: Partial<Trabalho> = {}): Trabalho | undefined {
    const t = p.ler(id);
    if (!t?.mutirao || t.mutirao.fase === 'fim') return t;
    const m = f(t.mutirao, t);
    const q = m.tarefas.some((x) => x.estado === 'fazendo') || conversa.has(id) ? undefined : perguntaDo(m, p.novelos());
    // Enquanto ela não é respondida é a mesma pergunta, mesmo que a pessoa mude o plano. Nascendo de novo, é outra.
    const mesma = !!q && t.pergunta?.ferramenta === q.ferramenta && (q.ferramenta === 'aprovar_plano' || t.pergunta.texto === q.texto);
    const pergunta = q && { ...q, em: (mesma && t.pergunta!.em) || nasceu(p.agora()) };
    const novo: Trabalho = {
      ...t, ...extra, mutirao: m, status: pergunta ? 'esperando' : 'rodando', usados: { ...t.usados, ...extra.usados, tokens: m.usados },
      plano: m.tarefas.map((x) => ({ texto: x.titulo, feito: x.estado === 'pronta' })),
      passos: passos.length ? [...t.passos, ...passos.map((x) => ({ ...x, at: p.agora() }))].slice(-200) : t.passos,
      ...(pergunta ? { pergunta } : {}),
    };
    if (!pergunta) delete novo.pergunta;
    p.gravar(novo);
    if (pergunta && !mesma) p.avisar?.(novo, m.fase === 'aprovar' ? 'plano' : 'pausa');
    return novo;
  }
  const maisPassos = (t: Trabalho | undefined, k: number) => ({ usados: { passos: (t?.usados.passos ?? 0) + k, tokens: 0 } });

  /* ---------- Planejar ---------- */
  async function planejar(id: string) {
    const t = p.ler(id);
    if (!t?.mutirao || t.mutirao.fase !== 'planejando' || t.mutirao.pausa || conversa.has(id)) return;
    const trab = p.novoId();
    conversa.set(id, trab);
    mudar(id, (m) => m, [{ tipo: 'pensou', texto: `${nome(t.mutirao.lider)} está montando o plano.` }]);
    const r = await p.planejar(p.ler(id)!, trab).catch((e): FimDeEntrega<Tarefa[]> => ({ erro: String((e as Error)?.message ?? e), tokens: 0, passos: 0 }));
    conversa.delete(id);
    const agora = p.ler(id);
    if (!agora?.mutirao || agora.mutirao.fase === 'fim') return;
    const soma = (m: Mutirao): Mutirao => ({ ...m, usados: m.usados + Math.max(0, r.tokens || 0) });
    if ('valor' in r && !agora.mutirao.parado) {
      tentativas.delete(id);
      mudar(id, (m) => ({ ...soma(m), tarefas: r.valor, fase: 'aprovar', ...(r.leuDeFora ? { leuDeFora: true as const } : {}) }), [{ tipo: 'pensou', texto: `Plano pronto: ${r.valor.length} ${r.valor.length === 1 ? 'tarefa' : 'tarefas'}.` }], maisPassos(agora, r.passos));
      return;
    }
    mudar(id, soma, [], maisPassos(agora, r.passos));
    if (agora.mutirao.parado || ('erro' in r && r.parado)) { concluir(id, 'Parado por você antes do plano ficar pronto.'); return; }
    const erro = 'erro' in r ? r.erro : '';
    falhouConversa(id, erro, r.volta, () => void planejar(id), () => concluir(id, `Não consegui montar o plano. ${erro}`));
  }

  /** Quantas falhas passageiras seguidas teve a conversa de planejar ou conferir. */
  const tentativas = new Map<string, number>();
  function falhouConversa(id: string, erro: string, volta: number | undefined, denovoF: () => void, desistir: () => void) {
    const tipo = classificarErro(erro);
    if (tipo === 'limite' || tipo === 'conta') { mudar(id, (m) => pausarM(m, { motivo: tipo, volta, detalhe: erro })); armar(id); return; }
    const k = (tentativas.get(id) ?? 0) + 1;
    if (tipo !== 'passageiro' || k >= MAX_TENTATIVAS) { tentativas.delete(id); desistir(); return; }
    tentativas.set(id, k);
    mudar(id, (m) => m, [{ tipo: 'erro', texto: `${erro} Tento de novo daqui a pouco.` }]);
    dormir(id, ESPERAS_MS[k - 1], denovoF);
  }

  /* ---------- Começar tarefas ---------- */
  function iniciar(id: string, tar: Tarefa): void {
    const raiz = p.ler(id)!, m = raiz.mutirao!;
    const n = p.novelos().find((x) => x.id === tar.novelo);
    const trab = p.novoId();
    if (!n) {
      mudar(id, (x) => terminou(comecou(x, tar.id, trab, p.agora()), tar.id, { fim: 'falhou', tokens: 0, problemas: [], erro: 'O novelo desta tarefa foi dispensado.' }, p.agora()), [{ tipo: 'erro', texto: `"${tar.titulo}" ficou sem dono: o novelo foi dispensado.` }]);
      return;
    }
    // Recomeçar é do zero: sai tudo o que a tarefa já deixou (a primeira vez e os consertos), do mais novo para o mais velho.
    const naoVolta = tar.recomecar ? [...new Set([...tar.trabalhos].reverse().map((x) => p.desfazer(x)).filter(Boolean))].join('\n') : '';
    const contrato = contratoDaTarefa(n, m, reservado(m));
    const contexto = contextoDaTarefa(m, tar.recomecar ? { ...tar, ids: undefined, resumo: undefined } : tar, p.onde(raiz), naoVolta);
    const leuDeFora = !!m.leuDeFora || !!tar.leuDeFora || tar.depende.some((d) => m.tarefas.find((x) => x.id === d)?.leuDeFora);
    reservas.set(trab, contrato.maxTokens);
    const pai = mudar(id, (x) => comecou(x, tar.id, trab, p.agora()), [{ tipo: 'ferramenta', texto: `${n.nome} ${tar.consertar?.length ? 'voltou para arrumar' : tar.continuar ? 'continuou' : 'começou'}: ${tar.titulo}`, ferramenta: 'passar_para_novelo' }])!;
    p.rodar(pai, tar, { trabalhoId: trab, contrato, contexto, leuDeFora })
      .catch((e): FimRodada => ({ fim: 'falhou', tokens: 0, passos: 0, problemas: [], erro: String((e as Error)?.message ?? e) }))
      .then((f) => acabou(id, tar.id, trab, f));
  }

  function acabou(id: string, tarefaId: string, trab: string, f0: FimRodada) {
    const teto = reservas.get(trab) ?? 0;
    reservas.delete(trab);
    const t = p.ler(id), tar = t?.mutirao?.tarefas.find((x) => x.id === tarefaId);
    // Bateu num teto menor que o do próprio novelo: o que acabou foi a sobra do mutirão.
    const dele = p.novelos().find((n) => n.id === tar?.novelo)?.maxTokens ?? 0;
    const f: FimRodada = f0.fim === 'limite' && f0.porque === 'tokens' && teto < dele ? { ...f0, fim: 'orcamento' } : f0;
    // O mutirão foi apagado, ou esta tarefa já não é deste trabalho: nada a contar.
    if (t?.mutirao && tar?.trabalho === trab) {
      const problemas = f.fim === 'concluido' ? [...f.problemas, ...p.conferir(t, tar)] : f.problemas;
      const depois = terminou(t.mutirao, tarefaId, { ...f, problemas }, p.agora()), x = depois.tarefas.find((y) => y.id === tarefaId)!;
      const texto = x.estado === 'pronta' ? `${nome(tar.novelo)} terminou: ${tar.titulo}${x.ressalvas ? ', com ressalva' : ''}`
        : x.estado === 'falhou' ? `"${tar.titulo}" não deu certo. ${x.motivo ?? ''}`
          : x.consertar ? `A conferência achou o que arrumar em "${tar.titulo}": ${x.consertar.join(' ')}`
            : depois.pausa && !t.mutirao.pausa ? textoDaPausa(depois.pausa) : `"${tar.titulo}" vai tentar de novo. ${x.motivo ?? ''}`;
      mudar(id, () => depois, [{ tipo: x.estado === 'falhou' ? 'erro' : x.consertar ? 'revisao' : 'ferramenta', texto: texto.trim(), ferramenta: 'passar_para_novelo' }], maisPassos(t, f.passos));
    }
    girar();
  }

  /** Olha todos os mutirões abertos e começa o que já pode. Chamar a mais não faz mal. */
  function girar() {
    if (girando) { denovo = true; return; }
    girando = true;
    try {
      do { denovo = false; for (const t of p.abertos()) girarUm(t.id); } while (denovo);
    } finally { girando = false; }
  }
  function girarUm(id: string) {
    const t = p.ler(id), m = t?.mutirao;
    if (!t || !m || m.fase === 'fim') return;
    if (m.fase !== 'rodando') return;
    if (situacao(m) === 'acabou') { entregar(id); return; }
    // Sem orçamento para mais nada, pergunta: ficar rodando sem rodar nada seria travar calado.
    if (!m.pausa && semOrcamento(m) !== m) { mudar(id, semOrcamento, [{ tipo: 'pensou', texto: textoDaPausa({ motivo: 'orcamento' }) }]); return; }
    if (m.pausa) { armar(id); return; }
    const fila = prontas(m, { ocupados: p.ocupados(), vagas: p.vagas(), agora: p.agora() });
    for (const tar of fila) {
      const m2 = p.ler(id)!.mutirao!;
      if (m2.pausa) break;
      // As que rodam agora já reservaram o que resta: espera uma terminar para saber quanto sobrou de verdade.
      if (faltaPara(m2) - reservado(m2) < MIN_POR_TAREFA) break;
      iniciar(id, tar);
    }
    // Uma tarefa sem dono falha na hora: pode ter sido a última.
    if (situacao(p.ler(id)!.mutirao!) === 'acabou') { entregar(id); return; }
    armar(id);
  }

  /* ---------- Relógio ---------- */
  function dormir(id: string, ms: number, f: () => void) {
    despertador.get(id)?.();
    // O relógio do navegador não aguenta esperas muito longas: acorda, vê que falta e dorme de novo.
    despertador.set(id, p.acordar(Math.max(50, Math.min(ms, 6 * 3600_000)), () => { despertador.delete(id); f(); }));
  }
  /** Acorda na próxima espera que acaba, ou na hora em que a assinatura volta. */
  function armar(id: string) {
    const m = p.ler(id)?.mutirao;
    if (!m || m.fase === 'fim') return;
    if (m.pausa) {
      const volta = m.pausa.motivo === 'limite' ? m.pausa.volta : undefined;
      if (!volta) return;
      // Um minuto de folga: a assinatura libera na hora marcada, não antes.
      const falta = volta + 60_000 - p.agora();
      dormir(id, falta, () => { if (p.agora() >= volta + 60_000) continuar(id); else armar(id); });
      return;
    }
    const h = proximaHora(m);
    if (h != null) dormir(id, h - p.agora(), girar);
  }

  /* ---------- Entregar ---------- */
  function entregar(id: string) {
    const t = p.ler(id), m = t?.mutirao;
    if (!t || !m || conversa.has(id)) return;
    const fiscal = m.fiscal && p.novelos().some((n) => n.id === m.fiscal);
    if (!fiscal || m.parado || !p.mudou(id) || !m.tarefas.some((x) => x.estado === 'pronta')) { concluir(id); return; }
    if (faltaPara(m) < MIN_POR_TAREFA) { concluir(id, undefined, { ok: false, texto: 'O orçamento acabou antes da conferência. Confira você.', por: nome(m.fiscal!) }); return; }
    mudar(id, (x) => ({ ...x, fase: 'conferindo' }));
    void fiscalizar(id);
  }
  async function fiscalizar(id: string) {
    const t = p.ler(id);
    if (!t?.mutirao || t.mutirao.fase !== 'conferindo' || t.mutirao.pausa || conversa.has(id)) return;
    const quem = nome(t.mutirao.fiscal!), trab = p.novoId();
    conversa.set(id, trab);
    mudar(id, (m) => m, [{ tipo: 'revisao', texto: `${quem} está conferindo a entrega.` }]);
    const r = await p.fiscalizar(p.ler(id)!, trab).catch((e): FimDeEntrega<Parecer> => ({ erro: String((e as Error)?.message ?? e), tokens: 0, passos: 0 }));
    conversa.delete(id);
    const agora = p.ler(id);
    if (!agora?.mutirao || agora.mutirao.fase === 'fim') return;
    mudar(id, (m) => ({ ...m, usados: m.usados + Math.max(0, r.tokens || 0) }), [], maisPassos(agora, r.passos));
    const semParecer = (motivo: string) => concluir(id, undefined, { ok: false, texto: motivo, por: quem });
    if (agora.mutirao.parado || ('erro' in r && r.parado)) { semParecer('Você parou antes da conferência terminar.'); return; }
    if ('erro' in r) { falhouConversa(id, r.erro, r.volta, () => void fiscalizar(id), () => semParecer(`${quem} não conseguiu conferir. ${r.erro} Confira você.`)); return; }
    tentativas.delete(id);
    const v = r.valor, m = p.ler(id)!.mutirao!;
    if (!v.ok && v.ajustes.length && m.rodada < MAX_RODADAS && faltaPara(m) >= MIN_POR_TAREFA) {
      const c = corrigir(m, v.ajustes);
      if (c !== m) { mudar(id, () => c, [{ tipo: 'revisao', texto: `${quem} pediu ajuste em ${v.ajustes.length === 1 ? '1 ponto' : `${v.ajustes.length} pontos`}.` }]); girar(); return; }
    }
    concluir(id, undefined, { ok: v.ok, texto: [v.texto, ...v.ajustes.map((a) => `- ${m.tarefas.find((x) => x.id === a.tarefa)?.titulo ?? a.tarefa}: ${a.motivo}`)].join('\n').slice(0, 1200), por: quem });
  }

  function concluir(id: string, resposta?: string, parecer?: Trabalho['parecer']) {
    const t = p.ler(id), m = t?.mutirao;
    if (!t || !m || m.fase === 'fim') return;
    despertador.get(id)?.(); despertador.delete(id); tentativas.delete(id);
    const mudou = p.mudou(id), alguma = m.tarefas.some((x) => x.estado === 'pronta');
    const { pergunta: _p, ...resto } = t;
    void _p;
    const { pausa: _q, ...limpo } = m;
    void _q;
    const fim: Trabalho = {
      ...resto, mutirao: { ...limpo, fase: 'fim' }, status: mudou ? 'revisao' : m.parado ? 'parado' : alguma ? 'concluido' : 'falhou', fim: p.agora(),
      resposta: resposta ?? relatorioDoMutirao(m, p.novelos()), ...(parecer ? { parecer } : {}),
    };
    p.gravar(fim);
    p.avisar?.(fim, 'fim');
  }

  /* ---------- O que a pessoa manda ---------- */
  function comecar(q: PedidoMutirao): string {
    const id = p.novoId();
    const base = criarMutirao({ objetivo: q.objetivo, lider: q.lider, participantes: q.participantes, fiscal: q.fiscal, orcamento: q.orcamento, receita: q.receita, ritual: q.ritual, contexto: q.contexto });
    const de = { ...base, ...(q.leuDeFora ? { leuDeFora: true as const } : {}) }, m: Mutirao = q.tarefas?.length ? { ...de, tarefas: q.tarefas, fase: 'aprovar' } : de;
    p.gravar({ id, novelo: q.lider, espaco: q.espaco, pedido: base.objetivo, status: 'rodando', inicio: p.agora(), passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, mutirao: m });
    if (m.fase === 'planejando') void planejar(id);
    else if (q.aprovado) aprovarPlano(id);
    else mudar(id, (x) => x);
    return id;
  }
  /** A pessoa mexeu no plano antes de aprovar. Passa pela mesma conferência do plano da IA. */
  function editarPlano(id: string, bruto: unknown): { ok: boolean; erros: string[] } {
    const t = p.ler(id);
    if (t?.mutirao?.fase !== 'aprovar') return { ok: false, erros: ['O plano só muda antes de começar.'] };
    const r = planoDe(bruto, { novelos: p.novelos(), participantes: p.novelos().map((n) => n.id) });
    if (r.erros.length) return { ok: false, erros: r.erros };
    // Mexeu no plano: já não é a receita como estava, então a entrega não conta como dela.
    mudar(id, ({ receita: _r, ...m }) => ({ ...m, tarefas: r.tarefas, participantes: [...new Set([...m.participantes, ...r.tarefas.map((x) => x.novelo)])] }));
    return { ok: true, erros: [] };
  }
  function aprovarPlano(id: string) {
    if (p.ler(id)?.mutirao?.fase !== 'aprovar') return;
    mudar(id, (m) => ({ ...m, fase: 'rodando' }), [{ tipo: 'pensou', texto: 'Plano aprovado.' }]);
    girar();
  }
  function pausar(id: string) {
    const m = p.ler(id)?.mutirao;
    if (!m || m.fase === 'fim' || m.fase === 'aprovar' || (m.pausa && m.pausa.motivo !== 'limite')) return;
    despertador.get(id)?.(); despertador.delete(id);
    // O que já está rodando termina (parar no meio jogaria fora o que foi gasto); nada novo começa.
    mudar(id, (x) => pausarM(x, { motivo: 'voce' }), [{ tipo: 'pensou', texto: 'Pausado por você.' }]);
  }
  function continuar(id: string, orcamento?: number) {
    const m = p.ler(id)?.mutirao;
    if (!m || m.fase === 'fim' || m.fase === 'aprovar') return;
    // Sem dizer quanto, continuar depois do orçamento acabar libera o combinado (é o número que a pergunta diz).
    const mais = m.pausa?.motivo === 'orcamento' ? maisUmTanto(m) : null;
    if (mais === 0) return;
    const novo = orcamento ?? (mais ? m.usados + mais : undefined);
    despertador.get(id)?.(); despertador.delete(id); tentativas.delete(id);
    mudar(id, (x) => continuarM(x, novo), [{ tipo: 'pensou', texto: 'Continuando.' }]);
    const f = p.ler(id)!.mutirao!.fase;
    if (f === 'planejando') void planejar(id); else if (f === 'conferindo') void fiscalizar(id); else girar();
  }
  function parar(id: string) {
    const t = p.ler(id), m = t?.mutirao;
    if (!t || !m || m.fase === 'fim') return;
    despertador.get(id)?.(); despertador.delete(id);
    const vivos = [...m.tarefas.filter((x) => x.estado === 'fazendo').map((x) => x.trabalho!), ...(conversa.has(id) ? [conversa.get(id)!] : [])];
    mudar(id, pararTudo, [{ tipo: 'pensou', texto: 'Você parou tudo.' }]);
    for (const x of vivos) p.parar(x);
    // Com algo ainda fechando, quem conclui é o fim dele. Sem nada rodando, conclui agora.
    if (!vivos.length) concluir(id, m.tarefas.length && m.fase !== 'aprovar' ? undefined : 'Parado por você antes de começar.');
  }
  /** Tentar de novo uma tarefa que não deu certo, inclusive depois da entrega (antes de aprovar ou desfazer). */
  function repetirTarefa(id: string, tarefaId: string): boolean {
    const t = p.ler(id), m = t?.mutirao;
    // No meio de uma conversa (planejar ou conferir), espera ela acabar: senão a entrega fecharia com alguém trabalhando.
    if (!t || !m || conversa.has(id) || (m.fase === 'fim' && t.status !== 'revisao' && t.status !== 'falhou' && t.status !== 'parado')) return false;
    const { parado: _x, ...semParar } = m;
    void _x;
    const r = repetir(semParar, tarefaId);
    if (r === semParar) return false;
    const { fim: _f, parecer: _a, resposta: _r, ...resto } = t;
    void _f; void _a; void _r;
    p.gravar({ ...resto, status: 'rodando', mutirao: r });
    mudar(id, (x) => x, [{ tipo: 'pensou', texto: r.fase === 'aprovar' ? 'O plano voltou para você ver.' : `Tentando de novo: ${m.tarefas.find((x) => x.id === tarefaId)?.titulo ?? ''}` }]);
    girar();
    return true;
  }
  /** Resposta à pergunta da raiz. Devolve false quando ela não é de um mutirão com pergunta aberta. */
  function responder(id: string, sim: boolean): boolean {
    const t = p.ler(id), m = t?.mutirao;
    if (!t || !m || m.fase === 'fim') return false;
    if (m.fase === 'aprovar') { if (sim) aprovarPlano(id); else parar(id); return true; }
    if (!m.pausa) return true;
    if (sim && t.pergunta?.ferramenta !== 'encerrar') continuar(id); else parar(id);
    return true;
  }
  /** O app abriu: o que estava no meio fica pausado, esperando a pessoa dizer se continua. */
  function retomar() {
    for (const t of p.abertos()) {
      const m = t.mutirao!;
      const gastos = Object.fromEntries(m.tarefas.filter((x) => x.trabalho).map((x) => [x.trabalho!, p.ler(x.trabalho!)?.usados.tokens ?? 0]));
      mudar(t.id, (x) => interromper(x, gastos));
      const d = p.ler(t.id)!.mutirao!;
      if (d.parado) concluir(t.id); else armar(t.id);
    }
  }
  return { comecar, editarPlano, aprovarPlano, pausar, continuar, parar, repetirTarefa, responder, retomar, girar, nome: NOME_MUTIRAO };
}
export type Motor = ReturnType<typeof criarMotor>;
