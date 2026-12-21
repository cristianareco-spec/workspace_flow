/** 0.40: modo leve (Ajustes → Desempenho) e o aviso de memória alta que vem do app. */
import { create } from 'zustand';
import { desktop } from '../platform';
import { modoLeveLigado, memoriaDoComputador, type EscolhaLeve } from './leveza';

const CHAVE = 'trama-leve';
const lida = (): EscolhaLeve => { try { const v = localStorage.getItem(CHAVE); return v === 'sempre' || v === 'nunca' ? v : 'auto'; } catch { return 'auto'; } };
const marcar = (leve: boolean) => { try { document.documentElement.classList.toggle('leve', leve); } catch { /* sem documento */ } };

export const useModoLeve = create<{ escolha: EscolhaLeve; leve: boolean; memoriaAlta: boolean; escolher: (e: EscolhaLeve) => void; setMemoriaAlta: (v: boolean) => void }>((set) => {
  const escolha = lida();
  const leve = modoLeveLigado(escolha);
  marcar(leve);
  return {
    escolha, leve, memoriaAlta: false,
    escolher: (e) => { try { localStorage.setItem(CHAVE, e); } catch { /* sem espaço */ } const l = modoLeveLigado(e); marcar(l); set({ escolha: e, leve: l }); },
    setMemoriaAlta: (v) => set((s) => (s.memoriaAlta === v ? s : { memoriaAlta: v })),
  };
});
desktop?.memoria?.onAlta((v) => useModoLeve.getState().setMemoriaAlta(v));
export const memoriaGB = memoriaDoComputador;
