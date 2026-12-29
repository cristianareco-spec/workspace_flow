/** A ficha de um APK: quem é o app, o que vale saber antes de confiar, os números dele e o que ele pede. */
import { Rotulo, Titulo } from '../Titulo';
import type { IconName } from '../icons';
import { Icon } from '../ui';
import { android, androidMinimo, emLista, fatos, limpo, nomeDoApp, nomeDoArquivo, orientacao, permissoes, processadores, tamanho, usaInternet, versao, type Acesso } from './leitura';
import { IconeApp } from './Icone';
import type { StarApk } from './tipos';

const MUITAS = 60;
export function Ficha({ apk }: { apk: StarApk }) {
  const i = apk.info, f = fatos(i), p = permissoes(i), pior = f[0]?.tom === 'erro' ? 'erro' : f[0]?.tom === 'atencao' ? 'atencao' : 'neutro';
  const dados: [IconName, string, string][] = [
    ['phone', 'Precisa de', androidMinimo(i.sdk_min)], ['target', 'Feito para', i.sdk_alvo == null ? 'O arquivo não diz' : android(i.sdk_alvo)],
    ['doc', 'Tamanho do arquivo', tamanho(i.tamanho_bytes)], ['frame', 'Posição da tela', orientacao(i.orientacao)],
    ['cpu', 'Roda em', emLista(processadores(i.abis))], ['globe', 'Internet', usaInternet(i) ? 'Usa' : 'Não pede'],
  ];
  return (
    <article className="as-ficha" aria-label={`Ficha de ${nomeDoApp(i)}`}>
      <header className="as-app">
        <Titulo n={2} grande marca={<IconeApp info={i} />} dica={<><span>Versão {versao(i)}</span><code>{limpo(i.pacote, 255)}</code></>} title={nomeDoApp(i)}>{nomeDoApp(i)}</Titulo>
        <p className="as-arq" title={nomeDoArquivo(apk.arquivo)}><Icon name="doc" size={13} /><span>{nomeDoArquivo(apk.arquivo)}</span></p>
      </header>
      <section className="as-bloco">
        <Titulo tom={pior} icone={pior === 'neutro' ? 'eye' : 'alert'} dica="O que está escrito no arquivo. O trama não diz se um app é seguro.">Antes de confiar</Titulo>
        <ul className="as-fatos">{f.map((x) => <li key={x.id} className={`t-${x.tom}`}><span aria-hidden><Icon name={x.icone} size={15} /></span><div><b>{x.titulo}</b><p>{x.diz}</p></div></li>)}</ul>
      </section>
      <dl className="as-dados">{dados.map(([ic, r, v]) => <div key={r}><Rotulo como="dt" icone={ic}>{r}</Rotulo><dd>{v}</dd></div>)}</dl>
      <section className="as-bloco">
        <Titulo tom={p.sensiveis.length ? 'atencao' : 'neutro'} icone="lock" lado={p.total > 0 && <span className="tit-n">{p.sensiveis.length + p.comuns.length + p.outras.length}</span>} dica={p.total ? 'O que o app poderá fazer se você deixar.' : undefined}>O que ele pede</Titulo>
        {!p.total && <p className="as-nada">Este app não pede nenhuma permissão.</p>}
        {p.sensiveis.length > 0 && <Acessos nome="Delicados" classe="delicado" lista={p.sensiveis} />}
        {p.comuns.length > 0 && <Acessos nome="Comuns em quase todo app" lista={p.comuns} />}
        {p.outras.length > 0 && <div className="as-grupo"><Rotulo icone="tag">Que o trama não conhece</Rotulo><p>{p.doAndroid ? 'Algumas são do Android, e o trama ainda não sabe o que elas liberam.' : 'Em geral são do próprio app ou da marca do celular.'}</p><ul className="as-crus">{p.outras.slice(0, MUITAS).map((x) => <li key={x}><code>{x}</code></li>)}</ul>{p.outras.length > MUITAS && <p>E mais {p.outras.length - MUITAS}.</p>}</div>}
      </section>
      <details className="as-tecnico"><summary>Detalhes para quem desenvolve</summary>
        <dl>
          {([['Pacote', i.pacote], ['Tela inicial', i.atividade_inicial ?? 'Nenhuma'], ['Telas no manifesto', String(i.atividades.length)], ['Código da versão', String(i.versao_codigo)], ['Nível da API', `mínimo ${i.sdk_min ?? 'não diz'}, alvo ${i.sdk_alvo ?? 'não diz'}`], ['Assinatura', (['v1', 'v2', 'v3'] as const).filter((v) => i.assinaturas[v]).join(', ') || 'Nenhuma'], ['Processadores', i.abis.map((a) => limpo(a, 40)).join(', ') || 'Nenhum'], ['SHA-256', i.sha256]] as const).map(([r, v]) => <div key={r}><Rotulo como="dt" icone="hash">{r}</Rotulo><dd><code>{limpo(v, 255)}</code></dd></div>)}
        </dl>
        {i.permissoes.length > 0 && <><Rotulo icone="lock">Permissões, pelo nome do Android</Rotulo><ul className="as-crus">{i.permissoes.slice(0, 200).map((x, n) => <li key={n}><code>{limpo(x, 160)}</code></li>)}</ul></>}
        {i.vinculos.length > 0 && <><Rotulo icone="plug">Exigidas pelos serviços do app</Rotulo><ul className="as-crus">{i.vinculos.slice(0, 200).map((x) => <li key={x}><code>{limpo(x, 160)}</code></li>)}</ul></>}
      </details>
    </article>
  );
}

function Acessos({ nome, lista, classe = '' }: { nome: string; lista: Acesso[]; classe?: string }) {
  return (
    <div className={`as-grupo ${classe}`}><Rotulo icone={classe ? 'hand' : 'ok'}>{nome}</Rotulo>
      <ul className="as-acessos">{lista.map((g) => <li key={g.id}><span aria-hidden><Icon name={g.icone} size={15} /></span><div><b>{g.nome}</b><p>{g.diz}</p></div></li>)}</ul>
    </div>
  );
}
