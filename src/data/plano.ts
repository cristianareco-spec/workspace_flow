import { create } from 'zustand';
import { config } from '../config';
import { assinaturaDaLicenca, lerLicenca, type LeituraLicenca } from './licenca';
import { CHAVE_PUBLICA_LICENCA } from './licencaPublica';
import { COBRANCA_LIGADA } from './pagamento';
import { definirAssinatura, OFERTA } from './planos';
import { useTrama } from './store';
import { desktop } from '../platform';

/**
 * Quem confirma o plano enquanto não há servidor (0.41): a licença assinada, conferida no próprio
 * computador. Os planos, preços e textos ficam em planos.ts; aqui só se decide qual está valendo.
 *
 * Com a cobrança desligada nada disto entra em jogo: todo mundo segue no plano padrão, liberado.
 */
const chaveTeste = (() => { try { const v = desktop?.licencaChaveTeste?.(); return typeof v === 'string' ? v : ''; } catch { return ''; } })();
/** A chave que confere as licenças: a do app; rodando do código, a de teste quando houver. */
export const CHAVE_LICENCA = CHAVE_PUBLICA_LICENCA || chaveTeste;
/** A trava vale? Só com a cobrança ligada (ou no teste rodando do código). Na demonstração do navegador, nunca. */
export const COBRANCA_ATIVA = !config.demo && (COBRANCA_LIGADA || !!chaveTeste);
/** "Meu plano" aparece em Ajustes? Com a cobrança ligada, sempre: também no navegador, onde nada trava. */
export const MOSTRA_PLANO = COBRANCA_LIGADA || COBRANCA_ATIVA;

export const useLicenca = create<{ leitura: LeituraLicenca | null }>(() => ({ leitura: null }));

let ultima = '';
async function conferir(texto?: string) {
  ultima = texto ?? '';
  const leitura = texto ? await lerLicenca(texto, CHAVE_LICENCA) : null;
  if (ultima !== (texto ?? '')) return;
  useLicenca.setState({ leitura });
  definirAssinatura(assinaturaDaLicenca(leitura, OFERTA.mostrarGratis));
}
if (COBRANCA_ATIVA) {
  void conferir(useTrama.getState().licenca);
  useTrama.subscribe((s, antes) => { if (s.licenca !== antes.licenca) void conferir(s.licenca); });
  // Licença com data para de valer quando vence, mesmo com o app aberto. Sem licença não há o que conferir:
  // o plano pode ter vindo do servidor de cobrança, e esta conferência não pode apagar.
  window.setInterval(() => { const l = useTrama.getState().licenca; if (l) void conferir(l); }, 60 * 60 * 1000);
}
