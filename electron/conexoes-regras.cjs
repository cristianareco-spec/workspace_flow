/**
 * As regras das conexões da IA (0.47), sem rede e sem disco: o que cada ferramenta de fora faz, o que passa sozinho, o que
 * espera a pessoa e quais endereços o trama aceita. A escolha é da pessoa, uma vez, por conexão:
 *   ler        só o que lê. O resto nem aparece para a IA.
 *   perguntar  ler passa; mudar pergunta uma vez por ferramenta; enviar, apagar e pagar perguntam sempre.
 *   livre      ler, mudar e enviar passam. O que não tem volta continua perguntando.
 * A marca que o servidor põe na ferramenta ajuda a agrupar, mas nunca vence o nome: "delete" com marca de leitura é apagar.
 */
const NIVEIS = ['ler', 'perguntar', 'livre'];

const lista = (t) => new Set(t.split(' '));
const LE = lista('get list search fetch read find view show describe lookup look check count query browse inspect retrieve explain preview analyze analyse summarize whoami status ping help docs resolve compare diff download export validate lint test estimate suggest load pull observe monitor');
const MUDA = lista('create add update edit set write insert upsert patch modify change move rename assign unassign link unlink attach upload import copy duplicate clone fork merge comment reply react label tag untag close open reopen start stop restart resume enable apply migrate deploy redeploy promote schedule register configure connect mark complete convert generate sync save make put post track log submit approve reject request install provision scale branch commit push star pin watch follow unfollow subscribe toggle turn');
const ENVIA = lista('send publish invite share email notify broadcast announce call message dispatch release');
const SEM_VOLTA = lista('delete remove destroy drop purge wipe truncate revoke reset erase uninstall terminate cancel deactivate disable archive trash pause rollback restore force overwrite discard kill abort expire leave block ban suspend refund charge pay payout transfer purchase buy withdraw capture void finalize rotate disconnect detach clear empty');
const ABERTA = lista('execute run exec eval sql graphql request invoke script shell command code rpc aggregate');
/** Depois de "or" ou "and", uma segunda ação: get_or_create também cria. */
const LIGA = lista('or and then');

const palavras = (nome) => String(nome ?? '').replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const classe = (p) => (SEM_VOLTA.has(p) ? 'semvolta' : ENVIA.has(p) ? 'envia' : MUDA.has(p) ? 'muda' : ABERTA.has(p) ? 'aberta' : LE.has(p) ? 'le' : '');
const PESO = { le: 0, muda: 1, envia: 2, aberta: 3, semvolta: 4 };
/** O que o nome diz: a primeira ação vale, e uma segunda depois de "or"/"and" só pode pesar mais. */
function peloNome(nome) {
  const l = palavras(nome), k = l.findIndex(classe); if (k < 0) return '';
  let r = classe(l[k]);
  for (let i = k + 1; i < l.length - 1; i++) if (LIGA.has(l[i])) { const c = classe(l[i + 1]); if (c && PESO[c] > PESO[r]) r = c; }
  return r;
}
/** 'le' · 'muda' · 'envia' · 'semvolta' (apaga, paga, cancela) · 'aberta' (faz o que o pedido mandar: SQL, código). `marcas`: o que o catálogo já sabe. */
function tipoDe(f, { marcas = {}, oficial = false } = {}) {
  const nome = String(f?.name ?? ''); for (const [tipo, l] of Object.entries(marcas)) if (l.includes(nome)) return tipo;
  const n = peloNome(nome), a = f?.annotations ?? {};
  if (a.readOnlyHint === true) return n === 'semvolta' || n === 'aberta' ? n : n && n !== 'le' && !oficial ? n : 'le';
  if (n && n !== 'le') return n;
  if (a.destructiveHint === true) return 'semvolta';
  // sem marca nenhuma, só um nome de leitura num servidor oficial passa por leitura
  return n === 'le' && oficial && a.readOnlyHint === undefined && a.destructiveHint === undefined ? 'le' : 'muda';
}

/* ---------- SQL ---------- */
const FUNCOES = lista('count sum avg min max coalesce nullif greatest least lower upper length trim ltrim rtrim substring substr left right split_part replace concat concat_ws format round floor ceil ceiling abs mod power sqrt now current_date current_timestamp date_trunc date_part extract age to_char to_date to_timestamp to_number cast array_agg string_agg json_agg jsonb_agg json_build_object jsonb_build_object json_object_agg jsonb_object_agg row_to_json to_json to_jsonb jsonb_array_elements jsonb_array_elements_text jsonb_object_keys jsonb_typeof jsonb_array_length array_length unnest generate_series row_number rank dense_rank lag lead first_value last_value ntile in any all exists values over filter within as with using on and or not where from join select by interval distinct case when then else end percentile_cont percentile_disc stddev variance union intersect except lateral regexp_replace regexp_matches position strpos md5 pg_size_pretty pg_total_relation_size pg_relation_size pg_database_size version');
const semTextos = (s) => String(s ?? '').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ').replace(/\$([a-z_]*)\$[\s\S]*?\$\1\$/gi, "''").replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, 'x');
/** O texto só consulta? Na dúvida, não: função desconhecida pode gravar. */
function sqlSoLe(texto) {
  const s = semTextos(texto); if (!s.trim() || s.length > 100_000) return false;
  if (/\b(?:insert|update|delete|merge|truncate|drop|alter|create|grant|revoke|into|call|do|copy|vacuum|analyze|lock|listen|notify|refresh|reindex|cluster|comment|set|reset|begin|commit|rollback|prepare|execute|import|security)\b/i.test(s)) return false;
  return s.split(';').map((x) => x.trim()).filter(Boolean).every((x) => /^\(*\s*(?:select|with|show|explain|describe|desc|values|table)\b/i.test(x) && [...x.matchAll(/\b([a-z_][\w.]*)\s*\(/gi)].every((m) => FUNCOES.has(m[1].toLowerCase())));
}
const APAGA_TEXTO = /\b(?:delete|drop|truncate|destroy|purge|remove|revoke|wipe|erase|terminate)\b/i;
/** Um pedido livre que apaga: vale também para código e chamadas de API. UPDATE sem WHERE muda a tabela inteira. */
const pedidoApaga = (texto) => { const s = semTextos(texto); return APAGA_TEXTO.test(texto) || s.split(';').some((x) => /\bupdate\b[\s\S]*\bset\b/i.test(x) && !/\bwhere\b/i.test(x)); };
const textos = (v, l = []) => { if (typeof v === 'string') l.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) textos(x, l); return l; };
const DE_SQL = ['query', 'sql', 'statement', 'queries', 'statements'];
const soConsulta = (args) => { const l = DE_SQL.flatMap((k) => textos(args?.[k])); return !!l.length && l.every(sqlSoLe) && textos(Object.fromEntries(Object.entries(args).filter(([k]) => !DE_SQL.includes(k)))).every((t) => !APAGA_TEXTO.test(t)); };

/** 'passa' · 'pergunta' (uma vez por ferramenta) · 'sempre' (toda vez) · 'nega' (fora do nível escolhido). */
function decidir(nivel, tipo, args = {}) {
  if (tipo === 'le') return 'passa';
  if (tipo === 'aberta' && soConsulta(args)) return 'passa';
  if (nivel === 'livre') return tipo === 'semvolta' || (tipo === 'aberta' && textos(args).some(pedidoApaga)) ? 'sempre' : 'passa';
  if (nivel === 'perguntar') return tipo === 'muda' ? 'pergunta' : 'sempre';
  return 'nega';
}
/** Aparece para a IA? No nível "ler", o que muda some da lista. Uma ferramenta livre fica: ela ainda serve para consultar. */
const aparece = (nivel, tipo) => nivel !== 'ler' || tipo === 'le' || tipo === 'aberta';

/* ---------- endereços ---------- */
const LACO = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i;
const EM_CASA = /^(?:10|127|0)\.|^192\.168\.|^169\.254\.|^172\.(?:1[6-9]|2\d|3[01])\.|^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^\[|(?:^|\.)(?:localhost|local|internal|lan|home|corp|intranet|home\.arpa)$/i;
/**
 * O endereço serve? Só https, e http neste computador. `de`: quem mandou este endereço; um servidor da internet não pode
 * apontar o trama para dentro da rede da pessoa. Devolve a URL, ou null.
 */
function endereco(u, { de, local = false } = {}) {
  let x; try { x = new URL(String(u)); } catch { return null; }
  if (x.username || x.password || String(u).length > 2000) return null;
  const aqui = LACO.test(x.hostname), origem = de ? endereco(de, { local: true }) : null;
  if (x.protocol !== 'https:' && !(x.protocol === 'http:' && aqui && (local || (origem && LACO.test(origem.hostname))))) return null;
  if (de && EM_CASA.test(x.hostname) && !(origem && EM_CASA.test(origem.hostname))) return null;
  return x;
}

/* ---------- o que aparece na pergunta ---------- */
const VERBO = { muda: 'mudar algo', envia: 'enviar algo', semvolta: 'fazer algo sem volta', aberta: 'rodar um pedido livre' };
/** A pergunta que a pessoa responde: quem pede, o quê e com quais dados. O texto dos dados vem inteiro, até o limite da janela. */
function pergunta({ quem, conexao, f, tipo, args }) {
  const dado = (v) => (typeof v === 'string' ? v : JSON.stringify(v, null, 2)), linhas = Object.entries(args ?? {}).map(([k, v]) => { const t = dado(v); return t?.includes('\n') ? `${k}:\n${t}` : `${k}: ${t}`; });
  const codigo = [f.name, ...linhas].join('\n'), corte = codigo.length > 19_000;
  return { titulo: `${quem} quer ${VERBO[tipo] ?? VERBO.muda} em ${conexao}. Permitir?`, codigo: corte ? codigo.slice(0, 19_000) + '\n…' : codigo, longa: corte,
    detalhe: tipo === 'muda' ? 'O sim vale para esta ação até o fim desta conversa ou tarefa.' : 'O sim vale só para esta vez.' };
}

module.exports = { NIVEIS, tipoDe, peloNome, palavras, decidir, aparece, sqlSoLe, pedidoApaga, soConsulta, endereco, pergunta };
