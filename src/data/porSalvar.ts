/**
 * O que se perde se um editor de código fechar agora: texto por salvar e programa rodando. O editor se registra aqui
 * e quem fecha o card ou a janela pergunta. Fica fora do editor para perguntar sem carregar o editor inteiro.
 */
import { perguntar } from './pergunta';

type Editor = { /** Pasta que ele edita ("frota:id" é a cópia de um agente). */ root: string; porSalvar: () => string[]; /** Esquece o texto e para o que estiver rodando. */ largar: () => void; /** Sem texto por salvar ainda pode haver o que perder: a pergunta a fazer, ou vazio. */ pergunta?: () => string };
export const EDITORES = new Map<string, Editor>();

/** Arquivos com texto por salvar nestes editores. */
export const porSalvar = (ids: Iterable<string>) => [...new Set(ids)].flatMap((id) => EDITORES.get(id)?.porSalvar() ?? []);
/** O mesmo, em qualquer editor aberto nesta pasta. */
export const porSalvarEm = (root: string) => [...new Set([...EDITORES.values()].filter((e) => e.root === root).flatMap((e) => e.porSalvar()))];
/** A cópia saiu do computador (tarefa juntada ou descartada): o que era dela não volta mais. */
export const esquecerCopias = (copias: ReadonlySet<string>) => { for (const [id, e] of EDITORES) if (e.root.startsWith('frota:') && !copias.has(e.root.slice(6))) { e.largar(); EDITORES.delete(id); } };
const PERGUNTANDO = new Set<string>();
/** Pergunta só quando há o que perder (no visual do trama, por isso espera). Com o sim, ou sem nada a perder, o editor esquece tudo e pode fechar. */
export async function podeFechar(ids: Iterable<string>): Promise<boolean> {
  const l = [...new Set(ids)], chave = [...l].sort().join('\n');
  // clique duplo no X: a pergunta já está na tela, o segundo pedido não abre outra
  if (PERGUNTANDO.has(chave)) return false;
  PERGUNTANDO.add(chave);
  try { return await perguntarEFechar(l); } finally { PERGUNTANDO.delete(chave); }
}
async function perguntarEFechar(l: string[]): Promise<boolean> {
  const arquivos = porSalvar(l), n = arquivos.length, outra = n ? '' : l.map((id) => EDITORES.get(id)?.pergunta?.() ?? '').find(Boolean);
  if (n) {
    const nomes = [...new Set(arquivos.map((a) => a.split(/[\\/]/).pop() || a))], mostra = nomes.slice(0, 3).join(', ') + (nomes.length > 3 ? ` e mais ${nomes.length - 3}` : '');
    if (!(await perguntar({ titulo: n > 1 ? `Fechar sem salvar as alterações de ${n} arquivos?` : 'Fechar sem salvar as alterações?', detalhe: `O que você mudou em ${mostra} se perde.`, botao: 'Fechar sem salvar', perigo: true }))) return false;
  } else if (outra && !(await perguntar({ titulo: outra, detalhe: 'O que você mexeu na tela se perde.', botao: 'Fechar', perigo: true }))) return false;
  for (const id of l) { EDITORES.get(id)?.largar(); EDITORES.delete(id); }
  return true;
}
