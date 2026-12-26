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
 */
function rmSync(alvo, o = {}) {
  if (!o.recursive) return fs.rmSync(alvo, o);
  const vez = (faz) => { for (let i = 1; ; i++) try { return faz(); } catch (e) { if (e.code === 'ENOENT') return undefined; if (i > (o.maxRetries ?? 0) || !OUTRA_VEZ.test(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, i * (o.retryDelay ?? 100)); } };
  const tira = (p) => { if (!fs.lstatSync(p).isDirectory()) return vez(() => fs.unlinkSync(p)); for (const f of fs.readdirSync(p)) tira(path.join(p, f)); return vez(() => fs.rmdirSync(p)); };
  try { fs.lstatSync(alvo); } catch (e) { if (e.code === 'ENOENT' && o.force) return undefined; throw e; }
  return tira(alvo);
}
module.exports = Object.assign(Object.create(fs), { rmSync });
