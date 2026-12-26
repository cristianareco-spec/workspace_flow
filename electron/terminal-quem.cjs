// Diz quem está dentro de cada terminal do trama. Só num Windows anterior ao 24H2 (ANTIGO, em caminhos.cjs).
//
// Recebe o número do programa de cada terminal e escreve { número: [ele e quem mais está ali] }. Quem está em outra janela não
// entra: um bloco de notas que a pessoa abriu pelo terminal pode ter texto por salvar. A biblioteca dos terminais (node-pty) faz
// a mesma pergunta, mas só depois de fechar o terminal, e num Windows antigo a resposta chega vazia.
//
// Roda à parte, com ELECTRON_RUN_AS_NODE: um programa só olha um terminal por vez, e para isso larga o dele.
const path = require('node:path');
const pacote = require.resolve(`@lydell/node-pty-win32-${process.arch}`, { paths: [path.dirname(require.resolve('@lydell/node-pty'))] });
const { getConsoleProcessList } = require(path.join(path.dirname(pacote), 'utils.js')).loadNativeModule('conpty_console_list').module;

const quem = {};
for (const pid of process.argv.slice(2).map(Number).filter((x) => x > 0)) {
  try { quem[pid] = getConsoleProcessList(pid).filter((x) => x !== process.pid); } catch { quem[pid] = []; /* o programa já saiu */ }
}
process.stdout.write(JSON.stringify(quem));
