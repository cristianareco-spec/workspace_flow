/**
 * Commits da sessão (trilha de commits e ramos dos agentes): regras puras, sem tela e sem git.
 * - lerLog: lê a saída de `git log --format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%s%x1f%b%x1e` (electron/sessoes.cjs).
 * - tipoDoCommit: feat/fix/docs/refactor/test/chore, pelo prefixo convencional ou pelas palavras em português.
 * - autoria: pessoa e agentes (Co-Authored-By de Claude, Codex, Gemini ou Cursor).
 * - trilha: uma linha por commit do ramo (primeiro pai); cada merge dobra os commits do ramo que entrou.
 * - grafo: faixas do git graph (o principal na faixa 0, cada ramo curva para fora com a própria faixa).
 */

export type Commit = { hash: string; curto: string; pais: string[]; autor: string; email: string; quando: number; assunto: string; corpo: string };
export type TipoMudanca = 'feat' | 'fix' | 'docs' | 'refactor' | 'test' | 'chore' | 'outro';
export type AgenteCommit = 'claude' | 'codex' | 'gemini' | 'cursor';

/** Rótulo em português e cor (nome da paleta do quadro) de cada tipo de mudança. */
export const TIPOS: Record<TipoMudanca, { rotulo: string; cor: 'verde' | 'rosa' | 'azul' | 'roxo' | 'amarelo' | 'cinza' }> = {
  feat: { rotulo: 'novidade', cor: 'verde' },
  fix: { rotulo: 'correção', cor: 'rosa' },
  docs: { rotulo: 'docs', cor: 'azul' },
  refactor: { rotulo: 'refatoração', cor: 'roxo' },
  test: { rotulo: 'teste', cor: 'amarelo' },
  chore: { rotulo: 'manutenção', cor: 'cinza' },
  outro: { rotulo: 'mudança', cor: 'cinza' },
};
export const NOME_AGENTE_COMMIT: Record<AgenteCommit, string> = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', cursor: 'Cursor' };

const SEM_ACENTO = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Lê a saída do git log (registros separados por \x1e, campos por \x1f). Ignora o que vier torto. */
export function lerLog(txt: string): Commit[] {
  const out: Commit[] = [];
  const vistos = new Set<string>();
  for (const reg of String(txt ?? '').split('\x1e')) {
    const f = reg.replace(/^\s+/, '').split('\x1f');
    if (f.length < 6) continue;
    const hash = f[0].trim();
    if (!/^[0-9a-f]{7,64}$/i.test(hash) || vistos.has(hash)) continue;
    vistos.add(hash);
    const quando = Number(f[4]) * 1000;
    out.push({
      hash, curto: hash.slice(0, 7), pais: f[1].trim().split(/\s+/).filter((p) => /^[0-9a-f]{7,64}$/i.test(p)),
      autor: f[2].trim().slice(0, 120), email: f[3].trim().slice(0, 200), quando: Number.isFinite(quando) ? quando : 0,
      assunto: f[5].trim().slice(0, 300), corpo: (f[6] ?? '').trim().slice(0, 4000),
    });
  }
  return out;
}

const CONVENCIONAL: Record<string, TipoMudanca> = {
  feat: 'feat', feature: 'feat', fix: 'fix', hotfix: 'fix', doc: 'docs', docs: 'docs', refactor: 'refactor', perf: 'refactor', style: 'refactor',
  test: 'test', tests: 'test', chore: 'chore', build: 'chore', ci: 'chore', revert: 'chore', release: 'chore',
};
/** Ordem importa: correção vence teste ("Corrige teste"), teste e docs vencem "adiciona" ("Adiciona testes"). */
const PALAVRAS: [TipoMudanca, RegExp][] = [
  ['fix', /\b(corrig\w*|corrij\w*|correcao|conserta\w*|arrum\w*|resolv\w*|fix\w*|bug\w*|erros?|falha\w*|quebr\w*|tela em branco|trava\w*)\b/],
  ['test', /\b(test(e|es|a|ar|ando|s)?|spec\w*|cobertura)\b/],
  ['docs', /\b(doc|docs|documenta\w*|readme|guia|manual|changelog|comentarios?)\b/],
  ['refactor', /\b(refator\w*|reorganiz\w*|simplific\w*|renome\w*|renomei\w*|limp\w*|extrai\w*|separa\w*|enxug\w*)\b/],
  ['chore', /\b(versao|bump|publica\w*|releases?|dependencias?|deps|atualiza\w* (pacotes?|dependencias?)|ci|build|lint|formata\w*|merge)\b/],
  ['feat', /\b(adiciona\w*|acrescenta\w*|cria\w*|novos?|novas?|implementa\w*|suporte|permite|mostra\w*|liga\w*|inclui\w*|add\w*|integra\w*|lanca\w*)\b/],
];
/** Tipo de mudança do commit: prefixo convencional (feat:, fix(x):) ou palavras da mensagem, em português ou inglês. */
export function tipoDoCommit(assunto: string): TipoMudanca {
  const t = String(assunto ?? '').trim();
  const m = /^(\w+)(\([^)]*\))?!?:/.exec(t);
  if (m && CONVENCIONAL[m[1].toLowerCase()]) return CONVENCIONAL[m[1].toLowerCase()];
  const s = SEM_ACENTO(t);
  for (const [tipo, re] of PALAVRAS) if (re.test(s)) return tipo;
  return 'outro';
}

/** Agente por nome ou e-mail ("Claude Opus 5.5 <noreply@anthropic.com>", "cursoragent", "Codex"). */
export function agenteDe(nome: string, email = ''): AgenteCommit | null {
  const s = SEM_ACENTO(`${nome} ${email}`);
  if (/\bclaude\b|anthropic/.test(s)) return 'claude';
  if (/\bcodex\b|openai|chatgpt/.test(s)) return 'codex';
  if (/\bgemini\b/.test(s)) return 'gemini';
  if (/\bcursor(agent)?\b|cursor\.(com|sh)/.test(s)) return 'cursor';
  return null;
}

/** Quem fez: a pessoa (se o autor não for um agente), coautores pessoas e os agentes que assinaram. */
export function autoria(c: Pick<Commit, 'autor' | 'email' | 'corpo'>): { pessoa: string; coautores: string[]; agentes: AgenteCommit[] } {
  const agentes: AgenteCommit[] = [];
  const coautores: string[] = [];
  const add = (a: AgenteCommit | null) => { if (a && !agentes.includes(a)) agentes.push(a); };
  const principal = agenteDe(c.autor, c.email);
  add(principal);
  const re = /^\s*co-authored-by:\s*(.+?)\s*(?:<([^>]*)>)?\s*$/gim;
  for (let m = re.exec(c.corpo ?? ''); m; m = re.exec(c.corpo ?? '')) {
    const a = agenteDe(m[1], m[2] ?? '');
    if (a) add(a); else if (m[1] && !coautores.includes(m[1])) coautores.push(m[1].slice(0, 80));
  }
  return { pessoa: principal ? '' : c.autor, coautores, agentes };
}

/** "agora", "há 5 min", "há 3 h", "há 2 d", "há 3 sem", "há 4 meses", "há 2 anos". */
export function haQuanto(quando: number, agora = Date.now()): string {
  if (!quando) return '';
  const min = Math.max(0, Math.round((agora - quando) / 60000));
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60); if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24); if (d < 14) return `há ${d} d`;
  if (d < 60) return `há ${Math.round(d / 7)} sem`;
  if (d < 365) return `há ${Math.round(d / 30)} ${Math.round(d / 30) === 1 ? 'mês' : 'meses'}`;
  const a = Math.round(d / 365); return `há ${a} ${a === 1 ? 'ano' : 'anos'}`;
}

/** Nome do ramo juntado, lido da mensagem do merge (git e GitHub). */
export function ramoDoMerge(assunto: string): string {
  const s = String(assunto ?? '');
  const m = /^Merge (?:remote-tracking )?branch '([^']+)'/i.exec(s) ?? /^Merge pull request #\d+ from (\S+)/i.exec(s) ?? /^Merge branch (\S+)/i.exec(s);
  return m ? m[1] : '';
}

export type LinhaTrilha = { c: Commit; tipo: TipoMudanca; merge: boolean; dobrados: Commit[]; ramoJuntado: string };

/** Todos os ancestrais de `de` que estão na janela lida (inclui o próprio). */
function ancestrais(por: Map<string, Commit>, de: string[], parar?: Set<string>): Set<string> {
  const out = new Set<string>();
  const fila = [...de];
  while (fila.length) {
    const h = fila.pop()!;
    if (out.has(h) || parar?.has(h)) continue;
    const c = por.get(h); if (!c) continue;
    out.add(h);
    fila.push(...c.pais);
  }
  return out;
}

/** Trilha do ramo: uma linha por commit seguindo o primeiro pai; o merge leva dentro os commits do ramo juntado. */
export function trilha(commits: Commit[], ponta?: string, max = 60): LinhaTrilha[] {
  const por = new Map(commits.map((c) => [c.hash, c] as const));
  const ordem = new Map(commits.map((c, i) => [c.hash, i] as const));
  let h: string | undefined = ponta && por.has(ponta) ? ponta : commits[0]?.hash;
  const out: LinhaTrilha[] = [];
  const vistos = new Set<string>();
  while (h && por.has(h) && !vistos.has(h) && out.length < max) {
    vistos.add(h);
    const c: Commit = por.get(h)!;
    const merge = c.pais.length > 1;
    let dobrados: Commit[] = [];
    if (merge) {
      const doPrincipal = ancestrais(por, [c.pais[0]]);
      dobrados = [...ancestrais(por, c.pais.slice(1), doPrincipal)].map((x) => por.get(x)!).sort((a, b) => (ordem.get(a.hash)! - ordem.get(b.hash)!));
    }
    out.push({ c, tipo: merge ? 'chore' : tipoDoCommit(c.assunto), merge, dobrados, ramoJuntado: merge ? ramoDoMerge(c.assunto) : '' });
    h = c.pais[0];
  }
  return out;
}

export type NoGrafo = { hash: string; linha: number; faixa: number; merge: boolean };
/** Aresta do filho (de) ao pai (para). Corre na `faixa`: sai do filho, curva para a faixa, desce e curva para o pai. para = total de linhas quando o pai ficou fora da janela. */
export type ArestaGrafo = { de: number; deFaixa: number; para: number; paraFaixa: number; faixa: number; fora: boolean };
export type Grafo = { nos: NoGrafo[]; arestas: ArestaGrafo[]; faixas: number; esperando: boolean; linhaPrincipal: number; linhaRamo: number };

/**
 * Git graph em faixas. A faixa 0 é reservada ao principal (a ponta dele entra semeada), então o ramo da sessão
 * sempre sai para a direita e volta no merge. `esperando`: o ramo tem commits que o principal ainda não tem.
 */
export function grafo(commits: Commit[], opts: { principal?: string; ramo?: string } = {}): Grafo {
  const linhaDe = new Map(commits.map((c, i) => [c.hash, i] as const));
  const faixas: (string | null)[] = opts.principal && linhaDe.has(opts.principal) ? [opts.principal] : [];
  const nos: NoGrafo[] = [];
  const pend: { de: number; deFaixa: number; pai: string; faixa: number }[] = [];
  let maior = 1;
  const livre = () => { const i = faixas.indexOf(null); if (i >= 0) return i; faixas.push(null); return faixas.length - 1; };
  commits.forEach((c, linha) => {
    let f = faixas.indexOf(c.hash);
    if (f < 0) { f = livre(); }
    // outros ramos que esperavam este commit terminam aqui (ponto em que saíram)
    for (let j = 0; j < faixas.length; j++) if (j !== f && faixas[j] === c.hash) faixas[j] = null;
    faixas[f] = null;
    nos.push({ hash: c.hash, linha, faixa: f, merge: c.pais.length > 1 });
    c.pais.forEach((p, k) => {
      const ja = faixas.indexOf(p);
      if (k === 0) {
        // primeiro pai: segue na mesma faixa; se outra faixa já o espera, desce por esta e curva no fim
        if (ja < 0) faixas[f] = p;
        pend.push({ de: linha, deFaixa: f, pai: p, faixa: f });
        return;
      }
      if (ja >= 0) { pend.push({ de: linha, deFaixa: f, pai: p, faixa: ja }); return; }
      const L = livre(); faixas[L] = p; pend.push({ de: linha, deFaixa: f, pai: p, faixa: L });
    });
    while (faixas.length && faixas[faixas.length - 1] === null) faixas.pop();
    maior = Math.max(maior, faixas.length, f + 1);
  });
  const total = commits.length;
  const noDe = new Map(nos.map((n) => [n.hash, n] as const));
  const arestas: ArestaGrafo[] = pend.map((a) => {
    const n = noDe.get(a.pai);
    return n ? { de: a.de, deFaixa: a.deFaixa, para: n.linha, paraFaixa: n.faixa, faixa: a.faixa, fora: false } : { de: a.de, deFaixa: a.deFaixa, para: total, paraFaixa: a.faixa, faixa: a.faixa, fora: true };
  });
  for (const a of arestas) maior = Math.max(maior, a.faixa + 1);
  const por = new Map(commits.map((c) => [c.hash, c] as const));
  const linhaPrincipal = opts.principal ? linhaDe.get(opts.principal) ?? -1 : -1;
  const linhaRamo = opts.ramo ? linhaDe.get(opts.ramo) ?? -1 : -1;
  const esperando = !!opts.principal && !!opts.ramo && opts.ramo !== opts.principal && linhaRamo >= 0 && !ancestrais(por, [opts.principal]).has(opts.ramo);
  return { nos, arestas, faixas: maior, esperando, linhaPrincipal, linhaRamo };
}

/** Caminho SVG de uma aresta: sai do filho, curva para a faixa, desce e curva para o pai. */
export function caminhoAresta(a: ArestaGrafo, passoX: number, passoY: number, x0 = passoX / 2, y0 = passoY / 2): string {
  const X = (f: number) => x0 + f * passoX, Y = (l: number) => y0 + l * passoY;
  const r = passoY * 0.8;
  let d = `M${X(a.deFaixa)} ${Y(a.de)}`;
  let y = Y(a.de);
  if (a.faixa !== a.deFaixa) { y = Y(a.de) + r; d += ` C${X(a.deFaixa)} ${Y(a.de) + r / 2} ${X(a.faixa)} ${Y(a.de) + r / 2} ${X(a.faixa)} ${y}`; }
  const fim = Y(a.para);
  if (a.paraFaixa !== a.faixa && !a.fora) {
    const antes = Math.max(y, fim - r);
    if (antes > y) d += ` L${X(a.faixa)} ${antes}`;
    d += ` C${X(a.faixa)} ${antes + (fim - antes) / 2} ${X(a.paraFaixa)} ${antes + (fim - antes) / 2} ${X(a.paraFaixa)} ${fim}`;
  } else d += ` L${X(a.faixa)} ${a.fora ? fim - passoY / 2 : fim}`;
  return d;
}
