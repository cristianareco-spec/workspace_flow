/** O que este projeto deixa rodar sem perguntar (0.41), com um x para voltar a perguntar. Lista vazia não aparece. */
import { useEffect, useState } from 'react';
import { desktop } from '../../platform';
import { fraseDoErro } from '../../data/voz';
import { notifyErro } from '../Notice';
import { Icon } from '../ui';
import { Titulo } from '../Titulo';

/** `marca`: muda quando a lista pode ter mudado (a pessoa respondeu um pedido, por exemplo). */
export function SemPerguntar({ raiz, marca }: { raiz: string; marca?: unknown }) {
  const [l, setL] = useState<string[]>([]);
  useEffect(() => {
    let vale = true; setL([]);
    if (raiz) desktop?.frota?.liberados?.(raiz).then((x) => { if (vale) setL(x); }, () => {});
    return () => { vale = false; };
  }, [raiz, marca]);
  if (!l.length) return null;
  const tirar = (cmd: string) => desktop?.frota?.tirarLiberado(raiz, cmd).then(setL, (e) => notifyErro(fraseDoErro(e, 'tirar da lista')));
  return (
    <section className="fr-sem"><Titulo tom="atencao" icone="unlock" dica="Se o package.json ou o Makefile mudar, ele pergunta de novo.">Este projeto roda sem perguntar</Titulo>
      <ul>{l.map((cmd) => <li key={cmd}><code>{cmd}</code><button type="button" onClick={() => void tirar(cmd)} title="Voltar a perguntar" aria-label={`Voltar a perguntar antes de ${cmd}`}><Icon name="x" size={12} /></button></li>)}</ul>
    </section>
  );
}
