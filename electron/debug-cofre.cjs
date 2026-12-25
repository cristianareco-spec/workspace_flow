/**
 * O cofre do Debug (0.44): o que a visita achou, as fotos das telas e a entrada lembrada ficam cifrados neste computador.
 *
 * Cada arquivo é cifrado (AES-256-GCM) com uma chave sorteada aqui, e quem guarda essa chave é o sistema operacional, na
 * conta da pessoa. Copiar a pasta para outro computador não abre nada. Um arquivo trocado por outro, ou mexido, não abre.
 *
 * Sem a proteção do sistema operacional nada vai para o disco: fica na memória e some quando o trama fecha.
 * Não depende do Electron: quem liga é electron/debug.cjs, e o teste é tests/debug-cofre-0.44.mjs.
 */
const crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const fsp = fs.promises;

const CABECA = Buffer.from('trama-debug-1\n'), NOME = /^[a-z0-9][a-z0-9-]{0,79}(\/[a-z0-9][a-z0-9-]{0,79})?$/i;

/** `os`: quem guarda a chave (`pode()`, `cifra(texto)`, `decifra(bytes)`). `soMemoria()`: a pessoa pediu para não guardar. */
function cofreDe({ pasta, os, soMemoria = () => false }) {
  const mem = new Map(), filas = new Map(); let chave = null, semChave = false;
  const arq = (nome) => { if (!NOME.test(nome)) throw new Error('Nome inválido.'); return path.join(pasta, `${nome}.bin`); };
  /** Este computador guarda a chave do cofre? Uma chave que existe e não abre conta como não: nada é apagado por isso. */
  const protegido = () => {
    if (chave) return true; if (semChave) return false;
    try {
      if (!os.pode()) return false;
      const f = path.join(pasta, 'chave.bin'); let k;
      if (fs.existsSync(f)) k = Buffer.from(os.decifra(fs.readFileSync(f)), 'base64');
      else { k = crypto.randomBytes(32); fs.mkdirSync(pasta, { recursive: true }); fs.writeFileSync(`${f}.novo`, os.cifra(k.toString('base64')), { mode: 0o600 }); fs.renameSync(`${f}.novo`, f); }
      if (k.length !== 32) throw new Error('chave'); chave = k; return true;
    } catch { semChave = true; return false; }
  };
  const fecha = (nome, dados) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', chave, iv); c.setAAD(Buffer.from(nome)); const t = Buffer.concat([c.update(dados), c.final()]); return Buffer.concat([CABECA, iv, c.getAuthTag(), t]); };
  const abre = (nome, b) => { const n = CABECA.length; if (b.length < n + 28 || !b.subarray(0, n).equals(CABECA)) throw new Error('arquivo'); const d = crypto.createDecipheriv('aes-256-gcm', chave, b.subarray(n, n + 12)); d.setAAD(Buffer.from(nome)); d.setAuthTag(b.subarray(n + 12, n + 28)); return Buffer.concat([d.update(b.subarray(n + 28)), d.final()]); };
  /** Uma escrita por vez em cada arquivo: a mais nova é a que fica. */
  const naVez = (nome, f) => { const p = (filas.get(nome) ?? Promise.resolve()).then(f, f); filas.set(nome, p); void p.catch(() => undefined).finally(() => { if (filas.get(nome) === p) filas.delete(nome); }); return p; };
  /** As gravações que já estavam a caminho nesta pasta terminaram: só depois disso dá para apagar o que há nela. */
  const aCaminho = (dir) => Promise.allSettled([...filas].filter(([n]) => n.startsWith(dir)).map(([, p]) => p));
  const troca = async (de, para) => { for (let i = 0; ; i++) try { await fsp.rename(de, para); return; } catch (e) { if (i > 5) { await fsp.rm(de, { force: true }).catch(() => undefined); throw e; } await new Promise((r) => setTimeout(r, 60 * (i + 1))); } }; // no Windows um antivírus segura o arquivo por um instante

  return {
    protegido,
    /** `sempre`: vai para o disco mesmo com "só na memória" (a lista de sistemas). `nunca`: só na memória. Devolve onde ficou. */
    async gravar(nome, dados, { sempre = false, nunca = false } = {}) {
      const f = arq(nome), b = Buffer.isBuffer(dados) ? dados : dados instanceof Uint8Array ? Buffer.from(dados) : Buffer.from(JSON.stringify(dados));
      if (nunca || (!sempre && soMemoria()) || !protegido()) { mem.set(nome, b); return 'memoria'; }
      await naVez(nome, async () => { await fsp.mkdir(path.dirname(f), { recursive: true }); const novo = `${f}.${crypto.randomBytes(4).toString('hex')}.novo`; await fsp.writeFile(novo, fecha(nome, b), { mode: 0o600 }); await troca(novo, f); });
      mem.delete(nome); return 'disco';
    },
    /** Os bytes guardados, ou nada. Um arquivo que não abre é como se não existisse. */
    async ler(nome) {
      const f = arq(nome); if (mem.has(nome)) return mem.get(nome); if (!protegido()) return null;
      await filas.get(nome)?.catch(() => undefined); try { return abre(nome, await fsp.readFile(f)); } catch { return null; }
    },
    async lerJson(nome) { const b = await this.ler(nome); try { return b ? JSON.parse(b.toString('utf8')) : null; } catch { return null; } },
    /** Apaga um arquivo, ou uma pasta inteira ("fotos-x/"). A gravação que já estava a caminho termina antes, e sai junto. */
    async apagar(nome) {
      if (nome.endsWith('/')) { const p = nome.slice(0, -1); arq(p); await aCaminho(nome); for (const k of [...mem.keys()]) if (k.startsWith(nome)) mem.delete(k); await fsp.rm(path.join(pasta, p), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => undefined); return; }
      const f = arq(nome); mem.delete(nome); await naVez(nome, () => fsp.rm(f, { force: true })).catch(() => undefined);
    },
    /** Deixa numa pasta só o que está em `ficam`. */
    async limpar(dir, ficam) {
      arq(dir); await aCaminho(`${dir}/`); const s = new Set(ficam); for (const k of [...mem.keys()]) if (k.startsWith(`${dir}/`) && !s.has(k.slice(dir.length + 1))) mem.delete(k);
      for (const n of await fsp.readdir(path.join(pasta, dir)).catch(() => [])) if (!s.has(n.replace(/\.bin$/, ''))) await fsp.rm(path.join(pasta, dir, n), { force: true }).catch(() => undefined);
    },
    /** A pessoa pediu "só na memória": o que estava no disco passa para a memória e some de lá. `ficam`: o que continua. */
    async tirarDoDisco(ficam) {
      const anda = async (dir, pre) => { for (const d of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) { if (d.isDirectory()) { await anda(path.join(dir, d.name), `${pre}${d.name}/`); await fsp.rm(path.join(dir, d.name), { recursive: true, force: true }).catch(() => undefined); continue; } const nome = `${pre}${d.name.replace(/\.bin$/, '')}`; if (nome === 'chave' || ficam.includes(nome) || !NOME.test(nome)) continue; const b = await this.ler(nome); if (b) mem.set(nome, b); await fsp.rm(path.join(dir, d.name), { force: true }).catch(() => undefined); } };
      await Promise.allSettled([...filas.values()]); await anda(pasta, '');
    },
    /** Some com tudo: os arquivos, a memória e a chave. O próximo uso sorteia outra. */
    async esvaziar() { mem.clear(); await Promise.allSettled([...filas.values()]); await fsp.rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => undefined); chave = null; semChave = false; },
  };
}

module.exports = { cofreDe };
