/**
 * Escolha do modelo da IA de um novelo (0.38): Padrão da assinatura, Opus, Sonnet, Haiku, Fable ou
 * outro nome digitado (útil no Codex e no Gemini e para modelos que ainda vão sair).
 * - `compacto`: uma lista suspensa (painel rápido de criação).
 * - completo: cartões com nome e dica (etapa "Onde e quanto").
 */
import { useState } from 'react';
import type { Motor } from '../data/novelos';
import { MODELOS_CLAUDE, nomeDoModelo, normModelo, opcoesDoMotor } from '../data/modelosIA';

const OUTRO = '__outro';

export function EscolhaModelo({ motor, valor, onChange, compacto }: { motor: Motor; valor?: string; onChange: (m: string | undefined) => void; compacto?: boolean }) {
  const opcoes = opcoesDoMotor(motor);
  const conhecido = !valor || opcoes.some((o) => o.id === valor);
  const [digitando, setDigitando] = useState(!conhecido);
  const [texto, setTexto] = useState(conhecido ? '' : valor ?? '');
  const escolher = (id: string) => {
    if (id === OUTRO) { setDigitando(true); onChange(normModelo(texto) || undefined); return; }
    setDigitando(false); onChange(id || undefined);
  };
  const digitar = (v: string) => { setTexto(v); onChange(normModelo(v) || undefined); };
  const atual = digitando ? OUTRO : valor ?? '';
  const invalido = digitando && texto.trim() !== '' && !normModelo(texto);
  const dicaPadrao = motor === 'codex' ? 'O que o Codex já usa' : motor === 'gemini' ? 'O que o Gemini CLI já usa' : 'O que a sua assinatura já usa';
  const ph = motor === 'codex' ? 'ex.: nome do modelo do Codex' : motor === 'gemini' ? 'ex.: nome do modelo do Gemini' : `ex.: ${MODELOS_CLAUDE[0].id}`;

  const campo = digitando && (
    <span className="nv-mod-outro">
      <input value={texto} maxLength={64} placeholder={ph} aria-label="Nome do modelo" aria-invalid={invalido} onChange={(e) => digitar(e.target.value)} />
      {invalido && <small className="nv-mod-erro">Só letras, números e . - _ : (sem espaço)</small>}
    </span>
  );

  if (compacto) {
    return (
      <span className="nv-mod-compacto">
        <select value={atual} aria-label="Modelo" onChange={(e) => escolher(e.target.value)}>
          <option value="">Padrão da assinatura</option>
          {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
          <option value={OUTRO}>Outro modelo…</option>
        </select>
        {campo}
      </span>
    );
  }
  return (
    <div className="nv-mod">
      <div className="nv-mod-grade" role="radiogroup" aria-label="Modelo">
        {[{ id: '', nome: 'Padrão', dica: dicaPadrao }, ...opcoes, { id: OUTRO, nome: 'Outro', dica: 'Digite o nome exato do modelo' }].map((o) => (
          <button key={o.id || 'padrao'} type="button" role="radio" aria-checked={atual === o.id} className={atual === o.id ? 'on' : ''} onClick={() => escolher(o.id)}>
            <b>{o.nome}</b><small>{o.dica}</small>
          </button>
        ))}
      </div>
      {campo}
      <small className="t3">{motor === 'auto'
        ? 'No automático, o modelo do Claude vale quando o trabalho roda no Claude (assinatura ou chave). Nas outras IAs, vai o padrão delas.'
        : motor === 'api'
          ? 'Com a chave de API, o modelo escolhido aqui vale no lugar do de Ajustes, quando for da mesma IA.'
          : `Escolhido: ${nomeDoModelo(valor)}. Se a sua conta não tiver acesso a ele, o trabalho para e avisa.`}</small>
    </div>
  );
}
