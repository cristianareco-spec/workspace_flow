/**
 * Executor dos novelos (0.35): roda um trabalho do começo ao fim, por dois motores.
 * - Assinatura (Claude Code, Codex, Gemini CLI já logados): o programa recebe só o servidor do trama,
 *   com um token deste trabalho; cada ferramenta chega aqui por `chamadaDeNovelo` e passa pela trava.
 * - Chave de API (cofre do app): o laço roda aqui, e cada ferramenta passa pela mesma trava.
 * Em qualquer motor, o que muda no quadro entra no registro, aparece tracejado e pode ser desfeito.
 */
import { modeloPara } from '../data/modelosIA';
import { create } from 'zustand';
import { desktop, type AgentId, type ChatMsg, type Provider } from '../platform';
import { useTrama } from '../data/store';
import { aguardarDevolver } from './assumir';
import { ATALHOS, FERR_CAMPOS, traduzir } from '../data/atalhos';
import { anotarLeitura, somarGasto, tokensDe, type Uso } from '../data/gasto';
import { abertosPelaPessoa } from '../data/abertos';
import { arrumarEnderecos, endereco, enderecosDaPessoa, enderecosEm, livre, planilhasEm, type Liberados } from '../data/enderecos';
import { comOsDeDentro, mudancaInteira, nomeDoElemento } from '../data/pedido';
import { avisoAjudante, CONFERINDO, contratoDelegado, daCasa, decidir, desfazer, embrulharDeFora, equipeParaIA, espacoDe, ferramentasDe, itensDoRegistro, liberaAteOFim, RISCO, lerParecer, marcarPlano, normPlano, pedidoDoFiscal, podeDelegar, relatorioCurto, relogioDePerguntas, respondeA, trazDeFora, MARCA_BOT, oficio, registrar, resumir, sistemaDe, type Alvo, type Novelo, type Passo, type Registro, type Decisao, type Trabalho } from '../data/novelos';
import { alvoDaGravacao, juntarAlvo } from '../data/passeio';
import { gravarAbertos } from './live';
import type { Board } from '../data/types';
import { stepBoardKey } from '../screens/canvas/context';
import { detalheDe, enderecoDaChamada, enderecosNoQuadro, runTool } from './tools';
import { portaDoProjeto, quemAbre, vistosEm } from './trava';

const uid = () => Math.random().toString(36).slice(2, 10);
const hex32 = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const limpo = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/** Letras que cabem numa leitura do quadro; acima disso o novelo recebe o índice e pede o pedaço (0.41). */
const CABE_LEITURA = 24000;
/** O limite que acabou: passos ou tokens do contrato, ou o novelo andando em círculos. */
export type Porque = 'passos' | 'tokens' | 'repetiu';
/** A mesma chamada com a mesma resposta: na terceira avisa, na sexta encerra (0.42). */
const REPETE = { avisa: 3, encerra: 6 };

/** Respostas que a pessoa ainda vai dar (Permitir / Recusar), por trabalho. */
const esperas = new Map<string, (sim: boolean) => void>();
const parar = new Set<string>();
const turnoAtual = new Map<string, { id: string; via: 'api' | 'agente' }>();

/** Texto que chega aos pedaços enquanto o novelo pensa (não fica salvo). */
export const useFalaNovelo = create<{ fala: Record<string, string>; set: (id: string, t: string) => void }>((set) => ({
  fala: {}, set: (id, t) => set((s) => ({ fala: { ...s.fala, [id]: t } })),
}));

/**
 * Quem coordena um mutirão responde e para por ele (0.42). O motor se registra aqui ao carregar: assim as telas de
 * hoje continuam chamando as mesmas funções, e este arquivo não precisa conhecer o motor.
 */
export const coordenador: { responder?: (id: string, sim: boolean) => boolean; parar?: (id: string) => boolean; /** A pessoa aprovou a entrega. */ aprovou?: (t: Trabalho) => void } = {};
/** Trabalhos em que a pessoa liberou as próximas mudanças no quadro, sem perguntar uma por uma. */
const liberados = new Set<string>();
/** Sites que a pessoa liberou até o fim, pelo trabalho que manda na entrega: vale para os ajudantes dele também. */
const sitesLivres = new Map<string, string[]>();
/** Portas dos projetos que ela mandou rodar nesta entrega: o card da interface deles abre sozinho. */
const projetosDe = new Map<string, string[]>();
const nasceu = relogioDePerguntas();

/**
 * Resposta da pessoa. `todas` vale para mudanças no quadro depois de ler conteúdo de fora (têm prévia e desfazer) e para o
 * site da pergunta: apagar, código, endereço novo num card e criar espaço continuam perguntando toda vez. `em` diz a qual pergunta ela responde:
 * se essa já não está aberta (clique duplo, tela que ainda não mudou), nada acontece.
 */
export function responder(trabalhoId: string, sim: boolean, todas = false, em?: number) {
  const t = atual(trabalhoId), p = t?.pergunta;
  if (!respondeA(t, em)) return;
  if (coordenador.responder?.(trabalhoId, sim)) return;
  if (sim && todas && t && p) {
    const raiz = raizDe(t);
    if (p.site) sitesLivres.set(raiz, [...new Set([...(sitesLivres.get(raiz) ?? []), p.site])]);
    else if (!p.novos && liberaAteOFim(p.ferramenta)) liberados.add(trabalhoId);
  }
  esperas.get(trabalhoId)?.(sim);
}
/** Trabalhos que nasceram deste (ajudantes e Fiscal), dos mais fundos para cima. */
function familia(trabalhoId: string): Trabalho[] {
  const todos = useTrama.getState().trabalhos;
  const out: Trabalho[] = [];
  const ir = (id: string, fundo: number) => { if (fundo > 6) return; for (const t of todos) if (t.pai === id) { ir(t.id, fundo + 1); out.push(t); } };
  ir(trabalhoId, 0);
  return out;
}
export function pararTrabalho(trabalhoId: string) {
  if (coordenador.parar?.(trabalhoId)) return;
  // Parar o chefe para também quem está trabalhando para ele.
  for (const f of familia(trabalhoId)) if (f.status === 'rodando' || f.status === 'esperando') pararUm(f.id);
  pararUm(trabalhoId);
}
/** O Fiscal que ainda confere uma entrega para quando a pessoa já decidiu. */
function pararFiscal(trabalhoId: string) {
  for (const f of familia(trabalhoId)) if (f.fiscal && (f.status === 'rodando' || f.status === 'esperando')) { pararUm(f.id); salvar({ ...f, status: 'parado', fim: Date.now() }); }
  const a = useTrama.getState().trabalhos.find((x) => x.id === trabalhoId);
  // Você decidiu antes: sem parecer (não conta como aprovado nem como ajuste na ficha).
  if (a?.parecer?.texto === CONFERINDO) { const { parecer: _p, ...resto } = a; void _p; salvar(resto); }
}
function pararUm(trabalhoId: string) {
  parar.add(trabalhoId);
  esperas.get(trabalhoId)?.(false);
  const t = turnoAtual.get(trabalhoId);
  if (t?.via === 'api') desktop?.ai.abort(t.id);
  if (t?.via === 'agente') desktop?.agents.abort(t.id);
}

/* ---------- Motor ---------- */
export const NOME_AGENTE: Record<AgentId, string> = { claude: 'Claude Code', codex: 'Codex', gemini: 'Gemini CLI' };
export const NOME_API: Record<Provider, string> = { anthropic: 'Claude (chave)', openai: 'ChatGPT (chave)', gemini: 'Gemini (chave)' };
export type MotorPronto = { via: 'agente'; agente: AgentId; nome: string; modelo: string } | { via: 'api'; provider: Provider; model: string; nome: string };

/** Escolhe a IA do novelo. Automático: a assinatura já logada no computador primeiro, depois a chave de API. */
export async function motorDo(n: Pick<Novelo, 'motor' | 'modelo'>): Promise<MotorPronto | { erro: string }> {
  if (!desktop) return { erro: `Os ${MARCA_BOT.uns} trabalham no app do computador, onde ficam a sua assinatura de IA e o cofre de chaves.` };
  const prontos = ((await desktop.agents?.status().catch(() => [])) ?? []).filter((a) => a.installed && a.loggedIn).map((a) => a.id);
  const pedir: AgentId[] = n.motor === 'auto' ? (['claude', 'codex', 'gemini'] as AgentId[]) : n.motor === 'api' ? [] : [n.motor];
  for (const a of pedir) if (prontos.includes(a)) return { via: 'agente', agente: a, nome: NOME_AGENTE[a], modelo: modeloPara(n.modelo, n.motor, a) };
  if (n.motor !== 'auto' && n.motor !== 'api') return { erro: `${NOME_AGENTE[n.motor]} não está instalado ou logado neste computador. Entre na conta em Ajustes → Inteligência artificial → Usar minha conta, ou troque o motor do ${MARCA_BOT.um}.` };
  const st = await desktop.ai.status().catch(() => null);
  const settings = useTrama.getState().settings;
  const com = (['anthropic', 'openai', 'gemini'] as Provider[]).filter((p) => st?.[p]);
  if (!com.length) return { erro: 'Nenhuma IA conectada. Entre na sua assinatura (Claude Code, Codex ou Gemini) ou cole uma chave em Ajustes → Inteligência artificial.' };
  const provider = com.includes(settings.provider) ? settings.provider : com[0];
  // O modelo escolhido no novelo vale quando serve para esta IA; senão, o de Ajustes.
  const model = modeloPara(n.modelo, n.motor, provider === 'gemini' ? 'gemini-api' : provider) || settings.models[provider] || (provider === 'anthropic' ? 'claude-opus-5-5' : '');
  if (!model) return { erro: 'Escolha o modelo da IA em Ajustes.' };
  return { via: 'api', provider, model, nome: NOME_API[provider] };
}

/* ---------- Estado de um trabalho em andamento ---------- */
type Ctx = {
  /** Trabalho que manda nesta entrega: o registro de tudo fica nele. */
  raiz: string;
  /** Recebe a entrega de um mutirão (plano ou parecer) e diz se vale. */
  aoEntregar?: (args: Record<string, unknown>) => { ok: boolean; texto: string };
  /** A mesma chamada com a mesma resposta, sem nada mudar no meio. */
  repetidas: Map<string, number>;
  /** Por que o trabalho foi encerrado antes da hora (limite do novelo, repetição) e qual dos limites foi. */
  encerrou?: string; porque?: Porque; avisouLimite?: boolean;
  /** Fila das perguntas: a IA pode pedir duas coisas juntas, e a pessoa responde uma de cada vez. */
  perguntas?: Promise<unknown>; acabou?: boolean;
  t: Trabalho; n: Novelo; espaco: string; leuDeFora: boolean; reg: Registro; urlsLivres: string[]; /** O que a pessoa permitiu abrir, os links das páginas lidas e o que ela recusou neste trabalho. */ permitidas: string[]; vistos: string[]; negados: Set<string>; naos: number; /** Novelos do trabalho, do primeiro a este. */ cadeia: string[]; /** Trabalhos passados a ajudantes. */ filhos: string[] };
const hoje = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
const atual = (id: string) => useTrama.getState().trabalhos.find((x) => x.id === id);
/** Grava um trabalho. O registro da entrega inteira (regTudo) não é dele: outros também escrevem ali, então vale sempre o que está guardado. */
const salvar = (t: Trabalho) => { const r = atual(t.id)?.regTudo; useTrama.getState().salvarTrabalho(r ? { ...t, regTudo: r } : t); };
/** O trabalho que manda na entrega (o primeiro da cadeia). */
function raizDe(t: Trabalho): string { let r = t; for (let i = 0; i < 8 && r.pai; i++) { const p = atual(r.pai); if (!p) break; r = p; } return r.id; }
const passo = (t: Trabalho, p: Omit<Passo, 'at'>): Trabalho => ({ ...t, passos: [...t.passos, { ...p, at: Date.now() }].slice(-200) });
/** Tokens de trabalhos pela assinatura que ainda estão abertos: o MCP do trama só atende estes. */
const porToken = new Map<string, Ctx>();

/** Retrato dos quadros agora, com o que está aberto na tela já gravado. */
function retrato() {
  gravarAbertos();
  return useTrama.getState().boards;
}

/**
 * A licença de código é deste novelo, e não de todos. A pergunta dele já mostra cada mudança, mas corta a que é comprida: depois
 * de ler algo de fora, a que não apareceu inteira ali passa também pela pergunta protegida, que mostra tudo.
 */
function quemPede(c: Ctx, nome: string, args: Record<string, unknown>) {
  const cortou = nome === 'editar_codigo' && mudancaInteira('', { trocas: Array.isArray(args.trocas) ? args.trocas : undefined, conteudo: args.conteudo }).split('\n').some((l, i) => i >= 100 || l.length > 290);
  return { via: 'app' as const, id: `novelo:${c.n.id}`, nome: c.n.nome, ...(c.leuDeFora && cortou ? { deFora: true } : {}) };
}

/** A porta única das ferramentas de um novelo: trava, pergunta, roda, registra. */
/** Ids de elementos que a chamada toca (apagar, editar, ligar). */
function idsTocados(args: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const k of ['ids', 'mudancas', 'ligacoes', 'elementos']) {
    const v = args[k];
    if (Array.isArray(v)) for (const x of v) {
      if (typeof x === 'string') out.push(x);
      else if (x && typeof x === 'object') for (const f of ['id', 'de', 'para']) { const y = (x as Record<string, unknown>)[f]; if (typeof y === 'string') out.push(y, y.replace(/#\d+$/, '')); } // "id#2" é a linha 2 do mesmo elemento
    }
  }
  return out;
}
/** Um novelo nunca mexe no card de um novelo nem no do mutirão: é por ali que a pessoa para, aprova e desfaz. */
function tocaNovelo(args: Record<string, unknown>): boolean {
  const ids = new Set(idsTocados(args));
  if (!ids.size) return false;
  return Object.values(useTrama.getState().boards).some((b) => b?.nodes.some((n) => (n.type === 'novelo' || n.type === 'mutirao') && ids.has(n.id)));
}

/** Encerra o trabalho antes da hora. O primeiro motivo é o que vale. */
function encerrar(c: Ctx, texto: string, porque: Porque) { if (!c.encerrou) { c.encerrou = texto; c.porque = porque; } }

const liberadosDe = (c: Ctx, agora: string[] = []): Liberados => ({ urlsLivres: c.permitidas, dela: [...c.urlsLivres, ...abertosPelaPessoa()], sites: sitesLivres.get(c.raiz), vistos: c.vistos, agora });
/** O "não" a um endereço vale para o site inteiro. Depois de três "não", o trabalho segue sem perguntar mais nada. */
const recusados = (d: Decisao) => (d.novos ?? []).map((u) => endereco(u)?.site ?? u), NAOS = 3;
/** Pergunta para a pessoa e espera. Só chega aqui quando a pergunta anterior deste trabalho já foi respondida. */
async function perguntar(c: Ctx, dec: Decisao, ferramenta: string, det: string): Promise<boolean> {
  const { motivo, risco, novos, site } = dec;
  if (c.acabou || parar.has(c.t.id)) return false;
  // "Permitir o resto" pode ter sido dito na pergunta anterior, enquanto esta esperava.
  if (!novos && risco === 'escrita' && ferramenta !== 'editar_espaco' && liberados.has(c.t.id)) return true;
  if (risco === 'externo' && novos?.length && novos.every((u) => livre(endereco(u)!, liberadosDe(c)))) return true;
  // O que ela já recusou neste trabalho não volta como pergunta. Se ela quiser, escreve de novo.
  if (c.naos >= NAOS || recusados(dec).some((x) => c.negados.has(x))) return false;
  c.t = { ...passo(c.t, { tipo: 'perguntou', texto: motivo, ferramenta }), status: 'esperando', pergunta: { texto: motivo, ferramenta, detalhe: det, em: nasceu(Date.now()), ...(site ? { site } : {}), ...(novos ? { novos } : {}) } };
  salvar(c.t);
  const sim = await new Promise<boolean>((res) => esperas.set(c.t.id, res));
  if (c.acabou) return false; // o trabalho terminou com a pergunta aberta: não volta a andar
  esperas.delete(c.t.id);
  c.t = { ...c.t, status: 'rodando' };
  delete c.t.pergunta;
  if (!sim) { for (const x of recusados(dec)) c.negados.add(x); c.naos += 1; if (c.naos === NAOS) c.t = passo(c.t, { tipo: 'recusado', texto: 'Você disse não três vezes: não pergunto mais neste trabalho.' }); }
  salvar(c.t);
  return sim;
}

async function chamar(c: Ctx, nome: string, args: Record<string, unknown>): Promise<{ ok: boolean; texto: string }> {
  if (parar.has(c.t.id)) return { ok: false, texto: 'A pessoa parou o trabalho.' };
  // A pessoa assumiu a tela no navegador do agente: espera ela devolver antes do próximo passo.
  await aguardarDevolver(c.t.id, () => parar.has(c.t.id));
  if (parar.has(c.t.id)) return { ok: false, texto: 'A pessoa parou o trabalho.' };
  // Atalho vira a ferramenta de verdade antes de qualquer conferência: a trava só conhece um caminho (0.41).
  const pedida = nome;
  try { ({ nome, args } = traduzir(nome, args)); args = arrumarEnderecos(args); }
  catch (e) { c.t = passo(c.t, { tipo: 'erro', texto: limpo(e), ferramenta: ATALHOS[pedida] ?? pedida }); salvar(c.t); return { ok: false, texto: `Erro: ${limpo(e)}` }; }
  // Apagar uma fase leva os cards dela: a trava, a conta e a pergunta já olham tudo o que vai sumir.
  if (nome === 'excluir_elementos' && Array.isArray(args.ids)) args = { ...args, ids: comOsDeDentro(args.ids.map(String), retrato()[quadroDe(args)]?.nodes ?? []) };
  if (nome !== 'ler_quadro' && nome !== 'listar_espacos' && tocaNovelo(args)) {
    c.t = passo(c.t, { tipo: 'negado', texto: `Cards de ${MARCA_BOT.uns} não podem ser mexidos por ${MARCA_BOT.uns}.`, ferramenta: nome }); salvar(c.t);
    return { ok: false, texto: `Negado: cards de ${MARCA_BOT.uns} só a pessoa mexe.` };
  }
  const dec = decidir(c.n, { passos: c.t.usados.passos, tokens: c.t.usados.tokens, leuDeFora: c.leuDeFora, ...liberadosDe(c), abre: enderecoDaChamada(nome, args), noQuadro: enderecosEm(args).length ? enderecosNoQuadro(args) : [] }, nome, args, c.espaco);
  let permitido: string[] = [];
  if (dec.acao === 'negar') {
    if (c.t.usados.tokens > c.n.maxTokens) encerrar(c, dec.motivo, 'tokens'); else if (c.t.usados.passos > c.n.maxPassos) encerrar(c, dec.motivo, 'passos');
    c.t = passo(c.t, { tipo: 'negado', texto: dec.motivo, ferramenta: nome }); salvar(c.t);
    return { ok: false, texto: `Negado pelo contrato: ${dec.motivo}` };
  }
  const uso = emUso(c, nome, args);
  if (uso) {
    c.t = passo(c.t, { tipo: 'negado', texto: uso, ferramenta: nome }); salvar(c.t);
    return { ok: false, texto: `Negado: ${uso} Siga com o resto e, se ainda precisar, tente de novo no fim.` };
  }
  if (dec.acao === 'perguntar' && !(!dec.novos && dec.risco === 'escrita' && nome !== 'editar_espaco' && liberados.has(c.t.id))) {
    const vez = (c.perguntas ?? Promise.resolve()).then(() => perguntar(c, dec, nome, [dec.risco !== 'externo' && dec.novos?.join('\n'), detalheDe(nome, args)].filter(Boolean).join('\n')));
    c.perguntas = vez;
    if (!(await vez)) {
      if (c.acabou || parar.has(c.t.id)) return { ok: false, texto: 'A pessoa parou o trabalho.' };
      c.t = passo(c.t, { tipo: 'recusado', texto: 'Você recusou.', ferramenta: nome }); salvar(c.t);
      return { ok: false, texto: 'A pessoa recusou esta ação. Siga sem ela e conte no relatório final.' };
    }
    permitido = dec.novos ?? [];
    if (dec.risco === 'externo') c.permitidas.push(...permitido);
  }
  // Ferramentas do próprio novelo: não mexem no quadro, não entram no registro.
  if (nome === 'mostrar_plano' || nome === 'marcar_passo') {
    c.t = nome === 'mostrar_plano' ? { ...c.t, plano: normPlano(args.passos) } : { ...c.t, plano: marcarPlano(c.t.plano, args.numero, args.feito !== false) };
    if (nome === 'mostrar_plano') c.t = passo(c.t, { tipo: 'ferramenta', texto: `Mostrou o plano (${c.t.plano?.length ?? 0} passos)`, ferramenta: nome });
    salvar(c.t);
    return semRodeio(c, pedida, args, { ok: true, texto: nome === 'mostrar_plano' ? `Plano mostrado para a pessoa (${c.t.plano?.length ?? 0} passos).` : 'Passo marcado.' }, false);
  }
  if (nome === FERR_CAMPOS) {
    const ficha = await desktop?.ai.campos?.(args.tipos).catch(() => null);
    if (!ficha) return { ok: false, texto: 'A ficha dos campos não está disponível agora. Use os campos do dia a dia.' };
    const texto = JSON.stringify(ficha);
    c.t = passo({ ...c.t, gasto: anotarLeitura(c.t.gasto, pedida, texto.length) }, { tipo: 'ferramenta', texto: `Viu os campos de ${(Array.isArray(args.tipos) ? args.tipos : [args.tipos]).map(String).join(', ').slice(0, 80)}`, ferramenta: nome });
    salvar(c.t);
    return semRodeio(c, pedida, args, { ok: true, texto }, false);
  }
  if (nome === 'entregar_plano' || nome === 'dar_parecer') {
    const r = c.aoEntregar?.(args) ?? { ok: false, texto: 'Esta entrega não é deste trabalho.' };
    c.t = passo(c.t, { tipo: r.ok ? 'ferramenta' : 'erro', texto: r.ok ? (nome === 'entregar_plano' ? 'Entregou o plano' : 'Deu o parecer') : r.texto.slice(0, 400), ferramenta: nome });
    salvar(c.t);
    return semRodeio(c, pedida, args, r, false);
  }
  if (nome === 'passar_para_novelo') return delegar(c, args);
  if (dec.risco !== 'externo') for (const u of planilhasEm(args)) if (permitido.includes(u) || livre(endereco(u)!, liberadosDe(c))) await desktop?.dados?.liberarPlanilha?.(u).catch(() => undefined);
  retrato(); // o que está aberto na tela vai para o quadro antes de o novelo ler e mudar
  let res: { ok: boolean; texto: string }, gravou = false, alvo: Alvo | undefined;
  try {
    const out = await runTool(nome, args, 'app', { abrir: { ...quemAbre(() => liberadosDe(c, permitido), () => projetosDe.get(c.raiz) ?? []), sozinho: () => false }, pede: () => quemPede(c, nome, args), leuDeFora: c.leuDeFora, cabe: CABE_LEITURA, aoGravar: (chave, antes, depois) => { gravou = true; anotarMudanca(c, chave, antes, depois); alvo = juntarAlvo(alvo, alvoDaGravacao(chave, antes, depois)); } });
    alvo ??= out.alvo;
    const local = portaDoProjeto(nome, out.output); if (local) for (const m of [sitesLivres, projetosDe]) m.set(c.raiz, [...new Set([...(m.get(c.raiz) ?? []), local])]);
    c.vistos = [...new Set([...c.vistos, ...vistosEm(nome, out.output)])].slice(-600);
    let texto = typeof out.output === 'string' ? out.output : JSON.stringify(out.output);
    if (trazDeFora(nome)) { c.leuDeFora = true; texto = embrulharDeFora(texto); }
    c.t = passo(c.t, { tipo: 'ferramenta', texto: out.summary || nome, ferramenta: nome, ...(alvo ? { alvo } : {}) });
    res = { ok: true, texto: texto.slice(0, 120000) };
  } catch (e) {
    if (trazDeFora(nome)) c.leuDeFora = true; // o texto do erro também pode ter vindo de lá
    c.t = passo(c.t, { tipo: 'erro', texto: limpo(e), ferramenta: nome });
    res = { ok: false, texto: `Erro: ${limpo(e)}` };
  }
  res = semRodeio(c, pedida, args, res, gravou);
  c.t = { ...c.t, reg: c.reg, gasto: anotarLeitura(c.t.gasto, pedida, res.texto.length) };
  salvar(c.t);
  return res;
}

/**
 * Anota uma mudança na hora em que ela é gravada: no registro deste trabalho e no da entrega inteira. Como cada
 * gravação chega com o antes e o depois exatos, dois novelos (ou a pessoa) no mesmo quadro nunca se misturam (0.42).
 */
function anotarMudanca(c: Ctx, chave: string, antes: Pick<Board, 'nodes' | 'edges'>, depois: Pick<Board, 'nodes' | 'edges'>) {
  const a = { [chave]: antes as Board }, d = { [chave]: depois as Board };
  c.reg = registrar(c.reg, a, d);
  const r = atual(c.raiz);
  // Trabalho de um novelo só não precisa de dois registros: o da entrega nasce quando o primeiro ajudante mexe.
  if (r && (r.regTudo || r.id !== c.t.id)) useTrama.getState().salvarTrabalho({ ...r, regTudo: registrar(r.regTudo ?? r.reg, a, d) });
}

/** Elemento que outro novelo está mexendo agora: os dois juntos no mesmo lugar só dariam retrabalho. */
function emUso(c: Ctx, nome: string, args: Record<string, unknown>): string {
  const risco = RISCO[nome];
  if ((risco !== 'escrita' && risco !== 'apagar') || nome === 'ligar_elementos' || nome === 'criar_elementos') return '';
  const ids = new Set(idsTocados({ ids: args.ids, mudancas: args.mudancas }));
  if (!ids.size) return '';
  const st = useTrama.getState();
  const meus = new Set<string>([c.t.id, ...familia(c.t.id).map((x) => x.id)]);
  for (let p = c.t.pai, i = 0; p && i < 8; i++) { meus.add(p); p = st.trabalhos.find((x) => x.id === p)?.pai; }
  for (const o of st.trabalhos) {
    if (meus.has(o.id) || (o.status !== 'rodando' && o.status !== 'esperando')) continue;
    for (const q of Object.values(o.reg)) for (const id of ids) if (Object.hasOwn(q.nos, id)) return `${st.novelos.find((n) => n.id === o.novelo)?.nome ?? `Outro ${MARCA_BOT.um}`} está mexendo em "${nomeCurto(q.nos[id].depois ?? q.nos[id].antes)}" agora.`;
  }
  return '';
}
export const nomeCurto = (n: { data?: unknown } | null) => nomeDoElemento(n).slice(0, 50) || 'este elemento';

/** Avisa quem está andando em círculos ou perto do limite, e encerra quem insiste: cada volta à toa custa. */
function semRodeio(c: Ctx, nome: string, args: Record<string, unknown>, res: { ok: boolean; texto: string }, gravou: boolean): { ok: boolean; texto: string } {
  if (gravou) c.repetidas.clear();
  else {
    const chave = `${nome}|${JSON.stringify(args)}|${res.texto.length}|${res.texto.slice(0, 400)}`, k = (c.repetidas.get(chave) ?? 0) + 1;
    c.repetidas.set(chave, k);
    if (k >= REPETE.encerra) {
      encerrar(c, 'Parei: a mesma ação se repetiu sem sair do lugar.', 'repetiu');
      c.t = passo(c.t, { tipo: 'erro', texto: c.encerrou!, ferramenta: nome });
      const t = turnoAtual.get(c.t.id);
      if (t?.via === 'agente') desktop?.agents.abort(t.id);
      return { ok: false, texto: c.encerrou! };
    }
    if (k >= REPETE.avisa) return { ok: res.ok, texto: `Você já fez esta mesma chamada ${k} vezes e a resposta não muda. Faça outra coisa ou termine com o relatório.\n${res.texto}` };
  }
  if (!c.avisouLimite && c.n.maxPassos - c.t.usados.passos <= Math.ceil(c.n.maxPassos * 0.2)) {
    c.avisouLimite = true;
    return { ok: res.ok, texto: `${res.texto}\n(Restam ${Math.max(0, c.n.maxPassos - c.t.usados.passos)} passos do seu limite: faça o essencial e termine com o relatório.)` };
  }
  return res;
}

/** Novelos trabalhando agora. A raiz de um mutirão não conta: quem lidera só espera os outros. */
export const ocupadosAgora = () => useTrama.getState().trabalhos.filter((x) => (x.status === 'rodando' || x.status === 'esperando') && !x.mutirao).map((x) => x.novelo);

/** Passa uma parte do trabalho para um novelo da equipe e espera o relatório dele. */
async function delegar(c: Ctx, args: Record<string, unknown>): Promise<{ ok: boolean; texto: string }> {
  const st = useTrama.getState();
  const ocupados = ocupadosAgora();
  const d = podeDelegar(c.n, String(args.novelo_id ?? ''), c.cadeia, st.novelos, ocupados);
  const negar = (m: string) => { c.t = passo(c.t, { tipo: 'negado', texto: m, ferramenta: 'passar_para_novelo' }); salvar(c.t); return { ok: false, texto: `Negado: ${m}` }; };
  if (!d.ok) return negar(d.motivo);
  const pedido = String(args.pedido ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 4000);
  if (!pedido) return negar('Diga o que o ajudante deve fazer (pedido).');
  const contrato = contratoDelegado(c.n, d.ajudante, c.t.usados);
  if (contrato.maxPassos < 1 || contrato.maxTokens < 1) return negar('O orçamento deste trabalho acabou; não sobra nada para passar adiante.');
  const filho: Trabalho = { id: 'tb-' + uid(), novelo: d.ajudante.id, espaco: c.espaco, pedido, status: 'rodando', inicio: Date.now(), passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, pai: c.t.id };
  salvar(filho);
  c.filhos.push(filho.id);
  c.t = passo(c.t, { tipo: 'ferramenta', texto: `Passou para ${d.ajudante.nome}: ${pedido.slice(0, 120)}`, ferramenta: 'passar_para_novelo' });
  salvar(c.t);
  const saida: NonNullable<Opcoes['saida']> = { leuDeFora: false };
  const fimFilho = await executar(filho, avisoAjudante(c.n.nome, ferramentasDe(contrato).includes('criar_elementos')), { contrato, cadeia: [...c.cadeia, d.ajudante.id], leuDeFora: c.leuDeFora, urlsLivres: c.urlsLivres, saida });
  // Se quem passou já terminou (o tempo da chamada acabou e ele seguiu), não regrava uma cópia velha por cima.
  const agora = useTrama.getState().trabalhos.find((x) => x.id === c.t.id);
  if (!agora || (agora.status !== 'rodando' && agora.status !== 'esperando')) return { ok: false, texto: 'Este trabalho já terminou.' };
  // O que o ajudante gastou sai do orçamento de quem passou (ninguém dribla o limite dividindo o trabalho).
  c.t = { ...c.t, usados: { passos: c.t.usados.passos + fimFilho.usados.passos, tokens: c.t.usados.tokens + fimFilho.usados.tokens } };
  // Se o ajudante leu conteúdo de fora, o relatório dele conta como de fora para quem passou.
  if (saida.leuDeFora) c.leuDeFora = true;
  const r = resumir(fimFilho.reg);
  c.t = passo(c.t, { tipo: 'ferramenta', texto: `${d.ajudante.nome} terminou: ${r.criados + r.mudados + r.apagados} mudanças`, ferramenta: 'passar_para_novelo' });
  salvar(c.t);
  // Relatório curto (0.41): o que é longo está no quadro. Vale como ele terminou de verdade (falhou com mudanças feitas também é falha).
  const como = saida.fim ?? fimFilho.status;
  const relatorio = relatorioCurto(d.ajudante.nome, fimFilho, como);
  c.t = { ...c.t, gasto: anotarLeitura(c.t.gasto, 'passar_para_novelo', relatorio.length) };
  salvar(c.t);
  return { ok: como !== 'falhou', texto: embrulharDeFora(relatorio) };
}

/** O Fiscal confere a entrega de um trabalho terminado e deixa o parecer nele. Nunca aprova sozinho. */
async function revisar(t: Trabalho) {
  const st = useTrama.getState();
  const autor = st.novelos.find((x) => x.id === t.novelo);
  const fiscal = autor?.revisor ? st.novelos.find((x) => x.id === autor.revisor && x.oficio === 'fiscal') : undefined;
  if (!autor || !fiscal) return;
  const regs = [t, ...familia(t.id).filter((x) => !x.fiscal)].map((x) => x.reg);
  const itens = regs.flatMap((r) => itensDoRegistro(r));
  if (!itens.length) return;
  const ft: Trabalho = { id: 'tb-' + uid(), novelo: fiscal.id, espaco: t.espaco, pedido: pedidoDoFiscal(t, autor, itens).slice(0, 8000), status: 'rodando', inicio: Date.now(), passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, pai: t.id, fiscal: true };
  salvar(ft);
  const pend = (texto: string) => { const a = useTrama.getState().trabalhos.find((x) => x.id === t.id); if (a) salvar({ ...a, parecer: { ok: false, texto, por: fiscal.nome } }); };
  pend(CONFERINDO);
  const espacos = [...new Set(regs.flatMap((r) => Object.keys(r).map((k) => k.split('~')[0])))].filter((k) => k !== t.espaco);
  const fim = await executar(ft, undefined, { contrato: { ...fiscal, espacos }, cadeia: [autor.id, fiscal.id], leuDeFora: true });
  const p = fim.status === 'concluido' || fim.status === 'revisao' ? lerParecer(fim.resposta ?? '', fiscal.nome) : { ok: false, texto: `O Fiscal não conseguiu conferir (${fim.resposta ?? fim.status}). Confira você.`, por: fiscal.nome };
  const a = useTrama.getState().trabalhos.find((x) => x.id === t.id);
  if (a && a.status === 'revisao') salvar({ ...a, parecer: p });
}

/** Chamada que chega pelo servidor MCP do trama, vinda de um programa logado trabalhando como novelo. */
export async function chamadaDeNovelo(token: string, nome: string, args: Record<string, unknown>): Promise<string> {
  const c = porToken.get(token);
  // Token desconhecido nunca cai no modo sem trava.
  if (!c) throw new Error('Este trabalho de novelo já terminou ou não existe.');
  if (!daCasa(nome)) c.t = { ...c.t, usados: { ...c.t.usados, passos: c.t.usados.passos + 1 } };
  const r = await chamar(c, nome, args ?? {});
  if (!r.ok) throw new Error(r.texto);
  return r.texto;
}

export type Pedido = { novelo: string; espaco: string; pedido: string; pai?: string; contexto?: string };

/** Começa um trabalho e devolve o id. O trabalho continua sozinho; o andamento fica no store. */
export function comecar(p: Pedido): string {
  const id = 'tb-' + uid();
  const t: Trabalho = { id, novelo: p.novelo, espaco: p.espaco, pedido: p.pedido.slice(0, 4000), status: 'rodando', inicio: Date.now(), passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, ...(p.pai ? { pai: p.pai } : {}) };
  salvar(t);
  void executar(t, p.contexto);
  return id;
}

export type Opcoes = {
  contrato?: Novelo; cadeia?: string[]; leuDeFora?: boolean;
  /** Endereços que a pessoa escreveu no pedido que deu origem a este trabalho. */ urlsLivres?: string[];
  /** Instruções próprias (planejar um mutirão não é executar um trabalho). */
  sistema?: string; aoEntregar?: Ctx['aoEntregar'];
  saida?: { leuDeFora: boolean; /** Como terminou de verdade (o status vira "revisao" quando há mudanças). */ fim?: Trabalho['status']; /** Encerrado antes da hora pelo limite do novelo ou por repetição, e qual dos dois. */ encerrou?: string; porque?: Porque; /** Quando a assinatura volta, se o erro foi o limite dela. */ volta?: number };
};
export async function executar(t0: Trabalho, contexto?: string, op: Opcoes = {}): Promise<Trabalho> {
  const st = useTrama.getState();
  // Ajudante e Fiscal trabalham com o contrato deste trabalho, não com o deles inteiro.
  const n = op.contrato ?? st.novelos.find((x) => x.id === t0.novelo);
  const esp = st.spaces.find((s) => s.id === t0.espaco);
  const c: Ctx = { raiz: raizDe(t0), repetidas: new Map(), ...(op.aoEntregar ? { aoEntregar: op.aoEntregar } : {}), t: t0, n: n!, espaco: t0.espaco, leuDeFora: op.leuDeFora ?? false, reg: {}, urlsLivres: op.urlsLivres ?? (op.contrato ? [] : enderecosDaPessoa(t0.pedido)), cadeia: op.cadeia ?? [t0.novelo], permitidas: [], vistos: [], negados: new Set(), naos: 0, filhos: [] };
  let token = '';
  const fim = (status: Trabalho['status'], resposta?: string) => {
    // Ajudante que ainda está vivo (a chamada dele estourou o tempo) para junto.
    for (const f of familia(c.t.id)) if (f.status === 'rodando' || f.status === 'esperando') pararUm(f.id);
    const mudou = Object.keys(c.reg).length > 0 || familia(c.t.id).some((x) => !x.fiscal && Object.keys(x.reg).length > 0);
    const s2 = status === 'concluido' && mudou ? 'revisao' : status === 'parado' && mudou ? 'revisao' : status === 'falhou' && mudou ? 'revisao' : status;
    // Deixou mudanças, então vai para revisão; como acabou de verdade fica guardado, para o aviso não dizer que deu certo.
    const acabou = s2 !== 'revisao' ? undefined : status === 'parado' || status === 'falhou' ? status : c.encerrou ? 'limite' as const : undefined;
    c.t = { ...c.t, reg: c.reg, status: s2, fim: Date.now(), ...(resposta != null ? { resposta } : {}), ...(acabou ? { acabou } : {}) };
    delete c.t.pergunta;
    salvar(c.t);
    c.acabou = true;
    esperas.get(c.t.id)?.(false); // uma pergunta que ficou aberta não tem mais a quem servir
    parar.delete(c.t.id); esperas.delete(c.t.id); turnoAtual.delete(c.t.id); liberados.delete(c.t.id);
    if (token) porToken.delete(token);
    if (c.raiz === c.t.id) { sitesLivres.delete(c.raiz); projetosDe.delete(c.raiz); }
    useFalaNovelo.getState().set(c.t.id, '');
    if (op.saida) { op.saida.leuDeFora = c.leuDeFora; op.saida.fim = status; if (c.encerrou) { op.saida.encerrou = c.encerrou; op.saida.porque = c.porque; } }
    // Só a entrega inteira (o primeiro trabalho) passa pelo Fiscal.
    // Parado pela pessoa ou com falha: ela revisa direto, sem gastar o Fiscal.
    if (s2 === 'revisao' && status === 'concluido' && !c.t.pai) void revisar(c.t);
    return c.t;
  };
  if (!n || !oficio(n.oficio)?.pronto) return fim('falhou', `${MARCA_BOT.Um} não encontrado ou ofício ainda não disponível.`);
  if (!esp) return fim('falhou', 'O espaço deste trabalho não existe mais.');
  const motor = await motorDo(n);
  if ('erro' in motor) return fim('falhou', motor.erro);
  c.t = { ...c.t, motor: motor.via === 'agente' ? motor.agente : motor.provider, ...((motor.via === 'agente' ? motor.modelo : motor.model) ? { modelo: motor.via === 'agente' ? motor.modelo : motor.model } : {}) };
  salvar(c.t);

  const ferramentas = ferramentasDe(n);
  const sistemaExtra = op.sistema ?? sistemaDe(n, '', { id: esp.id, nome: esp.name }, hoje(), c.cadeia.length < 3 ? equipeParaIA(n, st.novelos) : '');
  const pedido = `${contexto ? `${contexto}\n\n` : ''}Trabalho: ${c.t.pedido}`;

  try {
    if (motor.via === 'agente') {
      token = hex32();
      porToken.set(token, c);
      const turno = 'nv-' + uid();
      turnoAtual.set(c.t.id, { id: turno, via: 'agente' });
      let fala = '';
      const solta = desktop!.agents.onDelta((id, d) => { if (id === turno) { fala += d; useFalaNovelo.getState().set(c.t.id, fala.slice(-1200)); } });
      // O programa diz o total gasto até agora: soma só o que ainda não entrou na conta (a de um ajudante entra à parte).
      let contado = 0;
      const contar = (u: Uso | undefined) => { const k = tokensDe(u); c.t = { ...c.t, usados: { ...c.t.usados, tokens: Math.max(0, c.t.usados.tokens + k - contado) } }; contado = k; };
      const soltaGasto = desktop!.agents.onGasto?.((id, u, segue) => {
        if (id !== turno || c.acabou) return;
        contar(u);
        // Mesma regra da chave de API: com o orçamento gasto, não começa outra volta. A última resposta termina de chegar.
        if (segue && c.t.usados.tokens >= n.maxTokens && !c.encerrou) {
          encerrar(c, 'O limite de tokens acabou antes do fim.', 'tokens');
          c.t = passo(c.t, { tipo: 'negado', texto: 'O orçamento de tokens acabou.' });
          desktop!.agents.abort(turno);
        }
        salvar(c.t);
      });
      try {
        const r = await desktop!.agents.run({ id: turno, agent: motor.agente, prompt: pedido, novelo: { token, ferramentas }, sistema: sistemaExtra, ...(motor.modelo ? { modelo: motor.modelo } : {}) });
        if (r.gasto) contar(r.gasto); // o total do fim é o que vale
        c.t = { ...c.t, gasto: { ...somarGasto(c.t.gasto, r.gasto), ...(r.fixo ? { fixo: r.fixo } : {}) } };
        if (r.text.trim()) c.t = passo(c.t, { tipo: 'pensou', texto: r.text.trim().slice(0, 1500) });
        if (r.erro) throw new Error(r.erro); // o gasto já está somado: falhar também custa
        return fim(parar.has(c.t.id) ? 'parado' : 'concluido', [r.text.trim(), c.encerrou].filter(Boolean).join('\n\n'));
      } finally { solta(); soltaGasto?.(); }
    }

    let convo: ChatMsg[] = [{ role: 'user', text: pedido, shown: c.t.pedido, at: Date.now() }];
    for (;;) {
      if (parar.has(c.t.id)) return fim('parado', 'Parado pela pessoa.');
      if (c.encerrou) break;
      if (c.t.usados.passos >= n.maxPassos) { encerrar(c, `O limite de ${n.maxPassos} passos acabou antes do fim.`, 'passos'); c.t = passo(c.t, { tipo: 'negado', texto: `O orçamento de ${n.maxPassos} passos acabou.` }); break; }
      if (c.t.usados.tokens >= n.maxTokens) { encerrar(c, 'O limite de tokens acabou antes do fim.', 'tokens'); c.t = passo(c.t, { tipo: 'negado', texto: 'O orçamento de tokens acabou.' }); break; }
      const turno = 'nv-' + uid();
      turnoAtual.set(c.t.id, { id: turno, via: 'api' });
      let fala = '';
      const solta = desktop!.ai.onDelta((id, d) => { if (id === turno) { fala += d; useFalaNovelo.getState().set(c.t.id, fala.slice(-1200)); } });
      let r;
      try { r = await desktop!.ai.chat({ id: turno, provider: motor.provider, model: motor.model, messages: convo, ferramentas, sistemaExtra }); } finally { solta(); }
      const uso: Uso = { entrada: r.usage.input, gravado: r.usage.written, lido: r.usage.cached, saida: r.usage.output };
      c.t = { ...c.t, usados: { passos: c.t.usados.passos + 1, tokens: c.t.usados.tokens + tokensDe(uso) }, gasto: { ...somarGasto(c.t.gasto, uso), ...(r.usage.fixo ? { fixo: r.usage.fixo } : {}) } };
      convo = [...convo, { role: 'assistant', text: r.text, calls: r.calls, raw: r.raw, model: r.model, note: r.note, at: Date.now() }];
      if (r.text.trim()) c.t = passo(c.t, { tipo: 'pensou', texto: r.text.trim().slice(0, 1500) });
      salvar(c.t);
      useFalaNovelo.getState().set(c.t.id, '');
      if (!r.calls.length) return fim('concluido', r.text.trim() || r.note);
      const results: Extract<ChatMsg, { role: 'tool' }>['results'] = [];
      for (const call of r.calls) {
        const x = await chamar(c, call.name, call.input ?? {});
        results.push({ id: call.id, name: call.name, ok: x.ok, output: x.texto });
      }
      convo = [...convo, { role: 'tool', results, at: Date.now() }];
    }
    return fim('concluido', c.encerrou?.startsWith('Parei') ? c.encerrou : 'Parei: o orçamento deste trabalho acabou. O que já foi feito está para você revisar.');
  } catch (e) {
    const m = limpo(e);
    if (parar.has(c.t.id)) return fim('parado', 'Parado pela pessoa.');
    if (c.encerrou) return fim('concluido', c.encerrou); // quem interrompeu foi o app, por repetição
    if (/Interrompido/.test(m)) return fim('parado', 'Parado pela pessoa.');
    c.t = passo(c.t, { tipo: 'erro', texto: m });
    return fim('falhou', m);
  }
}

/** O quadro que a chamada toca: o do espaço ou, com etapa_id, o que fica dentro da etapa. */
const quadroDe = (args: Record<string, unknown>) => { const e = espacoDe(args), dentro = String(args.etapa_id ?? '').trim(); return dentro ? stepBoardKey(e, dentro) : e; };
/** Aprova o trabalho: o tracejado some e tudo fica valendo (o desfazer continua guardado). */
export function aprovar(trabalhoId: string) {
  const t = useTrama.getState().trabalhos.find((x) => x.id === trabalhoId);
  if (!t || t.status !== 'revisao' || t.pai) return;
  pararFiscal(t.id);
  for (const f of familia(t.id)) if (f.status === 'revisao') salvar({ ...f, status: 'aprovado' });
  const pronto: Trabalho = { ...atual(trabalhoId)!, status: 'aprovado' };
  salvar(pronto);
  coordenador.aprovou?.(pronto);
}

/** O aviso para a pessoa depois de "Desfazer tudo", inclusive quando nada pôde ser desfeito. */
export function avisoDesfazer(x: { ok: boolean; mantidos: number }): string {
  if (!x.ok) return 'Não deu para desfazer agora: o trabalho ainda está rodando ou não deixou nada para voltar.';
  return x.mantidos ? `Desfeito. ${x.mantidos} itens que você mexeu depois ficaram como estão.` : 'Trabalho desfeito.';
}

/** Volta os quadros ao que eram antes destes registros, um depois do outro. */
function voltarQuadros(regs: Registro[], aoVoltar?: (antes: Record<string, Board | undefined>, depois: Record<string, Board | undefined>) => void): { mantidos: number; voltou: number } {
  let mantidos = 0, voltou = 0;
  // Um retrato só: a tela aberta ainda não viu a primeira volta, e um segundo retrato traria de volta o que já saiu.
  const antes: Record<string, Board | undefined> = retrato(), quadros = { ...antes };
  const mexidos = new Set<string>();
  for (const reg of regs) {
    const r = desfazer(quadros, reg);
    for (const [k, q] of Object.entries(r.boards)) { quadros[k] = { ...(quadros[k] as Board), ...q }; mexidos.add(k); }
    const s = resumir(reg);
    mantidos += new Set(r.mantidos).size; voltou += s.criados + s.mudados + s.apagados;
  }
  for (const k of mexidos) useTrama.getState().replaceBoard(k, { nodes: quadros[k]!.nodes, edges: quadros[k]!.edges });
  aoVoltar?.(Object.fromEntries([...mexidos].map((k) => [k, antes[k]])), Object.fromEntries([...mexidos].map((k) => [k, quadros[k]])));
  return { mantidos, voltou: Math.max(0, voltou - mantidos) };
}

/**
 * Desfaz só o que uma tarefa de mutirão deixou (ela vai recomeçar). O que outra tarefa mexeu depois fica.
 * Devolve, em palavras, o que não tem como voltar, para quem for refazer não repetir.
 */
export function desfazerTarefa(trabalhoId: string): string {
  const t = atual(trabalhoId);
  if (!t || !t.pai || t.status === 'desfeito') return '';
  const naoVolta = t.passos.filter((p) => p.tipo === 'ferramenta' && ['editar_codigo', 'editar_espaco', 'criar_espaco'].includes(p.ferramenta ?? '')).map((p) => p.texto);
  let mantidos = 0;
  if (Object.keys(t.reg).length) {
    const raiz = raizDe(t);
    ({ mantidos } = voltarQuadros([t.reg], (antes, depois) => {
      const r = atual(raiz);
      if (r?.regTudo) useTrama.getState().salvarTrabalho({ ...r, regTudo: registrar(r.regTudo, antes, depois) });
    }));
  }
  salvar({ ...t, status: 'desfeito', reg: {} });
  return [
    naoVolta.length ? `Uma tentativa anterior desta tarefa foi interrompida. O quadro voltou, mas isto já foi feito e continua valendo. Confira antes de repetir:\n${naoVolta.map((x) => `- ${x}`).join('\n')}` : '',
    mantidos ? `Parte do que a tentativa anterior deixou no quadro já foi mexida por outros e ficou como está (${mantidos}). Leia o quadro antes de criar de novo.` : '',
  ].filter(Boolean).join('\n');
}

/** Desfaz o trabalho inteiro. Devolve quantos itens voltaram e quantos ficaram como a pessoa deixou. */
export function desfazerTrabalho(trabalhoId: string): { ok: boolean; mantidos: number; voltou: number } {
  const st = useTrama.getState();
  const t = st.trabalhos.find((x) => x.id === trabalhoId);
  // Ajudante não se desfaz sozinho: a entrega é uma só, e quem passou o trabalho decide por ela.
  if (!t || t.pai || t.status === 'desfeito' || t.status === 'rodando' || t.status === 'esperando') return { ok: false, mantidos: 0, voltou: 0 };
  pararFiscal(t.id);
  // O trabalho e o dos ajudantes: desfaz do mais novo para o mais velho (cada um só volta o que ainda está como deixou).
  const fam = [t, ...familia(t.id).filter((x) => !x.fiscal)];
  if (fam.some((x) => x.status === 'rodando' || x.status === 'esperando')) return { ok: false, mantidos: 0, voltou: 0 };
  const comReg = fam.filter((x) => x.status !== 'desfeito' && Object.keys(x.reg).length).sort((a, b) => b.inicio - a.inicio);
  // Com o registro da entrega inteira, volta tudo de uma vez, na ordem certa mesmo com mudanças cruzadas (0.42).
  // Trabalho antigo com ajudantes (sem ele) segue como antes: do mais novo para o mais velho.
  const regs = t.regTudo ? [t.regTudo].filter((r) => Object.keys(r).length) : comReg.map((x) => x.reg);
  if (!regs.length) return { ok: false, mantidos: 0, voltou: 0 };
  const { mantidos, voltou } = voltarQuadros(regs);
  for (const x of fam) if (x.status !== 'desfeito') salvar({ ...useTrama.getState().trabalhos.find((y) => y.id === x.id)!, status: 'desfeito', fim: x.fim ?? Date.now() });
  return { ok: true, mantidos, voltou };
}
