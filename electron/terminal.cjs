// Terminais de verdade dentro dos cards do quadro (modo desenvolvedor).
//
// Cada card de terminal abre um pseudo-terminal (pty) neste computador: o mesmo PowerShell, bash ou
// zsh que a pessoa usa, já na pasta do projeto. Os atalhos "Claude", "Codex", "Gemini" e "Cursor"
// abrem o programa oficial de cada IA, que já está logado com a conta da pessoa.
//
// Segurança:
// - Só a janela principal do Trama fala com os terminais (checagem do remetente em cada chamada).
// - Nada começa sozinho: o terminal só abre quando a pessoa clica em Iniciar no card. A IA do
//   chat pode desenhar um card de terminal, mas não consegue iniciá-lo nem digitar nele.
// - O comando inicial vem de uma lista fixa (atalhos); o resto é a pessoa digitando.
// - O histórico de cada terminal fica só neste computador, na pasta de dados do Trama
//   (terminais/*.log), e o card tem o botão Apagar histórico.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ipcMain, app } = require('electron');

const WIN = process.platform === 'win32';
const MAX_BUF = 400_000;
const MAX_SESSIONS = 16;

let pty = null;
function loadPty() {
  if (pty) return pty;
  try { pty = require('@lydell/node-pty'); } catch (err) { throw new Error('O terminal não pôde ser carregado neste computador: ' + String(err?.message || err)); }
  return pty;
}

function which(bin) {
  const home = os.homedir();
  const extra = [path.join(home, '.local', 'bin'), path.join(home, '.claude', 'local'), ...(WIN ? [path.join(process.env.APPDATA || '', 'npm'), path.join(process.env.LOCALAPPDATA || '', 'Programs', 'cursor', 'resources', 'app', 'bin')] : ['/usr/local/bin', '/opt/homebrew/bin'])];
  const dirs = [...String(process.env.PATH || '').split(path.delimiter), ...extra];
  const exts = WIN ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const d of dirs) for (const e of exts) {
    try { if (d && fs.statSync(path.join(d, bin + e)).isFile()) return path.join(d, bin + e); } catch { /* */ }
  }
  return null;
}

/** Atalhos: o que o card digita ao abrir. Nunca vem texto livre do quadro aqui. */
const PRESETS = {
  shell: { name: 'Terminal', cmd: null, bin: null },
  claude: { name: 'Claude Code', cmd: 'claude', bin: 'claude' },
  codex: { name: 'Codex (ChatGPT)', cmd: 'codex', bin: 'codex' },
  gemini: { name: 'Gemini CLI', cmd: 'gemini', bin: 'gemini' },
  cursor: { name: 'Cursor Agent', cmd: 'cursor-agent', bin: 'cursor-agent' },
  npm: { name: 'npm run dev', cmd: 'npm run dev', bin: 'npm' },
  gh: { name: 'GitHub CLI (login)', cmd: 'gh auth login', bin: 'gh' },
  // n8n no próprio computador (instalado pela pessoa via npm; o Trama não embute o n8n).
  // Traz para este computador uma sessão do Claude Code que está rodando na nuvem (a pessoa escolhe qual na lista).
  teleport: { name: 'Claude Code: trazer sessão da nuvem', cmd: 'claude --teleport', bin: 'claude' },
  n8n: { name: 'n8n neste computador', cmd: 'npx n8n', bin: 'npx' },
  // comando descoberto na pasta (electron/rodar.cjs): npm run dev, python manage.py runserver…
  rodar: { name: 'Rodar o projeto', cmd: null, bin: null },
};

function shell() {
  if (WIN) return { file: which('pwsh') || 'powershell.exe', args: ['-NoLogo'] };
  return { file: process.env.SHELL || (fs.existsSync('/bin/zsh') ? '/bin/zsh' : '/bin/bash'), args: ['-l'] };
}

function setup({ getMain, DATA }) {
  const LOGS = path.join(DATA, 'terminais');
  const sessions = new Map(); // id -> { p, buf, preset, cwd, alive, logQ, started }
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const safeId = (id) => String(id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80) || 'terminal';
  const send = (...a) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send(...a); };

  const flushLog = (id, s) => {
    if (!s.logQ) return;
    const chunk = s.logQ; s.logQ = '';
    fs.mkdir(LOGS, { recursive: true }, () => fs.appendFile(path.join(LOGS, safeId(id) + '.log'), chunk, () => {}));
  };

  ipcMain.handle('term:presets', (e) => {
    trusted(e);
    return Object.entries(PRESETS).map(([id, p]) => ({ id, name: p.name, installed: !p.bin || !!which(p.bin) }));
  });

  ipcMain.handle('term:start', (e, id, opts = {}) => {
    trusted(e);
    const key = safeId(id);
    const old = sessions.get(key);
    const rodar = require('./rodar.cjs');
    /** Rodar o projeto: confere se o programa existe neste computador e monta a linha (0.27). */
    const preparar = (pasta, usar0, ps) => {
      let usar = usar0, aviso = '';
      const d0 = rodar.detect(pasta, { usar });
      if (!d0) throw new Error('Não reconheci como rodar esta pasta. Confira se a pasta do projeto está certa (botão da pasta) ou digite o comando num terminal comum.');
      if (d0.falta === 'node') throw new Error('Falta o Node.js neste computador. Instale em nodejs.org e clique em Iniciar de novo.');
      if (d0.falta && !usar) {
        if (!d0.alternativa) throw new Error(`Falta o ${d0.falta} neste computador${d0.instalarGerenciador ? `. Para instalar, rode: ${d0.instalarGerenciador}` : ''}.`);
        usar = 'npm';
        aviso = `\r\n\x1b[33m[trama] O ${d0.falta} não está instalado neste computador. Rodando sem ele: ${d0.alternativa.comando}\x1b[0m\r\n`;
      }
      return { linha: rodar.linha(rodar.detect(pasta, { usar }), ps), aviso, porta: Number(d0.porta) || 0 };
    };
    const dizer = (s, txt) => { if (!txt) return; s.buf = (s.buf + txt).slice(-MAX_BUF); send('term:data', key, txt); };
    const usar = opts.usar === 'npm' || opts.usar === 'instalar' ? opts.usar : undefined;
    if (old && old.alive) {
      // Terminal "Rodar" aberto mas com o servidor parado (Ctrl+C, erro): roda de novo no mesmo terminal (0.29).
      if (opts.denovo && old.preset === 'rodar' && !old.up && Date.now() - (old.rodou || 0) > 4000) {
        const r = preparar(old.cwd, usar, old.ps);
        old.rodou = Date.now();
        if (old.failed) { old.failed = false; send('term:fail', key, false); }
        dizer(old, r.aviso);
        old.p.write(r.linha + '\r');
      }
      return { buffer: old.buf, running: true, preset: old.preset, cwd: old.cwd };
    }
    if ([...sessions.values()].filter((s) => s.alive).length >= MAX_SESSIONS) throw new Error('Muitos terminais abertos. Feche algum antes.');
    const preset = PRESETS[opts.preset] ? opts.preset : 'shell';
    let cwd = String(opts.cwd || '');
    try { if (!cwd || !fs.statSync(cwd).isDirectory()) cwd = os.homedir(); } catch { cwd = os.homedir(); }
    const sh = shell();
    const ps = /pwsh|powershell/i.test(sh.file);
    const pronto = preset === 'rodar' ? preparar(cwd, usar, ps) : null;
    const porta = pronto?.porta || 0;
    const p = loadPty().spawn(sh.file, sh.args, {
      name: 'xterm-256color', cols: Math.max(20, Math.min(400, Number(opts.cols) || 100)), rows: Math.max(5, Math.min(200, Number(opts.rows) || 28)),
      cwd, env: { ...process.env, TERM_PROGRAM: 'Trama', COLORTERM: 'truecolor' },
    });
    const s = { p, buf: old?.buf ? old.buf + '\r\n' : '', preset, cwd, alive: true, logQ: '', started: Date.now(), ps, rodou: Date.now() };
    sessions.set(key, s);
    s.logQ += `\n===== ${new Date().toISOString()} · ${PRESETS[preset].name} · ${cwd} =====\n`;
    let typed = false;
    const cmdLine = pronto ? pronto.linha : PRESETS[preset].cmd;
    // o aviso sai depois que o shell já desenhou o prompt (antes disso o PowerShell limpa a tela e o aviso sumia)
    const typeCmd = () => { if (typed || !cmdLine) return; typed = true; dizer(s, pronto?.aviso); p.write(cmdLine + '\r'); };
    p.onData((d) => {
      s.buf = (s.buf + d).slice(-MAX_BUF);
      s.logQ += d;
      if (s.logQ.length > 8000) flushLog(key, s);
      send('term:data', key, d);
      // o comando do botão Rodar falhou (programa ausente, erro de instalação, servidor caiu): avisa o card
      if (preset === 'rodar' && !s.failed && s.buf.slice(-600).includes(rodar.MARCA)) { s.failed = true; send('term:fail', key, true); }
      // depois da falha a pessoa rodou outro comando e o servidor subiu: o card deixa de dizer "falhou"
      else if (s.failed && rodar.SUBIU.test(d)) { s.failed = false; send('term:fail', key, false); }
      if (!typed) setTimeout(typeCmd, 250);
    });
    setTimeout(typeCmd, 1500);
    p.onExit(({ exitCode }) => { s.alive = false; clearInterval(s.vigia); flushLog(key, s); send('term:exit', key, exitCode); });
    s.timer = setInterval(() => flushLog(key, s), 3000);
    // Rodar: o status segue o servidor de verdade (a porta), não só o terminal aberto (0.28).
    if (porta) {
      let ocupado = false;
      s.vigia = setInterval(async () => {
        if (!s.alive || ocupado) return;
        ocupado = true;
        const up = await rodar.portaAberta(porta).catch(() => false);
        ocupado = false;
        if (up === !!s.up && s.up !== undefined) return;
        if (up) { s.up = true; if (s.failed) { s.failed = false; send('term:fail', key, false); } send('term:server', key, true); }
        else if (s.up) { s.up = false; send('term:server', key, false); }
      }, 3000);
    }
    return { buffer: s.buf, running: true, preset, cwd };
  });

  ipcMain.handle('term:attach', (e, id) => {
    trusted(e);
    const s = sessions.get(safeId(id));
    return s ? { buffer: s.buf, running: s.alive, preset: s.preset, cwd: s.cwd, failed: !!s.failed, server: s.up } : { buffer: '', running: false };
  });
  ipcMain.on('term:write', (e, id, data) => {
    if (e.sender !== getMain()?.webContents) return;
    const s = sessions.get(safeId(id));
    if (s?.alive) s.p.write(String(data).slice(0, 100_000));
  });
  ipcMain.on('term:resize', (e, id, cols, rows) => {
    if (e.sender !== getMain()?.webContents) return;
    const s = sessions.get(safeId(id));
    if (s?.alive) try { s.p.resize(Math.max(20, Math.min(400, cols | 0)), Math.max(5, Math.min(200, rows | 0))); } catch { /* já fechou */ }
  });
  ipcMain.handle('term:stop', (e, id) => {
    trusted(e);
    const s = sessions.get(safeId(id));
    if (s?.alive) try { s.p.kill(); } catch { /* já fechou */ }
    return true;
  });
  ipcMain.handle('term:clear', (e, id) => {
    trusted(e);
    const key = safeId(id);
    const s = sessions.get(key);
    if (s) { s.buf = ''; s.logQ = ''; }
    try { fs.rmSync(path.join(LOGS, key + '.log')); } catch { /* não havia */ }
    return true;
  });

  const killAll = () => { for (const [k, s] of sessions) { flushLog(k, s); clearInterval(s.timer); clearInterval(s.vigia); if (s.alive) try { s.p.kill(); } catch { /* */ } } };
  app.on('before-quit', killAll);
}

module.exports = { setup, PRESETS };
