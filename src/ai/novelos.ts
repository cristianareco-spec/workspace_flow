/**
 * Executor dos novelos (0.35): roda um trabalho do começo ao fim, por dois motores.
 * - Assinatura (Claude Code, Codex, Gemini CLI já logados): o programa recebe só o servidor do trama,
 *   com um token deste trabalho; cada ferramenta chega aqui por `chamadaDeNovelo` e passa pela trava.
 * - Chave de API (cofre do app): o laço roda aqui, e cada ferramenta passa pela mesma trava.
 * Em qualquer motor, o que muda no quadro entra no registro, aparece tracejado e pode ser desfeito.
 */
import { create } from 'zustand';
import { desktop, type AgentId, type ChatMsg, type Provider } from '../platform';
import { useTrama } from '../data/store';
import { decidir, desfazer, embrulharDeFora, espacoDe, ferramentasDe, trazDeFora, urlsDoTexto, MARCA_BOT, oficio, registrar, resumir, sistemaDe, type Novelo, type Passo, type Registro, type Trabalho } from '../data/novelos';
import { live } from './live';
import { miniaturas, runTool } from './tools';

const uid = () => Math.random().toString(36).slice(2, 10);
const hex32 = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const limpo = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/** Respostas que a pessoa ainda vai dar (Permitir / Recusar), por trabalho. */
const esperas = new Map<string, (sim: boolean) => void>();
const parar = new Set<string>();
const turnoAtual = new Map<string, { id: string; via: 'api' | 'agente' }>();

/** Texto que chega aos pedaços enquanto o novelo pensa (não fica salvo). */
export const useFalaNovelo = create<{ fala: Record<string, string>; set: (id: string, t: string) => void }>((set) => ({
  fala: {}, set: (id, t) => set((s) => ({ fala: { ...s.fala, [id]: t } })),
}));

export function responder(trabalhoId: string, sim: boolean) { esperas.get(trabalhoId)?.(sim); }
export function pararTrabalho(trabalhoId: string) {
  parar.add(trabalhoId);
  esperas.get(trabalhoId)?.(false);
  const t = turnoAtual.get(trabalhoId);
  if (t?.via === 'api') desktop?.ai.abort(t.id);
  if (t?.via === 'agente') desktop?.agents.abort(t.id);
}

/* ---------- Motor ---------- */
export const NOME_AGENTE: Record<AgentId, string> = { claude: 'Claude Code', codex: 'Codex', gemini: 'Gemini CLI' };
export const NOME_API: Record<Provider, string> = { anthropic: 'Claude (chave)', openai: 'ChatGPT (chave)', gemini: 'Gemini (chave)' };
export type MotorPronto = { via: 'agente'; agente: AgentId; nome: string } | { via: 'api'; provider: Provider; model: string; nome: string };

/** Escolhe a IA do novelo. Automático: a assinatura já logada no computador primeiro, depois a chave de API. */
export async function motorDo(n: Pick<Novelo, 'motor'>): Promise<MotorPronto | { erro: string }> {
  if (!desktop) return { erro: `Os ${MARCA_BOT.uns} trabalham no app do computador, onde ficam a sua assinatura de IA e o cofre de chaves.` };
  const prontos = ((await desktop.agents?.status().catch(() => [])) ?? []).filter((a) => a.installed && a.loggedIn).map((a) => a.id);
  const pedir: AgentId[] = n.motor === 'auto' ? (['claude', 'codex', 'gemini'] as AgentId[]) : n.motor === 'api' ? [] : [n.motor];
  for (const a of pedir) if (prontos.includes(a)) return { via: 'agente', agente: a, nome: NOME_AGENTE[a] };
  if (n.motor !== 'auto' && n.motor !== 'api') return { erro: `${NOME_AGENTE[n.motor]} não está instalado ou logado neste computador. Entre na conta em Ajustes → Inteligência artificial → Usar minha conta, ou troque o motor do ${MARCA_BOT.um}.` };
  const st = await desktop.ai.status().catch(() => null);
  const settings = useTrama.getState().settings;
  const com = (['anthropic', 'openai', 'gemini'] as Provider[]).filter((p) => st?.[p]);
  if (!com.length) return { erro: 'Nenhuma IA conectada. Entre na sua assinatura (Claude Code, Codex ou Gemini) ou cole uma chave em Ajustes → Inteligência artificial.' };
  const provider = com.includes(settings.provider) ? settings.provider : com[0];
  const model = settings.models[provider] || (provider === 'anthropic' ? 'claude-opus-5-5' : '');
  if (!model) return { erro: 'Escolha o modelo da IA em Ajustes.' };
  return { via: 'api', provider, model, nome: NOME_API[provider] };
}

/* ---------- Estado de um trabalho em andamento ---------- */
type Ctx = { t: Trabalho; n: Novelo; espaco: string; leuDeFora: boolean; reg: Registro; urlsLivres: string[] };
const hoje = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
const salvar = (t: Trabalho) => useTrama.getState().salvarTrabalho(t);
const passo = (t: Trabalho, p: Omit<Passo, 'at'>): Trabalho => ({ ...t, passos: [...t.passos, { ...p, at: Date.now() }].slice(-200) });
/** Tokens de trabalhos pela assinatura que ainda estão abertos: o MCP do trama só atende estes. */
const porToken = new Map<string, Ctx>();

/** Retrato dos quadros agora, com o que está aberto na tela já gravado. */
function retrato() {
  live.flush.forEach((f) => { try { f(); } catch { /* */ } });
  return useTrama.getState().boards;
}

/** A porta única das ferramentas de um novelo: trava, pergunta, roda, registra. */
/** Ids de elementos que a chamada toca (apagar, editar, ligar). */
function idsTocados(args: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const k of ['ids', 'mudancas', 'ligacoes', 'elementos']) {
    const v = args[k];
    if (Array.isArray(v)) for (const x of v) {
      if (typeof x === 'string') out.push(x);
      else if (x && typeof x === 'object') for (const f of ['id', 'de', 'para']) { const y = (x as Record<string, unknown>)[f]; if (typeof y === 'string') out.push(y); }
    }
  }
  return out;
}
/** Um novelo nunca mexe no card de um novelo (o dele ou o de outro): é por ali que a pessoa para e desfaz. */
function tocaNovelo(args: Record<string, unknown>): boolean {
  const ids = new Set(idsTocados(args));
  if (!ids.size) return false;
  return Object.values(useTrama.getState().boards).some((b) => b?.nodes.some((n) => n.type === 'novelo' && ids.has(n.id)));
}

async function chamar(c: Ctx, nome: string, args: Record<string, unknown>): Promise<{ ok: boolean; texto: string }> {
  if (parar.has(c.t.id)) return { ok: false, texto: 'A pessoa parou o trabalho.' };
  if (nome !== 'ler_quadro' && nome !== 'listar_espacos' && tocaNovelo(args)) {
    c.t = passo(c.t, { tipo: 'negado', texto: `Cards de ${MARCA_BOT.uns} não podem ser mexidos por ${MARCA_BOT.uns}.`, ferramenta: nome }); salvar(c.t);
    return { ok: false, texto: `Negado: cards de ${MARCA_BOT.uns} só a pessoa mexe.` };
  }
  const dec = decidir(c.n, { passos: c.t.usados.passos, tokens: c.t.usados.tokens, leuDeFora: c.leuDeFora, urlsLivres: c.urlsLivres }, nome, args, c.espaco);
  if (dec.acao === 'negar') {
    c.t = passo(c.t, { tipo: 'negado', texto: dec.motivo, ferramenta: nome }); salvar(c.t);
    return { ok: false, texto: `Negado pelo contrato: ${dec.motivo}` };
  }
  if (dec.acao === 'perguntar') {
    c.t = { ...passo(c.t, { tipo: 'perguntou', texto: dec.motivo, ferramenta: nome }), status: 'esperando', pergunta: { texto: dec.motivo, ferramenta: nome, detalhe: detalhe(nome, args) } };
    salvar(c.t);
    const sim = await new Promise<boolean>((res) => esperas.set(c.t.id, res));
    esperas.delete(c.t.id);
    c.t = { ...c.t, status: 'rodando' };
    delete c.t.pergunta;
    if (!sim) {
      c.t = passo(c.t, { tipo: 'recusado', texto: 'Você recusou.', ferramenta: nome }); salvar(c.t);
      return { ok: false, texto: 'A pessoa recusou esta ação. Siga sem ela e conte no relatório final.' };
    }
  }
  // Só o espaço alvo entra no registro: o que você mexer em outro espaço enquanto a ferramenta roda continua seu.
  const alvo = espacoDe(args) || c.espaco;
  const doAlvo = (bs: ReturnType<typeof retrato>) => Object.fromEntries(Object.entries(bs).filter(([k]) => k === alvo || k.startsWith(alvo + '~')));
  const antes = doAlvo(retrato());
  let res: { ok: boolean; texto: string };
  // Telas criadas por um novelo não carregam a página sozinhas (seria abrir um endereço sem a trava).
  miniaturas.bloqueadas++;
  try {
    const out = await runTool(nome, args, 'app');
    let texto = typeof out.output === 'string' ? out.output : JSON.stringify(out.output);
    if (trazDeFora(nome)) { c.leuDeFora = true; texto = embrulharDeFora(texto); }
    c.t = passo(c.t, { tipo: 'ferramenta', texto: out.summary || nome, ferramenta: nome });
    res = { ok: true, texto: texto.slice(0, 120000) };
  } catch (e) {
    c.t = passo(c.t, { tipo: 'erro', texto: limpo(e), ferramenta: nome });
    res = { ok: false, texto: `Erro: ${limpo(e)}` };
  } finally { miniaturas.bloqueadas--; }
  c.reg = registrar(c.reg, antes, doAlvo(retrato()));
  c.t = { ...c.t, reg: c.reg };
  salvar(c.t);
  return res;
}

/** Chamada que chega pelo servidor MCP do trama, vinda de um programa logado trabalhando como novelo. */
export async function chamadaDeNovelo(token: string, nome: string, args: Record<string, unknown>): Promise<string> {
  const c = porToken.get(token);
  // Token desconhecido nunca cai no modo sem trava.
  if (!c) throw new Error('Este trabalho de novelo já terminou ou não existe.');
  c.t = { ...c.t, usados: { ...c.t.usados, passos: c.t.usados.passos + 1 } };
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

async function executar(t0: Trabalho, contexto?: string): Promise<Trabalho> {
  const st = useTrama.getState();
  const n = st.novelos.find((x) => x.id === t0.novelo);
  const esp = st.spaces.find((s) => s.id === t0.espaco);
  const c: Ctx = { t: t0, n: n!, espaco: t0.espaco, leuDeFora: false, reg: {}, urlsLivres: urlsDoTexto(t0.pedido) };
  let token = '';
  const fim = (status: Trabalho['status'], resposta?: string) => {
    const mudou = Object.keys(c.reg).length > 0;
    const s2 = status === 'concluido' && mudou ? 'revisao' : status === 'parado' && mudou ? 'revisao' : status === 'falhou' && mudou ? 'revisao' : status;
    c.t = { ...c.t, reg: c.reg, status: s2, fim: Date.now(), ...(resposta != null ? { resposta } : {}) };
    delete c.t.pergunta;
    salvar(c.t);
    parar.delete(c.t.id); esperas.delete(c.t.id); turnoAtual.delete(c.t.id);
    if (token) porToken.delete(token);
    useFalaNovelo.getState().set(c.t.id, '');
    return c.t;
  };
  if (!n || !oficio(n.oficio)?.pronto) return fim('falhou', `${MARCA_BOT.Um} não encontrado ou ofício ainda não disponível.`);
  if (!esp) return fim('falhou', 'O espaço deste trabalho não existe mais.');
  const motor = await motorDo(n);
  if ('erro' in motor) return fim('falhou', motor.erro);
  c.t = { ...c.t, motor: motor.via === 'agente' ? motor.agente : motor.provider };
  salvar(c.t);

  const ferramentas = ferramentasDe(n);
  const sistemaExtra = sistemaDe(n, '', { id: esp.id, nome: esp.name }, hoje());
  const pedido = `${contexto ? `${contexto}\n\n` : ''}Trabalho: ${c.t.pedido}`;

  try {
    if (motor.via === 'agente') {
      token = hex32();
      porToken.set(token, c);
      const turno = 'nv-' + uid();
      turnoAtual.set(c.t.id, { id: turno, via: 'agente' });
      let fala = '';
      const solta = desktop!.agents.onDelta((id, d) => { if (id === turno) { fala += d; useFalaNovelo.getState().set(c.t.id, fala.slice(-1200)); } });
      try {
        const r = await desktop!.agents.run({ id: turno, agent: motor.agente, prompt: pedido, novelo: { token, ferramentas }, sistema: sistemaExtra });
        c.t = { ...c.t, usados: { ...c.t.usados, tokens: c.t.usados.tokens + (r.tokens ?? 0) } };
        if (r.text.trim()) c.t = passo(c.t, { tipo: 'pensou', texto: r.text.trim().slice(0, 1500) });
        return fim(parar.has(c.t.id) ? 'parado' : 'concluido', r.text.trim());
      } finally { solta(); }
    }

    let convo: ChatMsg[] = [{ role: 'user', text: pedido, shown: c.t.pedido, at: Date.now() }];
    for (;;) {
      if (parar.has(c.t.id)) return fim('parado', 'Parado pela pessoa.');
      if (c.t.usados.passos >= n.maxPassos) { c.t = passo(c.t, { tipo: 'negado', texto: `O orçamento de ${n.maxPassos} passos acabou.` }); break; }
      if (c.t.usados.tokens >= n.maxTokens) { c.t = passo(c.t, { tipo: 'negado', texto: 'O orçamento de tokens acabou.' }); break; }
      const turno = 'nv-' + uid();
      turnoAtual.set(c.t.id, { id: turno, via: 'api' });
      let fala = '';
      const solta = desktop!.ai.onDelta((id, d) => { if (id === turno) { fala += d; useFalaNovelo.getState().set(c.t.id, fala.slice(-1200)); } });
      let r;
      try { r = await desktop!.ai.chat({ id: turno, provider: motor.provider, model: motor.model, messages: convo, ferramentas, sistemaExtra }); } finally { solta(); }
      c.t = { ...c.t, usados: { passos: c.t.usados.passos + 1, tokens: c.t.usados.tokens + (r.usage.input ?? 0) + (r.usage.output ?? 0) } };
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
    return fim('concluido', 'Parei: o orçamento deste trabalho acabou. O que já foi feito está para você revisar.');
  } catch (e) {
    const m = limpo(e);
    if (/Interrompido/.test(m) || parar.has(c.t.id)) return fim('parado', 'Parado pela pessoa.');
    c.t = passo(c.t, { tipo: 'erro', texto: m });
    return fim('falhou', m);
  }
}

/** Uma linha do que a ferramenta vai fazer, para a pessoa decidir. */
function detalhe(nome: string, args: Record<string, unknown>): string {
  if (nome === 'excluir_elementos') {
    const st = useTrama.getState();
    const b = st.boards[String(args.espaco_id ?? '')];
    const ids = (Array.isArray(args.ids) ? args.ids : []).map(String);
    return ids.map((id) => { const x = b?.nodes.find((n) => n.id === id); const d = (x?.data ?? {}) as Record<string, unknown>; return String(d.title ?? d.titulo ?? d.text ?? d.label ?? id).slice(0, 60); }).join(', ');
  }
  if (nome === 'editar_codigo') return String(args.arquivo ?? '');
  if (nome === 'criar_espaco') return String(args.nome ?? '');
  try { return JSON.stringify(args).slice(0, 300); } catch { return ''; }
}

/** Aprova o trabalho: o tracejado some e tudo fica valendo (o desfazer continua guardado). */
export function aprovar(trabalhoId: string) {
  const t = useTrama.getState().trabalhos.find((x) => x.id === trabalhoId);
  if (t && t.status === 'revisao') salvar({ ...t, status: 'aprovado' });
}

/** Desfaz o trabalho inteiro. Devolve quantos itens voltaram e quantos ficaram como a pessoa deixou. */
export function desfazerTrabalho(trabalhoId: string): { ok: boolean; mantidos: number; voltou: number } {
  const st = useTrama.getState();
  const t = st.trabalhos.find((x) => x.id === trabalhoId);
  if (!t || !Object.keys(t.reg).length || t.status === 'desfeito' || t.status === 'rodando' || t.status === 'esperando') return { ok: false, mantidos: 0, voltou: 0 };
  const r = desfazer(retrato(), t.reg);
  for (const [k, b] of Object.entries(r.boards)) st.replaceBoard(k, b);
  const s = resumir(t.reg);
  salvar({ ...t, status: 'desfeito', fim: t.fim ?? Date.now() });
  return { ok: true, mantidos: r.mantidos.length, voltou: s.criados + s.mudados + s.apagados - r.mantidos.length };
}
