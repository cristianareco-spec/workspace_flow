/**
 * As novidades do repositório na linha do projeto (0.46, pedido do dono): o selo diz se o repositório de onde o projeto veio andou, e a
 * janelinha dele mostra as telas que mudam, o que chegou e um botão que atualiza sem clonar de novo. Quando os dois lados mexeram no
 * mesmo lugar, quem junta é um agente, na cópia dele, e a pessoa aprova no fim.
 */
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { haQuanto } from '../data/central';
import { casoDe, contagem, dizAtualizou, enderecoWeb, nomes, pedidoDeJuncao, quemJunta, ramoNoEndereco, repoDe, seloDe, telasQueMudam, type Acao } from '../data/novidades';
import { atualizarProjeto, comoTerminou, olharNovidades, porNovidades, useNovidadesDe, versaoParaOAgente, type Um } from '../data/novidadesStore';
import { porSalvarEm } from '../data/porSalvar';
import { desktop, type PullRequest, type TarefaFrota } from '../platform';
import '../styles/novidades.css';
import { FerramentaIcone } from './FerramentaIcone';
import { abrirTerminal, IrCtx } from './frota/Abertos';
import { leituras, useLidoUmaVez } from './frota/lido';
import { CenaCtx } from './frota/Nos';
import { abrirLink } from './NavDentro';
import { notify } from './Notice';
import { Titulo } from './Titulo';
import { Icon } from './ui';

const TELAS = 6, VERSOES = 5, PEDIDOS = 4;

/** `compacto`: na barra do editor de telas, só o ícone e o número. */
export function NovidadesRepo({ root, nome, compacto }: { root: string; nome: string; compacto?: boolean }) {
  const u = useNovidadesDe(root), { lista } = useContext(CenaCtx), junta = quemJunta(lista, root), selo = seloDe(u.e, u.indo, junta), [aberto, setAberto] = useState(false), botao = useRef<HTMLButtonElement>(null);
  if (!selo || !u.e) return null;
  const n = u.e.quantas, curto = selo.tom === 'novo' && !junta && n > 0;
  return <>
    <button ref={botao} type="button" className={compacto ? `nvd nvd-c ${selo.tom}` : `float nvd ${selo.tom}`} aria-haspopup="dialog" aria-expanded={aberto} aria-label={`Repositório: ${selo.texto}. ${selo.dica}`} title={selo.dica} onClick={() => setAberto((v) => !v)}>
      {u.e.github ? <FerramentaIcone f="github" size={15} mudo /> : <Icon name="git-branch" size={14} />}{!compacto && <span>{selo.texto}</span>}{curto && <b>{n > 99 ? '99+' : n}</b>}
    </button>
    {aberto && <Janelinha root={root} nome={nome} u={u} junta={junta} ancora={botao} fechar={(foco) => { setAberto(false); if (foco) botao.current?.focus(); }} />}
  </>;
}

/** Embaixo do botão, sempre dentro da janela. Fica solta na página: dentro do editor, que é uma janela do quadro, ela seria cortada. */
function useLugar(ancora: RefObject<HTMLElement | null>) {
  const [l, setL] = useState<{ left: number; top: number; maxHeight: number } | null>(null);
  useLayoutEffect(() => {
    const ve = () => { const r = ancora.current?.getBoundingClientRect(); if (!r) return; const w = Math.min(392, innerWidth - 24), top = Math.min(r.bottom + 8, innerHeight - 240); setL({ left: Math.max(12, Math.min(r.left, innerWidth - w - 12)), top, maxHeight: innerHeight - top - 12 }); };
    ve(); window.addEventListener('resize', ve); return () => window.removeEventListener('resize', ve);
  }, [ancora]);
  return l;
}

/** Os pull requests abertos, quando o GitHub está conectado. Só procura com a janelinha aberta. */
function usePedidos(github: string, quando?: number) {
  const [l, setL] = useState<PullRequest[]>([]);
  useEffect(() => { let vale = true; const [dono, repo] = github.split('/'); if (!repo || !desktop) return; void desktop.github.status().then((s) => (s.token || s.cli ? desktop!.github.prs(dono, repo) : null)).then((r) => { if (vale && r) setL(r.prs.filter((p) => p.state === 'open')); }).catch(() => undefined); return () => { vale = false; }; }, [github, quando]);
  return l;
}
const conferencia = (p: PullRequest): [string, string] => (!p.checks?.total ? ['', 'Sem conferência'] : p.checks.fail ? ['erro', 'A conferência falhou'] : p.checks.pend ? ['anda', 'Conferindo'] : ['ok', 'Conferido']);

function Janelinha({ root, nome, u, junta, ancora, fechar }: { root: string; nome: string; u: Um; junta?: TarefaFrota; ancora: RefObject<HTMLButtonElement | null>; fechar: (foco?: boolean) => void }) {
  const e = u.e!, { nova, agora } = useContext(CenaCtx), ir = useContext(IrCtx), lugar = useLugar(ancora), caixa = useRef<HTMLDivElement>(null), viva = useRef(true), lido = useLidoUmaVez(root, u.e!.quantas > 0), ix = lido?.ix, lendo = !!lido?.lendo && !ix, pedidos = usePedidos(e.github, e.quando), ocupado = !!u.indo;
  const telas = useMemo(() => telasQueMudam(ix, e), [ix, e]), caso = casoDe(e, junta), instalar = u.feito?.instalar;
  useEffect(() => { viva.current = true; if (!u.indo) porNovidades(root, { feito: undefined, falhou: undefined }); return () => { viva.current = false; porNovidades(root, { feito: undefined, falhou: undefined }); }; }, [root]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (lugar) caixa.current?.focus({ preventScroll: true }); }, [!lugar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const fora = (x: PointerEvent) => { const t = x.target as Node; if (!caixa.current?.contains(t) && !ancora.current?.contains(t)) fechar(); }, tecla = (x: KeyboardEvent) => { if (x.key === 'Escape') { x.stopPropagation(); fechar(true); } }, saiu = () => { if (document.activeElement?.tagName === 'WEBVIEW') fechar(); };
    window.addEventListener('pointerdown', fora, true); window.addEventListener('keydown', tecla, true); window.addEventListener('blur', saiu); return () => { window.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', tecla, true); window.removeEventListener('blur', saiu); };
  }, [ancora]); // eslint-disable-line react-hooks/exhaustive-deps
  const faz = async (a: Acao) => {
    if (ocupado) return;
    if (a === 'olhar') { void olharNovidades(root, true); return; }
    if (a === 'terminal') { fechar(); abrirTerminal(root, nome); return; }
    if (a === 'tarefa') { fechar(); if (junta) ir.dentroTarefa(junta.id); return; }
    // o que está só no editor não entra na conta: ele gravaria por cima do que chegou
    const falta = porSalvarEm(root); if (falta.length) { notify(`Você tem texto por salvar em ${falta.length > 1 ? `${falta.length} arquivos` : falta[0]}. Salve antes de atualizar.`, 'info'); return; }
    if (a === 'atualizar' || a === 'gravar') { const r = await atualizarProjeto(root, a === 'gravar'); if (r?.ok && leituras.st.getState()[root]) void leituras.ler(root); if (viva.current) { if (r?.ok) caixa.current?.focus({ preventScroll: true }); return; }
      // a janelinha fechou no meio: o desfecho vai para o aviso, qualquer que seja ele
      if (r?.ok) notify(`${nome}: ${dizAtualizou(r)}`, 'info'); else notify(`${nome}: ${r?.conflito ? `você e o repositório mexeram no mesmo lugar em ${nomes(r.conflito)}. Nada mudou.` : comoTerminou(root) || 'não deu para atualizar.'}`, 'erro');
      porNovidades(root, { feito: undefined, falhou: undefined }); return; }
    const ramo = await versaoParaOAgente(root, a === 'agente-gravar'); if (ramo) { if (viva.current) fechar(); nova({ root, pedido: pedidoDeJuncao(e), chave: `novidades:${e.novo}`, juntar: ramo }); } else if (!viva.current && comoTerminou(root)) notify(`${nome}: ${comoTerminou(root)}`, 'erro');
  };
  const sai = (url: string) => { fechar(); abrirLink(url); };
  if (!lugar) return null;
  return createPortal(
    <div ref={caixa} className="nvd-pop float pop" role="dialog" aria-label={`Novidades do repositório de ${nome}`} tabIndex={-1} style={lugar} onKeyDown={(x) => x.stopPropagation()}>
      <Titulo n={3} tom="codigo" marca={e.github ? <FerramentaIcone f="github" size={24} mudo /> : undefined} icone="git-branch" title={e.lugar} dica={`Ramo ${e.ramo}${e.quando ? `, olhado ${haQuanto(e.quando, agora)}` : ''}`}
        lado={<button type="button" className="btn g sm" aria-disabled={ocupado} onClick={() => void faz('olhar')}><Icon name="reload" size={13} className={u.indo === 'olhar' ? 'nvd-gira' : ''} />{u.indo === 'olhar' ? 'Olhando…' : 'Olhar agora'}</button>}>{repoDe(e).split('/').pop()}</Titulo>
      {u.feito && <p className="nvd-diz ok" role="status"><Icon name="ok" size={15} /><span>{dizAtualizou(u.feito)}</span></p>}
      {instalar && <button type="button" className="btn p nvd-faz" onClick={() => { fechar(); abrirTerminal(root, nome, 'bibliotecas'); }}><Icon name="download" size={14} />Instalar as bibliotecas</button>}
      {u.falhou && <p className="nvd-diz erro" role="alert"><Icon name="alert" size={15} /><span>{u.falhou}</span></p>}
      {e.quantas > 0 && <>
        {(telas.length > 0 || lendo) && <section><Titulo n={4} tom="ia" icone="monitor">Telas que mudam</Titulo>{lendo ? <p className="nvd-le" role="status">Lendo o projeto…</p> : <ul className="nvd-telas">{telas.slice(0, TELAS).map((t) => <li key={t.id ?? t.arquivo} className={t.st} title={t.arquivo}>{t.st !== 'M' && <Icon name={t.st === 'A' ? 'plus' : 'minus'} size={12} />}<span>{t.nome}</span>{t.st !== 'M' && <small>{t.st === 'A' ? 'nova' : 'sai'}</small>}</li>)}{telas.length > TELAS && <li className="mais">mais {telas.length - TELAS}</li>}</ul>}</section>}
        <section><Titulo n={4} tom="codigo" icone="git-commit" dica={`${contagem(e)}.${e.bibliotecas.length ? ' As bibliotecas também.' : ''}`}>O que chegou</Titulo>
          <ol className="nvd-lista">{e.commits.slice(0, VERSOES).map((c) => <li key={c.sha}><b>{c.titulo}</b><small>{c.autor}, {haQuanto(c.quando, agora)}</small></li>)}{e.quantas > VERSOES && <li className="mais"><small>e mais {(e.quantas - VERSOES).toLocaleString('pt-BR')}</small></li>}</ol></section>
      </>}
      {caso.texto && !(u.feito && !e.quantas) && <p className={`nvd-diz ${caso.tom ?? ''}`}>{caso.tom && <Icon name="alert" size={15} />}<span>{caso.texto}</span></p>}
      {e.quantas > 0 && e.erro && <p className="nvd-diz atencao"><Icon name="alert" size={15} /><span>{e.erro} O que aparece aqui é de {e.quando ? haQuanto(e.quando, agora) : 'antes'}.</span></p>}
      {(caso.acao || e.github) && <div className="nvd-acoes">
        {caso.acao && <button type="button" className={`btn${caso.acao === 'olhar' || caso.acao === 'terminal' ? '' : ' p'} nvd-faz`} aria-disabled={ocupado} onClick={() => void faz(caso.acao!)}>{u.indo === 'atualizar' ? 'Atualizando…' : u.indo === 'agente' ? 'Preparando…' : caso.botao}</button>}
        {e.github && desktop && <button type="button" className="btn" onClick={() => sai(enderecoWeb(e, `/commits/${ramoNoEndereco(e.la || e.ramo)}`))}>Ver no GitHub</button>}
      </div>}
      {pedidos.length > 0 && <section className="nvd-prs"><Titulo n={4} tom="neutro" icone="git-merge" lado={pedidos.length > PEDIDOS ? <button type="button" className="btn g sm" onClick={() => sai(enderecoWeb(e, '/pulls'))}>Ver os {pedidos.length}</button> : undefined}>Pull requests abertos</Titulo>
        <ul>{pedidos.slice(0, PEDIDOS).map((p) => { const [cor, diz] = conferencia(p); return <li key={p.number}><button type="button" title={`${p.title}. ${diz}.`} onClick={() => sai(p.url)}><i className={cor} /><span><b>{p.title}</b><small>#{p.number}, {p.author}, {haQuanto(Date.parse(p.updated), agora)}. {diz}.</small></span></button></li>; })}</ul></section>}
    </div>, document.body);
}
