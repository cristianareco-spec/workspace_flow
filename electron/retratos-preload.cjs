/**
 * Roda dentro da janela que tira os retratos das telas (electron/retratos.cjs), antes de qualquer script da página.
 *
 * A tela fotografada não pode abrir a caixa de impressão do sistema nem fechar a própria janela: a caixa apareceria na
 * frente da pessoa e seguraria a fila inteira, e a janela fechada deixaria a foto pela metade. Aqui as duas funções viram
 * um "nada", só nesta janela. No Editor de telas e nas janelas da Frota a página continua imprimindo e fechando como sempre.
 *
 * A página também não troca de endereço sem o app ver. Um <Navigate to="/logout"> não recarrega nada, e por isso não passa
 * pela guarda da janela: a tela de sair montaria e encerraria a sessão da pessoa. Aqui a página para e pergunta antes de
 * cada troca; se for para a tela de sair, o app fecha a janela com ela parada.
 */
const { contextBridge, ipcRenderer, webFrame } = require('electron');

const vai = (url) => {
  let pode = null; try { pode = ipcRenderer.sendSync('trama:retrato-vai', String(url).slice(0, 2000)); } catch { /* a janela já foi embora */ }
  // Não pode: a janela está fechando. A pergunta volta sem resposta um instante antes de o programa da página acabar, e
  // nesse instante ela ainda montaria a tela de sair. Por isso fica parada aqui até o fim.
  for (const t0 = Date.now(); pode !== 0 && Date.now() - t0 < 5000;) { /* parada */ }
};
const cala = (vai) => {
  const nada = () => undefined;
  for (const nome of ['print', 'close']) { try { Object.defineProperty(window, nome, { value: nada, writable: false, configurable: false }); } catch (e) { try { window[nome] = nada; } catch (e2) { /* fica como está */ } } }
  // o aviso do navegador para toda troca de endereço, antes de ela valer: pushState, replaceState e navigation.navigate
  try { if (vai) window.navigation.addEventListener('navigate', (e) => { if (e.destination.sameDocument) vai(e.destination.url); }); } catch { /* sem isto, vale a última trava da janela */ }
};
try { contextBridge.executeInMainWorld({ func: cala, args: [vai] }); } catch { try { void webFrame.executeJavaScript(`(${cala})()`); } catch { /* sem isto, o prazo da foto ainda protege a fila */ } }
