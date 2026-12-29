/**
 * As caixas de mensagem que um site abre (`alert`, `confirm`), no visual do trama (0.47.1).
 *
 * A do sistema não dizia de que site era, aparecia por cima do trama como se fosse dele e travava a janela inteira. Aqui a caixa diz o
 * site, cobre só a página dele, e a pessoa continua podendo trocar de aba e fechar. Site que insiste pergunta antes, e pode ser calado.
 *
 * A troca é no aviso interno que o Electron usa para pedir a caixa. Se uma versão nova dele não tiver mais esse aviso, vale a caixa do
 * sistema, com a trava contra repetição (`safeDialogs`, que toda página do navegador já leva).
 */
const { perguntar } = require('./pergunta-segura.cjs');
const { calada } = require('./retratos.cjs');
/** Depois de quantas caixas da mesma página o trama pergunta se ela pode mostrar mais uma. */
const CANSA = 2;

const nomeDo = (quadro) => { try { const u = new URL(quadro.origin === 'null' ? quadro.url : quadro.origin); return u.protocol === 'file:' ? 'Este arquivo' : u.host || 'Esta página'; } catch { return 'Esta página'; } };

/** `janela()`: onde a página está. `area()`: o pedaço dela na janela, ou null quando quem aparece é outra aba. */
function ligar(wc, { janela, area }) {
  if (!wc.listenerCount?.('-run-dialog')) return undefined;
  let vistas = 0, muda = false, desiste = new AbortController();
  const larga = () => { desiste.abort(); desiste = new AbortController(); };
  wc.removeAllListeners('-run-dialog');
  wc.on('did-navigate', () => { vistas = 0; muda = false; larga(); });
  wc.on('destroyed', larga); wc.on('-cancel-dialogs', larga);
  wc.on('-run-dialog', async (info, responde) => {
    const win = janela(), sinal = desiste.signal, site = nomeDo(info.frame);
    // a janela que ninguém vê não mostra nada, e `prompt()` o Electron não tem
    if (muda || calada(wc) || info.dialogType === 'prompt' || !win || win.isDestroyed()) { responde(false, ''); return; }
    const onde = { sinal, area, semResposta: null, icone: 'globe', fila: wc }, texto = String(info.messageText ?? '').slice(0, 1500); let sim = null;
    if (vistas++ >= CANSA) {
      sim = await perguntar({ ...onde, titulo: `${site} quer mostrar mais uma mensagem.`, detalhe: 'Este site está insistindo. Você pode calar as mensagens dele até a página mudar.', sim: 'Ver', nao: 'Calar', foco: 'nao' }, win);
      if (sim === false) muda = true;
    } else sim = true;
    if (sim) sim = await perguntar({ ...onde, titulo: `${site} diz:`, detalhe: texto, ...(info.dialogType === 'confirm' ? { sim: 'OK', nao: 'Cancelar', foco: 'sim' } : { aviso: true, sim: 'OK' }) }, win);
    if (!wc.isDestroyed() && (!sinal.aborted || muda)) responde(sim === true, '');
  });
  /** A aba vai fechar: a página que espera a resposta é solta, e não segura o fechamento. */
  return () => { muda = true; larga(); };
}

module.exports = { ligar };
