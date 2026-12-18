/**
 * Automações no quadro (n8n): catálogo dos passos mais usados e a conversão quadro ↔ fluxo do n8n.
 *
 * O Trama desenha e organiza a automação; quem executa é o n8n da própria pessoa (Cloud ou local).
 * Cada passo do quadro guarda o tipo do nó do n8n e os parâmetros dele, então um fluxo importado do
 * n8n volta para o n8n do mesmo jeito (ida e volta sem perder nada).
 */
import type { N8nNode, N8nWorkflow } from '../platform';
import type { ColorName, TramaEdge, TramaNode } from './types';
import type { DevData } from './dev';

export type StepGroup = 'Gatilho' | 'Mensagens' | 'Dados' | 'Lógica' | 'IA' | 'Outros';
export type StepDef = {
  key: string; type: string; v: number; label: string; group: StepGroup; color: ColorName; glyph: string;
  /** Parâmetros de partida do nó no n8n. */
  params?: Record<string, unknown>;
  /** Nome das saídas (IF tem duas). */
  outs?: string[];
  /** Sub-nó de IA: liga no agente por uma porta especial. */
  ai?: 'ai_languageModel' | 'ai_memory' | 'ai_tool';
  hint: string;
};

const uidN = () => 'n-' + Math.random().toString(36).slice(2, 9);
const uuid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`);

/** Passos que a pessoa pode colocar no quadro (os mais usados do n8n). */
export const STEPS: StepDef[] = [
  { key: 'webhook', type: 'n8n-nodes-base.webhook', v: 2, label: 'Webhook (recebe dados)', group: 'Gatilho', color: 'roxo', glyph: '⚡', params: { httpMethod: 'POST', path: 'trama-entrada', responseMode: 'onReceived' }, hint: 'Começa quando outro sistema chama o endereço do fluxo.' },
  { key: 'agenda', type: 'n8n-nodes-base.scheduleTrigger', v: 1.2, label: 'Agendamento', group: 'Gatilho', color: 'roxo', glyph: '⏰', params: { rule: { interval: [{ field: 'hours', hoursInterval: 1 }] } }, hint: 'Roda sozinho de tempos em tempos (a cada hora, todo dia às 8h…).' },
  { key: 'formulario', type: 'n8n-nodes-base.formTrigger', v: 2.2, label: 'Formulário', group: 'Gatilho', color: 'roxo', glyph: '📝', params: { formTitle: 'Novo pedido', formFields: { values: [{ fieldLabel: 'Nome', requiredField: true }, { fieldLabel: 'E-mail', fieldType: 'email' }, { fieldLabel: 'Mensagem', fieldType: 'textarea' }] } }, hint: 'O n8n cria uma página com formulário; cada envio começa o fluxo.' },
  { key: 'manual', type: 'n8n-nodes-base.manualTrigger', v: 1, label: 'Executar na mão', group: 'Gatilho', color: 'roxo', glyph: '▶', hint: 'Começa quando você clica em executar no n8n.' },
  { key: 'gmail-chegou', type: 'n8n-nodes-base.gmailTrigger', v: 1.2, label: 'Chegou e-mail (Gmail)', group: 'Gatilho', color: 'roxo', glyph: '✉', params: { pollTimes: { item: [{ mode: 'everyMinute' }] }, filters: {} }, hint: 'Começa quando chega um e-mail novo.' },
  { key: 'whatsapp', type: 'n8n-nodes-base.whatsApp', v: 1, label: 'WhatsApp (enviar)', group: 'Mensagens', color: 'verde', glyph: '◉', params: { operation: 'send', textBody: '' }, hint: 'Envia mensagem pela API oficial do WhatsApp Business (precisa de conta Meta).' },
  { key: 'telegram', type: 'n8n-nodes-base.telegram', v: 1.2, label: 'Telegram (enviar)', group: 'Mensagens', color: 'azul', glyph: '➤', params: { chatId: '', text: '' }, hint: 'Envia mensagem por um bot do Telegram.' },
  { key: 'slack', type: 'n8n-nodes-base.slack', v: 2.3, label: 'Slack (enviar)', group: 'Mensagens', color: 'rosa', glyph: '#', params: { select: 'channel', text: '' }, hint: 'Posta num canal do Slack.' },
  { key: 'discord', type: 'n8n-nodes-base.discord', v: 2, label: 'Discord (enviar)', group: 'Mensagens', color: 'roxo', glyph: '◎', params: { resource: 'message', content: '' }, hint: 'Posta num canal do Discord.' },
  { key: 'gmail', type: 'n8n-nodes-base.gmail', v: 2.1, label: 'Gmail (enviar)', group: 'Mensagens', color: 'laranja', glyph: '✉', params: { sendTo: '', subject: '', message: '' }, hint: 'Envia um e-mail pelo Gmail.' },
  { key: 'email', type: 'n8n-nodes-base.emailSend', v: 2.1, label: 'E-mail (SMTP)', group: 'Mensagens', color: 'laranja', glyph: '@', params: { toEmail: '', subject: '', emailFormat: 'text', text: '' }, hint: 'Envia e-mail por qualquer servidor SMTP.' },
  { key: 'planilha', type: 'n8n-nodes-base.googleSheets', v: 4.5, label: 'Google Planilhas', group: 'Dados', color: 'verde', glyph: '▦', params: { operation: 'append' }, hint: 'Adiciona ou lê linhas de uma planilha.' },
  { key: 'notion', type: 'n8n-nodes-base.notion', v: 2.2, label: 'Notion', group: 'Dados', color: 'cinza', glyph: 'N', params: { resource: 'databasePage', operation: 'create' }, hint: 'Cria ou atualiza páginas numa base do Notion.' },
  { key: 'clickup', type: 'n8n-nodes-base.clickUp', v: 1, label: 'ClickUp', group: 'Dados', color: 'roxo', glyph: '✓', params: { operation: 'create' }, hint: 'Cria tarefa no ClickUp.' },
  { key: 'http', type: 'n8n-nodes-base.httpRequest', v: 4.2, label: 'Chamar API (HTTP)', group: 'Dados', color: 'azul', glyph: '{}', params: { method: 'GET', url: 'https://', options: {} }, hint: 'Chama qualquer API da internet.' },
  { key: 'campos', type: 'n8n-nodes-base.set', v: 3.4, label: 'Ajustar campos', group: 'Dados', color: 'azul', glyph: '✎', params: { assignments: { assignments: [] }, options: {} }, hint: 'Cria, renomeia ou limpa campos dos dados.' },
  { key: 'se', type: 'n8n-nodes-base.if', v: 2.2, label: 'Se (condição)', group: 'Lógica', color: 'amarelo', glyph: '◇', outs: ['Sim', 'Não'], params: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, conditions: [], combinator: 'and' }, options: {} }, hint: 'Separa o caminho: Sim de um lado, Não do outro.' },
  { key: 'esperar', type: 'n8n-nodes-base.wait', v: 1.1, label: 'Esperar', group: 'Lógica', color: 'amarelo', glyph: '⏸', params: { amount: 1, unit: 'hours' }, hint: 'Espera um tempo antes do próximo passo.' },
  { key: 'juntar', type: 'n8n-nodes-base.merge', v: 3, label: 'Juntar caminhos', group: 'Lógica', color: 'amarelo', glyph: '⋈', params: {}, hint: 'Junta dois caminhos em um.' },
  { key: 'codigo', type: 'n8n-nodes-base.code', v: 2, label: 'Código (JavaScript)', group: 'Lógica', color: 'cinza', glyph: '</>', params: { jsCode: '// Os dados chegam em $input.all()\nreturn $input.all();' }, hint: 'Um trecho de código para o que não tem passo pronto.' },
  { key: 'responder', type: 'n8n-nodes-base.respondToWebhook', v: 1.1, label: 'Responder ao webhook', group: 'Lógica', color: 'amarelo', glyph: '↩', params: { options: {} }, hint: 'Devolve uma resposta para quem chamou o webhook.' },
  { key: 'agente', type: '@n8n/n8n-nodes-langchain.agent', v: 1.7, label: 'Agente de IA', group: 'IA', color: 'laranja', glyph: '✳', params: { options: {} }, hint: 'Um agente que lê, decide e responde. Ligue um modelo nele.' },
  { key: 'claude', type: '@n8n/n8n-nodes-langchain.lmChatAnthropic', v: 1.3, label: 'Modelo Claude', group: 'IA', color: 'laranja', glyph: '✳', ai: 'ai_languageModel', params: { options: {} }, hint: 'O modelo que o agente usa (chave da Anthropic no n8n).' },
  { key: 'memoria', type: '@n8n/n8n-nodes-langchain.memoryBufferWindow', v: 1.3, label: 'Memória da conversa', group: 'IA', color: 'laranja', glyph: '◌', ai: 'ai_memory', params: {}, hint: 'O agente lembra as últimas mensagens.' },
];
export const STEP_GROUPS: StepGroup[] = ['Gatilho', 'Mensagens', 'Dados', 'Lógica', 'IA', 'Outros'];
export const stepByKey = (k: string) => STEPS.find((s) => s.key === k);
export const stepByType = (t: string) => STEPS.find((s) => s.type === t);
export const isTrigger = (t: string) => /trigger$/i.test(t) || t === 'n8n-nodes-base.webhook' || /Trigger$/.test(t);

/** Nome bonito para tipos fora do catálogo: "n8n-nodes-base.hubspot" → "Hubspot". */
export function typeLabel(t: string) {
  const s = stepByType(t);
  if (s) return s.label;
  const raw = t.split('.').pop() ?? t;
  return raw.replace(/Trigger$/, ' (gatilho)').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
}
export const metaOf = (t: string) => {
  const s = stepByType(t);
  return s ?? { glyph: isTrigger(t) ? '⚡' : '◆', color: (isTrigger(t) ? 'roxo' : 'cinza') as ColorName, group: (isTrigger(t) ? 'Gatilho' : 'Outros') as StepGroup, hint: '', outs: undefined, ai: /langchain\.(lm|model)/i.test(t) ? 'ai_languageModel' as const : /langchain\.memory/i.test(t) ? 'ai_memory' as const : /langchain\.tool/i.test(t) ? 'ai_tool' as const : undefined };
};

export type StepData = { type: string; v: number; params: Record<string, unknown>; webhookId?: string; creds?: unknown; disabled?: boolean };

/** Dados de um passo novo (elemento "passo" do quadro). */
export function newStep(key: string): DevData {
  const s = stepByKey(key) ?? STEPS[0];
  return {
    kind: 'passo', title: s.label.replace(/ \(.*\)$/, ''), color: s.color,
    step: { type: s.type, v: s.v, params: structuredClone(s.params ?? {}), ...(s.type === 'n8n-nodes-base.webhook' || s.type === 'n8n-nodes-base.formTrigger' ? { webhookId: uuid() } : {}) },
  };
}

/** Resumo de uma linha do que o passo faz, para mostrar no card. */
export function stepSummary(st?: StepData): string {
  if (!st) return '';
  const p = st.params ?? {};
  const g = (k: string) => (typeof p[k] === 'string' && p[k] ? plainExpr(String(p[k])) : '');
  if (st.type.endsWith('.webhook')) return `${g('httpMethod') || 'GET'} /${g('path')}`;
  if (st.type.endsWith('.scheduleTrigger')) {
    const it = ((p.rule as { interval?: Record<string, unknown>[] })?.interval ?? [])[0] ?? {};
    const f = String(it.field ?? 'days');
    return f === 'hours' ? `A cada ${it.hoursInterval ?? 1} h` : f === 'minutes' ? `A cada ${it.minutesInterval ?? 5} min` : f === 'weeks' ? 'Toda semana' : f === 'cronExpression' ? String(it.expression ?? 'cron') : `Todo dia${it.triggerAtHour != null ? ` às ${it.triggerAtHour}h` : ''}`;
  }
  if (st.type.endsWith('.formTrigger')) return g('formTitle');
  if (st.type.endsWith('.httpRequest')) return `${g('method') || 'GET'} ${g('url').replace(/^https?:\/\//, '')}`;
  if (st.type.endsWith('.wait')) return `${p.amount ?? 1} ${({ seconds: 's', minutes: 'min', hours: 'h', days: 'dia(s)' } as Record<string, string>)[String(p.unit)] ?? String(p.unit ?? '')}`;
  if (st.type.endsWith('.telegram') || st.type.endsWith('.slack')) return g('text');
  if (st.type.endsWith('.discord')) return g('content');
  if (st.type.endsWith('.whatsApp')) return g('textBody');
  if (st.type.endsWith('.gmail')) return g('subject') || g('sendTo');
  if (st.type.endsWith('.emailSend')) return g('subject') || g('toEmail');
  if (st.type.endsWith('.code')) return (g('jsCode').split('\n').find((l) => l.trim() && !l.trim().startsWith('//')) ?? '').trim();
  if (st.type.endsWith('.agent')) return g('text') || (typeof (p.options as Record<string, unknown>)?.systemMessage === 'string' ? String((p.options as Record<string, unknown>).systemMessage) : '');
  if (p.operation) return String(p.operation);
  return '';
}

/* ---------- n8n → quadro ---------- */

/** O JSON parece um fluxo (ou nós copiados) do n8n? */
export function isN8nJson(v: unknown): v is N8nWorkflow {
  const o = v as N8nWorkflow;
  return !!o && typeof o === 'object' && Array.isArray(o.nodes) && o.nodes.some((n) => n && typeof n.type === 'string' && /n8n-nodes|langchain/.test(n.type)) && typeof (o.connections ?? {}) === 'object';
}

/** Desenha um fluxo do n8n no quadro: um passo por nó, ligações iguais às do n8n. */
export function n8nToBoard(wf: N8nWorkflow, at: { x: number; y: number }, extra: Partial<DevData> = {}) {
  const nodes: TramaNode[] = [];
  const edges: TramaEdge[] = [];
  const real = wf.nodes.filter((n) => n.type !== 'n8n-nodes-base.stickyNote');
  if (!real.length) return { nodes, edges, trigger: undefined as string | undefined };
  const xs = real.map((n) => n.position?.[0] ?? 0), ys = real.map((n) => n.position?.[1] ?? 0);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  // O n8n usa ~200 px entre nós; no quadro os cards são maiores, então espaça um pouco mais.
  const SX = 1.45, SY = 1.25;
  const idOf = new Map<string, string>();
  for (const n of real) {
    const id = uidN();
    idOf.set(n.name, id);
    const m = metaOf(n.type);
    nodes.push({
      id, type: 'dev', position: { x: at.x + ((n.position?.[0] ?? 0) - minX) * SX, y: at.y + ((n.position?.[1] ?? 0) - minY) * SY }, width: 230, height: 92,
      data: { kind: 'passo', title: n.name, color: m.color, ...(n.notes ? { sub: n.notes.slice(0, 120) } : {}), step: { type: n.type, v: n.typeVersion, params: n.parameters ?? {}, ...(n.webhookId ? { webhookId: n.webhookId } : {}), ...(n.credentials ? { creds: n.credentials } : {}), ...(n.disabled ? { disabled: true } : {}) }, ...extra } as DevData,
    } as TramaNode);
  }
  for (const [from, outs] of Object.entries(wf.connections ?? {})) {
    const src = idOf.get(from);
    if (!src) continue;
    for (const [kind, ports] of Object.entries(outs ?? {})) {
      (ports ?? []).forEach((targets, port) => {
        for (const t of targets ?? []) {
          const dst = idOf.get(t.node);
          if (!dst) continue;
          const def = metaOf(real.find((n) => n.name === from)?.type ?? '');
          const label = kind !== 'main' ? 'IA' : def.outs?.[port] ?? (port > 0 ? `Saída ${port + 1}` : undefined);
          edges.push({
            id: uidN(), source: src, target: dst, sourceHandle: kind !== 'main' ? 't' : 'r', targetHandle: kind !== 'main' ? 'b' : 'l', type: 'flow',
            data: { ...(label ? { label, tag: 'pill' } : {}), ...(port ? { port } : {}), ...(kind !== 'main' ? { dashed: true, color: 'laranja' } : {}) } as TramaEdge['data'],
          });
        }
      });
    }
  }
  const trig = real.find((n) => isTrigger(n.type));
  return { nodes, edges, trigger: trig ? idOf.get(trig.name) : nodes[0]?.id };
}

/* ---------- quadro → n8n ---------- */

/** Passos ligados ao passo dado (o fluxo inteiro, seguindo as ligações nos dois sentidos). */
export function flowOf(startId: string, nodes: TramaNode[], edges: TramaEdge[]) {
  const isStep = (n?: TramaNode) => n?.type === 'dev' && (n.data as DevData).kind === 'passo';
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const seen = new Set<string>([startId]);
  const queue = [startId];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const e of edges) {
      const other = e.source === cur ? e.target : e.target === cur ? e.source : null;
      if (other && !seen.has(other) && isStep(byId.get(other))) { seen.add(other); queue.push(other); }
    }
  }
  const steps = nodes.filter((n) => seen.has(n.id) && isStep(n));
  return { steps, edges: edges.filter((e) => seen.has(e.source) && seen.has(e.target)) };
}

/** Texto com {{ … }} vira expressão do n8n (precisa começar com "="). */
function exprs<T>(v: T): T {
  if (typeof v === 'string') return (v.includes('{{') && !v.startsWith('=') ? `=${v}` : v) as T;
  if (Array.isArray(v)) return v.map(exprs) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, k === 'jsCode' ? x : exprs(x)])) as T;
  return v;
}
/** Tira o "=" das expressões para mostrar e editar. */
export const plainExpr = (v: string) => (v.startsWith('=') && v.includes('{{') ? v.slice(1) : v);

/** Converte os passos do quadro num fluxo do n8n (o que vai para a API ou para colar no editor). */
export function boardToN8n(name: string, steps: TramaNode[], edges: TramaEdge[]): N8nWorkflow {
  const used = new Set<string>();
  const nameOf = new Map<string, string>();
  for (const n of steps) {
    const base = ((n.data as DevData).title || typeLabel((n.data as DevData).step?.type ?? '')).trim().slice(0, 100) || 'Passo';
    let nm = base, i = 2;
    while (used.has(nm)) nm = `${base} ${i++}`; // o n8n exige nomes únicos
    used.add(nm); nameOf.set(n.id, nm);
  }
  const minX = Math.min(...steps.map((n) => n.position.x)), minY = Math.min(...steps.map((n) => n.position.y));
  const nodes: N8nNode[] = steps.map((n) => {
    const d = n.data as DevData;
    const st = d.step!;
    return {
      id: uuid(), name: nameOf.get(n.id)!, type: st.type, typeVersion: st.v,
      position: [Math.round(240 + (n.position.x - minX) / 1.45), Math.round(300 + (n.position.y - minY) / 1.25)],
      parameters: exprs(st.params ?? {}),
      ...(st.webhookId ? { webhookId: st.webhookId } : {}), ...(st.creds ? { credentials: st.creds } : {}), ...(st.disabled ? { disabled: true } : {}),
      ...(d.sub ? { notes: d.sub } : {}),
    };
  });
  const connections: N8nWorkflow['connections'] = {};
  const byId = new Map(steps.map((n) => [n.id, n]));
  for (const e of edges) {
    const a = byId.get(e.source), b = byId.get(e.target);
    if (!a || !b) continue;
    const ta = (a.data as DevData).step!.type, tb = (b.data as DevData).step!.type;
    // Modelo/memória de IA ligado ao agente (em qualquer direção): porta especial, do sub-nó para o agente.
    const subA = metaOf(ta).ai, subB = metaOf(tb).ai;
    const [from, to, kind] = subA ? [a, b, subA] : subB ? [b, a, subB] : [a, b, 'main'];
    const label = (e.data?.label ?? '').trim().toLowerCase();
    const port = kind !== 'main' ? 0 : e.data?.port ?? (/^(n[aã]o|false|falso|sen[aã]o)$/.test(label) ? 1 : 0);
    const src = nameOf.get(from.id)!;
    connections[src] ??= {};
    const list = (connections[src][kind] ??= []);
    while (list.length <= port) list.push([]);
    list[port].push({ node: nameOf.get(to.id)!, type: kind, index: 0 });
  }
  return { name, nodes, connections, settings: { executionOrder: 'v1' } };
}

/** Caminho do webhook do fluxo (para "Executar agora"). */
export function webhookPath(steps: TramaNode[]) {
  const w = steps.map((n) => (n.data as DevData).step).find((s) => s?.type === 'n8n-nodes-base.webhook');
  return w ? String(w.params?.path ?? w.webhookId ?? '') : '';
}
