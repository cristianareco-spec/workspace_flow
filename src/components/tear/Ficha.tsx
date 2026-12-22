/** A ficha de uma tarefa do mutirão: o pedido inteiro, o que ela deixou e, antes de aprovar, onde a pessoa muda o plano. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { notify } from '../Notice';
import { NoveloAvatar } from '../NoveloAvatar';
import { mutiroes } from '../../ai/mutirao';
import { foiParada, podeReceber, type Tarefa } from '../../data/mutirao';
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
          {t.motivo && t.estado !== 'pronta' && <div>{foiParada(t) ? <h5>Por que parou</h5> : <h5 className="te-erro">Por que não deu certo</h5>}<p>{t.motivo}</p></div>}
          {!!t.ressalvas?.length && <div><h5>Ficou por arrumar</h5><ul>{t.ressalvas.map((x) => <li key={x}><Icon name="alert" size={14} />{x}</li>)}</ul></div>}
          {!!t.consertar?.length && t.estado !== 'pronta' && <div><h5>Voltou para arrumar</h5><ul>{t.consertar.map((x) => <li key={x}><Icon name="reload" size={14} />{x}</li>)}</ul></div>}
          <div><h5>Pedido</h5><p>{t.pedido}</p></div>
          {t.pronto && <div><h5>Fica pronto quando</h5><p>{t.pronto}</p></div>}
          {espera.length > 0 && <div><h5>Usa o resultado de</h5><ul>{espera.map((x) => <li key={x.id}><Icon name={x.estado === 'pronta' ? 'ok' : 'clock'} size={14} /><button className="te-link-t" onClick={() => abrir(x.id)}>{x.titulo}</button></li>)}</ul></div>}
          {itens.length > 0 && <div><h5>O que deixou no quadro</h5><ul>{itens.slice(0, 20).map((x, i) => <li key={i}><Icon name={x.startsWith('apagou') ? 'x' : x.startsWith('mudou') ? 'pen' : 'plus'} size={14} />{x.replace(/^\S+: /, '')}</li>)}</ul></div>}
          {t.resumo && <div><h5>O que contou</h5><p>{t.resumo}</p></div>}
          {passos.length > 0 && <div><h5>Passos</h5><ul className="te-passos">{passos.map((p, i) => <li key={i}><Icon name={ICONE[p.tipo] ?? 'check'} size={14} /><span>{p.texto}</span><small>{hora(p.at)}</small></li>)}</ul></div>}
        </div>
        {(repete || (ids.length > 0 && mudou > 0)) && <footer>
          {ids.length > 0 && mudou > 0 && <button className="btn" onClick={() => ver(ids)}><Icon name="target" size={14} />Ver no quadro</button>}
          {repete && <button className="btn p" onClick={() => { if (mutiroes.repetirTarefa(raiz.id, t.id)) fechar(); else notify('Agora não dá para repetir esta tarefa. Espere o que está rodando terminar.', 'erro'); }}><Icon name="reload" size={14} />Tentar de novo</button>}
        </footer>}
      </>}
    </motion.section>
  );
}

/** Antes de aprovar, o plano é da pessoa: muda o pedido, troca quem faz ou tira a tarefa. Passa pela mesma conferência do plano da IA. */
function Editar({ raiz, t, novelos, fechar }: { raiz: Trabalho; t: Tarefa; novelos: Novelo[]; fechar: () => void }) {
  const m = raiz.mutirao!, [v, setV] = useState({ titulo: t.titulo, pedido: t.pedido, novelo: t.novelo, pronto: t.pronto ?? '' }), [erros, setErros] = useState<string[]>([]);
  const mudou = v.titulo !== t.titulo || v.pedido !== t.pedido || v.novelo !== t.novelo || v.pronto !== (t.pronto ?? '');
  const mandar = (ts: Tarefa[], ok: string) => {
    const r = mutiroes.editarPlano(raiz.id, { tarefas: ts.map((x) => ({ id: x.id, titulo: x.titulo, pedido: x.pedido, novelo_id: x.novelo, depende: x.depende, pronto: x.pronto, conferir: x.conferir })) });
    if (!r.ok) { setErros(r.erros); return; }
    notify(ok); fechar();
  };
  const salvar = () => mandar(m.tarefas.map((x) => (x.id === t.id ? { ...x, ...v, pronto: v.pronto.trim() || undefined } : x)), 'Plano mudado.');
  // Quem usava o resultado dela passa a usar o que ela usava: a ordem do resto continua fazendo sentido.
  const tirar = () => mandar(m.tarefas.filter((x) => x.id !== t.id).map((x) => (x.depende.includes(t.id) ? { ...x, depende: [...new Set(x.depende.flatMap((d) => (d === t.id ? t.depende : [d])))] } : x)), 'Tarefa tirada do plano.');
  return <>
    <div className="te-ficha-corpo">
      <label><h5>Nome</h5><input value={v.titulo} maxLength={120} onChange={(e) => setV({ ...v, titulo: e.target.value })} /></label>
      <label><h5>Pedido</h5><textarea rows={7} value={v.pedido} maxLength={4000} onChange={(e) => setV({ ...v, pedido: e.target.value })} /></label>
      <label><h5>Quem faz</h5><select value={v.novelo} onChange={(e) => setV({ ...v, novelo: e.target.value })}>{novelos.filter(podeReceber).map((n) => <option key={n.id} value={n.id}>{n.nome}, {(oficio(n.oficio)?.nome ?? '').toLowerCase()}</option>)}</select></label>
      <label><h5>Fica pronto quando</h5><textarea rows={2} value={v.pronto} maxLength={400} placeholder="Como saber que acabou" onChange={(e) => setV({ ...v, pronto: e.target.value })} /></label>
      {erros.length > 0 && <p className="te-erro" role="alert">{erros.join(' ')}</p>}
    </div>
    <footer>
      {m.tarefas.length > 1 && <button className="btn g" style={{ marginRight: 'auto' }} onClick={tirar}>Tirar do plano</button>}
      <button className="btn p" disabled={!mudou || !v.titulo.trim() || !v.pedido.trim()} onClick={salvar}>Guardar mudança</button>
    </footer>
  </>;
}
