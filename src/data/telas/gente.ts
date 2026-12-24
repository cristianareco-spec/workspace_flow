/**
 * O Editor de telas na língua de quem usa (0.42): como se chama cada coisa da tela, o que faz sentido mexer nela, os
 * valores do jeito que a pessoa lê e o endereço que o servidor de desenvolvimento conta no terminal.
 */
import type { Caixa, NaTela } from './pagina.ts';
import type { Valores } from './css.ts';
import { alfa, degradeCss, ehAnel, hex, lerDegrade, lerSombra, num, px, sombraCss, type Camada } from './valores.ts';

export type Tipo = 'botao' | 'link' | 'titulo' | 'texto' | 'imagem' | 'icone' | 'campo' | 'cartao' | 'lista' | 'bloco';
export type Aba = 'medidas' | 'cores' | 'texto' | 'borda' | 'sombra' | 'alinhar';
/** O que aparece primeiro no painel, sem abrir nenhuma aba. */
export type Rapida = 'dentro' | 'vao' | 'cantos' | 'fundo' | 'letra' | 'tamanho' | 'peso' | 'medida' | 'sombra';
type Visto = Pick<NaTela, 'tag' | 'tipo' | 'classes' | 'agora' | 'textos' | 'filhos'>;

const NOMES: Record<string, [Tipo, string]> = {
  button: ['botao', 'Botão'], a: ['link', 'Link'], h1: ['titulo', 'Título'], h2: ['titulo', 'Título'], h3: ['titulo', 'Título'], h4: ['titulo', 'Título'], h5: ['titulo', 'Título'], h6: ['titulo', 'Título'],
  p: ['texto', 'Texto'], span: ['texto', 'Texto'], strong: ['texto', 'Texto'], b: ['texto', 'Texto'], em: ['texto', 'Texto'], i: ['texto', 'Texto'], small: ['texto', 'Texto'], label: ['texto', 'Rótulo'], legend: ['texto', 'Rótulo'], dt: ['texto', 'Rótulo'], dd: ['texto', 'Texto'], figcaption: ['texto', 'Legenda'], blockquote: ['texto', 'Citação'], code: ['texto', 'Código'], pre: ['texto', 'Código'], time: ['texto', 'Texto'],
  img: ['imagem', 'Imagem'], picture: ['imagem', 'Imagem'], video: ['imagem', 'Vídeo'], canvas: ['imagem', 'Desenho'], iframe: ['imagem', 'Página dentro da página'], svg: ['icone', 'Ícone'],
  input: ['campo', 'Campo'], textarea: ['campo', 'Campo'], select: ['campo', 'Campo'], ul: ['lista', 'Lista'], ol: ['lista', 'Lista'], dl: ['lista', 'Lista'], table: ['bloco', 'Tabela'], tr: ['bloco', 'Linha da tabela'], td: ['texto', 'Célula'], th: ['texto', 'Célula'],
  nav: ['bloco', 'Menu'], header: ['bloco', 'Topo'], footer: ['bloco', 'Rodapé'], main: ['bloco', 'Conteúdo'], aside: ['bloco', 'Lateral'], form: ['bloco', 'Formulário'], section: ['bloco', 'Seção'], dialog: ['bloco', 'Janela'], body: ['bloco', 'Página'], html: ['bloco', 'Página'], hr: ['bloco', 'Linha'],
};
const pintado = (c: Valores) => alfa(hex(c['background-color'] ?? '') || '#00000000') > 0.02 || !/^(none)?$/.test(c['background-image'] ?? '');
const comBorda = (c: Valores) => ['top', 'right', 'bottom', 'left'].some((l) => px(c[`border-${l}-width`]) > 0) && c['border-style'] !== 'none';
const comSombra = (c: Valores) => lerSombra(c['box-shadow']).some((s) => !ehAnel(s));
/** Tem fundo, borda ou sombra, e os cantos ou o espaço de um cartão. */
const ehCaixa = (c: Valores) => (pintado(c) || comBorda(c) || comSombra(c)) && (px(c['border-top-left-radius']) > 0 || px(c['padding-left']) > 0);

/** Como a pessoa chama este elemento. */
export function quemE(el: Visto): { tipo: Tipo; nome: string } {
  const c = el.agora, t = el.tag, cl = el.classes.join(' ');
  if (t === 'input' && /^(button|submit|reset)$/.test(el.tipo)) return { tipo: 'botao', nome: 'Botão' };
  if (t === 'input' && /^(checkbox|radio)$/.test(el.tipo)) return { tipo: 'campo', nome: 'Marcador' };
  // um link com cara de botão é um botão para quem olha
  if (t !== 'button' && (t === 'a' || /(^|[\s_-])(btn|button|botao|botão)([\s_-]|$)/i.test(cl)) && ehCaixa(c) && el.textos.length) return { tipo: 'botao', nome: 'Botão' };
  if (/^(li|article|div|figure|section)$/.test(t) && ehCaixa(c) && el.filhos > 0) return { tipo: 'cartao', nome: 'Cartão' };
  if (t === 'li' || t === 'article') return { tipo: el.filhos || !el.textos.length ? 'bloco' : 'texto', nome: 'Item' };
  const n = NOMES[t]; if (n) return { tipo: n[0], nome: n[1] };
  return el.textos.length && !el.filhos ? { tipo: 'texto', nome: 'Texto' } : { tipo: 'bloco', nome: 'Bloco' };
}
/** O nome de uma tag solta, para a trilha que mostra o que está em volta. */
export const nomeDaTag = (t: string) => NOMES[t]?.[1] ?? (t === 'li' || t === 'article' ? 'Item' : 'Bloco');
/** Largura e altura não valem para um pedaço de texto no meio de uma linha. */
export const temMedida = (el: Visto) => el.agora.display !== 'inline' || /^(img|svg|video|canvas|iframe|input|textarea|select|button)$/.test(el.tag);
export const organiza = (c: Valores) => (/flex/.test(c.display ?? '') ? 'flex' : /grid/.test(c.display ?? '') ? 'grid' : '');

/** As abas que servem para este elemento, na ordem. */
export function abasDe(el: Visto): Aba[] {
  const { tipo } = quemE(el), l: Aba[] = ['medidas', 'cores'];
  if (el.textos.length || /^(botao|link|titulo|texto|campo)$/.test(tipo)) l.push('texto'); if (tipo !== 'icone') l.push('borda', 'sombra');
  if (organiza(el.agora) && el.filhos > 0) l.push('alinhar'); return l;
}
/** O que mais se mexe em cada tipo: três ou quatro linhas, para ninguém começar perdido. */
export function rapidasDe(el: Visto): Rapida[] {
  const { tipo } = quemE(el), vao: Rapida[] = organiza(el.agora) && el.filhos > 1 ? ['vao'] : [];
  if (tipo === 'botao' || tipo === 'campo') return ['dentro', 'cantos', 'fundo', 'letra']; if (tipo === 'titulo' || tipo === 'texto' || tipo === 'link') return ['tamanho', 'peso', 'letra'];
  if (tipo === 'imagem') return ['medida', 'cantos', 'sombra']; if (tipo === 'icone') return ['medida', 'letra']; if (tipo === 'cartao') return ['dentro', ...vao, 'cantos', 'fundo', 'sombra']; return ['dentro', ...vao, 'fundo'];
}

/* ---------- o painel perto do elemento ---------- */
/**
 * Embaixo ou ao lado, sem tampar o que a pessoa mexe. O painel cresce quando ela abre um assunto, então embaixo só vale com
 * espaço para isso (`alto`); ao lado ele cresce sem chegar no elemento. Sem espaço nenhum, no canto que tampa menos.
 */
export function lugarDoPainel(a: Caixa, area: { w: number; h: number }, t: { w: number; h: number }, alto = 560, folga = 14, beira = 10): { x: number; y: number } {
  const maxX = Math.max(beira, area.w - t.w - beira), maxY = Math.max(beira, area.h - t.h - beira), em = (v: number, max: number) => Math.max(beira, Math.min(max, v)), cabe = (p: { x: number; y: number }) => p.x >= beira && p.y >= beira && p.x <= maxX && p.y <= maxY;
  const x = em(a.x + Math.min(12, a.w / 4), maxX), y = em(a.y, maxY), baixo = { x, y: a.y + a.h + folga }, lados = [{ x: a.x - t.w - folga, y }, { x: a.x + a.w + folga, y }]; if (area.w - a.x - a.w > a.x) lados.reverse();
  if (baixo.y + Math.max(t.h, alto) <= area.h - beira) return baixo;
  const perto = [...lados, baixo, { x, y: a.y - t.h - folga }].find(cabe); if (perto) return perto;
  const tampa = (p: { x: number; y: number }) => Math.max(0, Math.min(a.x + a.w, p.x + t.w) - Math.max(a.x, p.x)) * Math.max(0, Math.min(a.y + a.h, p.y + t.h) - Math.max(a.y, p.y));
  return [{ x: maxX, y: maxY }, { x: beira, y: maxY }, { x: maxX, y: beira }, { x: beira, y: beira }].reduce((m, p) => (tampa(p) < tampa(m) - 1 ? p : m));
}

/* ---------- números como a pessoa escreve ---------- */
/** "12,5" e "12.5px" valem o mesmo. Vazio quando não é um número. */
export function lerNumero(t: string): number | null { const x = t.trim().replace(/\s*(px|%|em)$/i, '').replace(',', '.'); return /^-?(\d+\.?\d*|\.\d+)$/.test(x) ? Number(x) : null; }
export const dizNumero = (n: number) => num(Math.round(n * 100) / 100).replace('.', ',');
export const LADOS = ['top', 'right', 'bottom', 'left'] as const;
export const CANTOS = ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'] as const;
/** Um número só quando são iguais; senão, do menor ao maior. */
export function dizTodos(l: number[]): string { const a = Math.min(...l), b = Math.max(...l); return b - a < 0.5 ? dizNumero(l[0]) : `${dizNumero(a)} a ${dizNumero(b)}`; }
/** Soma o mesmo tanto a cada um, sem passar dos limites. Com `redondo`, o primeiro passo cai na conta certa: 14 vira 16. */
export const somarTodos = (l: number[], d: number, min: number, max: number, redondo = 0) => l.map((n) => { const x = redondo && Math.abs(n / redondo - Math.round(n / redondo)) > 0.01 ? (d > 0 ? Math.ceil(n / redondo) : Math.floor(n / redondo)) * redondo : n + d; return Math.max(min, Math.min(max, Math.round(x * 100) / 100)); });
export const NOME_PESO: [string, string][] = [['300', 'Fino'], ['400', 'Normal'], ['500', 'Médio'], ['600', 'Forte'], ['700', 'Negrito'], ['800', 'Bem forte'], ['900', 'O mais forte']];

/* ---------- sombra ---------- */
/** Troca a sombra e deixa como estão os anéis, que não são sombra para quem olha. */
export const comAneis = (nova: Camada[], css: string | undefined) => sombraCss([...lerSombra(css).filter(ehAnel), ...nova]);
export const soSombra = (css: string | undefined) => lerSombra(css).filter((c) => !ehAnel(c));
/** Os níveis prontos: os do tema do projeto, ou os do trama quando ele não tem. */
export function niveisDeSombra(tema: [string, string][] | undefined): { nome: string; valor: string }[] {
  const de = (n: string, reserva: string) => { const x = tema?.find(([k]) => k === n)?.[1]; return x && x !== 'none' ? x : sombraCss(lerSombra(reserva)); };
  return [{ nome: 'Sem', valor: 'none' }, { nome: 'Leve', valor: de('sm', '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)') }, { nome: 'Média', valor: de('md', '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)') }, { nome: 'Alta', valor: de('lg', '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)') }, { nome: 'Máxima', valor: de('xl', '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)') }];
}

/* ---------- degradê ---------- */
/** A mesma cor, mais escura: um degradê que já nasce bonito e combina com o que estava ali. */
export const escurecer = (c: string, quanto = 0.32) => { const h = (hex(c) || '#d93a17').slice(0, 7); return `#${[1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - quanto)).toString(16).padStart(2, '0')).join('')}`; };
/** O degradê que o fundo de agora vira. `reserva`: a cor quando não há fundo nenhum. */
export function virarDegrade(css: Valores, reserva: string): string { const h = hex(css['background-color'] ?? ''), c = h && alfa(h) > 0.05 ? h.slice(0, 7) : hex(reserva).slice(0, 7) || '#d93a17'; return degradeCss({ para: 'br', cores: [{ cor: c, pos: '' }, { cor: escurecer(c), pos: '' }] }); }
export const DIRECOES: [string, string, number][] = [['t', 'Para cima', -90], ['tr', 'Para cima e direita', -45], ['r', 'Para a direita', 0], ['br', 'Para baixo e direita', 45], ['b', 'Para baixo', 90], ['bl', 'Para baixo e esquerda', 135], ['l', 'Para a esquerda', 180], ['tl', 'Para cima e esquerda', -135]];
/** O que está no fundo: uma cor, um degradê que dá para mexer, ou algo que só a IA mexe. */
export const fundoDe = (css: Valores): 'liso' | 'degrade' | 'outro' => { const i = css['background-image'] ?? 'none'; return !i || i === 'none' ? 'liso' : lerDegrade(i) ? 'degrade' : 'outro'; };

/* ---------- o servidor do projeto ---------- */
// eslint-disable-next-line no-control-regex
const COR_DE_TERMINAL = /\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007]*(?:\u0007|$)/g;
/**
 * O endereço que o servidor contou no terminal. A porta pode ser outra quando a de sempre está ocupada, e alguns
 * projetos sobem a tela e a API juntas: ganha a porta esperada, depois a linha que fala da tela, depois a última.
 */
export function enderecoDe(saida: string, porta = 0): string {
  let melhor = '', nota = -9;
  for (const l of saida.replace(COR_DE_TERMINAL, '').split(/[\r\n]+/)) for (const m of l.matchAll(/(https?):\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\])(?::(\d{2,5}))?(\/[^\s'"<>)\]│|]*)?/gi)) {
    const p = Number(m[3] ?? (m[1] === 'https' ? 443 : 80)), n = (porta && p === porta ? 4 : 0) + (/\b(local|app|web|client|front\w*|site)\b/i.test(l) ? 2 : 0) - (/\b(api|back\w*|inspector|debug\w*|storybook|studio|docs)\b/i.test(l) ? 3 : 0);
    if (n >= nota) { nota = n; melhor = `${m[1].toLowerCase()}://${/^(0\.0\.0\.0|\[)/.test(m[2]) ? 'localhost' : m[2].toLowerCase()}:${p}${m[4] ?? '/'}`; }
  }
  return melhor;
}
/**
 * Só o que o terminal escreveu desde a última vez em que o comando foi digitado. O mesmo terminal roda o projeto mais de
 * uma vez (parou com Ctrl+C, rodou de novo), e o endereço de uma rodada antiga não vale: a porta pode ter mudado.
 * Sem achar o comando na saída, devolve tudo.
 */
export function ultimaRodada(saida: string, comando = ''): string {
  const limpa = saida.replace(COR_DE_TERMINAL, ''), i = comando.trim() ? limpa.lastIndexOf(comando.trim()) : -1;
  return i >= 0 ? limpa.slice(i) : saida;
}
/**
 * O que a pessoa digitou (ou o endereço em que a página está) vira um endereço deste computador. Vazio quando não é.
 * Vale localhost, os nomes que terminam em .localhost (projeto com um endereço por cliente) e o próprio computador
 * pelos números 127.0.0.1 e ::1. O navegador nunca leva esses nomes para a internet.
 */
export function enderecoLocal(t: string): string {
  const x = t.trim(), y = /^\d{2,5}$/.test(x) ? `http://localhost:${x}/` : /^https?:\/\//i.test(x) ? x : `http://${x}`;
  try { const u = new URL(y); return /^https?:$/.test(u.protocol) && !u.username && !u.password && /^(([a-z0-9-]+\.)*localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) ? u.href : ''; } catch { return ''; }
}

/** O terminal não conseguiu nem começar o comando. Quem avisa é o cartão do terminal, e quem espera o projeto subir escuta. */
export const TERMINAL_FALHOU = 'trama:terminal-nao-comecou';
