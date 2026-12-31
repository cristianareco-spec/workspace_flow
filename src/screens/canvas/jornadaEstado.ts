/**
 * Jornada no quadro (0.48): o que está escolhido dentro do card, a prévia que ainda não foi gravada e o painel de texto.
 * Nada daqui é salvo. O dado mora no card, e cada mudança gravada é um ponto de Desfazer do próprio quadro.
 */
import { useCallback } from 'react';
import { useReactFlow } from '@xyflow/react';
import { create } from 'zustand';
import { notify } from '../../components/Notice';
import { JORNADA_PADRAO, normJornada, soltarLugar, type JornadaData } from '../../data/jornada';
import { desenhar, PALETA_CLARA, PALETA_ESCURA, type Caixa, type CorRef, type Desenho, type Paleta } from '../../data/jornadaDesenho';
import { live as aoVivo } from '../../ai/live';
import { useTrama } from '../../data/store';
import type { TramaEdge, TramaNode } from '../../data/types';
import { useCanvasActions } from './context';
import { emPecas } from './jornadaPecas';

/** Uma parte da jornada que dá para escolher. `titulo` e `certoNome` são um só; os outros levam o id do dado. */
export type TipoPeca = 'passo' | 'fase' | 'papel' | 'liga' | 'certo' | 'certoNome' | 'titulo';
export type Peca = { tipo: TipoPeca; id: string };
/** `base`: a jornada já com a parte nova, que só é gravada quando a pessoa termina de escrever. */
export type Escrita = { peca: Peca; base?: JornadaData; campo?: string };
export type Rascunho = { texto?: string; sobre?: string; livre?: string };
type UI = {
  /** O card em que a pessoa está mexendo por dentro. */ dentro: string | null; peca: Peca | null; escrita: Escrita | null;
  /** O que o card mostra enquanto a mudança não é gravada. */ previa: { id: string; dados: JornadaData } | null;
  /** O painel de texto e de IA aberto ao lado do quadro. */ texto: { id: string; aba: 'texto' | 'ia' } | null;
  /** O que foi escrito no painel e ainda não foi aplicado, por card: fechar não joga fora. `sobre`: a jornada de quando começou. */ rascunhos: Record<string, Rascunho>;
};
export const useJornadaUI = create<UI>(() => ({ dentro: null, peca: null, escrita: null, previa: null, texto: null, rascunhos: {} }));
/** Guarda ou tira (vazio) um pedaço do rascunho do card. */
export const rascunhar = (id: string, r: Rascunho) => useJornadaUI.setState((s) => { const { [id]: antes, ...outros } = s.rascunhos, n = Object.fromEntries(Object.entries({ ...antes, ...r }).filter(([, v]) => v)) as Rascunho; return { rascunhos: Object.keys(n).length ? { ...outros, [id]: n } : outros }; });
/** O que o menu do botão direito pede para a parte escolhida. Quem está com ela na mão é o próprio card. */
export type AcaoDaPeca = 'escrever' | 'proximo' | 'duplicar' | 'excluir';
export const naPeca: { fazer: ((a: AcaoDaPeca) => void) | null } = { fazer: null };
export const escolher = (id: string, peca: Peca | null) => useJornadaUI.setState({ dentro: id, peca, escrita: null });
export const sair = () => { if (useJornadaUI.getState().dentro) useJornadaUI.setState((s) => ({ dentro: null, peca: null, escrita: null, previa: s.texto ? s.previa : null })); };
export const escrever = (id: string, escrita: Escrita) => useJornadaUI.setState({ dentro: id, peca: escrita.peca, escrita, previa: escrita.base ? { id, dados: escrita.base } : null });
export const abrirTexto = (id: string, aba: 'texto' | 'ia' = 'texto') => useJornadaUI.setState({ texto: { id, aba }, dentro: null, peca: null, escrita: null, previa: null });
/** A parte debaixo do ponteiro, pelo alvo que a tela desenha por cima dela. */
export const daqui = (s: string | undefined | null): Peca | null => { if (!s) return null; const i = s.indexOf(':'); return { tipo: s.slice(0, i) as TipoPeca, id: s.slice(i + 1) }; };
export const parteEm = (e: EventTarget | null | undefined) => (e instanceof Element ? daqui(e.closest<SVGElement>('[data-peca]')?.dataset.peca) : null);
export const mesmaPeca = (a: Peca | null, b: Peca | null) => a?.tipo === b?.tipo && a?.id === b?.id;

/* ---------- leitura, uma vez por dado ---------- */
const lidos = new WeakMap<object, JornadaData>(), feitos = new WeakMap<JornadaData, Desenho>();
export function lerCard(data: Record<string, unknown>): JornadaData { let d = lidos.get(data); if (!d) lidos.set(data, d = normJornada(data)); return d; }
export function desenhoDe(d: JornadaData): Desenho { let z = feitos.get(d); if (!z) feitos.set(d, z = desenhar(d)); return z; }
/** Quanto o card está maior ou menor que o tamanho natural do desenho. */
export const escalaDe = (w: number | undefined, h: number | undefined, z: Desenho) => (w && h ? Math.min(w / z.w, h / z.h) : 1);

/* ---------- cores: as do motor, por variável, para trocar de tema sem redesenhar ---------- */
const nomeVar = (c: string) => `--jn-${c.replace('.', '-')}`;
export const CORES_VAR = Object.fromEntries(Object.keys(PALETA_CLARA).map((c) => [c, `var(${nomeVar(c)})`])) as Paleta;
export const corVar = (c: CorRef) => CORES_VAR[c];
if (typeof document !== 'undefined') {
  const regra = (sel: string, p: Paleta) => `${sel}{${Object.entries(p).map(([c, v]) => `${nomeVar(c)}:${v}`).join(';')}}`, folha = new CSSStyleSheet();
  folha.replaceSync(regra(':root', PALETA_CLARA) + regra("[data-theme='dark']", PALETA_ESCURA)); document.adoptedStyleSheets = [...document.adoptedStyleSheets, folha];
}

/* ---------- onde está cada parte ---------- */
export type Ret = { x: number; y: number; w: number; h: number };
export function retTitulo(z: Desenho): Ret | null {
  const l = z.textos.filter((t) => t.campo === 'titulo' || t.campo === 'sub').flatMap((t) => t.linhas.map((x) => ({ ...x, tam: t.tam }))); if (!l.length) return null;
  const x = Math.min(...l.map((q) => q.x)), y = Math.min(...l.map((q) => q.y - q.tam)); return { x: x - 4, y, w: Math.max(...l.map((q) => q.x + q.w)) - x + 8, h: Math.max(...l.map((q) => q.y + 6)) - y };
}
export function caixaDe(z: Desenho, p: Peca): Caixa | undefined { return z.caixas.find((c) => (p.tipo === 'liga' ? c.tipo === 'rotulo' : c.tipo === p.tipo) && (p.tipo === 'certoNome' || c.de === p.id)); }
/** O retângulo da parte escolhida; na ligação, o rótulo ou o meio do trecho mais comprido. */
export function retDe(z: Desenho, p: Peca): Ret | null {
  if (p.tipo === 'titulo') return retTitulo(z);
  const c = caixaDe(z, p); if (c) return c;
  const f = p.tipo === 'liga' && z.fios.find((q) => q.id === p.id); if (!f) return null;
  let r: Ret | null = null, maior = -1;
  for (let i = 1; i < f.pontos.length; i++) { const [a, b] = f.pontos[i - 1], [c1, d] = f.pontos[i], t = Math.abs(a - c1) + Math.abs(b - d); if (t > maior) { maior = t; r = { x: (a + c1) / 2 - 8, y: (b + d) / 2 - 8, w: 16, h: 16 }; } }
  return r;
}
export function existe(d: JornadaData, p: Peca | null): boolean {
  if (!p) return false;
  return p.tipo === 'titulo' || p.tipo === 'certoNome' || (p.tipo === 'passo' ? d.passos : p.tipo === 'papel' ? d.papeis : p.tipo === 'liga' ? d.ligas : d.fases).some((x) => x.id === p.id);
}
/** Como a parte se chama, para quem ouve a tela. */
export function nomeDa(d: JornadaData, p: Peca): string {
  const passo = (id: string) => { const x = d.passos.find((q) => q.id === id); return x ? x.nome || x.t : ''; };
  if (p.tipo === 'passo') { const x = d.passos.find((q) => q.id === p.id), f = d.fases.find((q) => q.id === x?.fase), r = d.papeis.find((q) => q.id === x?.papel); return `${x?.tipo === 'erro' ? 'Recusa ou erro' : x?.tipo === 'fim' ? 'Fim' : 'Passo'}: ${passo(p.id)}. ${r?.t}, ${f?.t}`; }
  if (p.tipo === 'liga') { const l = d.ligas.find((q) => q.id === p.id); return `Ligação de ${passo(l?.de ?? '')} para ${passo(l?.para ?? '')}${l?.rotulo ? `, ${l.rotulo}` : ''}`; }
  if (p.tipo === 'papel') return `Papel: ${d.papeis.find((q) => q.id === p.id)?.t}`;
  if (p.tipo === 'fase' || p.tipo === 'certo') return `${p.tipo === 'fase' ? 'Fase' : 'Está certo quando, em'}: ${d.fases.find((q) => q.id === p.id)?.t}`;
  return p.tipo === 'titulo' ? 'Título da jornada' : 'Nome da linha do certo';
}

/* ---------- gravar ---------- */
const CHAVES = new Set<string>([...Object.keys(JORNADA_PADRAO), 'sub', 'certo', 'legenda', 'cor', 'numeros', 'ed']);
/** O card com a jornada nova, na escala em que ele estava. */
function comJornada(n: Pick<TramaNode, 'data' | 'width' | 'height'>, dados: JornadaData) {
  const k = escalaDe(n.width, n.height, desenhoDe(lerCard(n.data))), z = desenhoDe(dados), outros = Object.fromEntries(Object.entries(n.data).filter(([c]) => !CHAVES.has(c)));
  return { data: { ...outros, ...dados, ed: { por: useTrama.getState().me, em: Date.now() } } as Record<string, unknown>, size: { width: z.w * k, height: z.h * k } };
}
/** A tela do quadro ainda está aberta, e não só a memória dela. */
export const quadroAberto = (quadro: string) => aoVivo.flush.has(quadro);
/** Grava a jornada direto no que está guardado, sem passar pela tela: para quando ela já fechou, ou está fechando. */
export function gravarNoGuardado(quadro: string, id: string, dados: JornadaData) {
  aoVivo.flush.get(quadro)?.();
  const s = useTrama.getState(), b = s.boards[quadro], n = b?.nodes.find((x) => x.id === id); if (!b || n?.type !== 'jornada' || JSON.stringify(lerCard(n.data)) === JSON.stringify(dados)) return;
  const { data, size } = comJornada(n, dados); s.saveBoard(quadro, { ...b, nodes: b.nodes.map((x) => (x.id === id ? { ...x, data, ...size } as TramaNode : x)) });
}
/** As ações de um card inteiro, cada uma com um só ponto de Desfazer. */
export function useJornada(id: string) {
  const { convert, trocar } = useCanvasActions(), rf = useReactFlow<TramaNode, TramaEdge>();
  const agora = useCallback(() => { const n = rf.getNode(id); return n?.type === 'jornada' ? { n, d: lerCard(n.data) } : null; }, [rf, id]);
  /** Grava a jornada e ajusta o card ao desenho novo, na mesma escala. */
  const gravar = (dados: JornadaData) => {
    const a = agora(); useJornadaUI.setState((s) => ({ previa: s.previa?.id === id ? null : s.previa })); if (!a || JSON.stringify(a.d) === JSON.stringify(dados)) return;
    const { data, size } = comJornada(a.n, dados); convert(id, 'jornada', data, size);
  };
  const arrumar = () => { const a = agora(); if (a) gravar(soltarLugar(a.d)); };
  const pecas = () => {
    const a = agora(); if (!a) return;
    const r = emPecas(a.d, desenhoDe(a.d), a.n, escalaDe(a.n.width, a.n.height, desenhoDe(a.d))); sair(); useJornadaUI.setState({ texto: null, previa: null });
    trocar(id, r.nodes, r.edges); notify(`A jornada virou ${r.nodes.length} peças soltas. Desfazer junta tudo de novo.`);
  };
  return { agora, gravar, arrumar, pecas };
}
export const cheio = (oque: string) => notify(`Esta jornada já tem o máximo de ${oque}.`);
