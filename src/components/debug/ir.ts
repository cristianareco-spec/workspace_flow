/** De outra parte do trama para o Debug (0.44): do projeto que está no ar, na aba Telas da Frota. Devolve o caminho; quem chamou navega. */
import { novoSistema } from '../../data/debug/sistema';
import { abrirDebug, guardarSistema, useDebug } from './corrida';

export const origemDe = (u: string) => { try { return new URL(u).origin; } catch { return ''; } };
/** O projeto entra na lista sozinho, com a pasta dele: é nela que o agente conserta. Se ele voltou em outra porta, é o mesmo sistema no endereço novo. */
export async function doProjeto(root: string, nome: string, url: string): Promise<string> {
  await abrirDebug(); const { erro, sistemas } = useDebug.getState(); if (erro) throw new Error(erro);
  const dele = sistemas.filter((s) => s.root === root), ja = dele.find((s) => origemDe(s.url) === origemDe(url)); if (ja) return `/debug?s=${ja.id}`;
  const s = await guardarSistema(dele[0] ? { ...dele[0], url } : novoSistema(url, { nome, root, ambiente: 'maquina' })); return s ? `/debug?s=${s.id}&entrar=1` : '';
}
