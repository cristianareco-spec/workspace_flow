/**
 * As telas do projeto como cartões (0.43, parte 2 do Editor de telas). Da leitura do código (electron/sistema) saem as telas,
 * para onde cada uma leva e o lugar de cada cartão no quadro. Aqui são só contas: o retrato de cada tela é tirado pelo app
 * (electron/retratos.cjs), e quem desenha é components/telas/TelasDoProjeto.tsx.
 */
import { chegaEm, dizGatilho, type Fio, type Indice, type Peca } from './porDentro.ts';

export type XY = { x: number; y: number };
export type Leva = { para: string; /** "Ao enviar “Entrar”". Vazio num link comum: o código não conta quando. */ quando: string };
export type TelaProj = {
  id: string; nome: string; rota: string; arquivo?: string; linha?: number;
  /** Os pedaços do endereço que mudam a cada vez (um código, um nome). Com eles, a tela só abre com um exemplo. */ pedacos: string[];
  /** Para que telas a pessoa vai a partir desta. */ leva: Leva[];
  /** Está no menu que fica em volta de todas as telas. */ noMenu: boolean;
  apis: number; tabelas: number; /** O código confere o login antes de mostrar. */ login: boolean;
};
export type Telas = { telas: TelaProj[]; /** Quantas ficaram de fora dos cartões. */ resto: number };
/** Mais cartões que isso ninguém percorre com os olhos, e cada um pede um retrato. */
export const MAX_TELAS = 60;

/* ---------- o endereço ---------- */
type Pedaco = { nome: string; /** Aceita mais de um nível: `a/b/c`. */ resto: boolean; opcional: boolean };
function pedaco(p: string): Pedaco | null {
  let m: RegExpExecArray | null;
  if ((m = /^\[\[\.{3}([\w-]+)\]\]$/.exec(p))) return { nome: m[1], resto: true, opcional: true };
  if ((m = /^\[\.{3}([\w-]+)\]$/.exec(p))) return { nome: m[1], resto: true, opcional: false };
  if ((m = /^\[([\w-]+)\]$/.exec(p))) return { nome: m[1], resto: false, opcional: false };
  if ((m = /^:([\w-]+)([?*+])?$/.exec(p))) return { nome: m[1], resto: m[2] === '*' || m[2] === '+', opcional: m[2] === '?' || m[2] === '*' };
  if ((m = /^\$([\w-]+)$/.exec(p))) return { nome: m[1], resto: false, opcional: false };
  if ((m = /^\{([\w-]+)\}$/.exec(p))) return { nome: m[1], resto: false, opcional: false };
  if (p === '*' || p === '**' || p === '$') return { nome: 'resto', resto: true, opcional: true };
  return /[:*[\]{}$]/.test(p) ? { nome: p.replace(/[^\w-]+/g, '') || 'valor', resto: false, opcional: false } : null;
}
const partesDe = (rota: string) => rota.split('/').filter(Boolean);
/** Os nomes dos pedaços que mudam: `/pedidos/[id]` e `/pedidos/:id` têm o pedaço `id`. */
export const pedacosDe = (rota: string): string[] => partesDe(rota).flatMap((p) => pedaco(p)?.nome ?? []);
/** O caminho de um endereço, sem o que vem depois de `?` e `#`. Vazio quando não é um endereço. */
export function rotaDe(url: string): string { try { return new URL(url).pathname; } catch { return ''; } }
/**
 * O endereço de uma tela no projeto que está no ar. Vazio quando falta o exemplo de um pedaço que muda, ou quando não há
 * endereço do projeto. O exemplo entra como texto: barra e ponto dele não mudam de pasta.
 */
export function enderecoDaTela(base: string, rota: string, exemplos: Record<string, string> = {}): string {
  let origem = ''; try { origem = new URL(base).origin; } catch { return ''; }
  const partes: string[] = [];
  for (const p of partesDe(rota)) {
    const x = pedaco(p); if (!x) { partes.push(p); continue; }
    const v = (exemplos[x.nome] ?? '').trim();
    if (!v) { if (x.opcional) continue; return ''; }
    partes.push(x.resto ? v.split('/').filter(Boolean).map(encodeURIComponent).join('/') : encodeURIComponent(v));
  }
  return `${origem}/${partes.join('/')}${partes.length && rota.endsWith('/') ? '/' : ''}`;
}

/** O endereço escrito num link serve de exemplo para o molde? Devolve o valor de cada pedaço que muda. */
function casa(molde: string[], l: string[]): Record<string, string> | null {
  const r: Record<string, string> = {}, lido = (x: string) => { try { return decodeURIComponent(x); } catch { return x; } };
  let i = 0;
  for (const p of molde) {
    const x = pedaco(p);
    if (!x) { if (l[i++] !== p) return null; continue; }
    if (x.resto) { const v = l.slice(i); if (!v.length && !x.opcional) return null; if (v.length) r[x.nome] = v.map(lido).join('/'); i = l.length; continue; }
    if (i >= l.length) { if (x.opcional) continue; return null; }
    r[x.nome] = lido(l[i++]);
  }
  return i === l.length ? r : null;
}
/**
 * Um exemplo para cada pedaço que muda, tirado de um link que o próprio código escreve: `href="/pedidos/12"` dá `id: 12`.
 * Vazio quando nenhum link está escrito por inteiro. Nada é inventado: sem exemplo, quem escolhe é a pessoa.
 */
export function exemplosDe(ix: Indice, t: Pick<TelaProj, 'id' | 'rota' | 'pedacos'>): Record<string, string> {
  if (!t.pedacos.length) return {};
  const molde = partesDe(t.rota);
  for (const f of ix.chega.get(t.id) ?? []) if (f.tipo === 'abre') for (const p of f.provas) for (const m of p.trecho.matchAll(/["'`](\/[^"'`\s?#<>]*)/g)) {
    if (/[${}[\]:*]/.test(m[1])) continue; // montado com uma variável: não é um endereço de verdade
    const r = casa(molde, partesDe(m[1])); if (r && Object.keys(r).length) return r;
  }
  return {};
}

/* ---------- as telas ---------- */
export function telasDe(ix: Indice, max = MAX_TELAS): Telas {
  const pecas = ix.s.pecas.filter((p) => p.tipo === 'tela' && p.rota), ids = new Set(pecas.map((p) => p.id));
  // o menu: o que está em volta de todas as telas, e o link que se repete em mais da metade delas (`comum`)
  const menu = new Set([...ix.s.pecas.filter((p) => p.tipo === 'moldura').flatMap((m) => (ix.sai.get(m.id) ?? []).filter((f) => f.tipo === 'abre')), ...ix.s.fios.filter((f) => f.tipo === 'abre' && f.comum)].map((f) => f.para));
  // "Ao abrir" num link não diz nada: o leitor só sabe que o link está na tela
  const quando = (f: Fio) => { const g = f.gatilho ?? f.gatilhos?.[0]; return g && g.t !== 'abrir' ? dizGatilho(g) : ''; };
  const de = (p: Peca): TelaProj => {
    const sai = ix.sai.get(p.id) ?? [], leva = new Map<string, Leva>();
    for (const f of sai) if (f.tipo === 'abre' && !f.comum && f.para !== p.id && ids.has(f.para) && !leva.get(f.para)?.quando) leva.set(f.para, { para: f.para, quando: quando(f) });
    return {
      id: p.id, nome: p.nome, rota: p.rota!, ...(p.arquivo ? { arquivo: p.arquivo, linha: p.linha ?? 1 } : {}), pedacos: pedacosDe(p.rota!),
      // na ordem em que o código escreve: num site, é a ordem do próprio menu
      leva: [...leva.values()], noMenu: menu.has(p.id),
      apis: new Set(sai.filter((f) => f.tipo === 'chama').map((f) => f.para)).size,
      tabelas: new Set(chegaEm(ix, p.id).filter((x) => x.alvo.tipo === 'tabela').map((x) => x.alvo.id)).size, login: p.guarda?.jeito === 'login',
    };
  };
  const todas = pecas.map(de).sort((a, b) => a.rota.localeCompare(b.rota)), por = new Map(todas.map((t) => [t.id, t]));
  const chegam = new Set(todas.flatMap((t) => t.leva.map((x) => x.para)));
  // a entrada primeiro; depois quem ela abre, de perto para longe; por fim as que ninguém liga, em ordem de endereço
  const entrada = todas.find((t) => t.rota === '/') ?? [...todas].sort((a, b) => Number(chegam.has(a.id)) - Number(chegam.has(b.id)) || b.leva.length - a.leva.length || a.rota.localeCompare(b.rota))[0];
  const ordem: TelaProj[] = [], vistas = new Set<string>();
  const anda = (t: TelaProj) => { const fila = [t]; vistas.add(t.id); for (let i = 0; i < fila.length; i++) { ordem.push(fila[i]); for (const x of fila[i].leva) { const y = por.get(x.para); if (y && !vistas.has(y.id)) { vistas.add(y.id); fila.push(y); } } } };
  if (entrada) anda(entrada);
  for (const t of todas) if (!vistas.has(t.id)) anda(t);
  return { telas: ordem.slice(0, max), resto: Math.max(0, ordem.length - max) };
}
/** "6 telas", "60 de 71 telas", "Nenhuma tela". */
export const contagem = ({ telas: { length: n }, resto }: Telas) => (!n ? 'Nenhuma tela' : resto ? `${n} de ${n + resto} telas` : n === 1 ? '1 tela' : `${n} telas`);

/* ---------- o quadro ---------- */
export const LARG_TELA = 300, ALT_TELA = 262, VAO_TELA = { x: 72, y: 56 } as const;
/** Quantos cartões por linha: mais largo que alto, como uma janela. */
export const porLinha = (n: number) => (n <= 3 ? Math.max(1, n) : n <= 8 ? 4 : n <= 15 ? 5 : 6);
type Ponta = 'd' | 'e' | 'c' | 'b';
export type NoTela = { id: string; type: 'tela'; position: XY; data: { altura: number; t: TelaProj } };
export type FioTela = { id: string; source: string; target: string; sourceHandle: Ponta; targetHandle: Ponta; type: 'fio'; data: { jeito: 'usa'; longe?: boolean } };

/**
 * Cada tela num cartão, em linhas, na ordem de `telasDe`. `alturas`: o que a tela mediu de cada cartão. `movidos`: onde a
 * pessoa pôs os que ela arrastou. Ida e volta entre duas telas é um fio só, e ele sai pelo lado que olha para a outra.
 */
export function montarTelas(l: TelaProj[], { alturas, movidos = {} }: { alturas: Map<string, number>; movidos?: Record<string, XY> }): { nos: NoTela[]; fios: FioTela[] } {
  const nos: NoTela[] = [], fios: FioTela[] = [], k = porLinha(l.length), alt = (id: string) => alturas.get(id) ?? ALT_TELA;
  let y = 0;
  for (let i = 0; i < l.length; i += k) {
    const linha = l.slice(i, i + k);
    linha.forEach((t, c) => nos.push({ id: t.id, type: 'tela', position: movidos[t.id] ?? { x: c * (LARG_TELA + VAO_TELA.x), y }, data: { altura: alt(t.id), t } }));
    y += Math.max(...linha.map((t) => alt(t.id))) + VAO_TELA.y;
  }
  const no = new Map(nos.map((n) => [n.id, n])), feitos = new Set<string>(), meio = (n: NoTela) => ({ x: n.position.x + LARG_TELA / 2, y: n.position.y + n.data.altura / 2 });
  for (const t of l) for (const x of t.leva) {
    const a = no.get(t.id), b = no.get(x.para), par = [t.id, x.para].sort().join('|'); if (!a || !b || feitos.has(par)) continue; feitos.add(par);
    const p = meio(a), q = meio(b), dx = q.x - p.x, dy = q.y - p.y, deitado = Math.abs(dx) >= Math.abs(dy);
    const [sai, chega]: [Ponta, Ponta] = deitado ? (dx >= 0 ? ['d', 'e'] : ['e', 'd']) : dy >= 0 ? ['b', 'c'] : ['c', 'b'];
    const longe = Math.abs(dx) > (LARG_TELA + VAO_TELA.x) * 1.5 || Math.abs(dy) > (Math.max(a.data.altura, b.data.altura) + VAO_TELA.y) * 1.5;
    fios.push({ id: `${t.id}>${x.para}`, source: t.id, target: x.para, sourceHandle: sai, targetHandle: chega, type: 'fio', data: { jeito: 'usa', ...(longe ? { longe } : {}) } });
  }
  return { nos, fios };
}
