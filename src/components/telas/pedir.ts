/** O que só a IA sabe escrever vai para um agente da Frota, com o lugar do código e os valores já prontos (0.42). */
import { useCallback, useContext } from 'react';
import { frotaReal } from '../../data/frotaStore';
import { mandar } from '../frota/acoes';
import { CenaCtx } from '../frota/Nos';
import { notify } from '../Notice';

/** Num projeto, abre a tarefa nova com o pedido escrito. Na cópia de um agente, o recado vai para ele mesmo. */
export function usePedir(root: string) {
  const { nova, lista } = useContext(CenaCtx);
  return useCallback((texto: string) => {
    if (!frotaReal) { notify('Os agentes trabalham no app para computador. Aqui na web é o exemplo.', 'info'); return; }
    if (!root.startsWith('frota:')) { nova({ root, pedido: texto, chave: `telas:${Date.now().toString(36)}` }); return; }
    const t = lista.find((x) => x.id === root.slice(6)); if (!t || t.juntada) { notify('Esta tarefa já foi para o projeto. Abra as Telas do projeto para continuar.', 'info'); return; }
    if (t.atividade !== 'parado') { notify('O agente ainda está trabalhando nesta cópia. Mande quando ele parar.', 'info'); return; }
    void mandar(t, texto);
  }, [root, nova, lista]);
}
