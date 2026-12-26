/**
 * O painel do Debug, ao lado do quadro. Sem tela aberta, conta o sistema: em que pé ele está, por onde começar, os problemas
 * para escolher, as telas e as APIs. Com uma tela ou uma chamada da API aberta, conta o que se sabe dela, com a prova de cada
 * problema. O sistema continua montado por trás: voltar encontra a mesma aba, as mesmas escolhas e o resumo que a IA já escreveu.
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { haQuanto } from '../../data/central';
import { seg } from '../../data/debug/achados';
import { chamadaDe } from '../../data/debug/descricao';
import { abertas, type Passada } from '../../data/debug/passada';
import { chaveLinha, conferido, contas, limitesDe, linhaDe, nomeSaude, problemas, problemasDaTela, resumoDe, rotaDe, type LinhaApi, type Problema, type TelaPronta } from '../../data/debug/saude';
import { pedidoResumo } from '../../data/debug/texto';
import type { Achado, ApiLigada, Peso, Sistema } from '../../data/debug/tipos';
import { useFrotaIA } from '../../data/frotaIA';
import type { Rascunho } from '../frota/acoes';
import { CartaoProposta } from '../frota/Proposta';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import { Bloco, PESOS, UmAchado } from './Achado';
import { AbaApis, UmaApi, type MaosApi } from './Apis';
import { Bicho } from './Bicho';
import { doProblema, jaTentado, maisTentado, noConserto, useConsertos, useTentado, type EstadoConserto, type Tentado } from './consertos';
import { debugReal, useDebug, type Corrida } from './corrida';
import { Foto } from './Foto';
import { BarraSaude, Marca, vezes } from './partes';
import { Conserto, Resiste } from './Quadro';
import { ResumoIA } from './ResumoIA';
import { MARCA_SAUDE } from './saudes';

type Props = MaosApi & { s: Sistema; c: Corrida; telas: TelaPronta[]; alvo: string; /** A chamada da API aberta (`chaveLinha`), e a tela de onde se veio até ela. */ api: string; veio: string; linhas: LinhaApi[]; agora: number; /** Abre uma tela no painel, ou volta ao sistema (vazio). */ ver: (chave: string) => void; conferir: (chaves: string[]) => void; consertar: (quais: Problema[]) => void; foto: (chave: string, n?: number) => void; /** Abre a tarefa que a IA propôs, para a pessoa ler e começar. */ proposta: (r: Rascunho) => void; /** Abre a tela de verdade, com a entrada da pessoa. */ aoVivo?: (url: string) => void };

export function PainelDebug(p: Props) {
  const t = p.telas.find((x) => x.chave === p.alvo), l = t ? undefined : linhaDe(p.linhas, p.api), raiz = useRef<HTMLElement>(null), dentro = t?.chave ?? (l ? chaveLinha(l.nome, !!l.ch) : '');
  useVolta(raiz, dentro);
  return (
    <aside ref={raiz} className="dg-painel" aria-label={t ? `Tela ${t.nome}` : l ? `Chamada ${l.nome}` : 'O que o Debug achou'}>
      <div className="dg-geral" hidden={!!dentro}><Geral {...p} /></div>
      {t && <UmaTela key={t.chave} {...p} t={t} />}{l && <UmaApi key={dentro} {...p} l={l} />}
    </aside>
  );
}
/** Abrir uma tela esconde o botão que a pessoa tocou, e o teclado ficaria sem lugar: ele vai para "Todas as telas", e volta ao mesmo botão depois. */
function useVolta(raiz: RefObject<HTMLElement | null>, dentro: string) {
  const veioDe = useRef<Element | null>(null);
  useEffect(() => {
    const r = raiz.current, f = document.activeElement as HTMLElement | null, perdido = !f || f === document.body || (!!r?.contains(f) && !f.checkVisibility()); if (!r) return;
    if (dentro) { if (f && r.querySelector('.dg-geral')?.contains(f)) veioDe.current = f; if (perdido) r.querySelector<HTMLElement>('.dg-volta')?.focus({ preventScroll: true }); return; }
    const v = veioDe.current as HTMLElement | null; veioDe.current = null; if (v?.isConnected && perdido) v.focus({ preventScroll: true });
  }, [raiz, dentro]);
}

/* ---------- o sistema inteiro ---------- */
type Aba = 'problemas' | 'telas' | 'apis';
function Geral({ s, c, telas, linhas, agora, ver, verApi, consertar, proposta, ligar, conferirApi, entrar }: Props) {
  const passada = c.passada!, api = c.api, cacando = c.andando === 'passada', r = useMemo(() => resumoDe(passada, telas, api), [passada, telas, api]), pr = useMemo(() => problemas(telas, api), [telas, api]), limites = useMemo(() => limitesDe(passada, telas, api), [passada, telas, api]), tentado = useTentado(c, telas, pr);
  const [aba, setAba] = useState<Aba>('problemas'), [marca, setMarca] = useState<Record<string, boolean>>({}), [ia, setIa] = useState<{ n: number; de: Passada; api: ApiLigada | null } | null>(null), consertos = useConsertos(s.id), todas = useFrotaIA((e) => e.propostas), propostas = useMemo(() => todas.filter((x) => x.debug?.sistema === s.id), [todas, s.id]), propostos = useMemo(() => new Set(propostas.flatMap((x) => x.debug!.quais)), [propostas]);
  const graves = pr.filter((x) => x.achado.peso !== 'dica'), dicas = pr.filter((x) => x.achado.peso === 'dica'), mandou = consertos.problemas.size > 0, /** Já tem o conserto, e só falta publicar: mandar outra vez é escolha da pessoa. */ soFalta = (x: Problema) => tentado(x).publicar > 0, padrao: Peso | '' = graves.some((x) => x.achado.peso === 'quebra' && !doProblema(consertos.problemas, x) && !soFalta(x)) ? 'quebra' : mandou || graves.some(soFalta) ? '' : 'atencao';
  const marcado = (x: Problema) => !doProblema(consertos.problemas, x) && (marca[x.id] ?? (x.achado.peso === padrao && !propostos.has(x.id) && !soFalta(x))), escolhidos = pr.filter(marcado), pior = telas.some((t) => t.saude === 'quebrada') ? 'quebrada' : telas.some((t) => t.saude === 'atencao') ? 'atencao' : 'boa', nome = new Map(telas.map((t) => [t.chave, t.nome]));
  const pedirIa = () => setIa((x) => ({ n: (x?.n ?? 0) + 1, de: passada, api })), vistas = telas.filter((t) => t.estado === 'vista').length, /** Só a porta foi vista, ou nada respondeu: não há número que ajude. */ nada = !cacando && !abertas(passada), linha = (x: Problema) => <UmProblema key={x.id} x={x} tentado={tentado(x)} conserto={doProblema(consertos.problemas, x)} proposto={propostos.has(x.id)} marcado={marcado(x)} onMarca={(v) => setMarca((m) => ({ ...m, [x.id]: v }))} onVer={() => (x.soApi ? verApi(chaveLinha(x.api!, true)) : ver(x.telas[0]))} telas={x.telas.map((k) => nome.get(k) ?? '')} />;
  return (<>
    {/* numa janela baixa, o alto e a lista rolam juntos: o alto sozinho tomava quase tudo */}
    <div className="dg-rola">
    <header className="dg-painel-hd">
      {cacando ? <Titulo n={2} grande tom="ia" marca={<Bicho size={22} vivo />}>Caçando problemas</Titulo> : <Titulo n={2} grande {...MARCA_SAUDE[nada ? (passada.fim === 'entrar' ? 'entrada' : passada.fim === 'caiu' ? 'quebrada' : 'fila') : r.limpo ? 'boa' : pior === 'boa' ? 'atencao' : pior]}>{r.titulo}</Titulo>}
      {vistas > 0 && !nada && <BarraSaude c={contas(telas)} />}
      {!cacando && r.linhas.filter((_, i) => i > 0 || nada || !graves.length).map((l) => <p key={l}>{l}</p>)}
      {!cacando && r.comece && <button className="dg-comece" onClick={() => (r.comece!.api ? verApi(chaveLinha(r.comece!.api, true)) : ver(r.comece!.chave))}><span className="rot"><Icon name="flag" size={13} />Comece por</span><b>{r.comece.nome}</b><span>{r.comece.porque}</span><Icon name="chev-r" size={15} /></button>}
    </header>
    {!nada && <div className="dg-corre">
      {ia && <ResumoIA key={ia.n} pedido={pedidoResumo(s, passada, telas, api)} velho={ia.de !== passada || ia.api !== api} onOutro={pedirIa} onFechar={() => setIa(null)} />}
      {propostas.length > 0 && <section className="dg-bloco dg-propostas"><Titulo tom="ia" icone="spark">{propostas.length === 1 ? 'A IA propôs um conserto' : `A IA propôs ${propostas.length} consertos`}</Titulo>{propostas.map((x) => <CartaoProposta key={x.id} p={x} onAjustar={proposta} />)}</section>}
      <div className="seg dg-abas" role="tablist" aria-label="O que ver">{([['problemas', 'Problemas', graves.length], ['telas', 'Telas', telas.length], ['apis', 'APIs', linhas.length]] as const).map(([v, n, q]) => <button key={v} role="tab" aria-selected={aba === v} className={aba === v ? 'on' : ''} onClick={() => setAba(v)}>{n}<b>{q}</b></button>)}</div>
      <div role="tabpanel" className="dg-tab" aria-label={aba === 'problemas' ? 'Problemas' : aba === 'telas' ? 'Telas' : 'APIs'}>
        {aba === 'problemas' && <>
          {graves.length ? <ul className="dg-ls">{graves.map(linha)}</ul> : <p className="fr-dica">{cacando ? 'Nenhum problema até agora.' : vistas ? 'Nenhum problema nas telas que abri.' : 'Ainda não abri nenhuma tela.'}</p>}
          {dicas.length > 0 && <details className="dg-mais-l"><summary>{vezes(dicas.length, 'coisa que pode melhorar', 'coisas que podem melhorar')}</summary><ul className="dg-ls">{dicas.map(linha)}</ul></details>}
        </>}
        {aba === 'telas' && <ul className="dg-ls">{telas.map((t) => <li key={t.chave}><button className="dg-li" onClick={() => ver(t.chave)} disabled={t.estado !== 'vista'}><i className={`dg-mk s-${t.saude}`} aria-hidden><Icon name={MARCA_SAUDE[t.saude].icone} size={13} /></i><span><b className="ell">{t.nome}</b><code className="ell">{rotaDe(t)}</code></span><em>{nomeSaude(t)}</em></button></li>)}</ul>}
        {aba === 'apis' && <AbaApis s={s} c={c} linhas={linhas} pr={pr} tentado={tentado} agora={agora} verApi={verApi} ligar={ligar} conferirApi={conferirApi} entrar={entrar} />}
      </div>
      {vistas > 0 && !cacando && <details className="dg-mais-l"><summary>O que esta passada não viu</summary><ul className="dg-limites">{limites.map((l) => <li key={l}>{l}</li>)}</ul></details>}
    </div>}
    </div>
    {!nada && vistas > 0 && !cacando && <footer className="dg-painel-pe">
      {pr.length > 0 && <button className="btn p" disabled={!escolhidos.length} onClick={() => consertar(escolhidos)}><Icon name="spark" size={14} />{escolhidos.length ? `Mandar consertar ${escolhidos.length}` : 'Escolha o que consertar'}</button>}
      <button className="btn" onClick={pedirIa}><Icon name="chat" size={14} />Resumo da IA</button>
    </footer>}
  </>);
}

function UmProblema({ x, telas, tentado, conserto, proposto, marcado, onMarca, onVer }: { x: Problema; telas: string[]; tentado: Tentado; conserto?: EstadoConserto; /** Está numa proposta da IA que a pessoa ainda não começou. */ proposto: boolean; marcado: boolean; onMarca: (v: boolean) => void; onVer: () => void }) {
  const a = x.achado, m = PESOS[a.peso];
  return (
    <li className={`dg-pb p-${a.peso}`}>
      {conserto ? <span className="dg-ck"><Marca a={conserto.agente} size={17} /></span> : <label className="dg-ck" title="Mandar consertar"><input type="checkbox" checked={marcado} onChange={(e) => onMarca(e.target.checked)} aria-label={`Mandar consertar: ${a.titulo}`} /><i aria-hidden><Icon name="ok" size={12} /></i></label>}
      <button className="dg-li" onClick={onVer}>
        <span><b><Icon name={m.icone} size={13} />{a.titulo}{x.novo && <span className="tag">novo</span>}</b><small className="ell">{x.soApi ? `${x.api}${telas.length ? ` · ${vezes(telas.length, 'tela usa', 'telas usam')}` : ''}` : `${telas[0]}${telas.length > 1 ? ` e mais ${telas.length - 1}` : ''}`}{conserto ? ` · ${noConserto(conserto)}` : proposto ? ' · a IA propôs o conserto' : tentado.n || tentado.publicar ? ` · ${jaTentado(tentado)}` : ''}</small></span><Icon name="chev-r" size={14} />
      </button>
    </li>
  );
}

/* ---------- uma tela ---------- */
function UmaTela({ s, c, t, telas, agora, ver, verApi, conferir, consertar, foto, aoVivo }: Props & { t: TelaPronta }) {
  const p = t.prova, refaz = useDebug((e) => !!e.corridas[s.id]?.refazendo.includes(t.chave)), consertos = useConsertos(s.id), conserto = consertos.telas.get(t.chave), falta = conserto?.estado === 'pronto' && !conserto.vai, graves = t.achados.filter((a) => a.peso !== 'dica'), dicas = t.achados.filter((a) => a.peso === 'dica'), pedidos = p?.pedidos.filter((x) => x.metodo !== 'OPTIONS') ?? [];
  const nome = new Map(telas.map((x) => [x.chave, x])), leva = [...new Map(t.leva.map((l) => [l.para, l])).values()].flatMap((l) => { const x = nome.get(l.para); return x && x.chave !== t.chave ? [x] : []; }).sort((a, b) => ORDEM[a.saude] - ORDEM[b.saude]), vem = telas.filter((x) => x.chave !== t.chave && x.leva.some((l) => l.para === t.chave)).length;
  const daqui = useMemo(() => problemasDaTela(telas, c.api, t.chave), [telas, c.api, t.chave]), tentado = useTentado(c, telas, daqui), tent = maisTentado(conserto ? [] : daqui.map(tentado)), soFalta = tent.publicar > 0 && !tent.n, n = (a: Achado) => t.achados.indexOf(a) + 1, achado = (a: Achado) => <UmAchado key={a.id} a={a} n={n(a)} novo={t.novos.includes(a.id)} naFoto={() => foto(t.chave, n(a))} />;
  return (<>
    <header className="dg-painel-hd">
      <button className="btn g sm dg-volta" onClick={() => ver('')}><Icon name="back" size={13} />Todas as telas</button>
      <Titulo n={2} grande tom={refaz ? 'ia' : MARCA_SAUDE[t.saude].tom} icone={MARCA_SAUDE[t.saude].icone} marca={refaz ? <Bicho size={22} vivo /> : undefined} title={t.nome} lado={<span className={`dg-estado s-${t.saude}`}>{refaz ? 'Conferindo' : nomeSaude(t)}</span>}>{t.nome}</Titulo>
      <p className="dg-onde"><code className="ell" title={t.url}>{rotaDe(t)}</code><span>{[p?.maior ? `abriu em ${seg(p.maior)}` : '', p ? `vista ${haQuanto(p.quando, agora)}` : ''].filter(Boolean).join(' · ')}</span></p>
    </header>
    <div className="dg-corre">
      <Foto t={t} c={c} abrir={(k) => foto(t.chave, k)} />
      {conserto && !refaz && <Conserto c={conserto} />}
      {!refaz && <Resiste s={s} t={tent} />}
      {t.resolvidos.length > 0 && <Bloco tom="ok" icone="ok" titulo={t.resolvidos.length === 1 ? 'Resolvido' : `${t.resolvidos.length} resolvidos`}><ul className="dg-feito">{t.resolvidos.map((x) => <li key={x}>{x}</li>)}</ul></Bloco>}
      {t.recusa && <p className="fr-dica">{t.recusa}</p>}
      {t.saude === 'entrada' && <p className="fr-dica">O sistema mostrou a tela de entrar no lugar desta. Entre e confira outra vez.</p>}
      {t.saude === 'fora' && <p className="fr-dica">Este link leva para outro endereço. O trama não sai do seu sistema, então a página de lá não foi aberta.</p>}
      {graves.length > 0 && <ol className="dg-achados">{graves.map(achado)}</ol>}
      {!graves.length && t.saude === 'boa' && p?.olhar && <Bloco tom="ok" icone="ok" titulo="O que foi conferido"><ul className="dg-feito">{conferido(p).map((x) => <li key={x}>{x}</li>)}</ul></Bloco>}
      {dicas.length > 0 && <details className="dg-mais-l"><summary>{vezes(dicas.length, 'coisa que pode melhorar', 'coisas que podem melhorar')}</summary><ol className="dg-achados">{dicas.map(achado)}</ol></details>}
      {pedidos.length > 0 && <Bloco tom="codigo" icone="plug" titulo="O que ela pede à API"><ul className="dg-apis">{pedidos.slice(0, 12).map((x, i) => { const ruim = !x.status || x.status >= 400, lenta = !ruim && x.ms > 2500, dela = c.api && chamadaDe(c.api, x.metodo, x.url)?.nome, nome_ = dela || x.nome; return <li key={i} className={ruim ? 'ruim' : lenta ? 'lenta' : ''}><button onClick={() => verApi(chaveLinha(nome_, !!dela), t.chave)} title={`Ver a chamada ${nome_}`}><code className="ell">{nome_}</code><span>{x.status ?? 'sem resposta'}</span><em>{seg(x.ms)}</em></button></li>; })}</ul></Bloco>}
      {(leva.length > 0 || vem > 0) && <Bloco tom="neutro" icone="route" titulo="Com quem ela se liga" dica={vem ? `Dá para chegar aqui por ${vezes(vem, 'tela', 'telas')}.` : undefined}><ul className="dg-liga">{leva.slice(0, 12).map((x) => <li key={x.chave}><button onClick={() => ver(x.chave)} disabled={x.estado !== 'vista'} title={`${x.nome}: ${nomeSaude(x)}`}><i className={`dg-mk s-${x.saude}`} aria-hidden><Icon name={MARCA_SAUDE[x.saude].icone} size={11} /></i><span className="ell">{x.nome}</span><span className="dg-so-leitor">: {nomeSaude(x)}</span></button></li>)}</ul></Bloco>}
    </div>
    <footer className="dg-painel-pe">
      {graves.length > 0 && !conserto && <button className={`btn${soFalta ? '' : ' p'}`} onClick={() => consertar(daqui)}><Icon name="spark" size={14} />{tent.n || tent.publicar ? 'Mandar de novo' : 'Mandar consertar'}</button>}
      <button className={`btn${falta || soFalta ? ' p' : ''}`} disabled={!!c.andando} onClick={() => conferir([t.chave])}><Icon name="reload" size={14} />Conferir de novo</button>
      {aoVivo && debugReal && <button className="btn" onClick={() => aoVivo(t.url)} title="Abre a tela de verdade, com a sua entrada."><Icon name="open" size={14} />Abrir</button>}
    </footer>
  </>);
}
const ORDEM = { quebrada: 0, atencao: 1, entrada: 2, boa: 3, fora: 4, pulada: 5, vendo: 6, fila: 7 };
