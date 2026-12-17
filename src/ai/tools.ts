import { useTrama } from '../data/store';
import { COLORS, SHAPES, type Board, type PhaseData, type SpaceKind, type StepData, type TramaEdge, type TramaNode } from '../data/types';
import { desktop } from '../platform';
import { stepBoardKey } from '../screens/canvas/context';
import { pdfText } from '../screens/canvas/pdf';
import { handles, layoutMap, normalizeMap } from './map';
import { live } from './live';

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
  etapa: 'step', decisao: 'decision', marco: 'milestone', nota: 'note', texto: 'text', forma: 'shape', checklist: 'checklist', link: 'link', fase: 'phase',
};
const KIND_OUT: Record<string, string> = Object.fromEntries(Object.entries(KIND_IN).map(([k, v]) => [v, k]));
Object.assign(KIND_OUT, { doc: 'documento', image: 'imagem', media: 'video', draw: 'rascunho' });
const STATUS_IN: Record<string, string> = { pendente: 'pending', revisao: 'review', pronta: 'ok' };
const STATUS_OUT: Record<string, string> = { pending: 'pendente', review: 'revisao', ok: 'pronta' };
const STATE_IN: Record<string, string> = { concluida: 'done', ativa: 'active', proxima: 'next' };
const STATE_OUT: Record<string, string> = { done: 'concluida', active: 'ativa', next: 'proxima' };
const DEFAULT_SIZE: Record<string, { w: number; h: number }> = {
  step: { w: 280, h: 104 }, decision: { w: 240, h: 84 }, milestone: { w: 200, h: 32 }, note: { w: 280, h: 120 }, text: { w: 240, h: 36 },
  shape: { w: 170, h: 88 }, checklist: { w: 280, h: 150 }, link: { w: 260, h: 64 }, phase: { w: 1000, h: 880 },
  doc: { w: 280, h: 170 }, image: { w: 220, h: 150 }, media: { w: 280, h: 180 }, draw: { w: 100, h: 100 },
};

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
    if (p.traco_a_mao !== undefined) d.sketch = !!p.traco_a_mao;
    if (p.contorno !== undefined) d.outline = !!p.contorno;
  } else if (type === 'checklist') {
    set('title', str(p.titulo));
    if (Array.isArray(p.itens)) d.items = (p.itens as unknown[]).map((i) => (typeof i === 'string' ? { t: i, done: false } : { t: String((i as Rec).texto ?? ''), done: !!(i as Rec).feito }));
  } else if (type === 'link') { set('title', str(p.titulo)); set('url', str(p.url)); }
  else if (type === 'phase') {
    set('title', str(p.titulo)); set('label', str(p.rotulo)?.toUpperCase());
    if (p.estado) d.state = STATE_IN[String(p.estado)] ?? d.state;
  } else if (['doc', 'image', 'media'].includes(type)) set('title', str(p.titulo));
  return d;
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
    case 'checklist': return { title: 'Checklist', items: [] };
    case 'link': return { title: 'Link', url: '' };
    case 'phase': return { title: 'Nova fase', state: 'next', label: 'SEM DATA', w: 1000, h: 880 };
    default: return {};
  }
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
      const nodes = t.board.nodes;
      const ids = new Map<string, string>();
      const placed = new Map<string, { x: number; y: number; w: number; h: number }[]>();
      const created: TramaNode[] = [];
      // Fases primeiro, para os itens poderem morar nelas na mesma chamada.
      const order = [...list].sort((a, b) => (a.tipo === 'fase' ? -1 : 0) - (b.tipo === 'fase' ? -1 : 0));
      for (const e of order) {
        const type = KIND_IN[String(e.tipo)];
        if (!type) throw new Error(`Tipo desconhecido: ${String(e.tipo)}`);
        const id = uid();
        if (e.ref) ids.set(String(e.ref), id);
        const all = [...nodes, ...created];
        const parent = type !== 'phase' && e.fase ? all.find((n) => n.id === (ids.get(String(e.fase)) ?? String(e.fase)) && n.type === 'phase') : undefined;
        if (e.fase && type !== 'phase' && !parent) throw new Error(`Fase "${String(e.fase)}" não encontrada.`);
        const def = DEFAULT_SIZE[type!];
        const w = num(e.largura) ?? def.w, h = num(e.altura) ?? def.h;
        const siblings = all.filter((n) => n.type === 'step' && n.parentId === parent?.id);
        const n = String(siblings.reduce((m, s) => Math.max(m, Number((s.data as StepData).n) || 0), 0) + 1).padStart(2, '0');
        const data = dataFrom(type!, e, defaults(type!, n));
        if (type === 'phase') { data.w = Math.round(w); data.h = Math.round(h); }
        let pos: { x: number; y: number };
        const bucket = placed.get(parent?.id ?? '') ?? [];
        if (num(e.x) != null && num(e.y) != null) pos = parent ? { x: num(e.x)! - parent.position.x, y: num(e.y)! - parent.position.y } : { x: num(e.x)!, y: num(e.y)! };
        else pos = freeSpot(all, parent, w, h, bucket);
        bucket.push({ ...pos, w, h });
        placed.set(parent?.id ?? '', bucket);
        const node: TramaNode = {
          id, type, position: pos, data,
          ...(parent ? { parentId: parent.id } : {}),
          ...(type === 'phase' ? { style: { width: w, height: h }, dragHandle: '.phase-hd', selectable: false, zIndex: -1 } : {}),
          ...(['note', 'shape', 'text'].includes(type!) && (e.largura || e.altura || type === 'shape') ? { width: w, height: h } : {}),
        };
        created.push(node);
      }
      const all = [...nodes, ...created];
      const edges = linkEdges(args.ligacoes, ids, all);
      save(t.key, { nodes: all, edges: [...t.board.edges, ...edges] });
      logAction(via, `Criou ${created.length} elementos`, t.space);
      return {
        output: { criados: created.map((c) => ({ id: c.id, tipo: KIND_OUT[c.type!], ...(list.find((e) => ids.get(String(e.ref)) === c.id) ? { ref: list.find((e) => ids.get(String(e.ref)) === c.id)!.ref } : {}) })), ligacoes: edges.length },
        summary: `Criou ${created.length} ${created.length === 1 ? 'elemento' : 'elementos'}${edges.length ? ` e ${edges.length} ${edges.length === 1 ? 'ligação' : 'ligações'}` : ''}`,
      };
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
