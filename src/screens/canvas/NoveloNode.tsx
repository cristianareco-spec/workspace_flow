/**
 * Card do novelo no quadro (0.35): o bot mora aqui. Você pede um trabalho, acompanha os passos,
 * responde quando ele pergunta (apagar, código, mudança depois de ler conteúdo de fora) e,
 * no fim, aprova ou desfaz tudo o que ele fez. O card só guarda qual novelo é; o resto fica no store.
 */
import { memo, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui';
import { NoveloAvatar, type HumorNovelo } from '../../components/NoveloAvatar';
import { MotorLogo } from '../../components/NoveloUI';
import { notify } from '../../components/Notice';
import { useTrama } from '../../data/store';
import { MARCA_BOT, oficio, resumir, type Trabalho , poderesDe, poder, guiaDe } from '../../data/novelos';
import { aprovar, comecar, desfazerTrabalho, NOME_AGENTE, pararTrabalho, responder, useFalaNovelo } from '../../ai/novelos';
import type { AgentId } from '../../platform';
import { useCanvasActions } from './context';
import { Ports, Resizer, useBorn, type P } from './nodes';

const HUMOR: Record<Trabalho['status'], HumorNovelo> = { rodando: 'trabalhando', esperando: 'esperando', revisao: 'feliz', aprovado: 'feliz', concluido: 'feliz', desfeito: 'parado', falhou: 'triste', parado: 'parado' };
const ROTULO: Record<Trabalho['status'], string> = { rodando: 'Trabalhando…', esperando: 'Precisa de você', revisao: 'Pronto para revisar', aprovado: 'Aprovado', concluido: 'Pronto', desfeito: 'Desfeito', falhou: 'Não deu certo', parado: 'Parado' };
const ICONE: Record<string, 'check' | 'alert' | 'x' | 'spark' | 'lock'> = { ferramenta: 'check', erro: 'alert', negado: 'lock', recusado: 'x', perguntou: 'alert', pensou: 'spark', revisao: 'check' };

export const NoveloNode = memo(function NoveloNode({ id, data, selected }: P<{ novelo?: string }>) {
  const born = useBorn(id);
  const { spaceId, boardKey, update } = useCanvasActions();
  const novelos = useTrama((s) => s.novelos);
  const n = novelos.find((x) => x.id === data.novelo);
  const trabalhos = useTrama((s) => s.trabalhos);
  const meus = useMemo(() => trabalhos.filter((t) => t.novelo === n?.id), [trabalhos, n?.id]);
  const atual = meus[0];
  const fala = useFalaNovelo((s) => (atual ? s.fala[atual.id] : ''));
  const [pedido, setPedido] = useState('');
  const step = boardKey.includes('~') ? boardKey.split('~')[1] : '';
  const stepTitle = useTrama((s) => (step ? String((s.boards[spaceId]?.nodes.find((x) => x.id === step)?.data as { title?: string })?.title ?? '') : ''));

  if (!n) {
    return (
      <div className={`nv-el${born}${selected ? ' sel' : ''}`}>
        <Resizer selected={selected} minWidth={300} minHeight={260} />
        <div className="nv-el-vazio">
          <b>Qual {MARCA_BOT.um} trabalha aqui?</b>
          {novelos.length ? novelos.map((x) => <button key={x.id} className="nv-escolher nodrag" onClick={() => update(id, { novelo: x.id })}><NoveloAvatar a={x.avatar} tam={34} />{x.nome}</button>)
            : <Link className="btn p s nodrag" to="/novelos">Contratar um {MARCA_BOT.um}</Link>}
        </div>
        <Ports />
      </div>
    );
  }
  const o = oficio(n.oficio)!;
  const ocupado = atual && (atual.status === 'rodando' || atual.status === 'esperando');
  const r = atual ? resumir(atual.reg) : null;
  const mudou = r ? r.criados + r.mudados + r.apagados : 0;
  const humor: HumorNovelo = atual ? HUMOR[atual.status] : 'parado';
  const motor = atual?.motor as AgentId | undefined;
  const enviar = () => {
    const t = pedido.trim();
    if (!t || ocupado) return;
    const contexto = step ? `[Você foi chamado dentro do workspace da etapa "${stepTitle}" (espaco_id ${spaceId}, etapa_id ${step}). Trabalhe nesse workspace, a menos que o pedido diga outro lugar.]` : `[Você foi chamado no mapa principal do espaço (espaco_id ${spaceId}).]`;
    comecar({ novelo: n.id, espaco: spaceId, pedido: t, contexto });
    setPedido('');
  };

  return (
    <div className={`nv-el${born}${selected ? ' sel' : ''}${ocupado ? ' ocupado' : ''}`}>
      <Resizer selected={selected} minWidth={300} minHeight={300} />
      <header className="nv-el-hd">
        <NoveloAvatar a={n.avatar} tam={58} humor={humor} titulo={n.nome} />
        <div className="nv-el-nome">
          <b className="ell">{n.nome}</b>
          <span className="t3">{o.id === 'proprio' ? guiaDe(n).nomeNivel : o.nome}</span>
          {atual && <span className={`nv-st st-${atual.status}`}>{ROTULO[atual.status]}</span>}
        </div>
        {motor && (motor === 'claude' || motor === 'codex' || motor === 'gemini') && <span className="nv-el-motor" title={`Rodando com ${NOME_AGENTE[motor]} (sua assinatura)`}><MotorLogo a={motor} size={16} /></span>}
      </header>

      <div className="nv-el-corpo nowheel">
        {!atual && <div className="nv-el-dica">
          <p>Peça um trabalho completo. Eu leio o quadro, faço em passos e deixo tudo tracejado para você aprovar.</p>
          {(o.exemplos.length ? o.exemplos : poderesDe(n).map((id) => poder(id)!.exemplos[0]).filter((e, i) => i > 0 && e).slice(0, 2).concat(poderesDe(n).length <= 1 ? [poder('ler')!.exemplos[0]] : [])).map((e) => <button key={e} className="nv-ex nodrag" onClick={() => setPedido(e)}>{e}</button>)}
        </div>}
        {atual && <>
          <p className="nv-el-pedido">“{atual.pedido}”</p>
          <ol className="nv-passos">
            {atual.passos.filter((p) => p.tipo !== 'pensou').slice(-6).map((p, i) => <li key={i} className={`p-${p.tipo}`}><Icon name={ICONE[p.tipo] ?? 'check'} size={12} /><span>{p.texto}</span></li>)}
            {ocupado && atual.status === 'rodando' && <li className="p-agora"><i className="nv-pontos"><b /><b /><b /></i><span>{fala ? fala.slice(-160) : 'Pensando…'}</span></li>}
          </ol>
          {atual.status === 'esperando' && atual.pergunta && (
            <div className="nv-pergunta" role="alertdialog" aria-label="O novelo precisa da sua decisão">
              <b>{atual.pergunta.texto}</b>
              {atual.pergunta.detalhe && <small>{atual.pergunta.detalhe}</small>}
              <div className="row nv-pergunta-bt">
                <button className="btn s nodrag" onClick={() => responder(atual.id, false)}>Recusar</button>
                <button className="btn p s nodrag" onClick={() => responder(atual.id, true)}>Permitir</button>
              </div>
            </div>
          )}
          {!ocupado && atual.resposta && <div className="nv-relatorio">{atual.resposta}</div>}
          {r && mudou > 0 && <p className="nv-resumo t3">{r.criados} criados · {r.mudados} mudados · {r.apagados} apagados{r.setas ? ` · ${r.setas} ligações` : ''}</p>}
          {atual.status === 'revisao' && (
            <div className="row nv-revisar">
              <button className="btn s nodrag" onClick={() => { const x = desfazerTrabalho(atual.id); notify(x.mantidos ? `Desfeito. ${x.mantidos} itens que você mexeu depois ficaram como estão.` : 'Trabalho desfeito.'); }}><Icon name="undo" size={13} />Desfazer tudo</button>
              <button className="btn p s nodrag" onClick={() => aprovar(atual.id)}><Icon name="check" size={13} />Aprovar</button>
            </div>
          )}
        </>}
      </div>

      <footer className="nv-el-pe">
        {ocupado
          ? <button className="btn s nodrag" onClick={() => pararTrabalho(atual!.id)}><Icon name="stop" size={13} />Parar</button>
          : <>
            <textarea className="nodrag nowheel" rows={2} placeholder={`O que ${n.nome} deve fazer?`} value={pedido} maxLength={4000}
              onChange={(e) => setPedido(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }} aria-label={`Pedido para ${n.nome}`} />
            <button className="btn p s nodrag" onClick={enviar} disabled={!pedido.trim()} aria-label="Mandar o trabalho"><Icon name="send" size={14} /></button>
          </>}
      </footer>
      <Ports />
    </div>
  );
});
