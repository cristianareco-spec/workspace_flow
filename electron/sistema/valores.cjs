/**
 * Por dentro (0.43) · o que vale cada nome. Um valor é um destes:
 * - { k: 'decl', d }   função, objeto ou classe do projeto          - { k: 'inst', d }  um "new" de uma classe do projeto
 * - { k: 'cli', lib, c } cliente de um serviço (Supabase, Stripe…)   - { k: 'pac', pacote, nome, c } algo de um pacote de fora
 * - { k: 'mod', arq }  um arquivo inteiro                            - { k: 'lit', d, v } um { … } devolvido por uma função
 * - { k: 'param', i, c } o que a função recebe                       - { k: 'glob', nome, c } nome que ninguém declarou (fetch, window)
 * - { k: 'tipo', t }   algo que cumpre uma interface do projeto      - { k: 'varios', l } mais de um pode ser (sai como suposição)
 * `c` é a corrente de nomes andada depois do ponto.
 */
const { fecha, partes } = require('./texto.cjs');
const { NOME, espaco, atras, acabou, fimComando, corpoDe, igualEm, desmonta, filhosDe, chaves, exportado, nomeDe, tipoDe, nomeDoPacote } = require('./modulos.cjs');

const MAX = 9;
/* ---------- Funções dentro de uma declaração, seus parâmetros e os nomes locais ---------- */
/** Do que fecha em i de volta até o par que abre. */
function abreDe(s, i) { let p = 0; for (let j = i, n = Math.max(0, i - 6000); j >= n; j--) { const c = s.charCodeAt(j); if (c === 41 || c === 93 || c === 125) p++; else if (c === 40 || c === 91 || c === 123) { if (--p === 0) return j; } } return -1; }
/** Fim de uma expressão que começa em i: a vírgula, o ponto e vírgula ou o par que fecha por fora. */
function fimExpr(s, i, fim) {
  let p = 0;
  for (let j = i; j < fim; j++) { const c = s.charCodeAt(j); if (c === 40 || c === 91 || c === 123) p++; else if (c === 41 || c === 93 || c === 125) { if (--p < 0) return j; } else if (p === 0 && (c === 44 || c === 59)) return j; }
  return fim;
}
function lerParams(s, a, f, cod) {
  const r = [];
  partes(s, a, f).forEach(([x, y], i) => {
    const t = s.slice(x, y);
    if (t[0] === '{') { const g = fecha(s, x), tipo = g > 0 ? /^\s*:\s*([\s\S]+)/.exec(s.slice(g + 1, igualEm(s, g + 1, y) > 0 ? igualEm(s, g + 1, y) : y))?.[1].trim() : undefined; if (g > 0) for (const [fora, aqui] of desmonta(s, x + 1, g)) r.push({ nome: aqui, i, chave: fora, tipo }); return; }
    const m = /^(?:@[\w$.]+(?:\([^)]*\))?\s*)*(?:(?:public|private|protected|readonly|override)\s+)*(?:\.\.\.)?([\w$]+)\s*\??\s*(?::\s*([^=]+))?/.exec(t);
    // No Python o tipo pode vir entre aspas: servico: 'Pedidos | None'
    if (m) r.push({ nome: m[1], i, tipo: (cod && m[2] ? cod.slice(x, y).slice(m[0].length - m[2].length, m[0].length) : m[2])?.trim(), resto: t.startsWith('...') });
  });
  return r;
}
/** Onde começa e acaba a função de fora de uma declaração: { params, corpo: [ini, fim], expr }. undefined: não é função. */
function funcaoDe(d) {
  if (d.fn !== undefined) return d.fn ?? undefined;
  d.fn = null;
  const { arq } = d, s = arq.esq;
  if (arq.lang === 'py') { if (d.tipo === 'funcao') d.fn = { params: d.params ? lerParams(s, ...d.params, arq.cod) : [], corpo: [d.corpo, d.fim] }; return d.fn ?? undefined; }
  if (d.tipo === 'classe') return undefined;
  if (d.tipo === 'funcao') {
    const em = d.em ?? d.ini, a = s.indexOf('(', d.nome ? Math.max(em, s.indexOf(d.nome, em)) : em), f = a < 0 || a > d.fim ? -1 : fecha(s, a), c = f < 0 ? -1 : corpoDe(s, a, d.fim);
    if (f > 0) d.fn = { params: lerParams(s, a + 1, f), corpo: [c < 0 ? f : c + 1, d.fim] };
    return d.fn ?? undefined;
  }
  let i = d.v ? espaco(s, d.v[0], d.v[1]) : -1;
  // cache(async (id) => …), useCallback((x) => …), memo(function …)
  for (let n = 0; i >= 0 && n < 5; n++) { const m = /^(?:[\w$]+\s*\.\s*)*[\w$]+\s*(?:<[^()]{0,200}>\s*)?\(\s*(?=async\b|\(|function\b|[\w$]+\s*=>)/.exec(s.slice(i, i + 400)); if (!m || /^(?:async|function)\b/.test(m[0])) break; i += m[0].length; }
  if (i >= 0) d.fn = lerFuncao(s, i, d.v[1]) ?? null;
  return d.fn ?? undefined;
}
/** Uma função escrita a partir de i: "(a, b) => …", "x => …", "async function (…) { … }". */
function lerFuncao(s, i, fim) {
  const as = /^async\b\s*/.exec(s.slice(i, i + 12));
  if (as && s[i + as[0].length] !== '=') i += as[0].length;
  const g = /^<[^()]{0,200}?>\s*(?=\()/.exec(s.slice(i, i + 210));
  if (g) i += g[0].length;
  if (/^function\b/.test(s.slice(i, i + 9))) { const a = s.indexOf('(', i), f = a < 0 ? -1 : fecha(s, a), c = f < 0 ? -1 : corpoDe(s, a, fim), z = c < 0 ? -1 : fecha(s, c); return z < 0 ? undefined : { ini: i, params: lerParams(s, a + 1, f), corpo: [c + 1, z], fim: z + 1 }; }
  let params, j;
  if (s[i] === '(') { const f = fecha(s, i); if (f < 0) return undefined; const seta = /^\s*(?::[^=;]{0,200}?)?=>/.exec(s.slice(f + 1, f + 240)); if (!seta) return undefined; params = lerParams(s, i + 1, f); j = f + 1 + seta[0].length; }
  else { const m = /^([A-Za-z_$][\w$]*)\s*=>/.exec(s.slice(i, i + 90)); if (!m) return undefined; params = [{ nome: m[1], i: 0 }]; j = i + m[0].length; }
  j = espaco(s, j, fim);
  if (s[j] === '{') { const f = fecha(s, j); return { ini: i, params, corpo: [j + 1, f < 0 ? fim : f], fim: f < 0 ? fim : f + 1 }; }
  const f = fimExpr(s, j, fim);
  return { ini: i, params, corpo: [j, f], fim: f, expr: true };
}
/** As funções escritas dentro de uma declaração (a de fora não entra). */
function funcoes(d) {
  if (d.dentro) return d.dentro;
  const { arq } = d, s = arq.esq, eu = funcaoDe(d), r = d.dentro = [];
  if (arq.lang === 'py') return r;
  const de = eu ? eu.corpo[0] : d.ini;
  for (const m of s.slice(de, d.fim).matchAll(/=>|\bfunction\b/g)) {
    const q = de + m.index;
    let i;
    if (m[0] === '=>') { const k = atras(s, q - 1); if (s[k] === ')') i = abreDe(s, k); else if (/[\w$]/.test(s[k])) { i = k; while (/[\w$]/.test(s[i - 1] ?? '')) i--; const t = /^[\s\S]*?(\))\s*:\s*[^()]*$/.exec(s.slice(Math.max(de, i - 200), i)); if (t && !/[(,=]\s*$/.test(s.slice(Math.max(0, i - 3), i))) i = abreDe(s, Math.max(de, i - 200) + t[0].lastIndexOf(')')); } else { const t = s.slice(Math.max(de, k - 200), k + 1).lastIndexOf('):'); i = t < 0 ? -1 : abreDe(s, Math.max(de, k - 200) + t); } }
    else i = q;
    if (i === undefined || i < de) continue;
    const f = lerFuncao(s, i, d.fim);
    if (!f) continue;
    if (m[0] === 'function') f.nome = /^function\s*\*?\s*([\w$]+)/.exec(s.slice(q, q + 90))?.[1];
    r.push(f);
  }
  return r;
}
/** Nome local → onde nasceu e o que vale. O mesmo nome pode nascer em mais de um lugar. */
function locais(d) {
  if (d.loc) return d.loc;
  const { arq } = d, s = arq.esq, m = d.loc = new Map(), eu = funcaoDe(d);
  const poe = (nome, x) => { const l = m.get(nome); if (l) l.push(x); else m.set(nome, [x]); };
  for (const p of eu?.params ?? []) poe(p.nome, { ini: d.ini, param: p.i, chave: p.chave, tipo: p.tipo });
  const de = eu ? eu.corpo[0] : d.v ? d.v[0] : d.ini;
  if (arq.lang === 'py') { for (const x of s.slice(de, d.fim).matchAll(/(?:^|\n)[ \t]*(?:async\s+)?(?:with\s+([^\n]+?)\s+as\s+(\w+)|(\w+)\s*(?::[^=\n]+)?=(?!=)\s*)/g)) { const a = de + x.index + x[0].length; if (x[2]) poe(x[2], { ini: a, v: [de + x.index + x[0].indexOf(x[1]), de + x.index + x[0].indexOf(x[1]) + x[1].length] }); else { let f = a, p = 0; while (f < d.fim) { const c = s[f]; if ('([{'.includes(c)) p++; else if (')]}'.includes(c)) p--; else if (c === '\n' && p <= 0) break; f++; } poe(x[3], { ini: a, v: [a, f] }); } } return m; }
  const re = /\b(?:const|let|var)\s+(?=[\w$[{])/g;
  re.lastIndex = de;
  for (let x; (x = re.exec(s)) && x.index < d.fim;) {
    const a = re.lastIndex, k = atras(s, x.index - 1), laco = s[k] === '(' && /\bfor\s*(?:await\s*)?$/.test(s.slice(Math.max(0, k - 12), k));
    const b = laco ? fecha(s, k) : fimComando(s, a, d.fim);
    if (b < 0) continue;
    for (const [p, q] of partes(s, a, s[b - 1] === ';' ? b - 1 : b)) {
      const ig = igualEm(s, p, q), v = ig < 0 ? undefined : [espaco(s, ig + 1, q), q];
      if (s[p] === '{' || s[p] === '[') { const f = fecha(s, p); if (f > 0) for (const [fora, aqui] of desmonta(s, p + 1, f)) poe(aqui, { ini: p, v, chave: s[p] === '{' ? fora : undefined, lista: s[p] === '[' }); continue; }
      const nome = NOME.exec(s.slice(p, Math.min(q, p + 80)))?.[0];
      if (nome) poe(nome, { ini: p, v, tipo: ig < 0 ? undefined : /^[\w$]+\s*!?\s*:\s*([\s\S]+)$/.exec(s.slice(p, ig))?.[1].trim() });
    }
  }
  for (const f of funcoes(d)) {
    if (f.nome) poe(f.nome, { ini: f.ini, funcao: f });
    else for (const [nome, l] of m) for (const x of l) if (x.v && f.ini >= x.v[0] && f.fim <= x.v[1] + 1 && !x.funcao && (f.ini === x.v[0] || /^(?:await\s+)?(?:React\s*\.\s*)?(?:use\w+|debounce|throttle|memoize|cache|startTransition|async)\s*[(<]/.test(s.slice(x.v[0], x.v[0] + 80)) || /^async\b/.test(s.slice(x.v[0], x.v[0] + 6)))) { x.funcao = f; f.nome = nome; }
  }
  return m;
}
/** O nome local que vale numa posição: o que nasceu por último antes dela, numa função que também a contém. */
function localEm(d, nome, pos) {
  const l = locais(d).get(nome);
  if (!l) return undefined;
  // Lendo o arquivo todo, o nome do módulo não é local: ele tem declaração própria.
  const doModulo = d.tipo === 'arquivo' ? d.arq.nomes.get(nome)?.decl : undefined;
  let r;
  for (const x of l) {
    if (doModulo && (x.funcao && !x.v ? x.funcao.fim === doModulo.fim : x.v && doModulo.v && x.v[0] === doModulo.v[0])) continue;
    if (x.em === undefined) x.em = emVolta(d, x.funcao && !x.v ? x.ini - 1 : x.ini)[0] ?? null;
    if (x.em && !(pos >= x.em.ini && pos < x.em.fim)) continue;
    if (!r || (x.ini <= pos && (x.ini >= r.ini || r.ini > pos))) r = x;
  }
  return r;
}
/**
 * A função de fora de um trecho que mora dentro dela: a rota escrita dentro de "function rotas(app) { … }" e o método de
 * um objeto devolvido enxergam os nomes dessa função.
 */
function foraDe(d) {
  if (d.fora !== undefined) return d.fora ?? undefined;
  d.fora = null;
  for (let x = d.pai; x; x = x.pai) if (funcaoDe(x)) return (d.fora = x);
  if (!d.pai && d.arq.lang === 'js' && !d.arq.decls.includes(d)) { const x = d.arq.decls.find((y) => y.ini <= d.ini && y.fim >= d.fim && y !== d && (y.ini < d.ini || y.fim > d.fim)); if (x && funcaoDe(x)) d.fora = x; }
  return d.fora ?? undefined;
}
/** Uma função de dentro vista como declaração própria. */
function interna(d, f) {
  const m = d.internas ??= new Map();
  if (!m.has(f)) m.set(f, { arq: d.arq, nome: f.nome ?? '', ini: f.ini, fim: f.fim, em: f.ini, tipo: 'valor', v: [f.ini, f.fim], fora: d, fn: { params: f.params, corpo: f.corpo, expr: f.expr } });
  return m.get(f);
}
/** As funções de dentro que contêm a posição, da mais de dentro para a mais de fora. */
const emVolta = (d, pos) => funcoes(d).filter((f) => pos >= f.ini && pos < f.fim).sort((a, b) => b.ini - a.ini);
/** O nome é parâmetro de alguma função que está em volta da posição? */
function paramEmVolta(d, nome, pos) { for (const f of emVolta(d, pos)) { const p = f.params.find((x) => x.nome === nome); if (p) return { f, p }; } return undefined; }

/* ---------- Clientes de serviços ---------- */
/** Pacote → serviço de fora. */
const SERVICOS = {
  stripe: 'stripe', '@stripe/stripe-js': 'stripe', '@stripe/react-stripe-js': 'stripe', resend: 'resend', openai: 'openai', '@ai-sdk/openai': 'openai', '@anthropic-ai/sdk': 'anthropic', '@ai-sdk/anthropic': 'anthropic', '@google/generative-ai': 'gemini', '@google/genai': 'gemini', '@ai-sdk/google': 'gemini', 'groq-sdk': 'groq', '@ai-sdk/groq': 'groq', '@mistralai/mistralai': 'mistral', cohere: 'cohere', replicate: 'replicate', 'elevenlabs': 'elevenlabs',
  twilio: 'twilio', '@sendgrid/mail': 'sendgrid', nodemailer: 'e-mail', postmark: 'postmark', '@mailchimp/mailchimp_marketing': 'mailchimp', 'mailgun.js': 'mailgun', '@react-email/render': undefined,
  mercadopago: 'mercadopago', '@paypal/checkout-server-sdk': 'paypal', '@paypal/react-paypal-js': 'paypal', '@lemonsqueezy/lemonsqueezy.js': 'lemonsqueezy', '@paddle/paddle-node-sdk': 'paddle',
  '@notionhq/client': 'notion', '@slack/web-api': 'slack', '@slack/bolt': 'slack', '@octokit/rest': 'github', octokit: 'github', '@linear/sdk': 'linear', googleapis: 'google', '@hubspot/api-client': 'hubspot', 'discord.js': 'discord', telegraf: 'telegram', 'node-telegram-bot-api': 'telegram', 'whatsapp-web.js': 'whatsapp', '@whiskeysockets/baileys': 'whatsapp',
  pusher: 'pusher', 'pusher-js': 'pusher', ably: 'ably', algoliasearch: 'algolia', '@algolia/client-search': 'algolia', 'posthog-js': 'posthog', 'posthog-node': 'posthog', mixpanel: 'mixpanel', '@segment/analytics-node': 'segment', cloudinary: 'cloudinary', '@pinecone-database/pinecone': 'pinecone', '@clerk/backend': 'clerk', inngest: 'inngest', '@trigger.dev/sdk': 'trigger.dev', '@upstash/qstash': 'qstash', 'expo-server-sdk': 'expo push', 'web-push': 'web push', 'onesignal-node': 'onesignal',
  boto3: 'aws', twilio_py: 'twilio', sendgrid: 'sendgrid', anthropic: 'anthropic', google: undefined, groq: 'groq', slack_sdk: 'slack',
};
/** Guardam arquivos ou dados fora do banco principal. */
const ARMAZENS = { '@aws-sdk/client-s3': 's3', '@vercel/blob': 'vercel blob', '@vercel/kv': 'vercel kv', '@upstash/redis': 'redis', redis: 'redis', ioredis: 'redis', uploadthing: 'uploadthing', '@google-cloud/storage': 'google storage', minio: 'minio' };
const HTTP = new Set(['axios', 'ky', 'got', 'superagent', 'node-fetch', 'cross-fetch', 'isomorphic-fetch', 'ofetch', 'undici', 'wretch', 'needle', 'phin', 'bent']);
const ROTAS = { express: /^(?:default|Router|\*)$/, fastify: /^(?:default|fastify|\*)$/, hono: /^Hono$/, '@hono/zod-openapi': /^OpenAPIHono$/, 'koa-router': /^(?:default|\*)$/, '@koa/router': /^(?:default|Router|\*)$/, elysia: /^(?:Elysia|default)$/, 'itty-router': /^(?:Router|AutoRouter|IttyRouter)$/, polka: /^(?:default|\*)$/, restify: /^createServer$/, 'find-my-way': /^default$/ };
/** Os NOMES das variáveis de ambiente usadas num trecho. O valor nunca é lido. */
function envDe(arq, ini, fim) {
  const r = new Set();
  for (const m of arq.cod.slice(ini, fim).matchAll(/(?:\bprocess\.env|\bimport\.meta\.env|\b[eE][nN][vV]|\bconfig)(?:\.([A-Z][A-Z0-9_]{2,})|\[\s*['"]([A-Z][A-Z0-9_]{2,})['"]\s*\])|\b(?:Deno|Bun)\.env\.get\(\s*['"]([\w]+)['"]|\b(?:os\.getenv|os\.environ\.get)\(\s*['"](\w+)['"]|\bos\.environ\[\s*['"](\w+)['"]/g)) r.add(m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]);
  return [...r];
}
/** Uma chamada a um pacote que devolve um cliente: createClient(…), new Stripe(…), axios.create({ … }). */
function fabrica(S, d, x, args, novo) {
  const { pacote: p, nome } = x, ult = x.c[x.c.length - 1] ?? nome, cli = (lib, mais) => ({ k: 'cli', lib, c: [], arq: d.arq, em: args[0], env: envDe(d.arq, args[0], args[1]), ...mais });
  if (ult === 'PrismaClient') return novo ? cli('prisma') : undefined;
  if (/^@supabase\//.test(p) && /^create(?:\w*Client|Client\w*)$/.test(ult)) return cli('supabase');
  if (ROTAS[p] && (ROTAS[p].test(nome) || /^(?:Router|Hono|Elysia|createServer)$/.test(ult))) return cli('rotas', { pacote: p });
  if (HTTP.has(p)) return /^(?:create|extend|instance|defaults)$/.test(ult) || novo ? cli('http', { opcoes: args, d, pacote: p }) : undefined;
  if (/^drizzle-orm\b/.test(p) && ult === 'drizzle') return cli('drizzle');
  if (/^drizzle-orm\b/.test(p) && /Table$/.test(ult)) return cli('tabela');
  if (p === 'mongoose' && ult === 'model') return cli('mongoose', { d, args });
  if (/^firebase(?:-admin)?$/.test(p) && /^(?:getFirestore|firestore|initializeFirestore)$/.test(ult)) return cli('firestore');
  if (p === 'mongodb' && novo) return cli('mongodb');
  if (p === 'knex') return cli('knex');
  if (p === 'kysely' && novo) return cli('kysely');
  if (/^(?:pg|postgres|mysql2?|better-sqlite3|sqlite3?|@neondatabase\/serverless|@vercel\/postgres|@libsql\/client|@planetscale\/database|node:sqlite|bun:sqlite|expo-sqlite)$/.test(p)) return cli('sql');
  if (SERVICOS[p] && !/^@ai-sdk\//.test(p) && (novo || /^(?:default|\*|create\w*|init\w*|get\w*|build\w*)$/i.test(ult))) return cli('sdk', { servico: SERVICOS[p] });
  if (ARMAZENS[p] && (novo || /^(?:default|\*|create\w*|connect)$/.test(ult))) return cli('armazem', { onde: ARMAZENS[p] });
  if (p === '@trpc/server' && ult === 'create') return cli('trpc');
  if (/^@trpc\/(?!server$)/.test(p) && /^(?:create(?:TRPC|Hydration|ServerSide|React)\w*)$/.test(ult)) return cli('trpcTela');
  return undefined;
}
/** O tipo escrito diz que é um cliente conhecido: (db: PrismaClient), private repo: Repository<Pedido>. */
function peloTipo(S, d, tipo, prof = 0) {
  if (!tipo || prof > MAX) return undefined;
  if (/^\s*[{(]|&/.test(tipo)) return doProjeto(S, d, tipo, prof);
  const cli = (lib, mais) => ({ k: 'cli', lib, c: [], arq: d.arq, em: d.ini, env: [], ...mais });
  if (/\bPrismaClient\b|\bPrisma\.TransactionClient\b/.test(tipo)) return cli('prisma');
  if (/\bSupabaseClient\b/.test(tipo)) return cli('supabase');
  if (/\bAxiosInstance\b/.test(tipo)) return cli('http', { d });
  if (/\b(?:FastifyInstance|Express|Hono|Router|IRouter|Elysia)\b/.test(tipo)) return cli('rotas');
  if (/\b(?:NodePg|PostgresJs|Pg|BetterSQLite3|LibSQL|MySql2?|Neon\w*|Vercel\w*|DrizzleD1|PlanetScale\w*|BunSQL\w*|SQLiteBun|ExpoSQLite|Pglite|AwsDataApi\w*|BaseSQLite)Database\b|\b(?:Pg|SQLite|MySql)Transaction\b/.test(tipo)) return cli('drizzle');
  if (/\bKysely\s*</.test(tipo)) return cli('kysely');
  if (/\bKnex\b/.test(tipo)) return cli('knex');
  if (/\bFirestore\b/.test(tipo)) return cli('firestore');
  // type Tx = Parameters<Parameters<Banco['transaction']>[0]>[0]: a transação vale pelo banco
  const tx = /^Parameters\s*<\s*Parameters\s*<\s*(typeof\s+)?([\w$]+)\s*(?:\[|\.\s*\$?transaction\b)/.exec(tipo.trim());
  if (tx) return peloTipo(S, d, `${tx[1] ?? ''}${tx[2]}`, prof + 1);
  const repo = /\b(?:Repository|EntityRepository|Model)\s*<\s*([\w$]+)/.exec(tipo);
  if (repo) { const x = nomeDe(S, d.arq, repo[1]); return cli('repo', { tabela: (x && S.doDecl.get(x)) ?? repo[1].replace(/(?:Document|Entity)$/, '') }); }
  return doProjeto(S, d, tipo, prof);
}
const abreT = (c) => c === '<' || c === '(' || c === '[' || c === '{', fechaT = (s, j) => s[j] === ')' || s[j] === ']' || s[j] === '}' || (s[j] === '>' && s[j - 1] !== '=');
/** Corta um tipo por um sinal (| & ,) que esteja fora de parênteses. */
function cortaTipo(t, sinal) { const r = []; let p = 0, a = 0; for (let j = 0; j < t.length; j++) { if (abreT(t[j])) p++; else if (fechaT(t, j)) p--; else if (t[j] === sinal && p === 0) { r.push(t.slice(a, j)); a = j + 1; } } r.push(t.slice(a)); return r.map((x) => x.trim()).filter(Boolean); }
const CASCA = /^(?:Readonly|Partial|Required|NonNullable|Awaited|Promise|PromiseLike|Pick|Omit|Exclude|Extract|DeepReadonly)\s*<([\s\S]*)>$/;
/** Python: Pedidos, Optional[Pedidos], Annotated[Pedidos, Depends()], "Pedidos | None". */
function doPython(S, d, tipo) {
  let t = tipo.replace(/['"]/g, '').trim();
  for (let m; (m = /^(?:typing\s*\.\s*)?(?:Optional|Annotated|Type|type|ClassVar|Final)\s*\[([\s\S]*)\]$/.exec(t));) t = cortaTipo(m[1], ',')[0] ?? '';
  const l = cortaTipo(t, '|').filter((x) => x !== 'None'), m = l.length === 1 && /^([A-Za-z_]\w*)((?:\.[A-Za-z_]\w*)*)(?:\[[\s\S]*\])?$/.exec(l[0]);
  let x = m ? nomeDe(S, d.arq, m[1]) : undefined;
  for (const n of m?.[2]?.split('.').filter(Boolean) ?? []) x = x?.modulo ? exportado(S, x.modulo, n) : undefined;
  return x?.tipo === 'classe' ? { k: 'inst', d: x } : undefined;
}
/** Um tipo escrito no próprio projeto: a classe, a interface (responde quem a cumpre) ou o que uma função devolve. */
function doProjeto(S, d, tipo, prof) {
  if (prof > MAX) return undefined;
  if (d.arq.lang === 'py') return doPython(S, d, tipo);
  const ou = cortaTipo(tipo.trim(), '|').filter((x) => !/^(?:undefined|null|void|false)$/.test(x));
  // Banco | Tx: vale o banco que se conhece
  if (ou.length !== 1) return ou.length > 4 ? undefined : ou.map((x) => peloTipo(S, d, x, prof + 1)).find((x) => x?.k === 'cli');
  let t = ou[0], m;
  const e = cortaTipo(t, '&');
  if (e.length > 1) { const l = e.map((x) => peloTipo(S, d, x, prof + 1)).filter(Boolean); return l.find((x) => x.k === 'cli') ?? (l.length ? { k: 'junto', l } : undefined); }
  if (t[0] === '(' && fecha(t, 0) === t.length - 1) return peloTipo(S, d, t.slice(1, -1), prof + 1);
  if (t[0] === '{') return fecha(t, 0) === t.length - 1 ? { k: 'tipo', t: { arq: d.arq, texto: t, nome: '' } } : undefined;
  if ((m = CASCA.exec(t))) return peloTipo(S, d, cortaTipo(m[1], ',')[0], prof + 1);
  if ((m = /^ReturnType\s*<\s*typeof\s+([\w$]+)\s*>$/.exec(t))) { const x = nomeDe(S, d.arq, m[1]); return x?.arq ? retorno(S, x) : undefined; }
  if ((m = /^InstanceType\s*<\s*typeof\s+([\w$]+)\s*>$/.exec(t))) { const x = nomeDe(S, d.arq, m[1]); return x?.tipo === 'classe' ? { k: 'inst', d: x } : undefined; }
  if ((m = /^typeof\s+([\w$]+)$/.exec(t))) return doNome(S, nomeDe(S, d.arq, m[1]));
  if (!(m = /^([A-Za-z_$][\w$]*)\s*(?:<[\s\S]*>)?$/.exec(t))) return undefined;
  const x = tipoDe(S, d.arq, m[1]);
  if (!x) return undefined;
  if (x.classe) return { k: 'inst', d: x.classe };
  if (x.igual && !(x.corpo && espaco(x.arq.esq, x.corpo[1] + 1, x.igual[1]) >= x.igual[1])) return peloTipo(S, { arq: x.arq, ini: x.igual[0] }, x.arq.esq.slice(...x.igual), prof + 1);
  return { k: 'tipo', t: x };
}
/** O que uma interface promete: nome → { tipo } ou { metodo }. */
function membrosDe(t) {
  if (t.membros) return t.membros;
  const r = t.membros = new Map(), s = t.texto ?? t.arq.esq, [a, b] = t.texto ? [1, t.texto.length - 1] : t.corpo ?? [0, 0];
  for (let i = espaco(s, a, b), f; i < b; i = espaco(s, f + 1, b)) {
    let p = 0;
    for (f = i; f < b; f++) { if (abreT(s[f])) p++; else if (fechaT(s, f)) p--; else if (p === 0 && (s[f] === ';' || s[f] === ',' || (s[f] === '\n' && acabou(s, f, b)))) break; }
    const m = /^(?:readonly\s+)?([\w$]+)\s*\??\s*(?=[:(<])/.exec(s.slice(i, i + 120));
    if (m && !r.has(m[1])) r.set(m[1], s[i + m[0].length] === ':' ? { tipo: s.slice(i + m[0].length + 1, f).trim() } : { metodo: true });
  }
  return r;
}
/** Feito só para teste ou demonstração: não é quem trabalha de verdade. */
const deMentira = (t) => /fake|mock|stub|dummy|in_?memory|noop|falso/i.test(t) || /(?:^|[a-z_])(?:Test|Null)(?:[A-Z]|$)/.test(t);
const MAX_QUEM = 4;
/**
 * Quem cumpre uma interface: as classes com "implements", as funções que dizem devolver esse tipo e os objetos declarados
 * com ele. Uma passada só pelo projeto inteiro anota em que arquivo cada nome de tipo é prometido.
 */
function cumpre(S, t) {
  if (t.quem) return t.quem;
  t.quem = [];
  if (!t.nome) return t.quem;
  if (!S.prometem) {
    S.prometem = new Map();
    S.varre(/\bimplements\s+([^{]{1,300})\{|\)\s*:\s*(?:Promise\s*<\s*)?([A-Z_$][\w$]*)|\b(?:const|let)\s+[\w$]+\s*:\s*([A-Z_$][\w$]*)\s*=/g, (c, m) => { for (const n of (m[1] ?? m[2] ?? m[3]).match(/[A-Za-z_$][\w$]*/g) ?? []) (S.prometem.get(n) ?? S.prometem.set(n, new Set()).get(n)).add(c); });
  }
  const l = [], eh = (arq, n) => n && tipoDe(S, arq, n) === t;
  for (const c of S.prometem.get(t.nome) ?? []) {
    const arq = S.abre(c), s = arq?.esq;
    for (const d of arq?.decls ?? []) {
      if (d.tipo === 'classe') { const h = /\bimplements\b([\s\S]*)$/.exec(s.slice(d.em ?? d.ini, s.indexOf('{', d.em ?? d.ini))); if (h && cortaTipo(h[1], ',').some((x) => eh(arq, /^[\w$]+/.exec(x)?.[0]))) l.push({ k: 'inst', d }); continue; }
      const f = funcaoDe(d);
      if (f) { const m = /\)\s*:\s*(?:Promise\s*<\s*)?([\w$]+)[^()]*$/.exec(s.slice(d.ini, f.corpo[0])), x = m && eh(arq, m[1]) ? retorno(S, d) : undefined; if (x?.k === 'lit' || x?.k === 'inst') l.push(x); continue; }
      const m = d.v && s[d.v[0]] === '{' && /^[\w$]+\s*:\s*([\w$]+)/.exec(s.slice(d.ini, d.v[0]));
      if (m && eh(arq, m[1])) l.push({ k: 'decl', d });
    }
  }
  const serio = l.filter((x) => !deMentira(x.d.nome) && !deMentira(x.d.arq.caminho));
  return t.quem = (serio.length ? serio : l).slice(0, MAX_QUEM);
}
const um = (l) => (l.length > 1 ? { k: 'varios', l } : l[0]);
/** O que se sabe de algo recebido: pelo tipo escrito, ou o "ctx" do tRPC. */
function doParam(S, d, p, prof = 0) {
  const t = p.tipo && peloTipo(S, d, p.tipo, prof), x = t && p.chave ? prop(S, t, p.chave, prof + 1) : t;
  return x ?? (S.ctxTrpc && p.chave === 'ctx' ? S.ctxTrpc : undefined);
}

/* ---------- Avaliar ---------- */
/**
 * Uma resposta guardada vale para sempre, então cada declaração é lida do zero (a volta é barrada por ela estar "em leitura").
 * Fundo demais: não guarda nada, para outra pergunta poder responder direito.
 */
function semVolta(S, d, campo, faz) {
  if ((S.fundo ?? 0) > 40) return undefined;
  d[campo] = null;
  S.fundo = (S.fundo ?? 0) + 1;
  try { return faz(); } finally { S.fundo--; }
}
/** De quem é uma declaração: segue "export const api = cliente" e memoriza. */
function valorDecl(S, d) {
  if (d.val !== undefined) return d.val ?? { k: 'decl', d };
  if (d.tipo !== 'valor' || !d.v || d.arq.lang === 'py') return { k: 'decl', d };
  return semVolta(S, d, 'val', () => lerValor(S, d)) ?? { k: 'decl', d };
}
/** O que a pessoa escreveu depois do "=" vale mais que o tipo ao lado: o tipo só responde quando o valor não diz nada. */
const vale = (x) => x && x.k !== 'glob' && x.k !== 'param' && x.k !== 'cb' && x.k !== 'aqui' && !(x.k === 'pac' && x.chamado);
const melhor = (x, tipo) => (vale(x) ? x : tipo() ?? x);
function lerValor(S, d) {
  const s = d.arq.esq, i = espaco(s, d.v[0], d.v[1]);
  if (s[i] === '{' || s[i] === '[' || funcaoDe(d)) return { k: 'decl', d };
  const x = melhor(avalia(S, d, i, d.v[1]), () => peloTipo(S, d, /^[\w$]+\s*[!?]?\s*:\s*([\s\S]+?)\s*=$/.exec(s.slice(d.ini, i).trim())?.[1]));
  if (x && vale(x)) d.val = x;
  return d.val ?? { k: 'decl', d };
}
function doNome(S, x) {
  if (!x) return undefined;
  if (x.pacote) return { k: 'pac', pacote: x.pacote, sub: x.sub, nome: x.nome, c: [] };
  if (x.modulo) return { k: 'mod', arq: x.modulo };
  return valorDecl(S, x);
}
const classeDe = (d) => { for (let x = d; x; x = x.pai) if (x.tipo === 'classe') return x; return undefined; };
function raiz(S, d, nome, pos, prof = 0) {
  if (prof > MAX) return undefined;
  if (nome === 'this' || (d.arq.lang === 'py' && nome === 'self')) { const c = classeDe(d); return c ? { k: 'inst', d: c } : d.pai ? { k: 'decl', d: d.pai } : undefined; }
  const pv = paramEmVolta(d, nome, pos);
  if (pv) {
    const t = doParam(S, d, pv.p, prof);
    if (t) return t;
    // db.$transaction(async (tx) => …): o tx vale pelo db
    const s = d.arq.esq, antes = s.slice(Math.max(d.ini, pv.f.ini - 160), pv.f.ini), m = pv.p.i === 0 && /([\w$]+(?:\s*\.\s*[\w$]+)*)\s*\.\s*\$?transaction\s*\(\s*(?:async\s*)?$/.exec(antes);
    if (m) return avalia(S, d, pv.f.ini - antes.length + m.index, pv.f.ini - antes.length + m.index + m[1].length, prof + 1);
    return { k: 'cb', nome, f: pv.f, p: pv.p, c: [] };
  }
  const l = localEm(d, nome, pos);
  if (l) {
    if (l.param !== undefined) return doParam(S, d, l, prof) ?? { k: 'param', i: l.param, chave: l.chave, c: [] };
    if (l.funcao) return { k: 'aqui', nome, f: l.funcao };
    const x = !l.v || l.lista || (pos >= l.v[0] && pos < l.v[1]) ? undefined : avalia(S, d, l.v[0], l.v[1], prof + 1);
    return melhor(l.chave ? prop(S, x, l.chave, prof + 1) : x, () => peloTipo(S, d, l.tipo)) ?? { k: 'aqui', nome };
  }
  const y = daFora(S, d, nome, pos, prof);
  if (y) return y;
  const x = nomeDe(S, d.arq, nome);
  if (x) { const de = d.arq.nomes.get(nome), y = doNome(S, x); return de?.chave && y?.k === 'cli' ? prop(S, y, de.chave) : y; }
  return S.pontes.has(nome) ? { k: 'decl', d: S.pontes.get(nome) } : { k: 'glob', nome, c: [] };
}
/** O nome é da função que está em volta deste trecho? */
function daFora(S, d, nome, pos, prof) {
  const f = foraDe(d);
  if (!f) return undefined;
  const pv = paramEmVolta(f, nome, pos), l = pv ? undefined : localEm(f, nome, pos), solto = { k: 'aqui', nome };
  if (pv) return doParam(S, f, pv.p, prof) ?? solto;
  if (!l) return foraDe(f) ? daFora(S, f, nome, pos, prof + 1) : undefined;
  if (l.param !== undefined) return doParam(S, f, l, prof) ?? solto;
  if (l.funcao) return { k: 'decl', d: interna(f, l.funcao) };
  const x = !l.v || l.lista ? undefined : avalia(S, f, l.v[0], l.v[1], prof + 1), y = melhor(l.chave ? prop(S, x, l.chave, prof + 1) : x, () => peloTipo(S, f, l.tipo));
  return y && y.k !== 'param' && y.k !== 'cb' ? y : solto;
}
/** De quem a classe herda. */
function herda(S, c) { const m = c.arq.lang === 'js' && /\bextends\s+([\w$]+)((?:\s*\.\s*[\w$]+)*)/.exec(c.arq.esq.slice(c.em ?? c.ini, c.arq.esq.indexOf('{', c.em ?? c.ini))); if (!m) return undefined; const x = nomeDe(S, c.arq, m[1]); return x ? doNome(S, x) : undefined; }
function prop(S, x, nome, prof = 0) {
  if (!x || prof > MAX) return undefined;
  if (x.k === 'mod') return doNome(S, exportado(S, x.arq, nome));
  // window.ponte: o que o preload do Electron mostrou para a tela
  if (x.k === 'glob' && !x.c.length && S.pontes.has(nome) && /^(?:window|globalThis|self)$/.test(x.nome)) return { k: 'decl', d: S.pontes.get(nome) };
  if (x.k === 'decl') { if (funcaoDe(x.d) && !filhosDe(x.d)) return undefined; return doNome(S, filhosDe(x.d)?.get(nome)); }
  if (x.k === 'junto') { for (const y of x.l) { const z = prop(S, y, nome, prof + 1); if (z) return z; } return undefined; }
  if (x.k === 'varios') return um(x.l.map((y) => prop(S, y, nome, prof + 1)).filter(Boolean));
  if (x.k === 'tipo') {
    const aqui = { arq: x.t.arq, ini: x.t.corpo?.[0] ?? 0 }, q = membrosDe(x.t).get(nome), y = q?.tipo && peloTipo(S, aqui, q.tipo, prof + 1);
    if (y) return y;
    if (!q) for (const h of cortaTipo(x.t.herda ?? '', ',')) { const z = prop(S, peloTipo(S, aqui, h, prof + 1), nome, prof + 1); if (z) return z; }
    return um(cumpre(S, x.t).map((z) => prop(S, z, nome, prof + 1)).filter(Boolean));
  }
  if ((x.k === 'cb' || x.k === 'param') && S.ctxTrpc && nome === 'ctx' && !x.c.length) return S.ctxTrpc;
  if (x.k === 'lit') {
    const m = x.d.lits ??= new Map(), f = (m.get(x.v[0]) ?? m.set(x.v[0], chaves(x.d.arq, x.v[0], x.v[1], x.d)).get(x.v[0])).get(nome);
    return f && (f.tipo === 'funcao' || funcaoDe(f) ? { k: 'decl', d: f } : avalia(S, x.d, f.v[0], f.v[1], prof + 1));
  }
  if (x.k === 'inst') {
    const f = filhosDe(x.d)?.get(nome);
    if (f?.get) return melhor(retorno(S, f), () => undefined) ?? { k: 'decl', d: f };
    if (f && f.tipo !== 'campo') { if (f.tipo === 'funcao' || funcaoDe(f)) return { k: 'decl', d: f }; const v = valorDecl(S, f); if (v.k !== 'decl' || v.d !== f) return v; const t = peloTipo(S, x.d, /:\s*([^=;]+)/.exec(x.d.arq.esq.slice(f.ini, f.v?.[0] ?? f.fim))?.[1]); return t ?? v; }
    const c = filhosDe(x.d)?.get('constructor'), p = c && funcaoDe(c)?.params.find((y) => y.nome === nome), t = p && peloTipo(S, x.d, p.tipo);
    if (t) return t;
    if (x.d.arq.lang !== 'js') return undefined;
    // campo declarado só com o tipo, ou preenchido no constructor: this.repo = repo
    if (c) { const m = new RegExp(String.raw`\bthis\s*\.\s*${nome.replace(/\$/g, '\\$')}\s*=(?!=)\s*`).exec(x.d.arq.esq.slice(c.ini, c.fim)); if (m) { const a = c.ini + m.index + m[0].length, y = avalia(S, c, a, fimExpr(x.d.arq.esq, a, fimComando(x.d.arq.esq, a, c.fim)), prof + 1); if (vale(y)) return y; } }
    if (f) return peloTipo(S, x.d, /^[^:]*?:\s*([^=;]+)/.exec(x.d.arq.esq.slice(f.ini, f.fim))?.[1], prof + 1);
    const pai = herda(S, x.d);
    if (pai?.k === 'pac' && pai.nome === 'PrismaClient') return { k: 'cli', lib: 'prisma', c: [nome], arq: x.d.arq, em: x.d.ini, env: [] };
    return pai?.k === 'decl' ? prop(S, { k: 'inst', d: pai.d }, nome, prof + 1) : undefined;
  }
  return x.c ? { ...x, c: [...x.c, nome] } : undefined;
}
/** O que uma função do projeto devolve. */
function retorno(S, d) {
  if (d.ret !== undefined) return d.ret ?? undefined;
  return funcaoDe(d) && d.arq.lang !== 'py' ? semVolta(S, d, 'ret', () => melhor(lerRetorno(S, d), () => (d.ret = peloTipo(S, d, voltaDe(d)) ?? null) ?? undefined)) : undefined;
}
/** O tipo que a função diz devolver: "): Pedidos {". */
function voltaDe(d) { const f = funcaoDe(d); return /\)\s*:\s*([^()]+?)\s*(?:\{|=>)?\s*$/.exec(d.arq.esq.slice(d.ini, f.corpo[0]))?.[1]; }
function lerRetorno(S, d) {
  const f = funcaoDe(d), s = d.arq.esq;
  const lit = (a) => { const g = fecha(s, a); return g < 0 ? undefined : { k: 'lit', d, v: [a + 1, g] }; };
  const vale = (a, b) => {
    a = espaco(s, a, b);
    while (s[a] === '(' && fecha(s, a) >= atras(s, b - 1)) { b = fecha(s, a); a = espaco(s, a + 1, b); }
    if (s[a] === '{') return lit(a);
    // const servico = { … }; return servico;
    const so = /^([\w$]+)\s*;?\s*$/.exec(s.slice(a, b)), l = so && localEm(d, so[1], a);
    return l?.v && s[l.v[0]] === '{' && !l.chave ? lit(l.v[0]) : avalia(S, d, a, b);
  };
  if (f.expr) return (d.ret = vale(f.corpo[0], f.corpo[1]) ?? null) ?? undefined;
  for (const m of s.slice(f.corpo[0], f.corpo[1]).matchAll(/\breturn\b\s*/g)) {
    const a = f.corpo[0] + m.index;
    if (emVolta(d, a).length) continue;
    const x = vale(a + m[0].length, fimComando(s, a + m[0].length, f.corpo[1]));
    if (x && x.k !== 'glob' && x.k !== 'param' && x.k !== 'aqui') return (d.ret = x);
  }
  return undefined;
}
function chama(S, d, x, args, novo, prof = 0) {
  if (!x || prof > MAX) return undefined;
  if (x.k === 'varios') return um(x.l.map((y) => chama(S, d, y, args, novo, prof + 1)).filter(Boolean));
  if (x.k === 'pac') { const f = fabrica(S, d, x, args, novo); return f ?? { ...x, chamado: true, c: [...x.c, '()'] }; }
  if (novo) { if (x.k === 'decl' && x.d.tipo === 'classe') { const pai = herda(S, x.d); if (pai?.k === 'pac' && pai.nome === 'PrismaClient') return { k: 'cli', lib: 'prisma', c: [], arq: d.arq, em: args[0], env: [] }; return { k: 'inst', d: x.d }; } if (x.k === 'cli' && x.lib === 'mongoose') return { ...x, c: ['new'] }; return x.k === 'glob' ? { ...x, c: [...x.c, '()'] } : undefined; }
  if (x.k === 'decl') return retorno(S, x.d);
  if (x.k === 'cli') { if ((x.lib === 'supabase' && /^(?:schema)$/.test(x.c[x.c.length - 1])) || (x.lib === 'prisma' && /^\$(?:extends|on|use)$/.test(x.c[x.c.length - 1])) || (x.lib === 'rotas' && /^(?:basePath|use|prefix)$/.test(x.c[x.c.length - 1]))) return { ...x, c: x.c.slice(0, -1) }; return { ...x, c: [...x.c, '()'] }; }
  return x.c ? { ...x, c: [...x.c, '()'] } : undefined;
}
/** As chamadas em volta da posição, da mais de dentro para a de fora: { nome, ini (onde começa a corrente), em (o parêntese) }. */
function chamadasEmVolta(s, ini, pos) {
  const r = []; let p = 0;
  for (let i = pos - 1; i >= ini; i--) {
    const c = s.charCodeAt(i);
    if (c === 41 || c === 93 || c === 125) p++;
    else if (c === 40 || c === 91 || c === 123) { if (p) p--; else if (c === 40) { const k = atras(s, i - 1), a = Math.max(ini, k - 90), m = /((?:[\w$]+\s*\??\.\s*)*)([\w$]+)\s*(?:<[^()]*>)?$/.exec(s.slice(a, k + 1)); if (m) r.push({ nome: m[2], ini: a + m.index, em: i }); } }
  }
  return r;
}
/** Lê "a.b?.c<T>(…).d" a partir de i: cada passo { n, em, args }. */
function cadeia(s, i, fim) {
  const m0 = NOME.exec(s.slice(i, i + 90));
  if (!m0) return undefined;
  const p = [{ n: m0[0], em: i }];
  let j = i + m0[0].length;
  for (;;) {
    let k = espaco(s, j, fim);
    if (k >= fim) break;
    if (s[k] === '!' && s[k + 1] !== '=') { j = k + 1; continue; }
    const ponto = s[k] === '.' ? k + 1 : s[k] === '?' && s[k + 1] === '.' ? k + 2 : -1;
    if (ponto > 0) {
      k = espaco(s, ponto, fim);
      const m = /^#?[A-Za-z_$][\w$]*/.exec(s.slice(k, k + 90));
      if (m) { p.push({ n: m[0], em: k }); j = k + m[0].length; continue; }
      if (s[k] !== '(') break;
    }
    if (s[k] === '<') { const g = /^<[\w$\s.,|&[\]{}:;'"<>?=]{0,300}?>\s*(?=\()/.exec(s.slice(k, k + 310)); if (!g) break; k += g[0].length; }
    if (s[k] !== '(') break;
    const f = fecha(s, k), u = p[p.length - 1];
    if (f < 0 || f >= fim) break;
    if (u.args) p.push({ n: '', em: k, args: [k + 1, f] }); else u.args = [k + 1, f];
    j = f + 1;
  }
  return { p, fim: j };
}
/** O valor de uma expressão simples (nomes, pontos, chamadas, new, await, ??). */
function avalia(S, d, ini, fim, prof = 0) {
  if (prof > MAX) return undefined;
  const s = d.arq.esq;
  let i = espaco(s, ini, fim), novo = false, x;
  for (let m; (m = /^(await|new)\b\s*/.exec(s.slice(i, i + 12)));) { if (m[1] === 'new') novo = true; i += m[0].length; }
  let j;
  const imp = /^(?:import|require)\s*\(\s*(['"`])/.exec(s.slice(i, i + 40));
  if (imp) { const a = i + imp[0].length, f = s.indexOf(imp[1], a), z = s.indexOf(')', f); if (f < 0 || z < 0) return undefined; const e = d.arq.cod.slice(a, f), c = S.resolve(d.arq.caminho, e); x = c && S.abre(c) ? { k: 'mod', arq: S.abre(c) } : c || e[0] === '.' ? undefined : { k: 'pac', ...nomeDoPacote(e), nome: s[i] === 'i' ? '*' : 'default', c: [] }; j = z + 1; }
  else if (s[i] === '(') { const f = fecha(s, i); if (f < 0 || f >= fim || /^\s*(?::[^=;]{0,200}?)?=>/.test(s.slice(f + 1, f + 240))) return undefined; x = avalia(S, d, i + 1, f, prof + 1); j = f + 1; }
  if (j === undefined) {
    const c = cadeia(s, i, fim);
    if (!c || /^\s*=>/.test(s.slice(c.fim, c.fim + 20))) return undefined;
    x = raiz(S, d, c.p[0].n, i, prof + 1);
    for (let n = 0; n < c.p.length && x; n++) {
      const t = c.p[n];
      if (n && t.n) x = prop(S, x, t.n, prof + 1);
      if (t.args) { x = chama(S, d, x, t.args, novo, prof + 1); novo = false; }
    }
    j = c.fim;
  } else for (const t of depois(s, j, fim)) { if (t.n) x = prop(S, x, t.n, prof + 1); if (t.args) x = chama(S, d, x, t.args, novo, prof + 1); j = t.fim; }
  // globalThis.prisma ?? new PrismaClient(): vale o lado que se conhece
  const op = /^\s*(?:\?\?|\|\|)=?\s*/.exec(s.slice(j, Math.min(fim, j + 40)));
  if (op) { const y = avalia(S, d, j + op[0].length, fim, prof + 1); if (y && (!x || x.k === 'glob' || x.k === 'decl' || y.k === 'cli')) return y; }
  return x;
}
/** Os passos ".b(…).c" que vêm depois de um parêntese. */
function depois(s, j, fim) { const k = espaco(s, j, fim); if (s[k] !== '.' && !(s[k] === '?' && s[k + 1] === '.')) return []; const a = espaco(s, k + (s[k] === '.' ? 1 : 2), fim), c = cadeia(s, a, fim); return c ? c.p.map((t, n) => ({ ...t, fim: n === c.p.length - 1 ? c.fim : t.em })) : []; }

module.exports = { MAX, SERVICOS, ARMAZENS, HTTP, abreDe, fimExpr, lerFuncao, funcaoDe, foraDe, interna, funcoes, locais, localEm, emVolta, paramEmVolta, envDe, peloTipo, valorDecl, doNome, classeDe, raiz, herda, prop, retorno, chama, chamadasEmVolta, cadeia, depois, avalia };
