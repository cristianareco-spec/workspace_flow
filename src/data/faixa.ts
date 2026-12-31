/**
 * O que cabe num aviso (0.42). Aviso é uma faixa fina: numa frase, o que é; embaixo, o que falta saber para decidir.
 * O resto (a mudança inteira, o motivo por extenso) fica para quem abrir. Nada fica de fora sem a faixa avisar.
 */
import { emTokens } from './gasto.ts';
import { resumir, RISCO, type Novelo, type Trabalho } from './novelos.ts';
import { comoTerminou, type Fecho, type PerguntaAberta } from './painelNovelos.ts';
import { encurta, numaLinha } from './pedido.ts';
import { juntar } from './tearMutirao.ts';

/** `lista`: uma mudança por linha. `codigo`: o mesmo, com letra de código. */
export type Mais = { jeito: 'texto' | 'lista' | 'codigo'; texto: string };
export type Faixa = {
  titulo: string; sub?: string;
  /** O que aparece para quem abre, em ordem. O que já está inteiro na faixa não se repete. */
  mais: Mais[];
};

const TITULO = 48, TITULO_MAX = 150, SUB = 80;
const texto = (t?: string): Mais[] => (t ? [{ jeito: 'texto', texto: t }] : []);

/**
 * A primeira frase, se o texto inteiro não couber. O ponto de um arquivo ou de um endereço não termina frase, nem o de uma
 * abreviação ("Dra. Paula"): na dúvida a frase continua, porque partir no lugar errado esconderia a pergunta.
 */
export function primeiraFrase(t0: string, max = TITULO): [string, string?] {
  const t = t0.trim();
  if (t.length <= max) return [t];
  for (const m of t.matchAll(/[.!?…]["”)]*(?=\s+["“(]?[\p{Lu}\d])/gu)) {
    const fim = m.index + m[0].length;
    if (fim >= 18 && !/(^|[\s"“(])\p{Lu}\p{L}{0,4}\.$/u.test(t.slice(0, fim))) return [t.slice(0, fim), t.slice(fim).trim()];
  }
  return [t];
}

/** O texto de baixo numa linha só. O que não couber vai inteiro para quem abrir. */
function emLinha(t?: string): [string | undefined, Mais[]] {
  const l = t?.trim().replace(/([.!?:;,]?)\s*\n+\s*/g, (_, p: string) => `${p || ','} `);
  return l ? [encurta(l, SUB), l.length > SUB ? texto(t) : []] : [undefined, []];
}

/** Um novelo (ou a turma) espera uma resposta. */
export function faixaDaPergunta({ t, raiz }: Pick<PerguntaAberta, 't' | 'raiz'>): Faixa {
  const q = t.pergunta!, [frase, resto] = primeiraFrase(q.texto), titulo = encurta(frase, TITULO_MAX), inteira = texto(titulo === frase ? undefined : frase);
  if (q.ferramenta === 'aprovar_plano') {
    const m = t.mutirao, gasto = m && `Pode gastar até ${emTokens(m.orcamento)}.`;
    return m?.leuDeFora ? { titulo, sub: 'Quem montou leu conteúdo de fora. Confira os pedidos.', mais: [...inteira, ...texto(gasto)] } : { titulo, sub: gasto, mais: [...inteira, ...texto(resto)] };
  }
  const risco = Object.hasOwn(RISCO, q.ferramenta) ? RISCO[q.ferramenta] : undefined;
  // O que ele quer gravar, apagar ou passar adiante vale mais do que a explicação.
  if (q.detalhe && (risco === 'externo' || risco === 'escrita' || risco === 'apagar' || risco === 'codigo' || risco === 'equipe')) {
    const [sub, coube] = numaLinha(q.ferramenta, q.detalhe, SUB);
    return { titulo, sub, mais: [...inteira, ...(coube ? [] : [{ jeito: risco === 'codigo' ? 'codigo' : 'lista', texto: q.detalhe } as Mais]), ...texto(resto)] };
  }
  // O pedido inteiro aparece sempre para quem abre; aqui ele só lembra do que se trata.
  const cabe = !!resto && resto.length <= SUB, [sub] = emLinha(cabe ? resto : raiz.pedido);
  return { titulo, sub, mais: [...inteira, ...(q.detalhe ? [{ jeito: 'lista', texto: q.detalhe } as Mais] : []), ...texto(cabe ? undefined : resto)] };
}

const conta = (k: number, um: string) => (k ? [`${um} ${k}`] : []);
/** "Criou 3, mudou 1 e apagou 2": o que ficou no quadro, somando quem ajudou. */
export function oQueFez(familia: Pick<Trabalho, 'reg'>[]): string {
  const r = familia.map((x) => resumir(x.reg)), [c, k, a] = (['criados', 'mudados', 'apagados'] as const).map((q) => r.reduce((s, x) => s + x[q], 0));
  return juntar([...conta(c, 'Criou'), ...conta(k, c ? 'mudou' : 'Mudou'), ...conta(a, c || k ? 'apagou' : 'Apagou')]);
}

/** Acabou e espera o seu sim. O que não saiu como devia vem antes do que ele fez. */
export function faixaDaEntrega(t: Trabalho, familia: Pick<Trabalho, 'reg'>[], novelos: Pick<Novelo, 'id' | 'nome'>[]): Faixa & { tom: Fecho['tom'] } {
  const f = comoTerminou(t, novelos), fez = oQueFez(familia), quadro = fez && `${fez} no quadro.`, titulo = encurta(f.titulo, TITULO_MAX), [sub, sobra] = emLinha(f.nota ?? (quadro || t.pedido));
  return { titulo, sub, mais: [...texto(titulo === f.titulo ? undefined : f.titulo), ...(f.nota || quadro ? sobra : []), ...texto((f.nota && quadro) || undefined)], tom: f.tom };
}
