/**
 * CRM vivo em tela cheia. Quatro vistas:
 *  Hoje    — a lista do que fazer agora, em ordem. É a tela principal.
 *  Funil   — negócios por etapa, arrastando de uma para outra.
 *  Tabela  — todos os negócios, editando direto na célula.
 *  Números — gráficos calculados dos negócios cadastrados (nada inventado).
 * O WhatsApp só abre a conversa com a mensagem escrita; quem envia é a pessoa.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { abrirLink } from '../../components/NavDentro';
import { CampoData } from '../../components/CampoData';
import { COM_EXEMPLOS } from '../../data/store';
import {
  MOTIVOS, VISTAS, abertos, adiar, apagar, brl, criar, curto, diasNaEtapa, editar, etapaDe, exemplo, feito, ganhar, gargalo, hoje, hojeISO, linkWhats,
  maisDias, mensagem, mover, normCrm, numeros, perder, rotuloMotivo, type CrmData, type Negocio, type Vista,
} from '../../data/crm';

const stop = (e: React.KeyboardEvent) => e.stopPropagation();
const dataBR = (iso?: string) => (iso ? iso.split('-').reverse().slice(0, 2).join('/') : '');

export function CrmStudio({ data, onChange, onClose }: { data: Partial<CrmData>; onChange: (d: CrmData) => void; onClose: () => void }) {
  const d = useMemo(() => normCrm(data), [data]);
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 60000); return () => clearInterval(t); }, []);
  const [aberto, setAberto] = useState<string | null>(null);
  const [fazendo, setFazendo] = useState<string | null>(null);
  const [perdendo, setPerdendo] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const [ajustes, setAjustes] = useState(false);
  const vista = d.vista ?? 'hoje';
  const set = (nd: CrmData) => onChange(nd);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); if (aberto || fazendo || perdendo || novo || ajustes) { setAberto(null); setFazendo(null); setPerdendo(null); setNovo(false); setAjustes(false); } else onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [aberto, fazendo, perdendo, novo, ajustes, onClose]);
  const whats = (n: Negocio) => { const l = linkWhats(d, n); if (l) abrirLink(l); };
  const neg = aberto ? d.negocios.find((n) => n.id === aberto) : null;

  return (
    <motion.div className="crm-st" role="dialog" aria-label="CRM" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }}>
      <div className="crm-top">
        <input className="crm-title" value={d.title} aria-label="Nome do CRM" onChange={(e) => set({ ...d, title: e.target.value })} onKeyDown={stop} />
        <div className="crm-tabs" role="tablist">
          {VISTAS.map((v) => <button key={v.v} role="tab" aria-selected={vista === v.v} className={vista === v.v ? 'on' : ''} onClick={() => set({ ...d, vista: v.v as Vista })}>{v.t}</button>)}
        </div>
        <span className="crm-grow" />
        <button className="crm-btn pri" onClick={() => setNovo(true)}><Icon name="plus" size={14} /> Novo negócio</button>
        <button className="crm-btn" onClick={() => setAjustes(true)}><Icon name="cog" size={14} /> Etapas e meta</button>
        <button className="crm-btn" onClick={onClose} aria-label="Fechar o CRM"><Icon name="x" size={14} /> Fechar</button>
      </div>
      <div className="crm-body">
        {d.negocios.length === 0 ? (
          <div className="crm-vazio">
            <Titulo n={2} grande icone="target">Seu CRM começa com o primeiro negócio</Titulo>
            <p>Cada negócio tem sempre um próximo passo com data. A tela Hoje mostra, em ordem, o que fazer para vender.</p>
            <div><button className="crm-btn pri" onClick={() => setNovo(true)}><Icon name="plus" size={14} /> Cadastrar o primeiro</button>
              {COM_EXEMPLOS && <button className="crm-btn" onClick={() => set({ ...exemplo(Date.now()), title: d.title })}>Ver com dados de exemplo</button>}</div>
          </div>
        ) : vista === 'hoje' ? <Hoje d={d} agora={agora} onAbrir={setAberto} onFeito={setFazendo} onWhats={whats} onAdiar={(id, n) => set(adiar(d, id, n, Date.now()))} />
          : vista === 'funil' ? <Funil d={d} agora={agora} onAbrir={setAberto} onMover={(id, e) => set(mover(d, id, e, Date.now()))} onGanhar={(id) => set(ganhar(d, id, Date.now()))} onPerder={setPerdendo} />
          : vista === 'tabela' ? <Tabela d={d} set={set} onAbrir={setAberto} />
          : <Numeros d={d} agora={agora} />}
      </div>

      {fazendo && (() => { const n = d.negocios.find((x) => x.id === fazendo); return n ? <Feito n={n} agora={agora} onClose={() => setFazendo(null)} onOk={(p, q, nota) => { set(feito(d, n.id, p, q, Date.now(), nota)); setFazendo(null); }} /> : null; })()}
      {perdendo && <Caixa titulo="Por que perdeu?" onClose={() => setPerdendo(null)}>
        <p className="crm-dica">Saber o motivo mostra onde melhorar. Aparece nos Números.</p>
        <div className="crm-chips">{MOTIVOS.map((m) => <button key={m} onClick={() => { set(perder(d, perdendo, m, Date.now())); setPerdendo(null); setAberto(null); }}>{m}</button>)}</div>
      </Caixa>}
      {novo && <Novo d={d} onClose={() => setNovo(false)} onOk={(p) => { set(criar(d, p, Date.now())); setNovo(false); }} />}
      {ajustes && <Ajustes d={d} set={set} onClose={() => setAjustes(false)} />}
      {neg && <Ficha d={d} n={neg} agora={agora} set={set} onClose={() => setAberto(null)} onWhats={() => whats(neg)} onFeito={() => setFazendo(neg.id)} onPerder={() => setPerdendo(neg.id)} />}
    </motion.div>
  );
}

function Caixa({ titulo, onClose, children, larga }: { titulo: string; onClose: () => void; children: ReactNode; larga?: boolean }) {
  return (
    <div className="crm-veu" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`crm-caixa${larga ? ' larga' : ''}`} role="dialog" aria-label={titulo}>
        <div className="crm-caixa-top"><b>{titulo}</b><button onClick={onClose} aria-label="Fechar"><Icon name="x" size={14} /></button></div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Hoje ---------------- */
function Hoje({ d, agora, onAbrir, onFeito, onWhats, onAdiar }: { d: CrmData; agora: number; onAbrir: (id: string) => void; onFeito: (id: string) => void; onWhats: (n: Negocio) => void; onAdiar: (id: string, dias: number) => void }) {
  const lista = hoje(d, agora);
  const agir = lista.filter((t) => t.motivo !== 'amanha'), depois = lista.filter((t) => t.motivo === 'amanha');
  const emJogo = agir.reduce((s, t) => s + t.n.valor, 0);
  const linha = (t: (typeof lista)[number]) => (
    <li key={t.n.id} className={`crm-tarefa ${t.motivo}`}>
      <em className={`crm-tag ${t.motivo}`}>{rotuloMotivo(t.motivo)}</em>
      <button className="crm-quem" onClick={() => onAbrir(t.n.id)}>
        <b>{t.n.nome}</b>
        <span>{t.n.contato ? `${t.n.contato} · ` : ''}{etapaDe(d, t.n).nome}</span>
      </button>
      <div className="crm-oque">{t.texto}</div>
      <div className="crm-valor">{brl(t.n.valor)}</div>
      <div className="crm-acoes">
        {linkWhats(d, t.n) ? <button className="crm-btn zap" title={mensagem(d, t.n)} onClick={() => onWhats(t.n)}><Icon name="chat" size={14} /> WhatsApp</button>
          : <button className="crm-btn fraco" onClick={() => onAbrir(t.n.id)} title="Cadastre o telefone para abrir a conversa">Sem telefone</button>}
        <button className="crm-btn pri" onClick={() => onFeito(t.n.id)}><Icon name="check" size={14} /> Feito</button>
        <button className="crm-btn" onClick={() => onAdiar(t.n.id, 1)} title="Deixar para amanhã">Amanhã</button>
      </div>
    </li>
  );
  return (
    <div className="crm-hoje">
      <div className="crm-hoje-top">
        <Titulo n={2} grande tom={agir.length ? 'atencao' : 'ok'} icone={agir.length ? 'clock' : 'check'}>{agir.length === 0 ? 'Tudo em dia por hoje' : `${agir.length} ${agir.length === 1 ? 'coisa' : 'coisas'} para fazer hoje`}</Titulo>
        {agir.length > 0 && <p>{brl(emJogo)} dependem disso. Comece de cima: a ordem já considera atraso, valor e chance de fechar.</p>}
        {agir.length === 0 && <p>Nenhum negócio atrasado, parado ou sem próximo passo.</p>}
      </div>
      <ul className="crm-lista">{agir.map(linha)}</ul>
      {depois.length > 0 && <><Titulo icone="cal">Amanhã</Titulo><ul className="crm-lista leve">{depois.map(linha)}</ul></>}
    </div>
  );
}

function Feito({ n, agora, onClose, onOk }: { n: Negocio; agora: number; onClose: () => void; onOk: (prox: string, quando: string, nota: string) => void }) {
  const [nota, setNota] = useState('');
  const [prox, setProx] = useState('');
  const [quando, setQuando] = useState(maisDias(agora, 2));
  const ok = prox.trim().length > 1 && !!quando;
  return (
    <Caixa titulo={`Feito: ${n.nome}`} onClose={onClose}>
      <label className="crm-campo"><span>O que aconteceu? (opcional)</span><input value={nota} placeholder={n.prox ? `Feito: ${n.prox}` : 'Ex.: liguei, pediu desconto'} onChange={(e) => setNota(e.target.value)} onKeyDown={stop} autoFocus /></label>
      <label className="crm-campo"><span>Qual é o próximo passo?</span><input value={prox} placeholder="Ex.: enviar proposta revisada" aria-label="Próximo passo" onChange={(e) => setProx(e.target.value)} onKeyDown={(e) => { stop(e); if (e.key === 'Enter' && ok) onOk(prox, quando, nota); }} /></label>
      <div className="crm-campo"><span>Quando?</span>
        <div className="crm-chips">
          {[[1, 'Amanhã'], [2, 'Em 2 dias'], [7, 'Em 1 semana'], [15, 'Em 15 dias']].map(([k, t]) => <button key={k} className={quando === maisDias(agora, k as number) ? 'on' : ''} onClick={() => setQuando(maisDias(agora, k as number))}>{t}</button>)}
          <CampoData className="borda" rotulo="Data do próximo passo" valor={quando} min={hojeISO(agora)} sem="limpar" vazio="Outra data" onMudar={(v) => v && setQuando(v)} />
        </div>
      </div>
      <p className="crm-dica">Negócio sem próximo passo esfria. Por isso ele é obrigatório.</p>
      <div className="crm-rodape"><button className="crm-btn" onClick={onClose}>Cancelar</button><button className="crm-btn pri" disabled={!ok} onClick={() => onOk(prox, quando, nota)}>Salvar próximo passo</button></div>
    </Caixa>
  );
}

function Novo({ d, onClose, onOk }: { d: CrmData; onClose: () => void; onOk: (p: Partial<Negocio> & { nome: string }) => void }) {
  const [f, setF] = useState({ nome: '', contato: '', fone: '', valor: '', origem: '', prox: '', quando: maisDias(Date.now(), 1) });
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const ok = f.nome.trim().length > 1;
  const salvar = () => ok && onOk({ nome: f.nome, contato: f.contato || undefined, fone: f.fone || undefined, valor: Number(f.valor.replace(/\./g, '').replace(',', '.')) || 0, origem: f.origem || undefined, etapa: d.etapas[0].id, ...(f.prox.trim() ? { prox: f.prox.trim(), quando: f.quando } : {}) });
  return (
    <Caixa titulo="Novo negócio" onClose={onClose}>
      <label className="crm-campo"><span>Empresa ou cliente</span><input value={f.nome} aria-label="Empresa ou cliente" onChange={up('nome')} onKeyDown={stop} autoFocus /></label>
      <div className="crm-duas">
        <label className="crm-campo"><span>Pessoa de contato</span><input value={f.contato} aria-label="Pessoa de contato" onChange={up('contato')} onKeyDown={stop} /></label>
        <label className="crm-campo"><span>WhatsApp (com DDD)</span><input value={f.fone} aria-label="WhatsApp" placeholder="11 98765-4321" onChange={up('fone')} onKeyDown={stop} /></label>
      </div>
      <div className="crm-duas">
        <label className="crm-campo"><span>Valor (R$)</span><input value={f.valor} aria-label="Valor" inputMode="decimal" onChange={up('valor')} onKeyDown={stop} /></label>
        <label className="crm-campo"><span>De onde veio</span><input value={f.origem} aria-label="Origem" placeholder="Indicação, Instagram, site…" list="crm-origens" onChange={up('origem')} onKeyDown={stop} /></label>
      </div>
      <datalist id="crm-origens">{[...new Set(d.negocios.map((n) => n.origem).filter(Boolean))].map((o) => <option key={o} value={o} />)}</datalist>
      <div className="crm-duas">
        <label className="crm-campo"><span>Próximo passo</span><input value={f.prox} aria-label="Primeiro passo" placeholder="Ex.: primeira ligação" onChange={up('prox')} onKeyDown={stop} /></label>
        <div className="crm-campo"><span>Quando</span><CampoData className="borda" rotulo="Data" valor={f.quando} onMudar={(v) => setF({ ...f, quando: v ?? '' })} /></div>
      </div>
      <div className="crm-rodape"><button className="crm-btn" onClick={onClose}>Cancelar</button><button className="crm-btn pri" disabled={!ok} onClick={salvar}>Cadastrar</button></div>
    </Caixa>
  );
}

/* ---------------- Funil ---------------- */
function Funil({ d, agora, onAbrir, onMover, onGanhar, onPerder }: { d: CrmData; agora: number; onAbrir: (id: string) => void; onMover: (id: string, etapa: string) => void; onGanhar: (id: string) => void; onPerder: (id: string) => void }) {
  const [sobre, setSobre] = useState<string | null>(null);
  const [arr, setArr] = useState<string | null>(null);
  const lim = d.diasParado ?? 5;
  const solta = (alvo: string) => (e: React.DragEvent) => {
    e.preventDefault(); const id = e.dataTransfer.getData('text/plain') || arr; setSobre(null); setArr(null);
    if (!id) return;
    if (alvo === '__ganho') onGanhar(id); else if (alvo === '__perdido') onPerder(id); else onMover(id, alvo);
  };
  const zona = (alvo: string) => ({ onDragOver: (e: React.DragEvent) => { e.preventDefault(); setSobre(alvo); }, onDragLeave: () => setSobre((s) => (s === alvo ? null : s)), onDrop: solta(alvo) });
  return (
    <div className="crm-funil">
      <div className="crm-cols">
        {d.etapas.map((e) => {
          const l = abertos(d).filter((n) => n.etapa === e.id).sort((a, b) => b.valor - a.valor);
          return (
            <div key={e.id} className={`crm-col${sobre === e.id ? ' sobre' : ''}`} data-etapa={e.id} {...zona(e.id)}>
              <div className="crm-col-top"><b>{e.nome}</b><span>{l.length} · {brl(l.reduce((s, n) => s + n.valor, 0))}</span><i title="Chance de fechar nesta etapa">{e.prob}%</i></div>
              <div className="crm-col-lista">
                {l.map((n) => { const dias = diasNaEtapa(n, agora); return (
                  <div key={n.id} className={`crm-card${arr === n.id ? ' indo' : ''}`} draggable onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', n.id); ev.dataTransfer.effectAllowed = 'move'; setArr(n.id); }} onDragEnd={() => { setArr(null); setSobre(null); }} onClick={() => onAbrir(n.id)}>
                    <b>{n.nome}</b>
                    <div className="crm-card-v"><strong>{brl(n.valor)}</strong><span className={dias >= lim * 2 ? 'crit' : dias >= lim ? 'warn' : ''}>{dias === 0 ? 'hoje' : `${dias} ${dias === 1 ? 'dia' : 'dias'} aqui`}</span></div>
                    <div className={`crm-card-p${n.prox ? '' : ' falta'}`}>{n.prox ? <>{n.prox}{n.quando ? <u>{dataBR(n.quando)}</u> : null}</> : 'Sem próximo passo'}</div>
                  </div>
                ); })}
                {l.length === 0 && <div className="crm-col-vazio">Arraste um negócio para cá</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="crm-fim">
        <div className={`crm-solta ganho${sobre === '__ganho' ? ' sobre' : ''}`} {...zona('__ganho')}><Icon name="check" size={16} /> Solte aqui: <b>ganhou</b></div>
        <div className={`crm-solta perdido${sobre === '__perdido' ? ' sobre' : ''}`} {...zona('__perdido')}><Icon name="x" size={16} /> Solte aqui: <b>perdeu</b></div>
      </div>
    </div>
  );
}

/* ---------------- Tabela ---------------- */
type Col = 'nome' | 'contato' | 'fone' | 'valor' | 'etapa' | 'prox' | 'quando' | 'origem' | 'st';
const COLS: { k: Col; t: string; w: number }[] = [{ k: 'nome', t: 'Negócio', w: 200 }, { k: 'contato', t: 'Contato', w: 140 }, { k: 'fone', t: 'WhatsApp', w: 140 }, { k: 'valor', t: 'Valor', w: 110 }, { k: 'etapa', t: 'Etapa', w: 160 }, { k: 'prox', t: 'Próximo passo', w: 230 }, { k: 'quando', t: 'Quando', w: 140 }, { k: 'origem', t: 'Origem', w: 120 }, { k: 'st', t: 'Situação', w: 120 }];
function Tabela({ d, set, onAbrir }: { d: CrmData; set: (d: CrmData) => void; onAbrir: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [sit, setSit] = useState<'abertos' | 'ganho' | 'perdido' | 'todos'>('abertos');
  const [ord, setOrd] = useState<{ k: Col; desc: boolean }>({ k: 'valor', desc: true });
  const ordemEt = new Map(d.etapas.map((e, i) => [e.id, i]));
  const linhas = useMemo(() => {
    const t = q.trim().toLowerCase();
    const l = d.negocios.filter((n) => (sit === 'todos' ? true : sit === 'abertos' ? !n.st : n.st === sit) && (!t || [n.nome, n.contato, n.origem, n.prox, n.fone].some((v) => v?.toLowerCase().includes(t))));
    const val = (n: Negocio): string | number => (ord.k === 'valor' ? n.valor : ord.k === 'etapa' ? ordemEt.get(n.etapa) ?? 0 : ord.k === 'st' ? n.st ?? '' : (n[ord.k] ?? '') as string);
    return l.sort((a, b) => { const x = val(a), y = val(b); const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR'); return ord.desc ? -c : c; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, q, sit, ord]);
  const ed = (id: string, p: Partial<Negocio>) => set(editar(d, id, p));
  const total = linhas.reduce((s, n) => s + n.valor, 0);
  return (
    <div className="crm-tab">
      <div className="crm-tab-top">
        <label className="crm-busca"><Icon name="search" size={14} /><input value={q} placeholder="Buscar" aria-label="Buscar negócio" onChange={(e) => setQ(e.target.value)} onKeyDown={stop} /></label>
        <div className="crm-seg" role="radiogroup" aria-label="Situação">
          {([['abertos', 'Em aberto'], ['ganho', 'Ganhos'], ['perdido', 'Perdidos'], ['todos', 'Todos']] as const).map(([k, t]) => <button key={k} role="radio" aria-checked={sit === k} className={sit === k ? 'on' : ''} onClick={() => setSit(k)}>{t}</button>)}
        </div>
        <span className="crm-grow" />
        <span className="crm-total">{linhas.length} {linhas.length === 1 ? 'negócio' : 'negócios'} · {brl(total)}</span>
      </div>
      <div className="crm-tab-rol">
        <table>
          <thead><tr>{COLS.map((c) => <th key={c.k} style={{ width: c.w }}><button onClick={() => setOrd({ k: c.k, desc: ord.k === c.k ? !ord.desc : c.k === 'valor' })}>{c.t}{ord.k === c.k ? <i>{ord.desc ? '↓' : '↑'}</i> : null}</button></th>)}<th style={{ width: 44 }} /></tr></thead>
          <tbody>
            {linhas.map((n) => (
              <tr key={n.id} className={n.st ?? ''}>
                <td><input value={n.nome} aria-label="Negócio" onChange={(e) => ed(n.id, { nome: e.target.value })} onKeyDown={stop} /></td>
                <td><input value={n.contato ?? ''} aria-label="Contato" onChange={(e) => ed(n.id, { contato: e.target.value || undefined })} onKeyDown={stop} /></td>
                <td><input value={n.fone ?? ''} aria-label="WhatsApp" onChange={(e) => ed(n.id, { fone: e.target.value || undefined })} onKeyDown={stop} /></td>
                <td><input className="num" value={n.valor || ''} aria-label="Valor" inputMode="decimal" onChange={(e) => ed(n.id, { valor: Math.max(0, Number(e.target.value.replace(/[^\d,.]/g, '').replace(',', '.')) || 0) })} onKeyDown={stop} /></td>
                <td><select value={n.etapa} aria-label="Etapa" onChange={(e) => set(mover(d, n.id, e.target.value, Date.now()))}>{d.etapas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></td>
                <td><input value={n.prox ?? ''} aria-label="Próximo passo" placeholder={n.st ? '' : 'Defina o próximo passo'} onChange={(e) => ed(n.id, { prox: e.target.value || undefined })} onKeyDown={stop} /></td>
                <td><CampoData rotulo="Quando" valor={n.quando ?? ''} vazio="—" onMudar={(v) => ed(n.id, { quando: v || undefined })} /></td>
                <td><input value={n.origem ?? ''} aria-label="Origem" onChange={(e) => ed(n.id, { origem: e.target.value || undefined })} onKeyDown={stop} /></td>
                <td><span className={`crm-sit ${n.st ?? 'aberto'}`}>{n.st === 'ganho' ? 'Ganho' : n.st === 'perdido' ? `Perdido${n.motivo ? ` · ${n.motivo}` : ''}` : 'Em aberto'}</span></td>
                <td><button className="crm-ic" title="Abrir a ficha" aria-label={`Abrir ${n.nome}`} onClick={() => onAbrir(n.id)}><Icon name="open" size={14} /></button></td>
              </tr>
            ))}
            {linhas.length === 0 && <tr><td colSpan={COLS.length + 1} className="crm-nada">Nenhum negócio com esse filtro.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Ficha ---------------- */
function Ficha({ d, n, agora, set, onClose, onWhats, onFeito, onPerder }: { d: CrmData; n: Negocio; agora: number; set: (d: CrmData) => void; onClose: () => void; onWhats: () => void; onFeito: () => void; onPerder: () => void }) {
  const ed = (p: Partial<Negocio>) => set(editar(d, n.id, p));
  const [conf, setConf] = useState(false);
  return (
    <div className="crm-veu lado" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="crm-ficha" role="dialog" aria-label={`Ficha de ${n.nome}`}>
        <div className="crm-caixa-top"><input className="crm-ficha-nome" value={n.nome} aria-label="Nome do negócio" onChange={(e) => ed({ nome: e.target.value })} onKeyDown={stop} /><button onClick={onClose} aria-label="Fechar a ficha"><Icon name="x" size={14} /></button></div>
        <div className="crm-ficha-st">
          <strong>{brl(n.valor)}</strong>
          <span className={`crm-sit ${n.st ?? 'aberto'}`}>{n.st === 'ganho' ? 'Ganho' : n.st === 'perdido' ? `Perdido · ${n.motivo ?? ''}` : `${etapaDe(d, n).nome} · ${diasNaEtapa(n, agora)} dias`}</span>
        </div>
        {!n.st && <div className="crm-ficha-prox">
          <span>Próximo passo</span>
          <b className={n.prox ? '' : 'falta'}>{n.prox ? `${n.prox}${n.quando ? ` · ${dataBR(n.quando)}` : ' · sem data'}` : 'Nenhum combinado'}</b>
          <div className="crm-acoes">
            {linkWhats(d, n) && <button className="crm-btn zap" onClick={onWhats}><Icon name="chat" size={14} /> WhatsApp</button>}
            <button className="crm-btn pri" onClick={onFeito}><Icon name="check" size={14} /> {n.prox ? 'Feito' : 'Definir'}</button>
          </div>
          {linkWhats(d, n) && <p className="crm-msg" title="Mensagem que já vai escrita. Você revisa e envia.">“{mensagem(d, n)}”</p>}
        </div>}
        <div className="crm-duas">
          <label className="crm-campo"><span>Contato</span><input value={n.contato ?? ''} onChange={(e) => ed({ contato: e.target.value || undefined })} onKeyDown={stop} /></label>
          <label className="crm-campo"><span>WhatsApp</span><input value={n.fone ?? ''} onChange={(e) => ed({ fone: e.target.value || undefined })} onKeyDown={stop} /></label>
        </div>
        <div className="crm-duas">
          <label className="crm-campo"><span>Valor (R$)</span><input value={n.valor || ''} inputMode="decimal" onChange={(e) => ed({ valor: Math.max(0, Number(e.target.value.replace(/[^\d,.]/g, '').replace(',', '.')) || 0) })} onKeyDown={stop} /></label>
          <label className="crm-campo"><span>Origem</span><input value={n.origem ?? ''} onChange={(e) => ed({ origem: e.target.value || undefined })} onKeyDown={stop} /></label>
        </div>
        <label className="crm-campo"><span>Etapa</span><select value={n.etapa} onChange={(e) => set(mover(d, n.id, e.target.value, Date.now()))}>{d.etapas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>
        <div className="crm-hist"><span>Histórico</span>
          {(n.notas ?? []).slice().reverse().map((x, i) => <div key={i}><u>{new Date(x.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</u>{x.t}</div>)}
          {!(n.notas ?? []).length && <div className="vazio">Ainda sem registros. Eles aparecem quando você marca “Feito”.</div>}
        </div>
        <div className="crm-rodape">
          {conf ? <><span className="crm-dica">Apagar de vez?</span><button className="crm-btn" onClick={() => setConf(false)}>Não</button><button className="crm-btn perigo" onClick={() => { set(apagar(d, n.id)); onClose(); }}>Apagar</button></>
            : <><button className="crm-btn fraco" onClick={() => setConf(true)}><Icon name="trash" size={14} /> Apagar</button><span className="crm-grow" />
              {n.st ? <button className="crm-btn" onClick={() => set(mover(d, n.id, n.etapa, Date.now()))}>Reabrir</button>
                : <><button className="crm-btn" onClick={onPerder}>Perdeu</button><button className="crm-btn ok" onClick={() => { set(ganhar(d, n.id, Date.now())); onClose(); }}><Icon name="check" size={14} /> Ganhou</button></>}</>}
        </div>
      </aside>
    </div>
  );
}

/* ---------------- Etapas, mensagens e meta ---------------- */
function Ajustes({ d, set, onClose }: { d: CrmData; set: (d: CrmData) => void; onClose: () => void }) {
  const et = (i: number, p: Partial<CrmData['etapas'][number]>) => set({ ...d, etapas: d.etapas.map((e, k) => (k === i ? { ...e, ...p } : e)) });
  const usada = (id: string) => d.negocios.some((n) => n.etapa === id);
  return (
    <Caixa titulo="Etapas, mensagens e meta" onClose={onClose} larga>
      <div className="crm-duas">
        <label className="crm-campo"><span>Meta de vendas do mês (R$)</span><input value={d.meta ?? ''} inputMode="decimal" aria-label="Meta do mês" onChange={(e) => set({ ...d, meta: Number(e.target.value.replace(/\D/g, '')) || undefined })} onKeyDown={stop} /></label>
        <label className="crm-campo"><span>Avisar negócio parado depois de (dias)</span><input type="number" min={1} max={60} value={d.diasParado ?? 5} aria-label="Dias parado" onChange={(e) => set({ ...d, diasParado: Math.max(1, Math.min(60, Number(e.target.value) || 5)) })} onKeyDown={stop} /></label>
      </div>
      <p className="crm-dica">Em cada etapa: a chance de fechar (usada na previsão) e a mensagem que já vai escrita no WhatsApp. Use {'{nome}'} para o primeiro nome do contato.</p>
      <div className="crm-etapas">
        {d.etapas.map((e, i) => (
          <div key={e.id} className="crm-etapa">
            <input value={e.nome} aria-label={`Nome da etapa ${i + 1}`} onChange={(ev) => et(i, { nome: ev.target.value })} onKeyDown={stop} />
            <label><input type="number" min={0} max={100} value={e.prob} aria-label={`Chance da etapa ${i + 1}`} onChange={(ev) => et(i, { prob: Math.max(0, Math.min(100, Number(ev.target.value) || 0)) })} onKeyDown={stop} />%</label>
            <button className="crm-ic" disabled={usada(e.id) || d.etapas.length <= 2} title={usada(e.id) ? 'Há negócios nesta etapa' : 'Remover etapa'} aria-label="Remover etapa" onClick={() => set({ ...d, etapas: d.etapas.filter((_, k) => k !== i) })}><Icon name="trash" size={14} /></button>
            <textarea value={e.msg ?? ''} rows={2} aria-label={`Mensagem da etapa ${i + 1}`} placeholder="Mensagem do WhatsApp nesta etapa" onChange={(ev) => et(i, { msg: ev.target.value })} onKeyDown={stop} />
          </div>
        ))}
      </div>
      <div className="crm-rodape">{d.etapas.length < 8 && <button className="crm-btn" onClick={() => set({ ...d, etapas: [...d.etapas, { id: `e-${Date.now().toString(36)}`, nome: 'Nova etapa', prob: 50 }] })}><Icon name="plus" size={14} /> Etapa</button>}<span className="crm-grow" /><button className="crm-btn pri" onClick={onClose}>Pronto</button></div>
    </Caixa>
  );
}

/* ---------------- Números ---------------- */
function Dica({ t, children }: { t: string; children: ReactNode }) { return <div className="crm-hv" data-dica={t}>{children}</div>; }
function Numeros({ d, agora }: { d: CrmData; agora: number }) {
  const nm = numeros(d, agora);
  const g = gargalo(nm);
  const maxF = Math.max(1, ...nm.funil.map((f) => f.passou));
  const maxS = Math.max(1, ...nm.semanas.map((s) => s.ganho));
  const maxM = Math.max(1, ...nm.motivos.map((m) => m.qtd));
  const maxO = Math.max(1, ...nm.origens.map((o) => o.ganho + o.aberto));
  const pct = nm.meta ? Math.min(100, Math.round((nm.ganhoMes / nm.meta) * 100)) : 0;
  const hj = new Date(agora), diaPct = Math.round((hj.getDate() / new Date(hj.getFullYear(), hj.getMonth() + 1, 0).getDate()) * 100);
  const fechados = d.negocios.filter((n) => n.st).length;
  return (
    <div className="crm-num">
      <div className="crm-kpis">
        <div className="crm-kpi"><span>Em aberto</span><strong>{brl(nm.aberto)}</strong><em>{nm.qtdAberto} {nm.qtdAberto === 1 ? 'negócio' : 'negócios'}</em></div>
        <div className="crm-kpi"><span>Previsão</span><strong>{brl(nm.previsao)}</strong><em>valor × chance de cada etapa</em></div>
        <div className="crm-kpi"><span>Ganho no mês</span><strong>{brl(nm.ganhoMes)}</strong><em>{nm.qtdGanhoMes} {nm.qtdGanhoMes === 1 ? 'venda' : 'vendas'}</em></div>
        <div className="crm-kpi"><span>Fecha quantos</span><strong>{nm.taxa == null ? '—' : `${nm.taxa}%`}</strong><em>{nm.taxa == null ? 'sem negócios fechados ainda' : `de ${fechados} fechados`}</em></div>
        <div className="crm-kpi"><span>Venda média</span><strong>{nm.ticket ? brl(nm.ticket) : '—'}</strong><em>{nm.ciclo == null ? 'sem vendas ainda' : `fecha em ${nm.ciclo} dias, em média`}</em></div>
      </div>

      <section className="crm-graf larga">
        <Titulo tom={nm.meta && !nm.faltaMeta ? 'ok' : 'neutro'} icone="target">Meta do mês</Titulo>
        {nm.meta ? <>
          <div className="crm-metao"><i style={{ width: `${pct}%` }} /><u style={{ left: `${diaPct}%` }} title="Onde o mês está hoje" /></div>
          <div className="crm-metao-l"><b>{brl(nm.ganhoMes)}</b> de {brl(nm.meta)} ({pct}%)<span>{nm.faltaMeta ? `Faltam ${brl(nm.faltaMeta)}. ${nm.previsao >= nm.faltaMeta ? 'A previsão do funil cobre o que falta.' : `A previsão do funil cobre ${brl(nm.previsao)}: precisa de mais negócios.`}` : 'Meta batida.'} {nm.ritmo >= 0 ? 'No ritmo do mês.' : `${-nm.ritmo} pontos atrás do ritmo do mês (risco na barra = hoje).`}</span></div>
        </> : <p className="crm-semdado">Defina a meta em “Etapas e meta” para acompanhar aqui.</p>}
      </section>

      <section className="crm-graf">
        <Titulo icone="align-ch" dica="quantos chegaram em cada etapa e quantos seguiram">Funil</Titulo>
        <div className="crm-funilg">
          {nm.funil.map((f, i) => (
            <div key={f.id} className="crm-fl">
              <span className="crm-fl-n">{f.nome}</span>
              <Dica t={`${f.passou} chegaram aqui · ${f.qtd} estão agora (${brl(f.valor)})${f.dias != null ? ` · ${f.dias} dias em média` : ''}`}>
                <div className="crm-fl-b"><i style={{ width: `${Math.max(2, (f.passou / maxF) * 100)}%`, opacity: 1 - i * 0.14 }} /><b>{f.passou}</b></div>
              </Dica>
              <span className="crm-fl-c">{f.conv == null ? '' : `${f.conv}% seguem`}</span>
            </div>
          ))}
        </div>
        {g && <p className="crm-alerta"><Icon name="alert" size={14} /> {g}</p>}
      </section>

      <section className="crm-graf">
        <Titulo icone="chart" dica="últimas 8 semanas">Vendas por semana</Titulo>
        {nm.semanas.some((s) => s.ganho > 0) ? (
          <div className="crm-barras">
            <div className="crm-eixo"><span>{curto(maxS)}</span><span>{curto(maxS / 2)}</span><span>0</span></div>
            {nm.semanas.map((s, i) => (
              <Dica key={i} t={`Semana de ${s.rotulo}: ${brl(s.ganho)} vendidos · ${s.criado} ${s.criado === 1 ? 'negócio novo' : 'negócios novos'}`}>
                <div className="crm-barra"><i style={{ height: `${(s.ganho / maxS) * 100}%` }} />{s.ganho === maxS && <b>{curto(s.ganho)}</b>}</div><span>{s.rotulo}</span>
              </Dica>
            ))}
          </div>
        ) : <p className="crm-semdado">Ainda não há vendas ganhas para mostrar.</p>}
      </section>

      <section className="crm-graf">
        <Titulo icone="alert">Por que se perde</Titulo>
        {nm.motivos.length ? <div className="crm-hbars">{nm.motivos.map((m) => (
          <Dica key={m.nome} t={`${m.qtd} ${m.qtd === 1 ? 'negócio' : 'negócios'} · ${brl(m.valor)} perdidos`}><div className="crm-hb"><span>{m.nome}</span><div><i className="neutro" style={{ width: `${(m.qtd / maxM) * 100}%` }} /></div><b>{m.qtd}</b></div></Dica>
        ))}</div> : <p className="crm-semdado">Nenhum negócio perdido registrado.</p>}
      </section>

      <section className="crm-graf">
        <Titulo icone="route" lado={<span className="crm-leg"><i /> vendido <i className="b" /> em aberto</span>}>De onde vêm os negócios</Titulo>
        {nm.origens.length ? <div className="crm-hbars">{nm.origens.map((o) => (
          <Dica key={o.nome} t={`${o.qtd} ${o.qtd === 1 ? 'negócio' : 'negócios'} · ${brl(o.ganho)} vendidos · ${brl(o.aberto)} em aberto`}><div className="crm-hb"><span>{o.nome}</span><div className="pilha">{o.ganho > 0 && <i style={{ width: `${(o.ganho / maxO) * 100}%` }} />}{o.aberto > 0 && <i className="b" style={{ width: `${(o.aberto / maxO) * 100}%` }} />}</div><b>{curto(o.ganho + o.aberto)}</b></div></Dica>
        ))}</div> : <p className="crm-semdado">Sem negócios.</p>}
      </section>
    </div>
  );
}
