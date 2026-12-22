/**
 * Dispara os rituais (0.42) enquanto o trama está aberto. As regras de quando e se pode estão em data/rituais.ts;
 * aqui só se olha o mundo, chama o mutirão e anota o que foi feito, tudo no mesmo instante: se o app fechar logo
 * depois, ou os dois ficaram guardados ou nenhum.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { useAvisos } from '../components/Avisos';
import { recusaDoPlano } from '../data/plano';
import { todasAsReceitas } from '../data/receitas';
import { anotarRitual, contextoDo, olharRituais, type Mundo } from '../data/rituais';
import { useTrama } from '../data/store';
import { chamarMutirao, usarReceita } from './mutirao';

/** Por que cada ritual está esperando agora (a tela mostra). */
export const useRituais = create<{ esperando: Record<string, string> }>(() => ({ esperando: {} }));

export function mundoDosRituais(agora = Date.now()): Mundo {
  const st = useTrama.getState();
  return { agora, boards: st.boards as Mundo['boards'], espacos: st.spaces.filter((s) => !s.arquivado).map((s) => s.id), trabalhos: st.trabalhos, novelos: st.novelos, receitas: todasAsReceitas(st.receitas), pessoa: (id) => st.people[id]?.name ?? id };
}

/** Olha os rituais ligados uma vez. Chamar a mais não faz mal: cada acontecimento só vale uma vez. */
export function passarRituais(agora = Date.now()): void {
  const st = useTrama.getState();
  if (!st.rituais.some((r) => r.ligado) || recusaDoPlano('novelos')) return;
  const p = olharRituais(st.rituais, mundoDosRituais(agora));
  const ritual = (id: string) => useTrama.getState().rituais.find((r) => r.id === id);
  const conta = (id: string, x: Omit<Parameters<typeof anotarRitual>[1], 'agora'>) => { const r = ritual(id); if (r) useTrama.getState().contarRitual(anotarRitual(r, { ...x, agora })); };
  const avisa = (id: string, texto: string) => useAvisos.getState().push({ svc: 'trama', title: `${ritual(id)?.nome ?? 'Um ritual'} não rodou`, body: texto.slice(0, 200), rota: '/novelos', tone: 'erro' });
  for (const x of p.pular) { conta(x.ritual, x); if (x.o === 'não deu') avisa(x.ritual, x.texto); }
  for (const d of p.comecar) {
    const r = ritual(d.ritual)!, valores = 'receita' in d ? d.valores : {};
    const comum = { espaco: r.espaco, ritual: r.id, contexto: contextoDo(d) };
    const c = 'receita' in d ? usarReceita(d.receita, { ...comum, valores, aprovado: d.aprovado }) : chamarMutirao({ ...comum, objetivo: d.objetivo, lider: d.lider, participantes: d.participantes, fiscal: d.fiscal, orcamento: d.orcamento });
    conta(r.id, { k: d.k, em: d.em, o: c.ok ? 'começou' : 'não deu', texto: c.ok ? d.texto : `${d.texto}. ${c.motivo}`, ...(c.ok ? { trabalho: c.id } : {}) });
    if (!c.ok) avisa(r.id, c.motivo);
  }
  if (JSON.stringify(p.esperando) !== JSON.stringify(useRituais.getState().esperando)) useRituais.setState({ esperando: p.esperando });
}

const CALMA = 1500, RELOGIO = 30_000, AO_ABRIR = 8000;
/** Liga os rituais: olha quando o quadro ou os trabalhos mudam (com calma, para não olhar a cada arrastada) e a cada meio minuto. */
export function useRituaisLigados() {
  useEffect(() => {
    let t = 0, pronto = false;
    const olhar = () => { t = 0; try { passarRituais(); } catch { /* um ritual ruim não derruba o app */ } };
    // Ao abrir, dá tempo de o quadro e os trabalhos do meio se ajeitarem.
    const t0 = window.setTimeout(() => { pronto = true; olhar(); }, AO_ABRIR);
    const relogio = window.setInterval(() => { if (pronto) olhar(); }, RELOGIO);
    const solta = useTrama.subscribe((s, a) => {
      if (!pronto || t || !s.rituais.some((r) => r.ligado)) return;
      if (s.boards !== a.boards || s.trabalhos !== a.trabalhos || s.rituais !== a.rituais || s.receitas !== a.receitas) t = window.setTimeout(olhar, CALMA);
    });
    return () => { window.clearTimeout(t0); window.clearTimeout(t); window.clearInterval(relogio); solta(); };
  }, []);
}
