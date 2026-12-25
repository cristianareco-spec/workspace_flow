/**
 * Agentes no código (0.20): regras puras usadas quando uma IA lê, edita ou investiga um projeto.
 * Nada aqui toca o disco. Quem lê e grava é a ponte `proj`, depois da permissão dada numa pergunta protegida.
 */

/** Arquivos que um agente nunca lê nem grava: chaves, certificados e o interior do Git. */
const SEGREDO = /(^|\/)(\.env(\.[^/]*)?|\.npmrc|\.netrc|\.pypirc|id_(rsa|dsa|ecdsa|ed25519)[^/]*|credentials(\.json)?|chaves\.bin|[^/]*\.(pem|key|p12|pfx|keystore|jks))$/i;
const INTERNO = /(^|\/)(\.git|\.ssh|\.aws|\.gnupg)(\/|$)/i;

/** Caminho relativo limpo, com barras normais. Devolve '' quando tenta sair da pasta do projeto. */
export function caminho(file: string): string {
  const f = String(file ?? '').replace(/\\/g, '/').replace(/^(\.\/)+/, '').trim();
  if (!f || f.startsWith('/') || /^[a-z]:/i.test(f) || f.split('/').some((p) => p === '..')) return '';
  return f;
}
/** Motivo da recusa, ou '' quando o agente pode mexer no arquivo. */
export function recusa(file: string, gravar = false): string {
  const f = caminho(file);
  if (!f) return 'Caminho inválido: use o caminho do arquivo dentro da pasta do projeto.';
  if (SEGREDO.test(f)) return 'Arquivo de chaves ou senhas: um agente não lê nem altera esse arquivo. A pessoa preenche as chaves no próprio trama.';
  if (INTERNO.test(f)) return 'Pasta interna (Git ou credenciais): fora do alcance de agentes.';
  if (gravar && /(^|\/)\.github\/workflows\//i.test(f)) return 'Automações do GitHub (workflows) só a pessoa altera.';
  return '';
}

export type Troca = { de: string; por: string };
/** Troca trechos exatos. Cada `de` precisa aparecer uma única vez, para nunca mudar o lugar errado. */
export function aplicarTrocas(texto: string, trocas: Troca[]): { texto: string; linha: number } {
  let out = texto, linha = 1;
  if (!trocas.length) throw new Error('Informe ao menos uma troca.');
  trocas.forEach((t, i) => {
    const de = String(t?.de ?? '');
    if (!de) throw new Error(`Troca ${i + 1}: o trecho "de" está vazio.`);
    const at = out.indexOf(de);
    if (at < 0) throw new Error(`Troca ${i + 1}: não achei o trecho no arquivo. Leia o arquivo de novo e copie o trecho exato.`);
    if (out.indexOf(de, at + 1) >= 0) throw new Error(`Troca ${i + 1}: o trecho aparece mais de uma vez. Inclua mais linhas ao redor para ficar único.`);
    if (i === 0) linha = out.slice(0, at).split('\n').length;
    out = out.slice(0, at) + String(t.por ?? '') + out.slice(at + de.length);
  });
  return { texto: out, linha };
}

/* ---------- Raio-X: pergunta → evidências conferidas → o que ainda não se sabe ---------- */
export type Evidencia = { arquivo: string; linha: number; trecho: string; nota?: string; /** true = o trecho está mesmo nessa linha do arquivo */ ok?: boolean; busca?: boolean };

const VAZIAS = new Set(('a o as os um uma uns umas de da do das dos e ou em no na nos nas num numa para pra por pelo pela com sem sob sobre entre ate até que se e é sao são ser foi tem ter ha há mais menos muito '
  + 'como onde quando qual quais quem quanto porque por que fica ficam ficar esta está estao estão vai vem faz fazem feito feita funciona funcionam acontece usa usado usada chama chamado mostra aparece '
  + 'esse essa esses essas este esta estes estas isso isto aquele aquela meu minha seu sua nosso nossa dele dela ele ela eles elas eu voce você '
  + 'the of to in on and or how does do is are was what where when why which who it this that with for from '
  + 'app sistema codigo código projeto arquivo botao botão tela pagina página').split(' '));
/** Arquivos que só fazem barulho numa busca por "como isso funciona": travas de dependência, saídas de build, minificados. */
export function ruido(file: string): boolean {
  const f = String(file ?? '').replace(/\\/g, '/');
  return /(^|\/)(node_modules|dist|build|out|coverage|vendor|\.git|\.next|\.nuxt|\.svelte-kit|\.turbo|\.cache|__pycache__)(\/|$)/i.test(f)
    || /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|composer\.lock|Cargo\.lock|poetry\.lock|Gemfile\.lock|uv\.lock)$/i.test(f)
    || /\.(min\.(js|css)|map|lock|snap|svg|png|jpe?g|gif|ico|woff2?|ttf|pdf)$/i.test(f);
}
/** Frases que valem ouro na busca: o que está entre aspas e nomes com inicial maiúscula em sequência ("Agendar demonstração"). */
export function frases(pergunta: string): string[] {
  const q = String(pergunta ?? '');
  const out: string[] = [];
  for (const m of q.matchAll(/["“']([^"”']{3,60})["”']/g)) out.push(m[1].trim());
  for (const m of q.matchAll(/\p{Lu}[\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]{3,}){1,3}/gu)) if (m.index && m.index > 0) out.push(m[0].trim());
  return [...new Set(out)].slice(0, 3);
}
/** Palavras que valem a busca, tiradas da pergunta (as mais longas primeiro, no máximo 5). */
export function termos(pergunta: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of String(pergunta ?? '').split(/[^\p{L}\p{N}_$.-]+/u)) {
    const k = w.replace(/^[.-]+|[.-]+$/g, '');
    const low = k.toLowerCase();
    if (k.length < 3 || VAZIAS.has(low) || seen.has(low)) continue;
    seen.add(low); out.push(k);
  }
  return out.sort((a, b) => b.length - a.length).slice(0, 5);
}
const liso = (s: string) => s.replace(/\s+/g, ' ').trim();
/** Confere uma evidência contra o texto real do arquivo. Aceita o trecho até 3 linhas ao redor e corrige a linha. */
export function conferir(texto: string, ev: Evidencia): Evidencia {
  const alvo = liso(String(ev.trecho ?? '').split('\n')[0] ?? '');
  if (!alvo) return { ...ev, ok: false };
  const linhas = texto.split('\n');
  const n = Math.max(1, Math.floor(Number(ev.linha) || 1));
  for (const d of [0, -1, 1, -2, 2, -3, 3]) {
    const l = linhas[n - 1 + d];
    if (l != null && liso(l).includes(alvo)) return { ...ev, linha: n + d, ok: true };
  }
  const i = linhas.findIndex((l) => liso(l).includes(alvo));
  return i >= 0 ? { ...ev, linha: i + 1, ok: true } : { ...ev, ok: false };
}
/** Limpa o que o agente mandou: no máximo 40 evidências, trechos curtos, caminhos válidos. */
export function evidencias(list: unknown): Evidencia[] {
  if (!Array.isArray(list)) return [];
  const out: Evidencia[] = [];
  for (const e of list.slice(0, 40)) {
    const r = (e ?? {}) as Record<string, unknown>;
    const arquivo = caminho(String(r.arquivo ?? ''));
    const trecho = String(r.trecho ?? '').slice(0, 400);
    if (!arquivo || !trecho.trim() || recusa(arquivo)) continue;
    out.push({ arquivo, linha: Math.max(1, Math.floor(Number(r.linha) || 1)), trecho, ...(r.nota ? { nota: String(r.nota).slice(0, 300) } : {}) });
  }
  return out;
}

/* ---------- QA: achados de quem usou o app como uma pessoa ---------- */
export const GRAVIDADES = ['critico', 'alto', 'medio', 'baixo'] as const;
export type Gravidade = (typeof GRAVIDADES)[number];
export const ACHADO_TIPOS = ['bug', 'experiencia', 'melhoria'] as const;
export type AchadoTipo = (typeof ACHADO_TIPOS)[number];
export type Achado = { id: string; titulo: string; tipo: AchadoTipo; gravidade: Gravidade; area?: string; passos?: string[]; esperado?: string; aconteceu?: string; sugestao?: string; feito?: boolean; at: number };
export const GRAV_LABEL: Record<Gravidade, string> = { critico: 'Crítico', alto: 'Alto', medio: 'Médio', baixo: 'Baixo' };
export const TIPO_LABEL: Record<AchadoTipo, string> = { bug: 'Bug', experiencia: 'Experiência', melhoria: 'Melhoria' };

const semAcento = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function achado(p: Record<string, unknown>, id: string, at: number): Achado {
  const titulo = String(p.titulo ?? '').trim().slice(0, 160);
  if (!titulo) throw new Error('O achado precisa de um título.');
  const g = semAcento(p.gravidade), t = semAcento(p.tipo);
  const s = (v: unknown, n: number) => { const x = String(v ?? '').trim().slice(0, n); return x || undefined; };
  return {
    id, at, titulo,
    tipo: (ACHADO_TIPOS as readonly string[]).includes(t) ? (t as AchadoTipo) : t.startsWith('ux') || t.startsWith('usab') ? 'experiencia' : t.startsWith('sug') || t.startsWith('ide') ? 'melhoria' : 'bug',
    gravidade: (GRAVIDADES as readonly string[]).includes(g) ? (g as Gravidade) : g.startsWith('crit') || g.startsWith('bloq') ? 'critico' : g.startsWith('alt') || g === 'high' ? 'alto' : g.startsWith('baix') || g === 'low' ? 'baixo' : 'medio',
    area: s(p.area, 60), esperado: s(p.esperado, 400), aconteceu: s(p.aconteceu, 400), sugestao: s(p.sugestao, 400),
    passos: Array.isArray(p.passos) ? p.passos.slice(0, 12).map((x) => String(x).slice(0, 200)).filter(Boolean) : undefined,
  };
}
/** Ordem de leitura: abertos antes de resolvidos; mais graves primeiro. */
export function ordenar(list: Achado[]): Achado[] {
  return [...list].sort((a, b) => Number(!!a.feito) - Number(!!b.feito) || GRAVIDADES.indexOf(a.gravidade) - GRAVIDADES.indexOf(b.gravidade) || a.at - b.at);
}
