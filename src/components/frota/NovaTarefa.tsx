/** Nova tarefa da frota: projeto, pedido e agente. O resto fica em "Mais opções". */
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { desktop, type AgenteFrota, type ProjetoFrota } from '../../platform';
import { ESFORCOS, MODELOS } from '../../screens/canvas/agentesInfo';
import { fraseDoErro } from '../../data/voz';
import { mesmaPasta } from '../../data/comecar';
import { nomesDeProjeto } from '../../data/frota';
import { lembrarProjetos, ultimoProjeto, useFrota, useProjetosFrota } from '../../data/frotaStore';
import { comModelo } from '../../data/jeitos';
import { largarRascunho, useRascunho } from '../../data/rascunhos';
import { useQuemFaz, usouAgente } from '../../data/quemFaz';
import { Icon } from '../ui';
import { Rotulo, Titulo } from '../Titulo';
import { ChaveConserto } from './Conferencia';
import { SemPerguntar } from './SemPerguntar';
import { useTecladoPreso, voltaDoTab } from '../teclado';
import { useQuieto } from '../useQuieto';
import type { Rascunho } from './acoes';
import { EscolherAgente } from './QuemFaz';

export function NovaTarefa({ inicial, onFechar, onCriada }: { inicial: Rascunho; onFechar: () => void; onCriada: (id: string) => void }) {
  const lista = useFrota((s) => s.lista);
  const [root, setRoot] = useState(inicial.root || (inicial.escolher ? '' : lista[0]?.raiz || ultimoProjeto()));
  const [proj, setProj] = useState<ProjetoFrota | null>(null);
  // Esc e o X guardam o que foi escrito para a próxima vez; Cancelar joga fora
  const chave = inicial.proposta ? `proposta:${inicial.proposta}` : inicial.chave ?? 'nova', [pedido, setPedido] = useRascunho(chave, inicial.pedido), quieto = useQuieto();
  const [escolhido, setEscolhido] = useState<AgenteFrota | undefined>(inicial.agente), agente = useQuemFaz({ escolhido, sugerido: inicial.sugerido });
  const [modelo, setModelo] = useState('');
  const [esforco, setEsforco] = useState('');
  const [indo, setIndo] = useState('');
  const [erro, setErro] = useState('');
  const campo = useRef<HTMLTextAreaElement>(null), janela = useRef<HTMLFormElement>(null), vez = useRef(0);
  const conhecidos = nomesDeProjeto(useProjetosFrota());

  const ler = useCallback(async (r: string) => {
    if (!r) return;
    // projeto grande demora a abrir: se a pessoa já escolheu outro, a resposta atrasada não vale mais
    const esta = ++vez.current, vale = () => esta === vez.current;
    setErro(''); setProj(null); setRoot(r);
    try { const p = await desktop!.frota!.projeto(r); if (!vale()) return; setProj(p); setRoot(p.root); lembrarProjetos([p.root]); } catch (e) { if (!vale()) return; setErro(fraseDoErro(e, 'abrir o projeto')); setRoot(''); }
  }, []);
  useTecladoPreso(janela, onFechar);
  // só na abertura; depois quem troca de projeto é a pessoa
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void ler(root); campo.current?.focus(); }, []);
  // o modelo é de um agente só: trocou de agente, volta ao padrão dele
  useEffect(() => { setModelo(''); setEsforco(''); }, [agente]);
  const modelos = (agente && MODELOS[agente]) ?? [], esforcos = (agente && ESFORCOS[agente]) ?? [];
  const escolher = async () => { const r = await desktop!.proj.pick(); if (r) await ler(r); };
  const preparar = async () => { const esta = vez.current; setIndo('preparar'); setErro(''); try { const p = await desktop!.frota!.preparar(root); if (p && esta === vez.current) setProj(p); } catch (e) { setErro(fraseDoErro(e, 'criar o histórico')); } finally { setIndo(''); } };
  const pode = !!proj?.pronto && !!pedido.trim() && !!agente && !indo, juntar = inicial.juntar && mesmaPasta(root, inicial.root) ? inicial.juntar : undefined; // a versão que chegou é daquele projeto: trocou de projeto, não vale mais
  const criar = async () => {
    if (!pode || !agente) return;
    setIndo('criar'); setErro('');
    try { const t = await desktop!.frota!.criar({ root, pedido, agente, modelo, esforco, ...(juntar ? { juntar } : {}) }); usouAgente(agente); largarRascunho(chave); onCriada(t.id); } catch (e) { setErro(fraseDoErro(e, 'começar a tarefa')); setIndo(''); }
  };

  /** O que a pessoa já escreveu fica. O cursor vai para a primeira linha do modelo. */
  const usarModelo = () => { const x = comModelo(pedido); setPedido(x); const em = x.indexOf('Onde: ') + 6; requestAnimationFrame(() => { campo.current?.focus(); campo.current?.setSelectionRange(em, em); }); };
  const cancelar = () => { if (chave !== 'barra') largarRascunho(chave); onFechar(); };

  return (
    <motion.div className="nv-fundo" initial={quieto ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget && !pedido.trim()) onFechar(); }}>
      <motion.form ref={janela} tabIndex={-1} className="nv-jan fr-nova nokey" role="dialog" aria-modal="true" aria-label="Nova tarefa" initial={quieto ? false : { scale: 0.97, y: 8 }} animate={{ scale: 1, y: 0 }} exit={quieto ? { opacity: 0 } : { scale: 0.98, opacity: 0 }}
        onSubmit={(e) => { e.preventDefault(); void criar(); }} onKeyDown={(e) => { e.stopPropagation(); voltaDoTab(e, e.currentTarget); if (e.key === 'Escape') onFechar(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void criar(); } }}>
        <header className="nv-jan-hd"><Titulo tom="ia" icone="plus">Nova tarefa</Titulo><button type="button" className="btn g i" onClick={onFechar} aria-label="Fechar"><Icon name="x" size={14} /></button></header>
        <div className="fr-form">
          <div className="fr-campo">
            <Rotulo icone="folder">Projeto</Rotulo>
            <div className="fr-linha">
              {conhecidos.length > 1 ? (
                <select className="field" aria-label="Projeto" value={root} onChange={(e) => void ler(e.target.value)}>
                  {!root && <option value="">Escolha o projeto</option>}
                  {!conhecidos.some(([r]) => r === root) && root && <option value={root}>{proj?.nome ?? root}</option>}
                  {conhecidos.map(([r, n]) => <option key={r} value={r}>{n}</option>)}
                </select>
              ) : <span className="fr-pasta ell" title={root}><Icon name="folder" size={14} />{proj ? <><b>{proj.nome}</b>{proj.ramo && <small>ramo {proj.ramo}</small>}</> : root ? 'Abrindo…' : 'Nenhuma pasta escolhida'}</span>}
              <button type="button" className="btn" onClick={() => void escolher()}>{root ? 'Trocar' : 'Escolher pasta'}</button>
            </div>
            {proj && !proj.pronto && <div className="fr-aviso"><p>Este projeto ainda não tem histórico de versões. A frota precisa dele para fazer cópias e juntar o trabalho com segurança.</p><button type="button" className="btn sm" disabled={!!indo} onClick={() => void preparar()}>{indo === 'preparar' ? 'Criando…' : 'Criar histórico'}</button></div>}
            {juntar && proj && <p className="fr-dica">A cópia já começa com as novidades do repositório. O agente resolve onde as duas versões bateram.</p>}
            {!!proj?.semGravar && <p className="fr-dica">Há {proj.semGravar === 1 ? '1 arquivo' : `${proj.semGravar} arquivos`} com mudança ainda não gravada. O agente parte da última versão gravada e não vê essas mudanças.</p>}
          </div>
          <div className="fr-campo"><div className="fr-linha fr-rot"><Rotulo icone="pen">O que você quer?</Rotulo>{comModelo(pedido) !== pedido && <button type="button" className="btn g sm" title="Quatro linhas para preencher: onde, hoje, quero e está certo quando" onClick={usarModelo}><Icon name="list" size={13} />Usar modelo de pedido</button>}</div>
            <textarea ref={campo} aria-label="O que você quer?" className="field" rows={6} value={pedido} maxLength={40000} onChange={(e) => setPedido(e.target.value)} placeholder={'Coloque um campo de busca na lista de clientes.\nEle filtra pelo nome enquanto a pessoa digita.'} />
          </div>
          <fieldset className="fr-campo"><Rotulo como="legend" icone="terminal">Quem faz</Rotulo>
            <EscolherAgente agente={agente} onEscolher={setEscolhido} />
          </fieldset>
          {modelos.length > 0 && <details className="fr-mais"><summary>Mais opções</summary>
            <div className="fr-linha">
              <label className="fr-campo"><Rotulo icone="cpu">Modelo</Rotulo><select className="field" value={modelo} onChange={(e) => setModelo(e.target.value)}><option value="">Padrão</option>{modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
              {esforcos.length > 0 && <label className="fr-campo"><Rotulo icone="target">Quanto pensar</Rotulo><select className="field" value={esforco} onChange={(e) => setEsforco(e.target.value)}><option value="">Padrão</option>{esforcos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>}
            </div>
          </details>}
          {(proj ? proj.pronto : root && !erro) && <ChaveConserto raiz={root} lendo={!proj} />}
          <SemPerguntar raiz={root} />
          {erro && <p className="fr-erro" role="alert">{erro}</p>}
        </div>
        <footer className="nv-jan-pe fr-pe"><small>O agente edita livre na cópia dele. Comandos arriscados pedem a sua permissão.</small><button type="button" className="btn" onClick={cancelar}>Cancelar</button><button className="btn p" disabled={!pode}>{indo === 'criar' ? 'Preparando a cópia…' : 'Começar'}</button></footer>
      </motion.form>
    </motion.div>
  );
}
