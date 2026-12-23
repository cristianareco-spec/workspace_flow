import { useEffect, useState } from 'react';
import { chama } from '../api';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';

type Pagamento = { id: string; codigo: string; pago: boolean };

/** Gera o código, mostra para copiar e espera o pagamento cair. */
export function Pix({ pedido, total, aoPagar }: { pedido: string; total: number; aoPagar: () => void }) {
  const [pix, setPix] = useState<Pagamento>();
  const gerar = async () => setPix(await chama('POST', '/api/pagamentos/pix', { pedido, total }));

  useEffect(() => {
    if (!pix || pix.pago) return;
    const relogio = window.setInterval(async () => {
      const agora: Pagamento = await chama('GET', `/api/pagamentos/${pix.id}`);
      if (agora.pago) { setPix(agora); aoPagar(); }
    }, 3000);
    return () => window.clearInterval(relogio);
  }, [pix, aoPagar]);

  if (!pix) return <Botao forte onClick={gerar}>Pagar com Pix</Botao>;
  return (
    <section className="pix">
      <Campo nome="Copie e cole no seu banco" value={pix.codigo} copiar readOnly />
      <p>{pix.pago ? 'Pagamento recebido.' : 'Esperando o pagamento.'}</p>
    </section>
  );
}
