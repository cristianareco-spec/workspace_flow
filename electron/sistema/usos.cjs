/**
 * Por dentro (0.43) · o que um pedaço de código usa: APIs, tabelas, telas, serviços de fora, arquivos.
 * usosDe(S, d) olha uma declaração uma vez só e guarda: { usos, refs (outras declarações que ela chama), moldes, guarda }.
 */
const { fecha, partes } = require('./texto.cjs');
const { espaco, atras, filhosDe, chaves } = require('./modulos.cjs');
const V = require('./valores.cjs');
const E = require('./enderecos.cjs');
const { tabela, acha, usosSql } = require('./banco.cjs');

const RESERVADAS = new Set('const let var function return if else for while do switch case break continue new class extends import from export default async await try catch finally throw typeof instanceof in of delete void yield static public private protected readonly as is type interface enum true false null undefined NaN def elif except lambda pass raise with not and or None True False global nonlocal assert print'.split(' '));
const VERBOS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
/** Nomes que só fazem sentido como conferência de quem está pedindo. */
const GUARDA = /^(?:(?:require|ensure|exig\w*|check|verify|verifica\w*|validate|valida\w*|assert|with|is|use|protege\w*|protect)_?(?:(?:Current|Server|Valid|Admin|Api|Supabase|Firebase|Clerk)_?)?(?:Auth\w*|Login|Logad[oa]|Logged_?In|Sess(?:ion|ao)|User|Usuario|Token|Id_?Token|Jwt|Admin|Permiss\w*|Role|Acesso|Access)(?:_?(?:OrThrow|Middleware|Session|Token))?|get_?(?:current|auth\w*|session|server)_?(?:user|session)|autentic\w*|authenticat\w*|autoriza\w*|authoriz(?:e|ation|er)\w*|auth_?(?:middleware|guard|required|check)?|login_?required|jwt_?(?:required|verify)|proteg(?:er|id[oa])|protect(?:ed)?|currentUser|isAuthenticated)$/i;
const NAO_GUARDA = /^(?:authors?|authored|useAuth(?:orInfo)?)$/i;

const novoUso = (r, x) => { r.usos.push(x); };
const cabeca = (d) => d.em ?? d.ini;
function guarda(r, d, em, jeito) { if (!r.guarda || em < r.guarda.em) r.guarda = { d, em, jeito }; }

/* ---------- Chamadas pela rede ---------- */
/** O método escrito nas opções: "POST", { p, k } (vem de fora), { opc } (as opções inteiras vêm de fora) ou undefined (não dá para saber). */
function metodoDe(S, d, v) {
  if (!v) return 'GET';
  const s = d.arq.esq, i = espaco(s, v[0], v[1]);
  if (s[i] === '{') {
    const a = i + 1, f = fecha(s, i), k = chaves(d.arq, a, f, d).get('method');
    if (k?.v) { const m = E.moldes(S, d, k.v[0], k.v[1])[0], u = m[0]; return typeof u === 'string' && m.length === 1 ? u.toUpperCase() : u?.p !== undefined ? { p: u.p, k: u.k, l: u.l } : undefined; }
    // { ...opcoes }: o método pode estar lá dentro
    const e = /\.\.\.\s*([\w$]+)/.exec(s.slice(a, f));
    if (e) { const m = metodoDe(S, d, [a + e.index + e[0].length - e[1].length, a + e.index + e[0].length]); return m === undefined ? 'GET' : m; }
    return 'GET';
  }
  const n = /^[\w$]+$/.exec(s.slice(i, v[1]).trim());
  if (!n) return undefined;
  const pv = V.paramEmVolta(d, n[0], i);
  if (pv) return pv.f.nome && !pv.p.chave ? { opc: pv.p.i, l: pv.f } : undefined;
  const l = V.localEm(d, n[0], i);
  if (l?.param !== undefined) return l.chave ? undefined : { opc: l.param };
  if (l?.v && s[l.v[0]] === '{') return metodoDe(S, d, l.v);
  return undefined;
}
/** Resolve o método de quem embrulha o fetch com o que foi passado nesta chamada. */
function metodoAqui(S, d, m, args) {
  if (m === undefined || typeof m === 'string') return m;
  if (m.opc !== undefined) return metodoDe(S, d, args[m.opc]);
  const a = E.argumento(S, d, args, m.p, m.k);
  if (!a) return args[m.p] ? undefined : 'GET';
  if (a.falta) return 'GET';
  if (a.molde) return { p: a.molde[0].p, k: a.molde[0].k };
  const t = E.moldes(S, a.d, a.v[0], a.v[1])[0];
  return t.length === 1 && typeof t[0] === 'string' ? t[0].toUpperCase() : t[0]?.p !== undefined ? { p: t[0].p, k: t[0].k, l: t[0].l } : undefined;
}
/** Um pedaço de molde por escrito, para saber se dois são o mesmo. */
const dizMolde = (m) => m.map((x) => (typeof x === 'string' ? `"${x}"` : x.p !== undefined ? `p${x.p}.${x.k ?? ''}@${x.l?.ini ?? ''}` : x.base ? `b${x.env ?? ''}` : 'x')).join('+');
const MAX_MOLDES = 10;
/** Uma função que se chama de novo ("tenta outra vez") repetiria o próprio molde para sempre: cada um entra uma vez só. */
function guardaMolde(l, w) {
  const k = `${dizMolde(w.m)}|${typeof w.metodo === 'object' ? JSON.stringify([w.metodo.p, w.metodo.k, w.metodo.opc]) : w.metodo}|${w.serve ?? ''}`;
  if (l.length < MAX_MOLDES && !l.some((x) => x.k === k)) l.push({ ...w, k });
}
/** Uma chamada: se o endereço depende do que a função recebe, ela é um embrulho e quem responde é quem a chama. */
function rede(r, m, metodo, em, mais) {
  const deFora = m.find((x) => x.p !== undefined) ?? (metodo && typeof metodo === 'object' ? metodo : undefined);
  if (!deFora) { novoUso(r, { t: 'http', m, metodo, em, ...mais }); return; }
  const dono = deFora.l;
  guardaMolde(dono ? (r.moldesDe.get(dono) ?? r.moldesDe.set(dono, []).get(dono)) : r.moldes, { m: dono ? m.map((x) => (x.l === dono ? { p: x.p, k: x.k } : x)) : m, metodo: metodo?.l ? { ...metodo, l: undefined } : metodo, em, ...mais });
}
/** Aplica os embrulhos de uma função nos argumentos desta chamada. */
function embrulho(S, d, r, lista, args, em) {
  for (const w of [...lista]) for (const m of E.aplica(S, d, w.m, args)) rede(r, m, metodoAqui(S, d, w.metodo, args), em, { serve: w.serve });
}
const args = (d, t) => (t?.args ? partes(d.arq.esq, ...t.args) : []);
/** axios.get(url, …), axios({ url, method }), api.post(…), com ou sem a base do cliente. */
function cliente(S, d, r, c, t, em, x) {
  const a = args(d, t), s = d.arq.esq;
  let base = [[]];
  if (x?.opcoes) { const f = partes(x.d.arq.esq, ...x.opcoes), o = E.argumento(S, x.d, f, 0, 'baseURL'), o2 = E.argumento(S, x.d, f, 0, 'prefixUrl') ?? E.argumento(S, x.d, f, 0, 'baseUrl'), v = o?.v ? o : o2?.v ? o2 : undefined; if (v) base = E.moldes(S, v.d, v.v[0], v.v[1]); }
  const poe = (l, metodo) => { for (const m of l) for (const b of base) { const inteiro = typeof m[0] === 'string' && /^(?:https?:)?\/\//.test(m[0]); rede(r, inteiro || !b.length ? m : [...b.map((y, i) => (typeof y === 'string' && i === b.length - 1 ? y.replace(/\/$/, '') : y)), ...(typeof m[0] === 'string' && !m[0].startsWith('/') ? ['/'] : []), ...m], metodo, em); } };
  const nome = c.filter((n) => n !== '()').pop();
  if (nome && VERBOS.has(nome.toLowerCase())) { if (a[0]) poe(E.moldes(S, d, ...a[0]), nome.toUpperCase()); return; }
  if (!nome || nome === 'request' || nome === 'default' || nome === 'raw' || nome === 'fetch') {
    if (!a[0]) return;
    const i = espaco(s, ...a[0]);
    if (s[i] === '{') { const k = chaves(d.arq, i + 1, fecha(s, i), d).get('url'); if (k?.v) poe(E.moldes(S, d, k.v[0], k.v[1]), metodoDe(S, d, a[0])); return; }
    const l = E.argumento(S, d, a, 0, 'url');
    if (l?.molde) { rede(r, l.molde, { opc: l.molde[0].p }, em); return; }
    poe(E.moldes(S, d, ...a[0]), metodoDe(S, d, a[1]));
  }
}

/* ---------- Banco e arquivos ---------- */
const nomeado = (S, nome) => acha(S, nome)?.nome ?? nome;
const naTabela = (S, r, nome, grava, em, selo) => novoUso(r, { t: 'fio', tipo: grava ? 'grava' : 'le', para: `tabela:${nomeado(S, nome)}`, em, selo, nasce: () => tabela(S, nome) });
const guardado = (r, onde, nome, grava, em) => novoUso(r, { t: 'fio', tipo: grava ? 'grava' : 'le', para: `armazem:${onde}`, em, nasce: () => ({ id: `armazem:${onde}`, tipo: 'armazem', nome }) });
const fora = (r, servico, em, env, mais) => novoUso(r, { t: 'fora', servico, em, env, ...mais });
const LE_ORM = /^(?:find\w*|count\w*|aggregate\w*|groupBy|exists?|distinct|query|createQueryBuilder|select|where|first|get\w*|all|on(?:Snapshot)?|estimated\w*|paginate|lean|populate)$/, GRAVA_ORM = /^(?:create\w*|insert\w*|update\w*|upsert\w*|delete\w*|remove|save|destroy|softDelete|restore|increment|decrement|replaceOne|bulk\w*|findOneAnd(?:Update|Delete|Replace)|findByIdAnd(?:Update|Delete)|del|add|set|truncate|merge)$/;
const dePrismaLe = /^(?:find\w+|count|aggregate|groupBy)$/, dePrismaGrava = /^(?:create\w*|update\w*|upsert|delete\w*)$/;
const discoGrava = /^(?:write\w*|append\w*|createWriteStream|rm\w*|unlink\w*|rename\w*|copy\w*|cp\w*|output\w*|move\w*|truncate\w*|emptyDir\w*)$/, discoLe = /^(?:read\w*|createReadStream|open\w*)$/;

/** Cada cliente conhecido: o que os passos depois dele querem dizer. p: a corrente inteira; n: o primeiro passo depois do cliente. */
const LIBS = {
  supabase(S, d, r, p, n) {
    const [a, b] = [p[n], p[n + 1]], txt = (t) => (t?.args && args(d, t)[0] ? E.textoFixo(S, d, ...args(d, t)[0]) : undefined);
    if (!a) return;
    if ((a.n === 'from' || a.n === 'table') && a.args) {
      const nome = txt(a), grava = p.slice(n + 1).some((t) => /^(?:insert|update|upsert|delete)$/.test(t.n));
      if (nome) naTabela(S, r, nome, grava, a.em); else novoUso(r, { t: 'lacuna', tipo: 'tabela', em: a.em });
    } else if (a.n === 'storage' && b?.n === 'from') {
      const nome = txt(b); if (nome) guardado(r, nome, nome, p.slice(n + 2).some((t) => /^(?:upload\w*|update|remove|move|copy|createSignedUploadUrl)$/.test(t.n)), b.em);
    } else if (a.n === 'rpc') { const nome = txt(a); if (nome) novoUso(r, { t: 'fio', tipo: 'chama', para: S.rotinas.get(nome.toLowerCase())?.id ?? `rotina:${nome}`, em: a.em, nasce: () => S.rotinas.get(nome.toLowerCase()) ?? { id: `rotina:${nome}`, tipo: 'rotina', nome } }); }
    else if (a.n === 'functions' && b?.n === 'invoke') { const nome = txt(b); if (nome) novoUso(r, { t: 'funcao', nome: nome.split(/[/?]/)[0], em: b.em }); }
    else if (a.n === 'auth' && b) { if (/^(?:getUser|getClaims|getSession|get_user)$/.test(b.n)) guarda(r, d, b.em, 'login'); else if (b.args && !/^(?:onAuthStateChange|startAutoRefresh|stopAutoRefresh)$/.test(b.n)) fora(r, 'supabase auth', b.em, []); else if (b.n === 'admin') fora(r, 'supabase auth', b.em, []); }
    else if (a.n === 'channel') for (const t of p.slice(n + 1)) if (t.n === 'on' && t.args) { const m = /\btable\s*:\s*['"`]([\w.]+)/.exec(d.arq.cod.slice(...t.args)); if (m) naTabela(S, r, m[1], false, t.em); }
  },
  prisma(S, d, r, p, n) {
    const [a, b] = [p[n], p[n + 1]];
    if (!a || !b?.args || a.n[0] === '$') return;
    if (dePrismaLe.test(b.n) || dePrismaGrava.test(b.n)) naTabela(S, r, S.modelos.get(a.n) ?? a.n[0].toUpperCase() + a.n.slice(1), dePrismaGrava.test(b.n), a.em);
  },
  drizzle(S, d, r, p, n) {
    const alvo = (t) => { const a = args(d, t)[0], c = a && V.cadeia(d.arq.esq, espaco(d.arq.esq, ...a), a[1]); return c && deDrizzle(S, d, c.p); };
    if (p[n]?.n === 'query' && p[n + 1]) { const t = [...S.doDecl].find(([x]) => x.nome === p[n + 1].n); naTabela(S, r, t?.[1] ?? p[n + 1].n, false, p[n + 1].em); return; }
    for (const t of p.slice(n)) if (t.args && /^(?:insert|update|delete|from|\w*[jJ]oin)$/.test(t.n)) { const nome = alvo(t); if (nome) naTabela(S, r, nome, /^(?:insert|update|delete)$/.test(t.n), t.em); }
  },
  repo(S, d, r, p, n, x) { const a = p[n]; if (a?.args && (LE_ORM.test(a.n) || GRAVA_ORM.test(a.n)) && a.n !== 'create') naTabela(S, r, x.tabela, GRAVA_ORM.test(a.n), a.em); },
  mongoose(S, d, r, p, n, x) {
    const nome = E.textoFixo(S, x.d, ...(partes(x.d.arq.esq, ...x.args)[0] ?? [0, 0])), a = p[n];
    if (nome && a?.args && (LE_ORM.test(a.n) || GRAVA_ORM.test(a.n))) naTabela(S, r, nome, GRAVA_ORM.test(a.n) || p.slice(n).some((t) => /^(?:delete|update|remove)(?:One|Many)?$/.test(t.n)), a.em);
  },
  firestore(S, d, r, p, n) { colecao(S, d, r, p, n, /^(?:collection|doc|collectionGroup)$/); },
  mongodb(S, d, r, p, n) { colecao(S, d, r, p, n, /^collection$/); },
  knex(S, d, r, p, n) { const t = p.slice(0, n + 1).reverse().find((y) => y.args) ?? p[n], nome = t?.args && args(d, t)[0] && E.textoFixo(S, d, ...args(d, t)[0]); if (nome && /^[\w.]+$/.test(nome)) naTabela(S, r, nome, p.slice(n).some((y) => GRAVA_ORM.test(y.n)), t.em); },
  kysely(S, d, r, p, n) { for (const t of p.slice(n)) if (t.args && /^(?:selectFrom|insertInto|replaceInto|updateTable|deleteFrom|mergeInto|\w*Join)$/.test(t.n)) { const a = args(d, t)[0], nome = a && E.textoFixo(S, d, ...a); if (nome) naTabela(S, r, nome.trim().split(/\s/)[0], !/^selectFrom$|Join$/.test(t.n), t.em); } },
  sql() { /* o texto do SQL é lido à parte */ },
  sdk(S, d, r, p, n, x) {
    if (x.servico === 'stripe' && p.slice(n).some((t) => t.n === 'constructEvent' || t.n === 'constructEventAsync')) { guarda(r, d, p[n].em, 'assinatura'); novoUso(r, { t: 'avisa', servico: 'stripe', em: p[n].em, env: x.env }); return; }
    const t = p.slice(n).find((y) => y.args);
    if (t) fora(r, x.servico, p[n].em, x.env);
  },
  armazem(S, d, r, p, n, x) { const t = p.slice(n).find((y) => y.args); if (t) guardado(r, x.onde, x.onde, !/^(?:get|h?getall|hget|mget|lrange|smembers|exists|keys|list|head|download|ttl|zrange|scan)/i.test(t.n) && !/\bnew\s+(?:Get|List|Head)\w*Command\b/.test(d.arq.esq.slice(...t.args)), p[n].em); },
  http(S, d, r, p, n, x) { const t = p.slice(n).find((y) => y.args) ?? (n > 0 && p[n - 1].args ? p[n - 1] : undefined); if (t) cliente(S, d, r, t === p[n - 1] ? [] : [t.n], t, t.em, x); },
  trpc(S, d, r, p, n, x) { if (x.c.some((c) => /^createCaller/.test(c))) LIBS.trpcTela(S, d, r, p, n, x); },
  /** api.post.cria.useMutation(), trpc.post.lista.query(), await api.post.ultimo(): o caminho de nomes é o procedimento. */
  trpcTela(S, d, r, p, n, x) {
    if (x.c.some((c) => LIGA_TRPC.test(c))) return;
    const antes = x.c.filter((c) => c !== '()'), nomes = [...antes, ...p.slice(n).map((t) => t.n)];
    for (let a = 0; a < nomes.length; a++) for (let b = nomes.length; b > a; b--) {
      const nome = nomes.slice(a, b).join('.'), t = p[n + b - 1 - antes.length], z = nomes[b];
      if (!S.trpc?.has(nome)) continue;
      if (t && (z ? LIGA_TRPC.test(z) : t.args)) novoUso(r, { t: 'procedimento', nome, em: t.em });
      return;
    }
    const i = nomes.findIndex((c) => LIGA_TRPC.test(c));
    if (S.trpc?.size && i > antes.length && p[n + i - antes.length]?.args) novoUso(r, { t: 'procedimento', nome: nomes.slice(antes.length, i).join('.'), em: p[n].em });
  },
  rotas() {}, tabela() {},
};
const LIGA_TRPC = /^(?:use\w*(?:Query|Queries|Mutation|Subscription)|query|mutate|mutateAsync|subscribe|\w*[qQ]ueryOptions|mutationOptions|subscriptionOptions|(?:pre)?fetch\w*|ensure\w*Data)$/;
function colecao(S, d, r, p, n, re) {
  const t = p.slice(n).find((y) => re.test(y.n) && y.args), a = t && args(d, t)[0], nome = a && E.textoFixo(S, d, ...a);
  if (!nome) return;
  const op = p.slice(n).filter((y) => y !== t && y.args);
  naTabela(S, r, nome.split('/')[0], op.some((y) => GRAVA_ORM.test(y.n)), t.em, op.length ? undefined : 'suposicao');
}
/** O nome da tabela por trás de um valor do Drizzle (schema.pedidos, pedidos). */
function deDrizzle(S, d, p) {
  let x = V.raiz(S, d, p[0].n, p[0].em);
  if (x?.k === 'mod') { const m = p[1] && x.arq.nomes.get(p[1].n)?.decl; return m && S.doDecl.get(m); }
  const de = d.arq.nomes.get(p[0].n);
  if (de?.decl && S.doDecl.has(de.decl)) return S.doDecl.get(de.decl);
  const y = de?.de && S.resolve(d.arq.caminho, de.de), m = y && S.abre(y);
  if (m) { const k = m.nomes.get(de.nome)?.decl; if (k && S.doDecl.has(k)) return S.doDecl.get(k); }
  // re-exportada por outro arquivo
  for (const [k, nome] of S.doDecl) if (k.nome === (de?.nome ?? p[0].n)) return nome;
  return undefined;
}

/* ---------- Pacotes e nomes globais ---------- */
const NAVEGA = /^(?:next\/navigation|next\/router|react-router(?:-dom)?|@remix-run\/\w+|@tanstack\/react-router|expo-router|wouter|vue-router|\$app\/navigation|@react-navigation\/\w+|@reach\/router)$/;
const link = (r, l, em) => { for (const m of l) novoUso(r, { t: 'link', m, em }); };
function pacote(S, d, r, p, n, x) {
  const pac = x.sub && /^(?:next|firebase|\$app)$/.test(x.pacote) ? `${x.pacote}/${x.sub}` : x.pacote, u = p[p.length - 1], corrente = [x.nome === '*' || x.nome === 'default' ? undefined : x.nome, ...p.slice(n).map((t) => t.n)].filter(Boolean), t = p.slice(Math.max(0, n - 1)).find((y) => y.args), ult = corrente[corrente.length - 1];
  if (HTTP(x.pacote)) { const y = p.slice(n).find((q) => q.args) ?? (p[n - 1]?.args ? p[n - 1] : undefined); if (y) cliente(S, d, r, y === p[n - 1] ? (VERBOS.has(x.nome) ? [x.nome] : []) : [y.n], y, y.em); return; }
  if (x.pacote === 'swr') { swr(S, d, r, p[n - 1] ?? p[0]); return; }
  if (x.pacote === 'fs' || x.pacote === 'fs-extra' || (x.pacote === 'node:fs')) { if (t && ult) { if (discoGrava.test(ult)) guardado(r, 'disco', 'Arquivos no computador', true, u.em); else if (discoLe.test(ult)) guardado(r, 'disco', 'Arquivos no computador', false, u.em); } return; }
  if (x.pacote === 'electron') {
    if (corrente[0] === 'net' && /^(?:fetch|request)$/.test(corrente[1] ?? '') && t) { const a = args(d, t); if (a[0]) for (const m of E.moldes(S, d, ...a[0])) rede(r, m, metodoDe(S, d, a[1]), u.em); return; }
    canal(S, d, r, corrente, p); return;
  }
  if (NAVEGA.test(pac)) { navega(S, d, r, corrente, x, p, n); return; }
  if (pac === 'firebase/firestore' || x.pacote === '@firebase/firestore') { fire(S, d, r, corrente[0], t); return; }
  if (pac === 'firebase/storage' && t && /^(?:upload\w*|deleteObject|getDownloadURL|getBytes|listAll)$/.test(corrente[0] ?? '')) { guardado(r, 'firebase', 'Arquivos do Firebase', /^(?:upload|delete)/.test(corrente[0]), p[0].em); return; }
  if (pac === 'firebase/auth' && t && /^(?:signIn\w*|createUser\w*|signOut|sendPasswordResetEmail)$/.test(corrente[0] ?? '')) { fora(r, 'firebase auth', p[0].em, []); return; }
  if (/^(?:jsonwebtoken|jose)$/.test(x.pacote) && /^(?:verify|jwtVerify)$/.test(ult ?? '')) { guarda(r, d, u.em, 'login'); return; }
  if (/^(?:next-auth|@clerk|@auth|better-auth|lucia|passport|express-jwt|@kinde-oss|@auth0|iron-session)\b/.test(x.pacote) && t && /^(?:auth|currentUser|getServerSession|getToken|getAuth|requireAuth|authenticate|validateSession|expressjwt|getSession|withApiAuthRequired|clerkMiddleware|authMiddleware|getIronSession)$/.test(ult ?? x.nome)) { guarda(r, d, u.em, 'login'); return; }
  if (V.SERVICOS[x.pacote] && t && !/^(?:setApiKey|config|init\w*|defineConfig|Provider)$/i.test(ult ?? '')) { fora(r, V.SERVICOS[x.pacote], p[0].em, V.envDe(d.arq, ...t.args)); return; }
  if (V.ARMAZENS[x.pacote] && t) guardado(r, V.ARMAZENS[x.pacote], V.ARMAZENS[x.pacote], !/^(?:get|list|head|download)/.test(ult ?? ''), p[0].em);
}
const HTTP = (p) => V.HTTP.has(p) || p === 'requests' || p === 'httpx' || p === 'aiohttp';
/** useSWR('/api/x', busca), useSWR([url, token], …), useSWR(() => …). */
function swr(S, d, r, t) {
  const a = args(d, t), s = d.arq.esq;
  if (!a[0]) return;
  let [i, f] = a[0]; i = espaco(s, i, f);
  if (s[i] === '[') { const g = partes(s, i + 1, fecha(s, i))[0]; if (!g) return; [i, f] = g; }
  const fn = V.lerFuncao(s, i, f);
  if (fn?.expr) [i, f] = fn.corpo;
  const m = E.moldes(S, d, i, f), ref = a[1] && /^[\w$.]+$/.exec(s.slice(...a[1]).trim()), c = ref && V.cadeia(s, espaco(s, ...a[1]), a[1][1]), x = c && E.quem(S, d, c.p, 0), w = x?.k === 'decl' ? usosDe(S, x.d).moldes : [];
  if (w.length) { embrulho(S, d, r, w, [[i, f]], t.em); return; }
  for (const k of m) if (!E.endereco(k).nada) rede(r, k, 'GET', t.em);
}
/** ipcRenderer.invoke('canal') chama a parte do programa que mexe no computador. */
function canal(S, d, r, c, p) {
  const t = p.find((y) => /^(?:invoke|send|sendSync|sendToHost|postMessage)$/.test(y.n) && y.args);
  if (!c.includes('ipcRenderer') || !t) return;
  for (const m of args(d, t)[0] ? E.moldes(S, d, ...args(d, t)[0]) : []) {
    const fora = m.find((x) => x.p !== undefined);
    if (fora) rede(r, m, 'CANAL', t.em, { serve: 'canal' });
    else if (m.length === 1 && typeof m[0] === 'string') novoUso(r, { t: 'canal', nome: m[0], em: t.em }); else novoUso(r, { t: 'lacuna', tipo: 'endereco', em: t.em });
  }
}
/** navigate('/x'), router.push('/x'), redirect('/x'). */
function navega(S, d, r, c, x, p, n) {
  const t = p.slice(Math.max(0, n - 1)).reverse().find((y) => y.args);
  if (!t || (x.chamado ? !(/^(?:push|replace|navigate|prefetch)$/.test(t.n) || t === p[n - 1]) : !/^(?:redirect|permanentRedirect|navigate|goto|redirectDocument)$/.test(c[c.length - 1] ?? ''))) { if (!(c.includes('router') && /^(?:push|replace|navigate)$/.test(t?.n ?? ''))) return; }
  const a = args(d, t)[0];
  if (!a) return;
  const o = E.argumento(S, d, [a], 0, 'pathname') ?? {}, o2 = o.v ? o : E.argumento(S, d, [a], 0, 'to') ?? {};
  link(r, d.arq.esq[espaco(d.arq.esq, ...a)] === '{' ? (o2.v ? E.moldes(S, d, ...o2.v) : []) : E.moldes(S, d, ...a), t.em);
}
function fire(S, d, r, nome, t) {
  if (!t || !/^(?:get\w*|onSnapshot|add\w+|set\w+|update\w+|delete\w+|query)$/.test(nome ?? '') || nome === 'query') return;
  const achaCol = (a, f, prof = 0) => { const m = /\b(?:collection|doc|collectionGroup)\s*\(\s*[^,()]+,\s*(['"`])/.exec(d.arq.esq.slice(a, f)); if (m) { const i = a + m.index + m[0].length, z = d.arq.esq.indexOf(m[1], i); return d.arq.cod.slice(i, z).split('/')[0]; } const v = /^\s*([\w$]+)/.exec(d.arq.esq.slice(a, f)), l = v && prof < 3 && V.localEm(d, v[1], a); return l?.v ? achaCol(l.v[0], l.v[1], prof + 1) : undefined; };
  const c = achaCol(...t.args);
  if (c) naTabela(S, r, c, !/^(?:get|on)/.test(nome), t.em);
}
function global(S, d, r, p, n, x) {
  const nomes = [x.nome, ...p.slice(1).map((t) => t.n)], t = p.find((y) => y.args);
  let k = 0;
  if (/^(?:window|globalThis|self)$/.test(x.nome) && nomes[1]) k = 1;
  const g = nomes[k];
  if ((g === 'fetch' || g === '$fetch' || g === 'useFetch') && p[k]?.args) { const a = args(d, p[k]); if (a[0]) for (const m of E.moldes(S, d, ...a[0])) rede(r, m, metodoDe(S, d, a[1]), p[k].em); return; }
  if (/^(?:localStorage|sessionStorage)$/.test(g)) { const f = p[k + 1]; if (f?.args) guardado(r, 'navegador', 'Guardado no navegador', f.n !== 'getItem' && f.n !== 'key', f.em); return; }
  if (g === 'indexedDB' && t) { guardado(r, 'navegador', 'Guardado no navegador', true, p[k].em); return; }
  if (g === 'navigator' && p[k + 1]?.n === 'sendBeacon') { const a = args(d, p[k + 1])[0]; if (a) for (const m of E.moldes(S, d, ...a)) rede(r, m, 'POST', p[k + 1].em); return; }
  if ((g === 'EventSource' || g === 'WebSocket') && p[k].args) { const a = args(d, p[k])[0]; if (a) for (const m of E.moldes(S, d, ...a)) rede(r, m, g === 'EventSource' ? 'GET' : undefined, p[k].em); return; }
  if (g === 'Deno' && /^(?:write|read)\w*File/.test(p[k + 1]?.n ?? '')) { guardado(r, 'disco', 'Arquivos no computador', p[k + 1].n.startsWith('write'), p[k + 1].em); return; }
  if (/^(?:navigateTo|\$router)$/.test(g) && t) { const a = args(d, t)[0]; if (a) link(r, E.moldes(S, d, ...a), t.em); return; }
  // window.ponte.notas.salvar(…): o que o preload do Electron mostrou para a tela
  const ponte = S.pontes.get(g);
  if (ponte) daqui(S, d, r, { k: 'decl', d: ponte }, p, k);
}

/* ---------- Uma corrente de nomes ---------- */
const JS_REACT = /\b(?:React\s*\.\s*)?(?:Pure)?Component\b/;
/** Classe usada como componente de tela: conta inteira. */
const ehTela = (c) => /\bextends\b/.test(c.arq.esq.slice(cabeca(c), cabeca(c) + 200)) && JS_REACT.test(c.arq.esq.slice(cabeca(c), cabeca(c) + 200));
function refere(S, d, r, alvo, em, acesso, duvida) {
  if (alvo === d || S.doDecl.has(alvo)) return;
  if (alvo.tipo === 'classe' && !ehTela(alvo)) { const c = filhosDe(alvo)?.get('constructor') ?? filhosDe(alvo)?.get('__init__'); if (c && c !== d) r.refs.push({ d: c, em, duvida }); return; }
  // Um objeto cheio de funções passado inteiro não quer dizer que todas são chamadas.
  if (alvo.v && !acesso && alvo.arq.esq[espaco(alvo.arq.esq, ...alvo.v)] === '{') { const f = filhosDe(alvo); if (f && [...f.values()].some((x) => x.tipo === 'funcao' || V.funcaoDe(x))) return; }
  r.refs.push({ d: alvo, em, duvida });
}
/** Anda pela corrente a partir de um valor já conhecido no passo n. */
function daqui(S, d, r, x, p, n, novo, duvida) {
  for (let k = n; ; k++) {
    if (!x) return;
    // Mais de uma classe cumpre a mesma interface: segue todas, como suposição.
    if (x.k === 'varios') { for (const y of x.l) daqui(S, d, r, y, p, k, novo, true); return; }
    const t = p[k];
    if (t.args && x.k === 'decl' && !novo) { const w = usosDe(S, x.d); if (w.moldes.length) embrulho(S, d, r, w.moldes, args(d, t), t.em); }
    if (x.k === 'cli') { LIBS[x.lib]?.(S, d, r, p, k + 1 - (t.args && x.lib === 'knex' && !x.c.length ? 1 : 0), x); return; }
    if (x.k === 'pac') {
      if (t.args) { const y = V.chama(S, d, x, t.args, novo); if (y?.k === 'cli' && p[k + 1]) { LIBS[y.lib]?.(S, d, r, p, k + 1, y); return; } }
      pacote(S, d, r, p, k + 1, x); return;
    }
    if (x.k === 'glob') { global(S, d, r, p, k, x); return; }
    const ult = k === p.length - 1;
    if (x.k === 'decl') {
      if (t.args || ult) { refere(S, d, r, x.d, t.em, d.arq.esq[espaco(d.arq.esq, t.em + t.n.length, d.fim)] === '[', duvida); if (ult) return; }
      const y = t.args ? V.chama(S, d, x, t.args, novo) : x, z = p[k + 1].n ? V.prop(S, y, p[k + 1].n) : undefined;
      if (!z && !t.args) { refere(S, d, r, x.d, t.em, true, duvida); return; }
      novo = false; x = z; continue;
    }
    if (x.k === 'inst' && novo && t.args) { refere(S, d, r, x.d, t.em, false, duvida); novo = false; }
    if (x.k === 'aqui' && t.args && x.f) { r.locais.push({ f: x.f, args: args(d, t), em: t.em }); return; }
    if (ult) return;
    x = p[k + 1].n ? V.prop(S, x, p[k + 1].n) : undefined;
  }
}

const VAZIO = { usos: [], refs: [], moldes: [], moldesDe: new Map(), locais: [], guarda: undefined };
function usosDe(S, d) {
  if (d.usa) return d.usa;
  // Uma fila de funções que se chamam sem fim não pode derrubar a leitura.
  if ((S.fila ?? 0) > 120) return VAZIO;
  S.fila = (S.fila ?? 0) + 1;
  try { return lerUsos(S, d); } finally { S.fila--; }
}
function lerUsos(S, d) {
  const r = d.usa = { usos: [], refs: [], moldes: [], moldesDe: new Map(), locais: [], guarda: undefined };
  const { arq } = d, s = arq.esq, fim = d.fim, pulos = arq.rotasEm ?? [];
  const re = /[A-Za-z_$][\w$]*/g;
  re.lastIndex = d.ini;
  for (let m; (m = re.exec(s)) && m.index < fim;) {
    const i = m.index, nome = m[0];
    const pulo = pulos.find(([a, b]) => i >= a && i < b && !(d.ini >= a && d.fim <= b));
    if (pulo) { re.lastIndex = pulo[1]; continue; }
    if (RESERVADAS.has(nome)) continue;
    const k = atras(s, i - 1), antes = s[k];
    if (antes === '.' && s[k - 1] !== '.') continue;
    const j = espaco(s, re.lastIndex, fim), dep = s[j];
    if (dep === ':' && (antes === '{' || antes === ',') && arq.lang === 'js') continue;
    if (dep === '=' && s[j + 1] !== '=' && s[j + 1] !== '>') continue;
    if ((i === cabeca(d) && d.tipo !== 'arquivo') || (d.nome === nome && i < (V.funcaoDe(d)?.corpo[0] ?? d.v?.[0] ?? d.ini))) continue;
    const c = V.cadeia(s, i, fim);
    if (!c) continue;
    // (window as any).ponte.salvar(…) e (await cliente()).from(…): a corrente continua depois do parêntese
    const ab = antes === '(' ? k : /\(\s*await$/.test(s.slice(Math.max(0, k - 12), k + 1)) ? s.lastIndexOf('(', k) : -1;
    if (ab >= 0) { const f = fecha(s, ab); if (f > 0 && /^\s*(?:as\s[^()]*)?$/.test(s.slice(c.fim, f))) c.p.push(...V.depois(s, f + 1, fim)); }
    const novo = /\bnew$/.test(s.slice(Math.max(0, k - 3), k + 1)), ult = c.p[c.p.length - 1].n;
    // require('./disco.cjs').salva(…)
    if (nome === 'require' && c.p[0].args && arq.lang === 'js') { const m = moduloEm(S, d, c.p[0].args), y = m && (c.p[1]?.n ? V.prop(S, { k: 'mod', arq: m }, c.p[1].n) : undefined); if (y) daqui(S, d, r, y, c.p, 1); else if (m && !c.p[1]) doArquivo(S, r, m, i); continue; }
    const x = V.raiz(S, d, nome, i);
    if (GUARDA.test(ult) && !NAO_GUARDA.test(ult) && x && x.k !== 'aqui' && x.k !== 'cb' && x.k !== 'param' && !(x.k === 'glob' && !(d.entrada || arq.lang === 'py')) && !(d.nome === ult)) guarda(r, d, c.p[c.p.length - 1].em, 'login');
    if (arq.lang === 'py' && require('./usosPy.cjs').modelo(S, d, r, c.p, i)) continue;
    // $transaction(async (tx) => tx.pedido.create()) sem saber de onde veio o tx
    if ((!x || x.k === 'cb' || x.k === 'param') && c.p.length > 2 && S.modelos.has(c.p[1].n) && c.p[2].args && (dePrismaLe.test(c.p[2].n) || dePrismaGrava.test(c.p[2].n))) { naTabela(S, r, S.modelos.get(c.p[1].n), dePrismaGrava.test(c.p[2].n), c.p[1].em); continue; }
    if (x) daqui(S, d, r, x, c.p, 0, novo);
    if (c.p[0].n === 'sql' && s[c.fim] === '`') continue;
  }
  // Chamadas às funções de dentro que embrulham o fetch: salvar('/x'). Um embrulho pode chamar outro, por isso as voltas.
  const feito = new Map();
  for (let volta = 0, mudou = true; mudou && volta < 5; volta++) {
    mudou = false;
    for (const l of r.locais) { const w = r.moldesDe.get(l.f), n = feito.get(l) ?? 0; if (w && w.length > n) { feito.set(l, w.length); mudou = true; embrulho(S, d, r, w.slice(n), l.args, l.em); } }
  }
  naHora(S, d, r);
  ligacoes(S, d, r);
  textosSql(S, d, r);
  if (arq.lang === 'js' && !r.guarda && d.entrada) { const m = /['"`]authorization['"`]/i.exec(arq.cod.slice(d.ini, d.fim)); if (m) guarda(r, d, d.ini + m.index, 'segredo'); }
  return r;
}
/** O arquivo do projeto escrito em import('./x') ou require('./x'). */
function moduloEm(S, d, [a, b]) {
  const s = d.arq.esq, i = espaco(s, a, b), f = /['"`]/.test(s[i] ?? '') ? s.indexOf(s[i], i + 1) : -1, c = f < 0 || f >= b ? undefined : S.resolve(d.arq.caminho, d.arq.cod.slice(i + 1, f));
  return c && S.abre(c);
}
/** Um arquivo carregado sem dizer o que se quer dele: vale o que ele faz ao abrir. */
function doArquivo(S, r, arq, em) { for (const [a, b] of arq.soltos) if (!/^\s*(?:import|require)\b/.test(arq.esq.slice(a, a + 20))) { const k = `${a}`, m = arq.pedacos ??= new Map(); r.refs.push({ d: m.get(k) ?? m.set(k, { arq, nome: '', ini: a, fim: b, tipo: 'arquivo' }).get(k), em }); } }
/** import('./x') na hora: o componente preguiçoso, .then((m) => m.f()) e (await import('./x')).f(). */
function naHora(S, d, r) {
  if (d.arq.lang !== 'js') return;
  const s = d.arq.esq, re = /(?<![\w$.])import\s*\(/g;
  re.lastIndex = d.ini;
  for (let m; (m = re.exec(s)) && m.index < d.fim;) {
    const a = m.index + m[0].length, f = fecha(s, a - 1), arq = f > 0 && moduloEm(S, d, [a, f]);
    if (!arq || (d.arq.rotasEm ?? []).some(([x, y]) => m.index >= x && m.index < y && !(d.ini >= x && d.fim <= y))) continue;
    const pega = (nome, passos) => { const x = V.prop(S, { k: 'mod', arq }, nome); if (x) daqui(S, d, r, x, passos ?? [{ n: nome, em: m.index }], 0); };
    let j = espaco(s, f + 1, d.fim);
    const seg = V.depois(s, j, d.fim);
    if (seg[0]?.n === 'then' && seg[0].args) {
      const [x, y] = partes(s, ...seg[0].args)[0] ?? [0, 0], fn = V.lerFuncao(s, x, y), p = fn?.params;
      if (!fn) continue;
      if (p[0]?.chave) { for (const q of p) pega(q.chave); continue; }
      if (!p[0]) continue;
      for (const q of s.slice(...fn.corpo).matchAll(new RegExp(String.raw`(?<![\w$.])${p[0].nome.replace(/\$/g, '\\$')}\s*\.\s*(?=[\w$])`, 'g'))) { const i = fn.corpo[0] + q.index + q[0].length, c = V.cadeia(s, i, fn.corpo[1]); if (c) pega(c.p[0].n, c.p); }
      continue;
    }
    // (await import('./x')).f()
    if (s[j] === ')') { const k = V.depois(s, j + 1, d.fim); if (k[0]?.n) { pega(k[0].n, k); continue; } }
    // const { f } = await import('./x') e const m = await import('./x'): quem usa o nome já o encontra
    if (/(?:=|\breturn)\s*(?:await\s*)?$/.test(s.slice(Math.max(d.ini, m.index - 40), m.index)) && !/=>\s*(?:await\s*)?$/.test(s.slice(Math.max(d.ini, m.index - 40), m.index))) continue;
    if (arq.exps.has('default')) pega('default'); else doArquivo(S, r, arq, m.index);
  }
}
/** <Link href="/x">, <a href>, <NavLink to>. */
function ligacoes(S, d, r) {
  for (const el of d.arq.els ?? []) {
    if (el.ini < d.ini || el.fim > d.fim || /^(?:link|use|image|base|area|Route|Stack\.Screen)$/.test(el.nome)) continue;
    if ((d.arq.rotasEm ?? []).some(([a, b]) => el.ini >= a && el.ini < b && !(d.ini >= a && d.fim <= b))) continue;
    const a = atributos(d.arq, el), h = a.get('href') ?? a.get('to');
    if (!h || a.has('download')) continue;
    if (h.texto !== undefined) link(r, [[h.texto]], h.em); else if (h.v) link(r, d.arq.esq[h.v[0]] === '{' ? (() => { const o = E.argumento(S, d, [h.v], 0, 'pathname'); return o?.v ? E.moldes(S, d, ...o.v) : []; })() : E.moldes(S, d, ...h.v), h.em);
  }
}
/** Os atributos de um elemento da tela: { em, texto } ou { em, v: [ini, fim] }. */
function atributos(arq, el) {
  if (el.at) return el.at;
  const m = el.at = new Map(), s = arq.esq;
  for (let i = el.ini + 1 + el.nome.length; i < el.abre - 1;) {
    i = espaco(s, i, el.abre);
    if (s[i] === '{') { const f = fecha(s, i); if (f < 0) break; i = f + 1; continue; }
    const n = /^[@:\w$-]+/.exec(s.slice(i, Math.min(el.abre, i + 80)));
    if (!n) { i++; continue; }
    const em = i; i = espaco(s, i + n[0].length, el.abre);
    if (s[i] !== '=') { m.set(n[0], { em }); continue; }
    i = espaco(s, i + 1, el.abre);
    if (s[i] === '{') { const f = fecha(s, i); if (f < 0) break; m.set(n[0], { em, v: [espaco(s, i + 1, f), f] }); i = f + 1; }
    else if (s[i] === '"' || s[i] === "'") { const f = s.indexOf(s[i], i + 1); if (f < 0) break; m.set(n[0], { em, texto: arq.cod.slice(i + 1, f) }); i = f + 1; }
    else i++;
  }
  return m;
}
const BANCOS = /^(?:pg|postgres|mysql2?|better-sqlite3|sqlite3?|mssql|oracledb|knex|kysely|slonik|typeorm|sequelize|drizzle-orm|@prisma\/client|@neondatabase\/serverless|@vercel\/postgres|@libsql\/client|@planetscale\/database|@supabase\/.*|duckdb|@duckdb\/.*|@clickhouse\/.*|expo-sqlite|@google-cloud\/bigquery|snowflake-sdk|@electric-sql\/pglite)$/;
/** O projeto fala com um banco em SQL? Sem isso, um "SELECT … FROM" pode ser a língua de outro serviço (Google Ads, Salesforce). */
function temSql(S, arq) {
  if (S.comTabelas ??= [...S.tabelas.values()].some((t) => t.arquivo)) return true;
  if (arq.lang === 'py') return S.sqlPy ??= S.comTexto(/^\s*(?:from|import)\s+(?:sqlite3|psycopg\w*|asyncpg|sqlalchemy|pymysql|MySQLdb|mysql|databases|aiosqlite|django\.db|duckdb|peewee)\b/m).length > 0;
  const p = S.dono(arq.caminho);
  return p ? p.sql ??= Object.keys(p.deps).some((k) => BANCOS.test(k)) || S.comTexto(/['"](?:node|bun):sqlite['"]/).length > 0 : /\bsqlite\b|\bpg\b|\bmysql\b/.test(arq.cod);
}
/** Chamadas que guardam ou mostram um texto, sem rodar nada. */
const SO_GUARDA = /^(?:set[A-Z]\w*|use(?:State|Ref|Memo|Reducer)|createContext|describe|it|test|expect|to(?:Be|Equal|Contain|Match|StrictEqual)|t|log|info|warn|error|debug|alert|confirm|prompt)$/;
const RODA_SQL = /\.\s*(?:query|execute\w*|exec|prepare|raw|unsafe|run|all|\$(?:query|execute)Raw\w*)\s*[(`<]/, PELA_REDE = /(?<![\w$.])\$?fetch\s*\(|\baxios\b|\bhttps?\s*\.\s*request\s*\(/;
/** O texto em SQL é um exemplo no campo, vai para o estado da tela ou é a língua de outro serviço: não é este sistema que o roda. */
function soEscrito(S, d, pos) {
  const { arq } = d, s = arq.esq;
  if (arq.lang !== 'js') return false;
  let el;
  for (const x of arq.els ?? []) if (x.ini <= pos && pos < x.abre) el = x;
  if (el && !V.emVolta(d, pos).some((f) => f.ini > el.ini)) return true;
  const c = V.chamadasEmVolta(s, Math.max(d.ini, pos - 4000), pos).find((x) => x.nome !== 'stringify');
  if (!c) return false;
  if (SO_GUARDA.test(c.nome)) return true;
  const k = V.cadeia(s, c.ini, d.fim), n = k ? k.p.findIndex((t) => t.args?.[0] === c.em + 1) : -1, x = n < 0 ? undefined : E.quem(S, d, k.p.slice(0, n + 1), 0);
  if (!x) return false;
  if (x.k === 'glob') return /^\$?fetch$/.test(c.nome);
  if (x.k === 'pac') return HTTP(x.pacote);
  if (x.k === 'cli') return x.lib === 'http' || x.lib === 'sdk';
  const f = x.k === 'decl' ? x.d : x.k === 'aqui' && x.f ? { arq, ini: x.f.ini, fim: x.f.fim } : undefined, t = f?.arq.esq.slice(f.ini, f.fim);
  return !!t && !RODA_SQL.test(t) && (PELA_REDE.test(t) || (x.k === 'decl' && usosDe(S, x.d).moldes.length > 0));
}
/** SQL escrito dentro de um texto: 'select * from pedidos'. */
function textosSql(S, d, r) {
  const { arq } = d, s = arq.esq, c = arq.cod;
  if (!/\b(?:select|insert|update|delete|merge|truncate)\b/i.test(c.slice(d.ini, d.fim)) || !temSql(S, arq)) return;
  const re = /(["'`])\s*(?:select|insert\s+into|update|delete\s+from|with|merge\s+into|truncate)\b/gi;
  re.lastIndex = d.ini;
  for (let m; (m = re.exec(c)) && m.index < d.fim;) {
    if (s[m.index] !== m[1] || s[m.index + m[0].length - 1] !== ' ') continue;
    let f = s.indexOf(m[1], m.index + 1);
    if (arq.lang === 'py' && s.startsWith(m[1].repeat(3), m.index)) f = s.indexOf(m[1].repeat(3), m.index + 3);
    if (f < 0 || f > d.fim) continue;
    let t = c.slice(m.index + 1, f);
    re.lastIndex = f + 1;
    if (!/\b(?:from|into|set|table|update|join)\b/i.test(t) || soEscrito(S, d, m.index)) continue;
    // `${esquema}.pedidos` é a tabela pedidos; `from ${tabela}` só se sabe na hora.
    if (m[1] === '`' || arq.lang === 'py') t = t.replace(arq.lang === 'py' ? /\{[^{}]*\}/g : /\$\{(?:[^{}]|\{[^{}]*\})*\}/g, (x, i) => (t[i + x.length] === '.' ? ' ' : '\uE000').repeat(x.length)).replace(/ \.(?=["`\w])/g, '  ');
    const naHora = /\b(?:from|join|into|update)\s+(?:only\s+)?["`[]?(?:\uE000|$)/i.exec(t);
    if (naHora) novoUso(r, { t: 'lacuna', tipo: 'tabela', em: m.index + 1 + naHora.index });
    for (const u of usosSql(S, t)) naTabela(S, r, u.tabela, u.grava, m.index + 1 + u.pos);
  }
}

module.exports = { usosDe, atributos, rede, cliente, naTabela, guardado, fora, guarda, link, args, HTTP, GUARDA, LIBS, novoUso };
