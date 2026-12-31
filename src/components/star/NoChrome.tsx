/** Para quem desenvolve: editar uma página aberta num Chrome deste computador. É o que dá para usar sem Android nenhum. */
import { useState } from 'react';
import { comPlano } from '../../data/planos';
import { comandoDoChrome, lerPorta } from '../../data/telas/espelho';
import { desktop } from '../../platform';
import { notify } from '../Notice';
import { Icon } from '../ui';
import { abrirAoVivo } from './aoVivo';
import { star, useStar } from './loja';

export function NoChrome() {
  const pronto = useStar((s) => s.pronto), [porta, setPorta] = useState('9222'), [erro, setErro] = useState('');
  if (!star || !pronto) return null;
  const windows = desktop?.platform === 'win32', comando = comandoDoChrome(desktop?.platform ?? '', lerPorta(porta) || undefined);
  const copiar = () => void navigator.clipboard.writeText(comando).then(() => notify('Comando copiado.'), () => notify('Não deu para copiar. Selecione o comando e use Ctrl+C.', 'erro'));
  const ligar = (e: React.FormEvent) => { e.preventDefault(); const n = lerPorta(porta); if (!n) { setErro('A porta é um número, como 9222.'); return; } comPlano('dev', () => abrirAoVivo({ porta: n })); };
  return (
    <details className="as-dev">
      <summary>Para desenvolvedores: usar o Chrome</summary>
      <div>
        <p>Sem Android, dá para editar o projeto aberto num Chrome deste computador. {windows ? 'Aperte a tecla Windows com R, cole o comando e dê Enter.' : 'Cole o comando no terminal.'} Ele abre um Chrome à parte, só para isso:</p>
        <div className="as-cmd"><code>{comando}</code><button type="button" className="btn g i" onClick={copiar} aria-label="Copiar o comando" title="Copiar"><Icon name="copy" size={14} /></button></div>
        <p>Abra o projeto nesse Chrome e deixe as duas janelas lado a lado. Se o trama ficar por cima dele, a imagem pode parar.</p>
        <form onSubmit={ligar}><label><span>Porta</span><input className="field" value={porta} onChange={(e) => { setPorta(e.target.value); setErro(''); }} inputMode="numeric" spellCheck={false} /></label><button className="btn">Ligar</button></form>
        {erro && <p className="as-erro" role="alert">{erro}</p>}
        <p>Com essa porta aberta, outros programas deste computador também mexem nesse Chrome. Feche ele quando terminar.</p>
      </div>
    </details>
  );
}
