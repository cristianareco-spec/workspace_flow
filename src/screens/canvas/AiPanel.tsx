import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTrama } from '../../data/store';
import { desktop, type Provider } from '../../platform';
import { Avatar, Icon } from '../../components/ui';
import { describeBoard, normalizeMap, type AiMap } from '../../ai/map';
import type { TramaNode } from '../../data/types';
import shared from '../../../electron/map-schema.json';
import { Select } from '../../components/Select';

const NAMES: Record<Provider, string> = { anthropic: 'Claude', openai: 'ChatGPT', gemini: 'Gemini' };
const SUGGESTIONS = [
  'Monte o plano completo de implantação, da descoberta ao acompanhamento pós-entrada em produção',
  'Monte uma trilha de treinamento para usuários finais, com conteúdo pronto de cada etapa',
  'Monte o planejamento das próximas 4 semanas, com marcos e riscos',
];

export type Turn = { prompt: string; who: string; at: string; summary?: string; batch?: string; count?: number; minutes?: number; error?: string; status?: 'draft' | 'applied' | 'discarded'; logAt?: number };

type Props = {
  spaceName: string;
  nodes: TramaNode[];
  turns: Turn[];
  setTurns: (fn: (t: Turn[]) => Turn[]) => void;
  /** Insere o mapa no quadro como rascunho; devolve batch e quantidade de itens. */
  onMap: (map: AiMap) => { batch: string; count: number; minutes: number };
  onApply: (batch: string) => void;
  onDiscard: (batch: string) => void;
  onReview: (batch: string) => void;
  onClose: () => void;
};

/** Painel da IA no canvas: pede um mapa, insere como rascunho tracejado e deixa aplicar, revisar ou descartar. */
export function AiPanel(p: Props) {
  const settings = useTrama((s) => s.settings);
  const setSettings = useTrama((s) => s.setSettings);
  const me = useTrama((s) => s.me);
  const logAi = useTrama((s) => s.logAi);
  const log = useTrama((s) => s.log);
  const [keys, setKeys] = useState<Record<Provider, boolean> | null>(null);
  const [mode, setMode] = useState<'api' | 'colar'>(desktop ? 'api' : 'colar');
  const [prompt, setPrompt] = useState('');
  const [pasted, setPasted] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { desktop?.ai.status().then(setKeys); }, []);
  useEffect(() => {
    if (busy == null) return;
    const t = window.setInterval(() => setTick((x) => x + 1), 1000);
    return () => window.clearInterval(t);
  }, [busy]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); }, [p.turns.length, busy]);

  const configured = (Object.keys(NAMES) as Provider[]).filter((k) => keys?.[k]);
  const provider = configured.includes(settings.provider) ? settings.provider : configured[0];
  const context = describeBoard(p.spaceName, p.nodes.filter((n) => !(n.data as { draft?: boolean }).draft));
  const time = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const insert = (map: AiMap, text: string, model: string, via: string) => {
    const r = p.onMap(map);
    const at = Date.now();
    logAi({ at, provider: via, model, via: 'app', action: `Criou ${r.count} rascunhos: ${text.slice(0, 80)}`, space: p.spaceName, result: 'Aguardando revisão' });
    log({ who: 'claude', label: NAMES[provider as Provider] ?? 'IA', what: `criou ${r.count} rascunhos em`, obj: p.spaceName, where: p.spaceName });
    p.setTurns((t) => [...t.slice(0, -1), { ...t[t.length - 1], summary: map.summary, batch: r.batch, count: r.count, minutes: r.minutes, status: 'draft', logAt: at }]);
  };

  const ask = async (text: string) => {
    if (!text.trim() || busy != null || !desktop || !provider) return;
    setPrompt('');
    p.setTurns((t) => [...t, { prompt: text, who: me, at: time() }]);
    setBusy(Date.now());
    try {
      const out = await desktop.ai.generate({ provider, model: settings.models[provider], prompt: text, context });
      insert(normalizeMap(out.map), text, out.model, provider);
    } catch (e) {
      const msg = String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
      p.setTurns((t) => [...t.slice(0, -1), { ...t[t.length - 1], error: msg }]);
    } finally {
      setBusy(null);
    }
  };

  const fromPaste = () => {
    try {
      const s = pasted.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
      const raw = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
      const map = normalizeMap(raw);
      if (!map.phases.length) throw new Error('sem fases');
      p.setTurns((t) => [...t, { prompt: 'Mapa colado de um chat de IA', who: me, at: time() }]);
      insert(map, 'mapa colado', 'chat', 'colado');
      setPasted('');
    } catch {
      p.setTurns((t) => [...t, { prompt: 'Mapa colado', who: me, at: time(), error: 'Não reconheci o JSON. Copie a resposta inteira do chat, começando em { e terminando em }.' }]);
    }
  };

  const instructions = `${shared.system}\n\nDevolva apenas um bloco JSON que siga exatamente este JSON Schema:\n${JSON.stringify(shared.schema)}\n\nContexto do espaço atual:\n${context}\n\nPedido:\n${prompt || '(descreva aqui o que quer montar)'}`;

  return (
    <aside className="float pop cv-float ai-panel" aria-label="Painel da IA">
      <header className="row" style={{ justifyContent: 'space-between', padding: '10px 10px 10px 14px', borderBottom: '1px solid var(--border)' }}>
        <div className="row" style={{ gap: 8 }}>
          <Avatar id="claude" sm />
          {desktop && configured.length > 1 ? (
            <Select className="ai-select" value={provider} onChange={(v) => setSettings({ provider: v })} label="Provedor de IA" minWidth={140}
              options={configured.map((k) => ({ value: k, label: NAMES[k] }))} />
          ) : <span style={{ fontWeight: 600 }}>{provider ? NAMES[provider] : 'IA'}</span>}
        </div>
        <div className="row" style={{ gap: 4 }}>
          <div className="seg" style={{ height: 28 }}>
            <button className={mode === 'api' ? 'on' : ''} onClick={() => setMode('api')} disabled={!desktop}>Pedir</button>
            <button className={mode === 'colar' ? 'on' : ''} onClick={() => setMode('colar')}>Colar resposta</button>
          </div>
          <button className="btn g i" aria-label="Fechar painel" onClick={p.onClose}><Icon name="x" /></button>
        </div>
      </header>

      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
        <div className="mono t3">CONECTADO AO ESPAÇO</div>
        <div className="row" style={{ gap: 6, marginTop: 6 }}>
          <span className="chipm"><Icon name="grid" size={13} />{p.spaceName}</span>
          <span className="chipm mono">{p.nodes.filter((n) => n.type !== 'phase').length} ITENS</span>
        </div>
      </div>

      <div ref={listRef} style={{ flex: 1, overflow: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {p.turns.length === 0 && (
          <div className="t2" style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span>Descreva o que quer montar. A IA desenha fases, etapas, decisões, marcos, checklists e o conteúdo de cada etapa, tudo como rascunho.</span>
            {SUGGESTIONS.map((s) => <button key={s} className="ai-sug" onClick={() => setPrompt(s)}>{s}</button>)}
          </div>
        )}
        {p.turns.map((t, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="ai-user">{t.prompt}<div className="mono t3" style={{ marginTop: 4 }}>{t.at}</div></div>
            {t.error && <div className="ai-msg" style={{ color: 'var(--crit)' }}>{t.error}</div>}
            {t.batch && (
              <div className="ai-msg">
                <div className="mono t3" style={{ marginBottom: 4 }}>{(provider && NAMES[provider] || 'IA').toUpperCase()}</div>
                <div>{t.summary || `Proposta com ${t.count} itens.`}</div>
                <div className="row t3" style={{ justifyContent: 'space-between', marginTop: 8 }}>
                  <span className="mono">{t.count} ITENS</span><span className="mono">TEMPO TOTAL {t.minutes} MIN</span>
                </div>
                {t.status === 'draft' ? (
                  <div className="row" style={{ gap: 6, marginTop: 10 }}>
                    <button className="btn p" onClick={() => p.onApply(t.batch!)}>Aplicar {t.count} itens</button>
                    <button className="btn" onClick={() => p.onReview(t.batch!)}>Revisar um a um</button>
                    <button className="btn g" onClick={() => p.onDiscard(t.batch!)}>Descartar</button>
                  </div>
                ) : <div className="mono t3" style={{ marginTop: 8 }}>{t.status === 'applied' ? 'APLICADO' : 'DESCARTADO'}</div>}
              </div>
            )}
          </div>
        ))}
        {busy != null && (
          <div className="ai-msg row" style={{ gap: 8 }}>
            <span className="ai-spin" />Montando o mapa… <span className="mono t3">{Math.floor((Date.now() - busy) / 1000)}S</span>
            <span hidden>{tick}</span>
          </div>
        )}
      </div>

      {mode === 'api' ? (
        desktop && configured.length === 0 && keys ? (
          <div style={{ padding: 14, borderTop: '1px solid var(--border)', fontSize: 13 }} className="t2">
            Conecte Claude, ChatGPT ou Gemini em <Link to="/ajustes">Ajustes → Inteligência artificial</Link>, ou use <b>Colar resposta</b> com qualquer chat de IA.
          </div>
        ) : (
          <form style={{ padding: 10, borderTop: '1px solid var(--border)', display: 'flex', gap: 8, alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); ask(prompt); }}>
            <textarea className="field" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={`Pedir ao ${provider ? NAMES[provider] : 'Claude'}`} aria-label="Pedido para a IA"
              style={{ flex: 1, resize: 'none' }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) ask(prompt); }} />
            <button className="btn p" disabled={!prompt.trim() || busy != null}>Enviar</button>
          </form>
        )
      ) : (
        <div style={{ padding: 10, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="t2" style={{ fontSize: 12, lineHeight: '16px' }}>1. Escreva o pedido e copie as instruções. 2. Cole no Claude, ChatGPT ou Gemini. 3. Cole a resposta aqui.</span>
          <textarea className="field" rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="O que montar" aria-label="Pedido" onKeyDown={(e) => e.stopPropagation()} style={{ resize: 'none' }} />
          <button className="btn" onClick={() => { navigator.clipboard.writeText(instructions); setCopied(true); setTimeout(() => setCopied(false), 1600); }}>{copied ? 'Instruções copiadas' : 'Copiar instruções para o chat'}</button>
          <textarea className="field" rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Cole aqui a resposta (JSON)" aria-label="Resposta da IA" onKeyDown={(e) => e.stopPropagation()} onPaste={(e) => e.stopPropagation()} style={{ resize: 'none' }} />
          <button className="btn p" disabled={!pasted.trim()} onClick={fromPaste}>Inserir no canvas</button>
        </div>
      )}
    </aside>
  );
}
