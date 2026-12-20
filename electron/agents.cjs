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
// - Claude Code só pode usar ferramentas MCP liberadas; Codex roda com sandbox somente leitura;
//   Gemini não tem shell nem escrita de arquivos (excluídos nas configurações).
// - Cabeçalhos dos servidores MCP extras (chaves) ficam no cofre criptografado do trama e só são
//   gravados em arquivo de configuração durante a resposta, numa pasta do trama, e apagados depois.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const { ipcMain } = require('electron');
const { CHAT_SYSTEM } = require('./tools.cjs');

const WIN = process.platform === 'win32';
const HOME = os.homedir();

const AGENTS = {
  claude: {
    name: 'Claude (Claude Code)', bin: 'claude',
    install: WIN ? 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"' : 'curl -fsSL https://claude.ai/install.sh | bash',
    login: 'claude',
    logged: () => [path.join(HOME, '.claude', '.credentials.json'), path.join(HOME, '.claude.json')].some((f) => fs.existsSync(f)),
    extraPaths: [path.join(HOME, '.local', 'bin'), path.join(HOME, '.claude', 'local')],
  },
  codex: {
    name: 'ChatGPT (Codex)', bin: 'codex',
    install: 'npm install -g @openai/codex',
    login: 'codex login',
    logged: () => fs.existsSync(path.join(process.env.CODEX_HOME || path.join(HOME, '.codex'), 'auth.json')),
    extraPaths: [],
  },
  gemini: {
    name: 'Gemini (Gemini CLI)', bin: 'gemini',
    install: 'npm install -g @google/gemini-cli',
    login: 'gemini',
    logged: () => ['oauth_creds.json', 'google_accounts.json'].some((f) => fs.existsSync(path.join(HOME, '.gemini', f))),
    extraPaths: [],
  },
};

/** Procura o programa no PATH (e nas pastas onde os instaladores oficiais costumam colocar). */
function which(bin, extra) {
  const dirs = [...String(process.env.PATH || '').split(path.delimiter), ...extra, ...(WIN ? [path.join(process.env.APPDATA || '', 'npm')] : ['/usr/local/bin', '/opt/homebrew/bin'])];
  const exts = WIN ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const d of dirs) for (const e of exts) {
    const f = path.join(d, bin + e);
    try { if (fs.statSync(f).isFile()) return f; } catch { /* */ }
  }
  return null;
}
const version = (file) => new Promise((res) => {
  const [cmd, args] = launch(file, ['--version']);
  execFile(cmd, args, { timeout: 8000, windowsHide: true }, (err, out) => res(err ? undefined : String(out).trim().split('\n')[0].slice(0, 60)));
});
/** .cmd/.bat do Windows precisa passar pelo cmd.exe; os argumentos são sempre nossos (fixos). */
function launch(file, args) {
  if (WIN && /\.(cmd|bat)$/i.test(file)) return [process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', [`"${file}"`, ...args.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a))].join(' ')]];
  return [file, args];
}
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

function setup({ getMain, DATA, readSecrets, writeSecrets, mcpConfig }) {
  const DIR = path.join(DATA, 'agentes');
  const running = new Map();
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const servers = () => (readSecrets().mcpServers || []).filter((s) => s && s.on && /^[\w-]{1,40}$/.test(s.name));

  ipcMain.handle('agents:status', async (e) => {
    trusted(e);
    return Promise.all(Object.entries(AGENTS).map(async ([id, a]) => {
      const file = which(a.bin, a.extraPaths);
      return { id, name: a.name, installed: !!file, loggedIn: !!file && a.logged(), version: file ? await version(file) : undefined, path: file || undefined };
    }));
  });
  ipcMain.handle('agents:install', (e, id) => { trusted(e); const a = AGENTS[id]; if (!a) throw new Error('IA desconhecida.'); terminal(a.install); });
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
      if (url && !/^https:\/\//i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)/i.test(url)) throw new Error(`"${name}": use um endereço https://.`);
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
  ipcMain.on('agents:abort', (_e, id) => { const p = running.get(id); if (p) { try { p.kill(); } catch { /* */ } } });

  ipcMain.handle('agents:run', async (e, req) => {
    trusted(e);
    const a = AGENTS[req.agent];
    if (!a) throw new Error('IA desconhecida.');
    const file = which(a.bin, a.extraPaths);
    if (!file) throw new Error(`${a.name} não está instalado. Instale em Ajustes → Inteligência artificial → Usar minha conta.`);
    const run = path.join(DIR, `${req.agent}-${Date.now().toString(36)}`);
    fs.mkdirSync(run, { recursive: true });
    const trama = mcpConfig();
    const extra = servers();
    const cleanup = [];
    let args = [];
    let cwd = run;
    const env = { ...process.env };
    if (req.agent === 'claude') {
      const cfg = { mcpServers: { trama: { command: trama.command, args: trama.args, env: trama.env } } };
      for (const s of extra) cfg.mcpServers[s.name] = s.url ? { type: 'http', url: s.url, headers: s.headers } : { command: s.command, args: s.args };
      const f = path.join(run, 'mcp.json');
      fs.writeFileSync(f, JSON.stringify(cfg), { mode: 0o600 });
      args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--mcp-config', f, '--strict-mcp-config',
        '--allowedTools', ['mcp__trama', ...extra.map((s) => `mcp__${s.name}`)].join(','), '--permission-mode', 'default'];
    } else if (req.agent === 'codex') {
      // Perfil só do trama ($CODEX_HOME/trama.config.toml), sem mexer na configuração da pessoa.
      const home = process.env.CODEX_HOME || path.join(HOME, '.codex');
      const q = (v) => JSON.stringify(String(v));
      const lines = [`[mcp_servers.trama]`, `command = ${q(trama.command)}`, `args = [${trama.args.map(q).join(', ')}]`, `env = { ELECTRON_RUN_AS_NODE = "1" }`];
      for (const s of extra) {
        lines.push('', `[mcp_servers.${s.name}]`);
        if (s.url) { lines.push(`url = ${q(s.url)}`); if (Object.keys(s.headers || {}).length) lines.push(`http_headers = { ${Object.entries(s.headers).map(([k, v]) => `${q(k)} = ${q(v)}`).join(', ')} }`); }
        else lines.push(`command = ${q(s.command)}`, `args = [${(s.args || []).map(q).join(', ')}]`);
      }
      const f = path.join(home, 'trama.config.toml');
      fs.mkdirSync(home, { recursive: true });
      fs.writeFileSync(f, lines.join('\n') + '\n', { mode: 0o600 });
      cleanup.push(f);
      args = ['exec', '--json', '--skip-git-repo-check', '-s', 'read-only', '-p', 'trama', '-'];
    } else {
      const settings = {
        mcpServers: { trama: { command: trama.command, args: trama.args, env: trama.env, trust: true } },
        tools: { exclude: ['run_shell_command', 'write_file', 'replace', 'web_fetch'] },
      };
      for (const s of extra) settings.mcpServers[s.name] = s.url ? { httpUrl: s.url, headers: s.headers, trust: true } : { command: s.command, args: s.args, trust: true };
      fs.mkdirSync(path.join(run, '.gemini'), { recursive: true });
      fs.writeFileSync(path.join(run, '.gemini', 'settings.json'), JSON.stringify(settings), { mode: 0o600 });
      args = ['-p', ' ', '--output-format', 'stream-json', '--allowed-mcp-server-names', 'trama', ...extra.map((s) => s.name)];
      cwd = run;
    }
    const prompt = `${CHAT_SYSTEM}\n\nVocê está dentro do trama. Para ler ou mudar o quadro, use as ferramentas do servidor MCP "trama".\n\nPedido:\n${String(req.prompt || '')}`;
    const [cmd, argv] = launch(file, args);
    const child = spawn(cmd, argv, { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    running.set(req.id, child);
    const send = (d) => { const w = getMain(); if (d && w && !w.isDestroyed()) w.webContents.send('agents:delta', req.id, d); };
    let buf = '', text = '', usage = '', errText = '';
    const onLine = (line) => {
      let o;
      try { o = JSON.parse(line); } catch { return; }
      // Claude Code
      if (o.type === 'stream_event' && o.event?.delta?.type === 'text_delta') { text += o.event.delta.text; send(o.event.delta.text); }
      if (o.type === 'result' && req.agent === 'claude') {
        // resultado com erro (sessão vencida, limite, etc.) não é resposta: vira aviso, sem custo
        if (o.is_error) { if (!text) errText = String(o.result || 'Erro do Claude Code.'); }
        else {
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
      if (o.type === 'error' || o.type === 'turn.failed') errText = String(o.message || o.error?.message || 'Erro do Codex.');
      // Gemini
      if (o.type === 'message' && o.role === 'assistant' && o.content) { text += o.content; send(o.content); }
      if (o.type === 'result' && req.agent === 'gemini' && o.stats) usage = `${o.stats.total_tokens ?? o.stats.totalTokens ?? '?'} tokens`;
    };
    child.stdout.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { onLine(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } });
    child.stderr.on('data', (c) => { errText = (errText + c).slice(-2000); });
    child.stdin.end(prompt);
    try {
      const code = await new Promise((res, rej) => { child.on('error', rej); child.on('close', res); });
      if (buf.trim()) onLine(buf.trim());
      if (!text) {
        const why = errText.trim();
        if (/log ?in|auth|credential|unauthori|401|expired/i.test(why)) throw new Error(`${a.name}: ${/expired|refresh/i.test(why) ? 'a sua sessão venceu' : 'você ainda não entrou na sua conta'}. Clique em Entrar de novo e tente outra vez.`);
        throw new Error(why ? `${a.name}: ${why.split('\n').filter(Boolean).slice(-3).join(' ').slice(0, 400)}` : `${a.name} terminou sem resposta (código ${code}).`);
      }
      return { text, usage };
    } finally {
      running.delete(req.id);
      for (const f of cleanup) { try { fs.rmSync(f, { force: true }); } catch { /* */ } }
      try { fs.rmSync(run, { recursive: true, force: true }); } catch { /* */ }
    }
  });
}

module.exports = { setup };
