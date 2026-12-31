// Ponte segura entre a interface e o processo principal (window.trama).
const { contextBridge, ipcRenderer, webUtils } = require('electron');
// Conta nova (beta 0.39): o que a página guardou no navegador interno também começa do zero.
try {
  if (ipcRenderer.sendSync('state:zerado')) {
    for (const k of Object.keys(window.localStorage)) if (/^trama[.:-]/.test(k) && k !== 'trama-tema') window.localStorage.removeItem(k);
  }
} catch { /* página sem armazenamento */ }

/** Ler e fotografar um site sai sem os logins da pessoa. Só a opção à parte os libera, e nunca o pedido, que pode vir da IA. */
const comOpcao = (req, o) => ({ ...req, comLogin: o?.comLogin === true, origem: String(o?.origem ?? '') });

contextBridge.exposeInMainWorld('trama', {
  desktop: true,
  platform: process.platform,
  win: { theme: (t, puro) => ipcRenderer.send('win:theme', t, !!puro) },
  // 0.40: o app avisa quando passa do limite de memória (a página põe conversas para dormir)
  memoria: {
    onAlta: (cb) => { const f = (_e, v) => cb(!!v); ipcRenderer.on('memoria:alta', f); return () => ipcRenderer.removeListener('memoria:alta', f); },
  },
  state: {
    load: () => ipcRenderer.sendSync('state:load'),
    save: (json) => ipcRenderer.send('state:save', json),
    saveNow: (json) => ipcRenderer.sendSync('state:saveNow', json),
  },
  // 0.41: chave pública de teste (vazia no app instalado)
  licencaChaveTeste: () => ipcRenderer.sendSync('licenca:chaveTeste'),
  saveFile: (name, bytes) => ipcRenderer.invoke('file:save', name, bytes),
  ai: {
    status: () => ipcRenderer.invoke('ai:status'),
    setKey: (provider, key) => ipcRenderer.invoke('ai:setKey', provider, key),
    models: (provider) => ipcRenderer.invoke('ai:models', provider),
    generate: (req) => ipcRenderer.invoke('ai:generate', req),
    chat: (req) => ipcRenderer.invoke('ai:chat', req),
    campos: (tipos) => ipcRenderer.invoke('ai:campos', tipos),
    abort: (id) => ipcRenderer.send('ai:chatAbort', id),
    onDelta: (cb) => {
      const h = (_e, id, d) => cb(id, d);
      ipcRenderer.on('ai:chatDelta', h);
      return () => ipcRenderer.removeListener('ai:chatDelta', h);
    },
  },
  backup: {
    list: () => ipcRenderer.invoke('backup:list'),
    now: () => ipcRenderer.invoke('backup:now'),
    restore: (file) => ipcRenderer.invoke('backup:restore', file),
  },
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    openData: () => ipcRenderer.invoke('app:openData'),
    exportFile: (name, content) => ipcRenderer.invoke('app:exportFile', name, content),
    importFile: (filters) => ipcRenderer.invoke('app:importFile', filters),
  },
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.invoke('update:install'),
    busy: (b) => ipcRenderer.send('update:busy', b),
    onStatus: (cb) => {
      const h = (_e, s) => cb(s);
      ipcRenderer.on('update:status', h);
      return () => ipcRenderer.removeListener('update:status', h);
    },
  },
  live: {
    read: (id, opts) => ipcRenderer.invoke('live:read', id, opts),
    find: (id, alvos) => ipcRenderer.invoke('live:find', id, alvos),
    scrollTo: (id, alvo) => ipcRenderer.invoke('live:scrollTo', id, alvo),
    at: (id, x, y) => ipcRenderer.invoke('live:at', id, x, y),
    check: (id, alvos) => ipcRenderer.invoke('live:check', id, alvos),
    click: (id, x, y) => ipcRenderer.invoke('live:click', id, x, y),
    mapa: (id) => ipcRenderer.invoke('live:mapa', id),
    ir: (id, url, opts) => ipcRenderer.invoke('live:ir', id, url, opts),
    arquivo: (file) => ipcRenderer.invoke('live:arquivo', file),
    pdf: (html) => ipcRenderer.invoke('manual:pdf', html),
    capture: (id) => ipcRenderer.invoke('live:capture', id),
    teclas: (id, ligar) => ipcRenderer.invoke('live:teclas', id, ligar),
    aoTeclar: (cb) => { const h = (_e, id, k) => cb(id, k); ipcRenderer.on('live:tecla', h); return () => ipcRenderer.removeListener('live:tecla', h); },
  },
  browser: {
    open: (url) => ipcRenderer.invoke('browser:open', url),
    external: (url) => ipcRenderer.invoke('browser:external', url),
    makeDefault: () => ipcRenderer.invoke('browser:makeDefault'),
    abas: () => ipcRenderer.invoke('browser:abas'),
    onAbas: (cb) => { const h = (_e, l) => cb(l); ipcRenderer.on('browser:abas', h); return () => ipcRenderer.removeListener('browser:abas', h); },
    ir: (id) => ipcRenderer.invoke('browser:ir', id),
    quadro: (ids) => ipcRenderer.invoke('browser:quadro', ids),
    sites: (lista) => ipcRenderer.send('browser:sites', lista),
    onPedeSites: (cb) => { const h = () => cb(); ipcRenderer.on('browser:pede-sites', h); return () => ipcRenderer.removeListener('browser:pede-sites', h); },
    pagina: (id, acao) => ipcRenderer.invoke('browser:pagina', id, acao),
    onPagina: (cb) => {
      const h = (_e, aviso) => cb(aviso);
      ipcRenderer.on('browser:pagina', h);
      return () => ipcRenderer.removeListener('browser:pagina', h);
    },
    read: (req, o) => ipcRenderer.invoke('browser:read', comOpcao(req, o)),
    onLive: (cb) => {
      const h = (_e, tabs, n) => ipcRenderer.send('browser:recibo', n, cb(tabs) || '');
      ipcRenderer.on('browser:live', h);
      return () => ipcRenderer.removeListener('browser:live', h);
    },
    capture: (req, o) => ipcRenderer.invoke('browser:capture', comOpcao(req, o)),
    onCaptured: (cb) => {
      const h = (_e, shot, n) => ipcRenderer.send('browser:recibo', n, cb(shot) || '');
      ipcRenderer.on('browser:captured', h);
      return () => ipcRenderer.removeListener('browser:captured', h);
    },
  },
  rec: {
    sources: () => ipcRenderer.invoke('rec:sources'),
    choose: (id) => ipcRenderer.invoke('rec:choose', id),
  },
  accounts: {
    onOpenCom: (cb) => {
      const h = (_e, id) => cb(id);
      ipcRenderer.on('com:open', h);
      return () => ipcRenderer.removeListener('com:open', h);
    },
    status: () => ipcRenderer.invoke('accounts:status'),
    connect: (id) => ipcRenderer.invoke('accounts:connect', id),
    disconnect: (id) => ipcRenderer.invoke('accounts:disconnect', id),
  },
  /** Modo desenvolvedor: lê telas, rotas, APIs e tabelas de uma pasta de código (só leitura). */
  proj: {
    pick: () => ipcRenderer.invoke('proj:pick'),
    scan: (root) => ipcRenderer.invoke('proj:scan', root),
    list: (root, dir) => ipcRenderer.invoke('proj:list', root, dir),
    read: (root, file) => ipcRenderer.invoke('proj:read', root, file),
    write: (root, file, texto, mtime) => ipcRenderer.invoke('proj:write', root, file, texto, mtime),
    search: (root, termo) => ipcRenderer.invoke('proj:search', root, termo),
    onde: (root, inteiro) => ipcRenderer.invoke('proj:onde', root, inteiro),
    git: (root) => ipcRenderer.invoke('proj:git', root),
    commit: (root, mensagem) => ipcRenderer.invoke('proj:commit', root, mensagem),
    push: (root) => ipcRenderer.invoke('proj:push', root),
    /** O que mudou no repositório da internet (0.46). Olhar não mexe no projeto; atualizar só com o clique da pessoa. */
    novidades: (root, forca) => ipcRenderer.invoke('proj:novidades', root, forca === true),
    atualizar: (root, novo, gravar) => ipcRenderer.invoke('proj:novidades-trazer', root, novo, gravar === true),
    prepararJuncao: (root, gravar) => ipcRenderer.invoke('proj:novidades-preparar', root, gravar === true),
    onNovidades: (cb) => { const h = (_e, x) => cb(x); ipcRenderer.on('proj:novidades', h); return () => ipcRenderer.removeListener('proj:novidades', h); },
    env: (root) => ipcRenderer.invoke('proj:env', root),
    run: (root) => ipcRenderer.invoke('proj:run', root),
    symbols: (root) => ipcRenderer.invoke('proj:symbols', root),
    rename: (root, de, para) => ipcRenderer.invoke('proj:rename', root, de, para),
    remove: (root, file) => ipcRenderer.invoke('proj:delete', root, file),
    diff: (root, file) => ipcRenderer.invoke('proj:diff', root, file),
    undo: (root, file) => ipcRenderer.invoke('proj:undo', root, file),
    points: (root) => ipcRenderer.invoke('proj:points', root),
    point: (root, nome) => ipcRenderer.invoke('proj:point', root, nome),
    restore: (root, id) => ipcRenderer.invoke('proj:restore', root, id),
    /** Por dentro: como o sistema funciona e, com um commit, o que mudou desde ele (só leitura). */
    sistema: (root, antes) => ipcRenderer.invoke('proj:sistema', root, antes),
    pararSistema: (root) => ipcRenderer.invoke('proj:sistema-parar', root),
    onSistema: (cb) => { const h = (_e, root, p) => cb(root, p); ipcRenderer.on('proj:sistema-andou', h); return () => ipcRenderer.removeListener('proj:sistema-andou', h); },
    /** Avisa quando o código do projeto que está na tela muda. Responde false se este computador não deixa acompanhar a pasta. */
    vigiar: (root) => ipcRenderer.invoke('proj:sistema-vigiar', root),
    desvigiar: (root) => ipcRenderer.invoke('proj:sistema-desvigiar', root),
    onMexeu: (cb) => { const h = (_e, root, n) => cb(root, n); ipcRenderer.on('proj:sistema-mexeu', h); return () => ipcRenderer.removeListener('proj:sistema-mexeu', h); },
    onVisual: (cb) => { const h = (_e, root, n) => cb(root, n); ipcRenderer.on('proj:sistema-visual', h); return () => ipcRenderer.removeListener('proj:sistema-visual', h); },
    onProgress: (cb) => { const h = (_e, root, p) => cb(root, p); ipcRenderer.on('proj:progress', h); return () => ipcRenderer.removeListener('proj:progress', h); },
  },
  /** Retratos das telas do projeto (0.43): a foto de cada tela, tirada por uma janela que ninguém vê. Só endereços deste computador. */
  debug: {
    estado: () => ipcRenderer.invoke('debug:estado'),
    config: (c) => ipcRenderer.invoke('debug:config', c),
    guardar: (s) => ipcRenderer.invoke('debug:guardar', s),
    apagar: (id) => ipcRenderer.invoke('debug:apagar', id),
    esvaziar: () => ipcRenderer.invoke('debug:esvaziar'),
    entrada: (id) => ipcRenderer.invoke('debug:entrada', id),
    entradaOlhar: (id, wc) => ipcRenderer.invoke('debug:entrada-olhar', id, wc),
    entrou: (id, wc) => ipcRenderer.invoke('debug:entrou', id, wc),
    porteiro: (id, usuario, senha) => ipcRenderer.invoke('debug:porteiro', id, usuario, senha),
    sair: (id) => ipcRenderer.invoke('debug:sair', id),
    comecar: (id, o) => ipcRenderer.invoke('debug:comecar', id, o),
    visitar: (vez, url, o) => ipcRenderer.invoke('debug:visitar', vez, url, o),
    parar: (vez) => ipcRenderer.invoke('debug:parar', vez),
    foto: (id, k, qual) => ipcRenderer.invoke('debug:foto', id, k, qual),
    resultado: (id) => ipcRenderer.invoke('debug:resultado', id),
    guardarResultado: (id, json, fotos) => ipcRenderer.invoke('debug:resultado-guardar', id, json, fotos),
    apiLer: (id, url, o) => ipcRenderer.invoke('debug:api-ler', id, url, o),
    apiParar: (id) => ipcRenderer.invoke('debug:api-parar', id),
    apiChave: (id, c) => ipcRenderer.invoke('debug:api-chave', id, c),
    apiChamar: (vez, o) => ipcRenderer.invoke('debug:api-chamar', vez, o),
  },
  /** APK Star: lê a ficha de um APK, instala no aparelho com o sim da pessoa e liga na tela de um app. */
  star: {
    estado: () => ipcRenderer.invoke('star:estado'),
    escolherApk: () => ipcRenderer.invoke('star:escolher'),
    arquivoSolto: (file) => { try { return webUtils.getPathForFile(file); } catch { return ''; } },
    lerApk: (caminho) => ipcRenderer.invoke('star:ler', caminho),
    aparelhos: () => ipcRenderer.invoke('star:aparelhos'),
    instalar: (token, serial) => ipcRenderer.invoke('star:instalar', token, serial),
    abrir: (serial, pacote) => ipcRenderer.invoke('star:abrir', serial, pacote),
    telas: (serial) => ipcRenderer.invoke('star:telas', serial),
    paginas: (onde) => ipcRenderer.invoke('star:paginas', onde),
    ligarTela: (onde) => ipcRenderer.invoke('star:ligar', onde),
    enviarTela: (sessao, metodo, params) => ipcRenderer.invoke('star:enviar', sessao, metodo, params),
    desligarTela: (sessao) => ipcRenderer.invoke('star:desligar', sessao),
    aoAviso: (cb) => { const h = (_e, a) => cb(a); ipcRenderer.on('star:aviso', h); return () => ipcRenderer.removeListener('star:aviso', h); },
  },
  retratos: {
    ver: (root) => ipcRenderer.invoke('telas:retratos', root),
    tirar: (root, itens, junta) => ipcRenderer.invoke('telas:retratar', root, itens, junta === true),
    parar: (root) => ipcRenderer.invoke('telas:retratos-parar', root),
    esquecer: (root) => ipcRenderer.invoke('telas:retratos-esquecer', root),
    onRetrato: (cb) => { const h = (_e, root, id, r) => cb(root, id, r); ipcRenderer.on('telas:retrato', h); return () => ipcRenderer.removeListener('telas:retrato', h); },
  },
  agente: {
    permitir: (root, acao, quem) => ipcRenderer.invoke('agente:permitir', root, acao, quem),
    lista: () => ipcRenderer.invoke('agente:lista'),
    revogar: (root) => ipcRenderer.invoke('agente:revogar', root),
  },
  nuvem: {
    status: () => ipcRenderer.invoke('nuvem:status'),
    setKey: (provedor, token) => ipcRenderer.invoke('nuvem:setKey', provedor, token),
    projetos: () => ipcRenderer.invoke('nuvem:projetos'),
    ambientes: (fonte) => ipcRenderer.invoke('nuvem:ambientes', fonte),
    rotas: (repo, ref) => ipcRenderer.invoke('nuvem:rotas', repo, ref),
    ramo: (repo, base, nome) => ipcRenderer.invoke('nuvem:ramo', repo, base, nome),
    pr: (repo, ramo) => ipcRenderer.invoke('nuvem:pr', repo, ramo),
    abrirPr: (repo, ramo, titulo) => ipcRenderer.invoke('nuvem:abrirPr', repo, ramo, titulo),
    juntar: (repo, numero) => ipcRenderer.invoke('nuvem:juntar', repo, numero),
    tabelas: (ref) => ipcRenderer.invoke('nuvem:sb:tabelas', ref),
    linhas: (ref, esquema, tabela, limite) => ipcRenderer.invoke('nuvem:sb:linhas', ref, esquema, tabela, limite),
    sql: (ref, sql, opts) => ipcRenderer.invoke('nuvem:sb:sql', ref, sql, opts),
  },
  dbg: {
    start: (root, file, pontos) => ipcRenderer.invoke('dbg:start', root, file, pontos),
    cmd: (id, cmd, arg) => ipcRenderer.invoke('dbg:cmd', id, cmd, arg),
    onEvent: (cb) => { const h = (_e, id, ev) => cb(id, ev); ipcRenderer.on('dbg:event', h); return () => ipcRenderer.removeListener('dbg:event', h); },
  },
  dev: {
    pick: () => ipcRenderer.invoke('dev:pick'),
    scan: (root) => ipcRenderer.invoke('dev:scan', root),
    open: (root, file) => ipcRenderer.invoke('dev:open', root, file),
    reveal: (root) => ipcRenderer.invoke('dev:reveal', root),
    watch: (root) => ipcRenderer.invoke('dev:watch', root),
    unwatch: (root) => ipcRenderer.invoke('dev:unwatch', root),
    git: (root) => ipcRenderer.invoke('dev:git', root),
    onChange: (cb) => {
      const h = (_e, root, ch) => cb(root, ch);
      ipcRenderer.on('dev:change', h);
      return () => ipcRenderer.removeListener('dev:change', h);
    },
  },
  term: {
    presets: () => ipcRenderer.invoke('term:presets'),
    start: (id, opts) => ipcRenderer.invoke('term:start', id, opts),
    attach: (id) => ipcRenderer.invoke('term:attach', id),
    write: (id, data) => ipcRenderer.send('term:write', id, data),
    resize: (id, cols, rows) => ipcRenderer.send('term:resize', id, cols, rows),
    stop: (id) => ipcRenderer.invoke('term:stop', id),
    rerun: (id) => ipcRenderer.invoke('term:rerun', id),
    clear: (id) => ipcRenderer.invoke('term:clear', id),
    onServer: (cb) => { const h = (_e, id, up) => cb(id, !!up); ipcRenderer.on('term:server', h); return () => ipcRenderer.removeListener('term:server', h); },
    onFail: (cb) => { const h = (_e, id, falhou) => cb(id, falhou !== false); ipcRenderer.on('term:fail', h); return () => ipcRenderer.removeListener('term:fail', h); },
    onData: (cb) => {
      const h = (_e, id, d) => cb(id, d);
      ipcRenderer.on('term:data', h);
      return () => ipcRenderer.removeListener('term:data', h);
    },
    onExit: (cb) => {
      const h = (_e, id, code) => cb(id, code);
      ipcRenderer.on('term:exit', h);
      return () => ipcRenderer.removeListener('term:exit', h);
    },
  },
  /** Pergunta no visual do trama (0.42.1): o principal pede, a tela mostra e responde. Só acusa o recebimento com a tela ouvindo. */
  pergunta: {
    onAbrir: (cb) => { const h = (_e, id, p) => { ipcRenderer.send('pergunta:vista', id); cb(id, p); }; ipcRenderer.on('pergunta:abrir', h); return () => ipcRenderer.removeListener('pergunta:abrir', h); },
    onFechar: (cb) => { const h = (_e, id) => cb(id); ipcRenderer.on('pergunta:fechar', h); return () => ipcRenderer.removeListener('pergunta:fechar', h); },
    responder: (id, sim) => ipcRenderer.send('pergunta:resposta', id, sim === true),
  },
  /** Frota (0.41): vários agentes ao mesmo tempo, cada um na sua cópia do projeto. */
  frota: {
    lista: () => ipcRenderer.invoke('frota:lista'),
    projeto: (root) => ipcRenderer.invoke('frota:projeto', root),
    preparar: (root) => ipcRenderer.invoke('frota:preparar', root),
    criar: (p) => ipcRenderer.invoke('frota:criar', p),
    mandar: (id, texto) => ipcRenderer.invoke('frota:mandar', id, texto),
    continuar: (id) => ipcRenderer.invoke('frota:continuar', id),
    passar: (id, agente, texto) => ipcRenderer.invoke('frota:passar', id, agente, texto),
    parar: (id) => ipcRenderer.invoke('frota:parar', id),
    responder: (id, pedido, r) => ipcRenderer.invoke('frota:responder', id, pedido, r),
    arquivos: (id) => ipcRenderer.invoke('frota:arquivos', id),
    diff: (id, arquivo) => ipcRenderer.invoke('frota:diff', id, arquivo),
    retrato: (id) => ipcRenderer.invoke('frota:retrato', id),
    conversa: (id) => ipcRenderer.invoke('frota:conversa', id),
    liberados: (raiz) => ipcRenderer.invoke('frota:liberados', raiz),
    tirarLiberado: (raiz, cmd) => ipcRenderer.invoke('frota:tirarLiberado', raiz, cmd),
    conferencia: (raiz) => ipcRenderer.invoke('frota:conferencia', raiz),
    ligarConserto: (raiz, ligado, cmds) => ipcRenderer.invoke('frota:ligarConserto', raiz, ligado, cmds),
    conferir: (id) => ipcRenderer.invoke('frota:conferir', id),
    consertar: (id) => ipcRenderer.invoke('frota:consertar', id),
    juntar: (id) => ipcRenderer.invoke('frota:juntar', id),
    acertar: (id) => ipcRenderer.invoke('frota:acertar', id),
    descartar: (id) => ipcRenderer.invoke('frota:descartar', id),
    pasta: (id) => ipcRenderer.invoke('frota:pasta', id),
    onMudou: (cb) => { const h = (_e, l) => cb(l); ipcRenderer.on('frota:mudou', h); return () => ipcRenderer.removeListener('frota:mudou', h); },
  },
  /** Conexões da IA (0.49): as ferramentas de fora que o chat e a Frota usam. Nenhuma chave e nenhum acesso voltam para a tela. */
  conexoes: {
    estado: () => ipcRenderer.invoke('conexoes:estado'),
    ligar: (id, o) => ipcRenderer.invoke('conexoes:ligar', id, o),
    cancelar: (id) => ipcRenderer.invoke('conexoes:cancelar', id),
    propria: (o) => ipcRenderer.invoke('conexoes:propria', o),
    nivel: (id, n) => ipcRenderer.invoke('conexoes:nivel', id, n),
    usa: (id, onde, sim) => ipcRenderer.invoke('conexoes:usa', id, onde, sim === true),
    tirar: (id) => ipcRenderer.invoke('conexoes:tirar', id),
    testar: (id) => ipcRenderer.invoke('conexoes:testar', id),
    usos: (id) => ipcRenderer.invoke('conexoes:usos', id),
    ferramentas: (id) => ipcRenderer.invoke('conexoes:ferramentas', id),
    onMudou: (cb) => { const h = (_e, x) => cb(x); ipcRenderer.on('conexoes:mudou', h); return () => ipcRenderer.removeListener('conexoes:mudou', h); },
  },
  /** Primeira abertura (0.41): os programas dos agentes neste computador. Vai só o nome do programa, nunca um comando. */
  preparo: {
    lista: (forcar) => ipcRenderer.invoke('preparo:lista', forcar),
    rodar: (id, acao) => ipcRenderer.invoke('preparo:rodar', id, acao),
    novidades: () => ipcRenderer.invoke('preparo:novidades'),
    atualizar: (ids) => ipcRenderer.invoke('preparo:atualizar', ids),
    parar: (id) => ipcRenderer.invoke('preparo:parar', id),
    site: (id) => ipcRenderer.invoke('preparo:site', id),
    onMudou: (cb) => { const h = (_e, x) => cb(x); ipcRenderer.on('preparo:mudou', h); return () => ipcRenderer.removeListener('preparo:mudou', h); },
  },
  /** Começar um projeto (0.41): clonar, criar do zero ou trazer vários de uma pasta. */
  comecar: {
    onde: () => ipcRenderer.invoke('comecar:onde'),
    trocar: () => ipcRenderer.invoke('comecar:trocar'),
    clonar: (endereco) => ipcRenderer.invoke('comecar:clonar', endereco),
    cancelar: () => ipcRenderer.invoke('comecar:cancelar'),
    estado: () => ipcRenderer.invoke('comecar:estado'),
    novo: (nome) => ipcRenderer.invoke('comecar:novo', nome),
    solto: () => ipcRenderer.invoke('comecar:solto'),
    varios: () => ipcRenderer.invoke('comecar:varios'),
    trazer: (roots) => ipcRenderer.invoke('comecar:trazer', roots),
    conhecidos: () => ipcRenderer.invoke('comecar:conhecidos'),
    onClone: (cb) => { const h = (_e, x) => cb(x); ipcRenderer.on('comecar:clone', h); return () => ipcRenderer.removeListener('comecar:clone', h); },
  },
  sessoes: {
    list: (root) => ipcRenderer.invoke('sessoes:list', root),
    read: (agente, id, root) => ipcRenderer.invoke('sessoes:read', agente, id, root),
    commits: (root, ramo) => ipcRenderer.invoke('sessoes:commits', root, ramo),
  },
  dados: {
    status: () => ipcRenderer.invoke('dados:status'),
    setKey: (p, v, conferir) => ipcRenderer.invoke('dados:setKey', p, v, conferir),
    contas: (p) => ipcRenderer.invoke('dados:contas', p),
    serie: (src) => ipcRenderer.invoke('dados:serie', src),
    liberarPlanilha: (url) => ipcRenderer.invoke('dados:liberarPlanilha', url),
    clickupTabela: (id) => ipcRenderer.invoke('dados:clickupTabela', id),
    crmTabela: (p) => ipcRenderer.invoke('dados:crmTabela', p),
    clickupStatus: (task, status) => ipcRenderer.invoke('dados:clickupStatus', task, status),
    clickupCriar: (list, name) => ipcRenderer.invoke('dados:clickupCriar', list, name),
  },
  sso: {
    config: () => ipcRenderer.invoke('sso:config'),
    salvar: (cfg, segredo) => ipcRenderer.invoke('sso:salvar', cfg, segredo),
    remover: () => ipcRenderer.invoke('sso:remover'),
    testar: (cfg) => ipcRenderer.invoke('sso:testar', cfg),
    entrar: () => ipcRenderer.invoke('sso:entrar'),
    cancelar: () => ipcRenderer.invoke('sso:cancelar'),
  },
  rede: {
    status: () => ipcRenderer.invoke('rede:status'),
    salvarAcesso: (endereco, id, segredo) => ipcRenderer.invoke('rede:salvarAcesso', endereco, id, segredo),
    removerAcesso: (host) => ipcRenderer.invoke('rede:removerAcesso', host),
    testar: (endereco) => ipcRenderer.invoke('rede:testar', endereco),
  },
  n8n: {
    status: () => ipcRenderer.invoke('n8n:status'),
    setKey: (url, key, conferir) => ipcRenderer.invoke('n8n:setKey', url, key, conferir),
    workflows: () => ipcRenderer.invoke('n8n:workflows'),
    workflow: (id) => ipcRenderer.invoke('n8n:workflow', id),
    save: (wf, id) => ipcRenderer.invoke('n8n:save', wf, id),
    activate: (id, on) => ipcRenderer.invoke('n8n:activate', id, on),
    executions: (id, limit) => ipcRenderer.invoke('n8n:executions', id, limit),
    run: (path, payload, test) => ipcRenderer.invoke('n8n:run', path, payload, test),
  },
  notion: {
    status: () => ipcRenderer.invoke('notion:status'),
    setToken: (t, conferir) => ipcRenderer.invoke('notion:setToken', t, conferir),
    databases: () => ipcRenderer.invoke('notion:databases'),
    query: (id) => ipcRenderer.invoke('notion:query', id),
  },
  github: {
    status: () => ipcRenderer.invoke('github:status'),
    setToken: (t, conferir) => ipcRenderer.invoke('github:setToken', t, conferir),
    prs: (owner, repo) => ipcRenderer.invoke('github:prs', owner, repo),
    files: (owner, repo, n) => ipcRenderer.invoke('github:files', owner, repo, n),
    runs: (owner, repo) => ipcRenderer.invoke('github:runs', owner, repo),
    branches: (owner, repo) => ipcRenderer.invoke('github:branches', owner, repo),
  },
  agents: {
    status: (forcar) => ipcRenderer.invoke('agents:status', !!forcar),
    escolher: (id) => ipcRenderer.invoke('agents:escolher', id),
    install: (id) => ipcRenderer.invoke('agents:install', id),
    login: (id) => ipcRenderer.invoke('agents:login', id),
    run: (req) => ipcRenderer.invoke('agents:run', req),
    limites: () => ipcRenderer.invoke('agents:limites'),
    abort: (id) => ipcRenderer.send('agents:abort', id),
    onDelta: (cb) => {
      const h = (_e, id, d) => cb(id, d);
      ipcRenderer.on('agents:delta', h);
      return () => ipcRenderer.removeListener('agents:delta', h);
    },
    onGasto: (cb) => {
      const h = (_e, id, uso, segue) => cb(id, uso, !!segue);
      ipcRenderer.on('agents:gasto', h);
      return () => ipcRenderer.removeListener('agents:gasto', h);
    },
    mcpList: () => ipcRenderer.invoke('agents:mcpList'),
    mcpSave: (list) => ipcRenderer.invoke('agents:mcpSave', list),
  },
  mcp: {
    installClaudeDesktop: () => ipcRenderer.invoke('mcp:installClaudeDesktop'),
    onCall: (cb) => {
      const h = async (_e, id, tool, args, novelo, quem) => {
        try { ipcRenderer.send('mcp:reply', id, true, await cb(tool, args, novelo || '', quem || '')); } catch (err) { ipcRenderer.send('mcp:reply', id, false, String(err?.message ?? err)); }
      };
      ipcRenderer.on('mcp:call', h);
      return () => ipcRenderer.removeListener('mcp:call', h);
    },
  },
});
