/**
 * Por dentro (0.43) · por onde o sistema começa: telas, APIs, ações do servidor e tarefas com hora marcada.
 * Cada entrada é { id, tipo, nome, arquivo, linha, ds: [declarações por onde começa a leitura] }.
 */
const { fecha, partes } = require('./texto.cjs');
const { pasta, junta, espaco, filhosDe, chaves, decl, exportado, nomeDe, linhaDe } = require('./modulos.cjs');
const { argsPy } = require('./python.cjs');
const V = require('./valores.cjs');
const E = require('./enderecos.cjs');
const { atributos, GUARDA } = require('./usos.cjs');
const C = require('./comeco.cjs');

const VERBO = /^(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/;
const bonito = (s) => s.replace(/[-_]+/g, ' ').replace(/([a-zà-ÿ])([A-Z])/g, '$1 $2').trim().replace(/^./, (c) => c.toUpperCase());
/** "/" → Início; "/pedidos/[id]" → Pedido (detalhe). */
function tituloDe(rota) {
  const p = rota.split('/').filter(Boolean), u = p[p.length - 1], var_ = (x) => /^[[:{*$<]/.test(x);
  if (!u) return 'Início';
  const nome = p.filter((x) => !var_(x)).pop();
  return var_(u) ? `${bonito((nome ?? 'item').replace(/(?<=\w{3})s$/, ''))} (detalhe)` : bonito(u);
}
const limpa = (r) => { const t = `/${r}`.replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1'); return t; };
const deArquivo = (r) => limpa(r.split('/').filter((p) => p && !/^\([^.].*\)$/.test(p) && p[0] !== '@').join('/'));

function novaEntrada(S, tipo, id, mais) {
  if (S.entradas.has(id)) return S.entradas.get(id);
  const e = { id, tipo, ds: [], ...mais };
  S.entradas.set(id, e);
  return e;
}
const marca = (d, mais) => { if (d) Object.assign(d, { entrada: true }, mais); return d; };
/** Tela: a declaração do componente e onde ela mora. */
function tela(S, rota, arq, d, mais) {
  const id = `tela:${rota}`;
  if (S.entradas.has(id)) return undefined;
  const onde = d?.arq ?? arq;
  return novaEntrada(S, 'tela', id, { nome: tituloDe(rota), rota, arquivo: onde.caminho, linha: d ? linhaDe(onde, d.em ?? d.ini) : 1, ds: d ? [marca(d, { tela: true })] : [], ...mais });
}
function api(S, metodo, rota, arq, pos, ds, mais) {
  const id = `api:${metodo} ${rota}`;
  const ja = S.entradas.get(id);
  // O mesmo endereço registrado de novo (primeiro a conferência, depois quem responde): soma.
  if (ja) { ja.ds.push(...ds.filter((d) => !ja.ds.includes(d)).map((d) => marca(d))); return ja; }
  const e = novaEntrada(S, 'api', id, { nome: `${metodo === 'TODOS' ? '' : `${metodo} `}${rota}`, metodo, rota, arquivo: arq.caminho, linha: linhaDe(arq, pos), ds: ds.map((d) => marca(d)), ...mais });
  S.rotasApi.push({ id, metodo, partes: E.pedacos(E.rotaNormal(rota)) });
  return e;
}
/** O que o arquivo entrega com um nome (seguindo re-exportações). */
const entrega = (S, arq, nome) => { const x = exportado(S, arq, nome); return x && !x.pacote && !x.modulo ? x : undefined; };
/** O componente por trás de um valor: lazy(() => import('./X')), memo(X), X. */
function componente(S, d, nome, pos) {
  let x = V.raiz(S, d, nome, pos);
  if (x?.k === 'decl') return daLazy(S, x.d);
  if (x?.k === 'mod') return entrega(S, x.arq, 'default');
  // página Vue ou Svelte importada pelo nome: sem "export default" para achar, a tela é o arquivo inteiro
  const de = d.arq.nomes?.get(nome)?.de, c = de && /\.(?:vue|svelte)$/i.test(de) ? S.resolve(d.arq.caminho, de) : undefined, arq = c && S.abre(c);
  return arq ? inteiro(arq) : undefined;
}
function daLazy(S, d) {
  if (!d?.v) return d;
  const s = d.arq.esq, m = /\bimport\s*\(\s*(['"`])/.exec(s.slice(d.v[0], d.v[1]));
  if (!m || !/\b(?:lazy\w*|dynamic|loadable|defineAsyncComponent)\b|^\s*(?:async\s*)?\(\s*\)\s*=>/.test(s.slice(d.v[0], d.v[1]))) return d;
  const a = d.v[0] + m.index + m[0].length, e = d.arq.cod.slice(a, s.indexOf(m[1], a)), c = S.resolve(d.arq.caminho, e), arq = c && S.abre(c);
  if (!arq) return d;
  // lazy(() => import('./x').then((m) => ({ default: m.Tela })))
  const n = /\bdefault\s*:\s*\w+\s*\.\s*([\w$]+)/.exec(s.slice(a, d.v[1]));
  return entrega(S, arq, n?.[1] ?? 'default') ?? inteiro(arq);
}
/** O arquivo todo como uma declaração só (página Vue ou Svelte, função na nuvem). */
function inteiro(arq) { return arq.tudoJunto ??= decl(arq, '', 0, arq.esq.length, { tipo: 'arquivo' }); }
/**
 * O componente que vale dentro de uma marca: o último dos que aparecem direto no miolo dela, ou o que tem nome de
 * tela. Os que estão dentro de outro componente são dele. Procurado uma vez por marca: com centenas de rotas uma
 * dentro da outra, cada rota não relê tudo o que tem dentro. -1 quando não há nenhum.
 */
function eleitoDe(els, i) {
  const el = els[i];
  if (el.eleito !== undefined) return el.eleito;
  let ultimo = -1, tela = -1;
  for (let j = i + 1; j < els.length && els[j].ini < el.fecha; j++) {
    const x = els[j];
    if (x.ini < el.abre || x.fim > el.fecha || !/^[A-Z]/.test(x.nome)) continue;
    ultimo = j;
    if (tela < 0 && /(?:Page|Screen|View|Tela|Pagina)$/.test(x.nome)) tela = j;
    while (j + 1 < els.length && els[j + 1].ini < x.fim) j++;
  }
  return (el.eleito = tela >= 0 ? tela : ultimo);
}
/** A primeira marca a partir de uma posição. As marcas vêm na ordem em que estão escritas. */
function marcaEm(els, pos) { let a = 0, b = els.length; while (a < b) { const m = (a + b) >> 1; if (els[m].ini < pos) a = m + 1; else b = m; } return a; }
/** Dentro de <Protegida><Clientes /></Protegida>, a tela é Clientes. */
function telaDoJsx(S, d, ini, fim) {
  const els = d.arq.els;
  let i = marcaEm(els, ini);
  while (i < els.length && els[i].ini < fim && els[i].fim > fim) i++;
  if (i >= els.length || els[i].fim > fim) return undefined;
  for (let j; (j = eleitoDe(els, i)) >= 0;) i = j;
  const el = els[i];
  return /^[A-Z]/.test(el.nome) && !el.nome.includes('.') ? { nome: el.nome, em: el.ini + 1 } : undefined;
}

/* ---------- Telas ---------- */
const ROTA_EXT = ['tsx', 'jsx', 'ts', 'js'];
/** Um endereço maior que isto não é endereço de tela: é texto torto, ou rotas demais uma dentro da outra. */
const MAX_ROTA = 2000;
/** Remix e React Router 7: a tela de um módulo de rota, com o que roda no servidor antes dela. */
function telaDoModulo(S, rota, arq) {
  const e = tela(S, rota, arq, entrega(S, arq, 'default'));
  for (const n of ['loader', 'action', 'clientLoader', 'clientAction']) { const d = e && entrega(S, arq, n); if (d) e.ds.push(marca(d, { tela: true })); }
  return e;
}
/** React Router 7: com o arquivo de rotas, a pasta só vale se ele pedir (flatRoutes). Sem ele (Remix), vale a pasta. */
function pelaPasta(S, raiz, deps) {
  if (!('@react-router/dev' in deps)) return true;
  const c = ['ts', 'js', 'mts', 'mjs', 'tsx', 'jsx'].map((x) => junta(raiz, `app/routes.${x}`)).find((y) => S.tem(y)), arq = c && S.abre(c);
  return !arq || /(?:(?<=\.\.\.)|(?<![\w$.]))flatRoutes\s*\(/.test(arq.esq);
}
/**
 * React Router 7 (modo framework): as rotas escritas em app/routes.ts com index(), route(), layout() e prefix().
 * Só lê o que está escrito: endereço e arquivo entre aspas, na lista que o arquivo entrega (ou numa constante dele).
 * O que é montado por código, ou vem de outro arquivo, fica de fora, sem chute.
 */
function rotasEscritas(S, arq, app) {
  const s = arq.esq, NOME = /^[A-Za-z_$][\w$]*$/;
  const texto = ([a, b]) => { const m = /^(['"`])([^'"`$\\]*)\1$/.exec(arq.cod.slice(a, b)); return m ? m[2] : undefined; };
  const modulo = (v) => { const t = v && texto(v), c = t === undefined ? undefined : junta(app, t); return c && S.tem(c) ? S.abre(c) : undefined; };
  /** O miolo da lista guardada numa constante deste arquivo. */
  const guardadas = new Map(), daConstante = (nome) => { if (!guardadas.has(nome)) guardadas.set(nome, leConstante(nome)); return guardadas.get(nome); };
  const leConstante = (nome) => {
    const m = new RegExp(`(?<![\\w$.])(?:const|let|var)\\s+${nome.replace(/\$/g, '\\$')}(?![\\w$])[^=;]*=\\s*\\[`).exec(s), a = m ? m.index + m[0].length - 1 : -1, f = a < 0 ? -1 : fecha(s, a);
    return f < 0 ? undefined : [a + 1, f];
  };
  /** O miolo de uma lista: a que está escrita ali entre colchetes, ou a da constante com aquele nome. */
  const lista = (v) => {
    if (!v) return undefined;
    if (s[v[0]] === '[') return fecha(s, v[0]) === v[1] - 1 ? [v[0] + 1, v[1] - 1] : undefined;
    return NOME.test(s.slice(v[0], v[1])) ? daConstante(s.slice(v[0], v[1])) : undefined;
  };
  /** As chamadas escritas direto numa lista, na ordem. A lista espalhada (...outras) entra no lugar dela. */
  function* chamadas(ini, fim, prof) {
    // o ...prefix() é chamada: os três pontos não são o ponto de um objeto
    const re = /(?:(?<=\.\.\.)|(?<![\w$.]))(index|route|layout|prefix)\s*\(|\.\.\.\s*([A-Za-z_$][\w$]*)(?![\w$]*\s*[.(])/g; re.lastIndex = ini;
    for (let m; (m = re.exec(s)) && m.index < fim;) {
      if (m[2]) { const d = prof > 12 ? undefined : daConstante(m[2]); if (d) yield* chamadas(d[0], d[1], prof + 1); continue; }
      const abre = m.index + m[0].length - 1, f = fecha(s, abre);
      if (f < 0 || f > fim) continue;
      re.lastIndex = f + 1;
      const args = partes(s, abre + 1, f);
      yield { tipo: m[1], args, filhas: (de) => args.slice(de).map(lista).find(Boolean) };
    }
  }
  /** Entre as filhas, há uma que fica com o endereço da mãe? É a index(), também a de dentro de um layout(). */
  const temInicio = ([a, b], prof) => {
    if (prof > 12) return false;
    for (const { tipo, args, filhas } of chamadas(a, b, prof)) { if (tipo === 'index' && modulo(args[0])) return true; const d = tipo === 'layout' ? filhas(1) : undefined; if (d && temInicio(d, prof + 1)) return true; }
    return false;
  };
  const anda = (ini, fim, base, prof) => {
    if (prof > 12) return;
    for (const { tipo, args, filhas } of chamadas(ini, fim, prof)) {
      if (tipo === 'index') { const a = modulo(args[0]); if (a) telaDoModulo(S, limpa(base), a); continue; }
      if (tipo === 'layout') { const d = filhas(1); if (d) anda(d[0], d[1], base, prof + 1); continue; }
      const caminho = args[0] && texto(args[0]);
      if (caminho === undefined) continue; // endereço montado por código: não dá para saber
      const rota = `${base}/${caminho}`;
      if (tipo === 'prefix') { const d = filhas(1); if (d) anda(d[0], d[1], rota, prof + 1); continue; }
      const a = modulo(args[1]), d = filhas(2);
      if (d && /\S/.test(s.slice(d[0], d[1]))) {
        // a mãe com tela própria também é tela, quando nenhuma filha fica com o endereço dela. A que só deixa passar, não
        const dela = a && entrega(S, a, 'default');
        if (a) { if (dela && !soPassa(dela) && !temInicio(d, prof + 1)) telaDoModulo(S, limpa(rota), a); else moldura(S, limpa(rota), a, dela); }
        anda(d[0], d[1], rota, prof + 1); continue;
      }
      if (/^\/?\*$/.test(caminho)) continue; // a página de "não achei"
      if (a) telaDoModulo(S, limpa(rota), a);
    }
  };
  // só a lista que o arquivo entrega: export default [ … ] ou export default nome
  const m = /(?<![\w$.])export\s+default\s+/.exec(s), i = m ? m.index + m[0].length : -1;
  const n = i < 0 ? undefined : s[i] === '[' ? [i, fecha(s, i) + 1] : /^[A-Za-z_$][\w$]*/.exec(s.slice(i)), d = !n ? undefined : Array.isArray(n) && typeof n[0] === 'number' ? lista(n) : daConstante(n[0]);
  if (d) anda(d[0], d[1], '', 0);
}
function telasDeArquivos(S) {
  const depois = [];
  for (const c of S.caminhos) {
    const deps = S.dono(c)?.deps ?? {}, raiz = S.dono(c)?.dir ?? '', r = raiz ? c.slice(raiz.length + 1) : c;
    let m;
    if ('next' in deps && (m = /^(?:src\/)?app\/(?:(.*)\/)?(page|layout|template)\.(?:tsx|jsx|ts|js)$/.exec(r))) {
      if (/(?:^|\/)_/.test(m[1] ?? '')) continue;
      // a janela que intercepta outra rota — (.)foto, (..)foto — não tem endereço próprio: a tela é a página de verdade
      if (/(?:^|\/)\(\.{1,3}\)/.test(m[1] ?? '')) continue;
      const arq = S.abre(c), d = arq && entrega(S, arq, 'default'), rota = deArquivo(m[1] ?? '');
      if (!arq) continue;
      const poe = () => { if (m[2] === 'page') tela(S, rota, arq, d); else moldura(S, rota, arq, d); };
      // o pedaço paralelo (@nome) aparece dentro de outra página: só fica com o endereço se nenhuma página for dona dele
      if (/(?:^|\/)@/.test(m[1] ?? '')) depois.push(poe); else poe();
    } else if ('next' in deps && (m = /^(?:src\/)?pages\/(?!api\/|_|(?:404|500)\.[a-z]+$)(.*?)\.(?:tsx|jsx|ts|js)$/.exec(r))) {
      const arq = S.abre(c), e = arq && tela(S, deArquivo(m[1].replace(/(?:^|\/)index$/, '')), arq, entrega(S, arq, 'default'));
      for (const n of ['getServerSideProps', 'getStaticProps']) { const d = e && entrega(S, arq, n); if (d) e.ds.push(marca(d, { tela: true })); }
    } else if ('expo-router' in deps && (m = /^(?:src\/)?app\/(.*?)\.(?:tsx|jsx|ts|js)$/.exec(r)) && !/(?:^|\/)(?:_layout|\+[\w-]+)$/.test(m[1])) { const arq = S.abre(c); if (arq) tela(S, deArquivo(m[1].replace(/(?:^|\/)index$/, '')), arq, entrega(S, arq, 'default')); }
    else if ('@sveltejs/kit' in deps && (m = /^src\/routes\/(?:(.*)\/)?\+page\.svelte$/.exec(r))) {
      const arq = S.abre(c), e = arq && tela(S, deArquivo(m[1] ?? ''), arq, marca(inteiro(arq)));
      for (const x of ['+page.server.ts', '+page.ts', '+page.server.js', '+page.js']) { const b = e && S.abre(junta(pasta(c), x)); if (b) e.ds.push(marca(inteiro(b), { tela: true })); }
    } else if ('nuxt' in deps && (m = /^(?:app\/)?pages\/(.*?)\.vue$/.exec(r))) { const arq = S.abre(c); if (arq) tela(S, deArquivo(m[1].replace(/(?:^|\/)index$/, '')), arq, marca(inteiro(arq))); }
    else if ('@react-router/dev' in deps && /^app\/routes\.(?:ts|js|mts|mjs|tsx|jsx)$/.test(r)) { const arq = S.abre(c); if (arq) rotasEscritas(S, arq, junta(raiz, 'app')); }
    else if (('@remix-run/react' in deps || '@react-router/dev' in deps) && (m = /^app\/routes\/(.*?)(?:\/route)?\.(?:tsx|jsx)$/.exec(r))) {
      if (!pelaPasta(S, raiz, deps)) continue;
      // numa pasta de rota (a que tem o route.tsx), os outros arquivos são apoio; e moldura sem endereço (_auth.tsx) não é tela
      if (m[1].includes('/') && ROTA_EXT.some((x) => S.tem(junta(raiz, 'app/routes', m[1].split('/')[0], `route.${x}`)))) continue;
      if (/(?:^|\.)_(?!index$)[^./]*$/.test(m[1])) continue;
      const arq = S.abre(c), rota = limpa(m[1].replace(/(?:^|\.)_index$/, '').split('.').filter((p) => p[0] !== '_').map((p) => p.replace(/_$/, '')).join('/'));
      if (!arq) continue;
      // com um _index ao lado, este arquivo é o que fica em volta, e a tela daquele endereço é o _index
      const temIndex = !/(?:^|\.)_index$/.test(m[1]) && !m[1].includes('/') && ROTA_EXT.some((x) => S.tem(junta(raiz, 'app/routes', `${m[1]}._index.${x}`)) || S.tem(junta(raiz, 'app/routes', `${m[1]}._index`, `route.${x}`)));
      if (temIndex) { moldura(S, rota, arq, entrega(S, arq, 'default')); continue; }
      telaDoModulo(S, rota, arq);
    }
  }
  for (const f of depois) f();
}
/** O roteador de # e o de memória não montam endereço de site: o que vem escrito neles não é começo. */
const SEM_ENDERECO = /^(?:Hash|Memory|Native|Static)Router$/;
/** Que roteador é esta marca: 'navegador' (o do endereço do site), 'wouter', 'outro' (um componente do projeto), ou nenhum. */
function tipoDeRoteador(arq, el) {
  if (!/(?:^|\.)\w*Router$/.test(el.nome)) return '';
  const p = el.nome.split('.'), imp = arq.nomes?.get(p[0]);
  // import { BrowserRouter as Router }: o nome de verdade é o que veio do pacote
  const real = p.length === 1 && imp?.de && imp.nome && imp.nome !== 'default' && imp.nome !== '*' ? imp.nome : p[p.length - 1], de = imp?.de ?? '';
  if (SEM_ENDERECO.test(real)) return '';
  if (/^(?:Browser|History|unstable_History)Router$/.test(real)) return 'navegador';
  if (real !== 'Router') return 'outro';
  return /^wouter(?:\/|$)/.test(de) ? 'wouter' : /^(?:react-router|@reach\/router|preact-router)/.test(de) ? 'navegador' : 'outro';
}
/** A marca recebe propriedades espalhadas ({...opcoes})? Então o que está escrito nela pode não ser o que vale. */
function espalha(arq, el) {
  const s = arq.esq;
  for (let i = el.ini + 1 + el.nome.length; i < el.abre - 1;) {
    i = espaco(s, i, el.abre);
    if (s[i] === '{') return true;
    const n = /^[@:\w$-]+/.exec(s.slice(i, Math.min(el.abre, i + 80)));
    if (!n) { i++; continue; }
    i = espaco(s, i + n[0].length, el.abre);
    if (s[i] !== '=') continue;
    i = espaco(s, i + 1, el.abre);
    if (s[i] === '{') { const f = fecha(s, i); if (f < 0) return true; i = f + 1; }
    else if (s[i] === '"' || s[i] === "'") { const f = s.indexOf(s[i], i + 1); if (f < 0) return true; i = f + 1; }
    else i++;
  }
  return false;
}
/**
 * O que cada roteador do projeto diz sobre o começo do endereço: <BrowserRouter basename="/painel">,
 * createBrowserRouter(rotas, { basename }), createRouter({ routeTree, basepath }) e createWebHistory('/painel/').
 * Cada um vira { arquivo, v } (o texto escrito; vazio quando não há nada escrito, que é a raiz), { arquivo, segue }
 * (ele segue o empacotador: import.meta.env.BASE_URL) ou só { arquivo } (uma conta: só se sabe com o projeto rodando).
 * Aqui nada é resolvido nem seguido: quem junta tudo é comeco.cjs.
 */
/** Arquivo que só serve aos testes ou à vitrine de peças: o nome diz, ou ele importa a ferramenta de teste. */
const DE_TESTE = /(?:^|\/)(?:__test__|testes|testing|test[-_]?(?:utils?|helpers?|setup))(?:\/|\.[cm]?[jt]sx?$)|(?:^|\/)setup[-_]?tests?\.[cm]?[jt]sx?$/i;
/** Mais roteadores que isto num arquivo só não é um app: é texto torto, e o começo fica em dúvida. */
const MAX_ROTEADORES = 40;
const USA_TESTE = /\bfrom\s*['"](?:@testing-library\/|@storybook\/|@vitest\/|@jest\/|@playwright\/|(?:vitest|jest|enzyme|cypress)['"/])/;
/** O arquivo por onde o app começa: o nome diz, ou é ele que monta o app na página. */
const COMECA = /(?:^|\/)(?:main|index|client|bootstrap|entry[-.]?\w*)\.[cm]?[jt]sx?$/i, MONTA = /\b(?:createRoot|hydrateRoot|createApp)\s*\(|\bReactDOM\s*\.\s*render\s*\(/;
/** Os arquivos que algum outro importa. */
function usados(S) {
  const r = new Set();
  for (const arq of S.comTexto(/\b(?:import|require)\b/)) for (const m of arq.esq.matchAll(/\b(?:from|import|require)\s*\(?\s*(['"`])/g)) {
    const a = m.index + m[0].length, f = arq.esq.indexOf(m[1], a), c = f > a && f - a < 300 ? S.resolve(arq.caminho, arq.cod.slice(a, f)) : undefined;
    if (c && c !== arq.caminho) r.add(c);
  }
  return r;
}
function roteadoresDe(S) {
  const achados = [];
  for (const arq of S.comTexto(/<[\w$.]*Router\b|\bcreate(?:Browser)?Router\s*\(|\bcreateWebHistory\s*\(/)) {
    // o roteador montado em volta de uma peça para testar não diz onde o app é servido
    if (arq.lang !== 'js' || DE_TESTE.test(arq.caminho) || USA_TESTE.test(arq.cod)) continue;
    const s = arq.esq, poe = (x) => achados.push({ arquivo: arq.caminho, ...x });
    let quantos = 0; const demais = () => ++quantos > MAX_ROTEADORES && !!poe({});
    const doValor = ([a, b]) => { const t = C.textoFixo(s, arq.cod, a, b); poe(t !== undefined ? { v: t } : C.segue(arq.src, a, b) ? { segue: true } : {}); };
    const daChave = (k, nome) => { const x = k.valor(nome); if (x.ausente) poe({ v: '' }); else if (x.v) doValor(x.v); else poe({}); };
    /** As chaves de um argumento que é um objeto escrito ali mesmo. */
    const objeto = ([x, y]) => (s[x] === '{' && fecha(s, x) === y - 1 ? C.chavesDe(s, arq.cod, x + 1, y - 1) : undefined);
    for (const el of arq.els ?? []) {
      const tipo = tipoDeRoteador(arq, el);
      if (!tipo) continue;
      if (demais()) break;
      const a = atributos(arq, el), b = a.get('basename') ?? a.get('basepath') ?? (tipo === 'wouter' ? a.get('base') : undefined);
      if (tipo === 'wouter' && a.has('hook')) continue; // o wouter com outro jeito de ler o endereço (o de #, o de memória)
      if (!b) { if (tipo !== 'outro') poe(espalha(arq, el) ? {} : { v: '' }); continue; }
      if (espalha(arq, el)) poe({}); else if (b.texto !== undefined) poe({ v: b.texto }); else if (b.v && b.v[1] > b.v[0]) doValor(b.v); else poe({});
    }
    for (const m of s.matchAll(/(?<![\w$.])(createBrowserRouter|createRouter|createWebHistory)\s*\(/g)) {
      if (/\bfunction\s*\*?\s*$/.test(s.slice(Math.max(0, m.index - 16), m.index))) continue; // a função do próprio projeto com esse nome
      if (demais()) break;
      const a = m.index + m[0].length - 1, f = fecha(s, a);
      if (f < 0) { poe({}); continue; }
      const args = partes(s, a + 1, f);
      if (m[1] === 'createWebHistory') { if (args.length) doValor(args[0]); else poe({ v: '' }); continue; }
      if (m[1] === 'createBrowserRouter') { const k = args.length > 1 ? objeto(args[1]) : undefined; if (args.length < 2) poe({ v: '' }); else if (k) daChave(k, 'basename'); else poe({}); continue; }
      // createRouter: no Vue Router (o que tem `history`), o começo vem do createWebHistory; no TanStack (o que tem `routeTree`), de `basepath`
      const k = args.length ? objeto(args[0]) : undefined;
      if (k?.tem('routeTree')) daChave(k, 'basepath');
    }
  }
  // os roteadores não combinam: a cópia velha do app (App.old.tsx), que nenhum arquivo usa, não tem voz
  if (new Set(achados.map((x) => `${x.segue ?? ''} ${x.v}`)).size > 1) {
    const u = usados(S), l = achados.filter((x) => COMECA.test(x.arquivo) || u.has(x.arquivo) || MONTA.test(S.abre(x.arquivo).esq));
    if (l.length) return l;
  }
  return achados;
}
/** O que fica em volta de várias telas (layout): só aparece se fizer alguma coisa. */
/** O que não mostra nada de seu: o lugar das filhas, um desvio, um provedor, o lugar dos avisos, a ferramenta de quem desenvolve. */
const PASSA = /^(?:Outlet|Navigate|Redirect|RouterView|router-view|Suspense|suspense|Fragment|React\.Fragment|StrictMode|React\.StrictMode|Transition|transition|KeepAlive|keep-alive|template|slot|component|ScrollRestoration|Toaster|ToastContainer|SignedIn|SignedOut|RedirectToSignIn)?$|(?:Provider|Boundary|Devtools)$/;
/** O lugar onde as filhas aparecem. */
const LUGAR = /^(?:Outlet|RouterView|router-view)$/;
/** O que um guarda mostra quando não deixa passar: a espera, a tela de entrar, o aviso de que a pessoa não pode. */
const ESPERA = /\b(?:load(?:ing|er)|carregando|carregador|aguard|espere\b|verificando|checking|redirec|spin|skeleton|esquelet|splash|(?:circular|linear) ?progress|progress ?(?:bar|circle|indicator)|log ?in\b|sign ?in\b|entrar\b|sem ?acesso|acesso ?negado|no ?access|access ?denied|(?:sem|no) ?permiss|n[aã]o ?(?:autorizad|permitid)|unauthori|not ?(?:allowed|authori)|forbidden|proibid|40[13]\b)/i;
/** LoadingSpinner, MUISpinner: as palavras de um nome, separadas. */
const palavras = (t) => t.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2');
/** Marcas que só arrumam o lugar das outras ou montam um aviso, e as que mostram conteúdo de tela. */
const ARRUMA = /^(?:Box|Flex|Center|[HV]?Stack|Container|Grid|Typography|Text|Title|Heading|Paper|View|Group|Result|Button|Link|NavLink|(?:Alert|Card)\w*)$/, CONTEUDO = /^(?:table|ul|ol|dl|form|input|select|textarea|nav|aside)$/;
/** O nome children usado como resposta: devolvido, ou escolhido num "se" (ok ? children : …). Tirado das propriedades não conta. */
const DEVOLVE_FILHAS = /(?:\breturn\b|\?|=>|&&|:)\s*(?:\(\s*)?(?:props\s*\.\s*)?children\b(?!\s*[,}=.])/g;
/**
 * Todas as marcas do <template> de uma página Vue só deixam passar? Lido uma vez por arquivo, de ponta a ponta e sem
 * voltar atrás: um arquivo enorme, com mil <template> ou comentários sem fechar, não prende a leitura.
 */
function vuePassa(arq) {
  if (arq.vuePassa !== undefined) return arq.vuePassa;
  const src = arq.src ?? '', a = src.search(/<template\b/i), g = a < 0 ? -1 : src.indexOf('>', a), b = src.lastIndexOf('</template>');
  let tem = false, ok = g >= 0 && b > g;
  for (let i = g + 1; ok && i < b;) {
    const c = src.indexOf('<', i);
    if (c < 0 || c >= b) break;
    if (src.startsWith('<!--', c)) { const f = src.indexOf('-->', c + 4); if (f < 0 || f >= b) break; i = f + 3; continue; }
    const m = /^<([\w.-]+)/.exec(src.slice(c, c + 80));
    if (m) { tem = true; if (!PASSA.test(m[1])) ok = false; }
    i = c + 1;
  }
  return (arq.vuePassa = ok && tem);
}
/**
 * As marcas que contam para saber se um trecho só deixa passar. Ficam de fora as escritas dentro de um atributo de uma
 * marca que só deixa passar: a espera de um Suspense (fallback), o erro de um Boundary. `els` vem na ordem do arquivo.
 */
function semEsperas(els) {
  const out = []; let ate = -1;
  for (const x of els) { if (x.ini < ate) continue; out.push(x); if (PASSA.test(x.nome)) ate = Math.max(ate, x.abre); }
  return out;
}
/** O componente de uma rota-mãe só deixa passar as filhas (um guarda, um provedor)? Então o endereço dela não tem tela própria. */
function soPassa(d) { return (d.passa ??= soPassaLido(d)); }
function soPassaLido(d) {
  if (/\.vue$/i.test(d.arq.caminho)) return vuePassa(d.arq);
  const els = (d.arq.els ?? []).filter((x) => x.ini >= d.ini && x.fim <= d.fim), texto = d.arq.esq.slice(d.ini, d.fim);
  // sem nenhuma marca de tela escrita: só é guarda quando devolve as filhas
  if (!els.length) return d.tipo !== 'arquivo' && /\buseOutlet\s*\(|\bchildren\b/.test(texto);
  const contam = semEsperas(els);
  if (contam.every((x) => PASSA.test(x.nome))) return true;
  // Com marcas dele: ainda é guarda quando devolve as filhas e cada marca é só a espera, a tela de entrar ou o aviso de
  // que a pessoa não pode. Com qualquer outra coisa (um menu em volta, a lista que cede o lugar à filha), é tela.
  const filhas = els.filter((x) => LUGAR.test(x.nome)).map((x) => x.ini);
  for (const m of texto.matchAll(DEVOLVE_FILHAS)) filhas.push(d.ini + m.index + m[0].length - 1);
  // {children} só é o lugar das filhas dentro de uma marca: fora dela é o nome sendo tirado das propriedades
  for (const m of [...texto.matchAll(/\{\s*(?:props\s*\.\s*)?children\s*\}/g)].slice(0, 40)) { const p = d.ini + m.index; if (els.some((x) => x.ini <= p && x.fim > p)) filhas.push(p); }
  let ate = -1, quantas = 0;
  for (const x of filhas.length ? contam : []) {
    if (x.ini < ate || PASSA.test(x.nome)) continue;
    if (++quantas > 12 || !soEspera(d, els, x, filhas)) return false;
    ate = x.fim;
  }
  return filhas.length > 0;
}
/** Uma marca do guarda, com tudo o que há dentro dela: é só a espera, a tela de entrar ou o aviso de que a pessoa não pode? */
function soEspera(d, els, x, filhas) {
  if (filhas.some((p) => p >= x.ini && p < x.fim)) return false; // as filhas aparecem dentro dela: é uma moldura
  const dentro = els.filter((y) => y.ini >= x.ini && y.fim <= x.fim);
  if (dentro.length > 12 || dentro.some(({ nome }) => (/^[a-z]/.test(nome) ? CONTEUDO.test(nome) : !PASSA.test(nome) && !ARRUMA.test(nome) && !ESPERA.test(palavras(nome))))) return false;
  // o nome da marca, o texto dela ou o que ela diz de si (className="spinner", status="403")
  return ESPERA.test(palavras(d.arq.cod.slice(x.ini, Math.min(x.fim, x.ini + 3000))));
}
/** O que está escrito na própria rota, sem um componente do projeto por trás (element: <Outlet />, component: RouterView), só deixa passar? */
function passaDireto(S, arq, modulo, [a, b]) {
  const els = semEsperas((arq.els ?? []).filter((x) => x.ini >= a && x.fim <= b));
  if (els.length) return els.length <= 40 && els.every((x) => { if (PASSA.test(x.nome)) return true; const d = /^[A-Z]/.test(x.nome) && !x.nome.includes('.') ? componente(S, modulo, x.nome, x.ini + 1) : undefined; return !!d && soPassa(d); });
  const n = /^\s*([\w$.]+)\s*$/.exec(arq.esq.slice(a, b));
  return !!n && PASSA.test(n[1]);
}
function moldura(S, rota, arq, d) {
  if (d) novaEntrada(S, 'moldura', `moldura:${rota}`, { nome: rota === '/' ? 'Em volta de todas as telas' : `Em volta de ${rota}`, rota, arquivo: d.arq.caminho, linha: linhaDe(d.arq, d.em ?? d.ini), ds: [marca(d, { tela: true })] });
}
/** As constantes de um arquivo: o nome, e onde o valor começa. Lidas uma vez. */
const constantes = (arq) => (arq.consts ??= new Map([...arq.esq.matchAll(/(?<![\w$.])(?:const|let|var)\s+([\w$]+)\s*(?::[^=;\n]{0,200})?=(?![=>])\s*/g)].map((m) => [m[1], m.index + m[0].length])));
/** Onde o valor de um nome está escrito: neste arquivo, ou no arquivo de onde ele veio. */
function ondeVale(S, arq, nome, voltas = 0) {
  const em = constantes(arq).get(nome);
  if (em !== undefined) return { arq, em };
  const imp = arq.nomes?.get(nome), c = imp?.de && voltas < 4 ? S.resolve(arq.caminho, imp.de) : undefined, de = c && S.abre(c);
  return de?.esq ? ondeVale(S, de, imp.nome && !/^(?:default|\*)$/.test(imp.nome) ? imp.nome : nome, voltas + 1) : undefined;
}
const naChave = (arq, ini) => `${arq.caminho}\n${ini}`;
/**
 * TanStack Router por código: a mãe de cada rota é a que `getParentRoute: () => nome` diz, e não a que está em volta
 * dela no arquivo. O endereço é o da mãe mais o pedaço da rota; a mãe sem caminho (só uma moldura) passa o dela adiante.
 * `rota`: null quando a mãe não foi achada (o trama não inventa o endereço). `temFilhas`, `tomada`: a rota é mãe de
 * outra, e uma das filhas fica com o endereço dela.
 */
function rotasPorCodigo(S) {
  const l = new Map(), raiz = { rota: '/' };
  for (const arq of S.comTexto(/\bgetParentRoute\s*:/)) for (const m of arq.esq.matchAll(/(?<![\w$.])getParentRoute\s*:\s*\(\s*\)\s*=>\s*\(?\s*([\w$]+)/g)) {
    const ini = abreObjeto(arq.esq, m.index), f = ini < 0 ? -1 : fecha(arq.esq, ini);
    if (f < 0 || l.has(naChave(arq, ini))) continue;
    const p = chaves(arq, ini + 1, f).get('path');
    l.set(naChave(arq, ini), { arq, nome: m[1], temCaminho: !!p, pedaco: !p ? '' : p.v ? textoEm(S, arq, p.v) : undefined });
  }
  const maeDe = (r) => {
    const o = ondeVale(S, r.arq, r.nome), t = o && o.arq.esq.slice(o.em, o.em + 200);
    if (!t) return undefined;
    if (/^(?:createRootRoute|rootRoute|new\s+RootRoute)/.test(t)) return raiz;
    const m = /^(?:createRoute|new\s+Route)\s*(?:<[^()]{0,120}>\s*)?\(\s*(?=\{)/.exec(t);
    return m ? l.get(naChave(o.arq, o.em + m[0].length)) : undefined;
  };
  for (const r of l.values()) {
    const fila = []; let x = r;
    while (x && x.rota === undefined && !x.vista) { x.vista = true; fila.push(x); x.mae = maeDe(x); x = x.mae; }
    // parou na raiz, numa já resolvida, numa mãe que não existe, ou deu a volta
    let base = x?.rota ?? null;
    for (const y of fila.reverse()) { base = base === null || y.pedaco === undefined || base.length > MAX_ROTA ? null : limpa(`${base}/${y.pedaco}`); y.rota = base; if (y.mae) y.mae.temFilhas = true; }
  }
  for (const r of l.values()) if (r.rota !== null && r.temCaminho) for (let x = r.mae, n = 0; x && x.rota === r.rota && n < 40; x = x.temCaminho ? undefined : x.mae, n++) x.tomada = true;
  return l;
}
/** React Router, Vue Router, TanStack e React Navigation: rotas escritas no código. */
function telasDeRotas(S) {
  const porCodigo = rotasPorCodigo(S);
  for (const arq of S.comTexto(/<Route\b|\bpath\s*:|\bcreate(?:File|Lazy|Root)?\w*Route\w*\b|\.Screen\b/)) {
    const deps = S.dono(arq.caminho)?.deps ?? {};
    if (!Object.keys(deps).some((k) => /^(?:react-router|vue-router|wouter|@tanstack\/react-router|@react-navigation|@reach\/router|preact-router|react-native)/.test(k))) continue;
    const s = arq.esq, nos = [], vistos = new Set();
    for (const el of arq.els) {
      const nav = /\.Screen$/.test(el.nome);
      if (el.nome !== 'Route' && !nav && !/^(?:PrivateRoute|ProtectedRoute|PublicRoute|AuthRoute|RotaPrivada)$/.test(el.nome)) continue;
      const a = atributos(arq, el), alvo = a.get('element') ?? a.get('component') ?? a.get('Component') ?? a.get('children') ?? a.get('render') ?? a.get('lazy'), p = a.get(nav ? 'name' : 'path');
      nos.push({ ini: el.ini, fim: el.fim, dentro: [el.abre, el.fecha], path: p?.texto ?? (p?.v ? textoEm(S, arq, p.v) : undefined), index: a.has('index'), alvo: alvo?.v, filho: !alvo && el.fecha > el.abre ? [el.abre, el.fecha] : undefined, nav });
      vistos.add(el.ini);
    }
    for (const m of s.matchAll(/(?<![\w$.])(?:path|index)\s*:/g)) {
      const ini = abreObjeto(s, m.index), f = ini < 0 ? -1 : fecha(s, ini);
      if (f < 0 || vistos.has(ini)) continue;
      vistos.add(ini);
      const k = chaves(arq, ini + 1, f), alvo = k.get('element') ?? k.get('Component') ?? k.get('component') ?? k.get('lazy');
      // a rota sem tela que só manda para outro endereço (redirect, ou um loader que desvia) não vira cartão, mas é dona do endereço dela
      const so = !alvo && !k.has('children') && (k.has('redirect') || (k.has('loader') && /\bredirect\w*\s*\(/.test(s.slice(ini, f))));
      if (!alvo && !k.has('children') && !so) continue;
      nos.push({ ini, fim: f + 1, dentro: k.get('children')?.v ?? [f, f], path: k.get('path')?.v ? textoEm(S, arq, k.get('path').v) : undefined, index: k.has('index'), alvo: alvo?.v ?? (alvo ? [alvo.ini, alvo.fim] : undefined), cod: porCodigo.get(naChave(arq, ini)), desvia: k.has('redirect'), so });
    }
    if (!nos.some((n) => !n.so)) continue;
    (arq.rotasEm ??= []).push(...nos.filter((n) => !n.so).map((n) => [n.ini, n.fim]));
    const modulo = decl(arq, '', 0, s.length, { tipo: 'arquivo' });
    // Quem é mãe de quem e o endereço de cada rota, numa passada só: os nós na ordem em que estão escritos, e uma
    // pilha com os que ainda estão abertos. (Perguntar a cada nó por todos os outros travava num arquivo com
    // centenas de rotas uma dentro da outra.)
    const abertos = [], porRota = new Map();
    for (const n of [...nos].sort((a, b) => a.ini - b.ini || b.fim - a.fim)) {
      while (abertos.length && abertos[abertos.length - 1].fim <= n.ini) abertos.pop();
      let mae; for (let i = abertos.length - 1; i >= 0 && !mae; i--) { const x = abertos[i]; if (n.ini >= x.dentro[0] && n.fim <= x.dentro[1]) mae = x; }
      const p = n.path ?? '', base = mae ? mae.rota : '';
      n.rota = n.cod?.rota ?? (p.startsWith('/') ? p : base.length > MAX_ROTA ? base : `${base}/${p}`);
      if (mae) mae.temFilhos = true;
      if (n.cod?.temFilhas) n.temFilhos = true;
      abertos.push(n);
      if ((n.index || n.path !== undefined) && n.rota.length <= MAX_ROTA) { const r = limpa(n.rota); if (!porRota.has(r)) porRota.set(r, []); porRota.get(r).push(n); }
    }
    /** Alguma rota de dentro desta fica com este endereço (a filha index, a de caminho vazio, a que só desvia)? */
    const tomado = (n, r) => { for (const x of porRota.get(r) ?? []) { if (x.ini >= n.dentro[1]) break; if (x !== n && x.ini >= n.dentro[0] && x.fim <= n.dentro[1]) return true; } return false; };
    for (const n of nos) {
      if (n.so || n.rota.length > MAX_ROTA) continue;
      // tela de app de celular (React Navigation), ou rota de mãe desconhecida: o nome dela não é um endereço que abre
      const temFilhos = !!n.temFilhos, solta = n.nav || n.cod?.rota === null ? { suposta: true } : {};
      let rota = n.rota;
      if (rota === '/*' || rota === '*' || /\/\*$/.test(rota)) { if (!temFilhos && !n.path?.replace(/\/?\*$/, '')) continue; rota = rota.replace(/\/?\*$/, ''); }
      const v = n.alvo ?? n.filho;
      if (v && /^\s*<(?:Navigate|Redirect)\b/.test(s.slice(v[0], v[1]))) continue; // só manda para outra rota: não é tela
      const d = v && alvoDaRota(S, arq, modulo, v);
      if (!v || (!d && n.path === undefined && !n.index)) continue;
      if (d && d.nome === 'Navigate') continue;
      if (temFilhos) {
        // A mãe com endereço próprio também é tela: sem uma filha que fique com o endereço dela (index, ou caminho vazio
        // no Vue Router), abrir /clientes mostra a própria mãe, com o lugar das filhas vazio. O que está escrito nela é
        // dela, e não um menu. Fica de fora a que só deixa passar (um guarda, um provedor) e a que só desvia.
        // O que está escrito na própria rota conta igual: element: <Outlet /> e component: RouterView só deixam passar.
        const propria = n.alvo && !n.desvia && !!n.path?.replace(/\/?\*$/, '') && !(d ? soPassa(d) : passaDireto(S, arq, modulo, n.alvo)) && !n.cod?.tomada && !tomado(n, limpa(rota));
        if (!propria || !tela(S, limpa(rota), arq, d, { ...(d ? {} : { linha: linhaDe(arq, n.ini) }), ...solta })) moldura(S, limpa(rota), arq, d);
        continue;
      }
      tela(S, limpa(rota), arq, d, { ...(d ? {} : { linha: linhaDe(arq, n.ini) }), ...solta });
    }
  }
  const achadas = [];
  for (const arq of S.comTexto(/\bcreate(?:Lazy)?FileRoute\s*\(/)) for (const m of arq.esq.matchAll(/\bcreate(?:Lazy)?FileRoute\s*\(\s*(['"`])/g)) {
    const a = m.index + m[0].length, f = arq.esq.indexOf(m[1], a), z = arq.esq.indexOf('(', arq.esq.indexOf(')', f)), g = z < 0 ? -1 : fecha(arq.esq, z), o = z < 0 ? -1 : espaco(arq.esq, z + 1, g);
    if (g < 0 || arq.esq[o] !== '{') continue;
    const k = chaves(arq, o + 1, fecha(arq.esq, o)), modulo = decl(arq, '', 0, arq.esq.length, { tipo: 'arquivo' }), c = k.get('component'), d = c?.v && alvoDaRota(S, arq, modulo, c.v);
    const id = arq.cod.slice(a, f), p = id.split('/').filter(Boolean);
    if (p.length && p[p.length - 1][0] === '_') continue; // moldura sem endereço (_auth): não é tela
    if (c?.v && (d ? soPassa(d) : passaDireto(S, arq, modulo, c.v))) continue; // só deixa passar as filhas (um guarda): também não
    // o grupo entre parênteses e a moldura saem do endereço; "posts_" é "posts" fora da moldura dele
    achadas.push({ inicio: id.endsWith('/'), rota: limpa(p.filter((x) => x[0] !== '_' && !/^\(.*\)$/.test(x)).map((x) => x.replace(/_$/, '')).join('/')), arq, d, k });
  }
  // no mesmo endereço, a tela de início da pasta ("/posts/") vale mais que a moldura ("/posts")
  for (const x of achadas.sort((a, b) => Number(b.inicio) - Number(a.inicio))) {
    const e = tela(S, x.rota, x.arq, x.d);
    for (const n of ['loader', 'beforeLoad']) { const l = x.k.get(n); if (e && l) e.ds.push(marca(l, { tela: true })); }
  }
}
/** O "{" do objeto que contém a posição. */
function abreObjeto(s, i) { let p = 0; for (let j = i - 1, n = Math.max(0, i - 6000); j >= n; j--) { const c = s[j]; if (c === '}' || c === ')' || c === ']') p++; else if (c === '{' || c === '(' || c === '[') { if (!p) return c === '{' ? j : -1; p--; } } return -1; }
const textoEm = (S, arq, v) => E.textoFixo(S, decl(arq, '', 0, arq.esq.length, { tipo: 'arquivo' }), v[0], v[1]);
function alvoDaRota(S, arq, modulo, [a, b]) {
  const s = arq.esq, i = espaco(s, a, b);
  const j = telaDoJsx(S, modulo, i, b);
  if (j) return componente(S, modulo, j.nome, j.em) ?? undefined;
  const n = /^[\w$]+\s*$/.exec(s.slice(i, b)), imp = /\bimport\s*\(\s*(['"`])/.exec(s.slice(i, b));
  if (n) return componente(S, modulo, n[0].trim(), i);
  if (imp) return daLazy(S, decl(arq, '', i, b, { tipo: 'valor', v: [i, b] }));
  const f = V.lerFuncao(s, i, b);
  return f ? decl(arq, '', i, b, { tipo: 'valor', v: [i, b] }) : undefined;
}
/** Sem roteador: pastas de telas; sem elas, o App. */
function telasSoltas(S) {
  for (const c of S.caminhos) {
    const m = /(?:^|\/)(screens|pages|views|telas|paginas)\/(?:.*\/)?([^/]+?)(?:\/index)?\.(tsx|jsx|vue|svelte)$/i.exec(c);
    if (!m || /^(?:_|index$)/.test(m[2])) continue;
    const arq = S.abre(c), nome = m[2].replace(/(?:Screen|Page|View|Tela)$/, '') || m[2];
    if (!arq) continue;
    const d = /\.(?:vue|svelte)$/.test(c) ? marca(inteiro(arq)) : entrega(S, arq, 'default') ?? entrega(S, arq, m[2]) ?? [...arq.exps.values()].map((x) => x.decl).find((x) => x && /^[A-Z]/.test(x.nome));
    // `suposta`: sem rota no código, o endereço é só um nome tirado do arquivo. A tela existe, mas não se sabe onde ela abre
    if (d) tela(S, `/${nome.replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase()}`, arq, d, { suposta: true });
  }
  // a entrada é o App: o endereço dela é certo (a raiz do site), com ou sem telas achadas pela pasta
  if (S.entradas.has('tela:/')) return;
  for (const p of S.pacotes) {
    if (!Object.keys(p.deps).some((k) => /^(?:react|vue|svelte|solid-js|preact)$/.test(k))) continue;
    for (const x of ['src/App', 'App', 'src/app', 'app/App']) { const c = ['.tsx', '.jsx', '.vue', '.svelte', '.js', '.ts'].map((e) => junta(p.dir, x) + e).find((y) => S.tem(y)), arq = c && S.abre(c); if (!arq) continue; const d = /\.(?:vue|svelte)$/.test(c) ? inteiro(arq) : entrega(S, arq, 'default') ?? entrega(S, arq, 'App'); if (d) { tela(S, '/', arq, d); break; } }
  }
}

/* ---------- APIs em JavaScript ---------- */
function apisDeArquivos(S) {
  for (const c of S.caminhos) {
    const deps = S.dono(c)?.deps ?? {}, raiz = S.dono(c)?.dir ?? '', r = raiz ? c.slice(raiz.length + 1) : c;
    let m;
    if ('next' in deps && (m = /^(?:src\/)?app\/(?:(.*)\/)?route\.(?:ts|js|tsx|jsx)$/.exec(r))) metodos(S, c, deArquivo(m[1] ?? ''));
    else if ('next' in deps && (m = /^(?:src\/)?pages\/(api(?:\/.*)?)\.(?:ts|js|tsx|jsx)$/.exec(r))) {
      const arq = S.abre(c), d = arq && entrega(S, arq, 'default');
      if (!arq) continue;
      const rota = deArquivo(m[1].replace(/\/index$/, '')), txt = d ? arq.cod.slice(d.ini, d.fim) : '', ms = [...new Set([...txt.matchAll(/\bmethod\s*(?:===?|!==?)\s*['"`]([A-Z]+)['"`]|\bcase\s+['"`](GET|POST|PUT|PATCH|DELETE)['"`]/g)].map((x) => x[1] ?? x[2]))];
      api(S, ms.length === 1 ? ms[0] : 'TODOS', rota, arq, d ? d.em ?? d.ini : 0, d ? [d] : []);
    } else if ('@sveltejs/kit' in deps && (m = /^src\/routes\/(?:(.*)\/)?\+server\.(?:ts|js)$/.exec(r))) metodos(S, c, deArquivo(m[1] ?? ''));
    else if ('nuxt' in deps && (m = /^(?:src\/)?server\/(api|routes)\/(.*?)(?:\.(get|post|put|patch|delete))?\.(?:ts|js)$/.exec(r))) { const arq = S.abre(c), d = arq && entrega(S, arq, 'default'); if (arq) api(S, m[3]?.toUpperCase() ?? 'TODOS', deArquivo(`${m[1] === 'api' ? 'api/' : ''}${m[2].replace(/(?:^|\/)index$/, '')}`), arq, d ? d.ini : 0, d ? [d] : []); }
    else if ((m = /(?:^|\/)supabase\/functions\/([^/_][^/]*)\/index\.(?:ts|js|tsx)$/.exec(c))) {
      const arq = S.abre(c);
      if (!arq) continue;
      const ds = arq.soltos.map(([a, b]) => decl(arq, '', a, b, { tipo: 'arquivo' }));
      const e = novaEntrada(S, 'api', `api:${m[1]}`, { nome: `Função ${m[1]}`, funcao: true, arquivo: c, linha: linhaDe(arq, Math.max(0, arq.esq.search(/\b(?:Deno\s*\.\s*)?serve\s*\(/))), ds: ds.map((d) => marca(d)) });
      const p = entrega(S, arq, 'default'); if (p) e.ds.push(marca(p));
    }
  }
}
function metodos(S, c, rota) {
  const arq = S.abre(c);
  if (!arq) return;
  for (const [nome, e] of arq.exps) { if (!VERBO.test(nome) || nome === 'OPTIONS') continue; const d = entrega(S, arq, nome); api(S, nome, rota, arq, d?.arq === arq ? d.em ?? d.ini : e.decl ? e.decl.ini : Math.max(0, arq.esq.search(new RegExp(`\\b${nome}\\b`))), d ? [d] : []); }
}
const OPS = /^(?:get|post|put|patch|delete|del|all|use|route|register|on|options|head|basePath|prefix)$/;
/** Express, Fastify, Hono, Koa, Elysia: junta os prefixos dos arquivos de cima. */
function apisDeRoteador(S) {
  const rots = new Map(), pega = (k) => rots.get(k) ?? rots.set(k, { k, rotas: [], monta: [], guardas: [] }).get(k);
  /** Quem é o roteador: a declaração (ou a função que o recebe). */
  const chave = (S2, d, nome, pos) => {
    const l = V.localEm(d, nome, pos), pv = V.paramEmVolta(d, nome, pos);
    if (pv) return undefined;
    if (l?.param !== undefined) return d;
    if (l && !(d.tipo === 'arquivo' && !l.em && d.arq.nomes.has(nome))) return mesmo(S2, d, l);
    let x = d.arq.nomes.get(nome);
    if (!x) return undefined;
    for (let n = 0; n < 8 && x && !x.decl; n++) { const c = x.de && S2.resolve(d.arq.caminho, x.de), m = c && S2.abre(c), e = m && exportado(S2, m, x.nome === '*' ? 'default' : x.nome); x = e ? { decl: e.modulo ? undefined : e } : undefined; }
    return x?.decl && mesmo(S2, d, x.decl);
  };
  /** const rotas = app.get(…).post(…): o nome novo é o mesmo roteador. */
  const mesmo = (S2, d, k, n = 0) => {
    if (!k.v || n > 4) return k;
    const { arq } = k.arq ? k : d, i = espaco(arq.esq, ...k.v), c = V.cadeia(arq.esq, i, k.v[1]);
    if (!c || c.p.length < 2 || c.p[0].args || !OPS.test(c.p[1].n)) return k;
    const em = k.arq ? { arq, nome: '', ini: 0, fim: arq.esq.length, tipo: 'arquivo' } : d, v = V.raiz(S2, em, c.p[0].n, i), y = v?.k === 'cli' && v.lib === 'rotas' && c.p[0].n !== k.nome ? (V.localEm(em, c.p[0].n, i) ?? arq.nomes.get(c.p[0].n)?.decl) : undefined;
    return y && y !== k ? mesmo(S2, d, y, n + 1) : k;
  };
  /** O roteador criado ali mesmo: const r = new Hono().get(…), return new Hono().get(…), new Elysia().get(…).listen(3000). */
  const naHora = (d, pos, fim) => {
    const dentro = (x) => x.v && pos >= x.v[0] && pos < x.v[1];
    if (d.tipo === 'arquivo') return d.arq.decls.find(dentro) ?? { arq: d.arq, nome: '', ini: pos, fim, v: [pos, fim] };
    return [...V.locais(d).values()].flat().filter(dentro).sort((a, b) => b.v[0] - a.v[0])[0] ?? (V.emVolta(d, pos).length ? { arq: d.arq, nome: '', ini: pos, fim, v: [pos, fim] } : d);
  };
  for (const arq of S.comTexto(/\.\s*(?:get|post|put|patch|delete|all|use|route|register|del|on)\s*(?:<[^()]*>)?\(/)) {
    if (arq.lang !== 'js') continue;
    const s = arq.esq, onde = [...arq.decls.filter((d) => d.tipo !== 'valor' || V.funcaoDe(d)), decl(arq, '', 0, s.length, { tipo: 'arquivo' })];
    for (const m of s.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?:\s*\.\s*Router)?\s*(?:(?:<[^()]{0,200}>\s*)?\([^()]{0,300}\)\s*)?\.\s*(?:get|post|put|patch|delete|del|all|use|route|register|on|options|head|basePath|prefix)\s*(?:<[^()]{0,200}>\s*)?\(/g)) {
      const pos = m.index, d = onde.find((x) => pos >= x.ini && pos < x.fim), passos = V.cadeia(s, pos, s.length)?.p ?? [], novo = /\bnew\s*$/.test(s.slice(Math.max(0, pos - 8), pos));
      let v = V.raiz(S, d, m[1], pos), k0 = 1;
      if (passos[0]?.args) v = V.chama(S, d, v, passos[0].args, novo);
      else if (v?.k === 'pac' && passos[1]?.args) { v = V.chama(S, d, V.prop(S, v, passos[1].n), passos[1].args, novo); k0 = 2; }
      const plugin = v?.k === 'param' && !v.c.length && k0 === 1 && !passos[0]?.args && /^(?:app|server|fastify|router|api|instance|srv)$/i.test(m[1]);
      if (!(v?.k === 'cli' && v.lib === 'rotas') && !plugin) continue;
      const k = passos[0].args || k0 === 2 ? naHora(d, pos, passos[passos.length - 1].args?.[1] ?? pos) : chave(S, d, m[1], pos);
      if (!k) continue;
      const R = pega(k); R.arq ??= arq;
      let rota0;
      // app.get(…).post(…).route(…): cada passo da corrente é uma rota ou um roteador montado.
      for (const t of passos.slice(k0)) {
        const op = t.n;
        if (!t.args || !OPS.test(op)) continue;
        const a = partes(s, ...t.args), f = t.args[1], em = t.em;
        if (rota0 !== undefined) { if (/^(?:get|post|put|patch|delete|all)$/.test(op)) R.rotas.push({ metodo: op === 'all' ? 'TODOS' : op.toUpperCase(), rota: rota0, arq, pos: em, ini: t.args[0], fim: f }); continue; }
        if (!a.length) continue;
        const metodo = (l) => { const x = E.textoFixo(S, d, ...l)?.toUpperCase(); return x && VERBO.test(x) ? x : undefined; }, lista = (l) => { const i = espaco(s, ...l); return s[i] === '[' ? partes(s, i + 1, fecha(s, i)) : [l]; };
        if (op === 'on') {
          const rt = a[1] && E.textoFixo(S, d, ...a[1]);
          if (rt?.[0] === '/') for (const l of lista(a[0])) if (metodo(l)) R.rotas.push({ metodo: metodo(l), rota: rt, arq, pos: em, ini: a[2]?.[0] ?? f, fim: f });
          continue;
        }
        const prefixo = E.textoFixo(S, d, ...a[0]);
        if (op === 'route' && a.length === 1) {
          // fastify.route({ method, url, handler })
          const i = espaco(s, ...a[0]), ks = s[i] === '{' ? chaves(arq, i + 1, fecha(s, i), d) : undefined, u = ks?.get('url')?.v ?? ks?.get('path')?.v, me = ks?.get('method')?.v, rt = u && E.textoFixo(S, d, ...u);
          if (rt !== undefined && me) { for (const l of lista(me)) if (metodo(l)) R.rotas.push({ metodo: metodo(l), rota: rt, arq, pos: em, ini: i, fim: f }); } else if (!ks) rota0 = prefixo;
          continue;
        }
        if (op === 'use' || op === 'route' || op === 'register') {
          const resto = prefixo === undefined ? a : a.slice(1), o = op === 'register' && a[1] && s[a[1][0]] === '{' ? chaves(arq, a[1][0] + 1, fecha(s, a[1][0])).get('prefix') : undefined, pre = op === 'register' ? (o?.v ? E.textoFixo(S, d, ...o.v) : '') : prefixo;
          let achou = false;
          for (const [x, y] of resto) { const alvo = roteadorEm(S, d, x, y, chave); if (alvo) { R.monta.push({ prefixo: pre ?? '', alvo, guarda: guardaNosArgs(d, resto) }); achou = true; } }
          if (!achou) { const g = guardaNosArgs(d, resto); if (g) R.guardas.push({ ...g, pos: em, prefixo: pre ?? '' }); }
          continue;
        }
        if (prefixo === undefined || a.length < 2 || !/^(?:get|post|put|patch|delete|del|all|options|head)$/.test(op)) continue;
        if (prefixo[0] !== '/' && prefixo !== '' && prefixo !== '*' && !/^[\w:-]+(?:\/|$)/.test(prefixo)) continue;
        R.rotas.push({ metodo: op === 'all' ? 'TODOS' : op === 'del' ? 'DELETE' : op.toUpperCase(), rota: prefixo, arq, pos: em, ini: a[1][0], fim: f });
      }
    }
  }
  // A função que cria e devolve o roteador: quem guarda as rotas é o nome devolvido.
  const deFabrica = (d) => {
    const f = d.arq && !rots.has(d) && V.funcaoDe(d);
    if (f) for (const m of d.arq.esq.slice(...f.corpo).matchAll(/\breturn\s+([\w$]+)\s*(?=[;}\n]|$)/g)) { const pos = f.corpo[0] + m.index, l = V.emVolta(d, pos).length ? undefined : V.localEm(d, m[1], pos); if (l) return l; }
    return d;
  };
  for (const r of rots.values()) for (const x of r.monta) x.alvo = deFabrica(x.alvo);
  const montados = new Set([...rots.values()].flatMap((r) => r.monta.map((x) => x.alvo)));
  const base = (r) => { const k = r.k.arq ? r.k : { ...r.k, arq: r.arq }, v = k.v && k.arq?.esq.slice(...k.v), m = v && /\.basePath\s*\(\s*(['"`])/.exec(v); if (m) { const a = k.v[0] + m.index + m[0].length; return k.arq.cod.slice(a, k.arq.esq.indexOf(m[1], a)); } const p = v && /\bprefix\s*:\s*(['"`])/.exec(v); if (p) { const a = k.v[0] + p.index + p[0].length; return k.arq.cod.slice(a, k.arq.esq.indexOf(p[1], a)); } return ''; };
  const desce = (r, pre, g, visto) => {
    if (visto.has(r) || visto.size > 40) return;
    const v = new Set(visto).add(r), aqui = `${pre}${base(r)}`;
    for (const x of r.rotas) {
      const e = api(S, x.metodo, limpa(`${aqui}/${x.rota}`), x.arq, x.pos, [decl(x.arq, '', x.ini, x.fim, { tipo: 'arquivo' })]);
      const gg = g ?? r.guardas.find((y) => y.pos < x.pos && (!y.prefixo || `/${x.rota}`.replace('//', '/').startsWith(y.prefixo)));
      if (gg && !e.guardaDeFora) e.guardaDeFora = gg;
    }
    for (const x of r.monta) { const f = rots.get(x.alvo); if (f) desce(f, `${aqui}/${x.prefixo}`, g ?? x.guarda ?? r.guardas[0], v); }
  };
  for (const r of rots.values()) if (!montados.has(r.k)) desce(r, '', undefined, new Set());
}
function roteadorEm(S, d, x, y, chave) {
  const s = d.arq.esq, i = espaco(s, x, y), n = /^([A-Za-z_$][\w$]*)\s*(?:\.\s*(?:routes|middleware|allowedMethods)\s*\(\s*\)|\([^()]*\))?\s*$/.exec(s.slice(i, y));
  if (n) { const k = chave(S, d, n[1], i); return k; }
  // rotasDeProjeto({ servico: cria() })
  const c = V.cadeia(s, i, y);
  if (c?.p.length === 1 && c.p[0].args && !s.slice(c.fim, y).trim()) return chave(S, d, c.p[0].n, i);
  const v = V.avalia(S, d, i, y);
  if (v?.k === 'mod') { const e = exportado(S, v.arq, 'default'); return e?.pacote ? undefined : e; }
  return v?.k === 'decl' ? v.d : undefined;
}
/** requireAuth, exigirLogin, passport.authenticate('jwt'): a conferência que vem antes da rota. */
function guardaNosArgs(d, l) { for (const [a, b] of l) { const c = V.cadeia(d.arq.esq, espaco(d.arq.esq, a, b), b), u = c?.p[c.p.length - 1]; if (u && GUARDA.test(u.n)) return { d, em: u.em, jeito: 'login' }; } return undefined; }
/** NestJS: @Controller('pedidos') e @Get(':id'). */
function apisDoNest(S) {
  const g = S.comTexto(/\.setGlobalPrefix\s*\(/).map((a) => { const m = /\.setGlobalPrefix\s*\(\s*['"`]([^'"`]*)/.exec(a.cod); return m?.[1]; }).find(Boolean) ?? '';
  for (const arq of S.comTexto(/@Controller\s*\(/)) for (const c of arq.decls) {
    if (c.tipo !== 'classe') continue;
    const cab = arq.cod.slice(c.ini, c.em), m = /@Controller\s*\(\s*(?:\{[^}]*?path\s*:\s*)?(?:['"`]([^'"`]*)['"`])?/.exec(cab), ug = /@UseGuards\s*\(/.exec(cab);
    if (!m) continue;
    for (const f of filhosDe(c)?.values() ?? []) {
      const t = arq.cod.slice(f.ini, f.fim), v = /@(Get|Post|Put|Patch|Delete|All)\s*\(\s*(?:['"`]([^'"`]*)['"`])?/.exec(t), h = /@Cron\s*\(\s*(?:['"`]([^'"`]+)['"`]|CronExpression\.(\w+))/.exec(t);
      if (h) tarefa(S, `${c.nome}.${f.nome}`, h[1] ?? h[2], arq, f.ini, [f]);
      if (!v) continue;
      const e = api(S, v[1] === 'All' ? 'TODOS' : v[1].toUpperCase(), limpa(`${g}/${m[1] ?? ''}/${v[2] ?? ''}`), arq, f.ini + v.index, [f]), u = /@UseGuards\s*\(/.exec(t);
      if (u) e.guardaDeFora = { d: f, em: f.ini + u.index, jeito: 'login' }; else if (ug) e.guardaDeFora = { d: c, em: c.ini + ug.index, jeito: 'login' };
    }
  }
}
/** tRPC: cada procedimento de um roteador é uma API com nome (post.cria), e o "ctx" é o que a função de contexto devolve. */
function trpc(S) {
  const nomes = S.trpc = new Map(), base = S.comTexto(/\binitTRPC\b/);
  if (!base.length) return;
  for (const arq of base) {
    const m = /\binitTRPC\b[\s\S]{0,60}?\.\s*context\s*</.exec(arq.esq);
    if (!m) continue;
    const a = m.index + m[0].length;
    let p = 1, f = a;
    for (; f < arq.esq.length && p; f++) { if (arq.esq[f] === '<') p++; else if (arq.esq[f] === '>' && arq.esq[f - 1] !== '=') p--; }
    const x = V.peloTipo(S, { arq, ini: a }, arq.esq.slice(a, f - 1));
    S.ctxTrpc = x?.k === 'decl' && V.funcaoDe(x.d) ? V.retorno(S, x.d) : x;
  }
  /** O { … } de um roteador escrito numa declaração. */
  const rotas = (d) => { const s = d.arq.esq, i = d.v ? espaco(s, ...d.v) : -1, c = i < 0 ? undefined : V.cadeia(s, i, d.v[1]), u = c?.p[c.p.length - 1], x = u?.args && /outers?$/.test(u.n) ? E.quem(S, d, c.p, 0) : undefined; return x?.k === 'cli' && x.lib === 'trpc' ? { junta: /^merge/.test(x.c[x.c.length - 1] ?? ''), args: u.args } : undefined; };
  const doNome = (d, nome, pos) => { const l = V.localEm(d, nome, pos); return l?.v ? decl(d.arq, nome, l.v[0], l.v[1], { tipo: 'valor', v: l.v }) : nomeDe(S, d.arq, nome); };
  const filhos = (d, r) => { const s = d.arq.esq; if (r.junta) return partes(s, ...r.args).map((v) => ['', decl(d.arq, '', v[0], v[1], { tipo: 'valor', v })]); const i = espaco(s, ...r.args); return s[i] === '{' ? [...chaves(d.arq, i + 1, fecha(s, i), d)] : []; };
  const alvo = (d) => { const s = d.arq.esq, m = d.v && /^([\w$]+)\s*$/.exec(s.slice(...d.v)), x = m && doNome(d.pai ?? d, m[1], d.v[0]); return x?.arq && x !== d ? x : d; };
  const raizes = new Map();
  for (const arq of S.comTexto(/[rR]outers?\s*\(/)) if (arq.lang === 'js') for (const d of arq.decls) { const r = rotas(d); if (r) raizes.set(d, r); }
  const usados = new Set([...raizes].flatMap(([d, r]) => filhos(d, r).map(([, f]) => alvo(f))));
  const desce = (d0, nome, prof) => {
    const d = alvo(d0), r = rotas(d), s = d.arq.esq, i = d.v ? espaco(s, ...d.v) : -1, vai = (l) => { for (const [n, f] of l) desce(f, [nome, n].filter(Boolean).join('.'), prof + 1); };
    if (i < 0 || prof > 8) return;
    if (r) { vai(filhos(d, r)); return; }
    if (s[i] === '{') { vai([...chaves(d.arq, i + 1, fecha(s, i), d)]); return; }
    const c = V.cadeia(s, i, d.v[1]), u = c?.p[c.p.length - 1];
    if (!u?.args || !/^(?:query|mutation|subscription)$/.test(u.n) || nomes.has(nome)) return;
    const b = nomeDe(S, d.arq, c.p[0].n), diz = b?.arq ? /\b(?:UNAUTHORIZED|FORBIDDEN)\b/.exec(b.arq.cod.slice(b.ini, b.fim)) : undefined, passa = c.p.find((t) => t.n === 'use' && t.args);
    const e = novaEntrada(S, 'api', `api:${nome}`, { nome, procedimento: u.n, arquivo: d.arq.caminho, linha: linhaDe(d.arq, d0.arq === d.arq ? d0.ini : d.ini), ds: [marca(d)] });
    if (diz) e.guardaDeFora = { d: b, em: b.ini + diz.index, jeito: 'login' };
    else if (PROTEGIDO.test(c.p[0].n)) e.guardaDeFora = { d, em: c.p[0].em, jeito: 'login' };
    else if (passa) e.guardaDeFora = guardaNosArgs(d, partes(s, ...passa.args));
    nomes.set(nome, e.id);
  };
  for (const d of raizes.keys()) if (!usados.has(d)) desce(d, '', 0);
}
const PROTEGIDO = /protected|private|authed|authenticated|logged|admin|logad|protegid|privad|secure/i;
/** Electron: o que o preload mostra para as telas (window.ponte). Vem antes de tudo: quem lê um nome guarda a resposta. */
function pontes(S) {
  for (const arq of S.comTexto(/\bexposeInMainWorld\s*\(/)) for (const m of arq.esq.matchAll(/\bexposeInMainWorld\s*\(\s*(['"`])/g)) {
    const a = m.index + m[0].length, f = arq.esq.indexOf(m[1], a), v = partes(arq.esq, f + 1, fecha(arq.esq, m.index + m[0].lastIndexOf('(')))[0], nome = arq.cod.slice(a, f);
    if (!v) continue;
    const so = /^[\w$]+$/.exec(arq.esq.slice(...v).trim()), d = so ? arq.nomes.get(so[0])?.decl : decl(arq, nome, v[0], v[1], { tipo: 'valor', v });
    if (d) S.pontes.set(nome, d);
  }
}
/** O nome do canal dentro do atalho: canal, `notas:${canal}` ou 'notas:' + canal. Mais que isso só se sabe rodando. */
const NOME_DO_CANAL = /^(?:([\w$]+)|`([^`$]*)\$\{\s*([\w$]+)\s*\}([^`$]*)`|(['"])([^'"]*)\5\s*\+\s*([\w$]+))$/;
/** for (const nome of ['a', 'b']) registra(nome, …): os nomes estão escritos na lista, então dá para saber todos. */
function doLaco(S, dono, s, pos, nome) {
  if (!/^[\w$]+$/.test(nome)) return [];
  for (const m of [...s.slice(0, pos).matchAll(/\bfor\s*\(\s*(?:const|let|var)\s+([\w$]+)\s+of\s*\[/g)].reverse()) {
    if (m[1] !== nome) continue;
    const l = m.index + m[0].length - 1, z = fecha(s, l), fim = fecha(s, m.index + m[0].indexOf('(')), c = fim < 0 ? -1 : espaco(s, fim + 1, s.length);
    if (z > 0 && c > 0 && (s[c] === '{' ? pos > c && pos < fecha(s, c) : pos === c)) return partes(s, l + 1, z).map((x) => E.textoFixo(S, dono, ...x)).filter(Boolean);
  }
  return [];
}
/** Electron: ipcMain.handle('canal', …), direto ou por um atalho do projeto. */
function canais(S) {
  for (const arq of S.comTexto(/\bipcMain\b/)) {
    // const on = (canal, f) => ipcMain.handle(canal, …): quem registra é a função de dentro
    const s = arq.esq, nomes = new Map(['ipcMain.handle', 'ipcMain.on', 'ipcMain.handleOnce'].map((x) => [x, { i: 0, antes: '', depois: '' }])), dono = decl(arq, '', 0, s.length, { tipo: 'arquivo' });
    for (const [n, l] of [...[...arq.nomes].filter(([, x]) => x.decl).map(([n, x]) => [n, x.decl]), ...arq.decls.flatMap((d) => (V.funcaoDe(d) ? [...V.locais(d)].flatMap(([n, x]) => x.filter((y) => y.funcao).map((y) => [n, decl(arq, n, y.funcao.ini, y.funcao.fim, { tipo: 'valor', v: [y.funcao.ini, y.funcao.fim] })])) : []))]) {
      const f = V.funcaoDe(l), m = f && /\bipcMain\s*\.\s*(?:handle|on)\s*\(/.exec(s.slice(...f.corpo)), a = m && f.corpo[0] + m.index + m[0].length, z = m && fecha(s, a - 1), g = m && z > a ? partes(s, a, z)[0] : undefined;
      const x = g && NOME_DO_CANAL.exec(arq.cod.slice(...g).trim()), p = x && f.params.find((y) => y.nome === (x[1] ?? x[3] ?? x[7]));
      if (p && !p.chave) nomes.set(n, { i: p.i, antes: x[2] ?? x[6] ?? '', depois: x[4] ?? '' });
    }
    for (const m of s.matchAll(/(?<![\w$.])(ipcMain\s*\.\s*(?:handleOnce|handle|on)|[A-Za-z_$][\w$]*)\s*\(/g)) {
      const n = m[1].replace(/\s/g, ''), { i, antes, depois } = nomes.get(n) ?? {};
      if (i === undefined || /\bfunction\s*$/.test(s.slice(Math.max(0, m.index - 10), m.index))) continue;
      const a = m.index + m[0].length, f = fecha(s, a - 1), g = f < 0 ? [] : partes(s, a, f), texto = g[i] && E.textoFixo(S, dono, ...g[i]);
      if (!g[i + 1]) continue;
      for (const t of texto ? [texto] : doLaco(S, dono, s, m.index, s.slice(...g[i]).trim())) {
        const nome = antes + t + depois;
        novaEntrada(S, 'api', `api:${nome}`, { nome, canal: true, arquivo: arq.caminho, linha: linhaDe(arq, m.index), ds: [marca(decl(arq, '', g[i + 1][0], f, { tipo: 'arquivo' }))] });
      }
    }
  }
}

/* ---------- APIs em Python ---------- */
function apisPython(S) {
  const pys = S.comTexto(/\b(?:FastAPI|APIRouter|Flask|Blueprint|urlpatterns)\b/).filter((a) => a.lang === 'py');
  const rots = new Map(), pega = (d) => rots.get(d) ?? rots.set(d, { d, pre: '', rotas: [], monta: [], guarda: undefined }).get(d);
  const txt = (arq, v) => (v ? E.textoFixo(S, decl(arq, '', 0, arq.esq.length, { tipo: 'arquivo' }), v[0], v[1]) : undefined);
  const quem = (arq, t) => { const p = t.trim().split('.'); let x = V.raiz(S, decl(arq, '', 0, arq.esq.length, { tipo: 'arquivo' }), p[0], arq.esq.length); for (const n of p.slice(1)) x = V.prop(S, x, n); return x?.k === 'decl' ? x.d : undefined; };
  for (const arq of pys) for (const d of arq.decls) {
    if (d.tipo !== 'valor') continue;
    const m = /^\s*(?:\w+\.)?(FastAPI|APIRouter|Flask|Blueprint)\s*\(/.exec(arq.esq.slice(...d.v));
    if (!m) continue;
    const a = d.v[0] + m[0].length, g = argsPy(arq.esq, a, fecha(arq.esq, a - 1)), R = pega(d);
    R.pre = txt(arq, g.nome.prefix ?? g.nome.url_prefix) ?? ''; R.app = /^(?:FastAPI|Flask)$/.test(m[1]);
    if (g.nome.dependencies) { const c = guardaPy(arq, g.nome.dependencies); if (c) R.guarda = c; }
  }
  for (const arq of S.comTexto(/@\w+(?:\.\w+)*\.(?:get|post|put|patch|delete|route|api_route|websocket)\s*\(|\.(?:include_router|register_blueprint)\s*\(/)) {
    if (arq.lang !== 'py') continue;
    for (const f of arq.decls) for (const [a, b] of f.decs ?? []) {
      const m = /^@([\w.]+)\.(get|post|put|patch|delete|route|api_route)\s*\(/.exec(arq.esq.slice(a, b)), d = m && quem(arq, m[1]), R = d && rots.get(d);
      if (!R) continue;
      const i = a + m[0].length, g = argsPy(arq.esq, i, fecha(arq.esq, i - 1)), rota = txt(arq, g.pos[0] ?? g.nome.path ?? g.nome.rule) ?? '';
      const ms = /route$/.test(m[2]) ? (g.nome.methods ? [...arq.cod.slice(...g.nome.methods).matchAll(/['"](\w+)['"]/g)].map((x) => x[1].toUpperCase()) : ['GET']) : [m[2].toUpperCase()];
      const deco = f.decs.map(([x, y]) => { const n = /^@([\w.]+)/.exec(arq.esq.slice(x, y))?.[1].split('.').pop(); return n && GUARDA.test(n) ? { d: f, em: x + 1, jeito: 'login' } : undefined; }).find(Boolean) ?? (g.nome.dependencies && guardaPy(arq, g.nome.dependencies));
      for (const metodo of ms) R.rotas.push({ metodo, rota, arq, pos: a, f, guarda: deco });
    }
    for (const m of arq.esq.matchAll(/([\w.]+)\s*\.\s*(?:include_router|register_blueprint)\s*\(/g)) {
      const R = rots.get(quem(arq, m[1])), i = m.index + m[0].length, g = argsPy(arq.esq, i, fecha(arq.esq, i - 1)), alvo = g.pos[0] && quem(arq, arq.esq.slice(...g.pos[0]));
      if (R && alvo) R.monta.push({ alvo, pre: txt(arq, g.nome.prefix ?? g.nome.url_prefix) ?? '', guarda: g.nome.dependencies && guardaPy(arq, g.nome.dependencies), troca: !!g.nome.url_prefix });
    }
  }
  const montados = new Set([...rots.values()].flatMap((r) => r.monta.map((x) => x.alvo)));
  const desce = (r, pre, g, visto) => {
    if (visto.has(r)) return;
    const v = new Set(visto).add(r);
    for (const x of r.rotas) { const e = api(S, x.metodo, limpa(`${pre}/${x.rota}`), x.arq, x.pos, [x.f]); const c = x.guarda ?? r.guarda ?? g; if (c) e.guardaDeFora = c; }
    for (const x of r.monta) { const f = rots.get(x.alvo); if (f) desce(f, `${pre}/${x.pre}/${x.troca ? '' : f.pre}`, x.guarda ?? r.guarda ?? g, v); }
  };
  for (const r of rots.values()) if (!montados.has(r.d)) desce(r, r.pre, undefined, new Set());
  django(S, quem, txt);
}
function guardaPy(arq, v) { const m = /\b(?:Depends|Security)\s*\(\s*([\w.]+)/.exec(arq.esq.slice(...v)); return m && GUARDA.test(m[1].split('.').pop()) ? { d: decl(arq, '', v[0], v[1], { tipo: 'arquivo' }), em: v[0] + m.index, jeito: 'login' } : undefined; }
/** Django: urlpatterns = [path('x/<int:id>/', views.detalhe), path('api/', include('app.urls'))]. */
function django(S, quem, txt) {
  const listas = new Map();
  for (const arq of S.comTexto(/\burlpatterns\b/)) {
    if (arq.lang !== 'py') continue;
    const l = [];
    for (const m of arq.esq.matchAll(/\b(?:re_)?path\s*\(/g)) {
      const i = m.index + m[0].length, f = fecha(arq.esq, i - 1), g = f < 0 ? undefined : argsPy(arq.esq, i, f), v = g?.pos[1] && arq.esq.slice(...g.pos[1]).trim(), rota = g && txt(arq, g.pos[0]);
      if (!v || rota === undefined) continue;
      const inc = /^include\s*\(/.test(v) && /['"]([\w.]+)['"]/.exec(arq.cod.slice(...g.pos[1]))?.[1];
      l.push({ rota, inc, alvo: inc ? undefined : quem(arq, v.replace(/\s*\.\s*as_view\s*\([\s\S]*$/, '').replace(/\([\s\S]*$/, '')), arq, pos: m.index });
    }
    listas.set(arq.caminho, l);
  }
  const dentro = new Set();
  const acha = (inc) => [...listas.keys()].find((c) => c.endsWith(`${inc.replace(/\./g, '/')}.py`));
  for (const l of listas.values()) for (const x of l) if (x.inc) dentro.add(acha(x.inc));
  const desce = (c, pre, visto) => {
    if (!c || visto.has(c)) return;
    for (const x of listas.get(c)) {
      if (x.inc) { desce(acha(x.inc), `${pre}/${x.rota}`, new Set(visto).add(c)); continue; }
      if (!x.alvo) continue;
      const rota = limpa(`${pre}/${x.rota}`);
      if (x.alvo.tipo === 'classe') { const f = filhosDe(x.alvo), ms = [...f.keys()].filter((n) => VERBO.test(n.toUpperCase())), p = f.get('permission_classes'), g = p && /IsAuthenticated|IsAdmin/.exec(x.alvo.arq.esq.slice(p.ini, p.fim)) ? { d: p, em: p.ini, jeito: 'login' } : /\bLoginRequiredMixin\b/.test(x.alvo.params ? x.alvo.arq.esq.slice(...x.alvo.params) : '') ? { d: x.alvo, em: x.alvo.em, jeito: 'login' } : undefined; for (const n of ms.length ? ms : [undefined]) { const e = api(S, n?.toUpperCase() ?? 'TODOS', rota, x.alvo.arq, (n ? f.get(n) : x.alvo).em, n ? [f.get(n)] : [...f.values()].filter((y) => y.tipo === 'funcao' || y.nome === 'queryset')); if (g) e.guardaDeFora = g; } }
      else { const e = api(S, 'TODOS', rota, x.alvo.arq, x.alvo.em, [x.alvo]), g = x.alvo.decs?.map(([a, b]) => { const n = /^@([\w.]+)/.exec(x.alvo.arq.esq.slice(a, b))?.[1].split('.').pop(); return n && (GUARDA.test(n) || (n === 'permission_classes' && /IsAuth|IsAdmin/.test(x.alvo.arq.esq.slice(a, b)))) ? { d: x.alvo, em: a + 1, jeito: 'login' } : undefined; }).find(Boolean); if (g) e.guardaDeFora = g; }
    }
  };
  for (const c of listas.keys()) if (!dentro.has(c)) desce(c, '', new Set());
}

/* ---------- Tarefas com hora marcada ---------- */
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
/** "0 3 * * *" → "Todo dia às 3h". O que não der para dizer em palavras sai como está. */
function horario(t) {
  const p = String(t).trim().split(/\s+/), c = p.length === 6 ? p.slice(1) : p, fala = /^EVERY_(.+)$/.exec(t);
  if (fala) return bonito(`a cada ${fala[1].toLowerCase()}`);
  if (c.length !== 5) return `Agendado: ${t}`;
  const [min, h, dia, mes, sem] = c, n = (x) => /^\d+$/.test(x), hora = n(h) && n(min) ? `às ${+h}h${+min ? String(+min).padStart(2, '0') : ''}` : undefined, livre = dia === '*' && mes === '*';
  let m;
  if (livre && sem === '*' && h === '*' && (m = /^(?:\*|\*\/(\d+))$/.exec(min))) return !m[1] || m[1] === '1' ? 'A cada minuto' : `A cada ${m[1]} minutos`;
  if (livre && sem === '*' && n(min) && (m = /^(?:\*|\*\/(\d+))$/.exec(h))) return !m[1] || m[1] === '1' ? 'A cada hora' : `A cada ${m[1]} horas`;
  if (hora && livre && sem === '*') return `Todo dia ${hora}`;
  if (hora && livre && /^(?:1-5|MON-FRI)$/i.test(sem)) return `De segunda a sexta ${hora}`;
  if (hora && livre && /^[0-7]$/.test(sem)) return `Tod${/^[06 7]$/.test(sem) ? 'o' : 'a'} ${DIAS[+sem]} ${hora}`;
  if (hora && n(dia) && mes === '*' && sem === '*') return `Todo mês, dia ${+dia}, ${hora}`;
  return `Agendado: ${c.join(' ')}`;
}
function tarefa(S, id, hora, arq, pos, ds, mais) { return novaEntrada(S, 'tarefa', `tarefa:${id}`, { nome: horario(hora), hora, arquivo: arq.caminho, linha: linhaDe(arq, pos), ds: ds.map((d) => marca(d)), ...mais }); }
function tarefas(S, folhas) {
  for (const f of folhas) {
    if (!/(?:^|\/)vercel\.json$/.test(f.caminho)) continue;
    for (const m of f.src.matchAll(/"path"\s*:\s*"([^"]+)"/g)) { const h = /"schedule"\s*:\s*"([^"]+)"/.exec(f.src.slice(m.index, m.index + 300)) ?? /"schedule"\s*:\s*"([^"]+)"/.exec(f.src.slice(Math.max(0, m.index - 120), m.index)); if (h && /"crons"/.test(f.src)) tarefa(S, m[1], h[1], f, m.index, [], { chama: { caminho: m[1], em: m.index, arq: f } }); }
  }
  for (const arq of S.comTexto(/\b(?:node-cron|croner|node-schedule|cron)\b/)) {
    if (arq.lang !== 'js') continue;
    const dono = decl(arq, '', 0, arq.esq.length, { tipo: 'arquivo' });
    for (const m of arq.esq.matchAll(/(?<![\w$.])([\w$]+)(?:\s*\.\s*(?:schedule|scheduleJob|from))?\s*\(\s*(?=['"`])/g)) {
      const x = arq.nomes.get(m[1]);
      if (!x?.de || !/^(?:node-cron|croner|node-schedule|cron)$/.test(x.de)) continue;
      const a = m.index + m[0].length, f = fecha(arq.esq, a - 1 - (m[0].length - m[0].trimEnd().length)), g = f < 0 ? [] : partes(arq.esq, a, f), h = g[0] && E.textoFixo(S, dono, ...g[0]);
      if (h && g[1]) tarefa(S, `${arq.caminho}:${linhaDe(arq, m.index)}`, h, arq, m.index, [decl(arq, '', g[1][0], f, { tipo: 'arquivo' })]);
    }
  }
}
/** Ações do servidor (Next): funções exportadas de um arquivo com 'use server', ou com 'use server' dentro. */
function acoes(S) {
  for (const arq of S.comTexto(/['"]use server['"]/)) {
    if (arq.lang !== 'js') continue;
    for (const [nome, e] of arq.exps) { const d = e.decl ?? (e.local ? arq.nomes.get(e.local)?.decl : undefined); if (d && arq.servidor && V.funcaoDe(d)) S.acoes.set(d, nome === 'default' ? d.nome || 'acao' : nome); }
    for (const d of arq.decls) { const f = !S.acoes.has(d) && V.funcaoDe(d); if (f && /^\s*['"]use server['"]/.test(arq.cod.slice(...f.corpo))) S.acoes.set(d, d.nome); }
  }
}

function entradas(S, folhas) {
  pontes(S); acoes(S);
  // de onde veio cada tela: quem monta o endereço dela é o roteador ('rota') ou o framework da pasta ('arquivo')
  S.origem = new Map();
  const marcaOrigem = (de) => { for (const e of S.entradas.values()) if (e.tipo === 'tela' && !S.origem.has(e.id)) S.origem.set(e.id, de); };
  telasDeRotas(S); marcaOrigem('rota');
  telasDeArquivos(S); marcaOrigem('arquivo');
  S.roteadores = roteadoresDe(S);
  if (![...S.entradas.values()].some((e) => e.tipo === 'tela')) telasSoltas(S);
  apisDeArquivos(S); apisDeRoteador(S); apisDoNest(S); trpc(S); canais(S); apisPython(S);
  tarefas(S, folhas);
}
module.exports = { entradas, horario, tituloDe, novaEntrada, marca, bonito };
