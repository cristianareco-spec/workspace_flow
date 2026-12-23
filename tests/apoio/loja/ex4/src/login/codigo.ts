import { chama } from '../api';

/** Manda um código de seis números para o e-mail. */
export const pedirCodigo = (email: string) => chama('POST', '/api/codigo', { email });
/** Confere o código e já entra. */
export const conferirCodigo = (email: string, numero: string) => chama('POST', '/api/codigo/conferir', { email, numero });
