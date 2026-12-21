/**
 * Compartilhar o trama e avaliar (beta 0.39). Tudo de verdade, sem servidor:
 * - Compartilhar: o link público de download (página de versões no GitHub), copiado ou aberto no WhatsApp e no LinkedIn.
 * - Avaliar: nota de 1 a 5 e um comentário. Fica guardada neste computador e, se a pessoa quiser,
 *   vai ao time do trama por uma página do GitHub já preenchida (a pessoa confere e envia; nada sai sozinho).
 * Textos na voz do trama (docs/VOZ.md); motion do kit (MarcaMotion).
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { desktop } from '../platform';
import { config, marcaPadrao } from '../config';
import { Icon } from './ui';
import { notify } from './Notice';
import { Ponto, TextoAnimado } from './MarcaMotion';

/** Repositório público do trama. Uma instalação com outra marca não aponta para o trama: os botões somem. */
const REPO = (import.meta.env.VITE_REPO_PUBLICO as string | undefined) ?? (marcaPadrao ? 'cristianareco-spec/workspace_flow' : '');
export const LINK_DOWNLOAD = REPO ? `https://github.com/${REPO}/releases/latest` : '';
const VERSAO = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';

export const NOTAS = ['Não funcionou para mim', 'Precisa melhorar', 'Dá para usar', 'Gostei', 'Virou parte do meu dia'] as const;

type Avaliacao = { nota: number; texto: string; em: number; enviada?: boolean };
export const useCompartilhar = create<{ aberto: boolean; aba: 'compartilhar' | 'avaliar'; abrir: (aba?: 'compartilhar' | 'avaliar') => void; fechar: () => void }>((set) => ({
  aberto: false, aba: 'compartilhar',
  abrir: (aba = 'compartilhar') => set({ aberto: true, aba }), fechar: () => set({ aberto: false }),
}));
/** Avaliações feitas neste computador (só aqui; não vão a lugar nenhum sem a pessoa enviar). */
export const useAvaliacoes = create<{ lista: Avaliacao[]; guardar: (a: Avaliacao) => void; marcarEnviada: (em: number) => void }>()(persist((set) => ({
  lista: [],
  guardar: (a) => set((s) => ({ lista: [a, ...s.lista].slice(0, 20) })),
  marcarEnviada: (em) => set((s) => ({ lista: s.lista.map((x) => (x.em === em ? { ...x, enviada: true } : x)) })),
}), { name: 'trama.avaliacoes' }));

/** Mensagem pronta para mandar a alguém. */
export const mensagemConvite = () => `Estou usando o ${config.name} para organizar o trabalho em quadros. Baixe aqui: ${LINK_DOWNLOAD}`;

/** Endereço da página do GitHub já preenchida com a avaliação (a pessoa confere e envia lá). */
export function linkAvaliacao(a: { nota: number; texto: string }, versao = VERSAO) {
  const titulo = `Avaliação ${a.nota}/5: ${NOTAS[a.nota - 1]}`;
  const corpo = [`Nota: ${a.nota} de 5 (${NOTAS[a.nota - 1]})`, '', a.texto.trim() || '(sem comentário)', '', `Versão: ${versao || 'sem número'}`, `Sistema: ${desktop?.platform ?? 'navegador'}`].join('\n');
  return `https://github.com/${REPO}/issues/new?labels=${encodeURIComponent('avaliação')}&title=${encodeURIComponent(titulo)}&body=${encodeURIComponent(corpo)}`;
}

const abrirFora = (url: string) => (desktop ? desktop.browser.external(url) : Promise.resolve(void window.open(url, '_blank', 'noopener')));
const copiar = (t: string, ok: string) => navigator.clipboard?.writeText(t).then(() => notify(ok), () => notify('Não deu para copiar agora. Tente de novo.', 'erro'));

export function Compartilhar() {
  const { aberto, aba, fechar, abrir } = useCompartilhar();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!aberto) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [aberto, fechar]);
  if (!REPO) return null;
  return (
    <AnimatePresence>
      {aberto && (
        <motion.div className="dialog-back" onMouseDown={fechar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="dialog float cp-dlg" role="dialog" aria-label={aba === 'avaliar' ? 'Avaliar o trama' : 'Compartilhar o trama'} onMouseDown={(e) => e.stopPropagation()}
            initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ type: 'spring', stiffness: 360, damping: 30 }}>
            <header className="cp-hd">
              <div className="seg" role="tablist" aria-label="Escolha">
                <button role="tab" aria-selected={aba === 'compartilhar'} className={aba === 'compartilhar' ? 'on' : ''} onClick={() => abrir('compartilhar')}><Icon name="share" size={13} />Compartilhar</button>
                <button role="tab" aria-selected={aba === 'avaliar'} className={aba === 'avaliar' ? 'on' : ''} onClick={() => abrir('avaliar')}><Icon name="star" size={13} />Avaliar</button>
              </div>
              <button className="btn g i sm" onClick={fechar} aria-label="Fechar" title="Fechar (Esc)"><Icon name="x" size={14} /></button>
            </header>
            {aba === 'compartilhar' ? <AbaCompartilhar key="c" /> : <AbaAvaliar key="a" />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function AbaCompartilhar() {
  return (
    <div className="cp-corpo">
      <TextoAnimado as="b" className="cp-tit" texto={`Leve o ${config.name} para o seu time.`} />
      <p className="cp-txt">Quem receber o link baixa o app e começa com uma conta nova, só no computador dela.</p>
      <div className="cp-link">
        <code className="ell" title={LINK_DOWNLOAD}>{LINK_DOWNLOAD.replace('https://', '')}</code>
        <button className="btn p sm" onClick={() => void copiar(LINK_DOWNLOAD, 'Link copiado.')}><Icon name="copy" size={13} />Copiar link</button>
      </div>
      <div className="cp-acoes">
        <button className="btn" onClick={() => void copiar(mensagemConvite(), 'Mensagem copiada. É só colar.')}><Icon name="note" size={14} />Copiar mensagem pronta</button>
        <button className="btn" onClick={() => void abrirFora(`https://wa.me/?text=${encodeURIComponent(mensagemConvite())}`).catch(() => notify('Não deu para abrir o WhatsApp agora.', 'erro'))}><Icon name="chat" size={14} />Mandar no WhatsApp</button>
        <button className="btn" onClick={() => void abrirFora(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(LINK_DOWNLOAD)}`).catch(() => notify('Não deu para abrir o LinkedIn agora.', 'erro'))}><Icon name="open" size={14} />Postar no LinkedIn</button>
      </div>
    </div>
  );
}

function AbaAvaliar() {
  const [nota, setNota] = useState(0);
  const [sobre, setSobre] = useState(0);
  const [texto, setTexto] = useState('');
  const [feita, setFeita] = useState<Avaliacao | null>(null);
  const guardar = useAvaliacoes((s) => s.guardar);
  const marcarEnviada = useAvaliacoes((s) => s.marcarEnviada);
  const mostra = sobre || nota;
  if (feita) {
    return (
      <div className="cp-corpo cp-feita">
        <Ponto jeito="cai" tam={12} />
        <TextoAnimado as="b" className="cp-tit" texto="Obrigado. Isso ajuda muito." />
        <p className="cp-txt">Sua avaliação ficou guardada neste computador. Para chegar ao time do {config.name}, envie pelo GitHub: a página abre pronta, você confere e envia. Precisa entrar com uma conta do GitHub.</p>
        <div className="cp-acoes">
          <button className="btn p" disabled={feita.enviada} onClick={() => void abrirFora(linkAvaliacao(feita)).then(() => { marcarEnviada(feita.em); setFeita({ ...feita, enviada: true }); }).catch(() => notify('Não deu para abrir o navegador agora.', 'erro'))}>
            <Icon name="open" size={14} />{feita.enviada ? 'Página aberta' : 'Enviar ao time'}
          </button>
          <button className="btn g" onClick={() => useCompartilhar.getState().fechar()}>Agora não</button>
        </div>
      </div>
    );
  }
  return (
    <div className="cp-corpo">
      <TextoAnimado as="b" className="cp-tit" texto={`Como está o ${config.name} para você?`} />
      <div className="cp-notas" role="radiogroup" aria-label="Nota de 1 a 5" onMouseLeave={() => setSobre(0)}>
        {NOTAS.map((n, i) => (
          <button key={n} role="radio" aria-checked={nota === i + 1} aria-label={`${i + 1} de 5: ${n}`} title={n}
            className={`cp-nota${i < mostra ? ' on' : ''}`} onMouseEnter={() => setSobre(i + 1)} onFocus={() => setSobre(i + 1)} onBlur={() => setSobre(0)} onClick={() => setNota(i + 1)}>
            <i />
          </button>
        ))}
        <span className="cp-nota-txt" aria-live="polite">{mostra ? NOTAS[mostra - 1] + '.' : 'Escolha de 1 a 5.'}</span>
      </div>
      <textarea className="field cp-coment" rows={3} value={texto} maxLength={1500} onChange={(e) => setTexto(e.target.value)}
        placeholder="O que funcionou e o que travou? (opcional)" aria-label="Comentário" />
      <div className="cp-acoes">
        <button className="btn p" disabled={!nota} onClick={() => { const a = { nota, texto: texto.trim(), em: Date.now() }; guardar(a); setFeita(a); }}>Avaliar</button>
      </div>
    </div>
  );
}
