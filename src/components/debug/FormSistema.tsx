/** O sistema que a pessoa quer olhar: o endereço, onde ele roda e o que o trama pode fazer nele. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ambienteDe, DIZ_AMBIENTE, enderecoDigitado, entradaDoEditor, LIMITES, NOME_AMBIENTE, nomeDoEndereco, novoSistema } from '../../data/debug/sistema';
import type { Ambiente, Sistema } from '../../data/debug/tipos';
import { perguntar } from '../../data/pergunta';
import { desktop } from '../../platform';
import { notify, notifyErro } from '../Notice';
import { Rotulo, Titulo } from '../Titulo';
import { Icon } from '../ui';
import { apagarSistema, guardarSistema, motorDe, useCorrida, useDebug } from './corrida';
import { Janela } from './Janela';
import { Chave, Escolha } from './partes';

const origem = (u: string) => { try { return new URL(u).origin; } catch { return ''; } };
/** `antes`: o sistema que já existe. Sem ele, é um novo, com o endereço que a pessoa já tiver escrito. */
export function FormSistema({ antes, endereco = '', onFechar, onPronto }: { antes?: Sistema; endereco?: string; onFechar: () => void; onPronto: (s: Sistema, novo: boolean) => void }) {
  const [texto, setTexto] = useState(antes?.url ?? endereco), lido = useMemo(() => enderecoDigitado(texto), [texto]), visto = ambienteDe(lido.url);
  const [nome, setNome] = useState(antes?.nome ?? ''), [ambiente, setAmbiente] = useState<Ambiente | ''>(antes?.ambiente ?? ''), [lembrar, setLembrar] = useState(antes?.lembrar ?? false), [limite, setLimite] = useState<number>(antes?.limite ?? 60), [root, setRoot] = useState(antes?.root ?? ''), [liberados, setLiberados] = useState(antes?.liberados ?? []);
  const [indo, setIndo] = useState(false), [tentou, setTentou] = useState(false), campo = useRef<HTMLInputElement>(null), { protegido, config } = useDebug(), passada = useCorrida(antes?.id ?? '').passada;
  useEffect(() => { campo.current?.focus(); campo.current?.select(); }, []);
  const roda: Ambiente = visto === 'maquina' ? 'maquina' : ambiente && ambiente !== 'maquina' ? ambiente : visto || 'teste', sugerido = lido.url ? nomeDoEndereco(lido.url) : '', semDisco = !protegido || config.guardar === 'memoria', mudou = !!antes && !!lido.url && origem(antes.url) !== origem(lido.url);
  // os pedidos que a última passada segurou por parecerem gravar, e os que a pessoa já liberou
  const segurados = useMemo(() => [...new Set([...(antes?.liberados ?? []), ...(passada?.telas ?? []).flatMap((t) => (t.prova?.segurados ?? []).filter((x) => x.porque === 'grava').map((x) => x.pedido))])].slice(0, 40), [antes, passada]);
  const pronto = async () => {
    setTentou(true); if (!lido.url || indo) { campo.current?.focus(); return; } setIndo(true);
    const base = antes ?? novoSistema(lido.url), { root: _r, ...resto } = base;
    const s = await guardarSistema({ ...resto, url: lido.url, nome: nome.trim() || sugerido, ambiente: roda, lembrar: lembrar && !semDisco, limite, liberados, ...(root && roda === 'maquina' ? { root } : {}) }); setIndo(false); if (s) onPronto(s, !antes);
  };
  // o projeto deste computador usa a mesma entrada do Editor de telas: tirar do Debug não mexe nela, e sair é sair nos dois
  const doEditor = !!antes && entradaDoEditor(antes, { protegido, config });
  const apagar = async () => { if (antes && await perguntar({ titulo: `Tirar “${antes.nome}” do Debug?`, detalhe: doEditor ? 'O trama apaga as fotos e o resultado guardados. O projeto não muda, e a entrada continua no Editor de telas.' : 'O trama apaga a entrada, as fotos e o resultado guardados. O sistema não muda.', botao: 'Tirar do Debug', icone: 'trash', perigo: true })) { await apagarSistema(antes.id); onFechar(); } };
  const sair = async () => { if (!antes || (doEditor && !await perguntar({ titulo: `Sair da conta em “${antes.nome}”?`, detalhe: 'A entrada é a mesma do Editor de telas: você sai nos dois. Outro projeto em localhost pode pedir a senha de novo.', botao: 'Sair da conta', icone: 'lock' }))) return; try { await motorDe(antes.id).sair(antes.id); notify('O trama esqueceu a entrada neste sistema.', 'ok'); } catch (e) { notifyErro(e, 'esquecer a entrada'); } };
  const erro = lido.porque || (tentou && !lido.url ? 'Escreva o endereço do sistema.' : '');
  return (
    <Janela nome={antes ? `Configurar ${antes.nome}` : 'Novo sistema'} titulo={<Titulo n={2} tom="ia" icone={antes ? 'cog' : 'debug'}>{antes ? antes.nome : 'Novo sistema'}</Titulo>} classe="dg-form" onFechar={onFechar}>
      <form className="fr-form" id="dg-form" noValidate onSubmit={(e) => { e.preventDefault(); void pronto(); }}>
        <label className="fr-campo"><Rotulo icone="link">Endereço</Rotulo><input ref={campo} className="field dg-url" value={texto} placeholder="localhost:3000 ou staging.empresa.com" autoComplete="off" spellCheck={false} aria-invalid={!!erro} aria-describedby="dg-form-end" onChange={(e) => setTexto(e.target.value)} /><span id="dg-form-end">{erro ? <span className="dg-erro" role="alert">{erro}</span> : mudou && <span className="fr-dica">Outro endereço: a entrada e o resultado guardados deixam de valer.</span>}</span></label>
        <label className="fr-campo"><Rotulo icone="tag">Nome</Rotulo><input className="field" value={nome} placeholder={sugerido || 'Como você chama este sistema'} maxLength={60} onChange={(e) => setNome(e.target.value)} /></label>
        <div className="fr-campo"><Rotulo icone="globe">Onde ele roda</Rotulo>{visto === 'maquina' ? <p className="fr-dica">{DIZ_AMBIENTE.maquina}</p> : <Escolha nome="Onde ele roda" valor={roda} onTroca={setAmbiente} opcoes={(['teste', 'producao'] as const).map((v) => ({ v, t: NOME_AMBIENTE[v], dica: DIZ_AMBIENTE[v] }))} />}</div>
        {roda === 'maquina' ? <div className="fr-campo"><Rotulo icone="folder">Pasta do projeto</Rotulo><div className="fr-linha"><span className="fr-pasta ell" title={root}><Icon name="folder" size={14} />{root || 'Nenhuma pasta escolhida'}</span><button type="button" className="btn" onClick={() => void desktop?.proj.pick().then((r) => { if (r) setRoot(r); })}>{root ? 'Trocar' : 'Escolher pasta'}</button></div><p className="fr-dica">{!root ? 'É onde o agente conserta. Sem ela, você escolhe na hora de mandar consertar.' : semDisco ? 'É onde o agente conserta.' : 'É onde o agente conserta. A entrada é a mesma do Editor de telas.'}</p></div>
          : <Chave ligada={lembrar && !semDisco} disabled={semDisco} rotulo="Lembrar a minha entrada" dica={semDisco ? 'O Debug está guardando só na memória. Mude isso em Segurança.' : 'Fica cifrada neste computador. A senha nunca é guardada.'} onTroca={setLembrar} />}
        <details className="fr-mais"><summary>Mais opções</summary>
          <div className="fr-campo"><Rotulo icone="grid">Quantas telas abrir por vez</Rotulo><Escolha nome="Quantas telas abrir por vez" valor={limite} onTroca={setLimite} opcoes={[...new Set([...LIMITES, limite])].sort((a, b) => a - b).map((v) => ({ v, t: `Até ${v}` }))} /></div>
          {segurados.length > 0 && <div className="fr-campo"><Rotulo icone="hand">Pedidos que o trama segurou</Rotulo><p className="fr-dica">Eles parecem gravar alguma coisa, e por isso não saíram. Ligue só os que você sabe que apenas buscam dados.</p>{segurados.map((x) => <Chave key={x} ligada={liberados.includes(x)} rotulo={x} onTroca={(v) => setLiberados((l) => (v ? [...l, x] : l.filter((y) => y !== x)))} />)}</div>}
        </details>
      </form>
      <footer className="nv-jan-pe fr-pe">
        {antes ? <span className="dg-form-a"><button type="button" className="btn g" onClick={() => void sair()}><Icon name="lock" size={13} />Sair da conta</button><button type="button" className="btn g perigo" onClick={() => void apagar()}><Icon name="trash" size={13} />Tirar do Debug</button></span> : <small>O trama só olha. Nada é gravado no sistema.</small>}
        <button type="button" className="btn" onClick={onFechar}>Cancelar</button><button form="dg-form" className="btn p" disabled={indo}>{antes ? 'Guardar' : 'Continuar'}</button>
      </footer>
    </Janela>
  );
}
