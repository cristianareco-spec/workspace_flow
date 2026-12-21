/**
 * Navegador do agente (computer use): a tela que o agente está usando, o cursor dele deslizando até o ponto onde
 * age, o passo atual com brilho embaixo, a lista de passos e os botões Assumir (o agente espera) e Devolver.
 * - <AgenteNavegador />: genérico; recebe os passos e, se quiser, a tela ao vivo como filho (ex.: um <webview>).
 * - <NavegadorDoTrabalho trabalhoId />: liga num trabalho de Novelo (useTrama().trabalhos): mostra as capturas
 *   de capturar_pagina/abrir_pagina com o cursor e os passos daquele trabalho.
 * Regras puras em src/data/navegadorAgente.ts; pausa em src/ai/assumir.ts.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { useTrama } from '../../data/store';
import { passoEmFoco, passosDoTrabalho, ROTULO_ACAO, telaAte, type Captura, type PassoNav } from '../../data/navegadorAgente';
import { useAssumir } from '../../ai/assumir';

const hora = (t: number) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
const curtaUrl = (u?: string) => { if (!u) return ''; try { const x = new URL(u); return x.host.replace(/^www\./, '') + (x.pathname === '/' ? '' : x.pathname); } catch { return u; } };
const ICONE: Record<PassoNav['acao'], 'globe' | 'camera' | 'search' | 'cursor' | 'type' | 'arrow'> = { abrir: 'globe', capturar: 'camera', ler: 'search', clicar: 'cursor', digitar: 'type', rolar: 'arrow' };

export type AgenteNavegadorProps = {
  passos: PassoNav[];
  /** Tela a mostrar (senão, a última captura até o passo em foco). */
  tela?: Captura | null;
  /** Nome no cursor (ex.: "Novelo Garimpeiro"). */
  agente?: string;
  /** O agente está trabalhando agora. */
  rodando?: boolean;
  /** A pessoa está no controle (o agente espera). */
  assumido?: boolean;
  onAssumir?: () => void;
  onDevolver?: () => void;
  /** Tela ao vivo no lugar da captura (ex.: um <webview> do navegador do trama). */
  children?: ReactNode;
};

export function AgenteNavegador({ passos, tela, agente = 'Agente', rodando, assumido, onAssumir, onDevolver, children }: AgenteNavegadorProps) {
  const reduzir = useReducedMotion();
  const emFoco = passoEmFoco(passos);
  // passo escolhido na lista; um passo novo chegando volta a acompanhar o agente
  const [marca, setMarca] = useState<{ k: number; n: number } | null>(null);
  const escolhido = marca && marca.n === passos.length ? marca.k : null;
  const setEscolhido = (k: number | null) => setMarca(k == null ? null : { k, n: passos.length });
  const i = escolhido ?? emFoco;
  const p = passos[i];
  const t = tela ?? telaAte(passos, i);
  const vendoPassado = escolhido != null && escolhido !== emFoco;
  return (
    <section className={`anv${assumido ? ' assumido' : ''}${rodando ? ' vivo' : ''}`} aria-label={`Navegador de ${agente}`}>
      <div className="anv-janela">
        <div className="anv-barra">
          <span className="anv-pontos" aria-hidden="true"><i /><i /><i /></span>
          <span className="anv-url ell" title={t?.url}><Icon name="lock" size={11} />{curtaUrl(t?.url) || 'sem página aberta'}</span>
          {rodando && !assumido && <span className="anv-ao-vivo" role="status"><i />ao vivo</span>}
        </div>
        <div className="anv-tela">
          {children ?? (t ? <img src={t.imagem} alt={`Página ${t.titulo}`} draggable={false} /> : (
            <div className="anv-vazia"><Icon name="globe" size={22} /><span>{passos.length ? 'Sem captura desta página.' : 'O agente ainda não abriu nenhuma página.'}</span></div>
          ))}
          {p && !assumido && (
            <motion.div className={`anv-cursor a-${p.acao}`} aria-hidden="true" initial={false}
              animate={{ left: `${p.alvo.x * 100}%`, top: `${p.alvo.y * 100}%` }} transition={reduzir ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 20, mass: 0.9 }}>
              <svg width="20" height="20" viewBox="0 0 24 24"><path d="M4.04 4.69a.5.5 0 0 1 .65-.65l16 6.5a.5.5 0 0 1-.06.95l-6.13 1.58a2 2 0 0 0-1.43 1.43l-1.58 6.13a.5.5 0 0 1-.95.06z" /></svg>
              {(p.acao === 'clicar' || p.acao === 'capturar') && p.estado === 'atual' && !reduzir && <span key={p.id} className="anv-onda" />}
              <span className="anv-nome">{agente}</span>
            </motion.div>
          )}
          <AnimatePresence>
            {assumido && (
              <motion.div className="anv-controle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduzir ? 0 : 0.18 }}>
                <Icon name="hand" size={14} />Você está no controle. {agente} espera você devolver.
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className={`anv-atual${p?.estado === 'atual' && !assumido ? ' brilha' : ''}`} role="status" aria-live="polite">
        {p ? (
          <>
            <span className="anv-atual-ic"><Icon name={ICONE[p.acao]} size={13} /></span>
            <span className="anv-atual-t">
              <small>{assumido ? 'Pausado' : vendoPassado ? `Passo ${i + 1} de ${passos.length}` : p.estado === 'atual' ? ROTULO_ACAO[p.acao] : p.estado === 'erro' ? 'Deu erro' : p.estado === 'parado' ? 'Não foi feito' : 'Último passo'}</small>
              <b className="ell">{p.texto}</b>
            </span>
            {vendoPassado && <button type="button" className="btn sm g nodrag" onClick={() => setEscolhido(null)}>Voltar ao agora</button>}
          </>
        ) : <span className="anv-atual-t"><small>Passos</small><b>Nada ainda</b></span>}
        <span className="anv-acoes">
          {assumido
            ? <button type="button" className="btn sm p nodrag" onClick={onDevolver} disabled={!onDevolver}><Icon name="play" size={13} />Devolver</button>
            : <button type="button" className="btn sm nodrag" onClick={onAssumir} disabled={!onAssumir || !rodando} title={rodando ? `Pausa ${agente} e deixa você usar a tela` : 'Só dá para assumir enquanto o agente trabalha'}><Icon name="hand" size={13} />Assumir</button>}
        </span>
      </div>

      {passos.length > 0 && (
        <ol className="anv-passos nowheel" aria-label="Passos no navegador">
          {passos.map((x, k) => (
            <li key={x.id} className={`e-${x.estado}${k === i ? ' on' : ''}`}>
              <button type="button" className="nodrag" onClick={() => setEscolhido(k === emFoco ? null : k)} aria-current={k === i ? 'step' : undefined}>
                <span className="anv-n">{x.estado === 'feito' ? <Icon name="ok" size={10} /> : x.estado === 'erro' || x.estado === 'parado' ? <Icon name="x" size={10} /> : k + 1}</span>
                <span className="ell">{x.texto}</span>
                <small>{hora(x.quando)}</small>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Navegador ligado a um trabalho de Novelo: capturas, cursor e passos daquele trabalho; Assumir pausa o novelo. */
export function NavegadorDoTrabalho({ trabalhoId }: { trabalhoId: string }) {
  const t = useTrama((s) => s.trabalhos.find((x) => x.id === trabalhoId));
  const nome = useTrama((s) => (t ? s.novelos.find((n) => n.id === t.novelo)?.nome : undefined));
  const assumidoAgora = useAssumir((s) => !!s.assumidos[trabalhoId]);
  const assumir = useAssumir((s) => s.assumir);
  const devolver = useAssumir((s) => s.devolver);
  // trabalho terminou ou parou: devolve sozinho (ninguém fica esperando à toa)
  const vivo = t?.status === 'rodando' || t?.status === 'esperando';
  useEffect(() => { if (!vivo && assumidoAgora) devolver(trabalhoId); }, [vivo, assumidoAgora, devolver, trabalhoId]);
  if (!t) return null;
  const passos = passosDoTrabalho(t);
  return <AgenteNavegador passos={passos} agente={nome ?? 'Novelo'} rodando={vivo} assumido={assumidoAgora} onAssumir={() => assumir(trabalhoId)} onDevolver={() => devolver(trabalhoId)} />;
}
