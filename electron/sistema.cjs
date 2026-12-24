/**
 * Por dentro (0.43): lê o código de um projeto e explica como ele funciona: as telas, o que cada uma chama, por onde o dado
 * passa e onde ele é guardado. Sem IA e só leitura.
 *
 * Regra da casa: toda ligação tem prova (arquivo, linha e a linha escrita). O que não dá para saber lendo o código não vira
 * ligação: vira lacuna, para a pessoa conferir. O que depende de algo de fora do código sai com o selo "suposicao".
 *
 * As peças moram em electron/sistema/: texto (máscara), modulos e python (quem declara e importa), valores (o que vale cada
 * nome), enderecos (URL e rota), banco (tabelas), usos (o que um trecho usa), entradas (telas, APIs, tarefas) e gatilho.
 */
const { mascara, linhaEm } = require('./sistema/texto.cjs');
const { JS, PY, FORA, pasta, criarResolve, abrir, linhaDe, prova, nomeDe } = require('./sistema/modulos.cjs');
const { envDe } = require('./sistema/valores.cjs');
const { endereco, casaRota, rotaNormal, pedacos } = require('./sistema/enderecos.cjs');
const banco = require('./sistema/banco.cjs');
const { usosDe } = require('./sistema/usos.cjs');
const { entradas, horario } = require('./sistema/entradas.cjs');
const { gatilhos, junta, MAX_GATILHOS } = require('./sistema/gatilho.cjs');
const { paginas } = require('./sistema/paginas.cjs');
const { comecoDe } = require('./sistema/comeco.cjs');

const ORDEM = ['tela', 'moldura', 'acao', 'api', 'tarefa', 'rotina', 'tabela', 'armazem', 'externo', 'modulo'];
const MAX_ARQUIVO = 400 * 1024, MAX_PROVAS = 6, MAX_PASSOS = 6000, MAX_FUNDO = 16, MAX_QUEM = 400;
/** Serviços com nome próprio; os outros aparecem pelo endereço. */
const NOMES = { stripe: 'Stripe', resend: 'Resend', openai: 'OpenAI', anthropic: 'Anthropic (Claude)', gemini: 'Google Gemini', groq: 'Groq', mistral: 'Mistral', slack: 'Slack', twilio: 'Twilio', sendgrid: 'SendGrid', 'e-mail': 'Envio de e-mail', mercadopago: 'Mercado Pago', paypal: 'PayPal', pagar: 'Pagar.me', asaas: 'Asaas', viacep: 'ViaCEP', notion: 'Notion', github: 'GitHub', linear: 'Linear', google: 'Google', discord: 'Discord', telegram: 'Telegram', whatsapp: 'WhatsApp', 'supabase auth': 'Login do Supabase', 'firebase auth': 'Login do Firebase', supabase: 'Supabase', posthog: 'PostHog', aws: 'AWS', brasilapi: 'BrasilAPI', hubspot: 'HubSpot', facebook: 'Meta (Facebook)', algolia: 'Algolia', n8n: 'n8n', 'google ads': 'Google Ads', 'google maps': 'Google Maps', 'google storage': 'Google Storage', 'google sheets': 'Google Planilhas', gmail: 'Gmail', firebase: 'Firebase', awesomeapi: 'AwesomeAPI (cotações)', clickup: 'ClickUp', pipedrive: 'Pipedrive', openstreetmap: 'OpenStreetMap', vercel: 'Vercel', cloudflare: 'Cloudflare', instagram: 'Instagram', linkedin: 'LinkedIn', microsoftonline: 'Login da Microsoft', elevenlabs: 'ElevenLabs', sentry: 'Sentry', expo: 'Expo' };
const DOIS = /\.(?:com|net|org|gov|edu|co|ind|art|app|dev|blog|tec|log)\.[a-z]{2}$/i;
/** hooks.slack.com → slack; viacep.com.br → viacep. */
const GOOGLE = { generativelanguage: 'gemini', googleads: 'google ads', maps: 'google maps', places: 'google maps', storage: 'google storage', fcm: 'firebase', firestore: 'firebase', identitytoolkit: 'firebase', sheets: 'google sheets', gmail: 'gmail' }, OUTRO_NOME = { hubapi: 'hubspot', awesomeapi: 'awesomeapi', mlstatic: 'mercadopago', 'graph.facebook': 'facebook', instagram: 'instagram', fbcdn: 'facebook', githubusercontent: 'github' };
function servicoDe(host) {
  const p = host.split('.'), nome = (p[Math.max(0, p.length - (DOIS.test(host) ? 3 : 2))] ?? host).toLowerCase();
  if (/(?:^|\.)googleapis\.com$/.test(host)) return GOOGLE[p[0]] ?? 'google';
  return /whatsapp/.test(host) ? 'whatsapp' : OUTRO_NOME[nome] ?? nome;
}
const deFora = (s) => ({ id: `externo:${s}`, tipo: 'externo', nome: NOMES[s] ?? s.replace(/^./, (c) => c.toUpperCase()) });
const minificado = (src) => src.length > 20000 && src.length / (src.split('\n', 400).length) > 900;

/** Lê tudo em passos curtos: quem chama decide quando respirar entre um e outro. */
function* passos(textos) {
  const r = criarResolve(textos), arqs = new Map(), vale = (c) => (JS.test(c) || PY.test(c)) && !FORA.test(c);
  const S = {
    ...r, tem: (c) => textos.has(c), caminhos: [...textos.keys()].filter(vale).sort(),
    /** Abre um arquivo quando alguém precisa dele, uma vez só. */
    abre(c) { if (!arqs.has(c)) { const src = textos.get(c); arqs.set(c, src === undefined || !vale(c) || src.length > MAX_ARQUIVO || minificado(src) ? undefined : abrir(c, src)); } return arqs.get(c); },
    comTexto: (re) => S.caminhos.filter((c) => re.test(textos.get(c))).map((c) => S.abre(c)).filter(Boolean),
    /** Passa um padrão por todos os arquivos sem abrir nenhum. */
    varre: (re, f) => { for (const c of S.caminhos) { const src = textos.get(c); if (src.length < MAX_ARQUIVO && !minificado(src)) for (const m of src.matchAll(re)) f(c, m); } },
    tabelas: new Map(), modelos: new Map(), rotinas: new Map(), aponta: [], apontaDepois: [], gatilhosDoBanco: [], agendadas: [], doDecl: new Map(),
    entradas: new Map(), acoes: new Map(), pontes: new Map(), rotasApi: [], env: new Map(),
  };
  // As variáveis de exemplo dizem o começo dos endereços. O .env de verdade nunca é lido.
  for (const [c, src] of textos) if (/(?:^|\/)\.env\.(?:example|sample|template)$/.test(c)) for (const m of src.matchAll(/^\s*([A-Z][A-Z0-9_]*(?:URL|BASE|HOST|API|ENDPOINT)[A-Z0-9_]*)\s*=\s*["']?(https?:\/\/[^\s"'#]+|\/[^\s"'#]*)/gm)) S.env.set(m[1], m[2]);
  const folhas = [];
  for (const c of [...textos.keys()].sort()) {
    const src = textos.get(c);
    if (/\.sql$/i.test(c) && src.length < 2e6 && !/(?:^|\/)(?:seeds?|tests?)(?:\/|\.sql$)/i.test(c)) { banco.deSql(S, c, src); yield; }
    else if (/\.prisma$/i.test(c)) { banco.dePrisma(S, c, src); yield; }
    else if (/(?:^|\/)vercel\.json$/.test(c)) folhas.push(banco.folha(c, src));
  }
  const cria = banco.criadores(S).re;
  for (const c of S.caminhos) { const src = textos.get(c); if (src.length < MAX_ARQUIVO) { if (src.search(cria) >= 0 || /\bmongoose\b|@Entity\b|__tablename__|\bmodels\.Model\b|\btable\s*=\s*True\b/.test(src)) { const a = S.abre(c); if (a) banco.deCodigo(S, a); } else if (src.length > 3000 && S.caminhos.length < 1500) S.abre(c); } yield; }
  entradas(S, folhas);
  // Um site sem framework: as páginas .html são as telas (sistema/paginas.cjs).
  if (![...S.entradas.values()].some((e) => e.tipo === 'tela')) { const p = paginas(textos); for (const t of p.telas) S.entradas.set(t.id, t); S.daPagina = p.fios; }
  yield;
  // O projeto servido num caminho (/loja/): as telas ficam depois dele. Só entra na leitura quando existe.
  const telas = [...S.entradas.values()].filter((e) => e.tipo === 'tela').map((e) => ({ arquivo: e.arquivo, de: S.origem?.get(e.id) }));
  const sistema = yield* montar(S), comeco = comecoDe(textos, { roteadores: S.roteadores, telas });
  return comeco ? { ...sistema, comeco } : sistema;
}

function* montar(S) {
  const pecas = new Map(), fios = new Map(), lacunas = new Map();
  const poe = (p) => { const a = pecas.get(p.id); if (a) return a; const { ds: _d, guardaDeFora: _g, metodo: _m, corpo: _c, chama: _h, ...limpa } = p; pecas.set(p.id, limpa); return limpa; };
  const fio = (de, tipo, para, pr, selo, caminho) => {
    const k = `${de}|${tipo}|${para}`;
    let f = fios.get(k);
    if (!f) fios.set(k, f = { de, para, tipo, provas: [], selo });
    if (selo === 'certo') f.selo = 'certo';
    if (f.provas.length < MAX_PROVAS && !f.provas.some((x) => x.arquivo === pr.arquivo && x.linha === pr.linha)) {
      f.provas.push(pr);
      if (caminho && (f.gatilhos?.length ?? 0) < MAX_GATILHOS) { const g = gatilhos(caminho); if (g) junta(f.gatilhos ??= [], g); }
    }
    return f;
  };
  const lacuna = (tipo, pr, mais) => { const k = `${tipo}|${pr.arquivo}|${pr.linha}|${mais?.endereco ?? ''}`; let l = lacunas.get(k); if (!l) lacunas.set(k, l = { tipo, arquivo: pr.arquivo, linha: pr.linha, trecho: pr.trecho, ...mais }); return l; };
  /** Uma chamada para um endereço que não existe aqui: fica guardado quem chama e em que momento. */
  const semDestino = (e, pr, mais, caminho) => {
    const l = lacuna('sem-destino', pr, mais), quem = l.quem ??= [];
    let q = quem.find((x) => x.id === e.id);
    if (!q) { if (quem.length >= MAX_QUEM) return; quem.push(q = { id: e.id }); }
    if (caminho && (q.gatilhos?.length ?? 0) < MAX_GATILHOS) { const g = gatilhos(caminho); if (g) junta(q.gatilhos ??= [], g); }
  };
  for (const e of S.entradas.values()) if (e.tipo !== 'moldura') poe(e);
  for (const t of S.tabelas.values()) if (t.arquivo) poe(t);
  const telas = [...S.entradas.values()].filter((e) => e.tipo === 'tela').map((e) => ({ id: e.id, partes: pedacos(rotaNormal(e.rota)) }));
  const funcoes = [...S.entradas.values()].filter((e) => e.funcao).map((e) => e.id);

  /** O caminho da entrada até um passo: [{ d, em }, …], cada um com a linha que chama o próximo. */
  const ate = (no) => { const r = []; for (let x = no; x?.de; x = x.de) r.unshift({ d: x.de.d, em: x.em }); return r; };
  const provaDe = (via, d, em) => { const pr = prova(d.arq, em); if (via.length) pr.via = via.map((v) => ({ arquivo: v.d.arq.caminho, linha: linhaDe(v.d.arq, v.em) })); return pr; };
  /** Um uso vira ligação, ou lacuna quando não dá para saber. */
  const usa = (e, u, no) => {
    const { d } = no, arq = d.arq, via = ate(no), pr = provaDe(via, d, u.em);
    const naTela = e.tipo === 'tela' || e.tipo === 'moldura', caminho = naTela ? [...via, { d, em: u.em }] : undefined, liga = (tipo, para, selo = 'certo') => fio(e.id, tipo, para, pr, no.duvida ? 'suposicao' : selo, caminho);
    const falta = (mais) => semDestino(e, pr, mais, caminho);
    if (u.t === 'fio') { const p = u.nasce(); poe(p); liga(u.tipo, p.id, u.selo); return; }
    if (u.t === 'lacuna') { lacuna(u.tipo, pr); return; }
    if (u.t === 'fora') { const p = poe(deFora(u.servico)); if (u.env?.length) p.env = [...new Set([...(p.env ?? []), ...u.env])]; liga('usa', p.id); return; }
    if (u.t === 'avisa') { const p = poe(deFora(u.servico)); if (u.env?.length) p.env = [...new Set([...(p.env ?? []), ...u.env])]; fio(p.id, 'avisa', e.id, pr, 'certo'); return; }
    if (u.t === 'canal') { const id = `api:${u.nome}`; if (pecas.has(id)) liga('chama', id); else falta({ endereco: u.nome }); return; }
    if (u.t === 'procedimento') { const id = S.trpc.get(u.nome); if (id) liga('chama', id); else falta({ endereco: u.nome }); return; }
    if (u.t === 'funcao') { const id = `api:${u.nome}`; if (funcoes.includes(id)) liga('chama', id); else falta({ endereco: u.nome }); return; }
    const x = endereco(u.m);
    if (u.t === 'link') {
      if (x.nada || x.externo || x.fora || x.param || !telas.length || /\.[a-z0-9]{2,5}$/i.test(x.caminho)) return;
      const c = casaRota(telas, x.caminho, undefined, false);
      if (c.alvos && c.alvos[0] !== e.id) liga('abre', c.alvos[0], c.selo);
      else if (c.falta && !x.base && !/\*/.test(x.caminho) && u.m.length === 1 && x.caminho !== '/' && !casaRota(S.rotasApi, x.caminho, undefined, false).alvos) falta({ endereco: x.caminho, tela: true });
      return;
    }
    if (x.param || x.fora) return;
    if (x.externo) {
      const f = /^\/functions\/v1\/([\w-]+)/.exec(x.caminho);
      if (f && /supabase\.(?:co|in)$/.test(x.externo) && funcoes.includes(`api:${f[1]}`)) { liga('chama', `api:${f[1]}`); return; }
      const p = poe(deFora(servicoDe(x.externo)));
      const env = envDe(arq, d.ini, d.fim).filter((n) => /KEY|TOKEN|SECRET|URL|ID$/.test(n) && n.toLowerCase().includes(servicoDe(x.externo)));
      if (env.length) p.env = [...new Set([...(p.env ?? []), ...env])];
      liga('usa', p.id); return;
    }
    if (x.nada) { if (!x.cb) lacuna('endereco', pr); return; }
    const f = /^\/functions\/v1\/([\w-]+)/.exec(x.caminho);
    if (f && funcoes.includes(`api:${f[1]}`)) { liga('chama', `api:${f[1]}`); return; }
    const c = casaRota(S.rotasApi, x.caminho, u.metodo, x.base);
    if (c.alvos) for (const id of c.alvos) liga('chama', id, c.selo);
    else if (x.caminho === '/' && x.base) lacuna('endereco', pr);
    else if (!/\.(?:json|txt|md|csv|svg|png|jpe?g|webp|wasm|xml|html|mp4|pdf)$/i.test(x.caminho)) falta({ endereco: `${u.metodo ? `${u.metodo} ` : ''}${x.caminho}`, ...(c.falta === 'metodo' ? { metodo: true } : {}), ...(x.base ? { base: true } : {}) });
  };

  /** Anda por tudo o que a entrada alcança, guardando o caminho de volta. */
  function* caminha(e) {
    const vistos = new Set(e.ds), fila = e.ds.map((d) => ({ d, n: 0 })), talvez = [];
    let g = e.guardaDeFora;
    for (let n = 0; n < MAX_PASSOS; n++) {
      // O caminho certo vai primeiro; o que depende de suposição só entra no que ainda não foi visto.
      if (n >= fila.length) { let t; do t = talvez.shift(); while (t && vistos.has(t.d)); if (!t) break; vistos.add(t.d); fila.push(t); }
      const no = fila[n], { d } = no, r = usosDe(S, d);
      if (!g && r.guarda) g = r.guarda;
      for (const u of r.usos) usa(e, u, no);
      for (const x of r.refs) {
        const acao = S.acoes.get(x.d);
        if (acao && !(e.tipo === 'acao' && e.ds.includes(x.d))) {
          const id = `acao:${acao}`, via = ate(no);
          if (!pecas.has(id)) { const a = { id, tipo: 'acao', nome: acao, arquivo: x.d.arq.caminho, linha: linhaDe(x.d.arq, x.d.em ?? x.d.ini), ds: [x.d] }; x.d.entrada = true; poe(a); resto.push(a); }
          fio(e.id, 'chama', id, provaDe(via, d, x.em), 'certo', e.tipo === 'tela' || e.tipo === 'moldura' ? [...via, { d, em: x.em }] : undefined);
          continue;
        }
        // Outra tela aberta por um menu não empresta o que ela usa.
        if (vistos.has(x.d) || x.d.tela || no.n >= MAX_FUNDO) continue;
        const vai = { d: x.d, de: no, em: x.em, n: no.n + 1, duvida: no.duvida || x.duvida };
        if (vai.duvida) { talvez.push(vai); continue; }
        vistos.add(x.d);
        fila.push(vai);
      }
      if (n % 20 === 19) yield;
    }
    if (g) { const p = pecas.get(e.id); if (p) { const pr = prova(g.d.arq, g.em); p.guarda = { ...pr, jeito: g.jeito }; } }
  }
  const resto = [...S.entradas.values()];
  for (let i = 0; i < resto.length; i++) {
    const e = resto[i];
    yield* caminha(e);
    // O que está em volta das telas só aparece quando chama ou guarda alguma coisa, mesmo que o destino não exista.
    if (e.tipo === 'moldura' && ([...fios.values()].some((f) => f.de === e.id) || [...lacunas.values()].some((l) => l.quem?.some((q) => q.id === e.id)))) poe(e);
    if (e.chama) { const c = casaRota(S.rotasApi, e.chama.caminho, 'GET', false), pr = prova(e.chama.arq, e.chama.em); if (c.alvos) fio(e.id, 'chama', c.alvos[0], pr, c.selo); else semDestino(e, pr, { endereco: e.chama.caminho }); }
    yield { feito: i + 1, total: resto.length };
  }
  for (const l of S.daPagina ?? []) { const f = fio(l.de, 'abre', l.para, l.prova, 'certo'); if (l.gatilho) junta(f.gatilhos ??= [], [l.gatilho]); if (l.comum) f.comum = true; }
  noBanco(S, pecas, poe, fio);
  semTelas(S, poe, fio, pecas);
  // Um menu que está em todas as telas não é o que cada uma tem de próprio.
  const donos = new Map(), nTelas = telas.length;
  for (const f of fios.values()) if (f.tipo === 'abre') for (const p of f.provas) { const k = `${p.arquivo}:${p.linha}`; (donos.get(k) ?? donos.set(k, new Set()).get(k)).add(f.de); }
  for (const f of fios.values()) if (f.tipo === 'abre' && nTelas > 3 && f.provas.every((p) => donos.get(`${p.arquivo}:${p.linha}`).size > Math.max(2, nTelas * 0.5))) f.comum = true;
  for (const f of fios.values()) if (f.gatilhos) { f.gatilho = f.gatilhos[0]; if (f.gatilhos.length < 2) delete f.gatilhos; }
  const ordem = (p) => ORDEM.indexOf(p.tipo);
  return {
    modo: pecas.size && [...pecas.values()].every((p) => p.tipo === 'modulo') ? 'pastas' : 'sistema',
    pecas: [...pecas.values()].map((p, i) => [p, i]).sort((a, b) => ordem(a[0]) - ordem(b[0]) || a[1] - b[1]).map(([p]) => p),
    fios: [...fios.values()], lacunas: [...lacunas.values()],
  };
}

/** O que acontece dentro do banco: funções, gatilhos, horários e tabelas ligadas entre si. */
function noBanco(S, pecas, poe, fio) {
  const nome = (n) => banco.acha(S, n)?.id;
  for (const g of S.gatilhosDoBanco) { const r = S.rotinas.get(g.rotina.toLowerCase()), t = nome(g.tabela); if (r && t) { poe(r); fio(t, 'avisa', r.id, prova(g.arq, g.pos), 'certo'); } }
  // Função do banco só aparece se alguém a chama ou se uma tabela a dispara.
  for (const r of S.rotinas.values()) {
    if (!pecas.has(r.id)) continue;
    const c = r.corpo;
    for (const u of banco.usosSql(S, c.s.slice(c.ini, c.fim))) { const t = nome(u.tabela); if (t) fio(r.id, u.grava ? 'grava' : 'le', t, prova(c.arq, c.ini + u.pos), 'certo'); }
  }
  for (const a of S.agendadas) { const id = `tarefa:${a.arq.caminho}:${linhaEm(a.arq.lin, a.pos)}`; poe({ id, tipo: 'tarefa', nome: horario(a.hora), hora: a.hora, arquivo: a.arq.caminho, linha: linhaEm(a.arq.lin, a.pos) }); for (const u of banco.usosSql(S, a.s.slice(...a.sql).replace(/\$\w*\$/g, (x) => ' '.repeat(x.length)))) { const t = nome(u.tabela); if (t) fio(id, u.grava ? 'grava' : 'le', t, prova(a.arq, a.sql[0] + u.pos), 'certo'); } }
  for (const x of S.apontaDepois) { const d = x.arq.lang === 'py' ? undefined : nomeDe(S, x.arq, x.texto), t = x.arq.lang === 'py' ? (x.django ? [...S.doDecl].find(([k]) => k.nome === x.texto)?.[1] : x.texto.split('.')[0]) : S.doDecl.get(d); if (t) S.aponta.push({ de: x.de, para: t, arq: x.arq, pos: x.pos }); }
  for (const x of S.aponta) { const a = nome(x.de), b = nome(x.para); if (a && b && a !== b) fio(a, 'aponta', b, prova(x.arq, x.pos), 'certo'); }
}

/** Biblioteca ou ferramenta, sem telas nem APIs: as pastas e quem usa quem. */
function semTelas(S, poe, fio, pecas) {
  if ([...pecas.values()].some((p) => /^(?:tela|api|tarefa)$/.test(p.tipo)) || !S.caminhos.length) return;
  let n = 6, grupo;
  const de = (c) => pasta(c).split('/').slice(0, n).join('/') || '(raiz)';
  do { grupo = new Set(S.caminhos.map(de)); n--; } while (grupo.size > 24 && n > 0);
  n++;
  if (grupo.size < 2) return;
  for (const g of grupo) poe({ id: `modulo:${g}`, tipo: 'modulo', nome: g, arquivos: S.caminhos.filter((c) => de(c) === g).length });
  for (const c of S.caminhos) {
    const arq = S.abre(c);
    if (!arq || arq.lang !== 'js') continue;
    for (const m of arq.esq.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])/g)) {
      const a = m.index + m[0].length, e = arq.cod.slice(a, arq.esq.indexOf(m[1], a)), alvo = e && S.resolve(c, e);
      if (alvo && de(alvo) !== de(c) && grupo.has(de(alvo))) fio(`modulo:${de(c)}`, 'usa', `modulo:${de(alvo)}`, prova(arq, m.index), 'certo');
    }
  }
}

/** Tudo de uma vez (testes e projetos pequenos). */
function analisar(textos) { const g = passos(textos); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** Aos poucos, sem travar o app: devolve a vez a cada `fatia` milissegundos. */
async function analisarAosPoucos(textos, { fatia = 10, parou, avisa } = {}) {
  const g = passos(textos);
  for (let t = Date.now(); ;) { const r = g.next(); if (r.done) return r.value; if (r.value) avisa?.(r.value); if (Date.now() - t > fatia) { await new Promise((f) => setImmediate(f)); if (parou?.()) return undefined; t = Date.now(); } }
}

/** O que mudou entre duas leituras. Mudar de linha não é mudança no sistema; perder a conferência de login é. */
function comparar(antes, depois) {
  const k = (f) => `${f.de}|${f.tipo}|${f.para}`, dif = (a, b, id) => { const s = new Set(b.map(id)); return a.filter((x) => !s.has(id(x))); }, eu = (p) => p.id, era = new Map(antes.pecas.map((p) => [p.id, p]));
  const mudou = depois.pecas.flatMap((p) => {
    const a = era.get(p.id), m = {};
    if (!a) return [];
    for (const c of ['guarda', 'rls']) if (!!a[c] !== !!p[c]) m[c] = p[c] ? 'entrou' : 'saiu';
    // Tabela e função do banco aparecem também só pelo uso: o arquivo é de onde elas são criadas.
    if (!!a.arquivo !== !!p.arquivo) m.definicao = p.arquivo ? 'entrou' : 'saiu';
    const n = (x) => (x.campos ?? []).map((c) => c.nome), x = new Set(n(a)), y = new Set(n(p)), campos = { entrou: n(p).filter((c) => !x.has(c)), saiu: n(a).filter((c) => !y.has(c)) };
    if (x.size && y.size && (campos.entrou.length || campos.saiu.length)) m.campos = campos;
    return Object.keys(m).length ? [{ id: p.id, ...m }] : [];
  });
  const sairam = dif(antes.pecas, depois.pecas, eu), fios = { entrou: dif(depois.fios, antes.fios, k), saiu: dif(antes.fios, depois.fios, k) };
  return { pecas: { entrou: dif(depois.pecas, antes.pecas, eu).map(eu), saiu: sairam.map(eu), mudou }, fios, semDestino: ficaramSemDestino(antes, depois, sairam, fios.saiu) };
}
/**
 * As chamadas que perderam o destino, ou que nasceram sem ele. A ligação some do mapa nos dois casos em que a API sai: quando a
 * tela parou de chamar e quando ela continua chamando. Só o segundo está aqui, e é o que quebra o sistema de quem usa.
 */
function ficaramSemDestino(antes, depois, sairam, perdidos) {
  const era = new Set(perdidos.map((f) => `${f.de}|${f.para}`)), ja = new Set(antes.lacunas.flatMap((l) => (l.quem ?? []).map((q) => `${q.id}|${l.endereco}`))), saiu = new Set(sairam.map((p) => p.id)), out = new Map();
  const rotas = sairam.filter((p) => p.rota).map((p) => ({ id: p.id, tela: p.tipo === 'tela', metodo: /^api:([A-Z]+) \//.exec(p.id)?.[1], partes: pedacos(rotaNormal(p.rota)) }));
  for (const l of depois.lacunas) {
    if (l.tipo !== 'sem-destino') continue;
    const [, metodo, caminho] = /^(?:([A-Z]+) )?(\/.*)$/.exec(l.endereco) ?? [], nome = `api:${l.endereco}`;
    const alvos = saiu.has(nome) ? [nome] : (caminho && casaRota(rotas.filter((r) => r.tela === !!l.tela), caminho, metodo, l.base).alvos) || [];
    for (const q of l.quem) {
      const tinha = alvos.find((id) => era.has(`${q.id}|${id}`)), para = tinha ?? (l.base ? undefined : alvos[0]), chave = `${q.id}|${l.endereco}`;
      // Sem destino antes e agora não é novidade; e o que tem o começo do endereço de fora pode ser outro sistema.
      if (out.has(chave) || (!para && (l.base || ja.has(chave)))) continue;
      out.set(chave, { de: q.id, ...(para ? { para } : {}), ...(tinha ? {} : { nova: true }), endereco: l.endereco, ...(l.tela ? { tela: true } : {}), prova: { arquivo: l.arquivo, linha: l.linha, trecho: l.trecho }, ...(q.gatilhos ? { gatilhos: q.gatilhos } : {}) });
    }
  }
  return [...out.values()];
}

module.exports = { analisar, analisarAosPoucos, comparar, mascara, rotaNormal };
