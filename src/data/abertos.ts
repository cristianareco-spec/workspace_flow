/**
 * Os endereços que a própria pessoa abriu numa tela ao vivo ou num card, desde que o trama abriu (0.47.1). "Resuma esta página"
 * é sobre o que ela já está vendo: para a trava, contam como os que ela escreveu. Só na memória, e só o endereço exato.
 */
const abertos = new Set<string>(), MAX = 300;
export function pessoaAbriu(url: string | undefined): void {
  if (!url || !/^https?:/i.test(url)) return;
  try { const h = new URL(url).href; abertos.delete(h); abertos.add(h); if (abertos.size > MAX) abertos.delete(abertos.values().next().value!); } catch { /* ainda sem endereço */ }
}
export const abertosPelaPessoa = (): string[] => [...abertos];
