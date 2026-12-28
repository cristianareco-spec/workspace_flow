/** Ao lado da ficha: usar o app num aparelho, editar ao vivo uma tela aberta nele, e os APKs lidos nesta sessão. */
import { useState } from 'react';
import { comPlano } from '../../data/planos';
import { Carregando } from '../MarcaMotion';
import { notify } from '../Notice';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import { abrirAoVivo } from './aoVivo';
import { NoChrome } from './NoChrome';
import { faltaNoAparelho, limpo, nomeDoApp, nomeDoAparelho, temAssinatura, versao } from './leitura';
import { IconeApp } from './Icone';
import { abrirLido, chaveApk, ehExemplo, fraseStar, procurarAparelhos, star, starReal, useStar } from './loja';
import type { Aparelho, StarApk, TelaAoVivo } from './tipos';

export function UsarNoAparelho({ apk }: { apk: StarApk }) {
  const { aparelhos, semAdb, procurando, erroAparelhos } = useStar(), tem = !!aparelhos?.length;
  return (
    <section className="as-lado-b">
      <Titulo tom={aparelhos?.some((a) => a.estado === 'device') ? 'ok' : 'neutro'} icone="phone" lado={starReal && aparelhos && !semAdb && <DeNovo ocupado={procurando} />}>Usar no aparelho</Titulo>
      {!starReal || semAdb ? <><p>Para usar o app é preciso um Android: um celular ou um emulador.</p><p>Essa parte chega depois. A ficha já funciona sem ele.</p></>
        : !aparelhos ? <Carregando texto="Procurando aparelhos" tam="p" />
          : erroAparelhos ? <p className="as-erro" role="alert">{erroAparelhos}</p>
            : !tem ? <p>Nenhum Android ligado a este computador. Ligue o celular pelo cabo, com a depuração USB permitida.</p>
              : ehExemplo(apk) ? <p>Este app é inventado. Escolha um APK seu para instalar.</p>
                : <ul className="as-aparelhos">{aparelhos.map((a) => <UmAparelho key={`${a.serial}:${chaveApk(apk)}`} a={a} apk={apk} />)}</ul>}
    </section>
  );
}
const DeNovo = ({ ocupado }: { ocupado: boolean }) => <button className="btn g i" disabled={ocupado} onClick={() => void procurarAparelhos()} aria-label="Procurar aparelhos de novo" title="Procurar de novo"><Icon name="reload" size={14} /></button>;

function UmAparelho({ a, apk }: { a: Aparelho; apk: StarApk }) {
  const [faz, setFaz] = useState<'' | 'instalar' | 'abrir'>(''), [instalado, setInstalado] = useState(false), [erro, setErro] = useState(''), falta = faltaNoAparelho(a.estado), nome = nomeDoAparelho(a), app = nomeDoApp(apk.info);
  const roda = (qual: 'instalar' | 'abrir', f: () => Promise<void>) => comPlano('dev', () => { setErro(''); setFaz(qual); void f().catch((e) => setErro(fraseStar(e, qual === 'instalar' ? 'instalar' : 'abrir o app'))).finally(() => setFaz('')); });
  const instalar = () => roda('instalar', async () => { if (await star!.instalar(apk.token, a.serial)) { setInstalado(true); notify(`${app} está no ${nome}.`, 'ok'); void procurarAparelhos(); } });
  const abrir = () => roda('abrir', async () => { await star!.abrir(a.serial, apk.info.pacote); notify(`${app} abriu no ${nome}.`, 'ok'); void procurarAparelhos(); });
  return (
    <li>
      <b title={limpo(a.serial, 60)}><Icon name="phone" size={14} />{nome}</b>
      {falta ? <p>{falta}</p> : !temAssinatura(apk.info) ? <p>Este APK não tem assinatura, e o Android não instala assim.</p>
        : faz === 'instalar' ? <Carregando texto="Instalando" tam="p" /> : <div className="as-botoes">
          <button className={`btn sm${instalado ? '' : ' p'}`} disabled={!!faz} onClick={instalar}><Icon name="download" size={13} />{instalado ? 'Instalar de novo' : 'Instalar'}</button>
          {apk.info.atividade_inicial && <button className={`btn sm${instalado ? ' p' : ''}`} disabled={!!faz} onClick={abrir} title={instalado ? undefined : 'Se o app já estiver no aparelho'}><Icon name="play" size={12} />Abrir</button>}
        </div>}
      {erro && <p className="as-erro" role="alert">{erro}</p>}
    </li>
  );
}

export function EditarAoVivo({ pacote = '' }: { pacote?: string }) {
  const { aparelhos, semAdb, telas, erroAparelhos } = useStar(), prontos = erroAparelhos ? [] : (aparelhos ?? []).filter((a) => a.estado === 'device');
  const itens = prontos.flatMap((a) => { const t = telas[a.serial]; return Array.isArray(t) ? t.map((x) => ({ a, t: x })) : []; }).sort((x, y) => Number(y.t.pacote === pacote) - Number(x.t.pacote === pacote)), erros = prontos.flatMap((a) => { const t = telas[a.serial]; return t && !Array.isArray(t) ? [t.erro] : []; }), lendo = prontos.some((a) => !telas[a.serial]);
  return (
    <section className="as-lado-b">
      <Titulo tom="codigo" icone="pen">Editar ao vivo</Titulo>
      {!prontos.length ? <p>{!starReal || semAdb ? 'Com um Android ligado, você muda a tela do seu app e vê na hora. Também chega depois.' : 'Com um aparelho pronto, as telas que dá para editar aparecem aqui.'}</p>
        : lendo ? <Carregando texto="Vendo as telas abertas" tam="p" /> : <>
          {itens.length > 0 && <ul className="as-telas">{itens.map(({ a, t }) => <UmaTela key={`${a.serial}:${t.soquete}`} a={a} t={t} deste={!!pacote && t.pacote === pacote} varios={prontos.length > 1} />)}</ul>}
          {!itens.length && !erros.length && <p>Nenhuma tela para editar agora. Abra no aparelho um app seu, feito em web e com a depuração ligada.</p>}
          {erros.map((e, n) => <p key={n} className="as-erro" role="alert">{e}</p>)}
        </>}
      <NoChrome />
    </section>
  );
}
function UmaTela({ a, t, deste, varios }: { a: Aparelho; t: TelaAoVivo; deste: boolean; varios: boolean }) {
  const nome = limpo(t.pacote, 80) || (/^chrome_/.test(t.soquete.replace(/^@/, '')) ? 'Chrome' : 'App sem nome');
  const editar = () => comPlano('dev', () => { abrirAoVivo({ serial: a.serial, soquete: t.soquete, nome: nomeDoAparelho(a), ...(t.pacote ? { pacote: t.pacote } : {}) }); });
  return <li><div><b title={nome}>{nome}</b>{(deste || varios) && <small>{[deste && 'Este app', varios && nomeDoAparelho(a)].filter(Boolean).join(' · ')}</small>}</div><button className="btn sm" onClick={editar} aria-label={`Editar ${nome} ao vivo`}><Icon name="pen" size={13} />Editar</button></li>;
}

export function LidosAgora({ atual }: { atual: StarApk | null }) {
  const lidos = useStar((s) => s.lidos); if (!lidos.length || (lidos.length === 1 && atual && chaveApk(lidos[0]) === chaveApk(atual))) return null;
  return (
    <section className="as-lado-b">
      <Titulo icone="history" dica="Some quando o trama fecha.">Lidos há pouco</Titulo>
      <ul className="as-lidos">{lidos.map((a) => { const on = !!atual && chaveApk(a) === chaveApk(atual); return <li key={chaveApk(a)}><button className={on ? 'on' : ''} aria-current={on || undefined} onClick={() => abrirLido(a)}><IconeApp info={a.info} /><span><b>{nomeDoApp(a.info)}</b><small>{versao(a.info)}</small></span></button></li>; })}</ul>
    </section>
  );
}
