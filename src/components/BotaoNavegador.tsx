/**
 * O botão do navegador do trama (0.46, pedido do dono). Na tela dos espaços ele mora ao lado da busca: um clique abre o navegador na página
 * inicial, ou traz para a frente o que já está aberto. Com abas abertas, a segunda metade do botão mostra quantas são e abre a lista.
 * Dentro de um espaço ele só aparece quando há abas, e dali dá para trazer uma aba para o quadro.
 */
import { useEffect, useRef, useState } from 'react';
import { canEdit, useMyRole } from '../data/account';
import { useAbasNavegador } from '../data/navegador';
import { perguntar } from '../data/pergunta';
import { desktop, type AbaNavegador } from '../platform';
import { fraseDoErro } from '../data/voz';
import { LINK_DOWNLOAD } from './Compartilhar';
import { notifyErro } from './Notice';
import { Titulo } from './Titulo';
import { Icon } from './ui';
import '../styles/navegador.css';

/** `inicio`: uma aba nova, na página inicial. */
async function abrir(inicio = false) {
  if (desktop) { try { await desktop.browser.open(inicio ? 'about:blank' : undefined); } catch (e) { notifyErro(fraseDoErro(e, 'abrir o navegador')); } return; }
  const texto = 'Abre sites em abas, com favoritos, os sites dos seus espaços e a IA ao lado.';
  if (!LINK_DOWNLOAD) { await perguntar({ aviso: true, titulo: 'O navegador é do app para computador', detalhe: texto, icone: 'globe' }); return; }
  if (await perguntar({ titulo: 'O navegador é do app para computador', detalhe: texto, botao: 'Baixar o app', icone: 'globe' })) window.open(LINK_DOWNLOAD, '_blank', 'noopener');
}

const conta = (n: number) => (n === 1 ? '1 aba aberta' : `${n} abas abertas`);

/** O ícone do site, ou a primeira letra dele quando o ícone não veio. */
function IconeDoSite({ aba }: { aba: AbaNavegador }) {
  const [quebrou, setQuebrou] = useState('');
  if (aba.abrindo) return <span className="nvb-ic nvb-abrindo" aria-hidden />;
  if (aba.icone && quebrou !== aba.icone) return <img className="nvb-ic" src={aba.icone} alt="" draggable={false} onError={() => setQuebrou(aba.icone)} />;
  return <span className="nvb-ic nvb-letra" aria-hidden>{(/[\p{L}\p{N}]/u.exec(aba.site || aba.titulo)?.[0] ?? '?').toUpperCase()}</span>;
}

export function BotaoNavegador({ noEspaco }: { noEspaco?: boolean }) {
  const leva = canEdit(useMyRole()) && noEspaco; // quem só lê não põe página no quadro
  const abas = useAbasNavegador((s) => s.abas), [aberto, setAberto] = useState(false), ref = useRef<HTMLSpanElement>(null), lista = aberto && abas.length > 0;
  if (aberto && !abas.length) setAberto(false);
  useEffect(() => {
    if (!lista) return;
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopPropagation(); setAberto(false); ref.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus(); };
    // Quem vai para o navegador clica em outra janela: a lista não fica aberta para trás.
    const saiu = () => setAberto(false);
    window.addEventListener('pointerdown', fora, true); window.addEventListener('keydown', tecla, true); window.addEventListener('blur', saiu);
    return () => { window.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', tecla, true); window.removeEventListener('blur', saiu); };
  }, [lista]);
  if (noEspaco && !abas.length) return null;
  const volta = () => ref.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus();
  const faz = (oque: Promise<unknown> | undefined, acao: string) => { volta(); setAberto(false); oque?.catch((e) => notifyErro(fraseDoErro(e, acao))); };
  const quantas = abas.length > 99 ? '99+' : abas.length;
  const abre = { 'aria-haspopup': 'dialog' as const, 'aria-expanded': lista, 'aria-label': noEspaco ? `Navegador, ${conta(abas.length)}` : conta(abas.length), title: conta(abas.length), onClick: () => setAberto((v) => !v) };
  return (
    <span ref={ref} className={`nvb${noEspaco ? ' nvb-esp' : ''}${abas.length ? ' tem' : ''}`}>
      {noEspaco ? <button type="button" className="btn g nvb-n" {...abre}><Icon name="globe" /><b>{quantas}</b></button> : <>
        <button type="button" className="btn" aria-label="Navegador" title={abas.length ? 'Voltar ao navegador' : 'Abrir o navegador do trama'} onClick={() => void abrir()}><Icon name="globe" /><span className="esp-rot">Navegador</span></button>
        {abas.length > 0 && <button type="button" className="btn nvb-n" {...abre}><Icon name="globe" className="nvb-globo" /><b>{quantas}</b><Icon name="chev-d" size={13} className="nvb-seta" /></button>}
      </>}
      {lista && (
        <div className="nvb-pop float pop" role="dialog" aria-label="Abas do navegador" onBlur={(e) => { if (e.relatedTarget && !ref.current?.contains(e.relatedTarget as Node)) setAberto(false); }}>
          <Titulo n={3} icone="globe" tom="neutro" lado={leva && abas.length > 1 ? <button type="button" className="btn g sm" onClick={() => faz(desktop?.browser.quadro?.(), 'levar as abas para o quadro')}>Levar todas ao quadro</button> : undefined}>Abas do navegador</Titulo>
          <ul>
            {abas.map((a) => (
              <li key={a.id} className={a.atual ? 'atual' : ''}>
                <button type="button" className="nvb-aba" title={`Ir para ${a.titulo}`} aria-current={a.atual || undefined} onClick={() => faz(desktop?.browser.ir?.(a.id), 'abrir a aba')}>
                  <IconeDoSite aba={a} /><span className="nvb-t"><b>{a.titulo}</b>{a.site !== a.titulo && <small>{a.site}</small>}</span>{a.som && <span role="img" aria-label="Tocando som" title="Tocando som" style={{ display: 'contents' }}><Icon name="som" size={13} /></span>}
                </button>
                {leva && <button type="button" className="btn g i sm" aria-label={`Levar ${a.titulo} ao quadro`} title="Levar ao quadro: a página fica num card, funcionando" onClick={() => faz(desktop?.browser.quadro?.([a.id]), 'levar a aba para o quadro')}><Icon name="monitor" size={15} /></button>}
              </li>
            ))}
          </ul>
          <button type="button" className="btn nvb-nova" onClick={() => { setAberto(false); void abrir(true); }}><Icon name="plus" size={14} />Nova aba</button>
        </div>
      )}
    </span>
  );
}
