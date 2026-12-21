import type { PersistStorage, StorageValue } from 'zustand/middleware';

/**
 * 0.40: grava sem travar. Várias mudanças seguidas (arrastar, digitar) viram uma gravação só, meio segundo
 * depois, quando o computador está livre; o texto do estado inteiro só é montado nessa hora.
 * Ao fechar ou trocar de aba, grava na hora (no app, esperando o arquivo ser escrito).
 */
/** Grava na hora o que está esperando (antes de uma cópia manual, por exemplo). */
const pendentes = new Set<() => void>();
export function gravarPendentes() { pendentes.forEach((f) => f()); }

export function gravacaoAdiada<S>(base: PersistStorage<S>, gravarJa?: (json: string) => void, espera = 500): PersistStorage<S> {
  let valor: StorageValue<S> | null = null, nome = '', t: ReturnType<typeof setTimeout> | undefined;
  const agora = (final = false) => {
    if (t) { clearTimeout(t); t = undefined; }
    if (!valor) return;
    const v = valor; valor = null;
    if (final && gravarJa) { try { gravarJa(JSON.stringify(v)); return; } catch { /* cai no normal */ } }
    void base.setItem(nome, v);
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

