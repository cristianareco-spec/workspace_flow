import { useTrama } from '../data/store';
import { COLORS, SHAPES, type Board, type PhaseData, type SpaceKind, type StepData, type TramaEdge, type TramaNode } from '../data/types';
import { desktop } from '../platform';
import { stepBoardKey } from '../screens/canvas/context';
import { pdfText } from '../screens/canvas/pdf';
import { handles, layoutMap, normalizeMap } from './map';
import { live } from './live';
import { newNote, newTab, useLiveView } from '../screens/canvas/web';
import { ROOM_SCALE, type Hotspot, type LanesData, type TableField, type WebData, type WebTab } from '../data/types';
import { TECH_ICONS } from '../data/techIcons';
import { autoLayout, LAYOUTS, type LayoutMode } from './autolayout';

/**
 * Executa as ferramentas que a IA usa (chat do app e servidor MCP). As definições ficam em electron/tools.cjs.
 * Tudo é gravado no armazenamento do app; o quadro aberto recarrega e a pessoa pode desfazer.
 */
export type ToolResult = { output: unknown; summary: string };
type Via = 'app' | 'mcp';

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const eid = () => 'e-' + Math.random().toString(36).slice(2, 9);
type Rec = Record<string, unknown>;
const str = (v: unknown) => (v == null ? undefined : String(v));
const num = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));

const KIND_IN: Record<string, TramaNode['type']> = {
  etapa: 'step', decisao: 'decision', marco: 'milestone', nota: 'note', texto: 'text', forma: 'shape', seta: 'line', checklist: 'checklist', link: 'link', fase: 'phase', tela: 'web',
  tabela: 'table', raias: 'lanes', comodo: 'room', abertura: 'opening',
};
/* Estilos de desenho: nomes da IA ↔ dados do quadro. */
const HEAD_IN: Record<string, string> = { nenhuma: 'none', seta: 'arrow', triangulo: 'triangle', ponto: 'dot', barra: 'bar', losango: 'diamond' };
const FILL_IN: Record<string, string> = { nenhum: 'none', solido: 'solid', hachura: 'hachure', hachura_cruzada: 'cross-hatch', pontos: 'dots', zigue_zague: 'zigzag' };
const WIDTH_IN: Record<string, number> = { fino: 1, medio: 2, grosso: 4 };
const DASH_IN: Record<string, string> = { continuo: 'solid', tracejado: 'dashed', pontilhado: 'dotted' };
const FONT_IN: Record<string, string> = { normal: 'sans', mao: 'hand', codigo: 'mono' };
const ALIGN_IN: Record<string, string> = { esquerda: 'left', centro: 'center', direita: 'right' };
const LSHAPE_IN: Record<string, string> = { reta: 'straight', curva: 'curve', cotovelo: 'elbow' };
const flipMap = (m: Record<string, string | number>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [String(v), k]));
const HEAD_OUT = flipMap(HEAD_IN), FILL_OUT = flipMap(FILL_IN), WIDTH_OUT = flipMap(WIDTH_IN), DASH_OUT = flipMap(DASH_IN), FONT_OUT = flipMap(FONT_IN), ALIGN_OUT = flipMap(ALIGN_IN), LSHAPE_OUT = flipMap(LSHAPE_IN);
const INKS = ['tinta', 'acento', ...COLORS];
const LINE_PAD = 18;
/** Caixa e pontos relativos de uma seta a partir de pontos absolutos. */
function lineBox(abs: [number, number][]) {
  const xs = abs.map((p) => p[0]), ys = abs.map((p) => p[1]);
  const x0 = Math.min(...xs) - LINE_PAD, y0 = Math.min(...ys) - LINE_PAD;
  return { x: x0, y: y0, w: Math.round(Math.max(...xs) - x0 + LINE_PAD), h: Math.round(Math.max(...ys) - y0 + LINE_PAD), points: abs.map(([x, y]) => [+(x - x0).toFixed(1), +(y - y0).toFixed(1)] as [number, number]) };
}
/** Ponto na borda da caixa b, na direção do ponto alvo. */
function edgePoint(b: { x: number; y: number; w: number; h: number }, to: { x: number; y: number }, gap = 6): [number, number] {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const dx = to.x - cx, dy = to.y - cy;
  if (!dx && !dy) return [cx, cy];
  const s = Math.min(Math.abs((b.w / 2 + gap) / (dx || 1e-9)), Math.abs((b.h / 2 + gap) / (dy || 1e-9)));
  return [+(cx + dx * s).toFixed(1), +(cy + dy * s).toFixed(1)];
}
const KIND_OUT: Record<string, string> = Object.fromEntries(Object.entries(KIND_IN).map(([k, v]) => [v, k]));
Object.assign(KIND_OUT, { doc: 'documento', image: 'imagem', media: 'video', draw: 'rascunho' });
const STATUS_IN: Record<string, string> = { pendente: 'pending', revisao: 'review', pronta: 'ok' };
const STATUS_OUT: Record<string, string> = { pending: 'pendente', review: 'revisao', ok: 'pronta' };
const STATE_IN: Record<string, string> = { concluida: 'done', ativa: 'active', proxima: 'next' };
const STATE_OUT: Record<string, string> = { done: 'concluida', active: 'ativa', next: 'proxima' };
const DEFAULT_SIZE: Record<string, { w: number; h: number }> = {
  step: { w: 280, h: 104 }, decision: { w: 240, h: 84 }, milestone: { w: 200, h: 32 }, note: { w: 280, h: 120 }, text: { w: 240, h: 36 },
  shape: { w: 170, h: 88 }, line: { w: 200, h: 40 }, checklist: { w: 280, h: 150 }, link: { w: 260, h: 64 }, phase: { w: 1000, h: 880 },
  doc: { w: 280, h: 170 }, image: { w: 220, h: 150 }, media: { w: 280, h: 180 }, draw: { w: 100, h: 100 }, web: { w: 480, h: 380 },
  table: { w: 240, h: 110 }, lanes: { w: 1100, h: 454 }, room: { w: 200, h: 150 }, opening: { w: 40, h: 40 },
};
/** Altura de uma tabela pelo número de campos. */
const tableH = (n: number) => 46 + Math.max(1, n) * 25;

/* ---------- Quadro: onde está, ler, gravar ---------- */
function target(args: Rec) {
  const st = useTrama.getState();
  const spaceId = String(args.espaco_id ?? '');
  const space = st.spaces.find((s) => s.id === spaceId);
  if (!space) throw new Error(`Espaço "${spaceId}" não encontrado. Use listar_espacos.`);
  const stepId = str(args.etapa_id);
  let step: TramaNode | undefined;
  if (stepId) {
    live.flush.get(spaceId)?.();
    step = useTrama.getState().boards[spaceId]?.nodes.find((n) => n.id === stepId && n.type === 'step');
    if (!step) throw new Error(`Etapa "${stepId}" não encontrada no mapa principal do espaço.`);
  }
  const key = stepId ? stepBoardKey(spaceId, stepId) : spaceId;
  live.flush.get(key)?.();
  const board: Board = useTrama.getState().boards[key] ?? { nodes: [], edges: [] };
  return { space, key, step, board: { nodes: [...board.nodes], edges: [...board.edges] } };
}

function save(key: string, board: { nodes: TramaNode[]; edges: TramaEdge[] }) {
  useTrama.getState().replaceBoard(key, board);
}

function logAction(via: Via, action: string, space: { id: string; name: string }) {
  const st = useTrama.getState();
  const s = st.settings;
  st.logAi({ at: Date.now() + Math.random(), provider: via === 'mcp' ? 'mcp' : s.provider, model: via === 'mcp' ? 'Claude Desktop' : s.models[s.provider] || '', via, action, space: space.name, spaceId: space.id, result: 'Feito' });
}

const absOf = (n: TramaNode, all: TramaNode[]) => {
  const p = n.parentId ? all.find((x) => x.id === n.parentId) : undefined;
  return { x: n.position.x + (p?.position.x ?? 0), y: n.position.y + (p?.position.y ?? 0) };
};
const sizeOf = (n: TramaNode) => {
  const d = n.data as Rec;
  if (n.type === 'phase') return { w: Number(d.w) || 1000, h: Number(d.h) || 880 };
  const def = DEFAULT_SIZE[n.type!] ?? { w: 240, h: 100 };
  return { w: n.width ?? n.measured?.width ?? def.w, h: n.height ?? n.measured?.height ?? def.h };
};

function describe(n: TramaNode, all: TramaNode[]) {
  const d = n.data as Rec;
  const a = absOf(n, all);
  const sz = sizeOf(n);
  const out: Rec = { id: n.id, tipo: KIND_OUT[n.type!] ?? n.type, x: Math.round(a.x), y: Math.round(a.y), largura: Math.round(sz.w), altura: Math.round(sz.h) };
  if (n.parentId) out.fase = n.parentId;
  if (d.title != null) out.titulo = d.title;
  if (d.text != null) out.texto = d.text;
  if (d.body) out.conteudo = d.body;
  if (d.color) out.cor = d.color;
  if (d.shape) out.forma = d.shape;
  if (d.size) out.tamanho = d.size;
  if (d.sketch) out.traco_a_mao = true;
  if (d.ink) out.traco = d.ink;
  if (d.fill) out.preenchimento = FILL_OUT[String(d.fill)];
  if (d.strokeWidth) out.espessura = WIDTH_OUT[String(d.strokeWidth)];
  if (d.strokeStyle && d.strokeStyle !== 'solid') out.estilo_traco = DASH_OUT[String(d.strokeStyle)];
  if (d.rough) out.rugosidade = d.rough;
  if (d.edges) out.cantos = d.edges === 'sharp' ? 'retos' : 'arredondados';
  if (d.opacity != null && Number(d.opacity) < 100) out.opacidade = d.opacity;
  if (d.font && d.font !== 'sans') out.fonte = FONT_OUT[String(d.font)];
  if (d.align) out.alinhamento = ALIGN_OUT[String(d.align)];
  if (d.locked) out.travado = true;
  if (d.group) out.grupo = d.group;
  if (n.type === 'line') {
    delete out.forma;
    out.pontos = ((d.points as [number, number][]) ?? []).map(([x, y]) => [Math.round(x + a.x), Math.round(y + a.y)]);
    out.ponta_inicio = HEAD_OUT[String(d.start ?? 'none')];
    out.ponta_fim = HEAD_OUT[String(d.end ?? 'arrow')];
    if (d.shape) out.formato_seta = LSHAPE_OUT[String(d.shape)];
  }
  if (d.minutes != null) out.minutos = d.minutes;
  if (d.owner) out.responsavel = useTrama.getState().people[String(d.owner)]?.name ?? d.owner;
  if (d.status) out.status = STATUS_OUT[String(d.status)] ?? d.status;
  if (d.date) out.data = d.date;
  if (d.label) out.rotulo = d.label;
  if (n.type === 'phase') out.estado = STATE_OUT[String(d.state)] ?? d.state;
  if (Array.isArray(d.items)) out.itens = (d.items as { t: string; done: boolean }[]).map((i) => ({ texto: i.t, feito: i.done }));
  if (d.url && !String(d.url).startsWith('data:')) out.url = d.url;
  if (n.type === 'doc') out.paginas = d.pages;
  if (Array.isArray(d.attachments) && d.attachments.length) out.anexos = (d.attachments as { title: string; ref?: string }[]).map((x) => ({ titulo: x.title, id: x.ref }));
  if (d.draft) out.rascunho = true;
  if (d.icon) out.icone = d.icon;
  if (d.sub) out.detalhe = d.sub;
  if (n.type === 'table') { out.campos = ((d.fields as TableField[]) ?? []).map((f) => ({ nome: f.n, ...(f.t ? { tipo: f.t } : {}), ...(f.k ? { chave: f.k } : {}) })); if (d.note) out.nota = d.note; }
  if (n.type === 'lanes') { out.raias = d.lanes; if (d.vertical) out.vertical = true; }
  if (n.type === 'room') {
    const sc = Number(d.scale) || ROOM_SCALE;
    out.nome = d.name; out.piso = d.floor ?? 'nenhum'; out.escala = sc;
    out.largura_m = +(sz.w / sc).toFixed(2); out.altura_m = +(sz.h / sc).toFixed(2); out.area_m2 = +((sz.w / sc) * (sz.h / sc)).toFixed(2);
  }
  if (n.type === 'opening') { out.tipo_abertura = d.kind; out.rotacao = d.rot ?? 0; if (d.flip) out.inverter = true; }
  if (n.type === 'web') {
    const w = d as unknown as WebData;
    out.aba_ativa = w.active ?? 0;
    out.abas = (w.tabs ?? []).map((t, i) => ({ aba: i, titulo: t.title, url: t.url, explicacoes: notesOut(t.notes ?? []) }));
  }
  return out;
}

/* ---------- Converter propriedades da IA em dados do quadro ---------- */
function person(v: unknown) {
  const st = useTrama.getState();
  const s = str(v)?.trim();
  if (!s) return st.me;
  if (st.people[s.toUpperCase()]) return s.toUpperCase();
  const hit = Object.entries(st.people).find(([, p]) => p.name.toLowerCase() === s.toLowerCase() || p.name.toLowerCase().startsWith(s.toLowerCase()));
  return hit ? hit[0] : st.addPerson(s);
}

function dataFrom(type: string, p: Rec, base: Rec = {}): Rec {
  const d: Rec = { ...base };
  const set = (k: string, v: unknown) => { if (v !== undefined) d[k] = v; };
  const color = str(p.cor);
  if (color && (COLORS as readonly string[]).includes(color)) d.color = color;
  if (p.tamanho && ['s', 'm', 'l', 'xl'].includes(String(p.tamanho))) d.size = p.tamanho;
  // Estilo de desenho (formas, setas, textos, notas e rascunhos).
  const ink = str(p.traco);
  if (ink && INKS.includes(ink) && type !== 'note') d.ink = ink;
  if (p.espessura && WIDTH_IN[String(p.espessura)]) { d.strokeWidth = WIDTH_IN[String(p.espessura)]; delete d.stroke; }
  if (p.estilo_traco && DASH_IN[String(p.estilo_traco)]) d.strokeStyle = DASH_IN[String(p.estilo_traco)];
  if (num(p.rugosidade) != null) { d.rough = Math.max(0, Math.min(2, Math.round(num(p.rugosidade)!))); delete d.sketch; }
  else if (p.traco_a_mao !== undefined && (type === 'shape' || type === 'line')) { d.rough = p.traco_a_mao ? 1 : 0; delete d.sketch; }
  if (num(p.opacidade) != null) d.opacity = Math.max(10, Math.min(100, num(p.opacidade)!));
  if (p.fonte && FONT_IN[String(p.fonte)]) d.font = FONT_IN[String(p.fonte)];
  if (p.alinhamento && ALIGN_IN[String(p.alinhamento)]) d.align = ALIGN_IN[String(p.alinhamento)];
  if (type === 'step') {
    set('title', str(p.titulo)); set('body', str(p.conteudo)); set('minutes', num(p.minutos));
    if (p.responsavel !== undefined) d.owner = person(p.responsavel);
    if (p.status) d.status = STATUS_IN[String(p.status)] ?? d.status;
  } else if (type === 'decision') set('title', str(p.titulo ?? p.texto));
  else if (type === 'milestone') { set('title', str(p.titulo ?? p.texto)); set('date', str(p.data)); set('body', str(p.conteudo)); }
  else if (type === 'note') { set('text', str(p.texto ?? p.conteudo ?? p.titulo)); set('label', str(p.rotulo)?.toUpperCase()); }
  else if (type === 'text') set('text', str(p.texto ?? p.titulo));
  else if (type === 'shape') {
    set('text', str(p.texto ?? p.titulo));
    if (p.forma && (SHAPES as readonly string[]).includes(String(p.forma))) d.shape = p.forma;
    if (p.contorno !== undefined) { d.fill = p.contorno ? 'none' : 'solid'; delete d.outline; }
    if (p.preenchimento && FILL_IN[String(p.preenchimento)]) { d.fill = FILL_IN[String(p.preenchimento)]; delete d.outline; }
    if (p.cantos) d.edges = p.cantos === 'retos' ? 'sharp' : 'round';
    const ic = str(p.icone);
    if (ic !== undefined) { if (TECH_ICONS[ic]) d.icon = ic; else if (!ic || ic === 'nenhum') delete d.icon; }
    if (p.detalhe !== undefined) set('sub', str(p.detalhe) || undefined);
  } else if (type === 'table') {
    set('title', str(p.titulo ?? p.texto)); set('note', str(p.nota));
    if (Array.isArray(p.campos)) d.fields = fieldsIn(p.campos);
  } else if (type === 'lanes') {
    set('title', str(p.titulo ?? p.texto));
    if (Array.isArray(p.raias) && p.raias.length) d.lanes = (p.raias as unknown[]).map(String);
    if (p.vertical !== undefined) d.vertical = !!p.vertical;
  } else if (type === 'room') {
    set('name', str(p.nome ?? p.titulo ?? p.texto));
    if (p.piso && ['nenhum', 'madeira', 'piso', 'grama', 'agua'].includes(String(p.piso))) d.floor = p.piso;
    if (num(p.escala) != null) d.scale = Math.max(10, Math.min(200, num(p.escala)!));
    if (p.mostrar_area !== undefined) d.showArea = !!p.mostrar_area;
  } else if (type === 'opening') {
    const k = String(p.tipo_abertura ?? '');
    if (['porta', 'porta-dupla', 'correr', 'janela'].includes(k)) d.kind = k;
    if (num(p.rotacao) != null) d.rot = (((Math.round(num(p.rotacao)! / 90) * 90) % 360) + 360) % 360;
    if (p.inverter !== undefined) d.flip = !!p.inverter;
  } else if (type === 'line') {
    if (p.rotulo !== undefined || p.texto !== undefined) set('label', str(p.rotulo ?? p.texto));
    if (p.ponta_inicio && HEAD_IN[String(p.ponta_inicio)]) d.start = HEAD_IN[String(p.ponta_inicio)];
    if (p.ponta_fim && HEAD_IN[String(p.ponta_fim)]) d.end = HEAD_IN[String(p.ponta_fim)];
    if (p.formato_seta && LSHAPE_IN[String(p.formato_seta)]) d.shape = LSHAPE_IN[String(p.formato_seta)];
  } else if (type === 'checklist') {
    set('title', str(p.titulo));
    if (Array.isArray(p.itens)) d.items = (p.itens as unknown[]).map((i) => (typeof i === 'string' ? { t: i, done: false } : { t: String((i as Rec).texto ?? ''), done: !!(i as Rec).feito }));
  } else if (type === 'link') { set('title', str(p.titulo)); set('url', str(p.url)); }
  else if (type === 'phase') {
    set('title', str(p.titulo)); set('label', str(p.rotulo)?.toUpperCase());
    if (p.estado) d.state = STATE_IN[String(p.estado)] ?? d.state;
  } else if (type === 'web') {
    set('title', str(p.titulo));
    const abas = Array.isArray(p.abas) ? (p.abas as Rec[]) : str(p.url) ? [{ url: p.url, titulo: p.titulo, explicacoes: p.explicacoes }] : null;
    if (abas) { d.tabs = abas.map((a) => newTab(normUrl(String(a.url ?? '')), str(a.titulo) ?? '', { notes: notesIn(a.explicacoes) })); d.active = 0; }
  } else if (['doc', 'image', 'media'].includes(type)) set('title', str(p.titulo));
  return d;
}

/** Campos de tabela: [{nome, tipo, chave}] ou textos "nome: tipo pk". */
function fieldsIn(list: unknown[]): TableField[] {
  return list.map((f) => {
    if (typeof f === 'string') {
      const m = f.trim().match(/^([^:\s]+)\s*:?\s*([^\s]*)\s*(pk|fk|uk)?$/i);
      return m ? { n: m[1], ...(m[2] ? { t: m[2] } : {}), ...(m[3] ? { k: m[3].toLowerCase() as TableField['k'] } : {}) } : { n: f };
    }
    const r = f as Rec;
    const k = str(r.chave)?.toLowerCase();
    return { n: String(r.nome ?? r.n ?? 'campo'), ...(str(r.tipo) ? { t: str(r.tipo) } : {}), ...(k && ['pk', 'fk', 'uk'].includes(k) ? { k: k as TableField['k'] } : {}) };
  });
}

function normUrl(u: string) {
  const t = u.trim();
  if (!t || /^(https?|about):/i.test(t)) return t;
  return /^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:|\/|$)/.test(t) ? `http://${t}` : `https://${t}`;
}
/** Explicações da IA → pontos da tela ao vivo. */
function notesIn(list: unknown): Hotspot[] {
  if (!Array.isArray(list)) return [];
  return (list as Rec[]).map((e) => {
    const fx = num(e.x), fy = num(e.y);
    return newNote({
      title: String(e.titulo ?? e.alvo ?? 'Explicação'), text: String(e.texto ?? ''),
      ...(str(e.alvo) ? { target: str(e.alvo) } : {}),
      ...(fx != null && fy != null ? { x: Math.max(0, Math.min(1, fx > 1 ? fx / 100 : fx)), y: Math.max(0, Math.min(1, fy > 1 ? fy / 100 : fy)) } : {}),
      ...(e.lado === 'esquerda' ? { side: 'left' as const } : e.lado === 'direita' ? { side: 'right' as const } : {}),
    });
  });
}
const notesOut = (ns: Hotspot[]) => ns.map((n) => ({ titulo: n.title, texto: n.text, ...(n.target ? { alvo: n.target } : {}), ...(n.side ? { lado: n.side === 'left' ? 'esquerda' : 'direita' } : {}) }));
/** Miniaturas das abas sem foto, em segundo plano (com os logins do navegador do Trama). */
function thumbsLater(key: string, id: string) {
  if (!desktop) return;
  void (async () => {
    const node = useTrama.getState().boards[key]?.nodes.find((n) => n.id === id);
    const tabs = (node?.data as WebData | undefined)?.tabs ?? [];
    for (const tab of tabs) {
      if (tab.thumb || !/^https?:/i.test(tab.url)) continue;
      try {
        const shot = await desktop!.browser.capture({ url: tab.url, width: 1366 });
        const b = useTrama.getState().boards[key];
        const cur = b?.nodes.find((n) => n.id === id);
        if (!b || !cur) return;
        const d = cur.data as WebData;
        save(key, { nodes: b.nodes.map((n) => (n.id === id ? { ...n, data: { ...d, tabs: d.tabs.map((t) => (t.id === tab.id ? { ...t, thumb: shot.file } : t)) } } : n)), edges: b.edges });
      } catch { /* sem miniatura: a tela abre ao vivo mesmo assim */ }
    }
  })();
}

function defaults(type: string, n: string): Rec {
  const me = useTrama.getState().me;
  switch (type) {
    case 'step': return { n, title: 'Nova etapa', owner: me, minutes: 15, status: 'pending', attachments: [] };
    case 'decision': return { title: 'Decisão?' };
    case 'milestone': return { title: 'Marco', date: 'SEM DATA' };
    case 'note': return { text: '' };
    case 'text': return { text: '' };
    case 'shape': return { shape: 'round', text: '', color: 'branco' };
    case 'line': return { points: [[LINE_PAD, LINE_PAD], [200 - LINE_PAD, LINE_PAD]], end: 'arrow' };
    case 'checklist': return { title: 'Checklist', items: [] };
    case 'link': return { title: 'Link', url: '' };
    case 'web': return { title: 'Tela', tabs: [newTab('', 'Nova aba')], active: 0 };
    case 'phase': return { title: 'Nova fase', state: 'next', label: 'SEM DATA', w: 1000, h: 880 };
    case 'table': return { title: 'Tabela', fields: [{ n: 'id', t: 'int', k: 'pk' }], color: 'azul' };
    case 'lanes': return { title: 'Processo', lanes: ['Cliente', 'Atendimento'], color: 'cinza' };
    case 'room': return { name: 'Cômodo', floor: 'piso' };
    case 'opening': return { kind: 'porta', rot: 0 };
    default: return {};
  }
}

/** Pontos absolutos de uma seta: pontos informados, ou da borda de um elemento até a borda do outro. */
function linePoints(e: Rec, all: TramaNode[], ids: Map<string, string>, cur?: TramaNode): [number, number][] {
  const raw = Array.isArray(e.pontos) ? (e.pontos as unknown[]) : [];
  const pts = raw.map((q) => (Array.isArray(q) ? [num(q[0]), num(q[1])] : [num((q as Rec)?.x), num((q as Rec)?.y)]))
    .filter((q): q is [number, number] => q[0] != null && q[1] != null);
  const boxOf = (ref: unknown) => {
    const n = ref ? all.find((x) => x.id === (ids.get(String(ref)) ?? String(ref))) : undefined;
    if (ref && !n) throw new Error(`Elemento "${String(ref)}" não encontrado para a seta.`);
    if (!n) return undefined;
    const a = absOf(n, all), s = sizeOf(n);
    return { x: a.x, y: a.y, w: s.w, h: s.h };
  };
  const from = boxOf(e.de), to = boxOf(e.para);
  if (from || to) {
    const mid = pts.length ? pts : [];
    const cOf = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
    const start = from ? edgePoint(from, mid[0] ? { x: mid[0][0], y: mid[0][1] } : to ? cOf(to) : { x: from.x + from.w + 100, y: from.y + from.h / 2 }) : pts[0];
    const last = mid.length ? { x: mid[mid.length - 1][0], y: mid[mid.length - 1][1] } : from ? cOf(from) : undefined;
    const end = to ? edgePoint(to, last ?? cOf(to)) : pts[pts.length - 1];
    if (!start || !end) throw new Error('Informe pontos ou de/para para a seta.');
    const inner = from && to ? mid : from ? mid.slice(0, -1) : mid.slice(1);
    return [start, ...inner, end];
  }
  if (pts.length >= 2) return pts;
  if (cur) {
    const a = absOf(cur, all);
    return ((cur.data as { points: [number, number][] }).points).map(([x, y]) => [x + a.x, y + a.y] as [number, number]);
  }
  const x = num(e.x) ?? 0, y = num(e.y) ?? 0;
  return [[x, y], [x + (num(e.largura) ?? 160), y + (num(e.altura) ?? 0)]];
}

/** Próximo lugar livre: dentro da fase (abaixo dos itens) ou à direita de tudo. */
function freeSpot(nodes: TramaNode[], parent: TramaNode | undefined, w: number, h: number, placed: { x: number; y: number; w: number; h: number }[]) {
  if (parent) {
    const kids = nodes.filter((n) => n.parentId === parent.id);
    const boxes = [...kids.map((k) => ({ x: k.position.x, y: k.position.y, ...sizeOf(k) })), ...placed];
    const pw = Number((parent.data as PhaseData).w) || 1000;
    // Varre linhas de 40 em 40px procurando um espaço vazio.
    for (let y = 76; y < 4000; y += 40) {
      for (let x = 48; x + w <= pw - 24; x += 40) {
        const hit = boxes.some((b) => x < b.x + b.w + 40 && x + w + 40 > b.x && y < b.y + b.h + 40 && y + h + 40 > b.y);
        if (!hit) return { x, y };
      }
    }
    return { x: 48, y: 76 };
  }
  const top = nodes.filter((n) => !n.parentId);
  const boxes = [...top.map((n) => ({ ...n.position, ...sizeOf(n) })), ...placed];
  if (!boxes.length) return { x: 0, y: 0 };
  const right = Math.max(...boxes.map((b) => b.x + b.w));
  const y0 = Math.min(...boxes.map((b) => b.y));
  return { x: right + 120, y: y0 };
}

function linkEdges(list: unknown, ids: Map<string, string>, nodes: TramaNode[]): TramaEdge[] {
  if (!Array.isArray(list)) return [];
  return (list as Rec[]).map((l) => {
    const s = ids.get(String(l.de)) ?? String(l.de);
    const t = ids.get(String(l.para)) ?? String(l.para);
    const a = nodes.find((n) => n.id === s);
    const b = nodes.find((n) => n.id === t);
    if (!a || !b) throw new Error(`Ligação inválida: "${l.de}" → "${l.para}" (id ou ref não encontrado).`);
    const pa = absOf(a, nodes), pb = absOf(b, nodes);
    const [sh, th] = handles({ ...pa, ...sizeOf(a) }, { ...pb, ...sizeOf(b) });
    return { id: eid(), source: s, target: t, sourceHandle: sh, targetHandle: th, type: 'flow', data: { ...(l.rotulo ? { label: String(l.rotulo).toUpperCase() } : {}), ...(l.tracejada ? { dashed: true } : {}) } };
  });
}

const gapOf = (args: Rec) => ({ x: num(args.espaco_x) ?? 70, y: num(args.espaco_y) ?? 90 });
/** Recalcula os lados de saída e chegada das ligações depois de mover elementos. */
function rehandle(edges: TramaEdge[], nodes: TramaNode[], moved: Set<string>) {
  return edges.map((e) => {
    if (!moved.has(e.source) && !moved.has(e.target)) return e;
    const a = nodes.find((n) => n.id === e.source), b = nodes.find((n) => n.id === e.target);
    if (!a || !b || e.data?.attach) return e;
    const [sh, th] = handles({ ...absOf(a, nodes), ...sizeOf(a) }, { ...absOf(b, nodes), ...sizeOf(b) });
    return { ...e, sourceHandle: sh, targetHandle: th };
  });
}

const OPENING_SIZE: Record<string, { w: number; h: number }> = { janela: { w: 60, h: 12 }, 'porta-dupla': { w: 80, h: 40 }, correr: { w: 80, h: 20 }, porta: { w: 40, h: 40 } };
const LANE_TOP = 34, LANE_LB = 40;

/**
 * Monta elementos (formato das ferramentas da IA) sobre um quadro existente: refs, fases, raias, metros,
 * organização automática e ligações. Serve às ferramentas e aos modelos prontos.
 */
export function buildElements(nodes: TramaNode[], list: Rec[], links: unknown, opt: { mode?: LayoutMode; relative?: boolean; gap?: { x: number; y: number }; origin?: { x: number; y: number } } = {}) {
  const ids = new Map<string, string>();
  const placed = new Map<string, { x: number; y: number; w: number; h: number }[]>();
  const created: TramaNode[] = [];
  const explicit = new Set<string>();
  const laneOf = new Map<string, { lanes: string; lane: number }>();
  const mode = opt.mode && (LAYOUTS as string[]).includes(opt.mode) ? opt.mode : undefined;
  // Fases e raias primeiro (os itens moram nelas) e setas por último (ligam itens da mesma chamada).
  const rank = (e: Rec) => (e.tipo === 'fase' || e.tipo === 'raias' ? 0 : e.tipo === 'seta' ? 2 : 1);
  const order = [...list].sort((a, b) => rank(a) - rank(b));
  list.forEach((e) => { if (e.ref && KIND_IN[String(e.tipo)]) ids.set(String(e.ref), uid()); });
  const lines: [Rec, string][] = [];
  for (const e of order) {
    const type = KIND_IN[String(e.tipo)];
    if (!type) throw new Error(`Tipo desconhecido: ${String(e.tipo)}`);
    const id: string = (e.ref ? ids.get(String(e.ref)) : undefined) ?? uid();
    if (type === 'line') { lines.push([e, id]); continue; }
    const all = [...nodes, ...created];
    const parent = type !== 'phase' && e.fase ? all.find((n) => n.id === (ids.get(String(e.fase)) ?? String(e.fase)) && n.type === 'phase') : undefined;
    if (e.fase && type !== 'phase' && !parent) throw new Error(`Fase "${String(e.fase)}" não encontrada.`);
    const siblings = all.filter((n) => n.type === 'step' && n.parentId === parent?.id);
    const n = String(siblings.reduce((m, s) => Math.max(m, Number((s.data as StepData).n) || 0), 0) + 1).padStart(2, '0');
    const data = dataFrom(type!, e, defaults(type!, n));
    const sc = Number(data.scale) || ROOM_SCALE;
    const m = (k: string) => (num(e[k]) != null ? num(e[k])! * sc : undefined);
    let def = DEFAULT_SIZE[type!];
    if (type === 'table') def = { w: 240, h: tableH((data.fields as unknown[]).length) };
    if (type === 'lanes') def = { w: 1100, h: LANE_TOP + 140 * (data.lanes as unknown[]).length };
    if (type === 'opening') { const o = OPENING_SIZE[String(data.kind)] ?? OPENING_SIZE.porta; const side = data.rot === 90 || data.rot === 270; const vao = m('largura_m') ?? o.w; def = side ? { w: o.h, h: vao } : { w: vao, h: o.h }; }
    if (type === 'shape' && data.icon && data.sub) def = { w: 180, h: 110 };
    else if (type === 'shape' && data.icon) def = { w: 170, h: 96 };
    const w = num(e.largura) ?? (type === 'opening' ? def.w : m('largura_m')) ?? def.w;
    const h = num(e.altura) ?? (type === 'opening' ? def.h : m('altura_m')) ?? def.h;
    if (type === 'phase') { data.w = Math.round(w); data.h = Math.round(h); }
    const ex = num(e.x) ?? m('x_m'), ey = num(e.y) ?? m('y_m');
    let pos: { x: number; y: number };
    const bucket = placed.get(parent?.id ?? '') ?? [];
    if (ex != null && ey != null) { pos = parent ? { x: ex - parent.position.x, y: ey - parent.position.y } : { x: ex, y: ey }; explicit.add(id); }
    else pos = freeSpot(all, parent, w, h, bucket);
    bucket.push({ ...pos, w, h });
    placed.set(parent?.id ?? '', bucket);
    if (e.raia != null && type !== 'lanes') {
      const lanesId: string | undefined = e.processo ? ids.get(String(e.processo)) ?? String(e.processo) : [...created].reverse().find((c) => c.type === 'lanes')?.id ?? [...nodes].reverse().find((c) => c.type === 'lanes')?.id;
      const ln = all.find((c) => c.id === lanesId && c.type === 'lanes');
      if (ln) {
        const names = (ln.data as LanesData).lanes;
        const ix = typeof e.raia === 'number' ? e.raia : names.findIndex((x) => x.toLowerCase() === String(e.raia).toLowerCase());
        laneOf.set(id, { lanes: ln.id, lane: Math.max(0, Math.min(names.length - 1, ix < 0 ? 0 : ix)) });
      }
    }
    created.push({
      id, type, position: pos, data,
      ...(parent ? { parentId: parent.id } : {}),
      ...(type === 'phase' ? { style: { width: w, height: h }, dragHandle: '.phase-hd', selectable: false, zIndex: -1 } : {}),
      ...(type === 'lanes' ? { width: w, height: h, zIndex: -1, dragHandle: '.lanes-hd' } : {}),
      ...(['note', 'shape', 'text', 'table', 'room', 'opening'].includes(type!) && (e.largura || e.altura || e.largura_m || e.altura_m || ['shape', 'table', 'room', 'opening'].includes(type!)) ? { width: w, height: h } : {}),
      ...(type === 'web' ? { width: w } : {}),
    });
  }
  const linkPairs = (Array.isArray(links) ? (links as Rec[]) : []).map((l) => [ids.get(String(l.de)) ?? String(l.de), ids.get(String(l.para)) ?? String(l.para)] as [string, string]);
  const at = (id: string) => created.find((c) => c.id === id)!;

  // Processo em raias: colunas pela ordem do fluxo, linha pela raia; a raia cresce para caber.
  const byLanes = new Map<string, string[]>();
  laneOf.forEach((v, id) => { if (!explicit.has(id)) byLanes.set(v.lanes, [...(byLanes.get(v.lanes) ?? []), id]); });
  byLanes.forEach((members, lanesId) => {
    const ln = [...nodes, ...created].find((c) => c.id === lanesId)!;
    const names = (ln.data as LanesData).lanes;
    const set = new Set(members);
    const items = members.map((id) => ({ id, ...sizeOf(at(id)) }));
    const cols = autoLayout(items, linkPairs.filter(([a, b]) => set.has(a) && set.has(b)), 'esquerda-direita', { x: 60, y: 60 });
    const colX = [...new Set(members.map((id) => Math.round(cols[id].x)))].sort((a, b) => a - b);
    const colW = colX.map((x) => Math.max(...members.filter((id) => Math.round(cols[id].x) === x).map((id) => sizeOf(at(id)).w)));
    const cell = new Map<string, string[]>();
    members.forEach((id) => { const k = `${laneOf.get(id)!.lane}:${colX.indexOf(Math.round(cols[id].x))}`; cell.set(k, [...(cell.get(k) ?? []), id]); });
    const laneH = names.map((_, li) => Math.max(140, ...colX.map((_, ci) => (cell.get(`${li}:${ci}`) ?? []).reduce((a, id) => a + sizeOf(at(id)).h + 24, 36))));
    const gapX = 70;
    const xs: number[] = []; let acc = LANE_LB + 50;
    colW.forEach((cw) => { xs.push(acc); acc += cw + gapX; });
    let top = LANE_TOP;
    names.forEach((_, li) => {
      colX.forEach((_, ci) => {
        const ids2 = cell.get(`${li}:${ci}`) ?? [];
        const tot = ids2.reduce((a, id) => a + sizeOf(at(id)).h, 0) + (ids2.length - 1) * 24;
        let y = top + (laneH[li] - tot) / 2;
        ids2.forEach((id) => { const node = at(id); const s = sizeOf(node); node.position = { x: Math.round(ln.position.x + xs[ci] + (colW[ci] - s.w) / 2), y: Math.round(ln.position.y + y) }; y += s.h + 24; explicit.add(id); });
      });
      top += laneH[li];
    });
    if (created.includes(ln)) {
      const W = Math.max(sizeOf(ln).w, acc - gapX + 60);
      ln.width = W; ln.height = top;
    }
  });

  // Organização automática do restante (sem x/y, fora de fases).
  if (mode) {
    const free = created.filter((c) => !explicit.has(c.id) && !c.parentId && !['phase', 'lanes'].includes(c.type!));
    if (free.length) {
      const set = new Set(free.map((c) => c.id));
      const pos = autoLayout(free.map((c) => ({ id: c.id, ...sizeOf(c) })), linkPairs.filter(([a, b]) => set.has(a) && set.has(b)), mode, opt.gap ?? { x: 70, y: 90 });
      const minX = Math.min(...Object.values(pos).map((p) => p.x)), minY = Math.min(...Object.values(pos).map((p) => p.y));
      const bw = Math.max(...free.map((c) => pos[c.id].x - minX + sizeOf(c).w)), bh = Math.max(...free.map((c) => pos[c.id].y - minY + sizeOf(c).h));
      const others = [...nodes, ...created.filter((c) => !set.has(c.id))];
      const o = opt.origin ?? freeSpot(others, undefined, bw, bh, []);
      free.forEach((c) => { c.position = { x: Math.round(pos[c.id].x - minX + o.x), y: Math.round(pos[c.id].y - minY + o.y) }; explicit.add(c.id); });
    }
  }

  // Coordenadas relativas: o grupo todo vai para um lugar livre (ou para a origem pedida).
  let shift = { dx: 0, dy: 0 };
  if (opt.relative || opt.origin) {
    const top = created.filter((c) => !c.parentId);
    if (top.length) {
      const x0 = Math.min(...top.map((c) => c.position.x)), y0 = Math.min(...top.map((c) => c.position.y));
      const bw = Math.max(...top.map((c) => c.position.x - x0 + sizeOf(c).w)), bh = Math.max(...top.map((c) => c.position.y - y0 + sizeOf(c).h));
      const o = opt.origin ?? freeSpot(nodes, undefined, bw, bh, []);
      shift = { dx: Math.round(o.x - x0), dy: Math.round(o.y - y0) };
      top.forEach((c) => { c.position = { x: c.position.x + shift.dx, y: c.position.y + shift.dy }; });
    }
  }

  // Setas livres, depois que tudo tem lugar.
  for (const [e0, id] of lines) {
    const e = (shift.dx || shift.dy) && Array.isArray(e0.pontos)
      ? { ...e0, pontos: (e0.pontos as unknown[]).map((q) => (Array.isArray(q) ? [Number(q[0]) + shift.dx, Number(q[1]) + shift.dy] : { x: Number((q as Rec).x) + shift.dx, y: Number((q as Rec).y) + shift.dy })) }
      : e0;
    const all = [...nodes, ...created];
    const parent = e.fase ? all.find((n) => n.id === (ids.get(String(e.fase)) ?? String(e.fase)) && n.type === 'phase') : undefined;
    const data = dataFrom('line', e, defaults('line', '01'));
    const g = lineBox(linePoints(e, all, ids));
    data.points = g.points;
    created.push({ id, type: 'line', position: parent ? { x: g.x - parent.position.x, y: g.y - parent.position.y } : { x: g.x, y: g.y }, width: g.w, height: g.h, data, ...(parent ? { parentId: parent.id } : {}) });
  }
  const edges = linkEdges(links, ids, [...nodes, ...created]);
  return { created, edges, ids };
}

/* ---------- Ferramentas ---------- */
export async function runTool(name: string, args: Rec, via: Via = 'app'): Promise<ToolResult> {
  const st = useTrama.getState();
  switch (name) {
    case 'listar_espacos': {
      const spaces = st.spaces.map((s) => ({ id: s.id, nome: s.name, tipo: s.kind, fase: s.phase ?? null, saude: s.health ?? null, andamento: s.pct ?? null, itens: st.boards[s.id]?.nodes.length ?? 0 }));
      const ui = live.ui;
      const tela = ui.spaceId ? { espaco_id: ui.spaceId, etapa_id: ui.stepId, selecionados: ui.selected } : 'fora de um espaço';
      return { output: { espacos: spaces, tela_atual: tela }, summary: `Viu ${spaces.length} espaços` };
    }
    case 'ler_quadro': {
      const t = target(args);
      const out = {
        espaco: { id: t.space.id, nome: t.space.name, tipo: t.space.kind }, ...(t.step ? { etapa: { id: t.step.id, titulo: (t.step.data as StepData).title } } : {}),
        elementos: t.board.nodes.map((n) => describe(n, t.board.nodes)),
        ligacoes: t.board.edges.filter((e) => !e.data?.attach).map((e) => ({ id: e.id, de: e.source, para: e.target, ...(e.data?.label ? { rotulo: e.data.label } : {}), ...(e.data?.dashed ? { tracejada: true } : {}) })),
      };
      return { output: out, summary: `Leu ${t.board.nodes.length} elementos de ${t.step ? 'uma etapa' : t.space.name}` };
    }
    case 'criar_espaco': {
      const id = st.createSpace(String(args.nome || 'Novo espaço'), args.tipo === 'Trilha' ? 'Trilha' : 'Implantação');
      const sp = useTrama.getState().spaces.find((s) => s.id === id)!;
      logAction(via, 'Criou o espaço', sp);
      return { output: { espaco_id: id }, summary: `Criou o espaço ${sp.name}` };
    }
    case 'editar_espaco': {
      const t = target(args);
      const patch: Rec = {};
      if (args.nome) patch.name = String(args.nome);
      if (args.saude) patch.health = String(args.saude);
      if (num(args.andamento) != null) patch.pct = Math.max(0, Math.min(100, Math.round(num(args.andamento)!)));
      st.updateSpace(t.space.id, patch);
      logAction(via, 'Editou o espaço', t.space);
      return { output: 'Espaço atualizado.', summary: `Atualizou o espaço ${String(patch.name ?? t.space.name)}` };
    }
    case 'desenhar_mapa': {
      const map = normalizeMap(args.mapa);
      if (!map.phases.length) throw new Error('O mapa precisa de pelo menos uma fase.');
      let spaceId = str(args.espaco_id);
      if (!spaceId) spaceId = st.createSpace(map.title, (args.tipo === 'Trilha' ? 'Trilha' : 'Implantação') as SpaceKind);
      const t = target({ espaco_id: spaceId, etapa_id: args.etapa_id });
      const batch = (via === 'mcp' ? 'mcp-' : 'ia-') + Date.now().toString(36);
      const out = layoutMap(map, t.board.nodes, st.me, { batch, activeFirst: !t.board.nodes.some((n) => n.type === 'phase') });
      save(t.key, { nodes: [...t.board.nodes, ...out.nodes], edges: [...t.board.edges, ...out.edges] });
      st.log({ who: 'claude', label: 'Claude', what: `desenhou ${out.count} rascunhos em`, obj: t.space.name, where: via === 'mcp' ? 'MCP' : 'Chat' });
      st.logAi({ at: Date.now(), provider: via === 'mcp' ? 'mcp' : st.settings.provider, model: via === 'mcp' ? 'Claude Desktop' : st.settings.models[st.settings.provider], via, action: `Desenhou ${out.count} rascunhos`, space: t.space.name, spaceId: t.space.id, result: 'Aguardando revisão' });
      return { output: `Pronto: ${out.count} itens criados como rascunho no espaço "${t.space.name}" (id ${t.space.id}). A pessoa aplica ou revisa na barra do topo do canvas.`, summary: `Desenhou ${out.count} itens como rascunho em ${t.space.name}` };
    }
    case 'criar_elementos': {
      const t = target(args);
      const list = Array.isArray(args.elementos) ? (args.elementos as Rec[]) : [];
      if (!list.length) throw new Error('Mande pelo menos um elemento.');
      const r = buildElements(t.board.nodes, list, args.ligacoes, { mode: str(args.organizar) as LayoutMode | undefined, relative: !!args.relativo });
      save(t.key, { nodes: [...t.board.nodes, ...r.created], edges: [...t.board.edges, ...r.edges] });
      r.created.filter((c) => c.type === 'web').forEach((c) => thumbsLater(t.key, c.id));
      logAction(via, `Criou ${r.created.length} elementos`, t.space);
      const refOf = new Map([...r.ids].map(([ref, id]) => [id, ref]));
      return {
        output: { criados: r.created.map((c) => ({ id: c.id, tipo: KIND_OUT[c.type!], ...(refOf.has(c.id) ? { ref: refOf.get(c.id) } : {}) })), ligacoes: r.edges.length },
        summary: `Criou ${r.created.length} ${r.created.length === 1 ? 'elemento' : 'elementos'}${r.edges.length ? ` e ${r.edges.length} ${r.edges.length === 1 ? 'ligação' : 'ligações'}` : ''}`,
      };
    }
    case 'organizar': {
      const t = target(args);
      const mode = (LAYOUTS as string[]).includes(String(args.modo)) ? (args.modo as LayoutMode) : 'cima-baixo';
      const want = Array.isArray(args.ids) && args.ids.length ? new Set((args.ids as unknown[]).map(String)) : null;
      const rooms = t.board.nodes.filter((n) => n.type === 'room').map((n) => ({ ...n.position, ...sizeOf(n) }));
      const inRoom = (n: TramaNode) => { const s = sizeOf(n), cx = n.position.x + s.w / 2, cy = n.position.y + s.h / 2; return rooms.some((r) => cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h); };
      const pick = t.board.nodes.filter((n) => !n.parentId && !['phase', 'lanes', 'line', 'room', 'opening'].includes(n.type!) && (want ? want.has(n.id) : !inRoom(n)));
      if (!pick.length) throw new Error('Nada para organizar.');
      const ids = new Set(pick.map((n) => n.id));
      const x0 = Math.min(...pick.map((n) => n.position.x)), y0 = Math.min(...pick.map((n) => n.position.y));
      const pos = autoLayout(pick.map((n) => ({ id: n.id, ...sizeOf(n) })), t.board.edges.filter((e) => ids.has(e.source) && ids.has(e.target)).map((e) => [e.source, e.target]), mode, gapOf(args));
      const minX = Math.min(...Object.values(pos).map((p) => p.x)), minY = Math.min(...Object.values(pos).map((p) => p.y));
      const nodes = t.board.nodes.map((n) => (pos[n.id] ? { ...n, position: { x: Math.round(pos[n.id].x - minX + x0), y: Math.round(pos[n.id].y - minY + y0) } } : n));
      save(t.key, { nodes, edges: rehandle(t.board.edges, nodes, ids) });
      logAction(via, `Organizou ${pick.length} elementos`, t.space);
      return { output: { organizados: pick.length, modo: mode }, summary: `Organizou ${pick.length} elementos (${mode})` };
    }
    case 'editar_elementos': {
      const t = target(args);
      const list = Array.isArray(args.mudancas) ? (args.mudancas as Rec[]) : [];
      let nodes = t.board.nodes;
      const missing: string[] = [];
      for (const m of list) {
        const id = String(m.id);
        const cur = nodes.find((n) => n.id === id);
        if (!cur) { missing.push(id); continue; }
        let next: TramaNode = { ...cur, data: dataFrom(cur.type!, m, cur.data as Rec) };
        if (cur.type === 'line' && (Array.isArray(m.pontos) || m.de || m.para)) {
          const g = lineBox(linePoints(m, nodes, new Map(), cur));
          const ph = cur.parentId ? nodes.find((n) => n.id === cur.parentId) : undefined;
          next = { ...next, position: { x: g.x - (ph?.position.x ?? 0), y: g.y - (ph?.position.y ?? 0) }, width: g.w, height: g.h, data: { ...next.data, points: g.points } };
          nodes = nodes.map((n) => (n.id === id ? next : n));
          continue;
        }
        if (m.fase !== undefined && cur.type !== 'phase') {
          const a = absOf(cur, nodes);
          const ph = m.fase ? nodes.find((n) => n.id === String(m.fase) && n.type === 'phase') : undefined;
          next = { ...next, parentId: ph?.id, position: ph ? { x: a.x - ph.position.x, y: a.y - ph.position.y } : a };
        }
        if (num(m.x) != null || num(m.y) != null) {
          const ph = next.parentId ? nodes.find((n) => n.id === next.parentId) : undefined;
          const a = absOf(next, nodes);
          const ax = num(m.x) ?? a.x, ay = num(m.y) ?? a.y;
          next = { ...next, position: { x: ax - (ph?.position.x ?? 0), y: ay - (ph?.position.y ?? 0) } };
        }
        if (num(m.largura) != null || num(m.altura) != null) {
          const sz = sizeOf(cur);
          const w = num(m.largura) ?? sz.w, h = num(m.altura) ?? sz.h;
          next = cur.type === 'phase' ? { ...next, style: { ...next.style, width: w, height: h }, data: { ...next.data, w, h } } : { ...next, width: w, height: h };
        }
        nodes = nodes.map((n) => (n.id === id ? next : n));
      }
      save(t.key, { nodes, edges: t.board.edges });
      const ok = list.length - missing.length;
      logAction(via, `Editou ${ok} elementos`, t.space);
      return { output: { editados: ok, ...(missing.length ? { nao_encontrados: missing } : {}) }, summary: `Editou ${ok} ${ok === 1 ? 'elemento' : 'elementos'}` };
    }
    case 'excluir_elementos': {
      const t = target(args);
      const gone = new Set((Array.isArray(args.ids) ? args.ids : []).map(String));
      // Excluir uma fase leva junto o que está dentro dela.
      t.board.nodes.forEach((n) => { if (n.parentId && gone.has(n.parentId)) gone.add(n.id); });
      const edgeGone = new Set((Array.isArray(args.ligacoes) ? args.ligacoes : []).map(String));
      const nodes = t.board.nodes.filter((n) => !gone.has(n.id));
      const edges = t.board.edges.filter((e) => !edgeGone.has(e.id) && !gone.has(e.source) && !gone.has(e.target));
      save(t.key, { nodes, edges });
      const count = t.board.nodes.length - nodes.length;
      logAction(via, `Excluiu ${count} elementos`, t.space);
      return { output: { excluidos: count, ligacoes_excluidas: t.board.edges.length - edges.length }, summary: `Excluiu ${count} ${count === 1 ? 'elemento' : 'elementos'}` };
    }
    case 'ligar_elementos': {
      const t = target(args);
      const edges = linkEdges(args.ligacoes, new Map(), t.board.nodes);
      save(t.key, { nodes: t.board.nodes, edges: [...t.board.edges, ...edges] });
      logAction(via, `Ligou ${edges.length} elementos`, t.space);
      return { output: { criadas: edges.map((e) => e.id) }, summary: `Criou ${edges.length} ${edges.length === 1 ? 'ligação' : 'ligações'}` };
    }
    case 'ler_material': {
      const t = target(args);
      const n = t.board.nodes.find((x) => x.id === String(args.elemento_id));
      if (!n) throw new Error('Elemento não encontrado.');
      const d = n.data as Rec;
      let text = '';
      if (n.type === 'doc' && d.url && /\.pdf($|\?)|application\/pdf/i.test(String(d.url) + String(d.title))) text = await pdfText(String(d.url), str(args.paginas));
      else if (n.type === 'doc' && d.url && !d.body) text = await fetch(String(d.url)).then((r) => r.text()).catch(() => '');
      else text = String(d.body ?? d.text ?? d.title ?? '');
      if (!text.trim()) throw new Error('Este material não tem texto legível (pode ser imagem ou PDF escaneado).');
      return { output: text.slice(0, 60000) + (text.length > 60000 ? '\n\n[texto cortado; peça outras páginas]' : ''), summary: `Leu ${String(d.title ?? 'o material')}` };
    }
    case 'capturar_pagina': {
      if (!desktop) throw new Error('A captura de páginas só funciona no app de desktop.');
      const t = target(args);
      const shot = await desktop.browser.capture({ url: String(args.url), width: num(args.largura_janela) ?? 1280 });
      const w = 480, h = Math.round((shot.height / shot.width) * w) + 44;
      const pos = num(args.x) != null && num(args.y) != null ? { x: num(args.x)!, y: num(args.y)! } : freeSpot(t.board.nodes, undefined, w, h, []);
      const node: TramaNode = { id: uid(), type: 'image', position: pos, width: w, height: h, data: { title: String(args.titulo || shot.title || args.url), url: shot.file, source: String(args.url) } };
      save(t.key, { nodes: [...t.board.nodes, node], edges: t.board.edges });
      logAction(via, 'Capturou uma página', t.space);
      return { output: { id: node.id, titulo: (node.data as Rec).title }, summary: `Capturou ${String((node.data as Rec).title)}` };
    }
    case 'ler_tela': {
      if (!desktop) throw new Error('Ler telas de sistemas só funciona no app de desktop do Trama.');
      let url = str(args.url);
      let t: ReturnType<typeof target> | null = null;
      let node: TramaNode | undefined, tabIx = 0;
      if (args.id) {
        t = target(args);
        node = t.board.nodes.find((n) => n.id === String(args.id) && n.type === 'web');
        if (!node) throw new Error('Tela ao vivo não encontrada (o id precisa ser de um elemento tipo tela).');
        const d = node.data as WebData;
        tabIx = Math.min(Math.max(0, num(args.aba) ?? d.active ?? 0), d.tabs.length - 1);
        url = url ?? d.tabs[tabIx]?.url;
      }
      if (!url) throw new Error('Informe a url, ou o id de uma tela que tenha endereço.');
      const r = await desktop.browser.read({ url: normUrl(url), width: num(args.largura_janela) ?? 1366, height: num(args.altura_janela) ?? 768, texto: 3000 });
      const W = r.largura || 1, H = r.altura || 1;
      // Guarda a foto como miniatura da aba, se ela ainda não tem.
      if (t && node) {
        const d = node.data as WebData;
        const tab = d.tabs[tabIx];
        if (tab && !tab.thumb) save(t.key, { nodes: t.board.nodes.map((n) => (n.id === node!.id ? { ...n, data: { ...d, tabs: d.tabs.map((x, i) => (i === tabIx ? { ...x, thumb: r.file } : x)) } } : n)), edges: t.board.edges });
      }
      const itens = r.itens.map((it) => ({ rotulo: it.rotulo, tipo: it.tipo, regiao: it.regiao, x: +((it.x + it.w / 2) / W).toFixed(3), y: +((it.y + it.h / 2) / H).toFixed(3), ...(it.valor ? { valor: it.valor } : {}), ...(it.desativado ? { desativado: true } : {}) }));
      return { output: { titulo: r.titulo, url: r.url, itens, texto: r.texto ?? '' }, summary: `Leu ${itens.length} elementos de ${r.titulo || url}` };
    }
    case 'explicar_tela': {
      const t = target(args);
      const node = t.board.nodes.find((n) => n.id === String(args.id) && n.type === 'web');
      if (!node) throw new Error('Tela ao vivo não encontrada (crie uma com criar_elementos, tipo tela).');
      const d = node.data as WebData;
      let tabs: WebTab[] = [...(d.tabs ?? [])];
      let ix = num(args.aba) ?? d.active ?? 0;
      if (ix < 0 || ix >= tabs.length || !tabs.length) {
        tabs.push(newTab(normUrl(str(args.url) ?? ''), str(args.titulo_aba) ?? ''));
        ix = tabs.length - 1;
      }
      const tab = { ...tabs[ix] };
      if (str(args.url) && num(args.aba) != null && num(args.aba)! >= 0) { tab.url = normUrl(str(args.url)!); tab.thumb = undefined; }
      if (str(args.titulo_aba)) tab.title = str(args.titulo_aba)!;
      const incoming = notesIn(args.explicacoes);
      let notes = args.substituir ? [] : [...(tab.notes ?? [])];
      for (const n of incoming) {
        const k = (x: Hotspot) => (x.target || x.title).toLowerCase();
        const i = notes.findIndex((x) => k(x) === k(n));
        if (i >= 0) notes[i] = { ...notes[i], ...n, id: notes[i].id }; else notes.push(n);
      }
      tab.notes = notes;
      tabs = tabs.map((x, i) => (i === ix ? tab : x));
      save(t.key, { nodes: t.board.nodes.map((n) => (n.id === node.id ? { ...n, data: { ...d, tabs, active: ix } } : n)), edges: t.board.edges });
      thumbsLater(t.key, node.id);
      logAction(via, `Explicou a tela ${tab.title}`, t.space);
      if (via === 'app' ? args.abrir !== false : args.abrir === true) {
        live.navigate?.(`/espacos/${t.space.id}${t.step ? `/etapa/${t.step.id}` : ''}`);
        window.setTimeout(() => useLiveView.getState().show(node.id, ix), 300);
      }
      return { output: { aba: ix, explicacoes: notes.length }, summary: `Explicou ${incoming.length} ${incoming.length === 1 ? 'item' : 'itens'} da tela ${tab.title}` };
    }
    case 'mostrar_na_tela': {
      const t = target(args);
      const path = `/espacos/${t.space.id}${t.step ? `/etapa/${t.step.id}` : ''}${args.elemento_id ? `?node=${encodeURIComponent(String(args.elemento_id))}` : ''}`;
      live.navigate?.(path);
      return { output: 'Pronto, a tela mostra o que foi pedido.', summary: `Mostrou ${t.step ? 'a etapa' : t.space.name}` };
    }
  }
  throw new Error(`Ferramenta desconhecida: ${name}`);
}

/** Põe um elemento no quadro (o aberto na tela, se não for informado): no centro da tela ou num lugar livre. */
export function insertNode(node: Omit<TramaNode, 'id' | 'position'>, where?: { spaceId: string; stepId?: string | null }) {
  const spaceId = where?.spaceId ?? live.ui.spaceId;
  if (!spaceId) return null;
  const stepId = where ? where.stepId : live.ui.stepId;
  const t = target({ espaco_id: spaceId, etapa_id: stepId ?? undefined });
  const w = node.width ?? 280, h = node.height ?? 180;
  const onScreen = live.ui.spaceId === spaceId && (live.ui.stepId ?? null) === (stepId ?? null) && live.center;
  const c = onScreen ? live.center!() : null;
  const position = c ? { x: c.x - w / 2 + (Math.random() * 40 - 20), y: c.y - h / 2 + (Math.random() * 40 - 20) } : freeSpot(t.board.nodes, undefined, w, h, []);
  const full = { ...node, id: uid(), position } as TramaNode;
  save(t.key, { nodes: [...t.board.nodes, full], edges: t.board.edges });
  return full.id;
}
