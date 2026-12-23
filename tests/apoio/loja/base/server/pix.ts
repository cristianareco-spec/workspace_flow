/** Cria a cobrança no banco que recebe o Pix. */
export async function criarCobranca(total: number) {
  const r = await fetch('https://api.mercadopago.com/v1/payments', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.MERCADOPAGO_TOKEN}` },
    body: JSON.stringify({ transaction_amount: total, payment_method_id: 'pix' }),
  });
  return r.json();
}
