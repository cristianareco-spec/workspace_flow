/**
 * Onde fica o card de um trabalho: acha o que já existe em qualquer quadro ou põe um novo no espaço, à direita do que
 * já está lá. O aviso de aprovação e a tela Novelos usam isto para levar a pessoa direto ao lugar certo.
 */
import { gravarAbertos } from '../../ai/live';
import { useTrama } from '../../data/store';
import type { TramaNode } from '../../data/types';
import type { Trabalho } from '../../data/novelos';

export const TAM_MUTIRAO = { w: 1120, h: 640 };

/** Endereço de um elemento: `chave` é o espaço, ou "espaço~etapa" dentro de uma etapa. */
export const enderecoDoNo = (chave: string, no: string) => {
  const [espaco, etapa] = chave.split('~');
  return `/espacos/${espaco}${etapa ? `/etapa/${etapa}` : ''}?node=${encodeURIComponent(no)}`;
};

function achar(serve: (n: TramaNode) => boolean, espaco?: string): string | undefined {
  for (const [chave, b] of Object.entries(useTrama.getState().boards)) {
    if (espaco && chave.split('~')[0] !== espaco) continue;
    const no = b?.nodes.find(serve);
    if (no) return enderecoDoNo(chave, no.id);
  }
  return undefined;
}

/** Espaço apagado com trabalho dentro não tem quadro para mostrar: quem conta o que houve é a tela Novelos. */
const SEM_LUGAR = '/novelos';
const existe = (espaco: string) => useTrama.getState().spaces.some((s) => s.id === espaco);

/** Põe um card de mutirão no espaço. Com `trabalho`, ele já abre mostrando esse trabalho. */
export function porMutirao(espaco: string, trabalho?: string): string {
  if (!existe(espaco)) return SEM_LUGAR;
  gravarAbertos();
  const st = useTrama.getState(), b = st.boards[espaco] ?? { nodes: [], edges: [] }, soltos = b.nodes.filter((n) => !n.parentId);
  const x = soltos.length ? Math.max(...soltos.map((n) => n.position.x + (Number(n.width) || 300))) + 80 : 0;
  const y = soltos.length ? Math.min(...soltos.map((n) => n.position.y)) : 0;
  const id = 'n-' + Math.random().toString(36).slice(2, 8);
  const node = { id, type: 'mutirao', position: { x, y }, width: TAM_MUTIRAO.w, height: TAM_MUTIRAO.h, data: trabalho ? { trabalho } : {} } as unknown as TramaNode;
  st.replaceBoard(espaco, { nodes: [...b.nodes, node], edges: b.edges });
  return enderecoDoNo(espaco, id);
}

/** Leva até o card que mostra este trabalho. O mutirão que começou sem card (por um ritual) ganha um. */
export function irAoTrabalho(t: Trabalho): string {
  gravarAbertos();
  if (t.mutirao) return achar((n) => n.type === 'mutirao' && (n.data as { trabalho?: string }).trabalho === t.id) ?? porMutirao(t.espaco, t.id);
  return achar((n) => n.type === 'novelo' && (n.data as { novelo?: string }).novelo === t.novelo, t.espaco) ?? (existe(t.espaco) ? `/espacos/${t.espaco}` : SEM_LUGAR);
}
