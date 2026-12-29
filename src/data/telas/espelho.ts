/**
 * O espelho de uma tela que está em outro lugar (APK Star): a imagem chega em quadros, e o mouse e o teclado voltam para ela.
 * Aqui ficam só as contas: onde o mouse caiu na tela de verdade, que tecla é aquela, e a fila que leva tudo na ordem.
 * Quem desenha e escuta a pessoa é components/telas/Remoto.tsx.
 */

/** Onde está a tela que se edita: um app no aparelho, ou a porta de depuração de um Chrome deste computador. */
export type OndeRemoto = { serial: string; soquete: string; pacote?: string; /** Como a pessoa conhece o aparelho. */ nome?: string } | { porta: number };
export const chaveRemota = (o: OndeRemoto) => ('porta' in o ? `porta:${o.porta}` : `${o.serial}|${o.pacote || o.soquete}`);

/** O tamanho da tela de lá. `topo`: a barra do navegador, em cima da página. `zoom`: quanto a página está reduzida ou ampliada nela. */
export type MedidaRemota = { w: number; h: number; topo: number; zoom: number };
export const MEDIDA_CELULAR: MedidaRemota = { w: 390, h: 844, topo: 0, zoom: 1 };
const entre = (v: unknown, min: number, max: number, senao: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : senao);
/** O que cada quadro conta sobre a tela. Vem de fora: o que não tem cara de medida fica como estava. */
export function medidaDe(m: unknown, antes: MedidaRemota): MedidaRemota {
  const x = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>, n = { w: entre(x.deviceWidth, 40, 10_000, antes.w), h: entre(x.deviceHeight, 40, 10_000, antes.h), topo: entre(x.offsetTop, 0, 1000, 0), zoom: entre(x.pageScaleFactor, 0.05, 20, 1) };
  return n.w === antes.w && n.h === antes.h && n.topo === antes.topo && Math.abs(n.zoom - antes.zoom) < 0.0005 ? antes : n;
}
/** Do ponto na janela do trama ao ponto na página de lá. Fora da caixa também vale: é a pessoa puxando para além da borda. */
export function pontoNaPagina(x: number, y: number, caixa: { left: number; top: number; width: number; height: number }, m: MedidaRemota): { x: number; y: number } {
  const certo = (n: number) => Math.round(n * 100) / 100;
  return { x: certo(((x - caixa.left) / (caixa.width || 1)) * m.w / m.zoom), y: certo((((y - caixa.top) / (caixa.height || 1)) * m.h - m.topo) / m.zoom) };
}

/* ---------- o teclado ---------- */
type Tecla = { key: string; code: string; keyCode: number; altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; repeat: boolean; location: number; /** AltGr, que o Windows conta como Ctrl e Alt juntos. */ altGr?: boolean };
export const modificadores = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0);
/** O que estes atalhos fazem num campo de texto. Sem isto, a tela de lá recebe a tecla e não faz nada. */
const NO_TEXTO: Record<string, string> = { a: 'selectAll', c: 'copy', x: 'cut', z: 'undo', y: 'redo' };
/** A tecla no jeito do protocolo. `sobe`: a pessoa soltou. */
export function teclaCdp(e: Tecla, sobe = false): Record<string, unknown> {
  const letra = e.altGr && e.key.length === 1, c = !letra && (e.ctrlKey || e.metaKey), base = { key: e.key, code: e.code, windowsVirtualKeyCode: e.keyCode, modifiers: letra ? 0 : modificadores(e), location: e.location };
  if (sobe) return { type: 'keyUp', ...base };
  const texto = c ? '' : e.key === 'Enter' ? '\r' : [...e.key].length === 1 && !(e.altKey && !letra) ? e.key : '', cmd = c && !e.altKey ? (e.shiftKey && e.key.toLowerCase() === 'z' ? 'redo' : NO_TEXTO[e.key.toLowerCase()]) : undefined;
  return { type: texto ? 'keyDown' : 'rawKeyDown', ...base, ...(texto ? { text: texto } : {}), ...(e.repeat ? { autoRepeat: true } : {}), ...(cmd ? { commands: [cmd] } : {}) };
}

/* ---------- a fila ---------- */
type Pedido = { metodo: string; params: Record<string, unknown> };
/** O mouse anda mais rápido do que a tela responde: dois movimentos seguidos viram um, e duas voltas da roda se somam. */
function juntar(a: Pedido | undefined, b: Pedido): boolean {
  if (!a || a.metodo !== 'Input.dispatchMouseEvent' || b.metodo !== a.metodo || a.params.type !== b.params.type || a.params.modifiers !== b.params.modifiers || a.params.buttons !== b.params.buttons) return false;
  if (b.params.type === 'mouseMoved') { a.params = b.params; return true; }
  if (b.params.type === 'mouseWheel') { a.params = { ...b.params, deltaX: Number(a.params.deltaX) + Number(b.params.deltaX), deltaY: Number(a.params.deltaY) + Number(b.params.deltaY) }; return true; }
  return false;
}
export type Fila = { por: (metodo: string, params: Record<string, unknown>) => void; parar: () => void };
/**
 * Um pedido por vez, na ordem em que a pessoa fez: soltar o botão não pode chegar antes de apertar. Um pedido que não responde
 * (o app abriu um aviso e está parado nele) não prende os outros para sempre.
 */
export function filaDeEntrada(enviar: (metodo: string, params: Record<string, unknown>) => Promise<unknown>, prazo = 2500): Fila {
  const fila: Pedido[] = []; let indo = false, fim = false;
  const anda = async () => {
    if (indo) return; indo = true;
    for (let p = fila.shift(); p && !fim; p = fila.shift()) { let r: ReturnType<typeof setTimeout> | undefined; const { metodo, params } = p; await Promise.race([enviar(metodo, params).catch(() => undefined), new Promise((f) => { r = setTimeout(f, prazo); })]); clearTimeout(r); }
    indo = false;
  };
  return { por: (metodo, params) => { if (fim) return; const b = { metodo, params }; if (!juntar(fila[fila.length - 1], b)) fila.push(b); if (fila.length > 400) fila.splice(0, fila.length - 400); void anda(); }, parar: () => { fim = true; fila.length = 0; } };
}

/** Um endereço da rede da casa ou do escritório: o celular abre o projeto por ele. Só vale depois que a pessoa diz que é o dela. */
export function daRedeDeCasa(url: string): boolean {
  try { const u = new URL(url), n = u.hostname.split('.').map(Number); if (!/^https?:$/.test(u.protocol) || u.username || u.password) return false; if (/^[a-z0-9-]+\.local$/i.test(u.hostname)) return true;
    return /^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) && (n[0] === 10 || (n[0] === 192 && n[1] === 168) || (n[0] === 172 && n[1] >= 16 && n[1] <= 31)); } catch { return false; }
}
/**
 * O comando que abre um Chrome pronto para o trama, numa pasta de perfil só para isso. No Windows o Chrome não está no caminho
 * dos programas, e quem acha ele é o `start`; com o `cmd /c` na frente, a linha vale na janela Executar, no Prompt e no
 * PowerShell. A última opção: sem ela, o Chrome do Windows para de desenhar quando outra janela fica por cima dele.
 */
export function comandoDoChrome(sistema: string, porta = 9222): string {
  const op = (pasta: string) => `--remote-debugging-port=${porta} --user-data-dir=${pasta} --disable-backgrounding-occluded-windows`;
  return sistema === 'win32' ? `cmd /c start chrome ${op('"%TEMP%\\trama-chrome"')}` : sistema === 'darwin' ? `open -na "Google Chrome" --args ${op('"$HOME/.trama-chrome"')}` : `google-chrome ${op('"$HOME/.trama-chrome"')}`;
}
/** A porta que a pessoa escreveu: "9222", ou um endereço deste computador que termina nela. */
export function lerPorta(t: string): number {
  const m = /^\s*(?:(?:https?:\/\/)?(?:localhost|127\.0\.0\.1):)?(\d{2,5})\/?\s*$/i.exec(t), n = Number(m?.[1] ?? 0); return n > 0 && n < 65536 ? n : 0;
}
