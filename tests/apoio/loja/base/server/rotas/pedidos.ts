import { Router } from 'express';
import { banco } from '../banco';
import { exigeLogin } from '../exigeLogin';

export const pedidos = Router();
pedidos.use(exigeLogin);

pedidos.get('/', async (_req, res) => { res.json(await banco.pedido.findMany({ include: { cliente: true } })); });
pedidos.get('/:id', async (req, res) => { res.json(await banco.pedido.findUnique({ where: { id: req.params.id }, include: { itens: true } })); });
pedidos.post('/', async (req, res) => {
  const pedido = await banco.pedido.update({ where: { id: req.body.id }, data: { cep: req.body.cep, fechado: true } });
  await banco.item.updateMany({ where: { pedidoId: pedido.id }, data: { reservado: true } });
  res.json(pedido);
});
