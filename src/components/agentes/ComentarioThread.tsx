/**
 * Um comentário com as respostas: autor, há quanto tempo, @menções destacadas, "/editar" com o
 * botão Rodar, resolver/reabrir, dobrar as respostas e responder ali mesmo.
 * Adaptado do comment-thread do affectUI (MIT), no estilo do trama. Ver THIRD_PARTY_NOTICES.md.
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Avatar, Icon } from '../ui';
import { useTrama } from '../../data/store';
import { useComentarios } from '../../data/comentariosStore';
import { apelido, comandoEditar, haQuanto, pedacos, type Comentario, type PedidoIA } from '../../data/comentarios';

/** Campo de escrever comentário/resposta, com sugestão de @pessoa e aviso do /editar. */
export function CompositorComentario({ onEnviar, onCancelar, placeholder = 'Comentar…', rotulo = 'Comentar', autoFocus, compacto }: {
  onEnviar: (texto: string) => void; onCancelar?: () => void; placeholder?: string; rotulo?: string; autoFocus?: boolean; compacto?: boolean;
}) {
  const people = useTrama((s) => s.people);
  const [texto, setTexto] = useState('');
  const [sug, setSug] = useState(0);
  const [caret, setCaret] = useState(0);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (autoFocus) ta.current?.focus(); }, [autoFocus]);
  useEffect(() => { const el = ta.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; }, [texto]);
  const q = /(?:^|\s)@([\p{L}\p{N}._-]*)$/u.exec(texto.slice(0, caret))?.[1];
  const opcoes = q == null ? [] : Object.entries(people).map(([id, p]) => ({ id, nome: p.name, ap: apelido(p.name) || id.toLowerCase() }))
    .filter((o) => o.ap.startsWith(apelido(q) || '') || o.nome.toLowerCase().includes(q.toLowerCase())).slice(0, 5);
  const escolher = (ap: string) => {
    const ini = texto.slice(0, caret).replace(/@[\p{L}\p{N}._-]*$/u, `@${ap} `);
    const novo = ini + texto.slice(caret);
    setTexto(novo); setSug(0);
    window.setTimeout(() => { const el = ta.current; if (el) { el.focus(); el.setSelectionRange(ini.length, ini.length); setCaret(ini.length); } }, 0);
  };
  const enviar = () => { const t = texto.trim(); if (!t) return; onEnviar(t); setTexto(''); setCaret(0); };
  const ehPedido = comandoEditar(texto) != null;
  return (
    <div className={`cm-comp${compacto ? ' compacto' : ''}`}>
      <div className="cm-comp-campo">
        <textarea ref={ta} value={texto} rows={1} placeholder={placeholder} aria-label={placeholder}
          onChange={(e) => { setTexto(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (opcoes.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setSug((i) => (i + (e.key === 'ArrowDown' ? 1 : opcoes.length - 1)) % opcoes.length); return; }
            if (opcoes.length && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); escolher(opcoes[Math.min(sug, opcoes.length - 1)].ap); return; }
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); }
            if (e.key === 'Escape') { e.preventDefault(); if (texto) setTexto(''); else onCancelar?.(); }
          }} />
        <button className="btn p sm" disabled={!texto.trim()} onClick={enviar} aria-label={rotulo} title={`${rotulo} (Enter)`}><Icon name="send" size={13} /></button>
        {opcoes.length > 0 && (
          <div className="cm-sug float" role="listbox" aria-label="Pessoas">
            {opcoes.map((o, i) => (
              <button key={o.id} role="option" aria-selected={i === sug} className={i === sug ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); escolher(o.ap); }}>
                <Avatar id={o.id} sm /><span className="ell">{o.nome}</span><small>@{o.ap}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <small className="cm-dica">{ehPedido ? <><Icon name="spark" size={11} />Vira um pedido para a IA, com o botão Rodar.</> : <>@nome chama alguém · /editar pede à IA · Shift+Enter quebra a linha</>}</small>
    </div>
  );
}

const ROTULO_ALVO = { elemento: 'Elemento', espaco: 'Espaço', pipecard: 'Card do pipe', tela: 'Tela ao vivo', pagina: 'Tela' } as const;

function Texto({ texto }: { texto: string }) {
  return (
    <p className="cm-texto">
      {pedacos(texto).map((p, i) => p.t === 'mencao' ? <span key={i} className="cm-mencao">{p.v}</span>
        : p.t === 'comando' ? <span key={i} className="cm-cmd">{p.v}</span>
          : <span key={i}>{p.v}</span>)}
    </p>
  );
}

function Pedido({ pedido, onRodar, agora }: { pedido: PedidoIA; onRodar: () => void; agora: number }) {
  return (
    <div className="cm-pedido">
      <Icon name="spark" size={13} />
      <span className="grow">{pedido.rodadoEm ? `Enviado à IA ${haQuanto(pedido.rodadoEm, agora)}` : 'Pedido para a IA'}</span>
      <button className="btn sm" onClick={onRodar} title="Manda este pedido para a IA no chat">
        <Icon name="play" size={12} />{pedido.rodadoEm ? 'Rodar de novo' : 'Rodar'}
      </button>
    </div>
  );
}

export function ComentarioThread({ c, nomeAlvo, onIr, onRodar, aberto: aberto0 = false, destacar }: {
  c: Comentario; nomeAlvo?: string; onIr?: () => void; onRodar: (pedido: string, respostaId?: string) => void; aberto?: boolean; destacar?: boolean;
}) {
  const reduce = useReducedMotion();
  const people = useTrama((s) => s.people);
  const st = useComentarios();
  const [aberto, setAberto] = useState(aberto0 || c.respostas.length <= 2);
  const [respondendo, setRespondendo] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { const t = window.setInterval(() => setAgora(Date.now()), 30_000); return () => window.clearInterval(t); }, []);
  useEffect(() => { if (destacar) ref.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }, [destacar, reduce]);
  const nome = (id: string) => people[id]?.name ?? id;
  const ocultas = aberto ? 0 : c.respostas.length - 1;
  const visiveis = aberto ? c.respostas : c.respostas.slice(-1);
  return (
    <article ref={ref} className={`cm-thread${c.resolvido ? ' resolvido' : ''}${destacar ? ' destaque' : ''}`} aria-label={`Comentário de ${nome(c.autor)}`}>
      <header className="cm-hd">
        <Avatar id={c.autor} sm />
        <span className="cm-quem"><b className="ell">{nome(c.autor)}</b><time dateTime={new Date(c.criado).toISOString()}>{haQuanto(c.criado, agora)}</time></span>
        <button className={`cm-resolver${c.resolvido ? ' on' : ''}`} onClick={() => (c.resolvido ? st.reabrir(c.id) : st.resolver(c.id))}
          aria-pressed={c.resolvido} title={c.resolvido ? 'Reabrir a conversa' : 'Marcar como resolvido'} aria-label={c.resolvido ? 'Reabrir' : 'Resolver'}>
          <Icon name="ok" size={14} />
        </button>
      </header>
      {onIr && (
        <button className="cm-alvo" onClick={onIr} title="Mostrar no quadro">
          <Icon name={c.alvo.tipo === 'espaco' ? 'grid' : c.alvo.tipo === 'tela' ? 'monitor' : 'target'} size={12} />
          <span className="ell">{nomeAlvo || ROTULO_ALVO[c.alvo.tipo]}</span>
        </button>
      )}
      <Texto texto={c.texto} />
      {c.pedido && <Pedido pedido={c.pedido} agora={agora} onRodar={() => onRodar(c.pedido!.texto)} />}
      {c.resolvido && c.resolvidoPor && <div className="cm-resolvido"><Icon name="ok" size={12} />Resolvido por {nome(c.resolvidoPor).split(' ')[0]}{c.resolvidoEm ? ` ${haQuanto(c.resolvidoEm, agora)}` : ''}</div>}

      {c.respostas.length > 0 && (
        <div className="cm-respostas">
          {ocultas > 0 && (
            <button className="cm-dobra" onClick={() => setAberto(true)} aria-expanded={false}>
              <Icon name="chev-d" size={12} />Ver mais {ocultas} {ocultas === 1 ? 'resposta' : 'respostas'}
            </button>
          )}
          {aberto && c.respostas.length > 2 && (
            <button className="cm-dobra" onClick={() => setAberto(false)} aria-expanded>
              <Icon name="chev-d" size={12} style={{ transform: 'rotate(180deg)' }} />Esconder respostas
            </button>
          )}
          <AnimatePresence initial={false}>
            {visiveis.map((r) => (
              <motion.div key={r.id} className="cm-resp" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }} transition={{ duration: 0.18 }}>
                <span className="cm-hd"><Avatar id={r.autor} sm /><span className="cm-quem"><b className="ell">{nome(r.autor)}</b><time dateTime={new Date(r.criado).toISOString()}>{haQuanto(r.criado, agora)}</time></span></span>
                <Texto texto={r.texto} />
                {r.pedido && <Pedido pedido={r.pedido} agora={agora} onRodar={() => onRodar(r.pedido!.texto, r.id)} />}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {respondendo ? (
        <CompositorComentario autoFocus compacto placeholder="Responder… (@nome, /editar)" rotulo="Responder"
          onEnviar={(t) => { st.responder(c.id, t); setRespondendo(false); setAberto(true); }} onCancelar={() => setRespondendo(false)} />
      ) : (
        <button className="cm-responder" onClick={() => setRespondendo(true)}><Icon name="reply" size={13} />Responder</button>
      )}
    </article>
  );
}
