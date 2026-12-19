import { useEffect, useRef, useState } from 'react';
import { useTrama } from '../data/store';
import { Icon } from './ui';

/** As quatro aparências: duas claras e duas escuras. "Preto" é preto de verdade, sem azulado. */
export const APARENCIAS = [
  { id: 'claro', nome: 'Claro', theme: 'light', puro: false, cor: '#F2F3F5' },
  { id: 'branco', nome: 'Branco', theme: 'light', puro: true, cor: '#FFFFFF' },
  { id: 'escuro', nome: 'Escuro', theme: 'dark', puro: false, cor: '#0E1118' },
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
            <button key={a.id} role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => setSettings({ theme: a.theme, puro: a.puro })}>
              <i style={{ background: a.cor }} data-escuro={a.theme === 'dark' || undefined} data-pontos={pontos || undefined} />
              <span>{a.nome}</span>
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

/** Botão do quadro que abre as opções de fundo. */
export function FundoBotao() {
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
      <button className="btn g i" aria-label="Fundo do quadro" title="Fundo do quadro" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}><Icon name="palette" /></button>
      {aberto && <div className="fundo-pop float pop" role="dialog" aria-label="Fundo do quadro"><FundoOpcoes /></div>}
    </span>
  );
}
