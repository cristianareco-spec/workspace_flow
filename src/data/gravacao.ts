import type { PersistStorage, StorageValue } from 'zustand/middleware';

/**
 * 0.40: grava sem travar. Várias mudanças seguidas (arrastar, digitar) viram uma gravação só, meio segundo
 * depois, quando o computador está livre; o texto do estado inteiro só é montado nessa hora.
 * Ao fechar ou trocar de aba, grava na hora (no app, esperando o arquivo ser escrito).
 */
/** Grava na hora o que está esperando (antes de uma cópia manual, por exemplo). */
const pendentes = new Set<() => void>();
export function gravarPendentes() { pendentes.forEach((f) => f()); }

/** 0.41: quem ouve fica sabendo quando a gravação falha (navegador sem espaço) e quando volta. Enquanto falhar, avisa de novo a cada minuto. */
let ouvinte: ((r: 'falhou' | 'voltou') => void) | null = null, falhou = 0;
export const aoGravar = (f: typeof ouvinte) => { ouvinte = f; };
function resultado(deu: boolean) {
  if (deu) { if (falhou) { falhou = 0; ouvinte?.('voltou'); } return; }
  if (falhou && Date.now() - falhou < 60_000) return;
  falhou = Date.now(); ouvinte?.('falhou');
}

export function gravacaoAdiada<S>(base: PersistStorage<S>, gravarJa?: (json: string) => void, espera = 500): PersistStorage<S> {
  let valor: StorageValue<S> | null = null, nome = '', t: ReturnType<typeof setTimeout> | undefined;
  const agora = (final = false) => {
    if (t) { clearTimeout(t); t = undefined; }
    if (!valor) return;
    const v = valor; valor = null;
    if (final && gravarJa) { try { gravarJa(JSON.stringify(v)); return; } catch { /* cai no normal */ } }
    // Sem espaço, o navegador recusa. O que não coube continua esperando a próxima vez.
    const ruim = () => { valor ??= v; resultado(false); };
    try { const r: unknown = base.setItem(nome, v); if (r instanceof Promise) r.then(() => resultado(true), ruim); else resultado(true); } catch { ruim(); }
  };
  pendentes.add(() => agora(true));
  if (typeof window !== 'undefined') {
    // 'trama:gravar' grava na hora (usado antes de ler o que está salvo, como nos testes)
    window.addEventListener('trama:gravar', () => agora());
    window.addEventListener('pagehide', () => agora(true));
    window.addEventListener('beforeunload', () => agora(true));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') agora(); });
  }
  return {
    getItem: (n) => base.getItem(n),
    removeItem: (n) => { valor = null; return base.removeItem(n); },
    setItem: (n, v) => {
      nome = n; valor = v;
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        const ric = (globalThis as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
        if (ric) ric(() => agora(), { timeout: 1000 }); else agora();
      }, espera);
    },
  };
}

