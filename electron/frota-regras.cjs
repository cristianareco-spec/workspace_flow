// Regras puras da frota (0.41): nomes, argumentos dos programas e como cada sinal do agente vira um fato.
// Sem Electron, sem rede e sem disco: tudo aqui é testado em tests/frota-dados-0.41.mjs.
//
// O funcionamento (uma tarefa = um agente + um ramo + uma cópia; guardar só fatos e derivar a situação na
// hora de mostrar; estados que vêm dos ganchos dos próprios programas) foi aprendido com o Agent Orchestrator
// (https://github.com/OrchestratorInc/agent-orchestrator, licença Apache 2.0). O código daqui é do trama.
const path = require('node:path');

const AGENTES = ['claude', 'codex'];
const ID_SESSAO = /^[A-Za-z0-9][A-Za-z0-9_.-]{5,127}$/;
/** Esperar a resposta da pessoa num pedido de permissão: até 12 h. Depois disso ela responde no terminal. */
const ESPERA_PERMISSAO = 43_200;

/* ---------- nomes ---------- */
const curto = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
/** Nome da tarefa: a primeira linha do pedido. */
const tituloDe = (pedido) => curto(String(pedido ?? '').trim().split(/\r?\n/)[0], 80) || 'Tarefa sem nome';
/** Ramo da tarefa: só letras, números e traço (nada do pedido passa cru para o Git). */
function nomeRamo(titulo, id) {
  const s = String(titulo ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  return `trama/${s || 'tarefa'}-${String(id).replace(/[^a-z0-9]/gi, '').slice(0, 4).toLowerCase()}`;
}

/* ---------- linha de comando ---------- */
/**
 * O pedido da pessoa vai num arquivo dentro da cópia; na linha de comando só entra esta frase fixa e o nome da
 * tarefa limpo (letras, números e pontuação simples). Assim nenhum texto vira comando, nem no cmd.exe.
 */
function promptInicial(titulo, arquivo) {
  const limpo = String(titulo ?? '').replace(/[^\p{L}\p{N} .,:?-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `Tarefa: ${limpo || 'sem nome'}. O pedido completo está no arquivo ${arquivo}. Leia e faça o que ele pede.`;
}
/** Ganchos do Codex pela linha de comando. O comando é sempre o mesmo, para a pessoa confirmar uma vez só. */
function ganchosCodex(win) {
  const cmd = win ? '& $env:TRAMA_SINAL' : '"$TRAMA_SINAL"';
  const evs = [['SessionStart', 10], ['UserPromptSubmit', 10], ['PreToolUse', 10], ['PermissionRequest', ESPERA_PERMISSAO], ['Stop', 10]];
  // enquanto a pessoa decide, o terminal do Codex só mostra esta frase: sem ela, ninguém saberia onde responder
  return evs.flatMap(([ev, seg]) => ['-c', `hooks.${ev}=[{hooks=[{type='command',command='${cmd}',timeout=${seg}${ev === 'PermissionRequest' ? ",statusMessage='Esperando a sua resposta na Frota do trama'" : ''}}]}]`]);
}
/** Argumentos de cada programa. Edita livre na cópia; o resto continua perguntando. */
function argumentos({ agente, sessaoId = '', config = '', prompt = '', retomar = false, win = false }) {
  if (!AGENTES.includes(agente)) throw new Error('Agente desconhecido.');
  if ((retomar || (agente === 'claude' && sessaoId)) && !ID_SESSAO.test(sessaoId)) throw new Error('Sessão inválida.');
  if (agente === 'claude') {
    return ['--permission-mode', 'acceptEdits', '--settings', config,
      ...(retomar ? ['--resume', sessaoId] : sessaoId ? ['--session-id', sessaoId] : []),
      ...(prompt ? ['--', prompt] : [])];
  }
  const comuns = ['-c', 'check_for_update_on_startup=false', '-s', 'workspace-write', '-a', 'on-request', ...ganchosCodex(win), ...(win ? ['--no-alt-screen'] : [])];
  return [...(retomar ? ['resume'] : []), ...comuns, ...(retomar ? [sessaoId] : []), ...(prompt ? [prompt] : [])];
}
/** A cópia divide com o projeto o histórico inteiro: ramos, versões guardadas (stash) e configuração do Git. Só olhar não pergunta. */
const GIT_FORA = ['push', 'reset --hard', 'clean', 'worktree', 'config', 'update-ref', 'symbolic-ref', 'gc', 'prune',
  ...['drop', 'pop', 'clear', 'push', 'save'].map((x) => `stash ${x}`), ...['add', 'remove', 'rm', 'rename', 'set-url'].map((x) => `remote ${x}`), ...['expire', 'delete'].map((x) => `reflog ${x}`),
  ...['-D', '-d', '-f', '-m', '-M', '--delete', '--force', '--move'].map((x) => `branch ${x}`), 'tag -d', 'tag -f'];
// "git -C pasta push" e "git -c x=y push" fazem o mesmo, com uma opção no meio
const PERGUNTA_SEMPRE = [...GIT_FORA.flatMap((c) => [`git ${c}`, `git ${c} *`, `git -* ${c}`, `git -* ${c} *`]), 'git stash', 'git -* stash', 'gh *', 'npm publish *', 'curl *', 'wget *', 'ssh *', 'scp *'];
/** Configuração só desta sessão do Claude Code (arquivo do trama, passado por --settings; a da pessoa não muda). */
function configClaude(url, token) {
  const g = (timeout) => [{ hooks: [{ type: 'http', url, headers: { 'x-trama-frota': token }, timeout }] }];
  return {
    hooks: {
      UserPromptSubmit: g(10), PreToolUse: g(10), PostToolUse: g(10), PostToolUseFailure: g(10), PermissionRequest: g(ESPERA_PERMISSAO),
      Notification: g(10), SubagentStop: g(10), Stop: g(10), StopFailure: g(10), SessionEnd: g(10),
    },
    // mesmo que a pessoa tenha liberado comandos no Claude dela, estes sempre perguntam na frota
    permissions: { ask: [
      ...[...PERGUNTA_SEMPRE, 'sudo *', 'rm -rf *', 'rm -r *', 'rm -fr *', 'rm -R *'].map((c) => `Bash(${c})`),
      ...[...PERGUNTA_SEMPRE, 'Remove-Item *', 'Invoke-WebRequest *', 'Invoke-RestMethod *', 'iwr *', 'irm *'].map((c) => `PowerShell(${c})`),
    ] },
  };
}

/* ---------- o que o agente está fazendo ---------- */
const CONFERE = 'tests?|testes?|testar|lint|build|check|conferir|verificar|typecheck|type-check|tsc|e2e|verify|validate|format:check|ci:check';
const RODAR = new RegExp(`^(?:(?:npm|pnpm)\\s+t|(?:npm|pnpm|yarn|bun)\\s+(?:run\\s+)?(?:${CONFERE})(?:[:-][\\w:-]*)?)(?:\\s|$)`, 'i');
const DIRETO = /^(?:npx\s+(?:--?\S+\s+)*|pnpm\s+(?:exec|dlx)\s+|yarn\s+|bunx\s+)?(?:vitest|jest|mocha|ava|playwright\s+test|cypress\s+run|tsc|eslint|oxlint|biome\s+(?:check|lint)|prettier\s+--check|pytest|ruff\s+check|mypy|phpunit|rspec)(?:\s|$)/i;
const OUTROS = /^(?:go\s+(?:test|vet|build)|cargo\s+(?:test|check|clippy|build)|python3?\s+-m\s+(?:pytest|unittest|mypy)|dotnet\s+(?:test|build)|mvn\s+(?:test|verify)|(?:\.\/)?gradlew?\s+(?:test|check|build)|flutter\s+(?:test|analyze)|make\s+(?:test|lint|check|build)|node\s+--test)(?:\s|$)/i;
/** O comando confere o trabalho (testes, build, checagem)? Vale em qualquer parte de uma linha com && ou ;. */
const ehConferencia = (cmd) => String(cmd ?? '').split(/&&|\|\||;|\n/).map((x) => x.trim().replace(/^(?:[A-Z_][A-Z0-9_]*=\S*\s+)+/, '')).some((x) => RODAR.test(x) || DIRETO.test(x) || OUTROS.test(x));

/** Pedido maior que isto não dá para conferir na tela: só dá para negar. */
const MAX_TEXTO = 20_000;
const PERIGOS = [
  [/(?:curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b|(?:iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n]*\|\s*(?:iex|invoke-expression)/i, 'Baixa algo da internet e executa na hora.'],
  [/\bsudo\b|\brunas\b|\bchown\b|\bchmod\s+(?:-R|777)/i, 'Pede poder de administrador ou muda permissões do computador.'],
  [/\brm\s+(?:-[a-z-]*\s+)*-[a-z]*[rf]|\bremove-item\b|\bdel\s+(?:\/\w\s+)*\/[sq]|\brmdir\s+\/s|\brd\s+\/s|\bgit\s+(?:clean|reset\s+--hard|checkout\s+--)|\bmkfs|\bdd\s+if=|\bshred\b|\bformat\s+[a-z]:/i, 'Apaga arquivos ou desfaz mudanças.'],
  [/\bdrop\s+(?:table|database|schema)\b|\btruncate\s+(?:table\s+)?\w|\bmigrate\s+reset\b|\bdb\s+(?:reset|push)\b|\bdelete\s+from\b/i, 'Pode apagar dados do banco.'],
  [/\bgit\s+(?:-\S+\s+(?:[^-\s]\S*\s+)?)*push\b|\bgh\s+\w|\b(?:npm|pnpm|yarn)\s+publish\b|\bvercel\b|\bnetlify\s+deploy\b|\bwrangler\s+(?:deploy|publish)\b|\bfirebase\s+deploy\b|\bfly\s+deploy\b|\b(?:ssh|scp|rsync)\s/i, 'Envia ou publica algo fora deste computador.'],
  [/(?:^|[\s/\\'"=:])\.env(?!\.(?:example|sample|template)\b)(?:\.[\w-]+)?(?=$|[\s'"|;&)])|\bid_(?:rsa|ed25519)\b|\bcredentials\b|\.pem\b|\bprintenv\b/i, 'Mexe com chaves ou senhas do projeto.'],
  [/\bgit\s+(?:-\S+\s+(?:[^-\s]\S*\s+)?)*(?:stash\s+(?:drop|clear|pop)|update-ref|symbolic-ref|branch\s+(?:-[dDfmM]\b|--(?:delete|force|move))|tag\s+-[df]\b|reflog\s+(?:expire|delete)|gc\b|prune\b|remote\s+(?:add|remove|rm|set-url))/i, 'Mexe no histórico guardado do projeto, que esta cópia divide com ele.'],
  [/\bmklink\b|\bnew-item\b[^\n]*\b(?:junction|symboliclink)\b|\bln\s+-[a-z]*s/i, 'Liga esta cópia a outra pasta do computador.'],
  [/\bkillall\b|\btaskkill\b|\bpkill\b|\bshutdown\b|\breg\s+(?:add|delete)\b/i, 'Fecha programas ou mexe no sistema.'],
];
/** Em palavras simples, o risco do comando. Vazio = nada fora do comum foi reconhecido (não é garantia). */
const perigoDe = (cmd) => { const s = String(cmd ?? '').slice(0, MAX_TEXTO); return (PERIGOS.find(([re]) => re.test(s)) || [, ''])[1]; };
/**
 * "Sempre" só vale para uma conferência simples, escrita do jeito simples: o programa, o nome exato e, depois dele, só
 * caminhos daqui de dentro e opções que não trocam de pasta, de configuração nem de programa. O resto pergunta toda vez:
 * "build:publish" publica, "npm test --prefix ../outro" sai da cópia e "make test deploy" faz as duas coisas.
 */
const PARTE = 'unit|units|unidade|unitarios|integration|integracao|e2e|ci|types?|ts|js|css|html|styles|web|api|app|ui|server|client|all|todos|coverage|cov|quick|fast|smoke|node|browser|src|code|fix|run|lint|check';
const SIMPLES = new RegExp(`^(?:${[
  `(?:npm|pnpm) t|(?:npm|pnpm|yarn|bun) (?:run )?(?:build:(?:prod|production|dev)|(?:${CONFERE})(?::(?:${PARTE}))?)`,
  '(?:(?:npx|bunx)(?: --no-install| --no)? |pnpm exec |yarn )?(?:vitest(?: run)?|jest|mocha|ava|playwright test|cypress run|tsc|eslint|oxlint|biome (?:check|lint)|prettier --check|pytest|ruff check|mypy|phpunit|rspec)',
  'go (?:test|vet|build)|cargo (?:test|check|clippy|build)|python3? -m (?:pytest|unittest|mypy)|dotnet (?:test|build)|flutter (?:test|analyze)|node --test',
].join('|')})(?= |$)`);
/** Nestes, a palavra seguinte é mais uma coisa a fazer, e não um arquivo para conferir. */
const SO_ISSO = /^(?:make (?:test|lint|check|build)|mvn (?:test|verify)|(?:\.\/)?gradlew? (?:test|check|build))(?: (?:-[qsv]|--(?:quiet|silent|info|offline|no-daemon)))*$/;
const OPCAO = /^(?:--|-[bkqstvx]|-vv|-(?:run|race|short|cover|count=\d+)|--(?:run|ci|silent|verbose|quiet|coverage|bail|fix|strict|noEmit|build|project|grep|ext|nocapture|runInBand|if-present|passWithNoTests|release|no-(?:watch|cache|color|emit)|watch(?:All)?=false|(?:max-warnings|test-threads)=\d+|(?:reporter|project)=[\w-]+))$/;
/** Um arquivo ou pasta daqui de dentro (também "tests/x.py::test_y" e ".ts,.tsx"). Texto entre aspas, só no nome do teste. */
const ALVO = /^[\w@.][\w@.,/-]*(?:::\w+)*$/, NOME = /^(["'])[\w .,:@/-]*\1$/, PEDE_NOME = /^(?:-[tk]|-run|--grep)$/;
/** Uma conferência que roda arquivos só roda os de teste: "node --test deploy.js" rodaria o deploy. As que só analisam leem qualquer um. */
const SO_ANALISA = /lint|tsc|type-?check|prettier|biome|mypy|ruff|vet|clippy|analyze|format/, RODA_TUDO = /mocha|unittest|node --test/;
const PROGRAMA = /\.(?:[cm]?[jt]sx?|py|rb|php|sh)(?:::|$)/i, DE_TESTE = /(?:^|[/._-])(?:tests?|testes?|specs?|e2e|__tests__)(?=[/._-]|$)/i;
function conferenciaSimples(c) {
  if (SO_ISSO.test(c)) return true;
  const m = SIMPLES.exec(c); if (!m) return false;
  const l = c.slice(m[0].length + 1).match(/"[^"]*"|'[^']*'|[^ ]+/g) ?? [], pacote = /tsc$|^cargo/.test(m[0]);
  if (l.join(' ') !== c.slice(m[0].length + 1)) return false; // tem algo que não é palavra separada por um espaço
  return l.every((x, i) => OPCAO.test(x) || (pacote && x === '-p') || (NOME.test(x) && PEDE_NOME.test(l[i - 1] ?? '')) || (ALVO.test(x) && !/(?:^|\/)\.\.(?:\/|$)/.test(x) && (SO_ANALISA.test(m[0]) || DE_TESTE.test(x) || !(RODA_TUDO.test(m[0]) || PROGRAMA.test(x)))));
}
const podeSempre = (ferramenta, input) => TERMINAL.test(ferramenta) && typeof input?.command === 'string' && input.command.length <= 200 && conferenciaSimples(input.command) && !perigoDe(input.command);

/** Arquivos que guardam chaves ou senhas: nunca entram num commit feito pelo trama (mesma lista do Workspace). */
const SEGREDO = /(^|\/)(\.env(\.(?!example$|sample$|template$)[\w.-]+)?|[^/]*\.pem|[^/]*\.key|id_rsa|id_ed25519|credentials\.json|[^/]*\.p12|[^/]*\.pfx)$/i;

/** O que instalar, montar ou testar cria de novo. Uma cópia com só isto pode sair sem perguntar nada. */
const REFAZ_PASTA = /(?:^|\/)(?:node_modules|bower_components|vendor|Pods|\.trama(?:-[a-f0-9]{8})?|dist|build|out|target|coverage|test-results|playwright-report|storybook-static|\.husky\/_|obj|_build|deps|htmlcov|\.build|\.react-router|\.nitro|\.(?:next|nuxt|output|svelte-kit|astro|angular|turbo|cache|parcel-cache|vite|vercel|netlify|wrangler|expo|nyc_output|gradle|dart_tool|idea|vscode|pytest_cache|mypy_cache|ruff_cache|tox|venv)|venv|__pycache__|[^/]+\.egg-info)(?:\/|$)/i;
const REFAZ_ARQUIVO = /(?:^|\/)(?:[^/]+\.(?:log|tsbuildinfo|pyc)|\.eslintcache|\.phpunit\.result\.cache|\.yarn\/install-state\.gz|\.stylelintcache|\.coverage|\.DS_Store|Thumbs\.db|desktop\.ini|next-env\.d\.ts)$/i;
const seRefaz = (f) => REFAZ_PASTA.test(f) || REFAZ_ARQUIVO.test(f);
/** Destas pastas, as que também servem para guardar um resultado pedido. As outras são só de programas. */
const podeSerResultado = (f) => /^(?:.*?\/)?(?:out|output|build|dist|target)(?=\/)/i.exec(f)?.[0] ?? '';

const TERMINAL = /^(?:Bash|PowerShell)$/;
const EDITA = /^(?:Edit|MultiEdit|Write|NotebookEdit|apply_patch|Delete)$/;
const PERGUNTA = /^(?:AskUserQuestion|ExitPlanMode|request_user_input)$/;
/** Caminho curto: dentro da cópia, a partir dela; fora, só o nome do arquivo. */
function arquivoCurto(f, copia) {
  const s = String(f ?? '').replace(/\\/g, '/'); const c = String(copia ?? '').replace(/\\/g, '/').replace(/\/+$/, '');
  if (c && s.toLowerCase().startsWith(c.toLowerCase() + '/')) return curto(s.slice(c.length + 1), 80);
  return curto(path.posix.basename(s), 80);
}
/** Uma linha do que o agente está fazendo agora. */
function fazendoDe(ferramenta, input = {}, copia = '') {
  const arq = input?.file_path ?? input?.notebook_path ?? input?.path;
  if (TERMINAL.test(ferramenta)) return `Rodando ${curto(input?.command, 80)}`;
  if (EDITA.test(ferramenta)) return arq ? `${ferramenta === 'Delete' ? 'Apagando' : 'Editando'} ${arquivoCurto(arq, copia)}` : 'Editando arquivos';
  if (ferramenta === 'Terminal aberto') return 'Digitando num comando aberto';
  if (ferramenta === 'Read') return `Lendo ${arquivoCurto(arq, copia)}`;
  if (/^(?:Grep|Glob|LS)$/.test(ferramenta)) return 'Procurando no projeto';
  if (/^Web(?:Search|Fetch)$/.test(ferramenta)) return 'Pesquisando na internet';
  if (/^(?:Task|Agent)$/.test(ferramenta)) return 'Dividindo o trabalho com ajudantes';
  return `Usando ${curto(String(ferramenta ?? '').replace(/^mcp__/, '').replace(/__/g, ' '), 60)}`;
}
/** Letras invisíveis, ou que invertem a ordem do texto na tela, aparecem escritas: a pessoa lê o que vai rodar mesmo. */
const visivel = (s) => s.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, (c) => `⟨U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}⟩`);
/** Todos os arquivos em que uma edição mexe. Um patch traz vários, e pode mudar o nome de um deles. `undefined` = não deu para entender. */
function arquivosDe(input) {
  const l = [input?.file_path ?? input?.notebook_path ?? input?.path], patch = [input?.patch, input?.input, input?.command].find((x) => typeof x === 'string' && /^\s*\*{3}\s*(?:Begin Patch|(?:Add|Update|Delete)\s+File\s*:)/im.test(x));
  if (!patch) return l;
  const deles = patch.split(/\r?\n/).flatMap((x) => {
    const m = /^\s*\*{3}\s*(?:(?:Add|Update|Delete)\s+File|Move\s+to)\s*:\s*(\S.*)$/i.exec(x); if (m) return [m[1].trim()];
    return /^\*{3}/.test(x) && !/^\*{3}\s*(?:(?:Begin|End) Patch|End of File)\s*$/i.test(x) ? [undefined] : [];
  });
  return [...(l[0] === undefined ? [] : l), ...(deles.length ? deles : [undefined])];
}
/** O que o pedido de permissão mostra para a pessoa: inteiro, para ninguém aprovar o que não viu. */
function permissaoDe(ferramenta, input = {}) {
  const cmd = TERMINAL.test(ferramenta) ? String(input?.command ?? '') : '';
  // edição mostra o arquivo e o que entra nele; leitura e internet, o endereço; qualquer outra, tudo o que foi pedido
  const onde = String(input?.file_path ?? input?.notebook_path ?? input?.url ?? input?.path ?? input?.query ?? '');
  const entra = EDITA.test(ferramenta) ? [input?.content, input?.new_string, input?.new_source, input?.patch, input?.input, input?.command, ...(Array.isArray(input?.edits) ? input.edits.map((e) => e?.new_string) : [])].filter((x) => typeof x === 'string' && x).join('\n…\n') : '';
  const alvo = visivel(cmd || (EDITA.test(ferramenta) && [onde, entra].filter(Boolean).join('\n\n')) || (/^(?:Read|WebFetch|WebSearch)$/.test(ferramenta) && onde) || (ferramenta === 'Terminal aberto' ? 'O programa não mostra o que ele vai digitar.' : JSON.stringify(input ?? {}, null, 1)));
  const oque = cmd ? 'rodar um comando' : ferramenta === 'Delete' ? 'apagar um arquivo' : ferramenta === 'Terminal aberto' ? 'digitar num comando que já está aberto' : EDITA.test(ferramenta) ? 'mudar um arquivo' : ferramenta === 'Read' ? 'ler um arquivo' : /^Web/.test(ferramenta) ? 'acessar a internet' : `usar ${curto(String(ferramenta).replace(/^mcp__/, '').replace(/__/g, ' '), 60)}`;
  return { ferramenta: String(ferramenta ?? ''), oque, texto: alvo.slice(0, MAX_TEXTO), ...(alvo.length > MAX_TEXTO ? { cortado: true } : {}), motivo: visivel(curto(input?.description, 200)), perigo: ferramenta === 'Delete' ? 'Apaga arquivos ou desfaz mudanças.' : perigoDe(cmd || (EDITA.test(ferramenta) && onde) || alvo), sempre: podeSempre(ferramenta, input) };
}

const FALHAS = {
  rate_limit: 'O limite do seu plano da IA foi atingido. Espere renovar e continue daqui.',
  billing_error: 'A conta da IA recusou o uso. Confira a assinatura.',
  authentication_failed: 'A IA pediu para entrar na conta de novo.',
  max_output_tokens: 'A resposta ficou grande demais e foi cortada.',
  invalid_request: 'A IA recusou o pedido.',
  server_error: 'O serviço da IA está instável.',
};

/* ---------- passos: o que o agente fez de verdade ---------- */
const MAX_PASSOS = 80;
const tipoPasso = (f, input) => (TERMINAL.test(f) ? (ehConferencia(input?.command) ? 'conferiu' : 'rodou') : EDITA.test(f) ? 'editou' : f === 'Read' ? 'leu' : /^(?:Grep|Glob|LS)$/.test(f) ? 'procurou' : /^Web/.test(f) ? 'web' : /^(?:Task|Agent)$/.test(f) ? 'ajudante' : 'usou');
function alvoPasso(f, input, copia) {
  if (TERMINAL.test(f)) return curto(input?.command, 160);
  const arq = input?.file_path ?? input?.notebook_path ?? (EDITA.test(f) || f === 'Read' ? input?.path : '');
  if (arq) return arquivoCurto(arq, copia);
  return curto(input?.pattern ?? input?.query ?? input?.url ?? input?.description ?? (/^mcp__/.test(f) ? String(f).slice(5).replace(/__/g, ' ') : ''), 120);
}
/** Passo novo no fim da fila. Leituras seguidas, e edições seguidas do mesmo arquivo, viram um passo só. */
function novoPasso(t, p) {
  const l = t.passos ?? [], u = l.at(-1);
  if (u && u.tipo === p.tipo && u.ok !== false && !u.pediu && (/^(?:leu|procurou|web)$/.test(p.tipo) || (p.tipo === 'editou' && u.alvo === p.alvo))) {
    const { fim: _f, ok: _o, ...r } = u;
    return { ...t, passos: [...l.slice(0, -1), { ...r, alvo: p.alvo || u.alvo, vezes: (u.vezes || 1) + 1, ...(p.id ? { id: p.id } : {}) }] };
  }
  return { ...t, passos: [...l, { n: (u?.n ?? 0) + 1, ...p }].slice(-MAX_PASSOS) };
}
/** Muda o passo mais novo que combina (o resultado de uma ferramenta pode chegar depois do começo de outra). */
function mudarPasso(t, combina, muda) {
  const l = t.passos ?? [], i = l.findLastIndex(combina);
  return i < 0 ? t : { ...t, passos: l.map((p, k) => (k === i ? { ...p, ...muda } : p)) };
}
const combinaCom = (d, copia) => (d.tool_use_id ? (p) => p.id === d.tool_use_id : (p) => p.ok === undefined && p.tipo === tipoPasso(d.tool_name, d.tool_input) && p.alvo === alvoPasso(d.tool_name, d.tool_input, copia));
function passosDe(t, evento, d, agora) {
  if (PERGUNTA.test(d.tool_name)) return t;
  switch (evento) {
    case 'UserPromptSubmit': return novoPasso(t, { tipo: 'voce', alvo: '', em: agora });
    case 'PreToolUse': return novoPasso(t, { tipo: tipoPasso(d.tool_name, d.tool_input), alvo: alvoPasso(d.tool_name, d.tool_input, t.copia), em: agora, ...(typeof d.tool_use_id === 'string' ? { id: d.tool_use_id.slice(0, 64) } : {}) });
    case 'PermissionRequest': return mudarPasso(t, combinaCom({ ...d, tool_use_id: '' }, t.copia), { pediu: true });
    case 'PostToolUse': return mudarPasso(t, combinaCom(d, t.copia), { ok: true, fim: agora });
    case 'PostToolUseFailure': return mudarPasso(t, combinaCom(d, t.copia), { ok: false, fim: agora, erro: d.is_interrupt === true ? 'Você interrompeu.' : String(d.error ?? '').trim().slice(0, 1200) });
    case 'Interrompido': return t.passos?.at(-1)?.tipo === 'interrompeu' ? t : novoPasso(t, { tipo: 'interrompeu', alvo: '', em: agora });
    case 'Stop': return novoPasso(t, { tipo: 'terminou', alvo: '', em: agora });
    case 'Ajudantes': return novoPasso(t, { tipo: 'segue', alvo: '', em: agora });
    case 'StopFailure': return novoPasso(t, { tipo: 'falhou', alvo: FALHAS[d.error] || curto(d.detalhe, 160) || 'A IA parou por um erro.', em: agora });
    default: return t;
  }
}

/** O que o agente fez desde a última mensagem, para a conversa guardada: sem os marcos, e no máximo 40. */
const MARCO = /^(?:voce|conserta|segue|terminou|falhou|interrompeu|caiu|passou)$/;
function vezDe(t) {
  if (t.atividade === 'abrindo') return []; // ele ainda não começou
  const l = t.passos ?? [], ate = MARCO.test(l.at(-1)?.tipo) ? l.length - 1 : l.length, i = l.slice(0, ate).findLastIndex((p) => MARCO.test(p.tipo));
  return l.slice(i + 1).filter((p) => !MARCO.test(p.tipo)).slice(-40).map(({ tipo, alvo, vezes, ok, negado, pediu }) => ({ tipo, alvo, ...(pediu && ok === undefined && !negado ? { pediu } : {}), ...(vezes > 1 ? { vezes } : {}), ...(ok === false ? { ok } : {}), ...(negado ? { negado } : {}) }));
}

/* ---------- sinais viram fatos ---------- */
const mudar = (t, atividade, agora) => (t.atividade === atividade ? t : { ...t, atividade, desde: agora });
/** A pessoa respondeu (aqui ou no terminal): volta para onde estava. */
function permissaoRespondida(t, agora) {
  if (t.atividade !== 'permissao') return t;
  const { permissao: _p, antes, ...r } = t;
  return { ...r, atividade: antes || 'trabalhando', desde: agora };
}
/** Aplica um sinal do agente. Devolve um objeto novo; sinal desconhecido não muda nada. */
function aplicarSinal(t0, evento, dados = {}, agora = Date.now()) {
  const d = dados && typeof dados === 'object' ? dados : {};
  const CONHECIDOS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest', 'Notification', 'Stop', 'StopFailure', 'SessionEnd', 'Interrompido', 'Segue', 'Ajudantes', 'Acordou'];
  if (!CONHECIDOS.includes(evento)) return t0;
  let t = { ...passosDe(t0, evento, d, agora), ultimoSinal: agora };
  delete t.confianca; delete t.naTela;
  if (/^(?:UserPromptSubmit|PreToolUse|PermissionRequest|Stop|Ajudantes|Acordou)$/.test(evento)) delete t.interrompida; // voltou a trabalhar
  if (typeof d.session_id === 'string' && ID_SESSAO.test(d.session_id)) t.sessaoId = d.session_id;
  switch (evento) {
    case 'UserPromptSubmit': {
      const { falha: _f, limite: _l, pergunta: _q, permissao: _p, antes: _a, fazendo: _z, conflito: _c, ...r } = t;
      return { ...r, conversou: true, atividade: 'trabalhando', desde: agora };
    }
    case 'PreToolUse': {
      if (t.atividade === 'permissao') return t; // outra ferramenta em paralelo: o pedido continua na tela
      const cmd = TERMINAL.test(d.tool_name) ? d.tool_input?.command : '';
      t = { ...t, fazendo: fazendoDe(d.tool_name, d.tool_input, t.copia) };
      if (PERGUNTA.test(d.tool_name)) return t;
      delete t.pergunta;
      if (cmd && ehConferencia(cmd)) return mudar(t, 'conferindo', agora);
      if (EDITA.test(d.tool_name) || t.atividade !== 'conferindo') return mudar(t, 'trabalhando', agora);
      return t;
    }
    case 'PostToolUse': case 'PostToolUseFailure': {
      if (d.is_interrupt === true) return aplicarSinal(t, 'Interrompido', {}, agora);
      if (t.atividade === 'permissao' && t.permissao?.ferramenta === d.tool_name && permissaoDe(d.tool_name, d.tool_input).texto === t.permissao.texto) return permissaoRespondida(t, agora);
      if (t.atividade === 'pergunta' && PERGUNTA.test(d.tool_name)) { const { pergunta: _q, ...r } = t; return mudar(r, 'trabalhando', agora); }
      return t;
    }
    case 'PermissionRequest': {
      if (PERGUNTA.test(d.tool_name)) {
        const q = d.tool_input?.questions?.[0]?.question ?? (d.tool_name === 'ExitPlanMode' ? 'O plano está pronto. Pode seguir?' : '');
        return mudar({ ...t, pergunta: curto(q, 300) }, 'pergunta', agora);
      }
      // respondido, ele volta ao que era: um ajudante pode pedir com o principal já parado, ou com uma pergunta aberta
      const antes = t.atividade === 'permissao' ? t.antes : /^(?:conferindo|pergunta|parado|falhou)$/.test(t.atividade) ? t.atividade : 'trabalhando';
      return { ...t, atividade: 'permissao', desde: agora, antes, permissao: { ...permissaoDe(d.tool_name, d.tool_input), em: agora } };
    }
    case 'Notification': {
      if (d.notification_type === 'idle_prompt') return t.atividade === 'trabalhando' || t.atividade === 'conferindo' ? mudar(t, 'parado', agora) : t;
      if (d.notification_type === 'agent_needs_input' || d.notification_type === 'elicitation_dialog') return t.atividade === 'permissao' ? t : mudar(d.message ? { ...t, pergunta: curto(d.message, 300) } : t, 'pergunta', agora);
      return t;
    }
    case 'Stop': case 'StopFailure': {
      const { permissao: _p, antes: _a, fazendo: _z, pergunta: _q, ...r } = t;
      if (evento === 'StopFailure') return { ...r, atividade: 'falhou', desde: agora, ...(d.error === 'rate_limit' ? { limite: true } : {}), falha: FALHAS[d.error] || (d.detalhe ? `A IA parou por um erro: ${curto(d.detalhe, 240)}` : 'A IA parou por um erro. Tente continuar daqui.') };
      return { ...r, atividade: 'parado', desde: agora, turnos: (t.turnos || 0) + 1, resposta: String(d.last_assistant_message ?? '').trim().slice(0, 6000) };
    }
    case 'Ajudantes': { // encerrou a própria vez, mas os ajudantes continuam: ele volta sozinho quando terminarem
      const { permissao: _p, antes: _a, pergunta: _q, ...r } = t, n = d.ajudantes?.length ?? 1;
      return mudar({ ...r, fazendo: n > 1 ? `Esperando ${n} ajudantes` : 'Esperando um ajudante' }, 'trabalhando', agora);
    }
    case 'Acordou': { // um ajudante (ou um comando no fundo) terminou. O pedido que outro deixou no quadro continua lá
      if (t.atividade === 'permissao') return t;
      const { falha: _f, limite: _l, pergunta: _q, fazendo: _z, ...r } = t;
      return mudar(r, 'trabalhando', agora);
    }
    case 'Segue': { // a pergunta que só aparecia no terminal foi respondida lá
      if (t.atividade !== 'pergunta') return t0;
      const { pergunta: _q, ...r } = t; return mudar(r, 'trabalhando', agora);
    }
    case 'Interrompido': { // a pessoa apertou Esc no terminal: o agente espera uma nova ordem
      const { permissao: _p, antes: _a, fazendo: _z, pergunta: _q, ...r } = t;
      return { ...r, atividade: 'parado', desde: agora, interrompida: true };
    }
    case 'SessionEnd':
      return d.reason === 'clear' || d.reason === 'resume' ? t : fechou(t, null, agora);
    default: return t;
  }
}
/** O programa do agente fechou. Quem já tinha terminado a vez continua "parado" (dá para revisar). */
function fechou(t, codigo, agora = Date.now()) {
  const { permissao: _p, antes: _a, fazendo: _z, pergunta: _q, confianca: _c, naTela: _n, ...r } = t;
  const fim = { ...r, viva: false, ...(codigo == null ? {} : { codigo }) };
  return t.atividade === 'parado' || t.atividade === 'falhou' ? fim : mudar(novoPasso(fim, { tipo: 'caiu', alvo: '', em: agora }), 'saiu', agora);
}

/**
 * A pessoa interrompeu pelo terminal (Esc, ou "não" num pedido)? Os ganchos não contam isso. Fica escrito só no fim da
 * conversa que o próprio programa guarda, uma linha JSON por acontecimento. `fim` = o fim desse arquivo.
 */
function foiInterrompido(fim) {
  for (const l of String(fim ?? '').split('\n').reverse()) {
    let j; try { j = JSON.parse(l); } catch { continue; }
    if (j?.type === 'event_msg' && /^(?:turn_aborted|(?:task|turn)_(?:started|complete))$/.test(j.payload?.type)) return j.payload.type === 'turn_aborted'; // Codex
    if ((j?.type !== 'user' && j?.type !== 'assistant') || j.isMeta || j.isSidechain) continue;
    const c = j.message?.content, t = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text ?? '').join('') : '';
    return j.type === 'user' && t.startsWith('[Request interrupted by user'); // Claude Code
  }
  return false;
}
/** Texto da tela sem cores nem espaços: os programas posicionam as palavras com códigos de cursor. */
const telaSemEspaco = (b) => String(b ?? '').replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '').replace(/\x1b\[[0-9;?<>=]*[ -/]*[@-~]/g, '').replace(/\x1b./g, '').replace(/\s+/g, '');
/**
 * O programa está perguntando se a pessoa confia na pasta (Claude Code e Codex) ou nos ganchos (Codex)?
 * Várias frases de cada tela: eles redesenham só as letras que mudaram, e uma palavra pode chegar incompleta.
 */
const perguntaConfianca = (b) => /Trustth(?:is|e)(?:repository|folder|workspace|directory)\?|trustthefilesinthisfolder|Doyoutrust|Hooksneedreview|hooksareneworchanged|Hookscanrunoutside|Trustallandcontinue/i.test(telaSemEspaco(b));
/** Outro agente continua a tarefa: o que ele precisa saber, porque a conversa do primeiro não vai junto. */
function recadoDePassagem({ de, pasta, recados = 0, base = '', resposta = '', texto = '' }) {
  const lidos = Array.from({ length: recados }, (_, i) => `${pasta}/recado-${i + 1}.md`);
  return [
    `Outro agente (${de}) começou este trabalho, nesta mesma pasta. Agora quem continua é você.`,
    `1. Leia o pedido completo em ${pasta}/pedido.md${lidos.length ? ` e os recados que vieram depois: ${lidos.join(', ')}` : ''}.`,
    `2. Veja o que já foi feito, com "git status" e "git diff ${String(base).slice(0, 12)}".`,
    '3. Continue de onde ele parou, sem refazer o que já está certo.',
    ...(resposta ? [`O que ele contou por último (confira no código antes de confiar):\n\n${String(resposta).split('\n').map((l) => `> ${l}`).join('\n')}`] : []),
    ...(texto ? [`O que a pessoa pediu agora:\n\n${texto}`] : []),
  ].join('\n\n');
}
/** A tarefa muda de mãos. Sai o que era só do primeiro: a conversa, o modelo, o limite do plano dele. */
function passou(t, agente, nome, agora) {
  const { sessaoId: _s, conversou, modelo: _m, esforco: _e, limite: _l, resposta: _r, jaFez = [], ...r } = t;
  const antes = [...new Set([...jaFez, ...(conversou ? [t.agente] : [])])].filter((x) => x !== agente);
  return { ...novoPasso(r, { tipo: 'passou', alvo: nome, em: agora }), agente, ...(antes.length ? { jaFez: antes } : {}) };
}
/** Frase fixa que avisa o agente de um recado novo. O texto da pessoa fica no arquivo, nunca no terminal. */
const promptRecado = (arquivo) => `Tem um recado novo no arquivo ${arquivo}. Leia e faça o que ele pede.`;
/** Uma destas duas frases, e não algo que a pessoa digitou. */
const fraseDoTrama = (x) => /^(?:Tarefa: .+? O pedido completo está|Tem um recado novo) no arquivo \S+\. Leia e faça o que ele pede\.(?: Tem um recado novo no arquivo \S+\. Leia e faça o que ele pede\.)*$/.test(x.replace(/\s+/g, ' ').trim());

/**
 * No Windows, o programa instalado pelo npm é um atalho .cmd, que passa pelo cmd.exe e estraga os argumentos
 * dos ganchos (o Agent Orchestrator documenta o mesmo problema). Aqui o atalho vira o programa de verdade, ou o
 * arquivo .js aberto pelo Node. Sem nenhum dos dois, devolve null e a tela explica.
 */
function programaDireto(agente, file, { win, existe, node }) {
  if (!win || !/\.(cmd|bat)$/i.test(file)) return { file, antes: [] };
  const j = path.win32.join, nm = j(path.win32.dirname(file), 'node_modules');
  const exes = agente === 'claude' ? [j(nm, '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')]
    : [['x64', 'x86_64'], ['arm64', 'aarch64']].flatMap(([a, t]) => [j(nm, '@openai', 'codex', 'node_modules', '@openai', `codex-win32-${a}`), j(nm, '@openai', `codex-win32-${a}`), j(nm, '@openai', 'codex')]
      .flatMap((b) => [j(b, 'vendor', `${t}-pc-windows-msvc`, 'bin', 'codex.exe'), j(b, 'vendor', `${t}-pc-windows-msvc`, 'codex', 'codex.exe')]));
  const exe = exes.find(existe);
  if (exe) return { file: exe, antes: [] };
  const js = (agente === 'claude' ? [j(nm, '@anthropic-ai', 'claude-code', 'cli.js')] : [j(nm, '@openai', 'codex', 'bin', 'codex.js')]).find(existe);
  return js && node ? { file: node, antes: [js] } : null;
}

module.exports = { combinaCom, vezDe, PERGUNTA, ESPERA_PERMISSAO, MAX_PASSOS, mudarPasso, AGENTES, ID_SESSAO, tituloDe, nomeRamo, promptInicial, argumentos, configClaude, ehConferencia, perigoDe, podeSempre, fazendoDe, permissaoDe, aplicarSinal, permissaoRespondida, fechou, telaSemEspaco, perguntaConfianca, promptRecado, fraseDoTrama, arquivosDe, visivel, podeSerResultado, edita: (f) => EDITA.test(f), terminal: (f) => TERMINAL.test(f), recadoDePassagem, passou, programaDireto, SEGREDO, seRefaz, foiInterrompido, curto };
