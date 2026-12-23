/**
 * O vigia (0.43): percebe que o código de um projeto mudou, para o mapa dele se atualizar sozinho enquanto a pessoa ou um
 * agente trabalha. Só diz que mudou; quem lê é o leitor (./leitor.cjs). Vigia uma pasta por vez: a que está na tela.
 *
 * No Windows e no Mac, o sistema acompanha a pasta inteira com um vigia só. No Linux seria um para cada arquivo, até os das
 * bibliotecas: aqui é um para cada pasta que conta. Se não couber no sistema, não vigia pela metade: responde que não dá, e
 * a pessoa manda ler de novo quando quiser.
 */
const fs = require('node:fs'), fsp = fs.promises, path = require('node:path');
const { PULA, interessa } = require('./leitor.cjs');

const conta = (nome) => !PULA.has(nome) && nome[0] !== '.';
/** Pasta que saiu do lugar não dá mais para olhar: sem ponto no nome, pode ter sido uma. */
const parecePasta = (rel) => !path.posix.basename(rel).includes('.');

function criarVigia({ avisa, junta = 300, olha = fs.watch, recursivo = process.platform === 'win32' || process.platform === 'darwin', maxPastas = 5000 }) {
  let atual = null, k = 0; // { base, abertos: Map<pasta, vigia>, vistos: Map<arquivo, data e tamanho>, desde, tempo, pronto }

  const fecha = (v) => {
    if (!v || v.fim) return;
    v.fim = true; clearTimeout(v.tempo); if (atual === v) atual = null;
    for (const w of v.abertos.values()) try { w.close(); } catch { /* já fechou */ }
    v.abertos.clear();
  };
  const mudou = (v) => { if (v.fim) return; clearTimeout(v.tempo); v.tempo = setTimeout(() => { if (!v.fim) avisa(v.base, ++k); }, junta); };
  const ve = (v, rel) => { try { return fs.statSync(path.join(v.base, rel)); } catch { return null; } };

  function abre(v, dir) {
    const w = olha(path.join(v.base, dir), { recursive: recursivo, persistent: false }, (tipo, nome) => {
      if (v.fim) return;
      if (nome === null || nome === undefined) return mudou(v); // mexeu em tanta coisa de uma vez que o sistema não contou no quê
      const n = String(nome).split(path.sep).join('/').split('\\').join('/');
      mexeu(v, tipo, dir ? `${dir}/${n}` : n);
    });
    // a pasta sumiu, ou o sistema desistiu dela
    w.on('error', () => { if (recursivo || !dir) fecha(v); else fechaDentro(v, dir); });
    v.abertos.set(dir, w);
  }
  const fechaDentro = (v, dir) => { for (const [d, w] of v.abertos) if (d === dir || d.startsWith(dir + '/')) { try { w.close(); } catch { /* já fechou */ } v.abertos.delete(d); } };

  /** Abre um vigia em cada pasta que conta, daqui para dentro. Devolve se achou algum arquivo de código. */
  async function desce(v, de) {
    const pilha = [de]; let achou = false;
    while (pilha.length) {
      const d = pilha.pop(); let l;
      if (v.fim) return achou;
      if (v.abertos.size >= maxPastas) throw new Error('Pastas demais para acompanhar.');
      // primeiro o vigia, depois a lista: um arquivo que nasce entre os dois não passa despercebido
      if (!v.abertos.has(d)) abre(v, d);
      try { l = await fsp.readdir(path.join(v.base, d), { withFileTypes: true }); } catch { continue; }
      for (const e of l) { const f = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) { if (conta(e.name)) pilha.push(f); } else if (e.isFile() && interessa(f)) achou = true; }
    }
    return achou;
  }

  function mexeu(v, tipo, rel) {
    const partes = rel.split('/'), nome = partes.pop();
    if (partes.some((x) => !conta(x))) return;
    const st = ve(v, rel);
    if (!st) { // saiu daqui
      v.vistos.delete(rel); fechaDentro(v, rel);
      if (interessa(rel) || (tipo === 'rename' && conta(nome) && parecePasta(rel))) mudou(v);
      return;
    }
    if (st.isDirectory()) {
      // quando um arquivo muda, o Windows avisa também pela pasta dele: só vale quando a própria pasta chegou ou trocou de nome
      if (tipo !== 'rename' || !conta(nome)) return;
      if (recursivo) return mudou(v);
      fechaDentro(v, rel);
      desce(v, rel).then((achou) => { if (achou) mudou(v); }, () => fecha(v));
      return;
    }
    if (!st.isFile() || !interessa(rel)) return;
    const sinal = `${st.mtimeMs}:${st.size}`, antes = v.vistos.get(rel);
    if (antes === sinal) return;
    v.vistos.set(rel, sinal);
    // O Windows avisa também quando um programa só lê o arquivo: a data de gravação diz se ele mudou mesmo.
    if (antes === undefined && tipo !== 'rename' && st.mtimeMs < v.desde - 1000) return;
    mudou(v);
  }

  /** Passa a vigiar esta pasta (e larga a de antes). Devolve se dá para acompanhar. */
  function vigiar(base) {
    if (atual?.base === base) return atual.pronto;
    fecha(atual);
    const v = atual = { base, abertos: new Map(), vistos: new Map(), desde: Date.now(), fim: false };
    v.pronto = (async () => {
      try {
        if (!(await fsp.stat(base)).isDirectory()) throw 0;
        if (v.fim) return false;
        if (recursivo) abre(v, ''); else await desce(v, '');
        return !v.fim;
      } catch { fecha(v); return false; }
    })();
    return v.pronto;
  }
  /** Ninguém mais olha esta pasta. Se a tela já está em outra, não mexe na outra. */
  const largar = (base) => { if (base === undefined || atual?.base === base) fecha(atual); };
  return { vigiar, largar };
}

module.exports = { criarVigia };
