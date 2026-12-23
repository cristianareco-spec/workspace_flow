import { chama } from '../api';

/** Manda um código de seis números para o e-mail. */
export const pedirCodigo = (email: string) => chama('POST', '/api/codigo', { email });
