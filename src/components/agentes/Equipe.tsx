/**
 * Vistas de equipe dos novelos (refs. affectUI recriadas com código próprio):
 * - ArvoreTrabalho ("Agent Tree"): quem passou trabalho para quem, ao vivo, com estado, gasto e tempo em cada
 *   cartão e o gasto somado por ramo.
 * - Tripulacao ("Agent Crew"): o chefe e a equipe dele como árvore de cartões, cada um com o que faz agora,
 *   o contexto usado e as ferramentas.
 * - Frota ("Agent Fleet"): vários chefes lado a lado; um clique abre a árvore dele e fecha a anterior.
 * - Organograma ("Agent Org Chart"): pessoas donas de novelos, equipes e o que sobe para a pessoa.
 * - Repasses ("Agent Handoff"): o bastão passando de novelo em novelo, com o que foi junto e o que se perdeu.
 * - Bancada ("Agent Workbench"): um novelo trabalhando: quem pediu, os quadros que ele lê e as ferramentas.
 * - QuadroAgentes ("Agent Board"): cada novelo, os espaços onde trabalhou e o que saiu; o que espera você em vermelho.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { Icon } from '../ui';
import { ferramentasDe, oficio, resumir, type Novelo, type Trabalho } from '../../data/novelos';
import { ABERTO, arvore, duracao, milTokens, organograma, quadroAgentes, repasses, type NoArvore } from '../../data/painelNovelos';
import { Contexto, corDe, Estado, haQuanto, Mini, useAgora } from './comum';

const nomeDe = (ns: Novelo[], id: string) => ns.find((n) => n.id === id);

export function ArvoreTrabalho({ trabalhos, novelos, raiz, onAbrir }: { trabalhos: Trabalho[]; novelos: Novelo[]; raiz: string; onAbrir?: (id: string) => void }) {
  const vivo = trabalhos.some((t) => ABERTO(t.status));
  const agora = useAgora(vivo);
  const a = useMemo(() => arvore(trabalhos, raiz, agora), [trabalhos, raiz, agora]);
  if (!a) return null;
  return <ul className="ag-tree" aria-label="Quem passou trabalho para quem"><NoTrabalho no={a} novelos={novelos} onAbrir={onAbrir} /></ul>;
}

function NoTrabalho({ no, novelos, onAbrir }: { no: NoArvore; novelos: Novelo[]; onAbrir?: (id: string) => void }) {
    const n = nomeDe(novelos, no.t.novelo);
    return (
      <li className="ag-tree-no">
        <button className={`ag-tree-card st-${no.t.status}`} style={{ '--cor': corDe(n) } as CSSProperties} onClick={() => onAbrir?.(no.t.id)}>
          <span className="ag-tree-topo"><Mini n={n} tam={22} /><b className="ell">{n?.nome ?? 'Novelo'}</b>{no.t.fiscal && <span className="ag-tag">Fiscal</span>}</span>
          <span className="ag-tree-ped ell">{no.t.pedido}</span>
          <span className="ag-tree-meta"><Estado t={no.t} /><span>{duracao(no.ms)}</span><span>{milTokens(no.tokens)} tokens</span>{no.filhos.length > 0 && <span className="t3">ramo {milTokens(no.tokensRamo)}</span>}</span>
        </button>
        {no.filhos.length > 0 && <ul className="ag-tree-filhos">{no.filhos.map((f) => <NoTrabalho key={f.t.id} no={f} novelos={novelos} onAbrir={onAbrir} />)}</ul>}
      </li>
    );
}

/** O que o novelo está fazendo agora, numa frase. */
function agoraFaz(ts: Trabalho[], id: string): { txt: string; t?: Trabalho } {
  const t = ts.find((x) => x.novelo === id && ABERTO(x.status));
  if (!t) return { txt: 'descansando' };
  if (t.status === 'esperando') return { txt: t.pergunta?.texto ?? 'esperando você', t };
  const u = [...t.passos].sort((a, b) => b.at - a.at)[0];
  return { txt: u ? u.texto : 'começando', t };
}

export function Tripulacao({ chefe, novelos, trabalhos }: { chefe: Novelo; novelos: Novelo[]; trabalhos: Trabalho[] }) {
  const equipe = (chefe.equipe ?? []).map((id) => nomeDe(novelos, id)).filter((x): x is Novelo => !!x);
  const revisor = chefe.revisor ? nomeDe(novelos, chefe.revisor) : undefined;
  return (
    <div className="ag-crew" aria-label={`Equipe de ${chefe.nome}`}>
      <div className="ag-crew-chefe"><CartaoTripulante n={chefe} papel="chefe" trabalhos={trabalhos} /></div>
      {(equipe.length > 0 || revisor) && <div className="ag-crew-fios" aria-hidden="true"><i /></div>}
      <div className="ag-crew-time">
        {equipe.map((n) => <CartaoTripulante key={n.id} n={n} papel="equipe" trabalhos={trabalhos} />)}
        {revisor && <CartaoTripulante n={revisor} papel="revisor" trabalhos={trabalhos} />}
      </div>
      {!equipe.length && !revisor && <p className="t3 ag-vazio-txt">{chefe.nome} trabalha sozinho. Em Personalizar → Equipe dá para chamar ajudantes e um Fiscal.</p>}
    </div>
  );
}

function CartaoTripulante({ n, papel, trabalhos }: { n: Novelo; papel: string; trabalhos: Trabalho[] }) {
    const f = agoraFaz(trabalhos, n.id);
    const ultimoRecebido = trabalhos.find((t) => t.novelo === n.id && t.pai);
    return (
      <article className={`ag-crew-card${f.t ? ' ativo' : ''}`} style={{ '--cor': corDe(n) } as CSSProperties}>
        <header><Mini n={n} tam={30} /><span><b>{n.nome}</b><small className="t3">{papel} · {oficio(n.oficio)?.nome}</small></span>{f.t && <Estado t={f.t} />}</header>
        <p className="ag-crew-agora"><span className="t3">Agora:</span> {f.txt}</p>
        <div className="ag-crew-ctx"><span className="t3">Contexto</span><Contexto usado={f.t?.usados.tokens ?? 0} max={n.maxTokens} /></div>
        <div className="ag-crew-ferr">{ferramentasDe(n).slice(0, 6).map((x) => <code key={x} className="ag-chip">{x.replace(/_/g, ' ')}</code>)}{ferramentasDe(n).length > 6 && <span className="t3">+{ferramentasDe(n).length - 6}</span>}</div>
        {ultimoRecebido && <p className="ag-crew-recebeu t3"><Icon name="route" size={11} /> recebeu: {ultimoRecebido.pedido.slice(0, 70)}</p>}
      </article>
    );
}

export function Frota({ novelos, trabalhos }: { novelos: Novelo[]; trabalhos: Trabalho[] }) {
  const naEquipe = new Set(novelos.flatMap((n) => n.equipe ?? []));
  const chefes = novelos.filter((n) => !naEquipe.has(n.id) && n.oficio !== 'fiscal');
  const [aberto, setAberto] = useState<string | null>(() => chefes.find((c) => trabalhos.some((t) => t.novelo === c.id && ABERTO(t.status)))?.id ?? chefes[0]?.id ?? null);
  const atual = chefes.find((c) => c.id === aberto);
  return (
    <div className="ag-frota">
      <div className="ag-frota-cards" role="list">
        {chefes.map((c) => {
          const ids = [c.id, ...(c.equipe ?? [])];
          const ts = trabalhos.filter((t) => ids.includes(t.novelo));
          const rod = ts.filter((t) => t.status === 'rodando').length;
          const esp = ts.filter((t) => t.status === 'esperando' || (t.status === 'revisao' && !t.pai)).length;
          const fal = ts.filter((t) => t.status === 'falhou').length;
          const tokens = ts.filter((t) => !t.pai).reduce((s, t) => s + t.usados.tokens, 0);
          return (
            <button key={c.id} role="listitem" className={`ag-frota-card${aberto === c.id ? ' on' : ''}${esp ? ' precisa' : ''}`} style={{ '--cor': corDe(c) } as CSSProperties} onClick={() => setAberto(aberto === c.id ? null : c.id)} aria-expanded={aberto === c.id}>
              <span className="ag-frota-topo"><Mini n={c} tam={26} /><b className="ell">{c.nome}</b></span>
              <span className="ag-frota-sub">{(c.equipe?.length ?? 0) + 1} na equipe · {milTokens(tokens)} tokens</span>
              <span className="ag-frota-n">{rod > 0 && <span className="ag-tag rod">{rod} rodando</span>}{esp > 0 && <span className="ag-tag quente">{esp} esperam você</span>}{fal > 0 && <span className="ag-tag erro">{fal} falharam</span>}{!rod && !esp && !fal && <span className="t3">parado</span>}</span>
            </button>
          );
        })}
      </div>
      {atual && <div className="ag-frota-abre"><Tripulacao chefe={atual} novelos={novelos} trabalhos={trabalhos} /></div>}
      {!chefes.length && <p className="t3 ag-vazio-txt">Crie um novelo para ver a frota.</p>}
    </div>
  );
}

export function Organograma({ novelos, trabalhos, eu }: { novelos: Novelo[]; trabalhos: Trabalho[]; eu?: string }) {
  const org = useMemo(() => organograma(novelos, trabalhos, eu || 'Você'), [novelos, trabalhos, eu]);
  return (
    <div className="ag-org">
      {org.map((o) => (
        <div key={o.pessoa} className="ag-org-ramo">
          <div className="ag-org-pessoa"><span className="ag-org-av" aria-hidden="true">{o.pessoa.slice(0, 1).toUpperCase()}</span><b>{o.pessoa}</b><small className="t3">dona de {o.novelos.length} {o.novelos.length === 1 ? 'novelo' : 'novelos'}</small></div>
          <ul className="ag-org-filhos">
            {o.novelos.map(({ n, equipe, revisor, escalando }) => (
              <li key={n.id}>
                <div className={`ag-org-no${escalando.length ? ' sobe' : ''}`} style={{ '--cor': corDe(n) } as CSSProperties}>
                  <Mini n={n} tam={24} /><span><b>{n.nome}</b><small className="t3">{n.funcao || oficio(n.oficio)?.nome}</small></span>
                  {escalando.length > 0 && <span className="ag-tag quente" title={escalando.map((t) => t.pergunta?.texto ?? t.pedido).join('\n')}><Icon name="arrow" size={11} />{escalando.length} sobe para {o.pessoa}</span>}
                </div>
                {(equipe.length > 0 || revisor) && <ul className="ag-org-filhos sub">
                  {equipe.map((e) => <li key={e.id}><div className="ag-org-no" style={{ '--cor': corDe(e) } as CSSProperties}><Mini n={e} tam={20} /><span><b>{e.nome}</b><small className="t3">equipe</small></span></div></li>)}
                  {revisor && <li><div className="ag-org-no" style={{ '--cor': corDe(revisor) } as CSSProperties}><Mini n={revisor} tam={20} /><span><b>{revisor.nome}</b><small className="t3">revisor</small></span></div></li>}
                </ul>}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!org.length && <p className="t3 ag-vazio-txt">Sem novelos ainda.</p>}
    </div>
  );
}

export function Repasses({ trabalhos, novelos, raiz }: { trabalhos: Trabalho[]; novelos: Novelo[]; raiz: string }) {
  const rs = useMemo(() => repasses(trabalhos, raiz), [trabalhos, raiz]);
  if (!rs.length) return <p className="t3 ag-vazio-txt">Este trabalho não passou por outros novelos.</p>;
  const primeiro = rs[0].de;
  return (
    <ol className="ag-relay" aria-label="Repasses do trabalho">
      <li className="ag-relay-no" style={{ '--cor': corDe(nomeDe(novelos, primeiro.novelo)) } as CSSProperties}><Mini n={nomeDe(novelos, primeiro.novelo)} tam={28} /><b>{nomeDe(novelos, primeiro.novelo)?.nome}</b><small className="t3">recebeu o pedido</small></li>
      {rs.map((r) => {
        const n = nomeDe(novelos, r.para.novelo);
        return (
          <li key={r.para.id} className="ag-relay-passo">
            <div className="ag-relay-bastao" aria-hidden="true"><i style={{ background: corDe(n) }} /></div>
            <div className="ag-relay-carga">
              <p><span className="t3">Levou:</span> {r.levou.slice(0, 140)}</p>
              {r.voltou && <p><span className="t3">Voltou:</span> {r.voltou.slice(0, 140)}</p>}
              {r.perdido.length > 0 && <p className="ag-relay-perdeu"><Icon name="alert" size={12} /> Ficou pelo caminho: {r.perdido.join(', ')}</p>}
            </div>
            <div className="ag-relay-no" style={{ '--cor': corDe(n) } as CSSProperties}><Mini n={n} tam={28} /><b>{n?.nome ?? 'Novelo'}</b><Estado t={r.para} /></div>
          </li>
        );
      })}
    </ol>
  );
}

export function Bancada({ n, trabalhos, espacos, pessoa }: { n: Novelo; trabalhos: Trabalho[]; espacos: { id: string; name: string }[]; pessoa: string }) {
  const t = trabalhos.find((x) => x.novelo === n.id && ABERTO(x.status)) ?? trabalhos.find((x) => x.novelo === n.id);
  const quadros = t ? Object.keys(t.reg).map((k) => k.split('~')[0]) : [];
  const lidos = [...new Set([t?.espaco, ...quadros].filter(Boolean))] as string[];
  const ferr = ferramentasDe(n);
  const usando = t && ABERTO(t.status) ? [...t.passos].sort((a, b) => b.at - a.at).find((p) => p.ferramenta)?.ferramenta : undefined;
  return (
    <div className="ag-bench" style={{ '--cor': corDe(n) } as CSSProperties} aria-label={`Bancada de ${n.nome}`}>
      <div className="ag-bench-col">
        <div className="ag-bench-card"><span className="ag-org-av" aria-hidden="true">{pessoa.slice(0, 1).toUpperCase()}</span><span><small className="t3">Pediu</small><b>{pessoa}</b></span></div>
        {t && <p className="ag-bench-pedido">“{t.pedido.slice(0, 120)}”</p>}
      </div>
      <svg className="ag-bench-fios" viewBox="0 0 60 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50 C30 50 30 50 60 50" className={t && ABERTO(t.status) ? 'luz' : ''} /></svg>
      <div className="ag-bench-col centro">
        <div className={`ag-bench-agente${t && ABERTO(t.status) ? ' ativo' : ''}`}><Mini n={n} tam={56} /><b>{n.nome}</b>{t ? <Estado t={t} /> : <span className="t3">sem trabalho</span>}</div>
        <div className="ag-bench-area"><span className="t3">Área de trabalho</span>{t ? <span>{resumir(t.reg).criados} criados · {resumir(t.reg).mudados} mudados · {t.usados.passos} passos</span> : <span className="t3">vazia</span>}</div>
      </div>
      <svg className="ag-bench-fios" viewBox="0 0 60 100" preserveAspectRatio="none" aria-hidden="true">{[20, 50, 80].map((y) => <path key={y} d={`M0 50 C30 50 30 ${y} 60 ${y}`} className={usando ? 'luz' : ''} />)}</svg>
      <div className="ag-bench-col">
        <span className="ag-rot">Quadros</span>
        {lidos.length ? lidos.slice(0, 4).map((id) => <div key={id} className="ag-bench-item"><Icon name="grid" size={12} />{espacos.find((e) => e.id === id)?.name ?? 'espaço'}</div>) : <span className="t3">nenhum</span>}
        <span className="ag-rot">Ferramentas</span>
        <div className="ag-crew-ferr">{ferr.slice(0, 8).map((x) => <code key={x} className={`ag-chip${x === usando ? ' on' : ''}`}>{x.replace(/_/g, ' ')}</code>)}</div>
      </div>
    </div>
  );
}

export function QuadroAgentes({ novelos, trabalhos, espacos, onRevisar }: { novelos: Novelo[]; trabalhos: Trabalho[]; espacos: { id: string; name: string }[]; onRevisar?: (espaco: string) => void }) {
  const cel = useMemo(() => quadroAgentes(trabalhos, novelos), [trabalhos, novelos]);
  const usados = [...new Set(cel.map((c) => c.espaco))].slice(0, 8);
  const comTrabalho = novelos.filter((n) => cel.some((c) => c.novelo === n.id));
  if (!cel.length) return <p className="t3 ag-vazio-txt">Quando os novelos trabalharem, o quadro mostra quem mexeu em qual espaço.</p>;
  return (
    <div className="ag-board" style={{ '--cols': usados.length } as CSSProperties}>
      <div className="ag-board-lin cab"><span />{usados.map((e) => <span key={e} className="ag-board-esp ell" title={espacos.find((s) => s.id === e)?.name}>{espacos.find((s) => s.id === e)?.name ?? 'removido'}</span>)}</div>
      {comTrabalho.map((n) => (
        <div key={n.id} className="ag-board-lin">
          <span className="ag-board-quem"><Mini n={n} tam={22} /><span className="ell">{n.nome}</span></span>
          {usados.map((e) => {
            const c = cel.find((x) => x.novelo === n.id && x.espaco === e);
            if (!c) return <span key={e} className="ag-board-cel vazia" />;
            return (
              <span key={e} className={`ag-board-cel${c.aRevisar ? ' revisar' : ''}${c.rodando ? ' rodando' : ''}`} style={{ '--cor': corDe(n) } as CSSProperties}>
                <b>{c.mudancas}</b><small>{c.trabalhos} {c.trabalhos === 1 ? 'trabalho' : 'trabalhos'} · {haQuanto(c.ultimo)}</small>
                {c.aRevisar > 0 && onRevisar && <button className="btn s" onClick={() => onRevisar(e)}>Revisar</button>}
              </span>
            );
          })}
        </div>
      ))}
      <p className="ag-board-legenda t3"><i className="lg rod" /> rodando <i className="lg rev" /> espera sua revisão · número = mudanças no quadro</p>
    </div>
  );
}

