/** Abertura do app: o chão de gradiente brilha embaixo (o mesmo da tela de carga do index.html), o logo trama
 *  entra no meio da tela (letras sobem, o ponto cai e quica) e a tela some sozinha.
 *  Não bloqueia cliques e respeita "reduzir movimento" (aí só aparece e some).
 *
 *  Correção 0.37: o relógio da animação contava a partir da carga do código. No app instalado a janela
 *  só aparece depois da primeira pintura (ready-to-show) e, com muitos dados, o primeiro desenho demora:
 *  a animação já tinha acabado quando a janela aparecia. Agora ela só começa com a janela visível. */
import { useEffect, useState } from 'react';
import { TramaLogo } from './TramaLogo';
import { GradienteChao } from './agentes/GradienteChao';

/** A tela de entrada já faz o papel de abertura: se ela apareceu nesta carga, a abertura não toca de novo. */
export const palco = { visto: false };
/** Tempo do logo na tela, contado a partir de quando a janela fica visível. */
export const ABERTURA = { sai: 1500, fim: 1950 } as const;

/** Chama `cb` quando a janela está visível e já pintou um quadro (dois requestAnimationFrame).
 *  Janela escondida não roda requestAnimationFrame; por isso espera o visibilitychange. */
export function quandoVisivel(cb: () => void): () => void {
  let vivo = true;
  let r1 = 0, r2 = 0;
  const pinta = () => { r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => { if (vivo) cb(); }); }); };
  const vis = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', vis); pinta(); } };
  if (document.visibilityState === 'visible') pinta(); else document.addEventListener('visibilitychange', vis);
  return () => { vivo = false; cancelAnimationFrame(r1); cancelAnimationFrame(r2); document.removeEventListener('visibilitychange', vis); };
}

/** true quando a janela já está visível e pintada (para começar animações de entrada na hora certa). */
export function useVisivel(): boolean {
  const [v, setV] = useState(false);
  useEffect(() => quandoVisivel(() => setV(true)), []);
  return v;
}

/** Tira a tela de carga estática do index.html (#carga), com um fade curto. */
export function tirarCarga() {
  const el = document.getElementById('carga');
  if (!el || el.dataset.saindo) return;
  el.dataset.saindo = '1';
  el.style.transition = 'opacity 260ms ease';
  el.style.opacity = '0';
  window.setTimeout(() => el.remove(), 300);
}

/** Uma abertura por carga do app: entrar e sair da conta não repete. */
let tocou = false;

export function Abertura() {
  const [fase, setFase] = useState<'espera' | 'entra' | 'sai' | 'fim'>(() => (palco.visto || tocou ? 'fim' : 'espera'));
  useEffect(() => {
    if (fase !== 'espera') { if (fase === 'fim') tirarCarga(); return; }
    tocou = true;
    const timers: number[] = [];
    // Rede de segurança: se a janela nunca ficar visível (minimizada ao abrir), a abertura não fica presa.
    timers.push(window.setTimeout(() => setFase('fim'), 9000));
    const para = quandoVisivel(() => {
      tirarCarga();
      setFase('entra');
      timers.push(window.setTimeout(() => setFase('sai'), ABERTURA.sai));
      timers.push(window.setTimeout(() => setFase('fim'), ABERTURA.fim));
    });
    return () => { para(); timers.forEach((t) => window.clearTimeout(t)); };
  }, []);
  if (fase === 'fim') return null;
  return (
    <div className={`abertura${fase === 'sai' ? ' trama-fade-out' : ''}`} aria-hidden="true" data-fase={fase}>
      <GradienteChao className="abertura-chao" />
      <div className="abertura-logo">{fase === 'espera' ? <span style={{ display: 'block', height: 76 }} /> : <TramaLogo anim="intro" height={76} />}</div>
    </div>
  );
}
