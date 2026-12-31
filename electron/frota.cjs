/**
 * Frota (0.41): vários agentes ao mesmo tempo, cada um na sua cópia do projeto.
 *
 * Uma tarefa = um agente + um ramo + uma cópia (git worktree). O trama guarda só fatos em DATA/frota.json e a
 * tela calcula a situação (src/data/frota.ts). Os fatos vêm dos ganchos do próprio programa, que avisam um servidor
 * local (127.0.0.1) a cada passo. O que muda de um agente para o outro fica em frota-agentes.cjs.
 *
 * Segurança:
 * - O agente edita livre só dentro da cópia. Comandos e o que sai dela pedem permissão, na tela ou no terminal.
 *   A cópia separa os trabalhos, mas não é um cofre: ela roda com a conta da pessoa neste computador.
 * - Só a janela principal responde a um pedido de permissão. O passe que o agente recebe serve para avisar, não
 *   para aprovar.
 * - O texto da pessoa vai em arquivo (dentro da cópia, fora do Git). Nunca entra na linha de comando.
 * - Nada chega ao projeto sem a pessoa: juntar pede confirmação numa pergunta protegida. O trama não envia nada
 *   para o GitHub daqui.
 * - Ganchos do Git do projeto não rodam nos commits da frota: o agente pode ter mexido neles.
 */
const fs = require('./disco.cjs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile, execFileSync, spawn } = require('node:child_process');
const R = require('./frota-regras.cjs');
const J = require('./frota-juntar.cjs');
const A = require('./frota-arquivo.cjs');
const { AGENTES, trazOrdens, relDentro, semNossos } = require('./frota-agentes.cjs');
const CIA = require('./conexoes-agentes.cjs');
const gitSeguro = require('./git-seguro.cjs');
const { criarConversas } = require('./frota-conversa.cjs');
const { criarSalas } = require('./conserto-sala.cjs');
const { criarConserto, aoAbrir } = require('./conserto.cjs');

const MAX_VIVOS = 8, MAX_CORPO = 24 * 1024 * 1024, MAX_PEDIDO = 40_000;
const MODELO_OK = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,63}$/;
const resumo = (x) => crypto.createHash('sha256').update(x).digest('hex');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** Sem programas de fora, e sem abrir repositórios que estejam dentro da cópia (o .gitmodules dela pode mandar abrir). */
const DIFF = ['--no-ext-diff', '--no-textconv', '--ignore-submodules=dirty'];
/** Mudam o disco: cortar no meio deixaria o projeto pela metade (e travado, no Windows). Não têm prazo. */
const ESCREVE = new Set(['worktree', 'add', 'commit', 'commit-tree', 'merge', 'checkout', 'checkout-index', 'init', 'branch', 'read-tree', 'reset', 'fetch', 'cherry-pick']);
/** Dizem o que uma conferência roda: o package.json, os de dentro também, o Makefile e os parecidos. A lista é a mesma de `manda`, em conserto-regras.cjs. */
const MANDAM = ['package.json', '.npmrc', '.yarnrc', '.yarnrc.yml', 'bunfig.toml', 'pnpm-workspace.yaml', '.pnpmfile.js', '.pnpmfile.cjs', '.pnpmfile.mjs', 'turbo.json', 'turbo.jsonc', 'nx.json', 'lerna.json', 'project.json', '[Mm]akefile', 'GNUmakefile', '*.mk', 'build.gradle*', 'settings.gradle*', 'gradlew*', 'gradle-wrapper.properties', 'pom.xml', '.mvn/*', 'Cargo.toml', '.cargo/config', '.cargo/config.toml', 'rust-toolchain', 'rust-toolchain.toml', '*.csproj', '*.fsproj', '*.sln', '*.slnx', 'Directory.*.props', 'Directory.*.targets', 'global.json', '.yarn/releases/*', '.yarn/plugins/*', 'pyproject.toml', 'tox.ini', 'setup.cfg', 'pytest.ini', 'tsconfig*.json'].map((f) => `:(glob,icase)**/${f}`);
/** Os de nome certo: o Git pode ignorar um deles, e ele manda do mesmo jeito. */
const DE_NOME = new Set([...MANDAM.map((f) => f.slice(':(glob,icase)**/'.length)).filter((f) => !/[*[]/.test(f)), 'makefile'].map((f) => f.toLowerCase()));
/** No meio da vez: ainda não terminou, nem falhou, nem fechou. */
const NO_MEIO = /^(?:abrindo|trabalhando|conferindo|permissao|pergunta)$/;
/** Pastas de bibliotecas. O agente às vezes faz um atalho para as do projeto, para poder testar. */
const DE_LIBS = /(?:^|\/)(?:node_modules|vendor|\.?venv)$/, LIBS = ['node_modules', 'vendor', '.venv', 'venv'].map((f) => `:(top,glob)**/${f}`);
/** O endereço de verdade. O jeito nativo também desfaz o nome curto do Windows ("C:\Users\JOAOSI~1") e a letra de um disco de rede. */
const real = (p) => { for (const f of [fs.realpathSync.native, fs.realpathSync]) try { return f(p); } catch { /* tenta o outro */ } return path.resolve(p); };

/**
 * Motor, sem Electron (testado em tests/frota-motor-0.41.cjs).
 * - achar(agente): caminho do programa ou null
 * - largar(pasta): a cópia vai ser apagada, os terminais que a pessoa abriu nela fecham e a leitura dela para
 * - aoEsquecer(chave): a tarefa saiu do quadro, o histórico do terminal pode ser apagado
 * - abrir(chave, { file, args, cwd, env, aoSair, aoTexto, teclas }): abre num terminal e devolve { write, kill } e o que a
 *   pessoa deixou digitado nele (electron/digitado.cjs)
 * - confirmar({ titulo, detalhe, botao, perigo, icone }): pergunta à pessoa (no app, no visual do trama)
 * - avisar({ titulo, detalhe }): conta à pessoa algo que ela precisa saber (a lista de tarefas estragou)
 * - trocando(agente): o programa está sendo atualizado agora, e abrir no meio da troca daria errado
 * - licenciar(p): a pergunta que só a pessoa responde, para rodar comandos sozinho (electron/conserto.cjs)
 * - acharPrograma(nome): o caminho de um programa comum (npm, pytest, cargo) ou null
 */
function criarFrota({ DATA, achar, abrir, confirmar, aoMudar = () => {}, largar = () => {}, aoEsquecer = () => {}, avisar = () => {}, trocando = () => false, env = () => process.env, mensageiro = {}, win = process.platform === 'win32', agora = Date.now, prazo = 120_000, licenciar = confirmar, acharPrograma = (nome) => require('./caminhos.cjs').acharPrograma(nome), prazoPasso, folgaSala, fecharTerminais, conexoes }) {
  const PASTA = path.join(DATA, 'frota'), ARQ = path.join(DATA, 'frota.json'), CONFIG = path.join(PASTA, 'config'), VAZIO = path.join(PASTA, 'sem-ganchos'), LIBERADOS = path.join(DATA, 'frota-liberados.json');
  const conversas = criarConversas(path.join(DATA, 'frota-conversas'));
  const tarefas = new Map(); // id -> fatos (o que vai para o disco)
  const vivos = new Map(); // id -> { term, passe, tela, fim }
  const filas = new Map(); // id -> pedidos de permissão abertos [{ pid, res, dados }]
  const travas = new Map(); // id -> promessa da ação em curso
  const ouvintes = new Set(); // quem espera um sinal
  let servidor = null, porta = 0, fechando = false;

  /* ---------- fatos ---------- */
  const lido = A.ler(ARQ);
  // projeto num computador da rede: a cópia fica aqui, e a pasta do Git dela aponta para lá
  for (const t of lido.tarefas) gitSeguro.conhecer(t.root);
  // o app fechou: nenhum agente sobrevive a ele. Quem estava no meio ganha a última fala da vez na conversa
  for (const t of lido.tarefas) tarefas.set(t.id, t.juntada ? { ...t, viva: false } : aoAbrir(R.fechou(t, null, t.ultimoSinal || t.desde)));
  if (lido.estragado) {
    const pastas = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name); } catch { return []; } };
    const soltas = pastas(PASTA).flatMap((p) => pastas(path.join(PASTA, p))).filter((id) => /^[a-f0-9]{8}$/.test(id) && !tarefas.has(id)).length;
    if (soltas) avisar({ titulo: 'A lista da Frota estava estragada', detalhe: `Isso acontece quando o computador desliga de repente. O trabalho dos agentes não se perdeu: ${soltas === 1 ? '1 cópia ficou' : `${soltas} cópias ficaram`} fora do quadro, nesta pasta:\n\n${PASTA}\n\nO arquivo estragado ficou guardado como ${lido.estragado}.` });
  }
  let gravar = null, contarTela = null;
  const salvarJa = () => {
    clearTimeout(gravar); gravar = null;
    try { A.gravar(ARQ, [...tarefas.values()]); } catch { if (!fechando) gravar = setTimeout(salvarJa, 1500); } // o antivírus segura o arquivo por um instante
  };
  /**
   * O que a tela recebe: nada de caminho da cópia, passe ou comandos liberados. `raiz` é o endereço que a pessoa escolheu: por
   * um atalho, um disco de rede ou o nome curto do Windows, o Git responde outro, e o projeto apareceria duas vezes.
   */
  const publica = ({ copia: _c, prefixo, baseCommit: _b, liberados: _l, pasta: _s, recados: _r, elo: _e, conversou: _v, misturados: _m, nossos: _n, escritos: _w, porLer: _o, volta: _u, passos, ...t }) => ({ ...t, ...(passos ? { passos: passos.map(({ id: _i, ...p }) => p) } : {}), raiz: t.raiz ?? path.resolve(t.root, prefixo || '.') });
  const lista = () => [...tarefas.values()].map(publica);
  const mudou = () => {
    if (!gravar) gravar = setTimeout(salvarJa, 400);
    if (!contarTela) contarTela = setTimeout(() => { contarTela = null; aoMudar(lista()); }, 60);
  };
  const por = (id, t) => { if (tarefas.has(id)) { tarefas.set(id, t); mudou(); } return t; };
  /**
   * Uma fala na conversa da tarefa. Tarefa de antes desta versão não tem o arquivo: ele começa pelo pedido e pela última
   * resposta, para nada do começo se perder.
   */
  const comeco = (t) => [{ em: t.criada, de: 'voce', texto: t.pedido }, ...(t.resposta ? [{ em: t.desde, de: 'agente', quem: t.agente, texto: t.resposta, passos: [], fim: 'terminou' }] : [])];
  function falar(id, f) {
    const t = tarefas.get(id); if (!t) return;
    let n = 0; for (const x of [...(conversas.tem(id) || f.primeira ? [] : comeco(t)), f]) { const { primeira: _p, ...y } = { em: agora(), ...x }; if (conversas.falar(id, y)) n++; }
    if (n) por(id, { ...t, falas: (t.falas || 0) + n });
  }
  for (const t of lido.tarefas) if (!t.juntada && NO_MEIO.test(t.atividade)) falar(t.id, { em: t.ultimoSinal || t.desde, de: 'agente', quem: t.agente, texto: '', passos: R.vezDe(t), fim: 'caiu' });
  const conversa = (id) => { const t = pegar(id), l = conversas.ler(t.id); return l.length ? l : comeco(t); };
  /** O texto que chega depois do fim da vez entra na tarefa e na conversa. */
  const respondeu = (id, texto) => { const t = tarefas.get(id), resposta = String(texto).trim().slice(0, 6000); por(id, { ...t, resposta }); falar(id, { de: 'agente', quem: t.agente, texto: resposta, tarde: true }); };
  function pegar(id) { const t = tarefas.get(String(id || '')); if (!t) throw new Error('Tarefa não encontrada.'); return t; }
  const doTrama = new Set(); // tarefas em que a ação em curso é do trama, e não da pessoa
  /**
   * Uma ação por vez em cada tarefa (juntar e descartar ao mesmo tempo daria ruim). `sozinho`: é o trama devolvendo uma falha
   * ao agente. O que a pessoa pede nesse instante espera acabar, em vez de ouvir "espere".
   */
  const comTrava = async (id, fn, sozinho = false) => {
    while (!sozinho && doTrama.has(id)) await travas.get(id)?.catch(() => {});
    if (travas.has(id)) throw new Error('Espere a ação anterior terminar.');
    const p = fn(); travas.set(id, p); if (sozinho) doTrama.add(id);
    try { return await p; } finally { travas.delete(id); doTrama.delete(id); }
  };
  const vez = new Map(); // projeto -> a última ação na fila
  /** A mesma pasta escrita de dois jeitos (barra, maiúscula, atalho) é uma fila só: o Git diz `C:/loja`, e o Windows, `C:\\loja`. */
  const umaPasta = (root) => { let p = path.resolve(String(root)); try { p = fs.realpathSync.native(p); } catch { /* ainda não existe */ } return process.platform === 'win32' ? p.toLowerCase() : p; };
  /**
   * Uma por vez em cada projeto. Junções: a segunda se encontra com o que a primeira deixou. Cópias: o Git lê a lista
   * delas para criar mais uma, e falha se outra ainda está sendo escrita.
   */
  const naVez = async (root, fn) => {
    const k = umaPasta(root), p = (vez.get(k) ?? Promise.resolve()).catch(() => {}).then(fn); vez.set(k, p);
    try { return await p; } finally { if (vez.get(k) === p) vez.delete(k); }
  };

  /* ---------- Git ---------- */
  /** Só argumentos em lista, sem perguntas de senha, sem ganchos do projeto e sem programas de diff de fora. */
  const envGit = () => {
    const e = { ...env(), GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C' };
    for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_EXTERNAL_DIFF']) delete e[k];
    return e;
  };
  const FIXO = ['-c', `core.hooksPath=${VAZIO}`, '-c', 'core.fsmonitor=false', '-c', 'diff.ignoreSubmodules=dirty', '-c', 'core.longpaths=true', '-c', 'core.quotepath=false', '-c', 'sparse.expectFilesOutsideOfPatterns=true'];
  /** `indice`: outro arquivo de índice, para fotografar uma cópia sem mexer no dela. */
  const git = async (base, args, o = {}) => {
    fs.mkdirSync(VAZIO, { recursive: true });
    // nenhum programa que a configuração do projeto mande rodar roda daqui (electron/git-seguro.cjs)
    return rodaGit(base, args, await gitSeguro.preparar(base, [...FIXO, ...args], { ...envGit(), ...(o.indice ? { GIT_INDEX_FILE: o.indice } : {}) }), o);
  };
  const rodaGit = (base, args, g, { aceita = [0], entrada }) => new Promise((res, rej) => {
    const cmd = args.find((a, i) => !a.startsWith('-') && args[i - 1] !== '-c');
    const p = execFile('git', g.args, { cwd: base, maxBuffer: 256 * 1024 * 1024, timeout: ESCREVE.has(cmd) ? 0 : prazo, windowsHide: true, env: g.env }, (err, out, se) => {
      const cod = err ? (typeof err.code === 'number' ? err.code : -1) : 0, saida = String(se) + String(out);
      const estranha = /dubious ownership/.test(saida) && `O Git não abre ${base} porque a pasta é de outra conta do computador (acontece com HD externo). Se ela é sua, rode isto no terminal e tente de novo: git config --global --add safe.directory "${base.replace(/\\/g, '/')}"`;
      if (aceita.includes(cod) && !(cod && estranha)) return res({ cod, out: String(out), erro: String(se) });
      const sumiu = err?.code === 'ENOENT' && !fs.existsSync(base) && `A pasta do projeto não está mais em ${base}. Se ela mudou de nome ou de lugar, volte como era e tente de novo.`;
      const x = new Error(estranha || sumiu || (err?.code === 'ENOENT' ? 'O Git não está instalado neste computador. Instale em git-scm.com e tente de novo.' : R.curto(String(se || err?.message).trim().split('\n').slice(-3).join(' '), 300)));
      x.saida = saida; x.morreu = !!err?.signal; rej(x);
    });
    if (entrada != null) { p.stdin?.on('error', () => {}); p.stdin?.end(entrada); }
  });
  /** O mesmo Git, com o que ele escreve entregue aos pedaços: um vídeo não cabe na memória. `pedaco` devolve false quando já viu o que queria. */
  const pedacos = async (base, args, pedaco) => { const g = await gitSeguro.preparar(base, [...FIXO, ...args], envGit()); return new Promise((res, rej) => {
    const p = spawn('git', g.args, { cwd: base, env: g.env, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); let chega = false;
    p.stdout.on('data', (b) => { if (!chega && pedaco(b) === false) { chega = true; p.kill(); } }); p.on('error', rej); p.on('close', (cod) => res(chega || cod === 0));
  }); };
  let gitServe = false;
  /** Conferido antes de criar a tarefa: descobrir no fim que o Git não junta seria pior. */
  const conferirGit = async (base) => {
    if (gitServe) return;
    const v = J.gitAntigo((await git(base, ['version'])).out);
    if (v) throw new Error(`O Git deste computador é antigo (${v}) e não junta com segurança. Instale o novo em git-scm.com e tente de novo.`);
    gitServe = true;
  };
  const ramoDe = async (base) => (await git(base, ['symbolic-ref', '--short', '-q', 'HEAD'], { aceita: [0, 1] })).out.trim();
  const temCommit = async (base) => (await git(base, ['rev-parse', '-q', '--verify', 'HEAD^{commit}'], { aceita: [0, 1, 128] })).out.trim();
  const noMeio = async (base) => (await git(base, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], { aceita: [0, 1, 128] })).out.trim();
  /** O projeto parou no meio de uma junção, de um cherry-pick ou de um revert, ou ainda tem arquivo em conflito? Gravar tudo agora gravaria as marcas do conflito. */
  const parado = async (base) => { for (const h of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']) if ((await git(base, ['rev-parse', '-q', '--verify', h], { aceita: [0, 1, 128] })).out.trim()) return true; return !!(await git(base, ['ls-files', '-u', '-z'])).out; };
  /** Autor dos commits: o do Git da pessoa; sem nome configurado, assina como trama. */
  const autor = async (base) => ((await git(base, ['config', 'user.email'], { aceita: [0, 1] })).out.trim() ? [] : ['-c', 'user.name=trama', '-c', 'user.email=trama@localhost']);

  async function projeto(root) {
    const dir = path.resolve(String(root || ''));
    const topo = (await git(dir, ['rev-parse', '--show-toplevel'], { aceita: [0, 128] })).out.trim();
    const nome = path.basename(dir);
    if (!topo || !(await temCommit(dir))) return { root: dir, nome, ramo: '', semGravar: 0, pronto: false };
    const st = (await git(dir, ['status', '--porcelain=v1', '-z', '--untracked-files=normal'])).out.split('\0').filter(Boolean);
    return { root: dir, nome, ramo: await ramoDe(dir), semGravar: st.length, pronto: true };
  }
  /**
   * Projeto sem histórico: cria o Git e grava a primeira versão, sem levar chaves nem node_modules.
   * `novo`: a pasta acabou de nascer pelo trama (electron/comecar.cjs), a pedido da pessoa. Não pergunta de novo e
   * nunca usa um Git que esteja numa pasta de cima.
   */
  async function preparar(root, novo = false) {
    const dir = path.resolve(String(root || ''));
    if (!novo && (await projeto(dir)).pronto) return projeto(dir);
    if (!novo && !(await confirmar({ titulo: 'Criar o histórico deste projeto?', detalhe: `${dir}\n\nO trama cria o histórico de versões (Git) e grava a primeira versão. Fica tudo neste computador.`, botao: 'Criar histórico', icone: 'history' }))) return null;
    const topo = novo ? '' : (await git(dir, ['rev-parse', '--show-toplevel'], { aceita: [0, 128] })).out.trim();
    if (!topo) await git(dir, ['init', '-b', 'main']);
    const gi = path.join(dir, '.gitignore');
    const atual = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
    const linhas = atual.split(/\r?\n/).map((l) => l.trim().replace(/^\/|\/$/g, ''));
    const falta = ['node_modules', '.env', '.env.local'].filter((l) => !linhas.includes(l) && !(l.startsWith('.env') && (linhas.includes('.env*') || linhas.includes('.env.*'))));
    if (falta.length) fs.writeFileSync(gi, atual + (atual && !atual.endsWith('\n') ? '\n' : '') + falta.join('\n') + '\n');
    const vai = (await git(dir, ['ls-files', '-z', '--others', '--cached', '--exclude-standard'])).out.split('\0').filter(Boolean);
    const seg = vai.find((f) => R.SEGREDO.test(f));
    if (seg) throw new Error(`Parei: ${seg} parece guardar chaves ou senhas. Coloque no .gitignore e tente de novo.`);
    const outro = vai.find((f) => f.endsWith('/'));
    if (outro) throw new Error(`Parei: a pasta ${outro.slice(0, -1)} já tem um histórico próprio e chegaria vazia aos agentes. Abra ela como projeto, ou coloque no .gitignore e tente de novo.`);
    // só esta pasta: com um Git perdido numa pasta de cima, "tudo" levaria as coisas de fora do projeto
    await git(dir, ['add', '-A', '--', '.']);
    await git(dir, [...await autor(dir), 'commit', '--only', '--allow-empty', '-m', 'Primeira versão', '--', '.']);
    return projeto(dir);
  }

  const lerElo = (copia) => { try { const f = path.join(copia, '.git'); return fs.lstatSync(f).isFile() ? fs.readFileSync(f, 'utf8') : ''; } catch { return ''; } };
  /**
   * O arquivo .git da cópia diz a que projeto ela pertence. Se o agente trocou, o Git leria a configuração de outro
   * lugar, e uma configuração pode mandar rodar programas. Nada do Git roda na cópia sem esta conferência.
   */
  const conferirElo = (t) => { if (lerElo(t.copia) !== t.elo) throw new Error('A ligação desta cópia com o projeto foi alterada. Por segurança, parei. Descarte a tarefa e crie de novo.'); };
  const naCopia = (t) => path.join(t.copia, t.prefixo || '.');
  const mesma = (...ps) => { const [a, b] = ps.map((x) => { const y = x.replace(/[\\/]+$/, ''); return win ? y.toLowerCase() : y; }); return a === b; };
  /** Projeto numa subpasta: se ela virou um atalho, o agente abriria (e editaria livre) fora da cópia. */
  const conferirPasta = (t) => {
    if (!mesma(real(naCopia(t)), path.join(real(t.copia), t.prefixo || '.'))) throw new Error('A pasta do projeto nesta cópia foi trocada. Por segurança, parei. Descarte a tarefa e crie de novo.');
  };
  /**
   * Repositório dentro da cópia: o Git leria a configuração dele, que pode mandar rodar programas, e levaria para o
   * projeto só um ponteiro (a pasta chegaria vazia). Só passam os submódulos do projeto, ligados ao próprio projeto.
   */
  async function conferirAninhados(t) {
    const sai = (f) => { throw new Error(`Parei: a pasta ${f.replace(/\/$/, '')} tem um histórico próprio (.git) e entraria vazia no projeto. Peça para o agente apagar o .git de dentro dela.`); };
    const novo = (await git(t.copia, ['ls-files', '--others', '--exclude-standard', '-z'])).out.split('\0').find((f) => f.endsWith('/'));
    if (novo) sai(novo);
    const links = (s) => s.split('\0').filter((l) => l.startsWith('160000 ')).map((l) => l.slice(l.indexOf('\t') + 1));
    const tem = links((await git(t.copia, ['ls-files', '-s', '-z'])).out);
    if (!tem.length) return;
    const certos = new Set();
    for (const v of [t.baseCommit, `refs/heads/${t.base}`]) for (const f of links((await git(t.root, ['ls-tree', '-r', '-z', v], { aceita: [0, 128] })).out)) certos.add(f);
    const doProjeto = real(path.resolve(t.root, (await git(t.root, ['rev-parse', '--git-common-dir'])).out.trim()));
    for (const f of tem) {
      if (!certos.has(f)) sai(f);
      const g = path.join(t.copia, f, '.git'), st = fs.lstatSync(g, { throwIfNoEntry: false });
      if (!st) continue;
      const alvo = st.isFile() ? /^gitdir: (.+?)\s*$/.exec(fs.readFileSync(g, 'utf8'))?.[1] : null;
      const rel = alvo ? path.relative(doProjeto, real(path.resolve(path.dirname(g), alvo))) : '..';
      if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) sai(f);
    }
  }
  /** De onde a cópia se compara: o ponto em que saiu do ramo principal, ou o que está sendo juntado nela. */
  const referencia = async (t) => (await noMeio(t.copia)) || (await git(t.copia, ['merge-base', 'HEAD', `refs/heads/${t.base}`], { aceita: [0, 1, 128] })).out.trim() || t.baseCommit;
  const filaIndice = new Map(); // tarefa -> o que está mexendo no índice da cópia agora
  /** O que muda o índice da cópia anda um por vez: a lista da tela não pode cair no meio de uma junção. Quem está na fila não chama a fila. */
  const noIndice = (id, fn) => { const p = (filaIndice.get(id) ?? Promise.resolve()).catch(() => {}).then(fn); filaIndice.set(id, p); return p; };
  /**
   * O arquivo de ganchos que o projeto já tinha fica na cópia com os avisos do trama dentro, e o Git não olha para ele.
   * Se a parte do projeto mudou, ela entra no índice sem os avisos: aparece na lista e vai junto na junção.
   */
  const anotarNossos = (t) => noIndice(t.id, () => anotarJa(tarefas.get(t.id) ?? t));
  async function anotarJa(t) {
    for (const { arquivo } of (t.nossos ?? []).filter((x) => x.doProjeto)) {
      const f = path.join(t.copia, arquivo), so = `:(top,literal)${arquivo}`, [marca, , atual] = (await git(t.copia, ['ls-files', '-s', '-t', '-z', '--', so])).out.split(' ');
      if (marca === 'M') continue; // duas versões se encontraram aqui, e o agente ainda vai resolver
      if (!fs.existsSync(f)) { if (atual) await git(t.copia, ['update-index', '--force-remove', '--', arquivo]); continue; }
      const disco = lerTexto(f); if (disco === null) continue; // atalho, ou não deu para ler: soNaCopia guarda
      const versoes = []; for (const v of ['', 'HEAD']) { const r = await git(t.copia, ['show', `${v}:${arquivo}`], { aceita: [0, 128] }); if (!r.cod) versoes.push([v, r.out]); }
      const igual = versoes.find(([, x]) => semNossos(arquivo, disco, x) === x), texto = igual ? igual[1] : semNossos(arquivo, disco, versoes.at(-1)?.[1] ?? '{}');
      if (texto === null) continue;
      // o que ninguém mudou fica com o número que já tinha: ler e gravar de novo estragaria outra codificação
      const novo = igual ? (await git(t.copia, ['rev-parse', `${igual[0]}:${arquivo}`])).out.trim() : (await git(t.copia, ['hash-object', '-w', `--path=${arquivo}`, '--stdin'], { entrada: texto })).out.trim();
      if (novo === atual && marca === 'S') continue;
      // o número e a marca numa vez só: entre as duas, um "add" levaria os avisos do trama
      await git(t.copia, ['update-index', '--add', '--cacheinfo', `100644,${novo},${arquivo}`, '--skip-worktree', '--', arquivo]);
    }
  }
  /** O que o trama pôs num projeto que não tinha o arquivo, e que ninguém mudou: não é trabalho de ninguém. */
  const soltos = (t) => (t.nossos ?? []).filter((x) => !x.doProjeto && x.digital === resumo(lerTexto(path.join(t.copia, x.arquivo)) ?? '')).map((x) => x.arquivo);
  const NA_TELA = 2000;
  const arquivos = async (id) => (await todosArquivos(id)).slice(0, NA_TELA);
  const recentes = new Map(); // id -> { em, l, ref }: ler cem arquivos seguidos não refaz a lista cem vezes
  /** Impressão dos arquivos mudados: troca quando qualquer um deles muda, mesmo com a mesma conta de linhas. */
  function retratoDe(t, l) {
    const h = crypto.createHash('sha1');
    for (const x of l) { const st = fs.lstatSync(path.join(t.copia, x.arquivo), { throwIfNoEntry: false }); h.update(`${x.arquivo}\0${x.mais}\0${x.menos}\0${st ? `${st.mtimeMs}\0${st.size}` : ''}\n`); }
    return h.digest('hex').slice(0, 16);
  }
  /** O retrato deste instante, para o parecer da IA valer só para o que ela leu. */
  async function retrato(id) { const t = pegar(id); if (t.juntada) return t.retrato ?? ''; const l = await todosArquivos(id); anotar(id, l); return pegar(id).retrato; }
  /** Um atalho para bibliotecas que o agente fez não é trabalho: juntar poria ele no lugar das bibliotecas do projeto. */
  const atalhoDeLibs = (t, f) => {
    const p = path.join(t.copia, f); if (!DE_LIBS.test(f) || !fs.lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink()) return false;
    const r = path.relative(t.copia, path.resolve(path.dirname(p), fs.readlinkSync(p))).replace(/\\/g, '/'); return r.startsWith('..') || path.isAbsolute(r) || /(?:^|\/)(?:node_modules|\.?venv)$/.test(r); // um "vendor" para outra pasta do próprio trabalho é trabalho
  };
  async function todosArquivos(id) {
    const t = pegar(id);
    if (t.juntada) return t.arquivos ?? [];
    if (!fs.existsSync(t.copia)) return [];
    conferirElo(t); await anotarNossos(t);
    const ref = await referencia(t);
    const l = (await git(t.copia, ['diff', ...DIFF, '--no-renames', '--numstat', '-z', ref])).out.split('\0').filter(Boolean)
      .map((x) => { const [a, b, ...f] = x.split('\t'); return { arquivo: f.join('\t'), mais: Number(a) || 0, menos: Number(b) || 0, novo: false }; });
    const adic = new Set((await git(t.copia, ['diff', ...DIFF, '--no-renames', '--name-only', '--diff-filter=A', '-z', ref])).out.split('\0').filter(Boolean));
    for (let i = l.length - 1; i >= 0; i--) { l[i].novo = adic.has(l[i].arquivo); if (l[i].novo && atalhoDeLibs(t, l[i].arquivo)) l.splice(i, 1); }
    const meus = soltos(t); for (const f of (await git(t.copia, ['ls-files', '--others', '--exclude-standard', '-z'])).out.split('\0').filter((x) => x && !meus.includes(x) && !atalhoDeLibs(t, x))) l.push({ arquivo: f, mais: l.length < NA_TELA ? linhasDe(path.join(t.copia, f)) : 0, menos: 0, novo: true });
    l.sort((a, b) => a.arquivo.localeCompare(b.arquivo));
    recentes.set(id, { em: Date.now(), l, ref });
    return l;
  }
  const lerTexto = (f, max = 400_000) => { try { const st = fs.lstatSync(f); if (!st.isFile() || st.size > max) return null; const b = fs.readFileSync(f); return b.subarray(0, 4000).includes(0) ? null : b.toString('utf8'); } catch { return null; } };
  const linhasDe = (f) => { const s = lerTexto(f); return s ? s.split('\n').length - (s.endsWith('\n') ? 1 : 0) : 0; };
  /** As mudanças de um arquivo, em texto. Só arquivos da lista (nada de caminho vindo da tela). */
  async function diff(id, arquivo) {
    const t = pegar(id);
    const r = recentes.get(id), novo = !!r && !t.juntada && Date.now() - r.em < 4000 && fs.existsSync(t.copia);
    if (novo) conferirElo(t); // a pasta .git da cópia é conferida toda vez
    const a = (novo ? r.l : await todosArquivos(id)).find((x) => x.arquivo === arquivo);
    if (!a) throw new Error('Esse arquivo não mudou nesta tarefa.');
    if (t.juntada) return (await git(t.root, ['diff', ...DIFF, '--no-renames', `${t.juntada.commit}^1`, t.juntada.commit, '--', `:(top,literal)${a.arquivo}`])).out.slice(0, 400_000);
    const d = (await git(t.copia, ['diff', ...DIFF, '--no-renames', novo ? r.ref : await referencia(t), '--', `:(top,literal)${a.arquivo}`])).out;
    if (d) return d.slice(0, 400_000);
    const f = path.join(t.copia, a.arquivo), s = lerTexto(f);
    // arquivo novo e vazio: o cabeçalho do Git, que a tela traduz (src/data/frota.ts semLinhas)
    if (s == null) { try { return fs.lstatSync(f).size > 400_000 ? 'too large\n' : ''; } catch { return ''; } }
    return !s ? 'new file mode 100644\n' : `@@ -0,0 +1,${a.mais} @@\n` + s.replace(/\n$/, '').split('\n').map((l) => '+' + l).join('\n');
  }
  const conta = new Map(); // id -> timer
  function anotar(id, l) {
    const t = tarefas.get(id); if (!t || t.juntada) return;
    const m = { arquivos: l.length, mais: l.reduce((s, x) => s + x.mais, 0), menos: l.reduce((s, x) => s + x.menos, 0) }, retrato = retratoDe(t, l);
    const nomes = l.slice(0, 300); // a teia mostra em que arquivos cada agente mexe
    if (JSON.stringify([m, nomes, retrato]) !== JSON.stringify([t.mudou, t.arquivos, t.retrato])) por(id, { ...t, mudou: m, arquivos: nomes, retrato });
  }
  /** Refaz a conta do que mudou, no máximo a cada 1,5 s por tarefa. */
  const contar = (id, ms = 1500) => {
    if (conta.has(id) && ms) return;
    clearTimeout(conta.get(id));
    conta.set(id, setTimeout(async () => {
      conta.delete(id);
      try {
        anotar(id, await todosArquivos(id));
      } catch { /* cópia no meio de uma operação: tenta no próximo sinal */ }
    }, ms));
  };

  /* ---------- sinais dos agentes ---------- */
  let ligando = null;
  const ligar = () => (ligando ??= ligarJa().catch((e) => { ligando = null; throw e; }));
  async function ligarJa() {
    servidor = http.createServer((req, res) => {
      const passe = req.headers['x-trama-frota'], id = req.method === 'POST' && req.url === '/sinal' ? [...vivos].find(([, v]) => v.passe === passe)?.[0] : null;
      if (!id) { req.resume(); res.writeHead(403).end(); return; }
      const partes = []; let n = 0;
      req.on('data', (c) => { n += c.length; if (n <= MAX_CORPO) partes.push(c); });
      req.on('end', () => {
        if (vivos.get(id)?.passe !== passe) { res.writeHead(403).end(); return; } // enquanto o aviso chegava, a tarefa mudou de mãos
        let d = null;
        if (n <= MAX_CORPO) try { d = JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { /* corpo estranho: ignora */ }
        // sem entender o pedido, ninguém aprovou: o erro faz cada programa negar ou perguntar no terminal dele
        if (!d || typeof d !== 'object') { res.writeHead(400).end(); return; }
        try { sinal(id, d, res); } catch { if (!res.writableEnded) res.writeHead(500).end(); }
      });
    });
    servidor.requestTimeout = 0; servidor.timeout = 0;
    try { await new Promise((ok, erro) => { servidor.once('error', erro); servidor.listen(0, '127.0.0.1', ok); }); } catch (e) { servidor = null; throw e; }
    servidor.unref?.();
    porta = servidor.address().port;
  }
  const responder200 = (res, corpo = {}) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(corpo));
  /** O fim da conversa que o programa grava (uma linha JSON por acontecimento). Vazio se ela ainda não existe. */
  const lerFim = (f) => {
    try {
      const st = fs.statSync(f); if (!st.isFile()) return '';
      const b = Buffer.alloc(Math.min(st.size, 512 * 1024)), fd = fs.openSync(f, 'r');
      try { fs.readSync(fd, b, 0, b.length, st.size - b.length); } finally { fs.closeSync(fd); }
      return b.toString('utf8');
    } catch { return ''; }
  };
  /** O que as regras de cada agente precisam saber desta tarefa. */
  const ficha = (t, mais) => {
    const e = mais?.env ?? vivos.get(t.id)?.env ?? env();
    return { agente: t.agente, pasta: naCopia(t), raiz: t.copia, elo: t.elo, fora: path.join(CONFIG, t.id), comum: path.join(CONFIG, 'copilot'), arquivo: path.join(CONFIG, `${t.id}.json`), casa: (win ? e.USERPROFILE : e.HOME) || os.homedir(), env: e, win, sessaoId: t.sessaoId, modelo: t.modelo, esforco: t.esforco, lerFim, nossas: vivos.get(t.id)?.nossas, ...mais };
  };
  const conversaDe = (t, v) => (v.conversa ??= AGENTES[t.agente].conversa?.(ficha(t)));
  const mexeu = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };

  /** Chegou um aviso. Cada programa fala de um jeito: as regras dele traduzem e dizem quem decide. */
  function sinal(id, cru, res) {
    const t = tarefas.get(id), v = vivos.get(id), a = AGENTES[t.agente], r = a.ler(cru, ficha(t));
    if (!r) { responder200(res, a.nada(cru)); return; }
    if (typeof r.conversa === 'string' && path.isAbsolute(r.conversa) && r.conversa.endsWith('.jsonl')) v.conversa = r.conversa;
    for (const d of r.avisos) aviso(id, d);
    if (r.quem === 'quadro' && !liberado(pegar(id), r.pedido)) { segurar(id, { pid: crypto.randomUUID(), res, dados: r.pedido, cru, ajudante: !!r.ajudante }); return; }
    if (r.quem === 'negar') aviso(id, { ...r.pedido, hook_event_name: 'PostToolUseFailure', error: r.motivo }); // negado aqui, ele não conta como terminou
    if (r.quem === 'quadro') v.sins.push(oque(r.pedido)); // liberado: o fim dele também não responde outro pedido igual
    responder200(res, r.quem === 'negar' ? a.resposta(cru, false, r.motivo) : r.quem ? a.resposta(cru, true) : a.nada(cru));
    if (r.tarde) void olharDepois(id, v, r.tarde);
  }
  const oque = (x) => `${x.tool_name}\0${R.permissaoDe(x.tool_name, x.tool_input).texto}`;
  /** Fecha um pedido sem decidir por ninguém: cada programa sabe o que fazer com isso. */
  const soltar = (id, p) => { p.feito = true; if (!p.res.writableEnded) responder200(p.res, AGENTES[tarefas.get(id)?.agente]?.largar(p.cru)); };
  /** A pessoa decide: o pedido fica aberto e aparece no quadro. */
  function segurar(id, p) {
    // ninguém aprova o que não dá para ler, e um pedido assim não pode parar os que vêm depois
    try { oque(p.dados); if (!R.aplicarSinal(tarefas.get(id), 'PermissionRequest', p.dados, agora()).permissao) throw new Error('sem texto'); }
    catch { p.feito = true; responder200(p.res, AGENTES[tarefas.get(id).agente].resposta(p.cru, false, 'O trama não entendeu este pedido.')); return; }
    const fila = filas.get(id) ?? []; filas.set(id, fila);
    // quando a conexão do Cursor cai, ele refaz a vez e o mesmo pedido chega de novo: vale o mais novo
    const i = AGENTES[tarefas.get(id).agente].repete ? fila.findIndex((x) => oque(x.dados) === oque(p.dados) && x.dados.cwd === p.dados.cwd) : -1;
    if (i < 0) fila.push(p); else { const [velho] = fila.splice(i, 1, p); p.pid = velho.pid; soltar(id, velho); }
    // a pessoa respondeu no terminal (ou o agente desistiu): a conexão fecha sem a nossa resposta
    p.res.on('close', () => { if (!p.feito) tirar(id, p); });
    if (fila[0] === p) mostrar(id);
  }
  /** O que a conversa mostra de um recado: o texto da pessoa, ou uma linha do próprio trama. */
  const fala = (diz) => (typeof diz === 'string' ? { de: 'voce', texto: diz } : diz);
  /** O aviso vira conversa: o que a pessoa digitou direto no terminal, e como cada vez do agente terminou. */
  function virarFala(id, ev, d, antes) {
    const t = tarefas.get(id);
    if (ev === 'UserPromptSubmit') {
      const l = vivos.get(id)?.recados ?? [], inteiro = String(d.prompt ?? '').trim(), vieram = l.filter((r) => !inteiro || inteiro.includes(r.frase));
      // o recado do quadro entra aqui, quando o agente confirma. A frase do trama ("leia o recado no arquivo…") não é da pessoa
      for (const r of vieram) l.splice(l.indexOf(r), 1);
      for (const diz of new Set(vieram.map((r) => r.diz))) falar(id, fala(diz));
      const x = vieram.reduce((s, r) => s.replace(r.frase, ' '), inteiro).trim(), dela = !!x && !R.fraseDoTrama(x);
      if (dela) falar(id, { de: 'voce', texto: x });
      if (dela || vieram.some((r) => typeof r.diz === 'string')) conserto.pessoa(id);
      else if (t.confere?.mandou || vieram.some((r) => r.diz?.oque === 'conserta')) { // quem pediu foi o trama, e a frase pode ter ido na abertura do programa
        conserto.chegou(id); const x2 = tarefas.get(id); if (x2.passos?.at(-1)?.tipo === 'voce') por(id, { ...x2, passos: [...x2.passos.slice(0, -1), { ...x2.passos.at(-1), tipo: 'conserta' }] });
      }
      return;
    }
    if (ev === 'Ajudantes') { const texto = String(d.last_assistant_message ?? '').trim().slice(0, 6000), passos = R.vezDe(t); if (texto || passos.length) falar(id, { de: 'agente', quem: t.agente, texto, passos, fim: 'segue' }); return; }
    const fim = ev === 'Stop' ? 'terminou' : ev === 'StopFailure' ? 'falhou' : t.interrompida && !antes.interrompida ? 'interrompeu' : ev === 'SessionEnd' && t.atividade === 'saiu' ? 'caiu' : '';
    if (!fim || !(NO_MEIO.test(antes.atividade) || (ev === 'Stop' && t.resposta && t.resposta !== antes.resposta))) return;
    falar(id, { de: 'agente', quem: t.agente, texto: ev === 'Stop' ? t.resposta : '', passos: R.vezDe(t), fim, ...(ev === 'StopFailure' ? { motivo: t.falha } : {}) });
  }
  /** O que o agente escreveu numa pasta que o Git costuma ignorar ("out/relatorio.txt"): a junção não leva, e a pessoa precisa saber. */
  function escreveu(t, d) {
    if (!R.edita(d.tool_name) || d.tool_name === 'Delete') return t;
    const l = R.arquivosDe(d.tool_input).map((f) => relDentro(f, t.copia, path.resolve(naCopia(t), typeof d.cwd === 'string' ? d.cwd : '.'))?.replace(/\\/g, '/')).filter((f) => f && R.seRefaz(f) && !f.split('/').includes(t.pasta) && !t.escritos?.includes(f));
    return l.length ? { ...t, escritos: [...(t.escritos ?? []), ...new Set(l)].slice(-300) } : t;
  }
  /**
   * Ajudantes do Claude Code ainda vivos: o número de cada um, e se ele está no fundo. A lista certa vem no fim da vez;
   * antes dela, contam os que foram chamados e os que deram sinal. No Esc, quem está na frente cai com a vez, e quem está
   * no fundo segue escrevendo.
   */
  function contarAjudantes(v, ev, d) {
    const l = v.ajudantes, r = d.tool_response;
    const novo = ev === 'PostToolUse' && r?.status === 'async_launched' ? r.agentId ?? (r.taskType === 'local_workflow' ? r.taskId : '') : '';
    if (novo) l.set(String(novo), true);
    if (d.agent_id && ev === 'PreToolUse' && !l.has(d.agent_id)) l.set(d.agent_id, false);
    if (d.agent_id && ev === 'SubagentStop') l.delete(d.agent_id);
    if (d.ajudantes) v.ajudantes = new Map(d.ajudantes.map((x) => [x, true]));
    else if (ev === 'Interrompido' || d.is_interrupt === true) for (const [x, fundo] of l) if (!fundo) l.delete(x);
  }
  /** Um aviso, já na língua do motor, vira fato. */
  function aviso(id, d) {
    const ev = d?.hook_event_name, v = vivos.get(id);
    if (typeof ev !== 'string' || !tarefas.has(id)) return;
    if (ev === 'Resposta') { // às vezes chega um instante depois do fim da vez
      const t = tarefas.get(id); if (v) v.fala = d.texto;
      if (t.atividade === 'parado' && !t.resposta && !t.interrompida && d.texto) respondeu(id, d.texto);
      return;
    }
    if (v && tarefas.get(id).agente === 'claude') contarAjudantes(v, ev, d);
    if (/^(?:UserPromptSubmit|Acordou)$/.test(ev) && v) { v.fala = ''; v.lida = v.conversa ? mexeu(v.conversa) : 0; } // o fim que já está gravado é da vez passada
    if (ev === 'UserPromptSubmit') v?.term?.leu?.();
    if (ev === 'Stop' && d.last_assistant_message === undefined && v?.fala) d = { ...d, last_assistant_message: v.fala };
    // Permitido no terminal: o Claude Code deixa a conexão do pedido aberta e só conta que a ferramenta rodou. Sem
    // tirar da fila aqui, os próximos pedidos nunca apareceriam.
    if (ev === 'PostToolUse' || ev === 'PostToolUseFailure') {
      const k = oque(d), i = v ? v.sins.indexOf(k) : -1;
      // este já tinha o sim do quadro: o fim dele não responde outro pedido igual, que ainda espera a pessoa
      const passo = d.tool_use_id && tarefas.get(id).passos?.find((x) => x.id === d.tool_use_id);
      if (i >= 0 && (!passo || !passo.pediu)) v.sins.splice(i, 1);
      else { const p = filas.get(id)?.find((x) => oque(x.dados) === k && x.dados.agent_id === d.agent_id); if (p) { tirar(id, p); soltar(id, p); } }
    }
    if (ev === 'SubagentStop') { for (const p of [...(filas.get(id) ?? [])]) if (p.dados.agent_id && p.dados.agent_id === d.agent_id) { tirar(id, p); soltar(id, p); } return; }
    const antes = tarefas.get(id); let n = R.aplicarSinal(antes, ev, d, agora());
    // "recebi" de um programa que já está sendo fechado não prova que ele leu: o recado vai de novo quando a pessoa continuar
    if (ev === 'UserPromptSubmit' && n.porLer?.length && !v?.parando) n = { ...n, porLer: d.prompt ? n.porLer.filter((k) => !String(d.prompt).includes(`/recado-${k}.md`)) : [] };
    // Quem pediu permissão e já terminou a vez não espera mais nada.
    if (/^(?:Stop|StopFailure|UserPromptSubmit|SessionEnd|Interrompido|Ajudantes)$/.test(ev)) { esvaziar(id, (p) => ev !== 'SessionEnd' && p.ajudante); if (v && ev !== 'Ajudantes') v.sins = []; }
    if (ev === 'PostToolUse' || (ev === 'PreToolUse' && antes.agente === 'codex')) n = escreveu(n, d);
    if (ev === 'SessionEnd') n = { ...n, viva: true }; // o fechamento de verdade vem do terminal
    por(id, n); virarFala(id, ev, d, antes);
    if (n.atividade !== 'permissao') mostrar(id); // dois pedidos iguais: um foi respondido, o outro ainda espera
    if (/^(?:Stop|StopFailure|Interrompido)$/.test(ev)) contar(id, 0); else if (ev !== 'SessionEnd') contar(id);
    conserto.sinal(id, ev);
    for (const o of [...ouvintes]) o(id, ev);
  }
  /**
   * Esc no terminal não passa pelos ganchos: sem olhar o fim da conversa, a tela diria "Trabalhando" para sempre. Vale
   * também com um pedido no quadro: no Windows, o mensageiro pode continuar aberto depois que o programa desistiu dele.
   */
  function rondar() {
    for (const [id, v] of vivos) {
      const t = tarefas.get(id);
      if (!t || !/^(?:trabalhando|conferindo|pergunta|permissao)$/.test(t.atividade) || agora() - (t.ultimoSinal ?? 0) < 1500) continue;
      const f = conversaDe(t, v), em = f ? mexeu(f) : 0; if (!em || em === v.lida) continue;
      v.lida = em;
      const r = AGENTES[t.agente].fim(lerFim(f));
      if (r.interrompido) aviso(id, { hook_event_name: 'Interrompido' });
      else if (r.erro) aviso(id, { hook_event_name: 'StopFailure', ...r.erro });
    }
  }
  /** O fim da vez já chegou, mas a resposta final (ou o motivo do erro) o programa só grava um instante depois. */
  async function olharDepois(id, v, falta) {
    for (let i = 0; i < 12; i++) {
      await espera(i ? 200 : 300);
      const t = tarefas.get(id); if (!t || vivos.get(id) !== v) return;
      const outra = falta === 'resposta' && t.atividade !== 'parado'; // a próxima mensagem já estava na fila do terminal
      if (falta !== 'resposta' && /^(?:parado|falhou)$/.test(t.atividade)) return; // outro aviso explicou
      const f = conversaDe(t, v), r = f ? AGENTES[t.agente].fim(lerFim(f), outra) : {};
      if (outra) { if (r.resposta) falar(id, { de: 'agente', quem: t.agente, texto: r.resposta, tarde: true }); return; }
      if (falta === 'resposta') { if (r.resposta) { if (!t.resposta) respondeu(id, r.resposta); return; } }
      else if (r.interrompido) { aviso(id, { hook_event_name: 'Interrompido' }); return; }
      else if (r.erro) { aviso(id, { hook_event_name: 'StopFailure', ...r.erro }); return; }
    }
    if (falta === 'erro') aviso(id, { hook_event_name: 'StopFailure', error: 'unknown' });
  }

  /* ---------- o que só aparece no terminal ---------- */
  /** Perguntas que o programa não conta pelos ganchos: confiar na pasta, entrar na conta, e as que ele faz só na tela. */
  function olharTela(id, v, d) {
    const t = tarefas.get(id), a = AGENTES[t?.agente];
    if (!a || vivos.get(id) !== v) return;
    v.tela = (v.tela + d).slice(-8000);
    if (t.atividade === 'abrindo' && !t.naTela) {
      if (!t.confianca && R.perguntaConfianca(v.tela)) {
        v.tela = '';
        // o projeto não traz ordens próprias para agentes: o trama confirma a pasta, só para esta vez
        if (a.confirmaPasta && v.confia) { v.confia = false; setTimeout(() => v.term?.write('\r'), 300); return; }
        por(id, { ...t, confianca: true }); return;
      }
      const naTela = a.tela?.(R.telaSemEspaco(v.tela));
      if (naTela) { v.tela = ''; const { confianca: _c, ...x } = t; por(id, { ...x, naTela }); return; }
    }
    if (!a.estado) return;
    v.osc = (v.osc + d).slice(-4000);
    const e = a.estado(v.osc);
    // a pessoa já disse sim no quadro, e o programa repete a pergunta na tela: o trama repete a resposta
    if (e === 'pergunta' && v.sim) {
      if (agora() > v.sim.ate) v.sim = null;
      else { const s = R.telaSemEspaco(v.tela); if (a.simNaTela.re.test(s) && s.includes(v.sim.nome)) { v.sim = null; v.tela = ''; setTimeout(() => v.term?.write(a.simNaTela.tecla), 200); } }
    }
    if (!e || e === v.estado) return;
    v.estado = e; clearTimeout(v.relogio);
    // alguns avisos piscam por um instante enquanto ele abre: só conta o que ficou
    v.relogio = setTimeout(() => {
      const x = tarefas.get(id); if (!x || vivos.get(id) !== v) return;
      if (e === 'segue') { if (x.naTela === 'conta') { const { naTela: _n, ...y } = x; por(id, y); } else if (x.atividade === 'pergunta') aviso(id, { hook_event_name: 'Segue' }); }
      else if (e === 'conta' && x.atividade === 'abrindo') { const { confianca: _c, ...y } = x; por(id, { ...y, naTela: 'conta' }); }
      else if (/^(?:trabalhando|conferindo)$/.test(x.atividade)) aviso(id, { hook_event_name: 'Notification', notification_type: 'agent_needs_input', message: e === 'conta' ? 'O programa pede para entrar na conta de novo. Responda no terminal.' : 'A pergunta está no terminal. Responda lá.' });
    }, e === 'segue' ? 0 : e === 'conta' ? 5000 : 1200);
  }
  let ronda = null;
  const mostrar = (id) => {
    const p = filas.get(id)?.[0], t = tarefas.get(id);
    if (!p || !t) return;
    const n = R.aplicarSinal(t, 'PermissionRequest', p.dados, agora()), sempre = n.permissao.sempre && naPasta(t, p.dados), antes = sempre ? liberacoes(t, p.dados.tool_input.command).at(-1) : null;
    const hoje = antes ? digital(t) : null, qual = hoje && antes.digital.startsWith('v3\n') ? mudouEm(antes.digital, hoje) : '', mudou = qual === 'outros' ? 'um dos arquivos que mandam nele' : qual;
    por(id, { ...n, permissao: { ...n.permissao, id: p.pid, sempre, perigo: [foraDaCopia(t, p.dados), n.permissao.perigo].filter(Boolean).join(' '), ...(mudou ? { mudou } : {}) } });
  };
  /** O comando roda onde o agente está, e ele pode ter saído da cópia. */
  const foraDaCopia = (t, d) => (R.terminal(d.tool_name) && typeof d.cwd === 'string' && d.cwd && relDentro(d.cwd, t.copia) === null ? `Roda fora da cópia desta tarefa${relDentro(d.cwd, t.root) === null ? '' : ', direto no seu projeto'}: ${R.visivel(R.curto(d.cwd, 200))}.` : '');
  const tirar = (id, p) => {
    p.feito = true;
    const fila = filas.get(id) ?? [], i = fila.indexOf(p);
    if (i < 0) return;
    fila.splice(i, 1);
    if (i === 0) { const t = tarefas.get(id); if (t) por(id, R.permissaoRespondida(t, agora())); mostrar(id); }
  };
  const esvaziar = (id, fica = () => false) => { const l = filas.get(id) ?? [], f = l.filter(fica); for (const p of l) if (!f.includes(p)) soltar(id, p); if (f.length) filas.set(id, f); else filas.delete(id); };
  /** De um arquivo, para saber se mudou. O que não é um arquivo comum não é aberto: um cano parado travaria o app. */
  const impressao = (f) => { try { const st = fs.statSync(f); return st.isFile() && st.size < 8_000_000 ? resumo(fs.readFileSync(f)).slice(0, 16) : `${st.size}-${st.mtimeMs}`; } catch { return ''; } };
  /**
   * "npm test" faz o que o package.json manda e pode chamar os de dentro; "make test", o que o Makefile manda. Se um deles
   * mudou, a liberação cai e a pessoa vê de novo. Uma linha por arquivo, para o pedido dizer qual. null = não deu para ler.
   */
  const semLer = new Map(); // tarefa -> até quando não tentar de novo
  const digital = (t) => {
    const l = listaManda(t); if (!l) return null;
    const r = l.map((f) => `${f}\t${impressao(path.join(t.copia, f))}`);
    return ['v3', ...r.slice(0, 400), ...(r.length > 400 ? [`outros\t${resumo(r.slice(400).join('\n'))}`] : [])].join('\n');
  };
  /** Os arquivos da cópia que mandam nos comandos, em ordem. null = não deu para ler. */
  const listaManda = (t) => {
    if (semLer.get(t.id) > Date.now()) return null;
    try {
      conferirElo(t);
      const l = execFileSync('git', ['-c', `core.hooksPath=${VAZIO}`, '-c', 'core.fsmonitor=false', '-c', 'core.quotepath=false', 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...MANDAM], { cwd: t.copia, encoding: 'utf8', timeout: 1500, windowsHide: true, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'], env: envGit() });
      const r = new Set(l.split('\0').filter(Boolean)), pastas = new Set(['']);
      for (const f of [...r, path.posix.join((t.prefixo || '').replace(/\\/g, '/'), 'x')]) for (let d = path.posix.dirname(f); d !== '.' && !pastas.has(d); d = path.posix.dirname(d)) pastas.add(d);
      const nomes = (d) => { try { return fs.readdirSync(path.join(t.copia, d), { withFileTypes: true }).flatMap((e) => (e.name.toLowerCase() === '.cargo' ? nomes(path.posix.join(d, e.name)).map((x) => `${e.name}/${x}`) : e.isDirectory() ? [] : [e.name])); } catch { return []; } };
      if (r.size <= 600) for (const d of pastas) for (const x of nomes(d)) if (DE_NOME.has(x.toLowerCase())) r.add(d ? `${d}/${x}` : x);
      return [...r].sort();
    } catch { semLer.set(t.id, Date.now() + 60_000); return null; }
  };
  /** Os mesmos arquivos, com o texto de agora. Um que não abre derruba a licença: não dá para saber o que ele manda. */
  const mandamDe = (t, serve) => {
    const l = listaManda(t)?.filter(serve); if (!l || l.length > 600) return null;
    const r = l.filter((f) => fs.lstatSync(path.join(t.copia, f), { throwIfNoEntry: false })).map((f) => [f, lerTexto(path.join(t.copia, f), 8_000_000)]); return r.some(([, s]) => s === null) ? null : r;
  };
  /** O primeiro arquivo que mudou, entrou ou saiu entre duas digitais. */
  const mudouEm = (de, para) => {
    const [a, b] = [de, para].map((x) => x.split('\n').slice(1)), nome = (x) => x.split('\t')[0];
    return nome(b.find((x) => !a.includes(x)) ?? a.find((x) => !b.some((y) => nome(y) === nome(x))) ?? '');
  };
  /** "npm test" noutra pasta da cópia roda outro package.json: a liberação vale só na pasta da tarefa. */
  const naPasta = (t, d) => typeof d.cwd === 'string' && mesma(real(d.cwd), real(naCopia(t)));
  /**
   * O que cada projeto deixa rodar sem perguntar. Vale por pasta (a de dentro tem o próprio package.json) e pela mesma
   * regra da tarefa: só conferência simples, e enquanto o package.json for o que a pessoa viu.
   */
  let deixados = (() => { try { const o = JSON.parse(fs.readFileSync(LIBERADOS, 'utf8')); return Array.isArray(o) ? o.filter((x) => typeof x?.raiz === 'string' && typeof x.cmd === 'string' && typeof x.digital === 'string') : []; } catch { return []; } })();
  const raizDe = (t) => real(path.resolve(t.root, t.prefixo || '.')), doProjeto = (raiz) => deixados.filter((x) => mesma(x.raiz, raiz));
  // primeiro no disco: se ele recusa, a pessoa vê o erro e nada fica liberado só na memória
  const guardarDeixados = (l) => { const x = l.slice(-400); A.gravar(LIBERADOS, x); deixados = x; };
  const liberados = (raiz) => [...new Set(doProjeto(real(String(raiz))).map((x) => x.cmd))];
  const tirarLiberado = (raiz, cmd) => { const r = real(String(raiz)); guardarDeixados(deixados.filter((x) => !(mesma(x.raiz, r) && x.cmd === cmd))); mudou(); return liberados(r); };
  const liberacoes = (t, cmd) => [...doProjeto(raizDe(t)), ...(t.liberados ?? [])].filter((x) => x.cmd === cmd);
  const liberado = (t, d) => {
    if (!R.podeSempre(d.tool_name, d.tool_input) || !naPasta(t, d)) return false;
    const l = liberacoes(t, d.tool_input.command), h = l.length ? digital(t) : null; return (h !== null && l.some((x) => x.digital === h)) || conserto.deixa(t, d.tool_input.command);
  };
  function responder(id, pid, resposta) {
    const t = pegar(id), p = (filas.get(id) ?? []).find((x) => x.pid === pid);
    if (!p) throw new Error('Este pedido já foi respondido.');
    if (!['sim', 'nao', 'sempre', 'projeto'].includes(resposta)) throw new Error('Resposta inválida.');
    if (resposta === 'sempre' || resposta === 'projeto') {
      if (!R.podeSempre(p.dados.tool_name, p.dados.tool_input) || !naPasta(t, p.dados)) throw new Error('Este comando precisa da sua permissão toda vez.');
      const x = { cmd: p.dados.tool_input.command, digital: digital(t) };
      if (x.digital === null) throw new Error('Não deu para ler os arquivos do projeto agora. Permita só desta vez.');
      if (resposta === 'projeto') guardarDeixados([...deixados, { raiz: raizDe(t), ...x }]); else por(id, { ...t, liberados: [...(t.liberados ?? []), x].slice(-20) });
    }
    p.feito = true;
    const sim = resposta !== 'nao', a = AGENTES[t.agente], v = vivos.get(id);
    if (sim && v && a.simNaTela?.ferramenta === p.dados.tool_name) { v.tela = ''; v.sim = { ate: agora() + 10_000, nome: R.telaSemEspaco(path.basename(String(p.dados.tool_input?.file_path ?? ''))) }; }
    if (sim) v?.sins.push(oque(p.dados));
    const deste = R.combinaCom({ ...p.dados, tool_use_id: '' }, t.copia); por(id, R.mudarPasso(pegar(id), (x) => x.pediu && !x.negado && deste(x), sim ? { pediu: false } : { negado: true }));
    responder200(p.res, a.resposta(p.cru, sim));
    tirar(id, p);
    if (/^(?:sempre|projeto)$/.test(resposta)) for (const q of [...(filas.get(id) ?? [])]) if (liberado(pegar(id), q.dados)) { q.feito = true; v?.sins.push(oque(q.dados)); responder200(q.res, a.resposta(q.cru, true)); tirar(id, q); }
  }
  const esperarSinal = (id, ev, ms) => new Promise((res) => {
    const o = (i, e) => { if (i === id && e === ev) fim(true); };
    const fim = (r) => { ouvintes.delete(o); clearTimeout(tm); res(r); };
    const tm = setTimeout(() => fim(false), ms); ouvintes.add(o);
  });

  /* ---------- agentes ---------- */
  const programa = (agente) => {
    const a = AGENTES[agente];
    if (!a) throw new Error('Este trama não conhece o agente desta tarefa. Atualize o trama e tente de novo.');
    const f = achar(agente);
    if (!f) throw new Error(`O ${a.nome} não está instalado neste computador. Instale em Ajustes, na parte das IAs.`);
    if (trocando(agente)) throw new Error(`O ${a.nome} está sendo atualizado agora. Espere terminar e tente de novo.`);
    const existe = (x) => { try { return fs.statSync(x).isFile(); } catch { return false; } }, listar = (x) => { try { return fs.readdirSync(x); } catch { return []; } };
    const d = a.programa(f, { agente, win, existe, listar, node: achar('node') });
    if (!d) throw new Error(`Não consegui abrir o ${a.nome} deste computador. Instale de novo em Ajustes, na parte das IAs.`);
    return d;
  };
  /** Este agente pode abrir nesta cópia? Conferido antes de mexer em qualquer coisa. Devolve o que ele precisa ter nela. */
  function cabeAqui(t, agente) {
    const a = AGENTES[agente], dir = naCopia(t); a.conferir?.(dir);
    const l = a.naCopia?.((f) => lerTexto(path.join(dir, f)), win) ?? [];
    for (const casa of new Set(l.map((x) => path.dirname(path.join(dir, x.arquivo))))) {
      const st = fs.lstatSync(casa, { throwIfNoEntry: false });
      if (st && !st.isDirectory()) throw new Error(`Neste projeto, ${path.basename(casa)} é um atalho para outra pasta, e o ${a.nome} precisa dela de verdade. Escolha outro agente.`);
    }
    return l;
  }
  /**
   * O que o programa só lê de dentro do projeto (parte dos ganchos do Cursor). Fica na cópia, fora do Git, e nunca entra
   * na junção. Se o projeto já tem o arquivo, o dele continua valendo junto e o Git deixa de olhar o da cópia.
   */
  const porNaCopia = (id) => noIndice(id, () => porJa(id));
  async function porJa(id) {
    const t = pegar(id), dir = naCopia(t); if (!AGENTES[t.agente].naCopia) return;
    const nossos = [];
    for (const { arquivo, texto } of cabeAqui(t, t.agente)) {
      const f = path.join(dir, arquivo), casa = path.dirname(f), no = `${t.prefixo || ''}${arquivo}`;
      const doProjeto = !!(await git(t.copia, ['ls-files', '-z', '--', `:(top,literal)${no}`])).out;
      if (doProjeto) await git(t.copia, ['update-index', '--skip-worktree', '--', no]);
      fs.mkdirSync(casa, { recursive: true }); fs.rmSync(f, { force: true }); fs.writeFileSync(f, texto);
      nossos.push({ arquivo: no, digital: resumo(texto), ...(doProjeto ? { doProjeto } : {}) });
    }
    por(id, { ...pegar(id), nossos });
  }
  /** Antes de encontrar as duas versões, o arquivo que o projeto tem volta a ser o dele. */
  async function devolverNaCopia(t) {
    for (const { arquivo } of (t.nossos ?? []).filter((x) => x.doProjeto)) { if (!(await git(t.copia, ['ls-files', '-z', '--', `:(top,literal)${arquivo}`])).out) continue; await git(t.copia, ['update-index', '--no-skip-worktree', '--', arquivo]); await git(t.copia, ['checkout', 'HEAD', '--', arquivo]); }
    for (const f of soltos(t)) fs.rmSync(path.join(t.copia, f), { force: true });
  }
  const podeAbrir = () => { if (vivos.size >= MAX_VIVOS) throw new Error(`Já são ${MAX_VIVOS} agentes abertos. Pare ou junte um deles antes.`); };
  async function lancar(id, { prompt, retomar = false }) {
    podeAbrir();
    const prog = programa(pegar(id).agente), a = AGENTES[pegar(id).agente];
    cabeAqui(pegar(id), pegar(id).agente); await ligar();
    const passe = crypto.randomBytes(24).toString('hex'), url = `http://127.0.0.1:${porta}/sinal`, confia = !trazOrdens(naCopia(pegar(id)));
    await porNaCopia(id);
    let t = pegar(id);
    if (a.idNosso && !retomar) t = { ...t, sessaoId: crypto.randomUUID() }; // o número da conversa é escolhido aqui
    const e = { ...env(), TRAMA_FROTA_URL: url, TRAMA_FROTA_PASSE: passe, TRAMA_FROTA_AGENTE: t.agente, ...sinalEnv() };
    for (const k of Object.keys(e)) if (/^(CLAUDECODE|CLAUDE_CODE_(ENTRYPOINT|SESSION_ID|SSE_PORT)|ELECTRON_RUN_AS_NODE)$/.test(k) || a.semEnv?.includes(k)) delete e[k];
    // As conexões da IA que a pessoa ligou para a Frota: um passe só desta tarefa, que morre quando o agente fecha.
    const passeIA = await conexoes?.abrirPasse({ dono: `frota-${id}`, quem: `${a.nome}, na tarefa "${t.titulo}"`, para: 'frota' }).catch(() => null), ligadas = CIA.comNomes(passeIA, passeIA ? CIA.nomesDoProjeto(naCopia(t)) : []), nossas = new Set(ligadas.map((c) => c.apelido)), semIA = () => conexoes?.fecharPasse(`frota-${id}`);
    let args;
    try {
      const x0 = ficha(t, { env: e, url, passe, prompt, retomar, confia, ligadas, passeIA, nossas });
      Object.assign(e, a.preparar(x0), CIA.ambiente(passeIA)); args = a.argumentos(x0);
    } catch (err) { semIA(); throw err; }
    // os avisos do agente vêm para este computador: não podem sair pelo proxy da empresa
    if (Object.keys(e).some((k) => /^(?:https?|all)_proxy$/i.test(k) && e[k])) {
      const ks = Object.keys(e).filter((k) => /^no_proxy$/i.test(k));
      for (const k of ks.length ? ks : ['NO_PROXY']) e[k] = [...new Set([...String(e[k] ?? '').split(',').map((x) => x.trim()), '127.0.0.1', 'localhost'])].filter(Boolean).join(',');
    }
    const { permissao: _p, antes: _a, falha: _f, fazendo: _z, pergunta: _q, confianca: _c, naTela: _n, codigo: _k, interrompida: _i, ...limpo } = t;
    const v = { passe, env: e, confia, nossas, tela: '', osc: '', estado: '', fala: '', sins: [], recados: [], ajudantes: new Map() };
    v.fim = new Promise((r) => { v.acabou = r; });
    vivos.set(id, v);
    if (!ronda) { ronda = setInterval(rondar, 1200); ronda.unref?.(); }
    por(id, { ...limpo, viva: true, atividade: 'abrindo', desde: agora(), ultimoSinal: undefined });
    try {
      v.term = abrir(`frota-${id}`, {
        file: prog.file, args: [...prog.antes, ...args], cwd: naCopia(t), env: e, nome: a.nome,
        teclas: { limpa: !!a.ctrlCLimpa, pedido: () => { const x = tarefas.get(id); return String(x?.permissao?.id ?? x?.atividade ?? ''); }, onde: () => { const x = tarefas.get(id)?.atividade; return /^(?:abrindo|permissao|pergunta)$/.test(x) ? 'fora' : NO_MEIO.test(x) ? 'trabalha' : 'campo'; } },
        aoTexto: (d) => olharTela(id, v, d),
        aoSair: (codigo) => {
          clearTimeout(v.relogio); if (vivos.get(id) === v) { vivos.delete(id); semIA(); }
          if (fechando) { v.acabou(); return; } // a próxima abertura conta que ele parou no meio, uma vez só
          if (!vivos.size) { clearInterval(ronda); ronda = null; }
          esvaziar(id);
          if (!tarefas.get(id)?.juntada && NO_MEIO.test(tarefas.get(id)?.atividade)) falar(id, { de: 'agente', quem: tarefas.get(id).agente, texto: '', passos: R.vezDe(tarefas.get(id)), fim: 'caiu' });
          const x = tarefas.get(id);
          if (x) { por(id, x.juntada ? { ...x, viva: false } : R.fechou(x, codigo, agora())); if (!x.juntada) { contar(id, 0); conserto.sinal(id, 'fechou'); } }
          v.acabou();
        },
      });
    } catch (err) { vivos.delete(id); semIA(); por(id, R.fechou(pegar(id), null, agora())); throw err; }
    return publica(pegar(id));
  }
  /** Mensageiro (Codex, Cursor e Antigravity): um comando que nunca muda, para a pessoa confirmar os ganchos uma vez só. */
  function sinalEnv() {
    const f = path.join(PASTA, win ? 'sinal.cmd' : 'sinal.sh');
    // caminhos por variável: um .cmd com acento no caminho (C:\Users\João) é lido errado pelo cmd.exe
    const texto = win ? '@echo off\r\nset ELECTRON_RUN_AS_NODE=1\r\n"%TRAMA_FROTA_EXE%" "%TRAMA_FROTA_SCRIPT%"\r\n' : '#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec "$TRAMA_FROTA_EXE" "$TRAMA_FROTA_SCRIPT"\n';
    // igual, fica como está: outro agente pode estar usando agora
    const bom = () => { try { return fs.readFileSync(f, 'utf8') === texto && (win || !!(fs.statSync(f).mode & 0o100)); } catch { return false; } };
    if (!bom()) { fs.mkdirSync(PASTA, { recursive: true }); fs.rmSync(`${f}.novo`, { force: true }); fs.writeFileSync(`${f}.novo`, texto, { mode: 0o700 }); fs.renameSync(`${f}.novo`, f); }
    return { TRAMA_SINAL: f, TRAMA_FROTA_EXE: mensageiro.exe || process.execPath, TRAMA_FROTA_SCRIPT: mensageiro.script || path.join(__dirname, 'frota-sinal.cjs') };
  }

  /* ---------- ações ---------- */
  const escrever = (t, nome, texto) => {
    const dir = path.join(naCopia(t), t.pasta), cru = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (cru && !cru.isDirectory()) throw new Error('A pasta de recados desta cópia foi trocada. Por segurança, parei. Descarte a tarefa e crie de novo.');
    for (const f of ['.gitignore', nome]) fs.rmSync(path.join(dir, f), { force: true }); // um atalho com esse nome não leva o texto para fora
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, '.gitignore'), '*\n');
    fs.writeFileSync(path.join(dir, nome), texto.endsWith('\n') ? texto : texto + '\n');
    return `${t.pasta}/${nome}`;
  };
  const lerPedido = (s) => { const x = String(s ?? '').trim(); if (!x) throw new Error('Escreva o que o agente deve fazer.'); if (x.length > MAX_PEDIDO) throw new Error('Pedido grande demais. Resuma ou divida em duas tarefas.'); return x; };

  const conhecido = (agente) => { if (!Object.hasOwn(AGENTES, agente)) throw new Error(`Escolha um destes agentes: ${Object.values(AGENTES).map((x) => x.nome).join(', ')}.`); };

  /** `juntar`: a versão que chegou da internet ("origin/main"). A cópia já nasce com as duas histórias juntas, e o agente resolve onde elas bateram. */
  async function criar({ root, pedido, agente, modelo = '', esforco = '', juntar: chegou = '' }) {
    const texto = lerPedido(pedido);
    conhecido(agente);
    if (modelo && !MODELO_OK.test(modelo)) throw new Error('Nome de modelo inválido.');
    if (esforco && !AGENTES[agente].esforcos.includes(esforco)) throw new Error('Nível de esforço inválido.');
    podeAbrir(); programa(agente);
    const p = await projeto(root);
    if (!p.pronto) throw new Error('Este projeto ainda não tem histórico de versões.');
    if (!p.ramo) throw new Error('O projeto está parado numa versão antiga. Volte para o ramo principal e tente de novo.');
    await conferirGit(p.root);
    const topo = path.resolve((await git(p.root, ['rev-parse', '--show-toplevel'])).out.trim());
    const prefixo = (await git(p.root, ['rev-parse', '--show-prefix'])).out.trim();
    const baseCommit = await temCommit(p.root);
    const vinda = chegou ? /^[\w][^\s~^:?*[\\\p{Cc}]*$/u.test(chegou) && !String(chegou).includes('..') && (await git(p.root, ['rev-parse', '-q', '--verify', `${/^[0-9a-f]{40,64}$/.test(chegou) ? '' : 'refs/remotes/'}${chegou}^{commit}`], { aceita: [0, 1, 128] })).out.trim() : '';
    if (chegou && !vinda) throw new Error('A versão que chegou não está mais no projeto. Olhe as novidades de novo.');
    const id = crypto.randomBytes(4).toString('hex'), titulo = R.tituloDe(texto), ramo = R.nomeRamo(titulo, id);
    const slug = R.nomeRamo(p.nome, '').slice(6).replace(/-$/, '').slice(0, 24) || 'projeto';
    const copia = path.join(PASTA, slug, id);
    fs.mkdirSync(path.dirname(copia), { recursive: true });
    // A cópia nasce vazia, e os arquivos só vêm depois: a configuração do projeto pode valer diferente dentro dela, e quem a confere
    // (electron/git-seguro.cjs) precisa olhar já de lá. Se não passar, nada da cópia fica.
    await naVez(topo, () => git(topo, ['worktree', 'add', '--no-checkout', '-b', ramo, copia, baseCommit]));
    try { await git(copia, ['reset', '--hard', '-q']); } catch (err) { await apagarCopia({ root: topo, copia, ramo }, true); throw err; }
    const dentro = path.join(copia, prefixo);
    if (!fs.existsSync(dentro)) { await apagarCopia({ root: topo, copia, ramo }, true); throw new Error('Esta pasta ainda não entrou no histórico do projeto. Grave uma versão dela antes.'); }
    const pasta = fs.existsSync(path.join(dentro, '.trama')) ? `.trama-${id}` : '.trama';
    const t = { id, root: topo, raiz: p.root, projeto: p.nome, titulo, pedido: texto, agente, ...(modelo ? { modelo } : {}), ...(esforco ? { esforco } : {}), ramo, base: p.ramo, baseCommit, ...(vinda ? { vinda } : {}), prefixo, copia, pasta, elo: lerElo(copia), criada: agora(), viva: false, atividade: 'saiu', desde: agora(), turnos: 0, mudou: { arquivos: 0, mais: 0, menos: 0 } };
    tarefas.set(id, t); falar(id, { primeira: true, em: t.criada, de: 'voce', texto });
    return comTrava(id, async () => {
      try {
        let junta = '';
        if (vinda) {
          const ficou = await misturar(t, vinda, cabeAqui(t, agente).map((x) => `${prefixo}${x.arquivo}`)), bateu = [...await abertosEm(t), ...ficou];
          por(id, { ...pegar(id), misturados: bateu.map((arquivo) => ({ arquivo, meu: baseCommit, outra: vinda })) });
          junta = `\n\n${await recadoDaMistura(t, bateu, ficou, baseCommit, ['As novidades do repositório já estão nesta pasta, juntas com o que o projeto tinha.', 'a que o projeto tinha', 'a que chegou'])}`;
        }
        return await lancar(id, { prompt: R.promptInicial(titulo, escrever(t, 'pedido.md', texto + junta + conserto.nota(raizDe(t)))) });
      }
      catch (err) { tarefas.delete(id); conversas.esquecer(id); mudou(); await apagarCopia(t, true); throw err; }
    });
  }
  const temCopia = (t) => { if (!fs.existsSync(t.copia)) throw new Error('A cópia desta tarefa não está mais no computador. Descarte e crie de novo.'); conferirElo(t); conferirPasta(t); };
  const ocupado = (t) => vivos.has(t.id) && t.atividade !== 'parado' && t.atividade !== 'falhou';
  const ajudando = (t) => !!vivos.get(t.id)?.ajudantes.size;
  /** Juntar ou acertar com alguém escrevendo na cópia levaria metade do trabalho. */
  function conferirQuieto(t) {
    if (ocupado(t)) throw new Error('O agente ainda está trabalhando. Espere ele terminar.');
    if (ajudando(t)) throw new Error('Um ajudante do agente ainda está trabalhando. Espere ele terminar, ou feche o agente antes.');
  }

  /** Pedido de ajuste, ou "continue": fala com o agente aberto ou reabre a mesma conversa. */
  const mandar = (id, texto) => comTrava(id, () => mandarJa(id, texto));
  /**
   * `diz` = o que a conversa mostra, quando o texto é do trama e não da pessoa: outro texto, ou uma linha do próprio trama.
   * O erro traz `motivo: 'digitando'` quando há um texto dela no terminal, `'noTerminal'` quando só parece haver (ou há um
   * menu aberto), e `escrito` quando a frase já está lá: o agente ainda pode ler.
   */
  async function mandarJa(id, texto, diz = texto, sozinho = false) {
    let t = pegar(id);
    if (t.juntada) throw new Error('Esta tarefa já está no projeto. Crie outra para continuar.');
    if (ocupado(t)) throw new Error('O agente ainda está trabalhando. Espere ele terminar ou fale com ele no terminal.');
    const v = vivos.get(id), a = AGENTES[t.agente];
    if (v?.estado === 'pergunta' || v?.estado === 'conta') throw new Error('O programa espera uma resposta no terminal. Responda lá e tente de novo.');
    if (!v) podeAbrir();
    temCopia(t); const pedido = lerPedido(texto), tem = v?.term.tem?.();
    // o trama digita no mesmo terminal que ela, e o Enter enviaria os dois textos. Sozinho, ele nem arrisca
    if (tem === 'sim') throw Object.assign(new Error('Há um texto seu sem enviar no terminal deste agente. Envie, ou apague com Ctrl+U, e tente de novo.'), { motivo: 'digitando' });
    if (tem && sozinho) throw Object.assign(new Error('Pode haver um texto seu sem enviar, ou um menu aberto, no terminal deste agente. Veja lá e tente de novo.'), { motivo: 'noTerminal' });
    if (typeof diz === 'string') { conserto.pessoa(id); t = pegar(id); } // foi ela quem falou: a conta das voltas começa de novo
    const n = (t.recados || 0) + 1, novo = R.promptRecado(escrever(t, `recado-${n}.md`, pedido));
    // o que ele fechou sem ler vai junto
    const frase = [...(v ? [] : t.porLer ?? []).map((k) => R.promptRecado(`${t.pasta}/recado-${k}.md`)), novo].join(' ');
    por(id, { ...t, recados: n, porLer: [...(t.porLer ?? []), n] });
    if (!v) {
      // sem nenhuma mensagem trocada, a conversa não foi gravada: começa outra
      try { await lancar(id, t.sessaoId && t.conversou && (a?.temConversa?.(ficha(t)) ?? true) ? { prompt: frase, retomar: true } : { prompt: `${R.promptInicial(t.titulo, `${t.pasta}/pedido.md`)} ${frase}` }); }
      catch (err) { por(id, { ...pegar(id), recados: t.recados, porLer: t.porLer }); throw err; }
      falar(id, fala(diz)); return publica(pegar(id));
    }
    a.garantir?.(ficha(t));
    const r = { frase, diz }; let escrito = false; v.recados.push(r);
    const chegou = esperarSinal(id, 'UserPromptSubmit', 14_000);
    // com um pedido na tela do programa, um Enter do trama responderia a ele no lugar da pessoa
    const digitar = (x) => {
      if (vivos.get(id) !== v) throw new Error('O agente fechou agora. Tente de novo.');
      if (filas.get(id)?.length || /^(?:permissao|pergunta)$/.test(pegar(id).atividade)) { if (!escrito) v.recados.splice(v.recados.indexOf(r), 1); throw new Error('O agente fez um pedido bem agora. Responda a ele e mande o recado de novo.'); }
      v.term.write(x); escrito = true; // daqui em diante a frase pode ser mandada pelo próximo Enter
    };
    try {
      v.term.prender?.(); // o que ela teclar agora sai logo depois do Enter: as letras não se misturam
      if (v.term.noMenu?.()) { v.term.write('\x1b'); await espera(500); } // foi ela quem mandou: o menu fecha, e a frase não cai dentro dele
      try { for (const p of a.digitar?.(frase) ?? [frase, 350, '\r']) if (typeof p === 'number') await espera(p); else digitar(p); v.term.enviou?.(); } finally { v.term.soltar?.(); }
      // nos outros programas, um Enter a mais poderia responder a uma pergunta da tela. E depois que ela digita, ele enviaria o texto dela
      const meio = a.digitar ? null : setTimeout(() => { try { if (!v.term.escreveu?.()) digitar('\r'); } catch { /* chegou um pedido, ou ele fechou */ } }, 6000);
      const ok = await Promise.race([chegou, v.fim.then(() => null)]); clearTimeout(meio);
      if (ok === null) throw new Error('O agente fechou agora. Tente de novo.');
      if (!ok) throw new Error('O agente não confirmou o recado. Abra o terminal da tarefa e confira.');
    } catch (e) { if (escrito && vivos.get(id) === v) e.escrito = true; throw e; }
    return publica(pegar(id));
  }
  const continuar = (id) => comTrava(id, () => mandarJa(id, 'Você foi interrompido. Veja o que já está pronto nesta pasta e continue o pedido de onde parou.', 'Continue de onde parou.'));
  /**
   * Outro agente continua a mesma tarefa, na mesma cópia: o limite do plano do primeiro acabou, ou a pessoa quer outro.
   * O que já foi feito fica, e o novo recebe por escrito o que aconteceu. Se ele não puder abrir aqui, nada muda.
   */
  const passar = (id, agente, texto) => comTrava(id, async () => {
    let t = pegar(id);
    if (t.juntada) throw new Error('Esta tarefa já está no projeto. Crie outra para continuar.');
    conhecido(agente);
    if (agente === t.agente) throw new Error(`O ${AGENTES[agente].nome} já está nesta tarefa.`);
    programa(agente); temCopia(t); cabeAqui(t, agente); conserto.pessoa(id); t = pegar(id);
    if (!vivos.has(id)) podeAbrir();
    const pedido = String(texto ?? '').trim() ? lerPedido(texto) : '', de = AGENTES[t.agente]?.nome ?? 'de outra versão do trama';
    if (vivos.has(id)) {
      await parar(id); t = pegar(id);
      if (vivos.has(id)) throw new Error(`O ${de} não fechou. Espere um instante e tente de novo.`);
    }
    const n = (t.recados || 0) + 1, arq = escrever(t, `recado-${n}.md`, R.recadoDePassagem({ de, pasta: t.pasta, recados: n - 1, base: t.baseCommit, resposta: t.resposta, texto: pedido }));
    por(id, { ...R.passou(t, agente, AGENTES[agente].nome, agora()), recados: n, porLer: [n] });
    try { await lancar(id, { prompt: `${R.promptInicial(t.titulo, `${t.pasta}/pedido.md`)} ${R.promptRecado(arq)}` }); }
    catch (err) { por(id, t); throw err; }
    // só depois que ele abriu: uma passagem que falhou não aparece na conversa como feita
    falar(id, { de: 'trama', oque: 'passou', quem: agente }); if (pedido) falar(id, { de: 'voce', texto: pedido });
    return publica(pegar(id));
  });
  async function parar(id) {
    const t = pegar(id), v = vivos.get(id);
    if (!v) return publica(t);
    esvaziar(id); v.parando = true;
    try { v.term.kill(); } catch { /* já fechou */ }
    await Promise.race([v.fim, espera(process.platform === 'win32' ? 12_000 : 6000)]); // num Windows antigo ainda se pergunta quem está ali
    if (vivos.get(id) === v) v.parando = false; // não fechou: segue trabalhando, e o que ele ler conta como lido
    return publica(pegar(id));
  }

  /** O que existe só na cópia e sumiria com ela: trabalho não gravado e arquivos que o Git ignora (chaves, dados). */
  async function soNaCopia(t) {
    conferirElo(t);
    const sai = async (...a) => (await git(t.copia, a)).out.split('\0').filter(Boolean);
    const novo = (await sai('status', '--porcelain=v1', '-z', '--no-renames', '--ignore-submodules=dirty')).map((x) => x.slice(3)).filter((f) => !atalhoDeLibs(t, f));
    const igual = (f) => { try { const [a, b] = [t.copia, t.root].map((d) => path.join(d, f)), s = fs.lstatSync(a); return s.isSymbolicLink() || (s.isFile() && s.size === fs.statSync(b).size && fs.readFileSync(a).equals(fs.readFileSync(b))); } catch { return false; } };
    // o que o trama pôs para o programa ler; mudado por alguém, já conta como trabalho
    const nosso = (f) => (t.nossos ?? []).some((x) => x.arquivo === f && x.digital === resumo(lerTexto(path.join(t.copia, f)) ?? ''));
    const soNosso = (f) => (f.endsWith('/') ? fs.readdirSync(path.join(t.copia, f), { withFileTypes: true }).every((x) => x.isFile() && nosso(f + x.name)) : nosso(f));
    // o Git às vezes repete: a pasta e, logo depois, cada coisa que está nela
    const fora = (await sai('ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory')).filter((f, i, l) => !(f.endsWith('/') && l[i + 1]?.startsWith(f)));
    // "bin" ao lado de "obj" é o dotnet que monta; sozinha, pode ter programa da pessoa
    const doDotnet = (f) => /(?:^|\/)bin\/$/i.test(f) && fora.some((x) => x.toLowerCase() === `${f.slice(0, -4)}obj/`.toLowerCase());
    const ignorado = fora.filter((f) => !R.seRefaz(f) && !doDotnet(f) && !soNosso(f) && !igual(f));
    // "out" e "dist" se montam de novo, mas não o que o próprio agente escreveu nelas
    const escrito = (t.escritos ?? []).filter((e) => fora.some((f) => e === f || (f.endsWith('/') && e.startsWith(f))) && fs.existsSync(path.join(t.copia, e)) && !igual(e));
    const misturado = [];
    for (const x of (t.nossos ?? []).filter((y) => y.doProjeto)) {
      const s = lerTexto(path.join(t.copia, x.arquivo)); if (s !== null ? x.digital === resumo(s) : !fs.lstatSync(path.join(t.copia, x.arquivo), { throwIfNoEntry: false })) continue;
      const r = await git(t.copia, ['show', `:${x.arquivo}`], { aceita: [0, 128] }); if (s === null || r.cod || semNossos(x.arquivo, s, r.out) !== r.out) misturado.push(x.arquivo);
    }
    const sub = (await sai('ls-files', '-s', '-z')).filter((l) => l.startsWith('160000 ')).map((l) => l.slice(l.indexOf('\t') + 1)).filter((f) => fs.existsSync(path.join(t.copia, f, '.git'))).map((f) => f + '/');
    return [...novo.filter((f) => !soNosso(f)), ...ignorado, ...escrito, ...misturado, ...sub];
  }
  /**
   * Só apaga pastas criadas pela frota, e nunca pelo Git: no Windows ele entra num atalho de pasta (o node_modules do
   * projeto, por exemplo) e apaga o que está do outro lado. Sem `forcar`, a cópia só sai se nada se perde com ela.
   * Devolve null se apagou, ou { motivo, guardados }. Se um programa segura arquivos, tenta por alguns segundos.
   */
  async function apagarCopia(t, forcar) {
    const dentro = path.relative(real(PASTA), real(t.copia));
    if (dentro && !dentro.startsWith('..') && !path.isAbsolute(dentro) && dentro.split(path.sep).length === 2 && fs.existsSync(t.copia)) {
      if (!forcar) {
        let l; try { l = await soNaCopia(t); } catch { return { motivo: 'Não deu para conferir se falta algo dela no projeto.', guardados: [] }; }
        if (l.length) return { motivo: 'Tem arquivos que existem só nela.', guardados: l.slice(0, 50) };
      }
      largar(t.copia);
      for (let i = 0; ; i++) {
        try { await fs.promises.rm(t.copia, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 }); break; } catch {
          if (i === 5) return { motivo: 'Está aberta em outro programa.', guardados: [] };
          await espera(500);
        }
      }
    }
    // a pasta já saiu: aqui só o registro desta cópia. As cópias que a pessoa fez por conta própria não são tocadas
    await naVez(t.root, async () => {
      if (!fs.existsSync(t.copia)) await git(t.root, ['worktree', 'remove', '--force', '--force', t.copia]).catch(() => {});
      await git(t.root, ['branch', forcar ? '-D' : '-d', t.ramo]).catch(() => {});
    });
    // a configuração desta tarefa e, no Cursor, a conversa dela
    for (const f of [`${t.id}.json`, t.id]) if (t.id) try { fs.rmSync(path.join(CONFIG, f), { recursive: true, force: true, maxRetries: 3 }); } catch { /* um programa ainda segura: fica sem uso */ }
    return null;
  }
  const nomes = (l, n = 6) => `${l.slice(0, n).join(', ')}${l.length > n ? ` e mais ${l.length - n}` : ''}`;
  const descartar = (id) => comTrava(id, async () => {
    const t = pegar(id);
    if (!t.juntada) {
      const n = t.mudou.arquivos, longe = (t.escritos ?? []).filter((f) => fs.existsSync(path.join(t.copia, f)));
      if (!(await confirmar({ titulo: `Descartar “${t.titulo}”?`, detalhe: `${n ? `${n === 1 ? '1 arquivo mudado some' : `${n} arquivos mudados somem`} com a cópia.` : 'A cópia desta tarefa é apagada.'}${longe.length ? ` Some também o que o agente escreveu fora do Git: ${nomes(longe)}.` : ''} O projeto não muda. Não dá para desfazer.`, botao: 'Descartar', perigo: true, icone: 'trash' }))) return false;
      await parar(id);
      if (vivos.has(id)) throw new Error('O agente não fechou. Encerre o programa dele no terminal da tarefa e tente de novo.');
      conserto.saiu(id); // a conferência pode estar usando as bibliotecas da cópia
      if (await apagarCopia(t, true)) throw new Error('Não consegui apagar a cópia. Feche os programas que usam essa pasta e tente de novo.');
    } else {
      await parar(id);
      if (vivos.has(id)) throw new Error('O agente não fechou. Encerre o programa dele no terminal da tarefa e tente de novo.');
      const ficou = await apagarCopia(t, false);
      if (ficou) {
        if (!(await confirmar({ titulo: 'Apagar também a cópia que sobrou?', detalhe: `O trabalho aprovado já está no projeto, mas esta cópia ficou no computador. ${ficou.guardados.length ? `Existem só nela: ${nomes(ficou.guardados)}.` : ficou.motivo}\n\n${t.copia}\n\nNão dá para desfazer.`, botao: 'Apagar a cópia', perigo: true, icone: 'trash' }))) return false;
        if (await apagarCopia(t, true)) throw new Error('Não consegui apagar a cópia. Feche os programas que usam essa pasta e tente de novo.');
      }
    }
    conserto.saiu(id); tarefas.delete(id); filas.delete(id); recentes.delete(id); conversas.esquecer(id); mudou(); aoEsquecer(`frota-${id}`);
    return true;
  });

  const temMarcas = (t, f) => { try { const x = path.join(t.copia, f); return fs.lstatSync(x).isFile() && /^(<{7}|>{7}) /m.test(fs.readFileSync(x, 'latin1')); } catch { return false; } };
  const conteudo = async (t, versao, f) => (await git(t.root, ['rev-parse', '-q', '--verify', `${versao}:${f}`], { aceita: [0, 1, 128] })).out.trim();
  /**
   * Depois de um encontro, os arquivos em que ficou um lado só. `agente`: a versão dele, e o que o projeto tinha de novo ali sai.
   * `aqui`: a que o projeto já tinha, e o que chegou do repositório sai. `la`: a que chegou, e o que a pessoa fez ali sai.
   */
  async function umLadoSo(t, versao) {
    const r = { agente: [], aqui: [], la: [] };
    for (const { arquivo, meu, outra } of t.misturados ?? []) {
      const [fim, dele, dela] = await Promise.all([versao, meu, outra || 'HEAD'].map((v) => conteudo(t, v, arquivo)));
      if (fim === dele && fim !== dela) r[outra ? 'aqui' : 'agente'].push(arquivo);
      else if (outra && fim === dela && fim !== dele) r.la.push(arquivo);
    }
    return r;
  }
  /** O trabalho pode sair desta cópia? Sem repositório dentro dela, sem chaves e sem marcas de conflito esquecidas. */
  async function conferirCopia(t) {
    await conferirAninhados(t);
    const l = await todosArquivos(t.id);
    const seg = l.find((x) => R.SEGREDO.test(x.arquivo) && fs.existsSync(path.join(t.copia, x.arquivo)));
    if (seg) throw new Error(`Parei: ${seg.arquivo} parece guardar chaves ou senhas e entraria no projeto. Peça para o agente tirar.`);
    const abertos = (await git(t.copia, ['diff', ...DIFF, '--name-only', '--diff-filter=U', '-z'])).out.split('\0').filter(Boolean);
    // também os que o agente já deu como resolvidos
    const marca = [...new Set([...abertos, ...(t.misturados ?? []).map((x) => x.arquivo)])].find((f) => temMarcas(t, f));
    if (marca) throw new Error(`O arquivo ${marca} ainda tem duas versões misturadas. Peça para o agente acertar.`);
    return l;
  }
  /** Os atalhos para bibliotecas que entraram no índice, e que o projeto não tem. */
  async function libsNoIndice(t, o) {
    const nomes = (l) => l.split('\0').filter((x) => x.startsWith('120000 ')).map((x) => x.slice(x.indexOf('\t') + 1)), achei = nomes((await git(t.copia, ['ls-files', '-s', '-z', '--', ...LIBS], o)).out); if (!achei.length) return [];
    const dele = nomes((await git(t.copia, ['ls-tree', '-z', '--full-tree', await referencia(t), '--', ...achei])).out); return achei.filter((f) => !dele.includes(f) && atalhoDeLibs(t, f));
  }
  /** Tudo o que é trabalho entra no índice. O que o trama pôs na cópia e os atalhos para bibliotecas ficam de fora. */
  async function porTudo(t, o) { await git(t.copia, ['add', '-A'], o); for (const f of [...soltos(t), ...await libsNoIndice(t, o)]) await git(t.copia, ['update-index', '--force-remove', '--', f], o); }
  /**
   * Uma foto do trabalho, em objetos do Git, sem mexer no índice da cópia nem no ramo dela: é o que a conferência roda.
   * `base` e `commit`: a versão do projeto de onde o trabalho saiu.
   */
  async function foto(id) {
    const t = pegar(id); temCopia(t);
    const l = await conferirCopia(t), indice = path.join(CONFIG, `${id}.indice`), commit = await referencia(t);
    const arvore = await noIndice(id, async () => {
      const dono = path.resolve(t.copia, (await git(t.copia, ['rev-parse', '--git-path', 'index'])).out.trim()), { mtimeMs } = fs.statSync(dono);
      fs.mkdirSync(CONFIG, { recursive: true }); for (const f of [indice, `${indice}.lock`]) fs.rmSync(f, { force: true }); // o app fechou no meio de outra foto
      fs.copyFileSync(dono, indice);
      // pela data do índice o Git decide quais arquivos reler: com a data da cópia, uma mudança do mesmo tamanho passaria sem ser vista
      const antes = new Date(mtimeMs - 2000); fs.utimesSync(indice, antes, antes);
      try {
        await porTudo(t, { indice });
        return (await git(t.copia, ['write-tree'], { indice })).out.trim();
      } finally { fs.rmSync(indice, { force: true }); }
    });
    anotar(id, l); return { arvore, commit, base: (await git(t.root, ['rev-parse', `${commit}^{tree}`])).out.trim(), retrato: tarefas.get(id)?.retrato ?? '', mudou: l.length };
  }
  /** Grava o trabalho no ramo da cópia. */
  async function gravarCopia(t) {
    const l = await conferirCopia(t);
    await noIndice(t.id, async () => {
      await porTudo(t);
      const algo = (await git(t.copia, ['diff', ...DIFF, '--cached', '--quiet'], { aceita: [0, 1] })).cod === 1 || await noMeio(t.copia);
      if (algo) await git(t.copia, [...await autor(t.copia), 'commit', '-m', t.titulo, '-m', `Feito na frota do trama com ${comQuem(t)}.`]);
    });
    return l;
  }
  /** Todos os que trabalharam na tarefa: "o Claude Code, o Codex e o Cursor". */
  const comQuem = (t) => { const l = [...(t.jaFez ?? []), t.agente].map((a) => `o ${AGENTES[a]?.nome ?? a}`); return l.length < 2 ? l[0] : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`; };
  const juntar = (id) => comTrava(id, async () => {
    const t = pegar(id);
    if (t.juntada) throw new Error('Esta tarefa já está no projeto.');
    conferirQuieto(t);
    temCopia(t);
    const conferirProjeto = async () => {
      const ramo = await ramoDe(t.root);
      if (ramo !== t.base) throw new Error(`O projeto está no ramo ${ramo || 'sem nome'} e esta tarefa saiu do ${t.base}. Volte para o ${t.base} para juntar.`);
      if (await parado(t.root)) throw new Error('O projeto está no meio de outra junção, ou tem arquivo em conflito. Termine isso antes.');
    };
    await conferirProjeto(); await conferirGit(t.root);
    const l = await gravarCopia(t);
    if (!l.length) { const so = await soNaCopia(t).catch(() => []); throw new Error(so.length ? `Nada para juntar: o que existe nesta cópia está fora do Git do projeto (${nomes(so)}). Copie antes de descartar.` : 'Esta tarefa não mudou nenhum arquivo.'); }
    // daqui em diante vale só a versão conferida, mesmo que o ramo ande
    const versao = await temCommit(t.copia), antes = await J.encontro(git, t.root, 'HEAD', versao);
    if (antes.conflito) return conflito(id, antes.conflito);
    const n = l.length, { agente: so, aqui, la } = await umLadoSo(t, versao), pastas = (await git(t.copia, ['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory'])).out.split('\0').map(R.podeSerResultado).filter((x, i, a) => x && a.indexOf(x) === i);
    const arvore = (await git(t.copia, ['rev-parse', `${versao}^{tree}`])).out.trim(), cf = conserto.aoJuntar(pegar(id), arvore, antes.arvore);
    if (!(await confirmar({ titulo: `Juntar “${t.titulo}” ao projeto?`, detalhe: `${cf.texto ? `${cf.texto}\n\n` : ''}${n === 1 ? '1 arquivo muda' : `${n} arquivos mudam`} em ${t.projeto}, no ramo ${t.base}. Fica neste computador: nada é enviado para o GitHub.${pastas.length ? `\n\nFica de fora ${nomes(pastas.map((f) => f.replace(/\/$/, '')))}, porque o Git deste projeto ignora. Se tem um resultado lá, copie antes.` : ''}${so.length ? `\n\nAtenção: as duas versões não se misturaram em ${nomes(so)}. Fica só a versão do agente, e o que o projeto tinha de novo ali sai.` : ''}${aqui.length ? `\n\nAtenção: a novidade do repositório não se misturou em ${nomes(aqui)}. Fica o que o projeto já tinha, e o que chegou ali sai.` : ''}${la.length ? `\n\nAtenção: o agente ficou só com a versão que chegou em ${nomes(la)}. O que o projeto já tinha ali sai.` : ''}`, botao: 'Juntar', perigo: so.length + aqui.length + la.length > 0 || cf.ruim, icone: 'git-merge' }))) return { ok: false };
    // o projeto pode ter mudado com a pergunta aberta: o encontro é refeito agora, uma junção por vez
    const r = await naVez(t.root, async () => { await conferirProjeto(); return J.avancar({ git, pedacos, root: t.root, versao, titulo: t.titulo, autor: await autor(t.root) }); });
    if (r.conflito) return conflito(id, r.conflito);
    // o que entrou de verdade: o projeto e a conferência podem ter andado com a pergunta aberta
    const entrou = await git(t.root, ['rev-parse', `${r.commit}^{tree}`]).then((x) => x.out.trim(), () => antes.arvore), fim = conserto.aoJuntar(pegar(id), arvore, entrou);
    por(id, { ...pegar(id), juntada: { em: agora(), commit: r.commit, ...(fim.outra ? { outra: true } : fim.junto ? { junto: true } : {}) }, conflito: undefined, arquivos: l.slice(0, NA_TELA), mudou: { arquivos: n, mais: l.reduce((s, x) => s + x.mais, 0), menos: l.reduce((s, x) => s + x.menos, 0) } });
    salvarJa(); conserto.saiu(id);
    await parar(id);
    const sobrou = vivos.has(id) ? { motivo: 'O agente não fechou.', guardados: [] } : await apagarCopia(t, false);
    if (sobrou) por(id, { ...pegar(id), sobrou });
    return { ok: true, sobrou: sobrou?.motivo ?? '', guardados: sobrou?.guardados ?? [], presos: r.presos };
  });
  const conflito = (id, l) => { por(id, { ...pegar(id), conflito: [...new Set(l)].slice(0, 50) }); return { ok: false, conflito: pegar(id).conflito }; };
  /** Trazer o que o projeto tem de novo não pode escrever por cima de trabalho que só existe nesta cópia. */
  async function nadaPorCima(t) {
    const ruim = (t.nossos ?? []).find((x) => { const s = x.doProjeto && lerTexto(path.join(t.copia, x.arquivo)); return typeof s === 'string' && x.digital !== resumo(s) && semNossos(x.arquivo, s, '{}') === null; });
    if (ruim) throw new Error(`O arquivo ${ruim.arquivo} ficou com defeito nesta cópia. Peça para o agente consertar antes de acertar.`);
    // o que o Git ignora na cópia e o projeto passou a guardar: o Git escreveria por cima sem avisar
    const entram = (await git(t.copia, ['diff', '--raw', '--no-abbrev', '--no-renames', '--diff-filter=A', '-z', 'HEAD', `refs/heads/${t.base}`])).out.split('\0'), meus = soltos(t), some = [];
    for (let i = 0; i + 1 < entram.length; i += 2) {
      const f = entram[i + 1]; if (meus.includes(f) || !fs.lstatSync(path.join(t.copia, f), { throwIfNoEntry: false })?.isFile()) continue;
      if ((await git(t.copia, ['hash-object', '--', f])).out.trim() !== entram[i].split(' ')[3]) some.push(f);
    }
    if (some.length) throw new Error(`O projeto agora guarda ${nomes(some)}, e esta cópia tem outra versão, fora do Git. Peça para o agente mudar o nome dela antes de acertar.`);
  }
  /** Traz a versão atual do projeto para a cópia e pede para o agente resolver o encontro das duas. */
  /** Os arquivos em que duas versões bateram e ninguém resolveu ainda. */
  const abertosEm = async (t) => (await git(t.copia, ['diff', ...DIFF, '--name-only', '--diff-filter=U', '-z'])).out.split('\0').filter(Boolean);
  /**
   * Traz a outra versão para a cópia, sem gravar. `delas`: arquivos que o programa lê enquanto trabalha (os ganchos): com as marcas de
   * conflito dentro, ele pararia de avisar o trama. Esses ficam com a versão da cópia, e voltam na resposta.
   */
  async function misturar(t, versao, delas) {
    await git(t.copia, [...await autor(t.copia), 'merge', '--no-ff', '--no-commit', '--no-autostash', '--no-verify-signatures', versao], { aceita: [0, 1] });
    const ficou = (await abertosEm(t)).filter((x) => delas.includes(x));
    for (const f of ficou) { const r = await git(t.copia, ['checkout', '--ours', '--', f]).catch(() => null); await git(t.copia, r ? ['add', '-f', '--', f] : ['rm', '-q', '-f', '--', f]); }
    return ficou;
  }
  /** O que o agente lê quando duas versões se encontraram na pasta dele. `abre`: a primeira frase, e o nome de cada lado. */
  async function recadoDaMistura(t, bateu, ficouMinha, meu, [abre, minha, outra]) {
    const daqui = (f) => path.posix.relative(t.prefixo || '.', f); // o agente está na pasta do projeto, que pode ser uma parte do repositório
    const com = bateu.filter((f) => temMarcas(t, f)), sem = [];
    for (const f of bateu.filter((x) => !com.includes(x))) { // planilha, imagem, ou apagado de um lado: o Git deixa uma das versões
      const aqui = fs.existsSync(path.join(t.copia, f)) ? (await git(t.copia, ['hash-object', '--', f]).catch(() => ({ out: '' }))).out.trim() : '';
      sem.push(`- ${daqui(f)} (ficou ${ficouMinha.includes(f) || aqui === await conteudo(t, meu, f) ? minha : outra})`);
    }
    const partes = [abre];
    if (com.length) partes.push(`Arquivos com as duas versões misturadas (entre as marcas <<<<<<< e >>>>>>>):\n${com.map((f) => `- ${daqui(f)}`).join('\n')}`, 'Resolva cada um mantendo o que as duas mudanças queriam fazer e tire as marcas.');
    if (sem.length) partes.push(`Arquivos que não dá para misturar (não são texto, ou um dos lados apagou). Nesta pasta ficou só uma das versões:\n${sem.join('\n')}`, 'Confira se ficou a versão certa e diga na sua resposta qual ficou em cada um.');
    if (!bateu.length) partes.push('Confira se tudo continua funcionando junto.');
    return `${partes.join('\n\n')}\nDepois rode os testes do projeto, se houver. Não faça commit: o trama grava quando a pessoa aprovar.`;
  }
  const acertar = (id) => comTrava(id, async () => {
    const t = pegar(id);
    if (t.juntada) throw new Error('Esta tarefa já está no projeto.');
    conferirQuieto(t);
    temCopia(t); conserto.pessoa(id);
    const comeca = !(await noMeio(t.copia)), ficouMinha = [];
    if (comeca) {
      await gravarCopia(t); await nadaPorCima(t);
      await noIndice(id, async () => {
        await devolverNaCopia(t); ficouMinha.push(...await misturar(t, `refs/heads/${t.base}`, AGENTES[t.agente].naCopia ? (t.nossos ?? []).map((y) => y.arquivo) : []));
      });
    }
    const bateu = [...await abertosEm(t), ...ficouMinha], meu = await temCommit(t.copia);
    por(id, { ...pegar(id), misturados: [...(t.misturados ?? []).filter((x) => !bateu.includes(x.arquivo)), ...bateu.map((arquivo) => ({ arquivo, meu }))] });
    if (comeca) await porNaCopia(id);
    return mandarJa(id, await recadoDaMistura(t, bateu, ficouMinha, meu, ['O projeto mudou enquanto você trabalhava, e as duas versões se encontraram nesta pasta.', 'a sua', 'a do projeto']), 'Junte a sua versão com o que mudou no projeto e confira de novo.');
  });

  /** O projeto em que esta pasta está, para a licença dos comandos. null = ainda sem histórico. */
  async function lugar(raiz) {
    const dir = path.resolve(String(raiz || '')), topo = (await git(dir, ['rev-parse', '--show-toplevel'], { aceita: [0, 128] })).out.trim(), commit = topo ? await temCommit(dir) : '';
    return commit ? { raiz: real(dir), nome: path.basename(dir), topo: path.resolve(topo), prefixo: (await git(dir, ['rev-parse', '--show-prefix'])).out.trim(), commit } : null;
  }
  const conserto = criarConserto({
    DATA, prazo: prazoPasso, folga: folgaSala, agora, licenciar,
    salas: criarSalas({ PASTA: path.join(DATA, 'conferir'), git, real, win, env, achar: acharPrograma }),
    F: {
      git, real, mesma, mandamDe, lugar, foto, raizDe, por, falar, pegar, conferirQuieto, ler: (id) => tarefas.get(id), todas: () => [...tarefas.values()], aberta: (id) => vivos.has(id),
      esperando: (t) => ajudando(t) || !!filas.get(t.id)?.length || travas.has(t.id), mandar: (id, texto, linha, sozinho) => comTrava(id, () => mandarJa(id, texto, linha, sozinho), sozinho),
    },
  });

  /** Quem segura o fechamento do app: agentes no meio do trabalho, conferências rodando e junções no meio do caminho. */
  const emAndamento = () => [...tarefas.values()].filter((t) => (!t.juntada && (ocupado(t) || ajudando(t) || conserto.emAndamento(t.id))) || travas.has(t.id)).length;
  /** As tarefas com este agente aberto agora, trabalhando ou esperando a pessoa: trocar o programa dele estragaria. */
  const usando = (agente) => [...vivos.keys()].map((id) => tarefas.get(id)).filter((t) => t?.agente === agente).map((t) => t.titulo);
  function fechar() { if (fechando) return; fechando = true; conserto.fechar(); clearInterval(ronda); ronda = null; for (const id of [...filas.keys()]) esvaziar(id); for (const x of conta.values()) clearTimeout(x); salvarJa(); if (fecharTerminais) fecharTerminais(); else for (const v of vivos.values()) try { v.term?.kill(); } catch { /* */ } servidor?.close(); servidor?.closeAllConnections?.(); servidor = null; }
  const pastaDe = (id) => { const t = pegar(id); if (t.juntada) return t.sobrou && fs.existsSync(t.copia) ? t.copia : t.root; temCopia(t); return naCopia(t); };
  /** A pessoa mexeu num arquivo da cópia pelo editor do trama: conta de novo. */
  const tocou = (id) => { if (tarefas.has(id)) contar(id); };
  const copiaAberta = (id) => { const t = pegar(id); if (t.juntada) throw new Error('Esta tarefa já está no projeto: a cópia dela não existe mais.'); return pastaDe(id); };
  /** O Git da Frota e a fila dela, para quem também mexe no projeto (electron/novidades.cjs). */
  const nucleo = { git, pedacos, naVez, autor, ramoDe, parado, temCommit, conferirGit };
  return { nucleo, conferencia: conserto.situacao, ligarConserto: conserto.ligar, conferir: conserto.conferir, consertar: conserto.consertar, conversa, liberados, tirarLiberado, tocou, copiaAberta, referenciaDe: (id) => referencia(pegar(id)), retrato, lista, projeto, preparar, criar, mandar, continuar, passar, parar: async (id) => { if (!vivos.has(id)) await travas.get(id)?.catch(() => {}); return parar(id); }, responder, arquivos, diff, juntar, acertar, descartar, emAndamento, usando, pastaDe, fechar };
}

/** Liga a frota à janela do trama. */
function setup({ getMain, DATA, terminal, ensure, soltar = () => {}, trocando, perguntar, conexoes }) {
  const { ipcMain, dialog, shell, app } = require('electron');
  // no app a pergunta aparece no visual do trama (electron/pergunta.cjs); sem ela, a caixa do sistema
  const pergunta = perguntar ?? (async (p) => (await dialog.showMessageBox(getMain(), { type: p.perigo ? 'warning' : 'question', buttons: p.aviso ? [p.botao] : [p.botao, 'Cancelar'], defaultId: p.perigo && !p.aviso ? 1 : 0, cancelId: p.aviso ? 0 : 1, title: p.janela, message: p.titulo, detail: p.detalhe, ...(p.aviso ? { noLink: true } : {}) })).response === 0);
  const { acharPrograma, envComPath } = require('./caminhos.cjs');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const HOME = require('node:os').homedir(), avisos = [];
  const frota = criarFrota({
    DATA, env: envComPath, trocando, conexoes,
    achar: (a) => acharPrograma(AGENTES[a]?.bin ?? a, a === 'claude' ? [path.join(HOME, '.local', 'bin'), path.join(HOME, '.claude', 'local')] : []),
    abrir: terminal.abrir, fecharTerminais: terminal.fecharTodos, aoEsquecer: terminal.esquecer, largar: (pasta) => { soltar(pasta); terminal.fecharEm(pasta); },
    confirmar: ({ titulo, detalhe, botao, perigo, icone }) => pergunta({ janela: 'Frota do trama', titulo, detalhe, botao, perigo, icone }),
    licenciar: (p) => require('./pergunta-segura.cjs').perguntar(p, getMain()), acharPrograma,
    aoMudar: (l) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send('frota:mudou', l); },
    avisar: (a) => { avisos.push(a); },
  });
  const h = (nome, fn) => ipcMain.handle(`frota:${nome}`, (e, ...a) => { trusted(e); return fn(...a); });
  h('lista', () => {
    // a janela já existe quando a tela pede a lista: antes disso não há onde mostrar
    for (const a of avisos.splice(0)) void pergunta({ janela: 'Frota do trama', titulo: a.titulo, detalhe: a.detalhe, botao: 'Entendi', aviso: true, perigo: true });
    return frota.lista();
  });
  h('projeto', async (root) => frota.projeto(await ensure(root)));
  h('preparar', async (root) => frota.preparar(await ensure(root)));
  h('criar', async (p) => frota.criar({ ...p, root: await ensure(p?.root) }));
  for (const nome of ['continuar', 'parar', 'arquivos', 'juntar', 'acertar', 'descartar', 'retrato', 'conversa', 'conferir', 'consertar']) h(nome, (id) => frota[nome](String(id)));
  h('mandar', (id, texto) => frota.mandar(String(id), texto));
  h('passar', (id, agente, texto) => frota.passar(String(id), String(agente), texto));
  h('responder', (id, pid, r) => frota.responder(String(id), String(pid), String(r)));
  h('conferencia', async (raiz) => frota.conferencia(await ensure(raiz)));
  h('ligarConserto', async (raiz, ligado, cmds) => frota.ligarConserto(await ensure(raiz), ligado === true, Array.isArray(cmds) ? cmds.map(String).slice(0, 40) : undefined));
  h('liberados', (raiz) => frota.liberados(raiz));
  h('tirarLiberado', (raiz, cmd) => frota.tirarLiberado(raiz, String(cmd)));
  h('diff', (id, f) => frota.diff(String(id), String(f)));
  h('pasta', (id) => shell.openPath(frota.pastaDe(String(id))));
  app.prependListener('will-quit', () => frota.fechar()); // só quando vai fechar mesmo: a pessoa ainda pode escolher Voltar. Antes dos terminais: primeiro grava, depois fecha
  return { nucleo: frota.nucleo, emAndamento: frota.emAndamento, usando: frota.usando, pasta: frota.copiaAberta, referenciaDe: frota.referenciaDe, tocou: frota.tocou, iniciar: (dir) => frota.preparar(dir, true) };
}

module.exports = { criarFrota, setup };
