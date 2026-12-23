type Item = { nome: string; preco: number; quantidade: number };

export const somar = (itens: Item[]) => itens.reduce((s, i) => s + i.preco * i.quantidade, 0);
export function Total({ itens }: { itens: Item[] }) {
  return <p className="total">Total: {somar(itens).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>;
}
