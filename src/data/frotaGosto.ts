/**
 * As escolhas da pessoa nos cartões de tarefa da Frota (0.42.1): o tamanho da letra e por onde ela acompanha o agente
 * enquanto ele trabalha. Valem para todos os cartões e ficam guardadas no computador.
 * A letra vira um atributo na raiz da página (data-fr-letra), e o CSS multiplica os tamanhos (frota-conversa.css).
 */
import { create } from 'zustand';
import { CHAVE_ACOMPANHAR, lerAcompanhar, type Acompanhar } from './frotaFala';
import { CHAVE_LETRA, lerLetra, type LetraId } from './frotaLetra';

const ler = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
const naRaiz = (l: LetraId) => { if (typeof document === 'undefined') return; if (l === 'normal') delete document.documentElement.dataset.frLetra; else document.documentElement.dataset.frLetra = l; };

export const useGosto = create<{ letra: LetraId; acompanhar: Acompanhar; porLetra: (l: LetraId) => void; porAcompanhar: (a: Acompanhar) => void }>((set) => ({
  letra: lerLetra(ler(CHAVE_LETRA)), acompanhar: lerAcompanhar(ler(CHAVE_ACOMPANHAR)),
  porLetra: (letra) => { guardar(CHAVE_LETRA, letra); naRaiz(letra); set({ letra }); },
  porAcompanhar: (acompanhar) => { guardar(CHAVE_ACOMPANHAR, acompanhar); set({ acompanhar }); },
}));
naRaiz(useGosto.getState().letra);
