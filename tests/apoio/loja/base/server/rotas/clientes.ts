import { Router } from 'express';
import { banco } from '../banco';
import { exigeLogin } from '../exigeLogin';

export const clientes = Router();
clientes.use(exigeLogin);

clientes.get('/', async (_req, res) => { res.json(await banco.cliente.findMany({ orderBy: { nome: 'asc' } })); });
clientes.post('/', async (req, res) => { res.json(await banco.cliente.create({ data: req.body })); });
