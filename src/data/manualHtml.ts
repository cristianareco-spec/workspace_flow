/**
 * Manual em HTML (0.23): transforma um espaço (fases, etapas, conteúdo e as subtelas de cada etapa)
 * em um único arquivo .html que abre em qualquer navegador, sem internet e sem o trama.
 *
 * O mesmo arquivo leva os dados do espaço, então quem tem o trama importa e continua de onde parou.
 * Com senha, tudo (o texto que se lê e os dados) vai cifrado: ver cofreArquivo.ts.
 *
 * Regras de segurança deste arquivo:
 * - todo texto do usuário passa por `esc` antes de virar HTML; links só http(s);
 * - a página exportada tem uma política que proíbe qualquer acesso à rede;
 * - o que sai e o que entra passa por `higienizar`: pastas do computador, comandos que rodam sozinhos
 *   e endereços estranhos não viajam no arquivo nem são aceitos na importação.
 */
import type { Envelope } from './cofreArquivo';
import { limparHistorias, type Historia } from './puxarFio.ts';
import { normScene } from './scene.ts';
import { CERTO_PADRAO, normJornada } from './jornada.ts';
import { desenhar, desenhoSvg, PALETA_CLARA } from './jornadaDesenho.ts';
import { pontosOk } from './formas.ts';

type Rec = Record<string, unknown>;
export type No = { id: string; type?: string; position: { x: number; y: number }; parentId?: string; data: Rec; width?: number; height?: number; [k: string]: unknown };
export type Liga = { id: string; source: string; target: string; [k: string]: unknown };
export type Quadro = { nodes: No[]; edges: Liga[]; /** as histórias do quadro (0.43) */ historias?: Historia[] };
export type Pacote = {
  formato: 'trama-espaco'; versao: 2; exportadoEm: string;
  space: Rec & { id: string; name: string };
  board: Quadro;
  /** Subtelas: o quadro de dentro de cada etapa, pela id da etapa. */
  sub: Record<string, Quadro>;
  /** Nome de quem aparece como responsável (só o nome). */
  pessoas: Record<string, string>;
  /** Imagens embutidas (data URL), pela chave usada em `trama-arq:chave`. */
  arquivos: Record<string, string>;
};

export const ARQ = 'trama-arq:';
const s = (v: unknown) => (v == null ? '' : String(v));

/* ---------- Texto seguro ---------- */
export const esc = (v: unknown) => s(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/** Só endereços que podem virar link clicável. */
export const linkSeguro = (u: unknown) => { const t = s(u).trim(); return /^https?:\/\/[^\s<>"']+$/i.test(t) ? t : ''; };

function emLinha(t: string): string {
  return esc(t)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/(^|[\s(])_([^_\s][^_]*)_/g, '$1<em>$2</em>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, (_m, a: string, u: string) => `${a}<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
}

/** Markdown simples (o mesmo do app: títulos, listas, caixas de marcar, negrito, itálico, código) para HTML seguro. */
export function mdHtml(texto: unknown): string {
  const out: string[] = [];
  let lista: { tag: 'ul' | 'ol'; itens: string[] } | null = null;
  let par: string[] = [];
  const fechaPar = () => { if (par.length) { out.push(`<p>${emLinha(par.join(' '))}</p>`); par = []; } };
  const fechaLista = () => { if (lista) { out.push(`<${lista.tag}>${lista.itens.join('')}</${lista.tag}>`); lista = null; } };
  for (const bruta of s(texto).replace(/\r/g, '').split('\n')) {
    const l = bruta.trimEnd();
    if (!l.trim()) { fechaPar(); fechaLista(); continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(l), ul = /^\s*[-*•]\s+(?:\[( |x)\]\s+)?(.*)$/i.exec(l), ol = /^\s*\d+[.)]\s+(.*)$/.exec(l);
    if (h) { fechaPar(); fechaLista(); out.push(`<h${h[1].length <= 2 ? 3 : 4}>${emLinha(h[2])}</h${h[1].length <= 2 ? 3 : 4}>`); continue; }
    if (ul || ol) {
      fechaPar();
      const tag = ol ? 'ol' : 'ul';
      if (!lista || lista.tag !== tag) { fechaLista(); lista = { tag, itens: [] }; }
      const marca = ul && ul[1] !== undefined ? `<span class="cx${ul[1].toLowerCase() === 'x' ? ' ok' : ''}"></span>` : '';
      lista.itens.push(`<li${marca ? ' class="tem-cx"' : ''}>${marca}${emLinha(ol ? ol[1] : ul![2])}</li>`);
      continue;
    }
    fechaLista(); par.push(l.trim());
  }
  fechaPar(); fechaLista();
  return out.join('\n');
}

/* ---------- O que viaja no arquivo ---------- */
const TIPO_OK = /^[a-z][a-z0-9-]{0,30}$/;
const urlOk = (u: unknown) => { const t = s(u); return /^https?:\/\//i.test(t) || /^data:image\/(png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(t) || t.startsWith(ARQ); };
/** Campos que guardam imagem: viajam embutidos no arquivo. */
export const CAMPOS_IMG = ['url', 'thumb', 'photo', 'foto', 'bg', 'image', 'imagem', 'logo', 'preview'];
const CAMPOS_URL = [...CAMPOS_IMG, 'clip', 'img', 'bgImg'];
/** Endereço que só vale neste computador (no app) ou nesta aba (no navegador). */
const daqui = (u: string) => /^(trama:\/\/arquivos\/|blob:)/i.test(u);
const guardado = (u: string) => /^trama:\/\/arquivos\/[^/\\]+$/.test(u);
/** Campos que só viram texto na tela. Aqui a pessoa pode escrever o que quiser, até um caminho de rede. */
const SO_TEXTO = new Set(['text', 'texto', 'body', 'label', 'title', 'sub', 'name', 'nome', 'note', 'notas', 'nota', 'content', 'prompt', 'pergunta', 'conclusao', 'out', 't', 's', 'v', 'n', 'desc', 'obs', 'code', 'recado']);
/** Texto solto que um card usaria como endereço, cor ou arquivo: abre o disco, chama outro computador da rede ou roda um programa. */
const PERIGO = /^(?:file|trama|blob|filesystem|javascript|vbscript|view-source|search|ms-[\w.-]+|search-ms):\S|^[\\/]{2}[^\\/\s]+[\\/]|url\s*\(/i;
// eslint-disable-next-line no-control-regex
const perigoso = (t: string) => t.length < 100_000 && PERIGO.test(t.replace(/[\u0000-\u001f\u007f]/g, '').trim());
/** Aparelho da rede da pessoa (roteador, câmera): a imagem de um card carrega sem clique, e chamaria ele. */
function daRede(u: string): boolean {
  if (!/^https?:/i.test(u)) return false;
  let h = ''; try { h = new URL(u).hostname.replace(/\.$/, ''); } catch { return true; }
  return h.startsWith('[') || /^\d+(?:\.\d+){3}$/.test(h) || !h.includes('.') || /\.(?:local|lan|home|internal|localhost)$/.test(h);
}
/** O que fica dos endereços deste computador: nada, só as imagens (vão ser embutidas) ou tudo o que está guardado no trama. */
type Guardados = false | true | 'tudo';
type Regra = { guardados: Guardados; /** O card abre este endereço só com um clique. */ clique?: boolean; /** Os ajustes de um passo de automação: dados de outro programa, que aqui só aparecem escritos. */ cru?: boolean };
/** Campos que a tela escreve ou usa como nome: um objeto no lugar derruba o quadro inteiro. */
const ESCRITO = new Set(['title', 'label', 'text', 'body', 'name', 'sub', 'content', 'note', 'nota', 'owner', 'url', 'icon', 'color', 'kind', 'service', 'file', 'preset', 'status', 'desc']);

function limparDados(v: unknown, regra: Regra, fundo = 0, chave = ''): unknown {
  if (fundo > 12) return undefined;
  if (Array.isArray(v)) return !regra.cru && CAMPOS_URL.includes(chave) ? undefined : v.slice(0, 5000).map((x) => limparDados(x, regra, fundo + 1, chave)).filter((x) => x !== undefined);
  if (v && typeof v === 'object') {
    const o: Rec = {};
    for (const [k, x] of Object.entries(v as Rec)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (k === 'params') { o[k] = limparDados(x, { ...regra, cru: true }, fundo + 1, k); continue; }
      if (!regra.cru && ESCRITO.has(k) && x !== null && typeof x === 'object') continue;
      if (!regra.cru && CAMPOS_URL.includes(k) && typeof x === 'string') { if (enderecoFica(k, x, regra)) o[k] = x; continue; }
      const y = limparDados(x, regra, fundo + 1, k);
      if (y !== undefined) o[k] = y;
    }
    return o;
  }
  if (typeof v === 'string') {
    if (!regra.cru && !SO_TEXTO.has(chave) && perigoso(v) && !(regra.guardados === 'tudo' && guardado(v))) return undefined;
    // Imagem embutida cortada no meio não serve: ou vem inteira, ou não vem.
    return v.length <= 400_000 ? v : /^data:/i.test(v) ? undefined : v.slice(0, 400_000);
  }
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'boolean' || v === null) return v;
  return undefined;
}
function enderecoFica(k: string, u: string, regra: Regra): boolean {
  if (k === 'bg' && /^(?:[a-z]{1,20}|#[0-9a-f]{3,8})$/i.test(u)) return true; // na cena 3D é o nome do fundo
  if (urlOk(u)) return (k === 'url' && !!regra.clique) || !daRede(u);
  return regra.guardados === 'tudo' ? guardado(u) : regra.guardados && CAMPOS_IMG.includes(k) && daqui(u);
}

/** Cards que só abrem o endereço quando a pessoa clica. */
const ABRE_COM_CLIQUE = new Set(['link', 'web', 'embed', 'doc']);
/** Listas que a tela percorre sem perguntar: de quê (objeto, texto ou número) e se o card não vive sem ela. */
const LISTAS: Record<string, Record<string, ['object' | 'string' | 'number', boolean?]>> = {
  step: { attachments: ['object', true] }, checklist: { items: ['object', true] }, table: { fields: ['object', true] }, lanes: { lanes: ['string', true] }, group: { rows: ['object', true] },
  web: { tabs: ['object', true], treinos: ['object'], telas: ['object'] }, card: { tags: ['object'], tasks: ['object'], people: ['string'] }, widget: { values: ['number'], labels: ['string'], items: ['object'] },
  dev: { blocks: ['string'], inputs: ['string'], outputs: ['string'], fields: ['string'], values: ['number'], tabs: ['string'], feed: ['object'], prs: ['object'], files: ['object'], evid: ['object'], duvidas: ['string'], achados: ['object'], execs: ['object'] },
};
const lista = (v: unknown, de: string) => (Array.isArray(v) ? v.filter((x) => x !== null && typeof x === de && !Array.isArray(x)) : undefined);
const letraOk = (v: unknown) => typeof v === 'number' && v >= 6 && v <= 120;
/** Caminho preso, lugar e letra do rótulo que não forem número saem: a ligação volta à rota automática. */
function acertarLiga(d: Rec): Rec {
  if ('pontos' in d && !pontosOk(d.pontos)) delete d.pontos;
  if ('em' in d && !(typeof d.em === 'number' && d.em >= 0 && d.em <= 1)) delete d.em;
  if ('letra' in d && !letraOk(d.letra)) delete d.letra;
  return d;
}
/** Um card com lista ou texto no formato errado derruba a tela inteira: aqui ele volta ao formato que a tela espera. */
function acertarFormato(type: string, d: Rec): Rec | null {
  if (type === 'cena') d = normScene(d) as unknown as Rec;
  // cada fase, papel, passo e ligação é remontado campo por campo: o que a Jornada não conhece não entra
  if (type === 'jornada') return normJornada(d) as unknown as Rec;
  // o quadro procura anexos em todo card, e não só na etapa
  for (const [k, [de, precisa]] of Object.entries({ attachments: ['object'], ...LISTAS[type] } as (typeof LISTAS)[string])) {
    const l = lista(d[k], de);
    if (l) d[k] = l; else if (precisa) d[k] = []; else delete d[k];
  }
  if (type === 'web') d.tabs = (d.tabs as Rec[]).map((t, i) => ({ ...t, id: s(t.id) || `aba-${i}`, title: s(t.title), url: s(t.url), notes: (lista(t.notes, 'object') as Rec[] | undefined ?? []).map((n, k) => ({ ...n, id: s(n.id) || `n-${k}`, title: s(n.title), text: s(n.text) })) }));
  if (type === 'line') {
    const p = (Array.isArray(d.points) ? d.points : []).filter((x) => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite));
    if (p.length < 2) return null;
    d.points = p;
  }
  if (type === 'shape' && 'letra' in d && !letraOk(d.letra)) delete d.letra;
  if (type === 'draw' && typeof d.d !== 'string') return null;
  return d;
}
/** O pedido de rodar vale uma vez, para o card em que a pessoa clicou. Cópia dele (colada, duplicada, da biblioteca) nasce parada. */
export function semRodar<T extends { data: Record<string, unknown> }>(n: T): T {
  if (!('auto' in n.data)) return n;
  const { auto, ...data } = n.data; void auto;
  return { ...n, data };
}

/**
 * Deixa um quadro pronto para sair do computador ou para entrar nele.
 * Tira o que é desta máquina (pasta do projeto, comando que roda sozinho, sessão de terminal) e o que
 * não é dado (funções, endereços que não sejam http(s) ou imagem embutida). `tipos`, quando vem,
 * descarta elementos que este trama não conhece: é um quadro chegando, e as páginas dos cards esperam o clique da pessoa.
 * `guardados`: `true` para quem vai trocar logo as imagens guardadas aqui por cópias dentro do arquivo, então os endereços
 * delas ficam; `'tudo'` para o que volta ao mesmo computador (colar, cópia de segurança), em que o arquivo já está aqui.
 */
export function higienizar(q: unknown, tipos?: Set<string>, guardados: Guardados = false): Quadro {
  const bruto = (q ?? {}) as { nodes?: unknown; edges?: unknown; historias?: unknown };
  const nodes: No[] = [];
  const ids = new Set<string>();
  for (const n of (Array.isArray(bruto.nodes) ? bruto.nodes : []).slice(0, 5000) as Rec[]) {
    if (!n || typeof n !== 'object') continue;
    const id = s(n.id), type = s(n.type);
    const p = n.position as { x?: unknown; y?: unknown } | undefined;
    if (!id || id.length > 80 || ids.has(id) || !TIPO_OK.test(type) || (tipos && !tipos.has(type))) continue;
    const x = Number(p?.x), y = Number(p?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const limpo = limparDados(n.data, { guardados, clique: ABRE_COM_CLIQUE.has(type) });
    const data = acertarFormato(type, limpo && typeof limpo === 'object' && !Array.isArray(limpo) ? (limpo as Rec) : {});
    if (!data) continue;
    delete data.auto;
    if (type === 'dev' || type === 'embed') {
      for (const k of ['root', 'usar', 'retomar', 'sessao', 'session', 'pid', 'watching', 'cwd', 'env']) delete data[k];
      if (type === 'dev' && data.kind === 'terminal' && data.preset === 'rodar') data.preset = 'shell';
      if (type === 'embed' && data.url && !/^https?:\/\//i.test(s(data.url))) delete data.url;
      if (type === 'embed' && tipos && data.url) data.parada = true;
    }
    const no: No = { id, type, position: { x, y }, data };
    const num = (k: string) => { const v = Number(n[k]); if (Number.isFinite(v) && v > 0 && v < 20000) no[k] = v; };
    num('width'); num('height');
    if (typeof n.zIndex === 'number' && Number.isFinite(n.zIndex)) no.zIndex = n.zIndex;
    if (typeof n.parentId === 'string') no.parentId = n.parentId;
    if (typeof n.dragHandle === 'string' && /^\.[a-z-]{1,30}$/.test(n.dragHandle)) no.dragHandle = n.dragHandle;
    if (n.selectable === false) no.selectable = false;
    const st = n.style as { width?: unknown; height?: unknown } | undefined;
    if (st && Number.isFinite(Number(st.width)) && Number.isFinite(Number(st.height))) no.style = { width: Number(st.width), height: Number(st.height) };
    ids.add(id); nodes.push(no);
  }
  for (const n of nodes) if (n.parentId && !ids.has(n.parentId)) delete n.parentId;
  const edges: Liga[] = [];
  const eids = new Set<string>();
  for (const e of (Array.isArray(bruto.edges) ? bruto.edges : []).slice(0, 10000) as Rec[]) {
    if (!e || typeof e !== 'object') continue;
    const id = s(e.id), source = s(e.source), target = s(e.target);
    if (!id || eids.has(id) || !ids.has(source) || !ids.has(target)) continue;
    const lado = (v: unknown) => (typeof v === 'string' && /^[a-z0-9_-]{1,24}$/i.test(v) ? v : undefined);
    eids.add(id);
    edges.push({ id, source, target, type: 'flow', sourceHandle: lado(e.sourceHandle), targetHandle: lado(e.targetHandle), data: acertarLiga((limparDados(e.data, { guardados: false }) ?? {}) as Rec) });
  }
  const historias = limparHistorias(bruto.historias);
  return { nodes, edges, ...(historias.length ? { historias } : {}) };
}

/** Confere e limpa um pacote recebido (de um .trama.json ou de um HTML exportado). Lança se não for um espaço do trama. */
export function validarPacote(v: unknown, tipos?: Set<string>): Pacote {
  const p = v as Partial<Pacote> | null;
  if (!p || p.formato !== 'trama-espaco' || !p.space || typeof p.space !== 'object' || !p.board) throw new Error('Este arquivo não é um espaço exportado do trama.');
  const sp = limparDados(p.space, { guardados: false }) as Rec;
  const nome = s(sp.name).trim().slice(0, 120) || 'Espaço importado';
  const sub: Record<string, Quadro> = {};
  for (const [k, q] of Object.entries((p.sub ?? {}) as Rec).slice(0, 2000)) if (/^[\w-]{1,80}$/.test(k)) sub[k] = higienizar(q, tipos);
  const arquivos: Record<string, string> = {};
  for (const [k, u] of Object.entries((p.arquivos ?? {}) as Rec).slice(0, 2000)) if (/^[\w-]{1,40}$/.test(k) && typeof u === 'string' && /^data:image\/(png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(u)) arquivos[k] = u;
  const pessoas: Record<string, string> = {};
  for (const [k, n] of Object.entries((p.pessoas ?? {}) as Rec).slice(0, 500)) if (/^[\w-]{1,40}$/.test(k)) pessoas[k] = s(n).slice(0, 80);
  return { formato: 'trama-espaco', versao: 2, exportadoEm: s(p.exportadoEm).slice(0, 40), space: { ...sp, id: s(sp.id).slice(0, 80) || 'espaco', name: nome }, board: higienizar(p.board, tipos), sub, pessoas, arquivos };
}

/* ---------- Conteúdo: do quadro para páginas ---------- */
const ROTULO: Record<string, string> = { step: 'Etapa', decision: 'Decisão', milestone: 'Marco', note: 'Nota', text: 'Texto', doc: 'Documento', image: 'Imagem', media: 'Vídeo ou áudio', link: 'Link', checklist: 'Checklist', table: 'Tabela', card: 'Card', web: 'Tela ao vivo', widget: 'Indicador', dev: 'Card de desenvolvimento', embed: 'Arquivo conectado', group: 'Grupo', hub: 'Fonte', app: 'Aplicativo', shape: 'Forma', jornada: 'Jornada' };
const STATUS: Record<string, string> = { ok: 'Pronta', review: 'Em revisão', pending: 'Pendente' };
const titulo = (n: No) => { const d = n.data; const t = n.type === 'note' ? s(d.label) : s(d.title ?? d.name ?? d.label); return t.trim(); };
const ordem = (a: No, b: No) => (Number(a.data.n) || 999) - (Number(b.data.n) || 999) || a.position.y - b.position.y || a.position.x - b.position.x;
const img = (u: unknown, alt: string) => { const t = s(u); return t.startsWith(ARQ) ? `<figure class="fig"><img data-arq="${esc(t.slice(ARQ.length))}" alt="${esc(alt)}" loading="lazy"><figcaption>${esc(alt)}</figcaption></figure>` : ''; };

/** Um elemento (nota, checklist, imagem, tabela…) como bloco do manual. */
function bloco(n: No, _p: Pacote): string {
  const d = n.data, t = titulo(n);
  switch (n.type) {
    case 'note': return `<aside class="nota c-${esc(s(d.color) || 'amarelo')}">${t ? `<b class="rot">${esc(t)}</b>` : ''}${mdHtml(d.text)}</aside>`;
    case 'text': return s(d.text).trim() ? `<div class="solto">${mdHtml(d.text)}</div>` : '';
    case 'checklist': {
      const itens = (Array.isArray(d.items) ? d.items : []) as { t?: unknown; done?: unknown }[];
      return `<section class="bl"><h4>${esc(t || 'Checklist')}</h4><ul class="chk">${itens.map((i, k) => `<li><label><input type="checkbox" data-chk="${esc(n.id)}:${k}"${i.done ? ' checked' : ''}><span>${emLinha(s(i.t))}</span></label></li>`).join('')}</ul></section>`;
    }
    case 'image': { const u = linkSeguro(d.url); return img(d.url, t || 'Imagem') || (u ? `<p class="lk"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t || 'Imagem')}</a></p>` : `<p class="falta">Imagem “${esc(t)}” não incluída no arquivo.</p>`); }
    case 'doc': return `<section class="bl"><h4>${esc(t || 'Documento')}</h4>${s(d.body).trim() ? mdHtml(d.body) : `<p class="falta">Arquivo anexado no trama${d.pages ? ` (${esc(d.pages)} pág.)` : ''}. Não vai dentro deste HTML.</p>`}</section>`;
    case 'media': return `<p class="falta">Vídeo ou áudio “${esc(t)}”${d.minutes ? ` (${esc(d.minutes)} min)` : ''}: abra no trama para assistir.</p>`;
    case 'link': { const u = linkSeguro(d.url); return u ? `<p class="lk"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t || u)}</a></p>` : ''; }
    case 'table': {
      const f = (Array.isArray(d.fields) ? d.fields : []) as { n?: unknown; t?: unknown; k?: unknown }[];
      return `<section class="bl"><h4>${esc(t || 'Tabela')}</h4><table><thead><tr><th>Campo</th><th>Tipo</th><th>Chave</th></tr></thead><tbody>${f.map((x) => `<tr><td>${esc(x.n)}</td><td>${esc(x.t)}</td><td>${esc(x.k)}</td></tr>`).join('')}</tbody></table></section>`;
    }
    case 'card': {
      const tags = (Array.isArray(d.tags) ? d.tags : []) as { t?: unknown }[];
      return `<section class="bl cardx"><h4>${esc(t || 'Card')}</h4>${s(d.text).trim() ? mdHtml(d.text) : ''}${tags.length ? `<p class="tags">${tags.map((x) => `<span>${esc(x.t)}</span>`).join('')}</p>` : ''}</section>`;
    }
    case 'web': {
      const tabs = (Array.isArray(d.tabs) ? d.tabs : []) as { title?: unknown; url?: unknown; thumb?: unknown; notes?: { title?: unknown; text?: unknown }[] }[];
      return `<section class="bl"><h4>${esc(t || 'Tela ao vivo')}</h4>${tabs.map((a) => {
        const u = linkSeguro(a.url), notas = Array.isArray(a.notes) ? a.notes : [];
        return `<div class="tela">${img(a.thumb, s(a.title) || 'Tela')}${u ? `<p class="lk"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s(a.title) || u)}</a></p>` : ''}${notas.length ? `<ol class="expl">${notas.map((x) => `<li><b>${esc(x.title)}</b> ${emLinha(s(x.text))}</li>`).join('')}</ol>` : ''}</div>`;
      }).join('')}</section>`;
    }
    case 'decision': return `<p class="dec"><b>Decisão:</b> ${esc(t)}</p>`;
    case 'milestone': return `<p class="dec"><b>Marco${d.date ? ` (${esc(d.date)})` : ''}:</b> ${esc(t)}</p>${s(d.body).trim() ? mdHtml(d.body) : ''}`;
    case 'shape': return s(d.text).trim() ? `<p class="dec">${esc(d.text)}</p>` : '';
    case 'jornada': {
      const j = normJornada(d), quem = new Map(j.papeis.map((x) => [x.id, x.t]));
      return `<section class="bl"><h4>${esc(j.titulo || 'Jornada')}</h4>${j.sub ? `<p>${esc(j.sub)}</p>` : ''}<div class="jor" tabindex="0" role="img" aria-label="Desenho da jornada">${desenhoSvg(desenhar(j), PALETA_CLARA, "Inter, 'Segoe UI', Arial, sans-serif", true)}</div>${j.fases.map((f) => `<h5>${esc(f.t)}</h5><ol>${j.passos.filter((x) => x.fase === f.id).map((x) => `<li><b>${esc(quem.get(x.papel))}:</b> ${esc([x.nome, x.t, x.sub].filter(Boolean).join(' · '))}</li>`).join('')}</ol>${f.certo ? `<p><b>${esc(j.certo || CERTO_PADRAO)}:</b> ${esc(f.certo)}</p>` : ''}`).join('')}</section>`;
    }
    case 'phase': case 'lanes': case 'room': case 'opening': case 'draw': case 'line': case 'pin': return '';
    default: return t ? `<p class="outro"><span>${esc(ROTULO[s(n.type)] ?? 'Elemento')}</span> ${esc(t)}</p>` : '';
  }
}

type Pagina = { id: string; grupo: string; nome: string; curto: string; html: string };

/** Página de uma etapa: cabeçalho, conteúdo, de onde vem e para onde vai, e a subtela (o quadro de dentro). */
function paginaEtapa(n: No, grupo: string, p: Pacote): Pagina {
  const d = n.data;
  const nome = (no?: No) => (no ? titulo(no) || ROTULO[s(no.type)] || '' : '');
  const por = new Map(p.board.nodes.map((x) => [x.id, x]));
  const vem = p.board.edges.filter((e) => e.target === n.id).map((e) => nome(por.get(e.source))).filter(Boolean);
  const vai = p.board.edges.filter((e) => e.source === n.id).map((e) => nome(por.get(e.target))).filter(Boolean);
  const meta = [d.minutes ? `${esc(d.minutes)} min` : '', p.pessoas[s(d.owner)] ? esc(p.pessoas[s(d.owner)]) : '', STATUS[s(d.status)] ?? ''].filter(Boolean);
  const anexos = (Array.isArray(d.attachments) ? d.attachments : []) as { title?: unknown; meta?: unknown }[];
  const dentro = p.sub[n.id]?.nodes ?? [];
  const blocos = [...dentro].sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x).map((x) => (x.type === 'step' ? `<section class="bl"><h4>${esc(titulo(x))}</h4>${mdHtml(x.data.body)}</section>` : bloco(x, p))).filter(Boolean);
  const html = [
    `<header class="pg-hd"><span class="num">ETAPA ${esc(d.n)}</span><h2>${esc(titulo(n) || 'Etapa sem título')}</h2>${meta.length ? `<p class="meta">${meta.join(' · ')}</p>` : ''}</header>`,
    s(d.body).trim() ? `<div class="corpo">${mdHtml(d.body)}</div>` : (blocos.length ? '' : '<p class="falta">Esta etapa ainda não tem conteúdo escrito.</p>'),
    anexos.length ? `<section class="bl"><h4>Materiais de apoio</h4><ul class="anx">${anexos.map((a) => `<li>${esc(a.title)}${a.meta ? ` <small>${esc(a.meta)}</small>` : ''}</li>`).join('')}</ul></section>` : '',
    blocos.length ? `<section class="sub"><h3>Dentro desta etapa</h3>${blocos.join('\n')}</section>` : '',
    vem.length || vai.length ? `<footer class="fluxo">${vem.length ? `<span><b>Vem de</b> ${vem.map(esc).join(', ')}</span>` : ''}${vai.length ? `<span><b>Vai para</b> ${vai.map(esc).join(', ')}</span>` : ''}</footer>` : '',
  ].filter(Boolean).join('\n');
  return { id: 'e-' + n.id.replace(/[^\w-]/g, ''), grupo, nome: `${s(d.n)} ${titulo(n) || 'Etapa'}`.trim(), curto: titulo(n) || 'Etapa', html };
}

/** Monta as páginas do manual a partir do pacote. Função pura: o mesmo pacote dá sempre o mesmo HTML. */
export function paginas(p: Pacote): Pagina[] {
  const out: Pagina[] = [];
  const nos = p.board.nodes.filter((n) => !n.data.draft);
  const fases = nos.filter((n) => n.type === 'phase').sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);
  const etapas = nos.filter((n) => n.type === 'step');
  const min = etapas.reduce((t, e) => t + (Number(e.data.minutes) || 0), 0);
  const tempo = min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
  const resumo = [fases.length ? `${fases.length} ${fases.length === 1 ? 'fase' : 'fases'}` : '', etapas.length ? `${etapas.length} ${etapas.length === 1 ? 'etapa' : 'etapas'}` : '', min ? tempo : ''].filter(Boolean).join(' · ');
  const capa = [
    `<header class="capa"><span class="num">${esc(s(p.space.tipo ?? p.space.kind) || 'ESPAÇO').toUpperCase()}</span><h1>${esc(p.space.name)}</h1>${resumo ? `<p class="meta">${resumo}</p>` : ''}</header>`,
    p.arquivos.mapa ? `<figure class="fig mapa"><img data-arq="mapa" alt="Mapa do espaço ${esc(p.space.name)}"><figcaption>Mapa completo. Clique para ampliar.</figcaption></figure>` : '',
    fases.length ? `<ol class="sumario">${fases.map((f) => `<li><b>${esc(titulo(f))}</b><ol>${etapas.filter((e) => e.parentId === f.id).sort(ordem).map((e) => `<li><a href="#e-${esc(e.id.replace(/[^\w-]/g, ''))}">${esc(titulo(e) || 'Etapa')}</a></li>`).join('')}</ol></li>`).join('')}</ol>` : '',
  ].filter(Boolean).join('\n');
  out.push({ id: 'capa', grupo: '', nome: 'Visão geral', curto: 'Visão geral', html: capa });
  const soltas = (pai?: string) => nos.filter((n) => n.type !== 'step' && n.type !== 'phase' && (pai ? n.parentId === pai : !n.parentId)).sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x).map((n) => bloco(n, p)).filter(Boolean);
  for (const f of fases) {
    const g = titulo(f) || 'Fase';
    const extras = soltas(f.id);
    for (const e of etapas.filter((x) => x.parentId === f.id).sort(ordem)) out.push(paginaEtapa(e, g, p));
    if (extras.length) out.push({ id: 'f-' + f.id.replace(/[^\w-]/g, ''), grupo: g, nome: 'Materiais da fase', curto: 'Materiais', html: `<header class="pg-hd"><span class="num">${esc(g).toUpperCase()}</span><h2>Materiais da fase</h2></header>${extras.join('\n')}` });
  }
  const semFase = etapas.filter((e) => !e.parentId).sort(ordem);
  for (const e of semFase) out.push(paginaEtapa(e, fases.length ? 'Fora de fases' : 'Etapas', p));
  const gerais = soltas();
  if (gerais.length) out.push({ id: 'geral', grupo: fases.length || semFase.length ? 'Geral' : '', nome: 'Materiais do quadro', curto: 'Materiais', html: `<header class="pg-hd"><h2>Materiais do quadro</h2></header>${gerais.join('\n')}` });
  return out;
}

/** O miolo do manual (menu + páginas), sem a casca da página. É isto que vai cifrado quando há senha. */
export function corpoHtml(p: Pacote): string {
  const pgs = paginas(p);
  const grupos: string[] = [];
  for (const g of pgs) if (!grupos.includes(g.grupo)) grupos.push(g.grupo);
  const menu = grupos.map((g) => `${g ? `<p class="gr">${esc(g)}</p>` : ''}${pgs.filter((x) => x.grupo === g).map((x) => `<a href="#${x.id}" data-ir="${x.id}">${esc(x.nome)}</a>`).join('')}`).join('');
  return `<nav class="menu" aria-label="Conteúdo"><div class="marca"><b>${esc(p.space.name)}</b><small>Manual gerado no trama</small></div><input type="search" id="busca" placeholder="Buscar no manual" aria-label="Buscar no manual">${menu}</nav>
<main id="conteudo">${pgs.map((x) => `<article class="pg" id="${x.id}" data-nome="${esc(x.curto)}">${x.html}</article>`).join('\n')}
<div class="pe"><button type="button" id="ant">← Anterior</button><span id="onde"></span><button type="button" id="prox">Próxima →</button></div></main>`;
}

/* ---------- A casca: estilo e o pequeno programa do leitor ---------- */
const CSS = `
:root{--bg:#f6f7f9;--sf:#fff;--tx:#14161b;--t2:#5a6170;--ln:#e3e6ec;--ac:#D93A17;--acbg:#FFF3F0;--act:#B42F12;--acf:#fff;--ok:#0a7d4d;--r:14px;color-scheme:light}
html.escuro{--bg:#0f1115;--sf:#171a21;--tx:#eceef3;--t2:#9aa3b5;--ln:#262b36;--ac:#FF7A5C;--acbg:#3C2424;--act:#FF7A5C;--acf:#0A0A0A;--ok:#4cc38a;color-scheme:dark}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
#app{display:grid;grid-template-columns:300px minmax(0,1fr);min-height:100vh}
.menu{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;padding:22px 14px 28px;border-right:1px solid var(--ln);background:var(--sf);display:flex;flex-direction:column;gap:2px}
.marca{display:flex;flex-direction:column;padding:0 8px 14px}.marca b{font-size:17px;line-height:1.3}.marca small{color:var(--t2);font-size:12px}
#busca{height:36px;border:1px solid var(--ln);border-radius:10px;background:var(--bg);color:inherit;font:inherit;font-size:14px;padding:0 12px;margin:0 4px 10px;outline:0}#busca:focus{border-color:var(--ac)}
.menu .gr{margin:14px 8px 4px;font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--t2)}
.menu a{display:block;padding:7px 10px;border-radius:9px;color:inherit;text-decoration:none;font-size:14px;line-height:1.35}
.menu a:hover{background:var(--bg)}.menu a.on{background:var(--acbg);color:var(--act);font-weight:600}.menu a.fora{display:none}
main{padding:48px clamp(20px,6vw,88px) 120px;max-width:980px;width:100%}
.pg{scroll-margin-top:24px}.js .pg{display:none}.js .pg.on{display:block;animation:entra .28s ease}
@keyframes entra{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.num{display:inline-block;font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.09em;color:var(--act);background:var(--acbg);padding:6px 9px;border-radius:999px}
h1{font-size:clamp(30px,4.4vw,46px);line-height:1.12;margin:16px 0 8px;letter-spacing:-.02em}
h2{font-size:clamp(24px,3vw,32px);line-height:1.2;margin:14px 0 6px;letter-spacing:-.015em}
h3{font-size:19px;margin:30px 0 8px}h4{font-size:16px;margin:0 0 8px}
.meta{color:var(--t2);margin:0 0 6px;font-size:15px}
.corpo{margin-top:22px;font-size:17px}.corpo p,.bl p,.nota p{margin:0 0 12px}
ul,ol{padding-left:22px;margin:0 0 14px}li{margin:4px 0}
code{font:13.5px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--acbg);padding:2px 6px;border-radius:6px}
a{color:var(--ac)}
.bl,.nota,.fig{margin:18px 0;border:1px solid var(--ln);background:var(--sf);border-radius:var(--r);padding:18px 20px}
.sub{margin-top:36px;padding-top:6px;border-top:1px solid var(--ln)}
.nota{border-left:5px solid #f2c94c}.nota .rot{display:block;font:700 11px/1 ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--t2);margin-bottom:8px}
.nota.c-azul{border-left-color:#4c8dff}.nota.c-verde{border-left-color:#2fb37a}.nota.c-rosa{border-left-color:#ec5b9b}.nota.c-roxo{border-left-color:#8b6cf0}.nota.c-laranja{border-left-color:#f2994a}.nota.c-vermelho{border-left-color:#e5484d}.nota.c-cinza{border-left-color:#9aa3b5}
.chk{list-style:none;padding:0;margin:0}.chk label{display:flex;gap:10px;align-items:flex-start;padding:6px 0;cursor:pointer}.chk input{width:18px;height:18px;margin-top:4px;accent-color:var(--ac)}.chk input:checked+span{color:var(--t2);text-decoration:line-through}
li.tem-cx{list-style:none;margin-left:-22px}.cx{display:inline-block;width:14px;height:14px;border:1.5px solid var(--t2);border-radius:4px;margin-right:8px;vertical-align:-2px}.cx.ok{background:var(--ok);border-color:var(--ok)}
.fig{padding:10px;text-align:center}.fig img{max-width:100%;height:auto;border-radius:10px;display:block;margin:0 auto;cursor:zoom-in}.fig figcaption{color:var(--t2);font-size:13px;margin-top:8px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--ln)}th{color:var(--t2);font-weight:600}
.tags span,.outro span{display:inline-block;font-size:12px;background:var(--acbg);color:var(--act);padding:2px 9px;border-radius:999px;margin-right:6px}
.falta{color:var(--t2);font-style:italic}.dec{padding:10px 14px;background:var(--acbg);border-radius:10px}.expl{margin-top:10px}
.sumario{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin-top:26px}.sumario>li{border:1px solid var(--ln);background:var(--sf);border-radius:var(--r);padding:16px 18px;margin:0}.sumario ol{margin:8px 0 0;font-size:14.5px}
.fluxo{display:flex;flex-wrap:wrap;gap:8px 26px;margin-top:30px;padding-top:16px;border-top:1px solid var(--ln);color:var(--t2);font-size:14px}.fluxo b{color:var(--tx);font-weight:600}
.pe{display:none}.js .pe{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:44px;padding-top:20px;border-top:1px solid var(--ln)}
button{font:inherit;font-size:14px;font-weight:600;height:40px;padding:0 16px;border-radius:10px;border:1px solid var(--ln);background:var(--sf);color:inherit;cursor:pointer}button:hover:not(:disabled){border-color:var(--ac);color:var(--ac)}button:disabled{opacity:.4;cursor:default}
#onde{color:var(--t2);font-size:13px}
.topo{position:fixed;top:14px;right:16px;display:flex;gap:8px;z-index:5}.topo button{height:36px;padding:0 12px;font-size:13px}
#zoom{position:fixed;inset:0;background:rgba(8,10,14,.92);display:none;align-items:center;justify-content:center;z-index:20;cursor:zoom-out;padding:20px}#zoom.on{display:flex}#zoom img{max-width:100%;max-height:100%;border-radius:8px}
.tranca{min-height:100vh;display:grid;place-items:center;padding:24px}.tranca form{width:min(420px,100%);background:var(--sf);border:1px solid var(--ln);border-radius:18px;padding:30px 28px;display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 60px rgba(0,0,0,.12)}
.tranca h1{font-size:22px;margin:0}.tranca p{margin:0;color:var(--t2);font-size:14.5px}.tranca input{height:44px;border:1px solid var(--ln);border-radius:10px;background:var(--bg);color:inherit;font:inherit;padding:0 14px;outline:0}.tranca input:focus{border-color:var(--ac)}
.tranca button{background:var(--ac);border-color:var(--ac);color:var(--acf);height:44px}.tranca button:hover:not(:disabled){color:var(--acf);filter:brightness(1.08)}.tranca .erro{color:#d1344b;min-height:20px;font-size:14px}
@media (max-width:860px){#app{grid-template-columns:1fr}.menu{position:static;height:auto;border-right:0;border-bottom:1px solid var(--ln)}main{padding-top:28px}}
.jor{overflow-x:auto;border:1px solid var(--ln);border-radius:10px;background:#fff;margin:0 0 14px}.jor svg{display:block}
@media print{.menu,.pe,.topo,#zoom{display:none!important}#app{display:block}.js .pg{display:block!important;animation:none}.pg{break-before:page;padding-top:8px}.pg:first-of-type{break-before:auto}body{background:#fff}main{max-width:none;padding:0}.fig img{cursor:default}.jor{border:0}.jor svg{width:100%;height:auto}}
`;

/* O leitor é JavaScript simples, sem bibliotecas e sem rede. `ARQUIVOS` e `TITULO` chegam por argumento. */
const LEITOR = `
function iniciar(arquivos, chave){
  var d=document, h=d.documentElement; h.classList.add('js');
  d.querySelectorAll('img[data-arq]').forEach(function(i){ var u=arquivos[i.getAttribute('data-arq')]; if(u&&/^data:image\\//.test(u)) i.src=u; else if(i.closest('.fig')) i.closest('.fig').style.display='none'; });
  var pgs=[].slice.call(d.querySelectorAll('.pg')), links=[].slice.call(d.querySelectorAll('.menu a[data-ir]'));
  var ant=d.getElementById('ant'), prox=d.getElementById('prox'), onde=d.getElementById('onde'), at=0;
  function ir(i, rolar){
    at=Math.max(0,Math.min(pgs.length-1,i));
    pgs.forEach(function(p,k){p.classList.toggle('on',k===at)});
    links.forEach(function(a){a.classList.toggle('on',a.getAttribute('data-ir')===pgs[at].id)});
    ant.disabled=at===0; prox.disabled=at===pgs.length-1; onde.textContent=(at+1)+' de '+pgs.length;
    if(rolar!==false) window.scrollTo(0,0);
    try{ history.replaceState(null,'','#'+pgs[at].id) }catch(e){}
    var on=d.querySelector('.menu a.on'); if(on&&on.scrollIntoView) on.scrollIntoView({block:'nearest'});
  }
  function pelaHash(){ var id=location.hash.slice(1), i=pgs.findIndex(function(p){return p.id===id}); ir(i<0?0:i, false) }
  d.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href^="#"]');
    if(a){ var i=pgs.findIndex(function(p){return p.id===a.getAttribute('href').slice(1)}); if(i>=0){e.preventDefault(); ir(i)} return }
    var im=e.target.closest&&e.target.closest('.fig img'); var z=d.getElementById('zoom');
    if(im&&im.src){ z.firstChild.src=im.src; z.classList.add('on') } else if(e.target.closest&&e.target.closest('#zoom')) z.classList.remove('on');
  });
  ant.onclick=function(){ir(at-1)}; prox.onclick=function(){ir(at+1)};
  d.addEventListener('keydown',function(e){
    if(/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if(e.key==='ArrowRight') ir(at+1); if(e.key==='ArrowLeft') ir(at-1); if(e.key==='Escape') d.getElementById('zoom').classList.remove('on');
  });
  var b=d.getElementById('busca');
  if(b) b.oninput=function(){
    var t=b.value.trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');
    links.forEach(function(a){ var p=d.getElementById(a.getAttribute('data-ir')); var tx=(p?p.textContent:'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,''); a.classList.toggle('fora',!!t&&tx.indexOf(t)<0) });
  };
  var guarda={}; try{ guarda=JSON.parse(localStorage.getItem(chave)||'{}') }catch(e){}
  d.querySelectorAll('input[data-chk]').forEach(function(c){
    var k=c.getAttribute('data-chk'); if(k in guarda) c.checked=!!guarda[k];
    c.onchange=function(){ guarda[k]=c.checked; try{ localStorage.setItem(chave,JSON.stringify(guarda)) }catch(e){} };
  });
  d.getElementById('tema').onclick=function(){ var e=h.classList.toggle('escuro'); try{ localStorage.setItem('trama-manual-tema',e?'escuro':'claro') }catch(x){} };
  d.getElementById('imprimir').onclick=function(){ window.print() };
  window.addEventListener('hashchange',pelaHash); pelaHash();
}
try{ if(localStorage.getItem('trama-manual-tema')==='escuro'||(!localStorage.getItem('trama-manual-tema')&&matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('escuro') }catch(e){}
`;

/* Abre o arquivo com senha no navegador. Mesmo algoritmo de cofreArquivo.ts. */
const ABRIR = `
function b64(s){ var b=atob(s), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u }
async function abrir(env, senha){
  var base=await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
  var k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b64(env.sal),iterations:env.it}, base, {name:'AES-GCM',length:256}, false, ['decrypt']);
  var out=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(env.iv)}, k, b64(env.dados));
  return JSON.parse(new TextDecoder().decode(out));
}
(function(){
  var f=document.getElementById('tranca-form'), erro=document.getElementById('tranca-erro'), bt=f.querySelector('button');
  var env=JSON.parse(document.getElementById('trama-cofre').textContent);
  if(!window.crypto||!crypto.subtle){ erro.textContent='Este navegador não consegue abrir arquivos protegidos. Use o Chrome, o Edge, o Firefox ou o Safari atualizados.'; bt.disabled=true; return }
  f.onsubmit=async function(e){
    e.preventDefault(); erro.textContent=''; bt.disabled=true; bt.textContent='Abrindo…';
    try{
      var r=await abrir(env, f.senha.value);
      document.getElementById('app').innerHTML=r.corpo; document.getElementById('app').className='';
      document.querySelector('.topo').hidden=false;
      iniciar(r.pacote.arquivos||{}, CHAVE);
    }catch(x){ erro.textContent='Senha incorreta.'; bt.disabled=false; bt.textContent='Abrir'; f.senha.select() }
  };
})();
`;

const jsonSeguro = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/**
 * Página completa. Sem `cofre`, o conteúdo vai legível e os dados vão num bloco JSON.
 * Com `cofre` (o envelope de `{ corpo, pacote }` cifrado), a página só mostra o pedido de senha.
 */
export function paginaHtml(p: Pacote, cofre?: Envelope): string {
  const nome = esc(p.space.name);
  const chave = 'trama-manual:' + s(p.space.id).replace(/[^\w-]/g, '') + ':' + s(p.exportadoEm).replace(/[^\w-]/g, '');
  const topo = `<div class="topo"${cofre ? ' hidden' : ''}><button type="button" id="tema" title="Tema claro ou escuro">Tema</button><button type="button" id="imprimir" title="Imprimir ou salvar em PDF">Imprimir</button></div><div id="zoom"><img alt=""></div>`;
  const miolo = cofre
    ? `<div id="app" class="tranca"><form id="tranca-form" autocomplete="off"><span class="num">PROTEGIDO</span><h1>${nome}</h1><p>Este manual está protegido por senha. Peça a senha a quem enviou o arquivo.</p><input type="password" name="senha" placeholder="Senha" aria-label="Senha" required autofocus><p class="erro" id="tranca-erro" role="alert"></p><button type="submit">Abrir</button></form></div>
<script type="application/json" id="trama-cofre">${jsonSeguro(cofre)}</script>`
    : `<div id="app">${corpoHtml(p)}</div>
<script type="application/json" id="trama-dados">${jsonSeguro(p)}</script>`;
  const liga = cofre ? `var CHAVE=${jsonSeguro(chave)};${ABRIR}` : `iniciar(JSON.parse(document.getElementById('trama-dados').textContent).arquivos||{}, ${jsonSeguro(chave)});`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="generator" content="trama">
<title>${nome}</title>
<style>${CSS}</style>
</head>
<body>
${topo}
${miolo}
<noscript><p style="padding:16px;text-align:center">${cofre ? 'Ative o JavaScript do navegador para digitar a senha e abrir este manual.' : 'Com o JavaScript desligado o manual aparece inteiro em uma página só.'}</p></noscript>
<script>${LEITOR}${liga}</script>
</body>
</html>
`;
}

/** Lê um arquivo recebido (.trama.json ou o HTML exportado) e diz o que há dentro. Não executa nada do arquivo. */
export function lerArquivo(texto: string): { pacote: unknown } | { cofre: unknown } {
  const t = texto.replace(/^\uFEFF/, '').trimStart();
  if (t.length > 120_000_000) throw new Error('Arquivo grande demais para importar (limite de 120 MB).');
  if (t.startsWith('{')) { try { return { pacote: JSON.parse(t) }; } catch { throw new Error('Este arquivo não é um espaço exportado do trama.'); } }
  const bloco = (id: string) => { const m = new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`).exec(t); if (!m) return null; try { return JSON.parse(m[1]); } catch { return null; } };
  const cofre = bloco('trama-cofre');
  if (cofre) return { cofre };
  const pacote = bloco('trama-dados');
  if (pacote) return { pacote };
  throw new Error('Este arquivo não é um espaço exportado do trama.');
}
