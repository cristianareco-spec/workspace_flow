import express from 'express';
import { clientes } from './rotas/clientes';
import { entrada } from './rotas/entrada';
import { pagamentos } from './rotas/pagamentos';
import { pedidos } from './rotas/pedidos';
import { relatorio } from './rotas/relatorio';
import './diario';

const app = express();
app.use(express.json());
app.use('/api', entrada);
app.use('/api/clientes', clientes);
app.use('/api/pedidos', pedidos);
app.use('/api/pagamentos', pagamentos);
app.use('/api/relatorio', relatorio);
app.listen(3000);
