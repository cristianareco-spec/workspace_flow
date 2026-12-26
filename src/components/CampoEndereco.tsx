/**
 * O campo do endereço dos navegadores de dentro do trama: a gaveta e a Tela ao vivo (0.45).
 * Parado, ele mostra o endereço da página que está na tela, e só ele: é por ali que a pessoa sabe onde está antes de escrever uma senha.
 * Com a pessoa nele, o texto é dela: a página que carrega por baixo não escreve por cima, nem quando ela vai a outra janela e volta.
 */
import { useEffect, useRef, useState, type FocusEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from './ui';

type Props = {
  /** O endereço da página que está na tela. */
  url: string; carregando: boolean; className: string; placeholder: string; campo?: RefObject<HTMLInputElement | null>;
  /** Leva a página até o que a pessoa escreveu. Devolve para onde ela vai, ou nada se não deu para entender. */
  ir: (texto: string) => string;
};
export function CampoEndereco({ url, carregando, className, placeholder, campo, ir }: Props) {
  /** O que a pessoa está escrevendo. Sem ela no campo, nada: quem aparece é a página. */
  const [texto, setTexto] = useState<string | null>(null);
  /** Para onde a pessoa mandou a página, até ela chegar ou desistir. */
  const [indo, setIndo] = useState('');
  /** O clique que trouxe a pessoa para o campo: ele marca o endereço inteiro, e não só põe o cursor no meio. */
  const chegou = useRef(false);
  useEffect(() => { setIndo(''); }, [url]);
  useEffect(() => { if (!carregando) setIndo(''); }, [carregando]);
  const daPagina = indo || (url === 'about:blank' ? '' : url);
  // Escreve na hora: o endereço marcado e o que está no campo precisam ser o mesmo, ou a primeira letra digitada gruda no antigo.
  const entrou = (e: FocusEvent<HTMLInputElement>) => { if (texto !== null) return; const el = e.currentTarget; flushSync(() => setTexto(daPagina)); el.select(); };
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); setIndo(ir(texto ?? daPagina)); setTexto(null); (e.currentTarget.elements.namedItem('endereco') as HTMLInputElement | null)?.blur(); }}>
      <Icon name={texto === null && !indo && url.startsWith('https:') ? 'lock' : 'globe'} />
      <input ref={campo} name="endereco" autoComplete="off" value={texto ?? daPagina} onChange={(e) => setTexto(e.target.value)} onFocus={entrou}
        // Quem troca de janela continua no campo: o que escreveu espera por ela.
        onBlur={(e) => { if (document.activeElement !== e.currentTarget) setTexto(null); }}
        onMouseDown={(e) => { chegou.current = document.activeElement !== e.currentTarget; }}
        onMouseUp={(e) => { const el = e.currentTarget; if (chegou.current && el.selectionStart === el.selectionEnd) el.select(); chegou.current = false; }}
        aria-label="Endereço" spellCheck={false} placeholder={placeholder} />
      {carregando && <span className="esq-carga" role="status" aria-label="Carregando a página" />}
    </form>
  );
}
