/**
 * A câmera do palco. Ela enquadra o que importa na parte que a conversa com a IA não cobre, vai até um cartão quando a
 * pessoa pede e se ajeita quando a conversa abre, fecha ou muda de lado; na volta, para exatamente onde estava.
 * Ninguém tira o quadro da mão de quem arrasta, nem o cartão de quem escreve nele. As contas são de src/data/frotaEspaco.ts.
 */
import { useContext, useEffect, useMemo, useRef, useState, type FocusEvent, type RefObject } from 'react';
import { getViewportForBounds, useReactFlow, type Viewport } from '@xyflow/react';
import { camadaQueCabe, LEGIVEL, trazer, type Coberto } from '../../data/frotaEspaco';
import { useQuieto } from '../useQuieto';
import { CobertoCtx, mao } from './useCoberto';
import type { NoPalco } from './Palco';

/** Grupos de cartões, do mais cheio ao mais vazio: a câmera fica com o primeiro que cabe e dá para ler. */
export type Camadas = (nos: NoPalco[]) => string[][];
/** Como a câmera chegou onde está. `livre`: foi a pessoa que pôs; `de` é onde ela pôs, antes de a conversa abrir espaço. */
type Olhar = { em: 'quadro' | 'tudo' } | { em: 'grupo'; quais: Camadas } | { em: 'cartao'; id: string } | { em: 'livre'; de?: { v: Viewport; cob: Coberto } };
/** Altura de um aviso (.tt-ir). */
const AVISO = 34;
const mesmo = (a: Coberto, b: Coberto) => a.esq === b.esq && a.dir === b.dir;
/** Metade de alguma coisa está entre `de` e `ate`? */
const meio = (a: number, t: number, de: number, ate: number) => Math.min(a + t, ate) - Math.max(a, de) >= t / 2;
const escrevendo = () => { const a = document.activeElement; return !!a?.matches('input, textarea, select, [contenteditable="true"]') && !!a.closest('.react-flow__node'); };

/**
 * `doAlto`: quando nem tudo cabe num tamanho que dê para ler, o quadro começa do alto, à esquerda, como uma página (em vez de mostrar o meio).
 * `menor`: o menor zoom que a câmera escolhe sozinha.
 */
export function useCamera(caixa: RefObject<HTMLDivElement | null>, nos: NoPalco[], tamanho: (n: NoPalco) => { width: number; height: number }, camadas?: Camadas, vigiados: string[] = [], doAlto = false, menor = 0.4) {
  const rf = useReactFlow(), quieto = useQuieto(), cob = useContext(CobertoCtx), agora = useRef({ nos, tamanho, camadas, vigiados, cob, quieto, doAlto, menor });
  agora.current = { nos, tamanho, camadas, vigiados, cob, quieto, doAlto, menor };
  const [vez, setVez] = useState(0), [andando, setAndando] = useState(false), solta = useRef(0);
  useEffect(() => () => window.clearTimeout(solta.current), []);
  const camera = useMemo(() => {
    let olhar: Olhar = { em: 'quadro' }, feita: Coberto | null = null, ultimo = '', gesto = -Infinity, navega = false, topo = 0, indo = { v: { x: 0, y: 0, zoom: 1 }, ate: 0, so: false };
    let antes: { v: Viewport; cob: Coberto; olhar: Olhar; cena: string } | null = null; // onde ela estava quando a conversa abriu
    const acha = (id: string) => agora.current.nos.find((n) => n.id === id), caixaDe = (n: NoPalco) => ({ ...n.position, ...agora.current.tamanho(n) });
    /** O que a conta do quadro olha: o tamanho dele e o lugar de cada cartão. */
    const cena = () => JSON.stringify([caixa.current?.clientWidth, caixa.current?.clientHeight, agora.current.nos.map((n) => [n.id, caixaDe(n)])]);
    /** O pedaço do quadro à vista: ao lado da conversa, embaixo dos avisos (e da faixa que a vista puser no alto) e acima da barra. `mais`: com o lugar de outro aviso guardado. */
    const vista = (mais = false) => {
      const q = caixa.current!, { esq, dir } = agora.current.cob, avisos = q.closest('.fr-area')?.querySelector<HTMLElement>('.tt-avisos'), barra = q.querySelector<HTMLElement>('.fr-comando'), faixa = q.querySelector<HTMLElement>('[data-faixa-do-alto]');
      const alto = (avisos?.offsetHeight ?? 0) + (mais ? (avisos?.offsetHeight ? 8 : 0) + AVISO : 0), pe = Math.max(140, barra ? q.clientHeight - barra.offsetTop + 12 : 0), fim = faixa ? faixa.offsetTop + faixa.offsetHeight : 0;
      // a folga embaixo da faixa é a que a vista pede (o número em `data-faixa-do-alto`), e encolhe quando sobra pouca altura
      const folga = faixa ? Math.max(12, Math.min(Number(faixa.dataset.faixaDoAlto) || 12, Math.round((q.clientHeight - fim - pe) * 0.12))) : 0;
      return { x: esq, w: q.clientWidth - esq - dir, h: q.clientHeight, topo: Math.max(64, fim + folga, avisos && alto ? avisos.offsetTop + alto + 12 : 0), pe };
    };
    /** Com a câmera ali, quais dos vigiados ficam cortados ou fora da vista? */
    const faltam = ({ x, y, zoom: z }: Viewport) => {
      const v = vista(), cabe = (a: number, t: number, de: number, ate: number) => a >= de - 4 && a + t <= ate + 4;
      return agora.current.vigiados.filter((id) => { const n = acha(id), t = n && caixaDe(n); return !!t && !(cabe(x + t.x * z, t.width * z, v.x, v.x + v.w) && cabe(y + t.y * z, t.height * z, 0, v.h - v.pe + 12)); });
    };
    /** Faltando algum, um botão vai aparecer embaixo dos avisos: a conta é refeita com o lugar dele guardado, para ele não tampar nada. */
    const comLugar = (conta: (v: ReturnType<typeof vista>) => Viewport) => {
      let v = vista(), a = conta(v); if (faltam(a).length && !caixa.current!.querySelector('.tt-ir.ia')) a = conta(v = vista(true)); topo = v.topo; return a;
    };
    /** Onde ela está, ou para onde já vai. */
    const onde = () => (performance.now() < indo.ate ? indo.v : rf.getViewport());
    /** `so`: anda sem a pessoa pedir. Até parar, os botões de decisão esperam, e um toque no quadro segura a câmera. */
    const ir = (v: Viewport, ms: number, so = false) => {
      const duration = agora.current.quieto ? 0 : ms; feita = agora.current.cob; antes = null; indo = { v, ate: performance.now() + duration, so };
      void rf.setViewport(v, { duration, ...(Math.abs(v.zoom - rf.getZoom()) < 0.001 ? { interpolate: 'linear' } : {}) }); setVez((n) => n + 1);
      if (so) { setAndando(true); window.clearTimeout(solta.current); solta.current = window.setTimeout(() => setAndando(false), duration + 220); }
    };
    const caber = (l: string[][], ms: number, min: number, so = false, legivel = LEGIVEL) => {
      const tem = l.map((x) => x.filter(acha)); if (!tem.some((x) => x.length)) return false;
      const conta = (v: ReturnType<typeof vista>) => {
        const borda = { top: `${v.topo}px`, bottom: `${v.pe}px`, left: '28px', right: '28px' } as const;
        const limites = (ids: string[]) => { const c = ids.map((id) => caixaDe(acha(id)!)), x = Math.min(...c.map((n) => n.x)), y = Math.min(...c.map((n) => n.y)); return { x, y, width: Math.max(...c.map((n) => n.x + n.width)) - x, height: Math.max(...c.map((n) => n.y + n.height)) - y }; };
        const olha = (ids: string[], menor: number) => getViewportForBounds(limites(ids), v.w, v.h, menor, 1, borda);
        const ids = camadaQueCabe(tem, (x) => olha(x, 0.01).zoom, legivel), o = olha(ids, min);
        // não coube: em vez do meio (que corta o começo e o fim), o começo
        if (agora.current.doAlto) { const b = limites(ids); if (b.width * o.zoom > v.w - 56) o.x = 28 - b.x * o.zoom; if (b.height * o.zoom > v.h - v.topo - v.pe) o.y = v.topo - b.y * o.zoom; }
        return { ...o, x: o.x + v.x };
      };
      ir(ms ? comLugar(conta) : conta(vista()), ms, so); return true;
    };
    /** O quadro todo. Ao lado da conversa, se ficaria pequeno demais para ler, só o que mais importa. `tudo`: a pessoa pediu todos. */
    const quadro = (ms = 420, tudo = false, so = false) => {
      const { nos: l, cob: { esq, dir }, camadas: menos } = agora.current; olhar = { em: tudo ? 'tudo' : 'quadro' };
      caber([l.map((n) => n.id), ...(!tudo && (esq || dir) ? menos?.(l) ?? [] : [])], ms, tudo ? 0.25 : agora.current.menor, so);
    };
    const noCartao = (n: NoPalco) => comLugar((v) => {
      const { x, y, width, height } = caixaDe(n), zoom = Math.max(LEGIVEL, Math.min(1, (v.w - (v.w < 560 ? 24 : 80)) / width, (v.h - v.topo - v.pe + 4) / height));
      return { x: v.x + v.w / 2 - (x + width / 2) * zoom, y: (v.topo + v.h - v.pe) / 2 + 4 - (y + height / 2) * zoom, zoom };
    });
    const levar = (id: string, so = false) => { const n = acha(id); if (!n) return false; olhar = { em: 'cartao', id }; ultimo = id; ir(noCartao(n), 420, so); return true; };
    /** A pessoa esticou um cartão aberto: sem mexer no zoom, a câmera anda só o que falta para ele aparecer inteiro. Se ele não cabe nesse zoom, fica onde está: quem escolhe para onde olhar é a pessoa. */
    const mostrar = (id: string) => {
      const n = acha(id); if (!n || !caixa.current) return;
      const a = onde(), z = a.zoom, v = vista(), t = caixaDe(n), [x, y, w, h] = [t.x * z, t.y * z, t.width * z, t.height * z];
      if (w > v.w - 24 || h > v.h - v.topo - v.pe) return;
      const dx = trazer(a.x + x, a.x + x + w, v.x + 12, v.x + v.w - 12), dy = trazer(a.y + y, a.y + y + h, v.topo, v.h - v.pe);
      if (dx || dy) { ultimo = id; ir({ ...a, x: a.x + dx, y: a.y + dy }, 260, true); }
    };
    /** Um grupo inteiro na vista vale mais que letras maiores: a pessoa conta quantos são e chega perto se quiser. */
    const juntar = (quais: Camadas, so = false) => { if (!caber(quais(agora.current.nos), 420, agora.current.menor, so, 0.4)) return false; olhar = { em: 'grupo', quais }; return true; };
    /** A pessoa pôs a câmera num lugar: ela vai para o lado com o espaço livre e leva junto o último cartão em que a pessoa mexeu. */
    const acompanhar = (de: { v: Viewport; cob: Coberto }) => {
      olhar = { em: 'livre', de }; const { cob: c } = agora.current; if (mesmo(de.cob, c)) return ir(de.v, 420, true);
      const z = de.v.zoom, v = vista(), n = acha(ultimo), para = { ...de.v, x: de.v.x + (c.esq - c.dir - de.cob.esq + de.cob.dir) / 2 };
      if (n) {
        const t = caixaDe(n), [a, b, w, h] = [t.x * z, t.y * z, t.width * z, t.height * z];
        if (meio(de.v.x + a, w, de.cob.esq, v.w + c.esq + c.dir - de.cob.dir) && meio(de.v.y + b, h, 0, v.h)) {
          if (w > v.w - 24 || h > v.h - v.topo - v.pe) return ir(noCartao(n), 420, true);
          para.x += trazer(para.x + a, para.x + a + w, v.x + 12, v.x + v.w - 12); para.y += trazer(para.y + b, para.y + b + h, v.topo, v.h - v.pe);
        }
      }
      ir(para, 420, true);
    };
    /** Agora não: a pessoa arrasta, escreve, acabou de mexer no quadro ou está com o cursor num cartão. */
    const agoraNao = () => mao.apertada || navega || escrevendo() || performance.now() - gesto < 3000 || !!caixa.current?.querySelector('.react-flow__node:hover');
    return {
      quadro, levar, juntar, mostrar,
      /** Onde a teia começa a se abrir. */ perto: (id: string) => { caber([[id]], 0, 0.7); },
      /** Quem manda na câmera é a pessoa, ou um cartão que ela pediu. */ ocupada: () => olhar.em !== 'quadro' && olhar.em !== 'tudo',
      devolver: () => { olhar = { em: 'quadro' }; },
      agoraNao,
      /** Apareceu um aviso no alto do quadro: se foi a câmera que escolheu o que mostrar, ela abre lugar para ele. */
      avisou: () => { if (topo && olhar.em === 'quadro' && caixa.current && vista().topo > topo && !agoraNao()) quadro(420, false, true); },
      zoom: (f: number) => { const v = vista(), a = onde(), zoom = Math.max(0.2, Math.min(1.6, a.zoom * f)), k = zoom / a.zoom, x = v.x + v.w / 2, y = v.h / 2; olhar = { em: 'livre' }; ir({ x: x - (x - a.x) * k, y: y - (y - a.y) * k, zoom }, 220); },
      /** A conversa abriu, fechou ou mudou de lado. */
      espaco: () => {
        const c = agora.current.cob; if (!feita || mesmo(feita, c)) return;
        if (navega || escrevendo() || performance.now() - gesto < 300) return; // a pessoa está com o quadro na mão: fica onde ela deixou
        if (olhar.em === 'quadro' || olhar.em === 'tudo') {
          const era = { v: onde(), cob: feita, olhar, cena: cena() };
          // fechou e nada mudou no quadro: volta para onde estava, sem refazer a conta
          if (antes && mesmo(antes.cob, c) && antes.cena === era.cena) { olhar = antes.olhar; return ir(antes.v, 420, true); }
          quadro(420, false, true); antes = era; return;
        }
        if (olhar.em === 'cartao' ? levar(olhar.id, true) : olhar.em === 'grupo' && juntar(olhar.quais, true)) return;
        acompanhar((olhar.em === 'livre' && olhar.de) || { v: onde(), cob: feita });
      },
      pegou: () => { olhar = { em: 'livre' }; feita = agora.current.cob; indo.ate = 0; navega = true; },
      soltou: () => { navega = false; gesto = performance.now(); setVez((n) => n + 1); },
      /** O dedo desceu no quadro: se a câmera andava sozinha, ela para ali. */
      tocou: (a: Element) => {
        if (!a.closest('.react-flow')) return;
        gesto = performance.now(); ultimo = a.closest<HTMLElement>('.react-flow__node')?.dataset.id ?? ultimo;
        if (indo.so && gesto < indo.ate) { indo.ate = 0; olhar = { em: 'livre' }; void rf.setViewport(rf.getViewport(), { duration: 0 }); }
      },
      /** Quais dos vigiados falta mostrar? Se algum está fora da vista, todos; se a câmera já está no grupo deles, só os que não couberam. */
      longe: () => { const fora = caixa.current ? faltam(onde()) : []; return olhar.em === 'grupo' || !fora.length ? fora : agora.current.vigiados; },
      /** Pelo teclado, o cartão com foco vem para a vista (o quadro não rola sozinho). */
      focou: (e: FocusEvent) => {
        const alvo = e.target as HTMLElement, el = alvo.closest<HTMLElement>('.react-flow__node'), q = caixa.current; if (!el || !q || !alvo.matches(':focus-visible')) return;
        const c = q.getBoundingClientRect(), r = alvo.getBoundingClientRect(), v = vista(), e0 = c.left + v.x, d0 = e0 + v.w; if (r.top >= c.top + 8 && r.bottom <= c.bottom - v.pe + 10 && r.left >= e0 + 8 && r.right <= d0 - 8) return;
        q.scrollTo(0, 0); el.closest('.react-flow')?.scrollTo(0, 0);
        olhar = { em: 'livre' }; const p = rf.getViewport(); ir({ ...p, x: p.x + (e0 + d0 - r.left - r.right) / 2, y: p.y + c.top + (c.height - 120) / 2 - (r.top + r.bottom) / 2 }, 260);
      },
    };
  }, [rf, caixa]);
  return { camera, vez, andando, cob };
}
