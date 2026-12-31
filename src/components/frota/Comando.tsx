/** Barra de comando do Workspace: escreve o que quer e começa ali mesmo, ou pede para a IA dividir em tarefas. */
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AgenteFrota } from '../../platform';
import { nomesDeProjeto } from '../../data/frota';
import { mesmaPasta, nomeDaRaiz } from '../../data/comecar';
import { frotaReal, ultimoProjeto, useProjetosFrota } from '../../data/frotaStore';
import { useQuemFaz } from '../../data/quemFaz';
import { enviado, useRascunho } from '../../data/rascunhos';
import { pedidoDe } from '../../data/frotaPorDentro';
import { useChatUI } from '../ChatDock';
import { Icon } from '../ui';
import { comecar, type Rascunho } from './acoes';
import { SeletorAgente } from './QuemFaz';
import { CobertoCtx } from './useCoberto';

/** A barra cresce com o texto, e os avisos, que moram embaixo da tela, sobem junto (`--comando-topo`, em agentes-painel.css). Ao trocar de cena, a barra nova chega antes de a velha sair: vale a última que chegou. */
let dona: HTMLElement | null = null;
export const medeBarra = (el: HTMLElement | null) => {
  if (!el) return;
  const raiz = document.documentElement.style, mede = () => { if (dona === el) raiz.setProperty('--comando-topo', `${Math.round(parseFloat(getComputedStyle(el).bottom) + el.offsetHeight)}px`); };
  dona = el; mede();
  const o = new ResizeObserver(mede); o.observe(el);
  return () => { o.disconnect(); if (dona === el) { dona = null; raiz.removeProperty('--comando-topo'); } };
};

const ajusta = (c: HTMLTextAreaElement) => { c.style.height = 'auto'; c.style.height = `${Math.min(c.scrollHeight, 132)}px`; };
/** O campo tem a altura do que está nele (o texto, ou a dica), até seis linhas. A largura muda com a janela, a conversa e a ficha do mapa: as linhas quebram em outro lugar, e a altura acompanha. Quando é a conversa que abre ou fecha, na mesma hora: a câmera do quadro conta com a altura da barra. */
export function useAltura(conteudo: string) {
  const campo = useRef<HTMLTextAreaElement>(null), cob = useContext(CobertoCtx);
  useLayoutEffect(() => { if (campo.current) ajusta(campo.current); }, [conteudo, cob]);
  useEffect(() => { const c = campo.current; if (!c) return; let larg = c.clientWidth; const olho = new ResizeObserver(() => { if (c.clientWidth !== larg) { larg = c.clientWidth; ajusta(c); } }); olho.observe(c); return () => olho.disconnect(); }, []);
  return campo;
}

export function Comando({ projeto, onAjustar, onCriada }: { projeto: string; onAjustar: (r: Rascunho) => void; onCriada: (id: string) => void }) {
  const [texto, setTexto] = useRascunho('barra');
  const [escolhido, setEscolhido] = useState<AgenteFrota>(), agente = useQuemFaz({ escolhido });
  const [root, setRoot] = useState(projeto || ultimoProjeto());
  const [indo, setIndo] = useState(false);
  const campo = useAltura(texto);
  // dentro de um projeto, só ele; na teia, todos os que a pessoa trouxe
  const todos = useProjetosFrota(), projetos = nomesDeProjeto(!projeto ? todos : [todos.find(([r]) => mesmaPasta(r, projeto)) ?? [projeto, nomeDaRaiz(projeto)]]);
  const certo = projetos.some(([r]) => r === root) ? root : projetos[0]?.[0] ?? '';
  useEffect(() => { if (projeto) setRoot(projeto); }, [projeto]);
  const x = pedidoDe(texto);
  const criar = async () => {
    if (!x || indo || !frotaReal) return;
    if (!certo) { onAjustar({ root: '', pedido: x, agente: escolhido, chave: 'barra' }); return; }
    setIndo(true);
    const id = await comecar({ root: certo, pedido: x, agente });
    setIndo(false);
    // o que foi escrito enquanto a cópia era feita continua no campo
    if (id) { enviado('barra', texto); onCriada(id); }
  };
  const dividir = () => {
    if (!x || !frotaReal) return;
    const nome = projetos.find(([r]) => r === certo)?.[1];
    useChatUI.getState().ask(`Divida este pedido em tarefas para a Frota${nome ? `, no projeto “${nome}”` : ''}, uma por agente, sem duas mexerem nos mesmos arquivos. Proponha as tarefas; eu começo as que aprovar.\n\nPedido: ${x}`, true, () => enviado('barra', texto), x); // só sai daqui quando a conversa mandou mesmo
  };
  return (
    <form ref={medeBarra} className="float cv-float fr-comando" data-caixa-foco onSubmit={(e) => { e.preventDefault(); void criar(); }}>
      <textarea ref={campo} rows={1} value={texto} maxLength={40000} onChange={(e) => setTexto(e.target.value)} placeholder="O que você quer no projeto?" aria-label="O que você quer no projeto?" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void criar(); } }} />
      <div className="fr-comando-pe">
        {projetos.length > 1 && <select className="field" aria-label="Projeto" value={certo} onChange={(e) => setRoot(e.target.value)}>{projetos.map(([r, n]) => <option key={r} value={r}>{n}</option>)}</select>}
        <SeletorAgente agente={agente} onEscolher={setEscolhido} />
        <span className="grow" />
        <button type="button" className="btn sm" disabled={!x || indo || !frotaReal} onClick={dividir} title={frotaReal ? 'A IA propõe as tarefas e você escolhe quais começam' : 'No app para computador, a IA propõe as tarefas e você escolhe quais começam'}><Icon name="spark" size={13} />Dividir com a IA</button>
        <button className="btn sm p" disabled={!x || indo || !frotaReal}>{indo ? 'Preparando…' : 'Começar'}</button>
      </div>
    </form>
  );
}
