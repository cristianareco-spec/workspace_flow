/**
 * Quem faz os novelos andarem (0.42). Um laço só para todos: primeiro lê a tela, depois escreve. De tempos em tempos
 * pergunta a data/passeio.ts aonde cada um vai; se o lugar mudou, ele vira bola de lã, rola até lá deixando o fio e abre
 * de novo. No card dele, no aviso e na pílula quem aparece é o desenho de lá: este corpo só sai e chega. Com todos em
 * casa, o laço vira uma olhada a cada décimo de segundo; sem ninguém trabalhando, para.
 */
import type { HumorNovelo } from '../NoveloAvatar';
import type { Alvo, Trabalho } from '../../data/novelos';
import { arrumaFalas, curva, destino, duracao, ETIQUETA, falaCurta, ponto, recorte, SOBE_NA_BEIRA, solta, trecho, voltasDaBola, type Andante, type Caixa, type Cena, type Destino, type Fala, type P } from '../../data/passeio';
import { chaveFaz, chavePede, mostraAgora, useQuadroAberto } from '../agentes/aVista';
import { areaLivre, avisoDe, cantoDe, casaDe, jaSeVe, leva, lugarDe, ondeSenta, quadroNaFrente, TAM, tapado, telaCheia, textoDaVista, veEspaco, veNo, vistaDe, type Lugar, type Vista } from './cena';
import { esquece, saiDeCasa, vaiAoAviso } from './loja';

/** O que o desenho (Passeio.tsx) mostra. Posição, tamanho e giro o laço escreve direto no elemento. */
export type Cara = { humor: HumorNovelo; fala: string; toque?: { vez: string; fez: Alvo['fez'] } };
export type Pecas = { corpo: HTMLElement; bicho: HTMLElement; bola: HTMLElement; volta: Element; seta: HTMLElement; alvo: HTMLElement; fio: SVGSVGElement; mostra: (c: Cara) => void };

/** Tempos em ms: pensar de novo, virar bola, abrir, o fio voltar para o novelo e o mínimo que ele fica numa parada. */
const TIQUE = 120, ENCOLHE = 120, ABRE = 230, RECOLHE = 560, POUSA = 420;
/** O lugar sumiu: espera a tela nova aparecer antes de sair de cena. */
const PERDIDO = 1100, APAGA = 180, FESTA = 900;
const RAIO = 17, PERTO = 160;
/** Entregou ou falhou, e o aviso ainda não apareceu: espera por ele um pouco antes de ir embora sozinho. */
const ESPERA_AVISO = 1200;
/** Com a casa dele à vista, um aviso pode sumir logo, porque a pergunta já está lá: ele só corre se o aviso ficar este tempo. Se o card já mostra a pergunta, tem ainda mais paciência. */
const FICOU = 420, VAI_SUMIR = 2500;
/** O passo acabou de acontecer: dá para ver ele chegar. Mais velho que isto, ele já está lá. */
const AGORINHA = 2600;
const tempoDeLer = (s: string) => Math.min(6000, 1500 + s.length * 45);
const calmo = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Viagem = {
  de: P; ate: P; deEsc: number; ini: number; encolhe: number; dur: number; giro: number;
  /** Saiu do quadro: se a pessoa andar no quadro, a saída anda junto. */
  vista?: Vista;
  /** Passa por cima do aviso. */
  alto: boolean; calma: boolean;
};
type Corpo = Fala & {
  id: string; a: Andante; pecas?: Pecas; cara: Cara;
  /** `guardado`: quem aparece é o desenho do card, do aviso ou da pílula. */
  fase: 'guardado' | 'sentado' | 'rolando';
  d: Destino; l?: Lugar; /** Onde está desenhado agora. */ p?: P; esc: number;
  v?: Viagem; /** O fio que ainda está no chão. */ fio?: Viagem;
  /** A vez dele entre os `n` que dividem o lugar, desde quando vai para lá, e onde ele está nessa fila agora (desliza até a vez dele). */
  i: number; n: number; desde: number; fila: number; turma: number;
  chegou: number; medido: number; estilo: string; perdido: number; apaga: number;
  /** Até quando ele fica montado e invisível, só para a pelúcia desenhar a primeira imagem. */
  aquece: number;
  vez: string; toqueEm: number; passo: number; lido: number;
  /** Há quanto tempo dá para ver o aviso dele. Só conta enquanto a tela responde: um computador lento trava justo quando o aviso nasce. Sem valor: não há aviso, ou ainda não apareceu. */
  avisoHa?: number;
  fim?: { at: number; humor?: HumorNovelo };
};

/** No card, no aviso e na pílula já existe o desenho dele. */
const guarda = (d: Destino) => d.em === 'casa' || d.em === 'aviso' || d.em === 'pilula' || d.em === 'nada';
const doQuadro = (d: Destino) => d.em === 'no' || d.em === 'casa';
const chaveDe = (d: Destino) => (d.em === 'no' ? `no:${d.no}` : d.em === 'espaco' ? `espaco:${d.id}` : d.em);
const longe = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const desliza = (x: number, ate: number) => (Math.abs(x - ate) > 0.004 ? x + (ate - x) * 0.2 : ate);
/** Abre passando um pouquinho do tamanho, como lã apertada que solta. */
const pula = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const px = (n: number) => n.toFixed(2);
const linha = ([a, c, b]: [P, P, P]) => `M${px(a[0])} ${px(a[1])}Q${px(c[0])} ${px(c[1])} ${px(b[0])} ${px(b[1])}`;

export type Palco = ReturnType<typeof criarPalco>;
export function criarPalco(avisa: (ids: string[]) => void) {
  const corpos = new Map<string, Corpo>(), mouse: P = [-1e4, -1e4];
  /** `atras`: há uma janela, ou um card na tela inteira, na frente do quadro. */
  let area: Caixa = { x: 0, y: 0, w: 0, h: 0 }, canto: Caixa | undefined, atras = false, tela: Cena['tela'] = 'outra', tique = 0, antes = 0, raf = 0, relogio = 0, vivo = false, texto = '', vista: Vista | undefined;
  const quadro = () => (tela === 'quadro' ? useQuadroAberto.getState().chave : undefined);

  function mostra(c: Corpo, x: Partial<Cara>) {
    if ((Object.keys(x) as (keyof Cara)[]).every((k) => c.cara[k] === x[k])) return;
    c.cara = { ...c.cara, ...x };
    c.pecas?.mostra(c.cara);
  }
  function some(c: Corpo) {
    c.fase = 'guardado'; c.v = undefined; c.apaga = 0; c.perdido = 0;
    esquece(c.id);
  }
  function tira(id: string) {
    esquece(id);
    if (corpos.delete(id)) avisa([...corpos.keys()]);
  }

  /** De onde ele sai. Já na tela: de onde está. Guardado: do aviso que respondeu, do card ou da pílula, se der para ver. */
  function saida(c: Corpo): { p: P; esc: number; quadro: boolean } | undefined {
    if (c.fase !== 'guardado') return { p: c.p!, esc: c.esc, quadro: doQuadro(c.d) && !c.v };
    if (c.d.em === 'aviso' && c.p) return { p: c.p, esc: c.esc, quadro: false };
    const q = quadro(), l = lugarDe({ em: 'aviso' }, c.a, q, area), casa = l ?? (q ? lugarDe({ em: 'casa' }, c.a, q, area) : undefined), r = casa ?? lugarDe({ em: 'pilula' }, c.a, q, area);
    return r && { p: r.p, esc: r.esc, quadro: !l && !!casa };
  }
  /** Vai para `d`. Falso: esse lugar ainda não está na tela. */
  function vai(c: Corpo, d: Destino, t: number): boolean {
    const visivel = c.fase !== 'guardado', embaixo: Lugar = { p: [c.p?.[0] ?? 0, window.innerHeight + 46], esc: 1 };
    const l = d.em === 'nada' ? embaixo : lugarDe(d, c.a, quadro(), area, c.i, c.n);
    if (!l) return false;
    const de = saida(c), mesmo = chaveDe(d) === chaveDe(c.d), fica = () => { c.d = d; c.l = l; c.p = l.p; c.esc = l.esc; if (d.em === 'aviso') vaiAoAviso(c.id, false); return true; };
    if (!visivel) {
      // Entre o card e a pílula não há viagem: a pessoa só andou com o quadro. Até o aviso, só se ele sai de longe.
      if (d.em === 'casa' || d.em === 'pilula' || d.em === 'nada') return fica();
      if (d.em === 'aviso' && (mesmo || !de || calmo() || longe(de.p, l.p) < PERTO)) return fica();
    } else if (d.em === 'nada' && !c.fim) { c.d = d; c.apaga ||= t; return true; }
    const novo = !!c.a.passo && Date.now() - c.a.passo.at < AGORINHA, calma = calmo(), alto = [c.d.em, d.em].some((x) => x === 'aviso' || x === 'pilula');
    const p0: P = de?.p ?? (novo && !calma ? [entre(l.p[0] - 180, 40, window.innerWidth - 40), window.innerHeight + 46] : l.p), dist = longe(p0, l.p);
    c.v = {
      de: p0, ate: l.p, deEsc: de?.esc ?? 1, ini: t, alto, calma,
      encolhe: calma ? (de ? 130 : 0) : de && !c.v ? ENCOLHE : 0, dur: calma ? 0 : de || novo ? duracao(dist) : 0,
      giro: voltasDaBola(l.p[0] - p0[0], RAIO, dist), vista: de?.quadro ? vista : undefined,
    };
    c.d = d; c.l = l; c.fase = 'rolando'; c.fila = c.i; c.turma = c.n; c.apaga = 0; c.perdido = 0; c.fio = undefined;
    if (guarda(d)) { c.lado = 'd'; c.larg = ETIQUETA.toda; }
    // Sai de trás de uma janela sem passar por cima dela; quem estava atrás de outra tela volta a aparecer já rolando.
    c.pecas?.corpo.toggleAttribute('data-tapado', atras);
    saiDeCasa(c.id, true);
    if (d.em === 'aviso') vaiAoAviso(c.id, true);
    return true;
  }
  function chega(c: Corpo, t: number) {
    c.v = undefined; c.chegou = t;
    if (c.pecas) c.pecas.corpo.style.opacity = '';
    if (guarda(c.d)) { some(c); return; }
    c.fase = 'sentado';
    encosta(c, t);
  }
  /** Chegou, ou fez outra coisa no mesmo lugar: conta o que fez e o elemento responde, uma vez por encostada. */
  function encosta(c: Corpo, t: number) {
    const p = c.a.passo;
    if (p && p.at !== c.passo) { c.passo = p.at; c.lido = 0; mostra(c, { fala: falaCurta(p.texto) }); }
    if (c.d.em !== 'no' || c.d.vez === c.vez) return;
    c.vez = c.d.vez;
    if (c.l?.fora == null) { c.toqueEm = t; mostra(c, { toque: { vez: c.d.vez, fez: c.d.fez } }); }
  }
  function humor(c: Corpo, t: number): HumorNovelo {
    if (c.fim) return c.fim.humor ?? 'parado';
    if (c.a.pede != null) return 'esperando';
    const q = t - c.toqueEm;
    return c.d.em === 'no' && (c.d.fez === 'criou' || c.d.fez === 'mudou') && q > 650 && q < 2500 ? 'feliz' : 'trabalhando';
  }

  /* ---------- Decidir ---------- */
  function pensa(t: number, passou: number) {
    const agora = Date.now(), q = quadro(), frente = !!q && quadroNaFrente(), cheia = telaCheia(), viu = new Map<string, ReturnType<typeof veNo>>(), vao: { c: Corpo; d: Destino; ja: boolean }[] = [], filas = new Map<string, Corpo[]>();
    area = areaLivre(); canto = q ? cantoDe(area) : undefined; atras = !!q && !frente;
    const senta = (no: string) => (q && ondeSenta(q, no)) ?? no;
    const ve = (no: string) => { if (!viu.has(no)) viu.set(no, ondeSenta(q!, no) ? veNo(q!, no, area) : undefined); return viu.get(no); };
    // Primeiro, aonde cada um vai.
    for (const c of [...corpos.values()]) {
      if (!c.pecas) continue;
      const casa = !!q && !!casaDe(c.id, area), chama = avisoDe(c.a);
      c.avisoHa = !chama ? undefined : c.avisoHa !== undefined ? c.avisoHa + passou : jaSeVe(chama) ? 0 : undefined;
      const noCard = casa && !!chama && (c.fim ? mostraAgora(chaveFaz(c.a.raiz)) : mostraAgora(chavePede(c.a.trabalho)) || mostraAgora(chavePede(c.a.raiz)));
      const aviso = c.avisoHa !== undefined && (!casa || c.avisoHa > (noCard ? VAI_SUMIR : FICOU)), espera = !!chama && !aviso && (!!c.fim || c.a.pede != null);
      let d: Destino;
      if (c.fim) {
        if (c.fase === 'guardado') { tira(c.id); continue; }
        // A entrega dele já está no aviso: a pelúcia de lá espera ele chegar.
        if (chama) vaiAoAviso(c.id, true);
        const festa = t - c.fim.at < (c.fim.humor ? (aviso ? FESTA / 2 : FESTA) : 0);
        const para = aviso ? 'aviso' : casa ? 'casa' : lugarDe({ em: 'pilula' }, c.a, q, area) ? 'pilula' : 'nada';
        d = festa || espera || (para === 'nada' && c.fim.humor && t - c.fim.at < FESTA + ESPERA_AVISO) ? c.d : { em: para };
      } else if (espera) {
        // O aviso acabou de nascer: ele só corre se o aviso ficar.
        d = c.d;
        if (c.fase !== 'guardado') vaiAoAviso(c.id, true);
      } else {
        // Com uma janela na frente do quadro, ninguém sai andando atrás dela: quem já estava num elemento fica. Com um card na tela inteira é outra tela: quem mostra ele é a pílula.
        d = destino(c.a, { tela: tela === 'quadro' && (!q || cheia) ? 'outra' : tela, quadro: q, aviso, casa, onde: senta, ve: frente ? ve : (no) => (c.d.em === 'no' && c.d.no === no ? 'dentro' : undefined), espaco: (id) => veEspaco(id, area) }, agora);
      }
      const igual = chaveDe(d) === chaveDe(c.d), ja = !igual && (c.fase === 'guardado' || d.em === 'aviso' || (!c.v && t - c.chegou >= POUSA)), onde = igual || ja ? d : c.d;
      if (ja) c.desde = t;
      vao.push({ c, d, ja });
      c.i = 0; c.n = 1;
      if (guarda(onde)) continue;
      // Quem trabalha em algo fora da vista divide a beira da tela, mesmo que sejam coisas diferentes.
      const k = onde.em === 'no' && ve(onde.no) === 'fora' ? 'fora' : chaveDe(onde);
      filas.set(k, [...(filas.get(k) ?? []), c]);
    }
    // Quem chegou antes fica onde está; quem chega senta ao lado.
    for (const l of filas.values()) l.sort((a, b) => a.desde - b.desde).forEach((c, i) => { c.i = i; c.n = l.length; });
    for (const { c, d, ja } of vao) {
      if (ja) vai(c, d, t);
      else if (chaveDe(d) === chaveDe(c.d)) {
        // O mesmo lugar: pode ser outra encostada, ou o desenho do card que andou.
        if (d.em === 'no') c.d = d;
        if (c.fase === 'sentado') encosta(c, t);
        else if (c.fase === 'guardado') { const l = lugarDe(d, c.a, q, area); if (l) { c.p = l.p; c.esc = l.esc; } }
      }
      mostra(c, { humor: humor(c, t), ...(c.cara.toque && t - c.toqueEm > 1500 ? { toque: undefined } : {}) });
      if (c.fase !== 'guardado' && c.l) c.pecas!.corpo.toggleAttribute('data-tapado', c.fase === 'sentado' ? tapado(c.l, c.d) : atras);
    }
    // Por fim, para que lado cada um fala, olhando para todos de uma vez.
    const falam = [...corpos.values()].filter((c) => c.pecas && c.l && c.fase !== 'guardado' && !guarda(c.d) && !c.pecas.corpo.hasAttribute('data-tapado'));
    arrumaFalas(falam.map(({ d, l }) => ({ p: l!.p, tam: TAM * l!.esc, limite: (d.em === 'espaco' && l!.caixa) || area, sobe: l!.fora == null ? undefined : SOBE_NA_BEIRA }))).forEach((f, i) => Object.assign(falam[i], f));
  }

  /* ---------- Ler a tela ---------- */
  function le(t: number) {
    const novo = textoDaVista(), andou = novo !== texto;
    if (andou) { texto = novo; vista = vistaDe(novo); }
    for (const c of corpos.values()) {
      if (c.fase === 'guardado') continue;
      if (c.d.em === 'nada') continue;
      c.fila = desliza(c.fila, c.i); c.turma = desliza(c.turma, c.n);
      // O elemento só é medido se ele, o quadro ou a fila mexeram; parado, basta conferir de vez em quando.
      const estilo = c.l?.el?.style.cssText ?? '';
      // Na lista de espaços é a página que rola: lá ele mede sempre.
      if (!c.v && !andou && c.d.em !== 'espaco' && estilo === c.estilo && c.fila === c.i && c.turma === c.n && t - c.medido < TIQUE) continue;
      const l = lugarDe(c.d, c.a, quadro(), area, c.fila, c.turma);
      c.medido = t;
      if (l) { c.l = l; c.estilo = l.el?.style.cssText ?? ''; c.perdido = 0; } else { c.perdido ||= t; if (!c.v && t - c.perdido > PERDIDO) c.apaga ||= t; }
    }
  }

  /* ---------- Escrever ---------- */
  const poe = (e: HTMLElement, k: 'transform' | 'display' | 'visibility' | 'opacity' | 'zIndex' | 'width' | 'height' | 'clipPath', v: string) => { if (e.style[k] !== v) e.style[k] = v; };
  const marca = (e: HTMLElement, k: string, v?: string) => { if (v == null) { if (k in e.dataset) delete e.dataset[k]; } else if (e.dataset[k] !== v) e.dataset[k] = v; };
  function desenhaFio(q: Pecas, v: Viagem, de: number, ate: number) {
    // Sem o novelo à vista não há fio: ele nunca se desenha sozinho.
    if ('tapado' in q.corpo.dataset) { q.fio.style.display = 'none'; return; }
    const d = linha(trecho(v.de, curva(v.de, v.ate), v.ate, de, ate));
    for (const x of q.fio.children) x.setAttribute('d', d);
    if (q.fio.style.display) q.fio.style.display = '';
  }
  function desenha(c: Corpo, t: number, dt: number) {
    const q = c.pecas;
    if (!q) return;
    // O fio volta para dentro do novelo, mesmo que ele já tenha virado o desenho do card.
    if (c.fio) {
      const v = c.fio, k = (t - v.ini - v.encolhe - v.dur) / RECOLHE;
      if (v.vista && vista && v.vista !== vista) { v.de = leva(v.de, v.vista, vista); v.vista = vista; }
      if (c.l) v.ate = c.l.p;
      if (k >= 1) { c.fio = undefined; q.fio.style.display = 'none'; } else desenhaFio(q, v, 1 - (1 - k) ** 2.2, 1);
    }
    marca(q.corpo, 'fase', c.fase); marca(q.corpo, 'em', c.d.em); marca(q.corpo, 'no', c.d.em === 'no' ? c.d.no : undefined);
    if (c.fase === 'guardado') {
      const pronto = t > c.aquece;
      poe(q.corpo, 'display', pronto ? 'none' : ''); poe(q.corpo, 'visibility', pronto ? '' : 'hidden'); poe(q.alvo, 'display', 'none');
      if (!pronto) poe(q.corpo, 'transform', 'translate3d(80px, 80px, 0)');
      return;
    }
    poe(q.corpo, 'display', ''); poe(q.corpo, 'visibility', '');
    let bicho = 1, bola = 0, alt = 1;
    const v = c.v, l = c.l!;
    if (v) {
      const passou = t - v.ini;
      if (v.vista && vista && v.vista !== vista) { v.de = leva(v.de, v.vista, vista); v.vista = vista; }
      v.ate = l.p;
      if (v.calma) {
        const saindo = passou < v.encolhe;
        c.p = saindo ? v.de : l.p; c.esc = saindo ? v.deEsc : l.esc;
        poe(q.corpo, 'opacity', px(saindo ? 1 - passou / v.encolhe : entre((passou - v.encolhe) / 130, 0, 1)));
        if (passou >= v.encolhe + 130) { chega(c, t); desenha(c, t, 0); return; }
      } else if (passou < v.encolhe) {
        // Aperta antes de rolar.
        const k = passou / v.encolhe;
        c.p = v.de; c.esc = v.deEsc; bicho = 1 - 0.5 * k * k; alt = 1 - 0.32 * k; bola = k > 0.7 ? 0.7 : 0;
      } else {
        const s = v.dur ? (passou - v.encolhe) / v.dur : 1, e = solta(entre(s, 0, 1)), meio = (x: number) => entre(x, 0.72, 1.35);
        c.p = ponto(v.de, curva(v.de, l.p), l.p, e);
        c.esc = meio(v.deEsc) + (meio(l.esc) - meio(v.deEsc)) * e;
        if (s < 1) {
          bicho = 0; bola = 1;
          (q.volta as HTMLElement).style.transform = `rotate(${px(v.giro * e)}deg)`;
          desenhaFio(q, v, 0, e);
        } else {
          if (v.dur && !c.fio) c.fio = v;
          const k = (passou - v.encolhe - v.dur) / ABRE;
          if (k >= 1) { chega(c, t); desenha(c, t, 0); return; }
          c.p = l.p; c.esc = l.esc; bicho = 0.4 + 0.6 * pula(k); alt = 1.1 - 0.1 * k; bola = k < 0.35 ? 1 - k * 1.6 : 0;
        }
      }
    } else { c.p = l.p; c.esc = l.esc; }
    if (c.apaga) {
      const k = (t - c.apaga) / APAGA;
      poe(q.corpo, 'opacity', px(Math.max(0, 1 - k)));
      if (k >= 1) { some(c); c.p = undefined; q.corpo.style.opacity = ''; desenha(c, t, 0); return; }
    }
    const [x, y] = c.p;
    poe(q.corpo, 'transform', `translate3d(${px(x)}px, ${px(y)}px, 0)`);
    poe(q.corpo, 'zIndex', v?.alto ? '9001' : ''); poe(q.fio as unknown as HTMLElement, 'zIndex', (v ?? c.fio)?.alto ? '8999' : '');
    poe(q.bicho, 'display', bicho ? '' : 'none'); if (bicho) poe(q.bicho, 'transform', `scale(${px(c.esc * bicho * (2 - alt))}, ${px(c.esc * bicho * alt)})`);
    poe(q.bola, 'display', bola ? '' : 'none'); if (bola) poe(q.bola, 'transform', `scale(${px(entre(c.esc, 0.72, 1.35) * bola)})`);
    // Fala: enquanto rola, só o nome; parado, a frase inteira pelo tempo de ler, contado só enquanto dá para ver. Sem lugar, nada.
    const lendo = !v && !c.fim && !!c.cara.fala && c.larg >= ETIQUETA.frase && c.lido < tempoDeLer(c.cara.fala), diz = lendo ? 'toda' : v || c.larg ? 'nome' : 'nada', larg = `${c.larg || ETIQUETA.toda}px`;
    if (lendo && !('tapado' in q.corpo.dataset)) c.lido += dt;
    marca(q.corpo, 'fala', diz); marca(q.corpo, 'lado', c.lado);
    if (q.corpo.style.getPropertyValue('--larg') !== larg) q.corpo.style.setProperty('--larg', larg);
    const fora = v ? undefined : l.fora;
    marca(q.corpo, 'fora', fora == null ? undefined : ''); if (fora != null) poe(q.seta, 'transform', `rotate(${px(fora)}deg)`);
    // Dá licença: perto do ponteiro ele fica quase transparente, para nunca tapar o que a pessoa vai usar.
    const w = lendo ? c.larg + 6 : diz === 'nome' ? 96 : 0, dx = mouse[0] - x, dy = mouse[1] - y, lado = c.lado === 'd' ? dx : -dx;
    // Escolheu o elemento dele: a barra de ações abre bem ali.
    q.corpo.toggleAttribute('data-licenca', !v && (!!l.el?.classList.contains('selected') || (lado > -TAM * 0.7 && lado < TAM / 2 + w && dy > -TAM - 6 && dy < 16)));
    // O elemento responde por cima dele, no lugar dele: se a pessoa anda com o quadro, a resposta anda junto.
    const toca = !!c.cara.toque && !v && l.fora == null && !!l.caixa && !('tapado' in q.corpo.dataset);
    poe(q.alvo, 'display', toca ? '' : 'none');
    if (toca) { const b = l.caixa!; poe(q.alvo, 'transform', `translate(${px(b.x)}px, ${px(b.y)}px)`); poe(q.alvo, 'width', `${px(b.w)}px`); poe(q.alvo, 'height', `${px(b.h)}px`); poe(q.alvo, 'clipPath', recorte(b, area, canto)); }
  }

  /* ---------- O laço ---------- */
  function agenda() {
    if (!vivo || !corpos.size || raf || relogio) return;
    if ([...corpos.values()].some((c) => c.fase !== 'guardado' || c.fio)) raf = requestAnimationFrame(roda); else relogio = window.setTimeout(roda, TIQUE);
  }
  function roda() {
    window.clearTimeout(relogio); raf = 0; relogio = 0;
    const t = performance.now();
    if (!document.hidden) {
      const dt = Math.min(100, t - antes);
      antes = t;
      if (t - tique >= TIQUE - 5) { const passou = Math.min(t - tique, TIQUE); tique = t; pensa(t, passou); }
      le(t);
      for (const c of corpos.values()) desenha(c, t, dt);
    }
    agenda();
  }
  const mexeu = (e: PointerEvent) => { mouse[0] = e.clientX; mouse[1] = e.clientY; };

  return {
    /** Começa a olhar a tela. Devolve quem para. */
    liga() {
      vivo = true;
      window.addEventListener('pointermove', mexeu, { passive: true });
      agenda();
      return () => {
        vivo = false;
        cancelAnimationFrame(raf); window.clearTimeout(relogio); raf = 0; relogio = 0;
        window.removeEventListener('pointermove', mexeu);
        for (const id of corpos.keys()) esquece(id);
      };
    },
    /** Que tela a pessoa abriu. */
    abriu(x: Cena['tela']) { tela = x; tique = 0; },
    /** Quem anda agora. Quem saiu da lista se despede antes de sumir. */
    dados(l: Andante[], todos: Trabalho[]) {
      const t = performance.now(), tinha = corpos.size;
      let novo = false;
      for (const a of l) {
        const c = corpos.get(a.novelo);
        if (c) { if (c.a.raiz !== a.raiz) c.avisoHa = undefined; c.a = a; c.fim = undefined; continue; }
        novo = true;
        corpos.set(a.novelo, { id: a.novelo, a, cara: { humor: 'trabalhando', fala: '' }, fase: 'guardado', d: { em: 'nada' }, lado: 'd', larg: ETIQUETA.toda, esc: 1, i: 0, n: 1, desde: 0, fila: 0, turma: 1, chegou: 0, medido: 0, estilo: '', perdido: 0, apaga: 0, aquece: 0, vez: '', toqueEm: -1e9, passo: 0, lido: 0 });
      }
      for (const [id, c] of [...corpos]) {
        if (c.fim || l.some((a) => a.novelo === id)) continue;
        if (c.fase === 'guardado') { esquece(id); corpos.delete(id); continue; }
        const s = todos.find((x) => x.id === c.a.trabalho)?.status;
        c.fim = { at: t, humor: s === 'falhou' ? 'triste' : s === 'revisao' || s === 'concluido' || s === 'aprovado' ? 'feliz' : undefined };
      }
      if (novo || corpos.size !== tinha) avisa([...corpos.keys()]);
      agenda();
    },
    /** As peças de um corpo entraram na tela. Devolve quem tira. */
    entra(id: string, pecas: Pecas) {
      const c = corpos.get(id);
      if (c) { c.pecas = pecas; c.aquece = performance.now() + 500; pecas.mostra(c.cara); }
      return () => { const x = corpos.get(id); if (x?.pecas === pecas) x.pecas = undefined; };
    },
  };
}
