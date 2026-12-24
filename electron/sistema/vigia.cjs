/**
 * O vigia (0.43): percebe que o código de um projeto mudou, para o mapa dele se atualizar sozinho enquanto a pessoa ou um
 * agente trabalha. Só diz que mudou; quem lê é o leitor (./leitor.cjs). Vigia uma pasta por vez: a que está na tela.
 *
 * No Windows e no Mac, o sistema acompanha a pasta inteira com um vigia só. No Linux seria um para cada arquivo, até os das
 * bibliotecas: aqui é um para cada pasta que conta. Se não couber no sistema, não vigia pela metade: responde que não dá, e
 * a pessoa manda ler de novo quando quiser.
 *
 * Um commit não muda arquivo nenhum, mas muda com o que comparar: do Git, só o diário (logs/HEAD) é acompanhado.
 *
 * Folha de estilo não muda o mapa, mas muda a cara das telas: ela tem um aviso só dela (`avisaVisual`), que não manda ler o
 * projeto de novo. Quem ouve são os retratos da vista Telas.
 */
const fs = require('node:fs'), fsp = fs.promises, path = require('node:path');
const { PULA, interessa } = require('./leitor.cjs');

/** O lugar do diário na lista de vigias abertos: não é nome de pasta do projeto. */
const DIARIO = ':git';
const conta = (nome) => !PULA.has(nome) && nome[0] !== '.';
/** Folhas de estilo, fora as que uma ferramenta gera. */
const ESTILO = /\.(?:css|scss|sass|less|styl|pcss)$/i, GERADO = /\.min\.css$/i;
const estilo = (f) => ESTILO.test(f) && !GERADO.test(f);
/** Pasta que saiu do lugar não dá mais para olhar: sem ponto no nome, pode ter sido uma. */
const parecePasta = (rel) => !path.posix.basename(rel).includes('.');

/** A pasta do diário do Git deste projeto, que pode estar numa pasta mais para cima, ou null. Numa cópia, o `.git` é um arquivo que diz onde ela fica. */
function diarioDoGit(base) {
  for (let d = base; ; d = path.dirname(d)) {
    try {
      const g = path.join(d, '.git'), dir = fs.statSync(g).isDirectory() ? g : path.resolve(d, /^gitdir: *(.+?)\s*$/m.exec(fs.readFileSync(g, 'utf8'))[1]), l = path.join(dir, 'logs');
      return fs.statSync(l).isDirectory() ? l : null;
    } catch (e) { if (e.code !== 'ENOENT' || fs.existsSync(path.join(d, '.git')) || path.dirname(d) === d) return null; }
  }
}

function criarVigia({ avisa, avisaVisual, junta = 300, olha = fs.watch, recursivo = process.platform === 'win32' || process.platform === 'darwin', maxPastas = 5000 }) {
  let atual = null, k = 0, kv = 0; // { base, abertos: Map<pasta, vigia>, vistos: Map<arquivo, data e tamanho>, desde, tempo, tempoVisual, pronto }

  const fecha = (v) => {
    if (!v || v.fim) return;
    v.fim = true; clearTimeout(v.tempo); clearTimeout(v.tempoVisual); if (atual === v) atual = null;
    for (const w of v.abertos.values()) try { w.close(); } catch { /* já fechou */ }
    v.abertos.clear();
  };
  const mudou = (v) => { if (v.fim) return; clearTimeout(v.tempo); v.tempo = setTimeout(() => { if (!v.fim) avisa(v.base, ++k); }, junta); };
  /** Só a cara mudou: o mapa fica como está. */
  const visual = (v) => { if (v.fim || !avisaVisual) return; clearTimeout(v.tempoVisual); v.tempoVisual = setTimeout(() => { if (!v.fim) avisaVisual(v.base, ++kv); }, junta); };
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

  /** Abre um vigia em cada pasta que conta, daqui para dentro. Devolve se achou algum arquivo de código (`achou`) ou de estilo (`cara`). */
  async function desce(v, de) {
    const pilha = [de]; let achou = false, cara = false;
    while (pilha.length) {
      const d = pilha.pop(); let l;
      if (v.fim) return { achou, cara };
      if (v.abertos.size >= maxPastas) throw new Error('Pastas demais para acompanhar.');
      // primeiro o vigia, depois a lista: um arquivo que nasce entre os dois não passa despercebido
      if (!v.abertos.has(d)) abre(v, d);
      try { l = await fsp.readdir(path.join(v.base, d), { withFileTypes: true }); } catch { continue; }
      for (const e of l) { const f = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) { if (conta(e.name)) pilha.push(f); } else if (e.isFile()) { if (interessa(f)) achou = true; else if (estilo(f)) cara = true; } }
    }
    return { achou, cara };
  }

  function mexeu(v, tipo, rel) {
    const partes = rel.split('/'), nome = partes.pop();
    if (partes.some((x) => !conta(x))) return;
    const st = ve(v, rel);
    if (!st) { // saiu daqui
      v.vistos.delete(rel); fechaDentro(v, rel);
      if (interessa(rel) || (tipo === 'rename' && conta(nome) && parecePasta(rel))) mudou(v);
      else if (estilo(rel)) visual(v);
      return;
    }
    if (st.isDirectory()) {
      // quando um arquivo muda, o Windows avisa também pela pasta dele: só vale quando a própria pasta chegou ou trocou de nome
      if (tipo !== 'rename' || !conta(nome)) return;
      if (recursivo) return mudou(v);
      fechaDentro(v, rel);
      desce(v, rel).then(({ achou, cara }) => { if (achou) mudou(v); else if (cara) visual(v); }, () => fecha(v));
      return;
    }
    const codigo = interessa(rel);
    if (!st.isFile() || (!codigo && !estilo(rel))) return;
    const sinal = `${st.mtimeMs}:${st.size}`, antes = v.vistos.get(rel);
    if (antes === sinal) return;
    v.vistos.set(rel, sinal);
    // O Windows avisa também quando um programa só lê o arquivo: a data de gravação diz se ele mudou mesmo.
    if (antes === undefined && tipo !== 'rename' && st.mtimeMs < v.desde - 1000) return;
    if (codigo) mudou(v); else visual(v);
  }

  /** Sem o diário, a pasta continua vigiada: só um commit sem mudança nos arquivos é que passa despercebido. */
  function abreDiario(v) {
    const l = diarioDoGit(v.base); if (!l) return;
    try {
      const w = olha(l, { recursive: false, persistent: false }, (_tipo, nome) => { if (nome === null || nome === undefined || String(nome) === 'HEAD') mudou(v); });
      w.on('error', () => { try { w.close(); } catch { /* já fechou */ } v.abertos.delete(DIARIO); }); v.abertos.set(DIARIO, w);
    } catch { /* sem lugar para mais um */ }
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
        if (!v.fim) abreDiario(v);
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
