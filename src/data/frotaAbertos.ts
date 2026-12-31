/** Frota (0.41): o que está aberto no Workspace e onde. Cada coisa fica num lugar só: no quadro ou numa janela. */
import { create } from 'zustand';
import type { DevData, DevKind } from './dev';
import type { Coberto } from './frotaEspaco';
import { chaveRemota, type OndeRemoto } from './telas/espelho.ts';
import { caberAberto, CHAVE_TAMANHOS, lerTamanhos, semTamanhosDe, type Tam } from './frotaTeia.ts'; // com a extensão: os testes de regra abrem este arquivo direto no node

/** Um card de código do trama numa janela, a interface do projeto rodando, ou o Editor de telas e o código dele solto. */
export type DadoCard = Omit<DevData, 'kind'> & { kind: DevKind | 'interface' | 'telas' | 'telas-codigo'; url?: string; /** Na janela Telas: muda a cada pedido para abrir uma tela (`url`), mesmo que seja a mesma de antes. */ vai?: number; /** Na janela Telas, o código que ela soltou; no código solto, a janela Telas dele. */ par?: string; /** Na janela Telas, a tela que está em outro lugar: um aparelho, ou um Chrome deste computador. */ remoto?: OndeRemoto; /** Os endereços da rede que a pessoa disse que são deste projeto. */ origens?: string[] };

export type Conteudo =
  | { k: 'tarefa'; id: string; arquivo?: string }
  | { k: 'arquivo'; id: string; arquivo: string }
  | { k: 'passo'; id: string; n: number }
  | { k: 'card'; /** De onde veio (título da tarefa ou nome do projeto). */ de: string; d: DadoCard };
type Lugar = { x: number; y: number; w: number; h: number; /** De onde a conversa com a IA tirou a janela: para lá ela volta quando a conversa fecha. */ casa?: { x: number; w: number } };
export type Janela = Lugar & { id: string; c: Conteudo; z: number; /** Aberta sem aparecer: o terminal que a vista Telas põe para rodar o projeto. Vir para a frente mostra. */ fundo?: boolean; /** Aberta antes de a área ser medida (a IA abriu uma tela com a pessoa em outra parte do trama): o lugar de verdade vem na primeira medida. */ semLugar?: true };
/** O tamanho da área e quanto a conversa com a IA cobre dela. */
export type Tela = { w: number; h: number } & Partial<Coberto>;
const faixa = ({ w, esq = 0, dir = 0 }: Tela) => ({ x: esq, w: w - esq - dir });
const TAM: Record<Conteudo['k'], [number, number]> = { tarefa: [520, 560], arquivo: [680, 480], passo: [560, 380], card: [760, 520] };
/** A tela do projeto e o código dela lado a lado pedem espaço: a janela abre do tamanho que a área deixar. */
const TAM_CARD: Partial<Record<DadoCard['kind'], [number, number]>> = { telas: [1280, 860], 'telas-codigo': [420, 520] };
export const idDe = (c: Conteudo) => (c.k === 'tarefa' ? `t:${c.id}` : c.k === 'arquivo' ? `f:${c.id}|${c.arquivo}` : c.k === 'passo' ? `p:${c.id}|${c.n}` : `c-${Math.random().toString(36).slice(2, 9)}`);

/** Janela nova: em cascata e sempre dentro da área visível, ao lado da conversa com a IA. */
export function lugarDaJanela(l: Janela[], c: Conteudo, tela: Tela): Pick<Janela, 'x' | 'y' | 'w' | 'h'> {
  const f = faixa(tela), [tw, th] = (c.k === 'card' && TAM_CARD[c.d.kind]) || TAM[c.k], w = Math.min(tw, f.w - 24), h = Math.min(th, tela.h - 24), i = l.length % 6;
  return { w, h, x: f.x + Math.max(12, Math.min(f.w - w - 12, f.w - w - 32 - i * 34)), y: Math.max(12, Math.min(tela.h - h - 12, 24 + i * 34)) };
}
/** Arrastada ou esticada, a barra dela nunca sai da área. */
export const conter = (j: Pick<Janela, 'x' | 'y' | 'w' | 'h'>, tela: Tela) => {
  const w = Math.max(Math.min(320, faixa(tela).w - 24), Math.min(j.w, tela.w)), h = Math.max(200, Math.min(j.h, tela.h));
  return { w, h, x: Math.max(80 - w, Math.min(tela.w - 80, j.x)), y: Math.max(0, Math.min(tela.h - 40, j.y)) };
};
/** Tira a janela de baixo da conversa com a IA, ou devolve ao lugar de antes quando ele fica livre de novo. */
export function aoLado<J extends Lugar>(j: J, tela: Tela): J {
  const f = faixa(tela), casa = j.casa ?? { x: j.x, w: j.w }, livre = f.w === tela.w || (tela.dir ? casa.x + casa.w <= f.x + f.w : casa.x >= f.x);
  if (livre) return j.casa ? { ...j, ...casa, casa: undefined } : j;
  const cheia = casa.w >= tela.w, w = cheia ? f.w : Math.min(casa.w, f.w - 24);
  return { ...j, w, x: cheia ? f.x : Math.max(f.x + 12, Math.min(f.x + f.w - w - 12, casa.x)), casa };
}

/** O cartão que a pessoa está esticando agora: ele muda de lugar na hora, sem deslizar (Palco.tsx). */
export const esticando = { id: '' };
const tamanhosGuardados = (): Record<string, Tam> => { try { return lerTamanhos(localStorage.getItem(CHAVE_TAMANHOS)); } catch { return {}; } };
const guardarTamanhos = (tam: Record<string, Tam>) => { try { if (Object.keys(tam).length) localStorage.setItem(CHAVE_TAMANHOS, JSON.stringify(tam)); else localStorage.removeItem(CHAVE_TAMANHOS); } catch { /* sem armazenamento */ } };

type Abertos = {
  janelas: Janela[]; /** Cartões abertos no próprio quadro. */ aqui: ReadonlySet<string>; tela: Tela; /** O Workspace já mediu a área alguma vez. Antes disso, `tela` é só um palpite. */ medida: boolean;
  /** O tamanho que a pessoa deu a cada cartão aberto no quadro. Fica guardado no computador. */ tam: Record<string, Tam>; /** `null` volta ao tamanho de sempre. */ esticar: (id: string, tam: Tam | null) => void; /** Tarefa que saiu da frota leva o tamanho do cartão dela. */ esquecer: (vivas: ReadonlySet<string>) => void;
  /** `sai`: o cartão do quadro que vira esta janela, para não ficar aberto nos dois lugares. */ janela: (c: Conteudo, sai?: string, /** Abre sem aparecer. A que já aparece continua à vista. */ fundo?: boolean) => string; fechar: (id: string) => void; frente: (id: string) => void; /** A pessoa pôs a janela aqui. `sai`: mas não embaixo da conversa. */ por: (id: string, x: Partial<Janela>, sai?: boolean) => void;
  /** A área mudou de tamanho, ou a conversa com a IA abriu, fechou ou mudou de lado. */ medir: (tela: Tela) => void;
  mudarCard: (id: string, d: Partial<DadoCard>) => void; abrirAqui: (id: string, sim?: boolean) => void; limpar: (vivas: ReadonlySet<string>, copias: ReadonlySet<string>) => void;
};
/**
 * As janelas de cartão que já fecharam (o nome delas é sorteado, e não volta). Um terminal que ainda estava a caminho de
 * começar pergunta aqui antes de rodar: sem isto, fechar a janela nesse meio tempo deixava o programa rodando sem janela,
 * e ninguém conseguia parar.
 */
const fechadas = new Set<string>();
export const foiFechada = (id: string) => fechadas.has(id);

export const useAbertos = create<Abertos>((set, get) => ({
  janelas: [], aqui: new Set(), tela: { w: 1200, h: 700 }, medida: false, tam: tamanhosGuardados(),
  esticar: (id, novo) => {
    const { [id]: _antes, ...resto } = get().tam, tam = novo ? { ...resto, [id]: caberAberto({ w: Math.round(novo.w), h: Math.round(novo.h) }, id) } : resto;
    guardarTamanhos(tam); set({ tam });
  },
  esquecer: (vivas) => { const antes = get().tam, tam = semTamanhosDe(antes, vivas); if (tam !== antes) { guardarTamanhos(tam); set({ tam }); } },
  janela: (c, sai, fundo) => {
    const id = idDe(c), l = get().janelas, z = Math.max(0, ...l.map((j) => j.z)) + 1;
    const aqui = new Set(get().aqui); aqui.delete(id); if (sai) aqui.delete(sai);
    // o mesmo arquivo em dois lugares seriam dois editores no mesmo texto: o cartão da teia (a:pasta|arquivo) recolhe
    if (c.k === 'arquivo') for (const x of aqui) if (x.startsWith('a:') && x.endsWith(`|${c.arquivo}`)) aqui.delete(x);
    if (l.some((j) => j.id === id)) { set({ aqui, janelas: l.map((j) => (j.id === id ? { ...aoLado(j, get().tela), c, z } : j)) }); return id; }
    set({ aqui, janelas: [...l, { id, c, z, ...lugarDaJanela(l, c, get().tela), ...(fundo ? { fundo } : {}), ...(get().medida ? {} : { semLugar: true as const }) }] });
    return id;
  },
  fechar: (id) => { if (id.startsWith('c-')) fechadas.add(id); set({ janelas: get().janelas.filter((j) => j.id !== id) }); },
  frente: (id) => {
    const l = get().janelas, j = l.find((x) => x.id === id), par = j?.c.k === 'card' && j.c.d.kind === 'telas' ? j.c.d.par : undefined, outras = Math.max(0, ...l.filter((x) => x.id !== id && x.id !== par).map((x) => x.z)), topo = Math.max(0, ...l.map((x) => x.z)), p = l.find((x) => x.id === par);
    // o código que a tela soltou vem junto, por cima: senão um clique na página o esconderia
    if (j?.fundo) { set({ janelas: l.map((x) => (x.id === id ? { ...x, fundo: false, z: topo + 1 } : x)) }); return; }
    if (!j || (j.z > outras && (!p || p.z > j.z))) return; set({ janelas: l.map((x) => (x.id === id ? { ...x, z: topo + 1 } : x.id === par ? { ...x, z: topo + 2 } : x)) });
  },
  por: (id, x, sai) => { const { janelas, tela } = get(); set({ janelas: janelas.map((j) => { if (j.id !== id) return j; const n = { ...j, ...conter({ ...j, ...x }, tela), casa: undefined }; return sai ? aoLado(n, tela) : n; }) }); },
  medir: (tela) => {
    // só quando o espaço muda: a janela que a pessoa deixou embaixo da conversa de propósito fica onde está
    const { janelas, tela: a } = get(), mudou = a.w !== tela.w || (a.esq ?? 0) !== (tela.esq ?? 0) || (a.dir ?? 0) !== (tela.dir ?? 0);
    // a que abriu antes de a área existir ganha agora o lugar de uma janela nova: inteira na área, em cascata, ao lado da conversa
    set({ tela, medida: true, janelas: janelas.map((j, i) => { if (j.semLugar) { const { semLugar: _antes, ...resto } = j; return { ...resto, ...lugarDaJanela(janelas.slice(0, i), j.c, tela), casa: undefined }; } const n = { ...j, ...conter(j, tela) }; return mudou ? aoLado(n, tela) : n; }) });
  },
  mudarCard: (id, d) => set({ janelas: get().janelas.map((j) => (j.id === id && j.c.k === 'card' ? { ...j, c: { ...j.c, d: { ...j.c.d, ...d } } } : j)) }),
  abrirAqui: (id, sim = true) => { const aqui = new Set(get().aqui); if (sim) aqui.add(id); else aqui.delete(id); set({ aqui, janelas: sim ? get().janelas.filter((j) => j.id !== id) : get().janelas }); },
  /** Tarefa que saiu da frota leva as janelas dela junto; `copias` são as que ainda têm cópia no computador. */
  limpar: (vivas, copias) => {
    const l = get().janelas, f = l.filter((j) => (j.c.k === 'card' ? !j.c.d.root?.startsWith('frota:') || copias.has(j.c.d.root.slice(6)) : vivas.has(j.c.id)));
    if (f.length !== l.length) set({ janelas: f });
  },
}));

/* ---------- o Editor de telas (0.42): a tela e o código dela, juntos ou em duas janelas ---------- */
/** Abre a tela do projeto, ou traz para a frente a que já está aberta. Com `url`, ela vai para essa tela. */
export function abrirTelas(root: string, de: string, url?: string): string {
  const st = useAbertos.getState(), ja = st.janelas.find((j) => j.c.k === 'card' && j.c.d.kind === 'telas' && !j.c.d.remoto && j.c.d.root === root);
  if (ja) { if (url) st.mudarCard(ja.id, { url, vai: Date.now() }); st.frente(ja.id); return ja.id; }
  return st.janela({ k: 'card', de, d: { kind: 'telas', title: 'Telas', root, ...(url ? { url } : {}) } });
}
/** A janela que já edita esta tela do aparelho, com a pasta em que o código dela é gravado. */
export const telaAoVivo = (onde: OndeRemoto) => { const j = useAbertos.getState().janelas.find((x) => x.c.k === 'card' && x.c.d.remoto && chaveRemota(x.c.d.remoto) === chaveRemota(onde)); return j?.c.k === 'card' ? { id: j.id, root: j.c.d.root ?? '' } : null; };
/** Abre a tela que está no aparelho, com o código em `root`. Uma tela só tem uma janela: dois editores na mesma página brigariam. */
export function abrirTelaAoVivo(onde: OndeRemoto, root: string, de: string): string {
  const st = useAbertos.getState(), ja = telaAoVivo(onde); if (ja) { st.frente(ja.id); return ja.id; }
  return st.janela({ k: 'card', de, d: { kind: 'telas', title: 'Telas ao vivo', root, remoto: onde } });
}
/** O código sai da janela da tela e vira uma janela dele, no mesmo lugar em que estava. */
export function soltarCodigo(id: string, larg: number): string {
  const st = useAbertos.getState(), j = st.janelas.find((x) => x.id === id); if (!j || j.c.k !== 'card' || j.c.d.par) return '';
  const w = Math.max(280, Math.round(larg)), cid = st.janela({ k: 'card', de: j.c.de, d: { kind: 'telas-codigo', title: 'Código', root: j.c.d.root, par: id } }), resto = Math.max(420, j.w - w);
  st.por(id, { w: resto }); st.por(cid, { x: j.x + resto + 12, y: j.y + 26, w: Math.max(280, Math.min(w, st.tela.w - (j.x + resto) - 20)), h: Math.max(260, j.h - 52) }); st.mudarCard(id, { par: cid }); return cid;
}
/** O código volta para o lado da tela, e a janela dela ganha a largura de volta. */
export function encaixarCodigo(cid: string) {
  const st = useAbertos.getState(), c = st.janelas.find((x) => x.id === cid), id = c?.c.k === 'card' ? c.c.d.par : undefined, j = st.janelas.find((x) => x.id === id); st.fechar(cid);
  if (j) { st.mudarCard(j.id, { par: undefined }); const w = Math.min(st.tela.w - 24, j.w + (c?.w ?? 0)); st.por(j.id, { w, x: Math.max(12, Math.min(j.x, st.tela.w - w - 12)) }); st.frente(j.id); }
}
