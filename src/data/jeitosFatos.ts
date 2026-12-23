/** Jeitos de trabalhar: o que já aconteceu neste computador e como cada botão chega na tela dele. As regras ficam em jeitos.ts. */
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConversas } from '../components/Conversas';
import { useOpenTabs } from '../components/SpaceTabs';
import { useEspacosVisiveis } from './account';
import { prontos } from './agentesFrota';
import { conferirFerramentas, ligacaoReal, useFerramentas, useIntegrar } from './ferramentasStore';
import { frotaReal, useFrota, useProjetosFrota, verFrota } from './frotaStore';
import { MODELO_PEDIDO, comModelo, type Fatos, type Ida } from './jeitos';
import { abrirPreparo, conferirSePreciso, preparoReal, prepararAgente, usePreparo } from './preparoStore';
import { guardarRascunho } from './rascunhos';
import { useTrama } from './store';

/** Na versão do navegador, agentes, projetos e ferramentas são exemplo: não contam. */
export function useFatos(): Fatos {
  const espacos = useEspacosVisiveis().filter((s) => !s.arquivado).length, pessoas = useTrama((s) => Object.keys(s.people).length);
  const novelos = useTrama((s) => s.novelos), boards = useTrama((s) => s.boards), { ligadas } = useFerramentas(), programas = usePreparo((s) => s.lista);
  const tarefas = useFrota((s) => s.lista).filter((t) => !t.exemplo), projetos = useProjetosFrota().length;
  useEffect(() => { conferirSePreciso(); void conferirFerramentas(); }, []);
  const tem = (tipo: string) => Object.values(boards).some((b) => b.nodes.some((n) => n.type === tipo));
  return {
    espacos, pessoas, crm: tem('crm'), pipe: tem('pipe'), novelos: novelos.length, plantonista: novelos.some((n) => n.oficio === 'plantonista'),
    ferramentas: ligacaoReal ? Object.values(ligadas).filter(Boolean).length : 0, conversa: ligacaoReal && !!(ligadas.whatsapp || ligadas.slack || ligadas.discord),
    agentes: preparoReal ? prontos(programas).length : 0, projetos: frotaReal ? projetos : 0, tarefas: tarefas.length, juntas: tarefas.filter((t) => t.juntada).length,
  };
}

/** Abre a tela do passo. Quem não tem nenhum espaço vai criar o primeiro. */
export function useIr() {
  const navigate = useNavigate(), abas = useOpenTabs(), espacos = useEspacosVisiveis();
  return (ir: Ida) => {
    const espaco = abas.filter((s) => !s.arquivado).at(-1) ?? espacos.find((s) => !s.arquivado);
    switch (ir) {
      case 'espaco': case 'cronograma': navigate(espaco ? `/espacos/${espaco.id}${ir === 'cronograma' ? '?view=cronograma' : ''}` : '/?novo=1'); break;
      case 'novo-espaco': navigate('/?novo=1'); break;
      case 'pessoas': case 'novelos': navigate(`/${ir}`); break;
      case 'conversas': useConversas.getState().toggle(true); break;
      case 'integracoes': useIntegrar.getState().show(); break;
      case 'avisos': navigate('/ajustes?secao=avisos'); break;
      case 'agentes': prepararAgente(); break;
      case 'projeto': abrirPreparo('comecar'); break;
      case 'modelo': guardarRascunho('nova', comModelo, MODELO_PEDIDO); navigate('/frota?nova=1'); break;
      case 'nova-tarefa': navigate('/frota?nova=1'); break;
      case 'frota': case 'teia': verFrota(ir === 'teia' ? 'workspace' : 'quadro'); navigate('/frota'); break;
    }
  };
}
