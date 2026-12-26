/**
 * O disco do computador, para tudo o que o trama lê e grava fora dele mesmo: os projetos, as cópias dos agentes e os dados.
 *
 * Dentro do Electron, o fs comum trata um arquivo .asar como uma pasta. Basta perguntar o tamanho de um para ele ficar
 * aberto até o app fechar: no Windows, a pessoa não consegue mais apagar nem refazer o programa dela, e o trama não apaga
 * a cópia do agente. Os arquivos do próprio trama (que moram num .asar) continuam com o fs comum.
 */
module.exports = (() => { try { return require('original-fs'); } catch { return require('node:fs'); } })();
