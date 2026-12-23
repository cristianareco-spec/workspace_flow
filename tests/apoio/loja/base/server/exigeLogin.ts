import type { NextFunction, Request, Response } from 'express';
import { banco } from './banco';

/** Só passa quem entrou. */
export async function exigeLogin(req: Request, res: Response, next: NextFunction) {
  const sessao = await banco.sessao.findUnique({ where: { chave: req.headers.authorization ?? '' } });
  if (!sessao) return res.status(401).json({ erro: 'Entre de novo para continuar.' });
  next();
}
