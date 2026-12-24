/**
 * Roda dentro da janela que tira os retratos das telas (electron/retratos.cjs), antes de qualquer script da página.
 *
 * A tela fotografada não pode abrir a caixa de impressão do sistema nem fechar a própria janela: a caixa apareceria na
 * frente da pessoa e seguraria a fila inteira, e a janela fechada deixaria a foto pela metade. Aqui as duas funções viram
 * um "nada", só nesta janela. No Editor de telas e nas janelas da Frota a página continua imprimindo e fechando como sempre.
 */
const { contextBridge, webFrame } = require('electron');

const cala = () => {
  const nada = () => undefined;
  for (const nome of ['print', 'close']) { try { Object.defineProperty(window, nome, { value: nada, writable: false, configurable: false }); } catch (e) { try { window[nome] = nada; } catch (e2) { /* fica como está */ } } }
};
try { contextBridge.executeInMainWorld({ func: cala }); } catch { try { void webFrame.executeJavaScript(`(${cala})()`); } catch { /* sem isto, o prazo da foto ainda protege a fila */ } }
