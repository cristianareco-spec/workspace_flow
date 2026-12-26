/**
 * A saída do trama (0.45). Ao fechar, ele se despede de cada programa que abriu, e no Windows uma dessas despedidas é uma
 * chamada do sistema que pode não voltar. O trama ficaria preso em segundo plano, sem janela, e não abriria de novo: só um
 * roda por vez. O vigia corre em outra linha do programa, porque a principal é a que trava. Quando ele age, o que é da
 * pessoa já está gravado (o "before-quit" grava antes de tudo).
 */
const { Worker } = require('node:worker_threads');
/** O mais demorado ao fechar é parar uma conferência no Windows: até 6 segundos. */
const PRAZO = 12_000;
function vigiarSaida(ms = PRAZO) {
  const w = new Worker(`setTimeout(() => process.kill(process.pid, 'SIGKILL'), ${Number(ms)})`, { eval: true });
  w.on('error', () => { /* sem vigia, a saída é como sempre foi */ }); w.unref(); return w;
}
module.exports = { vigiarSaida };
