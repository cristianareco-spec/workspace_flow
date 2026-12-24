/**
 * Esticar sem travar (0.42.1): o que acompanha uma medida para ela valer, e o que a IA lê do elemento escolhido.
 *
 * Num item que preenche o espaço que sobra de uma linha (flex: 1), a largura escrita não muda nada: quem decide o
 * tamanho é a divisão da linha. Para a mão, o painel e a IA esticarem do mesmo jeito, a medida leva junto o que faz
 * ela valer: o item para de crescer sozinho e volta a ter base automática. Ele continua podendo encolher em tela
 * pequena. É o mesmo que "preencher" virar "tamanho fixo" num programa de desenho.
 */
import type { Valores } from './css.ts';

/** O que a regra precisa saber do elemento: como o pai arruma os filhos (`flex row`) e o estilo dele sem a prévia. */
export type Esticavel = { pai: string; css: Valores };
const EM_PONTOS = /^\d+(\.\d+)?px$/;
/** A medida que o flex do pai reparte: largura numa linha, altura numa coluna. Vazio fora de um flex. */
export const eixoDoPai = (el: Esticavel): '' | 'width' | 'height' => (!/^(inline-)?flex /.test(el.pai) || /^(absolute|fixed)$/.test(el.css.position ?? '') ? '' : /column/.test(el.pai) ? 'height' : 'width');

/** A medida pedida, com a companhia de que ela precisa para valer neste elemento. */
export function comTamanhoProprio(valores: Valores, el: Esticavel): Valores {
  const eixo = eixoDoPai(el); if (!eixo || !EM_PONTOS.test(valores[eixo] ?? '')) return valores;
  const cresce = el.css['flex-grow'], base = el.css['flex-basis'], o = { ...valores };
  if (cresce !== undefined && parseFloat(cresce) > 0 && o['flex-grow'] === undefined) o['flex-grow'] = '0';
  if (base !== undefined && base !== '' && base !== 'auto' && o['flex-basis'] === undefined) o['flex-basis'] = 'auto';
  return o;
}
/** A medida não ficou (o espaço em volta não deixou): a companhia dela também não fica. Sozinha, ela encolheria o elemento. */
export function semMedidaPresa(valores: Valores, el: Esticavel): Valores {
  const eixo = eixoDoPai(el); if (!eixo || valores[eixo] !== undefined) return valores;
  const o = { ...valores }; if (o['flex-grow'] === '0') delete o['flex-grow']; if (o['flex-basis'] === 'auto') delete o['flex-basis']; return o;
}

/* ---------- o que a IA lê ---------- */
/** Os lados que respondem ao puxão e as medidas em que o elemento ganha tamanho próprio, como a página conta. */
export type Alcas = { lados: string[]; proprio: string[] };
const LADO: Record<string, string> = { e: 'direita', w: 'esquerda', n: 'cima', s: 'baixo' };
const n = (v: string | undefined) => { const x = parseFloat(v ?? ''); return Number.isFinite(x) ? Math.round(x) : 0; };
/** Quatro lados em poucas palavras, como no CSS: "8", "8 12" ou os quatro. */
const lados4 = (css: Valores, p: string) => { const [t, r, b, l] = ['top', 'right', 'bottom', 'left'].map((x) => n(css[`${p}-${x}`])); return t === b && r === l ? (t === r ? String(t) : `${t} ${r}`) : `${t} ${r} ${b} ${l}`; };
type Lido = { tag: string; componente?: string; textos?: string[]; caixa: { w: number; h: number }; pai: string; filhos?: number; css: Valores };
/** O elemento escolhido em palavras simples e números, sem a IA precisar medir nada na tela. */
export function resumoParaIA(el: Lido, alcas: Alcas | null): Record<string, unknown> {
  const css = el.css, eixo = eixoDoPai(el), texto = (el.textos ?? []).join(' ').slice(0, 120), o: Record<string, unknown> = { tag: el.tag };
  if (el.componente) o.componente = el.componente; if (texto) o.texto = texto;
  o.largura = Math.round(el.caixa.w); o.altura = Math.round(el.caixa.h);
  const dentro = lados4(css, 'padding'), fora = lados4(css, 'margin'); if (dentro !== '0') o.espaco_por_dentro = dentro; if (fora !== '0') o.espaco_por_fora = fora;
  if (/flex|grid/.test(css.display ?? '') && (el.filhos ?? 0) > 1 && n(css['column-gap']) + n(css['row-gap']) > 0) o.vao_entre_filhos = n(css['column-gap']) === n(css['row-gap']) || !n(css['row-gap']) ? n(css['column-gap']) : n(css['column-gap']) ? `${n(css['row-gap'])} ${n(css['column-gap'])}` : n(css['row-gap']);
  o.dentro_de = /^(inline-)?flex /.test(el.pai) ? (/column/.test(el.pai) ? 'coluna (flex)' : 'linha (flex)') : /^(inline-)?grid /.test(el.pai) ? 'grade' : 'bloco comum';
  if (o.dentro_de === 'bloco comum') delete o.dentro_de;
  const cheio = eixo && (parseFloat(css['flex-grow'] ?? '0') > 0 || !/^(|auto)$/.test(css['flex-basis'] ?? ''));
  if (cheio) o.preenche = eixo === 'width' ? 'a largura que sobra na linha. Ao mudar a largura, ele passa a ter tamanho próprio.' : 'a altura que sobra na coluna. Ao mudar a altura, ele passa a ter tamanho próprio.';
  if (alcas) o.lados_que_esticam = alcas.lados.filter((x) => x.length === 1).sort((a, b) => 'esnw'.indexOf(a) - 'esnw'.indexOf(b)).map((x) => LADO[x]);
  return o;
}
