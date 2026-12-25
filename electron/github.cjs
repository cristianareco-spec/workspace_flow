// GitHub no quadro: pull requests, checagens (CI), revisões e arquivos alterados de um repositório.
//
// Duas formas de acesso, sem o trama nunca ver senha:
// 1. GitHub CLI (`gh`) já logado neste computador: o trama só chama `gh api` e lê a resposta.
//    O login continua com o próprio gh.
// 2. Um token pessoal colado em Ajustes do card: fica no cofre criptografado do trama (chaves.bin,
//    safeStorage) e nunca volta para a tela. Só é enviado para api.github.com.
// Tudo é só leitura: o trama não aprova, não comenta nem faz merge.
const { fetchRede } = require('./rede.cjs');
const { execFile } = require('node:child_process');
const { conferirChave } = require('./conferir-chave.cjs');
const { ipcMain } = require('electron');
const { acharPrograma, envComPath } = require('./caminhos.cjs');

const NAME = /^[A-Za-z0-9_.-]{1,100}$/;
const ok = (o, r) => NAME.test(String(o)) && NAME.test(String(r));

function setup({ getMain, readSecrets, writeSecrets }) {
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };

  const gh = (args) => new Promise((res) => execFile(acharPrograma('gh') || 'gh', args, { timeout: 20000, windowsHide: true, maxBuffer: 16 << 20, env: envComPath() }, (err, out) => res(err ? null : String(out))));
  let ghState = null; // cache do "gh está logado?"
  const ghReady = async () => {
    if (ghState && Date.now() - ghState.at < 60000) return ghState.ok;
    const out = await gh(['api', 'user', '--jq', '.login']);
    ghState = { ok: !!(out && out.trim()), user: out ? out.trim() : '', at: Date.now() };
    return ghState.ok;
  };

  async function api(p) {
    if (!/^\/[A-Za-z0-9_./?=&%-]+$/.test(p)) throw new Error('Caminho inválido.');
    const token = readSecrets().github;
    if (token) {
      const r = await fetchRede('https://api.github.com' + p, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'trama' } });
      if (r.status === 401) throw new Error('O token do GitHub não vale mais. Cole um novo no card.');
      if (!r.ok) throw new Error(`GitHub respondeu ${r.status}.`);
      return r.json();
    }
    if (await ghReady()) {
      const out = await gh(['api', '-H', 'Accept: application/vnd.github+json', p.slice(1)]);
      if (out == null) throw new Error('O GitHub CLI não conseguiu ler este repositório.');
      return JSON.parse(out);
    }
    throw new Error('Conecte o GitHub: faça login no GitHub CLI (gh auth login) ou cole um token no card.');
  }

  /** Escrita no GitHub (criar ramo, gravar arquivo). Só é chamada depois de confirmação numa pergunta protegida (electron/nuvem.cjs). */
  async function send(method, p, body) {
    if (!/^(PUT|POST)$/.test(method) || !/^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/(contents\/[A-Za-z0-9_./%-]+|git\/refs|pulls|pulls\/\d+\/merge)$/.test(p)) throw new Error('Operação não permitida.');
    const json = JSON.stringify(body || {});
    const token = readSecrets().github;
    if (token) {
      const r = await fetchRede('https://api.github.com' + p, { method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'trama', 'Content-Type': 'application/json' }, body: json });
      if (r.status === 401) throw new Error('O token do GitHub não vale mais. Cole um novo no card.');
      if (r.status === 403 || r.status === 404) throw new Error('O token do GitHub não tem permissão de escrita neste repositório.');
      if (!r.ok) throw new Error(`GitHub respondeu ${r.status}.`);
      return r.json();
    }
    if (await ghReady()) {
      return new Promise((res, rej) => {
        const c = execFile(acharPrograma('gh') || 'gh', ['api', '-X', method, '-H', 'Accept: application/vnd.github+json', p.slice(1), '--input', '-'], { timeout: 30000, windowsHide: true, maxBuffer: 16 << 20, env: envComPath() },
          (err, out, se) => { if (err) rej(new Error(/40[59]|422/.test(String(se)) ? 'GitHub respondeu 409.' : 'O GitHub CLI não conseguiu gravar neste repositório.')); else { try { res(JSON.parse(String(out))); } catch { res({}); } } });
        c.stdin.end(json);
      });
    }
    throw new Error('Conecte o GitHub: faça login no GitHub CLI (gh auth login) ou cole um token no card.');
  }

  ipcMain.handle('github:status', async (e) => {
    trusted(e);
    const token = !!readSecrets().github;
    const cli = await ghReady();
    let user = cli ? ghState.user : '';
    if (token && !user) try { user = (await api('/user')).login || ''; } catch { /* token inválido */ }
    return { cli, token, user };
  });
  ipcMain.handle('github:setToken', async (e, token, conferir) => {
    trusted(e);
    const k = readSecrets(), antes = k.github;
    const t = String(token || '').trim();
    if (t) k.github = t; else delete k.github;
    writeSecrets(k);
    if (!t || !conferir) return true;
    return conferirChave('GitHub', async () => { const eu = await api('/user'); return eu.login ? `Conta ${eu.login}` : true; },
      () => { const s = readSecrets(); if (antes) s.github = antes; else delete s.github; writeSecrets(s); });
  });

  // Execuções recentes do GitHub Actions (deploys, testes): base dos avisos de deploy.
  // Sessões de agentes na nuvem deixam o trabalho em ramos (claude/…, codex/…). Lê os ramos, o que mudou e o PR. Só leitura.
  const AGENTES = [['claude', /^claude\//i], ['codex', /^codex\//i], ['copilot', /^copilot\//i], ['cursor', /^cursor\//i], ['gemini', /^(gemini|jules)\//i], ['devin', /^devin\//i]];
  ipcMain.handle('github:branches', async (e, owner, repo) => {
    trusted(e);
    if (!ok(owner, repo)) throw new Error('Repositório inválido.');
    const [info, list, prs] = await Promise.all([api(`/repos/${owner}/${repo}`), api(`/repos/${owner}/${repo}/branches?per_page=100`), api(`/repos/${owner}/${repo}/pulls?state=all&per_page=50&sort=updated&direction=desc`).catch(() => [])]);
    const padrao = info.default_branch || 'main';
    const cand = (list || []).filter((b) => b.name !== padrao && /^[A-Za-z0-9_./-]+$/.test(b.name)).map((b) => ({ b, agente: (AGENTES.find(([, re]) => re.test(b.name)) || ['', null])[0] }))
      .sort((x, y) => Number(!!y.agente) - Number(!!x.agente)).slice(0, 12);
    const ramos = [];
    for (const { b, agente } of cand) {
      let c = null;
      try { c = await api(`/repos/${owner}/${repo}/compare/${padrao}...${b.name}`); } catch { /* ramo sem base comum */ }
      const commits = (c?.commits || []).slice(-6).reverse().map((x) => ({ sha: String(x.sha).slice(0, 7), msg: String(x.commit?.message || '').split('\n')[0].slice(0, 140), quando: x.commit?.author?.date || '' }));
      const last = (c?.commits || []).slice(-1)[0];
      const pr = (prs || []).find((p) => p.head?.ref === b.name);
      ramos.push({
        nome: b.name, agente, sha: String(b.commit?.sha || '').slice(0, 7), msg: commits[0]?.msg || '', autor: last?.commit?.author?.name || '', quando: last?.commit?.author?.date || '',
        aFrente: c?.ahead_by ?? 0, atras: c?.behind_by ?? 0, commits,
        arquivos: (c?.files || []).slice(0, 40).map((f) => ({ file: f.filename, status: f.status, add: f.additions, del: f.deletions, patch: String(f.patch || '').slice(0, 6000) })),
        ...(pr ? { pr: { number: pr.number, url: pr.html_url, state: pr.merged_at ? 'merged' : pr.state, draft: !!pr.draft } } : {}),
        url: `https://github.com/${owner}/${repo}/tree/${b.name}`,
      });
    }
    ramos.sort((a, z) => String(z.quando).localeCompare(String(a.quando)));
    return { padrao, ramos, at: Date.now() };
  });
  ipcMain.handle('github:runs', async (e, owner, repo) => {
    trusted(e);
    if (!ok(owner, repo)) throw new Error('Repositório inválido.');
    const r = await api(`/repos/${owner}/${repo}/actions/runs?per_page=10`);
    return (r.workflow_runs || []).map((w) => ({
      id: w.id, name: w.name || w.display_title || 'Workflow', title: w.display_title || '', branch: w.head_branch || '',
      status: w.status, conclusion: w.conclusion, url: w.html_url, actor: w.actor?.login || '', updated: w.updated_at, event: w.event,
    }));
  });

  ipcMain.handle('github:prs', async (e, owner, repo) => {
    trusted(e);
    if (!ok(owner, repo)) throw new Error('Repositório inválido.');
    const base = `/repos/${owner}/${repo}`;
    const list = await api(`${base}/pulls?state=all&sort=updated&direction=desc&per_page=12`);
    const prs = await Promise.all(list.map(async (p) => {
      const pr = {
        number: p.number, title: p.title, state: p.merged_at ? 'merged' : p.state, draft: !!p.draft,
        author: p.user?.login || '', branch: p.head?.ref || '', base: p.base?.ref || '',
        updated: p.updated_at, url: p.html_url, checks: null, review: null,
      };
      if (p.state === 'open') {
        try {
          const runs = await api(`${base}/commits/${p.head.sha}/check-runs?per_page=50`);
          const rs = runs.check_runs || [];
          const fail = rs.filter((c) => ['failure', 'timed_out', 'cancelled', 'action_required'].includes(c.conclusion)).length;
          const pend = rs.filter((c) => c.status !== 'completed').length;
          pr.checks = { total: rs.length, fail, pend, pass: rs.length - fail - pend };
        } catch { /* sem checagens */ }
        try {
          const rv = await api(`${base}/pulls/${p.number}/reviews?per_page=50`);
          const last = {};
          for (const r of rv) if (r.user) last[r.user.login] = r.state;
          const st = Object.values(last);
          pr.review = st.includes('CHANGES_REQUESTED') ? 'mudancas' : st.includes('APPROVED') ? 'aprovado' : st.length ? 'comentado' : 'aguardando';
        } catch { /* sem revisões */ }
      }
      return pr;
    }));
    return { repo: `${owner}/${repo}`, prs, at: Date.now() };
  });

  ipcMain.handle('github:files', async (e, owner, repo, number) => {
    trusted(e);
    if (!ok(owner, repo) || !(Number(number) > 0)) throw new Error('Pedido inválido.');
    const files = await api(`/repos/${owner}/${repo}/pulls/${Number(number)}/files?per_page=100`);
    return files.map((f) => ({ file: f.filename, status: f.status, add: f.additions, del: f.deletions }));
  });
  return { api, send };
}

/** owner/repo a partir do endereço do remoto do git (https ou ssh). */
function parseRemote(url) {
  const m = String(url || '').match(/github\.com[/:]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/);
  return m ? { owner: m[1], repo: m[2] } : null;
}

module.exports = { setup, parseRemote };
