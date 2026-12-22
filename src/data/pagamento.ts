import type { Assinatura, PlanoId } from './planos';

/** Mude para true quando a cobrança funcionar de verdade: aí "Meu plano" aparece em Ajustes. */
export const COBRANCA_LIGADA: boolean = false;

/**
 * PONTO DE LIGAÇÃO com o meio de pagamento. Enquanto não houver um servidor de cobrança, só avisa.
 * Troque o corpo por: 1) pedir ao servidor o link do checkout, 2) abrir o link no navegador,
 * 3) esperar o servidor confirmar que foi pago, 4) devolver a assinatura.
 * Nunca libere o plano só porque o checkout abriu: quem confirma é o servidor.
 */
export async function assinarPlano(_plano: PlanoId): Promise<Assinatura> {
  throw new Error('A cobrança ainda não está ligada neste aplicativo.');
}
