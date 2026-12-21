/**
 * Painel lateral de comentários do espaço: feed com filtros (Todos, Abertos, Meus, Menções),
 * resolver, responder e o compositor. Com um alvo em foco (ex.: "Comentar" no menu do card),
 * mostra só a conversa daquele elemento e o novo comentário vai para ele.
 * "/editar <texto>" vira um pedido; Rodar manda para a IA pelo chat do trama (useChatUI.ask).
 * Comportamento inspirado no comments-panel do affectUI; código próprio.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { Estado } from '../MarcaMotion';
import { useTrama } from '../../data/store';
import { useChatUI } from '../ChatDock';
import { useComentarios, useComentariosUI } from '../../data/comentariosStore';
import { FILTROS, contarAbertos, doAlvo, doEspaco, filtrar, mesmoAlvo, ordenar, promptDoPedido, type Alvo, type Comentario, type Filtro } from '../../data/comentarios';
import { ComentarioThread, CompositorComentario } from './ComentarioThread';

/**
 * `espaco`: o escopo (id do espaço no quadro, ou "pagina:/rota" numa tela do trama).
 * `pagina`: numa tela fora do quadro, o alvo e o nome dela; o painel flutua à direita da tela.
 */
export function PainelComentarios({ espaco, nomeAlvo, onIr, pagina }: {
  espaco: string; nomeAlvo?: (a: Alvo) => string | undefined; onIr?: (a: Alvo) => void;
  pagina?: { alvo: Alvo; nome: string };
}) {
  const reduce = useReducedMotion();
  const foco = useComentariosUI((s) => s.foco);
  const fechar = useComentariosUI((s) => s.fechar);
  const focar = useComentariosUI((s) => s.focar);
  const todos = useComentarios((s) => s.lista);
  const comentar = useComentarios((s) => s.comentar);
  const rodado = useComentarios((s) => s.rodado);
  const me = useTrama((s) => s.me);
  const meuNome = useTrama((s) => s.people[s.me]?.name);
  const nomeEspaco = useTrama((s) => s.spaces.find((x) => x.id === espaco)?.name);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [novo, setNovo] = useState<string | null>(null);
  const eu = useMemo(() => ({ id: me, nome: meuNome }), [me, meuNome]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target instanceof HTMLTextAreaElement)) { e.stopPropagation(); fechar(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [fechar]);

  // Clicar fora fecha o painel (menos no botão que o abre, que já alterna, e em janelas e menus por cima).
  const painel = useRef<HTMLElement>(null);
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || !t.isConnected || painel.current?.contains(t)) return;
      if (t.closest('[data-cm-gatilho], [role="dialog"], [role="menu"], [role="listbox"], .toast, .ctx-menu')) return;
      // Com um comentário ou resposta pela metade, fica aberto: clicar fora não apaga o que a pessoa escreveu.
      const escrevendo = [...(painel.current?.querySelectorAll('textarea, input[type="text"]') ?? [])].some((x) => (x as HTMLTextAreaElement).value.trim());
      if (escrevendo) return;
      fechar();
    };
    // Espera o clique que abriu o painel terminar, para não fechar na mesma hora.
    const id = window.setTimeout(() => document.addEventListener('pointerdown', fora, true), 0);
    return () => { window.clearTimeout(id); document.removeEventListener('pointerdown', fora, true); };
  }, [fechar]);

  const base = useMemo(() => (foco ? doAlvo(todos, foco) : doEspaco(todos, espaco)), [todos, foco, espaco]);
  const contagem = useMemo(() => Object.fromEntries(FILTROS.map((f) => [f.id, f.id === 'todos' ? base.length : filtrar(base, f.id, eu).length])) as Record<Filtro, number>,
    [base, eu]);
  const lista = useMemo(() => ordenar(filtrar(base, filtro, eu)), [base, filtro, eu]);
  const alvoNovo: Alvo = foco ?? pagina?.alvo ?? { tipo: 'espaco', id: espaco, espaco };
  const ondeVazio = pagina ? 'nesta tela' : 'neste espaço';
  const nomeFoco = foco ? nomeAlvo?.(foco) : undefined;

  const rodar = (c: Comentario, pedido: string, respostaId?: string) => {
    useChatUI.getState().ask(promptDoPedido(pedido, c.alvo, c.alvo.tipo === 'pagina' ? pagina?.nome : nomeAlvo?.(c.alvo)), true);
    rodado(c.id, respostaId);
  };

  return (
    <motion.aside ref={painel} className={`cm-painel float${pagina ? ' pagina' : ''}`} role="complementary" aria-label="Comentários"
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}
      onKeyDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <header className="cm-painel-hd">
        <Icon name="comment" size={16} />
        <b className="grow ell">Comentários</b>
        <span className="cm-conta" title="Conversas abertas">{contarAbertos(base)} {contarAbertos(base) === 1 ? 'aberto' : 'abertos'}</span>
        <button className="btn g i sm" onClick={fechar} aria-label="Fechar comentários" title="Fechar (Esc)"><Icon name="x" size={14} /></button>
      </header>
      {foco ? (
        <div className="cm-foco">
          <Icon name="target" size={12} />
          <span className="grow ell">Só: <b>{nomeFoco || (foco.tipo === 'espaco' ? nomeEspaco : 'este elemento')}</b></span>
          <button className="cm-foco-x" onClick={() => focar(null)} title="Ver todos os comentários do espaço">Ver todos</button>
        </div>
      ) : pagina ? <div className="cm-foco"><Icon name="panel" size={12} /><span className="grow ell">Tela <b>{pagina.nome}</b></span></div>
        : nomeEspaco && <div className="cm-foco"><Icon name="grid" size={12} /><span className="grow ell">Espaço <b>{nomeEspaco}</b></span></div>}
      <div className="cm-filtros seg" role="tablist" aria-label="Filtrar comentários">
        {FILTROS.map((f) => (
          <button key={f.id} role="tab" aria-selected={filtro === f.id} className={filtro === f.id ? 'on' : ''} onClick={() => setFiltro(f.id)}>
            {f.rotulo}{contagem[f.id] > 0 && <small>{contagem[f.id]}</small>}
          </button>
        ))}
      </div>
      <div className="cm-lista" aria-live="polite">
        {lista.map((c) => (
          <ComentarioThread key={c.id} c={c} destacar={c.id === novo} aberto={!!foco}
            nomeAlvo={c.alvo.tipo === 'espaco' ? nomeEspaco : c.alvo.tipo === 'pagina' ? pagina?.nome : nomeAlvo?.(c.alvo)}
            onIr={foco && mesmoAlvo(c.alvo, foco) ? undefined : onIr ? () => onIr(c.alvo) : undefined}
            onRodar={(p, rid) => rodar(c, p, rid)} />
        ))}
        {!lista.length && (
          <Estado compacto tipo={filtro === 'abertos' ? 'feito' : 'vazio'}
            titulo={filtro === 'todos' ? (foco ? 'Nenhum comentário aqui ainda.' : `Nenhum comentário ${ondeVazio}.`) : filtro === 'abertos' ? 'Tudo resolvido.' : filtro === 'meus' ? 'Você ainda não comentou.' : 'Ninguém citou você.'}
            texto={filtro === 'todos' ? 'Escreva abaixo. Use @nome para chamar alguém e /editar para pedir uma mudança à IA.' : 'Troque o filtro para ver os outros.'} />
        )}
      </div>
      <footer className="cm-painel-pe">
        <CompositorComentario autoFocus={!!foco} placeholder={foco ? `Comentar em ${nomeFoco || 'este elemento'}…` : pagina ? `Comentar na tela ${pagina.nome}…` : 'Comentar no espaço…'}
          onEnviar={(t) => { const c = comentar(alvoNovo, t); if (c) { setNovo(c.id); if (filtro !== 'todos' && filtro !== 'abertos' && filtro !== 'meus') setFiltro('todos'); } }} />
      </footer>
    </motion.aside>
  );
}

/** Botão "Comentários" da barra de cima do quadro, com o número de conversas abertas no espaço. */
export function BotaoComentarios({ espaco }: { espaco: string }) {
  const abertos = useComentarios((s) => contarAbertos(doEspaco(s.lista, espaco)));
  const on = useComentariosUI((s) => s.aberto && s.espaco === espaco);
  return (
    <button data-cm-gatilho className={`btn g cm-botao${on ? ' on' : ''}`} aria-pressed={on} onClick={() => useComentariosUI.getState().alternar(espaco)}
      title={abertos ? `Comentários: ${abertos} ${abertos === 1 ? 'aberto' : 'abertos'}` : 'Comentários do espaço'} aria-label={`Comentários${abertos ? `, ${abertos} abertos` : ''}`}>
      <Icon name="comment" />Comentários{abertos > 0 && <span className="cm-botao-n">{abertos > 99 ? '99+' : abertos}</span>}
    </button>
  );
}
