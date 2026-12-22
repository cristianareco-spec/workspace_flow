/**
 * O que se perde se um editor de código fechar agora: texto por salvar e programa rodando. O editor se registra aqui
 * e quem fecha o card ou a janela pergunta. Fica fora do editor para perguntar sem carregar o editor inteiro.
 */
type Editor = { /** Pasta que ele edita ("frota:id" é a cópia de um agente). */ root: string; porSalvar: () => string[]; /** Esquece o texto e para o que estiver rodando. */ largar: () => void };
export const EDITORES = new Map<string, Editor>();

/** Arquivos com texto por salvar nestes editores. */
export const porSalvar = (ids: Iterable<string>) => [...new Set(ids)].flatMap((id) => EDITORES.get(id)?.porSalvar() ?? []);
/** O mesmo, em qualquer editor aberto nesta pasta. */
export const porSalvarEm = (root: string) => [...new Set([...EDITORES.values()].filter((e) => e.root === root).flatMap((e) => e.porSalvar()))];
/** A cópia saiu do computador (tarefa juntada ou descartada): o que era dela não volta mais. */
export const esquecerCopias = (copias: ReadonlySet<string>) => { for (const [id, e] of EDITORES) if (e.root.startsWith('frota:') && !copias.has(e.root.slice(6))) { e.largar(); EDITORES.delete(id); } };
/** Pergunta só quando há o que perder. Com o sim, ou sem nada a perder, o editor esquece tudo e pode fechar. */
export function podeFechar(ids: Iterable<string>): boolean {
  const l = [...new Set(ids)], n = porSalvar(l).length;
  if (n && !window.confirm(n > 1 ? `Fechar sem salvar as alterações de ${n} arquivos?` : 'Fechar sem salvar as alterações?')) return false;
  for (const id of l) { EDITORES.get(id)?.largar(); EDITORES.delete(id); }
  return true;
}
