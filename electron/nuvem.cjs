// Central de nuvem (0.19): ver e trabalhar em sistemas que já estão publicados.
//
// - Ambientes: produção, staging e prévias, lidos da Vercel, do Cloudflare (Pages e Workers) e das
//   implantações registradas no GitHub. Só leitura.
// - Base de dados (Supabase): tabelas, linhas e SQL. Só leitura por padrão; para alterar, a pessoa
//   liga o modo de alteração e confirma cada comando numa janela do sistema.
// - Editar direto no GitHub: o editor abre um ramo do repositório sem precisar da pasta no computador.
//   Cada "salvar" vira um commit naquele ramo. Nunca grava no ramo principal.
//
// Como é seguro:
// - Os tokens ficam só no cofre criptografado do trama (chaves.bin, safeStorage). A tela nunca recebe
//   o valor de volta, só "conectado / não conectado".
// - Cada token só é enviado ao endereço oficial do próprio serviço (lista HOSTS abaixo).
// - Tudo que altera algo fora do computador pede confirmação numa janela do sistema, que o quadro
//   (e a IA) não conseguem clicar.
const { fetchRede } = require('./rede.cjs');
const HOSTS = { vercel: 'https://api.vercel.com', supabase: 'https://api.supabase.com', cloudflare: 'https://api.cloudflare.com/client/v4', gcloud: 'https://run.googleapis.com' };
const G_TOKEN = 'https://oauth2.googleapis.com/token'; // fixo: o endereço que vem dentro do arquivo da conta de serviço é ignorado
const NAME = /^[A-Za-z0-9_.-]{1,100}$/;
const REF = /^(?!.*\.\.)[A-Za-z0-9_][A-Za-z0-9_./-]{0,180}$/;
const IDENT = /^[A-Za-z_][A-Za-z0-9_$]{0,62}$/;
const SBREF = /^[a-z0-9]{16,32}$/;
const SECRET = /(^|\/)(\.env(\.(?!example$|sample$|template$)[\w.-]+)?|[^/]*\.pem|[^/]*\.key|id_rsa|id_ed25519|credentials\.json|[^/]*\.p12|[^/]*\.pfx)$/i;
const MAX_EDIT = 2 * 1024 * 1024;

const tipoDe = (nome) => (/prod/i.test(nome) ? 'producao' : /stag|homolog|qa\b|hml/i.test(nome) ? 'staging' : /^dev|develop/i.test(nome) ? 'dev' : 'previa');
const enc = (p) => String(p).split('/').map(encodeURIComponent).join('/');
const iso = (t) => { try { return t ? new Date(t).toISOString() : ''; } catch { return ''; } };

/** Tira comentários e textos entre aspas para olhar só os comandos do SQL. */
function soComandos(sql) {
  return String(sql).replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""').replace(/\$([A-Za-z_]*)\$[\s\S]*?\$\1\$/g, "''");
}
/** O SQL só lê? (um comando só, começando por select/with/explain/show, sem verbo de alteração) */
function soLeitura(sql) {
  const s = soComandos(sql).trim().replace(/;\s*$/, '');
  if (!s || s.includes(';')) return false;
  if (!/^(select|with|explain|show|table|values)\b/i.test(s)) return false;
  return !/\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|copy|call|merge|vacuum|reindex|into)\b/i.test(s);
}

function create({ fetchFn, readSecrets, writeSecrets, github, confirm, helpers }) {
  const key = (p) => String(readSecrets()[p] || '');
  async function call(p, pathname, opts = {}) {
    const token = key(p);
    if (!token) throw new Error(`Conecte ${NOME[p]} primeiro (cole o token no card).`);
    if (!/^\/[A-Za-z0-9_./?=&%:-]*$/.test(pathname)) throw new Error('Caminho inválido.');
    const r = await fetchFn(HOSTS[p] + pathname, { method: opts.method || 'GET', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'trama', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }, ...(opts.body ? { body: JSON.stringify(opts.body) } : {}), signal: AbortSignal.timeout(25000) });
    const text = await r.text(); let body = null; try { body = JSON.parse(text); } catch { body = text; }
    if (r.status === 401 || (r.status === 403 && opts.auth)) throw new Error(`O token de ${NOME[p]} não vale mais ou não tem permissão. Cole um novo.`);
    if (!r.ok) throw new Error(String(body?.error?.message || body?.message || body?.errors?.[0]?.message || (typeof body === 'string' ? body : '') || `${NOME[p]} respondeu ${r.status}.`).slice(0, 300));
    return body;
  }
  const NOME = { vercel: 'a Vercel', supabase: 'o Supabase', cloudflare: 'o Cloudflare', gcloud: 'o Google Cloud' };

  /* ---------- Google Cloud (Cloud Run): conta de serviço só de leitura ---------- */
  const gConta = () => { try { const j = JSON.parse(key('gcloud')); return j && j.type === 'service_account' && /^[a-z][a-z0-9-]{4,40}$/.test(String(j.project_id)) && /@/.test(String(j.client_email)) && /BEGIN PRIVATE KEY/.test(String(j.private_key)) ? j : null; } catch { return null; } };
  let gTok = null;
  async function gToken() {
    const c = gConta(); if (!c) throw new Error('Conecte o Google Cloud primeiro (cole o arquivo JSON da conta de serviço no card).');
    if (gTok && gTok.email === c.client_email && gTok.ate > Date.now() + 60000) return gTok.valor;
    const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
    const agora = Math.floor(Date.now() / 1000);
    const corpo = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform.read-only', aud: G_TOKEN, iat: agora, exp: agora + 3000 })}`;
    let assinatura; try { assinatura = require('node:crypto').createSign('RSA-SHA256').update(corpo).sign(c.private_key).toString('base64url'); } catch { throw new Error('A chave da conta de serviço do Google Cloud está inválida.'); }
    const r = await fetchFn(G_TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: '' }, body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${corpo}.${assinatura}`, signal: AbortSignal.timeout(25000) });
    let j = null; try { j = JSON.parse(await r.text()); } catch { /* */ }
    if (!r.ok || !j?.access_token) throw new Error('O Google Cloud recusou esta conta de serviço. Confira se ela existe e não foi desativada.');
    gTok = { valor: String(j.access_token), ate: Date.now() + (Number(j.expires_in) || 3000) * 1000, email: c.client_email };
    return gTok.valor;
  }
  async function gAmbientes() {
    const c = gConta(), token = await gToken();
    const r = await fetchFn(`${HOSTS.gcloud}/v2/projects/${c.project_id}/locations/-/services?pageSize=50`, { method: 'GET', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
    let j = null; try { j = JSON.parse(await r.text()); } catch { /* */ }
    if (r.status === 403) throw new Error('A conta de serviço não tem permissão para ver o Cloud Run. Dê a ela o papel "Leitor do Cloud Run" (roles/run.viewer).');
    if (!r.ok) throw new Error(String(j?.error?.message || `O Google Cloud respondeu ${r.status}.`).slice(0, 300));
    return (j?.services || []).slice(0, 12).map((x) => {
      const nome = String(x.name || '').split('/').pop(), regiao = String(x.name || '').split('/')[3] || '', t = tipoDe(nome), st = String(x.terminalCondition?.state || '');
      return { id: `gcp:${regiao}:${nome}`, provedor: 'gcloud', tipo: t === 'previa' ? 'producao' : t, nome: `Cloud Run ${nome}`, url: /^https:\/\//.test(String(x.uri)) ? String(x.uri) : '', estado: st === 'CONDITION_SUCCEEDED' ? 'ok' : st === 'CONDITION_FAILED' ? 'erro' : x.reconciling ? 'construindo' : 'fila', ramo: '', sha: '', msg: `${regiao}${x.latestReadyRevision ? ' · ' + String(x.latestReadyRevision).split('/').pop() : ''}`, quando: iso(x.updateTime), autor: String(x.lastModifier || '').split('@')[0] };
    });
  }

  /* ---------- Conectar ---------- */
  const QUEM = {
    vercel: async () => { const u = await call('vercel', '/v2/user', { auth: true }); return u?.user?.username || u?.user?.email || 'conta Vercel'; },
    supabase: async () => { const l = await call('supabase', '/v1/projects', { auth: true }); return `${(l || []).length} projeto(s)`; },
    cloudflare: async () => { const l = await call('cloudflare', '/accounts?per_page=5', { auth: true }); return l?.result?.[0]?.name || 'conta Cloudflare'; },
    gcloud: async () => { gTok = null; await gToken(); return `projeto ${gConta().project_id}`; },
  };
  function status() { return { vercel: !!key('vercel'), supabase: !!key('supabase'), cloudflare: !!key('cloudflare'), gcloud: !!gConta() }; }
  async function setKey(p, token) {
    if (!HOSTS[p]) throw new Error('Serviço desconhecido.');
    const k = readSecrets(), t = String(token || '').trim(), antes = k[p];
    if (!t) { delete k[p]; writeSecrets(k); return { ok: true, quem: '' }; }
    if (p === 'gcloud') { let j = null; try { j = JSON.parse(t); } catch { /* */ } if (t.length > 6000 || j?.type !== 'service_account' || !j.private_key || !j.client_email || !j.project_id) throw new Error('Cole o conteúdo inteiro do arquivo JSON da conta de serviço (aquele que o Google Cloud baixa ao criar a chave).'); }
    else if (t.length < 16 || t.length > 400 || /\s/.test(t)) throw new Error('Isto não parece um token.');
    k[p] = t; writeSecrets(k);
    try { return { ok: true, quem: await QUEM[p]() }; }
    catch (e) { const k2 = readSecrets(); if (antes) k2[p] = antes; else delete k2[p]; writeSecrets(k2); throw e; }
  }

  /* ---------- Vercel ---------- */
  let vTeams = null;
  async function vercelTeams() {
    if (vTeams && Date.now() - vTeams.at < 300000) return vTeams.list;
    let list = [];
    try { list = ((await call('vercel', '/v2/teams?limit=10'))?.teams || []).map((t) => ({ id: String(t.id), nome: String(t.name || t.slug || '') })).filter((t) => NAME.test(t.id)); } catch { /* conta pessoal */ }
    vTeams = { at: Date.now(), list };
    return list;
  }
  async function vercelProjetos() {
    const teams = [{ id: '', nome: 'Pessoal' }, ...(await vercelTeams())];
    const out = [];
    for (const t of teams.slice(0, 6)) {
      let r = null; try { r = await call('vercel', `/v9/projects?limit=100${t.id ? `&teamId=${t.id}` : ''}`); } catch { continue; }
      for (const p of r?.projects || []) if (!out.some((x) => x.id === p.id)) out.push({ id: String(p.id), nome: String(p.name), time: t.id, repo: p.link?.org && p.link?.repo ? `${p.link.org}/${p.link.repo}` : '', framework: String(p.framework || '') });
    }
    return out;
  }
  const V_ESTADO = { READY: 'ok', ERROR: 'erro', BUILDING: 'construindo', INITIALIZING: 'construindo', QUEUED: 'fila', CANCELED: 'cancelado' };
  async function vercelAmbientes(id, time) {
    if (!NAME.test(id) || (time && !NAME.test(time))) throw new Error('Projeto inválido.');
    const r = await call('vercel', `/v6/deployments?projectId=${id}&limit=40${time ? `&teamId=${time}` : ''}`);
    const out = [], vistos = new Set();
    for (const d of r?.deployments || []) {
      const prod = d.target === 'production', ramo = String(d.meta?.githubCommitRef || d.meta?.gitlabCommitRef || d.meta?.bitbucketCommitRef || '');
      const chave = prod ? '#prod' : ramo || d.uid;
      if (vistos.has(chave)) continue; vistos.add(chave);
      out.push({ id: `vercel:${d.uid}`, provedor: 'vercel', tipo: prod ? 'producao' : tipoDe(ramo), nome: prod ? 'Produção' : ramo ? `Prévia de ${ramo}` : 'Prévia', url: d.url ? `https://${d.url}` : '', estado: V_ESTADO[d.state || d.readyState] || 'fila', ramo, sha: String(d.meta?.githubCommitSha || '').slice(0, 7), msg: String(d.meta?.githubCommitMessage || '').split('\n')[0].slice(0, 140), quando: iso(d.created || d.createdAt), autor: String(d.creator?.username || '') });
      if (out.length >= 10) break;
    }
    return out;
  }

  /* ---------- Cloudflare (Pages e Workers) ---------- */
  let cfAcc = null;
  async function cfContas() {
    if (cfAcc && Date.now() - cfAcc.at < 300000) return cfAcc.list;
    const list = ((await call('cloudflare', '/accounts?per_page=20'))?.result || []).map((a) => ({ id: String(a.id), nome: String(a.name || '') })).filter((a) => /^[a-f0-9]{32}$/.test(a.id));
    cfAcc = { at: Date.now(), list };
    return list;
  }
  async function cfProjetos() {
    const out = [];
    for (const a of (await cfContas()).slice(0, 4)) {
      try { for (const p of (await call('cloudflare', `/accounts/${a.id}/pages/projects`))?.result || []) out.push({ id: `pages:${a.id}:${p.name}`, nome: String(p.name), tipo: 'pages', url: p.subdomain ? `https://${p.subdomain}` : '' }); } catch { /* token sem Pages */ }
      try {
        const sub = (await call('cloudflare', `/accounts/${a.id}/workers/subdomain`).catch(() => null))?.result?.subdomain || '';
        for (const w of (await call('cloudflare', `/accounts/${a.id}/workers/scripts`))?.result || []) out.push({ id: `worker:${a.id}:${w.id}`, nome: String(w.id), tipo: 'worker', url: sub ? `https://${w.id}.${sub}.workers.dev` : '', quando: iso(w.modified_on) });
      } catch { /* token sem Workers */ }
    }
    return out;
  }
  const CF_ESTADO = { success: 'ok', failure: 'erro', active: 'construindo', idle: 'fila', canceled: 'cancelado' };
  async function cfAmbientes(pid) {
    const m = /^(pages|worker):([a-f0-9]{32}):([A-Za-z0-9_-]{1,80})$/.exec(String(pid));
    if (!m) throw new Error('Projeto inválido.');
    const [, tipo, acc, nome] = m;
    if (tipo === 'worker') {
      const sub = (await call('cloudflare', `/accounts/${acc}/workers/subdomain`).catch(() => null))?.result?.subdomain || '';
      const w = ((await call('cloudflare', `/accounts/${acc}/workers/scripts`))?.result || []).find((x) => x.id === nome);
      if (!w) throw new Error('Worker não encontrado nesta conta.');
      return [{ id: `cf:${nome}`, provedor: 'cloudflare', tipo: tipoDe(nome) === 'previa' ? 'producao' : tipoDe(nome), nome: `Worker ${nome}`, url: sub ? `https://${nome}.${sub}.workers.dev` : '', estado: 'ok', ramo: '', sha: '', msg: '', quando: iso(w.modified_on), autor: '' }];
    }
    const r = await call('cloudflare', `/accounts/${acc}/pages/projects/${nome}/deployments?per_page=25`);
    const out = [], vistos = new Set();
    for (const d of r?.result || []) {
      const prod = d.environment === 'production', meta = d.deployment_trigger?.metadata || {}, ramo = String(meta.branch || '');
      const chave = prod ? '#prod' : ramo || d.id;
      if (vistos.has(chave)) continue; vistos.add(chave);
      out.push({ id: `cf:${d.id}`, provedor: 'cloudflare', tipo: prod ? 'producao' : tipoDe(ramo), nome: prod ? 'Produção' : ramo ? `Prévia de ${ramo}` : 'Prévia', url: String(d.url || ''), estado: CF_ESTADO[d.latest_stage?.status] || 'fila', ramo, sha: String(meta.commit_hash || '').slice(0, 7), msg: String(meta.commit_message || '').split('\n')[0].slice(0, 140), quando: iso(d.created_on), autor: '' });
      if (out.length >= 10) break;
    }
    return out;
  }

  /* ---------- GitHub: implantações registradas (Vercel, Netlify, Render, Actions… publicam aqui) ---------- */
  const repoDe = (s) => { const m = /^([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})$/.exec(String(s || '').trim()); if (!m) throw new Error('Escreva o repositório como dono/repositorio.'); return { o: m[1], r: m[2] }; };
  const GH_ESTADO = { success: 'ok', failure: 'erro', error: 'erro', in_progress: 'construindo', queued: 'fila', pending: 'fila', inactive: 'cancelado' };
  async function ghAmbientes(repo) {
    const { o, r } = repoDe(repo);
    const list = await github.api(`/repos/${o}/${r}/deployments?per_page=40`);
    const out = [], vistos = new Set();
    for (const d of list || []) {
      const amb = String(d.environment || 'produção'), prod = /prod/i.test(amb), ramo = /^[0-9a-f]{40}$/.test(String(d.ref)) ? '' : String(d.ref || '');
      const chave = prod ? amb : `${amb}|${ramo}`;
      if (vistos.has(chave)) continue; vistos.add(chave);
      let st = null; try { st = (await github.api(`/repos/${o}/${r}/deployments/${Number(d.id)}/statuses?per_page=1`))?.[0] || null; } catch { /* sem status */ }
      const url = String(st?.environment_url || st?.target_url || '');
      out.push({ id: `gh:${d.id}`, provedor: 'github', tipo: tipoDe(amb), nome: amb, url: /^https:\/\//.test(url) ? url : '', estado: GH_ESTADO[st?.state] || 'fila', ramo, sha: String(d.sha || '').slice(0, 7), msg: String(d.description || '').slice(0, 140), quando: iso(d.created_at), autor: String(d.creator?.login || '') });
      if (out.length >= 10) break;
    }
    return out;
  }
  async function ambientes(fonte = {}) {
    const jobs = [];
    if (fonte.vercel) jobs.push(['Vercel', vercelAmbientes(String(fonte.vercel), String(fonte.vercelTime || ''))]);
    if (fonte.cloudflare) jobs.push(['Cloudflare', cfAmbientes(String(fonte.cloudflare))]);
    if (fonte.gcloud) jobs.push(['Google Cloud', gAmbientes()]);
    if (fonte.repo) jobs.push(['GitHub', ghAmbientes(String(fonte.repo))]);
    if (!jobs.length) throw new Error('Escolha de onde ler: um projeto da Vercel, do Cloudflare, o Google Cloud ou um repositório do GitHub.');
    const res = await Promise.allSettled(jobs.map((j) => j[1]));
    const todos = [], erros = [];
    res.forEach((r, i) => { if (r.status === 'fulfilled') todos.push(...r.value); else erros.push(`${jobs[i][0]}: ${String(r.reason?.message || r.reason).slice(0, 200)}`); });
    // o mesmo endereço pode vir de duas fontes (Vercel e GitHub): fica a primeira
    const lista = todos.filter((a, i) => !a.url || todos.findIndex((b) => b.url === a.url) === i);
    const ordem = { producao: 0, staging: 1, dev: 2, previa: 3 };
    lista.sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || String(b.quando).localeCompare(String(a.quando)));
    let padraoRamo = ''; if (fonte.repo) try { const { o, r } = repoDe(fonte.repo); padraoRamo = await padrao(o, r); } catch { /* sem GitHub */ }
    return { ambientes: lista.slice(0, 20), erros, padrao: padraoRamo, at: Date.now() };
  }

  /* ---------- Telas do sistema: rotas lidas do repositório (Next, Nuxt, SvelteKit, Astro, Remix) ---------- */
  const limpaRota = (r) => ('/' + String(r)).replace(/\/+/g, '/').replace(/\/+$/, '') || '/';
  /** Telas pelo nome dos arquivos: Next, Nuxt, Gatsby, SvelteKit, Astro, Remix, Expo Router, TanStack Router e HTML simples. */
  function rotasDe(paths) {
    const out = new Set();
    const semGrupo = (x) => x.split('/').filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith('@') && !s.startsWith('_')).join('/');
    for (const p of paths) {
      let m;
      if ((m = /^(?:src\/)?app\/(.*?)\/?page\.(tsx|jsx|ts|js|mdx)$/.exec(p))) out.add(semGrupo(m[1]));
      else if ((m = /^(?:src\/)?pages\/(.+)\.(tsx|jsx|ts|js|mdx|vue|astro|md)$/.exec(p)) && !/^(api\/|_)/.test(m[1])) out.add(m[1].replace(/(^|\/)index$/, ''));
      else if ((m = /^src\/routes\/(.*?)\/?\+page\.svelte$/.exec(p))) out.add(semGrupo(m[1]));
      else if ((m = /^app\/routes\/(.+)\.(tsx|jsx)$/.exec(p))) out.add(m[1].replace(/^_index$/, '').replace(/\._index$/, '').replace(/\./g, '/').replace(/\$(\w*)/g, '[$1]'));
      else if ((m = /^src\/routes\/(.+)\.(tsx|jsx)$/.exec(p)) && !/(^|\/)__root$|\.lazy$/.test(m[1]) && !paths.some((x) => /\+page\.svelte$/.test(x))) out.add(m[1].replace(/(^|[/.])index$/, '').replace(/\./g, '/').replace(/\$(\w*)/g, '[$1]').split('/').filter((x) => !x.startsWith('_')).join('/'));
      else if ((m = /^(?:src\/)?app\/(.*?)\/?(index)?\.(tsx|jsx)$/.exec(p)) && paths.some((x) => /(^|\/)_layout\.(tsx|jsx)$/.test(x)) && !/_layout|\+/.test(p)) out.add(semGrupo(m[1]));
      else if ((m = /^(?:public\/|dist\/|docs\/)?([\w/-]+)\.html$/.exec(p)) && !/node_modules/.test(p)) out.add(m[1].replace(/(^|\/)index$/, ''));
    }
    return [...out].map(limpaRota);
  }
  /** Telas escritas dentro do código: React Router, Vue Router, Angular, Django, Laravel, Rails, Flask e FastAPI. */
  function rotasDoCodigo(arquivo, texto) {
    const out = [], t = String(texto).slice(0, 300000), add = (r) => { const x = String(r || '').trim().replace(/\/\*$/, '').replace(/<(?:\w+:)?(\w+)>/g, '[$1]').replace(/\{(\w+)\??\}/g, '[$1]').replace(/:(\w+)\??/g, '[$1]'); if (x.length < 200 && !/^(https?:|\*|\/?api\b|\/\*)|[\s{}`<>]/.test(x) && !/\.(json|xml|txt|ico|png|js|css)$/.test(x)) out.push(limpaRota(x)); };
    let m;
    if (/urls\.py$/.test(arquivo)) { const re = /\b(?:re_)?path\(\s*r?['"]\^?([^'"$]*)\$?['"]/g; while ((m = re.exec(t))) add(m[1]); }
    else if (/routes\/web\.php$/.test(arquivo)) { const re = /Route::(?:get|view|inertia)\(\s*['"]([^'"]*)['"]/g; while ((m = re.exec(t))) add(m[1]); }
    else if (/config\/routes\.rb$/.test(arquivo)) { const re = /^\s*get\s+['"]([^'"]+)['"]/gm; while ((m = re.exec(t))) add(m[1]); if (/^\s*root\b/m.test(t)) add('/'); }
    else if (/\.py$/.test(arquivo)) { const re = /@\w+\.(?:route|get)\(\s*['"]([^'"]+)['"]/g; while ((m = re.exec(t))) add(m[1]); }
    else { const re = /\bpath\s*[:=]\s*\{?\s*['"]([^'"]*)['"]/g; while ((m = re.exec(t))) add(m[1]); if (/<Route\b[^>]*\bindex\b/.test(t)) add('/'); }
    return out;
  }
  const ROTEADOR = /(^|\/)(urls\.py|routes\/web\.php|config\/routes\.rb|(app|main|server)\.py|[\w.-]*rout\w*\.(tsx?|jsx?|vue)|(App|main|index)\.(tsx|jsx)|router\/index\.(ts|js))$/i;
  async function rotas(repo, ref) {
    const { o, r } = repoDe(repo);
    const t = await arvore(o, r, ref ? String(ref) : await padrao(o, r));
    const arqs = t.itens.filter((x) => !x.pasta && !/(^|\/)(node_modules|vendor|dist|build|\.next|test|tests|__tests__)\//.test(x.caminho));
    let lista = rotasDe(arqs.map((x) => x.caminho));
    if (lista.length < 2) {
      const cand = arqs.filter((x) => ROTEADOR.test(x.caminho) && x.tamanho < 200000).sort((a, b) => a.caminho.split('/').length - b.caminho.split('/').length).slice(0, 10);
      for (const c of cand) { try { lista.push(...rotasDoCodigo(c.caminho, await blob(o, r, c.sha))); } catch { /* arquivo ilegível */ } }
    }
    lista = lista.filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b)).slice(0, 80);
    return lista.map((x) => ({ rota: x, fixa: !/[[:*]/.test(x) }));
  }
  const blobs = new Map();
  async function blob(o, r, sha) {
    if (!/^[0-9a-f]{40}$/.test(String(sha))) throw new Error('Arquivo inválido.');
    if (blobs.has(sha)) return blobs.get(sha);
    const b = await github.api(`/repos/${o}/${r}/git/blobs/${sha}`);
    const txt = Buffer.from(String(b?.content || ''), 'base64').toString('utf8');
    if (blobs.size > 300) blobs.clear();
    blobs.set(sha, txt);
    return txt;
  }

  /* ---------- Supabase ---------- */
  const sbQuery = (ref, query, read_only) => call('supabase', `/v1/projects/${ref}/database/query`, { method: 'POST', body: { query, read_only } });
  async function sbProjetos() { return ((await call('supabase', '/v1/projects')) || []).map((p) => ({ ref: String(p.id || p.ref), nome: String(p.name), regiao: String(p.region || ''), estado: String(p.status || '') })).filter((p) => SBREF.test(p.ref)); }
  async function sbTabelas(ref) {
    if (!SBREF.test(String(ref))) throw new Error('Projeto inválido.');
    const rows = await sbQuery(ref, "select n.nspname as esquema, c.relname as tabela, c.reltuples::bigint as linhas, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r','p') and n.nspname not in ('pg_catalog','information_schema','pg_toast') and n.nspname not like 'pg_%' order by (n.nspname = 'public') desc, n.nspname, c.relname limit 300", true);
    return (rows || []).map((x) => ({ esquema: String(x.esquema), tabela: String(x.tabela), linhas: Math.max(0, Number(x.linhas) || 0), rls: !!x.rls }));
  }
  async function sbLinhas(ref, esquema, tabela, limite) {
    if (!SBREF.test(String(ref)) || !IDENT.test(String(esquema)) || !IDENT.test(String(tabela))) throw new Error('Tabela inválida.');
    const n = Math.max(1, Math.min(200, Number(limite) || 50));
    return tabular(await sbQuery(ref, `select * from "${esquema}"."${tabela}" limit ${n}`, true));
  }
  function tabular(rows) {
    const list = Array.isArray(rows) ? rows.slice(0, 500) : [];
    const colunas = [...new Set(list.flatMap((r) => Object.keys(r || {})))].slice(0, 60);
    const txt = (v) => (v == null ? null : typeof v === 'object' ? JSON.stringify(v).slice(0, 400) : String(v).slice(0, 400));
    return { colunas, linhas: list.map((r) => colunas.map((c) => txt(r?.[c]))), total: Array.isArray(rows) ? rows.length : 0 };
  }
  async function sbSql(ref, sql, opts = {}) {
    if (!SBREF.test(String(ref))) throw new Error('Projeto inválido.');
    const q = String(sql || '').trim();
    if (!q || q.length > 20000) throw new Error('Escreva um comando SQL (até 20 mil caracteres).');
    if (soLeitura(q)) return { ...tabular(await sbQuery(ref, q, true)), alterou: false };
    if (!opts.escrever) throw new Error('Este comando altera a base. Ligue "Permitir alteração" no card se é isso mesmo que você quer.');
    const prod = opts.ambiente === 'producao' || !opts.ambiente;
    const okk = await confirm({ titulo: prod ? 'Alterar a base de PRODUÇÃO' : 'Alterar a base de dados', mensagem: `${prod ? 'ATENÇÃO: esta é a base de produção (ou não foi marcada como teste). ' : ''}Rodar este comando no projeto "${String(opts.nome || ref).slice(0, 60)}"?`, detalhe: q.slice(0, 900) + (q.length > 900 ? '\n…' : '') + '\n\nIsto não pode ser desfeito pelo trama.', botao: 'Rodar o comando', perigo: true });
    if (!okk) throw new Error('Cancelado. Nada foi alterado.');
    return { ...tabular(await sbQuery(ref, q, false)), alterou: true };
  }

  /* ---------- Editar direto no GitHub: a "pasta" é github:dono/repo@ramo ---------- */
  const parse = (root) => { const m = /^github:([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})@(.+)$/.exec(String(root)); if (!m || !REF.test(m[3])) throw new Error('Repositório inválido.'); return { o: m[1], r: m[2], ramo: m[3] }; };
  const trees = new Map(), shas = new Map(), liberados = new Set(), padroes = new Map();
  async function arvore(o, r, ramo, fresh) {
    if (!REF.test(ramo)) throw new Error('Ramo inválido.');
    const k = `${o}/${r}@${ramo}`, c = trees.get(k);
    if (c && !fresh && Date.now() - c.at < 45000) return c;
    const b = await github.api(`/repos/${o}/${r}/branches/${enc(ramo)}`);
    const sha = b?.commit?.commit?.tree?.sha;
    if (!/^[0-9a-f]{40}$/.test(String(sha))) throw new Error('Não achei este ramo no GitHub.');
    const t = await github.api(`/repos/${o}/${r}/git/trees/${sha}?recursive=1`);
    const itens = (t?.tree || []).filter((x) => x.type === 'blob' || x.type === 'tree').map((x) => ({ caminho: String(x.path), pasta: x.type === 'tree', tamanho: Number(x.size) || 0, sha: String(x.sha) }));
    const v = { at: Date.now(), itens, cortado: !!t?.truncated, commit: String(b.commit.sha).slice(0, 7) };
    trees.set(k, v);
    return v;
  }
  async function padrao(o, r) { const k = `${o}/${r}`; if (!padroes.has(k)) padroes.set(k, String((await github.api(`/repos/${o}/${r}`)).default_branch || 'main')); return padroes.get(k); }
  const limpo = (file) => { const f = String(file || '').replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/\/+$/, ''); if (f.split('/').some((s) => s === '..' || s === '.git') || f.startsWith('/')) throw new Error('Arquivo fora do projeto.'); return f; };
  const remoto = {
    eh: (root) => typeof root === 'string' && root.startsWith('github:'),
    async chamar(nome, root, args) {
      const { o, r, ramo } = parse(root), h = helpers;
      if (nome === 'proj:list') {
        const dir = limpo(args[0] === '.' ? '' : args[0]), t = await arvore(o, r, ramo);
        return t.itens.filter((x) => (dir ? x.caminho.startsWith(dir + '/') : true) && !x.caminho.slice(dir ? dir.length + 1 : 0).includes('/'))
          .map((x) => { const n = x.caminho.split('/').pop(), ext = h.extOf(n); return { nome: n, caminho: x.caminho, pasta: x.pasta, tamanho: x.tamanho, ext, pesada: false, area: x.pasta ? '' : h.areaOf(x.caminho, ext), linguagem: h.LANG[ext]?.[0] || '', cor: h.LANG[ext]?.[1] || '' }; })
          .sort((a, b) => Number(b.pasta) - Number(a.pasta) || a.nome.localeCompare(b.nome)).slice(0, 800);
      }
      if (nome === 'proj:read') {
        const f = limpo(args[0]);
        if (SECRET.test(f)) throw new Error('Este arquivo parece guardar chaves. O trama não abre arquivos de segredo que estão no GitHub.');
        const c = await github.api(`/repos/${o}/${r}/contents/${enc(f)}?ref=${encodeURIComponent(ramo)}`);
        if (Array.isArray(c) || c?.type !== 'file') throw new Error('Não é um arquivo.');
        if (Number(c.size) > MAX_EDIT || c.encoding !== 'base64') throw new Error('Arquivo grande demais para abrir no card.');
        const buf = Buffer.from(String(c.content || ''), 'base64');
        if (buf.subarray(0, 4000).includes(0)) throw new Error('Arquivo binário: não dá para editar como texto.');
        const ext = h.extOf(f.split('/').pop()), mtime = Date.now();
        shas.set(`${root}|${f}`, { sha: String(c.sha), mtime });
        return { texto: buf.toString('utf8'), mtime, tamanho: buf.length, ext, linguagem: h.LANG[ext]?.[0] || '', cor: h.LANG[ext]?.[1] || '', area: h.areaOf(f, ext) };
      }
      if (nome === 'proj:write') {
        const f = limpo(args[0]), texto = args[1];
        if (!f || typeof texto !== 'string' || texto.length > MAX_EDIT) throw new Error('Texto inválido ou grande demais.');
        if (SECRET.test(f)) throw new Error('Arquivo de chaves não vai para o GitHub pelo trama.');
        if (f.startsWith('.github/workflows/')) throw new Error('O trama não altera as automações do GitHub (.github/workflows). Edite no próprio GitHub.');
        if (ramo === (await padrao(o, r))) throw new Error(`"${ramo}" é o ramo principal: o que entra nele vai para produção. Crie um ramo de trabalho no card de ambientes e edite por lá.`);
        const k = `${o}/${r}@${ramo}`;
        if (!liberados.has(k)) {
          const okk = await confirm({ titulo: 'Gravar no GitHub', mensagem: `Permitir que o trama grave no ramo "${ramo}" de ${o}/${r}?`, detalhe: 'Cada vez que você salvar um arquivo neste editor, vira um commit neste ramo. O ramo principal nunca é alterado. Vale até fechar o trama.', botao: 'Permitir' });
          if (!okk) throw new Error('Cancelado. Nada foi gravado no GitHub.');
          liberados.add(k);
        }
        const known = shas.get(`${root}|${f}`);
        const body = { message: `Editar ${f} pelo trama`, content: Buffer.from(texto, 'utf8').toString('base64'), branch: ramo, ...(known ? { sha: known.sha } : {}) };
        let res;
        try { res = await github.send('PUT', `/repos/${o}/${r}/contents/${enc(f)}`, body); }
        catch (e) { if (/409|422|sha/i.test(String(e.message))) throw new Error('O arquivo mudou no GitHub desde que você abriu. Recarregue antes de salvar.'); throw e; }
        const mtime = Date.now();
        shas.set(`${root}|${f}`, { sha: String(res?.content?.sha || ''), mtime });
        trees.delete(k);
        return { mtime, commit: String(res?.commit?.sha || '').slice(0, 7) };
      }
      if (nome === 'proj:search') {
        const q = String(args[0] || '').trim().toLowerCase(); if (q.length < 2) return [];
        const itens = (await arvore(o, r, ramo)).itens.filter((x) => !x.pasta);
        const hits = itens.filter((x) => x.caminho.toLowerCase().includes(q)).slice(0, 80).map((x) => ({ arquivo: x.caminho, linha: 0, trecho: '' }));
        // dentro dos arquivos: só os de estilo (é o que a edição visual precisa), para não gastar o limite do GitHub
        const estilos = itens.filter((x) => /\.(css|scss|sass|less|pcss)$/i.test(x.caminho) && x.tamanho < 400000 && !/(^|\/)(node_modules|dist|build|vendor)\//.test(x.caminho)).slice(0, 30);
        for (let i = 0; i < estilos.length && hits.length < 120; i += 6) {
          const lote = await Promise.all(estilos.slice(i, i + 6).map((x) => blob(o, r, x.sha).then((t) => [x, t]).catch(() => null)));
          for (const par of lote) { if (!par) continue; const ls = par[1].split('\n'); for (let n = 0, c = 0; n < ls.length && c < 3; n++) if (ls[n].toLowerCase().includes(q)) { hits.push({ arquivo: par[0].caminho, linha: n + 1, trecho: ls[n].trim().slice(0, 140) }); c++; } }
        }
        return hits;
      }
      if (nome === 'proj:git' || nome === 'proj:run') return null;
      if (nome === 'proj:symbols' || nome === 'proj:points') return [];
      throw new Error('Isto só funciona com a pasta do projeto no computador. Aqui você está editando direto no GitHub.');
    },
  };
  /** Cria um ramo de trabalho a partir de outro (pede confirmação). */
  async function criarRamo(repo, base, nome) {
    const { o, r } = repoDe(repo);
    const de = base ? String(base) : await padrao(o, r);
    const novo = String(nome || '').trim().replace(/\s+/g, '-');
    if (!REF.test(de) || !REF.test(novo) || novo.endsWith('/') || novo.endsWith('.lock')) throw new Error('Nome de ramo inválido. Use letras, números, traço e barra.');
    const okk = await confirm({ titulo: 'Criar ramo no GitHub', mensagem: `Criar o ramo "${novo}" em ${o}/${r}?`, detalhe: `Ele nasce como cópia de "${de}". Nada muda em produção.`, botao: 'Criar ramo' });
    if (!okk) throw new Error('Cancelado.');
    const b = await github.api(`/repos/${o}/${r}/branches/${enc(de)}`);
    await github.send('POST', `/repos/${o}/${r}/git/refs`, { ref: `refs/heads/${novo}`, sha: String(b.commit.sha) });
    return { ramo: novo, root: `github:${o}/${r}@${novo}` };
  }

  /** Pull request do ramo: existe? Abrir (confirma) e juntar no principal (confirma com aviso de produção). */
  async function prDe(repo, ramo) {
    const { o, r } = repoDe(repo); if (!REF.test(String(ramo))) throw new Error('Ramo inválido.');
    const l = await github.api(`/repos/${o}/${r}/pulls?state=open&per_page=5&head=${encodeURIComponent(`${o}:${ramo}`)}`);
    const p = (l || [])[0];
    return p ? { numero: Number(p.number), titulo: String(p.title || ''), url: String(p.html_url || ''), rascunho: !!p.draft } : null;
  }
  async function abrirPr(repo, ramo, titulo) {
    const { o, r } = repoDe(repo), base = await padrao(o, r), t = String(titulo || '').trim().slice(0, 200) || `Mudanças de ${ramo}`;
    if (!REF.test(String(ramo)) || ramo === base) throw new Error('Escolha um ramo de trabalho (não o principal).');
    if (!(await confirm({ titulo: 'Abrir pull request', mensagem: `Abrir um pull request de "${ramo}" para "${base}" em ${o}/${r}?`, detalhe: `Título: ${t}\n\nIsto só pede a revisão. Nada entra em produção ainda.`, botao: 'Abrir pull request' }))) throw new Error('Cancelado.');
    const p = await github.send('POST', `/repos/${o}/${r}/pulls`, { title: t, head: ramo, base, body: 'Aberto pelo trama.' });
    return { numero: Number(p.number), titulo: t, url: String(p.html_url || ''), rascunho: false };
  }
  async function juntar(repo, numero) {
    const { o, r } = repoDe(repo), n = Number(numero); if (!Number.isInteger(n) || n < 1) throw new Error('Pull request inválido.');
    const p = await github.api(`/repos/${o}/${r}/pulls/${n}`), base = String(p?.base?.ref || '');
    if (p?.state !== 'open') throw new Error('Este pull request já foi fechado.');
    if (!(await confirm({ titulo: 'Juntar no ramo principal', mensagem: `Juntar o pull request #${n} em "${base}" de ${o}/${r}?`, detalhe: `"${String(p.title || '').slice(0, 160)}"\n\nATENÇÃO: o que entra em "${base}" normalmente é publicado em PRODUÇÃO logo em seguida. Confira a prévia antes.`, botao: 'Juntar e publicar', perigo: true }))) throw new Error('Cancelado. Nada foi juntado.');
    try { await github.send('PUT', `/repos/${o}/${r}/pulls/${n}/merge`, { merge_method: 'squash' }); }
    catch (e) { throw new Error(/405|409|422/.test(String(e.message)) ? 'O GitHub não deixou juntar: pode haver conflito, checagens falhando ou uma revisão obrigatória. Abra o pull request para ver.' : String(e.message)); }
    return { ok: true, base };
  }

  return { status, setKey, prDe, abrirPr, juntar, rotasDoCodigo, projetos: async () => { const [v, c, s] = await Promise.allSettled([key('vercel') ? vercelProjetos() : [], key('cloudflare') ? cfProjetos() : [], key('supabase') ? sbProjetos() : []]); const val = (x) => (x.status === 'fulfilled' ? x.value : []); return { vercel: val(v), cloudflare: val(c), supabase: val(s), erros: [v, c, s].filter((x) => x.status === 'rejected').map((x) => String(x.reason?.message || x.reason).slice(0, 200)) }; },
    ambientes, rotas, rotasDe, sbTabelas, sbLinhas, sbSql, criarRamo, remoto };
}

function setup({ getMain, readSecrets, writeSecrets, github, helpers }) {
  const { ipcMain, dialog } = require('electron');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const confirm = async ({ titulo, mensagem, detalhe, botao, perigo }) => (await dialog.showMessageBox(getMain(), { type: perigo ? 'warning' : 'question', buttons: ['Cancelar', botao || 'Continuar'], defaultId: 0, cancelId: 0, title: titulo, message: mensagem, detail: detalhe, noLink: true })).response === 1;
  const n = create({ fetchFn: (...a) => fetchRede(...a), readSecrets, writeSecrets, github, confirm, helpers });
  const on = (nome, fn) => ipcMain.handle(nome, (e, ...a) => { trusted(e); return fn(...a); });
  on('nuvem:status', () => n.status());
  on('nuvem:setKey', (p, t) => n.setKey(String(p), t));
  on('nuvem:projetos', () => n.projetos());
  on('nuvem:ambientes', (fonte) => n.ambientes(fonte && typeof fonte === 'object' ? fonte : {}));
  on('nuvem:rotas', (repo, ref) => n.rotas(repo, ref));
  on('nuvem:ramo', (repo, base, nome) => n.criarRamo(repo, base, nome));
  on('nuvem:pr', (repo, ramo) => n.prDe(repo, ramo));
  on('nuvem:abrirPr', (repo, ramo, titulo) => n.abrirPr(repo, ramo, titulo));
  on('nuvem:juntar', (repo, numero) => n.juntar(repo, numero));
  on('nuvem:sb:tabelas', (ref) => n.sbTabelas(ref));
  on('nuvem:sb:linhas', (ref, esquema, tabela, limite) => n.sbLinhas(ref, esquema, tabela, limite));
  on('nuvem:sb:sql', (ref, sql, opts) => n.sbSql(ref, sql, opts && typeof opts === 'object' ? opts : {}));
  return n;
}

module.exports = { setup, create, soLeitura };
