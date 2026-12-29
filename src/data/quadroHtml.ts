/**
 * Espaço inteiro em um HTML (0.34): o quadro como imagem vetorial nítida em qualquer zoom, com arrastar,
 * aproximar, a estrutura do espaço, roteiro de apresentação, busca e, ao clicar num elemento, o que ele
 * é e com quem ele se liga. Abre offline em qualquer navegador, por e-mail ou pendrive.
 *
 * Segurança do arquivo: a página só roda o próprio script (CSP com nonce). Qualquer atributo de evento
 * ou <script> que tivesse escapado para a imagem do quadro não roda. Imagens só em data: (nada é
 * buscado na internet ao abrir). Com senha, tudo vai cifrado (AES-256-GCM, mesmo formato do manual).
 *
 * Funções puras (sem React nem Electron) para poder testar no Node.
 */
import type { Envelope } from './cofreArquivo';
import { normCard, normPipe, textoDoCard } from './pipes.ts';
import type { HistoriaPronta } from './puxarFio';
import { textosDaJornada } from './jornadaIA.ts';

export type ItemQuadro = {
  id: string; tipo: string; rotulo: string; titulo: string; texto: string;
  x: number; y: number; w: number; h: number;
  /** fase, moldura ou grupo: entra no roteiro e agrupa os outros */
  grupo?: boolean; pai?: string;
};
export type LigacaoQuadro = { de: string; para: string; rotulo: string };
export type QuadroPacote = {
  nome: string; exportadoEm: string;
  /** tamanho da imagem e onde o ponto (0,0) do quadro cai nela */
  largura: number; altura: number; zoom: number; dx: number; dy: number;
  fundo: string; escuro: boolean;
  svg: string; itens: ItemQuadro[]; ligacoes: LigacaoQuadro[]; roteiro: string[];
  /** Histórias contadas passo a passo (0.43). Sem elas, Apresentar segue o roteiro. */ historias?: HistoriaPronta[];
};

type NoBase = { id: string; type?: string; parentId?: string; position: { x: number; y: number }; width?: number; height?: number; measured?: { width?: number; height?: number }; data: unknown; hidden?: boolean };
type ArestaBase = { source: string; target: string; data?: unknown; label?: unknown };

const s = (v: unknown) => (v == null ? '' : String(v));
/** Texto simples: sem marcação, espaços juntos, tamanho limitado. */
export const textoPuro = (v: unknown, max = 600) => s(v).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/[#*_`>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Só estes campos saem na página: o texto que a pessoa vê no quadro.
 * Caminhos de arquivo, prompts, ramos, ids de nuvem e de sessão e linhas copiadas do Notion/CRM ficam de fora.
 */
const TEXTO_OK = /^(text|texto|body|corpo|desc|description|descricao|sub|subtitle|subtitulo|note|nota|caption|legenda|value|valor|unit|unidade|delta|quote|citacao|bio|role|papel|cargo|resumo|summary|items|itens|rows|linhas|campos|fields|cols|columns|colunas|steps|passos|options|opcoes|lanes|cards|bars|list|lista|tasks|tarefas|checklist|kpis|pontos|metas|goals|t|v|sim|nao|yes|no|kicker|eyebrow|headline|cta|preco|price|tipo_campo)$/i;
/** Os textos de um elemento: corpo, descrições, itens de listas e linhas de tabelas (sem cores, ícones e endereços). */
/** Dentro de uma lista que aparece (linhas de tabela, itens), só ficam de fora os campos técnicos. */
const TECNICO = /^(id|kind|type|shape|color|cor|cores|icon|icone|ink|fill|stroke|url|href|src|img|image|foto|file|file2|path|caminho|prompt|out|branch|ramo|repo|sessao|ref|sbRef|wfId|vercel|cloudflare|token|key|chave|secret|segredo|w|h|x|y|z)$/i;
export function textosDe(d: Record<string, unknown>, titulo = '', fundo = 0, dentro = false): string[] {
  const out: string[] = [];
  const add = (t: unknown) => { const x = textoPuro(t, 300); if (x && x !== titulo && !/^(#|rgb|var\(|https?:|data:|\d+(\.\d+)?(px|%)?$)/.test(x) && !out.includes(x)) out.push(x); };
  for (const [k, v] of Object.entries(d)) {
    if ((dentro ? TECNICO.test(k) : !TEXTO_OK.test(k)) || v == null) continue;
    if (typeof v === 'string') add(v);
    else if (Array.isArray(v) && fundo < 2) for (const it of v.slice(0, 40)) {
      if (typeof it === 'string' || typeof it === 'number') add(it);
      else if (it && typeof it === 'object') { const o = it as Record<string, unknown>; const t = o.t ?? o.text ?? o.titulo ?? o.title ?? o.label ?? o.nome ?? o.name; const st = typeof o.done === 'boolean' ? (o.done ? '✓ ' : '○ ') : ''; if (t != null) add(st + s(t)); else out.push(...textosDe(o, titulo, fundo + 1, true)); }
    }
    else if (typeof v === 'object' && fundo < 1) out.push(...textosDe(v as Record<string, unknown>, titulo, fundo + 1, dentro));
  }
  return out.slice(0, 30);
}

const GRUPOS = new Set(['phase', 'frame', 'section']);

/** Itens clicáveis, ligações e roteiro a partir dos elementos do quadro. */
export function itensDoQuadro(nodes: NoBase[], edges: ArestaBase[], rotuloDe: (tipo: string, d: Record<string, unknown>) => string, nomePessoa: (id: string) => string = (x) => x) {
  const porId = new Map(nodes.map((n) => [n.id, n]));
  const abs = (n: NoBase): { x: number; y: number } => {
    const p = n.parentId ? porId.get(n.parentId) : undefined;
    const pp = p ? abs(p) : { x: 0, y: 0 };
    return { x: n.position.x + pp.x, y: n.position.y + pp.y };
  };
  const itens: ItemQuadro[] = [];
  for (const n of nodes) {
    if (n.hidden) continue;
    const d = (n.data ?? {}) as Record<string, unknown>;
    const tipo = n.type ?? 'card';
    const { x, y } = abs(n);
    const w = tipo === 'phase' ? Number(d.w) || 1000 : n.measured?.width ?? n.width ?? 240;
    const h = tipo === 'phase' ? Number(d.h) || 880 : n.measured?.height ?? n.height ?? 80;
    const titulo = textoPuro(d.title ?? d.titulo ?? d.label ?? d.name ?? d.nome ?? (tipo === 'note' || tipo === 'text' || tipo === 'shape' ? d.text : tipo === 'pipe' ? d.fase : '') ?? '', 140);
    // card do pipe: o que se vê no pop-up (propriedades com nome, fórmulas, anotações); ids internos ficam de fora
    const pai = tipo === 'pipecard' && n.parentId ? porId.get(n.parentId) : undefined;
    const corpo = tipo === 'pipecard'
      ? textoPuro(textoDoCard(normCard(d), normPipe((pai?.data ?? {}) as Record<string, unknown>).props ?? [], nomePessoa).split(' · ').filter((x) => x && x !== titulo).join(' · '))
      : tipo === 'jornada' ? textoPuro(textosDaJornada(d).join(' · '), 6000) : textoPuro(textosDe(d, titulo).join(' · '));
    itens.push({ id: n.id, tipo, rotulo: rotuloDe(tipo, d), titulo: titulo || textoPuro(d.text, 80), texto: corpo, x, y, w, h, ...(GRUPOS.has(tipo) ? { grupo: true } : {}), ...(n.parentId ? { pai: n.parentId } : {}) });
  }
  const tem = new Set(itens.map((i) => i.id));
  const ligacoes: LigacaoQuadro[] = edges.filter((e) => tem.has(e.source) && tem.has(e.target))
    .map((e) => ({ de: e.source, para: e.target, rotulo: textoPuro((e.data as { label?: unknown } | undefined)?.label ?? e.label ?? '', 60) }));
  // Roteiro: fases da esquerda para a direita; sem fases, as seções marcadas por títulos grandes;
  // depois molduras em ordem de leitura.
  const leitura = (a: ItemQuadro, b: ItemQuadro) => (Math.abs(a.y - b.y) > 200 ? a.y - b.y : a.x - b.x);
  const fases = itens.filter((i) => i.tipo === 'phase').sort((a, b) => a.x - b.x);
  const secoes = fases.length ? [] : secoesDoQuadro(nodes, itens);
  itens.push(...secoes);
  const outros = itens.filter((i) => i.grupo && i.tipo !== 'phase' && i.tipo !== 'secao' && !i.pai).sort(leitura);
  let roteiro = [...fases, ...secoes, ...outros].map((i) => i.id);
  // Sem fases nem grupos: os maiores elementos soltos, em ordem de leitura.
  if (!roteiro.length) roteiro = itens.filter((i) => !i.pai).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 12).sort(leitura).map((i) => i.id);
  return { itens, ligacoes, roteiro };
}

/**
 * Seções: cada título grande (texto de tamanho l ou xl) abre uma faixa até o próximo título.
 * A seção vira um item que enquadra o título e tudo o que está na faixa. Precisa de pelo menos dois títulos.
 */
function secoesDoQuadro(nodes: NoBase[], itens: ItemQuadro[]): ItemQuadro[] {
  const grandes = new Set(nodes.filter((n) => n.type === 'text' && ['l', 'xl'].includes(s((n.data as { size?: unknown })?.size))).map((n) => n.id));
  const titulos = itens.filter((i) => grandes.has(i.id) && !i.pai).sort((a, b) => a.y - b.y);
  if (titulos.length < 2) return [];
  const soltos = itens.filter((i) => !i.pai && !grandes.has(i.id));
  const out: ItemQuadro[] = [];
  titulos.forEach((t, k) => {
    const ate = titulos[k + 1]?.y ?? Infinity;
    const dentro = soltos.filter((i) => i.y + Math.min(i.h, 200) / 2 >= t.y && i.y < ate);
    if (!dentro.length) return;
    const x0 = Math.min(t.x, ...dentro.map((i) => i.x)), y0 = t.y;
    const x1 = Math.max(t.x + Math.min(t.w, 400), ...dentro.map((i) => i.x + i.w)), y1 = Math.max(t.y + t.h, ...dentro.map((i) => i.y + i.h));
    out.push({ id: 'secao-' + t.id, tipo: 'secao', rotulo: 'Seção', titulo: t.titulo, texto: '', x: x0, y: y0, w: x1 - x0, h: y1 - y0, grupo: true });
    for (const i of [t, ...dentro]) i.pai = 'secao-' + t.id;
  });
  return out;
}

/**
 * Limpa a imagem do quadro: tira <script>, objetos embutidos, atributos de evento e links javascript:.
 * A CSP da página já impede que rodem; isto é a segunda trava.
 */
export function limparSvg(svg: string): string {
  return s(svg)
    .replace(/<!--[\s\S]*?(-->|$)/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?(\]\]>|$)/g, '')
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<(iframe|object|embed|webview|frame|frameset|applet|base|meta|link)\b[\s\S]*?(\/>|<\/\1\s*>|>)/gi, '')
    .replace(/<\/(iframe|object|embed|webview|frame|frameset|applet)\s*>/gi, '')
    // atributos só dentro das tags: o texto da pessoa ("ontem = 5") fica intacto
    .replace(/<[a-zA-Z][^<>]*>/g, (tag) => tag
      .replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s(href|xlink:href|src|action|formaction)\s*=\s*("|')\s*(javascript|vbscript|data:text\/html)[^"']*\2/gi, ''))
    // dentro do foreignObject o <style> é lido cru: desfaz o escape do serializador (menos o <)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi, (_m, a: string, css: string, b: string) => a + css.replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&') + b)
    .replace(/<\?xml[^>]*>/i, '');
}

const esc = (t: unknown) => s(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const jsonSeguro = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const CSS = `
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden}
body{font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--tq-fundo);color:var(--tq-txt)}
body.tq-claro{--tq-txt:#1d1b1a;--tq-t2:#6b6662;--tq-borda:#e6e1dc;--tq-pn:#fffdfb;--tq-sel:#ff5a3c;--tq-sel-bg:rgba(255,90,60,.12)}
body.tq-escuro{--tq-txt:#f3efeb;--tq-t2:#a8a19b;--tq-borda:#2c2927;--tq-pn:#141312;--tq-sel:#ff6a4d;--tq-sel-bg:rgba(255,106,77,.16)}
#tq-palco{position:fixed;inset:0;cursor:grab;touch-action:none}#tq-palco.tq-arrasta{cursor:grabbing}
#tq-quadro{position:absolute;left:0;top:0;transform-origin:0 0}#tq-quadro.tq-voa{transition:transform .45s cubic-bezier(.2,.7,.2,1)}
#tq-quadro>svg{display:block}
#tq-marca{position:absolute;pointer-events:none;border:2px solid var(--tq-sel);background:var(--tq-sel-bg);border-radius:10px;display:none}
.tq-pn{position:fixed;background:var(--tq-pn);border:1px solid var(--tq-borda);border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.14);z-index:5}
#tq-topo{top:12px;left:50%;transform:translateX(-50%);display:flex;gap:6px;align-items:center;padding:6px 8px;max-width:calc(100vw - 24px)}
#tq-topo b{padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:30vw;font-weight:600}
button{font:inherit;color:inherit;background:transparent;border:1px solid var(--tq-borda);border-radius:9px;padding:5px 10px;cursor:pointer;white-space:nowrap}
button:hover{border-color:var(--tq-sel)}button[aria-disabled=true]{opacity:.45;cursor:default}button.tq-p{background:var(--tq-sel);border-color:var(--tq-sel);color:#fff}
button:focus-visible,input:focus-visible{outline:2px solid var(--tq-sel);outline-offset:2px}
#tq-busca{font:inherit;color:inherit;background:transparent;border:1px solid var(--tq-borda);border-radius:9px;padding:5px 10px;width:170px}
#tq-zoom{min-width:48px;text-align:center;color:var(--tq-t2);font-variant-numeric:tabular-nums}
#tq-estr{top:70px;left:12px;width:260px;max-height:calc(100vh - 150px);display:flex;flex-direction:column}
#tq-estr h2,#tq-det h2{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--tq-t2);margin:12px 14px 6px}
#tq-lista{overflow:auto;padding:0 6px 8px}#tq-lista h2{margin-left:8px}
#tq-lista button{display:flex;gap:8px;width:100%;text-align:left;border:0;border-radius:8px;padding:6px 8px;white-space:normal}
#tq-lista button:hover,#tq-lista button[aria-current=true]{background:var(--tq-sel-bg)}
#tq-lista small,.tq-r{color:var(--tq-t2);font-size:11.5px;flex-shrink:0}
#tq-lista .tq-sub{padding-left:22px;font-size:13px}
#tq-det{top:70px;right:12px;width:320px;max-height:calc(100vh - 150px);overflow:auto;padding-bottom:12px;display:none}
#tq-det.tq-on{display:block}#tq-det .tq-t{font-size:17px;font-weight:650;margin:0 14px 6px}
#tq-det p{margin:0 14px 10px;color:var(--tq-txt);white-space:pre-wrap}
#tq-det ul{list-style:none;margin:0;padding:0 8px}#tq-det li button{width:100%;text-align:left;border:0;padding:6px 8px;white-space:normal}
#tq-det li button:hover{background:var(--tq-sel-bg)}#tq-det .tq-x{position:absolute;right:8px;top:8px;border:0}
#tq-pres{bottom:16px;left:50%;transform:translateX(-50%);display:none;gap:8px;align-items:center;padding:6px 8px}
#tq-pres.tq-on{display:flex}#tq-pres span{min-width:180px;text-align:center;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:40vw}
#tq-dica{bottom:16px;right:16px;padding:8px 12px;color:var(--tq-t2);font-size:12px}
.tq-esc{display:none}body.tq-limpo .tq-pn:not(#tq-pres,#tq-conta){display:none!important}
@media (min-width:761px){#tq-estr.tq-on{display:none}}
@media (max-width:760px){#tq-topo b,#tq-zoom,#tq-menos,#tq-mais,#tq-tudo{display:none}#tq-topo{left:12px;right:12px;transform:none;justify-content:space-between}#tq-estr{display:none}#tq-estr.tq-on{display:flex}#tq-det{left:12px;right:12px;width:auto;top:auto;bottom:70px;max-height:45vh}#tq-busca{width:auto;flex:1;min-width:60px}#tq-dica{display:none}}
/* a história: o fio de lã e a legenda (o mesmo desenho do app, em styles/puxar-fio.css) */
#tq-fio{position:absolute;left:0;top:0}#tq-la{display:block;width:1px;height:1px;overflow:visible;pointer-events:none;--la:#ff5a36;--la-b:#a83f29;--la-t:#b14430}
#tq-la path{fill:none;stroke-linecap:round;stroke-linejoin:round}#tq-la .b{stroke:var(--la-b);stroke-width:5.6}#tq-la .m{stroke:var(--la);stroke-width:4.1}#tq-la .t{stroke:var(--la-t);stroke-width:4.1;stroke-linecap:butt;stroke-dasharray:1.1 3.3}#tq-la .passado{opacity:.45}
#tq-bola .v{stroke:#93331f;stroke-width:1.5}#tq-bola .c{stroke:#ffb29f;stroke-width:1.3;opacity:.85}
#tq-conta{left:50%;bottom:18px;transform:translateX(-50%);width:min(700px,calc(100vw - 32px));padding:22px 22px 12px;border-radius:22px;display:none}#tq-conta.tq-on{display:block}
#tq-h-linha{position:relative;height:14px;margin:0 8px 14px}#tq-h-linha::before,#tq-h-linha i{content:"";position:absolute;left:0;top:5px;height:4px;border-radius:3px}#tq-h-linha::before{right:0;background:var(--tq-borda)}
#tq-h-linha i{width:calc(var(--ate)*100%);background:repeating-linear-gradient(110deg,#b14430 0 1.2px,#ff5a36 1.2px 4.4px);transition:width .6s cubic-bezier(.65,0,.35,1)}
#tq-h-linha button{position:absolute;top:-5px;width:24px;height:24px;margin-left:-12px;padding:0;border:0;border-radius:50%}#tq-h-linha button::before{content:"";position:absolute;inset:6px;border-radius:50%;background:var(--tq-pn);box-shadow:inset 0 0 0 2px var(--tq-t2)}
#tq-h-linha button.foi::before{background:#ff5a36;box-shadow:none}#tq-h-linha button[aria-current=step]::before{inset:1px;background:radial-gradient(circle at 34% 28%,#ffa893,#ff5a36 50%,#a83f29);box-shadow:none}
#tq-h-fala{display:flex;gap:12px;min-height:84px}#tq-h-n{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--tq-txt);color:var(--tq-pn)}
#tq-h-t{display:block;font-size:22px;line-height:32px;letter-spacing:-.01em}#tq-h-x{margin:2px 0 0;font-size:16px;line-height:24px;color:var(--tq-t2);white-space:pre-wrap}
#tq-h-bts{display:flex;align-items:center;gap:8px;margin-top:10px}#tq-h-k{flex:1;min-width:0;color:var(--tq-t2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
#tq-tranca{position:fixed;inset:0;display:grid;place-items:center;background:var(--tq-fundo)}
#tq-tranca form{background:var(--tq-pn);border:1px solid var(--tq-borda);border-radius:16px;padding:28px;width:min(380px,90vw);display:flex;flex-direction:column;gap:10px}
#tq-tranca input{font:inherit;color:inherit;background:transparent;border:1px solid var(--tq-borda);border-radius:9px;padding:9px 12px}
#tq-tranca .tq-erro{color:#d23c2a;min-height:1.2em;margin:0}
@media print{.tq-pn{display:none!important}#tq-palco{position:static}#tq-quadro{transform:none!important;position:static}}
`;

/* Visualizador: arrastar, zoom (roda, pinça, botões), estrutura, clicar para ver detalhes e ligações, roteiro e busca. */
const LEITOR = `
function tqIniciar(P){
  var palco=document.getElementById('tq-palco'), q=document.getElementById('tq-quadro'), marca=document.getElementById('tq-marca');
  var porId={}; P.itens.forEach(function(i){porId[i.id]=i});
  var v={x:0,y:0,z:1}, zEl=document.getElementById('tq-zoom');
  function aplicar(voa){ q.classList.toggle('tq-voa',!!voa); q.style.transform='translate('+v.x+'px,'+v.y+'px) scale('+v.z+')'; zEl.textContent=Math.round(v.z*100/P.zoom)+'%' }
  function caixa(i){ return {x:i.x*P.zoom+P.dx, y:i.y*P.zoom+P.dy, w:i.w*P.zoom, h:i.h*P.zoom} }
  function visivel(e){ return !!e && e.getClientRects().length>0 && getComputedStyle(e).display!=='none' && getComputedStyle(e).visibility!=='hidden' }
  function livre(){ var W=palco.clientWidth, esq=0, dir=0, e=document.getElementById('tq-estr'), d=document.getElementById('tq-det');
    if(W>760){ if(visivel(e)) esq=e.getBoundingClientRect().right; if(visivel(d)) dir=W-d.getBoundingClientRect().left } return {l:esq,w:W-esq-dir} }
  function enquadrar(b,voa,folga,zmax){ var L=livre(),H=palco.clientHeight,f=folga==null?60:folga; var z=Math.min((L.w-f*2)/b.w,(H-f*2-60)/b.h); z=Math.max(.04,Math.min(z,zmax||2.5)); v.z=z; v.x=L.l+(L.w-b.w*z)/2-b.x*z; v.y=(H-b.h*z)/2-b.y*z+24; aplicar(voa) }
  function tudo(voa){ enquadrar({x:0,y:0,w:P.largura,h:P.altura},voa,24) }
  function zoomEm(f,cx,cy){ var nz=Math.max(.04,Math.min(v.z*f,6)); v.x=cx-(cx-v.x)*nz/v.z; v.y=cy-(cy-v.y)*nz/v.z; v.z=nz; aplicar(false) }
  function marcar(i){ if(!i){marca.style.display='none';return} var b=caixa(i); marca.style.cssText='display:block;left:'+(b.x-6)+'px;top:'+(b.y-6)+'px;width:'+(b.w+12)+'px;height:'+(b.h+12)+'px;border-width:'+Math.max(2,2/v.z)+'px'+(i.grupo?';background:none':'') }
  function el(t,a,txt){ var e=document.createElement(t); if(a) for(var k in a) e.setAttribute(k,a[k]); if(txt!=null) e.textContent=txt; return e }
  var det=document.getElementById('tq-det');
  function nomeDe(i){ return i.titulo||i.rotulo }
  function mostrar(id,voa){
    var i=porId[id]; if(!i) return;
    det.innerHTML=''; det.className='tq-pn tq-on';
    var x=el('button',{'class':'tq-x','aria-label':'Fechar'},'×'); x.onclick=function(){det.className='tq-pn';marcar(null)}; det.appendChild(x);
    det.appendChild(el('h2',null,i.rotulo)); det.appendChild(el('div',{'class':'tq-t'},nomeDe(i)));
    if(i.texto) det.appendChild(el('p',null,i.texto));
    var dentro=P.itens.filter(function(o){return o.pai===i.id&&o.titulo!==i.titulo});
    var sai=P.ligacoes.filter(function(l){return l.de===i.id}), vem=P.ligacoes.filter(function(l){return l.para===i.id});
    function lista(titulo,arr,f){ if(!arr.length) return; det.appendChild(el('h2',null,titulo)); var ul=el('ul'); arr.slice(0,40).forEach(function(a){ var o=f(a); if(!o) return; var li=el('li'), b=el('button',null,''); b.appendChild(el('span',null,(a.rotulo?a.rotulo+' · ':'')+nomeDe(o))); b.onclick=function(){mostrar(o.id)}; li.appendChild(b); ul.appendChild(li) }); det.appendChild(ul) }
    lista('Leva a',sai,function(l){return porId[l.para]}); lista('Vem de',vem,function(l){return porId[l.de]});
    lista('Dentro ('+dentro.length+')',dentro.map(function(o){return {rotulo:o.rotulo,id:o.id}}),function(a){return porId[a.id]});
    document.querySelectorAll('#tq-lista button').forEach(function(b){b.setAttribute('aria-current',String(b.dataset.id===id))});
    // perto o bastante para ler, sem estourar: no máximo 1,3x o tamanho real
    enquadrar(caixa(i),voa!==false, i.grupo?40:70, P.zoom*1.3); marcar(i);
  }
  /* estrutura */
  var lista=document.getElementById('tq-lista');
  function botao(i,sub){ var b=el('button',{'data-id':i.id,'class':sub?'tq-sub':''}); b.appendChild(el('span',null,nomeDe(i))); b.appendChild(el('small',null,i.rotulo)); b.onclick=function(){ pos=P.roteiro.indexOf(i.id); mostrar(i.id) }; return b }
  function montarLista(filtro){
    lista.innerHTML=''; var f=(filtro||'').trim().toLowerCase();
    if(f){ var achou=P.itens.filter(function(i){return (i.titulo+' '+i.texto+' '+i.rotulo).toLowerCase().indexOf(f)>=0}).slice(0,80);
      if(!achou.length) lista.appendChild(el('p',{'class':'tq-r',style:'margin:8px'},'Nada encontrado.'));
      achou.forEach(function(i){lista.appendChild(botao(i))}); return achou }
    if(P.historias){ lista.appendChild(el('h2',null,P.historias.length>1?'Histórias':'História')); P.historias.forEach(function(h){ var b=el('button',{'class':'tq-hist'}); b.appendChild(el('span',null,h.nome)); b.appendChild(el('small',null,h.passos.length===1?'1 passo':h.passos.length+' passos')); b.onclick=function(){contar(h,0)}; lista.appendChild(b) }); lista.appendChild(el('h2',null,'Partes')) }
    var ja={};
    P.roteiro.forEach(function(id){ var g=porId[id]; if(!g) return; ja[id]=1; lista.appendChild(botao(g)); P.itens.filter(function(o){return o.pai===id&&o.titulo&&o.titulo!==g.titulo}).slice(0,30).forEach(function(o){ja[o.id]=1;lista.appendChild(botao(o,true))}) });
    var soltos=P.itens.filter(function(i){return !ja[i.id]&&!i.pai&&i.titulo});
    if(soltos.length){ lista.appendChild(el('h2',null,'Outros elementos')); soltos.slice(0,200).forEach(function(i){lista.appendChild(botao(i))}) }
    return null }
  montarLista('');
  var busca=document.getElementById('tq-busca');
  busca.oninput=function(){ montarLista(busca.value) };
  busca.onkeydown=function(e){ e.stopPropagation(); if(e.key==='Enter'){ var a=montarLista(busca.value); if(a&&a[0]) mostrar(a[0].id) } if(e.key==='Escape'){busca.value='';montarLista('');busca.blur()} };
  /* roteiro */
  var pos=-1, pres=document.getElementById('tq-pres'), presT=document.getElementById('tq-pres-t');
  function ir(n){ if(!P.roteiro.length) return; pos=(n+P.roteiro.length)%P.roteiro.length; var i=porId[P.roteiro[pos]]; presT.textContent=(pos+1)+' de '+P.roteiro.length+' · '+nomeDe(i); mostrar(i.id) }
  document.getElementById('tq-apresentar').onclick=function(){ pres.classList.add('tq-on'); document.body.classList.add('tq-limpo'); ir(pos<0?0:pos) };
  document.getElementById('tq-ant').onclick=function(){ir(pos-1)}; document.getElementById('tq-prox').onclick=function(){ir(pos+1)};
  document.getElementById('tq-sair').onclick=function(){ pres.classList.remove('tq-on'); document.body.classList.remove('tq-limpo'); det.className='tq-pn'; marcar(null); tudo(true) };
  if(!P.roteiro.length) document.getElementById('tq-apresentar').hidden=true;
  document.getElementById('tq-tudo').onclick=function(){ det.className='tq-pn'; marcar(null); tudo(true) };
  document.getElementById('tq-mais').onclick=function(){ zoomEm(1.25,palco.clientWidth/2,palco.clientHeight/2) };
  document.getElementById('tq-menos').onclick=function(){ zoomEm(.8,palco.clientWidth/2,palco.clientHeight/2) };
  document.getElementById('tq-estr-bt').onclick=function(){ document.getElementById('tq-estr').classList.toggle('tq-on') };
  /* história: o fio corre pelas ligações de um passo ao outro, com a mesma conta do app (data/puxarFio.ts) */
  var H=null, hl=null, hp=0, hraf=0, conta=document.getElementById('tq-conta'), la=document.getElementById('tq-la-g'), luz=document.getElementById('tq-luz'), calmo=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  function sv(t,a,pai){ var e=document.createElementNS('http://www.w3.org/2000/svg',t); for(var k in a) e.setAttribute(k,a[k]); if(pai) pai.appendChild(e); return e }
  function seletor(ids,attr){ return ids.length?ids.map(function(i){return '['+attr+'="'+CSS.escape(i)+'"]'}).join(','):'[data-nada]' }
  function lao(d,pai,classe){ var g=sv('g',{'class':classe||''},pai); return {g:g,b:sv('path',{'class':'b',d:d},g),m:sv('path',{'class':'m',d:d},g),t:sv('path',{'class':'t',d:d},g)} }
  function puxa(l,f,volta){ l.g.style.display=f>0?'':'none'; if(f<=0) return; var L=l.L; [l.b,l.m].forEach(function(p){ p.style.strokeDasharray=f>=1?'none':(f*L)+' '+(L+9); p.style.strokeDashoffset=f<1&&volta?-(1-f)*L:0 });
    var n=Math.max(1,Math.floor(f*L/4.4)), t=''; if(f<1){ while(n--) t+='1.1 3.3 '; t+='0 '+(L+9) } l.t.style.strokeDasharray=f>=1?'1.1 3.3':t; l.t.style.strokeDashoffset=f<1&&volta?-(1-f)*L:0 }
  function traco(lig){ var e=q.querySelector('.react-flow__edge[data-id="'+CSS.escape(lig)+'"] path.edge-path'); return e&&e.getAttribute('d') }
  /* a etiqueta da ligação está no desenho, embaixo do fio: a lã abre um vão para ela aparecer */
  function vaos(ligs){ var m=document.getElementById('tq-vao'), Q=q.getBoundingClientRect(), e=Q.width/q.offsetWidth*P.zoom; while(m.children.length>1) m.removeChild(m.lastChild); if(!(e>0)) return;
    ligs.forEach(function(id){ var l=q.querySelector('.edge-label[data-lig="'+CSS.escape(id)+'"]'), r=l&&l.getBoundingClientRect(); if(r&&r.width) sv('rect',{x:(r.left-Q.left)/e-P.dx/P.zoom,y:(r.top-Q.top)/e-P.dy/P.zoom,width:r.width/e,height:r.height/e,rx:r.height/e/2,fill:'#000'},m) }) }
  function focar(ids){ var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; ids.forEach(function(id){ var i=porId[id]; if(!i) return; x0=Math.min(x0,i.x-14); y0=Math.min(y0,i.y-34); x1=Math.max(x1,i.x+i.w+14); y1=Math.max(y1,i.y+i.h+14) }); if(x1<x0) return;
    var W=palco.clientWidth, A=palco.clientHeight-conta.getBoundingClientRect().height-46, z=Math.max(.04,Math.min((W-64)/(x1-x0),A/(y1-y0),1.2)); v.z=z/P.zoom; v.x=W/2-((x0+x1)/2*P.zoom+P.dx)*v.z; v.y=20+A/2-((y0+y1)/2*P.zoom+P.dy)*v.z; aplicar(!calmo) }
  function contar(h,k){
    cancelAnimationFrame(hraf); H=h; hp=Math.max(0,Math.min(h.passos.length-1,k)); var p=h.passos[hp], alvo=porId[p.alvo], agora={}, fortes=[p.alvo], fracos=h.passos.slice(0,hp).map(function(x){return x.alvo});
    det.className='tq-pn'; marcar(null); document.body.classList.add('tq-limpo'); conta.classList.add('tq-on');
    document.getElementById('tq-h-n').textContent=hp+1; document.getElementById('tq-h-t').textContent=p.titulo; document.getElementById('tq-h-x').textContent=p.texto; document.getElementById('tq-h-k').textContent=(hp+1)+' de '+h.passos.length+' · '+h.nome;
    document.getElementById('tq-h-ant').setAttribute('aria-disabled',String(!hp)); document.getElementById('tq-h-prox').setAttribute('aria-disabled',String(hp===h.passos.length-1));
    var linha=document.getElementById('tq-h-linha'), n=h.passos.length-1; if(hl!==h){ hl=h; linha.innerHTML=''; linha.appendChild(el('i')); h.passos.forEach(function(x,j){ var b=el('button',{type:'button','aria-label':'Passo '+(j+1)+': '+x.titulo,title:x.titulo}); b.style.left=(n?j/n*100:100)+'%'; b.onclick=function(){contar(H,j)}; linha.appendChild(b) }) }
    linha.style.setProperty('--ate',n?hp/n:1); [].forEach.call(linha.querySelectorAll('button'),function(b,j){ b.className=j<hp?'foi':''; if(j===hp) b.setAttribute('aria-current','step'); else b.removeAttribute('aria-current') });
    /* o fio */
    la.innerHTML=''; var g=sv('g',{transform:'translate('+P.dx+' '+P.dy+') scale('+P.zoom+')'},la); p.fios.forEach(function(f){agora[f.lig]=1}); var fios=sv('g',{mask:'url(#tq-vao)'},g);
    var ja={}; h.passos.slice(0,hp).forEach(function(x){ x.fios.forEach(function(f){ var d=!agora[f.lig]&&!ja[f.lig]&&traco(f.lig); if(d){ ja[f.lig]=1; lao(d,fios,'passado') } }) });
    var partes=[], ant=null; p.fios.forEach(function(f){ [f.de,f.para].forEach(function(id){ if(fortes.indexOf(id)<0) fortes.push(id) }); var d=traco(f.lig); if(!d) return; var l=lao(d,fios); l.L=l.m.getTotalLength(); var a=l.m.getPointAtLength(f.volta?l.L:0), b=l.m.getPointAtLength(f.volta?0:l.L); if(ant) partes.push({a:ant,b:a,px:Math.hypot(ant.x-a.x,ant.y-a.y)}); partes.push({l:l,volta:f.volta,px:l.L}); ant=b });
    vaos(Object.keys(agora).concat(Object.keys(ja)));
    luz.textContent='#tq-quadro .react-flow__node{opacity:.15!important;transition:'+(calmo?'none':'opacity .35s')+'!important}#tq-quadro .react-flow__node-phase{opacity:.4!important}#tq-quadro .react-flow__edge{opacity:.16!important}#tq-quadro .edge-label{opacity:.1!important}#tq-quadro .react-flow__node:is('+seletor(fracos,'data-id')+'){opacity:.62!important}#tq-quadro .react-flow__node:is('+seletor(fortes,'data-id')+'){opacity:1!important}#tq-quadro .edge-label:is('+seletor(Object.keys(agora),'data-lig')+'){opacity:1!important}#tq-quadro .edge-label:is('+seletor(Object.keys(ja),'data-lig')+'){opacity:.6!important}';
    /* a laçada e a bola */
    var laco=null, fim=null; if(alvo){ var f=7,r=16,x=alvo.x-f,y=alvo.y-f,w=alvo.w+f*2,a=alvo.h+f*2,xs=Math.max(x+r,x+w-r-14); r=Math.min(r,w/2,a/2); laco=lao('M'+xs+' '+y+'H'+(x+w-r)+'a'+r+' '+r+' 0 0 1 '+r+' '+r+'V'+(y+a-r)+'a'+r+' '+r+' 0 0 1 '+-r+' '+r+'H'+(x+r)+'a'+r+' '+r+' 0 0 1 '+-r+' '+-r+'V'+(y+r)+'a'+r+' '+r+' 0 0 1 '+r+' '+-r+'Z',g); laco.L=laco.m.getTotalLength(); fim={x:xs,y:y-9} }
    var bola=sv('g',{id:'tq-bola'},g), gira; sv('circle',{r:14,fill:'url(#tq-la-luz)'},bola); gira=sv('g',{},bola); sv('path',{'class':'v',d:'M-13 -4C-6 -11 6 -11 13 -4M-14 2C-7 -5 7 -5 14 2M-12 8C-6 1 6 1 12 8'},gira); sv('path',{'class':'c',d:'M-6 -12C3 -6 4 5 -2 14M2 -14C10 -7 11 6 5 13'},gira);
    focar(fortes);
    var total=partes.reduce(function(s,x){return s+x.px},0), dura=calmo||!total?0:Math.min(3400,Math.max(620,320+total*1.15)), espera=calmo?0:420, t0=performance.now(), giro=0, em=null;
    function poe(c,tam){ if(em) giro+=Math.hypot(c.x-em.x,c.y-em.y)/14*57.3*(c.x<em.x?-1:1); em=c; bola.setAttribute('transform','translate('+c.x+' '+c.y+') scale('+tam+')'); gira.setAttribute('transform','rotate('+giro+') scale(.92)') }
    function passo(){ var t=performance.now()-t0-espera, u=dura?Math.max(0,Math.min(1,t/dura)):1, ate=(1-Math.cos(Math.PI*u))/2*total, c=null;
      partes.forEach(function(x){ var f=ate>=x.px||u>=1?1:Math.max(0,ate/x.px), dentro=f>0; ate-=x.px; if(x.l) puxa(x.l,f,x.volta); if(dentro||!c) c=x.l?x.l.m.getPointAtLength(x.l.L*(x.volta?1-f:f)):{x:x.a.x+(x.b.x-x.a.x)*f,y:x.a.y+(x.b.y-x.a.y)*f} });
      var s=calmo?1:Math.max(0,Math.min(1,(t-dura)/520)); if(laco) puxa(laco,s,false); if(u<1) poe(c,1); else if(fim){ var k=Math.min(1,s*2.2), de=c||fim; poe({x:de.x+(fim.x-de.x)*k,y:de.y+(fim.y-de.y)*k},1-.12*k) }
      if(s<1) hraf=requestAnimationFrame(passo) }
    passo() }
  function parar(){ cancelAnimationFrame(hraf); H=null; la.innerHTML=''; luz.textContent=''; conta.classList.remove('tq-on'); document.body.classList.remove('tq-limpo'); tudo(!calmo) }
  var hs=P.historias||[]; if(hs.length){ var bt=document.getElementById('tq-apresentar'); bt.hidden=false; bt.title='Contar a história passo a passo'; var partes=bt.onclick; bt.onclick=function(){ contar(hs[0],0) }; if(P.itens.some(function(i){return i.grupo})){ var bp=document.getElementById('tq-h-partes'); bp.hidden=false; bp.onclick=function(){ parar(); partes() } } }
  document.getElementById('tq-h-ant').onclick=function(){ if(hp>0) contar(H,hp-1) }; document.getElementById('tq-h-prox').onclick=function(){ if(hp<H.passos.length-1) contar(H,hp+1) }; document.getElementById('tq-h-sair').onclick=parar;
  /* arrastar, clicar, roda e pinça */
  var pontos={}, ini=null, moveu=false, pinca=null;
  palco.addEventListener('pointerdown',function(e){ if(e.button>0) return; pontos[e.pointerId]={x:e.clientX,y:e.clientY}; var ks=Object.keys(pontos);
    if(ks.length===2){ var a=pontos[ks[0]],b=pontos[ks[1]]; pinca={d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),z:v.z}; ini=null } else { ini={x:e.clientX,y:e.clientY,vx:v.x,vy:v.y}; moveu=false } });
  palco.addEventListener('pointermove',function(e){ if(!pontos[e.pointerId]) return; pontos[e.pointerId]={x:e.clientX,y:e.clientY}; var ks=Object.keys(pontos);
    if(pinca&&ks.length===2){ var a=pontos[ks[0]],b=pontos[ks[1]], d=Math.hypot(a.x-b.x,a.y-b.y); zoomEm(pinca.z*d/pinca.d/v.z,(a.x+b.x)/2,(a.y+b.y)/2); return }
    if(!ini) return; var dx=e.clientX-ini.x, dy=e.clientY-ini.y; if(!moveu&&Math.abs(dx)+Math.abs(dy)>4){ moveu=true; palco.classList.add('tq-arrasta'); try{palco.setPointerCapture(e.pointerId)}catch(x){} } if(moveu){ v.x=ini.vx+dx; v.y=ini.vy+dy; aplicar(false) } });
  function solta(e){ var eraClique=ini&&!moveu&&!pinca; delete pontos[e.pointerId]; palco.classList.remove('tq-arrasta'); if(Object.keys(pontos).length<2) pinca=null;
    if(eraClique&&e.type==='pointerup'){ var link=e.target.closest&&e.target.closest('a[href]'); if(link) return; if(H){ if(hp<H.passos.length-1) contar(H,hp+1); ini=null; return }
      var r=palco.getBoundingClientRect(), fx=((e.clientX-r.left-v.x)/v.z-P.dx)/P.zoom, fy=((e.clientY-r.top-v.y)/v.z-P.dy)/P.zoom;
      var alvo=P.itens.filter(function(i){return fx>=i.x&&fx<=i.x+i.w&&fy>=i.y&&fy<=i.y+i.h}).sort(function(a,b){return a.w*a.h-b.w*b.h})[0];
      if(alvo) mostrar(alvo.id); else { det.className='tq-pn'; marcar(null) } }
    ini=null }
  palco.addEventListener('pointerup',solta); palco.addEventListener('pointercancel',solta);
  palco.addEventListener('wheel',function(e){ e.preventDefault(); var r=palco.getBoundingClientRect(); if(e.ctrlKey||e.metaKey||(!e.deltaX&&(e.deltaMode===1||Math.abs(e.deltaY)>=40))) zoomEm(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)),e.clientX-r.left,e.clientY-r.top); else { v.x-=e.deltaX; v.y-=e.deltaY; aplicar(false) } },{passive:false});
  document.addEventListener('keydown',function(e){ if(e.target&&e.target.tagName==='INPUT') return; if(e.ctrlKey||e.metaKey||e.altKey) return;
    if(H){ var vai=e.key==='ArrowRight'||e.key==='PageDown'||(e.key===' '&&e.target.tagName!=='BUTTON'), vem=e.key==='ArrowLeft'||e.key==='PageUp'; if(e.key==='Escape') parar(); else if(vai||vem){ e.preventDefault(); if(vai?hp<H.passos.length-1:hp>0) contar(H,hp+(vai?1:-1)) } return }
    if(e.key==='ArrowRight'||e.key===' '||e.key==='PageDown'){ if(pres.classList.contains('tq-on')){e.preventDefault();ir(pos+1)} }
    else if(e.key==='ArrowLeft'||e.key==='PageUp'){ if(pres.classList.contains('tq-on')){e.preventDefault();ir(pos-1)} }
    else if(e.key==='Escape'){ if(pres.classList.contains('tq-on')) document.getElementById('tq-sair').click(); else { det.className='tq-pn'; marcar(null) } }
    else if(e.key==='+'||e.key==='=') zoomEm(1.25,palco.clientWidth/2,palco.clientHeight/2);
    else if(e.key==='-') zoomEm(.8,palco.clientWidth/2,palco.clientHeight/2);
    else if(e.key==='0'||e.key==='f') tudo(true);
    else if(e.key==='/'){ e.preventDefault(); busca.focus() } });
  /* links do quadro abrem fora, sem passar quem mandou */
  q.querySelectorAll('a[href]').forEach(function(a){ if(!/^(https?:|mailto:)/i.test(a.getAttribute('href')||'')) a.removeAttribute('href'); else { a.setAttribute('target','_blank'); a.setAttribute('rel','noopener noreferrer') } });
  window.addEventListener('resize',function(){ if(H) contar(H,hp); else if(pos<0) tudo(false) });
  tudo(false);
  window.__tq={v:v,mostrar:mostrar,ir:ir,contar:contar};
}
`;

const ABRIR = `
function b64(s){ var b=atob(s), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u }
async function abrir(env, senha){
  var base=await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
  var k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b64(env.sal),iterations:env.it}, base, {name:'AES-GCM',length:256}, false, ['decrypt']);
  var out=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(env.iv)}, k, b64(env.dados));
  return JSON.parse(new TextDecoder().decode(out));
}
(function(){
  var f=document.getElementById('tq-tranca-form'), erro=document.getElementById('tq-tranca-erro'), bt=f.querySelector('button');
  var env=JSON.parse(document.getElementById('trama-quadro-cofre').textContent);
  if(!window.crypto||!crypto.subtle){ erro.textContent='Este navegador não consegue abrir arquivos protegidos. Use o Chrome, o Edge, o Firefox ou o Safari atualizados.'; bt.disabled=true; return }
  f.onsubmit=async function(e){
    e.preventDefault(); erro.textContent=''; bt.disabled=true; bt.textContent='Abrindo…';
    var P;
    try{ P=await abrir(env, f.senha.value) }
    catch(x){ erro.textContent='Senha incorreta.'; bt.disabled=false; bt.textContent='Abrir'; f.senha.select(); return }
    try{ document.getElementById('tq-quadro').insertAdjacentHTML('afterbegin', P.svg); document.title=P.nome||document.title; var nb=document.querySelector('#tq-topo b'); if(nb&&P.nome){nb.textContent=P.nome; nb.title=P.nome} document.getElementById('tq-app').hidden=false; tqIniciar(P); document.getElementById('tq-tranca').remove() }
    catch(x){ document.getElementById('tq-app').hidden=true; erro.textContent='A senha está certa, mas o arquivo não abriu neste navegador. Tente outro navegador atualizado.'; bt.disabled=false; bt.textContent='Abrir' }
  };
})();
`;

/** Nonce aleatório para a CSP: só o script desta página roda. */
const novoNonce = () => { const u = new Uint8Array(18); crypto.getRandomValues(u); let t = ''; for (const b of u) t += String.fromCharCode(b); return btoa(t).replace(/[+/=]/g, '') };

/** Página completa. Sem `cofre`, o quadro vai legível; com `cofre` (o pacote cifrado), só o pedido de senha. */
export function paginaQuadro(p: QuadroPacote, cofre?: Envelope): string {
  const nome = esc(cofre ? 'Espaço protegido' : p.nome);
  const nonce = novoNonce();
  const app = `<div id="tq-app"${cofre ? ' hidden' : ''}>
<div id="tq-palco" aria-label="Quadro: arraste para mover, use a roda ou a pinça para aproximar, clique num elemento para ver detalhes"><div id="tq-quadro">${cofre ? '' : p.svg}<div id="tq-marca"></div><div id="tq-fio"><svg id="tq-la" aria-hidden="true"><defs><radialGradient id="tq-la-luz" cx=".34" cy=".26" r=".8"><stop offset="0" stop-color="#ffa893"/><stop offset=".5" stop-color="#ff5a36"/><stop offset="1" stop-color="#a83f29"/></radialGradient><mask id="tq-vao" maskUnits="userSpaceOnUse" x="-100000" y="-100000" width="200000" height="200000"><rect x="-100000" y="-100000" width="200000" height="200000" fill="#fff"/></mask></defs><g id="tq-la-g"></g></svg></div></div></div><style id="tq-luz"></style>
<div id="tq-topo" class="tq-pn" role="toolbar" aria-label="Ferramentas"><button type="button" id="tq-estr-bt" title="Estrutura do espaço">☰</button><b title="${nome}">${nome}</b>
<input id="tq-busca" type="search" placeholder="Buscar (/)" aria-label="Buscar no espaço">
<button type="button" id="tq-menos" aria-label="Afastar">−</button><span id="tq-zoom">100%</span><button type="button" id="tq-mais" aria-label="Aproximar">+</button>
<button type="button" id="tq-tudo" title="Ver o espaço inteiro (0)">Tudo</button><button type="button" id="tq-apresentar" class="tq-p" title="Passar pelas partes do espaço, uma a uma">▶ Apresentar</button></div>
<nav id="tq-estr" class="tq-pn" aria-label="Estrutura do espaço"><h2>Estrutura</h2><div id="tq-lista"></div></nav>
<aside id="tq-det" class="tq-pn" aria-live="polite" aria-label="Detalhes do elemento"></aside>
<div id="tq-pres" class="tq-pn" role="toolbar" aria-label="Apresentação"><button type="button" id="tq-ant" aria-label="Anterior">◀</button><span id="tq-pres-t"></span><button type="button" id="tq-prox" aria-label="Próximo">▶</button><button type="button" id="tq-sair">Sair</button></div>
<div id="tq-conta" class="tq-pn" role="group" aria-label="História"><div id="tq-h-linha"></div><div id="tq-h-fala" aria-live="polite"><b id="tq-h-n"></b><div><strong id="tq-h-t"></strong><p id="tq-h-x"></p></div></div><div id="tq-h-bts"><button type="button" id="tq-h-ant" aria-label="Passo anterior">◀</button><button type="button" id="tq-h-prox" class="tq-p" aria-label="Próximo passo">▶</button><span id="tq-h-k"></span><button type="button" id="tq-h-partes" hidden>Ver por partes</button><button type="button" id="tq-h-sair">Sair</button></div></div>
<div id="tq-dica" class="tq-pn">Arraste para mover · roda para aproximar · clique num elemento</div>
</div>`;
  const dados = cofre
    ? `<div id="tq-tranca"><form id="tq-tranca-form" autocomplete="off"><small>PROTEGIDO</small><h1 style="margin:0;font-size:22px">${nome}</h1><p style="margin:0">Este espaço está protegido por senha. Peça a senha a quem enviou o arquivo.</p><input type="password" name="senha" placeholder="Senha" aria-label="Senha" required autofocus><p class="tq-erro" id="tq-tranca-erro" role="alert"></p><button type="submit" class="tq-p">Abrir</button></form></div>
<script type="application/json" id="trama-quadro-cofre">${jsonSeguro(cofre)}</script>`
    : `<script type="application/json" id="trama-quadro">${jsonSeguro({ ...p, svg: '' })}</script>`;
  const liga = cofre ? ABRIR : `tqIniciar(Object.assign(JSON.parse(document.getElementById('trama-quadro').textContent),{svg:''}));`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<meta name="generator" content="trama">
<title>${nome}</title>
<style>${CSS}</style>
</head>
<body class="${p.escuro ? 'tq-escuro' : 'tq-claro'}" style="--tq-fundo:${esc(p.fundo || (p.escuro ? '#0b0b0b' : '#faf8f6'))}">
${app}
${dados}
<noscript><p style="position:fixed;bottom:0;left:0;right:0;padding:12px;text-align:center;background:#fff">Ative o JavaScript do navegador para mover e aproximar o espaço.</p></noscript>
<script nonce="${nonce}">${LEITOR}${liga}</script>
</body>
</html>
`;
}
