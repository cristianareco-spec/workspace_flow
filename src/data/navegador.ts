/**
 * O navegador do trama visto do lado de cá (0.46): as abas abertas, para o botão Navegador, e os sites que já moram nos quadros, para a
 * página inicial dele. De cada aba chega o nome, o site e o ícone. O endereço inteiro, que pode levar uma chave, fica no navegador.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { desktop, type AbaNavegador } from '../platform';
import { podeVer, roleOf } from './account';
import { sitesDosEspacos } from './sitesDosEspacos';
import { useTrama } from './store';

export const useAbasNavegador = create<{ abas: AbaNavegador[] }>(() => ({ abas: [] }));
/** Uma resposta vazia vale como nenhuma aba: o botão mora na tela de início, e ela não pode cair por causa dele. */
const guarda = (l: unknown) => useAbasNavegador.setState({ abas: Array.isArray(l) ? l as AbaNavegador[] : [] });

/** O espaço aberto agora, pelo endereço da tela. */
const espacoAberto = () => /\/espacos\/([^/?#]+)/.exec(location.hash)?.[1];

/** Liga as duas pontas, uma vez, na raiz do app: a página inicial pode ser aberta de qualquer tela. */
export function useNavegadorDoTrama() {
  useEffect(() => { let vivo = true; void desktop?.browser.abas?.().then((l) => { if (vivo) guarda(l); }, () => {}); const sai = desktop?.browser.onAbas?.(guarda); return () => { vivo = false; sai?.(); }; }, []);
  useEffect(() => desktop?.browser.onPedeSites?.(() => {
    const s = useTrama.getState(), r = roleOf(s.me, s);
    desktop!.browser.sites?.(s.signedOut ? [] : sitesDosEspacos(s.spaces.filter((e) => podeVer(e, s.me, r)), s.boards, espacoAberto()));
  }), []);
}
