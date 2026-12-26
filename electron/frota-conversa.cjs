/**
 * Frota (0.41): a conversa de cada tarefa, guardada pelo trama.
 *
 * Cada programa de agente guarda a conversa do seu jeito, e ela fica para trás quando a tarefa passa para outro. Esta é a
 * do trama: uma linha por fala, num arquivo por tarefa que só cresce. Fechar o app, trocar de agente e juntar ao projeto
 * não apagam nada; tirar a tarefa do quadro apaga. Só a pessoa deste computador lê o arquivo, e ele não sai daqui.
 *   { em, de: 'voce', texto }
 *   { em, de: 'agente', quem, texto, passos: [{ tipo, alvo, vezes?, ok?, negado? }], fim: 'terminou'|'segue'|'falhou'|'interrompeu'|'caiu', motivo? }
 *     ("segue": ele encerrou a própria vez, e os ajudantes continuam)
 *   { em, de: 'agente', quem, texto, tarde: true }   a resposta que chegou depois do fim da vez
 *   { em, de: 'trama', oque: 'passou', quem }
 */
const fs = require('./disco.cjs');
const path = require('node:path');

const MAX_FALA = 12_000, MAX_LER = 3 * 1024 * 1024, MAX_FALAS = 300;
const ID = /^[a-f0-9]{8}$/;
const curto = (x) => { const s = String(x ?? '').trim(); return s.length > MAX_FALA ? s.slice(0, MAX_FALA) + '…' : s; };

function criarConversas(pasta) {
  const arq = (id) => { if (!ID.test(id)) throw new Error('Tarefa inválida.'); return path.join(pasta, `${id}.jsonl`); };
  const tem = (id) => fs.existsSync(arq(id));
  /** Escreve no fim. A quebra vem antes: se a linha anterior foi cortada (o computador desligou), esta não se mistura. */
  function falar(id, f) {
    try {
      fs.mkdirSync(pasta, { recursive: true, mode: 0o700 });
      fs.appendFileSync(arq(id), '\n' + JSON.stringify({ ...f, texto: curto(f.texto), ...(f.motivo ? { motivo: curto(f.motivo) } : {}) }), { mode: 0o600 });
      return true;
    } catch { return false; } // disco cheio ou protegido: a tarefa continua, só a conversa perde uma fala
  }
  /** As últimas falas, na ordem. Linha ilegível é pulada, e a resposta atrasada entra na vez a que pertence. */
  function ler(id) {
    let s = '';
    try {
      const f = arq(id), { size } = fs.statSync(f), b = Buffer.alloc(Math.min(size, MAX_LER)), fd = fs.openSync(f, 'r');
      try { fs.readSync(fd, b, 0, b.length, size - b.length); } finally { fs.closeSync(fd); }
      s = b.toString('utf8');
    } catch { return []; }
    const l = [];
    for (const linha of s.split('\n')) {
      let f; try { f = JSON.parse(linha); } catch { continue; }
      if (!f || typeof f !== 'object' || !Number.isFinite(f.em) || !/^(?:voce|agente|trama)$/.test(f.de)) continue;
      const { tarde, ...x } = { ...f, texto: typeof f.texto === 'string' ? f.texto : '' };
      if (x.de === 'agente') x.passos = Array.isArray(x.passos) ? x.passos.filter((p) => p && typeof p.tipo === 'string').map((p) => ({ ...p, alvo: String(p.alvo ?? '') })) : [];
      const u = tarde ? l.findLast((y) => y.de === 'agente') : null;
      if (tarde && u?.de === 'agente' && u.quem === x.quem && !u.texto) { u.texto = x.texto; continue; }
      l.push(tarde ? { ...x, fim: 'terminou' } : x);
    }
    return l.slice(-MAX_FALAS);
  }
  const esquecer = (id) => { try { fs.rmSync(arq(id), { force: true }); } catch { /* outro programa segura: fica sem uso */ } };
  return { tem, falar, ler, esquecer };
}
module.exports = { criarConversas };
