/**
 * Agentes em dia na tela (0.41): o que o cartão mostra, o que a pessoa já viu e o pedido de atualizar. As regras estão em
 * versoes.ts. Quem procura versão nova e troca o programa é o computador (electron/versoes.cjs e electron/preparo.cjs).
 */
import { create } from 'zustand';
import { desktop } from '../platform';
import type { Programa, ProgramaId } from './preparo';
import { atualizarProgramas, usePreparo } from './preparoStore';
import { CHAVE_EM_DIA, deveAnunciar, guardarVistas, itensDe, juntarVistas, lerVistas, porAvisar, tirarVistas, type Item, type Vistas } from './versoes';

type Loja = { /** O que está no cartão. Vazio = sem cartão. */ itens: Item[]; /** A pessoa guardou o andamento: o cartão volta no fim, com o resultado. */ guardado: boolean };
export const useEmDia = create<Loja>(() => ({ itens: [], guardado: false }));
const { setState: por, getState: ver } = useEmDia, lista = () => usePreparo.getState().lista;

const vistas = () => { try { return lerVistas(localStorage.getItem(CHAVE_EM_DIA)); } catch { return {}; } };
const lembrar = (v: Vistas) => { try { localStorage.setItem(CHAVE_EM_DIA, guardarVistas(v)); } catch { /* sem armazenamento: vale até fechar */ } };
export const marcarVistas = (itens: Item[]) => lembrar(juntarVistas(vistas(), itens));

/** Pergunta às fontes oficiais. O motor cuida de ser no máximo uma vez por dia, e só pelos agentes instalados. */
export const procurarVersoes = async () => { const l = await desktop?.preparo?.novidades().catch(() => null); if (l) usePreparo.setState({ lista: l }); };
export const temAviso = (l: Programa[]) => deveAnunciar(l, vistas());
export const anunciar = () => por({ itens: itensDe(porAvisar(lista(), vistas())), guardado: false });
/** "Agora não", ou a pessoa viu na janela Preparar os agentes: só volta quando sair a próxima versão. */
export const dispensar = (tudo = false) => { marcarVistas([...ver().itens, ...(tudo ? itensDe(lista()) : [])]); por({ itens: [], guardado: false }); };
export const guardar = () => por({ guardado: true });

/** A pessoa mandou atualizar, pelo cartão ou pela janela. O cartão conta o andamento dos dois jeitos. */
export async function atualizarAgentes(ids: ProgramaId[]) {
  const meus = itensDe(lista().filter((p) => ids.includes(p.id))), novo = (i: Item) => meus.find((x) => x.id === i.id);
  marcarVistas(meus);
  await atualizarProgramas(ids);
  // a pessoa disse sim, e o ocupado ficou para trás: se ela não fechar o cartão, o aviso dele volta quando ele estiver livre
  lembrar(tirarVistas(vistas(), lista().filter((p) => ids.includes(p.id) && p.nova && p.ocupado).map((p) => p.id)));
  // só com a resposta: antes dela, com a janela aberta, pareceria que nada está andando, e o cartão se despediria
  por((s) => ({ guardado: false, itens: [...s.itens.map((i) => novo(i) ?? i), ...meus.filter((i) => !s.itens.some((x) => x.id === i.id))] }));
}

const trocando = (p: Programa) => !!p.fila || (p.rodando?.acao === 'atualizar' && p.rodando.saiu === undefined);
/** Um agente está sendo trocado, ou na fila: reiniciar o trama agora deixaria a instalação pela metade. */
export const useAtualizandoAgentes = () => usePreparo((s) => s.lista.some(trocando));
