/** Ações da frota com o aviso certo na voz do trama. Cada uma devolve true quando deu certo. */
import { desktop, type AgenteFrota, type ConferenciaProjeto, type RespostaFrota, type TarefaFrota } from '../../platform';
import { notify, notifyErro } from '../Notice';
import { porSalvarEm } from '../../data/porSalvar';
import { NOME_FROTA } from '../../data/agentesFrota';
import { prepararAgente } from '../../data/preparoStore';
import { liberado } from '../../data/travas';
import { quemFazAgora, usouAgente } from '../../data/quemFaz';
import { entregarFila, paraPassar, temFila } from '../../data/frotaFilaStore';
import { useFrotaIA } from '../../data/frotaIA';

const f = () => { const x = desktop?.frota; if (!x) throw new Error('Os agentes rodam no app para computador.'); return x; };
async function tentar(acao: string, fn: () => Promise<unknown>) { try { return (await fn()) !== false; } catch (e) { notifyErro(e, acao); return false; } }

export const responder = (t: TarefaFrota, r: RespostaFrota) => tentar('responder', () => f().responder(t.id, t.permissao?.id ?? '', r));
/** O que esperava na fila da conversa vai na frente, na mesma mensagem: o agente lê na ordem em que a pessoa escreveu. */
export const mandar = (t: TarefaFrota, texto: string) => tentar('mandar o recado', async () => {
  if (!temFila(t.id)) { await f().mandar(t.id, texto); notify('Recado entregue ao agente.'); return; }
  const r = await entregarFila(t.id, texto);
  if (!r.ok) { notify(r.erro ?? (r.ocupada ? 'Um recado está a caminho do agente. Tente de novo em um instante.' : 'Escreva o que o agente deve fazer.'), r.erro ? 'erro' : 'info'); return false; }
  notify(r.novo === 'fila' ? 'O recado não coube junto com a fila. Ele vai quando o agente terminar a vez.' : 'Recado entregue ao agente.'); return r.novo !== 'fora';
});
export const continuar = (t: TarefaFrota) => tentar('continuar', () => f().continuar(t.id));
/** Outro agente continua a mesma tarefa, na mesma cópia. `texto`: o que a pessoa quer dizer a ele, se quiser. */
export const passar = (t: TarefaFrota, agente: AgenteFrota, texto = '') => tentar('passar a tarefa', async () => {
  // quem assume lê também o que esperava na fila, na frente do recado novo
  const v = paraPassar(t.id, texto); await f().passar(t.id, agente, v.texto); const tudo = v.foi(); usouAgente(agente); notify(`O ${NOME_FROTA[agente]} continua daqui, na mesma cópia.`); return tudo;
});
export const parar = (t: TarefaFrota) => tentar('parar o agente', async () => { await f().parar(t.id); notify('Agente parado. O que ele já fez continua guardado.'); });
export const acertar = (t: TarefaFrota) => tentar('pedir o acerto', async () => { await f().acertar(t.id); notify('O agente está juntando as duas versões.'); });
/** Conserto automático (0.45). O trama roda os testes com o trabalho desta tarefa. Na primeira vez no projeto, ele mostra os comandos e pergunta antes. */
export const conferirTrabalho = (t: TarefaFrota) => tentar('conferir o trabalho', () => f().conferir(t.id));
/** Manda a última falha para o agente. Fechado, ele abre de novo. */
export const pedirConserto = (t: TarefaFrota) => tentar('pedir o conserto', async () => { await f().consertar(t.id); notify(`A falha foi para o ${NOME_FROTA[t.agente]}. O trama confere de novo no fim.`); });
/** Liga ou desliga num projeto. Devolve como ficou, ou null se não deu. */
export async function ligarConserto(raiz: string, ligado: boolean, cmds?: string[]): Promise<ConferenciaProjeto | null> {
  let r: ConferenciaProjeto | null = null; await tentar(ligado ? 'ligar o conserto automático' : 'desligar o conserto automático', async () => { r = await f().ligarConserto(raiz, ligado, cmds); }); return r;
}
export const descartar = (t: TarefaFrota) => tentar('descartar', () => f().descartar(t.id));
export const abrirPasta = (t: TarefaFrota) => tentar('abrir a pasta', async () => { const e = await f().pasta(t.id); if (e) throw new Error('Não achei a pasta desta tarefa.'); });
export const juntar = (t: TarefaFrota) => tentar('juntar', async () => {
  // o que está só no editor não vai junto, e a cópia some depois
  const falta = porSalvarEm(`frota:${t.id}`); if (falta.length) { notify(`Você tem texto por salvar em ${falta.length > 1 ? `${falta.length} arquivos` : falta[0]}. Salve antes de juntar.`, 'info'); return false; }
  const r = await f().juntar(t.id);
  if (r.ok) {
    const presos = r.presos ?? [];
    notify([`“${t.titulo}” está no projeto.`, presos.length > 0 && `Um programa aberto não deixou apagar ${presos.length === 1 ? presos[0] : `${presos.length} arquivos que deviam sair`}. Feche o programa e apague no projeto.`,
      r.guardados?.length ? 'A cópia ficou no computador: ela tem arquivos que não entraram.' : r.sobrou && `A cópia ficou no computador. ${r.sobrou}`].filter(Boolean).join(' '));
  }
  else if (r.conflito) notify('Outra mudança mexeu nos mesmos lugares. O projeto não foi alterado.', 'info');
  return r.ok;
});
/** O que já se sabe de uma tarefa antes de ela começar (barra de comando, proposta da IA, botão do projeto). */
export type Rascunho = { root: string; pedido: string; /** A pessoa escolheu este. Sem ele, faz quem estiver pronto neste computador. */ agente?: AgenteFrota; /** A IA sugeriu este: vale se estiver pronto. */ sugerido?: AgenteFrota; /** Veio desta proposta: some quando a tarefa começa. */ proposta?: string; /** O campo de onde o texto veio (src/data/rascunhos.ts). */ chave?: string; /** A versão que chegou do repositório: a cópia do agente já nasce com ela junto do que o projeto tem. */ juntar?: string; /** Nenhum projeto vem escolhido: a pessoa diz qual é. */ escolher?: boolean };
/** Começa a tarefa. Devolve o id, ou '' se não deu. */
export async function comecar({ root, pedido, agente, sugerido, juntar: vinda }: Rascunho) {
  let id = ''; if (!liberado('dev')) return id;
  await tentar('começar a tarefa', async () => {
    const quem = await quemFazAgora({ escolhido: agente, sugerido });
    if (!quem) { prepararAgente(); notify('Falta um agente neste computador. Prepare um e comece a tarefa depois.', 'info'); return; }
    id = (await f().criar({ root, pedido, agente: quem, ...(vinda ? { juntar: vinda } : {}) })).id; usouAgente(quem);
  });
  return id;
}
/** A proposta da IA virou esta tarefa e sai da lista. Se ela veio do Debug, ele passa a saber quem conserta cada tela. */
export function propostaVirou(proposta: string, tarefa: string) {
  const { propostas, dispensar } = useFrotaIA.getState(), d = propostas.find((p) => p.id === proposta)?.debug; dispensar(proposta);
  if (d) void import('../debug/corrida').then((m) => m.anotarConserto(d.sistema, tarefa, d));
}
