import type { Cliente, Linha } from './dados';

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Monta a folha do mês e abre a janela de salvar do navegador. */
export function salvarPdf(mes: string, linhas: Linha[], clientes: Cliente[]) {
  const total = linhas.reduce((s, l) => s + Number(l.total), 0), folha = window.open('', '_blank');
  if (!folha) throw new Error('O navegador não deixou abrir a folha.');
  folha.document.title = `Relatório de ${mes}`;
  folha.document.body.innerText = [`Relatório de ${mes}`, `Total: ${reais(total)}`, `Clientes: ${clientes.length}`, ...linhas.map((l) => `${l.dia}  ${l.pedidos}  ${reais(Number(l.total))}`)].join('\n');
  folha.print();
}
