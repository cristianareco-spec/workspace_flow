/**
 * A descrição de uma API vira a lista do que ela sabe fazer (0.44). Serve OpenAPI 3, Swagger 2 (JSON ou YAML) e coleção do Postman.
 *
 * O arquivo vem de fora: é lido como dado, com limite em tudo (quantas chamadas, quão fundo vai um tipo, quantos campos ao todo):
 * a conta roda na mesma linha da tela, e um arquivo pequeno pode citar a mesma peça milhões de vezes. Uma coleção do Postman
 * costuma levar a chave de quem a exportou: dela só saem nomes, endereços e exemplos que não parecem segredo.
 */
import { ageNaApi } from '../acoes.ts';
import { ambienteDe } from './sistema.ts';
import type { ApiLigada, ChamadaApi, DadoApi, Descricao, EntradaApi, Forma } from './tipos.ts';

export const MAX_CHAMADAS = 400;
type O = Record<string, unknown>;
const obj = (x: unknown): O => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {}), itens = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const txt = (x: unknown, n = 120) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const exemplo = (...l: unknown[]) => { const x = l.find((v) => (typeof v === 'string' && v.trim() !== '') || typeof v === 'number' || typeof v === 'boolean'); return x === undefined ? undefined : String(x).slice(0, 120); };
/** Um valor com este nome pode ser a chave de alguém: nem como exemplo ele entra. */
const SEGREDO = /token|senha|pass|pwd|secret|segredo|api[-_]?key|chave|auth|jwt|signature|assinatura|credential|session|sess[aã]o/i;
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** O grupo de uma chamada sem grupo: o assunto do endereço dela. "/v1/notas-fiscais/{id}" é "Notas fiscais". */
const assunto = (caminho: string) => maiuscula((caminho.split('/').find((p) => p && !/^(api|rest|v\d+(\.\d+)?)$/i.test(p) && !p.includes('{')) ?? 'Geral').replace(/[-_]+/g, ' ').slice(0, 40));
const PARAM = /\{([^{}/]{1,60})\}/g, barra = (s: string) => s.replace(/\/+$/, '');

/* ---------- ler ---------- */
/** O arquivo, ou a página, que a pessoa deu. O erro já vem na voz do trama. */
export async function lerDescricao(texto: string): Promise<Descricao> {
  const t = texto.replace(/^\uFEFF/, '').trim(); if (/^<(!doctype|html|\?xml|head|body)/i.test(t)) throw new Error('Isto é uma página, e não a descrição da API.');
  let doc: unknown; const json = /^[[{]/.test(t);
  try { doc = json ? JSON.parse(t) : (await import('js-yaml')).load(t); } catch { throw new Error(json ? 'O arquivo está quebrado: falta um pedaço dele.' : 'Isto não parece a descrição de uma API. Serve OpenAPI, Swagger ou uma coleção do Postman.'); }
  const d = obj(doc), col = d.collection ? obj(d.collection) : d;
  const r = /^3/.test(String(d.openapi ?? '')) || /^2/.test(String(d.swagger ?? '')) ? deOpenApi(d) : Array.isArray(col.item) ? dePostman(col) : null;
  if (!r) throw new Error('Isto não parece a descrição de uma API. Serve OpenAPI, Swagger ou uma coleção do Postman.');
  if (!r.chamadas.length) throw new Error('A descrição abriu, mas não traz nenhuma chamada.');
  const sobrou = r.chamadas.length - MAX_CHAMADAS; return sobrou > 0 ? { ...r, chamadas: r.chamadas.slice(0, MAX_CHAMADAS), sobrou } : r;
}

/** O que cada endereço do arquivo aponta, já resolvido. A mesma peça é citada centenas de vezes: cada uma é procurada uma vez só. */
const apontados = new WeakMap<O, Map<string, O>>();
/** Segue "#/components/…" até o que ele aponta. O que aponta para fora do arquivo, ou em círculo, não vale. */
function seguir(raiz: O, x: unknown): O {
  let a = obj(x); const cita = a.$ref; if (typeof cita !== 'string') return a;
  let ja = apontados.get(raiz); if (!ja) apontados.set(raiz, ja = new Map()); const pronto = ja.get(cita); if (pronto) return pronto;
  for (let i = 0; i < 12 && typeof a.$ref === 'string'; i++) { if (!a.$ref.startsWith('#/')) { a = {}; break; } let y: unknown = raiz; for (const p of a.$ref.slice(2, 2000).split('/').slice(0, 12)) y = obj(y)[p.replace(/~1/g, '/').replace(/~0/g, '~')]; a = obj(y); }
  const r = typeof a.$ref === 'string' ? {} : a; ja.set(cita, r); return r;
}
/** Os primeiros campos de um grupo. Um grupo enorme citado mil vezes é percorrido uma vez. */
const vistosJa = new WeakMap<O, [string, unknown][]>();
const campos = (x: unknown): [string, unknown][] => { const o = obj(x); let l = vistosJa.get(o); if (!l) vistosJa.set(o, l = Object.entries(o).slice(0, 60)); return l; };
/** Os campos que só vão, como a senha de um cadastro: a resposta não os traz, e não se cobra. */
const soVao = (raiz: O, s: O) => campos(s.properties).flatMap(([k, v]) => (seguir(raiz, v).writeOnly === true ? [k] : []));
const TIPO: Record<string, Forma['t']> = { object: 'objeto', array: 'lista', string: 'texto', number: 'numero', integer: 'numero', boolean: 'logico' };
/** O tipo prometido, curto: até quatro andares e trezentos campos. Onde há mais de uma possibilidade, nada é prometido. `resta`: quantos campos ainda cabem. */
function formaDe(raiz: O, x: unknown, andar: number, gasto: { resta: number }): Forma | undefined {
  if (andar > 4 || gasto.resta <= 0) return undefined; gasto.resta--; const s = seguir(raiz, x), partes = itens(s.allOf).slice(0, 12);
  const junta = (c: Record<string, Forma>, r: unknown[], vao: string[]): Forma => { const l = [...new Set(r)].filter((k): k is string => typeof k === 'string' && !vao.includes(k)).map((k) => k.slice(0, 80)).slice(0, 60), m = Object.fromEntries(Object.entries(c).filter(([k]) => !vao.includes(k))); return { t: 'objeto', ...(Object.keys(m).length ? { c: m } : {}), ...(l.length ? { r: l } : {}) }; };
  if (partes.length) {
    const { allOf: _a, ...resto } = s, todas = [resto, ...partes], l = todas.map((p) => formaDe(raiz, p, andar, gasto)).filter((f) => f?.t === 'objeto');
    return l.length ? junta(Object.assign({}, ...l.map((f) => f!.c ?? {})) as Record<string, Forma>, l.flatMap((f) => f!.r ?? []), todas.flatMap((p) => soVao(raiz, seguir(raiz, p)))) : undefined;
  }
  const uma = [...itens(s.oneOf).slice(0, 20), ...itens(s.anyOf).slice(0, 20)].filter((y) => obj(y).type !== 'null'); if (uma.length) return uma.length === 1 ? formaDe(raiz, uma[0], andar, gasto) : undefined;
  const tipos = itens(s.type).slice(0, 10).filter((y) => y !== 'null'), nome = Array.isArray(s.type) ? (tipos.length === 1 ? tipos[0] : '') : s.type, t = TIPO[String(nome)] ?? (s.properties ? 'objeto' : s.items ? 'lista' : undefined); if (!t) return undefined;
  if (t === 'lista') { const i = formaDe(raiz, s.items, andar + 1, gasto); return { t, ...(i ? { i } : {}) }; }
  if (t !== 'objeto') return { t };
  const c: Record<string, Forma> = {}; for (const [k, v] of campos(s.properties)) { if (gasto.resta <= 0) break; const f = formaDe(raiz, v, andar + 1, gasto); if (f) c[k.slice(0, 80)] = f; }
  return junta(c, itens(s.required).slice(0, 200), soVao(raiz, s));
}
const unicas = (l: EntradaApi[]) => l.filter((e, i) => e.cabecalho && l.findIndex((x) => x.cabecalho === e.cabecalho && x.tipo === e.tipo) === i).slice(0, 6);

function deOpenApi(d: O): Descricao {
  const v2 = !d.openapi, info = obj(d.info), geral = d.security, chamadas: ChamadaApi[] = []; let cabem = 30_000; // campos, na descrição inteira
  const pedeEntrada = (s: unknown) => { const l = itens(s); return l.length > 0 && !l.some((x) => !Object.keys(obj(x)).length); };
  const servidores = v2 ? [`${txt(d.host) ? `${txt(itens(d.schemes)[0]) || 'https'}://${txt(d.host)}` : ''}${barra(txt(d.basePath)) || (txt(d.host) ? '' : '/')}`]
    : itens(d.servers).slice(0, 12).map((s) => { const x = obj(s), v = obj(x.variables); return txt(x.url, 300).replace(PARAM, (m, k: string) => exemplo(obj(v[k]).default) ?? m); }).map((u) => (u === '/' ? u : barra(u))).filter(Boolean);
  const entradas = Object.values(obj(v2 ? d.securityDefinitions : obj(d.components).securitySchemes)).slice(0, 20).flatMap((e): EntradaApi[] => {
    const s = seguir(d, e), t = txt(s.type).toLowerCase(), q = txt(s.scheme).toLowerCase();
    return t === 'apikey' ? (s.in === 'header' ? [{ tipo: 'chave', cabecalho: txt(s.name, 60) }] : []) : t === 'basic' || q === 'basic' ? [{ tipo: 'basico', cabecalho: 'Authorization' }] : /^(http|oauth2|openidconnect)$/.test(t) ? [{ tipo: 'bearer', cabecalho: 'Authorization' }] : [];
  });
  const fecha = (): Descricao => ({ titulo: txt(info.title, 60) || 'API', tipo: v2 ? 'Swagger' : 'OpenAPI', servidores, entradas: unicas(entradas), chamadas });
  for (const [caminho, x] of Object.entries(obj(d.paths))) {
    if (!caminho.startsWith('/') || caminho.length > 400) continue; const item = seguir(d, x);
    for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
      if (!item[m] || typeof item[m] !== 'object') continue; const op = obj(item[m]), pede = new Map<string, DadoApi>();
      // o que passa do limite só é contado: ler o resto custaria caro, e não serviria para nada
      if (chamadas.length >= MAX_CHAMADAS) { chamadas.push({ nome: '', metodo: m.toUpperCase(), caminho, grupo: '' }); if (chamadas.length > 5000) return fecha(); continue; }
      for (const y of [...itens(item.parameters).slice(0, 60), ...itens(op.parameters).slice(0, 60)].slice(0, 60)) {
        const q = seguir(d, y), nome = txt(q.name, 60), sc = seguir(d, q.schema); if (!nome || (q.in !== 'path' && !(q.in === 'query' && q.required === true))) continue;
        const ex = SEGREDO.test(nome) ? undefined : exemplo(q.example, obj(campos(q.examples)[0]?.[1]).value, q['x-example'], sc.example, itens(sc.examples)[0], q.default, sc.default, itens(q.enum)[0], itens(sc.enum)[0]);
        pede.set(`${String(q.in)} ${nome}`, { nome, em: q.in === 'path' ? 'caminho' : 'busca', ...(ex !== undefined ? { ex } : {}) });
      }
      for (const [, nome] of caminho.matchAll(PARAM)) if (!pede.has(`path ${nome}`)) pede.set(`path ${nome}`, { nome, em: 'caminho' }); // a descrição esqueceu de dizer
      const resp = obj(op.responses), boa = seguir(d, resp['200'] ?? resp[campos(resp).find(([k]) => /^2/.test(k))?.[0] ?? ''] ?? resp.default), tipos = campos(boa.content), sc = v2 ? boa.schema : obj((tipos.find(([k]) => /json/i.test(k)) ?? tipos.find(([k]) => k === '*/*'))?.[1]).schema, gasto = { resta: Math.min(300, cabem) }, tinha = gasto.resta, forma = m === 'get' && sc ? formaDe(d, sc, 0, gasto) : undefined, diz = txt(op.summary) || txt(op.description); cabem -= tinha - gasto.resta;
      chamadas.push({ nome: '', metodo: m.toUpperCase(), caminho, grupo: txt(itens(op.tags)[0], 40) || assunto(caminho), ...(diz ? { diz } : {}), ...(pedeEntrada(op.security ?? geral) ? { fechada: true } : {}), ...(op.deprecated === true ? { velha: true } : {}), ...(tipos.length && tipos.every(([k]) => /html/i.test(k)) ? { pagina: true } : {}), ...(pede.size ? { pede: [...pede.values()] } : {}), ...(forma ? { forma } : {}) });
    }
  }
  return fecha();
}

/** Uma coleção do Postman: pastas, e em cada uma os pedidos que alguém guardou. O valor de cabeçalho, corpo e entrada nunca é lido. */
function dePostman(col: O): Descricao {
  const vars = new Map(itens(col.variable).slice(0, 200).map((v) => [txt(obj(v).key), txt(obj(v).value, 300)] as const)), servidores = new Map<string, number>(), chamadas = new Map<string, ChamadaApi>(), entradas: EntradaApi[] = []; let n = 0;
  const jeito = (a: unknown): string => { const x = obj(a), t = txt(x.type); if (t === 'bearer' || t === 'oauth2') entradas.push({ tipo: 'bearer', cabecalho: 'Authorization' }); else if (t === 'basic') entradas.push({ tipo: 'basico', cabecalho: 'Authorization' }); else if (t === 'apikey') entradas.push({ tipo: 'chave', cabecalho: txt(obj(itens(x.apikey).find((y) => obj(y).key === 'key')).value, 60) }); return t; };
  const valor = (nome: string, v: unknown) => { const x = exemplo(v)?.replace(/^\{\{([^{}]{1,80})\}\}$/, (_m, k: string) => (SEGREDO.test(k) ? '' : vars.get(k) ?? '')); return x && !SEGREDO.test(nome) && !x.includes('{{') ? x : undefined; };
  const anda = (l: unknown[], grupo: string, entrada: string, fundo: number) => {
    for (const y of l) {
      if (++n > 5000) return; const x = obj(y), nome = txt(x.name, 120);
      if (Array.isArray(x.item)) { if (fundo < 8) anda(x.item, grupo || nome.slice(0, 40), x.auth ? jeito(x.auth) : entrada, fundo + 1); continue; }
      const q = obj(x.request), u = q.url ?? x.request, partes = obj(u), cru = (typeof u === 'string' ? u : txt(partes.raw, 2000)) || '', [antes, busca = ''] = cru.split('#')[0].split(/\?(.*)/s), m = /^(\{\{[^{}]{1,80}\}\}|[a-z][a-z0-9+.-]*:\/\/[^/]*|[^/{]*)(.*)$/is.exec(antes.trim()); if (!m) continue;
      const metodo = (txt(q.method) || 'GET').toUpperCase(); if (!/^(GET|POST|PUT|PATCH|DELETE)$/.test(metodo)) continue;
      const casa = barra(m[1].replace(/^\{\{(.*)\}\}$/, (_z, k: string) => vars.get(k) ?? '')), dado = new Map(itens(partes.variable).map((v) => [txt(obj(v).key), obj(v).value])), pede: DadoApi[] = [];
      const caminho = `/${m[2].split('/').filter(Boolean).slice(0, 30).map((p) => { const k = /^:([\w-]{1,60})$/.exec(p)?.[1] ?? /^\{\{([^{}/]{1,60})\}\}$/.exec(p)?.[1]; if (!k) return p.slice(0, 120); const ex = valor(k, p.startsWith(':') ? dado.get(k) : vars.get(k)); pede.push({ nome: k, em: 'caminho', ...(ex ? { ex } : {}) }); return `{${k}}`; }).join('/')}`;
      const buscas: [string, unknown][] = Array.isArray(partes.query) ? partes.query.filter((z) => obj(z).disabled !== true).map((z) => [txt(obj(z).key, 60), obj(z).value]) : [...new URLSearchParams(busca)];
      for (const [k, v] of buscas.slice(0, 40)) { const ex = k ? valor(k, v) : undefined; if (ex) pede.push({ nome: k, em: 'busca', ex }); }
      if (casa) servidores.set(casa, (servidores.get(casa) ?? 0) + 1);
      const k = `${metodo} ${caminho}`, e = q.auth ? jeito(q.auth) : entrada; if (!chamadas.has(k)) chamadas.set(k, { nome: '', metodo, caminho, grupo: grupo || assunto(caminho), ...(nome ? { diz: nome } : {}), ...(e && e !== 'noauth' ? { fechada: true } : {}), ...(pede.length ? { pede } : {}) });
    }
  };
  anda(itens(col.item), '', col.auth ? jeito(col.auth) : '', 0);
  return { titulo: txt(obj(col.info).name, 60) || 'API', tipo: 'Postman', servidores: [...servidores].sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, 12), entradas: unicas(entradas), chamadas: [...chamadas.values()] };
}

/* ---------- ligar ---------- */
const letras = (caminho: string) => caminho.replace(PARAM, '').replace(/\//g, '').length;
/** O caminho em pedaços. O que leva um valor é nulo: serve qualquer um. Mais de um valor junto ("{ano}-{mes}") conta como um só: basta para reconhecer. */
const pedacos = (caminho: string) => barra(caminho).split('/').slice(1).map((p) => { if (p.split(PARAM).length > 1) return null; try { return encodeURI(decodeURI(p)); } catch { return p; } }), partes = (u: URL) => barra(u.pathname).split('/').slice(1);
/** O fim do endereço `s` é este caminho? Compara pedaço com pedaço, de trás para a frente: o que sobra na frente é onde a API atende. */
const terminaEm = (s: string[], m: (string | null)[]) => { if (s.length < m.length) return false; for (let i = m.length - 1, k = s.length - 1; i >= 0; i--, k--) if (m[i] === null ? !s[k] : m[i] !== s[k]) return false; return true; };
const urlDe = (u: string, base?: string) => { try { return new URL(u, base); } catch { return null; } };
const LUGAR = { maquina: 0, teste: 0, producao: 1, '': 1 };
/**
 * Em que endereço a API atende, do mais provável para o menos. O que as telas chamaram vale mais do que o que está escrito: a
 * descrição de um sistema de teste costuma citar só o endereço de verdade.
 */
export function basesDe(d: Pick<Descricao, 'servidores' | 'chamadas'>, { onde, casa, vistos }: { onde: string; casa: string; vistos: string[] }): string[] {
  const votos = new Map<string, number>(), moldes = d.chamadas.filter((c) => letras(c.caminho) > 1).map((c) => ({ n: letras(c.caminho), m: pedacos(c.caminho) })).sort((a, b) => b.n - a.n);
  for (const v of [...new Set(vistos)].slice(0, 200)) { const u = urlDe(v); if (!u || u.pathname.length > 600) continue; const s = partes(u), x = moldes.find((y) => terminaEm(s, y.m)); if (x) { const b = [u.origin, ...s.slice(0, s.length - x.m.length)].join('/'); votos.set(b, (votos.get(b) ?? 0) + 1); } }
  const raiz = urlDe(onde)?.href ?? casa, ditos = d.servidores.flatMap((s) => { const u = urlDe(s, raiz); return u && /^https?:$/.test(u.protocol) && !u.href.includes('%7B') ? [u] : []; }), origem = urlDe(casa)?.origin ?? '', junto = (u: URL) => u.origin + barra(u.pathname);
  const deCasa = ditos.filter((u) => u.origin === origem).map(junto), deTeste = ditos.filter((u) => u.origin !== origem && !LUGAR[ambienteDe(u.href)]).map(junto), aqui = ditos.filter((u) => u.origin !== origem).map((u) => origem + barra(u.pathname));
  return [...new Set([...[...votos].sort((a, b) => b[1] - a[1]).map(([b]) => b), ...deCasa, ...deTeste, ...aqui, origem, ...ditos.map(junto)])].filter(Boolean);
}
/** A descrição no endereço em que a API atende: cada chamada ganha o nome dela. */
export function ligar(d: Descricao, base: string, onde: string, lida = 0): ApiLigada {
  const { servidores: _s, chamadas, ...r } = d, b = barra(base), pre = barra(new URL(b).pathname);
  return { ...r, onde, lida, base: b, chamadas: chamadas.map((c) => { const caminho = pre + c.caminho; return { ...c, caminho, nome: `${c.metodo} ${caminho.replace(PARAM, ':$1')}` }; }), respostas: {} };
}
/** O caminho de volta: a descrição de uma API já ligada, para ligar em outro endereço sem ler o arquivo de novo. */
export function soltar(a: ApiLigada): Descricao {
  const { onde: _o, lida: _l, base, respostas: _r, conferida: _c, fim: _f, chamadas, ...r } = a, pre = barra(new URL(base).pathname);
  return { ...r, servidores: [base], chamadas: chamadas.map((c) => ({ ...c, nome: '', caminho: pre && c.caminho.startsWith(`${pre}/`) ? c.caminho.slice(pre.length) : c.caminho })) };
}
const prontos = new WeakMap<ChamadaApi[], { l: { c: ChamadaApi; m: (string | null)[] }[]; /** O que cada endereço já deu: a tela pergunta isto a cada resposta que chega. */ ja: Map<string, ChamadaApi | undefined> }>();
/** A chamada da descrição que atende este pedido. Entre "/clientes/novos" e "/clientes/{id}", ganha a mais exata. */
export function chamadaDe(api: Pick<ApiLigada, 'base' | 'chamadas'>, metodo: string, url: string): ChamadaApi | undefined {
  let p = prontos.get(api.chamadas); if (!p) prontos.set(api.chamadas, p = { ja: new Map(), l: api.chamadas.map((c) => ({ c, m: pedacos(c.caminho) })).sort((a, b) => letras(b.c.caminho) - letras(a.c.caminho)) });
  const k = `${api.base} ${metodo} ${url}`; if (p.ja.has(k)) return p.ja.get(k);
  const u = urlDe(url), s = u && u.origin === urlDe(api.base)?.origin && u.pathname.length <= 2000 ? partes(u) : null, c = s ? p.l.find((x) => x.c.metodo === metodo && x.m.length === s.length && terminaEm(s, x.m))?.c : undefined; p.ja.set(k, c); return c;
}
/** Por que esta chamada não é feita. `grava`: mudaria alguma coisa. `acao`: parece apagar, enviar, baixar ou sair. */
export const porqueNao = (c: Pick<ChamadaApi, 'metodo' | 'caminho'>): '' | 'grava' | 'acao' => (c.metodo !== 'GET' ? 'grava' : age(c.caminho) ? 'acao' : '');
const jaVistos = new Map<string, boolean>();
/** O caminho da descrição, com "{id}" no lugar do registro. A tela pergunta isto a cada resposta que chega: cada caminho é olhado uma vez. */
function age(caminho: string): boolean {
  let r = jaVistos.get(caminho); if (r !== undefined) return r;
  try { const [c, b = ''] = caminho.split(/\?(.*)/s); r = !!ageNaApi({ pathname: c, search: b, hash: '' }); } catch { r = true; }
  if (jaVistos.size > 5000) jaVistos.clear(); jaVistos.set(caminho, r); return r;
}

/* ---------- com que valor chamar ---------- */
/** `vistos`: endereços que as telas pediram. `ids`: o primeiro registro que cada lista mostrou, pelo caminho dela, sem barra no fim. */
export type Sabe = { vistos: string[]; ids: Record<string, Record<string, string>> };
/** O endereço da lista em que este valor mora. "/clientes/{id}/pedidos" é de "/clientes". */
export const maeDe = (caminho: string, nome: string) => barra(caminho.slice(0, caminho.indexOf(`{${nome}}`)));
/** O valor de um pedaço do endereço, tirado da lista em que ele mora: "/clientes" mostrou o 41, e "/clientes/{id}" abre o 41. */
function daLista(caminho: string, nome: string, ids: Sabe['ids']): string | undefined {
  const mae = maeDe(caminho, nome), l = ids[mae]; if (!l) return undefined; const id = l.id ?? l._id ?? l.uuid;
  const resto = nome.toLowerCase(), pasta = (mae.split('/').pop() ?? '').toLowerCase();
  return (Object.hasOwn(l, nome) ? l[nome] : undefined) ?? (/id$/i.test(nome) ? id : /^(codigo|code|numero|number)$/.test(resto) ? l.codigo ?? l.numero ?? id : resto.length > 3 && pasta.startsWith(resto.slice(0, 4)) ? id : undefined);
}
/** O endereço pronto para chamar, ou o que falta para montar um. O trama não inventa valor. */
export function enderecoDa(c: ChamadaApi, api: Pick<ApiLigada, 'base' | 'chamadas'>, sabe: Sabe): { url: string; de: 'tela' | 'lista' | 'descricao' | '' } | { falta: string[] } {
  // o que tem um pedaço escondido, ou não coube, não serve para pedir de novo
  const visto = sabe.vistos.find((u) => !/[•…]|%E2%80%A[26]/i.test(u) && chamadaDe(api, 'GET', u) === c); if (visto) return { url: visto, de: 'tela' };
  let caminho = c.caminho, de = '' as 'lista' | 'descricao' | ''; const falta: string[] = [], busca = new URLSearchParams(), valores = (c.pede ?? []).filter((p) => p.em === 'caminho').length;
  for (const p of c.pede ?? []) {
    const id = p.em === 'caminho' ? daLista(c.caminho, p.nome, sabe.ids) : undefined, v = id ?? p.ex; if (v === undefined) { falta.push(p.nome); continue; }
    if (p.em === 'caminho') caminho = caminho.replace(`{${p.nome}}`, encodeURIComponent(v)); else busca.set(p.nome, v);
    de = id !== undefined && de !== 'descricao' && valores < 2 ? 'lista' : 'descricao'; // dois valores que não vieram juntos podem não combinar: vale como exemplo
  }
  return falta.length ? { falta } : { url: `${new URL(api.base).origin}${caminho}${busca.size ? `?${busca}` : ''}`, de };
}
