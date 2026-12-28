/**
 * APK Star: a pessoa solta um APK e lê, em português, o que ele é e o que ele pede, sem precisar de Android nenhum.
 * Com um aparelho ligado, dali o app vai para ele. Quem lê é o núcleo em Rust (star/); aqui só se mostra e se decide.
 */
import { useEffect, useState } from 'react';
import '../styles/frota.css';
import '../styles/apk-star.css';
import { LINK_DOWNLOAD } from '../components/Compartilhar';
import { Carregando, Estado } from '../components/MarcaMotion';
import { notify } from '../components/Notice';
import { PageHeader, Shell } from '../components/Shell';
import { nomeDoApp } from '../components/star/leitura';
import { Ficha } from '../components/star/Ficha';
import { EscolherPasta } from '../components/star/EscolherPasta';
import { NoChrome } from '../components/star/NoChrome';
import { EditarAoVivo, LidosAgora, UsarNoAparelho } from '../components/star/Lado';
import { abrirLido, acordar, chaveApk, ehExemplo, escolher, lerSolto, starReal, useAparelhos, useStar, verExemplo } from '../components/star/loja';
import { Titulo } from '../components/Titulo';
import { Icon } from '../components/ui';
import { comPlano } from '../data/planos';

const escolherUm = () => comPlano('dev', () => void escolher());

/** Soltar vale na janela inteira: a pessoa não precisa mirar. */
function useSoltar(vale: boolean) {
  const [sobre, setSobre] = useState(false);
  useEffect(() => {
    let sai = 0; const tem = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const passa = (e: DragEvent) => { if (!tem(e) || e.defaultPrevented) return; e.preventDefault(); e.dataTransfer!.dropEffect = vale ? 'copy' : 'none'; if (vale) { setSobre(true); clearTimeout(sai); sai = window.setTimeout(() => setSobre(false), 220); } };
    const solta = (e: DragEvent) => { if (!tem(e) || e.defaultPrevented) return; e.preventDefault(); setSobre(false); const f = [...e.dataTransfer!.files]; if (!vale) return; if (f.length > 1) notify('Um APK por vez. O trama abriu o primeiro.'); comPlano('dev', () => void lerSolto(f)); };
    window.addEventListener('dragover', passa); window.addEventListener('drop', solta); return () => { clearTimeout(sai); window.removeEventListener('dragover', passa); window.removeEventListener('drop', solta); };
  }, [vale]);
  return sobre;
}

export default function ApkStar() {
  const { pronto, falhou, aberto, lendo, erro, lidos, aparelhos, semAdb } = useStar(), vale = starReal && pronto === true, sobre = useSoltar(vale);
  useEffect(() => { if (pronto !== true) void acordar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useAparelhos();
  return (
    <Shell>
      <PageHeader title="APK Star" icon="phone" actions={vale && aberto && <>
        {ehExemplo(aberto) && <button className="btn" title="Fechar o exemplo" onClick={() => abrirLido(null)}><Icon name="x" size={14} />Fechar o exemplo</button>}
        <button className="btn p" title="Escolher outro APK" disabled={lendo} onClick={escolherUm}><Icon name="folder" size={14} />Escolher outro APK</button>
      </>} />
      <div className="as-pg">
        {!starReal && <div className="fr-exemplo" role="note"><span className="tag">Exemplo</span><span>Um app inventado. Ler o seu APK é no app para computador.</span>{LINK_DOWNLOAD && <a className="btn sm" href={LINK_DOWNLOAD} target="_blank" rel="noreferrer"><Icon name="download" size={13} />Baixar o app</a>}</div>}
        {vale && aberto && ehExemplo(aberto) && <div className="fr-exemplo" role="note"><span className="tag">Exemplo</span><span>Um app inventado, para você ver como é a ficha.</span></div>}
        {pronto === null ? <Carregando texto="Abrindo o APK Star" />
          : !pronto ? <div className="fr-vazio"><Estado tipo="erro" titulo="O APK Star não abriu." texto={falhou} acao={<button className="btn" onClick={() => void acordar()}><Icon name="reload" size={14} />Tentar de novo</button>} /></div>
            : <>
              {erro && <p className="as-aviso" role="alert"><Icon name="alert" size={16} /><span>{erro}</span></p>}
              {aberto ? <div className="as-corpo" key={chaveApk(aberto)} aria-busy={lendo}>
                <Ficha apk={aberto} />
                <aside className="as-lado" aria-label="Aparelho e APKs lidos"><UsarNoAparelho apk={aberto} /><EditarAoVivo pacote={ehExemplo(aberto) ? '' : aberto.info.pacote} /><LidosAgora atual={aberto} /></aside>
              </div> : <Comeco lendo={lendo} ajuda={lidos.length > 0 || (!semAdb && !!aparelhos?.length)} />}
            </>}
      </div>
      <p className="as-so-leitor" role="status">{lendo ? 'Lendo o APK' : aberto ? `Ficha de ${nomeDoApp(aberto.info)}` : ''}</p>
      {sobre && <div className="as-solte" aria-hidden><div><Icon name="download" size={28} /><b>Solte para ler</b></div></div>}
      <EscolherPasta />
      {lendo && aberto && <div className="as-lendo"><Carregando texto="Lendo o APK" tam="p" /></div>}
    </Shell>
  );
}

/** A primeira vez: o que a tela faz, e um lugar grande para soltar o arquivo. */
function Comeco({ lendo, ajuda }: { lendo: boolean; ajuda: boolean }) {
  return (
    <div className="as-comeco">
      <section>
        <Titulo n={2} tom="codigo" icone="phone" grande>Veja o que tem num APK antes de instalar</Titulo>
        <p>O trama abre o arquivo e conta quem é o app, em quais celulares ele roda e o que ele pede para acessar.</p>
        <p className="as-seguro"><Icon name="lock" size={14} />Ler não instala nem abre o app. O arquivo não sai do seu computador.</p>
        <button className="btn g" onClick={verExemplo}><Icon name="play" size={13} />Ver um exemplo</button>
      </section>
      <div className="as-zona">{lendo ? <Carregando texto="Lendo o APK" /> : <><Icon name="download" size={26} /><b>Solte um APK aqui</b><span>ou</span><button className="btn p" onClick={escolherUm}><Icon name="folder" size={14} />Escolher um APK</button></>}</div>
      {ajuda ? <div className="as-comeco-lado"><LidosAgora atual={null} /><EditarAoVivo /></div> : <NoChrome />}
    </div>
  );
}
