/**
 * Montador de processos (0.37): nada nasce desenhado. A pessoa descreve o processo da empresa (a IA ou o
 * próprio trama monta), ou junta padrões (comercial, implantação, CS, diretoria, dev…) e ajusta tudo:
 * nome, fases, ordem, conclusão, fim alternativo, prazo, cor e quais processos passam card para quais.
 * O mesmo cartão de processo serve para editar um processo que já está no quadro.
 */
import { useEffect, useMemo, useState } from 'react';
import { Icon } from './ui';
import { Paleta } from '../screens/canvas/PipeUI';
import { LIMITES, PADROES, faseDeEntrega, ligarSugeridas, normRascunho, procDoPadrao, rascunhoDoTexto, type FaseRasc, type ProcRasc, type Rascunho } from '../data/processos';
import { iaDoMontador, montarComIA, pararMontagem } from '../ai/processos';

type Lig = { fase: number; para: string };
const padraoPeloNome = (nome: string) => PADROES.find((p) => p.nome.toLowerCase() === nome.trim().toLowerCase() || p.palavras.test(nome))?.id ?? null;

/** Um processo: nome, cor, fases (com ordem, conclusão, fim alternativo e prazo) e para onde passa card. */
export function CartaoProcesso({ proc, onChange, onRemover, destinos, ligs, onLigs, cards, aberto = true }: {
  proc: ProcRasc; onChange: (p: ProcRasc) => void; onRemover?: () => void;
  destinos: { id: string; nome: string }[]; ligs: Lig[]; onLigs: (l: Lig[]) => void;
  /** Cards por fase (editar no quadro): fase com card não sai. */
  cards?: Record<string, number>; aberto?: boolean;
}) {
  const [cores, setCores] = useState(false);
  const fases = proc.fases;
  const set = (i: number, f: Partial<FaseRasc>) => onChange({ ...proc, fases: fases.map((x, j) => {
    if (j !== i) return x;
    const n = { ...x, ...f };
    if (f.saida) n.final = true;
    if (f.final === false) delete n.saida;
    if (!n.final) delete n.final;
    if (!n.saida) delete n.saida;
    if (!n.limite) delete n.limite;
    return n;
  }) });
  // mover ou tirar fase muda o índice das ligações: elas acompanham a fase
  const mexer = (nova: FaseRasc[], mapa: (i: number) => number) => {
    onChange({ ...proc, fases: nova });
    onLigs(ligs.map((l) => ({ ...l, fase: mapa(l.fase) })).filter((l) => l.fase >= 0 && l.fase < nova.length));
  };
  const subir = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= fases.length) return;
    const nova = [...fases]; [nova[i], nova[j]] = [nova[j], nova[i]];
    mexer(nova, (k) => (k === i ? j : k === j ? i : k));
  };
  const tirar = (i: number) => mexer(fases.filter((_, j) => j !== i), (k) => (k === i ? -1 : k > i ? k - 1 : k));
  const porFase = () => {
    // fase nova entra antes da conclusão (Ganho, Concluído), não depois dela
    const fim = fases.findIndex((f) => f.final);
    const at = fim < 0 ? fases.length : fim;
    const nova = [...fases.slice(0, at), { nome: 'Nova fase' }, ...fases.slice(at)];
    mexer(nova, (k) => (k >= at ? k + 1 : k));
  };
  const principais = fases.filter((f) => !f.saida).length;
  return (
    <section className={`pm-proc pc-${proc.cor}`} aria-label={`Processo ${proc.nome}`}>
      <header className="pm-proc-hd">
        <button type="button" className="pm-cor" aria-label="Cor do processo" aria-expanded={cores} onClick={() => setCores((v) => !v)}><i /></button>
        <input className="pm-nome" aria-label="Nome do processo" value={proc.nome} maxLength={LIMITES.nome} onChange={(e) => onChange({ ...proc, nome: e.target.value })} />
        <span className="pm-conta">{principais} {principais === 1 ? 'fase' : 'fases'}</span>
        {onRemover && <button type="button" className="btn g i s" aria-label={`Tirar o processo ${proc.nome}`} title="Tirar este processo" onClick={onRemover}><Icon name="trash" size={14} /></button>}
      </header>
      {cores && <Paleta rotulo="Cor do processo" valor={proc.cor} onEscolher={(c) => { onChange({ ...proc, cor: c }); setCores(false); }} />}
      {aberto && <ol className="pm-fases">
        {fases.map((f, i) => {
          const n = f.id ? cards?.[f.id] ?? 0 : 0;
          return (
            <li key={(f.id ?? '') + i} className={`pm-fase${f.saida ? ' saida' : f.final ? ' final' : ''}`}>
              <span className="pm-num" aria-hidden>{f.saida ? '↳' : fases.slice(0, i + 1).filter((x) => !x.saida).length}</span>
              <input aria-label={`Nome da fase ${i + 1}`} value={f.nome} maxLength={LIMITES.nome} onChange={(e) => set(i, { nome: e.target.value })} />
              <select aria-label={`Tipo da fase ${f.nome}`} value={f.saida ? 'saida' : f.final ? 'final' : 'meio'} onChange={(e) => set(i, e.target.value === 'saida' ? { saida: true } : e.target.value === 'final' ? { final: true, saida: false } : { final: false })}>
                <option value="meio">etapa</option>
                <option value="final">conclusão</option>
                <option value="saida">fim alternativo</option>
              </select>
              <label className="pm-lim" title="Card parado depois de quantos dias (vazio: sem limite)">
                <input aria-label={`Limite de dias da fase ${f.nome}`} type="number" min={0} max={365} value={f.limite ?? ''} placeholder="—" onChange={(e) => set(i, { limite: Math.max(0, Math.min(365, Math.round(Number(e.target.value)))) || undefined })} />
                <em>dias</em>
              </label>
              {n > 0 && <span className="pm-cards" title="Cards nesta fase">{n}</span>}
              <span className="pm-acoes">
                <button type="button" className="btn g i s" aria-label={`Subir ${f.nome}`} disabled={i === 0} onClick={() => subir(i, -1)}><Icon name="z-up" size={13} /></button>
                <button type="button" className="btn g i s" aria-label={`Descer ${f.nome}`} disabled={i === fases.length - 1} onClick={() => subir(i, 1)}><Icon name="z-down" size={13} /></button>
                <button type="button" className="btn g i s" aria-label={`Tirar a fase ${f.nome}`} disabled={n > 0 || fases.length <= 1} title={n > 0 ? 'Mova os cards antes de tirar a fase' : 'Tirar a fase'} onClick={() => tirar(i)}><Icon name="x" size={13} /></button>
              </span>
            </li>
          );
        })}
      </ol>}
      {aberto && fases.length < LIMITES.fases && <button type="button" className="btn s pm-mais" onClick={porFase}><Icon name="plus" size={13} />Fase</button>}
      {destinos.length > 0 && (
        <div className="pm-ligs">
          {ligs.map((l, k) => (
            <div key={k} className="pm-lig">
              <span>Card em</span>
              <select aria-label="Fase que passa o card" value={l.fase} onChange={(e) => onLigs(ligs.map((x, j) => (j === k ? { ...x, fase: Number(e.target.value) } : x)))}>
                {fases.map((f, i) => <option key={i} value={i}>{f.nome}</option>)}
              </select>
              <Icon name="arrow" size={13} />
              <span>cria card em</span>
              <select aria-label="Processo que recebe o card" value={l.para} onChange={(e) => onLigs(ligs.map((x, j) => (j === k ? { ...x, para: e.target.value } : x)))}>
                {destinos.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </select>
              <button type="button" className="btn g i s" aria-label="Desligar" onClick={() => onLigs(ligs.filter((_, j) => j !== k))}><Icon name="x" size={13} /></button>
            </div>
          ))}
          <button type="button" className="btn g s pm-ligar" onClick={() => onLigs([...ligs, { fase: faseDeEntrega(proc), para: destinos.find((d) => !ligs.some((l) => l.para === d.id))?.id ?? destinos[0].id }])}>
            <Icon name="conn" size={13} />Passar card para outro processo
          </button>
        </div>
      )}
    </section>
  );
}

const EXEMPLO = 'Ex.: comercial com 5 fases, implantação e CS.\nOu uma linha por processo:\nComercial: Lead, Reunião, Proposta, Ganho\nImplantação: Kickoff, Configuração, No ar';

/** O montador inteiro do Novo espaço: descrever, juntar padrões, ajustar e construir. */
export function MontarProcessos({ onConstruir, exemplos }: { onConstruir: (r: Rascunho) => void; exemplos?: React.ReactNode }) {
  const [r, setR] = useState<Rascunho>({ processos: [], ligacoes: [] });
  const [texto, setTexto] = useState('');
  const [ia, setIa] = useState<{ nome: string } | { erro: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  useEffect(() => { let vivo = true; iaDoMontador().then((x) => vivo && setIa(x)).catch(() => {}); return () => { vivo = false; }; }, []);
  const seq = useMemo(() => ({ n: 0 }), []);
  const origem = useMemo(() => new Map<string, string | null>(), []);
  const juntar = (nova: Rascunho, msg: string) => {
    // o que veio do texto ou da IA entra junto do que já está montado; lido na hora (a IA pode ter demorado
    // e a pessoa ter juntado ou ajustado processos enquanto esperava)
    setR((base) => {
      const ids = new Set(base.processos.map((p) => p.id));
      const ren = new Map(nova.processos.map((p) => [p.id, ids.has(p.id) ? `${p.id}-${++seq.n}` : p.id]));
      return normRascunho({
        processos: [...base.processos, ...nova.processos.map((p) => ({ ...p, id: ren.get(p.id)! }))],
        ligacoes: [...base.ligacoes, ...nova.ligacoes.map((l) => ({ ...l, de: ren.get(l.de) ?? l.de, para: ren.get(l.para) ?? l.para }))],
      });
    });
    setAviso(msg);
  };
  const porPadrao = (id: string | null) => {
    if (r.processos.length >= LIMITES.processos) { setAviso(`Até ${LIMITES.processos} processos por espaço.`); return; }
    setR((v) => {
      let p = procDoPadrao(id, ++seq.n);
      while (v.processos.some((x) => x.id === p.id)) p = procDoPadrao(id, ++seq.n);
      origem.set(p.id, id);
      // o padrão já sabe quem costuma vir antes dele (implantação depois do comercial…): liga sozinho
      return normRascunho(ligarSugeridas({ processos: [...v.processos, p], ligacoes: v.ligacoes }, (x) => origem.get(x.id) ?? padraoPeloNome(x.nome)));
    });
    setAviso('');
  };
  const peloTexto = () => {
    const x = rascunhoDoTexto(texto);
    if (!x.processos.length) { setAviso('Não achei processos no texto. Escreva, por exemplo: "comercial com 4 fases e implantação".'); return; }
    juntar(x, `Montei ${x.processos.length} ${x.processos.length === 1 ? 'processo' : 'processos'} pelo texto. Ajuste o que quiser.`);
  };
  const comIA = async () => {
    setOcupado(true); setAviso('');
    try {
      const x = await montarComIA(texto);
      if ('erro' in x) setAviso(x.erro);
      else juntar(x.rascunho, `${x.ia} montou ${x.rascunho.processos.length} ${x.rascunho.processos.length === 1 ? 'processo' : 'processos'}. Revise antes de construir.`);
    } finally { setOcupado(false); }
  };
  // atualizações encadeadas: mexer numa fase muda o processo e as ligações no mesmo clique
  const mudar = (id: string, p: ProcRasc) => setR((v) => ({ ...v, processos: v.processos.map((x) => (x.id === id ? p : x)) }));
  const tirar = (id: string) => setR((v) => ({ processos: v.processos.filter((p) => p.id !== id), ligacoes: v.ligacoes.filter((l) => l.de !== id && l.para !== id) }));
  const iaPronta = ia && 'nome' in ia;
  const vazio = !r.processos.length;
  const nomes = r.processos.map((p) => p.nome.trim()).filter(Boolean);

  return (
    <div className="pm">
      <div className="pm-topo">
        <b>Monte o processo da sua empresa</b>
        <span className="t3">Nada vem desenhado. Descreva, ou junte os processos abaixo, ajuste as fases e ligue um processo ao outro.</span>
      </div>
      <div className="pm-descreva">
        <textarea aria-label="Descreva seu processo" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={EXEMPLO} rows={3}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (iaPronta) void comIA(); else peloTexto(); } }} />
        <div className="pm-descreva-bt">
          {ocupado
            ? <button type="button" className="btn" onClick={pararMontagem}><Icon name="x" size={14} />Parar</button>
            : <button type="button" className="btn p" disabled={!texto.trim() || !iaPronta} onClick={() => void comIA()} title={ia && 'erro' in ia ? ia.erro : 'A IA lê o pedido e monta as fases. Ela não mexe no quadro: você revisa antes.'}>
                <Icon name="spark" size={14} />{ocupado ? 'Montando…' : iaPronta ? `Montar com ${(ia as { nome: string }).nome}` : 'Montar com IA'}
              </button>}
          <button type="button" className="btn" disabled={!texto.trim() || ocupado} onClick={peloTexto}><Icon name="list" size={14} />Montar pelo texto</button>
        </div>
      </div>
      {ocupado && <div className="pm-aviso" role="status"><span className="pm-gira" aria-hidden />Montando o processo…</div>}
      {!ocupado && aviso && <div className="pm-aviso" role="status">{aviso}</div>}
      <div className="pm-padroes" role="group" aria-label="Juntar um processo">
        <span className="mono t3">JUNTAR</span>
        {PADROES.map((p) => (
          <button key={p.id} type="button" className={`pm-chip pc-${p.cor}`} title={p.faz} onClick={() => porPadrao(p.id)}><Icon name="plus" size={12} />{p.nome}</button>
        ))}
        <button type="button" className="pm-chip pm-branco" title="Três fases genéricas para você renomear" onClick={() => porPadrao(null)}><Icon name="plus" size={12} />Em branco</button>
      </div>
      {vazio
        ? <div className="pm-vazio"><Icon name="route" size={22} /><span>Os processos que você montar aparecem aqui, para ajustar antes de ir para o quadro.</span></div>
        : <div className="pm-lista">
            {r.processos.map((p) => (
              <CartaoProcesso key={p.id} proc={p} onChange={(x) => mudar(p.id, x)} onRemover={() => tirar(p.id)}
                destinos={r.processos.filter((x) => x.id !== p.id).map((x) => ({ id: x.id, nome: x.nome || 'Processo' }))}
                ligs={r.ligacoes.filter((l) => l.de === p.id)}
                onLigs={(ls) => setR((v) => ({ ...v, ligacoes: [...v.ligacoes.filter((l) => l.de !== p.id), ...ls.map((l) => ({ ...l, de: p.id }))] }))} />
            ))}
          </div>}
      <div className="pm-rodape">
        <span className="t3">{vazio ? 'Os cards você cria depois, ou importa de uma planilha.' : `${nomes.join(' · ')} — sem cards de exemplo: o quadro nasce limpo.`}</span>
        <button type="button" className="btn p" disabled={vazio || ocupado} onClick={() => onConstruir(normRascunho(r))}><Icon name="check" size={14} />{vazio ? 'Construir' : `Construir ${r.processos.length === 1 ? 'o processo' : `${r.processos.length} processos`}`}</button>
      </div>
      {exemplos}
    </div>
  );
}
