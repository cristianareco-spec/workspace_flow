/**
 * Os sites que já moram nos quadros, por espaço (0.46). A página inicial do navegador mostra, para a pessoa abrir sem procurar.
 * Entra o que abre com a conta do navegador do trama: telas ao vivo, sites conectados e links. As conversas ficam de fora, porque a conta
 * delas mora em outra sessão e o navegador pediria a entrada de novo.
 */
import { partitionOf, safeWebUrl, serviceFromUrl, serviceOf } from './services.ts';
import type { EmbedData, LinkData, Space, TramaNode, WebData } from './types';

export type SitesDoEspaco = { id: string; nome: string; sites: { url: string; titulo: string }[] };
const NAVEGADOR = 'persist:trama-navegador', MAX_ESPACOS = 6, MAX_SITES = 8;
/** A mesma página com outra consulta é o mesmo site na lista. */
const chave = (u: string) => { const x = new URL(u); return x.host.replace(/^www\./, '') + x.pathname.replace(/\/$/, ''); };

function doCard(n: TramaNode): { url: string; titulo: string }[] {
  if (n.type === 'web') return ((n.data as WebData).tabs ?? []).map((t) => ({ url: t.url, titulo: t.title }));
  if (n.type === 'link') { const d = n.data as LinkData; return [{ url: d.url, titulo: d.title }]; }
  if (n.type !== 'embed') return [];
  const d = n.data as EmbedData, s = d.service ? serviceOf(d.service) : serviceFromUrl(d.url ?? '');
  return d.url && partitionOf(s) === NAVEGADOR ? [{ url: d.url, titulo: d.title || (s.id === 'site' ? '' : s.name) }] : [];
}

/** `aberto`: o espaço em que a pessoa está vem primeiro. */
export function sitesDosEspacos(espacos: Pick<Space, 'id' | 'name' | 'arquivado'>[], quadros: Record<string, { nodes: TramaNode[] } | undefined>, aberto?: string): SitesDoEspaco[] {
  const ordem = espacos.filter((e) => !e.arquivado).sort((a, b) => Number(b.id === aberto) - Number(a.id === aberto)), saida: SitesDoEspaco[] = [];
  for (const e of ordem) {
    const vistos = new Set<string>(), sites: SitesDoEspaco['sites'] = [];
    for (const s of (quadros[e.id]?.nodes ?? []).flatMap(doCard)) {
      const url = safeWebUrl(String(s.url ?? '')); if (!url || vistos.has(chave(url))) continue;
      vistos.add(chave(url)); sites.push({ url, titulo: String(s.titulo ?? '').trim() }); if (sites.length === MAX_SITES) break;
    }
    if (sites.length) saida.push({ id: e.id, nome: e.name, sites });
    if (saida.length === MAX_ESPACOS) break;
  }
  return saida;
}
