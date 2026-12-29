/**
 * O leitor (0.43): lê a pasta de um projeto e devolve como ele funciona (electron/sistema.cjs), e o que mudou desde um commit.
 *
 * No app roda num processo só dele, que fecha no fim (electron/pordentro.cjs): a memória volta para o computador, e um
 * projeto que trave ou encha a memória não leva o app junto. Só leitura: o .env de verdade nunca é aberto, atalho para fora
 * da pasta não é seguido, e o código do projeto nunca é executado.
 */
const fsp = require('../disco.cjs').promises, path = require('node:path');
const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');
const { preparar } = require('../git-seguro.cjs');
const { analisarAosPoucos, comparar } = require('../sistema.cjs');
const { FORA } = require('./modulos.cjs');
const { eConfig } = require('./comeco.cjs');
const { NAO_E_SITE } = require('./paginas.cjs');

const PULA = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'vendor', '__pycache__', 'venv', 'release', 'target', 'Pods', 'bin', 'obj']);
const INTERESSA = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|sql|prisma|html?)$|(?:^|\/)(?:package|vercel|(?:ts|js)config(?:\.\w+)?)\.json$|(?:^|\/)\.env\.(?:example|sample|template)$/i;
/** Páginas .html: bastam as primeiras. Um manual gerado, com milhares delas, não é o projeto. */
const MAX_PAGINAS = 600, MAX_BYTES_PAGINAS = 40e6, PAGINA = /\.html?$/i;
/**
 * O que o leitor abre: o código, as páginas de um site (fora as de pasta gerada, de teste ou de modelo) e, entre os
 * arquivos de configuração, só os que dizem em que endereço o projeto é servido (sistema/comeco.cjs).
 */
const interessa = (f) => (INTERESSA.test(f) && !FORA.test(f) && !(PAGINA.test(f) && NAO_E_SITE.test(f))) || eConfig(f);
const MAX_ARQUIVOS = 20000, MAX_BYTES = 160e6, MAX_CODIGO = 400 * 1024, MAX_SQL = 2e6;
/** Folhas de estilo, fora as que uma ferramenta gera. Não entram no mapa, mas mudam a cara das telas. */
const ESTILO = /\.(?:css|scss|sass|less|styl|pcss)$/i, GERADO = /\.min\.css$/i, MAX_ESTILOS = 4000;
const estilo = (f) => ESTILO.test(f) && !GERADO.test(f);
const cabe = (f, bytes) => bytes <= (/\.sql$/i.test(f) ? MAX_SQL : MAX_CODIGO);
/** A primeira pasta do caminho; vazio para o que está na raiz do projeto. */
const topo = (c) => (c.includes('/') ? c.slice(0, c.indexOf('/')) : '');
const COMMIT = /^(?:HEAD|[0-9a-f]{7,40})$/;

/** Os arquivos que contam a história do projeto, sem abrir nenhum. E as folhas de estilo, que só entram na assinatura. */
async function lista(base, max) {
  const out = [], paginas = [], estilos = [], pilha = [''];
  let demais = false;
  // O código vem primeiro, e as páginas depois: um manual enorme em .html não tira o código da leitura.
  // Das páginas, as mais perto da raiz: são as do site, e não as de um manual gerado lá no fundo. A ordem fica essa
  // até o fim: se o peso delas passar do teto, as que sobram são as do fundo, e nunca a página de entrada.
  // Na mesma altura, as pastas se revezam: um manual de mil páginas não toma o lugar do site da pasta vizinha.
  // `paginasDeFora`: as pastas (a primeira do caminho) das páginas que não entraram; null quando nem deu para contar.
  const fim = (cortado) => {
    const altura = (c) => c.split('/').length, entrada = (c) => Number(!/(?:^|\/)index\.html?$/i.test(c)), vez = new Map(), da = new Map();
    for (const c of paginas.sort((a, b) => altura(a) - altura(b) || entrada(a) - entrada(b) || (a < b ? -1 : 1))) { const k = `${altura(c)}/${topo(c)}`; da.set(c, vez.get(k) ?? 0); vez.set(k, da.get(c) + 1); }
    paginas.sort((a, b) => altura(a) - altura(b) || da.get(a) - da.get(b) || (a < b ? -1 : 1));
    return { arquivos: [...out.sort(), ...paginas.slice(0, MAX_PAGINAS)], estilos: estilos.sort(), cortado, paginasDeFora: [...new Set(paginas.slice(MAX_PAGINAS).map(topo)), ...(demais ? [null] : [])] };
  };
  while (pilha.length) {
    const d = pilha.pop();
    let l; try { l = await fsp.readdir(path.join(base, d), { withFileTypes: true }); } catch { continue; }
    for (const e of l) {
      const f = d ? `${d}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!PULA.has(e.name) && e.name[0] !== '.') pilha.push(f); }
      else if (e.isFile() && interessa(f)) {
        if (PAGINA.test(f)) { if (paginas.length < max) paginas.push(f); else demais = true; continue; }
        if (out.length >= max) return fim(true);
        out.push(f);
      }
      else if (e.isFile() && estilo(f) && estilos.length < MAX_ESTILOS) estilos.push(f);
    }
  }
  return fim(false);
}

async function textosDe(base, { maxArquivos = MAX_ARQUIVOS, maxBytes = MAX_BYTES, maxBytesPaginas = MAX_BYTES_PAGINAS, avisa, parou }) {
  const { arquivos, estilos, cortado, paginasDeFora } = await lista(base, maxArquivos), textos = new Map(), marca = createHash('sha1');
  let bytes = 0, daPagina = 0, corta = cortado;
  const semPaginas = new Set(paginasDeFora);
  for (let i = 0; i < arquivos.length && !parou?.(); i += 24) {
    // As páginas têm a conta delas: o que pesam não entra na do código, que já foi lido. E as que ficam de fora não
    // querem dizer que faltou código: quem decide se isso importa é a leitura, quando as telas vêm das páginas.
    if (PAGINA.test(arquivos[i])) { if (daPagina > maxBytesPaginas) { for (const f of arquivos.slice(i)) if (PAGINA.test(f)) semPaginas.add(topo(f)); break; } }
    else if (bytes > maxBytes) { corta = true; break; }
    const lote = await Promise.all(arquivos.slice(i, i + 24).map(async (f) => { try { const p = path.join(base, f), st = await fsp.stat(p); return cabe(f, st.size) ? await fsp.readFile(p, 'utf8') : undefined; } catch { return undefined; } }));
    lote.forEach((t, k) => { if (t !== undefined) { textos.set(arquivos[i + k], t); bytes += t.length; if (PAGINA.test(arquivos[i + k])) daPagina += t.length; marca.update(`${arquivos[i + k]}\0${t.length}\0`); marca.update(t); } });
    avisa?.({ fase: 'lendo', feito: Math.min(i + 24, arquivos.length), total: arquivos.length });
  }
  // as folhas de estilo não são abertas: para saber se alguma mudou, bastam o tamanho e a hora de cada uma
  for (let i = 0; i < estilos.length && !parou?.(); i += 48) {
    const lote = await Promise.all(estilos.slice(i, i + 48).map((f) => fsp.stat(path.join(base, f)).then((st) => `${f}\0${st.size}\0${Math.round(st.mtimeMs)}\0`, () => '')));
    for (const x of lote) marca.update(x);
  }
  return { textos, cortado: corta, semPaginas: [...semPaginas], assinatura: marca.digest('hex').slice(0, 20) };
}

/** Git só para ler, sem rodar nada que a configuração do projeto peça. */
async function git(base, args, { entrada, cru } = {}) {
  const g = await preparar(base, ['-c', 'core.quotepath=false', ...args], { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }).catch(() => null); if (!g) return null;
  return new Promise((ok) => {
    const p = execFile('git', g.args, { cwd: base, timeout: 30000, windowsHide: true, maxBuffer: 256 << 20, encoding: 'buffer', env: g.env }, (e, out) => ok(e ? null : cru ? out : out.toString('utf8')));
    p.on('error', () => ok(null));
    p.stdin?.on('error', () => undefined);
    p.stdin?.end(entrada ?? '');
  });
}
const nomes = (s) => (s ?? '').split('\0').filter(Boolean);

/**
 * Ramo, últimos commits e onde este trabalho começou, para a pessoa escolher com o que comparar. Só a linha do próprio projeto:
 * os commits de dentro de um ramo que entrou têm o mesmo código que a junção, e comparar com eles diria que nada mudou.
 */
async function historia(base) {
  if ((await git(base, ['rev-parse', '--is-inside-work-tree']))?.trim() !== 'true') return null;
  const [ramo, log, cabeca, padrao] = await Promise.all([git(base, ['symbolic-ref', '--quiet', '--short', 'HEAD']), git(base, ['log', '-12', '--first-parent', '--pretty=format:%H%x09%ct%x09%s']), git(base, ['rev-parse', '--verify', '--quiet', 'HEAD']), git(base, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'])]);
  const commits = (log ?? '').split('\n').filter(Boolean).map((l) => { const [sha, t, ...r] = l.split('\t'); return { sha, quando: +t * 1000, titulo: r.join('\t').slice(0, 120) }; });
  let origem = null;
  for (const r of commits.length ? [padrao?.trim(), 'origin/main', 'origin/master', 'main', 'master', 'develop'] : []) {
    const m = r && (await git(base, ['merge-base', 'HEAD', r]))?.trim();
    if (m) { origem = m === cabeca?.trim() ? null : m; if (origem || !/^(?:main|master|develop)$/.test(r)) break; }
  }
  return { ramo: ramo?.trim() || '', commits, base: origem };
}

/** Os textos como estavam num commit: os de hoje, com os arquivos que mudaram trocados pelos de antes. */
async function comoEra(base, sha, textos) {
  if (!COMMIT.test(String(sha))) throw new Error('Commit inválido.');
  if ((await git(base, ['rev-parse', '--is-inside-work-tree']))?.trim() !== 'true') throw new Error('Esta pasta não tem histórico do git. Sem ele não dá para saber o que mudou.');
  if (await git(base, ['cat-file', '-e', `${sha}^{commit}`]) === null) throw new Error(sha === 'HEAD' ? 'Este projeto ainda não tem nenhum commit para comparar.' : 'Não achei este commit no projeto.');
  const [prefixo, mudados, novos] = await Promise.all([git(base, ['rev-parse', '--show-prefix']), git(base, ['diff', '--name-only', '-z', '--relative', '--no-renames', '--no-ext-diff', '--no-textconv', '--ignore-submodules', sha, '--', '.']), git(base, ['ls-files', '-o', '--exclude-standard', '-z', '--', '.'])]);
  if (mudados === null) throw new Error('Não deu para comparar com este commit.');
  const todos = [...new Set([...nomes(mudados), ...nomes(novos)])], antes = new Map(textos), meus = todos.filter((f) => interessa(f) && !f.includes('\n'));
  for (const f of meus) antes.delete(f);
  if (meus.length) {
    const out = await git(base, ['cat-file', '--batch'], { entrada: meus.map((f) => `${sha}:${(prefixo ?? '').trimEnd()}${f}\n`).join(''), cru: true });
    if (!out) throw new Error('Não deu para ler como os arquivos eram neste commit.');
    for (let i = 0, k = 0; k < meus.length && i < out.length; k++) {
      const fim = out.indexOf(10, i), m = /^[0-9a-f]+ (\w+) (\d+)$/.exec(out.toString('utf8', i, fim));
      i = fim + 1;
      if (!m) continue; // não existia neste commit
      if (m[1] === 'blob' && cabe(meus[k], +m[2])) antes.set(meus[k], out.toString('utf8', i, i + +m[2]));
      i += +m[2] + 1;
    }
  }
  return { antes, arquivos: todos.length };
}

/**
 * Lê a pasta. Com `antes` (um commit), diz também o que mudou de lá até agora.
 * Devolve { sistema, arquivos, cortado, ms, quando, assinatura, git: { ramo, commits, base } | null, mudou: { desde, arquivos, pecas, fios, antigas } | null }
 * `assinatura`: um texto curto que só muda quando o código lido ou uma folha de estilo muda. Quem guarda algo tirado do código
 * (os retratos das telas) sabe por ela se ainda vale, mesmo que a mudança tenha acontecido com o trama fechado.
 */
async function ler(base, { antes, avisa, parou, maxArquivos, maxBytes, maxBytesPaginas } = {}) {
  const t = Date.now();
  try { if (!(await fsp.stat(base)).isDirectory()) throw 0; } catch { throw new Error('Pasta não encontrada.'); }
  const { textos, cortado: semCodigo, semPaginas, assinatura } = await textosDe(base, { maxArquivos, maxBytes, maxBytesPaginas, avisa, parou }), quando = Date.now();
  const historico = historia(base), era = antes ? await comoEra(base, antes, textos) : null;
  const sistema = await analisarAosPoucos(textos, { fatia: 40, parou, avisa: (p) => avisa?.({ fase: 'ligando', ...p }) });
  let mudou = null;
  if (era && sistema) {
    const igual = era.antes.size === textos.size && [...textos].every(([f, x]) => era.antes.get(f) === x);
    const velho = igual ? sistema : await analisarAosPoucos(era.antes, { fatia: 40, parou, avisa: (p) => avisa?.({ fase: 'comparando', ...p }) });
    if (velho) { const d = comparar(velho, sistema), saiu = new Set(d.pecas.saiu); mudou = { desde: antes, arquivos: era.arquivos, ...d, antigas: velho.pecas.filter((p) => saiu.has(p.id)) }; }
  }
  // Páginas .html de fora só são "uma parte do projeto" quando as telas dele vêm das páginas, e quando podiam ser
  // telas: estão numa pasta de onde saiu alguma tela, ou numa pasta de que nenhuma página foi lida. As que sobraram
  // de um manual gerado, de onde nenhuma página lida virou tela, não fazem falta.
  const deHtml = (sistema?.pecas ?? []).filter((p) => p.tipo === 'tela' && PAGINA.test(p.arquivo ?? '')).map((p) => topo(p.arquivo));
  const comTela = new Set(deHtml), lidas = new Set([...textos.keys()].filter((f) => PAGINA.test(f)).map(topo));
  const cortado = semCodigo || (deHtml.length > 0 && semPaginas.some((d) => d === null || comTela.has(d) || !lidas.has(d)));
  return { sistema, arquivos: textos.size, cortado, ms: Date.now() - t, quando, assinatura, git: await historico, mudou };
}

module.exports = { ler, interessa, estilo, historia, PULA };

// Processo do leitor: recebe um pedido, conta o andamento e responde uma vez. Quem pediu fecha o processo.
if (process.parentPort) process.parentPort.once('message', async ({ data: { base, antes } }) => {
  const diz = (m) => process.parentPort.postMessage(m);
  let ultimo = 0;
  try { diz({ ok: await ler(base, { antes, avisa: (p) => { const t = Date.now(); if (t - ultimo > 60 || p.feito === p.total) { ultimo = t; diz({ p }); } } }) }); } catch (e) { diz({ erro: String(e?.message ?? e) }); }
});
