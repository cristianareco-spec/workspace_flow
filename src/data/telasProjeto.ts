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
  /**
   * Sem endereço próprio: o projeto não tem rotas no código, e esta tela foi achada pela pasta (ou é tela de app de celular).
   * `rota` é só um nome tirado do arquivo. Ela aparece dentro de outra tela: não dá para abrir nem fotografar pelo endereço.
   */
  solta?: true;
};
export type Telas = { telas: TelaProj[]; /** Quantas ficaram de fora dos cartões. */ resto: number };
/** Mais cartões que isso ninguém percorre com os olhos, e cada um pede um retrato. */
export const MAX_TELAS = 60;

/* ---------- o endereço ---------- */
type Pedaco = { nome: string; /** Aceita mais de um nível: `a/b/c`. */ resto: boolean; opcional: boolean };
function pedaco(p: string): Pedaco | null {
  let m: RegExpExecArray | null;
  // a regra do pedaço (`[id=integer]`, `:id(\d+)`) não faz parte do nome dele
  if ((m = /^\[\[\.{3}([\w-]+)(?:=[\w-]+)?\]\]$/.exec(p))) return { nome: m[1], resto: true, opcional: true };
  if ((m = /^\[\.{3}([\w-]+)(?:=[\w-]+)?\]$/.exec(p))) return { nome: m[1], resto: true, opcional: false };
  if ((m = /^\[\[([\w-]+)(?:=[\w-]+)?\]\]$/.exec(p))) return { nome: m[1], resto: false, opcional: true }; // SvelteKit: pode faltar
  if ((m = /^\[([\w-]+)(?:=[\w-]+)?\]$/.exec(p))) return { nome: m[1], resto: false, opcional: false };
  if ((m = /^:([\w-]+)(?:\([^)]*\))?([?*+])?$/.exec(p))) return { nome: m[1], resto: m[2] === '*' || m[2] === '+', opcional: m[2] === '?' || m[2] === '*' };
  if ((m = /^\(\$([\w-]+)\)$/.exec(p))) return { nome: m[1], resto: false, opcional: true }; // Remix: pode faltar
  if ((m = /^\$([\w-]+)$/.exec(p))) return { nome: m[1], resto: false, opcional: false };
  if ((m = /^\{-\$([\w-]+)\}$/.exec(p))) return { nome: m[1], resto: false, opcional: true }; // TanStack: pode faltar
  if ((m = /^\{([\w-]+)\}$/.exec(p))) return { nome: m[1], resto: false, opcional: false };
  if (p === '*' || p === '**' || p === '$') return { nome: 'resto', resto: true, opcional: true };
  return /[:*[\]{}$]/.test(p) ? { nome: p.replace(/[^\w-]+/g, '') || 'valor', resto: false, opcional: false } : null;
}
const partesDe = (rota: string) => rota.split('/').filter(Boolean);
/** Os nomes dos pedaços que mudam: `/pedidos/[id]` e `/pedidos/:id` têm o pedaço `id`. */
export const pedacosDe = (rota: string): string[] => partesDe(rota).flatMap((p) => pedaco(p)?.nome ?? []);
/** Os pedaços que mudam, um de cada nome, com o que cada um aceita: `opcional` pode ficar vazio. */
export function moldesDe(rota: string): { nome: string; opcional: boolean }[] {
  const m = new Map<string, boolean>();
  for (const p of partesDe(rota)) { const x = pedaco(p); if (x) m.set(x.nome, (m.get(x.nome) ?? true) && x.opcional); }
  return [...m].map(([nome, opcional]) => ({ nome, opcional }));
}
/** Um ponto sozinho, ou dois: num endereço, quer dizer "esta pasta" e "a pasta de cima". */
const sobe = (s: string) => s === '.' || s === '..';
/**
 * O começo do endereço de todas as telas, num projeto servido em `/loja/`. Vem da leitura do projeto (o leitor acha no
 * roteador e na configuração), nunca de um endereço digitado ou impresso no terminal. Vazio quando o projeto é servido
 * na raiz. Só pastas com letras, números, ponto, traço e til: qualquer outra coisa não vale.
 */
export function comecoDe(s?: { comeco?: unknown } | null): string {
  const c = typeof s?.comeco === 'string' && s.comeco.length <= 200 ? s.comeco.trim().replace(/\/+$/, '') : '';
  return c.length <= 80 && /^(?:\/[\w.~-]+)+$/.test(c) && !c.split('/').some(sobe) ? c : '';
}
/** O caminho de um endereço, sem o que vem depois de `?` e `#`. Vazio quando não é um endereço. */
export function rotaDe(url: string): string { try { return new URL(url).pathname; } catch { return ''; } }
/** Um caminho sem o começo do projeto (`/loja/clientes` → `/clientes`, `/loja` → `/`). O que não começa por ele fica como está. */
export const semComeco = (caminho: string, comeco = ''): string => (comeco && (caminho === comeco || caminho.startsWith(`${comeco}/`)) ? caminho.slice(comeco.length) || '/' : caminho);
/** O valor inteiro é só ponto? */
export const soPonto = (v: string): boolean => sobe(v.trim());
/** Este valor serve de exemplo no cartão da tela? Um ponto sozinho (ou dois), mesmo entre barras, mudaria de pasta, e não serve. */
export const exemploServe = (v: string): boolean => !v.split('/').some((p) => sobe(p.trim()));
/**
 * O endereço de uma tela no projeto que está no ar. Vazio quando falta o exemplo de um pedaço que muda, ou quando não há
 * endereço do projeto. O exemplo entra como texto: a barra dele não muda de pasta, e um exemplo que é só ponto (`.` ou `..`,
 * que o endereço leria como "a pasta de cima") não vale. `comeco`: o começo do endereço do projeto (`comecoDe`), quando há.
 */
export function enderecoDaTela(base: string, rota: string, exemplos: Record<string, string> = {}, comeco = ''): string {
  let origem = ''; try { origem = new URL(base).origin; } catch { return ''; }
  origem += comecoDe({ comeco });
  const partes: string[] = [];
  for (const p of partesDe(rota)) {
    const x = pedaco(p); if (!x) { partes.push(p); continue; }
    const v = (exemplos[x.nome] ?? '').trim(), niveis = x.resto ? v.split('/').filter(Boolean) : v ? [v] : [];
    if (!niveis.length) { if (x.opcional) continue; return ''; }
    if (niveis.some(sobe)) return '';
    partes.push(niveis.map(encodeURIComponent).join('/'));
  }
  return `${origem}/${partes.join('/')}${partes.length && rota.endsWith('/') ? '/' : ''}`;
}
/** O endereço de uma tela para abrir e fotografar. Vazio também quando ela não tem endereço próprio (`solta`). */
export const enderecoDe = (base: string, t: Pick<TelaProj, 'rota' | 'solta'>, exemplos: Record<string, string> = {}, comeco = ''): string => (t.solta ? '' : enderecoDaTela(base, t.rota, exemplos, comeco));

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

/* ---------- a tela que encerra a sessão ---------- */
const SAI = /^(sair|deslogar|desconectar|log[-_]?(out|off)|sign[-_]?(out|off)|encerrar[-_]?sess[aã]o)$/;
/**
 * Abrir este caminho tira a pessoa da conta dela no projeto (sair, logout)? O retrato é tirado na mesma sessão do Editor de
 * telas, para o login feito lá valer: uma tela assim fica sem retrato, e a IA não a abre. Cada pedaço é olhado por inteiro:
 * `/sair-do-grupo` não é sair. Vale o endereço inteiro, com o começo do projeto. A mesma regra de `encerra` em
 * electron/retratos.cjs.
 */
export function encerraSessao(caminho: string): boolean {
  return caminho.split(/[?#]/)[0].split('/').some((p) => { let x = p; try { x = decodeURIComponent(p); } catch { /* fica como veio */ } return SAI.test(x.toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '')); });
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
      id: p.id, nome: p.nome, rota: p.rota!, ...(p.arquivo ? { arquivo: p.arquivo, linha: p.linha ?? 1 } : {}), pedacos: p.suposta ? [] : pedacosDe(p.rota!),
      // na ordem em que o código escreve: num site, é a ordem do próprio menu
      leva: [...leva.values()], noMenu: menu.has(p.id),
      apis: new Set(sai.filter((f) => f.tipo === 'chama').map((f) => f.para)).size,
      tabelas: new Set(chegaEm(ix, p.id).filter((x) => x.alvo.tipo === 'tabela').map((x) => x.alvo.id)).size, login: p.guarda?.jeito === 'login',
      ...(p.suposta ? { solta: true as const } : {}),
    };
  };
  const todas = pecas.map(de).sort((a, b) => a.rota.localeCompare(b.rota)), por = new Map(todas.map((t) => [t.id, t]));
  const chegam = new Set(todas.flatMap((t) => t.leva.map((x) => x.para)));
  // a entrada primeiro; depois quem ela abre e quem leva até ela, de perto para longe: telas ligadas ficam perto, e o fio entre
  // elas fica curto. Por fim as que ninguém liga, em ordem de endereço
  const entrada = todas.find((t) => t.rota === '/') ?? [...todas].sort((a, b) => Number(chegam.has(a.id)) - Number(chegam.has(b.id)) || b.leva.length - a.leva.length || a.rota.localeCompare(b.rota))[0];
  const ordem: TelaProj[] = [], vistas = new Set<string>();
  const trazem = new Map<string, TelaProj[]>(); for (const t of todas) for (const x of t.leva) trazem.set(x.para, [...(trazem.get(x.para) ?? []), t]);
  const anda = (t: TelaProj) => { const fila = [t]; vistas.add(t.id); for (let i = 0; i < fila.length; i++) { ordem.push(fila[i]); for (const y of [...fila[i].leva.map((x) => por.get(x.para)), ...(trazem.get(fila[i].id) ?? [])]) if (y && !vistas.has(y.id)) { vistas.add(y.id); fila.push(y); } } };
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
export type NoTela<T = TelaProj> = { id: string; type: 'tela'; position: XY; data: { altura: number; t: T } };
export type FioTela = { id: string; source: string; target: string; sourceHandle: Ponta; targetHandle: Ponta; type: 'fio'; data: { jeito: 'usa'; longe?: boolean } };

/**
 * Cada tela num cartão, em linhas, na ordem de `telasDe`. `alturas`: o que a tela mediu de cada cartão. `movidos`: onde a
 * pessoa pôs os que ela arrastou. Ida e volta entre duas telas é um fio só, e ele sai pelo lado que olha para a outra.
 */
export function montarTelas<T extends { id: string; leva: { para: string }[] } = TelaProj>(l: T[], { alturas, movidos = {} }: { alturas: Map<string, number>; movidos?: Record<string, XY> }): { nos: NoTela<T>[]; fios: FioTela[] } {
  const nos: NoTela<T>[] = [], fios: FioTela[] = [], k = porLinha(l.length), alt = (id: string) => alturas.get(id) ?? ALT_TELA;
  let y = 0;
  for (let i = 0; i < l.length; i += k) {
    const linha = l.slice(i, i + k);
    linha.forEach((t, c) => nos.push({ id: t.id, type: 'tela', position: movidos[t.id] ?? { x: c * (LARG_TELA + VAO_TELA.x), y }, data: { altura: alt(t.id), t } }));
    y += Math.max(...linha.map((t) => alt(t.id))) + VAO_TELA.y;
  }
  const no = new Map(nos.map((n) => [n.id, n])), feitos = new Set<string>(), meio = (n: NoTela<T>) => ({ x: n.position.x + LARG_TELA / 2, y: n.position.y + n.data.altura / 2 });
  for (const t of l) for (const x of t.leva) {
    const a = no.get(t.id), b = no.get(x.para), par = [t.id, x.para].sort().join('|'); if (!a || !b || feitos.has(par)) continue; feitos.add(par);
    const p = meio(a), q = meio(b), dx = q.x - p.x, dy = q.y - p.y, deitado = Math.abs(dx) >= Math.abs(dy);
    const passoX = LARG_TELA + VAO_TELA.x, passoY = Math.max(a.data.altura, b.data.altura) + VAO_TELA.y, distante = Math.abs(dx) > passoX * 1.5 || Math.abs(dy) > passoY * 1.5;
    // na mesma linha ou coluna, com cartão no meio: em vez de passar por trás dele, o fio sai e chega pelo mesmo lado e corre pelo vão
    const volta: Ponta | '' = !distante ? '' : Math.abs(a.position.y - b.position.y) < VAO_TELA.y ? 'c' : Math.abs(a.position.x - b.position.x) < VAO_TELA.x ? 'e' : '';
    const [sai, chega]: [Ponta, Ponta] = volta ? [volta, volta] : deitado ? (dx >= 0 ? ['d', 'e'] : ['e', 'd']) : dy >= 0 ? ['b', 'c'] : ['c', 'b'];
    const longe = distante && !volta;
    fios.push({ id: `${t.id}>${x.para}`, source: t.id, target: x.para, sourceHandle: sai, targetHandle: chega, type: 'fio', data: { jeito: 'usa', ...(longe ? { longe } : {}) } });
  }
  return { nos, fios };
}

/* ---------- quando a câmera fotografa sem ninguém pedir ---------- */
/** Os retratos se renovam sozinhos quando o código muda, mas não a cada tecla: espera o código assentar, e dá um intervalo. */
export const ASSENTA = 3500, INTERVALO = 20_000;
/** Rodadas seguidas que pararam porque o projeto não respondeu: depois disso a câmera espera a pessoa pedir. */
export const MAX_FALHAS = 3;
export type ParaFoto = { id: string; url: string };
export type Devida = { itens: ParaFoto[]; /** Cobre tudo o que faltava do projeto: no fim, os retratos valem para o código de agora. */ inteira: boolean; /** A hora de começar. */ em: number };
export type Camera = {
  /** As telas que têm endereço para abrir agora. */ itens: ParaFoto[];
  /** O retrato de cada tela. `foto` vazia: a câmera tentou e não saiu. Sem entrada: ela nunca tentou. */ fotos: Record<string, { foto?: string; quando?: number } | undefined>;
  /** As telas que a câmera já tentou sozinha desde que o trama abriu. */ tentadas: ReadonlySet<string>;
  /** A assinatura do código de agora (vazia: não se sabe, ou a leitura é da cópia de um agente) e a da última rodada inteira. */ codigo: string; valeu: string;
  /** Uma folha de estilo mudou depois da última rodada inteira. */ estilo: boolean;
  /** Desde quando o código e o estilo são os de agora: o retrato tirado depois disso já é o novo. */ desde: number;
  /** A hora em que a mudança foi vista acontecer, com a vista aberta. 0: já estava assim quando a vista abriu. */ mudouEm: number;
  /** A hora em que a última rodada começou, e quantas seguidas não chegaram ao fim. */ ultima: number; falhas: number;
  leve: boolean; agora: number;
};
/**
 * O que a câmera fotografa sem ninguém pedir, e quando. Nada, se os retratos que há valem para o código de agora: voltar à
 * aba não fotografa o projeto inteiro de novo.
 * - O código ou o estilo mudou desde a última rodada inteira: tudo o que ainda não foi fotografado depois da mudança.
 * - Fora isso, só as telas que ainda não têm retrato, uma tentativa de cada por abertura do trama.
 * No modo leve, nada: os retratos saem quando a pessoa pede.
 */
export function rodadaDevida(c: Camera): Devida | null {
  if (c.leve || !c.itens.length || c.falhas >= MAX_FALHAS) return null;
  const espera = c.falhas ? c.ultima + INTERVALO * 2 ** c.falhas : 0, tem = (id: string) => !!c.fotos[id]?.foto, quando = (id: string) => (tem(id) ? c.fotos[id]!.quando ?? 0 : 0);
  if ((c.codigo && c.codigo !== c.valeu) || c.estilo) {
    const velhos = c.itens.filter((x) => !(tem(x.id) && quando(x.id) >= c.desde)).sort((a, b) => quando(a.id) - quando(b.id));
    return { itens: velhos, inteira: true, em: Math.max(c.agora, espera, c.mudouEm ? Math.max(c.mudouEm + ASSENTA, c.ultima + INTERVALO) : 0) };
  }
  const faltam = c.itens.filter((x) => !tem(x.id) && !c.tentadas.has(x.id));
  return faltam.length ? { itens: faltam, inteira: false, em: Math.max(c.agora, espera) } : null;
}
