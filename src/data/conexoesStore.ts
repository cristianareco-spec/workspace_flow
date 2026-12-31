/** O que está ligado nas Conexões da IA (0.49). No navegador, um exemplo, sempre identificado como exemplo. */
import { create } from 'zustand';
import { desktop } from '../platform';
import type { EstadoCx, NivelCx } from './conexoes';

const VAZIO: EstadoCx = { ligadas: {}, ligando: {}, proprias: [] }, sim = { chat: true, frota: true };
const EXEMPLO = (): EstadoCx => ({ ligando: {}, proprias: [], ligadas: {
  vercel: { estado: 'ligada', nome: 'Vercel', jeito: 'conta', nivel: 'perguntar', usa: { ...sim }, ferramentas: { le: 12, muda: 3, grave: 1, aberta: 1 }, quando: Date.now() - 864e5, provou: 'list_teams' },
  supabase: { estado: 'ligada', nome: 'Supabase', jeito: 'conta', nivel: 'ler', usa: { ...sim }, ferramentas: { le: 14, muda: 6, grave: 5, aberta: 1 }, quando: Date.now() - 2 * 864e5, provou: 'list_projects' },
  sentry: { estado: 'entrar', nome: 'Sentry', jeito: 'conta', nivel: 'ler', usa: { chat: true, frota: false }, ferramentas: { le: 9, muda: 2, grave: 0, aberta: 0 }, quando: Date.now() - 40 * 864e5 },
} });
export const cxReal = !!desktop?.conexoes;
export const useConexoes = create<{ e: EstadoCx; lido: boolean }>(() => ({ e: cxReal ? VAZIO : EXEMPLO(), lido: !cxReal }));
let ouvindo = false;
export function ouvirConexoes() {
  if (!cxReal || ouvindo) return; ouvindo = true; const c = desktop!.conexoes!; let veio = false;
  c.onMudou((e) => { veio = true; useConexoes.setState({ e, lido: true }); });
  void c.estado().then((e) => { if (!veio) useConexoes.setState({ e, lido: true }); }).catch(() => { ouvindo = false; });
}
/** Na versão web dá para experimentar o nível e quem usa, sem ligar nada de verdade. */
export const noExemplo = (id: string, p: { nivel?: NivelCx; usa?: { chat: boolean; frota: boolean } }) => { if (cxReal) return; const { e } = useConexoes.getState(), l = e.ligadas[id]; if (l) useConexoes.setState({ e: { ...e, ligadas: { ...e.ligadas, [id]: { ...l, ...p } } } }); };
