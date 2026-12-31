// Começar um projeto (0.41): clonar um repositório, criar um do zero ou trazer vários de uma pasta.
//
// Segurança:
// - A tela manda o endereço ou o nome; o lugar no computador é escolhido na janela do sistema e guardado aqui.
// - Só https e ssh. Endereço com senha dentro é recusado: ela ficaria escrita na pasta do projeto.
// - O Git nunca fica esperando uma senha escondido: repositório fechado volta como "fechado", e a pessoa entra na conta.
// - Cancelar ou falhar apaga só a pasta que este arquivo acabou de criar. Pasta que já existia nunca é tocada.
const fs = require('./disco.cjs');
const fsp = fs.promises;
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const { preparar, FIXAS } = require('./git-seguro.cjs');

/* ---------- o endereço ---------- */
const CONHECIDOS = /^(www\.)?(github|gitlab|bitbucket)\.(com|org)$/i;
const PARTE = /^[\w~][\w.~-]*$/, NOME = /^[\w][\w.-]*$/;
/** Lê o que a pessoa colou: endereço, "dono/projeto" ou o comando inteiro. Devolve o endereço limpo e o nome da pasta. */
function lerEndereco(txt, protocolos = ['https', 'ssh']) {
  const t = String(txt ?? '').trim().replace(/^(git|gh repo)\s+clone\s+/i, '').trim();
  if (!t) throw new Error('Cole o endereço do repositório.');
  const ruim = () => new Error('Este endereço não é de um repositório. Ele é assim: https://github.com/dono/projeto');
  const com = new RegExp(`^(${protocolos.join('|')})://`, 'i');
  if (/^http:\/\//i.test(t) && !com.test(t)) throw new Error('Use o endereço que começa com https.');
  let partes, montar, sufixo = false;
  const ssh = /^git@([\w][\w.-]*):([\w.~/-]+)$/.exec(t);
  if (ssh) { partes = ssh[2].split('/'); montar = (p) => `git@${ssh[1]}:${p}`; sufixo = CONHECIDOS.test(ssh[1]) || /\.git$/i.test(t); }
  else if (/^[a-z0-9][a-z0-9-]*\/[\w.-]+$/i.test(t)) { partes = t.split('/'); montar = (p) => `https://github.com/${p}`; sufixo = true; }
  else {
    if (/^[a-z][\w+.-]*:/i.test(t) && !com.test(t)) throw ruim();
    let u; try { u = new URL(com.test(t) ? t : `https://${t}`); } catch { throw ruim(); }
    if (u.password || (u.protocol !== 'ssh:' && u.username)) throw new Error('Este endereço tem uma senha ou chave dentro. Cole sem ela e entre na sua conta.');
    if (!u.hostname.includes('.')) throw ruim();
    partes = u.pathname.split('/-/')[0].split('/').filter(Boolean);
    if (/^(www\.)?(github|bitbucket)\./i.test(u.hostname)) partes = partes.slice(0, 2);
    sufixo = CONHECIDOS.test(u.hostname) || /\.git$/i.test(partes.at(-1) ?? '');
    montar = (p) => `${u.protocol}//${u.protocol === 'ssh:' && u.username ? `${u.username}@` : ''}${u.host}/${p}`;
  }
  partes = partes.filter(Boolean);
  const nome = (partes.at(-1) ?? '').replace(/\.git$/i, '');
  if (partes.length < 2 || !partes.every((x) => PARTE.test(x)) || !NOME.test(nome)) throw ruim();
  return { url: montar([...partes.slice(0, -1), nome].join('/') + (sufixo ? '.git' : '')), nome };
}
/** "Loja da Ana" vira "loja-da-ana". Igual a src/data/comecar.ts. */
function nomeDePasta(txt) {
  const n = String(txt ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return /^(con|prn|aux|nul|com\d|lpt\d)$/.test(n) ? `${n}-projeto` : n;
}

/* ---------- o que o Git conta enquanto clona ---------- */
const peso = (v) => (v ? v.replace('.', ',').replace('iB', 'B').replace('bytes', 'B') : '');
/** Uma linha do progresso: a etapa, quanto dela já foi e, baixando, quanto veio. */
function lerProgresso(linha) {
  let m;
  if (/^Cloning into/.test(linha)) return { fase: 'ligando', pct: 0 };
  if ((m = /^remote: (Enumerating|Counting|Compressing) objects:\s*(?:(\d+)%)?/.exec(linha))) return { fase: 'contando', pct: m[1] === 'Enumerating' ? 0 : (m[1] === 'Counting' ? 0 : 50) + Number(m[2] ?? 0) / 2 };
  if ((m = /^Receiving objects:\s+(\d+)%[^,|]*(?:, ([\d.]+ [KMG]?i?B|[\d.]+ bytes))?(?: \| ([\d.]+ [KMG]?i?B\/s|[\d.]+ bytes\/s))?/.exec(linha))) return { fase: 'baixando', pct: Number(m[1]), ...(m[2] ? { peso: peso(m[2]) + (m[3] ? `, ${peso(m[3])}` : '') } : {}) };
  if ((m = /^Resolving deltas:\s+(\d+)%/.exec(linha))) return { fase: 'montando', pct: Number(m[1]) };
  if ((m = /^(?:Updating files|Checking out files|Filtering content):\s+(\d+)%/.exec(linha))) return { fase: 'arquivos', pct: Number(m[1]) };
  return null;
}
const ORDEM = ['ligando', 'contando', 'baixando', 'montando', 'arquivos'];
/** Por que não clonou, na língua de quem lê. `fechado`: entrar na conta resolve. */
function porQue(saida, curto) {
  if (/could not read (Username|Password)|unable to get password|terminal prompts disabled|Authentication failed|repository .*not found|returned error: (401|403|404)|access denied|Permission to .* denied/i.test(saida)) return { fechado: true, erro: 'Este repositório é fechado, ou o endereço está errado.' };
  if (/Permission denied \(|Host key verification failed|Could not read from remote repository/i.test(saida)) return { erro: 'A chave SSH deste computador não abriu o repositório. Cole o endereço que começa com https.' };
  if (/No space left/i.test(saida)) return { erro: 'O disco encheu. Libere espaço e tente de novo. A pasta pela metade já foi apagada.' };
  if (/Could not resolve host|Failed to connect|Connection (timed out|refused|reset)|network is unreachable|early EOF|RPC failed|transfer closed|Operation too slow|unexpected disconnect|unable to access/i.test(saida)) return { erro: 'A ligação com o servidor caiu. Confira a internet e tente de novo. Nada ficou pela metade.' };
  return { erro: `O Git não conseguiu clonar. Ele disse: ${curto(saida.split(/[\r\n]+/).filter((l) => /fatal|error/i.test(l)).slice(-2).join(' ') || 'nada')}` };
}

const PULA = /^(\.|node_modules$|vendor$|dist$|build$|target$|venv$|AppData$|Library$)/;

/**
 * O motor. `guardar`/`lembrado` são as escolhas da pessoa (lugar dos projetos); `gh` devolve o GitHub CLI quando ele
 * está logado; `iniciar` cria o histórico de um projeto novo (electron/frota.cjs).
 */
function criarComecar({ casa, lembrado, guardar, env, plat = process.platform, protocolos, gh = async () => null, iniciar, aoMudar = () => {}, espera = 120 }) {
  const win = plat === 'win32';
  const curto = (s) => { const t = String(s).replace(/https?:\/\/[^\s/@]*@/g, 'https://').replace(/\s+/g, ' ').trim(); return t.length > 220 ? `${t.slice(0, 219)}…` : t; };
  let atual = null, proc = null, dest = '', cancelou = false, timer = null, ultimo = 0;

  const onde = () => { const p = lembrado().onde; return p && path.isAbsolute(p) ? p : path.join(casa, 'Projetos'); };
  const mudar = (x, ja) => {
    atual = { ...atual, ...x };
    const t = Date.now(); clearTimeout(timer);
    if (ja || t - ultimo >= espera) { ultimo = t; aoMudar(atual); } else timer = setTimeout(() => { ultimo = Date.now(); aoMudar(atual); }, espera - (t - ultimo));
  };
  const ambiente = () => {
    // sem perguntas escondidas: nem no terminal, nem numa janela que a pessoa não vê
    const e = { ...env(), GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', SSH_ASKPASS: '', LC_ALL: 'C', LANGUAGE: '', GIT_ALLOW_PROTOCOL: (protocolos ?? ['https', 'ssh']).join(':') };
    for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete e[k];
    return e;
  };
  const git = (args, cwd = process.cwd()) => preparar(cwd, args, ambiente()).then((g) => new Promise((res) => execFile('git', g.args, { cwd, env: g.env, timeout: 15000, windowsHide: true, maxBuffer: 1 << 20 }, (err, out, se) => res({ cod: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: String(out).trim(), sem: err?.code === 'ENOENT', erro: String(se) }))), (e) => ({ cod: -1, out: '', sem: false, erro: String(e.message) }));
  const matar = (p) => {
    if (!p || p.exitCode !== null || p.signalCode) return;
    if (win) { execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {}); return; }
    // o Git abre outros programas para baixar: fecha o grupo inteiro
    const sinal = (s) => { try { process.kill(-p.pid, s); } catch { /* já fechou */ } };
    sinal('SIGTERM'); setTimeout(() => { if (p.exitCode === null && !p.signalCode) sinal('SIGKILL'); }, 2500).unref?.();
  };
  const apagar = async (d) => { for (let i = 0; i < 4; i++) { try { await fsp.rm(d, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 }); return true; } catch { await new Promise((r) => setTimeout(r, 400)); } } return !fs.existsSync(d); };

  function umaVez(url, d, extra) {
    return new Promise((res) => {
      const args = [...FIXAS.flatMap((x) => ['-c', x]), '-c', 'http.lowSpeedLimit=1', '-c', 'http.lowSpeedTime=90', ...extra, 'clone', '--progress', ...(win ? ['-c', 'core.longpaths=true'] : []), '--', url, d];
      const p = spawn('git', args, { env: ambiente(), stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true, detached: !win });
      proc = p;
      let saida = '', resto = '';
      p.stderr.on('data', (b) => {
        resto += b; const l = resto.split(/[\r\n]/); resto = l.pop();
        for (const x of l) {
          const g = lerProgresso(x.trim());
          if (!g) { if (x.trim()) saida = (saida + x + '\n').slice(-6000); continue; }
          // o progresso só anda para a frente
          if (ORDEM.indexOf(g.fase) < ORDEM.indexOf(atual.fase)) continue;
          mudar({ fase: g.fase, pct: g.fase === atual.fase ? Math.max(atual.pct, g.pct) : g.pct, ...(g.peso ? { peso: g.peso } : {}) });
        }
      });
      p.on('error', (e) => { proc = null; res({ cod: -1, saida: e.code === 'ENOENT' ? 'SEM_GIT' : String(e.message) }); });
      p.on('close', (cod) => { proc = null; res({ cod, saida: saida + resto }); });
    });
  }

  /** A pasta já existe: é o mesmo repositório, é a sobra de um clone nosso que caiu, ou é outra coisa? */
  async function oQueTem(d, url) {
    if (lembrado().fazendo === d) {
      let l = []; try { l = await fsp.readdir(d); } catch { /* sumiu */ }
      if (l.every((x) => x === '.git') && (await git(['rev-parse', '-q', '--verify', 'HEAD^{commit}'], d)).cod !== 0) return 'sobra';
    }
    const o = await git(['config', '--get', 'remote.origin.url'], d), limpo = (x) => { try { return lerEndereco(x, protocolos).url.replace(/^git@([^:]+):/, 'https://$1/').replace(/\.git$/i, '').toLowerCase(); } catch { return x; } };
    return o.out && limpo(o.out) === limpo(url) ? 'mesmo' : 'outra';
  }

  async function clonar(txt) {
    if (atual?.estado === 'indo') throw new Error('Já estou clonando um projeto. Espere ele terminar ou cancele.');
    const { url, nome } = lerEndereco(txt, protocolos), pai = onde(), d = path.join(pai, nome);
    atual = { nome, estado: 'indo', fase: 'ligando', pct: 0, comecou: Date.now() }; cancelou = false; dest = '';
    try {
      await fsp.mkdir(pai, { recursive: true });
      if (fs.existsSync(d)) {
        const x = await oQueTem(d, url);
        if (x === 'mesmo') { mudar({ estado: 'pronto', root: d, jaTinha: true }, true); return atual; }
        if (x !== 'sobra' || !(await apagar(d))) throw new Error(`Já existe uma pasta ${nome} em ${pai}. Escolha outro lugar, ou mude o nome da antiga.`);
      }
      await fsp.mkdir(d); dest = d; guardar({ fazendo: d }); mudar({}, true);
      // sem pergunta escondida também no SSH, a não ser que a pessoa já tenha o próprio jeito de chamar
      const e = env(), meu = e.GIT_SSH || e.GIT_SSH_COMMAND || (await git(['config', '--get', 'core.sshCommand'])).out;
      const extra = meu ? [] : ['-c', 'core.sshCommand=ssh -oBatchMode=yes'];
      let r = cancelou ? { cod: -1, saida: '' } : await umaVez(url, d, extra), q = r.cod === 0 ? null : porQue(r.saida, curto);
      if (q?.fechado && !cancelou && /^https:\/\/(www\.)?github\.com\//i.test(url)) {
        const prog = await gh(); // a conta do GitHub CLI, quando a do próprio Git não abriu
        if (prog && !cancelou) {
          await apagar(d); await fsp.mkdir(d);
          r = await umaVez(url, d, [...extra, '-c', 'credential.https://github.com.helper=', '-c', `credential.https://github.com.helper=!'${prog.replace(/\\/g, '/').replace(/'/g, "'\\''")}' auth git-credential`]);
          q = r.cod === 0 ? null : porQue(r.saida, curto);
        }
      }
      if (cancelou) { await apagar(d); mudar({ estado: 'cancelado' }, true); return atual; }
      if (r.saida === 'SEM_GIT') throw new Error('O Git não está instalado neste computador. Instale no passo anterior e tente de novo.');
      if (q) { await apagar(d); mudar({ estado: 'erro', ...q }, true); return atual; }
      mudar({ estado: 'pronto', fase: 'arquivos', pct: 100, root: d }, true);
      return atual;
    } catch (e) {
      if (dest) await apagar(dest);
      atual = null; throw e;
    } finally { dest = ''; guardar({ fazendo: undefined }); }
  }
  function cancelar() { if (atual?.estado !== 'indo') return false; cancelou = true; matar(proc); return true; }
  /** O app está fechando no meio de um clone: não deixa a pasta pela metade. */
  function fechar() { if (atual?.estado !== 'indo') return; cancelou = true; matar(proc); if (dest) try { fs.rmSync(dest, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* a próxima vez reconhece a sobra */ } }

  /** Projeto do zero: a pasta, um LEIA-ME com o nome e a primeira versão gravada. */
  async function novo(nome) {
    const titulo = String(nome ?? '').replace(/\s+/g, ' ').trim().slice(0, 80), pasta = nomeDePasta(titulo);
    if (!pasta) throw new Error('Dê um nome ao projeto.');
    const pai = onde(), d = path.join(pai, pasta);
    await fsp.mkdir(pai, { recursive: true });
    try { await fsp.mkdir(d); } catch (e) { if (e.code === 'EEXIST') throw new Error(`Já existe uma pasta ${pasta} em ${pai}. Escolha outro nome.`); throw e; }
    try { await fsp.writeFile(path.join(d, 'README.md'), `# ${titulo}\n`); await iniciar(d); return d; } catch (e) { await apagar(d); throw e; }
  }

  /** Agente solto: uma pasta de rascunhos com histórico, sempre a mesma. O que já existir com o nome dela não é tocado. */
  async function solto() {
    const antes = lembrado().solto; if (antes && fs.existsSync(path.join(antes, '.git'))) return antes;
    for (let i = 1; i < 30; i++) {
      const nome = i > 1 ? `Rascunhos ${i}` : 'Rascunhos';
      if (fs.existsSync(path.join(onde(), nomeDePasta(nome)))) continue;
      const d = await novo(nome); guardar({ solto: d }); return d;
    }
    throw new Error('Não achei um nome livre para a pasta de rascunhos. Escolha outro lugar para os projetos.');
  }

  /** Os repositórios que estão dentro de uma pasta, até dois níveis. */
  async function achar(dir) {
    const tem = (p) => fs.existsSync(path.join(p, '.git')), fim = Date.now() + 4000, out = [];
    const ramo = (p) => { try { return /^ref: refs\/heads\/(.+)/.exec(fs.readFileSync(path.join(p, '.git', 'HEAD'), 'utf8').trim())?.[1] ?? ''; } catch { return ''; } };
    if (tem(dir)) return { unico: dir, repos: [] };
    const andar = async (d, fundo) => {
      let l = []; try { l = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
      const netos = [];
      for (const e of l.sort((a, b) => a.name.localeCompare(b.name))) {
        if (!e.isDirectory() || PULA.test(e.name) || out.length >= 60 || Date.now() > fim) continue;
        const p = path.join(d, e.name);
        if (tem(p)) out.push({ root: p, nome: path.relative(dir, p).split(path.sep).join('/'), ramo: ramo(p) }); else if (fundo > 1) netos.push(p);
      }
      for (const p of netos) await andar(p, fundo - 1);
    };
    await andar(dir, 2);
    return { repos: out };
  }

  return { onde, clonar, cancelar, novo, solto, achar, fechar, estado: () => atual };
}

/** Liga à janela do trama. */
function setup({ getMain, DATA, pastas, iniciar, gh }) {
  const { app, dialog, ipcMain } = require('electron');
  const { envComPath } = require('./caminhos.cjs');
  const HOME = require('node:os').homedir(), ARQ = path.join(DATA, 'comecar.json');
  let lembra = {}; try { lembra = JSON.parse(fs.readFileSync(ARQ, 'utf8')) || {}; } catch { /* primeira vez */ }
  const guardar = (x) => { lembra = { ...lembra, ...x }; try { fs.writeFileSync(ARQ, JSON.stringify(lembra)); } catch { /* disco cheio: vale só até fechar */ } };
  const c = criarComecar({
    casa: HOME, lembrado: () => lembra, guardar, env: envComPath, gh, iniciar,
    aoMudar: (x) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send('comecar:clone', x); },
  });
  const h = (nome, fn) => ipcMain.handle(`comecar:${nome}`, (e, ...a) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); return fn(...a); });
  const escolher = async (title, inicio) => { const r = await dialog.showOpenDialog(getMain(), { title, properties: ['openDirectory', 'createDirectory'], ...(inicio && fs.existsSync(inicio) ? { defaultPath: inicio } : {}) }); return r.canceled ? '' : path.resolve(r.filePaths[0] || ''); };
  const mostra = (p) => (p === HOME || p.startsWith(HOME + path.sep) ? `~${p.slice(HOME.length)}` : p);
  let achados = new Set(), conhecidos = new Set();
  h('onde', () => ({ pasta: c.onde(), curta: mostra(c.onde()) }));
  h('trocar', async () => { const p = await escolher('Onde guardar os projetos', c.onde()); if (p) guardar({ onde: p }); return { pasta: c.onde(), curta: mostra(c.onde()) }; });
  // a pasta nasceu aqui, com o endereço ou o nome que a pessoa deu: já fica liberada
  h('clonar', async (txt) => { const r = await c.clonar(txt); if (r.estado === 'pronto' && !r.jaTinha) pastas.allow(r.root); return r; });
  h('cancelar', () => c.cancelar());
  h('estado', () => c.estado());
  h('novo', async (nome) => { const p = await c.novo(nome); pastas.allow(p); return p; });
  h('varios', async () => {
    const p = await escolher('Escolha a pasta que guarda os projetos', lembra.varios); if (!p) return null;
    guardar({ varios: p });
    const r = await c.achar(p); achados = new Set(r.repos.map((x) => x.root));
    if (r.unico) pastas.allow(r.unico);
    return { ...r, pasta: mostra(p) };
  });
  // o que foi achado na pasta que a pessoa acabou de escolher já está liberado; o projeto conhecido pede uma vez, todos juntos
  h('trazer', async (l) => {
    const bons = (Array.isArray(l) ? l : []).filter((x) => achados.has(x) || conhecidos.has(x)), pede = bons.filter((x) => !achados.has(x) && !pastas.liberada(x));
    if (pede.length) {
      const um = pede.length === 1;
      if (!(await require('./pergunta-segura.cjs').perguntar({
        titulo: `Permitir que o trama leia e edite arquivos ${um ? 'deste projeto' : `destes ${pede.length} projetos`}?`, codigo: pede.join('\n'),
        sim: 'Permitir', foco: 'sim', licenca: true, icone: 'folder', janela: 'Abrir projetos no trama',
      }, getMain()))) return [];
    }
    bons.forEach((x) => pastas.allow(x)); return bons;
  });
  h('conhecidos', async () => { const l = await require('./sessoes.cjs').projetos({ fora: [DATA] }); conhecidos = new Set(l.map((x) => x.root)); return l; });
  h('solto', async () => { const p = await c.solto(); pastas.allow(p); return p; });
  app.on('will-quit', () => c.fechar());
}

module.exports = { criarComecar, lerEndereco, lerProgresso, porQue, nomeDePasta, setup };
