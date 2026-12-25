/**
 * Frota (0.41): a conversa com a IA flutua por cima do Workspace. Aqui se conta quanto ela cobre e o que cabe ao lado,
 * para o quadro, a barra de comando e as janelas usarem o que sobrou. Só conta, sem React: quem mede a tela é
 * src/components/frota/useCoberto.ts e quem move a câmera é useCamera.ts, na mesma pasta.
 */
import { situacao } from './frota.ts';
import type { NoTeia } from './frotaTeia';
import type { NoDentro } from './frotaDentro';

export type Caixa = { left: number; top: number; right: number; bottom: number };
/** Quantos pixels estão cobertos de cada lado. Um dos dois é sempre zero. */
export type Coberto = { esq: number; dir: number };
export const NADA: Coberto = { esq: 0, dir: 0 };
/** Com menos que isto não cabe um cartão de tarefa (288) com folga: a conversa só flutua por cima. */
export const LIVRE_MIN = 320;

/** Quanto a conversa cobre deste pedaço da tela. Fica o lado maior; iguais, o da esquerda, onde a leitura começa. */
export function coberto(palco: Caixa, conversa: Caixa | null | undefined, minimo = LIVRE_MIN): Coberto {
  if (!conversa) return NADA;
  const e = Math.max(palco.left, conversa.left), d = Math.min(palco.right, conversa.right);
  if (d - e < 1 || Math.min(palco.bottom, conversa.bottom) - Math.max(palco.top, conversa.top) < 1) return NADA;
  const [antes, depois] = [e - palco.left, palco.right - d];
  if (Math.round(Math.max(antes, depois)) < minimo) return NADA;
  return depois > antes ? { esq: Math.round(d - palco.left), dir: 0 } : { esq: 0, dir: Math.round(palco.right - e) };
}

/** Quanto o trecho de `a` a `b` precisa andar para caber entre `de` e `ate`. Maior que o espaço, encosta no começo. */
export const trazer = (a: number, b: number, de: number, ate: number) => (a < de || b - a > ate - de ? de - a : Math.min(0, ate - b));

/** Abaixo disto o texto do cartão não dá para ler. */
export const LEGIVEL = 0.53;
/** Do mais cheio ao mais vazio, o primeiro grupo de cartões que cabe e dá para ler. Se nenhum dá, o menor. */
export const camadaQueCabe = (camadas: string[][], zoomDe: (ids: string[]) => number, legivel = LEGIVEL) => { const l = camadas.filter((c) => c.length); return l.find((c) => zoomDe(c) >= legivel) ?? l.at(-1) ?? []; };

/** A teia, quando não cabe inteira: saem os arquivos, depois o outro lado do projeto, depois quem não espera a pessoa. No fim fica um cartão só. */
export function camadasDaTeia(nos: NoTeia[], agora: number): string[][] {
  const sem = nos.filter((n) => n.type !== 'arquivo'), tarefas = nos.filter((n) => n.type === 'tarefa'), vivas = tarefas.filter((n) => !n.data.t.juntada);
  const quem = [vivas.filter((n) => situacao(n.data.t, agora).precisa), nos.filter((n) => n.type === 'proposta'), vivas, tarefas].find((l) => l.length) ?? [], um = quem.slice(0, 1);
  const coluna = sem.filter((n) => n.type !== 'projeto' && um.some((x) => deQuem(x) === deQuem(n) && aEsquerda(x) === aEsquerda(n)));
  return [sem.map((n) => n.id), comProjeto(coluna), comProjeto(quem), comProjeto(um), coluna.map((n) => n.id), um.map((n) => n.id)];
}
const deQuem = (n: NoTeia) => (n.type === 'tarefa' ? n.data.t.raiz : n.type === 'proposta' ? n.data.p.root : ''), aEsquerda = (n: NoTeia) => n.position.x < 0;
/** Estes cartões e os projetos de onde os fios deles saem. */
const comProjeto = (l: NoTeia[]) => [...new Set(l.flatMap((n) => [`r:${deQuem(n)}`, n.id]))];

/** Estas propostas, com o projeto delas; depois as do lado que tem mais, e no fim uma só. Cabendo, vêm `todas`, não só estas. */
export function camadasDasPropostas(nos: NoTeia[], ids: string[], todas = ids): string[][] {
  const acha = (x: string[]) => nos.filter((n) => x.includes(n.id)), l = acha(ids), e = l.filter(aEsquerda), d = l.filter((n) => !aEsquerda(n));
  return [...(todas.length > ids.length ? [comProjeto(acha(todas))] : []), comProjeto(l), comProjeto(e.length > d.length ? e : d), comProjeto(l.slice(0, 1)), l.slice(0, 1).map((n) => n.id)];
}
/** Uma tarefa por dentro: com o agente trabalhando, os passos vêm antes; parada, o que mudou e a entrega. */
export function camadasDaTarefa(nos: NoDentro[], trabalha: boolean): string[][] {
  const de = (...tipos: NoDentro['type'][]) => nos.filter((n) => tipos.includes(n.type)).map((n) => n.id), passos = de('antes', 'passo'), fim = de('mudou', 'confere', 'entrega');
  return [[...passos, ...fim], ...(trabalha ? [passos] : []), fim, de('entrega')];
}
/** Um projeto por dentro: as pastas e os agentes; depois só onde eles mexem; depois os números e a primeira coluna. */
export function camadasDoProjeto(nos: NoDentro[]): string[][] {
  const ids = (f: (n: NoDentro) => boolean) => nos.filter(f).map((n) => n.id), x = Math.min(...nos.flatMap((n) => (n.type === 'pasta' ? [n.position.x] : [])));
  return [ids((n) => n.type !== 'numeros'), ids((n) => n.type === 'agente' || (n.type === 'pasta' && n.data.donas.length > 0)), ids((n) => n.type === 'numeros' || (n.type === 'pasta' && n.position.x === x)), ['numeros']];
}
