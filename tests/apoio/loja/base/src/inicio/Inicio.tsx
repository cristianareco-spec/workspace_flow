import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { chama } from '../api';

type Pedido = { id: string; total: number; cliente: { nome: string } };

export function Inicio() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  useEffect(() => { chama('GET', '/api/pedidos').then(setPedidos); }, []);
  return (
    <main>
      <h1>Pedidos de hoje</h1>
      <ul>{pedidos.map((p) => <li key={p.id}><Link to={`/checkout/${p.id}`}>{p.cliente.nome}: {p.total}</Link></li>)}</ul>
    </main>
  );
}
