// Os programas que o trama acha, instala e abre na conta (0.41): o Git, o GitHub e os agentes de código.
// Uma tabela só, usada pela primeira abertura (electron/preparo.cjs) e por Ajustes (electron/agents.cjs).
//
// Os comandos são os da página oficial de cada um, conferidos em dezembro de 2026. São fixos: a tela manda só o nome
// do programa, nunca um comando. Cada `conta` pergunta ao próprio programa se ele está logado e lê a resposta;
// o trama não abre arquivo de senha nem de chave.
const PS = (u) => `irm ${u} | iex`;
const winget = (id) => ({ win: `winget install --id ${id} -e --source winget`, usaWin: 'winget' });

/** Linux: o gerenciador que existir no computador. */
const pacote = (nomes) => (tem) => (tem('apt-get') ? `sudo apt-get update && sudo apt-get install -y ${nomes.apt}` : tem('dnf') ? `sudo dnf install -y ${nomes.dnf}` : tem('pacman') ? `sudo pacman -S --needed ${nomes.pacman}` : null);

const LISTA = [
  {
    id: 'git', bin: 'git', minimo: [2, 38], site: 'https://git-scm.com/downloads',
    instalar: { ...winget('Git.Git'), mac: 'xcode-select --install', linux: pacote({ apt: 'git', dnf: 'git', pacman: 'git' }) },
  },
  {
    id: 'gh', bin: 'gh', site: 'https://cli.github.com',
    instalar: { ...winget('GitHub.cli'), mac: 'brew install gh', usaMac: 'brew', linux: pacote({ apt: 'gh', dnf: 'gh', pacman: 'github-cli' }) },
    entrar: ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web'],
    conta: async (r) => ((await r(['auth', 'status', '--hostname', 'github.com'])).cod === 0 ? 'pronto' : 'entrar'),
  },
  {
    id: 'claude', bin: 'claude', site: 'https://code.claude.com/docs/en/setup',
    instalar: { win: PS('https://claude.ai/install.ps1'), unix: 'curl -fsSL https://claude.ai/install.sh | bash' },
    entrar: ['auth', 'login'],
    // versão antiga não tem "auth": o programa aberto sozinho pede a conta
    entrarAntigo: [],
    conta: async (r, { arquivo }) => {
      const x = await r(['auth', 'status']), m = /"loggedIn"\s*:\s*(true|false)/.exec(x.out);
      return m ? (m[1] === 'true' ? 'pronto' : 'entrar') : arquivo('claude') ? 'pronto' : 'entrar-antigo';
    },
  },
  {
    id: 'codex', bin: 'codex', site: 'https://developers.openai.com/codex/cli',
    instalar: { win: PS('https://chatgpt.com/codex/install.ps1'), unix: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh' },
    entrar: ['login'],
    conta: async (r, { arquivo }) => { const x = await r(['login', 'status']); return x.cod === 0 && !/not logged/i.test(x.out) ? 'pronto' : arquivo('codex') ? 'pronto' : 'entrar'; },
  },
  {
    id: 'cursor', bin: 'cursor-agent', site: 'https://cursor.com/cli',
    instalar: { win: PS("'https://cursor.com/install?win32=true'"), unix: 'curl -fsS https://cursor.com/install | bash' },
    entrar: ['login'],
    conta: async (r) => { const x = await r(['status']); return /not logged in|login required|not authenticated/i.test(x.out) ? 'entrar' : /logged in/i.test(x.out) ? 'pronto' : 'instalado'; },
  },
  {
    id: 'opencode', bin: 'opencode', site: 'https://opencode.ai/docs',
    instalar: { win: 'npm install -g @opencode/cli@latest', usaWin: 'npm', unix: 'curl -fsSL https://opencode.ai/v2/install | bash' },
    entrar: ['auth', 'login'],
    // --standalone: sem isso o opencode deixaria um serviço dele ligado no fundo só porque o trama perguntou
    conta: async (r) => { const x = await r(['auth', 'list', '--standalone']); return x.cod !== 0 ? 'instalado' : /no authenticated/i.test(x.out) || !x.out.trim() ? 'entrar' : 'pronto'; },
  },
  {
    id: 'antigravity', bin: 'agy', site: 'https://antigravity.google/docs/cli',
    instalar: { win: PS('https://antigravity.google/cli/install.ps1'), unix: 'curl -fsSL https://antigravity.google/cli/install.sh | bash' },
    entrar: ['login'],
    conta: async (r) => { const x = await r(['models']); return /sign in/i.test(x.out) ? 'entrar' : x.cod === 0 ? 'pronto' : 'instalado'; },
  },
  {
    id: 'copilot', bin: 'copilot', site: 'https://docs.github.com/copilot/how-tos/copilot-cli',
    instalar: { win: 'winget install --id GitHub.Copilot -e --source winget', usaWin: 'winget', unix: 'curl -fsSL https://gh.io/copilot-install | bash' },
    entrar: ['login'],
    // o Copilot guarda a conta no cofre do sistema e não tem comando para perguntar
    conta: async () => 'instalado',
  },
  {
    id: 'aider', bin: 'aider', site: 'https://aider.chat/docs/install.html',
    instalar: { win: PS('https://aider.chat/install.ps1'), unix: 'curl -LsSf https://aider.chat/install.sh | sh' },
    // usa chave de API, sem conta
    conta: async () => 'instalado',
  },
  {
    // desde junho de 2026 o Gemini CLI atende só licenças de empresa; conta pessoal foi para o Antigravity
    id: 'gemini', bin: 'gemini', site: 'https://github.com/google-gemini/gemini-cli',
    instalar: { win: 'npm install -g @google/gemini-cli', unix: 'npm install -g @google/gemini-cli', usa: 'npm' },
    entrar: [],
    conta: async (_r, { arquivo }) => (arquivo('gemini') ? 'pronto' : 'entrar'),
  },
];
const POR_ID = new Map(LISTA.map((x) => [x.id, x]));

/**
 * O comando de instalar neste computador: { linha } para digitar no terminal, ou { precisa } quando falta algo antes
 * dele (o Node.js para o npm, por exemplo). Sem nenhum dos dois, só a página oficial.
 */
function comoInstalar(id, plat, tem) {
  const i = POR_ID.get(id)?.instalar; if (!i) return {};
  const win = plat === 'win32', mac = plat === 'darwin';
  const usa = i.usa ?? (win ? i.usaWin : mac ? i.usaMac : undefined);
  if (usa && !tem(usa)) return { precisa: usa === 'npm' ? 'node' : usa };
  const l = win ? i.win : mac ? i.mac ?? i.unix : i.linux ?? i.unix;
  const linha = typeof l === 'function' ? l(tem) : l;
  return linha ? { linha } : {};
}

module.exports = { LISTA, POR_ID, comoInstalar };
