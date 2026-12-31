// Sessões dos agentes de programação neste computador (0.29): Claude Code, Codex, Gemini CLI, Cursor Agent
// e Antigravity. Cada programa já grava o histórico das conversas numa pasta da própria pessoa; o trama só lê
// esses arquivos para mostrar, no card "Sessões dos agentes", o que cada agente fez na pasta do projeto, abrir a
// conversa como chat e retomar a sessão num terminal do quadro.
//
// Onde cada agente grava (formatos conferidos nos arquivos reais e no código aberto do Orca, licença MIT):
// - Claude Code:  ~/.claude/projects/<pasta codificada>/<id>.jsonl   (ou $CLAUDE_CONFIG_DIR/projects)
// - Codex:        ~/.codex/sessions/AAAA/MM/DD/rollout-…-<id>.jsonl   (ou $CODEX_HOME/sessions)
// - Gemini CLI:   ~/.gemini/tmp/<hash>/.project_root  +  chats/session-*.json(l)
// - Cursor Agent: ~/.cursor/projects/<slug da pasta>/agent-transcripts/**/<id>.jsonl
// - Antigravity:  ~/.gemini/antigravity*/conversation_summaries.db  +  brain/<id>/.system_generated/logs/transcript.jsonl
//
// Segurança e privacidade:
// - Só leitura. Nada é enviado para fora do computador e nada é guardado no quadro além do título da sessão.
// - Só a janela principal do trama chama estas funções (checagem do remetente).
// - O renderer nunca passa caminho de arquivo: passa agente + id, o id é validado por expressão estrita e o
//   arquivo é procurado só dentro das pastas conhecidas de cada agente.
// - Saídas de ferramentas (conteúdo de arquivos, resultados de comandos) não entram no chat: só o nome da
//   ferramenta e o alvo (arquivo, comando ou busca).
const fs = require('./disco.cjs');
const fsp = fs.promises;
const os = require('node:os');
const path = require('node:path');

const AGENTES = ['claude', 'codex', 'gemini', 'cursor', 'antigravity'];
const ID_OK = /^[A-Za-z0-9][A-Za-z0-9_.-]{5,127}$/;
const ATIVA_MS = 3 * 60_000;
const MAX_LER = 8 * 1024 * 1024;
const MAX_MSGS = 400;
const WIN = process.platform === 'win32';

/* ---------- utilidades ---------- */
const norm = (p) => { let s = path.resolve(String(p || '')); if (s.length > 1 && /[\\/]$/.test(s)) s = s.slice(0, -1); return WIN ? s.toLowerCase() : s; };
/** A pasta `p` é a raiz do projeto ou fica dentro dela. */
const dentro = (p, root) => { if (!p || !root) return false; const a = norm(p), b = norm(root); return a === b || a.startsWith(b + path.sep); };
const curto = (t, n = 160) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const tempo = (v) => { const t = typeof v === 'number' ? v : Date.parse(String(v || '')); return Number.isFinite(t) && t > 0 ? t : 0; };
const json = (l) => { try { return JSON.parse(l); } catch { return null; } };
const linhas = (txt) => txt.split(/\r?\n/).filter((l) => l.trim());
/** Lista: histórico grande lê só o começo (pasta, título, 1º pedido) e o fim (último pedido, ramo, modelo). */
const LISTA_GRANDE = 4 * 1024 * 1024, LISTA_INICIO = 768 * 1024, LISTA_FIM = 2 * 1024 * 1024;
async function trecho(fd, de, n) { const buf = Buffer.alloc(n); const { bytesRead } = await fd.read(buf, 0, n, de); return buf.subarray(0, bytesRead).toString('utf8'); }
async function lerArquivo(f, { lista = false } = {}) {
  const st = await fsp.stat(f);
  const lim = lista ? LISTA_GRANDE : MAX_LER;
  if (st.size <= lim) return { txt: await fsp.readFile(f, 'utf8'), st, cortado: false };
  const fd = await fsp.open(f, 'r');
  try {
    if (lista) {
      const ini = await trecho(fd, 0, LISTA_INICIO), fim = await trecho(fd, st.size - LISTA_FIM, LISTA_FIM);
      return { txt: ini.slice(0, ini.lastIndexOf('\n')) + '\n' + fim.slice(fim.indexOf('\n') + 1), st, cortado: true };
    }
    // conversa enorme: lê só o fim (as mensagens mais recentes)
    const txt = await trecho(fd, st.size - MAX_LER, MAX_LER);
    return { txt: txt.slice(txt.indexOf('\n') + 1), st, cortado: true };
  } finally { await fd.close(); }
}
async function filhos(dir) { try { return await fsp.readdir(dir, { withFileTypes: true }); } catch { return []; } }
async function arquivos(dir, filtro, prof = 4) {
  const out = [];
  for (const e of await filhos(dir)) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (prof > 0) out.push(...await arquivos(p, filtro, prof - 1)); } else if (filtro(e.name, p)) out.push(p);
  }
  return out;
}
/** Texto de um conteúdo de mensagem: string, lista de partes {type:'text'|'input_text'|'output_text', text} ou {text}. */
const textoDe = (c) => {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((x) => (typeof x === 'string' ? x : x && typeof x.text === 'string' && (!x.type || /text/.test(x.type)) ? x.text : '')).filter(Boolean).join('\n');
  if (c && typeof c.text === 'string') return c.text;
  return '';
};
/** Mensagem que o próprio programa injeta (lembretes, contexto do ambiente, saída de comando local). */
const injetada = (t) => { const s = String(t || '').trim(); return !s || /^<(system-reminder|environment_context|user_instructions|command-[a-z]+|local-command-[a-z]+|bash-[a-z]+|user-prompt-submit-hook|task-notification)\b/.test(s) || /^# AGENTS\.md/.test(s) || /^Caveat: The messages below/.test(s); };
/** Alvo de uma ferramenta: arquivo, comando, busca ou endereço. */
function alvoDe(input, cwd) {
  let i = input;
  if (typeof i === 'string') { const j = json(i); i = j ?? { command: i }; }
  if (!i || typeof i !== 'object') return '';
  let cmd = i.command ?? i.cmd;
  if (Array.isArray(cmd)) { const a = cmd.map(String); const k = a.findIndex((x) => /^-(l?c|Command)$/i.test(x)); cmd = k >= 0 && k < a.length - 1 ? a[a.length - 1] : a.join(' '); }
  const f = i.file_path ?? i.path ?? i.notebook_path ?? i.filePath ?? i.target_file ?? i.TargetFile ?? i.AbsolutePath;
  if (typeof f === 'string' && f) { try { return cwd && dentro(f, cwd) ? path.relative(cwd, f) || f : f; } catch { return f; } }
  const v = cmd ?? i.pattern ?? i.query ?? i.url ?? i.description ?? i.prompt;
  return typeof v === 'string' ? curto(v, 160) : '';
}
const ativa = (quando) => Date.now() - quando < ATIVA_MS;
const TIPO = [
  ['editou', /^(edit|multiedit|multi_?edit|str_replace\w*|replace\w*|edit_file|apply_patch|search_replace|replace_file_content|multi_replace_file_content|notebookedit)$/i],
  ['criou', /^(write|write_file|create_file|write_to_file|create)$/i],
  ['leu', /^(read|read_file|view_file|view|cat|open_file|view_code_item)$/i],
  ['rodou', /(bash|shell|run_command|exec|terminal|powershell|run_terminal)/i],
  ['buscou', /(grep|glob|search|find|list_dir|ls|codebase|web_?fetch|web_?search)/i],
];
const tipoDe = (nome) => (TIPO.find(([, re]) => re.test(nome)) || ['outro'])[0];
const pedaco = (t, n = 1200) => { const s = String(t ?? ''); return s.length > n ? s.slice(0, n) + '\n…' : s; };
/** Arquivos citados num patch do Codex (*** Update File: x / *** Add File: x). */
const arquivosDoPatch = (p) => [...String(p || '').matchAll(/^\*\*\* (Update|Add|Delete) File: (.+)$/gm)].map((m) => ({ arquivo: m[2].trim(), tipo: m[1] === 'Add' ? 'criou' : 'editou' }));
/**
 * Uma chamada de ferramenta como o chat mostra: nome, alvo e, quando a ferramenta muda um arquivo, o trecho
 * de antes e depois (ou o patch). Saídas de ferramentas nunca entram.
 */
function ferramentasDe(nome, input, cwd) {
  let i = input;
  if (typeof i === 'string') { const j = json(i); i = j ?? i; }
  const n = String(nome || 'ferramenta');
  // caminho relativo à pasta do projeto, com "/" (como o card de código abre); fora da pasta fica absoluto
  // caminho absoluto a partir da pasta da sessão; ler() deixa relativo à pasta do projeto do card
  const rel = (f) => { try { return cwd && !path.isAbsolute(f) ? path.resolve(cwd, f) : f; } catch { return f; } };
  // patch do Codex (apply_patch): um item por arquivo
  const patch = typeof i === 'string' ? i : i && typeof i === 'object' ? (i.patch ?? i.input ?? (Array.isArray(i.command) && i.command[0] === 'apply_patch' ? i.command[1] : undefined)) : undefined;
  if (typeof patch === 'string' && patch.includes('*** Begin Patch')) {
    const fs2 = arquivosDoPatch(patch);
    if (fs2.length) return fs2.map((x) => ({ nome: n, tipo: x.tipo, alvo: x.arquivo, arquivo: rel(x.arquivo), patch: pedaco(patch, 2000) }));
  }
  const f = { nome: n, tipo: tipoDe(n), alvo: alvoDe(i, cwd) };
  const arq = i && typeof i === 'object' ? (i.file_path ?? i.path ?? i.notebook_path ?? i.filePath ?? i.target_file ?? i.TargetFile ?? i.AbsolutePath) : undefined;
  if (typeof arq === 'string' && arq && (f.tipo === 'editou' || f.tipo === 'criou' || f.tipo === 'leu')) f.arquivo = rel(arq);
  if (i && typeof i === 'object') {
    if (f.tipo === 'editou' && (i.old_string != null || i.new_string != null)) { f.antes = pedaco(i.old_string); f.depois = pedaco(i.new_string); }
    else if (f.tipo === 'editou' && Array.isArray(i.edits)) { f.antes = pedaco(i.edits.map((e) => e.old_string).join('\n⋯\n')); f.depois = pedaco(i.edits.map((e) => e.new_string).join('\n⋯\n')); }
    else if (f.tipo === 'criou' && (i.content != null || i.CodeContent != null || i.contents != null)) f.depois = pedaco(i.content ?? i.CodeContent ?? i.contents);
  }
  return [f];
}
/** Arquivos que a sessão mexeu, do mais recente para o mais antigo. */
function arquivosDaSessao(msgs) {
  const m = new Map();
  for (const msg of msgs) for (const f of msg.ferramentas || []) {
    if (!f.arquivo) continue;
    const x = m.get(f.arquivo) || { arquivo: f.arquivo, editou: 0, criou: 0, leu: 0, quando: 0 };
    if (f.tipo in x) x[f.tipo]++;
    x.quando = Math.max(x.quando, msg.quando || 0);
    m.set(f.arquivo, x);
  }
  return [...m.values()].sort((a, b) => (b.editou + b.criou > 0) - (a.editou + a.criou > 0) || b.quando - a.quando);
}

/* ---------- pastas de cada agente ---------- */
const pastas = (home, env = process.env) => ({
  claude: [...new Set([env.CLAUDE_CONFIG_DIR ? path.join(env.CLAUDE_CONFIG_DIR, 'projects') : '', path.join(home, '.claude', 'projects')].filter(Boolean))],
  codex: [...new Set([env.CODEX_HOME ? path.join(env.CODEX_HOME, 'sessions') : '', path.join(home, '.codex', 'sessions')].filter(Boolean))],
  gemini: [path.join(home, '.gemini', 'tmp')],
  cursor: [path.join(home, '.cursor', 'projects')],
  antigravity: ['antigravity', 'antigravity-ide', 'antigravity-cli'].map((o) => path.join(home, '.gemini', o)),
});
const codificaClaude = (p) => String(p).replace(/[\\/]+$/, '').replace(/[^a-zA-Z0-9]/g, '-');
const slugCursor = (p) => String(p).replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** file:///c%3A/Users/... → c:\Users\... */
function pastaDeUri(u) {
  const s = String(u || '');
  if (!/^file:\/\//i.test(s)) return '';
  let p; try { p = decodeURIComponent(s.replace(/^file:\/\/(localhost)?/i, '')); } catch { return ''; }
  if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
  return WIN ? p.replace(/\//g, '\\') : p;
}

/* ---------- comando para retomar ---------- */
const RETOMAR = { claude: (id) => `claude --resume ${id}`, codex: (id) => `codex resume ${id}`, gemini: (id) => `gemini --resume ${id}`, cursor: (id) => `cursor-agent --resume ${id}`, antigravity: (id) => `agy --conversation ${id}` };
const comando = (agente, id) => (AGENTES.includes(agente) && ID_OK.test(String(id || '')) ? RETOMAR[agente](id) : null);

/* ---------- leitores (conversa completa) ---------- */
function claudeMsgs(txt) {
  const out = []; const meta = { titulo: '', ia: '', ramo: '', modelo: '', cwd: '', ultima: '', inicio: 0, fim: 0 };
  let ult = null;
  for (const l of linhas(txt)) {
    const o = json(l); if (!o || typeof o !== 'object') continue;
    const t = tempo(o.timestamp);
    if (t) { if (!meta.inicio) meta.inicio = t; meta.fim = Math.max(meta.fim, t); }
    if (o.cwd && !meta.cwd) meta.cwd = String(o.cwd);
    if (o.gitBranch) meta.ramo = String(o.gitBranch);
    if (o.type === 'custom-title' && o.customTitle) meta.titulo = String(o.customTitle);
    else if (o.type === 'ai-title' && o.aiTitle) meta.ia = String(o.aiTitle);
    else if (o.type === 'last-prompt' && o.lastPrompt) meta.ultima = String(o.lastPrompt);
    else if (o.type === 'user' && o.message && !o.isMeta && !o.isSidechain) {
      const c = o.message.content;
      const so = Array.isArray(c) && c.length && c.every((x) => x && x.type === 'tool_result');
      if (so) continue;
      const texto = textoDe(c);
      if (injetada(texto)) continue;
      out.push({ papel: 'usuario', texto: texto.slice(0, 8000), quando: t }); ult = null;
    } else if (o.type === 'assistant' && o.message && !o.isSidechain) {
      const c = Array.isArray(o.message.content) ? o.message.content : [{ type: 'text', text: textoDe(o.message.content) }];
      if (o.message.model && !/^<synthetic>$/.test(o.message.model)) meta.modelo = String(o.message.model);
      const texto = c.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n').trim();
      const ferramentas = c.filter((x) => x && x.type === 'tool_use').flatMap((x) => ferramentasDe(x.name, x.input, meta.cwd));
      if (!texto && !ferramentas.length) continue;
      const mid = o.message.id;
      // o Claude Code grava cada parte da mesma resposta numa linha: junta as partes de uma mesma resposta
      if (ult && mid && ult.mid === mid) { if (texto) ult.texto = (ult.texto ? ult.texto + '\n' : '') + texto; ult.ferramentas.push(...ferramentas); continue; }
      ult = { papel: 'agente', texto: texto.slice(0, 8000), ferramentas, quando: t, modelo: meta.modelo, mid };
      out.push(ult);
    }
  }
  for (const m of out) delete m.mid;
  return { out, meta };
}

function codexMsgs(txt) {
  const out = []; const meta = { id: '', cwd: '', ramo: '', modelo: '', inicio: 0, fim: 0 };
  const eventos = [];
  for (const l of linhas(txt)) {
    const o = json(l); if (!o || typeof o !== 'object') continue;
    const t = tempo(o.timestamp); const p = o.payload || {};
    if (t) { if (!meta.inicio) meta.inicio = t; meta.fim = Math.max(meta.fim, t); }
    if (o.type === 'session_meta') {
      meta.id = String(p.id || meta.id); if (p.cwd) meta.cwd = String(p.cwd); if (p.git && p.git.branch) meta.ramo = String(p.git.branch);
      // subagente do Codex: não tem mensagem da pessoa; o título vem do apelido e da função (0.29.1)
      const sub = p.source && p.source.subagent && p.source.subagent.thread_spawn;
      if (sub || p.agent_nickname) { const nome = String(p.agent_nickname || (sub && sub.agent_nickname) || '').slice(0, 40); const fn = String(p.agent_path || (sub && sub.agent_path) || '').split('/').filter(Boolean).pop() || ''; meta.subagente = `Subagente${nome ? ' ' + nome : ''}${fn ? ` · ${fn.replace(/_/g, ' ')}` : ''}`; }
    }
    else if (o.type === 'turn_context') { if (p.model) meta.modelo = String(p.model); if (p.cwd && !meta.cwd) meta.cwd = String(p.cwd); }
    else if (o.type === 'response_item') {
      if (p.type === 'message' && (p.role === 'user' || p.role === 'assistant')) {
        const texto = textoDe(p.content).trim();
        if (!texto || (p.role === 'user' && injetada(texto))) continue;
        out.push(p.role === 'user' ? { papel: 'usuario', texto: texto.slice(0, 8000), quando: t } : { papel: 'agente', texto: texto.slice(0, 8000), ferramentas: [], quando: t, modelo: meta.modelo });
      } else if (/function_call$|custom_tool_call$|local_shell_call$/.test(String(p.type)) && !/output/.test(String(p.type))) {
        const fs2 = ferramentasDe(p.name || (p.type === 'local_shell_call' ? 'shell' : 'ferramenta'), p.arguments ?? p.input ?? p.action, meta.cwd);
        const prev = out[out.length - 1];
        if (prev && prev.papel === 'agente' && !prev.texto) prev.ferramentas.push(...fs2); else out.push({ papel: 'agente', texto: '', ferramentas: fs2, quando: t, modelo: meta.modelo });
      }
    } else if (o.type === 'event_msg' && (p.type === 'user_message' || p.type === 'agent_message')) eventos.push({ p, t });
  }
  // versões antigas do Codex só têm os eventos
  if (!out.length) for (const { p, t } of eventos) { const texto = String(p.message || '').trim(); if (texto && !injetada(texto)) out.push(p.type === 'user_message' ? { papel: 'usuario', texto, quando: t } : { papel: 'agente', texto, ferramentas: [], quando: t }); }
  return { out, meta };
}

function geminiMsgs(txt) {
  const out = []; const meta = { id: '', inicio: 0, fim: 0, modelo: '' };
  let msgs = [];
  const inteiro = txt.trimStart().startsWith('{') && !txt.includes('\n{') ? json(txt) : null;
  if (inteiro && Array.isArray(inteiro.messages)) { meta.id = String(inteiro.sessionId || ''); meta.inicio = tempo(inteiro.startTime); meta.fim = tempo(inteiro.lastUpdated); msgs = inteiro.messages; }
  else {
    const porId = new Map();
    for (const l of linhas(txt)) {
      const o = json(l); if (!o || typeof o !== 'object') continue;
      if (o.sessionId && !o.type) { meta.id = String(o.sessionId); meta.inicio = tempo(o.startTime); meta.fim = Math.max(meta.fim, tempo(o.lastUpdated)); continue; }
      if (o.$set) { if (o.$set.lastUpdated) meta.fim = Math.max(meta.fim, tempo(o.$set.lastUpdated)); continue; }
      if (o.type) porId.set(o.id ?? porId.size + ':' + Math.random(), o);
    }
    msgs = [...porId.values()];
  }
  for (const m of msgs) {
    const t = tempo(m.timestamp);
    if (t) meta.fim = Math.max(meta.fim, t);
    const texto = textoDe(m.content).trim();
    if (m.type === 'user') { if (texto && !injetada(texto)) out.push({ papel: 'usuario', texto: texto.slice(0, 8000), quando: t }); }
    else if (m.type === 'gemini' || m.type === 'model') {
      if (m.model) meta.modelo = String(m.model);
      const ferramentas = (Array.isArray(m.toolCalls) ? m.toolCalls : []).flatMap((x) => ferramentasDe(x.name || x.displayName, x.args, ''));
      if (texto || ferramentas.length) out.push({ papel: 'agente', texto: texto.slice(0, 8000), ferramentas, quando: t, modelo: meta.modelo });
    }
  }
  return { out, meta };
}

function cursorMsgs(txt) {
  const out = [];
  for (const l of linhas(txt)) {
    const o = json(l); if (!o || typeof o !== 'object') continue;
    const c = o.message ? o.message.content ?? o.message : o.content;
    const partes = Array.isArray(c) ? c : [{ type: 'text', text: textoDe(c) }];
    let texto = partes.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n');
    if (o.role === 'user') {
      texto = texto.replace(/<timestamp>[\s\S]*?<\/timestamp>/g, '').replace(/<\/?user_query>/g, '').trim();
      if (texto && !injetada(texto)) out.push({ papel: 'usuario', texto: texto.slice(0, 8000), quando: 0 });
    } else if (o.role === 'assistant') {
      const ferramentas = partes.filter((x) => x && (x.type === 'tool_use' || x.type === 'tool-call')).flatMap((x) => ferramentasDe(x.name || x.toolName, x.input ?? x.args, ''));
      texto = texto.trim();
      if (texto || ferramentas.length) out.push({ papel: 'agente', texto: texto.slice(0, 8000), ferramentas, quando: 0 });
    }
  }
  return { out, meta: {} };
}

function antigravityMsgs(txt) {
  const out = [];
  for (const l of linhas(txt)) {
    const o = json(l); if (!o || typeof o !== 'object') continue;
    const t = tempo(o.created_at);
    if (o.type === 'USER_INPUT' || (o.type === 'REQUEST' && /USER/.test(String(o.source)))) { const texto = textoDe(o.content).trim(); if (texto) out.push({ papel: 'usuario', texto: texto.slice(0, 8000), quando: t }); }
    else if (o.source === 'MODEL' && o.type === 'PLANNER_RESPONSE') {
      const texto = textoDe(o.content).trim();
      const ferramentas = (Array.isArray(o.tool_calls) ? o.tool_calls : []).flatMap((x) => ferramentasDe(x.name, x.args ?? x.arguments ?? x.input, ''));
      if (texto || ferramentas.length) out.push({ papel: 'agente', texto: texto.slice(0, 8000), ferramentas, quando: t });
    }
  }
  return { out, meta: {} };
}

/* ---------- resumo de uma sessão para a lista ---------- */
const cache = new Map(); // arquivo -> { chave, resumo }
async function resumir(f, fazer) {
  let st; try { st = await fsp.stat(f); } catch { return null; }
  const chave = st.mtimeMs + ':' + st.size;
  const c = cache.get(f);
  if (c && c.chave === chave) return c.resumo;
  let resumo = null;
  try { const { txt, cortado } = await lerArquivo(f, { lista: true }); resumo = fazer(txt, st, cortado); } catch { resumo = null; }
  cache.set(f, { chave, resumo });
  if (cache.size > 3000) cache.delete(cache.keys().next().value);
  return resumo;
}
/**
 * Texto de verdade da pessoa, sem os blocos que o agente injeta (<environment_context>, <external_codex_apps_open_page…>,
 * instruções do AGENTS.md). Usado no título: a primeira mensagem que sobra depois da limpeza (0.29.1).
 */
const TAG = /<\/?[A-Za-z_][\w.-]*\b[^>]*>/g;
const semTags = (t) => {
  const s = String(t || '').slice(0, 6000); // título só precisa do começo; limita o custo das expressões
  const pedido = /<(USER_REQUEST|user_request|USER_QUERY|user_query)\b[^>]*>([\s\S]*?)<\/\1>/.exec(s);
  if (pedido) return pedido[2].replace(TAG, ' ').replace(/\s+/g, ' ').trim();
  const fora = s.replace(/<([A-Za-z_][\w.-]*)\b[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(TAG, ' ').replace(/\s+/g, ' ').trim();
  if (fora) return fora;
  // tudo dentro de tags: o pedido pode vir embrulhado (<USER_REQUEST>…</USER_REQUEST>); dados soltos ({…}) não servem de título
  if ((s.match(TAG) || []).length !== 2) return ''; // blocos aninhados (<environment_context><cwd>…) são contexto, não pedido
  const dentro = s.replace(TAG, ' ').replace(/\s+/g, ' ').trim();
  return /^[[{]/.test(dentro) ? '' : dentro;
};
const primeiraDo = (out) => {
  for (const m of out) {
    if (m.papel !== 'usuario') continue;
    const t = semTags(m.texto).replace(/^#\s*Files pasted by the user:\s*(##\s*)?"?#*\s*/i, 'Arquivo colado: ');
    if (t && !/^#\s*AGENTS\.md\b/i.test(t)) return t;
  }
  return '';
};
const ultimaDo = (out) => { for (let i = out.length - 1; i >= 0; i--) if (out[i].papel === 'usuario') return out[i].texto; return ''; };
const base = (agente, id, extra) => {
  const quando = extra.quando || 0;
  return { agente, id, titulo: curto(extra.titulo || extra.primeira || 'Sessão sem título', 90), primeira: curto(extra.primeira, 400), ultima: curto(extra.ultima, 400), pasta: extra.pasta || '', ramo: extra.ramo || '', modelo: extra.modelo || '', mensagens: extra.mensagens ?? 0, inicio: extra.inicio || 0, quando, ativa: ativa(quando), cortado: !!extra.cortado, retomar: comando(agente, id) };
};

async function listarClaude(dirs, root) {
  const alvo = codificaClaude(path.resolve(root)).toLowerCase();
  const out = [];
  for (const d of dirs) for (const e of await filhos(d)) {
    if (!e.isDirectory()) continue;
    const n = e.name.toLowerCase();
    if (n !== alvo && !n.startsWith(alvo + '-')) continue;
    for (const f of await filhos(path.join(d, e.name))) {
      if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
      const id = f.name.slice(0, -6);
      if (!ID_OK.test(id)) continue;
      const r = await resumir(path.join(d, e.name, f.name), (txt, st, cortado) => {
        const { out: msgs, meta } = claudeMsgs(txt);
        if (!msgs.length || !dentro(meta.cwd, root)) return null;
        return base('claude', id, { titulo: meta.titulo || meta.ia, primeira: primeiraDo(msgs), ultima: meta.ultima || ultimaDo(msgs), pasta: meta.cwd, ramo: meta.ramo, modelo: meta.modelo, mensagens: msgs.length, inicio: meta.inicio, quando: meta.fim || st.mtimeMs, cortado });
      });
      if (r) out.push(r);
    }
  }
  return out;
}

async function codexTitulos(dirs) {
  const t = new Map();
  for (const d of dirs) {
    try { for (const l of linhas(await fsp.readFile(path.join(path.dirname(d), 'session_index.jsonl'), 'utf8'))) { const o = json(l); if (o && o.id && o.thread_name) t.set(String(o.id), String(o.thread_name)); } } catch { /* sem índice */ }
  }
  return t;
}
const cwdCodex = new Map(); // arquivo -> { chave, cwd }
async function pastaCodex(f) {
  let st; try { st = await fsp.stat(f); } catch { return ''; }
  const chave = st.mtimeMs + ':' + st.size, c = cwdCodex.get(f);
  if (c && c.chave === chave) return c.cwd;
  let cwd = '';
  try {
    const fd = await fsp.open(f, 'r');
    try { const cab = await trecho(fd, 0, 64 * 1024); for (const l of linhas(cab).slice(0, 8)) { const o = json(l); const p = o && o.payload; if (p && p.cwd) { cwd = String(p.cwd); break; } } } finally { await fd.close(); }
  } catch { cwd = ''; }
  cwdCodex.set(f, { chave, cwd });
  return cwd;
}
async function listarCodex(dirs, root) {
  const out = []; const titulos = await codexTitulos(dirs);
  for (const d of dirs) for (const f of await arquivos(d, (n) => n.endsWith('.jsonl'), 4)) {
    // a 1ª linha (session_meta) já diz a pasta: só lê o resto se a sessão for deste projeto
    if (!dentro(await pastaCodex(f), root)) continue;
    const r = await resumir(f, (txt, st, cortado) => {
      const { out: msgs, meta } = codexMsgs(txt);
      if (!meta.id || !ID_OK.test(meta.id) || !msgs.length || !dentro(meta.cwd, root)) return null;
      return base('codex', meta.id, { titulo: titulos.get(meta.id) || (primeiraDo(msgs) ? '' : meta.subagente), primeira: primeiraDo(msgs), ultima: ultimaDo(msgs), pasta: meta.cwd, ramo: meta.ramo, modelo: meta.modelo, mensagens: msgs.length, inicio: meta.inicio, quando: meta.fim || st.mtimeMs, cortado });
    });
    if (r) out.push(r);
  }
  return out;
}

async function listarGemini(dirs, root) {
  const out = [];
  for (const d of dirs) for (const e of await filhos(d)) {
    if (!e.isDirectory()) continue;
    let raiz = '';
    try { raiz = (await fsp.readFile(path.join(d, e.name, '.project_root'), 'utf8')).trim(); } catch { continue; }
    if (!dentro(raiz, root)) continue;
    for (const f of await filhos(path.join(d, e.name, 'chats'))) {
      if (!f.isFile() || !/\.jsonl?$/.test(f.name)) continue;
      const r = await resumir(path.join(d, e.name, 'chats', f.name), (txt, st, cortado) => {
        const { out: msgs, meta } = geminiMsgs(txt);
        if (!meta.id || !ID_OK.test(meta.id) || !msgs.length) return null;
        return base('gemini', meta.id, { primeira: primeiraDo(msgs), ultima: ultimaDo(msgs), pasta: raiz, modelo: meta.modelo, mensagens: msgs.length, inicio: meta.inicio, quando: meta.fim || st.mtimeMs, cortado });
      });
      if (r) out.push(r);
    }
  }
  return out;
}

async function listarCursor(dirs, root) {
  const alvo = slugCursor(path.resolve(root)).toLowerCase();
  const out = [];
  for (const d of dirs) for (const e of await filhos(d)) {
    if (!e.isDirectory()) continue;
    const n = e.name.toLowerCase();
    if (n !== alvo) continue; // o slug do Cursor não separa subpasta de pasta irmã (proj x proj-old)
    for (const f of await arquivos(path.join(d, e.name, 'agent-transcripts'), (nm) => nm.endsWith('.jsonl'), 3)) {
      const id = path.basename(f, '.jsonl');
      if (!ID_OK.test(id)) continue;
      const r = await resumir(f, (txt, st, cortado) => {
        const { out: msgs } = cursorMsgs(txt);
        if (!msgs.length) return null;
        return base('cursor', id, { primeira: primeiraDo(msgs), ultima: ultimaDo(msgs), pasta: root, mensagens: msgs.length, quando: st.mtimeMs, cortado });
      });
      if (r) out.push(r);
    }
  }
  return out;
}

/** Resumos das conversas do Antigravity (SQLite do próprio Antigravity, só leitura). */
function resumosAntigravity(dirs) {
  let Db; try { ({ DatabaseSync: Db } = require('node:sqlite')); } catch { return []; }
  const out = [];
  for (const d of dirs) {
    const f = path.join(d, 'conversation_summaries.db');
    if (!fs.existsSync(f)) continue;
    let db;
    try {
      db = new Db(f, { readOnly: true });
      for (const r of db.prepare('select conversation_id, title, step_count, last_modified_time, workspace_uris, not_fully_idle from conversation_summaries order by last_modified_time desc limit 500').all()) {
        let uris = []; try { uris = JSON.parse(r.workspace_uris || '[]'); } catch { uris = []; }
        out.push({ id: String(r.conversation_id), titulo: String(r.title || ''), pastas: Array.isArray(uris) ? uris.map(String) : [], passos: Number(r.step_count) || 0, quando: tempo(String(r.last_modified_time).replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')), ativa: !!Number(r.not_fully_idle), origem: path.basename(d) });
      }
    } catch { /* banco ocupado ou formato novo: pula */ } finally { try { if (db) db.close(); } catch { /* */ } }
  }
  return out;
}
/** Antigravity sem título no banco: usa a primeira mensagem da pessoa (só o começo do arquivo, 64 KB). */
function primeiraAntigravity(dirs, id) {
  for (const d of dirs) for (const n of ['transcript.jsonl', 'transcript_full.jsonl']) {
    const f = path.join(d, 'brain', id, '.system_generated', 'logs', n);
    let fd;
    try {
      fd = fs.openSync(f, 'r');
      const buf = Buffer.alloc(64 * 1024); const lidos = fs.readSync(fd, buf, 0, buf.length, 0);
      const txt = buf.subarray(0, lidos).toString('utf8');
      const ok = lidos < buf.length ? txt : txt.slice(0, txt.lastIndexOf('\n') + 1);
      const p = primeiraDo(antigravityMsgs(ok).out);
      if (p) return p;
    } catch { /* sem transcrição */ } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch { /* */ } }
  }
  return '';
}
async function listarAntigravity(dirs, root, fonte) {
  const vistos = new Set(); const out = [];
  for (const r of (fonte ? fonte(dirs) : resumosAntigravity(dirs))) {
    if (!ID_OK.test(r.id) || vistos.has(r.id)) continue;
    const pasta = r.pastas.map(pastaDeUri).find((p) => dentro(p, root));
    if (!pasta) continue;
    vistos.add(r.id);
    const s = base('antigravity', r.id, { titulo: r.titulo || primeiraAntigravity(dirs, r.id), pasta, mensagens: r.passos, quando: r.quando });
    if (r.ativa) s.ativa = true;
    out.push(s);
  }
  return out;
}

/** Sessões de todos os agentes na pasta do projeto (e subpastas), da mais recente para a mais antiga. */
async function listar({ home = os.homedir(), root, env = process.env, antigravity } = {}) {
  if (!root || !String(root).trim() || String(root).startsWith('github:')) return [];
  const p = pastas(home, env);
  const partes = await Promise.all([
    listarClaude(p.claude, root), listarCodex(p.codex, root), listarGemini(p.gemini, root), listarCursor(p.cursor, root), listarAntigravity(p.antigravity, root, antigravity),
  ].map((x) => x.catch(() => [])));
  return partes.flat().sort((a, b) => b.quando - a.quando).slice(0, 300);
}

/**
 * Projetos deste computador em que a pessoa já conversou com um agente (0.41): a pasta, quantas conversas e quando foi
 * a última. Só conta arquivos e lê a pasta de cada conversa: nenhum texto dela sai daqui. O Cursor fica de fora porque
 * grava a pasta de um jeito que não dá para desfazer. `fora`: pastas do próprio trama (as cópias dos agentes).
 */
async function projetos({ home = os.homedir(), env = process.env, fora = [], temp = os.tmpdir(), antigravity } = {}) {
  const p = pastas(home, env), m = new Map(), raizes = new Map();
  const raizDe = (cwd) => {
    if (raizes.has(cwd)) return raizes.get(cwd);
    let r = ''; const casa = norm(home);
    try {
      if (cwd && path.isAbsolute(cwd) && fs.statSync(cwd).isDirectory()) {
        r = cwd;
        for (let d = path.resolve(cwd); norm(d) !== casa && d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, '.git'))) { r = d; break; }
        // a pasta da pessoa inteira, a raiz do disco, as temporárias e as cópias do trama não são projetos
        if (norm(r) === casa || r === path.dirname(r) || [temp, ...fora].some((x) => dentro(r, x))) r = '';
      }
    } catch { /* a pasta não existe mais */ }
    raizes.set(cwd, r); return r;
  };
  const soma = (cwd, agente, n, quando) => {
    const root = raizDe(cwd); if (!root || !n) return;
    const k = norm(root), x = m.get(k) || { root, nome: path.basename(root), conversas: 0, ultima: 0, agentes: [], git: fs.existsSync(path.join(root, '.git')) };
    x.conversas += n; x.ultima = Math.max(x.ultima, Math.round(quando)); if (!x.agentes.includes(agente)) x.agentes.push(agente);
    m.set(k, x);
  };
  const quando = async (f) => { try { return (await fsp.stat(f)).mtimeMs; } catch { return 0; } };
  const cwdClaude = async (f) => {
    let fd; try { fd = await fsp.open(f, 'r'); const x = /"cwd":("(?:[^"\\]|\\.)*")/.exec(await trecho(fd, 0, 256 * 1024)); return x ? json(x[1]) || '' : ''; } catch { return ''; } finally { await fd?.close(); }
  };
  for (const d of p.claude) for (const e of await filhos(d)) {
    if (!e.isDirectory()) continue;
    const l = (await filhos(path.join(d, e.name))).filter((f) => f.isFile() && f.name.endsWith('.jsonl') && !f.name.startsWith('agent-')).map((f) => path.join(d, e.name, f.name));
    if (!l.length) continue;
    // todas as conversas desta pasta são do mesmo projeto: basta uma dizer qual é
    const t = (await Promise.all(l.map(async (f) => ({ f, q: await quando(f) })))).sort((a, b) => b.q - a.q);
    let cwd = ''; for (const x of t.slice(0, 4)) if ((cwd = await cwdClaude(x.f))) break;
    soma(cwd, 'claude', t.length, t[0].q);
  }
  for (const d of p.codex) for (const f of (await arquivos(d, (n) => n.endsWith('.jsonl'), 4)).sort().reverse().slice(0, 600)) soma(await pastaCodex(f).catch(() => ''), 'codex', 1, await quando(f));
  for (const d of p.gemini) for (const e of await filhos(d)) {
    if (!e.isDirectory()) continue;
    let cwd = ''; try { cwd = (await fsp.readFile(path.join(d, e.name, '.project_root'), 'utf8')).trim(); } catch { continue; }
    const l = (await filhos(path.join(d, e.name, 'chats'))).filter((f) => f.isFile() && /^session-.*\.jsonl?$/.test(f.name)).map((f) => path.join(d, e.name, 'chats', f.name));
    if (l.length) soma(cwd, 'gemini', l.length, Math.max(...await Promise.all(l.map(quando))));
  }
  try { for (const r of (antigravity ?? resumosAntigravity)(p.antigravity) || []) { const cwd = (r.pastas || []).map(pastaDeUri).find(Boolean); if (cwd) soma(cwd, 'antigravity', 1, r.quando || r.fim || 0); } } catch { /* sem banco, ou formato novo */ }
  return [...m.values()].sort((a, b) => b.ultima - a.ultima).slice(0, 80);
}

/** Acha o arquivo de uma sessão só dentro das pastas do agente. */
async function acharArquivo(agente, id, p) {
  if (agente === 'claude') { for (const d of p.claude) for (const e of await filhos(d)) { const f = path.join(d, e.name, id + '.jsonl'); if (e.isDirectory() && fs.existsSync(f)) return f; } }
  else if (agente === 'codex') { for (const d of p.codex) { const f = (await arquivos(d, (n) => n.endsWith(`-${id}.jsonl`) || n === `${id}.jsonl`, 4))[0]; if (f) return f; } }
  else if (agente === 'gemini') {
    for (const d of p.gemini) for (const e of await filhos(d)) for (const f of await filhos(path.join(d, e.name, 'chats'))) {
      if (!f.isFile() || !/\.jsonl?$/.test(f.name)) continue;
      const arq = path.join(d, e.name, 'chats', f.name);
      try { const fd = await fsp.open(arq, 'r'); let cab = ''; try { cab = await trecho(fd, 0, 4000); } finally { await fd.close(); } if (cab.includes(`"sessionId":"${id}"`) || cab.includes(`"sessionId": "${id}"`)) return arq; } catch { /* */ }
    }
  } else if (agente === 'cursor') { for (const d of p.cursor) for (const e of await filhos(d)) { const f = (await arquivos(path.join(d, e.name, 'agent-transcripts'), (n) => n === id + '.jsonl', 3))[0]; if (f) return f; } }
  else if (agente === 'antigravity') { for (const d of p.antigravity) for (const n of ['transcript_full.jsonl', 'transcript.jsonl']) { const f = path.join(d, 'brain', id, '.system_generated', 'logs', n); if (fs.existsSync(f)) return f; } }
  return null;
}

/** Conversa de uma sessão como chat: pedidos da pessoa, respostas e ferramentas usadas (sem o conteúdo das saídas). */
const cacheLer = new Map();
async function ler({ home = os.homedir(), agente, id, root = '', env = process.env } = {}) {
  if (!AGENTES.includes(agente)) throw new Error('Agente desconhecido.');
  if (!ID_OK.test(String(id || ''))) throw new Error('Sessão inválida.');
  const f = await acharArquivo(agente, id, pastas(home, env));
  if (!f) throw new Error('Não achei esta sessão neste computador. Ela pode ter sido apagada.');
  // a cada releitura (10 s a 10 min) o arquivo quase sempre é o mesmo: guarda a conversa já montada
  const st0 = await fsp.stat(f);
  const chave = `${f}|${st0.mtimeMs}:${st0.size}|${root}`;
  const c = cacheLer.get(agente + ':' + id);
  if (c && c.chave === chave) return { ...c.r, ativa: ativa(c.r.quando) };
  const { txt, st, cortado } = await lerArquivo(f);
  const fn = { claude: claudeMsgs, codex: codexMsgs, gemini: geminiMsgs, cursor: cursorMsgs, antigravity: antigravityMsgs }[agente];
  const { out } = fn(txt);
  // caminhos relativos à pasta do projeto do card (a sessão pode ter rodado numa subpasta); fora dela, sem arquivo
  for (const m of out) for (const x of m.ferramentas || []) {
    if (!x.arquivo || !path.isAbsolute(x.arquivo)) continue;
    if (root && dentro(x.arquivo, root)) { x.arquivo = path.relative(root, x.arquivo).split(path.sep).join('/'); x.alvo = x.arquivo; } else if (root) { x.alvo = x.arquivo; delete x.arquivo; }
  }
  const r = { agente, id, total: out.length, cortado: cortado || out.length > MAX_MSGS, mensagens: out.slice(-MAX_MSGS), arquivos: arquivosDaSessao(out).slice(0, 200), quando: st.mtimeMs, ativa: ativa(st.mtimeMs), retomar: comando(agente, id) };
  cacheLer.set(agente + ':' + id, { chave, r });
  if (cacheLer.size > 40) cacheLer.delete(cacheLer.keys().next().value);
  return r;
}

/* ---------- commits do projeto (0.37, trilha de commits e ramos dos agentes) ---------- */
// Só leitura: roda o git com execFile (sem shell), na pasta do projeto validada, com refs conferidas por
// expressão estrita. Devolve a saída crua do log; o parse e a classificação ficam em src/data/commits.ts.
const REF_OK = /^(?!-)(?!.*\.\.)(?!.*\/\/)[A-Za-z0-9._/-]{1,200}$/;
const FORMATO_LOG = '%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%s%x1f%b%x1e';
async function gitLer(base, args) {
  const { execFile } = require('node:child_process'), { preparar } = require('./git-seguro.cjs');
  const g = await preparar(base, args, { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }).catch(() => null); if (!g) return null;
  return new Promise((res) => execFile('git', g.args, { cwd: base, timeout: 8000, windowsHide: true, maxBuffer: 8 << 20, env: g.env }, (err, out) => res(err ? null : String(out))));
}
async function commits({ root, ramo, max = 60 } = {}) {
  if (!root || !String(root).trim() || String(root).startsWith('github:')) return null;
  if (require('./projeto.cjs').deRede(root)) return null; // só olhar um caminho de rede já entrega a senha do Windows ao servidor
  const base = path.resolve(String(root));
  try { if (!(await fsp.stat(base)).isDirectory()) return null; } catch { return null; }
  if ((await gitLer(base, ['rev-parse', '--is-inside-work-tree']))?.trim() !== 'true') return null;
  const existe = async (r) => !!r && REF_OK.test(r) && (await gitLer(base, ['rev-parse', '--verify', '--quiet', `refs/heads/${r}`])) != null;
  const atual = ((await gitLer(base, ['rev-parse', '--abbrev-ref', 'HEAD'])) || '').trim();
  const remotoPadrao = ((await gitLer(base, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'])) || '').trim().replace(/^origin\//, '');
  let principal = '';
  for (const r of [remotoPadrao, 'main', 'master', 'trunk', 'develop']) if (await existe(r)) { principal = r; break; }
  const r = (await existe(String(ramo || ''))) ? String(ramo) : (await existe(atual)) ? atual : '';
  const refs = [...new Set([r ? `refs/heads/${r}` : 'HEAD', principal ? `refs/heads/${principal}` : ''].filter(Boolean))];
  const n = Math.min(Math.max(Number(max) || 60, 5), 120);
  const log = await gitLer(base, ['log', '--topo-order', '--no-color', '-n', String(n), `--format=${FORMATO_LOG}`, ...refs, '--']);
  const pontas = ((await gitLer(base, ['rev-parse', ...refs])) || '').split(/\r?\n/).map((x) => x.trim());
  const pontaPrincipal = principal ? pontas[refs.length - 1] || '' : '';
  // ramo muito à frente: o principal ficou fora da janela; traz o comecinho dele para o desenho ter as duas pontas
  let extra = '';
  if (pontaPrincipal && log && !log.split('\x1e').some((x) => x.trim().startsWith(pontaPrincipal))) extra = (await gitLer(base, ['log', '--topo-order', '--no-color', '-n', '12', `--format=${FORMATO_LOG}`, `refs/heads/${principal}`, '--'])) || '';
  return { atual, principal, ramo: r || atual, pontaRamo: pontas[0] || '', pontaPrincipal, log: (log || '') + extra };
}

function setup({ getMain }) {
  const { ipcMain } = require('electron');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  ipcMain.handle('sessoes:list', (e, root) => { trusted(e); return listar({ root: String(root || '') }); });
  ipcMain.handle('sessoes:read', (e, agente, id, root) => { trusted(e); return ler({ agente: String(agente || ''), id: String(id || ''), root: String(root || '') }); });
  ipcMain.handle('sessoes:commits', (e, root, ramo) => { trusted(e); return commits({ root: String(root || ''), ramo: String(ramo || '') }); });
}

module.exports = { semTags, primeiraDo, setup, listar, projetos, ler, commits, comando, pastaDeUri, AGENTES, ID_OK };
