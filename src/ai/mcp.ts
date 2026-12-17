import { useTrama } from '../data/store';
import type { PhaseData, SpaceKind } from '../data/types';
import { layoutMap, normalizeMap } from './map';

/** Ferramentas que o servidor MCP (Claude Desktop) chama no app. */
export async function handleMcp(tool: string, args: Record<string, unknown>): Promise<unknown> {
  const st = useTrama.getState();
  if (tool === 'listar_espacos') {
    return st.spaces.map((s) => ({ id: s.id, nome: s.name, tipo: s.kind, fase: s.phase ?? null, saude: s.health ?? null, itens: st.boards[s.id]?.nodes.length ?? 0 }));
  }
  if (tool === 'ler_mapa') {
    const id = String(args.espaco_id ?? '');
    const s = st.spaces.find((x) => x.id === id);
    if (!s) throw new Error(`Espaço "${id}" não encontrado. Use listar_espacos.`);
    const nodes = st.boards[id]?.nodes ?? [];
    const pick = (n: (typeof nodes)[number]) => {
      const d = n.data as Record<string, unknown>;
      return { id: n.id, tipo: n.type, titulo: d.title ?? d.text ?? '', ...(d.body ? { conteudo: d.body } : {}), ...(d.items ? { itens: d.items } : {}), ...(d.draft ? { rascunho: true } : {}) };
    };
    return {
      espaco: { id, nome: s.name, tipo: s.kind },
      fases: nodes.filter((n) => n.type === 'phase').sort((a, b) => a.position.x - b.position.x).map((p) => ({
        titulo: (p.data as PhaseData).title, rotulo: (p.data as PhaseData).label, itens: nodes.filter((n) => n.parentId === p.id).map(pick),
      })),
      soltos: nodes.filter((n) => !n.parentId && n.type !== 'phase').map(pick),
      ligacoes: (st.boards[id]?.edges ?? []).map((e) => ({ de: e.source, para: e.target, rotulo: e.data?.label ?? '' })),
    };
  }
  if (tool === 'criar_espaco' || tool === 'adicionar_ao_espaco') {
    const map = normalizeMap(args.mapa);
    if (!map.phases.length) throw new Error('O mapa precisa de pelo menos uma fase.');
    let id = String(args.espaco_id ?? '');
    if (tool === 'criar_espaco') id = st.createSpace(map.title, args.tipo === 'Trilha' ? 'Trilha' : 'Implantação' as SpaceKind);
    const s = useTrama.getState().spaces.find((x) => x.id === id);
    if (!s) throw new Error(`Espaço "${id}" não encontrado. Use listar_espacos.`);
    const board = useTrama.getState().boards[id] ?? { nodes: [], edges: [] };
    const batch = 'mcp-' + Date.now().toString(36);
    const out = layoutMap(map, board.nodes, st.me, { batch, activeFirst: tool === 'criar_espaco' });
    useTrama.getState().replaceBoard(id, { nodes: [...board.nodes, ...out.nodes], edges: [...board.edges, ...out.edges] });
    useTrama.getState().log({ who: 'claude', label: 'Claude', what: `criou ${out.count} rascunhos em`, obj: s.name, where: 'MCP' });
    useTrama.getState().logAi({ at: Date.now(), provider: 'mcp', model: 'Claude Desktop', via: 'mcp', action: `Criou ${out.count} rascunhos`, space: s.name, spaceId: id, result: 'Aguardando revisão' });
    return `Pronto: ${out.count} itens criados como rascunho no espaço "${s.name}" (id ${id}). A pessoa revisa e aplica no canvas do Trama.`;
  }
  throw new Error(`Ferramenta desconhecida: ${tool}`);
}
