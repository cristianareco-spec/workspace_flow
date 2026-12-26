// Fecha o que está rodando dentro de terminais do trama. Só num Windows anterior ao 24H2 (ANTIGO, em caminhos.cjs).
//
// Recebe o número do programa de cada terminal, pergunta ao Windows quem mais está naquele terminal e fecha todos. Quem está em
// outra janela continua aberto: um bloco de notas que a pessoa abriu pelo terminal pode ter texto por salvar. A biblioteca dos
// terminais (node-pty) faz a mesma pergunta, mas fecha o terminal sem esperar a resposta, e num Windows antigo ela chega vazia.
//
// Roda à parte, com ELECTRON_RUN_AS_NODE: um programa só olha um terminal por vez, e para isso larga o dele.
const path = require('node:path');
const pacote = require.resolve(`@lydell/node-pty-win32-${process.arch}`, { paths: [path.dirname(require.resolve('@lydell/node-pty'))] });
const { getConsoleProcessList: quemEsta } = require(path.join(path.dirname(pacote), 'utils.js')).loadNativeModule('conpty_console_list').module;

for (const pid of process.argv.slice(2).map(Number).filter((x) => x > 0)) {
  let quem = []; try { quem = quemEsta(pid); } catch { /* o programa já saiu */ }
  for (const p of new Set([pid, ...quem])) if (p !== process.pid) try { process.kill(p, 'SIGKILL'); } catch { /* já saiu */ }
}
