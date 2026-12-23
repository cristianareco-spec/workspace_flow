import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { chama } from '../api';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';
import { Pix } from './Pix';
import { somar, Total } from './Total';
import './checkout.css';

export function Checkout() {
  const { id } = useParams();
  const [pedido, setPedido] = useState<{ itens: { nome: string; preco: number; quantidade: number }[] }>();
  const [cep, setCep] = useState('');
  useEffect(() => { chama('GET', `/api/pedidos/${id}`).then(setPedido); }, [id]);

  const fechar = () => chama('POST', '/api/pedidos', { id, cep });
  return (
    <main className="checkout">
      <h1>Fechar o pedido</h1>
      {pedido && <Total itens={pedido.itens} />}
      <Campo nome="CEP" value={cep} onChange={(e) => setCep(e.target.value)} />
      {pedido && id && <Pix pedido={id} total={somar(pedido.itens)} aoPagar={fechar} />}
    </main>
  );
}
