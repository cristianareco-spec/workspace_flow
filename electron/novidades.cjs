/**
 * Novidades do repositório (0.46): o projeto que a pessoa clonou mudou na internet? O trama olha sozinho, mostra o que veio e
 * atualiza com um clique, sem clonar de novo.
 *
 * Segurança:
 * - Olhar não toca na pasta do projeto. O que vem da internet cai num repositório só do trama, vazio de configuração, que
 *   enxerga o projeto por fora. Assim nenhum programa escrito na configuração do projeto roda porque o trama foi olhar.
 * - Olhar sozinho nunca abre janela de senha. Repositório fechado volta como "fechado".
 * - Só https e ssh. O endereço pode ter uma chave dentro: ele não vai para a tela, para o disco nem para a lista de programas.
 * - Atualizar só acontece com o clique da pessoa, com os mesmos cuidados de juntar da Frota (electron/frota-juntar.cjs): o que
 *   ela não gravou não se perde, e o que o Git ignora não é apagado.
 */
const fs = require('./disco.cjs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, execFile } = require('node:child_process');
const gitSeguro = require('./git-seguro.cjs');
const J = require('./frota-juntar.cjs');

const NA_TELA = 400, NA_LISTA = 40;
const resumo = (s) => crypto.createHash('sha1').update(s).digest('hex');
/** Texto que veio de fora, pronto para a tela: uma linha, sem letras escondidas, com tamanho certo. */
const limpo = (s, n = 160) => { const t = String(s ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

/* ---------- o endereço ---------- */
/** De onde o projeto veio. `url` é o endereço inteiro (pode ter chave dentro); `lugar` é o que aparece na tela. */
function lerRemoto(txt, protocolos = ['https', 'ssh']) {
  const t = String(txt ?? '').trim(); if (!t || /[\s\p{Cc}]/u.test(t)) return null;
  let host = '', caminho = '', porta = '';
  const scp = /^(?:[\w][\w.-]*@)([\w][\w.-]*):(?!\/\/)([\w~./-][^:]*)$/.exec(t) ?? /^([\w][\w-]*(?:\.[\w-]+)+):(?!\/\/)([\w~./-][^:]*)$/.exec(t);
  if (scp) { if (!protocolos.includes('ssh')) return null; [, host, caminho] = scp; }
  else {
    let u; try { u = new URL(t); } catch { return null; }
    if (!protocolos.includes(u.protocol.slice(0, -1))) return null;
    if (u.protocol !== 'file:' && !/^[\w[]/.test(u.hostname)) return null;
    host = u.hostname; porta = u.port; try { caminho = decodeURIComponent(u.pathname); } catch { caminho = u.pathname; }
  }
  const partes = caminho.replace(/\.git\/?$/i, '').split('/').filter(Boolean); if (!partes.length) return null;
  const github = /^(?:www\.|ssh\.)?github\.com$/i.test(host) && partes.length >= 2 && partes.slice(0, 2).every((p) => /^[A-Za-z0-9_.-]{1,100}$/.test(p)) ? `${partes[0]}/${partes[1]}` : '';
  return { url: t, lugar: limpo(`${host.toLowerCase()}${porta ? `:${porta}` : ''}/${partes.join('/')}`.replace(/^\//, ''), 120), github };
}

/**
 * O endereço como o Git vai receber. O Git repete o endereço para outro programa, e qualquer um no computador lê a lista de programas: a
 * chave que estiver nele vai à parte, pelo ambiente. Nome de conta sozinho não é chave, e continua escolhendo com qual conta entrar.
 */
function semChave(url) {
  let u; try { u = new URL(url); } catch { return [['remote.trama.url', url]]; }
  if (!/^https?:$/.test(u.protocol) || !(u.username || u.password)) return [['remote.trama.url', url]];
  const le = (t) => { try { return decodeURIComponent(t); } catch { return t; } }, nome = le(u.username), senha = le(u.password); u.username = u.password = '';
  const chave = !!senha || /^(?:gh[a-z]_|github_pat_|glpat-)/.test(nome) || nome.length >= 32;
  return [['remote.trama.url', u.href], chave ? [`http.${u.origin}/.extraHeader`, `Authorization: Basic ${Buffer.from(`${nome}:${senha}`).toString('base64')}`] : [`credential.${u.origin}.username`, nome]];
}

/* ---------- o que o Git contou ---------- */
const BIBLIOTECAS = /(^|\/)(package\.json|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|requirements[\w.-]*\.txt|pyproject\.toml|poetry\.lock|pipfile(\.lock)?|uv\.lock|composer\.(json|lock)|gemfile(\.lock)?|go\.(mod|sum)|cargo\.(toml|lock)|pubspec\.(yaml|lock))$/i;
/** Os arquivos em que as bibliotecas do projeto estão escritas: mudou um deles, é preciso instalar de novo. */
const bibliotecas = (arquivos) => arquivos.map((x) => x.f).filter((f) => BIBLIOTECAS.test(f) && !/(^|\/)node_modules\//.test(f));

/** Saída de `git log` com os campos separados por letras de controle. */
function lerCommits(out) {
  return String(out).split('\x1e').map((l) => l.replace(/^\n/, '')).filter(Boolean).map((l) => { const [sha, autor, quando, titulo] = l.split('\x1f'); return { sha, autor: limpo(autor, 60), quando: Date.parse(quando) || 0, titulo: limpo(titulo) || 'Sem título' }; });
}
/** Saída de `git diff-tree --name-status -z`: arquivo novo (A), mudado (M) ou tirado (D). */
function lerArquivos(out) {
  const p = String(out).split('\0'), l = []; for (let i = 0; i + 1 < p.length; i += 2) if (/^[AMDT]$/.test(p[i])) l.push({ f: p[i + 1], st: p[i] === 'T' ? 'M' : p[i] }); return l;
}
/** Saída de `git status --porcelain=v1 -z`: tudo o que a pessoa mexeu e ainda não gravou. */
function lerMexidos(out) {
  const p = String(out).split('\0'), l = []; for (let i = 0; i < p.length; i++) { if (!p[i]) continue; l.push(p[i].slice(3)); if (/[RC]/.test(p[i].slice(0, 2)) && p[i + 1]) l.push(p[++i]); } return l;
}

/** Por que não deu para olhar, na língua de quem lê. */
function motivo(saida, lugar) {
  const casa = String(lugar).split('/')[0] || 'o servidor';
  if (/couldn't find remote ref|remote ref does not exist/i.test(saida)) return { sumiu: true, erro: 'Este ramo não existe no repositório da internet.' };
  if (/could not read (Username|Password)|unable to get password|terminal prompts disabled|Authentication failed|repository .*not found|returned error: (401|403|404)|access denied|Permission to .* denied|Permission denied \(|Host key verification failed|Could not read from remote repository|User cancelled|interaction .*disabled/i.test(saida)) return { fechado: true, erro: `O trama não conseguiu entrar em ${lugar}. Entre na sua conta e olhe de novo.` };
  if (/No space left/i.test(saida)) return { erro: 'O disco encheu. Libere espaço e olhe de novo.' };
  if (/Could not resolve host|Failed to connect|Connection (timed out|refused|reset)|network is unreachable|early EOF|RPC failed|transfer closed|Operation too slow|unexpected disconnect|unable to access|Could not connect|SEM_TEMPO/i.test(saida)) return { semRede: true, erro: `Sem ligação com ${casa}. Veja a internet e olhe de novo.` };
  return { erro: `O Git não conseguiu olhar. Ele disse: ${limpo(String(saida).split(/[\r\n]+/).filter((l) => /fatal|error/i.test(l)).slice(-2).join(' ').replace(/https?:\/\/[^\s/@]*@/g, 'https://') || 'nada', 220)}` };
}

/**
 * O motor. `nucleo` é o Git da Frota (sem ganchos, sem perguntas) e a fila dela: atualizar e juntar nunca acontecem ao mesmo
 * tempo no mesmo projeto. `gh` devolve o GitHub CLI quando a pessoa está logada nele.
 */
function criarNovidades({ DATA, nucleo, env = () => process.env, protocolos = ['https', 'ssh'], gh = async () => null, aoMudar = () => {}, agora = Date.now, folga = 120000, limite = 300000, win = process.platform === 'win32', segredo = () => false, instalar = () => '' }) {
  const CASA = path.join(DATA, 'novidades'), { git, pedacos, naVez, autor, ramoDe, parado, temCommit, conferirGit } = nucleo;
  const estados = new Map(), indo = new Map(), vivos = new Set(), redes = new Map(), quietas = new Set(); let fechado = false, rodando = 0; const espera = [];
  /** No máximo duas olhadas na internet ao mesmo tempo. */
  const vaga = async (fn) => { if (rodando >= 2) await new Promise((r) => espera.push(r)); rodando++; try { return await fn(); } finally { rodando--; espera.shift()?.(); } };

  /* ---------- o repositório só do trama ---------- */
  const ambiente = (mais = {}) => {
    const e = { ...env(), GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', SSH_ASKPASS: '', SSH_ASKPASS_REQUIRE: 'never', GCM_INTERACTIVE: 'never', GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C', LANGUAGE: '', GIT_ALLOW_PROTOCOL: protocolos.join(':'), ...mais };
    for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_EXTERNAL_DIFF', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR', 'GIT_NAMESPACE']) delete e[k];
    return e;
  };
  const matar = (p) => {
    if (p.exitCode !== null || p.signalCode) return;
    if (win) { execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {}); return; }
    try { process.kill(-p.pid, 'SIGKILL'); } catch { /* já fechou */ }
  };
  /** O Git no repositório do trama. Devolve sempre: quem chama olha o `cod`. */
  const meu = async (casa, args, { mais, prazo = 60000, rede = '' } = {}) => {
    const g = await gitSeguro.preparar(casa, [`--git-dir=${casa}`, '-c', 'core.quotepath=false', '-c', 'core.longpaths=true', ...args], ambiente(mais)).catch((e) => ({ erro: String(e.message) }));
    return g.erro ? { cod: -1, out: '', erro: g.erro } : new Promise((res) => {
      if (fechado) return res({ cod: -1, out: '', erro: 'fechado' });
      const p = spawn('git', g.args, { cwd: casa, env: g.env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: !win });
      vivos.add(p); if (rede) redes.set(rede, p); const out = [], se = []; let peso = 0, tarde = false;
      const relogio = setTimeout(() => { tarde = true; matar(p); }, prazo);
      p.stdout.on('data', (b) => { peso += b.length; if (peso < 32 << 20) out.push(b); }); p.stderr.on('data', (b) => { if (se.length < 400) se.push(b); });
      let foi = false; const fim = (cod, erro) => { if (foi) return; foi = true; clearTimeout(relogio); vivos.delete(p); if (redes.get(rede) === p) redes.delete(rede); res({ cod, out: Buffer.concat(out).toString('utf8'), erro }); };
      p.on('error', (e) => fim(-1, e.code === 'ENOENT' && fs.existsSync(casa) ? 'SEM_GIT' : String(e.message)));
      const acabou = (cod) => fim(cod ?? -1, tarde || p.killed ? 'SEM_TEMPO' : Buffer.concat(se).toString('utf8'));
      p.on('close', acabou);
      // o Git saiu, mas um programa que ele abriu (o SSH que fica ligado) ainda segura a saída: o que chegou em 1 s é tudo
      p.on('exit', (cod) => { setTimeout(() => { if (foi) return; p.stdout.destroy(); p.stderr.destroy(); acabou(cod); }, 1000).unref?.(); });
    });
  };
  const certo = async (casa, args, o) => { const r = await meu(casa, args, o); if (r.cod !== 0) throw new Error(r.erro || `git ${args[0]} saiu com ${r.cod}`); return r.out.trim(); };
  const casaDe = (topo) => path.join(CASA, resumo(topo).slice(0, 20));
  const jogar = (casa) => fsp.rm(casa, { recursive: true, force: true, maxRetries: 3, retryDelay: 120 }).catch(() => {});
  /** Deixa o repositório do trama pronto: vazio, sem configuração, e enxergando o que o projeto já tem. */
  async function arrumar(c) {
    const { casa, topo } = c;
    if (!fs.existsSync(path.join(casa, 'HEAD'))) {
      await jogar(casa); await fsp.mkdir(casa, { recursive: true });
      const r = await meu(casa, ['init', '-q', '--bare', '--template=', `--object-format=${c.formato}`, casa]); if (r.cod !== 0) throw new Error(r.erro);
    }
    await fsp.writeFile(path.join(casa, 'trama.json'), JSON.stringify({ projeto: topo, usado: agora() }));
    await fsp.mkdir(path.join(casa, 'objects', 'info'), { recursive: true }); await fsp.writeFile(path.join(casa, 'objects', 'info', 'alternates'), `${c.objetos.replace(/\\/g, '/')}\n`);
    // clone só do fim da história: o ponto em que ela começa é o mesmo aqui
    const raso = await fsp.readFile(c.raso, 'utf8').catch(() => ''), meuRaso = path.join(casa, 'shallow'); if (raso) await fsp.writeFile(meuRaso, raso); else await fsp.rm(meuRaso, { force: true });
    await certo(casa, ['update-ref', 'refs/tem/aqui', c.aqui]); if (c.antes) await meu(casa, ['update-ref', 'refs/tem/antes', c.antes]);
  }

  /* ---------- o projeto ---------- */
  const config = async (topo, k) => (await git(topo, ['config', '--get', k], { aceita: [0, 1] })).out.trim();
  /** A pasta é mesmo a deste repositório? A configuração pode apontar para outra, e aí o trama mexeria fora do projeto. */
  async function noLugar(topo, dir) {
    const p = path.join(topo, '.git'), igual = async (a, b) => { const [x, y] = await Promise.all([a, b].map((q) => fsp.realpath(q).catch(() => ''))); return !!x && (win ? x.toLowerCase() === y.toLowerCase() : x === y); };
    try { return (await fsp.stat(p)).isDirectory() ? await igual(p, dir) : await igual(path.resolve(topo, (/^gitdir: (.+?)\s*$/m.exec(await fsp.readFile(p, 'utf8')) ?? [])[1] ?? '?'), dir); } catch { return false; }
  }
  /**
   * Filtro é um programa que o Git chama para ler um arquivo. Os que estão escritos na configuração do projeto não rodam porque o
   * trama foi olhar. Devolve os avisos para o Git, ou null quando não dá para desligar um deles. (Na atualização, que a pessoa
   * pediu, eles valem como no git pull: é assim que o LFS e o git-crypt funcionam.)
   */
  async function semFiltros(topo) {
    const l = (await git(topo, ['config', '-z', '--show-scope', '--name-only', '--get-regexp', '^filter\\..*\\.(clean|smudge|process)$'], { aceita: [0, 1] })).out.split('\0'), nomes = new Set();
    for (let i = 0; i + 1 < l.length; i += 2) if (!/^(system|global|command)$/.test(l[i])) nomes.add(l[i + 1].replace(/\.[a-z]+$/i, ''));
    return [...nomes].some((n) => /[=\n]/.test(n)) ? null : [...nomes].flatMap((n) => ['clean=', 'smudge=', 'process=', 'required=false'].flatMap((k) => ['-c', `${n}.${k}`]));
  }
  /** O que o projeto é agora: o ramo aberto, a versão em que ele está e o lugar na internet de onde ele veio. */
  async function contexto(base) {
    const [topo, dir, prefixo = ''] = (await git(base, ['rev-parse', '--show-toplevel', '--absolute-git-dir', '--show-prefix'], { aceita: [0, 128] })).out.trim().split('\n'); if (!topo || !dir || !(await noLugar(topo, dir))) return null;
    const ramo = await ramoDe(topo), aqui = await temCommit(topo); if (!ramo || !aqui) return null;
    const dito = await config(topo, `branch.${ramo}.remote`), nome = dito && dito !== '.' ? dito : 'origin', mescla = dito && dito !== '.' ? await config(topo, `branch.${ramo}.merge`) : '';
    const la = /^refs\/heads\/[^\s~^:?*[\\\p{Cc}]+$/u.test(mescla) ? mescla.slice(11) : ramo; if (/^-|[\s~^:?*[\\\p{Cc}]|\.\./u.test(la)) return null;
    const remoto = lerRemoto(/[:/]/.test(nome) ? nome : await config(topo, `remote.${nome}.url`), protocolos); if (!remoto) return null;
    const [objetos, raso, formato] = (await git(topo, ['rev-parse', '--path-format=absolute', '--git-path', 'objects', '--git-path', 'shallow', '--show-object-format'])).out.trim().split('\n');
    const segue = /^[\w][\w.-]*$/.test(nome) ? `refs/remotes/${nome}/${la}` : '', antes = segue ? (await git(topo, ['rev-parse', '-q', '--verify', `${segue}^{commit}`], { aceita: [0, 1, 128] })).out.trim() : '';
    // da configuração do projeto vem só o nome da conta que a pessoa escolheu para ele: programa nenhum
    const conta = (await git(topo, ['config', '-z', '--get-regexp', '^credential\\..*(username|usehttppath)$'], { aceita: [0, 1] })).out.split('\0').filter(Boolean).slice(0, 20).map((x) => { const i = x.indexOf('\n'); return i < 0 ? [x, 'true'] : [x.slice(0, i), x.slice(i + 1)]; });
    const chave = !!(await git(topo, ['config', '--local', '--get', 'core.sshCommand'], { aceita: [0, 1] })).out.trim();
    return { base, topo, prefixo, conta, chave, casa: casaDe(topo), ramo, la, aqui, remoto, objetos, raso, formato: formato === 'sha256' ? 'sha256' : 'sha1', segue, antes, ref: `refs/novo/${resumo(`${remoto.url}\n${la}`)}` };
  }

  /* ---------- a internet ---------- */
  async function buscar(c, sozinho) {
    const { casa, remoto } = c, e = env();
    // sem pergunta escondida também no SSH, a não ser que a pessoa já tenha o próprio jeito de chamar
    const jeito = e.GIT_SSH || e.GIT_SSH_COMMAND || (await meu(casa, ['config', '--get', 'core.sshCommand'])).out.trim(), ssh = jeito ? [] : ['-c', 'core.sshCommand=ssh -oBatchMode=yes'];
    // o endereço vai pelo ambiente: na lista de programas do computador, a chave que ele possa ter apareceria
    const mais = { ...(sozinho ? {} : { GCM_INTERACTIVE: 'auto' }) }, dito = [...semChave(remoto.url), ...c.conta]; mais.GIT_CONFIG_COUNT = String(dito.length); dito.forEach(([k, v], i) => { mais[`GIT_CONFIG_KEY_${i}`] = k; mais[`GIT_CONFIG_VALUE_${i}`] = v; });
    const pega = (extra = []) => meu(casa, ['-c', 'http.lowSpeedLimit=1', '-c', 'http.lowSpeedTime=60', ...(sozinho ? ['-c', 'credential.interactive=false'] : []), ...ssh, ...extra, 'fetch', '-q', '--no-tags', '--no-recurse-submodules', '--no-write-fetch-head', '--no-auto-maintenance', 'trama', `+refs/heads/${c.la}:${c.ref}`], { mais, prazo: limite, rede: c.base });
    let r = await pega(), q = r.cod === 0 ? null : motivo(r.erro, remoto.lugar);
    if (q?.fechado && /^https:\/\/([^/@]*@)?(www\.)?github\.com\//i.test(remoto.url)) {
      const prog = await gh(); // a conta do GitHub CLI, quando a do próprio Git não abriu
      if (prog) { r = await pega(['-c', 'credential.https://github.com.helper=', '-c', `credential.https://github.com.helper=!'${prog.replace(/\\/g, '/').replace(/'/g, "'\\''")}' auth git-credential`]); q = r.cod === 0 ? null : motivo(r.erro, remoto.lugar); }
    }
    if (r.erro === 'SEM_GIT') return { erro: 'O Git não está instalado neste computador. Instale em git-scm.com e tente de novo.' };
    if (q?.fechado && c.chave) return { ...q, propria: true, erro: 'Este projeto entra no repositório com uma chave só dele, e o trama não roda programas escritos na configuração de um projeto. Atualize com git pull no terminal do projeto.' };
    return q;
  }

  /* ---------- a conta ---------- */
  async function contar(c) {
    const { casa, aqui, remoto } = c, vazio = { tem: true, lugar: remoto.lugar, github: remoto.github, ramo: limpo(c.ramo, 120), la: limpo(c.la, 120), quantas: 0, minhas: 0, commits: [], arquivos: [], total: 0, bibliotecas: [], mexidos: [], soltos: 0, prefixo: c.prefixo, jeito: 'em-dia', aqui };
    const novo = (await meu(casa, ['rev-parse', '-q', '--verify', `${c.ref}^{commit}`])).out.trim(); if (!novo) return { ...vazio, jeito: '' };
    const [minhas, quantas] = (await certo(casa, ['rev-list', '--left-right', '--count', `${aqui}...${novo}`])).split(/\s+/).map(Number);
    if (!quantas) return { ...vazio, minhas, novo };
    const meio = (await meu(casa, ['merge-base', aqui, novo])).out.trim().split('\n')[0];
    const calados = await semFiltros(c.topo);
    // o histórico de lá foi refeito: a versão que estava lá da última vez não faz mais parte dele
    const refeito = !meio || (!!c.antes && c.antes !== novo && (await meu(casa, ['merge-base', '--is-ancestor', c.antes, novo])).cod === 1);
    const [log, dif, st] = await Promise.all([
      certo(casa, ['log', `-n${NA_LISTA}`, '--no-show-signature', '--format=%H%x1f%an%x1f%aI%x1f%s%x1e', novo, `^${aqui}`]),
      certo(casa, ['diff-tree', '-r', '-z', '--no-renames', '--name-status', '--no-commit-id', refeito ? aqui : meio, novo]), // na troca muda tudo o que é diferente, e também o que sai
      calados ? git(c.topo, [...calados, 'status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=dirty']) : { out: '' },
    ]);
    const arquivos = lerArquivos(dif), muda = new Set(arquivos.map((x) => x.f)), sujos = [...new Set(lerMexidos(st.out))], mexidos = sujos.filter((f) => muda.has(f));
    const e = { ...vazio, novo, quantas, minhas, commits: lerCommits(log), arquivos: arquivos.slice(0, NA_TELA), total: arquivos.length, bibliotecas: bibliotecas(arquivos).slice(0, 20), mexidos: mexidos.slice(0, 50), soltos: sujos.length - mexidos.length, jeito: minhas ? 'junta' : 'reto' };
    if (refeito) { const soDela = !c.antes || (await meu(casa, ['merge-base', '--is-ancestor', aqui, c.antes])).cod !== 0; const saem = minhas ? lerCommits(await certo(casa, ['log', '-n5', '--no-show-signature', '--format=%H%x1f%an%x1f%aI%x1f%s%x1e', aqui, `^${novo}`])) : []; return { ...e, jeito: 'refeito', saem, troca: !soDela, ...(meio ? {} : { soltas: true }) }; }
    if (minhas) { const r = await meu(casa, ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', aqui, novo]); if (r.cod === 1) return { ...e, jeito: 'conflito', conflito: [...new Set(r.out.split('\0').filter(Boolean).slice(1))].slice(0, 50) }; if (r.cod !== 0) throw new Error(r.erro); }
    return e;
  }

  /** A pessoa clicou: a olhada que ninguém pediu larga a internet e dá a vez. */
  const solta = async (base) => { if (quietas.has(base)) { const p = redes.get(base); if (p) { matar(p); p.killed = true; } } await indo.get(base); };
  /** "Olhar agora" com a olhada sozinha no ar: serve a dela, se acabar logo e tiver entrado. Senão começa outra, que pode pedir a conta da pessoa. */
  const daVez = async (base, ja) => { const e = await Promise.race([ja, new Promise((r) => { setTimeout(r, 2000); })]); if (e && !e.erro) return e; await solta(base); return olhar(base, { forca: true }); };
  const guardar = (base, e) => { estados.set(base, e); aoMudar({ root: base, ...e }); return e; };
  const NADA = { tem: false, lugar: '', github: '', ramo: '', quantas: 0, minhas: 0, commits: [], arquivos: [], total: 0, bibliotecas: [], mexidos: [], soltos: 0, prefixo: '', jeito: '' };
  /**
   * Olha. Sem `forca`, o que foi visto há pouco vale: volta na hora, contando de novo só se o projeto andou. `sozinho` é a olhada
   * que ninguém pediu: ela nunca abre janela, e o que deu errado fica quieto.
   */
  function olhar(base, { forca = false } = {}) {
    const ja = indo.get(base); if (ja) return forca && quietas.has(base) ? daVez(base, ja) : ja;
    if (!forca) quietas.add(base);
    const p = (async () => {
      const antes = estados.get(base), c = await contexto(base); if (!c) return guardar(base, { ...NADA });
      const conta = async (rede) => {
        for (let vez = 0; ; vez++) try {
          await arrumar(c); let q = null; if (rede) { guardar(base, { ...(antes ?? { ...NADA, tem: true, lugar: c.remoto.lugar, github: c.remoto.github, ramo: limpo(c.ramo, 120) }), olhando: true }); q = await vaga(() => buscar(c, !forca)); }
          const e = await contar(c); return { e, q };
        } catch (err) { if (vez || fechado) throw err; await jogar(c.casa); } // o repositório do trama estragou: começa outro
      };
      const fresca = !!antes?.quando && antes.ref === c.ref && agora() - antes.quando < folga;
      if (!forca && fresca) { if (antes.aqui === c.aqui && !antes.quantas) return antes; const { e } = await conta(false); return guardar(base, { ...e, quando: antes.quando, ref: c.ref }); }
      const { e, q } = await conta(true);
      // sem ligação agora: o que já tinha chegado continua valendo, e a hora é a da última vez que deu certo
      return guardar(base, { ...e, ref: c.ref, quando: q ? antes?.ref === c.ref ? antes?.quando : undefined : agora(), ...(q ?? {}) });
    })().catch((x) => guardar(base, { ...(estados.get(base) ?? NADA), olhando: false, erro: limpo(x?.message, 300) || 'Não deu para olhar.' })).finally(() => { indo.delete(base); quietas.delete(base); });
    indo.set(base, p); return p;
  }

  /* ---------- atualizar ---------- */
  /** O que chegou passa para o projeto (só os objetos e a marca de onde a internet está). Nenhum arquivo muda. */
  async function passar(c, marcar = true) {
    await git(c.topo, ['-c', 'protocol.file.allow=always', '-c', 'gc.auto=0', 'fetch', '-q', '--no-tags', '--no-recurse-submodules', '--no-write-fetch-head', '--no-auto-maintenance', '--upload-pack=git-upload-pack', c.casa, c.ref]);
    const novo = (await git(c.topo, ['rev-parse', '-q', '--verify', `${c.novo}^{commit}`], { aceita: [0, 1, 128] })).out.trim(); if (!novo) throw new Error('A versão nova não chegou inteira. Olhe de novo e tente outra vez.');
    if (marcar && c.segue) await git(c.topo, ['update-ref', '-m', 'trama: novidades', c.segue, novo]);
  }
  /** O que está na pasta agora, gravado como estaria se a pessoa gravasse tudo. Não mexe no projeto. */
  async function fotografar(c) {
    const indice = path.join(c.casa, `indice-${process.pid}-${agora()}`);
    try {
      await git(c.topo, ['read-tree', 'HEAD'], { indice }); await git(c.topo, ['add', '-A', '--', '.'], { indice }); const arvore = (await git(c.topo, ['write-tree'], { indice })).out.trim();
      return (await git(c.topo, [...await autor(c.topo), 'commit-tree', arvore, '-p', c.aqui, '-m', 'foto'])).out.trim();
    } finally { await fsp.rm(indice, { force: true }); }
  }
  /** Guarda num ramo o que o projeto tem e a versão nova não. Devolve o nome dele, ou '' se nada sai. */
  async function guardarRamo(c, novo) {
    if (!Number((await git(c.topo, ['rev-list', '--count', c.aqui, `^${novo}`])).out.trim())) return '';
    const ja = (await git(c.topo, ['for-each-ref', '--points-at', c.aqui, '--format=%(refname:short)', 'refs/heads/trama/'])).out.split('\n').find((x) => /^trama\/guardado-/.test(x)); if (ja) return ja;
    const d = new Date(agora()), z = (n) => String(n).padStart(2, '0'), nome = `trama/guardado-${c.ramo.replace(/\//g, '-')}-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
    await git(c.topo, ['update-ref', '-m', 'trama: guardar antes de trocar', `refs/heads/${nome}`, c.aqui]); return nome;
  }
  const semSegredo = (sujos) => { const s = lerMexidos(sujos).find(segredo); if (s) throw new Error(`Parei: ${s} parece guardar chaves ou senhas e entraria no histórico. Coloque no .gitignore antes.`); };
  /** O que a pessoa mexeu vira uma versão dela, com o nome dela, neste computador. */
  async function gravarDela(c) {
    await git(c.topo, ['add', '-A', '--', '.']); await git(c.topo, [...await autor(c.topo), 'commit', '-q', '--no-verify', '-m', 'Minhas mudanças, antes de atualizar']); c.aqui = await temCommit(c.topo);
  }
  /**
   * Atualiza o projeto para a versão que está na tela (`novo`). `gravar`: antes, grava o que a pessoa mexeu, porque a novidade
   * muda os mesmos arquivos. Devolve { ok, arquivos, bibliotecas, presos } ou { conflito }: aí nada mudou.
   */
  async function trazer(base, novo, { gravar = false } = {}) {
    await solta(base); const e = estados.get(base);
    if (!e?.quantas || !e.novo || e.novo !== novo) throw new Error('A lista de novidades mudou. Veja de novo e atualize.');
    const p = (async () => {
      const c = { ...(await contexto(base)), novo }; if (!c.topo || c.ref !== e.ref) throw new Error('O projeto trocou de ramo ou de endereço. Olhe de novo e atualize.');
      await conferirGit(c.topo);
      const r = await naVez(c.topo, async () => {
        if (await parado(c.topo)) throw new Error('O projeto está no meio de outra junção, ou tem arquivo em conflito. Termine isso antes.');
        if (await ramoDe(c.topo) !== c.ramo) throw new Error('O projeto trocou de ramo. Olhe de novo e atualize.');
        c.aqui = await temCommit(c.topo); await passar(c);
        const deUmLado = async (a, b) => (await git(c.topo, ['merge-base', '--is-ancestor', a, b], { aceita: [0, 1] })).cod === 0;
        if (await deUmLado(novo, c.aqui)) return { commit: c.aqui, presos: [], de: c.aqui };
        const troca = e.jeito === 'refeito'; if (troca && (!e.troca || !c.antes || !(await deUmLado(c.aqui, c.antes)))) throw new Error('O histórico deste ramo foi refeito na internet, e o projeto tem versões que só existem aqui. O trama não troca sozinho.');
        const sujos = (await git(c.topo, ['status', '--porcelain=v1', '-z', '--untracked-files=all'])).out;
        if (gravar && sujos) {
          if (troca) throw new Error('Grave ou guarde o que você mudou antes de atualizar.');
          semSegredo(sujos); const x = await J.encontro(git, c.topo, await fotografar(c), novo); if (x.conflito) return x; // ainda não mudou nada
          await gravarDela(c);
        }
        // as versões que saem na troca continuam ao alcance da pessoa, num ramo só delas
        const guardado = troca ? await guardarRamo(c, novo) : '';
        const a = await J.avancar({ git, pedacos, root: c.topo, versao: novo, mensagem: `Juntar as novidades de ${c.remoto.lugar}`, autor: await autor(c.topo), reto: true, troca, verbo: 'atualizar' });
        return a.conflito ? a : { ...a, de: c.aqui, guardado };
      }).catch(async (erro) => {
        // recusou a troca de histórico: a marca da versão antiga volta, senão a próxima tentativa acharia que há versões só daqui
        if (e.jeito === 'refeito' && c.segue && c.antes) await git(c.topo, ['update-ref', '-m', 'trama: novidades', c.segue, c.antes, novo], { aceita: [0, 1, 128] }).catch(() => {});
        throw erro;
      });
      if (r.conflito) { guardar(base, { ...e, jeito: e.minhas ? 'conflito' : e.jeito, conflito: r.conflito.slice(0, 50) }); return { ok: false, conflito: r.conflito.slice(0, 50) }; }
      await jogar(c.casa); // o que tinha chegado agora é do projeto
      const depois = { ...e, quantas: 0, commits: [], arquivos: [], total: 0, bibliotecas: [], mexidos: [], soltos: 0, conflito: undefined, troca: undefined, saem: undefined, erro: undefined, jeito: 'em-dia', aqui: r.commit, minhas: r.commit === novo ? 0 : e.minhas + 1 };
      guardar(base, depois); return { ok: true, arquivos: e.total, bibliotecas: e.bibliotecas, mudou: e.arquivos, presos: r.presos ?? [], ...(r.guardado ? { guardado: r.guardado } : {}), instalar: e.bibliotecas.length ? instalar(c.base) : '', submodulos: fs.existsSync(path.join(c.topo, '.gitmodules')) };
    })();
    indo.set(base, p.then(() => estados.get(base), () => estados.get(base))); try { return await p; } finally { indo.delete(base); }
  }
  /**
   * Os dois lados mexeram no mesmo lugar: deixa a versão nova ao alcance do agente que vai juntar. Nenhum arquivo muda. `gravar`: o
   * que a pessoa mexeu vira uma versão antes, porque a cópia do agente nasce do que está gravado.
   */
  async function preparar(base, { gravar = false } = {}) {
    await solta(base); const e = estados.get(base), c = { ...(await contexto(base)), novo: e?.novo }; if (!c.topo || !c.novo || c.ref !== e.ref) throw new Error('Olhe de novo antes de pedir.');
    if (e.soltas) throw new Error('O repositório de lá não tem nada em comum com este projeto. Clone de novo em outra pasta.');
    await naVez(c.topo, async () => {
      if (gravar) { if (await parado(c.topo)) throw new Error('O projeto está no meio de outra junção, ou tem arquivo em conflito. Termine isso antes.'); const sujos = (await git(c.topo, ['status', '--porcelain=v1', '-z', '--untracked-files=all'])).out; if (sujos) { semSegredo(sujos); await gravarDela(c); } }
      await passar(c, e.jeito !== 'refeito'); // histórico refeito: se a pessoa desistir do agente, a próxima olhada ainda precisa saber disso
    });
    return { ramo: (e.jeito !== 'refeito' && c.segue.replace(/^refs\/remotes\//, '')) || c.novo };
  }

  /** O que sobrou de projetos que não existem mais, ou que ninguém abre há dois meses. */
  async function varrer() {
    for (const d of await fsp.readdir(CASA).catch(() => [])) { const casa = path.join(CASA, d); let j = null; try { j = JSON.parse(await fsp.readFile(path.join(casa, 'trama.json'), 'utf8')); } catch { /* pela metade */ } if (!j?.projeto || !fs.existsSync(j.projeto) || agora() - (j.usado || 0) > 60 * 864e5) await jogar(casa); }
  }
  const fechar = () => { fechado = true; for (const p of vivos) matar(p); };
  return { olhar, trazer, preparar, varrer, fechar, estado: (base) => estados.get(base) };
}

/** Liga as novidades à janela do trama. */
function setup({ getMain, DATA, pastas, nucleo, gh, segredo }) {
  const { ipcMain, app } = require('electron'), { envComPath } = require('./caminhos.cjs');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const nov = criarNovidades({ DATA, nucleo, env: envComPath, gh, segredo, instalar: require('./rodar.cjs').instalador, aoMudar: (x) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send('proj:novidades', x); } });
  const h = (nome, fn) => ipcMain.handle(nome, (e, root, ...a) => { trusted(e); return fn(String(root ?? ''), ...a); });
  // a olhada que ninguém pediu nunca abre pergunta: a pasta que a pessoa ainda não liberou fica quieta
  h('proj:novidades', async (root, forca) => (forca !== true && !pastas.liberada(root) ? null : nov.olhar(await pastas.ensure(root), { forca: forca === true })));
  h('proj:novidades-trazer', async (root, novo, gravar) => nov.trazer(await pastas.ensure(root), String(novo), { gravar: gravar === true }));
  h('proj:novidades-preparar', async (root, gravar) => nov.preparar(await pastas.ensure(root), { gravar: gravar === true }));
  app.on('will-quit', () => nov.fechar());
  setTimeout(() => void nov.varrer(), 20_000).unref?.();
}

module.exports = { criarNovidades, setup, semChave, lerRemoto, lerCommits, lerArquivos, lerMexidos, bibliotecas, motivo };
