/**
 * Por dentro (0.43) · as tabelas: SQL das migrações, Prisma, Drizzle, SQLAlchemy, Django e Mongoose.
 * Enche S.tabelas (nome → peça), S.rotinas (função do banco) e S.aponta (de uma tabela para outra).
 */
const { mascaraSql, fecha, partes, linhas, linhaEm } = require('./texto.cjs');
const { nomeDe } = require('./modulos.cjs');

const semAspas = (t) => (t ?? '').replace(/["`[\]]/g, '');
/** public.pedidos → pedidos; auth.users continua auth.users. */
const nomeTabela = (t) => { const p = semAspas(t).split('.').map((x) => x.trim()).filter(Boolean); return p.length > 1 && !/^(?:public|dbo)$/i.test(p[p.length - 2]) ? p.slice(-2).join('.') : p[p.length - 1] ?? ''; };
const T = String.raw`((?:"[^"]+"|\x60[^\x60]+\x60|\[[^\]]+\]|[\w$]+)(?:\s*\.\s*(?:"[^"]+"|\x60[^\x60]+\x60|\[[^\]]+\]|[\w$]+))*)`;

/** Uma tabela, criada na primeira vez que alguém fala dela. */
function tabela(S, nome, mais) {
  const chave = nome.toLowerCase();
  let t = S.tabelas.get(chave);
  if (!t) S.tabelas.set(chave, t = { id: `tabela:${nome}`, tipo: 'tabela', nome });
  if (mais && !t.arquivo) Object.assign(t, mais);
  return t;
}
const acha = (S, nome) => S.tabelas.get(nome.toLowerCase());
/** a → b, com a linha onde isso está escrito. */
function aponta(S, de, para, arq, pos) { if (de && para) S.aponta.push({ de: nomeTabela(de), para: nomeTabela(para), arq, pos }); }

/** Um arquivo que não é código (SQL, Prisma, JSON), só para achar a linha. */
const folha = (caminho, src) => ({ caminho, src, lin: linhas(src) });

function deSql(S, caminho, src) {
  const arq = folha(caminho, src), s = mascaraSql(src);
  const lin = (p) => linhaEm(arq.lin, p);
  const corpos = [];
  // Funções primeiro: o que está dentro de $$ … $$ não cria tabela.
  for (const m of s.matchAll(new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?(?:function|procedure)\s+${T}\s*\(`, 'gi'))) {
    const abre = /\bas\s+(\$\w*\$|')/i.exec(s.slice(m.index, m.index + 4000));
    if (!abre) continue;
    const a = m.index + abre.index + abre[0].length, f = s.indexOf(abre[1], a), fim = f < 0 ? s.length : f, nome = nomeTabela(m[1]);
    corpos.push([a, fim]);
    S.rotinas.set(nome.toLowerCase(), { id: `rotina:${nome}`, tipo: 'rotina', nome, arquivo: caminho, linha: lin(m.index), corpo: { arq, ini: a, fim, s } });
  }
  const dentro = (p) => corpos.some(([a, b]) => p > a && p < b);
  const re = new RegExp([
    String.raw`\bcreate\s+(?:unlogged\s+|temp(?:orary)?\s+)?table\s+(?:if\s+not\s+exists\s+)?${T}\s*\(`,
    String.raw`\bdrop\s+table\s+(?:if\s+exists\s+)?${T}`,
    String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${T}\s+([^;]*)`,
    String.raw`\bcreate\s+policy\s+(?:"[^"]*"|[\w$]+)\s+on\s+${T}`,
    String.raw`\bcreate\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\s+(?:"[^"]*"|[\w$]+)\s+[^;]*?\bon\s+${T}[^;]*?\bexecute\s+(?:function|procedure)\s+${T}`,
    String.raw`\bcron\s*\.\s*schedule\s*\(`,
  ].join('|'), 'gi');
  for (const m of s.matchAll(re)) {
    if (dentro(m.index)) continue;
    if (m[1]) {
      const nome = nomeTabela(m[1]), a = m.index + m[0].length, f = fecha(s, a - 1), campos = [];
      if (/\btemp(?:orary)?\b/i.test(m[0])) continue;
      for (const [x, y] of f < 0 ? [] : partes(s, a, f)) {
        const t = s.slice(x, y), restr = /^(?:primary|foreign|unique|constraint|check|exclude|like|index|key|period)\b/i.test(t), n = /^("[^"]+"|`[^`]+`|\[[^\]]+\]|[\w$]+)/.exec(t);
        if (!restr && n) campos.push({ nome: semAspas(n[1]) });
        for (const r of t.matchAll(new RegExp(String.raw`\breferences\s+${T}`, 'gi'))) aponta(S, nome, r[1], arq, x + r.index);
      }
      const t = tabela(S, nome, { arquivo: caminho, linha: lin(m.index), campos });
      if (!t.campos) t.campos = campos;
    } else if (m[2]) S.tabelas.delete(nomeTabela(m[2]).toLowerCase());
    else if (m[3]) {
      const nome = nomeTabela(m[3]), t = acha(S, nome), resto = m[4], ini = m.index + m[0].length - resto.length;
      if (/\benable\s+row\s+level\s+security\b/i.test(resto)) tabela(S, nome).rls = true;
      if (/\bdisable\s+row\s+level\s+security\b/i.test(resto) && t) delete t.rls;
      const novo = /^rename\s+to\s+("[^"]+"|[\w$]+)/i.exec(resto);
      if (novo && t) { S.tabelas.delete(nome.toLowerCase()); const n = semAspas(novo[1]); S.tabelas.set(n.toLowerCase(), Object.assign(t, { id: `tabela:${n}`, nome: n })); S.aponta.forEach((x) => { if (x.de === nome) x.de = n; if (x.para === nome) x.para = n; }); continue; }
      for (const c of resto.matchAll(/\badd\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?(?!constraint\b|primary\b|foreign\b|unique\b|check\b)("[^"]+"|[\w$]+)/gi)) { const n = semAspas(c[1]); if (t && !t.campos?.some((k) => k.nome === n)) (t.campos ??= []).push({ nome: n }); }
      for (const c of resto.matchAll(/\bdrop\s+column\s+(?:if\s+exists\s+)?("[^"]+"|[\w$]+)/gi)) if (t?.campos) t.campos = t.campos.filter((k) => k.nome !== semAspas(c[1]));
      for (const r of resto.matchAll(new RegExp(String.raw`\breferences\s+${T}`, 'gi'))) aponta(S, nome, r[1], arq, ini + r.index);
    } else if (m[5]) { const t = tabela(S, nomeTabela(m[5])); t.regras = (t.regras ?? 0) + 1; }
    else if (m[6]) S.gatilhosDoBanco.push({ tabela: nomeTabela(m[6]), rotina: nomeTabela(m[7]), arq, pos: m.index });
    else {
      const a = m.index + m[0].length, f = fecha(s, a - 1), hora = f > 0 && s.slice(a, f).match(/'([^']*)'/g)?.map((x) => x.slice(1, -1)).find((x) => /^\s*(?:[\d*/,-]+\s+){4}[\d*/,-]+\s*$/.test(x));
      if (hora) S.agendadas.push({ hora, arq, pos: m.index, nome: `banco ${lin(m.index)}`, sql: [a, f], s });
    }
  }
}

function dePrisma(S, caminho, src) {
  const arq = folha(caminho, src), s = src.replace(/\/\/[^\n]*/g, (t) => ' '.repeat(t.length)), modelos = [];
  for (const m of s.matchAll(/^[ \t]*model\s+(\w+)\s*\{/gm)) { const a = m.index + m[0].length, f = fecha(s, a - 1); modelos.push({ nome: m[1], ini: a, fim: f < 0 ? s.length : f, linha: linhaEm(arq.lin, m.index + m[0].indexOf('model')) }); }
  const nomes = new Set(modelos.map((m) => m.nome));
  for (const m of modelos) {
    const campos = [];
    for (const l of s.slice(m.ini, m.fim).matchAll(/^[ \t]*(\w+)[ \t]+(\w+)(\[\]|\?)?[^\n]*/gm)) {
      if (!nomes.has(l[2])) campos.push({ nome: l[1] });
      else if (/@relation\([^)]*\bfields\s*:/.test(l[0])) aponta(S, m.nome, l[2], arq, m.ini + l.index + l[0].search(/\S/));
    }
    tabela(S, m.nome, { arquivo: caminho, linha: m.linha, campos });
    S.modelos.set(m.nome[0].toLowerCase() + m.nome.slice(1), m.nome);
  }
}

/** Tabelas escritas em código: Drizzle, Mongoose, TypeORM, SQLAlchemy e Django. */
function deCodigo(S, arq) {
  const { esq: s, cod } = arq, lin = (p) => linhaEm(arq.lin, p);
  if (arq.lang === 'py') {
    for (const d of arq.decls) {
      if (d.tipo !== 'classe') continue;
      const m = /__tablename__\s*=\s*['"]([^'"]+)['"]/.exec(cod.slice(d.corpo, d.fim)), base = d.params ? s.slice(d.params[0], d.params[1]) : '', django = /\bmodels\.Model\b/.test(base), sql = /\btable\s*=\s*True\b/.test(base);
      if (!m && !django && !sql) continue;
      const nome = m ? m[1] : /\bdb_table\s*=\s*['"]([^'"]+)['"]/.exec(cod.slice(d.corpo, d.fim))?.[1] ?? (sql ? d.nome.toLowerCase() : d.nome), corpo = s.slice(d.corpo, d.fim);
      const campos = [...corpo.matchAll(/^[ \t]+(\w+)[ \t]*(?::[^=\n]+)?=[ \t]*(?:[\w.]*\.)?(Column|mapped_column|Field|\w+Field|ForeignKey|OneToOneField)\s*\(/gm)].map((c) => ({ nome: c[1] }));
      if (sql) for (const c of corpo.matchAll(/^[ \t]+(\w+)[ \t]*:[ \t]*[\w[\]| .]+$/gm)) if (!campos.some((x) => x.nome === c[1])) campos.push({ nome: c[1] });
      tabela(S, nome, { arquivo: arq.caminho, linha: lin(d.em), campos });
      S.doDecl.set(d, nome);
      const c0 = cod.slice(d.corpo, d.fim);
      for (const r of c0.matchAll(/\bForeignKey\s*\(\s*(?:(['"])([\w.]+)\1|(\w+))/g)) S.apontaDepois.push({ de: nome, texto: r[2] ?? r[3], django, arq, pos: d.corpo + r.index });
    }
    return;
  }
  for (const m of s.matchAll(S.criadores?.re ?? TABELA)) {
    const dono = TABELA_SO.test(m[1]) ? undefined : S.criadores?.donos.get(nomeDe(S, arq, m[1]));
    if (!dono && !TABELA_SO.test(m[1])) continue;
    const a = m.index + m[0].length, f = s.indexOf(m[2], a), dito = cod.slice(a, f), nome = dito && dono ? dono(dito) : dito, p = m.index + m[0].lastIndexOf('('), fim = fecha(s, p), campos = [];
    if (f < 0 || !nome) continue;
    const arg = fim > 0 ? partes(s, p + 1, fim)[1] : undefined, decl = arq.decls.find((d) => d.v && m.index >= d.v[0] && m.index < d.v[1]);
    // { id: … } ou (d) => ({ id: … })
    const abre = !arg ? -1 : s[arg[0]] === '{' ? arg[0] : (/^\(?[^()]*\)?\s*=>\s*\(\s*(?=\{)/.exec(s.slice(...arg))?.[0].length ?? -1 - arg[0]) + arg[0];
    if (abre >= 0) for (const [x, y] of partes(s, abre + 1, fecha(s, abre))) {
      const c = /^([\w$]+)\s*:/.exec(s.slice(x, y));
      if (c) campos.push({ nome: c[1] });
      const r = /\.references\s*\(\s*(?:\(\s*\)\s*(?::[^=]*)?=>\s*)?([\w$]+)/.exec(s.slice(x, y));
      if (r) S.apontaDepois.push({ de: nome, texto: r[1], arq, pos: x + r.index });
    }
    tabela(S, nome, { arquivo: arq.caminho, linha: lin(decl?.ini ?? m.index), campos });
    if (decl) S.doDecl.set(decl, nome);
  }
  for (const m of s.matchAll(/\bmodel\s*(?:<[^()]*>)?\s*\(\s*(['"`])/g)) {
    if (!/\bmongoose\b/.test(cod)) break;
    const a = m.index + m[0].length, nome = cod.slice(a, s.indexOf(m[1], a)), decl = arq.decls.find((d) => m.index >= d.ini && m.index < d.fim);
    if (!/^\w+$/.test(nome) || !decl) continue;
    tabela(S, nome, { arquivo: arq.caminho, linha: lin(m.index) });
    S.doDecl.set(decl, nome);
  }
  for (const d of arq.decls) {
    const e = d.tipo === 'classe' && /@Entity\s*\(\s*(?:\{[^}]*?name\s*:\s*)?(?:['"`]([\w.]+)['"`])?/.exec(cod.slice(d.ini, d.em));
    if (!e) continue;
    const nome = e[1] ?? d.nome;
    tabela(S, nome, { arquivo: arq.caminho, linha: lin(d.em) }); S.doDecl.set(d, nome);
  }
}

const TABELA_SO = /^(?:pg|mysql|sqlite|singlestore)Table$/, TABELA = /\b((?:pg|mysql|sqlite|singlestore)Table)\s*\(\s*(['"`])/g;
/** Drizzle: quem dá nome às tabelas do projeto. pgTableCreator((n) => `loja_${n}`) e pgSchema('loja').table('pedidos'). */
function criadores(S) {
  const donos = new Map();
  for (const arq of S.comTexto(/\b(?:pg|mysql|sqlite|singlestore)(?:TableCreator|Schema)\s*\(/)) for (const d of arq.decls) {
    const m = d.v && /^\s*(?:pg|mysql|sqlite|singlestore)(TableCreator|Schema)\s*\(/.exec(arq.esq.slice(...d.v)), v = m && arq.cod.slice(...d.v);
    if (!m) continue;
    const t = m[1] === 'Schema' ? /\(\s*['"`]([^'"`]+)/.exec(v)?.[1] : /(?:=>|\breturn)\s*\(?\s*`([^`]*)`/.exec(v)?.[1];
    donos.set(d, m[1] === 'Schema' ? (n) => nomeTabela(`${t}.${n}`) : (n) => (t ? t.replace(/\$\{[^}]*\}/g, n) : n));
  }
  const nomes = [...new Set([...donos.keys()].map((d) => d.nome))].filter((n) => /^[\w$]+$/.test(n)).map((n) => n.replace(/\$/g, '\\$'));
  S.criadores = { donos, re: nomes.length ? new RegExp(String.raw`(?<![\w$.])((?:pg|mysql|sqlite|singlestore)Table|${nomes.join('|')})\s*(?:\.\s*(?:table|view|materializedView)\s*)?\(\s*(['"\x60])`, 'g') : TABELA };
  return S.criadores;
}
const ESCREVE = /^(?:insert\s+into|update|delete\s+from|truncate(?:\s+table)?|merge\s+into|replace\s+into)$/i;
const SQL = new RegExp(String.raw`\b(insert\s+into|update|delete\s+from|truncate(?:\s+table)?|merge\s+into|replace\s+into|from|join)\s+(?:only\s+)?${T}`, 'gi');
/** O que um texto em SQL lê e grava: [{ grava, tabela, pos }]. Só tabelas conhecidas, quando se conhece alguma. */
function usosSql(S, texto) {
  const r = [], limpo = mascaraSql(texto).replace(/'(?:[^']|'')*'/g, (t) => ' '.repeat(t.length)), locais = new Set([...limpo.matchAll(/(?:\bwith(?:\s+recursive)?|,)\s+([\w$]+)\s*(?:\([^)]*\)\s*)?as\s*(?:(?:not\s+)?materialized\s*)?\(/gi)].map((m) => m[1].toLowerCase())), conhece = [...S.tabelas.values()].some((t) => t.arquivo);
  let antes = 0;
  for (const m of limpo.matchAll(SQL)) {
    const nome = nomeTabela(m[2]), verbo = m[1].replace(/\s+/g, ' '), fim = m.index + m[0].length;
    if (locais.has(nome.toLowerCase()) || /^(?:select|set|lateral|unnest|generate_series|values|where)$/i.test(nome) || (conhece && !acha(S, nome))) { antes = fim; continue; }
    if (/^update$/i.test(verbo) && !/^[\s\S]{0,80}?\bset\b/i.test(limpo.slice(fim))) continue;
    // "for update of x", "extract(epoch from x)" e "on conflict do update" não são tabelas
    if (/^from$/i.test(verbo) && /\b(?:extract|substring|trim|overlay)\s*\([^()]*$/i.test(limpo.slice(Math.max(antes, m.index - 80), m.index))) continue;
    r.push({ grava: ESCREVE.test(verbo), tabela: acha(S, nome)?.nome ?? nome, pos: m.index + m[0].length - m[2].length });
    antes = fim;
  }
  return r;
}

module.exports = { tabela, acha, nomeTabela, folha, deSql, dePrisma, deCodigo, criadores, usosSql };
