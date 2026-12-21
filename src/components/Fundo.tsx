import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { CORES_ESPACO, limparCores, varsDoEspaco, type CorId, type CoresEspaco as CoresEspacoT } from '../data/cores';
import { useTrama } from '../data/store';
import { Icon } from './ui';

/** As quatro aparências: duas claras e duas escuras. "Preto" é preto de verdade, sem azulado. */
export const APARENCIAS = [
  { id: 'claro', nome: 'Claro', theme: 'light', puro: false, cor: '#FAFAFA' },
  { id: 'branco', nome: 'Branco', theme: 'light', puro: true, cor: '#FFFFFF' },
  { id: 'escuro', nome: 'Escuro', theme: 'dark', puro: false, cor: '#0A0A0A' },
  { id: 'preto', nome: 'Preto', theme: 'dark', puro: true, cor: '#000000' },
] as const;

/** Seletor de aparência e de pontos no fundo. Usado nos Ajustes e no quadro. */
export function FundoOpcoes() {
  const theme = useTrama((s) => s.settings.theme);
  const puro = useTrama((s) => !!s.settings.puro);
  const pontos = useTrama((s) => s.settings.pontos !== false);
  const setSettings = useTrama((s) => s.setSettings);
  return (
    <div className="fundo-op">
      <div className="fundo-sw" role="radiogroup" aria-label="Aparência">
        {APARENCIAS.map((a) => {
          const on = a.theme === theme && a.puro === puro;
          return (
            <button key={a.id} role="radio" aria-checked={on} aria-label={a.nome} title={a.nome} className={on ? 'on' : ''} onClick={() => setSettings({ theme: a.theme, puro: a.puro })}>
              {/* Prévia do próprio trama nesse fundo: menu, um card e o ponto da marca. */}
              <i className="fundo-prev" style={{ background: a.cor }} data-escuro={a.theme === 'dark' || undefined} data-pontos={pontos || undefined}>
                <b className="fp-menu" /><b className="fp-card"><b className="fp-linha" /><b className="fp-linha curta" /></b><b className="fp-ponto" />
              </i>
            </button>
          );
        })}
      </div>
      <label className="fundo-pt">
        <input type="checkbox" checked={pontos} onChange={(e) => setSettings({ pontos: e.target.checked })} />
        <span>Pontos no fundo do quadro</span>
      </label>
    </div>
  );
}

/** Cor sendo escolhida agora (antes de gravar no espaço). Um lugar só aplica as cores na página: useCoresDoEspaco. */
const usePrevia = create<{ id: string | null; cores: CoresEspacoT | null }>(() => ({ id: null, cores: null }));

/** Aplica as cores do espaço aberto na página inteira (quadro, painéis e janelas) e desfaz ao sair dele. */
export function useCoresDoEspaco(spaceId: string | undefined) {
  const salvas = useTrama((s) => s.spaces.find((x) => x.id === spaceId)?.cores);
  const previa = usePrevia((s) => (s.id === spaceId ? s.cores : null));
  const cores = previa ?? salvas;
  useEffect(() => {
    const vars = varsDoEspaco(cores);
    const raiz = document.documentElement.style;
    // Guarda o que havia antes (uma instalação white-label fixa o próprio acento) e devolve ao sair.
    const antes = Object.keys(vars).map((k) => [k, raiz.getPropertyValue(k)] as const);
    for (const [k, v] of Object.entries(vars)) raiz.setProperty(k, v);
    return () => { for (const [k, v] of antes) { if (v) raiz.setProperty(k, v); else raiz.removeProperty(k); } };
  }, [cores]);
}

/** Cores deste espaço: destaque, setas e cada tipo de elemento. O padrão é a paleta do trama. */
export function CoresEspaco({ spaceId }: { spaceId: string }) {
  const salvas = useTrama((s) => s.spaces.find((x) => x.id === spaceId)?.cores);
  const updateSpace = useTrama((s) => s.updateSpace);
  // Enquanto a pessoa arrasta no seletor, a cor muda na tela na hora; o espaço só é gravado quando ela para.
  const previa = usePrevia((s) => (s.id === spaceId ? s.cores : null));
  const setPrevia = (c: CoresEspacoT | null) => usePrevia.setState({ id: c ? spaceId : null, cores: c });
  const espera = useRef<number | undefined>(undefined);
  const cores = limparCores(previa ?? salvas);
  const pend = useRef<(() => void) | null>(null);
  // Fechar o painel no meio de uma escolha grava a cor em vez de perder.
  useEffect(() => () => { window.clearTimeout(espera.current); pend.current?.(); usePrevia.setState({ id: null, cores: null }); }, []);
  const por = (id: CorId, cor: string | undefined) => {
    const novo = limparCores({ ...cores, [id]: cor });
    window.clearTimeout(espera.current);
    pend.current = null;
    if (cor === undefined) { setPrevia(null); updateSpace(spaceId, { cores: novo }); return; }
    setPrevia(novo ?? {});
    pend.current = () => { pend.current = null; updateSpace(spaceId, { cores: novo }); };
    espera.current = window.setTimeout(() => { pend.current?.(); setPrevia(null); }, 220);
  };
  const atual = (v: string) => { const c = getComputedStyle(document.documentElement).getPropertyValue(v).trim(); return /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888'; };
  return (
    <div className="cores-esp">
      <div className="cores-hd"><b>Cores deste espaço</b>{cores && <button className="cores-volta" onClick={() => { window.clearTimeout(espera.current); pend.current = null; setPrevia(null); updateSpace(spaceId, { cores: undefined }); }}>Voltar às cores do trama</button>}</div>
      <div className="cores-gr">
        {CORES_ESPACO.map((c) => (
          <label key={c.id} className={`cores-it${cores?.[c.id] ? ' on' : ''}`} title={c.dica || undefined}>
            <span className="cores-sw" style={{ background: cores?.[c.id] ?? `var(${c.v})` }}>
              <input type="color" aria-label={`Cor de ${c.nome}`} value={cores?.[c.id] ?? atual(c.v)} onChange={(e) => por(c.id, e.target.value)} />
            </span>
            <span>{c.nome}</span>
            {cores?.[c.id] && <button aria-label={`Voltar ${c.nome} ao padrão`} title="Voltar ao padrão" onClick={(e) => { e.preventDefault(); por(c.id, undefined); }}><Icon name="x" /></button>}
          </label>
        ))}
      </div>
    </div>
  );
}

/** Botão do quadro que abre as opções de fundo e as cores do espaço. */
export function FundoBotao({ spaceId }: { spaceId?: string }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => { window.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', tecla); };
  }, [aberto]);
  return (
    <span ref={ref} className="fundo-bt">
      <button className="btn g i" aria-label="Fundo e cores" title="Fundo e cores do espaço" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}><Icon name="palette" /></button>
      {aberto && <div className="fundo-pop float pop" role="dialog" aria-label="Fundo e cores"><FundoOpcoes />{spaceId && <CoresEspaco spaceId={spaceId} />}</div>}
    </span>
  );
}
