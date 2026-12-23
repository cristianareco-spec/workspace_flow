import { Router } from 'express';
import { banco } from '../banco';
import { exigeLogin } from '../exigeLogin';

export const relatorio = Router();

relatorio.get('/mensal', exigeLogin, async (req, res) => {
  const pedidos = await banco.pedido.groupBy({ by: ['dia'], where: { mes: String(req.query.mes) }, _sum: { total: true }, _count: true });
  res.json(pedidos.map((p) => ({ dia: p.dia, pedidos: p._count, total: p._sum.total })));
});
