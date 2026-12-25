/** O pedaço do `<webview>` do app que muda de endereço. */
type PaginaDentro = { isConnected: boolean; loadURL: (url: string) => Promise<void> };
const esperando = new WeakMap<PaginaDentro, ReturnType<typeof setTimeout>>();

/**
 * Leva uma página embutida para outro endereço, mesmo que ela ainda esteja nascendo.
 *
 * Até a página ter um número, o Electron responde a `loadURL` com um erro na hora, antes de devolver a promessa: um
 * `.catch` não pega. Dentro de um efeito do React, esse erro derruba o app inteiro. Aqui o pedido espera a página aceitar,
 * e um pedido novo vale no lugar do que estava esperando.
 */
export function levar(w: PaginaDentro, url: string) {
  clearTimeout(esperando.get(w)); esperando.delete(w);
  const vai = (pausa: number) => {
    esperando.delete(w);
    try { void w.loadURL(url).catch(() => undefined); }
    catch { if (w.isConnected) esperando.set(w, setTimeout(vai, pausa, Math.min(pausa * 2, 1000))); }
  };
  vai(40);
}
