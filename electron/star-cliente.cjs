/**
 * O cliente do APK Star: abre o programa em Rust (star/, regras em star/ESPEC.md) e conversa com ele por JSON em linhas.
 * Só Node, sem Electron: tests/star-ponte-dados.mjs roda isto direto. Quem fala com a tela é electron/apk-star.cjs.
 *
 * - O programa só abre no primeiro pedido, e fecha com o trama: sem a entrada dele, ele sai sozinho.
 * - Cada pedido tem um número e um prazo. Se o programa cair, quem esperava recebe o erro na hora, e o próximo pedido abre outro.
 * - Caiu logo ao abrir, três vezes seguidas: descansa um minuto antes de tentar de novo.
 * - Ele não herda as variáveis do trama: chave que estiver no ambiente não passa para ele.
 */
const path = require('node:path'), crypto = require('node:crypto'), { spawn: abrirPrograma } = require('node:child_process');
const fs = require('./disco.cjs');

const PROTOCOLO = 1;
/** Uma linha que vai (o programa recusa mais que isto) e uma que vem (a maior resposta de uma tela, com folga). */
const MAX_VAI = 16 * 1024 * 1024 - 1024, MAX_VEM = 96 * 1024 * 1024, MAX_REGISTRO = 8 * 1024;
const PRAZO = 90_000, PRAZO_ABRIR = 15_000, VIDA_CURTA = 10_000, MAX_QUEDAS = 3, DESCANSO = 60_000;

class ErroStar extends Error {
  constructor(mensagem, codigo, detalhe) { super(mensagem); this.name = 'ErroStar'; this.codigo = codigo; if (detalhe) this.detalhe = detalhe; }
}

/** O pouco do ambiente que um programa precisa para rodar. */
function ambiente(de = process.env) {
  const r = {};
  for (const [k, v] of Object.entries(de)) if (/^(?:SystemRoot|SystemDrive|windir|TEMP|TMP|TMPDIR)$/i.test(k)) r[k] = v;
  return r;
}

/* ---------- O programa é o nosso? ---------- */
const sha256 = (...partes) => { const h = crypto.createHash('sha256'); for (const p of partes) h.update(p); return h.digest('hex'); };
/**
 * A impressão de um .exe sem contar a assinatura digital. O instalador assina o programa depois que a impressão já foi gravada,
 * e assinar muda três lugares: a soma do cabeçalho, o endereço da assinatura e a própria assinatura, no fim do arquivo.
 * Devolve '' quando não é um .exe inteiro do Windows.
 */
function semAssinatura(b) {
  try {
    if (b.readUInt16LE(0) !== 0x5a4d) return '';
    const pe = b.readUInt32LE(0x3c), op = pe + 24;
    if (b.readUInt32LE(pe) !== 0x4550) return '';
    const dirs = { 0x10b: op + 96, 0x20b: op + 112 }[b.readUInt16LE(op)];
    if (!dirs || b.readUInt32LE(dirs - 4) < 5) return '';
    const soma = op + 64, lugar = dirs + 32, onde = b.readUInt32LE(lugar), tam = b.readUInt32LE(lugar + 4);
    if (onde && (onde + tam !== b.length || onde < lugar + 8)) return '';
    const fim = onde || b.length;
    return sha256(b.subarray(0, soma), b.subarray(soma + 4, lugar), b.subarray(lugar + 8, fim), Buffer.alloc((8 - (fim % 8)) % 8));
  } catch { return ''; }
}
/** O que scripts/impressao-star.mjs grava em electron/apk-star.json. */
const impressaoDe = (b) => ({ sha256: sha256(b), semAssinatura: semAssinatura(b) });
const confere = (b, i) => !!i?.sha256 && (sha256(b) === i.sha256 || (!!i.semAssinatura && semAssinatura(b) === i.semAssinatura));

/**
 * Onde está o programa. No app instalado, resources/bin, e só se for o mesmo que saiu da montagem (a impressão mora dentro do
 * app.asar, que o Electron confere). No desenvolvimento, o que o cargo construiu em star/target.
 */
function acharPrograma({ instalado, recursos, raiz, impressao, plataforma = process.platform }) {
  const nome = plataforma === 'win32' ? 'apk-star.exe' : 'apk-star';
  if (!instalado) {
    const f = ['release', 'debug'].map((d) => path.join(raiz, 'star', 'target', d, nome)).find((x) => fs.existsSync(x));
    if (!f) throw new ErroStar('O APK Star ainda não foi construído neste computador. Rode: npm run star', 'sem_programa');
    return { comando: f, args: ['--stdio'] };
  }
  const f = path.join(recursos, 'bin', nome);
  let b; try { b = impressao?.sha256 ? fs.readFileSync(f) : null; } catch { b = null; }
  if (!b) throw new ErroStar('O APK Star não veio nesta instalação do trama.', 'sem_programa');
  if (!confere(b, impressao)) throw new ErroStar('O programa do APK Star não é o que veio com o trama, por isso não foi aberto. Instale o trama de novo.', 'alterado');
  return { comando: f, args: ['--stdio'] };
}

/* ---------- A conversa ---------- */
/**
 * achar()                 onde está o programa: { comando, args }, ou um ErroStar
 * aoAviso(nome, dados)    o que ele conta sem ninguém pedir ("cdp.evento", "cdp.fechou")
 * aoCair(registro)        ele fechou sem o trama pedir; vem o fim do que escreveu no registro dele
 */
function criarCliente({ achar, aoAviso = () => {}, aoCair = () => {}, spawn = abrirPrograma, cwd, prazo = PRAZO, prazoAbrir = PRAZO_ABRIR, vidaCurta = VIDA_CURTA, descanso = DESCANSO, maxVem = MAX_VEM }) {
  let atual = null, serie = 0, quedas = 0, volta = 0, fechado = false;

  function morreu(p, motivo) {
    if (p.morto) return;
    p.morto = true; if (atual === p) atual = null;
    p.partes = []; clearTimeout(p.vigia);
    if (!p.pedido) {
      if (Date.now() - p.nasceu < vidaCurta) { if (++quedas >= MAX_QUEDAS) volta = Date.now() + descanso; } else quedas = 0;
    }
    const e = motivo ?? new ErroStar('O APK Star fechou no meio do pedido. Tente de novo.', 'caiu');
    for (const q of p.espera.values()) { clearTimeout(q.relogio); q.falha(e); }
    p.espera.clear(); p.fim();
    if (!p.pedido) try { aoCair(p.registro); } catch { /* quem ouve não derruba a conversa */ }
  }
  const matar = (p, motivo) => { try { p.filho.kill('SIGKILL'); } catch { /* já fechou */ } morreu(p, motivo); };

  function linha(p, b) {
    if (!b.length) return;
    let m; try { m = JSON.parse(b.toString('utf8')); } catch { return; } // uma linha estranha não é resposta de ninguém
    if (!m || typeof m !== 'object') return;
    if (typeof m.aviso === 'string') { try { aoAviso(m.aviso, m.dados ?? {}); } catch { /* idem */ } return; }
    const q = p.espera.get(m.id);
    if (!q) return; // chegou depois do prazo
    p.espera.delete(m.id); clearTimeout(q.relogio);
    if (m.ok !== true) return q.falha(new ErroStar(String(m.erro?.mensagem || 'O APK Star não conseguiu fazer isto.'), String(m.erro?.codigo || 'erro'), m.erro?.detalhe && String(m.erro.detalhe)));
    // antes da linha seguinte: o primeiro aviso de uma sessão pode vir logo atrás da resposta que a criou
    try { q.aoChegar?.(m.resultado); } catch (e) { return q.falha(e); }
    q.ok(m.resultado);
  }
  function chegou(p, b) {
    for (let i; !p.morto && (i = b.indexOf(10)) >= 0; b = b.subarray(i + 1)) {
      const inteira = p.partes.length ? Buffer.concat([...p.partes, b.subarray(0, i)]) : b.subarray(0, i);
      p.partes = []; p.tam = 0; linha(p, inteira);
    }
    if (p.morto || !b.length) return;
    p.partes.push(b); p.tam += b.length;
    if (p.tam > maxVem) matar(p, new ErroStar('A resposta do APK Star passou do tamanho aceito.', 'resposta_grande'));
  }

  function pedir(p, metodo, params, { prazo: ms = prazo, aoChegar } = {}) {
    return new Promise((ok, falha) => {
      if (p.morto) return falha(new ErroStar('O APK Star fechou no meio do pedido. Tente de novo.', 'caiu'));
      const id = ++serie, b = Buffer.from(`${JSON.stringify({ id, metodo, params: params ?? {} })}\n`);
      if (b.length > MAX_VAI) return falha(new ErroStar('O pedido é grande demais para o APK Star.', 'pedido_grande'));
      const relogio = setTimeout(() => { p.espera.delete(id); falha(new ErroStar('O APK Star demorou demais para responder. Tente de novo.', 'prazo')); }, ms);
      p.espera.set(id, { ok, falha, aoChegar, relogio });
      p.filho.stdin.write(b);
    });
  }

  function abrir() {
    if (fechado) throw new ErroStar('O trama está fechando.', 'fechado');
    if (atual) return atual;
    if (quedas >= MAX_QUEDAS) {
      if (Date.now() < volta) throw new ErroStar('O APK Star fechou sozinho várias vezes seguidas. Espere um minuto e tente de novo.', 'desistiu');
      quedas = 0;
    }
    const { comando, args = [] } = achar();
    const p = { espera: new Map(), partes: [], tam: 0, registro: '', nasceu: Date.now(), morto: false, pedido: false };
    p.saiu = new Promise((r) => { p.fim = r; });
    p.filho = spawn(comando, args, { cwd, env: ambiente(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, shell: false });
    if (!p.filho.stdin) throw new ErroStar('Não deu para abrir o APK Star neste computador.', 'nao_abriu');
    p.filho.on('error', () => morreu(p, new ErroStar('Não deu para abrir o APK Star neste computador.', 'nao_abriu')));
    p.filho.on('close', () => morreu(p));
    p.filho.on('exit', () => { if (!p.morto) p.vigia = setTimeout(() => morreu(p), 1000); });
    p.filho.stdin.on('error', () => { /* quem conta que ele fechou é o "close" */ });
    p.filho.stdout.on('data', (b) => chegou(p, b));
    p.filho.stderr.on('data', (b) => { p.registro = (p.registro + b.toString('utf8')).slice(-MAX_REGISTRO); });
    atual = p;
    p.pronto = pedir(p, 'versao', {}, { prazo: prazoAbrir }).then((v) => {
      if (v?.protocolo !== PROTOCOLO) {
        p.pedido = true; // não é queda: ele não entra na conta das que fecham sozinhas
        throw new ErroStar('O programa do APK Star é de outra versão. Atualize o trama.', 'protocolo');
      }
      return String(v.versao ?? '');
    });
    p.pronto.catch((e) => matar(p, e));
    return p;
  }

  return {
    /** Abre o programa se for preciso e diz a versão dele. */
    async versao() { return abrir().pronto; },
    /** `aoChegar(resultado)` roda na hora em que a resposta chega, antes de qualquer aviso que venha depois dela. */
    async chamar(metodo, params, o) { const p = abrir(); await p.pronto; return pedir(p, metodo, params, o); },
    aberto: () => !!atual,
    /** Fecha de vez, com o app. `ultimos`: pedidos para ele cumprir antes de sair, sem ninguém esperar a resposta. */
    fechar(ultimos = []) {
      fechado = true;
      const p = atual; if (!p) return Promise.resolve();
      p.pedido = true;
      for (const [metodo, params] of ultimos) pedir(p, metodo, params).catch(() => {});
      p.filho.stdin.end();
      const t = setTimeout(() => matar(p), 8000); t.unref();
      return p.saiu.finally(() => clearTimeout(t));
    },
  };
}

module.exports = { criarCliente, acharPrograma, impressaoDe, confere, semAssinatura, ambiente, ErroStar, PROTOCOLO, MAX_VAI };
