/**
 * Do elemento na tela ao lugar dele no código (0.42). Primeiro pelo que o próprio React conta; sem isso, pelo único
 * lugar do projeto com a mesma tag, as mesmas classes e o mesmo texto. Dois lugares iguais não viram palpite.
 */
import type { SyntaxNode } from '@lezer/common';
import { atributo, chamadaCom, classesEm, elementoEm, ler, linhaDe, linguaDe, semEntidades, stringsIguais, type Elemento, type Escrito, type Lido } from './codigo.ts';
import { acharRegra, estilosDentro } from './css.ts';
import { caminhoDaFonte, DE_FORA, dentroDa, mapaDo, origemDe, podeEscrever, quadrosDa, type Mapa } from './mapa.ts';
import type { Curto, NaTela, Nasceu } from './pagina.ts';
import type { NoCodigo } from './planejar.ts';

/** De onde os arquivos e os módulos vêm. No app é a ponte do projeto e a página; no teste, o disco e um navegador. */
export type Io = {
  /** Pasta do projeto, ou "frota:id" para a cópia de um agente. */ root: string;
  ler: (arquivo: string) => Promise<{ texto: string; mtime: number } | null>;
  buscar: (termo: string) => Promise<{ arquivo: string; linha: number }[]>;
  gravar: (arquivo: string, texto: string, mtime: number) => Promise<{ mtime: number }>;
  /** Um caminho inteiro é desta pasta? O caminho dentro dela, '' se é de outra pasta, null se não existe neste computador. */
  daPasta?: (inteiro: string) => Promise<string | null>;
};
/** `guardado`: só vale a cópia que o navegador usou para montar a página, nunca uma mais nova. */
export type Pegar = (url: string, guardado: boolean) => Promise<string | null>;
export type Dono = NoCodigo & { i: number };
/** `mapa`: o próprio React ou Svelte contou a linha. `caminho`: página comum. `unico`: só existe um igual no projeto. */
export type Achado = { ok: NoCodigo; como: 'mapa' | 'caminho' | 'unico' } | { ok: null; motivo: 'nada' | 'varios' | 'outra-pasta'; quantos?: number; /** Nasceu dentro de uma biblioteca: vale o ponto do projeto em que ela foi usada. */ sobe?: boolean };
type Fora = 'outra-pasta' | 'biblioteca';
/** `quantos`: as tags <Nome> escritas no projeto. `certo`: dá para afirmar que esse é o número de usos do componente, nem mais nem menos. */
export type Usos = { quantos: number; certo: boolean };

const solto = (t: string) => t.replace(/^\ufeff/, '').replace(/\r\n/g, '\n'), limpo = (t: string) => t.replace(/\s+/g, ' ').trim();
/** Classes que o servidor inventa e que ninguém escreveu no código. */
const INVENTADA = /^(svelte|css|sc|jsx|astro)-[\w-]+$|^_[\w-]+_[\w-]{4,}_\d+$|__[\w-]{5,}$|^data-v-/;

/** O elemento do código combina com o que está na tela? Serve para não confiar numa linha que já mudou de lugar. */
export function combina(l: Lido, e: Elemento, t: Pick<NaTela, 'tag' | 'classes' | 'textos'>, deUso = false): boolean {
  if (!deUso && e.tag.toLowerCase() !== t.tag) return false;
  const p = classesEm(l, atributo(e, 'className', 'class')), fixas = p.filter((x) => x.sempre).flatMap((x) => x.fichas.map((f) => f.t)), na = new Set(t.classes);
  if (fixas.length && fixas.filter((c) => na.has(c)).length < fixas.length * 0.6) return false;
  return deUso || e.dinamico || e.espalha || !e.textos.length || !t.textos.length || e.textos.some((x) => t.textos.includes(limpo(x.valor)));
}
/**
 * O mesmo elemento em duas versões do arquivo: a que a página rodou e a que está no disco. Nunca só pela posição: quem
 * mexeu no arquivo pode ter trocado a ordem das linhas, e a mudança iria para o vizinho. Sem certeza, devolve null.
 * `nosso`: fomos nós que gravamos a versão nova, e gravar aparência ou texto não muda a ordem dos elementos.
 */
export function mesmoElemento(velho: Lido, i: number, novo: Lido, nosso = false): Elemento | null {
  const a = velho.elementos, b = novo.elementos, e = a[i], A = velho.texto, B = novo.texto; if (!e) return null;
  if (nosso) return a.length === b.length && a.every((x, k) => x.tag === b[k].tag) ? b[i] : null;
  // inteiro como estava, da abertura ao fechamento: é o de mesmo texto, na mesma ordem entre os iguais a ele (a linha pode ter mudado de lugar)
  const todo = (t: string, x: Elemento) => t.slice(x.de, x.ate).replace(/\s+/g, ' '), eu = todo(A, e), la = a.filter((x) => todo(A, x) === eu), lb = b.filter((x) => todo(B, x) === eu);
  if (lb.length && la.length === lb.length) return lb[la.indexOf(e)];
  // o pedaço do arquivo que mudou fica entre o começo igual e o fim igual das duas versões
  const max = Math.min(A.length, B.length), d = B.length - A.length; let p = 0, s = 0; while (p < max && A[p] === B[p]) p++; while (s < max - p && A[A.length - 1 - s] === B[B.length - 1 - s]) s++;
  const em = (de: number, ate: number) => b.find((x) => x.de === de && x.ate === ate && x.tag === e.tag) ?? null;
  // um igual a ele entrou ou saiu: vale o que está inteiro antes da mudança, ou inteiro depois dela
  if (e.ate <= p) return em(e.de, e.ate); if (e.de >= A.length - s) return em(e.de + d, e.ate + d);
  // mexeram nele, e só nele: o arquivo é igual antes e depois dele. Qualquer outra coisa perdeu o lugar.
  return p >= e.de && s >= A.length - e.ate ? em(e.de, e.ate + d) : null;
}

export class Localizador {
  private modulos = new Map<string, Promise<{ texto: string; mapa: Mapa } | null>>(); private folhas: Promise<string[]> | null = null;
  private io: Io; private pegar: Pegar; private servidos: (arquivo: string) => Promise<string[]>; private quem: { vite: boolean; next: boolean };
  /** `servidos`: os endereços em que a página pegou este arquivo, do mais novo ao mais velho. `quem`: o servidor de desenvolvimento. */
  constructor(io: Io, pegar: Pegar, servidos: (arquivo: string) => Promise<string[]> = async () => [], quem = { vite: false, next: false }) { this.io = io; this.pegar = pegar; this.servidos = servidos; this.quem = quem; }
  /** A página recarregou por inteiro: o mesmo endereço agora é outro texto. */
  esquecer() { this.modulos.clear(); this.folhas = null; }

  private modulo(url: string) {
    const ja = this.modulos.get(url); if (ja) return ja;
    const p = (async () => {
      const abre = (t: string | null) => { try { return t ? JSON.parse(t) as Mapa : null; } catch { return null; } };
      // componente que roda no servidor do Next: a página só conhece o nome do arquivo, e quem tem o mapa é o servidor
      if (!/^https?:/.test(url)) { if (!this.quem.next) return null; const m = abre(await this.pegar(`/__nextjs_source-map?filename=${encodeURIComponent(url)}`, false)); return m && { texto: '', mapa: m }; }
      const guardado = await this.pegar(url, true), texto = guardado ?? (await this.pegar(url, false)); if (!texto) return null;
      const m = mapaDo(texto); if (m?.json) return { texto, mapa: m.json }; if (!m?.url) return null;
      // o mapa ao lado é sempre o de agora: só serve se o módulo que a página roda também for
      if (guardado !== null && (await this.pegar(url, false)) !== guardado) return null;
      const mapa = abre(await this.pegar(new URL(m.url, url).href, false)); return mapa && { texto, mapa };
    })();
    this.modulos.set(url, p); return p;
  }
  /** O arquivo do projeto que esse caminho quer dizer. Com o texto em mãos, só vale o arquivo certo. */
  async noProjeto(caminho: string, inteiro: boolean, conteudo?: string): Promise<string | 'outra-pasta' | null> {
    const serve = async (f: string) => { if (!podeEscrever(f)) return false; const r = await this.io.ler(f); return !!r && (conteudo === undefined || parecido(r.texto, conteudo)); };
    if (inteiro) { const p = dentroDa(this.io.root, caminho) || await this.daPasta(caminho); if (p) return (await this.io.ler(p)) ? p : null; if (p === '') return 'outra-pasta'; }
    if (!inteiro && await serve(caminho)) return caminho;
    // o projeto pode rodar numa pasta que este computador não vê (um contêiner), e o site pode ficar numa subpasta: vale o fim do caminho
    const s = caminho.split(/[\\/]/).filter(Boolean);
    if (inteiro) { for (let i = 1; i < s.length; i++) { const f = s.slice(i).join('/'); if (await serve(f)) return f; } return null; }
    const l = [...new Set((await this.io.buscar(s[s.length - 1])).filter((x) => x.linha === 0 || x.arquivo.endsWith(`/${s[s.length - 1]}`)).map((x) => x.arquivo.replace(/\\/g, '/')))].filter((f) => f.endsWith(`/${caminho}`)), bons: string[] = [];
    for (const f of l.slice(0, 12)) if (await serve(f)) bons.push(f);
    return bons.length === 1 ? bons[0] : null;
  }
  private pastas = new Map<string, Promise<string | null>>();
  /** Quem sabe a pasta de verdade é o app: há atalhos no caminho, e a cópia de um agente fica onde só ele conhece. */
  private daPasta(inteiro: string): Promise<string | null> {
    if (!this.io.daPasta) return Promise.resolve(this.io.root.startsWith('frota:') ? null : ''); const ja = this.pastas.get(inteiro); if (ja) return ja; const p = this.io.daPasta(inteiro); this.pastas.set(inteiro, p); return p;
  }
  private async lido(arquivo: string) { const r = await this.io.ler(arquivo); return r && ler(r.texto, arquivo); }

  /** O elemento que nasceu ali. `tag` vazia: é um componente usado no código, e o nome dele pode ser outro. */
  async daChave(chave: string, tag: string): Promise<NoCodigo | Fora | null> {
    const [tipo, resto] = [chave[0], chave.slice(2)];
    if (tipo === 'S' || tipo === 'V') {
      const m = /^(.*):(\d+):(\d+)$/.exec(resto); if (!m) return null; const [linha, coluna] = [Number(m[2]), Number(m[3])];
      const arquivo = await this.noProjeto(m[1].replace(/^file:\/\//, ''), /^(\/|[A-Za-z]:|file:)/.test(m[1])); if (arquivo === 'outra-pasta') return arquivo; if (!arquivo) return null;
      if (tipo === 'S' && this.quem.vite) {
        // no Vite, a linha que o React 18 conta é a do arquivo já traduzido: quem sabe a de verdade é o módulo servido
        for (const u of await this.servidos(arquivo)) { const x = await this.modulo(u), c = x && chamadaCom(x.texto, linha, coluna); if (x && c) return this.doModulo(u, c.linha, c.coluna, tag); }
        return null;
      }
      const l = await this.lido(arquivo), el = l && elementoEm(l, linha, Math.max(0, coluna - (tipo === 'S' ? 1 : 0)), tag); return l && el ? { lido: l, el } : null;
    }
    if (tipo !== 'P') return null;
    const q = quadrosDa(resto)[0]; return q ? this.doModulo(q.url, q.linha, q.coluna - 1, tag) : null;
  }
  /** Do ponto do módulo que a página roda ao elemento no arquivo de agora. Linha de 1, coluna de 0. */
  private async doModulo(cru: string, linha: number, coluna: number, tag: string): Promise<NoCodigo | Fora | null> {
    const url = cru.replace(/^(?:rsc|about):\/\/React\/[^/]*\//, ''), m = await this.modulo(url), o = m && origemDe(m.mapa, linha, coluna), c = o && caminhoDaFonte(o.fonte, url); if (o && DE_FORA.test(o.fonte)) return 'biblioteca'; if (!o || !c) return null;
    // o React em modo de desenvolvimento escreve no módulo o caminho inteiro do arquivo: com ele não há dúvida de qual pasta é
    const jsx = /\b_jsxFileName\s*=\s*("(?:[^"\\\n]|\\.)*")/.exec(m!.texto)?.[1], certo = jsx && !c.inteiro ? await this.noProjeto(JSON.parse(jsx) as string, true, o.conteudo) : null; if (certo === 'outra-pasta') return certo;
    const arquivo = certo ?? await this.noProjeto(c.caminho, c.inteiro, o.conteudo); if (arquivo === 'outra-pasta') return arquivo; if (!arquivo) return null;
    const novo = await this.lido(arquivo); if (!novo) return null;
    if (o.conteudo === undefined || solto(o.conteudo) === solto(novo.texto)) { const el = elementoEm(novo, o.linha, o.coluna, tag); return el ? { lido: novo, el } : null; }
    // a página ainda roda a versão de antes: acha nela e procura o mesmo elemento na de agora
    const velho = ler(o.conteudo, `${arquivo}?antes.${arquivo.split('.').pop()}`), e = velho && elementoEm(velho, o.linha, o.coluna, tag), el = velho && e && mesmoElemento(velho, velho.elementos.indexOf(e), novo);
    return el ? { lido: novo, el } : null;
  }

  /** Onde está este elemento, e quem usa o componente dele (`i`: a posição na lista que a página mandou). */
  async achar(t: NaTela, url: string): Promise<{ achado: Achado; donos: Dono[] }> {
    const donos: Dono[] = []; for (const [i, d] of t.donos.entries()) { const x = d.chave ? await this.daChave(d.chave, '') : null; if (x && typeof x === 'object' && /^[A-Z]|\./.test(x.el.tag)) donos.push({ ...x, i }); }
    const uso = !!t.nasceu.nome, c = /^[SVP]\|/.test(t.nasceu.chave) ? await this.daChave(t.nasceu.chave, uso ? '' : t.tag) : null; if (typeof c === 'string') return { achado: { ok: null, motivo: 'outra-pasta', sobe: t.donos.some((d) => d.chave) }, donos: [] };
    if (c && (uso || combina(c.lido, c.el, t))) return { achado: { ok: c, como: 'mapa' }, donos };
    if (/^H\|/.test(t.nasceu.chave)) { const x = await this.naPagina(t, url); if (x) return { achado: { ok: x, como: 'caminho' }, donos }; }
    return { achado: await this.porAssinatura(t, url), donos };
  }

  /** Os arquivos .html que podem ser esta página. */
  private async paginas(url: string): Promise<Lido[]> {
    let p = ''; try { p = decodeURIComponent(new URL(url).pathname).replace(/^\/+|\/+$/g, ''); } catch { return []; }
    const nomes = p ? (/\.html?$/i.test(p) ? [p] : [`${p}.html`, `${p}/index.html`]) : ['index.html'], out: Lido[] = [];
    for (const f of nomes.flatMap((x) => ['', 'public/', 'src/', 'site/', 'www/', 'docs/'].map((d) => d + x))) { const l = await this.lido(f); if (l) out.push(l); }
    return out;
  }
  /** Página comum: o caminho do elemento na tela é o mesmo no arquivo. */
  private async naPagina(t: NaTela, url: string): Promise<NoCodigo | null> {
    for (const l of await this.paginas(url)) {
      const filhos = (i: number) => l.elementos.filter((e) => e.pai === i), achar = (tag: string) => l.elementos.findIndex((e) => e.tag.toLowerCase() === tag); let i = achar('body'); const tags = t.trilha.map((x) => x.tag), b = tags.indexOf('body'); if (b < 0) continue;
      // sem <body> escrito, o que está solto no arquivo é filho dele
      if (i < 0) i = achar('html'); let ok = true;
      for (let k = b + 1; k < tags.length && ok; k++) { const irmaos = filhos(i); if (tags[k] === 'tbody' && !irmaos.some((e) => /^tbody$/i.test(e.tag))) continue; const x = irmaos[t.lugar[t.lugar.length - (tags.length - k)]]; if (x && x.tag.toLowerCase() === tags[k]) i = l.elementos.indexOf(x); else ok = false; }
      if (ok && i >= 0 && tags.length > b + 1 && combina(l, l.elementos[i], t)) return { lido: l, el: l.elementos[i] };
    }
    return null;
  }

  /** O único lugar do projeto com a mesma tag, as mesmas classes e o mesmo texto. */
  async porAssinatura(t: NaTela, url: string): Promise<Achado> {
    const arquivos = new Set<string>(), classes = t.classes.filter((c) => !INVENTADA.test(c)), inteira = classes.join(' ');
    if (t.nasceu.arquivo) { const f = await this.noProjeto(t.nasceu.arquivo, /^(\/|[A-Za-z]:)/.test(t.nasceu.arquivo)); if (f === 'outra-pasta') return { ok: null, motivo: 'outra-pasta' }; if (f) arquivos.add(f); }
    if (!arquivos.size) {
      const termos = [...t.textos.filter((x) => x.length > 3).sort((a, b) => b.length - a.length).slice(0, 2).map((x) => x.slice(0, 60)), inteira, ...[...classes].sort((a, b) => b.length - a.length).slice(0, 2)].filter(Boolean); let cheio = false;
      for (const x of new Set(termos)) { const l = await this.io.buscar(x); if (l.length >= 118) { cheio = true; continue; } for (const y of l) arquivos.add(y.arquivo.replace(/\\/g, '/')); }
      if (/^H\|/.test(t.nasceu.chave)) for (const l of await this.paginas(url)) arquivos.add(l.arquivo);
      if (!arquivos.size) return { ok: null, motivo: cheio ? 'varios' : 'nada' };
    }
    let l: NoCodigo[] = [];
    for (const f of [...arquivos].filter((x) => podeEscrever(x) && /^(jsx|html)$/.test(linguaDe(x) ?? '')).slice(0, 60)) { const lido = await this.lido(f); if (lido) for (const el of lido.elementos) if (assina(lido, el, t, classes)) l.push({ lido, el }); }
    // empatou: o de fora desempata
    for (let k = 2; l.length > 1 && k < 5; k++) { const pai = t.trilha[t.trilha.length - k]; if (!pai) break; const v = l.filter((x) => { let e = x.el; for (let i = 1; i < k; i++) { const q = x.lido.elementos[e.pai]; if (!q) return false; e = q; } return e.tag.toLowerCase() === pai.tag && fixasDe(x.lido, e).every((c) => pai.classes.split(/\s+/).includes(c)); }); if (v.length) l = v; }
    return l.length === 1 ? { ok: l[0], como: 'unico' } : { ok: null, motivo: l.length ? 'varios' : 'nada', quantos: l.length };
  }

  /** Os arquivos de estilo do projeto, e os que têm estilo dentro. */
  private estilos() { return (this.folhas ??= (async () => { const l = new Set<string>(); for (const x of ['.css', '<style']) for (const y of await this.io.buscar(x)) { const f = y.arquivo.replace(/\\/g, '/'); if (podeEscrever(f) && (linguaDe(f) === 'css' || (x === '<style' && linguaDe(f) === 'html'))) l.add(f); } return [...l].slice(0, 80); })()); }
  /** O arquivo do projeto em que uma regra de estilo está escrita. Vazio: ela só existe na página (o Tailwind cria assim). */
  async regraNo(folha: string, caminho: string[], pagina: string): Promise<string> {
    if (DE_FORA.test(folha)) return ''; // estilo de uma biblioteca: não é do projeto
    const tem = (l: Lido | null) => !!l && (l.lingua === 'css' ? !!acharRegra(l, caminho) : estilosDentro(l).some((x) => acharRegra(x.lido, caminho))), f = folha.split('?')[0]; let certo = '';
    if (/^(\/(?!\/)|[A-Za-z]:)/.test(f)) { const x = await this.noProjeto(f, true); if (x && x !== 'outra-pasta') certo = x; }
    else if (/^https?:/.test(f)) { const u = decodeURIComponent(new URL(f).pathname).replace(/^\/+/, ''); for (const x of [u, `public/${u}`, `src/${u}`]) if (podeEscrever(x) && await this.lido(x)) { certo = x; break; } }
    else if (!f && pagina) certo = pagina;
    if (certo && podeEscrever(certo) && tem(await this.lido(certo))) return certo;
    // @import, estilo de componente e pacote montado: procura quem escreveu a regra
    const bons: string[] = []; for (const x of await this.estilos()) if (tem(await this.lido(x))) bons.push(x);
    return bons.length === 1 ? bons[0] : '';
  }
  /** Os que vieram do mesmo lugar do código, quando a página não conta de onde veio cada um. */
  mesmos(x: NoCodigo, l: Curto[]): number[][] { return l.filter((t) => assina(x.lido, x.el, t, t.classes.filter((c) => !INVENTADA.test(c)))).map((t) => t.lugar); }
  /** Os lugares do projeto em que este texto está escrito: numa lista de dados, num arquivo de textos. */
  async textos(de: string): Promise<{ lido: Lido; em: Escrito }[]> {
    const out: { lido: Lido; em: Escrito }[] = []; if (de.length < 2) return out;
    for (const f of new Set((await this.io.buscar(de.slice(0, 80))).map((x) => x.arquivo.replace(/\\/g, '/')))) { if (!podeEscrever(f) || !/^(jsx|html)$/.test(linguaDe(f) ?? '') || /(^|[./_-])(test|spec|stories)\b/i.test(f)) continue; const l = await this.lido(f); if (l) { for (const em of stringsIguais(l, de)) out.push({ lido: l, em }); for (const e of l.elementos) for (const em of e.textos) if (em.jeito !== 'js' && limpo(em.valor) === de) out.push({ lido: l, em }); } }
    return out;
  }
  /**
   * Quantas vezes o projeto escreve <Nome>, e se dá para afirmar que esse é o número do componente escrito em `arquivo`.
   * Não segue apelido nem repasse: a qualquer sinal de dúvida (veja `incerto`), sem o arquivo dele ou com a busca cortada,
   * `certo` vem false, e quem mostra a frase não diz número.
   */
  async usos(nome: string, arquivo = ''): Promise<Usos> {
    if (!/^[A-Z][\w$]*$/.test(nome)) return { quantos: 0, certo: false };
    const l = await this.io.buscar(nome); let quantos = 0, certo = !!arquivo && l.length < 118, dele = false;
    for (const f of new Set(l.map((x) => x.arquivo.replace(/\\/g, '/')))) {
      if (!podeEscrever(f) || !/^(jsx|html)$/.test(linguaDe(f) ?? '') || /(^|[./_-])(test|spec|stories)\b/i.test(f)) continue;
      const x = await this.lido(f); if (!x) continue; quantos += x.elementos.filter((e) => e.tag === nome).length;
      if (f === arquivo) dele = true; if (certo && incerto(x, nome, arquivo)) certo = false;
    }
    return { quantos, certo: certo && dele };
  }
}

const EXT = /\.[cm]?[jt]sx?$/;
/**
 * O caminho escrito num import, dentro do arquivo `de`, leva ao arquivo `alvo`? 'duvida': o fim do caminho bate, mas ele
 * começa por um apelido que só a configuração do projeto sabe aonde leva, ou por um pacote que tem um arquivo de mesmo nome.
 */
function aponta(escrito: string, de: string, alvo: string): 'sim' | 'nao' | 'duvida' {
  if (escrito.includes('?')) return 'nao'; // ?raw, ?url: vem o texto ou o endereço, não o componente
  const s = escrito.replace(EXT, '').replace(/\/+$/, ''), T = alvo.replace(EXT, ''), alvos = /(^|\/)index$/.test(T) ? [T, T.replace(/\/?index$/, '')] : [T];
  if (/^\.\.?(\/|$)/.test(escrito)) { const p = de.split('/').slice(0, -1); for (const x of s.split('/')) { if (x === '..') { if (!p.length) return 'nao'; p.pop(); } else if (x !== '.') p.push(x); } return alvos.includes(p.join('/')) ? 'sim' : 'nao'; }
  const seg = s.split('/'), sobra = (r: string) => { for (const t of alvos) if (r && (t === r || t.endsWith(`/${r}`))) return t.slice(0, Math.max(0, t.length - r.length - 1)); return null; };
  const x1 = sobra(s), x2 = sobra(seg.slice(1).join('/')), ap = /^[@~#$]+([\w-]*)$/.exec(seg[0]);
  // "components/Botao" a partir da raiz ou de src, e os apelidos de sempre para a pasta do código: "@/components/Botao", "~/…", "@components/Botao"
  if (x1 !== null && seg.length > 1 && !x1.includes('/')) return 'sim';
  if (ap && x2 !== null) { const fora = !ap[1] ? x2 : x2 === ap[1] ? '' : x2.endsWith(`/${ap[1]}`) ? x2.slice(0, -ap[1].length - 1) : null; if (fora !== null && !fora.includes('/')) return 'sim'; }
  return x1 !== null || x2 !== null ? 'duvida' : 'nao';
}
/**
 * Um sinal, neste arquivo, de que contar as tags <Nome> não diz quantas vezes o componente de `arquivo` é usado: ele sai do
 * arquivo dele por padrão ou com outro nome, alguém o importa com outro nome, de outro lugar ou de quem só repassa, existe
 * outro com o mesmo nome, ou ele anda como valor (memo(Botao), component={Botao}, uma lista de rotas).
 */
function incerto(l: Lido, nome: string, arquivo: string): boolean {
  const t = l.texto, dele = l.arquivo === arquivo, N = nome.replace(/\$/g, '\\$'), palavra = new RegExp(`(?<![\\w$])${N}(?![\\w$])`, 'g'), eu = (n: { from: number; to: number }) => t.slice(n.from, n.to) === nome;
  if (l.elementos.some((e) => e.tag.endsWith(`.${nome}`))) return true; if (l.lingua !== 'jsx') return palavra.test(t);
  for (const m of t.matchAll(/\b(?:import|require)\s*\(\s*(['"`])([^'"`\n]+)\1/g)) if (aponta(m[2], l.arquivo, arquivo) !== 'nao') return true;
  let ruim = false, ligado = false;
  l.arvore.iterate({ enter: (r) => {
    if (ruim) return false;
    if (r.name === 'ImportDeclaration' || r.name === 'ExportDeclaration') {
      // import … from e export … from: de onde vem, e com que nome. Só "{ Botao }" vindo do arquivo dele liga a tag ao componente
      const no = r.node, fonte = no.getChild('String'); if (!fonte) return;
      const a = aponta(t.slice(fonte.from + 1, fonte.to - 1), l.arquivo, arquivo), antes = t.slice(no.from, fonte.from), cita = antes.match(palavra)?.length ?? 0, tudo = !!no.getChild('Star');
      if (r.name === 'ImportDeclaration' && a === 'sim' && !tudo && cita === 1 && new RegExp(`[{,]\\s*${N}\\s*[,}]`).test(antes)) ligado = true; else if (cita || (tudo && a !== 'nao')) ruim = true;
      return false;
    }
    if (r.name === 'Property') { const f = r.node.firstChild; if (f?.name === 'PropertyDefinition' && !f.nextSibling && eu(f)) ruim = true; return; }
    if ((r.name !== 'VariableDefinition' && r.name !== 'VariableName') || !eu(r)) return;
    const no: SyntaxNode = r.node, p = no.parent, pp = p?.parent;
    // declarado ali: é o próprio (a não ser que saia por padrão) ou é outro com o mesmo nome
    if (r.name === 'VariableDefinition') { if (!dele || (/^(Function|Class)Declaration$/.test(p?.name ?? '') && pp?.name === 'ExportDeclaration' && pp.getChild('default'))) ruim = true; return; }
    // Botao.displayName, typeof Botao e export { Botao } no arquivo dele não o levam a lugar nenhum; o resto leva
    if ((p?.name === 'MemberExpression' && p.firstChild?.from === no.from) || p?.name === 'TypeofType' || (p?.name === 'ExportGroup' && dele && no.nextSibling?.name !== 'as' && no.prevSibling?.name !== 'as')) return;
    ruim = true;
  } });
  return ruim || (!dele && !ligado && l.elementos.some((e) => e.tag === nome));
}
/** O mesmo arquivo, mesmo que uma pessoa ou um agente já tenha mudado um pedaço dele depois de a página abrir. */
function parecido(a: string, b: string): boolean {
  const x = solto(a), y = solto(b); if (x === y) return true;
  const l = new Set(x.split('\n').map((s) => s.trim()).filter((s) => s.length > 4)), m = y.split('\n').map((s) => s.trim()).filter((s) => s.length > 4); return m.length > 0 && m.filter((s) => l.has(s)).length >= m.length * 0.6;
}
const fixasDe = (l: Lido, e: Elemento) => classesEm(l, atributo(e, 'className', 'class')).filter((x) => x.sempre).flatMap((x) => x.fichas.map((f) => f.t));
function assina(l: Lido, e: Elemento, t: Pick<NaTela, 'tag' | 'textos'>, classes: string[]): boolean {
  if (e.tag.toLowerCase() !== t.tag) return false; const at = atributo(e, 'className', 'class'), p = classesEm(l, at), fixas = p.filter((x) => x.sempre).flatMap((x) => x.fichas.map((f) => f.t)), todas = new Set(p.flatMap((x) => x.fichas.map((f) => f.t))), na = new Set(classes);
  const montada = at?.valor?.jeito === 'expr' && l.texto.slice(at.valor.de, at.valor.ate).trim().replace(/^(['"`])[^'"`$]*\1$/, '') !== '';
  if (!fixas.every((c) => na.has(c)) || (!montada && !e.espalha && classes.some((c) => !todas.has(c)))) return false;
  const T = e.textos.map((x) => limpo(x.valor)); if (!T.every((x) => t.textos.some((y) => y === x || y.includes(x)))) return false; if (!T.length && t.textos.length && !e.dinamico && !e.espalha) return false;
  return fixas.length + T.length > 0;
}
/** "src/components/Botao.tsx, linha 7". */
export const ondeEsta = (x: NoCodigo) => `${x.lido.arquivo}, linha ${linhaDe(x.lido.texto, x.el.de)}`;
export type { Nasceu };
/** Os textos de um componente usado: o que está dentro dele e nos atributos. */
export const textosDoUso = (x: NoCodigo) => [...x.el.textos.map((t) => limpo(t.valor)), ...x.el.attrs.flatMap((a) => (a.valor?.jeito === 'aspas' ? [limpo(semEntidades(x.lido.texto.slice(a.valor.de, a.valor.ate)))] : []))].filter(Boolean);
