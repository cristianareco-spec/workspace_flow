/**
 * Do código que o navegador roda de volta para o arquivo do projeto (0.42). O React em desenvolvimento conta em que linha
 * do módulo servido cada elemento nasceu; o "source map" que vem junto diz qual é a linha no arquivo de verdade.
 * Só regras, sem tela: testado em tests/telas-dados-0.42.mjs.
 */
export type Mapa = { sources?: (string | null)[]; sourcesContent?: (string | null)[] | null; sourceRoot?: string; mappings?: string; sections?: { offset: { line: number; column: number }; map: Mapa }[] };
/** Linha de 1 em diante, coluna de 0 em diante. `conteudo`: o arquivo como o servidor leu, para conferir com o disco. */
export type Origem = { fonte: string; linha: number; coluna: number; conteudo?: string };
/** Um ponto da pilha do React: o módulo servido, a linha e a coluna (as duas de 1 em diante). */
export type Quadro = { nome: string; url: string; linha: number; coluna: number };

const B64 = new Map([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].map((c, i) => [c, i]));
/** Um pedaço do mapa: números em base 64, cada um com o sinal no último bit. */
function vlq(t: string): number[] {
  const out: number[] = []; let v = 0, s = 0;
  for (const c of t) {
    const d = B64.get(c); if (d === undefined) return [];
    v += (d & 31) * 2 ** s; s += 5;
    if (!(d & 32)) { const n = Math.floor(v / 2); out.push(v % 2 ? -n : n); v = 0; s = 0; }
  }
  return out;
}
/** Onde nasceu o que está nesta linha (de 1) e coluna (de 0) do módulo servido. */
export function origemDe(m: Mapa, linha: number, coluna: number): Origem | null {
  if (m.sections) {
    const s = m.sections.filter((x) => x.offset.line < linha - 1 || (x.offset.line === linha - 1 && x.offset.column <= coluna)).pop();
    return s ? origemDe(s.map, linha - s.offset.line, s.offset.line === linha - 1 ? coluna - s.offset.column : coluna) : null;
  }
  const linhas = String(m.mappings ?? '').split(';'); if (linha < 1 || linha > linhas.length) return null;
  let f = 0, l = 0, c = 0, achou: [number, number, number] | null = null;
  for (let i = 0; i < linha; i++) {
    let g = 0;
    for (const t of linhas[i].split(',')) {
      if (!t) continue;
      const [dg = 0, df, dl = 0, dc = 0] = vlq(t); g += dg;
      if (df === undefined) { if (i === linha - 1 && g <= coluna) achou = null; continue; }
      f += df; l += dl; c += dc;
      if (i === linha - 1 && (g <= coluna || !achou)) { if (g > coluna && achou) break; achou = [f, l, c]; }
    }
  }
  if (!achou) return null;
  const fonte = m.sources?.[achou[0]]; if (fonte == null) return null;
  return { fonte: m.sourceRoot && !/^([a-z-]+:|\/)/i.test(fonte) ? m.sourceRoot.replace(/\/?$/, '/') + fonte : fonte, linha: achou[1] + 1, coluna: achou[2], conteudo: m.sourcesContent?.[achou[0]] ?? undefined };
}
/** O mapa que vem no fim do módulo: dentro dele (`json`) ou num arquivo ao lado (`url`). */
export function mapaDo(modulo: string): { json?: Mapa; url?: string } | null {
  const i = Math.max(modulo.lastIndexOf('//# sourceMappingURL='), modulo.lastIndexOf('//@ sourceMappingURL=')); if (i < 0) return null;
  const alvo = modulo.slice(i + 21).split(/[\s'"]/, 1)[0], d = /^data:application\/json[^,]*?(;base64)?,/.exec(alvo);
  if (!d) return alvo ? { url: alvo } : null;
  try { const t = alvo.slice(d[0].length); return { json: JSON.parse(d[1] ? new TextDecoder().decode(Uint8Array.from(atob(t), (c) => c.charCodeAt(0))) : decodeURIComponent(t)) as Mapa }; } catch { return null; }
}

/** Código que não é do projeto: o próprio React, as bibliotecas e o que o servidor de desenvolvimento injeta. */
export const DE_FORA = /node_modules|\/@(?:react-refresh|vite\/|id\/)|\/\.vite\/|react[-_]stack[-_]|webpack-internal:\/\/\/[^?]*\/next\/dist\/|\/next\/dist\/|^(?:node|chrome-extension|devtools):|<anonymous>/;
/** As linhas da pilha que podem ser do projeto, na ordem. */
export function quadrosDa(pilha: string): Quadro[] {
  const out: Quadro[] = [];
  for (const l of String(pilha).split('\n')) {
    const m = /^\s*at (?:(.*?) \()?(.+?):(\d+):(\d+)\)?\s*$/.exec(l); if (!m || DE_FORA.test(l)) continue;
    out.push({ nome: (m[1] ?? '').replace(/^(?:async|new) /, ''), url: m[2], linha: Number(m[3]), coluna: Number(m[4]) });
  }
  return out;
}

const limpa = (p: string) => { const out: string[] = []; for (const x of p.split('/')) { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); } return out.join('/'); };
/**
 * O caminho que uma fonte do mapa quer dizer. `inteiro`: caminho completo no computador; sem ele, é o fim do caminho
 * dentro do projeto ("src/App.tsx"). `url` é o módulo de onde o mapa veio, para os caminhos relativos.
 */
export function caminhoDaFonte(fonte: string, url = ''): { caminho: string; inteiro: boolean } | null {
  let f = fonte.replace(/^rsc:\/\/React\/[^/]*\//, '').split('?')[0]; try { f = decodeURIComponent(f); } catch { /* já estava aberto */ }
  if (DE_FORA.test(f)) return null;
  if (/^file:\/\//.test(f)) return { caminho: f.replace(/^file:\/\/(?:localhost)?/, '').replace(/^\/(?=[A-Za-z]:)/, ''), inteiro: true };
  const nome = /^turbopack:\/\/\/?(?:\[project\]\/)?(.*)$/.exec(f) ?? /^webpack(?:-internal)?:\/\/(?:[^/]*)\/(?:\([^)]*\)\/)?(.*)$/.exec(f);
  if (nome) return /^\(|^external |^\[/.test(nome[1]) ? null : { caminho: limpa(nome[1]), inteiro: false };
  if (/^[A-Za-z]:[\\/]/.test(f)) return { caminho: f.replace(/\\/g, '/'), inteiro: true };
  if (/^[a-z-]+:/i.test(f)) { try { return { caminho: limpa(new URL(f).pathname), inteiro: false }; } catch { return null; } }
  let base = ''; try { base = decodeURIComponent(new URL(url).pathname); } catch { /* módulo sem endereço */ }
  // o Vite serve o que está fora da raiz por /@fs/ + caminho completo
  const fs = /^\/@fs(\/.*)$/.exec(base); if (fs) base = fs[1].replace(/^\/(?=[A-Za-z]:)/, '');
  if (f.startsWith('/')) return { caminho: f, inteiro: !base || !!fs || f.length > base.length };
  return fs ? { caminho: (/^\//.test(base) ? '/' : '') + limpa(`${base.slice(0, base.lastIndexOf('/') + 1)}${f}`), inteiro: true } : { caminho: limpa(`${base.slice(0, base.lastIndexOf('/') + 1)}${f}`), inteiro: false };
}
/** O caminho dentro da pasta do projeto, com barras normais. Vazio quando está fora dela. */
export function dentroDa(root: string, inteiro: string): string {
  // o ".." é resolvido antes de comparar: "/p/loja/../outra" não fica dentro de "/p/loja"
  const reto = (x: string) => { const y = x.replace(/\\/g, '/'); return (/^\/+/.exec(y)?.[0] ?? '') + limpa(y); };
  const b = reto(root), p = reto(inteiro), igual = /^[A-Za-z]:/.test(b) ? p.toLowerCase().startsWith(`${b.toLowerCase()}/`) : p.startsWith(`${b}/`);
  return igual ? p.slice(b.length + 1) : '';
}
/**
 * O trama só escreve em código que alguém escreveu: nada de biblioteca, de pasta gerada nem de arquivo compactado.
 * A conta é feita com barra normal e letra minúscula, porque no Windows e no Mac "Node_Modules" é a node_modules.
 * Nome terminado em ponto ou espaço e nome com ":" também não passam: no Windows eles caem na mesma pasta por outro nome.
 */
export const PROIBIDO = /(^|\/)(node_modules|\.git|\.next|\.nuxt|\.svelte-kit|\.output|\.vercel|\.turbo|\.cache|dist|build|out|coverage|vendor|storybook-static)\/|\.min\.\w+$|\.(?:map|lock)$/;
export function podeEscrever(arquivo: string): boolean {
  if (!arquivo || typeof arquivo !== 'string') return false;
  const a = arquivo.replace(/\\/g, '/').toLowerCase();
  return !/^(\/|[a-z]:)|(^|\/)\.\.(\/|$)|[:\0]|[^/][. ](\/|$)/.test(a) && !PROIBIDO.test(a);
}
