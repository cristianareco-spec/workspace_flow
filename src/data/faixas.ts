/**
 * O que uma página de dentro do trama (Tela ao vivo, cartão, gaveta) precisa contar para a pessoa (0.45): o Google recusou a
 * entrada, ou o site quis abrir outra janela sem ninguém clicar. Só as regras e as frases; quem desenha é o FaixaNavegador.
 */
/** `id`: o número da página. `site`: há uma página do site por trás da entrada do Google. `volta`: dá para voltar a ela daqui. */
export type AvisoDePagina = { id: number; tipo: 'recusa' | 'janela' | 'mudou' | 'link'; site?: boolean; volta?: boolean; host?: string; url?: string };
export type FaixaDePagina = { tipo: 'recusa'; site: boolean; volta: boolean } | { tipo: 'janela'; host: string };
export type AcaoDaFaixa = 'fora' | 'voltar' | 'abrir';
type Faixas = Record<number, FaixaDePagina>;

/** Tira a faixa de uma página: ela mudou de endereço, ou a pessoa fechou o aviso. */
export const semFaixa = (faixas: Faixas, id: number): Faixas => { if (!(id in faixas)) return faixas; const { [id]: _fora, ...resto } = faixas; return resto; };
/** As faixas depois de um aviso. Vale uma por página, a mais nova. */
export function depoisDoAviso(faixas: Faixas, a: AvisoDePagina): Faixas {
  if (a.tipo === 'mudou') return semFaixa(faixas, a.id);
  if (a.tipo === 'recusa') return { ...faixas, [a.id]: { tipo: 'recusa', site: !!a.site, volta: !!a.volta } };
  if (a.tipo === 'janela' && a.host) return { ...faixas, [a.id]: { tipo: 'janela', host: a.host } };
  return faixas;
}
/** O que a faixa diz e o que ela oferece. O primeiro botão é o caminho mais curto. `aqui`: a entrada só serve se for feita aqui dentro (Debug). */
export function dizerFaixa(f: FaixaDePagina, aqui = false): { titulo: string; texto: string; botoes: { acao: AcaoDaFaixa; nome: string }[] } {
  if (f.tipo === 'janela') return { titulo: 'Este site quis abrir outra janela.', texto: `Ela é de ${f.host}.`, botoes: [{ acao: 'abrir', nome: 'Abrir a janela' }] };
  const titulo = 'O Google não aceitou entrar por aqui.', volta = f.volta ? [{ acao: 'voltar' as const, nome: 'Voltar ao site' }] : [], fora = { acao: 'fora' as const, nome: 'Abrir no navegador do computador' };
  if (aqui) return { titulo, texto: 'Entre com e-mail e senha, ou com outra conta.', botoes: volta };
  return f.site
    ? { titulo, texto: 'Entre com e-mail ou outra conta, ou use o navegador do computador.', botoes: [...volta, fora] }
    : { titulo, texto: 'Use o navegador do computador. Arquivo do Google com link aberto continua aparecendo no quadro.', botoes: [fora] };
}
