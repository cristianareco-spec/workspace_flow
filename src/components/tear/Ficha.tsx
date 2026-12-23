/** A ficha de uma tarefa do mutirão: o pedido inteiro, o que ela deixou e, antes de aprovar, onde a pessoa muda o plano. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useIsPresent, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { notify } from '../Notice';
import { NoveloAvatar } from '../NoveloAvatar';
import { Rotulo, Titulo } from '../Titulo';
import { escreverNoPlano, esquecerRascunho, guardarRascunho, mutiroes, useRascunho } from '../../ai/mutirao';
import { comRascunho, foiParada, MAX_TITULO, nuncaRodou, planoBruto, podeReceber, rascunhoDe, type Rascunho, type Tarefa } from '../../data/mutirao';
import { itensDoRegistro, oficio, resumir, type Novelo, type Trabalho } from '../../data/novelos';
import { hora } from '../agentes/comum';
import type { IconName } from '../icons';

type Props = { raiz: Trabalho; tarefa: Tarefa; trabalhos: Trabalho[]; novelos: Novelo[]; fechar: () => void; abrir: (id: string) => void; ver: (ids: string[]) => void };
const ICONE: Record<string, IconName> = { ferramenta: 'check', erro: 'alert', negado: 'lock', recusado: 'x', perguntou: 'chat', pensou: 'spark', revisao: 'ok' };

export function Ficha({ raiz, tarefa: t, trabalhos, novelos, fechar, abrir, ver }: Props) {
  const m = raiz.mutirao!, calmo = useReducedMotion(), n = novelos.find((x) => x.id === t.novelo), editavel = m.fase === 'aprovar';
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [t.id]);
  const vezes = useMemo(() => t.trabalhos.map((id) => trabalhos.find((x) => x.id === id)).filter((x): x is Trabalho => !!x), [t.trabalhos, trabalhos]);
  const validos = vezes.filter((x) => x.status !== 'desfeito');
  const itens = validos.flatMap((x) => itensDoRegistro(x.reg));
  const ids = [...new Set(validos.flatMap((x) => Object.values(x.reg).flatMap((q) => Object.entries(q.nos).filter(([, v]) => v.depois).map(([id]) => id))))];
  const passos = vezes.flatMap((x) => x.passos.filter((p) => p.tipo !== 'pensou')).slice(-14);
  const espera = t.depende.map((id) => m.tarefas.find((x) => x.id === id)).filter((x): x is Tarefa => !!x);
  const repete = (t.estado === 'falhou' || t.estado === 'pulada' || (t.estado === 'pronta' && !!t.ressalvas?.length)) && m.fase !== 'planejando' && m.fase !== 'conferindo' && raiz.status !== 'aprovado' && raiz.status !== 'desfeito';
  const mudou = validos.map((x) => resumir(x.reg)).reduce((a, x) => a + x.criados + x.mudados + x.apagados, 0);

  return (
    <motion.section ref={ref} tabIndex={-1} className="te-ficha nowheel nodrag" role="dialog" aria-label={`Tarefa: ${t.titulo}`} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }}
      initial={calmo ? false : { x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0, transition: { duration: calmo ? 0 : 0.14 } }} transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 340, damping: 30 }}>
      <header>
        {n && <NoveloAvatar key={n.id} a={n.avatar} tam={58} titulo={n.nome} humor={t.estado === 'fazendo' ? 'trabalhando' : t.estado === 'falhou' && !foiParada(t) ? 'triste' : t.estado === 'pronta' ? 'feliz' : 'parado'} />}
        <div><h4>{t.titulo}</h4><small>{n ? `${n.nome}, ${(oficio(n.oficio)?.nome ?? '').toLowerCase()}` : 'Novelo dispensado'}</small></div>
        <button className="btn g i" onClick={fechar} aria-label="Fechar a tarefa"><Icon name="x" size={15} /></button>
      </header>
      {editavel ? <Editar key={t.id} raiz={raiz} t={t} novelos={novelos} fechar={fechar} /> : <>
        <div className="te-ficha-corpo">
          {t.motivo && t.estado !== 'pronta' && <div>{foiParada(t) ? <Titulo n={4} tom="atencao" icone="stop">Por que parou</Titulo> : <Titulo n={4} tom="erro" icone="alert">Por que não deu certo</Titulo>}<p>{t.motivo}</p></div>}
          {!!t.ressalvas?.length && <div><Titulo n={4} tom="atencao" icone="alert">Ficou por arrumar</Titulo><ul>{t.ressalvas.map((x) => <li key={x}><Icon name="alert" size={14} />{x}</li>)}</ul></div>}
          {!!t.consertar?.length && t.estado !== 'pronta' && <div><Titulo n={4} tom="atencao" icone="reload">Voltou para arrumar</Titulo><ul>{t.consertar.map((x) => <li key={x}><Icon name="reload" size={14} />{x}</li>)}</ul></div>}
          <div><Titulo n={4} tom="voce" icone="chat">Pedido</Titulo><p>{t.pedido}</p></div>
          {t.pronto && <div><Titulo n={4} icone="flag">Fica pronto quando</Titulo><p>{t.pronto}</p></div>}
          {espera.length > 0 && <div><Titulo n={4} icone="conn">Usa o resultado de</Titulo><ul>{espera.map((x) => <li key={x.id}><Icon name={x.estado === 'pronta' ? 'ok' : 'clock'} size={14} /><button className="te-link-t" onClick={() => abrir(x.id)}>{x.titulo}</button></li>)}</ul></div>}
          {itens.length > 0 && <div><Titulo n={4} tom="ia" icone="grid">O que deixou no quadro</Titulo><ul>{itens.slice(0, 20).map((x, i) => <li key={i}><Icon name={x.startsWith('apagou') ? 'x' : x.startsWith('mudou') ? 'pen' : 'plus'} size={14} />{x.replace(/^\S+: /, '')}</li>)}</ul></div>}
          {t.resumo && <div><Titulo n={4} tom="ia" icone="spark">O que contou</Titulo><p>{t.resumo}</p></div>}
          {passos.length > 0 && <div><Titulo n={4} icone="list">Passos</Titulo><ul className="te-passos">{passos.map((p, i) => <li key={i}><Icon name={ICONE[p.tipo] ?? 'check'} size={14} /><span>{p.texto}</span><small>{hora(p.at)}</small></li>)}</ul></div>}
        </div>
        {(repete || (ids.length > 0 && mudou > 0)) && <footer>
          {ids.length > 0 && mudou > 0 && <button className="btn" onClick={() => ver(ids)}><Icon name="target" size={14} />Ver no quadro</button>}
          {repete && <button className="btn p" onClick={() => { if (mutiroes.repetirTarefa(raiz.id, t.id)) fechar(); else notify('Agora não dá para repetir esta tarefa. Espere o que está rodando terminar.', 'erro'); }}><Icon name="reload" size={14} />{nuncaRodou(m) ? 'Ver o plano de novo' : 'Tentar de novo'}</button>}
        </footer>}
      </>}
    </motion.section>
  );
}

/**
 * Antes de aprovar, o plano é da pessoa: muda o pedido, troca quem faz ou tira a tarefa. Passa pela mesma conferência do
 * plano da IA. O que ela digita vai para o rascunho do mutirão, não para esta tela: fechar, trocar de tarefa, sair do
 * quadro ou aprovar leva a mudança junto.
 */
function Editar({ raiz, t, novelos, fechar }: { raiz: Trabalho; t: Tarefa; novelos: Novelo[]; fechar: () => void }) {
  const m = raiz.mutirao!, aberto = useRascunho((s) => s.de[raiz.id]), meu = aberto?.tarefa === t.id ? aberto : undefined;
  const [naoSaiu, setNaoSaiu] = useState<string[]>([]);
  // Saindo da tela, a ficha mostra o que acabou de ser guardado, não o pedido de antes.
  const fica = useIsPresent(), ultimo = useRef<Rascunho>(rascunhoDe(t)), { tarefa, titulo, pedido, novelo, pronto } = fica ? meu ?? rascunhoDe(t) : ultimo.current;
  const v: Rascunho = { tarefa, titulo, pedido, novelo, pronto };
  useEffect(() => { if (fica) ultimo.current = v; });
  const mudou = !!comRascunho(m.tarefas, meu), erros = [...(meu?.erros ?? []), ...naoSaiu];
  const escreve = (x: Partial<Rascunho>) => { setNaoSaiu([]); escreverNoPlano(raiz.id, { ...v, ...x }); };
  // A tela foi embora no meio (outro quadro, outra vista): guarda o que dá; o que não vale espera no rascunho.
  useEffect(() => () => { guardarRascunho(raiz.id); }, [raiz.id]);
  // Quem usava o resultado dela passa a usar o que ela usava: a ordem do resto continua fazendo sentido.
  const tirar = () => {
    esquecerRascunho(raiz.id);
    const r = mutiroes.editarPlano(raiz.id, planoBruto(m.tarefas.filter((x) => x.id !== t.id).map((x) => (x.depende.includes(t.id) ? { ...x, depende: [...new Set(x.depende.flatMap((d) => (d === t.id ? t.depende : [d])))] } : x))));
    if (!r.ok) { setNaoSaiu(r.erros); return; }
    notify('Tarefa tirada do plano.'); fechar();
  };
  return <>
    <div className="te-ficha-corpo">
      <label><Rotulo icone="tag">Nome</Rotulo><input value={v.titulo} maxLength={MAX_TITULO} onChange={(e) => escreve({ titulo: e.target.value })} /></label>
      <label><Rotulo icone="chat">Pedido</Rotulo><textarea rows={7} value={v.pedido} maxLength={4000} onChange={(e) => escreve({ pedido: e.target.value })} /></label>
      <label><Rotulo icone="user">Quem faz</Rotulo><select value={v.novelo} onChange={(e) => escreve({ novelo: e.target.value })}>{novelos.filter(podeReceber).map((n) => <option key={n.id} value={n.id}>{n.nome}, {(oficio(n.oficio)?.nome ?? '').toLowerCase()}</option>)}</select></label>
      <label><Rotulo icone="flag">Fica pronto quando</Rotulo><textarea rows={2} value={v.pronto} maxLength={400} placeholder="Como saber que acabou" onChange={(e) => escreve({ pronto: e.target.value })} /></label>
      {erros.length > 0 && <p className="te-erro" role="alert">{erros.join(' ')}</p>}
    </div>
    <footer>
      {m.tarefas.length > 1 && !mudou && <button className="btn g" style={{ marginRight: 'auto' }} onClick={tirar}>Tirar do plano</button>}
      {mudou && <button className="btn g" style={{ marginRight: 'auto' }} onClick={() => esquecerRascunho(raiz.id)}>Voltar como era</button>}
      <button className="btn p" disabled={!mudou} onClick={fechar}>Guardar mudança</button>
    </footer>
  </>;
}
