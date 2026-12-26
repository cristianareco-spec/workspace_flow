// Diz quem está dentro de cada terminal do trama, e encerra quem ficou. Só num Windows anterior ao 24H2 (ANTIGO, em caminhos.cjs).
//
//   terminal-quem.cjs [fechar] <número do programa de cada terminal...>
//
// Escreve uma linha por terminal, [número, [ele e quem mais está ali]], assim que sabe: se um deles demorar, a resposta dos outros
// já chegou. Quem está em outra janela não entra: um bloco de notas que a pessoa abriu pelo terminal pode ter texto por salvar. A
// biblioteca dos terminais (node-pty) faz a mesma pergunta, mas só depois de fechar o terminal, e num Windows antigo a resposta
// chega vazia.
//
// Com "fechar" ele também encerra quem encontrou, um instante depois de responder. Nesses Windows a ordem de fechar um terminal só
// volta quando todo mundo saiu dele, e enquanto isso o trama fica parado: quem encerra o programa que demora tem de ser outro.
//
// Roda à parte, com ELECTRON_RUN_AS_NODE: um programa só olha um terminal por vez, e para isso larga o dele.
const path = require('node:path');
const pacote = require.resolve(`@lydell/node-pty-win32-${process.arch}`, { paths: [path.dirname(require.resolve('@lydell/node-pty'))] });
const { getConsoleProcessList } = require(path.join(path.dirname(pacote), 'utils.js')).loadNativeModule('conpty_console_list').module;

const fechar = process.argv[2] === 'fechar', todos = [], DESPEDIDA = 150;
for (const pid of process.argv.slice(fechar ? 3 : 2).map(Number).filter((x) => x > 0)) {
  let dentro = []; try { dentro = getConsoleProcessList(pid).filter((x) => x !== process.pid); } catch { /* o programa já saiu */ }
  todos.push(...dentro); process.stdout.write(`${JSON.stringify([pid, dentro])}\n`);
}
if (fechar) setTimeout(() => { for (const x of todos) try { process.kill(x, 'SIGKILL'); } catch { /* já saiu */ } }, DESPEDIDA);
