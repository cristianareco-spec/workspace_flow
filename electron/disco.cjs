/**
 * O disco do computador, para tudo o que o trama lê e grava fora dele mesmo: os projetos, as cópias dos agentes e os dados.
 *
 * Dentro do Electron, o fs comum trata um arquivo .asar como uma pasta. Basta perguntar o tamanho de um para ele ficar
 * aberto até o app fechar: no Windows, a pessoa não consegue mais apagar nem refazer o programa dela, e o trama não apaga
 * a cópia do agente. Os arquivos do próprio trama (que moram num .asar) continuam com o fs comum.
 */
const fs = (() => { try { return require('original-fs'); } catch { return require('node:fs'); } })(), path = require('node:path');

const OUTRA_VEZ = /^(?:EBUSY|EMFILE|ENFILE|ENOTEMPTY|EPERM)$/;
/**
 * Apaga uma pasta inteira sem esperar. No Electron para Windows, o rmSync comum para no primeiro arquivo só de leitura (o Git
 * grava os dele assim) e não sabe o que é um atalho de pasta. Aqui um atalho sai sozinho, e o que está do outro lado fica.
 * Um programa que está fechando ainda pode apagar e gravar ali: o que já sumiu está apagado, e o que sobrou sai na volta seguinte.
 */
function rmSync(alvo, o = {}) {
  if (!o.recursive) return fs.rmSync(alvo, o);
  let falha;
  const tira = (p) => {
    try { if (!fs.lstatSync(p).isDirectory()) { fs.unlinkSync(p); return; } for (const f of fs.readdirSync(p)) tira(path.join(p, f)); fs.rmdirSync(p); } catch (e) { if (e.code !== 'ENOENT') falha ??= e; }
  };
  try { fs.lstatSync(alvo); } catch (e) { if (e.code === 'ENOENT' && o.force) return undefined; throw e; }
  for (let i = 1; ; i++) {
    falha = undefined; tira(alvo); if (!falha) return undefined;
    if (i > (o.maxRetries ?? 0) || !OUTRA_VEZ.test(falha.code)) throw falha;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, i * (o.retryDelay ?? 100));
  }
}
module.exports = Object.assign(Object.create(fs), { rmSync });
