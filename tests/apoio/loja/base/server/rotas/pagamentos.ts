import { Router } from 'express';
import { banco } from '../banco';
import { exigeLogin } from '../exigeLogin';
import { criarCobranca } from '../pix';

export const pagamentos = Router();

pagamentos.post('/pix', exigeLogin, async (req, res) => {
  const cobranca = await criarCobranca(req.body.total);
  res.json(await banco.pagamento.create({ data: { pedidoId: req.body.pedido, codigo: cobranca.qr_code } }));
});
pagamentos.get('/:id', exigeLogin, async (req, res) => { res.json(await banco.pagamento.findUnique({ where: { id: req.params.id } })); });

/** O banco avisa aqui quando o Pix cai. */
pagamentos.post('/aviso', async (req, res) => {
  await banco.pagamento.update({ where: { codigo: req.body.codigo }, data: { pago: true } });
  res.json({ ok: true });
});
