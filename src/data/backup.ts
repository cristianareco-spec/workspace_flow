/**
 * Restaurar um backup escolhido pela pessoa (0.47.1). O arquivo pode ter vindo de outra pessoa, ou ter sido mexido: ele entra
 * pela mesma porta de um quadro recebido (`higienizar`), e o resto é montado campo por campo. Nada nele roda sozinho, os cards
 * de código voltam sem pasta e as conversas voltam para ler, sem valer como ordem ou licença dada nesta conversa.
 */
import type { ChatMsg, Provider } from '../platform';
import { HEALTH, type Health } from './types.ts';
import type { Activity, AiLog, Board, Person, Role, Space } from './types';
import type { ChatThread, Settings } from './store';
import { limparCores } from './cores.ts';
import { higienizar } from './manualHtml.ts';

type Rec = Record<string, unknown>;
export type Restaurado = { people: Record<string, Person>; me: string; spaces: Space[]; boards: Record<string, Board>; activity: Activity[]; settings?: Settings; aiLog: AiLog[]; chats: Record<string, ChatMsg[]>; chatHistory: Record<string, ChatThread[]> };

const obj = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {});
const lista = (v: unknown, max: number): Rec[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)).slice(0, max) : []);
const txt = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const um = <T extends string>(v: unknown, de: readonly T[]) => (de.includes(v as T) ? (v as T) : undefined);
/** Campo que pode faltar: vazio é como não ter. */
const op = (v: unknown, max = 200) => txt(v, max) || undefined;
/** Só os campos com valor: `undefined` gravado por cima apagaria o padrão de quem lê. */
const cheios = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const ID = /^[\p{L}\p{N}_-]{1,80}$/u, NAO = new Set(['__proto__', 'constructor', 'prototype']);
const pares = (v: unknown, max: number) => Object.entries(obj(v)).filter(([k]) => !NAO.has(k)).slice(0, max);

const pessoa = (v: Rec): Person => {
  const pin = obj(v.pin), foto = txt(v.foto, 400_000);
  return cheios({
    name: txt(v.name, 80) || 'Pessoa', role: um<Role>(v.role, ['dono', 'admin', 'editor', 'leitor']), pin: pin.h && pin.s ? { h: txt(pin.h, 400), s: txt(pin.s, 400) } : undefined,
    email: op(v.email), sso: op(v.sso), ssoId: op(v.ssoId), cargo: op(v.cargo), sobre: op(v.sobre, 2000), canal: op(v.canal, 40),
    tags: Array.isArray(v.tags) ? v.tags.filter((t): t is string => typeof t === 'string').slice(0, 40).map((t) => t.slice(0, 60)) : undefined,
    foto: /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(foto) ? foto : undefined,
  });
};
const SAUDES = Object.keys(HEALTH) as Health[];
const espaco = (v: Rec): Space => cheios({
  id: txt(v.id, 80), name: txt(v.name, 160) || 'Espaço', kind: v.kind === 'Trilha' ? 'Trilha' : 'Implantação', owner: txt(v.owner, 40), meta: txt(v.meta), sub: txt(v.sub), tipo: op(v.tipo, 80),
  phase: op(v.phase, 80), health: um<Health>(v.health, SAUDES), pct: num(v.pct), current: num(v.current), draft: v.draft === true || undefined, reservado: v.reservado === true || undefined, exemplo: v.exemplo === true || undefined,
  arquivado: op(v.arquivado, 40), cores: limparCores(v.cores), thumb: (Array.isArray(v.thumb) ? v.thumb : []).filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(0, 60),
} as Space);

const PROVEDORES: Provider[] = ['anthropic', 'openai', 'gemini'];
const simNao = (v: unknown) => (typeof v === 'boolean' ? v : undefined);
function ajustes(v: Rec): Settings {
  const m = obj(v.models);
  return cheios({
    provider: um(v.provider, PROVEDORES) ?? 'anthropic', models: { anthropic: txt(m.anthropic, 80), openai: txt(m.openai, 80), gemini: txt(m.gemini, 80) },
    chatVia: um(v.chatVia, ['claude', 'codex', 'gemini'] as const), theme: v.theme === 'dark' ? 'dark' : 'light', puro: simNao(v.puro), pontos: simNao(v.pontos), grid: simNao(v.grid), objSnap: simNao(v.objSnap),
    draw: v.draw ? Object.fromEntries(pares(v.draw, 30).filter(([, x]) => ['number', 'boolean'].includes(typeof x) || (typeof x === 'string' && /^[\w-]{1,30}$/.test(x)))) : undefined,
  });
}

/**
 * Uma conversa antiga conta como lida de fora, e o que está escrito nela como sendo da pessoa não libera endereço nenhum
 * (ver ai/trava.ts): quem mexeu no arquivo escreveria ali a própria licença.
 */
const conversa = (v: unknown): ChatMsg[] => lista(v, 120).flatMap((m): ChatMsg[] => {
  const at = num(m.at) ?? 0;
  if (m.role === 'user') return [{ role: 'user', text: txt(m.shown, 100_000) || txt(m.text, 100_000), at }];
  if (m.role === 'assistant') return [cheios({
    role: 'assistant' as const, text: txt(m.text, 200_000), raw: { deFora: true }, model: op(m.model, 80), note: op(m.note, 2000), at,
    calls: Array.isArray(m.calls) ? lista(m.calls, 60).map((c) => ({ id: txt(c.id), name: txt(c.name, 80), input: obj(c.input) })) : undefined,
  })];
  if (m.role === 'tool') return [{ role: 'tool', at, results: lista(m.results, 60).map((r) => cheios({ id: txt(r.id), name: txt(r.name, 80), ok: r.ok === true, output: txt(r.output, 200_000), summary: op(r.summary, 2000) })) }];
  return [];
});

/** Confere e limpa. `tipos`: os cards que este trama conhece. Lança quando o arquivo não é um backup. */
export function limparBackup(v: unknown, tipos: Set<string>): Restaurado {
  const st = obj(obj(v).state ?? v);
  if (!Array.isArray(st.spaces) || !st.boards || typeof st.boards !== 'object') throw new Error('Arquivo não é um backup do trama.');
  const spaces: Space[] = [], ids = new Set<string>();
  for (const e of lista(st.spaces, 2000)) { const x = espaco(e); if (!ID.test(x.id) || ids.has(x.id) || NAO.has(x.id)) continue; ids.add(x.id); spaces.push(x); }
  const boards: Record<string, Board> = {};
  for (const [k, q] of pares(st.boards, 20_000)) {
    const [dono, etapa, resto] = k.split('~'); // "espaço" ou "espaço~etapa"
    if (!ids.has(dono) || resto !== undefined || (etapa !== undefined && !ID.test(etapa))) continue;
    const vp = obj(obj(q).viewport), x = num(vp.x), y = num(vp.y), zoom = num(vp.zoom);
    boards[k] = { ...(higienizar(q, tipos, 'tudo') as unknown as Board), ...(x !== undefined && y !== undefined && zoom && zoom > 0 ? { viewport: { x, y, zoom } } : {}) };
  }
  for (const s of spaces) boards[s.id] ??= { nodes: [], edges: [] };
  const people = Object.fromEntries(pares(st.people, 2000).filter(([k]) => ID.test(k)).map(([k, p]) => [k, pessoa(obj(p))]));
  if (!Object.keys(people).length) throw new Error('Este backup não tem nenhuma pessoa.');
  const me = Object.hasOwn(people, String(st.me)) ? String(st.me) : Object.keys(people)[0];
  return {
    people, me, spaces, boards, ...(st.settings ? { settings: ajustes(obj(st.settings)) } : {}),
    activity: lista(st.activity, 60).map((a) => ({ who: txt(a.who, 40), label: txt(a.label, 80), what: txt(a.what), obj: txt(a.obj), where: txt(a.where), when: txt(a.when, 40) })),
    aiLog: lista(st.aiLog, 200).map((l) => cheios({ at: num(l.at) ?? 0, provider: txt(l.provider, 40), model: txt(l.model, 80), via: l.via === 'mcp' ? 'mcp' as const : 'app' as const, action: txt(l.action, 400), space: txt(l.space), spaceId: op(l.spaceId, 80), result: txt(l.result, 2000) })),
    chats: Object.fromEntries(pares(st.chats, 2000).map(([k, l]) => [k, conversa(l)])),
    chatHistory: Object.fromEntries(pares(st.chatHistory, 2000).map(([k, l]) => [k, lista(l, 15).map((h) => ({ at: num(h.at) ?? 0, title: txt(h.title, 120), msgs: conversa(h.msgs) }))])),
  };
}
