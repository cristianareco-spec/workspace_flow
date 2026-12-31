/** O que já está conectado (0.41), para todas as telas que mostram as ferramentas. Só confere com uma delas aberta. */
import { useEffect } from 'react';
import { create } from 'zustand';
import { desktop } from '../platform';
import type { FerramentaId } from './ferramentas';

/** A tela Conecte suas ferramentas (src/screens/Integrar.tsx). */
export const useIntegrar = create<{ open: boolean; aba: 'ferramentas' | 'ia'; show: (aba?: 'ferramentas' | 'ia') => void; hide: () => void }>((set) => ({ open: false, aba: 'ferramentas', show: (aba) => set({ open: true, aba: aba === 'ia' ? 'ia' : 'ferramentas' }), hide: () => set({ open: false }) }));

export type Ligadas = Partial<Record<FerramentaId, boolean>>;
/** No navegador as conexões não existem: a parede mostra um exemplo, sempre identificado. */
export const ligacaoReal = !!desktop;
export const useFerramentas = create<{ ligadas: Ligadas; lidas: boolean }>(() => ({ ligadas: ligacaoReal ? {} : { notion: true, meta: true, google: true, figma: true, slack: true, claude: true }, lidas: !ligacaoReal }));

let vez = 0;
export async function conferirFerramentas() {
  if (!desktop) return;
  const d = desktop, meu = ++vez, sim = async (p: () => Promise<Partial<Record<string, boolean | null>>>) => { try { return await p(); } catch { return {}; } };
  const partes = await Promise.all([
    sim(async () => { const s = await d.dados.status(); return { meta: !!s?.meta, gads: !!s?.gads, clickup: !!s?.clickup, hubspot: !!s?.hubspot, pipedrive: !!s?.pipedrive }; }),
    sim(async () => ({ notion: !!(await d.notion.status())?.token })),
    sim(async () => { const s = await d.github.status(); return { github: !!(s?.token || s?.cli) }; }),
    sim(async () => ({ n8n: !!(await d.n8n.status())?.connected })),
    sim(async () => { const [ia, ag] = await Promise.all([d.ai.status().catch(() => null), d.agents.status().catch(() => null)]); return { claude: !!(ia?.anthropic || ia?.anthropicLogin || ag?.some((x) => x.id === 'claude' && x.loggedIn)) }; }),
    sim(async () => { const s = (await d.accounts.status()) ?? {}; return Object.fromEntries(['google', 'microsoft', 'figma', 'whatsapp', 'slack', 'discord'].map((k) => [k, !!s[k]])); }),
  ]);
  // duas conferências ao mesmo tempo: vale a última pedida
  if (meu === vez) useFerramentas.setState({ ligadas: Object.assign({}, ...partes) as Ligadas, lidas: true });
}
/** Confere ao abrir, quando a janela volta ao foco (a pessoa entrou na conta em outra janela) e a cada 8 segundos. */
export function useConferirFerramentas(aberta: boolean) {
  useEffect(() => {
    if (!aberta || !ligacaoReal) return;
    const ver = () => void conferirFerramentas(), t = window.setInterval(ver, 8000);
    ver(); window.addEventListener('focus', ver);
    return () => { window.clearInterval(t); window.removeEventListener('focus', ver); };
  }, [aberta]);
}
