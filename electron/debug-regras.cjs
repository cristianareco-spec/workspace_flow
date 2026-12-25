/**
 * As travas do Debug (0.44). O trama abre as telas de um sistema para procurar problemas, e só olha: não clica, não
 * preenche, não apaga. Aqui está o que ele pode abrir, que pedido da tela passa durante a visita e o que é escondido antes de
 * qualquer texto sair do motor. Regras puras, sem Electron: quem usa é electron/debug.cjs, e o teste é
 * tests/debug-regras-0.44.mjs. O que faz um endereço agir em vez de mostrar está em electron/acoes.cjs.
 */
const { oQueFaz, pedidoSai, pedidoAge, DESENHO } = require('./acoes.cjs');
const MAX_TEXTO = 600, MAX_URL = 2000, MAX_LISTA = 100, LIMITE = 60, LIMITE_MAX = 120, MAX_CORPO = 200_000;
const sem = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const decodifica = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const urlDe = (u) => { try { return new URL(String(u)); } catch { return null; } };

/* ---------- que endereço pode ser aberto ---------- */
const ARQUIVO = /\.(pdf|zip|rar|csv|xlsx?|docx?|pptx?|png|jpe?g|gif|svg|mp4|mp3|exe|dmg|apk)$/i;
/** '' quando pode. `fora`: não é deste sistema. `sair`: tiraria a pessoa da conta. `acao`: parece apagar, aprovar, enviar ou baixar. `pasta`: o sistema mora nela (`pastaDe`), e o resto do endereço é de outro. */
function podeAbrir(url, origem, pasta = '') {
  const u = urlDe(url);
  if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password || u.origin !== origem || u.href.length > MAX_URL) return 'fora';
  if (pasta && !`${u.pathname}/`.toLowerCase().startsWith(`${pasta}/`.toLowerCase())) return 'fora';
  return oQueFaz(u) || (ARQUIVO.test(u.pathname) ? 'acao' : '');
}

/* ---------- que pedido da tela passa durante a visita ---------- */
/** Contadores de visita e de erro: a passada do trama não pode entrar nas métricas do sistema. */
const METRICA_HOST = /(^|\.)(google-analytics\.com|analytics\.google\.com|googletagmanager\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|clarity\.ms|hotjar\.(com|io)|segment\.(io|com)|mixpanel\.com|amplitude\.com|posthog\.com|sentry\.io|datadoghq\.(com|eu)|browser-intake-[\w-]+\.com|nr-data\.net|newrelic\.com|fullstory\.com|logrocket\.(io|com)|smartlook\.com|plausible\.io|heapanalytics\.com|rudderstack\.com|bat\.bing\.com|analytics\.tiktok\.com|px\.ads\.linkedin\.com|cloudflareinsights\.com)$/;
const METRICA_CAMINHO = /^\/(_vercel\/(insights|speed-insights)|cdn-cgi\/rum)(\/|$)/;
/** O programa do medidor pode vir: sem ele, a tela que o chama quebraria por nossa causa. O que ele conta é que não sai. */
const PROGRAMA_METRICA = /\.js$|^\/(gtag\/js|gtm\.js|tag\/[\w-]+)$/;
const metrica = (u, tipo) => tipo === 'ping' || tipo === 'cspReport' || METRICA_HOST.test(u.hostname) || METRICA_CAMINHO.test(u.pathname) || (/(^|\.)facebook\.com$/.test(u.hostname) && /^\/tr(\/|$)/.test(u.pathname));
/** O programa e o estilo da página: um arquivo chamado logout.js é só código, e não encerra nada. Sem jeito de arquivo, uma imagem é um pedido como outro (<img src="/logout">). */
const PARADO = new Set(['script', 'stylesheet', 'image', 'font', 'media', 'webSocket']), PROGRAMA = /\.(?:[mc]?js|tsx?|jsx|vue|svelte|s[ac]ss|less|json|wasm)$/i;
const lugar = (h) => { const p = h.split('.'); return p.slice(p.length > 2 && /^(com|net|org|gov|edu|co)$/.test(p.at(-2)) ? -3 : -2).join('.'); };
/** Um arquivo de verdade, ou uma peça buscada em outro site: não mexe no sistema da pessoa. */
const parado = (u, tipo, origem) => DESENHO.test(u.pathname) || (PARADO.has(tipo) && (PROGRAMA.test(u.pathname) || (!!origem && lugar(u.hostname) !== lugar(urlDe(origem)?.hostname ?? ''))));

// As palavras de um POST que só lê. As primeiras bastam. As de `LE_SOLTO` também são nome de coisa ("/tarefas/4/check" marca a
// tarefa como feita): só valem quando o pedido não aponta para um registro, nem para um aviso que seria dado como lido.
const LE = new Set('search busca buscar pesquisa pesquisar consult consulta consultar query list lista listar listagem find filter filtro filtrar get obter fetch load carregar grid datatable paginate paged pagina lookup autocomplete suggest sugerir whoami exists health'.split(' '));
const LE_SOLTO = new Set('report reports relatorio relatorios count contar stats read ler ver visualizar check preview previa calculate calcular simulate simular ping'.split(' ')), CONTA = /^(notifica\w*|mensag\w*|messages?|avisos?|alert\w*|inbox|chats?|conversas?|convers\w*|posts?|feed|stor(y|ies)|visit\w*|views?|visualizac\w*|acessos?|access|hits?|cli(ck|que)s?|tasks?|tarefas?|todos?|checklists?)$/;
const GRAVA = new Set('create criar insert inserir add adicionar incluir novo nova new update atualizar edit editar alterar save salvar gravar put set delete deletar excluir apagar remove remover cancel cancelar approve aprovar reject reprovar rejeitar send enviar pay pagar checkout charge cobrar refund estornar upload import importar sync sincronizar publish publicar register registrar cadastrar signup mark marcar toggle assign atribuir confirm confirmar submit finish finalizar close fechar open abrir start iniciar stop parar reset resetar zerar limpar clear generate gerar execute executar run rodar process processar transfer transferir invite convidar notify notificar'.split(' '));
/** Renovar a entrada ou combinar a conexão: sem isto, a tela perde a sessão no meio da visita. */
const RENOVA = /^(token|refresh[-_]?token|userinfo|introspect|negotiate|csrf|csrf[-_]?token|accounts:lookup)$/, RENOVA_ENTRADA = new Set('refresh renew renovar validate validar verify verificar check status ping keepalive alive extend'.split(' ')), DA_ENTRADA = new Set('api rest v public app auth oauth sso oidc token tokens jwt session sessions sessao sessoes login user users usuario usuarios account accounts conta identity connect me keep'.split(' '));
const palavras = (caminho) => decodifica(caminho).split('/').flatMap((p) => p.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-zÀ-ÿ0-9]+/)).map(sem).filter(Boolean);

/** O que um pedido GraphQL faz: `le`, `grava` ou '' quando não dá para saber. */
function graphql(corpo) {
  if (typeof corpo !== 'string' || !corpo || corpo.length > MAX_CORPO) return '';
  let j; try { j = JSON.parse(corpo); } catch { return ''; }
  const lote = Array.isArray(j) ? j : [j]; if (!lote.length || lote.length > 100) return '';
  let le = true;
  for (const x of lote) {
    if (typeof x?.query === 'string') {
      // fora de comentário e de texto, uma mudança no primeiro nível é uma gravação, qualquer que seja o nome pedido
      const q = x.query.replace(/"""[\s\S]*?"""|"(?:[^"\\\n]|\\.)*"/g, '""').replace(/#[^\n\r]*/g, ''); let nivel = 0, achou = false;
      for (const m of q.matchAll(/[{}]|\b(query|mutation|subscription|fragment)\b/g)) { if (m[0] === '{') { if (!nivel++) achou = true; } else if (m[0] === '}') nivel--; else if (!nivel && m[0] === 'mutation') return 'grava'; }
      if (!achou) le = false;
    } else {
      // consulta guardada no servidor: só o nome chega aqui
      const p = palavras(String(x?.operationName ?? '')); if (p.some((w) => GRAVA.has(w))) return 'grava'; if (!p.some((w) => LE.has(w))) le = false;
    }
  }
  return le ? 'le' : '';
}
/** Um pedaço do caminho que aponta para um registro: número, código ("PED-1041"), data, e-mail, CPF. */
const REGISTRO = /^\d+$|^[0-9a-f]{8}-[0-9a-f-]{20,}$|^[0-9a-f]{16,}$|^\d{4}-\d{2}(-\d{2})?$|^[a-z]{1,4}-\d{3,}$|^\d[\d.-]{10,}$|\w(@|%40)\w/i, CODIGO = /^[A-Z]{1,4}\d{3,}$/;
/** O nome de um pedido, sem número nem código: "POST /api/clientes/:id". De outro endereço, leva o endereço na frente. */
function rotuloPedido(metodo, url, origem) {
  const u = urlDe(url); if (!u) return '';
  const p = u.pathname.slice(0, MAX_URL).split('/').map((s) => (REGISTRO.test(s) || CODIGO.test(s) || (/\d/.test(s) && s.length > 14) ? ':id' : s)).join('/');
  return `${String(metodo).toUpperCase()} ${origem && u.origin !== origem ? u.host : ''}${p}`.slice(0, 200);
}
/**
 * O pedido da tela passa ('') ou fica segurado? `grava`: mudaria alguma coisa no sistema. `sair`: encerraria a sessão.
 * `metrica`: contaria a visita do trama. `liberados`: o que a pessoa disse que só lê. `estrito` (produção): o POST que parece
 * consulta também espera a palavra dela.
 */
function decide({ metodo, url, corpo, tipo = '', liberados = [], estrito = false, origem }) {
  const u = urlDe(url), m = String(metodo || 'GET').toUpperCase();
  if (u && /^wss?:$/.test(u.protocol)) return metrica(u, tipo) ? 'metrica' : ''; // a conversa ao vivo do sistema passa: sem ela, a tela não funciona
  if (!u || !/^https?:$/.test(u.protocol)) return ''; // data: e blob: não saem daqui
  const quieto = parado(u, tipo, origem);
  if (!quieto && pedidoSai(u)) return 'sair';
  if (metrica(u, tipo)) return tipo === 'script' && m === 'GET' && PROGRAMA_METRICA.test(u.pathname) ? '' : 'metrica';
  if (m === 'OPTIONS' || liberados.includes(rotuloPedido(m, url, origem))) return '';
  // o que a página abre já passou por `podeAbrir`. O que ela pede por baixo também pode apagar com um simples GET
  if (m === 'GET' || m === 'HEAD') return !quieto && tipo !== 'mainFrame' && pedidoAge(u) ? 'grava' : '';
  if (m !== 'POST' || u.pathname.length > MAX_URL) return 'grava';
  if (/(^|\/)(graphql|gql)(\/|$)/i.test(u.pathname)) return graphql(corpo) === 'le' ? '' : 'grava';
  if (u.hostname === 'firestore.googleapis.com') return /(\/Listen\/channel|:(runQuery|runAggregationQuery|batchGet|listCollectionIds|partitionQuery))$/.test(u.pathname) ? '' : 'grava';
  const p = palavras(u.pathname), fim = p.at(-1) ?? '', registro = /:id(\/|$)/.test(rotuloPedido(m, url, origem));
  if (/^\/__(next|vite)/.test(u.pathname) || (!registro && (RENOVA.test(sem(u.pathname.split('/').filter(Boolean).pop() ?? '')) || (RENOVA_ENTRADA.has(fim) && p.every((w) => RENOVA_ENTRADA.has(w) || DA_ENTRADA.has(w) || /^\d+$/.test(w)))))) return '';
  if (estrito || p.some((w) => GRAVA.has(w)) || fim === 'store') return 'grava';
  return p.some((w) => LE.has(w)) || fim === 'me' || (!registro && p.some((w) => LE_SOLTO.has(w)) && !p.some((w) => CONTA.test(w))) ? '' : 'grava';
}

/* ---------- o que é escondido ---------- */
// Tudo aqui lê texto que uma página escreveu. Cada conta anda uma vez pelo texto, sem voltar atrás: "eyJ-" repetido cem mil
// vezes não pode segurar o trama. Por isso a credencial é o pedaço inteiro, e não as três partes dela.
const MAX_LIDO = 8000, JWT = /\beyJ[\w.-]{8,}/g, SEGREDO = /token|senha|pass(word|wd)?$|pwd|secret|segredo|api[-_]?key|^key$|chave|^code$|^state$|session|^sid$|auth|jwt|assinatura|signature|^sig$|credential|^cpf$|e-?mail/i;
const aleatorio = (s) => s.length >= 32 && /\d/.test(s) && /[a-z]/i.test(s) && /^[\w.~+/=-]+$/.test(s);
/** Um pedaço de endereço que fala de uma pessoa (e-mail, CPF, telefone, cartão) ou que é uma credencial. */
const pessoal = (v) => { const t = decodifica(v.slice(0, 400)); return /eyJ[\w-]{8}/.test(t) || esconde(t) !== t; };
const semDono = (caminho) => caminho.split('/').map((s) => ((s.length >= 40 && aleatorio(s) && !/^[0-9a-f-]+$/i.test(s) && !/\.[a-z0-9]{1,5}$/i.test(s)) || pessoal(s) ? '•••' : s)).join('/');
/** O que não coube leva "…": pela metade, o endereço não serve para pedir de novo. */
const corta = (s, n) => (s.length > n ? `${s.slice(0, n).replace(/(%[0-9a-f]{0,2}){1,12}$/i, '')}…` : s);
/** Os valores que ficam, ficam como vieram, letra por letra: é com este endereço que se pede de novo. "a%2Bb" e "a+b" são buscas diferentes. */
const semValor = (busca) => {
  const l = busca.replace(/^\?/, '').split('&').filter(Boolean), abre = (s) => decodifica(s.replace(/\+/g, ' ')), some = (v) => aleatorio(v) || pessoal(v);
  const q = l.slice(0, 20).map((p) => { const i = p.indexOf('='), k = i < 0 ? p : p.slice(0, i), v = i < 0 ? '' : p.slice(i + 1); if (!v) return some(abre(k)) ? '•••' : corta(p, 120); return `${corta(k, 80)}=${SEGREDO.test(abre(k)) || some(abre(v)) ? '•••' : corta(v, 120)}`; });
  return l.length ? `?${q.join('&')}${l.length > 20 ? '&…' : ''}` : '';
};
/** O endereço sem usuário, senha, token, código de entrada nem dado de pessoa. Depois do "#", onde muito sistema troca de tela, vale a mesma limpeza. */
function limpaUrl(url) {
  const u = urlDe(String(url ?? '').slice(0, MAX_LIDO)); if (!u) return '';
  const r = /^#(!?)(\/[^?]*)(\?.*)?$/.exec(u.hash);
  const h = r ? corta(`#${r[1]}${semDono(r[2])}${semValor(r[3] ?? '')}`, 200) : u.hash && (/[=&]/.test(u.hash) || aleatorio(u.hash.slice(1)) || pessoal(u.hash) ? '#•••' : corta(u.hash, 60));
  return corta(`${u.origin === 'null' ? u.protocol : u.origin}${semDono(u.pathname)}${semValor(u.search)}${h}`, 400);
}
const digitos = (s) => s.replace(/\D/g, '');
const cpf = (s) => { const d = digitos(s); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false; const dv = (n) => { let t = 0; for (let i = 0; i < n; i++) t += Number(d[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; }; return dv(9) === Number(d[9]) && dv(10) === Number(d[10]); };
const cartao = (s) => { const d = digitos(s); if (d.length < 13 || d.length > 19 || !/^[3-6]/.test(d)) return false; let t = 0; for (let i = 0; i < d.length; i++) { let x = Number(d[d.length - 1 - i]); if (i % 2) { x *= 2; if (x > 9) x -= 9; } t += x; } return t % 10 === 0; };
/** O texto com o dado de pessoa e a credencial trocados por "•••". */
function esconde(t) {
  let s = t.replace(JWT, '•••').replace(/\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, '$1 •••');
  for (const [, re] of CHAVES) s = s.replace(re, '•••');
  return s.replace(/[\w.%+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,4}/g, '•••@•••')
    .replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '•••').replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '•••')
    .replace(/\b\d{11}\b/g, (m) => (cpf(m) ? '•••' : m)).replace(/\b\d(?:[ -]?\d){12,18}\b/g, (m) => (cartao(m) ? '•••' : m))
    .replace(/(?:\+55\s?)?\(\d{2}\)\s?9?\d{4}[- ]\d{4}\b|\+55\s?\d{2}\s?9?\d{4}[- ]?\d{4}\b|\b\d{2}\s9\d{4}-\d{4}\b/g, '•••');
}
/** Texto que veio da página, sem dado de pessoa nem credencial. Vale para o que vai à IA, à tarefa e ao arquivo. */
function limpaTexto(t, max = MAX_TEXTO) {
  const s = esconde(String(t ?? '').slice(0, max * 4));
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/* ---------- chave secreta à mostra ---------- */
// Chaves que dão poder sobre a conta de um serviço. As públicas (pk_live_, anon do Supabase, AIza do Google) são feitas para
// aparecer no navegador, e não entram. Toda contagem tem teto: um pedaço de milhões de letras estoura a memória da busca.
const CHAVES = [
  ['Stripe (secreta)', /\b[sr]k_live_[0-9A-Za-z]{16,600}/g], ['Stripe (secreta, de teste)', /\b[sr]k_test_[0-9A-Za-z]{16,600}/g],
  ['AWS', /\bAKIA[0-9A-Z]{16}\b/g], ['Supabase (secreta)', /\bsb_secret_[\w-]{20,600}/g],
  ['Anthropic', /\bsk-ant-[\w-]{30,600}/g], ['OpenAI', /\bsk-(?:proj-|svcacct-)[\w-]{30,600}|\bsk-[0-9A-Za-z]{40,600}/g],
  ['GitHub', /\bgh[pousr]_[0-9A-Za-z]{30,600}|\bgithub_pat_\w{30,600}/g], ['Slack', /\bxox[abprs]-[\w-]{12,600}/g], ['SendGrid', /\bSG\.[\w-]{16,600}\.[\w-]{16,600}/g],
  ['Asaas', /\$aact_[\w:+/=-]{20,600}/g], ['Mercado Pago (secreta)', /\bAPP_USR-\d{10,600}-\d{6}-[0-9a-f]{20,600}-\d+/g],
  ['Chave privada', /-----BEGIN [A-Z ]{0,20}PRIVATE KEY-----(?:\\r|\\n|\s){0,4}[A-Za-z0-9+/=]{6,600}/g],
  ['Banco de dados com senha', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s"'`:/@<>${}]{1,80}:[^\s"'`/@<>${}]{3,120}@[\w.-]+/g],
];
/** As chaves secretas escritas neste texto. O aviso leva só o começo de cada uma. */
function chavesExpostas(texto) {
  const t = String(texto ?? ''), out = new Map(), poe = (tipo, valor, n = 8) => { const k = `${tipo}\n${valor}`; if (!out.has(k) && out.size < 10) out.set(k, { tipo, comeco: `${valor.slice(0, n)}•••` }); };
  for (const [tipo, re] of CHAVES) for (const m of t.matchAll(re)) poe(tipo, m[0], tipo.startsWith('Banco') ? m[0].indexOf('://') + 3 : tipo === 'Chave privada' ? 11 : 8);
  // a chave do Supabase que ignora as permissões tem a mesma cara da pública: só o conteúdo dela diz qual é
  let vistos = 0;
  for (const m of t.matchAll(/\beyJ[\w.-]{20,8000}/g)) { if (++vistos > 200) break; try { if (JSON.parse(Buffer.from(m[0].split('.')[1], 'base64url').toString('utf8'))?.role === 'service_role') poe('Supabase (service_role)', m[0], 6); } catch { /* não é um JWT de verdade */ } }
  return [...out.values()];
}

/* ---------- é o de verdade? ---------- */
const DE_TESTE = /^(staging|stage|stg|homolog|homologa|homologacao|hml|hmg|hom|dev|develop|development|test|teste|testes|testing|qa|uat|sandbox|preview|previa|demo|canary|local)\d*$/;
/** `maquina`: este computador. `teste`: parece staging, homologação ou rede de dentro. Na dúvida, `producao`: é o de verdade. */
function ambienteDe(url) {
  const u = urlDe(url); if (!u || !/^https?:$/.test(u.protocol)) return '';
  const h = u.hostname.toLowerCase();
  if (/^(([a-z0-9-]+\.)*localhost|127(\.\d{1,3}){3}|\[::1\])$/.test(h)) return 'maquina';
  if (/^(10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}|169\.254(\.\d{1,3}){2})$/.test(h) || /\.(local|test|internal|lan|corp|home|intranet)$/.test(h) || (!h.includes('.') && !h.startsWith('['))) return 'teste';
  if (/-git-.+\.vercel\.app$/.test(h)) return 'teste';
  return h.split('.').slice(0, -1).join('.').split(/[.-]/).some((p) => DE_TESTE.test(p)) ? 'teste' : 'producao';
}
/** O endereço que a pessoa escreveu pode levar ao mesmo lugar com https ou www. Perder o cadeado, trocar de porta ou de nome já é outro lugar. */
function mesmaCasa(a, b) {
  const x = urlDe(a), y = urlDe(b), nome = (u) => u.hostname.replace(/^www\./, '');
  return !!x && !!y && nome(x) === nome(y) && x.port === y.port && (y.protocol === 'https:' || (y.protocol === 'http:' && x.protocol === 'http:'));
}
/** Onde roda um endereço que a pessoa colou ou guardou: o do sistema e o da API são como ela disse. Na dúvida, é o de verdade. */
function ondeRoda(s, url) {
  const u = urlDe(url), casa = (x) => !!u && !!x && urlDe(x)?.origin === u.origin;
  return casa(s?.url) || casa(s?.casa) ? s.ambiente : casa(s?.api?.base) ? s.api.ambiente : ambienteDe(url) || 'producao';
}
/**
 * A pasta de um sistema de teste que mora no endereço de verdade ("loja.com.br/homolog/", ao lado de "/producao/"): o Debug não
 * sai dela. Vazio quando o endereço inteiro é do sistema. A mesma conta existe na tela (src/data/debug/sistema.ts).
 */
function pastaDe(s) {
  const u = urlDe(s?.url); if (!u || s.ambiente !== 'teste' || ambienteDe(u.href) !== 'producao') return '';
  const p = u.pathname.split('/'), i = p.findIndex((x) => DE_TESTE.test(x.toLowerCase())); return i < 0 ? '' : p.slice(0, i + 1).join('/');
}
/** Quem pede usuário e senha é mesmo a porta deste sistema? O endereço inteiro conta: `http://` no lugar de `https://` mandaria a senha às claras. */
function daPorta({ host, port, isProxy } = {}, url, origem) {
  const u = urlDe(url); if (isProxy || !u || !mesmaCasa(origem, url)) return false;
  return String(host).replace(/^\[|\]$/g, '') === u.hostname.replace(/^\[|\]$/g, '') && Number(port) === Number(u.port || (u.protocol === 'https:' ? 443 : 80));
}

/* ---------- o que a tela pede é conferido aqui ---------- */
/** A API ligada a um sistema: onde ela atende, e como ela reconhece a pessoa. A chave em si não passa por aqui: mora no cofre. */
function limpaApi(a) {
  const u = urlDe(a?.base); if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash || u.href.length > 400) throw new Error('Este endereço de API não serve. Use um que comece com http:// ou https://, sem usuário, senha nem nada depois de "?".');
  const visto = ambienteDe(u.href), chave = a.entrada === 'chave', nome = String(a.cabecalho ?? '');
  return { base: u.href.replace(/\/+$/, ''), ambiente: visto === 'maquina' ? 'maquina' : a.ambiente === 'teste' || a.ambiente === 'producao' ? a.ambiente : visto, entrada: chave ? 'chave' : 'telas', ...(chave && /^[A-Za-z0-9-]{1,60}$/.test(nome) ? { cabecalho: nome } : {}), ...(typeof a.onde === 'string' && a.onde ? { onde: limpaTexto(/^https?:/i.test(a.onde) ? limpaUrl(a.onde) : a.onde, 300) } : {}) };
}
/** Um sistema como o motor aceita. O que não é esperado não entra. */
function limpaSistema(s) {
  const id = String(s?.id ?? ''); if (!/^[a-z0-9-]{1,40}$/i.test(id)) throw new Error('Sistema inválido.');
  const u = urlDe(s?.url); if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password || u.href.length > MAX_URL) throw new Error('Este endereço não serve. Use um que comece com http:// ou https://, sem usuário nem senha.');
  const visto = ambienteDe(u.href), n = Number(s?.limite), casa = typeof s?.casa === 'string' && mesmaCasa(u.href, s.casa) ? urlDe(s.casa).origin : u.origin;
  return {
    id, nome: String(s?.nome ?? '').trim().slice(0, 60) || u.host, url: u.href,
    ambiente: visto === 'maquina' ? 'maquina' : s?.ambiente === 'teste' || s?.ambiente === 'producao' ? s.ambiente : visto,
    liberados: (Array.isArray(s?.liberados) ? s.liberados : []).filter((x) => typeof x === 'string' && x.length <= 200 && /^[A-Z]+ \S+$/.test(x)).slice(0, MAX_LISTA),
    limite: Number.isFinite(n) && n > 0 ? Math.min(LIMITE_MAX, Math.max(5, Math.round(n))) : LIMITE, lembrar: s?.lembrar === true,
    ...(typeof s?.root === 'string' && s.root && s.root.length <= 600 ? { root: s.root } : {}), ...(s?.api ? { api: limpaApi(s.api) } : {}), ...(casa !== u.origin ? { casa } : {}),
  };
}

module.exports = { podeAbrir, decide, rotuloPedido, limpaUrl, limpaTexto, chavesExpostas, ambienteDe, mesmaCasa, ondeRoda, pastaDe, daPorta, limpaSistema, limpaApi, graphql, LIMITE, LIMITE_MAX, MAX_TEXTO, MAX_CORPO };
