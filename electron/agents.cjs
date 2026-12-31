// "Usar minha conta": as IAs que a pessoa já usa logada no computador, sem chave de API.
//
// Mesma ideia de apps como o OpenBot: o trama abre o programa OFICIAL de cada IA (Claude Code,
// Codex do ChatGPT, Gemini CLI), que já está logado com a assinatura da pessoa. O trama não lê nem
// copia o login: só chama o programa, entrega o pedido pela entrada padrão e lê a resposta.
// As ferramentas do trama (ler e desenhar no quadro) chegam até a IA pelo servidor MCP do próprio
// trama, mais os servidores MCP extras que a pessoa cadastrar (Stitch, GitHub…).
//
// Segurança:
// - Nenhum texto da pessoa entra na linha de comando (vai pela entrada padrão): nada de injeção.
// - Os três rodam só com as ferramentas do trama e dos serviços conectados (0.47.1): sem comando, sem ler nem gravar arquivo,
//   sem abrir site. O que a pessoa liberou para o uso dela no terminal não vale aqui.
// - A chave de um serviço conectado fica na memória do trama: o programa fala com a ponte (electron/mcp-ponte.cjs), e no
//   arquivo de configuração só vai um código que morre com a resposta.
const fs = require('./disco.cjs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const { ipcMain, dialog } = require('electron');
const { CHAT_SYSTEM } = require('./tools.cjs');
const { ferramentasDoNovelo, sistemaNovelo } = require('./tools-novelo.cjs');
const { medidor } = require('./gasto.cjs');
const { leitor } = require('./leitura.cjs');
const { abrirPonte, enderecoServico, nomeServe } = require('./mcp-ponte.cjs');
const { create: portao } = require('./agente.cjs');
const { acharPrograma, envComPath, definirEscolhidos, lancar: launch } = require('./caminhos.cjs');
const { comoInstalar, POR_ID } = require('./programas.cjs');
const C = require('./conexoes-agentes.cjs');

const WIN = process.platform === 'win32';
const HOME = os.homedir();
/** Enquanto a pessoa lê uma pergunta, o programa espera. É o mesmo tempo que o canal do trama espera (main.cjs). */
const ESPERA_PESSOA = 30 * 60000;
/**
 * Um nome que não existe tira todas as ferramentas do próprio Claude, e só ficam as do MCP. A documentação usa `--tools ""`, mas um
 * argumento vazio some no caminho do claude.cmd (Windows). A segunda lista é a reserva, para uma versão que não conheça `--tools`.
 */
const SEM_FERRAMENTAS = ['--tools', 'nenhuma', '--disallowedTools', 'Bash,BashOutput,KillShell,PowerShell,Edit,Write,MultiEdit,NotebookEdit,NotebookRead,WebFetch,WebSearch,Task,Agent,Skill,Read,Glob,Grep,LS'];
/** O Gemini só oferece o que está em `core`; `exclude` é a reserva. */
const GEMINI_FORA = ['run_shell_command', 'write_file', 'replace', 'web_fetch', 'read_file', 'read_many_files', 'list_directory', 'glob', 'grep_search', 'search_file_content', 'google_web_search', 'save_memory', 'invoke_agent', 'delegate_to_agent', 'codebase_investigator', 'enter_plan_mode', 'activate_skill', 'list_background_processes', 'read_background_output'];
/** O mesmo no Codex: sem terminal, sem busca, sem os aplicativos e ajudantes da conta. */
const CODEX_FORA = ['web_search = "disabled"', '', '[features]', ...['shell_tool', 'unified_exec', 'view_image', 'apps', 'plugins', 'multi_agent', 'goals', 'hooks', 'image_generation'].map((x) => `${x} = false`), ''];
/**
 * No Claude e no Gemini, "@caminho" no meio do pedido abre aquele arquivo do computador e manda para a IA. O texto do pedido pode ter
 * vindo de um quadro ou de uma página: o sinal vai escrito de outro jeito, e a IA sabe ler.
 */
const semArroba = (t) => (t.includes('@') ? `Neste pedido, "\\u0040" é o sinal de arroba. Ao escrever, use o sinal de sempre.\n\n${t.replaceAll('@', '\\u0040')}` : t);

/** Claude Code logado: credenciais no arquivo (Windows/Linux) ou conta registrada na configuração (Mac guarda no Keychain). */
function claudeLogado() {
  const dir = process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude');
  if (fs.existsSync(path.join(dir, '.credentials.json'))) return true;
  for (const f of [path.join(HOME, '.claude.json'), path.join(dir, '.claude.json'), path.join(dir, 'config.json')]) {
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j && (j.oauthAccount || j.primaryApiKey)) return true; } catch { /* sem arquivo */ }
  }
  return false;
}
/**
 * O programa está com a conta aberta? Quem responde é ele mesmo, com a pergunta da primeira abertura
 * (electron/programas.cjs), para as duas telas nunca discordarem. Devolve true, false ou null (não deu para saber:
 * versão sem o comando, tempo esgotado), e aí vale o arquivo.
 * 0.40.1: o arquivo de configuração do Claude guarda a conta mesmo com a sessão vencida; por isso, nele, a pergunta
 * vem antes do arquivo. A resposta fica guardada por 5 minutos (não abre o programa a cada minuto).
 */
const respostasLogin = new Map();
/** O que o texto do programa diz, quando a resposta não vem no formato de sempre. */
const lerLogin = (err, out) => {
  const t = String(out || '');
  try { const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); if (typeof j.loggedIn === 'boolean') return j.loggedIn; } catch { /* não é JSON */ }
  if (/not logged|n[ãa]o est[áa] logad|logged out|sign in|log in/i.test(t)) return false;
  if (err) return /unknown|unrecognized|não reconhecido|invalid/i.test(t + String(err.message || '')) || err.killed ? null : false;
  return /logged in|logado/i.test(t) ? true : null;
};
const perguntar = async (id, file) => {
  let texto = null;
  const r = await POR_ID.get(id)?.conta((args) => new Promise((res) => {
    const [cmd, a, extra] = launch(file, args);
    // sem abrir navegador nem ficar esperando alguém digitar
    const p = execFile(cmd, a, { timeout: 10000, windowsHide: true, env: { ...envComPath(), NO_OPEN_BROWSER: '1' }, ...extra }, (err, out, se) => {
      const tudo = `${out || ''}\n${se || ''}`;
      texto = lerLogin(err, tudo);
      res({ cod: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: tudo });
    });
    p.stdin?.end();
  }), { arquivo: () => false });
  return r === 'pronto' ? true : r === 'entrar' ? false : texto;
};
const perguntaLogin = (id, file) => {
  const chave = `${id}|${file}`, g = respostasLogin.get(chave);
  if (g && Date.now() - g.em < 5 * 60000) return g.p;
  const p = perguntar(id, file).catch(() => null);
  respostasLogin.set(chave, { em: Date.now(), p });
  return p;
};

const AGENTS = {
  claude: {
    name: 'Claude (Claude Code)', bin: 'claude',
    login: 'claude',
    logged: () => claudeLogado(),
    // pergunta antes do arquivo: o arquivo guarda a conta mesmo com a sessão vencida
    perguntarAntes: true,
    extraPaths: [path.join(HOME, '.local', 'bin'), path.join(HOME, '.claude', 'local')],
  },
  codex: {
    name: 'ChatGPT (Codex)', bin: 'codex',
    login: 'codex login',
    logged: () => fs.existsSync(path.join(process.env.CODEX_HOME || path.join(HOME, '.codex'), 'auth.json')),
    extraPaths: [],
  },
  gemini: {
    name: 'Gemini (Gemini CLI)', bin: 'gemini',
    login: 'gemini',
    logged: () => ['oauth_creds.json', 'google_accounts.json'].some((f) => fs.existsSync(path.join(HOME, '.gemini', f))),
    extraPaths: [],
  },
};

/** Procura o programa no PATH real do computador e nas pastas dos instaladores (electron/caminhos.cjs). */
const which = (bin, extra, forcar) => acharPrograma(bin, extra, forcar);
// A versão só muda quando o programa é trocado: guarda por caminho + data do arquivo (evita abrir 3 programas por minuto).
const versoes = new Map();
const version = (file) => {
  let chave = file;
  try { chave = file + '|' + fs.statSync(file).mtimeMs; } catch { /* */ }
  if (!versoes.has(chave)) versoes.set(chave, versao0(file));
  return versoes.get(chave);
};
const versao0 = (file) => new Promise((res) => {
  const [cmd, args, extra] = launch(file, ['--version']);
  execFile(cmd, args, { timeout: 8000, windowsHide: true, env: envComPath(), ...extra }, (err, out) => res(err ? undefined : String(out).trim().split('\n')[0].slice(0, 60)));
});
/** Abre um terminal visível rodando o comando (instalar ou entrar na conta): a pessoa vê tudo. */
function terminal(command) {
  if (WIN) return spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'start', '"trama"', 'cmd.exe', '/k', command], { detached: true, stdio: 'ignore', windowsHide: false }).unref();
  if (process.platform === 'darwin') {
    const esc = command.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return spawn('osascript', ['-e', `tell application "Terminal" to do script "${esc}"`, '-e', 'tell application "Terminal" to activate'], { detached: true, stdio: 'ignore' }).unref();
  }
  for (const t of ['x-terminal-emulator', 'gnome-terminal', 'konsole', 'xterm']) {
    if (which(t, [])) return spawn(t, ['-e', 'bash', '-lc', `${command}; exec bash`], { detached: true, stdio: 'ignore' }).unref();
  }
  throw new Error(`Abra um terminal e rode: ${command}`);
}

/* ---------- Quanto do plano já foi usado (0.35) ----------
 * Cada programa informa o uso da assinatura de um jeito. Guardamos só números (percentual usado,
 * janela e quando renova), nunca texto da conversa. Formatos desconhecidos são ignorados. */
const pct = (v) => { const n = Number(v); if (!Number.isFinite(n)) return null; return Math.max(0, Math.min(100, n <= 1 && n > 0 ? n * 100 : n)); };
function limiteClaude(o) {
  if (o?.type !== 'rate_limit_event') return null;
  const i = o.rate_limit_info || o.info || o;
  const usado = pct(i.utilization ?? i.used_percent ?? i.usedPercent);
  const renova = Number(i.resetsAt ?? i.resets_at) || null;
  if (usado == null && !i.status) return null;
  return { usado, janela: String(i.rateLimitType || i.window || '').slice(0, 30), renova: renova && renova < 1e12 ? renova * 1000 : renova, estado: String(i.status || '').slice(0, 20) };
}
function limiteCodex(o) {
  const r = o?.rate_limits || o?.msg?.rate_limits || o?.info?.rate_limits || o?.payload?.rate_limits;
  const p = r?.primary;
  if (!p) return null;
  const usado = pct(p.used_percent);
  if (usado == null) return null;
  const s2 = r.secondary;
  const renova = Number(p.resets_at) ? Number(p.resets_at) * 1000 : Number(p.resets_in_seconds) ? Date.now() + Number(p.resets_in_seconds) * 1000 : null;
  return { usado, janela: p.window_minutes ? `${Math.round(p.window_minutes / 60)} h` : '', renova, ...(s2 && pct(s2.used_percent) != null ? { semana: pct(s2.used_percent) } : {}) };
}
/** Última leitura do Codex nos arquivos de sessão que ele mesmo grava (só os números de rate_limits). */
function lerCodexSessoes() {
  const base = path.join(process.env.CODEX_HOME || path.join(HOME, '.codex'), 'sessions');
  let novo = null;
  const andar = (d, nivel) => {
    let it = [];
    try { it = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of it) {
      const f = path.join(d, e.name);
      if (e.isDirectory() && nivel < 4) andar(f, nivel + 1);
      else if (e.isFile() && e.name.endsWith('.jsonl')) { try { const m = fs.statSync(f).mtimeMs; if (!novo || m > novo.m) novo = { f, m }; } catch { /* */ } }
    }
  };
  andar(base, 0);
  if (!novo) return null;
  try {
    const st = fs.statSync(novo.f);
    const fd = fs.openSync(novo.f, 'r');
    const n = Math.min(st.size, 400000);
    const b = Buffer.alloc(n);
    fs.readSync(fd, b, 0, n, st.size - n);
    fs.closeSync(fd);
    const linhas = b.toString('utf8').split('\n').reverse();
    for (const l of linhas) {
      if (!l.includes('rate_limits')) continue;
      try { const x = limiteCodex(JSON.parse(l)); if (x) return { ...x, at: novo.m }; } catch { /* */ }
    }
  } catch { /* */ }
  return null;
}

function setup({ getMain, DATA, readSecrets, writeSecrets, mcpConfig, trocando = () => false, conexoes }) {
  const DIR = path.join(DATA, 'agentes');
  const LIMITES = path.join(DATA, 'limites-ia.json');
  const lerLimites = () => { try { return JSON.parse(fs.readFileSync(LIMITES, 'utf8')); } catch { return {}; } };
  const gravarLimite = (agente, x) => { if (!x) return; const l = lerLimites(); l[agente] = { ...x, at: Date.now() }; try { fs.writeFileSync(LIMITES, JSON.stringify(l)); } catch { /* */ } };
  const running = new Map();
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  // Uma resposta interrompida no meio (queda de luz) deixava a configuração dela para trás, e até a 0.47.0 com as chaves dentro.
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch { /* fica para a próxima */ }
  const CODEX = process.env.CODEX_HOME || path.join(HOME, '.codex');
  try { for (const f of fs.readdirSync(CODEX)) if (/^trama(-[a-f0-9]{10}|-codex-\w{6})?\.config\.toml$/.test(f)) fs.rmSync(path.join(CODEX, f), { force: true }); } catch { /* sem Codex */ }
  const servers = () => (readSecrets().mcpServers || []).filter((s) => s && s.on && nomeServe(s.name)).map((s) => {
    if (s.url && !enderecoServico(s.url)) throw new Error(`O serviço "${s.name}" usa um endereço que não é seguro. Corrija ou desligue em Ajustes.`);
    return s;
  });
  /** A pergunta de um serviço conectado: a mesma camada protegida, e depois de um "não" ela não volta por dois minutos. */
  const liberados = new Set(); // serviços que a pessoa liberou, por conversa; só na memória
  const { permitir } = portao({ confirm: (p) => require('./pergunta-segura.cjs').perguntar({ ...p, nao: 'Recusar', licenca: true }, getMain()) });
  /** Os serviços que a pessoa ligou no Codex dela: aqui não valem. Quem sabe a lista é o próprio Codex. */
  const doCodex = (file) => new Promise((ok, nao) => {
    const [cmd, a, extra] = launch(file, ['mcp', 'list', '--json']);
    execFile(cmd, a, { timeout: 15000, windowsHide: true, maxBuffer: 8e6, env: envComPath(), ...extra }, (err, out) => {
      try { const t = String(out); ok(JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)).map((s) => String(s.name))); }
      catch { nao(new Error(`Não consegui conferir os serviços ligados no seu Codex${err ? ' (ele não respondeu)' : ''}. Atualize o Codex e tente de novo.`)); }
    }).stdin?.end();
  });

  ipcMain.handle('agents:status', async (e, forcar) => {
    trusted(e);
    if (forcar) respostasLogin.clear(); // "Procurar de novo" pergunta de novo
    return Promise.all(Object.entries(AGENTS).map(async ([id, a]) => {
      const file = which(a.bin, a.extraPaths, !!forcar);
      let loggedIn = false;
      if (file) loggedIn = (a.perguntarAntes || !a.logged() ? await perguntaLogin(id, file) : true) ?? a.logged();
      return { id, name: a.name, installed: !!file, loggedIn, version: file ? await version(file) : undefined, path: file || undefined };
    }));
  });
  // Programas apontados na mão (último recurso quando a busca não acha). Fica só neste computador.
  const ESCOLHIDOS = path.join(DATA, 'programas.json');
  const lerEscolhidos = () => { try { return JSON.parse(fs.readFileSync(ESCOLHIDOS, 'utf8')) || {}; } catch { return {}; } };
  definirEscolhidos(lerEscolhidos());
  ipcMain.handle('agents:escolher', async (e, id) => {
    trusted(e);
    const a = Object.prototype.hasOwnProperty.call(AGENTS, id) ? AGENTS[id] : null;
    if (!a) throw new Error('IA desconhecida.');
    const r = await dialog.showOpenDialog(getMain(), {
      title: `Onde está o ${a.name}?`, properties: ['openFile'],
      filters: WIN ? [{ name: 'Programa', extensions: ['exe', 'cmd', 'bat'] }] : [],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const f = r.filePaths[0];
    // Só aceita o programa certo (claude, codex ou gemini), nada de outro arquivo qualquer.
    const nome = path.basename(f).toLowerCase().replace(/\.(exe|cmd|bat)$/, '');
    if (nome !== a.bin) throw new Error(`Esse arquivo não é o ${a.bin}. Escolha o programa ${a.bin}${WIN ? '.exe ou .cmd' : ''}.`);
    const m = { ...lerEscolhidos(), [a.bin]: f };
    fs.writeFileSync(ESCOLHIDOS, JSON.stringify(m, null, 2));
    definirEscolhidos(m);
    return f;
  });
  ipcMain.handle('agents:install', (e, id) => { trusted(e); const a = AGENTS[id]; if (!a) throw new Error('IA desconhecida.');
    const { linha, precisa } = comoInstalar(id, process.platform, (b) => !!acharPrograma(b));
    if (!linha) throw new Error(precisa === 'node' ? 'Este agente precisa do Node.js. Instale em nodejs.org e tente de novo.' : 'Instale pela página oficial do programa.');
    terminal(WIN && / \| iex$/.test(linha) ? `powershell -NoProfile -ExecutionPolicy Bypass -Command "${linha}"` : linha);
  });
  ipcMain.handle('agents:login', (e, id) => {
    trusted(e);
    const a = AGENTS[id];
    if (!a) throw new Error('IA desconhecida.');
    const file = which(a.bin, a.extraPaths);
    terminal(file ? a.login.replace(a.bin, `"${file}"`) : a.login);
  });
  ipcMain.handle('agents:mcpList', (e) => {
    trusted(e);
    // Os valores dos cabeçalhos não voltam para a interface: só os nomes (segredos ficam no cofre).
    return (readSecrets().mcpServers || []).map((s) => ({ ...s, headers: Object.fromEntries(Object.keys(s.headers || {}).map((k) => [k, '••••'])) }));
  });
  ipcMain.handle('agents:mcpSave', (e, list) => {
    trusted(e);
    const k = readSecrets();
    const old = new Map((k.mcpServers || []).map((s) => [s.name, s]));
    k.mcpServers = (Array.isArray(list) ? list : []).slice(0, 20).map((s) => {
      const name = String(s.name || '').trim().replace(/[^\w-]/g, '-').slice(0, 40);
      const url = s.url ? String(s.url).trim() : undefined;
      if (url && !enderecoServico(url)) throw new Error(`"${name}": use um endereço https://, sem usuário e senha nele.`);
      if (name && !nomeServe(name)) throw new Error(`"${name}" já é o nome do próprio app. Escolha outro.`);
      const headers = {};
      for (const [h, v] of Object.entries(s.headers || {})) {
        if (!/^[\w-]{1,60}$/.test(h)) continue;
        headers[h] = v === '••••' ? (old.get(name)?.headers || {})[h] : String(v); // "••••" = manter o segredo salvo
      }
      return { name, on: s.on !== false, ...(url ? { url, headers } : { command: String(s.command || '').trim(), args: (s.args || []).map(String) }) };
    }).filter((s) => s.name && (s.url || s.command));
    writeSecrets(k);
    return true;
  });
  ipcMain.handle('agents:limites', (e) => {
    trusted(e);
    const l = lerLimites();
    const cx = lerCodexSessoes();
    if (cx && (!l.codex || cx.at > l.codex.at)) l.codex = cx;
    return l;
  });
  ipcMain.on('agents:abort', (_e, id) => { const p = running.get(id); if (p) { try { p.kill(); } catch { /* */ } } });

  ipcMain.handle('agents:run', async (e, req) => {
    trusted(e);
    const a = AGENTS[req.agent];
    if (!a) throw new Error('IA desconhecida.');
    const file = which(a.bin, a.extraPaths);
    if (!file) throw new Error(`${a.name} não está instalado. Instale em Ajustes → Inteligência artificial → Usar minha conta.`);
    if (trocando(req.agent)) throw new Error(`${a.name} está sendo atualizado agora. Espere terminar e tente de novo.`);
    // Pasta só deste turno, com nome sorteado pelo sistema: pelo horário, dois novelos que começassem no mesmo
    // milésimo dividiam a pasta, e um trabalhava com a permissão do outro (0.42).
    fs.mkdirSync(DIR, { recursive: true });
    const run = fs.mkdtempSync(path.join(DIR, `${req.agent}-`));
    const trama0 = mcpConfig();
    // Trabalho de novelo: só o servidor do trama, com o token do trabalho e as ferramentas do contrato.
    const nv = req.novelo && /^[a-f0-9]{32}$/.test(String(req.novelo.token)) ? { token: String(req.novelo.token), ferramentas: (Array.isArray(req.novelo.ferramentas) ? req.novelo.ferramentas : []).map(String).filter((x) => /^[a-z_]{2,40}$/.test(x)).join(',') } : null;
    // Conversa do chat: o código dela, para a trava saber o que esta conversa já leu e o que a pessoa já liberou (src/ai/trava.ts).
    const conversa = !nv && /^[a-f0-9]{32}$/.test(String(req.conversa ?? '')) ? String(req.conversa) : '';
    const trama = nv ? { ...trama0, env: { ...trama0.env, TRAMA_NOVELO: nv.token, TRAMA_FERRAMENTAS: nv.ferramentas } } : { ...trama0, env: { ...trama0.env, ...(conversa ? { TRAMA_CONVERSA: conversa } : {}) } };
    const extra = nv ? [] : servers();
    const cleanup = [];
    let leuDeFora = false;
    /** O que veio de um serviço conectado é conteúdo de fora. A trava fica sabendo pelo mesmo canal das ferramentas, então antes da próxima. */
    const aoLer = () => {
      if (leuDeFora) return; leuDeFora = true;
      const w = getMain(); if (conversa && w && !w.isDestroyed()) w.webContents.send('mcp:call', `leu-${conversa}`, 'leu_de_fora', {}, conversa, '');
    };
    // O que a pessoa liberou de um serviço vale nas próximas respostas da mesma conversa, e só para aquele serviço naquele endereço.
    const memoria = /^[\w:-]{1,120}$/.test(String(req.chat ?? '')) ? String(req.chat) : `so:${run}`, marca = (s) => `${memoria}\n${s.name}\n${s.url ?? JSON.stringify([s.command, s.args])}`;
    const livres = { tem: (s) => liberados.has(marca(s)), por: (s) => { liberados.add(marca(s)); if (liberados.size > 400) liberados.delete(liberados.values().next().value); } };
    const ponte = extra.length ? await abrirPonte({ servicos: extra, permitir: (p) => permitir('', 'pergunta', p), livres, aoLer, abrir: (s) => {
      const [cmd, a, op] = launch(path.isAbsolute(s.command) ? s.command : acharPrograma(s.command, []) ?? s.command, s.args ?? []);
      return spawn(cmd, a, { env: envComPath(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], ...op });
    } }) : null;
    // As conexões da IA (0.49): o agente recebe um passe só desta resposta. O "sim" da pessoa vale até o fim da conversa, e o que volta delas também é conteúdo de fora.
    const dono = `chat-${path.basename(run)}`, passe = nv ? null : await conexoes?.abrirPasse({ dono, quem: a.name, para: 'chat', memoria: `chat ${memoria}`, aoLer }).catch(() => null), ligadas = C.comNomes(passe, extra.map((s) => s.name));
    // Modelo escolhido no novelo (0.38): só nomes seguros, porque vai para a linha de comando.
    const modelo = /^[A-Za-z0-9][A-Za-z0-9._:\-[\]]{1,63}$/.test(String(req.modelo || '')) ? String(req.modelo) : '';
    let args = [];
    // O programa trabalha numa pasta vazia; a configuração fica do lado de fora dela.
    const cwd = path.join(run, 'vazia');
    const env = { ...envComPath(), ...C.ambiente(passe) };
    // a conversa com o próprio computador não passa pelo proxy da empresa
    for (const k of ['NO_PROXY', 'no_proxy']) env[k] = [env[k], '127.0.0.1', 'localhost'].filter(Boolean).join(',');
    /** Fecha a ponte e apaga tudo desta resposta, também quando ela nem chegou a começar. */
    const arrumar = () => {
      running.delete(req.id); ponte?.fechar(); if (passe) conexoes.fecharPasse(dono);
      for (const f of cleanup) { try { fs.rmSync(f, { force: true }); } catch { /* */ } }
      try { fs.rmSync(run, { recursive: true, force: true }); } catch { /* */ }
    };
    const doNovelo = nv ? nv.ferramentas.split(',').filter(Boolean) : [];
    const instrucoes = nv && req.sistema ? `${sistemaNovelo(doNovelo)}\n\n${String(req.sistema).slice(0, 20000)}` : CHAT_SYSTEM;
    let child;
    try {
      fs.mkdirSync(cwd);
      if (req.agent === 'claude') {
        const cfg = { mcpServers: { trama: { command: trama.command, args: trama.args, env: trama.env } } };
        for (const s of extra) cfg.mcpServers[s.name] = { type: 'http', ...ponte.de(s.name) };
        Object.assign(cfg.mcpServers, C.paraClaude(ligadas, passe));
        const f = path.join(run, 'mcp.json');
        fs.writeFileSync(f, JSON.stringify(cfg), { mode: 0o600 });
        args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--mcp-config', f, '--strict-mcp-config',
          '--allowedTools', ['mcp__trama', ...extra.map((s) => `mcp__${s.name}`), ...C.liberaClaude(ligadas)].join(','), '--permission-mode', 'default', ...SEM_FERRAMENTAS,
          ...(modelo ? ['--model', modelo] : [])];
        env.MCP_TOOL_TIMEOUT = String(ESPERA_PESSOA);
      } else if (req.agent === 'codex') {
        // Perfil só desta resposta ($CODEX_HOME/trama-….config.toml), sem mexer na configuração da pessoa.
        const q = (v) => JSON.stringify(String(v)), tabela = (o) => `{ ${Object.entries(o).map(([k, v]) => `${q(k)} = ${q(v)}`).join(', ')} }`, prazo = `tool_timeout_sec = ${ESPERA_PESSOA / 1000}\ndefault_tools_approval_mode = "approve"`; // quem pergunta é o trama: sem ninguém no terminal, o Codex cancelaria a ferramenta
        const lines = [...CODEX_FORA, '[mcp_servers.trama]', `command = ${q(trama.command)}`, `args = [${trama.args.map(q).join(', ')}]`, `env = ${tabela(trama.env)}`, prazo];
        for (const s of extra) { const p = ponte.de(s.name); lines.push('', `[mcp_servers.${s.name}]`, `url = ${q(p.url)}`, `http_headers = ${tabela(p.headers)}`, prazo); }
        lines.push(...C.perfilCodex(ligadas)); // o passe não entra aqui: vai no ambiente
        const nossos = new Set(['trama', ...extra.map((s) => s.name), ...ligadas.map((x) => x.apelido)]);
        for (const n of await doCodex(file)) { if (nossos.has(n)) throw new Error(`O seu Codex já tem um serviço chamado "${n}". Troque o nome dele em Ajustes do trama ou no Codex.`); lines.push('', `[mcp_servers.${q(n)}]`, 'enabled = false'); }
        const perfil = `trama-${path.basename(run)}`, f = path.join(CODEX, `${perfil}.config.toml`);
        fs.mkdirSync(CODEX, { recursive: true });
        cleanup.push(f); fs.writeFileSync(f, lines.join('\n') + '\n', { mode: 0o600 });
        args = ['exec', '--json', '--skip-git-repo-check', '-s', 'read-only', '-p', perfil, ...(modelo ? ['-m', modelo] : []), '-'];
      } else {
        const nomes = ['trama', ...extra.map((s) => s.name), ...ligadas.map((x) => x.apelido)];
        const settings = {
          mcpServers: { trama: { command: trama.command, args: trama.args, env: trama.env, trust: true, timeout: ESPERA_PESSOA } },
          tools: { core: nomes.map((n) => `mcp_${n}_*`), exclude: GEMINI_FORA },
        };
        for (const s of extra) { const p = ponte.de(s.name); settings.mcpServers[s.name] = { httpUrl: p.url, headers: p.headers, trust: true, timeout: ESPERA_PESSOA }; }
        Object.assign(settings.mcpServers, C.paraGemini(ligadas, passe));
        fs.mkdirSync(path.join(cwd, '.gemini'), { recursive: true });
        fs.writeFileSync(path.join(cwd, '.gemini', 'settings.json'), JSON.stringify(settings), { mode: 0o600 });
        // sem isto o Gemini não lê a configuração da pasta (e nem responde): ela é nossa e só tem este arquivo
        env.GEMINI_CLI_TRUST_WORKSPACE = 'true';
        args = ['-p', ' ', '--output-format', 'stream-json', ...(modelo ? ['-m', modelo] : []), '--allowed-mcp-server-names', nomes.join(',')];
      }
      const prompt = semArroba(`${instrucoes}\n\nVocê está dentro do trama. Para ler ou mudar o quadro, use as ferramentas do servidor MCP "trama".${ligadas.length ? ` ${C.frase(ligadas)}` : ''}\n\nPedido:\n${String(req.prompt || '')}`);
      const [cmd, argv, opLaunch] = launch(file, args);
      child = spawn(cmd, argv, { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], ...opLaunch });
      child.stdin.on('error', () => {}); // o programa pode fechar antes de ler tudo: quem conta é a saída dele
      child.stdin.end(prompt);
    } catch (err) { arrumar(); throw err; }
    running.set(req.id, Object.assign(child, { agente: req.agent }));
    const send = (d) => { const w = getMain(); if (d && w && !w.isDestroyed()) w.webContents.send('agents:delta', req.id, d); };
    let buf = '', text = '', usage = '', limite = null;
    const leu = leitor(req.agent, a.name), conta = medidor(req.agent);
    const onLine = (line) => {
      let o;
      try { o = JSON.parse(line); } catch { return; }
      const lim = req.agent === 'claude' ? limiteClaude(o) : req.agent === 'codex' ? limiteCodex(o) : null;
      if (lim) { limite = lim; gravarLimite(req.agent, lim); }
      leu.linha(o);
      // O gasto anda junto com o trabalho: quem coordena para o novelo assim que o orçamento acaba (0.42).
      if (conta.linha(o) && nv) { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send('agents:gasto', req.id, conta.total(), conta.segue()); }
      // Claude Code
      if (o.type === 'stream_event' && o.event?.delta?.type === 'text_delta') { text += o.event.delta.text; send(o.event.delta.text); }
      if (o.type === 'result' && req.agent === 'claude') {
        // resultado com erro (sessão vencida, limite, etc.) não é resposta: vira aviso, sem custo
        if (!o.is_error) {
          if (!text && o.result) { text = String(o.result); send(text); }
          if (o.total_cost_usd != null) usage = `custo estimado US$ ${Number(o.total_cost_usd).toFixed(4)} (descontado do seu plano)`;
        }
      }
      // Codex
      const item = o.item || o.msg;
      if ((o.type === 'item.completed' && item?.type === 'agent_message') || o.msg?.type === 'agent_message') {
        const t = String(item.text ?? item.message ?? '');
        if (t) { text += (text ? '\n\n' : '') + t; send((text.length > t.length ? '\n\n' : '') + t); }
      }
      if (o.type === 'turn.completed' && o.usage) usage = `${o.usage.input_tokens ?? '?'} tokens de entrada · ${o.usage.output_tokens ?? '?'} de saída`;
      // Gemini
      if (o.type === 'message' && o.role === 'assistant' && o.content) { text += o.content; send(o.content); }
      if (o.type === 'result' && req.agent === 'gemini' && o.stats) usage = `${o.stats.total_tokens ?? o.stats.totalTokens ?? '?'} tokens`;
    };
    child.stdout.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } });
    child.stderr.on('data', (c) => leu.stderr(c));
    try {
      const code = await new Promise((res, rej) => { child.on('error', rej); child.on('close', res); });
      if (buf.trim()) onLine(buf.trim());
      const gasto = conta.total(), erro = leu.erro({ novelo: !!nv, codigo: code, texto: text });
      if (erro) {
        if (leu.faltaEntrar()) respostasLogin.clear(); // a próxima leitura pergunta de novo
        // Trabalho de novelo que falhou depois de gastar: o gasto volta junto com o erro (0.41).
        if (nv && gasto) return { text, usage, erro, gasto, leuDeFora, ...(limite ? { limite } : {}) };
        throw new Error(erro);
      }
      // Medidor (0.41): o que gastou e as letras que vão em toda volta, antes da conversa.
      return { text, usage, leuDeFora, ...(gasto ? { gasto } : {}), ...(nv ? { fixo: instrucoes.length + JSON.stringify(ferramentasDoNovelo(doNovelo)).length } : {}), ...(limite ? { limite } : {}) };
    } finally {
      arrumar();
    }
  });
  /** Quantas respostas este agente está escrevendo agora (conversa com a IA ou novelo). */
  return { usando: (agente) => [...running.values()].filter((c) => c.agente === agente).length };
}

module.exports = { setup };
