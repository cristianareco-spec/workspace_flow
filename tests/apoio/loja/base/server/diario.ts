import cron from 'node-cron';
import { banco } from './banco';
import { mandar } from './email';

cron.schedule('0 8 * * *', async () => {
  const pedidos = await banco.pedido.findMany({ where: { enviado: false } });
  await mandar('equipe@loja.exemplo', 'Pedidos para enviar hoje', `São ${pedidos.length}.`);
});
