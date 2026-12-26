'use strict';
/**
 * As janelas que ninguém vê: a câmera dos retratos, o Debug e as que leem uma página para a IA.
 *
 * O Electron faz a janela nascer do tamanho da área livre do monitor quando ela pede mais que isso. Num notebook de 1366×768, ou com
 * o zoom do Windows em 125%, a foto saía cortada, e o site mostrava o desenho de tela menor. Como ninguém vê esta janela, ela não
 * precisa caber em monitor nenhum: fica do tamanho que o trama pediu.
 */
function noTamanho(w, larg, alt) {
  // no Windows, a janela com moldura só passa do tamanho do monitor quando ela mesma diz até onde vai
  w.setMaximumSize(10_000, 10_000); w.setContentSize(larg, alt); return w;
}
module.exports = { noTamanho };
