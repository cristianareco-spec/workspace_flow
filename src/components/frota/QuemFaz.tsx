/**
 * Quem faz a tarefa (0.41). Só aparece quem está neste computador, com a conta que a pessoa já tem, e sempre há um
 * caminho curto para preparar mais um. O mesmo seletor serve para passar uma tarefa de um agente para outro.
 */
import { useEffect, useState } from 'react';
import type { AgenteFrota, TarefaFrota } from '../../platform';
import { DA_FROTA, dizAgente, instalados, juntarNomes, NOME_FROTA, procurando } from '../../data/agentesFrota';
import { conferirSePreciso, prepararAgente, rodarPrograma, usePreparo } from '../../data/preparoStore';
import { fraseDoErro } from '../../data/voz';
import { notify } from '../Notice';
import { MotorLogo } from '../NoveloUI';
import { Select, type Option } from '../Select';

/** A janela dos agentes por cima desta, já com a entrada da conta aberta. */
const entrarNaConta = (a: AgenteFrota) => { prepararAgente(); void rodarPrograma(a, 'entrar').catch((e) => notify(fraseDoErro(e, 'entrar na conta'), 'erro')); };

/** Na janela "Nova tarefa": um cartão para cada agente deste computador. */
export function EscolherAgente({ agente, onEscolher }: { agente?: AgenteFrota; onEscolher: (a: AgenteFrota) => void }) {
  const lista = usePreparo((s) => s.lista), aqui = instalados(lista), falta = DA_FROTA.filter((a) => !aqui.includes(a)), dele = (a?: AgenteFrota) => lista.find((x) => x.id === a);
  return (
    <>
      <div className="fr-agentes">
        {aqui.map((a) => {
          const d = dizAgente(dele(a));
          return (
            <label key={a} className={agente === a ? 'on' : ''}>
              <input type="radio" name="agente" checked={agente === a} onChange={() => onEscolher(a)} />
              <MotorLogo a={a} size={18} mudo /><span><b>{NOME_FROTA[a]}</b><small className={`t-${d.tom}`}>{d.texto}</small></span>
            </label>
          );
        })}
        {procurando(lista) ? <p className="fr-procura" role="status">Procurando os agentes deste computador…</p>
          : falta.length > 0 && (
            <button type="button" className="fr-outro" onClick={prepararAgente}>
              <span className="fr-logos">{falta.slice(0, 3).map((a) => <MotorLogo key={a} a={a} size={15} />)}</span>
              <span><b>{aqui.length ? 'Preparar outro' : 'Preparar um agente'}</b><small>{juntarNomes(falta.map((a) => NOME_FROTA[a]), 'ou')}</small></span>
            </button>
          )}
      </div>
      {agente && dele(agente)?.estado === 'entrar' && <div className="fr-aviso"><p>Falta entrar na conta do {NOME_FROTA[agente]}. Entre agora, ou depois, pelo terminal da tarefa.</p><button type="button" className="btn sm" onClick={() => entrarNaConta(agente)}>Entrar na conta</button></div>}
    </>
  );
}

const OUTRO = '+';
/** O seletor curto: na barra do Workspace e no recado da tarefa. `agente` aparece mesmo se saiu deste computador. */
export function SeletorAgente({ agente, onEscolher, label = 'Quem faz', disabled }: { agente?: AgenteFrota; onEscolher: (a: AgenteFrota) => void; label?: string; disabled?: boolean }) {
  const lista = usePreparo((s) => s.lista), aqui = instalados(lista), busca = procurando(lista), ver = DA_FROTA.filter((a) => a === agente || aqui.includes(a));
  if (!ver.length && !busca) return <button type="button" className="btn sm" disabled={disabled} onClick={prepararAgente}>Preparar um agente</button>;
  const opcoes: Option<AgenteFrota | typeof OUTRO>[] = ver.map((a) => ({ value: a, label: NOME_FROTA[a], icon: <MotorLogo a={a} size={15} mudo />, hint: lista.find((x) => x.id === a)?.estado === 'entrar' ? 'falta a conta' : undefined }));
  if (ver.length < DA_FROTA.length) opcoes.push({ value: OUTRO, label: 'Preparar outro agente', icon: <span className="fr-mais-um" aria-hidden>+</span> });
  return <Select className="fr-quem" value={agente} options={opcoes} label={label} minWidth={218} disabled={disabled} placeholder={busca ? 'Procurando…' : 'Quem faz'} onChange={(v) => (v === OUTRO ? prepararAgente() : onEscolher(v))} />;
}

/** Para quem vai o recado: o agente da tarefa ou outro, que assume daqui. Volta para o da tarefa quando ela muda de mãos. */
export type ParaQuem = { para: AgenteFrota; setPara: (a: AgenteFrota) => void; passa: boolean };
export function useParaQuem(t: TarefaFrota): ParaQuem {
  const [para, setPara] = useState<AgenteFrota>(t.agente);
  useEffect(() => { setPara(t.agente); }, [t.agente, t.id]);
  useEffect(conferirSePreciso, []);
  return { para, setPara, passa: para !== t.agente };
}
