import { chama } from '../api';

export type Linha = { dia: string; pedidos: number; total: number };

export const lerMes = (mes: string): Promise<Linha[]> => chama('GET', `/api/relatorio/mensal?mes=${mes}`);

export type Cliente = { id: string; nome: string };

/** Os nomes que entram no PDF. */
export const lerClientes = (): Promise<Cliente[]> => chama('GET', '/api/clientes');
