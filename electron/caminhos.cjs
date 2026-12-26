// Onde os programas estão de verdade neste computador.
//
// O app aberto pelo atalho do Windows herda um PATH curto e antigo: quem instalou o Claude Code
// ou o Codex depois de abrir o app, ou com Node via nvm, Volta, Scoop ou pnpm, ficava com
// "não instalado" mesmo tendo o programa. Aqui o PATH é refeito a partir do registro do Windows
// (o mesmo que um terminal novo usaria) e das pastas onde os instaladores costumam colocar os programas.
// No Mac e no Linux, o PATH vem do shell de login da pessoa (o app aberto pelo Finder não tem).
//
// Nada aqui executa o programa procurado: só confere se o arquivo existe. Os únicos comandos
// rodados são do sistema (reg.exe, where.exe, o shell de login), com argumentos fixos e tempo-limite.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, execFileSync } = require('node:child_process');

const WIN = process.platform === 'win32';
const HOME = os.homedir();
const EXTS = WIN ? ['.exe', '.cmd', '.bat', ''] : [''];

/** Chave do PATH em process.env (no Windows costuma ser "Path"). */
const chavePath = (env = process.env) => Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';

/** Lê os valores de uma chave do registro: { NOME: valor }. Sem registro ou com erro, {}. */
function lerRegistro(chave) {
  if (!WIN) return {};
  try {
    return lerSaidaReg(execFileSync('reg.exe', ['query', chave], { encoding: 'utf8', timeout: 4000, windowsHide: true }));
  } catch { return {}; }
}
/** Lê a saída do "reg query": linhas "    Nome    REG_SZ    valor". */
function lerSaidaReg(out) {
  const v = {};
  for (const l of String(out || '').split(/\r?\n/)) {
    const m = /^\s+(\S.*?)\s{2,}REG_(?:EXPAND_)?SZ\s{2,}(.*)$/.exec(l) || /^\s+(\S.*?)\s+REG_(?:EXPAND_)?SZ\s+(.*)$/.exec(l);
    if (m) v[m[1].toUpperCase()] = m[2].trim();
  }
  return v;
}

/** Troca %VAR% pelo valor (do registro do usuário, do sistema ou do processo). */
function expandir(s, vars) {
  let r = String(s || '');
  // até 4 passadas: uma variável pode trazer outra (PNPM_HOME=%LOCALAPPDATA%\pnpm)
  for (let i = 0; i < 4 && /%[^%]+%/.test(r); i++) {
    const antes = r;
    r = r.replace(/%([^%]+)%/g, (t, n) => {
      const k = String(n).toUpperCase();
      const env = Object.entries(process.env).find(([x]) => x.toUpperCase() === k)?.[1];
      return vars[k] ?? env ?? t;
    });
    if (r === antes) break;
  }
  return r;
}

/**
 * PATH do sistema e do usuário já expandidos, lidos pelo .NET (texto em UTF-8, então "C:\Users\João" chega certo;
 * o reg.exe escreve na página de código do console e estraga os acentos). Sem PowerShell, null.
 */
function pathPeloPowerShell() {
  if (!WIN) return null;
  try {
    const cmd = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; $m=[Environment]::GetEnvironmentVariable('Path','Machine'); $u=[Environment]::GetEnvironmentVariable('Path','User'); Write-Output ('__M__' + $m + '__U__' + $u + '__F__')";
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8', timeout: 6000, windowsHide: true });
    const m = /__M__(.*?)__U__(.*?)__F__/s.exec(out);
    return m ? { sis: m[1], usu: m[2] } : null;
  } catch { return null; }
}

/** PATH do shell de login (Mac/Linux): o app aberto pelo Finder ou pelo menu não tem o da pessoa. */
function pathDoShell() {
  if (WIN) return [];
  const sh = process.env.SHELL || (fs.existsSync('/bin/zsh') ? '/bin/zsh' : '/bin/bash');
  try {
    const out = execFileSync(sh, ['-ilc', 'printf "__TRAMA__%s__TRAMA__" "$PATH"'], { encoding: 'utf8', timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] });
    const m = /__TRAMA__(.*?)__TRAMA__/s.exec(out);
    return m ? m[1].split(':') : [];
  } catch { return []; }
}

/** Pastas onde os instaladores oficiais e os gerenciadores de Node costumam deixar os programas. */
function pastasConhecidas(vars = {}) {
  const pegar = (n) => process.env[n] || vars[n] || '';
  if (WIN) {
    const app = pegar('APPDATA') || path.join(HOME, 'AppData', 'Roaming');
    const local = pegar('LOCALAPPDATA') || path.join(HOME, 'AppData', 'Local');
    const pf = pegar('ProgramFiles') || pegar('PROGRAMFILES') || 'C:\\Program Files';
    return [
      path.join(HOME, '.local', 'bin'), // instalador oficial do Claude Code
      path.join(HOME, '.claude', 'local'),
      path.join(app, 'npm'), // npm install -g
      path.join(local, 'pnpm'),
      path.join(local, 'Volta', 'bin'),
      path.join(local, 'Microsoft', 'WinGet', 'Links'),
      path.join(local, 'Microsoft', 'WindowsApps'),
      path.join(local, 'Programs', 'cursor', 'resources', 'app', 'bin'),
      path.join(local, 'Programs', 'OpenAI', 'Codex', 'bin'), // instaladores oficiais do Codex, do Cursor e do Antigravity
      path.join(local, 'cursor-agent'),
      path.join(local, 'agy', 'bin'),
      path.join(HOME, '.opencode', 'bin'),
      path.join(pf, 'Git', 'cmd'),
      path.join(pf, 'GitHub CLI'),
      path.join(HOME, 'scoop', 'shims'),
      path.join(HOME, '.bun', 'bin'),
      path.join(pf, 'nodejs'),
      pegar('NVM_SYMLINK'),
      pegar('PNPM_HOME'),
    ].filter(Boolean);
  }
  return [
    path.join(HOME, '.local', 'bin'), path.join(HOME, '.claude', 'local'), path.join(HOME, '.npm-global', 'bin'),
    path.join(HOME, '.volta', 'bin'), path.join(HOME, '.bun', 'bin'), path.join(HOME, '.opencode', 'bin'), path.join(HOME, 'bin'),
    '/usr/local/bin', '/opt/homebrew/bin', '/usr/bin', '/bin',
  ];
}

let cache = { em: 0, dirs: [] };
/** Programas que não estão aqui: lembrados junto com as pastas (5 min), para não repetir where.exe e a busca a cada tela. */
const naoAchou = new Set();
/** Esquece que este programa não foi achado: ele pode ter acabado de ser instalado. Não relê o PATH, que é lento. */
const esquecerFaltas = (bin) => { for (const k of naoAchou) if (k.startsWith(bin + '|')) naoAchou.delete(k); };
/** Todas as pastas para procurar programas, sem repetir. Refeito no máximo a cada 5 min (ou quando a pessoa pede "Procurar de novo"). */
function pastas(forcar = false) {
  if (!forcar && cache.dirs.length && Date.now() - cache.em < 5 * 60_000) return cache.dirs;
  const vistos = new Set();
  const dirs = [];
  const por = (d) => { const x = String(d || '').trim().replace(/^"|"$/g, ''); if (!x) return; const k = WIN ? x.toLowerCase() : x; if (vistos.has(k)) return; vistos.add(k); dirs.push(x); };
  let vars = {};
  if (WIN) {
    const sis = lerRegistro('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment');
    const usu = lerRegistro('HKCU\\Environment');
    vars = { ...sis, ...usu };
    // Ordem do Windows: PATH do sistema, depois o do usuário. O do processo vem antes (o que já funcionava).
    String(process.env[chavePath()] || '').split(path.delimiter).forEach(por);
    const ps = pathPeloPowerShell();
    expandir(ps ? ps.sis : sis.PATH, vars).split(';').forEach(por);
    expandir(ps ? ps.usu : usu.PATH, vars).split(';').forEach(por);
  } else {
    String(process.env.PATH || '').split(path.delimiter).forEach(por);
    pathDoShell().forEach(por);
  }
  pastasConhecidas(vars).forEach(por);
  cache = { em: Date.now(), dirs };
  naoAchou.clear();
  return dirs;
}

/** PATH completo, pronto para passar a um programa filho. */
const pathCompleto = (forcar) => pastas(forcar).join(path.delimiter);

/** process.env com o PATH completo (mantém o nome da chave que o sistema usa). */
function envComPath(base = process.env) {
  const env = { ...base };
  const k = chavePath(env);
  env[k] = pathCompleto();
  return env;
}

/** Pastas dos apps de desktop que trazem o programa junto (Claude, Codex): busca rasa, até 4 níveis. */
function pastasDeApps() {
  if (!WIN) return [path.join(HOME, 'Library', 'Application Support', 'Claude', 'claude-code'), '/Applications/Codex.app/Contents/Resources'];
  const app = process.env.APPDATA || path.join(HOME, 'AppData', 'Roaming');
  const local = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
  return [path.join(app, 'Claude', 'claude-code'), path.join(local, 'AnthropicClaude'), path.join(local, 'Programs', 'claude'),
    path.join(local, 'Programs', 'Codex'), path.join(local, 'Programs', 'codex'), path.join(local, 'OpenAI'), path.join(app, 'Codex')];
}
function buscaRasa(raiz, nomes, fundo = 0, aceita = () => true) {
  if (fundo > 4) return null;
  let itens;
  try { itens = fs.readdirSync(raiz, { withFileTypes: true }); } catch { return null; }
  for (const it of itens) if (it.isFile() && nomes.includes(it.name.toLowerCase()) && aceita(path.join(raiz, it.name), fundo)) return path.join(raiz, it.name);
  // versões mais novas primeiro (pastas com número no nome)
  const subs = itens.filter((it) => it.isDirectory() && !/^(node_modules|locales|cache|logs?)$/i.test(it.name)).map((it) => it.name).sort().reverse().slice(0, 30);
  for (const d of subs) { const f = buscaRasa(path.join(raiz, d), nomes, fundo + 1, aceita); if (f) return f; }
  return null;
}

/** Programas que a pessoa apontou na mão (Ajustes, "Escolher o programa"): { claude: "C:\\...\\claude.exe" }. */
let escolhidos = {};
const definirEscolhidos = (m) => { escolhidos = m && typeof m === 'object' ? { ...m } : {}; };

/** Acha o programa (sem executá-lo). `extras`: pastas a mais deste programa. */
/**
 * O app de desktop tem um executável com o mesmo nome (Claude.exe, Codex.exe) que abre a janela, não o terminal.
 * Do Claude, só vale o que está numa pasta claude-code; do Codex, só o que está dentro de resources ou bin, nunca na raiz.
 */
const doCli = (bin) => (f, fundo) => {
  const baixo = f.toLowerCase().split(/[\\/]/);
  if (bin === 'claude') return baixo.includes('claude-code');
  return (baixo.includes('resources') || baixo.includes('bin')) && !(WIN && fundo === 0);
};

function acharPrograma(bin, extras = [], forcar = false) {
  const meu = escolhidos[bin];
  if (meu) { try { if (fs.statSync(meu).isFile()) return meu; } catch { /* apagado: procura de novo */ } }
  const dirs = [...extras, ...pastas(forcar)];
  const chave = bin + '|' + extras.join('|');
  for (const d of dirs) for (const e of EXTS) {
    const f = path.join(d, bin + e);
    try { if (fs.statSync(f).isFile()) return f; } catch { /* não está aqui */ }
  }
  if (naoAchou.has(chave)) return null;
  // Último recurso no Windows: o where.exe com o PATH completo (acha atalhos que o stat não vê).
  if (WIN && /^[\w.-]{1,40}$/.test(bin)) {
    try {
      const out = execFileSync('where.exe', [bin], { encoding: 'utf8', timeout: 4000, windowsHide: true, env: envComPath() });
      const f = out.split(/\r?\n/).map((s) => s.trim()).find((s) => s && /\.(exe|cmd|bat)$/i.test(s) && fs.existsSync(s));
      if (f) return f;
    } catch { /* não achou */ }
  }
  // Por fim, o programa que vem dentro dos apps de desktop (Claude Code no app Claude, Codex no app Codex).
  if (/^(claude|codex)$/.test(bin)) {
    const nomes = WIN ? [bin + '.exe'] : [bin];
    for (const r of pastasDeApps()) if (r.toLowerCase().includes(bin) || (bin === 'codex' && /openai/i.test(r))) { const f = buscaRasa(r, nomes, 0, doCli(bin)); if (f) return f; }
  }
  naoAchou.add(chave);
  return null;
}

/**
 * .cmd/.bat do Windows (quem instala pelo npm) precisa passar pelo cmd.exe; os argumentos são sempre nossos (fixos).
 * O cmd.exe não entende \" : sem as opções do terceiro item o Node troca as aspas, e ele responde que '"...codex.cmd"'
 * não é reconhecido. Quem chama passa as opções adiante. O chcp faz os acentos da resposta chegarem certos.
 */
function lancar(file, args) {
  if (!WIN || !/\.(cmd|bat)$/i.test(file)) return [file, args, {}];
  const linha = [`"${file}"`, ...args.map((a) => (/[\s"&|<>^%]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a))].join(' ');
  return [process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"chcp 65001 >nul & ${linha}"`], { windowsVerbatimArguments: true }];
}
/** O mesmo, para o terminal: lá uma lista também teria as aspas trocadas, e um texto só vai como está. */
const paraTerminal = (file, args) => { const [f, a, o] = lancar(file, args); return [f, o.windowsVerbatimArguments ? a.join(' ') : a]; };
/**
 * Antes do Windows 11 24H2, fechar o terminal nem sempre fecha quem está dentro dele: um programa que escreve sem parar, ou outro
 * que ele abriu, continuava rodando sem ninguém ver. Nesses Windows o trama pergunta antes quem está ali, e fecha cada um.
 */
const ANTIGO = WIN && Number(os.release().split('.')[2]) < 26100, espera = (ms) => new Promise((r) => { setTimeout(r, ms); });
/**
 * O número do programa de um terminal, ou 0 se ele ainda não nasceu ou já saiu. Depois da saída o Windows pode dar o mesmo número a
 * outro programa, que está em outra janela e não é do trama.
 */
const numero = (p) => { const a = p._agent; return a?.innerPid > 0 && a.exitCode === undefined ? a.innerPid : 0; };
/**
 * Quem está dentro de cada terminal agora (terminal-quem.cjs): { número do programa: [ele e os outros] }. Quem não respondeu fica de
 * fora, e nada aqui falha: o Windows pode recusar abrir outro programa, e o trama fecha mesmo assim. Ele precisa seguir lendo os
 * terminais enquanto espera: com a saída parada, o Windows não responde.
 *   fechar  o próprio ajudante encerra quem encontrou, um instante depois de responder; `aoFim` avisa que ele terminou
 */
const quemEsta = (pids, { fechar = false, aoFim = () => {} } = {}) => new Promise((diz) => {
  const quem = {}; let resto = '';
  const fim = () => { clearTimeout(prazo); diz(quem); aoFim(); }, prazo = setTimeout(fim, 5500); // se nem a ordem de sair ele atender, o trama segue
  const linha = (l) => { try { const [pid, dentro] = JSON.parse(l); quem[pid] = dentro; } catch { /* linha pela metade */ } };
  if (!pids.length) { fim(); return; }
  try {
    const f = execFile(process.execPath, [path.join(__dirname, 'terminal-quem.cjs'), ...(fechar ? ['fechar'] : []), ...pids.map(String)], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, timeout: 5000 }, fim);
    f.stdout.on('data', (d) => { const l = (resto + d).split('\n'); resto = l.pop(); l.forEach(linha); if (pids.every((x) => quem[x])) diz(quem); });
  } catch { fim(); }
});
const matar = (pids) => { for (const x of pids) if (x > 0) try { process.kill(x, 'SIGKILL'); } catch { /* já saiu */ } };
/**
 * A ordem de fechar, uma vez só. No Windows ela devolve ao sistema o endereço do terminal, e uma segunda usaria esse endereço de
 * novo: dois cliques em Parar, ou Parar e logo fechar o trama, podiam travar o programa inteiro. O "kill" da biblioteca fica na
 * fila até o programa escrever a primeira letra, e há programa que nunca escreve: "direto" não espera.
 */
const ordens = new WeakMap(), pedidos = new WeakSet(); // ordens: terminal → "fila" (espera a primeira letra) ou "foi"
function mandar(p, direto) {
  const calado = WIN && !p._isReady ? p._agent : null, vai = !!(direto && calado?.kill), ja = WIN ? ordens.get(p) : '';
  if (ja === 'foi' || (ja === 'fila' && !vai)) return; ordens.set(p, calado && !direto ? 'fila' : 'foi');
  if (WIN && p._agent?.exitCode !== undefined) p._agent._getConsoleProcessList = async () => []; // já saiu: a biblioteca procuraria pelo número dele, que pode ser de outro
  try { if (vai) { p._deferreds = []; calado.kill(); } else p.kill(); } catch { /* já fechou */ } // a que esperava na fila seria a segunda
}
/** Quem ainda está saindo de um terminal que a pessoa acabou de parar. Se o trama fechar bem nessa hora, eles fecham na saída. */
const saindo = new Set();
/** Parar um terminal com o trama aberto. Num Windows antigo quem encerra os programas é o ajudante: a ordem prende o trama até eles saírem. */
function fecharTerminal(p, perguntar = ANTIGO ? quemEsta : null) {
  if (!perguntar) { mandar(p); return; }
  if (pedidos.has(p)) return; pedidos.add(p);
  void (async () => {
    for (let n = 0; n < 40 && !numero(p) && p._agent?.exitCode === undefined; n++) await espera(50); // o programa só nasce um instante depois de o terminal abrir
    const pid = numero(p); let dentro = null;
    if (pid) dentro = (await perguntar([pid], { fechar: true, aoFim: () => saindo.delete(dentro) }))[pid];
    if (dentro?.length) saindo.add(dentro); else matar([numero(p)]); // sem resposta, ou ainda chegando ao terminal: sai pelo menos o programa que o trama abriu
    if (p._agent) p._agent._getConsoleProcessList = async () => [];
    mandar(p, p._agent?.innerPid > 0);
  })();
}
/**
 * Encerra os terminais abertos ({ p, started }) quando o trama vai fechar. Fora do Windows é só mandar fechar. No Windows:
 *
 * 1. Nas versões antigas, os programas saem primeiro (ANTIGO). Só nelas a resposta é uma promessa, e o trama espera por ela.
 * 2. Soltar o fio. O que um programa escreve chega por um ajudante da biblioteca (node-pty), que corre dentro do próprio trama e
 *    só termina depois que o trama lê tudo. Fechando, ninguém lê mais: um esperava o outro, e o app ficava preso em segundo
 *    plano, sem janela e sem deixar abrir outro. O fio é solto antes da ordem porque, nas versões antigas, ela mesma espera a
 *    última leitura.
 * 3. Mandar fechar. Quem ainda não nasceu não nasce mais. Quem acabou de nascer é encerrado pelo número: ele pode ainda não ter
 *    chegado ao terminal, e aí não fica sabendo que ele fechou.
 *
 * (_isReady e _agent são de dentro do node-pty; sem eles vale só o "kill". Serve só na saída: o que faltava ler se perde.)
 */
function encerrarTerminais(lista, perguntar = ANTIGO ? quemEsta : null) {
  const fecha = () => {
    for (const x of saindo) matar(x); // inclusive quem recebeu a ordem de Parar enquanto o trama perguntava
    if (WIN) for (const { p } of lista) try { p._agent?.outSocket?.destroy(); } catch { /* já soltou */ }
    for (const { p, started } of lista) { const pid = WIN && (!p._isReady || Date.now() - started < 3000) ? numero(p) : 0; mandar(p, true); matar([pid]); }
  };
  if (!perguntar || !lista.length) { fecha(); return null; }
  return perguntar(lista.map((x) => numero(x.p)).filter(Boolean)).then((quem) => { matar([...Object.values(quem).flat(), ...lista.map((x) => numero(x.p))]); fecha(); });
}

module.exports = { lancar, paraTerminal, fecharTerminal, encerrarTerminais, esquecerFaltas, definirEscolhidos, buscaRasa, lerSaidaReg, acharPrograma, pathCompleto, envComPath, pastas, doCli, expandir, chavePath, _pastasConhecidas: pastasConhecidas };
