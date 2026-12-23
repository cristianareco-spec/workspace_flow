/**
 * Regras da fase (0.34): o que acontece sozinho quando um card entra ou sai desta fase.
 * Cada regra é uma frase ("Quando um card entra → Prazo = hoje + 3 dias"), que liga e desliga,
 * edita e apaga. Os valores usam os mesmos editores do pop-up do card (pessoa, tags, seleção…).
 */
import { useState } from 'react';
import { Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import type { IconName } from '../../components/icons';
import type { TramaNode } from '../../data/types';
import { TIPOS_PROP, fraseRegra, normPipe, novoId, type PipeProp, type Regra, type RegraAcao, type RegraQuando } from '../../data/pipes';
import { useCanvasActions } from './context';
import { Campo } from './PipeNode';
import { Editor } from './PipeCardModal';
import { PipeJanela } from './PipeJanela';
import { useNomePessoa } from './PipeUI';

type Tipo = 'valor' | 'pessoa' | 'estado' | 'subtarefas' | 'avisar' | 'exigir' | 'limpar';
const ACOES: { k: Tipo; t: string; d: string; icone: IconName; so?: RegraQuando }[] = [
  { k: 'valor', t: 'Preencher um campo', d: 'Prazo, valor, prioridade, tag…', icone: 'text' },
  { k: 'pessoa', t: 'Pôr responsável', d: 'Quem cuida do card nesta fase', icone: 'user' },
  { k: 'estado', t: 'Mudar o estado', d: 'Tudo certo, atenção ou problema', icone: 'flag' },
  { k: 'subtarefas', t: 'Criar subtarefas', d: 'O checklist da fase', icone: 'list' },
  { k: 'avisar', t: 'Avisar alguém', d: 'Aviso na tela e no registro', icone: 'chat' },
  { k: 'exigir', t: 'Exigir campos', d: 'O card só entra com eles preenchidos', icone: 'lock', so: 'entrar' },
  { k: 'limpar', t: 'Limpar um campo', d: 'Apaga o valor do card', icone: 'eraser' },
];
const ESTADOS = [{ k: 'ok', t: 'Tudo certo' }, { k: 'atencao', t: 'Atenção' }, { k: 'problema', t: 'Deu problema' }, { k: 'nenhum', t: 'Sem estado' }] as const;
const PROP_AVISO: PipeProp = { id: '_avisar', nome: 'Quem avisar', tipo: 'pessoa' };
const CARD_VAZIO = { title: '', vals: {}, desde: 0, criado: 0 };

const tipoDe = (a: RegraAcao, props: PipeProp[]): Tipo => (a.k === 'valor' && props.find((p) => p.id === a.prop)?.tipo === 'pessoa' ? 'pessoa' : a.k);
const iconeDe = (t: Tipo) => ACOES.find((a) => a.k === t)!.icone;

export function PipeRegras({ faseId, nodes, onClose }: { faseId: string; nodes: TramaNode[]; onClose: () => void }) {
  const { update, pipe } = useCanvasActions();
  const no = nodes.find((n) => n.id === faseId)!;
  const f = normPipe(no.data as Record<string, unknown>);
  const regras = f.regras ?? [];
  const props = f.props ?? [];
  const nome = useNomePessoa();
  const [editando, setEditando] = useState<string | null>(null);
  const salvar = (rs: Regra[]) => update(faseId, { regras: rs });
  const setProps = (ps: PipeProp[]) => pipe({ k: 'props', fase: faseId, props: ps });

  return (
    <PipeJanela rotulo={`Regras da fase ${f.fase}`} cor={f.cor} onClose={onClose}
      cabeca={<span className="ppm-crumb"><i />{f.pipe}<Icon name="chev-r" size={12} />{f.fase}<Icon name="chev-r" size={12} />Regras</span>}>
      <div className="ppm-corpo ppr">
        <div className="ppm-main">
          <Titulo n={2} grande tom="ia" icone="spark">Regras automáticas</Titulo>
          <p className="ppr-intro">Rodam sozinhas quando um card entra ou sai de <b>{f.fase}</b>, arrastando, pelo pop-up, pela tabela ou pela IA. Valem só para esta fase.</p>
          {(['entrar', 'sair'] as const).map((q) => {
            const lista = regras.filter((r) => r.quando === q);
            return (
              <section key={q} className="ppm-sec ppr-grupo" aria-label={q === 'entrar' ? 'Quando um card entra' : 'Quando um card sai'}>
                <Titulo icone={q === 'entrar' ? 'download' : 'upload'}>Quando um card {q === 'entrar' ? 'entra' : 'sai'} <span className="tit-n">{lista.length}</span></Titulo>
                <ul className="ppr-lista">
                  {lista.map((r) => (
                    <li key={r.id} className={`ppr-regra${r.off ? ' off' : ''}`}>
                      {editando === r.id
                        ? <RegraEditor quando={q} regra={r} props={props} setProps={setProps} onCancelar={() => setEditando(null)} onSalvar={(a) => { salvar(regras.map((x) => (x.id === r.id ? { ...x, acao: a } : x))); setEditando(null); }} />
                        : <>
                          <span className="ppr-ic"><Icon name={r.acao.k === 'valor' ? TIPOS_PROP.find((t) => t.k === props.find((x) => x.id === (r.acao as { prop: string }).prop)?.tipo)?.icone ?? 'text' : iconeDe(tipoDe(r.acao, props))} size={14} /></span>
                          <button className="ppr-frase" onClick={() => setEditando(r.id)} title="Editar regra">{fraseRegra(r, props, nome)}</button>
                          <button className={`ppr-liga${r.off ? '' : ' on'}`} role="switch" aria-checked={!r.off} aria-label={`${r.off ? 'Ligar' : 'Desligar'} regra: ${fraseRegra(r, props, nome)}`} onClick={() => salvar(regras.map((x) => (x.id === r.id ? { ...x, off: !x.off || undefined } : x)))}><i /></button>
                          <button className="ppm-ic" aria-label={`Apagar regra: ${fraseRegra(r, props, nome)}`} onClick={() => salvar(regras.filter((x) => x.id !== r.id))}><Icon name="trash" size={13} /></button>
                        </>}
                    </li>
                  ))}
                  {editando === `novo-${q}` && (
                    <li className="ppr-regra"><RegraEditor quando={q} props={props} setProps={setProps} onCancelar={() => setEditando(null)} onSalvar={(a) => { salvar([...regras, { id: novoId(), quando: q, acao: a }]); setEditando(null); }} /></li>
                  )}
                </ul>
                {editando !== `novo-${q}` && <button className="ppm-link" onClick={() => setEditando(`novo-${q}`)}><Icon name="plus" size={13} /> Adicionar regra</button>}
                {!lista.length && editando !== `novo-${q}` && <p className="ppm-vazio">{q === 'entrar' ? 'Ex.: pôr o prazo para daqui a 3 dias, pôr o responsável da fase, exigir o valor antes de entrar.' : 'Ex.: marcar "Contrato assinado", tirar o estado de atenção, avisar o financeiro.'}</p>}
              </section>
            );
          })}
        </div>
      </div>
    </PipeJanela>
  );
}

/** Monta uma regra: escolhe o que fazer e depois o detalhe. */
function RegraEditor({ quando, regra, props, setProps, onSalvar, onCancelar }: { quando: RegraQuando; regra?: Regra; props: PipeProp[]; setProps: (ps: PipeProp[]) => void; onSalvar: (a: RegraAcao) => void; onCancelar: () => void }) {
  const editaveis = props.filter((p) => p.tipo !== 'formula');
  const pessoas = editaveis.filter((p) => p.tipo === 'pessoa');
  const [tipo, setTipo] = useState<Tipo | null>(regra ? tipoDe(regra.acao, props) : null);
  const [a, setA] = useState<RegraAcao | null>(regra?.acao ?? null);
  const nome = useNomePessoa();
  const escolher = (t: Tipo) => {
    setTipo(t);
    if (t === 'valor') { const p = editaveis.find((x) => x.tipo !== 'pessoa'); setA(p ? { k: 'valor', prop: p.id, ...(p.tipo === 'data' ? { dias: 3 } : p.tipo === 'tags' ? { v: [] } : p.tipo === 'caixa' ? { v: true } : {}) } : null); }
    else if (t === 'pessoa') setA(pessoas[0] ? { k: 'valor', prop: pessoas[0].id, v: [] } : null);
    else if (t === 'estado') setA({ k: 'estado', v: 'atencao' });
    else if (t === 'subtarefas') setA({ k: 'subtarefas', itens: [] });
    else if (t === 'avisar') setA({ k: 'avisar', pessoas: [] });
    else if (t === 'exigir') setA({ k: 'exigir', props: [] });
    else { const p = editaveis[0]; setA(p ? { k: 'limpar', prop: p.id } : null); }
  };
  const pronto = !!a && (a.k === 'valor' ? (Array.isArray(a.v) ? a.v.length > 0 : a.dias != null || (a.v != null && a.v !== '')) : a.k === 'subtarefas' ? a.itens.length > 0 : a.k === 'avisar' ? a.pessoas.length > 0 : a.k === 'exigir' ? a.props.length > 0 : true);

  if (!tipo) {
    return (
      <div className="ppr-ed">
        <span className="pp-sec">O que fazer quando o card {quando === 'entrar' ? 'entra' : 'sai'}</span>
        <div className="ppr-acoes">
          {ACOES.filter((x) => !x.so || x.so === quando).map((x) => (
            <button key={x.k} onClick={() => escolher(x.k)} disabled={(x.k === 'pessoa' && !pessoas.length) || ((x.k === 'valor' || x.k === 'limpar') && !editaveis.length)}>
              <Icon name={x.icone} size={15} /><span><b>{x.t}</b><small>{x.d}</small></span>
            </button>
          ))}
        </div>
        <div className="ppr-pe"><button className="btn s g" onClick={onCancelar}>Cancelar</button></div>
      </div>
    );
  }

  const prop = a && 'prop' in a ? props.find((p) => p.id === a.prop) : undefined;
  const escolhaProp = (lista: PipeProp[], k: 'valor' | 'limpar') => (
    <div className="ppm-tipos" role="radiogroup" aria-label="Campo">
      {lista.map((p) => <button key={p.id} role="radio" aria-checked={prop?.id === p.id} className={prop?.id === p.id ? 'on' : ''} onClick={() => setA(k === 'limpar' ? { k: 'limpar', prop: p.id } : { k: 'valor', prop: p.id, ...(p.tipo === 'data' ? { dias: 3 } : p.tipo === 'pessoa' || p.tipo === 'tags' ? { v: [] } : p.tipo === 'caixa' ? { v: true } : {}) })}>{p.nome}</button>)}
    </div>
  );

  return (
    <div className="ppr-ed">
      <span className="pp-sec"><Icon name={iconeDe(tipo)} size={13} /> {ACOES.find((x) => x.k === tipo)!.t}{!regra && <button className="ppm-link" onClick={() => { setTipo(null); setA(null); }}>trocar</button>}</span>
      {a?.k === 'valor' && tipo === 'valor' && (
        <>
          {escolhaProp(editaveis.filter((p) => p.tipo !== 'pessoa'), 'valor')}
          {prop && <div className="ppr-valor">
            <span>{prop.nome} =</span>
            {prop.tipo === 'data'
              ? <span className="ppr-dias">hoje +<Campo rotulo="Dias a partir de hoje" tipo="number" valor={String(a.dias ?? 0)} onSalvar={(x) => setA({ ...a, dias: Math.round(Number(x)) || 0, v: undefined })} />dias</span>
              : <Editor p={prop} v={a.v} c={{ ...CARD_VAZIO, vals: a.v != null ? { [prop.id]: a.v } : {} }} props={props} nome={nome} atrasado={false}
                setVal={(v) => setA({ ...a, v: v as never })} onProp={(patch) => setProps(props.map((x) => (x.id === prop.id ? { ...x, ...patch } : x)))} />}
          </div>}
        </>
      )}
      {a?.k === 'valor' && tipo === 'pessoa' && (
        <>
          {pessoas.length > 1 && escolhaProp(pessoas, 'valor')}
          {prop && <div className="ppr-valor"><span>Pôr em {prop.nome}</span><Editor p={prop} v={a.v} c={CARD_VAZIO} props={props} nome={nome} atrasado={false} setVal={(v) => setA({ ...a, v: v as string[] })} onProp={() => {}} /></div>}
        </>
      )}
      {a?.k === 'limpar' && escolhaProp(editaveis, 'limpar')}
      {a?.k === 'estado' && (
        <div className="ppm-tipos" role="radiogroup" aria-label="Estado">
          {ESTADOS.map((e) => <button key={e.k} role="radio" aria-checked={a.v === e.k} className={a.v === e.k ? 'on' : ''} onClick={() => setA({ k: 'estado', v: e.k })}>{e.t}</button>)}
        </div>
      )}
      {a?.k === 'subtarefas' && <Campo area rotulo="Subtarefas, uma por linha" ph={'Uma por linha\nEx.: Ligar para o cliente\nMandar proposta'} valor={a.itens.join('\n')} onSalvar={(x) => setA({ k: 'subtarefas', itens: x.split('\n').map((t) => t.trim()).filter(Boolean).slice(0, 30) })} />}
      {a?.k === 'avisar' && (
        <>
          <div className="ppr-valor"><span>Avisar</span><Editor p={PROP_AVISO} v={a.pessoas} c={CARD_VAZIO} props={props} nome={nome} atrasado={false} setVal={(v) => setA({ ...a, pessoas: v as string[] })} onProp={() => {}} /></div>
          <Campo rotulo="Mensagem do aviso" ph='Mensagem (opcional). Sem ela: "Card chegou em Fase"' valor={a.texto ?? ''} onSalvar={(x) => setA({ ...a, texto: x.trim() || undefined })} />
          <small className="ppr-nota">O aviso aparece na tela de quem está usando o trama e fica no registro de atividade.</small>
        </>
      )}
      {a?.k === 'exigir' && (
        <div className="ppr-exigir" role="group" aria-label="Campos exigidos">
          {editaveis.map((p) => (
            <label key={p.id} className="ppm-caixa"><input type="checkbox" checked={a.props.includes(p.id)} onChange={(e) => setA({ k: 'exigir', props: e.target.checked ? [...a.props, p.id] : a.props.filter((x) => x !== p.id) })} /><span>{p.nome}</span></label>
          ))}
        </div>
      )}
      {!a && <p className="ppm-vazio">Este pipe ainda não tem um campo desse tipo. Crie a propriedade no pop-up de um card.</p>}
      <div className="ppr-pe">
        <button className="btn s g" onClick={onCancelar}>Cancelar</button>
        <button className="btn s p" disabled={!pronto} onClick={() => a && onSalvar(a)}>Salvar regra</button>
      </div>
    </div>
  );
}
