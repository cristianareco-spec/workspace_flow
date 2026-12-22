/** Barra de comando do Workspace: escreve o que quer e começa ali mesmo, ou pede para a IA dividir em tarefas. */
import { useEffect, useRef, useState } from 'react';
import type { TarefaFrota } from '../../platform';
import { nomesDeProjeto } from '../../data/frota';
import { frotaReal } from '../../data/frotaStore';
import { enviado, useRascunho } from '../../data/rascunhos';
import { AGENTES } from '../../screens/canvas/agentesInfo';
import { useChatUI } from '../ChatDock';
import { Icon } from '../ui';
import { MotorLogo } from '../NoveloUI';
import { comecar, type Rascunho } from './acoes';

const CHAVE = 'trama.frota.projeto';
const ultimo = () => { try { return localStorage.getItem(CHAVE) ?? ''; } catch { return ''; } };

export function Comando({ lista, projeto, onAjustar, onCriada }: { lista: TarefaFrota[]; projeto: string; onAjustar: (r: Rascunho) => void; onCriada: (id: string) => void }) {
  const [texto, setTexto] = useRascunho('barra');
  const [agente, setAgente] = useState<'claude' | 'codex'>('claude');
  const [root, setRoot] = useState(projeto || ultimo());
  const [indo, setIndo] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const projetos = nomesDeProjeto([...new Map([...lista.map((t) => [t.raiz, t.projeto] as [string, string]), ...(projeto ? [[projeto, projeto.split(/[\\/]/).filter(Boolean).pop() ?? projeto] as [string, string]] : [])].reverse()).entries()].reverse());
  const certo = projetos.some(([r]) => r === root) ? root : projetos[0]?.[0] ?? '';
  useEffect(() => { if (projeto) setRoot(projeto); }, [projeto]);
  useEffect(() => { const c = campo.current; if (c) { c.style.height = 'auto'; c.style.height = `${Math.min(c.scrollHeight, 132)}px`; } }, [texto]);
  const x = texto.trim();
  const criar = async () => {
    if (!x || indo || !frotaReal) return;
    if (!certo) { onAjustar({ root: '', pedido: x, agente, chave: 'barra' }); return; }
    setIndo(true);
    const id = await comecar({ root: certo, pedido: x, agente });
    setIndo(false);
    // o que foi escrito enquanto a cópia era feita continua no campo
    if (id) { enviado('barra', x); onCriada(id); }
  };
  const dividir = () => {
    if (!x || !frotaReal) return;
    const nome = projetos.find(([r]) => r === certo)?.[1];
    useChatUI.getState().ask(`Divida este pedido em tarefas para a Frota${nome ? `, no projeto “${nome}”` : ''}, uma por agente, sem duas mexerem nos mesmos arquivos. Proponha as tarefas; eu começo as que aprovar.\n\nPedido: ${x}`, true, () => enviado('barra', x)); // só sai daqui quando a conversa mandou mesmo
  };
  return (
    <form className="float cv-float fr-comando" onSubmit={(e) => { e.preventDefault(); void criar(); }}>
      <textarea ref={campo} rows={1} value={texto} maxLength={40000} onChange={(e) => setTexto(e.target.value)} placeholder="O que você quer no projeto?" aria-label="O que você quer no projeto?" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void criar(); } }} />
      <div className="fr-comando-pe">
        {projetos.length > 1 && <select className="field" aria-label="Projeto" value={certo} onChange={(e) => setRoot(e.target.value)}>{projetos.map(([r, n]) => <option key={r} value={r}>{n}</option>)}</select>}
        <div className="seg" role="radiogroup" aria-label="Quem faz">{(['claude', 'codex'] as const).map((a) => <button key={a} type="button" role="radio" aria-checked={agente === a} className={agente === a ? 'on' : ''} onClick={() => setAgente(a)}><MotorLogo a={a} size={14} /><span>{AGENTES[a].nome}</span></button>)}</div>
        <span className="grow" />
        <button type="button" className="btn sm" disabled={!x || indo || !frotaReal} onClick={dividir} title={frotaReal ? 'A IA propõe as tarefas e você escolhe quais começam' : 'No app para computador, a IA propõe as tarefas e você escolhe quais começam'}><Icon name="spark" size={13} />Dividir com a IA</button>
        <button className="btn sm p" disabled={!x || indo || !frotaReal}>{indo ? 'Preparando…' : 'Começar'}</button>
      </div>
    </form>
  );
}
