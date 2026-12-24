/**
 * O que acompanha a pessoa em qualquer tela (0.42.1, pedido do dono): a IA, as conversas, os comentários, o sino e o
 * tema moram no alto, à direita, sempre no mesmo lugar. A barra lateral fica só com o que leva de uma tela a outra.
 *
 * - Tudo aqui abre algo por cima da tela em que a pessoa está, sem tirá-la de lá. Por isso fica junto.
 * - O sino tem mais presença que os vizinhos (ver BotaoNotificacoes).
 * - A lua vira sol, e o sol vira lua, no mesmo desenho: o disco encolhe, a mordida sai e os raios abrem.
 * - A troca de tema varre a tela de um lado ao outro (trocarTema). Com movimento reduzido ou no modo leve, troca direto.
 */
import { useId } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useTrama } from '../data/store';
import { useComentarios, useComentariosUI } from '../data/comentariosStore';
import { chavePagina, contarAbertos, doEspaco } from '../data/comentarios';
import { atalho } from '../data/atalho';
import { useChatUI } from './ChatDock';
import { useConversas } from './Conversas';
import { BotaoNotificacoes } from './agentes/CentralNotificacoes';
import { Icon } from './ui';
import '../styles/topo.css';

type Tema = 'light' | 'dark';
let vez = 0;

/**
 * Troca o tema. A tela nova entra varrendo: o escuro chega da esquerda para a direita, o claro volta da direita para
 * a esquerda. Quem pediu menos movimento (sistema ou modo leve), ou o navegador que não sabe fazer, troca direto.
 */
export function trocarTema(para: Tema) {
  const raiz = document.documentElement;
  const aplicar = () => { flushSync(() => useTrama.getState().setSettings({ theme: para })); raiz.dataset.theme = para; };
  const doc = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<unknown> } };
  const quieto = raiz.classList.contains('leve') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (quieto || typeof doc.startViewTransition !== 'function') { aplicar(); return; }
  const minha = ++vez, fim = () => { if (minha === vez) delete raiz.dataset.temaVai; };
  raiz.dataset.temaVai = para === 'dark' ? 'dir' : 'esq';
  try { doc.startViewTransition(aplicar).finished.then(fim, fim); } catch { fim(); aplicar(); }
}

/** Lua no tema claro, sol no escuro: o desenho mostra para onde o clique leva, e um vira o outro. */
function Astro({ sol }: { sol: boolean }) {
  const id = useId().replace(/[^A-Za-z0-9]/g, '');
  return (
    <svg className={`tpo-astro${sol ? ' sol' : ''}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <defs>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28"><rect x="-2" y="-2" width="28" height="28" fill="#fff" stroke="none" /><circle className="tpo-mordida" cx="17.5" cy="7.5" r="6.5" fill="#000" stroke="none" /></mask>
        <clipPath id={`${id}c`}><circle cx="12" cy="12" r="8.9" /></clipPath>
      </defs>
      <g className="tpo-corpo">
        <circle cx="12" cy="12" r="8" mask={`url(#${id}m)`} />
        <g clipPath={`url(#${id}c)`}><circle className="tpo-mordida" cx="17.5" cy="7.5" r="6.5" /></g>
      </g>
      <path className="tpo-raios" d="M12 1.6v2.2M12 20.2v2.2M1.6 12h2.2M20.2 12h2.2M4.65 4.65l1.55 1.55M17.8 17.8l1.55 1.55M4.65 19.35l1.55-1.55M17.8 6.2l1.55-1.55" />
    </svg>
  );
}

/** O botão do tema. Vale em qualquer barra do alto (telas do trama e o quadro). */
export function BotaoTema() {
  const tema = useTrama((s) => s.settings.theme), escuro = tema === 'dark';
  return (
    <button type="button" className="btn g i tpo-b tpo-tema" data-dica={escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'} aria-label={escuro ? 'Tema claro' : 'Tema escuro'} onClick={() => trocarTema(escuro ? 'light' : 'dark')}>
      <Astro sol={escuro} />
    </button>
  );
}

/** O grupo do alto das telas do trama (fora do quadro, que tem a barra dele). */
export function Topo() {
  const ia = useChatUI((s) => s.open);
  const conversas = useConversas((s) => s.open);
  const naoLidas = useConversas((s) => Object.values(s.unread).reduce((a, b) => a + b, 0));
  // Comentários desta tela: escopo "pagina:/rota"
  const chave = chavePagina(useLocation().pathname);
  const abertos = useComentarios((s) => contarAbertos(doEspaco(s.lista, chave)));
  const comentando = useComentariosUI((s) => s.aberto && s.espaco === chave);
  const conta = (n: number) => (n > 99 ? '99+' : n);
  return (
    <div className="tpo" role="group" aria-label="Sempre à mão">
      <button type="button" className={`btn g i tpo-b tpo-ia${ia ? ' on' : ''}`} aria-pressed={ia} aria-label="Conversar com a IA" data-dica={`Conversar com a IA (${atalho('J')})`} onClick={() => useChatUI.getState().toggle()}><Icon name="spark" /></button>
      <button type="button" className={`btn g i tpo-b${conversas ? ' on' : ''}`} aria-pressed={conversas} aria-label={`Conversas (WhatsApp, Slack…)${naoLidas ? `, ${naoLidas} por ler` : ''}`} data-dica="Conversas: WhatsApp, Slack, e-mail" onClick={() => useConversas.getState().toggle()}>
        <Icon name="chat" />{naoLidas > 0 && <span className="tpo-n">{conta(naoLidas)}</span>}
      </button>
      <button type="button" data-cm-gatilho className={`btn g i tpo-b${comentando ? ' on' : ''}`} aria-pressed={comentando} aria-label={`Comentários desta tela${abertos ? `, ${abertos} abertos` : ''}`} data-dica="Comentários desta tela" onClick={() => useComentariosUI.getState().alternar(chave)}>
        <Icon name="comment" />{abertos > 0 && <span className="tpo-n">{conta(abertos)}</span>}
      </button>
      <BotaoNotificacoes />
      <BotaoTema />
    </div>
  );
}
