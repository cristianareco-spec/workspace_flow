/**
 * Pop-up do card do pipe (0.34): uma página do card, no espírito do Notion, mas do jeito do trama.
 * Médio ou grande. Título, como está, propriedades do pipe (pessoa, tags, data, número, moeda,
 * seleção, caixa, link, fórmula), subtarefas, anotações com @menção, conexões, caminho e mover.
 * As propriedades valem para o pipe inteiro; os valores são do card.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { CampoData } from '../../components/CampoData';
import { useTrama } from '../../data/store';
import type { TramaEdge, TramaNode } from '../../data/types';
import {
  CORES_PIPE, TIPOS_PROP, destinos, diasNaFase, diasTxt, formulaTxt, mencoes, normCard, normPipe, novoId, parado, atrasado,
  type PipeCardData, type PipeEstado, type PipeOpcao, type PipeProp, type PropTipo,
} from '../../data/pipes';
import { fmtNum } from '../../data/formula';
import { useCanvasActions } from './context';
import { Campo } from './PipeNode';
import { Opcao, Paleta, PessoaAv, useNomePessoa } from './PipeUI';

type Rec = Record<string, unknown>;
const ESTADOS: { k: PipeEstado; t: string; icone: 'check' | 'clock' | 'alert' }[] = [{ k: 'ok', t: 'Tudo certo', icone: 'check' }, { k: 'atencao', t: 'Atenção', icone: 'clock' }, { k: 'problema', t: 'Deu problema', icone: 'alert' }];
const dataLonga = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
const tituloDe = (n?: TramaNode) => { if (!n) return 'Elemento'; const d = n.data as Rec; return String(d.title ?? d.titulo ?? d.fase ?? d.text ?? d.label ?? d.name ?? 'Elemento').slice(0, 60); };

/** Caixa flutuante que fecha ao clicar fora. */
export function Pop({ onClose, children, className }: { onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const fechar = useRef(onClose);
  fechar.current = onClose;
  useEffect(() => {
    const fora = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) fechar.current(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); fechar.current(); } };
    const t = window.setTimeout(() => window.addEventListener('pointerdown', fora, true), 0);
    window.addEventListener('keydown', esc, true);
    return () => { window.clearTimeout(t); window.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', esc, true); };
  }, []);
  return <div ref={ref} className={`ppm-pop ${className ?? ''}`}>{children}</div>;
}

export function PipeCardModal({ id, nodes, edges, onClose }: { id: string; nodes: TramaNode[]; edges: TramaEdge[]; onClose: () => void }) {
  const { update, pipe, openStep, remove } = useCanvasActions();
  const no = nodes.find((n) => n.id === id)!;
  const fase = nodes.find((n) => n.id === no.parentId);
  const c = useMemo(() => normCard(no.data as Rec), [no.data]);
  const f = useMemo(() => normPipe((fase?.data ?? {}) as Rec), [fase?.data]);
  const props = f.props ?? [];
  const [grande, setGrande] = useState(() => localStorage.getItem('trama:pipe-modal') === 'grande');
  const [novaProp, setNovaProp] = useState(false);
  const nome = useNomePessoa();
  const agora = Date.now();
  const salvar = (patch: Partial<PipeCardData>) => update(id, patch as Rec);
  const setVal = (pid: string, v: unknown) => salvar({ vals: { ...(c.vals ?? {}), [pid]: v as never } });
  const setProps = (ps: PipeProp[]) => fase && pipe({ k: 'props', fase: fase.id, props: ps });
  useEffect(() => { localStorage.setItem('trama:pipe-modal', grande ? 'grande' : 'medio'); }, [grande]);
  // O ouvinte fica fixo (lê onClose por referência): se ele fosse trocado a cada desenho, um Esc que
  // redesenha o quadro no meio do evento faria o navegador pular o ouvinte novo e o pop-up não fecharia.
  const fechar = useRef(onClose);
  fechar.current = onClose;
  // o foco entra no pop-up ao abrir e volta para onde estava ao fechar
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus({ preventScroll: true });
    return () => { if (antes?.isConnected) antes.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ppm-pop, .ppm-mencao, .tcal-pop')) fechar.current(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const ds = fase ? destinos(nodes, edges, fase.id) : [];
  const ligacoes = edges.filter((e) => (e.source === id || e.target === id)).map((e) => {
    const outro = nodes.find((n) => n.id === (e.source === id ? e.target : e.source));
    return { id: e.id, sai: e.source === id, nome: tituloDe(outro), tipo: outro?.type, rotulo: e.data?.label };
  });
  const feitos = (c.check ?? []).filter((k) => k.done).length;

  const lado = (
    <>
      <section className="ppm-sec">
        <Titulo icone="arrow">Mover para</Titulo>
        {ds.length ? <div className="ppm-mover">{ds.map((x) => <button key={x.id} className={x.proxima ? 'prox' : ''} onClick={() => pipe({ k: 'mover', card: id, para: x.id })}>{x.proxima && <Icon name="arrow" size={12} />}{x.fase}</button>)}</div>
          : <p className="ppm-vazio">Crie outra fase no pipe (menu ⋯ da fase → Próxima fase).</p>}
      </section>
      <section className="ppm-sec">
        <Titulo icone="conn">Conexões <span className="tit-n">{ligacoes.length}</span></Titulo>
        {ligacoes.length ? <ul className="ppm-con">{ligacoes.map((l) => <li key={l.id}><Icon name={l.sai ? 'arrow' : 'back'} size={13} /><span>{l.sai ? 'Leva a' : 'Vem de'}</span><b>{l.nome}</b>{l.rotulo && <em>{l.rotulo}</em>}</li>)}</ul>
          : <p className="ppm-vazio">Puxe uma seta das bolinhas do card até qualquer coisa no quadro: outra fase, um documento, uma tela, outro card.</p>}
      </section>
      <section className="ppm-sec">
        <Titulo icone="route">Caminho</Titulo>
        <ol className="ppm-hist">
          {(c.hist?.length ? c.hist : [{ fase: f.fase, de: c.desde }]).map((h, i) => (
            <li key={i} className={h.problema ? 'ruim' : ''}><i /><div><b>{h.fase}</b><span>{dataLonga(h.de)} · {diasTxt(((h.ate ?? agora) - h.de) / 86400000)}{h.problema ? ' · deu problema' : ''}{h.por ? ` · ${h.por}` : ''}</span></div></li>
          ))}
        </ol>
        <p className="ppm-criado">Criado em {dataLonga(c.criado)}{c.veio ? ` · veio de ${c.veio}` : ''}</p>
      </section>
      <section className="ppm-sec">
        <Titulo icone="palette">Destaque do card</Titulo>
        <Paleta rotulo="Cor do card" valor={c.cor} onEscolher={(cor) => salvar({ cor: cor === c.cor ? undefined : cor })} />
      </section>
    </>
  );

  return (
    <div className="ppm-fundo" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Card ${c.title}`} className={`ppm${grande ? ' grande' : ''} pc-${f.cor ?? 'azul'}`}
        onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); }}
        initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}>
        <header className="ppm-hd">
          <span className="ppm-crumb"><i />{f.pipe}<Icon name="chev-r" size={12} />{f.fase}</span>
          <div className="ppm-hd-acoes">
            <button className="btn s g" onClick={() => { onClose(); void openStep(id); }} title="Um quadro só deste card: fluxos, documentos, telas, outro pipe"><Icon name="frame" size={14} /> Workspace do card</button>
            <button className="ppm-ic" aria-label={grande ? 'Pop-up médio' : 'Pop-up grande'} title={grande ? 'Médio' : 'Grande'} onClick={() => setGrande((v) => !v)}><Icon name={grande ? 'shrink' : 'expand'} size={15} /></button>
            <button className="ppm-ic" aria-label="Fechar" onClick={onClose}><Icon name="x" size={16} /></button>
          </div>
        </header>
        <div className="ppm-corpo">
          <div className="ppm-main">
            <Campo rotulo="Título do card" className="ppm-titulo" valor={c.title} onSalvar={(v) => v.trim() && salvar({ title: v.trim() })} />
            <div className="ppm-estados" role="radiogroup" aria-label="Como está">
              {ESTADOS.map((e) => <button key={e.k} role="radio" aria-checked={(c.estado ?? 'ok') === e.k} className={`e-${e.k}${(c.estado ?? 'ok') === e.k ? ' on' : ''}`} onClick={() => salvar({ estado: e.k === 'ok' ? undefined : e.k })}><Icon name={e.icone} size={13} />{e.t}</button>)}
              <span className={`ppm-tempo${fase && parado(f, c, agora) ? ' ruim' : ''}`}><Icon name="clock" size={13} />{diasTxt(diasNaFase(c, agora))} em {f.fase}</span>
            </div>
            <section className="ppm-props" aria-label="Propriedades">
              {props.map((p) => <PropLinha key={p.id} p={p} props={props} c={c} setVal={(v) => setVal(p.id, v)} setProps={setProps} nome={nome} atrasado={atrasado(c, agora) && !f.final} />)}
              <div className="ppm-add-prop">
                <button className="ppm-link" onClick={() => setNovaProp(true)}><Icon name="plus" size={13} /> Adicionar propriedade</button>
                {novaProp && <NovaProp onClose={() => setNovaProp(false)} onCriar={(p) => { setProps([...props, p]); setNovaProp(false); }} />}
              </div>
            </section>
            <section className="ppm-sec">
              <Titulo tom={feitos && feitos === c.check?.length ? 'ok' : 'neutro'} icone="check">Subtarefas {c.check?.length ? <span className="tit-n">{feitos}/{c.check.length}</span> : null}</Titulo>
              {c.check?.length ? <div className="ppm-prog" aria-hidden><i style={{ width: `${Math.round((feitos / c.check.length) * 100)}%` }} /></div> : null}
              <ul className="ppm-check">
                {(c.check ?? []).map((k, i) => (
                  <li key={i} className={k.done ? 'feito' : ''}>
                    <label><input type="checkbox" checked={k.done} onChange={() => salvar({ check: (c.check ?? []).map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })} /><span>{k.t}</span></label>
                    <button aria-label={`Tirar ${k.t}`} onClick={() => salvar({ check: (c.check ?? []).filter((_, j) => j !== i) })}><Icon name="x" size={12} /></button>
                  </li>
                ))}
              </ul>
              <NovoItem onAdd={(t) => salvar({ check: [...(c.check ?? []), { t, done: false }] })} />
              {!c.sub && (c.check?.length ?? 0) > 1 && <button className="ppm-link" onClick={() => { pipe({ k: 'processo', card: id }); onClose(); }} title="Cria um pipe só deste card (A fazer, Fazendo, Feito), ligado a ele; as subtarefas viram os cards"><Icon name="route" size={13} /> Virar fluxo próprio</button>}
            </section>
            <section className="ppm-sec">
              <Titulo icone="note">Anotações</Titulo>
              <Notas valor={c.notas ?? ''} onSalvar={(v) => salvar({ notas: v.trim() || undefined })} />
            </section>
            {!grande && lado}
            <footer className="ppm-pe">
              <button className="btn s g perigo" onClick={() => { onClose(); remove(id); }}><Icon name="trash" size={13} /> Excluir card</button>
            </footer>
          </div>
          {grande && <aside className="ppm-lado">{lado}</aside>}
        </div>
      </motion.div>
    </div>
  );
}

function NovoItem({ onAdd }: { onAdd: (t: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form className="ppm-novo" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <Icon name="plus" size={13} /><input aria-label="Nova subtarefa" value={v} placeholder="Nova subtarefa" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
    </form>
  );
}

/** Anotações com @menção das pessoas do trama. */
function Notas({ valor, onSalvar }: { valor: string; onSalvar: (v: string) => void }) {
  const [v, setV] = useState(valor);
  const [busca, setBusca] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const people = useTrama((s) => s.people);
  const nomes = useMemo(() => Object.entries(people).map(([pid, p]) => ({ id: pid, nome: p.name })).filter((p) => p.nome), [people]);
  useEffect(() => setV(valor), [valor]);
  // Depois de escolher alguém, o cursor vai para logo após o nome, já no desenho seguinte (sem atraso:
  // com atraso, o que a pessoa digitasse nesse meio tempo ia parar no lugar errado).
  const cursor = useRef<number | null>(null);
  useLayoutEffect(() => { const el = ref.current; if (cursor.current != null && el) { el.focus(); el.setSelectionRange(cursor.current, cursor.current); cursor.current = null; } }, [v]);
  const lista = busca == null ? [] : nomes.filter((p) => p.nome.toLowerCase().includes(busca.toLowerCase())).slice(0, 6);
  const mudou = (t: string) => {
    setV(t);
    const el = ref.current; const ate = el ? t.slice(0, el.selectionStart) : t;
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(ate);
    setBusca(m ? m[2] : null);
  };
  const escolher = (n: string) => {
    const el = ref.current; const pos = el?.selectionStart ?? v.length;
    const antes = v.slice(0, pos).replace(/@([^\s@]{0,30})$/, `@${n} `);
    const novo = antes + v.slice(pos);
    cursor.current = antes.length;
    setV(novo); setBusca(null);
  };
  const citados = mencoes(v, nomes.map((p) => p.nome));
  return (
    <div className="ppm-notas">
      <textarea ref={ref} aria-label="Anotações" value={v} rows={4} placeholder="O que aconteceu, o que travou, decisões… Use @ para mencionar alguém." onChange={(e) => mudou(e.target.value)}
        onBlur={() => { window.setTimeout(() => setBusca(null), 150); if (v !== valor) onSalvar(v); }}
        onKeyDown={(e) => { e.stopPropagation(); if (busca != null && lista.length && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); escolher(lista[0].nome); } if (e.key === 'Escape') setBusca(null); }} />
      {busca != null && lista.length > 0 && (
        <ul className="ppm-mencao" role="listbox" aria-label="Mencionar">
          {lista.map((p) => <li key={p.id} role="option" aria-selected={false} onMouseDown={(e) => { e.preventDefault(); escolher(p.nome); }}><PessoaAv id={p.id} sm /> {p.nome}</li>)}
        </ul>
      )}
      {citados.length > 0 && <p className="ppm-citados"><span>Mencionados</span>{citados.map((n) => { const p = nomes.find((x) => x.nome === n)!; return <span key={n} className="ppm-pessoa"><PessoaAv id={p.id} sm />{n}</span>; })}</p>}
    </div>
  );
}

/** Uma linha de propriedade: nome (abre o menu da propriedade) e o valor, com o editor do tipo. */
function PropLinha({ p, props, c, setVal, setProps, nome, atrasado: atr }: { p: PipeProp; props: PipeProp[]; c: PipeCardData; setVal: (v: unknown) => void; setProps: (ps: PipeProp[]) => void; nome: (id: string) => string; atrasado: boolean }) {
  const [menu, setMenu] = useState(false);
  const tp = TIPOS_PROP.find((t) => t.k === p.tipo)!;
  const v = c.vals?.[p.id];
  const mudaProp = (patch: Partial<PipeProp>) => setProps(props.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
  return (
    <div className="ppm-prop">
      <div className="ppm-prop-nome">
        <button onClick={() => setMenu(true)} title="Configurar propriedade"><Icon name={tp.icone} size={14} />{p.nome}</button>
        {menu && <PropMenu p={p} onClose={() => setMenu(false)} onMuda={mudaProp} onTirar={() => { setProps(props.filter((x) => x.id !== p.id)); setMenu(false); }} props={props} c={c} nome={nome} />}
      </div>
      <div className="ppm-prop-val">
        <Editor p={p} v={v} setVal={setVal} c={c} props={props} nome={nome} atrasado={atr} onProp={mudaProp} />
      </div>
    </div>
  );
}

export function Editor({ p, v, setVal, c, props, nome, atrasado: atr, onProp }: { p: PipeProp; v: unknown; setVal: (v: unknown) => void; c: PipeCardData; props: PipeProp[]; nome: (id: string) => string; atrasado: boolean; onProp: (patch: Partial<PipeProp>) => void }) {
  const [aberto, setAberto] = useState(false);
  switch (p.tipo) {
    case 'texto': return <Campo rotulo={p.nome} valor={typeof v === 'string' ? v : ''} ph="Vazio" onSalvar={(x) => setVal(x || null)} />;
    case 'url': return (
      <span className="ppm-url">
        <Campo rotulo={p.nome} valor={typeof v === 'string' ? v : ''} ph="https://…" onSalvar={(x) => setVal(/^(https?:\/\/|mailto:)/i.test(x.trim()) ? x.trim() : x.trim() ? 'https://' + x.trim() : null)} />
        {typeof v === 'string' && /^(https?:|mailto:)/i.test(v) && <a href={v} target="_blank" rel="noopener noreferrer" aria-label="Abrir link"><Icon name="open" size={13} /></a>}
      </span>
    );
    case 'numero': return <Campo rotulo={p.nome} tipo="number" valor={typeof v === 'number' ? String(v) : ''} ph="Vazio" onSalvar={(x) => setVal(x.trim() === '' ? null : Number(x))} />;
    case 'moeda': return <Campo rotulo={p.nome} valor={typeof v === 'number' ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : ''} ph="R$ 0,00"
      onSalvar={(x) => { const n = Number(x.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); setVal(x.trim() === '' || !Number.isFinite(n) ? null : n); }} />;
    case 'data': return <span className={atr && p.id === 'prazo' ? 'ppm-data ruim' : 'ppm-data'}><CampoData rotulo={p.nome} valor={typeof v === 'string' ? v : ''} ruim={atr && p.id === 'prazo'} onMudar={(x) => setVal(x)} />{atr && p.id === 'prazo' && <em>vencido</em>}</span>;
    case 'caixa': return <label className="ppm-caixa"><input type="checkbox" checked={v === true} onChange={(e) => setVal(e.target.checked)} /><span>{v === true ? 'Sim' : 'Não'}</span></label>;
    case 'formula': { const r = formulaTxt(p, c, props, nome); return <span className={`ppm-formula${r.ok ? '' : ' erro'}`} title={p.formula}>{r.ok ? (r.texto || <em>Vazio</em>) : r.texto}</span>; }
    case 'pessoa': {
      const ids = Array.isArray(v) ? (v as string[]) : [];
      return (
        <div className="ppm-multi">
          {ids.map((pid) => <span key={pid} className="ppm-pessoa"><PessoaAv id={pid} sm />{nome(pid)}<button aria-label={`Tirar ${nome(pid)}`} onClick={() => setVal(ids.filter((x) => x !== pid))}>×</button></span>)}
          <button className="ppm-mais" aria-label={`Adicionar em ${p.nome}`} onClick={() => setAberto(true)}><Icon name="plus" size={13} /></button>
          {aberto && <EscolherPessoa ja={ids} onClose={() => setAberto(false)} onEscolher={(pid) => setVal([...ids, pid])} />}
        </div>
      );
    }
    case 'selecao': case 'tags': {
      const multi = p.tipo === 'tags';
      const ids = multi ? (Array.isArray(v) ? (v as string[]) : []) : typeof v === 'string' && v ? [v] : [];
      const ops = p.opcoes ?? [];
      return (
        <div className="ppm-multi">
          {ids.map((oid) => { const o = ops.find((x) => x.id === oid); return o ? <Opcao key={oid} o={o} onTirar={() => setVal(multi ? ids.filter((x) => x !== oid) : null)} /> : null; })}
          <button className="ppm-mais" aria-label={`Escolher ${p.nome}`} onClick={() => setAberto(true)}><Icon name={ids.length && !multi ? 'chev-d' : 'plus'} size={13} /></button>
          {aberto && <EscolherOpcao p={p} ja={ids} onClose={() => setAberto(false)} onEscolher={(oid) => { setVal(multi ? (ids.includes(oid) ? ids.filter((x) => x !== oid) : [...ids, oid]) : oid); if (!multi) setAberto(false); }} onOpcoes={(o) => onProp({ opcoes: o })} />}
        </div>
      );
    }
  }
}

export function EscolherPessoa({ ja, onClose, onEscolher }: { ja: string[]; onClose: () => void; onEscolher: (id: string) => void }) {
  const people = useTrama((s) => s.people);
  const [q, setQ] = useState('');
  const lista = Object.entries(people).filter(([pid, p]) => !ja.includes(pid) && p.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  return (
    <Pop onClose={onClose} className="ppm-escolha">
      <input autoFocus aria-label="Buscar pessoa" value={q} placeholder="Buscar pessoa da equipe" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && q.trim()) { e.preventDefault(); onEscolher(lista[0]?.[0] ?? q.trim()); setQ(''); } if (e.key === 'Escape') onClose(); }} />
      <ul>
        {lista.map(([pid, p]) => <li key={pid}><button onClick={() => { onEscolher(pid); setQ(''); }}><PessoaAv id={pid} sm />{p.name}{p.cargo && <small>{p.cargo}</small>}</button></li>)}
        {q.trim() && !lista.length && <li><button onClick={() => { onEscolher(q.trim()); setQ(''); }}><Icon name="plus" size={13} /> Usar "{q.trim()}" (sem conta no trama)</button></li>}
        {!q && !lista.length && <li className="ppm-vazio">Todo mundo da equipe já está aqui.</li>}
      </ul>
    </Pop>
  );
}

function EscolherOpcao({ p, ja, onClose, onEscolher, onOpcoes }: { p: PipeProp; ja: string[]; onClose: () => void; onEscolher: (id: string) => void; onOpcoes: (o: PipeOpcao[]) => void }) {
  const [q, setQ] = useState('');
  const [editar, setEditar] = useState<string | null>(null);
  const ops = p.opcoes ?? [];
  const lista = ops.filter((o) => o.t.toLowerCase().includes(q.toLowerCase()));
  const criar = () => { const t = q.trim(); if (!t) return; const ex = ops.find((o) => o.t.toLowerCase() === t.toLowerCase()); if (ex) { onEscolher(ex.id); setQ(''); return; } const o = { id: novoId(), t, cor: CORES_PIPE[(ops.length + 2) % CORES_PIPE.length] }; onOpcoes([...ops, o]); onEscolher(o.id); setQ(''); };
  const ed = ops.find((o) => o.id === editar);
  return (
    <Pop onClose={onClose} className="ppm-escolha">
      {ed ? (
        <div className="ppm-op-ed">
          <button className="ppm-link" onClick={() => setEditar(null)}><Icon name="back" size={13} /> Opções</button>
          <Campo rotulo="Nome da opção" valor={ed.t} onSalvar={(t) => t.trim() && onOpcoes(ops.map((o) => (o.id === ed.id ? { ...o, t: t.trim() } : o)))} />
          <Paleta rotulo="Cor da opção" valor={ed.cor} onEscolher={(cor) => onOpcoes(ops.map((o) => (o.id === ed.id ? { ...o, cor } : o)))} />
          <button className="btn s g perigo" onClick={() => { onOpcoes(ops.filter((o) => o.id !== ed.id)); setEditar(null); }}><Icon name="trash" size={13} /> Excluir opção</button>
        </div>
      ) : (
        <>
          <input autoFocus aria-label={`Buscar ou criar em ${p.nome}`} value={q} placeholder="Buscar ou criar opção" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); criar(); } if (e.key === 'Escape') onClose(); }} />
          <ul>
            {lista.map((o) => (
              <li key={o.id} className="ppm-op-li">
                <button onClick={() => onEscolher(o.id)} aria-pressed={ja.includes(o.id)}><Opcao o={o} />{ja.includes(o.id) && <Icon name="check" size={13} />}</button>
                <button className="ppm-op-mais" aria-label={`Editar ${o.t}`} onClick={() => setEditar(o.id)}><Icon name="more" size={13} /></button>
              </li>
            ))}
            {q.trim() && !ops.some((o) => o.t.toLowerCase() === q.trim().toLowerCase()) && <li><button onClick={criar}><Icon name="plus" size={13} /> Criar <Opcao o={{ id: '', t: q.trim(), cor: CORES_PIPE[(ops.length + 2) % CORES_PIPE.length] }} /></button></li>}
            {!q && !ops.length && <li className="ppm-vazio">Escreva para criar a primeira opção.</li>}
          </ul>
        </>
      )}
    </Pop>
  );
}

function PropMenu({ p, onClose, onMuda, onTirar, props, c, nome }: { p: PipeProp; onClose: () => void; onMuda: (patch: Partial<PipeProp>) => void; onTirar: () => void; props: PipeProp[]; c: PipeCardData; nome: (id: string) => string }) {
  const [rascunho, setRascunho] = useState(p.formula ?? '');
  const teste = formulaTxt({ ...p, formula: rascunho }, c, props, nome);
  return (
    <Pop onClose={onClose} className="ppm-prop-menu">
      <label>Nome<Campo rotulo="Nome da propriedade" valor={p.nome} onSalvar={(v) => v.trim() && onMuda({ nome: v.trim() })} /></label>
      <span className="pp-sec">Tipo</span>
      <div className="ppm-tipos">
        {TIPOS_PROP.map((t) => <button key={t.k} className={t.k === p.tipo ? 'on' : ''} aria-pressed={t.k === p.tipo} onClick={() => onMuda({ tipo: t.k, ...((t.k === 'selecao' || t.k === 'tags') && !p.opcoes ? { opcoes: [] } : {}), ...(t.k === 'formula' && !p.formula ? { formula: '' } : {}) })}><Icon name={t.icone} size={13} />{t.nome}</button>)}
      </div>
      {p.tipo === 'formula' && (
        <div className="ppm-formula-ed">
          <span className="pp-sec">Fórmula</span>
          <textarea aria-label="Fórmula" value={rascunho} rows={3} spellCheck={false} onChange={(e) => setRascunho(e.target.value)} onBlur={() => rascunho !== p.formula && onMuda({ formula: rascunho })} onKeyDown={(e) => e.stopPropagation()} placeholder='prop("Valor") * 0.1' />
          <p className={teste.ok ? 'ok' : 'erro'}>{teste.ok ? <>Neste card: <b>{teste.texto || 'vazio'}</b></> : teste.texto}</p>
          <details><summary>Como escrever</summary>
            <ul>
              <li><code>prop("Valor") * 0.1</code> conta com outra propriedade</li>
              <li><code>if(prop("Valor") &gt; 10000, "Grande", "Normal")</code></li>
              <li><code>dias(prop("Prazo"))</code> dias até o prazo</li>
              <li><code>round(x, 2)</code> · <code>min</code> · <code>max</code> · <code>abs</code> · <code>concat</code> · <code>vazio</code> · <code>hoje()</code></li>
              <li>Propriedades: {props.filter((x) => x.id !== p.id).map((x) => x.nome).join(', ')}</li>
            </ul>
          </details>
        </div>
      )}
      <button className="btn s g perigo" onClick={onTirar}><Icon name="trash" size={13} /> Excluir propriedade do pipe</button>
    </Pop>
  );
}

function NovaProp({ onClose, onCriar }: { onClose: () => void; onCriar: (p: PipeProp) => void }) {
  const [nomeP, setNome] = useState('');
  const [tipo, setTipo] = useState<PropTipo>('texto');
  const criar = () => { const n = nomeP.trim() || TIPOS_PROP.find((t) => t.k === tipo)!.nome; onCriar({ id: novoId(), nome: n, tipo, ...(tipo === 'selecao' || tipo === 'tags' ? { opcoes: [] } : {}), ...(tipo === 'formula' ? { formula: '' } : {}) }); };
  return (
    <Pop onClose={onClose} className="ppm-prop-menu">
      <label>Nome da propriedade<input autoFocus aria-label="Nome da propriedade" value={nomeP} placeholder="Ex.: Valor, Cliente, Prioridade" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') criar(); if (e.key === 'Escape') onClose(); }} /></label>
      <span className="pp-sec">Tipo</span>
      <div className="ppm-tipos">
        {TIPOS_PROP.map((t) => <button key={t.k} className={t.k === tipo ? 'on' : ''} aria-pressed={t.k === tipo} onClick={() => setTipo(t.k)}><Icon name={t.icone} size={13} />{t.nome}</button>)}
      </div>
      <button className="btn s p" onClick={criar}>Criar propriedade</button>
    </Pop>
  );
}

export { fmtNum };
