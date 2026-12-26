/**
 * A API do sistema no painel. A lista junta o que as telas pediram com o que a descrição promete, cada chamada com a saúde dela.
 * Tocar numa abre a chamada por dentro: a prova do problema, com que valor ela foi chamada e que telas dependem dela.
 */
import { useMemo } from 'react';
import { haQuanto } from '../../data/central';
import { conferidoApi } from '../../data/debug/api';
import { seg } from '../../data/debug/achados';
import { porqueNao } from '../../data/debug/descricao';
import { chaveLinha, contasApi, nomeSaude, NOME_SAUDE, problemas, type LinhaApi, type Problema, type TelaPronta } from '../../data/debug/saude';
import type { QuemIA } from '../../data/debug/quem';
import type { Sistema } from '../../data/debug/tipos';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import { Bloco, UmAchado } from './Achado';
import { Bicho } from './Bicho';
import { doProblema, jaTentado, maisTentado, noConserto, useConsertos, useTentado, type EstadoConserto, type Tentado } from './consertos';
import type { Corrida } from './corrida';
import { BarraSaude, LogoIA, Marca, semHttp, vezes } from './partes';
import { Conserto, Resiste } from './Quadro';
import { MARCA_NAO, MARCA_SAUDE } from './saudes';

/** O que o painel precisa saber fazer com a API. */
export type MaosApi = { /** Abre uma chamada por dentro (`chaveLinha`), ou volta (vazio). `de`: a tela de onde a pessoa veio. */ verApi: (linha: string, de?: string) => void; /** Abre a folha de ligar e configurar. */ ligar: () => void; conferirApi: (quais: string[] | 'todas') => void; entrar?: () => void };
type Props = MaosApi & { s: Sistema; c: Corrida; linhas: LinhaApi[]; agora: number; /** Os problemas do sistema, e o que já foi tentado para cada um. */ pr: Problema[]; tentado: (x: Problema) => Tentado };
/** Os problemas desta chamada. O que uma tela também mostrou é o mesmo problema: o conserto vale para as duas. As telas podem pedir a mesma chamada em outro endereço, e aí são duas linhas, cada uma com o que é dela. */
const daChamada = (pr: Problema[], l: LinhaApi) => pr.filter((x) => x.achado.peso !== 'dica' && (l.ch ? x.api === l.nome : !x.api && x.achado.api === l.nome));
/** O conserto dela: o da chamada, ou, quando só uma tela a conhece, o do problema que a tela mostrou. */
const consertoDela = (k: ReturnType<typeof useConsertos>, l: LinhaApi, pr: Problema[]) => (l.ch && k.apis.get(l.nome)) || pr.map((x) => doProblema(k.problemas, x)).find((e) => !!e);

/** O que se diz de uma chamada em poucas palavras. */
const frase = (l: LinhaApi) => (l.saude === 'nao' ? MARCA_NAO[l.nao!].diz : l.achados.find((a) => a.peso !== 'dica')?.titulo ?? (l.falhas ? `Falhou ${l.falhas === l.vezes ? (l.vezes === 1 ? 'na única vez' : `nas ${l.vezes} vezes`) : `${l.falhas} de ${l.vezes} vezes`}` : l.lentas ? 'Demora para responder' : 'Responde bem'));

export function AbaApis({ s, c, linhas, agora, pr, tentado, verApi, ligar, conferirApi, entrar }: Props) {
  const api = c.api, conta = useMemo(() => contasApi(linhas), [linhas]), consertos = useConsertos(s.id), feitas = conta.boa + conta.atencao + conta.quebrada, vivas = linhas.filter((l) => l.saude !== 'nao' || l.nao === 'fila'), nao = linhas.filter((l) => l.saude === 'nao' && l.nao !== 'fila');
  const andando = c.andando === 'api', aviso = c.aviso?.tipo === 'api' ? c.aviso : null, fila = linhas.filter((l) => l.resta).map((l) => l.nome), passo = aviso?.faz, vistasApi = Object.values(api?.respostas ?? {}).filter((r) => !r.recusa).length, faltam = vistasApi > 0 && fila.length > 0;
  const linha = (l: LinhaApi) => { const dela = daChamada(pr, l); return <Linha key={chaveLinha(l.nome, !!l.ch)} l={l} ligada={!!api} chamando={c.chamando.includes(l.nome)} quem={c.quem} conserto={consertoDela(consertos, l, dela)} tentado={maisTentado(dela.map(tentado))} abrir={() => verApi(chaveLinha(l.nome, !!l.ch))} />; };
  return (<>
    {!api ? c.andando !== 'passada' && <section className="dg-ligue">
      <Titulo tom="codigo" icone="plug">{s.api ? 'Leia a API de novo' : 'Ligue a API do sistema'}</Titulo>
      <p>{s.api ? 'O endereço dela está guardado, e a lista de chamadas não. O trama lê outra vez em segundos.' : 'O trama confere cada chamada dela, mesmo as que nenhuma tela usa: se responde, se demora, se manda o que promete e se está fechada como devia.'}</p>
      <button className="btn p" onClick={ligar}><Icon name={s.api ? 'reload' : 'plug'} size={14} />{s.api ? 'Ler de novo' : 'Ligar a API'}</button>
    </section> : <section className="dg-ligue on">
      <Titulo tom="codigo" icone="plug" marca={andando ? <Bicho size={18} vivo /> : undefined} title={api.titulo} dica={<code title={api.base}>{semHttp(api.base)}</code>} lado={<button className="btn g i sm" onClick={ligar} aria-label="Configurar a API" title="Endereço, chave e descrição da API"><Icon name="cog" size={14} /></button>}>{api.titulo}</Titulo>
      {feitas > 0 && <BarraSaude c={{ ...conta }} nome="API por saúde" />}
      {aviso && <p className="dg-erro" role="alert">{aviso.diz}</p>}
      <div className="dg-ligue-pe">
        {andando ? null : passo === 'ligar' ? <button className="btn sm p" onClick={ligar}><Icon name="key" size={13} />Ver a entrada da API</button> : passo === 'entrar' && entrar ? <button className="btn sm p" onClick={entrar}><Icon name="lock" size={13} />Entrar</button>
          : <button className={`btn sm${!api.conferida || faltam || aviso ? ' p' : ''}`} disabled={!!c.andando} onClick={() => conferirApi(faltam ? fila : 'todas')}><Icon name={faltam ? 'play' : 'reload'} size={13} />{faltam ? `Conferir ${fila.length === 1 ? 'a que falta' : `as ${fila.length} que faltam`}` : 'Conferir a API'}</button>}
        <small>{andando ? (c.daApi ? `Conferindo: ${c.daApi.foram} de ${c.daApi.de}` : 'Começando a conferir') : api.conferida ? `Conferida ${haQuanto(api.conferida, agora)}` : vistasApi ? `${vistasApi} de ${vistasApi + fila.length} conferidas` : 'Ainda não conferida'}</small>
      </div>
    </section>}
    {vivas.length > 0 ? <ul className="dg-ls">{vivas.map(linha)}</ul> : !api && <p className="fr-dica">{c.andando === 'passada' ? 'Nenhum pedido até agora.' : 'As telas não pediram nada a uma API.'}</p>}
    {nao.length > 0 && <details className="dg-mais-l"><summary>{vezes(nao.length, 'chamada fora da conferência', 'chamadas fora da conferência')}</summary><ul className="dg-ls">{nao.map(linha)}</ul></details>}
  </>);
}

function Linha({ l, ligada, chamando, quem, conserto, tentado, abrir }: { l: LinhaApi; ligada: boolean; chamando: boolean; /** A IA que mandou conferir. */ quem?: QuemIA; conserto?: EstadoConserto; tentado: Tentado; abrir: () => void }) {
  const icone = chamando ? 'debug' : l.saude === 'nao' ? MARCA_NAO[l.nao!].icone : MARCA_SAUDE[l.saude].icone, usa = l.telas.length ? vezes(l.telas.length, 'tela', 'telas') : ligada && l.saude === 'boa' ? 'nenhuma tela usa' : '';
  // cabe pouco: em que pé está o conserto vem no lugar do defeito, que está por dentro
  const pe = chamando ? 'Conferindo' : conserto ? noConserto(conserto) : jaTentado(tentado), diz = pe ? `${pe.charAt(0).toUpperCase()}${pe.slice(1)}` : frase(l);
  return (
    <li><button className="dg-li" onClick={abrir}>
      {conserto && !chamando ? <i className="dg-mk" aria-hidden><Marca a={conserto.agente} size={16} /></i> : chamando && quem ? <i className="dg-mk" aria-hidden><LogoIA q={quem} size={16} /></i> : <i className={`dg-mk s-${chamando ? 'vendo' : l.saude}`} aria-hidden><Icon name={icone} size={13} /></i>}
      <span><code className="ell cheio" title={l.nome}>{l.nome}</code><small className="ell">{[diz, usa].filter(Boolean).join(' · ')}</small></span><em>{l.saude === 'nao' ? '' : seg(l.pior)}</em>
    </button></li>
  );
}

const VALOR = { tela: 'Com um valor que uma tela já usou.', lista: 'Com um registro que a própria lista mostrou.', descricao: 'Com o exemplo que está na descrição.', '': '' };
export function UmaApi({ s, c, l, telas, veio, agora, ver, verApi, conferirApi, consertar }: Pick<Props, 's' | 'c' | 'agora' | 'verApi' | 'conferirApi'> & { l: LinhaApi; telas: TelaPronta[]; veio: string; ver: (chave: string) => void; consertar: (quais: Problema[]) => void }) {
  const vai = c.chamando.includes(l.nome), consertos = useConsertos(s.id), r = l.r, m = l.saude === 'nao' ? { tom: 'neutro' as const, icone: MARCA_NAO[l.nao!].icone } : MARCA_SAUDE[l.saude], estado = vai ? 'Conferindo' : l.saude === 'nao' ? MARCA_NAO[l.nao!].diz : NOME_SAUDE[l.saude];
  const deTela = telas.find((t) => t.chave === veio), usam = l.telas.flatMap((k) => telas.find((t) => t.chave === k) ?? []), graves = l.achados.filter((a) => a.peso !== 'dica'), dicas = l.achados.filter((a) => a.peso === 'dica'), chama = !!l.ch && !porqueNao(l.ch);
  const daqui = useMemo(() => daChamada(problemas(telas, c.api), l), [telas, c.api, l]), conserto = consertoDela(consertos, l, daqui), tentado = useTentado(c, telas, daqui), tent = maisTentado(conserto ? [] : daqui.map(tentado)), soFalta = tent.publicar > 0 && !tent.n, achado = (a: (typeof l.achados)[number], i: number) => <UmAchado key={a.id} a={a} n={i + 1} novo={!!r?.novos?.includes(a.id)} />;
  return (<>
    <header className="dg-painel-hd">
      <button className="btn g sm dg-volta" onClick={() => (deTela ? ver(deTela.chave) : verApi(''))}><Icon name="back" size={13} /><span className="ell">{deTela ? `Voltar para ${deTela.nome}` : 'Voltar'}</span></button>
      <Titulo n={2} grande className="dg-api-t" tom={vai ? 'ia' : m.tom} icone={m.icone} marca={vai ? <Bicho size={22} vivo /> : undefined} title={l.nome} lado={<span className={`dg-estado s-${l.saude}`}>{estado}</span>}>{l.nome}</Titulo>
      {(l.ch?.diz || (r && !r.recusa)) && <p className="dg-onde"><span className="ell" title={l.ch?.diz}>{l.ch?.diz}</span>{r && !r.recusa && <span>{[r.status ?? 'sem resposta', `em ${seg(r.ms)}`, `· ${haQuanto(r.quando, agora)}`].join(' ')}</span>}</p>}
    </header>
    <div className="dg-corre">
      {conserto && !vai && <Conserto c={conserto} />}
      {!vai && <Resiste s={s} t={tent} />}
      {!!r?.resolvidos?.length && <Bloco tom="ok" icone="ok" titulo={r.resolvidos.length === 1 ? 'Resolvido' : `${r.resolvidos.length} resolvidos`}><ul className="dg-feito">{r.resolvidos.map((x) => <li key={x}>{x}</li>)}</ul></Bloco>}
      {l.saude === 'nao' && <p className="fr-dica">{l.falta?.length ? `Para chamar, falta ${l.falta.length === 1 ? 'o valor de' : 'os valores de'} “${l.falta.join('”, “')}”. O trama não inventa valor.` : MARCA_NAO[l.nao!].porque}</p>}
      {r?.recusa && <p className="fr-dica">{r.recusa}</p>}
      {graves.length > 0 && <ol className="dg-achados">{graves.map(achado)}</ol>}
      {/* uma tela viu o que a conferência não viu: o problema aparece às vezes, ou só com aquele valor */}
      {!graves.length && l.ruim && <Bloco tom="atencao" icone="alert" titulo="O que uma tela viu"><p className="fr-dica">{l.falhas === l.vezes ? 'Falhou quando a tela pediu' : `Falhou em ${l.falhas} de ${l.vezes} pedidos das telas`}: {l.ruim.status ? `respondeu ${l.ruim.status}` : 'não respondeu'} em {seg(l.ruim.ms)}.</p></Bloco>}
      {!graves.length && !l.ruim && l.saude !== 'nao' && <Bloco tom="ok" icone="ok" titulo="O que foi conferido"><ul className="dg-feito">{(r && !r.recusa && l.ch ? conferidoApi(l.ch, r) : [`Respondeu bem ${l.vezes === 1 ? 'à tela que pediu' : `nas ${l.vezes} vezes em que as telas pediram`}, em até ${seg(l.pior)}.`]).map((x) => <li key={x}>{x}</li>)}</ul></Bloco>}
      {dicas.length > 0 && <details className="dg-mais-l" open={!graves.length}><summary>{vezes(dicas.length, 'coisa que pode melhorar', 'coisas que podem melhorar')}</summary><ol className="dg-achados">{dicas.map(achado)}</ol></details>}
      {r?.url && !r.recusa && <Bloco tom="codigo" icone="link" titulo="Como o trama chamou" dica={(l.ch?.pede?.length && VALOR[r.de ?? '']) || undefined}><code className="dg-chamou">GET {r.url}</code></Bloco>}
      <Bloco tom="neutro" icone="grid" titulo="Telas que usam">{usam.length ? <ul className="dg-liga">{usam.slice(0, 16).map((t) => <li key={t.chave}><button onClick={() => ver(t.chave)} title={`${t.nome}: ${nomeSaude(t)}`}><i className={`dg-mk s-${t.saude}`} aria-hidden><Icon name={MARCA_SAUDE[t.saude].icone} size={11} /></i><span className="ell">{t.nome}</span><span className="dg-so-leitor">: {nomeSaude(t)}</span></button></li>)}</ul> : <p className="fr-dica">Nenhuma das telas que abri pede esta chamada.</p>}</Bloco>
    </div>
    {(daqui.length > 0 || chama) && <footer className="dg-painel-pe">
      {daqui.length > 0 && !conserto && <button className={`btn${soFalta ? '' : ' p'}`} onClick={() => consertar(daqui)}><Icon name="spark" size={14} />{tent.n || tent.publicar ? 'Mandar de novo' : 'Mandar consertar'}</button>}
      {chama && <button className={`btn${soFalta || (conserto?.estado === 'pronto' && !conserto.vai) ? ' p' : ''}`} disabled={!!c.andando || l.nao === 'falta'} onClick={() => conferirApi([l.nome])}><Icon name="reload" size={14} />{r ? 'Conferir de novo' : 'Conferir agora'}</button>}
    </footer>}
  </>);
}
