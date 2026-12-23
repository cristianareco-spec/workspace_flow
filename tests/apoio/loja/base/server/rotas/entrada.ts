import { Router } from 'express';
import { banco } from '../banco';
import { mandar } from '../email';
import { exigeLogin } from '../exigeLogin';
import { confere } from '../senha';

export const entrada = Router();

entrada.get('/eu', exigeLogin, async (req, res) => { res.json(await banco.usuario.findFirst({ where: { sessoes: { some: { chave: req.headers.authorization } } } })); });
entrada.post('/entrar', async (req, res) => {
  const usuario = await banco.usuario.findUnique({ where: { email: req.body.email } });
  if (!usuario || !confere(req.body.senha, usuario.senha)) return res.status(401).json({ erro: 'E-mail ou senha não conferem.' });
  res.json(await banco.sessao.create({ data: { usuarioId: usuario.id } }));
});
entrada.post('/codigo', async (req, res) => {
  const codigo = await banco.codigo.create({ data: { email: req.body.email } });
  await mandar(req.body.email, 'Seu código para entrar', codigo.numero);
  res.json({ ok: true });
});
entrada.post('/codigo/conferir', async (req, res) => {
  const codigo = await banco.codigo.findFirst({ where: { email: req.body.email, numero: req.body.numero } });
  if (!codigo) return res.status(401).json({ erro: 'Este código não confere.' });
  res.json(await banco.sessao.create({ data: { usuario: { connect: { email: codigo.email } } } }));
});
entrada.post('/sair', async (req, res) => { await banco.sessao.delete({ where: { chave: req.headers.authorization } }); res.json({ ok: true }); });
