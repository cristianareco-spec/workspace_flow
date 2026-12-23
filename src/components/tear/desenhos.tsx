/**
 * Peças do tear (0.42): o nó, a malha pendurada na agulha e a bola de lã do gasto. Só desenho: as regras estão em
 * data/tearMutirao.ts. A cor de cada fio é a do pelo do novelo (PELO_COR); o resto vem dos tokens da marca. A agulha termina
 * no ponto coral: a entrega leva a assinatura do trama.
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { NoveloAvatar } from '../NoveloAvatar';
import { PELO_COR, type Avatar, type Novelo } from '../../data/novelos';
import { alturaDaCarreira, type LinhaDoPano } from '../../data/tearMutirao';

const SEM_DONO = '#9AA0A8';
/** A cor do fio de um novelo, sempre em hexadecimal (a malha é desenhada com ela). */
export const corDoFio = (n?: Pick<Novelo, 'avatar'>) => (n ? PELO_COR[n.avatar.pelo]?.hex : undefined) ?? SEM_DONO;

const canais = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function misturar(a: string, b: string, k: number): string {
  const x = canais(a), y = canais(b);
  return `#${x.map((v, i) => Math.round(v * k + y[i] * (1 - k)).toString(16).padStart(2, '0')).join('')}`;
}

/** Um ponto de tricô em "V", como imagem que se repete. Uma por cor, guardada. */
const estampas = new Map<string, string>();
export function estampa(cor: string): string {
  const ja = estampas.get(cor);
  if (ja) return ja;
  const escuro = misturar(cor, '#1a1014', 0.62), claro = misturar(cor, '#ffffff', 0.72);
  const ponto = (y: number) => `<g transform='translate(0 ${y})'><g fill='${cor}' stroke='${escuro}' stroke-width='.9'><path d='M.6-.6C2.9-1.6 6 2.2 7 8.6C7.3 11 6.3 12.6 4.9 11.8C2.6 10.4 .4 5 .6-.6Z'/><path d='M13.4-.6C11.1-1.6 8 2.2 7 8.6C6.7 11 7.7 12.6 9.1 11.8C11.4 10.4 13.6 5 13.4-.6Z'/></g><path d='M2.5 1.4C3.9 3 4.9 5.3 5.3 7.6M11.5 1.4C10.1 3 9.1 5.3 8.7 7.6' stroke='${claro}' stroke-width='1.1' fill='none' stroke-linecap='round' opacity='.7'/></g>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='14' height='10'><rect width='14' height='10' fill='${escuro}'/>${ponto(-10)}${ponto(0)}${ponto(10)}</svg>`)}")`;
  estampas.set(cor, url);
  return url;
}

/* ---------- O nó ---------- */
export type ComoNo = 'vago' | 'vez' | 'dado' | 'frouxo' | 'partido' | 'fora';
/** Um nó do fio. `dado`: tarefa pronta. `frouxo`: pronta, com algo por arrumar. `partido`: não deu certo. */
export function No({ como, cor }: { como: ComoNo; cor: string }) {
  const calmo = useReducedMotion();
  return (
    <span className={`te-no te-n-${como}`} style={{ '--cor': cor } as CSSProperties} aria-hidden>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.svg key={como} width="52" height="52" viewBox="-26 -26 52 52"
          initial={calmo ? false : { scale: como === 'dado' ? 1.9 : 0.4, rotate: como === 'dado' ? -70 : 0, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 17 }}>
          {(como === 'vago' || como === 'vez' || como === 'fora') && <circle className="te-anel" r={como === 'fora' ? 6 : 8} />}
          {como === 'vez' && <circle className="te-anel-luz" r="8" />}
          {como === 'dado' && <g transform="rotate(-14)">
            <rect className="te-volta" x="-15.5" y="-12" width="11.5" height="24" rx="5.75" /><rect className="te-volta" x="4" y="-12" width="11.5" height="24" rx="5.75" /><rect className="te-volta" x="-6.25" y="-13.5" width="12.5" height="27" rx="6.25" />
            <path className="te-brilho" d="M-11 -7.5v5M-1.2 -9v6.5M8.5 -7.5v5" />
          </g>}
          {como === 'frouxo' && <>
            <path className="te-laco-b" d="M-22 0C-10 0 4 -1 9 -9C13 -17 5 -22 0 -22C-5 -22 -13 -17 -9 -9C-4 -1 10 0 22 0" /><path className="te-laco-c" d="M-22 0C-10 0 4 -1 9 -9C13 -17 5 -22 0 -22C-5 -22 -13 -17 -9 -9C-4 -1 10 0 22 0" />
            <circle className="te-aviso" cx="0" cy="-22" r="5.5" />
          </>}
          {como === 'partido' && <>
            <path className="te-corte" d="M-6 -9H26V9H-6Z" />
            <path className="te-fiapo" d="M-7 -2C-2 -2 0 -8 6 -9M-7 0C0 0 3 -1 9 1M-7 2C-3 3 0 8 5 10" />
            <path className="te-fiapo te-fiapo-2" d="M-6 -1C-1 -1 2 -4 8 -4M-6 1C-1 1 2 5 8 6" />
          </>}
        </motion.svg>
      </AnimatePresence>
    </span>
  );
}

/* ---------- A malha ---------- */
type PropsMalha = {
  linhas: LinhaDoPano[]; cor: (novelo: string) => string;
  /** Espaço para a malha, em px. Sem ele, sai a miniatura. */
  cabe?: number;
  fim?: 'aprovado' | 'desfeito';
  /** Carreiras cujo ponto ainda está no ar: só aparecem quando ele chega. */
  noAr?: string[];
  aceso?: string;
  /** Clicar numa carreira abre a tarefa dela. */
  abrir?: (id: string) => void;
  /** Quem anda em cima da agulha (o Fiscal, na conferência). */
  emCima?: ReactNode;
};
const NADA: string[] = [];
/** A entrega em tricô: uma carreira por tarefa. O que falta fica só no alinhavo. */
export function Malha({ linhas, cor, cabe, fim, noAr = NADA, aceso, abrir, emCima }: PropsMalha) {
  const calmo = useReducedMotion(), mini = cabe == null, ponto = mini ? 5 : 10;
  const h = mini ? alturaDaCarreira(linhas.length, 50, 5) : alturaDaCarreira(linhas.length, cabe);
  // Quem já estava pronto quando a tela abriu aparece pronto; só o que muda com a tela aberta é tecido na frente da pessoa.
  const [antes] = useState(() => new Set(linhas.filter((l) => l.como === 'tecida' || l.como === 'frouxa').map((l) => l.id)));
  const n = linhas.length;
  return (
    <div className={`te-malha${mini ? ' te-mini' : ''}${fim ? ` f-${fim}` : ''}`}>
      {emCima}
      <i className="te-agulha" aria-hidden><i /></i>
      <div className="te-carreiras">
        {linhas.map((l, i) => {
          const feita = (l.como === 'tecida' || l.como === 'frouxa') && !noAr.includes(l.id), c = cor(l.novelo);
          return (
            <span key={l.id} data-carreira={l.id} onClick={abrir && (() => abrir(l.id))} className={`te-carreira c-${feita ? l.como : l.como === 'tecida' || l.como === 'frouxa' ? 'tecendo' : l.como}${aceso === l.id ? ' aceso' : ''}`} style={{ height: h, '--cor': c } as CSSProperties}>
              {feita && fim !== 'desfeito' && (
                <motion.i className="te-pontos" style={{ backgroundImage: estampa(c), backgroundSize: mini ? '7px 5px' : undefined }}
                  initial={calmo || antes.has(l.id) ? false : { clipPath: 'inset(0% 100% 0% 0%)' }} animate={{ clipPath: 'inset(0% 0% 0% 0%)' }} transition={{ duration: 0.62, ease: [0.3, 0.1, 0.2, 1] }} />
              )}
              {l.como === 'frouxa' && feita && !mini && fim !== 'desfeito' && <svg className="te-solto" width="22" height="30" viewBox="0 0 22 30" aria-hidden><path d="M0 6C10 4 18 8 14 15C11 21 4 18 7 13C10 8 20 14 17 27" /></svg>}
              {fim === 'desfeito' && (l.como === 'tecida' || l.como === 'frouxa') && (
                // Lã desmanchada guarda a onda do ponto: é assim que se vê que ali já houve malha.
                <motion.svg className="te-onda" viewBox={`0 0 196 ${ponto * 2}`} preserveAspectRatio="none" aria-hidden initial={calmo ? false : { opacity: 0, x: 26 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: (n - 1 - i) * 0.12 }}>
                  <path d={`M0 10${Array.from({ length: 14 }, (_, k) => `q3.5 ${k % 2 ? 9 : -9} 14 0`).join('')}`} />
                </motion.svg>
              )}
            </span>
          );
        })}
      </div>
      {fim === 'aprovado' && !mini && (
        <motion.span className="te-etiqueta" initial={calmo ? false : { y: -34, rotate: -16, opacity: 0 }} animate={{ y: 0, rotate: -4, opacity: 1 }} transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 210, damping: 9, delay: 0.1 }}>aprovado<i /></motion.span>
      )}
    </div>
  );
}

/** A malha pequena das listas, com quem teceu sentado na agulha. `por` acha o avatar de quem aparece nas carreiras. */
export function Amostra({ linhas, por, fim }: { linhas: LinhaDoPano[]; por: (novelo: string) => { avatar: Avatar; nome: string } | undefined; fim?: PropsMalha['fim'] }) {
  const quem = [...new Set(linhas.map((l) => l.novelo))].slice(0, 3);
  return (
    <span className="te-mostra">
      <span className="te-mostra-quem">{quem.map((id) => { const n = por(id); return n ? <span key={id}><NoveloAvatar a={n.avatar} tam={quem.length > 2 ? 42 : 48} titulo={n.nome} quieto /></span> : null; })}</span>
      <Malha linhas={linhas} cor={(id) => corDoFio(por(id))} fim={fim} />
    </span>
  );
}

/* ---------- A bola de lã do gasto ---------- */
/** O que ainda resta gastar, como uma bola de lã que diminui enquanto o fio corre. */
export function Bola({ resto, tam = 52, cor = 'var(--brand)' }: { resto: number; tam?: number; cor?: string }) {
  const k = 0.4 + 0.6 * Math.sqrt(Math.max(0, Math.min(1, resto)));
  return (
    <svg className="te-bola" width={tam} height={tam} viewBox="0 0 52 52" style={{ '--cor': cor } as CSSProperties} aria-hidden>
      <path className="te-bola-ponta" d="M25 46C34 50 40 44 51 47" />
      <g style={{ transform: `translate(25px, 47px) scale(${k}) translate(-25px, -47px)` }} className="te-bola-g">
        <circle className="te-bola-c" cx="25" cy="25" r="22" />
        <path className="te-bola-r" d="M5 17C17 9 34 10 44 20M3.5 25C16 15 37 18 46 30M5 33C15 23 35 26 43 37M10 40.5C18 32 31 34 36 43.5M14 6.5C8 17 8 33 15 44M23 3.5C15 15 16 35 25 47M33 5C41 14 43 26 40 39" />
        <path className="te-bola-l" d="M12 12C16 7.5 22 6 28 6.5" />
      </g>
    </svg>
  );
}
