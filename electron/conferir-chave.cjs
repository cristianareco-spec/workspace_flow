/**
 * "Conectado" quer dizer que a ferramenta respondeu (0.41). A chave nova é gravada, uma leitura leve confere se ela
 * funciona e, se a ferramenta recusar ou não atender, volta a chave que estava antes. Nada fica guardado pela metade.
 */
const RECUSA = /não vale mais|venceu|recusou|não liberou/i;
async function conferirChave(nome, testar, desfazer) {
  try { return await testar(); } catch (e) {
    desfazer();
    const m = String(e?.message || e);
    throw new Error(RECUSA.test(m) ? `O ${nome} recusou essa chave. Confira se você copiou ela inteira e se ainda vale.` : m);
  }
}
const quantos = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
module.exports = { conferirChave, quantos };
