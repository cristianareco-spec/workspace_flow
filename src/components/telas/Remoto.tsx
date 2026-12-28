/**
 * A tela que está em outro lugar, dentro do Editor de telas (APK Star): o app no aparelho da pessoa, ou um Chrome deste
 * computador. A imagem dela aparece aqui, e o mouse e o teclado vão para lá. Quem mexe no código é a mesma sessão da página
 * de dentro do trama (Quadro.tsx); a ligação é de data/telas/paginaRemota.ts.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { desktop } from '../../platform';
import { daRedeDeCasa, filaDeEntrada, MEDIDA_CELULAR, medidaDe, modificadores, pontoNaPagina, teclaCdp, chaveRemota, type Fila, type MedidaRemota, type OndeRemoto } from '../../data/telas/espelho';
import { canalDaPonte, enderecoDoProjeto, ligarRemota, type Remota } from '../../data/telas/paginaRemota';
import type { Sessao } from '../../data/telas/sessao';
import { fraseStar } from '../star/loja';
import { enderecoGuardado } from './guardado';

const star = desktop?.star;
type Tela = { sessao: string; url: string; titulo: string };
/** `muda`: o app está atrás de outro ou a tela apagou. `aviso`: ele abriu uma caixa de aviso e espera resposta. */
export type Situacao = { muda: boolean; aviso: boolean };
type Estado = Situacao & {
  /** `caiu`: já esteve ligada. O que não foi salvo continua na sessão. */ fase: 'ligando' | 'ligada' | 'caiu' | 'falhou'; erro: string; sessao: string; url: string;
  /** Já apareceu alguma vez: a última imagem fica à vista enquanto a ligação volta. */ jaLigou: boolean; /** O endereço de fora do projeto em que ela está. */ fora: string; /** O endereço do projeto não abriu lá. */ calada: boolean; m: MedidaRemota;
};
const COMECO: Estado = { fase: 'ligando', erro: '', sessao: '', url: '', jaLigou: false, fora: '', calada: false, muda: false, aviso: false, m: MEDIDA_CELULAR };

/** Uma sessão só larga uma tela e pega outra na ordem: sair de uma no meio da entrada da próxima tiraria o editor das duas. */
const VEZ = new WeakMap<Sessao, Promise<unknown>>();
function naVez<T>(s: Sessao, f: () => Promise<T>): Promise<T> { const p = (VEZ.get(s) ?? Promise.resolve()).then(f, f); VEZ.set(s, p.catch(() => undefined)); return p; }
/** O app que abriu de novo no aparelho atende em outro lugar: vale o do mesmo pacote. */
async function ligarOnde(o: OndeRemoto): Promise<Tela> {
  if (!star) throw new Error('A edição ao vivo não veio nesta versão do app. Atualize o trama.'); if ('porta' in o) return star.ligarTela({ porta: o.porta });
  try { return await star.ligarTela({ serial: o.serial, soquete: o.soquete }); }
  catch (e) { const novo = o.pacote ? (await star.telas(o.serial).catch(() => [])).find((x) => x.pacote === o.pacote && x.soquete !== o.soquete) : undefined; if (!novo) throw e; return star.ligarTela({ serial: o.serial, soquete: novo.soquete }); }
}

export type TelaRemota = Estado & { onde: OndeRemoto; chrome: boolean; ligar: () => void; /** Leva a tela para um endereço do projeto. */ ir: (url: string) => void; /** Para onde voltar, quando ela saiu do projeto. */ casa: string; /** O endereço de fora é da rede da pessoa: pode ser o projeto dela. */ daRede: boolean; sobre: (x: Partial<Estado>) => void };
/** Mantém a ligação enquanto a janela existe. Trocar de vista na Frota desliga, e voltar liga de novo com o mesmo trabalho. */
export function useTelaRemota(s: Sessao, onde: OndeRemoto, origens: string[], root: string): TelaRemota {
  const [x, setX] = useState<Estado>(COMECO), sobre = useCallback((p: Partial<Estado>) => setX((a) => (Object.entries(p).every(([k, v]) => a[k as keyof Estado] === v) ? a : { ...a, ...p })), []);
  const [vez, setVez] = useState(0), viva = useRef<Remota | null>(null), ultima = useRef(''), alvo = useRef(onde); alvo.current = onde;
  const chave = chaveRemota(onde), permitidas = origens.join('\n');
  useEffect(() => {
    let vale = true, tela: Tela | null = null, remota: Remota | null = null; const origensDaqui = permitidas ? permitidas.split('\n') : []; sobre({ fase: 'ligando', erro: '', calada: false, muda: false, aviso: false });
    naVez(s, async () => {
      if (!vale) return; const t = await ligarOnde(alvo.current); if (!vale) { void star?.desligarTela(t.sessao).catch(() => undefined); return; } tela = t;
      const diz = (p: Partial<Estado>) => { if (vale) sobre(p); };
      remota = ligarRemota(s, canalDaPonte(star!, t), {
        origens: origensDaqui, aoNavegar: (url) => { ultima.current = url; diz({ url, fora: '', calada: false }); }, aoFora: (fora) => diz({ fora, calada: false }),
        aoFalhar: () => diz({ calada: true }), aoCair: () => { viva.current = null; diz({ fase: 'caiu', erro: '', sessao: '' }); },
      });
      viva.current = remota; const dentro = !!enderecoDoProjeto(t.url, origensDaqui); if (dentro) ultima.current = t.url;
      sobre({ fase: 'ligada', sessao: t.sessao, url: t.url, fora: dentro ? '' : t.url || 'about:blank', jaLigou: true });
    }).catch((e) => { if (vale) setX((a) => ({ ...a, fase: a.jaLigou ? 'caiu' : 'falhou', erro: fraseStar(e, 'ligar na tela'), sessao: '' })); });
    // a camada do editor sai da tela antes de a ligação fechar: senão ela ficaria lá, por cima do app
    return () => { vale = false; viva.current = null; void naVez(s, async () => { await remota?.desligar(); if (tela) await star?.desligarTela(tela.sessao).catch(() => undefined); }); };
  }, [s, chave, permitidas, vez, sobre]);
  const ligar = useCallback(() => setVez((n) => n + 1), []), chrome = 'porta' in onde;
  // o endereço guardado do projeto é deste computador: só o Chrome daqui chega nele
  const casa = ultima.current || (chrome ? enderecoDoProjeto(enderecoGuardado(root)) : '');
  const ir = useCallback((url: string) => { const r = viva.current; if (!r) { ligar(); return; } void r.ir(url).then((foi) => { if (!foi && viva.current === r) ligar(); }); }, [ligar]);
  return { ...x, onde, chrome, ligar, ir, casa, daRede: !!x.fora && daRedeDeCasa(x.fora), sobre };
}

/* ---------- a imagem ---------- */
const bytes = (b64: string) => { const t = atob(b64), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
type Quadrinho = { data: string; metadata: unknown; sessionId: number };
type Props = { s: Sessao; r: TelaRemota; /** O tamanho em que ela aparece aqui. */ w: number; h: number; /** O maior lugar que a janela dá, para a imagem não vir maior nem menor do que precisa. */ cabe: { w: number; h: number }; modo: 'editar' | 'usar'; escrevendo: boolean; /** O tamanho que a pessoa pediu para a página do Chrome. Nulo: o da janela dele. */ tamanho: { w: number; h: number } | null };
export function QuadroRemoto({ s, r, w, h, cabe, modo, escrevendo, tamanho }: Props) {
  const { sessao, sobre } = r, tela = useRef<HTMLCanvasElement>(null), caixa = useRef<HTMLDivElement>(null), campo = useRef<HTMLTextAreaElement>(null), fila = useRef<Fila | null>(null), medida = useRef(r.m); medida.current = r.m;
  const [visivel, setVisivel] = useState(() => !document.hidden);
  useEffect(() => { const f = () => setVisivel(!document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  useEffect(() => { if (!sessao || !star) return; const f = filaDeEntrada((m, p) => star.enviarTela(sessao, m, p)); fila.current = f; return () => { f.parar(); fila.current = null; }; }, [sessao]);

  // a página do Chrome no tamanho pedido. Ao desligar, o Chrome volta sozinho ao tamanho da janela dele
  const tw = tamanho?.w ?? 0, th = tamanho?.h ?? 0, mexeu = useRef('');
  useEffect(() => { if (!sessao || !star || (!tw && mexeu.current !== sessao)) return; mexeu.current = sessao; void star.enviarTela(sessao, 'Emulation.setDeviceMetricsOverride', { width: tw, height: th, deviceScaleFactor: 0, mobile: !!tw }).catch(() => undefined); }, [sessao, tw, th]);

  // em passos: arrastar o canto da janela não pede uma transmissão nova a cada ponto
  const passo = (n: number) => Math.max(320, Math.ceil((n * (window.devicePixelRatio || 1)) / 160) * 160), maxW = passo(cabe.w), maxH = passo(cabe.h);
  /** Parar uma transmissão e começar outra vão um depois do outro: chegando trocados, a nova pararia e a imagem congelava. */
  const transmissao = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (!sessao || !star || !visivel) return; const p = star; let vale = true, novo: Quadrinho | null = null, desenhando = false, relogio = 0, denovo = 0;
    const recebi = (q: Quadrinho) => { void p.enviarTela(sessao, 'Page.screencastFrameAck', { sessionId: q.sessionId }).catch(() => undefined); };
    /** Só o mais novo interessa. A tela de lá só manda outro depois do recibo: ela não corre na frente de quem desenha. */
    const desenhar = async () => {
      if (desenhando) return; desenhando = true;
      while (novo && vale) {
        const q = novo; novo = null;
        try { const img = await createImageBitmap(new Blob([bytes(q.data)], { type: 'image/jpeg' })), c = tela.current; if (c && vale) { if (c.width !== img.width || c.height !== img.height) { c.width = img.width; c.height = img.height; } c.getContext('2d')?.drawImage(img, 0, 0); sobre({ m: medidaDe(q.metadata, medida.current), muda: false }); } img.close(); } catch { /* um quadro estragado: vale o próximo */ }
        recebi(q);
      }
      desenhando = false;
    };
    const solta = p.aoAviso((a) => {
      if (a.tipo !== 'cdp' || a.sessao !== sessao) return;
      if (a.metodo === 'Page.screencastFrame') { window.clearTimeout(relogio); if (novo) recebi(novo); novo = a.params as Quadrinho; void desenhar(); }
      else if (a.metodo === 'Page.screencastVisibilityChanged') sobre({ muda: a.params?.visible === false });
      else if (a.metodo === 'Page.javascriptDialogOpening') sobre({ aviso: true }); else if (a.metodo === 'Page.javascriptDialogClosed') sobre({ aviso: false });
    });
    const naFila = (f: () => Promise<unknown>) => { transmissao.current = transmissao.current.then(f).catch(() => undefined); };
    const comeca = (n: number) => naFila(async () => {
      if (!vale) return; relogio = relogio || window.setTimeout(() => sobre({ muda: true }), 5000);
      try { await p.enviarTela(sessao, 'Page.startScreencast', { format: 'jpeg', quality: 86, maxWidth: maxW, maxHeight: maxH, everyNthFrame: 1 }); } catch { if (vale && n < 4) denovo = window.setTimeout(() => comeca(n + 1), 300); }
    });
    comeca(0);
    return () => { vale = false; window.clearTimeout(relogio); window.clearTimeout(denovo); solta(); naFila(() => p.enviarTela(sessao, 'Page.stopScreencast')); };
  }, [sessao, visivel, maxW, maxH, sobre]);

  /* ---------- o mouse ---------- */
  const mouse = useCallback((type: string, e: { clientX: number; clientY: number; altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }, o: Record<string, unknown> = {}) => {
    const b = caixa.current?.getBoundingClientRect(); if (!b) return; fila.current?.por('Input.dispatchMouseEvent', { type, ...pontoNaPagina(e.clientX, e.clientY, b, medida.current), modifiers: modificadores(e), button: 'none', buttons: 0, pointerType: 'mouse', ...o });
  }, []);
  /** Quem chegou pelo Tab precisa ver que o teclado está na tela. Quem clicou já sabe. */
  const [anel, setAnel] = useState(false), porMouse = useRef(false);
  const apertado = useRef<(() => void) | null>(null); useEffect(() => () => apertado.current?.(), []);
  const aperta = (e: React.MouseEvent) => {
    if (e.button) return; e.preventDefault(); porMouse.current = true; campo.current?.focus({ preventScroll: true }); porMouse.current = false; setAnel(false); const clickCount = Math.max(1, Math.min(3, e.detail)); mouse('mousePressed', e, { button: 'left', buttons: 1, clickCount });
    // com o botão apertado, o puxão continua por cima do painel, do código e para fora da janela
    const anda = (m: MouseEvent) => { if (!(m.buttons & 1)) solta(m); else mouse('mouseMoved', m, { button: 'left', buttons: 1 }); }, solta = (m: MouseEvent) => { if (m.type === 'mouseup' && m.button) return; largar(); mouse('mouseReleased', m, { button: 'left', clickCount }); };
    const largar = () => { window.removeEventListener('mousemove', anda, true); window.removeEventListener('mouseup', solta, true); apertado.current = null; }; apertado.current?.(); apertado.current = largar; window.addEventListener('mousemove', anda, true); window.addEventListener('mouseup', solta, true);
  };
  useEffect(() => {
    const c = caixa.current; if (!c) return; const roda = (e: WheelEvent) => { e.preventDefault(); const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; mouse('mouseWheel', e, { deltaX: e.deltaX * k, deltaY: e.deltaY * k }); };
    c.addEventListener('wheel', roda, { passive: false }); return () => c.removeEventListener('wheel', roda);
  }, [mouse]);

  /* ---------- o teclado ---------- */
  // as letras com acento chegam prontas pelo campo escondido: é ele que o teclado do computador conhece
  const texto = (t: string) => { if (t) fila.current?.por('Input.insertText', { text: t }); }, limpa = () => { if (campo.current) campo.current.value = ''; };
  const deixa = (e: React.KeyboardEvent) => e.nativeEvent.isComposing || e.keyCode === 229 || e.key === 'Dead' || e.key === 'Process' || /^F\d+$/.test(e.key) || ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'v') || (e.key === 'Tab' && modo === 'editar' && !escrevendo);
  const desce = (e: React.KeyboardEvent) => {
    if (e.key === 'F6') { e.preventDefault(); caixa.current?.closest<HTMLElement>('.tl')?.focus(); return; } if (deixa(e)) return; e.preventDefault(); const c = e.ctrlKey || e.metaKey, l = e.key.toLowerCase();
    // gravar, desfazer e refazer: o trama atende direto, como na página de dentro dele
    if (modo === 'editar' && !escrevendo && c && !e.altKey && /^[zys]$/.test(l)) { void s.atalho(l === 's' ? 'salvar' : l === 'y' || e.shiftKey ? 'refazer' : 'desfazer'); return; }
    fila.current?.por('Input.dispatchKeyEvent', teclaCdp(tecla(e)));
  };
  const sobe = (e: React.KeyboardEvent) => { if (deixa(e) || e.key === 'F6') return; e.preventDefault(); fila.current?.por('Input.dispatchKeyEvent', teclaCdp(tecla(e), true)); };

  // a medida só muda de verdade depois de desenhar: a sessão precisa saber quanto a página está reduzida aqui
  const escala = (w / r.m.w) * r.m.zoom; useLayoutEffect(() => { s.escala(escala); }, [s, escala]);
  const parada = r.fase !== 'ligada' || r.muda;
  return (
    <div ref={caixa} className={`tl-espelho${parada ? ' parada' : ''}${anel ? ' anel' : ''}`} style={{ width: w, height: h }} onMouseDown={aperta} onMouseMove={(e) => { if (!e.buttons) mouse('mouseMoved', e); }} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={tela} aria-hidden />
      <textarea ref={campo} aria-label="A tela do app. O que você digita vai para ela. F6 sai." autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} tabIndex={0} onKeyDown={desce} onKeyUp={sobe} onFocus={() => setAnel(!porMouse.current)} onBlur={() => setAnel(false)}
        onPaste={(e) => { e.preventDefault(); texto(e.clipboardData.getData('text/plain').slice(0, 100_000)); }} onCompositionEnd={(e) => { texto(e.data); limpa(); }} onInput={(e) => { if ((e.nativeEvent as InputEvent).isComposing) return; texto(e.currentTarget.value); limpa(); }} />
    </div>
  );
}
const tecla = (e: React.KeyboardEvent) => ({ key: e.key, code: e.code, keyCode: e.keyCode, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, repeat: e.repeat, location: e.location, altGr: e.getModifierState('AltGraph') });
