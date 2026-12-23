/** Toda conversa com o servidor passa por aqui. */
export async function chama(metodo: string, endereco: string, corpo?: unknown) {
  const r = await fetch(endereco, { method: metodo, headers: { 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
  if (!r.ok) throw new Error((await r.json()).erro ?? 'Não deu certo. Tente de novo.');
  return r.json();
}
