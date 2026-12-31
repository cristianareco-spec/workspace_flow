/**
 * Rede: o espaço visto como pontos ligados (o "segundo cérebro").
 * Tudo aqui é regra pura, sem tela: montar a rede a partir dos quadros e simular as forças.
 * A simulação é nossa (Barnes-Hut em árvore de quadrantes), sem biblioteca de fora.
 */
import type { Board, Person, Space } from '../data/types';

export type NoRede = {
  id: string;
  rotulo: string;
  /** tipo do elemento do quadro, ou 'espaco' / 'pessoa' para os centros */
  tipo: string;
  espaco: string;
  /** chave do quadro onde o elemento mora (para abrir no mapa) */
  quadro?: string;
  /** id do elemento dentro do quadro */
  ref?: string;
  grau: number;
  cor?: string;
};
export type EloRede = { a: number; b: number; tipo: 'liga' | 'pertence' | 'pessoa' | 'subtela' | 'mencao' };
export type Rede = { nos: NoRede[]; elos: EloRede[] };

/** Elementos que são desenho solto e não viram ponto. */
const FORA = new Set(['draw', 'line', 'opening', 'pin']);
type D = Record<string, unknown>;
const txt = (v: unknown) => (v == null ? '' : String(v));

export function rotuloDe(tipo: string | undefined, d: D): string {
  const bruto = tipo === 'note' || tipo === 'text' || tipo === 'shape'
    ? txt(d.text).split('\n').map((l) => l.replace(/^[-*#>\s]+|\*\*/g, '')).filter(Boolean)[0] ?? txt(d.label)
    : txt(d.title ?? d.titulo ?? d.name ?? d.text ?? d.label);
  const limpo = bruto.replace(/\s+/g, ' ').trim();
  return limpo.length > 60 ? limpo.slice(0, 59) + '…' : limpo;
}

export type OpcoesRede = { so?: string; pessoas?: boolean };

/** Monta a rede de um espaço (opts.so) ou de todos os espaços não arquivados. */
export function montarRede(spaces: Space[], boards: Record<string, Board>, people: Record<string, Person>, opts: OpcoesRede = {}): Rede {
  const nos: NoRede[] = [];
  const elos: EloRede[] = [];
  const indice = new Map<string, number>();
  const visto = new Set<string>();
  const por = (n: NoRede) => { indice.set(n.id, nos.length); nos.push(n); return nos.length - 1; };
  const ligar = (a: number, b: number, tipo: EloRede['tipo']) => {
    if (a === b) return;
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (visto.has(k)) return;
    visto.add(k);
    elos.push({ a, b, tipo });
    if (tipo !== 'pertence') { nos[a].grau++; nos[b].grau++; }
  };
  /** textos com [[Nome de outro card]]: viram fio entre os dois, mesmo em espaços diferentes */
  const citam: { de: number; nomes: string[] }[] = [];
  const lista = spaces.filter((s) => (opts.so ? s.id === opts.so : !s.arquivado));
  for (const s of lista) {
    const centro = por({ id: `e:${s.id}`, rotulo: s.name, tipo: 'espaco', espaco: s.id, grau: 0 });
    const chaves = Object.keys(boards).filter((k) => k === s.id || k.startsWith(`${s.id}~`));
    // primeiro os pontos de todos os quadros, depois as ligações (a subtela aponta para a etapa do quadro pai)
    for (const k of chaves) {
      for (const n of boards[k]?.nodes ?? []) {
        const d = (n.data ?? {}) as D;
        if (d.draft || FORA.has(n.type ?? '')) continue;
        const rotulo = rotuloDe(n.type, d);
        if (!rotulo && (n.type === 'shape' || n.type === 'text' || n.type === 'group')) continue;
        const cit = [...`${txt(d.text)}\n${txt(d.body)}\n${txt(d.sub)}`.matchAll(/\[\[([^\[\]\n]{1,80})\]\]/g)].map((m) => m[1].trim().toLowerCase()).filter(Boolean);
        if (cit.length) citam.push({ de: nos.length, nomes: cit });
        por({ id: `${k}/${n.id}`, rotulo: rotulo || 'Sem título', tipo: n.type ?? 'card', espaco: s.id, quadro: k, ref: n.id, grau: 0, cor: typeof d.color === 'string' ? d.color : undefined });
      }
    }
    for (const k of chaves) {
      const b = boards[k];
      if (!b) continue;
      const pai = k === s.id ? centro : indice.get(`${s.id}/${k.slice(s.id.length + 1)}`) ?? centro;
      const comElo = new Set<number>();
      for (const e of b.edges ?? []) {
        const a = indice.get(`${k}/${e.source}`), c = indice.get(`${k}/${e.target}`);
        if (a == null || c == null) continue;
        ligar(a, c, 'liga');
        comElo.add(a); comElo.add(c);
      }
      for (const n of b.nodes ?? []) {
        const i = indice.get(`${k}/${n.id}`);
        if (i == null) continue;
        const d = (n.data ?? {}) as D;
        // elemento dentro de fase ou grupo fica preso ao pai; o resto, ao centro do quadro
        const dentro = n.parentId ? indice.get(`${k}/${n.parentId}`) : undefined;
        ligar(i, dentro ?? pai, pai !== centro && dentro == null ? 'subtela' : 'pertence');
        if (opts.pessoas !== false && typeof d.owner === 'string' && people[d.owner]) {
          const pid = `p:${d.owner}`;
          const p = indice.get(pid) ?? por({ id: pid, rotulo: people[d.owner].name, tipo: 'pessoa', espaco: '', grau: 0 });
          ligar(i, p, 'pessoa');
        }
      }
    }
  }
  if (citam.length) {
    const porNome = new Map<string, number>();
    nos.forEach((n, i) => { const k = n.rotulo.toLowerCase(); if (n.tipo !== 'pessoa' && !porNome.has(k)) porNome.set(k, i); });
    for (const c of citam) for (const nome of c.nomes) { const alvo = porNome.get(nome); if (alvo != null) ligar(c.de, alvo, 'mencao'); }
  }
  return { nos, elos };
}

/* ---------- Simulação de forças ---------- */

export type Sim = {
  n: number;
  x: Float32Array; y: Float32Array; vx: Float32Array; vy: Float32Array;
  /** ponto preso pelo arrasto (-1 = nenhum) */
  preso: number;
  alfa: number;
  elos: EloRede[];
  massa: Float32Array;
  /** 1 = ponto que a pessoa arrastou e deixou ali; as forças não o tiram do lugar */
  fixo: Uint8Array;
};

/** O que fica guardado da rede: onde cada ponto estava e quais a pessoa fixou. */
export type RedeGuardada = { p: Record<string, [number, number]>; f: string[] };

/** Posições de partida: espiral determinística (mesma rede, mesmo desenho). */
/** `guardadas`: posições de uma visita anterior (id do ponto → [x, y]); a rede reabre do jeito que a pessoa deixou. */
export function criarSim(rede: Rede, guardadas?: RedeGuardada): Sim {
  const n = rede.nos.length;
  const s: Sim = { n, x: new Float32Array(n), y: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), preso: -1, alfa: 1, elos: rede.elos, massa: new Float32Array(n), fixo: new Uint8Array(n) };
  const fixos = new Set(Array.isArray(guardadas?.f) ? guardadas!.f : []);
  const passo = 26;
  let conhecidos = 0;
  for (let i = 0; i < n; i++) {
    const r = passo * Math.sqrt(i + 0.5), a = i * 2.399963229728653;
    s.x[i] = r * Math.cos(a); s.y[i] = r * Math.sin(a);
    const no = rede.nos[i];
    const g = guardadas?.p?.[no.id];
    if (Array.isArray(g) && Number.isFinite(g[0]) && Number.isFinite(g[1])) { s.x[i] = g[0]; s.y[i] = g[1]; conhecidos++; if (fixos.has(no.id)) s.fixo[i] = 1; }
    s.massa[i] = no.tipo === 'espaco' ? 6 : no.tipo === 'pessoa' ? 3 : 1 + Math.min(no.grau, 12) * 0.15;
  }
  // quase tudo já tinha lugar: começa calma, só acomoda os pontos novos
  if (n > 0 && conhecidos / n >= 0.7) s.alfa = 0.02;
  return s;
}

/** Posições atuais, para guardar e reabrir igual. */
export function posicoes(rede: Rede, s: Sim): RedeGuardada {
  const p: Record<string, [number, number]> = {}, f: string[] = [];
  for (let i = 0; i < s.n; i++) { p[rede.nos[i].id] = [Math.round(s.x[i]), Math.round(s.y[i])]; if (s.fixo[i]) f.push(rede.nos[i].id); }
  return { p, f };
}

const COMPR: Record<EloRede['tipo'], number> = { liga: 84, pertence: 120, subtela: 96, pessoa: 200, mencao: 110 };
const RIGIDEZ: Record<EloRede['tipo'], number> = { liga: 0.09, pertence: 0.025, subtela: 0.05, pessoa: 0.006, mencao: 0.05 };

/** Árvore de quadrantes em vetores (sem objetos por nó, para aguentar milhares de pontos). */
function arvore(s: Sim) {
  const n = s.n;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { if (s.x[i] < x0) x0 = s.x[i]; if (s.x[i] > x1) x1 = s.x[i]; if (s.y[i] < y0) y0 = s.y[i]; if (s.y[i] > y1) y1 = s.y[i]; }
  const lado = Math.max(x1 - x0, y1 - y0, 1) * 1.01;
  const cap = Math.max(64, n * 8);
  const filho = new Int32Array(cap * 4).fill(-1);
  const corpo = new Int32Array(cap).fill(-1);
  const m = new Float32Array(cap), cx = new Float32Array(cap), cy = new Float32Array(cap);
  let total = 1;
  for (let i = 0; i < n; i++) {
    let c = 0, bx = x0, by = y0, l = lado, fundo = 0;
    for (;;) {
      const folha = filho[c * 4] === -1 && filho[c * 4 + 1] === -1 && filho[c * 4 + 2] === -1 && filho[c * 4 + 3] === -1;
      if (folha && corpo[c] === -1 && m[c] === 0) { corpo[c] = i; break; }
      if (folha && corpo[c] !== -1) {
        // divide: empurra o corpo antigo para o quadrante dele
        const j = corpo[c];
        if (fundo > 40 || total + 2 >= cap) break; // pontos empilhados: junta a massa aqui
        corpo[c] = -1;
        const h = l / 2, q = (s.x[j] >= bx + h ? 1 : 0) + (s.y[j] >= by + h ? 2 : 0);
        filho[c * 4 + q] = total; corpo[total] = j; total++;
      }
      const h = l / 2, q = (s.x[i] >= bx + h ? 1 : 0) + (s.y[i] >= by + h ? 2 : 0);
      if (filho[c * 4 + q] === -1) { if (total + 1 >= cap) break; filho[c * 4 + q] = total; corpo[total] = i; total++; break; }
      c = filho[c * 4 + q]; if (q & 1) bx += h; if (q & 2) by += h; l = h; fundo++;
    }
  }
  // massas e centros, dos filhos para os pais (os filhos sempre têm índice maior)
  for (let c = total - 1; c >= 0; c--) {
    let mm = 0, sx = 0, sy = 0;
    if (corpo[c] !== -1) { const j = corpo[c]; mm = s.massa[j]; sx = s.x[j] * mm; sy = s.y[j] * mm; }
    for (let q = 0; q < 4; q++) { const f = filho[c * 4 + q]; if (f !== -1) { mm += m[f]; sx += cx[f] * m[f]; sy += cy[f] * m[f]; } }
    m[c] = mm; if (mm > 0) { cx[c] = sx / mm; cy[c] = sy / mm; }
  }
  return { filho, corpo, m, cx, cy, lado };
}

/** Um passo da simulação. Devolve a energia (para saber quando parou). */
export function passo(s: Sim, forca = 1): number {
  const n = s.n;
  if (!n) return 0;
  const a = s.alfa;
  const t = arvore(s);
  const pilha = new Int32Array(256), lados = new Float32Array(256);
  const REP = 2600 * forca, TETA2 = 0.81;
  for (let i = 0; i < n; i++) {
    let fx = 0, fy = 0, topo = 0;
    pilha[0] = 0; lados[0] = t.lado; topo = 1;
    while (topo) {
      topo--;
      const c = pilha[topo], l = lados[topo];
      if (t.m[c] === 0) continue;
      let dx = s.x[i] - t.cx[c], dy = s.y[i] - t.cy[c];
      let d2 = dx * dx + dy * dy;
      const folha = t.corpo[c] !== -1;
      if (folha || l * l < TETA2 * d2) {
        if (t.corpo[c] === i) continue;
        if (d2 < 1) { dx = ((i * 7919) % 13) - 6 || 1; dy = ((i * 104729) % 11) - 5 || 1; d2 = dx * dx + dy * dy; }
        const f = (REP * t.m[c]) / d2;
        const d = Math.sqrt(d2);
        fx += (dx / d) * f; fy += (dy / d) * f;
      } else {
        for (let q = 0; q < 4; q++) { const fi = t.filho[c * 4 + q]; if (fi !== -1 && topo < 255) { pilha[topo] = fi; lados[topo] = l / 2; topo++; } }
      }
    }
    // gravidade leve para o centro: os soltos formam o anel de fora em vez de fugir
    fx -= s.x[i] * 0.01; fy -= s.y[i] * 0.01;
    s.vx[i] += (fx / s.massa[i]) * a * 0.05; s.vy[i] += (fy / s.massa[i]) * a * 0.05;
  }
  for (const e of s.elos) {
    const dx = s.x[e.b] - s.x[e.a], dy = s.y[e.b] - s.y[e.a];
    const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
    const f = (d - COMPR[e.tipo]) * RIGIDEZ[e.tipo] * a;
    const ux = (dx / d) * f, uy = (dy / d) * f;
    const ma = s.massa[e.a], mb = s.massa[e.b], soma = ma + mb;
    s.vx[e.a] += ux * (mb / soma) * 2; s.vy[e.a] += uy * (mb / soma) * 2;
    s.vx[e.b] -= ux * (ma / soma) * 2; s.vy[e.b] -= uy * (ma / soma) * 2;
  }
  let energia = 0;
  for (let i = 0; i < n; i++) {
    if (i === s.preso || s.fixo[i]) { s.vx[i] = 0; s.vy[i] = 0; continue; }
    s.vx[i] *= 0.6; s.vy[i] *= 0.6;
    const v = Math.hypot(s.vx[i], s.vy[i]);
    if (v > 40) { s.vx[i] *= 40 / v; s.vy[i] *= 40 / v; }
    s.x[i] += s.vx[i]; s.y[i] += s.vy[i];
    energia += s.vx[i] * s.vx[i] + s.vy[i] * s.vy[i];
  }
  s.alfa = Math.max(0.02, s.alfa * 0.992);
  return energia / n;
}

/** Vizinhos de cada ponto (para acender as ligações ao passar o mouse). */
export function vizinhos(rede: Rede): number[][] {
  const v: number[][] = rede.nos.map(() => []);
  for (const e of rede.elos) { if (e.tipo === 'pertence') continue; v[e.a].push(e.b); v[e.b].push(e.a); }
  return v;
}

export function limites(s: Sim) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < s.n; i++) { if (s.x[i] < x0) x0 = s.x[i]; if (s.x[i] > x1) x1 = s.x[i]; if (s.y[i] < y0) y0 = s.y[i]; if (s.y[i] > y1) y1 = s.y[i]; }
  return s.n ? { x0, y0, x1, y1 } : { x0: -1, y0: -1, x1: 1, y1: 1 };
}
