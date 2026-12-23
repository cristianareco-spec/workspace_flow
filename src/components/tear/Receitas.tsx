/** Receitas: um plano que já deu certo, pronto para repetir. A malha de cada uma mostra quem faz e em que ordem. */
import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { notify } from '../Notice';
import { NoveloAvatar } from '../NoveloAvatar';
import { Rotulo, Titulo } from '../Titulo';
import { useTrama } from '../../data/store';
import { faltaPreencher, gastoDaReceita, montarReceita, todasAsReceitas, type Receita } from '../../data/receitas';
import { podeReceber, type Tarefa } from '../../data/mutirao';
import { oficio, type Novelo, type Trabalho } from '../../data/novelos';
import { linhasDoPano, numeroCurto } from '../../data/tearMutirao';
import { guardarReceita, usarReceita } from '../../ai/mutirao';
import { Amostra, corDoFio } from './desenhos';
import type { Lugar } from './Chamar';

/** Quem faria cada tarefa hoje. Sem ninguém do ofício, a cor é a do ofício. */
function quemFaz(r: Receita, novelos: Novelo[]): Record<string, Novelo | undefined> {
  const m = montarReceita({ ...r, campos: r.campos.map((c) => ({ ...c, opcional: true as const })) }, { novelos });
  // O plano montado dá nomes novos às tarefas, na mesma ordem da receita.
  if (m.ok) return Object.fromEntries(r.tarefas.map((t, i) => [t.id, novelos.find((n) => n.id === m.pedido.tarefas[i]?.novelo)]));
  return Object.fromEntries(r.tarefas.map((t) => [t.id, novelos.find((n) => n.id === t.novelo && podeReceber(n)) ?? novelos.find((n) => n.oficio === t.oficio && podeReceber(n))]));
}
export function AmostraDaReceita({ r, novelos }: { r: Receita; novelos: Novelo[] }) {
  const quem = useMemo(() => quemFaz(r, novelos), [r, novelos]);
  const linhas = linhasDoPano(r.tarefas.map((t): Tarefa => ({ id: t.id, titulo: t.titulo, pedido: '', novelo: quem[t.id]?.id ?? `of:${t.oficio}`, depende: t.depende, conferir: [], estado: 'pronta', tentativas: 0, trabalhos: [] })));
  return <Amostra linhas={linhas} por={(id) => novelos.find((n) => n.id === id) ?? oficio(id.slice(3))} />;
}

export function Receitas({ lugar, abrir }: { lugar: Lugar; abrir: (id: string) => void }) {
  const guardadas = useTrama((s) => s.receitas), novelos = useTrama((s) => s.novelos), apagar = useTrama((s) => s.apagarReceita), calmo = useReducedMotion();
  const todas = useMemo(() => todasAsReceitas(guardadas), [guardadas]), [sel, setSel] = useState<string>(), r = todas.find((x) => x.id === sel);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={r?.id ?? 'lista'} className="te-passa" initial={calmo ? false : { opacity: 0, x: r ? 30 : -30 }} animate={{ opacity: 1, x: 0 }} exit={calmo ? undefined : { opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}>
        {r ? <Usar r={r} lugar={lugar} novelos={novelos} abrir={abrir} voltar={() => setSel(undefined)} apagar={r.origem === 'sua' ? () => { apagar(r.id); setSel(undefined); notify('Receita apagada.'); } : undefined} /> : (
          <div className="te-lista nowheel">
            {todas.map((x) => (
              <button key={x.id} className="te-cartao nodrag" onClick={() => setSel(x.id)}>
                <AmostraDaReceita r={x} novelos={novelos} />
                <span className="te-cartao-txt"><b>{x.nome}</b>{x.descricao && <p>{x.descricao}</p>}<small>{x.tarefas.length} {x.tarefas.length === 1 ? 'tarefa' : 'tarefas'}{x.aprovadas ? `. Deu certo ${x.aprovadas} ${x.aprovadas === 1 ? 'vez' : 'vezes'}.` : x.origem === 'sua' ? '. Sua.' : '.'}</small></span>
              </button>
            ))}
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function Usar({ r, lugar, novelos, abrir, voltar, apagar }: { r: Receita; lugar: Lugar; novelos: Novelo[]; abrir: (id: string) => void; voltar: () => void; apagar?: () => void }) {
  const [v, setV] = useState<Record<string, string>>({}), quem = useMemo(() => quemFaz(r, novelos), [r, novelos]);
  const semGente = r.tarefas.some((t) => !quem[t.id]), falta = faltaPreencher(r, v), gasto = gastoDaReceita(r);
  const ir = (e: FormEvent) => {
    e.preventDefault();
    const x = usarReceita(r.id, { espaco: lugar.espaco, valores: v, contexto: lugar.contexto });
    if (x.ok) abrir(x.id); else notify(x.motivo, 'erro');
  };
  return (
    <form className="te-form nowheel nodrag" onSubmit={ir}>
      <div className="te-form-campos">
        <Titulo n={4} tom="ia" icone="book" grande>{r.nome}</Titulo>
        {r.descricao && <p>{r.descricao}</p>}
        {r.campos.map((c, i) => <label key={c.chave}>{c.nome}{c.opcional ? ' (se quiser)' : ''}<input autoFocus={i === 0} value={v[c.chave] ?? ''} maxLength={500} placeholder={c.exemplo ? `Por exemplo: ${c.exemplo}` : undefined} onChange={(e) => setV({ ...v, [c.chave]: e.target.value })} /></label>)}
        <div className="te-acoes">
          <button type="button" className="btn" onClick={voltar}>Voltar</button>
          {semGente ? <Link className="btn p" to="/novelos">Criar quem falta</Link> : <button className="btn p" disabled={falta.length > 0}>Usar esta receita</button>}
          {apagar && <button type="button" className="btn g" onClick={apagar}>Apagar</button>}
        </div>
        <p>{gasto ? `Costuma gastar perto de ${numeroCurto(gasto)} tokens. ` : ''}O plano aparece para você aprovar. Montar não gasta nada.</p>
      </div>
      <ol className="te-form-tarefas">
        {r.tarefas.map((t, i) => { const n = quem[t.id], o = oficio(t.oficio); return <li key={t.id} className={n ? undefined : 'falta'} style={{ '--cor': corDoFio(n ?? o), '--i': i } as CSSProperties}>{(n ?? o) && <NoveloAvatar a={(n ?? o)!.avatar} tam={76} titulo={n?.nome ?? o?.nome} />}<span className="te-alinhavo" /><span className="te-fio" aria-hidden><i /></span><span className="te-form-t"><b>{t.titulo.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_x, k: string) => v[k]?.trim() || (r.campos.find((c) => c.chave === k)?.nome ?? k).toLowerCase())}</b><small>{n ? n.nome : `Falta criar um ${o?.nome ?? 'novelo'}.`}</small></span></li>; })}
      </ol>
    </form>
  );
}

/** Guardar a entrega aprovada como receita. O que muda de uma vez para outra vira um campo para preencher. */
export function GuardarReceita({ raiz, fechar }: { raiz: Trabalho; fechar: () => void }) {
  const [nome, setNome] = useState(''), [desc, setDesc] = useState(''), [trocas, setTrocas] = useState([{ texto: '', campo: '' }]), calmo = useReducedMotion();
  const ir = (e: FormEvent) => {
    e.preventDefault();
    const r = guardarReceita(raiz.id, { nome, descricao: desc.trim() || undefined, trocas: trocas.map((t) => ({ texto: t.texto.trim(), campo: t.campo.trim() })).filter((t) => t.texto && t.campo) });
    if (r.ok) { notify('Receita guardada. Ela está em Receitas.', 'ok'); fechar(); } else notify(r.motivo, 'erro');
  };
  return (
    <motion.form className="te-ficha nowheel nodrag" role="dialog" aria-label="Guardar como receita" onSubmit={ir} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } }}
      initial={calmo ? false : { x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0, transition: { duration: calmo ? 0 : 0.14 } }} transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 340, damping: 30 }}>
      <header><Titulo n={4} tom="ia" icone="book" dica="Da próxima vez, o plano já vem pronto.">Guardar como receita</Titulo><button type="button" className="btn g i" onClick={fechar} aria-label="Fechar"><Icon name="x" size={15} /></button></header>
      <div className="te-ficha-corpo">
        <label><Rotulo icone="tag">Nome</Rotulo><input autoFocus value={nome} maxLength={80} placeholder="Lançamento de produto" onChange={(e) => setNome(e.target.value)} /></label>
        <label><Rotulo icone="flag">Para que serve</Rotulo><input value={desc} maxLength={200} onChange={(e) => setDesc(e.target.value)} /></label>
        <div>
          <Titulo n={4} icone="pen">O que muda de uma vez para outra</Titulo>
          <p>O pedido foi: “{raiz.pedido}”</p>
          {trocas.map((t, i) => (
            <div className="te-troca" key={i}>
              <input aria-label="Trecho do pedido" value={t.texto} maxLength={200} placeholder="Trecho, como está no pedido" onChange={(e) => setTrocas(trocas.map((x, k) => (k === i ? { ...x, texto: e.target.value } : x)))} />
              <input aria-label="Nome do campo" value={t.campo} maxLength={40} placeholder="Nome do campo" onChange={(e) => setTrocas(trocas.map((x, k) => (k === i ? { ...x, campo: e.target.value } : x)))} />
            </div>
          ))}
          {trocas.length < 6 && <button type="button" className="te-link-t" onClick={() => setTrocas([...trocas, { texto: '', campo: '' }])}>Mais um campo</button>}
        </div>
      </div>
      <footer><button className="btn p" disabled={!nome.trim()}>Guardar receita</button></footer>
    </motion.form>
  );
}
