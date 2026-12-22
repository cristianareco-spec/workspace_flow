/**
 * O que cabe num aviso (0.42). Aviso é uma faixa fina: numa frase, o que é; embaixo, o que falta saber para decidir.
 * O resto (o motivo por extenso, a lista inteira, de que pedido é) fica para quem abrir.
 */
import { emTokens } from './gasto.ts';
import { resumir, type Novelo, type Trabalho } from './novelos.ts';
import { comoTerminou, type Fecho, type PerguntaAberta } from './painelNovelos.ts';
import { juntar } from './tear.ts';

export type Faixa = {
  titulo: string; sub?: string;
  /** O que não apareceu na faixa e vale a pena ler. */
  resto?: string;
  /** A faixa mostra só um pedaço: quem abre vê inteiro. */
  cortou: boolean;
};

const TITULO = 48, TITULO_MAX = 150, SUB = 80;
const corta = (x: string, n: number) => (x.length <= n ? x : `${x.slice(0, n).replace(/\s+\S*$/, '').replace(/[,;:.\s]+$/, '')}…`);

/** A primeira frase, se o texto inteiro não couber. O ponto de uma abreviação ("Dr."), de um arquivo ou de um endereço não termina frase. */
export function primeiraFrase(texto: string, max = TITULO): [string, string?] {
  const t = texto.trim();
  if (t.length <= max) return [t];
  for (const m of t.matchAll(/[.!?…]["”)]*(?=\s+["“(]?[\p{Lu}\d])/gu)) {
    const fim = m.index + m[0].length;
    if (fim >= 18) return [t.slice(0, fim), t.slice(fim).trim()];
  }
  return [t];
}

const monta = (titulo: string, sub: string | undefined, resto: string | undefined): Faixa => {
  const linha = sub?.trim().replace(/([.!?:;,]?)\s*\n+\s*/g, (_, p: string) => `${p || ','} `), t = corta(titulo, TITULO_MAX), s = linha && corta(linha, SUB);
  return { titulo: t, sub: s || undefined, resto: resto || undefined, cortou: t !== titulo || s !== linha };
};

/** Um novelo (ou a turma) espera uma resposta. */
export function faixaDaPergunta({ t, raiz }: Pick<PerguntaAberta, 't' | 'raiz'>): Faixa {
  const q = t.pergunta!, [titulo, resto] = primeiraFrase(q.texto);
  if (q.ferramenta === 'aprovar_plano') {
    const m = t.mutirao, gasto = m && `Pode gastar até ${emTokens(m.orcamento)}.`;
    return m?.leuDeFora ? monta(titulo, 'Quem montou leu conteúdo de fora. Confira os pedidos.', gasto) : monta(titulo, gasto, resto);
  }
  // O nome do que vai sumir vale mais do que a explicação.
  if (q.ferramenta === 'excluir_elementos' && q.detalhe) return monta(titulo, q.detalhe, resto);
  return resto && resto.length <= SUB ? monta(titulo, resto, undefined) : monta(titulo, raiz.pedido, resto);
}

const conta = (k: number, um: string) => (k ? [`${um} ${k}`] : []);
/** "Criou 3, mudou 1 e apagou 2": o que ficou no quadro, somando quem ajudou. */
export function oQueFez(familia: Pick<Trabalho, 'reg'>[]): string {
  const r = familia.map((x) => resumir(x.reg)), [c, k, a] = (['criados', 'mudados', 'apagados'] as const).map((q) => r.reduce((s, x) => s + x[q], 0));
  return juntar([...conta(c, 'Criou'), ...conta(k, c ? 'mudou' : 'Mudou'), ...conta(a, c || k ? 'apagou' : 'Apagou')]);
}
const dito = (...v: unknown[]) => v.map((x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '')).find(Boolean) ?? '';
/**
 * O que uma mudança faz no quadro, uma linha por elemento e em palavras: é o que a pessoa lê antes de permitir.
 * Sem saber dizer, devolve `undefined` (quem chama mostra os dados como vieram).
 */
export function oQueMuda(ferramenta: string, args: Record<string, unknown>, nomeDe: (id: string) => string, max = 12): string | undefined {
  const lista = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]).filter((x) => x && typeof x === 'object') : []), nome = (v: unknown) => `“${corta(nomeDe(String(v ?? '')) || 'elemento', 60)}”`;
  const linhas = ferramenta === 'criar_elementos' ? lista(args.elementos).map((e) => [`Criar ${dito(e.tipo).replace(/_/g, ' ') || 'elemento'}`, corta(dito(e.titulo, e.texto, e.nome, e.rotulo), 120)].filter(Boolean).join(': '))
    : ferramenta === 'editar_elementos' ? lista(args.mudancas).map((e) => { const novo = dito(e.titulo, e.texto, e.nome); return `Mudar ${nome(e.id)}${dito(e.fase_pipe) ? `: vai para ${nome(e.fase_pipe)}` : novo ? `: passa a ser “${corta(novo, 120)}”` : ''}`; })
      : ferramenta === 'ligar_elementos' ? lista(args.ligacoes).map((e) => `Ligar ${nome(e.de)} a ${nome(e.para)}`)
        : ferramenta === 'organizar' ? ['Arrumar a posição dos elementos'] : [];
  if (!linhas.length) return undefined;
  return [...linhas.slice(0, max), ...(linhas.length > max ? [`E mais ${linhas.length - max}`] : [])].join('\n');
}

/** Acabou e espera o seu sim. O que não saiu como devia vem antes do que ele fez. */
export function faixaDaEntrega(t: Trabalho, familia: Pick<Trabalho, 'reg'>[], novelos: Pick<Novelo, 'id' | 'nome'>[]): Faixa & { tom: Fecho['tom'] } {
  const f = comoTerminou(t, novelos), fez = oQueFez(familia), quadro = fez && `${fez} no quadro.`;
  return { ...monta(f.titulo, f.nota ?? (quadro || t.pedido), (f.nota && quadro) || undefined), tom: f.tom };
}
