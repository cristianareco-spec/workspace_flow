import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export const mandar = (para: string, assunto: string, texto: string) => resend.emails.send({ from: 'loja@loja.exemplo', to: para, subject: assunto, text: texto });
