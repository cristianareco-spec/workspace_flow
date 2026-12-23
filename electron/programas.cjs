// Os programas que o trama acha, instala e abre na conta (0.41): o Git, o GitHub e os agentes de código.
// Uma tabela só, usada pela primeira abertura (electron/preparo.cjs) e por Ajustes (electron/agents.cjs).
//
// Os comandos são os da página oficial de cada um, conferidos em dezembro de 2026. São fixos: a tela manda só o nome
// do programa, nunca um comando. Cada `conta` pergunta ao próprio programa se ele está logado e lê a resposta;
// o trama não abre arquivo de senha nem de chave.
//
// `emDia` (versão nova, 0.41): onde cada agente publica a versão dele e como ele se atualiza. As duas coisas mudam com
// o jeito de instalar: no mesmo dia o Codex estava na 0.180.0 pelo instalador e na 0.179.0 pelo Homebrew, e o npm não
// mexe no que o instalador pôs. Por isso é uma linha por canal, e o canal sai do lugar onde o programa está
// (electron/versoes.cjs), que é como os próprios programas descobrem. Endereços e comandos lidos na página oficial e
// na própria fonte em 23/12/2026; `node tests/versoes-fontes-0.41.cjs` lê todas de novo pela internet.
// - `fonte` é lida com um GET sem nada da pessoa, e `ler` tira a versão da resposta.
// - O comando é fixo: `linha` vai para o sistema, como em instalar; `args` é o próprio programa se atualizando.
//   A versão que veio da internet serve para comparar e mostrar. Nunca entra num comando.
// - Fica sem aviso quem veio por outro canal (winget, menos o Copilot; apt, dnf, apk, pnpm, bun, yarn, volta, mise, pipx)
//   e o programa que vem dentro do app de desktop: nenhuma fonte diz a versão daquele canal, ou quem o atualiza é o app.
const PS = (u) => `irm ${u} | iex`;
const winget = (id) => ({ win: `winget install --id ${id} -e --source winget`, usaWin: 'winget' });

const versaoJson = (t) => JSON.parse(t).version;
const npm = (pacote, etiqueta = 'latest') => ({ canal: 'npm', npm: pacote, usa: 'npm', fonte: `https://registry.npmjs.org/${pacote}/${etiqueta}`, ler: versaoJson, linha: `npm install -g ${pacote}@${etiqueta}` });
/** O brew refaz a lista dele uma vez por dia: sem o `brew update`, a versão que a fonte já mostra ainda não existiria aqui. */
const brew = (nome, tipo = 'cask') => ({ canal: 'brew', brew: nome, usa: 'brew', fonte: `https://formulae.brew.sh/api/${tipo}/${nome}.json`, ler: (t) => { const j = JSON.parse(t); return String(j.version ?? j.versions?.stable).split(',')[0]; }, linha: `brew update && brew upgrade ${tipo === 'cask' ? '--cask ' : ''}${nome}` });
/** 2026.12.15-99da7c2: a data e a edição. Só a data serve para dizer qual é a mais nova; duas do mesmo dia não viram aviso. */
const dataCursor = (v) => /^(\d{4}\.\d{2}\.\d{2})(?:-\d{2}-\d{2}-\d{2})?-[0-9a-f]{7,40}$/.exec(v)?.[1];
/** As configurações do Claude Code dizem se a pessoa escolheu o canal estável ou desligou toda atualização. */
const doClaude = (a) => { const j = a.json(a.junta(a.env.CLAUDE_CONFIG_DIR || a.junta(a.casa, '.claude'), 'settings.json')); return j && typeof j === 'object' ? j : {}; };
const estavel = (a) => doClaude(a).autoUpdatesChannel === 'stable';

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
    // já se atualiza sozinho, menos pelo Homebrew. https://code.claude.com/docs/en/setup
    emDia: [
      { ...npm('@anthropic-ai/claude-code', 'stable'), so: estavel }, npm('@anthropic-ai/claude-code'), brew('claude-code'), brew('claude-code@latest'),
      ...['stable', 'latest'].map((x) => ({ canal: 'nativo', onde: { unix: /\/claude\/versions\//, win: /\\\.local\\bin\\claude\.exe$/i }, ...(x === 'stable' ? { so: estavel } : {}), fonte: `https://downloads.claude.ai/claude-code-releases/${x}`, ler: (t) => t, args: ['update'] })),
    ],
    // com DISABLE_UPDATES o Claude Code recusa até a atualização pedida pela pessoa
    calado: (a) => !!(doClaude(a).env?.DISABLE_UPDATES || a.env.DISABLE_UPDATES),
  },
  {
    id: 'codex', bin: 'codex', site: 'https://developers.openai.com/codex/cli',
    instalar: { win: PS('https://chatgpt.com/codex/install.ps1'), unix: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh' },
    entrar: ['login'],
    conta: async (r, { arquivo }) => { const x = await r(['login', 'status']); return x.cod === 0 && !/not logged/i.test(x.out) ? 'pronto' : arquivo('codex') ? 'pronto' : 'entrar'; },
    // só avisa, não troca. `codex update` existe só nas versões recentes: numa antiga, "update" viraria um pedido ao agente,
    // na conta da pessoa. O instalador de novo é o que ele mesmo roda. https://learn.chatgpt.com/docs/codex/cli
    emDia: [
      npm('@openai/codex'), brew('codex'),
      { canal: 'nativo', onde: { unix: /\/packages\/standalone\//, win: /\\packages\\standalone\\|\\Programs\\OpenAI\\Codex\\bin\\/i }, fonte: 'https://releases.openai.com/codex/channels/latest', ler: (t) => /^rust-v(.+)$/.exec(JSON.parse(t).tag_name)?.[1],
        linha: { unix: 'curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh', win: `$env:CODEX_NON_INTERACTIVE=1; ${PS('https://chatgpt.com/codex/install.ps1')}` } },
    ],
  },
  {
    id: 'cursor', bin: 'cursor-agent', site: 'https://cursor.com/cli',
    instalar: { win: PS("'https://cursor.com/install?win32=true'"), unix: 'curl -fsS https://cursor.com/install | bash' },
    entrar: ['login'],
    conta: async (r) => { const x = await r(['status']); return /not logged in|login required|not authenticated/i.test(x.out) ? 'entrar' : /logged in/i.test(x.out) ? 'pronto' : 'instalado'; },
    // já se atualiza sozinho. `cursor-agent update` pode trocar a pessoa para o Grok, então quem roda é o instalador
    // oficial, que traz escrita a versão que ele instala. Quem já trocou está fora de cursor-agent/versions: sem aviso
    emDia: [
      { ...brew('cursor-cli'), ler: (t) => dataCursor(JSON.parse(t).version) },
      { canal: 'nativo', onde: { unix: /\/cursor-agent\/versions\//, win: /\\cursor-agent\\(?:versions\\.+\\)?cursor-agent\.(?:cmd|exe|ps1)$/i }, fonte: (a) => `https://cursor.com/install${a.plat === 'win32' ? '?win32=true' : ''}`,
        ler: (t) => dataCursor(/(?:downloads\.cursor\.com\/lab\/|\$version = ')([0-9.]+-[0-9a-f-]+)[/']/.exec(t)?.[1]), linha: { unix: 'curl -fsS https://cursor.com/install | bash', win: PS("'https://cursor.com/install?win32=true'") } },
    ],
  },
  {
    id: 'opencode', bin: 'opencode', site: 'https://opencode.ai/docs',
    instalar: { win: 'npm install -g @opencode/cli@latest', usaWin: 'npm', unix: 'curl -fsSL https://opencode.ai/v2/install | bash' },
    entrar: ['auth', 'login'],
    // --standalone: sem isso o opencode deixaria um serviço dele ligado no fundo só porque o trama perguntou
    conta: async (r) => { const x = await r(['auth', 'list', '--standalone']); return x.cod !== 0 ? 'instalado' : /no authenticated/i.test(x.out) || !x.out.trim() ? 'entrar' : 'pronto'; },
    // só avisa, a não ser que a pessoa ligue. Da versão 1 para a 2 muda a configuração inteira: quem decide é ela, e não um
    // aviso com um clique. `mesma`: só conta versão nova da mesma linha. https://opencode.ai/v1/docs/cli
    emDia: [
      npm('@opencode/cli'), brew('opencode', 'formula'),
      { ...brew('opencode-v2', 'formula'), fonte: 'https://opencode.ai/update/api/latest/cli/homebrew', ler: versaoJson },
      { canal: 'nativo', onde: { unix: /\/\.opencode\/bin\/opencode$/, win: /\\\.opencode\\bin\\opencode\.exe$/i }, fonte: 'https://opencode.ai/update/api/latest/cli/npm', ler: versaoJson, args: ['upgrade'] },
    ].map((x) => ({ ...x, mesma: true })),
  },
  {
    id: 'antigravity', bin: 'agy', site: 'https://antigravity.google/docs/cli',
    instalar: { win: PS('https://antigravity.google/cli/install.ps1'), unix: 'curl -fsSL https://antigravity.google/cli/install.sh | bash' },
    entrar: ['login'],
    conta: async (r) => { const x = await r(['models']); return /sign in/i.test(x.out) ? 'entrar' : x.cod === 0 ? 'pronto' : 'instalado'; },
    // já se atualiza sozinho, no fundo. https://antigravity.google/docs/cli/reference
    emDia: [
      brew('antigravity-cli'),
      { canal: 'nativo', onde: { unix: /\/\.local\/bin\/agy$/, win: /\\agy\\bin\\agy\.exe$/i }, fonte: (a) => `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/${{ win32: 'windows', darwin: 'darwin' }[a.plat] ?? 'linux'}_${a.arch === 'arm64' ? 'arm64' : 'amd64'}.json`, ler: versaoJson, args: ['update'] },
    ],
  },
  {
    id: 'copilot', bin: 'copilot', site: 'https://docs.github.com/copilot/how-tos/copilot-cli',
    instalar: { win: 'winget install --id GitHub.Copilot -e --source winget', usaWin: 'winget', unix: 'curl -fsSL https://gh.io/copilot-install | bash' },
    entrar: ['login'],
    // o Copilot guarda a conta no cofre do sistema e não tem comando para perguntar
    conta: async () => 'instalado',
    // já se atualiza sozinho. A mesma versão sai para todos os canais, e o registro do npm é onde o GitHub a publica.
    // https://docs.github.com/copilot/reference/copilot-cli-reference/cli-command-reference
    emDia: [
      npm('@github/copilot'), brew('copilot-cli'),
      { canal: 'nativo', onde: { unix: /\/bin\/copilot$/, win: /\\WinGet\\(?:Links|Packages\\GitHub\.Copilot[^\\]*)\\copilot\.exe$/i }, fonte: npm('@github/copilot').fonte, ler: versaoJson, args: ['update'] },
    ],
  },
  {
    id: 'aider', bin: 'aider', site: 'https://aider.chat/docs/install.html',
    instalar: { win: PS('https://aider.chat/install.ps1'), unix: 'curl -LsSf https://aider.chat/install.sh | sh' },
    // usa chave de API, sem conta
    conta: async () => 'instalado',
    // só pergunta ao abrir. `aider --upgrade` pede confirmação no Mac e no Linux, e no Windows só escreve o comando:
    // quem roda é o instalador oficial. https://aider.chat/docs/install.html
    emDia: [
      brew('aider', 'formula'),
      { canal: 'nativo', onde: { unix: /\/uv\/tools\/aider-chat\//, win: /\\\.local\\bin\\aider\.exe$/i }, so: (a) => a.plat !== 'win32' || a.existe(a.junta(a.env.APPDATA || '', 'uv', 'tools', 'aider-chat')), fonte: 'https://pypi.org/pypi/aider-chat/json', ler: (t) => JSON.parse(t).info.version,
        linha: { unix: 'curl -LsSf https://aider.chat/install.sh | sh', win: PS('https://aider.chat/install.ps1') } },
    ],
  },
  {
    // desde junho de 2026 o Gemini CLI atende só licenças de empresa; conta pessoal foi para o Antigravity
    id: 'gemini', bin: 'gemini', site: 'https://github.com/google-gemini/gemini-cli',
    instalar: { win: 'npm install -g @google/gemini-cli', unix: 'npm install -g @google/gemini-cli', usa: 'npm' },
    entrar: [],
    conta: async (_r, { arquivo }) => (arquivo('gemini') ? 'pronto' : 'entrar'),
    // já se atualiza sozinho. A receita do Homebrew foi desativada: por lá não há versão nova para dar
    emDia: [npm('@google/gemini-cli')],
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
