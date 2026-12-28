/** Para quem desenvolve: editar uma página aberta num Chrome deste computador. É o que dá para usar sem Android nenhum. */
import { useState } from 'react';
import { comPlano } from '../../data/planos';
import { lerPorta } from '../../data/telas/espelho';
import { abrirAoVivo } from './aoVivo';
import { star, useStar } from './loja';

export function NoChrome() {
  const pronto = useStar((s) => s.pronto), [porta, setPorta] = useState('9222'), [erro, setErro] = useState('');
  if (!star || !pronto) return null;
  const ligar = (e: React.FormEvent) => { e.preventDefault(); const n = lerPorta(porta); if (!n) { setErro('A porta é um número, como 9222.'); return; } comPlano('dev', () => abrirAoVivo({ porta: n })); };
  return (
    <details className="as-dev">
      <summary>Para desenvolvedores: usar o Chrome</summary>
      <div>
        <p>Sem Android, dá para editar o projeto aberto num Chrome deste computador. Abra o Chrome assim, numa pasta de perfil só para isso:</p>
        <code>chrome --remote-debugging-port=9222 --user-data-dir=trama-chrome</code>
        <form onSubmit={ligar}><label><span>Porta</span><input className="field" value={porta} onChange={(e) => { setPorta(e.target.value); setErro(''); }} inputMode="numeric" spellCheck={false} /></label><button className="btn">Ligar</button></form>
        {erro && <p className="as-erro" role="alert">{erro}</p>}
        <p>Com essa porta aberta, outros programas deste computador também mexem nesse Chrome. Feche ele quando terminar.</p>
      </div>
    </details>
  );
}
