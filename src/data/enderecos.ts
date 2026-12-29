/**
 * O endereço que a IA quer abrir ou gravar (0.47.1). Regras puras, usadas pela trava dos novelos e pela da conversa.
 *
 * Um endereço carrega dados: "https://site/?c=..." já leva embora o que a IA leu, mesmo sem ninguém clicar. Por isso a conta é
 * sempre com o endereço inteiro e já arrumado: o que a pessoa lê na pergunta é letra por letra o que vai ser aberto.
 */
import { oQueFaz } from './acoes.ts';

export type Endereco = { href: string; site: string };
/** O que já está liberado. Quem preenche é a trava; a IA nunca. */
export type Liberados = {
  /** Endereços exatos que a pessoa permitiu. */ urlsLivres?: string[];
  /** Endereços exatos que são dela: escreveu no pedido ou abriu com a própria mão. */ dela?: string[];
  /** Sites que ela permitiu até o fim. */ sites?: string[];
  /** Endereços que apareceram numa página do próprio site, já lida nesta conversa. */ vistos?: string[];
  /** O que ela acabou de permitir, só para esta chamada. */ agora?: string[];
};

const SEM_ESQUEMA = /^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:|\/|$)/;
/** Põe o https:// (ou o http:// de um endereço deste computador) que faltou. */
export function normUrl(u: string): string {
  const t = u.trim();
  if (!t || /^(https?|about):/i.test(t)) return t;
  return SEM_ESQUEMA.test(t) ? `http://${t}` : `https://${t}`;
}
/** De quem é: o nome do site sem www, com a porta quando não é a de sempre (dois sistemas na mesma máquina são dois sites). */
const siteCerto = (u: URL) => u.hostname.replace(/^www\./, '').replace(/\.$/, '') + (u.port ? `:${u.port}` : '');

/** Só http e https, e sem usuário escondido antes do @. Qualquer outra coisa volta nula. */
export function endereco(bruto: unknown): Endereco | null {
  const t = String(bruto ?? '').trim();
  // "javascript:", "file:", "mailto:" não podem virar "https://javascript:"; "site.com:8080" pode.
  if (!t || (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^https?:/i.test(t) && !/^[a-z0-9.-]+:\d{1,5}(?:[/?#]|$)/i.test(t))) return null;
  try {
    const u = new URL(normUrl(t));
    return /^https?:$/.test(u.protocol) && u.hostname && !u.username && !u.password ? { href: u.href, site: siteCerto(u) } : null;
  } catch { return null; }
}
export const mesmoSite = (a: unknown, b: unknown) => { const x = endereco(a), y = endereco(b); return !!x && !!y && x.site === y.site; };

/**
 * Onde qualquer pessoa publica uma página ou um formulário: o nome do site não diz de quem ele é. Aqui "o site todo" seria
 * liberar o de um desconhecido, então cada endereço pergunta.
 */
const DE_TODOS = /(?:^|\.)(?:docs\.google\.com|sites\.google\.com|script\.google\.com|forms\.gle|googleusercontent\.com|storage\.googleapis\.com|firebaseapp\.com|web\.app|appspot\.com|run\.app|github\.io|gitlab\.io|githubusercontent\.com|gist\.github\.com|pages\.dev|workers\.dev|r2\.dev|trycloudflare\.com|vercel\.app|netlify\.app|herokuapp\.com|onrender\.com|railway\.app|fly\.dev|surge\.sh|glitch\.me|repl\.co|replit\.(?:app|dev)|lovable\.app|bolt\.host|codesandbox\.io|csb\.app|stackblitz\.io|webcontainer\.io|azurewebsites\.net|azurestaticapps\.net|blob\.core\.windows\.net|amazonaws\.com|cloudfront\.net|amplifyapp\.com|notion\.site|wixsite\.com|webflow\.io|framer\.(?:app|website)|carrd\.co|blogspot\.com(?:\.\w+)?|wordpress\.com|tumblr\.com|typeform\.com|jotform\.com|tally\.so|airtable\.com|surveymonkey\.com|forms\.office\.com|formspree\.io|webhook\.site|requestbin\.(?:com|net)|pipedream\.net|beeceptor\.com|ngrok(?:-free)?\.(?:io|app|dev)|loca\.lt|pastebin\.com|jsfiddle\.net|codepen\.io|bit\.ly|tinyurl\.com)$/;
/** Caminho de quem recebe o que foi escrito: formulário, comentário, envio. */
const RECEBE = /(?:^|[/_.-])(?:form(?:s|ulario|ularios|response)?|enviar|envio|submit|send|post|coment[a-z]*|comment[a-z]*|reply|respond[a-z]*|response|webhook|collect|track)(?:$|[/_.-])/i;
/** Dá para oferecer "o site todo"? Não num lugar de todos, nem a partir de um endereço que recebe dados. */
export const cabeOSite = (e: Endereco) => !DE_TODOS.test(new URL(e.href).hostname) && !RECEBE.test(new URL(e.href).pathname);
/** A pessoa mesma escreveu ou abriu algum endereço deste site? */
export const siteDela = (e: Endereco, est: Liberados) => (est.dela ?? []).some((u) => endereco(u)?.site === e.site);
/** Um caminho curto, de palavras: sem busca, sem número comprido e sem nada codificado, não há onde pendurar o que a IA leu. */
function simples(u: URL): boolean {
  const p = u.pathname.split('/').filter(Boolean);
  return !u.search && !u.hash && p.length <= 4 && !RECEBE.test(u.pathname) && p.every((x) => x.length <= 32 && !/%|\d{5}/.test(x) && (x.match(/\d/g) ?? []).length <= 6);
}
/**
 * Passa sem perguntar: o que ela acabou de permitir; o endereço exato que é dela; e, num site que ela liberou, o que apareceu
 * numa página dele ou não tem onde levar dados. O que age (apagar, sair, aprovar) só passa quando acabou de ser permitido.
 */
export function livre(e: Endereco, est: Liberados): boolean {
  const tem = (l?: string[]) => (l ?? []).some((u) => u === e.href || endereco(u)?.href === e.href), u = new URL(e.href);
  if (tem(est.agora)) return true;
  if (oQueFaz(u)) return false;
  if (tem(est.urlsLivres) || tem(est.dela)) return true;
  const liberado = (est.sites ?? []).includes(e.site);
  // Num site de que ela mesma escreveu um endereço, seguir um link que está na página dele é o que ela pediu.
  return tem(est.vistos) ? liberado || (cabeOSite(e) && siteDela(e, est)) : liberado && simples(u);
}

const TIRA_FIM = /[.,;:!?*_~]+$/;
const COM_ESQUEMA = /https?:\/\/[^\s<>"'`)\]}]+/gi;
/** Endereços http(s) escritos num texto, sem pontuação no fim. */
export const urlsDoTexto = (t: string): string[] => (String(t).match(COM_ESQUEMA) ?? []).map((u) => u.replace(TIRA_FIM, ''));
/** Os que a pessoa escreveu, também sem o https:// ("abra sistema.com.br/painel"). E-mail e nome de arquivo não são endereço. */
export function enderecosDaPessoa(bruto: string, /** Conta também o que está em código e em citação. */ tudo = false): string[] {
  // Código, diff e citação são de quem os escreveu, mesmo quando quem mandou foi ela.
  const t = tudo ? String(bruto) : String(bruto).replace(/(```|~~~)[\s\S]*?(?:\1|$)/g, ' ').replace(/`[^`\n]*`/g, (x) => (/\s/.test(x) ? ' ' : x)).replace(/^[ \t]*>.*$/gm, ' ').replace(/^(?:diff --git |@@ -)[\s\S]*$/m, ' ');
  const resto = t.replace(COM_ESQUEMA, ' ');
  const soltos = resto.match(/(?<![\w@./\\-])(?:localhost(?::\d{2,5})|(?:[a-z0-9-]+\.)+[a-z]{2,24}(?::\d{2,5})?)(?:[/?#][^\s<>"'`)\]}]*)?(?![\w@])/gi) ?? [];
  const arquivo = /^[^/?#]+\.(?:tsx?|jsx?|[cm]js|json|md|css|html?|txt|pdf|docx?|xlsx?|pptx?|csv|png|jpe?g|svg|webp|gif|mp4|zip|exe|py|rb|go|rs|java|php|sql|ya?ml|toml|lock|env|sh|bat|log)$/i;
  return [...urlsDoTexto(t), ...soltos.map((u) => u.replace(TIRA_FIM, '')).filter((u) => !arquivo.test(u))];
}

/* ---------- os endereços dentro de uma mudança ---------- */
const ESCONDIDO = /[\u0000-\u0020\u007f-\u00a0\u1680\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\ufeff]/;
/**
 * O valor de um campo que o app abre ou busca, lido pelo mesmo `new URL()` que vai abrir. Volta o endereço já arrumado, e é só
 * ele que entra no card: não existe um texto que a regra leia de um jeito e o navegador de outro.
 */
export function enderecoDoCampo(v: unknown): string {
  if (v !== null && typeof v === 'object' && !(Array.isArray(v) && v.length < 2 && typeof (v[0] ?? '') === 'string')) throw new Error('O endereço precisa ser um texto.');
  const t = String(v ?? '').trim();
  if (!t) return '';
  if (ESCONDIDO.test(t)) throw new Error('O endereço tem um espaço ou uma letra escondida no meio. Escreva de novo, inteiro e sem isso.');
  if (/^(?:mailto|tel):/i.test(t)) return t;
  const e = endereco(t);
  if (!e) throw new Error('Este endereço não serve. Use um que comece com http:// ou https://, sem usuário e senha.');
  return e.href;
}

/** Como o campo é usado: o app abre; vai para outro programa (n8n), que aceita expressão; vira link no card do pipe; é só texto. */
type Uso = 'abre' | 'param' | 'campo' | 'parece' | 'texto';
const ABRE = /^(?:url|src|href)$/i, PARECE = /^(?:link|site|endereco|source|webhook|uri|endpoint|host)$|url$/i;
/** Passa por cada texto, em qualquer fundo, dizendo para que ele serve. Um lugar só: quem arruma e quem confere olham os mesmos campos. */
function andar(v: unknown, faz: (v: unknown, uso: Uso) => unknown, uso: Uso = 'texto', n8n = false, fundo = 0): unknown {
  if (fundo > 40) throw new Error('Este pedido tem listas demais, uma dentro da outra.');
  if (uso === 'abre' || v === null || typeof v !== 'object') return typeof v === 'string' || uso === 'abre' ? faz(v, uso) : v;
  if (Array.isArray(v)) return v.map((x) => andar(x, faz, uso, n8n, fundo + 1));
  const csv = String((v as { p?: unknown }).p) === 'csv';
  return Object.fromEntries(Object.entries(v).map(([k, x]) => {
    const dentro = n8n || k === 'parametros', objeto = x !== null && typeof x === 'object' && !Array.isArray(x);
    const u: Uso = csv && k === 'conta' ? 'abre' : dentro ? (PARECE.test(k) || ABRE.test(k) ? 'param' : 'texto') : ABRE.test(k) && !(objeto && k === 'src') ? 'abre' : uso === 'campo' || k === 'campos' ? 'campo' : PARECE.test(k) ? 'parece' : 'texto';
    return [k, andar(x, faz, u, dentro, fundo + 1)];
  }));
}
/** O navegador ignora tabulação e quebra de linha num link: aqui também. Nulo: não é um endereço da internet. */
const semQuebra = (t: string) => t.replace(/[\t\n\r]/g, '').trim(), daWeb = (t: string) => { try { return /^https?:/i.test(t) ? new URL(t) : null; } catch { return null; } };
/** O pedido da IA com cada endereço já arrumado. É ele que a trava confere, a pessoa lê e o card guarda. */
export function arrumarEnderecos<T>(args: T): T {
  return andar(args, (v, uso) => {
    if (uso === 'abre') return enderecoDoCampo(v);
    const t = String(v), l = semQuebra(t), e = uso === 'param' && !t.includes('{{') ? endereco(l) : uso === 'campo' ? daWeb(l) : null;
    if (!e || (uso === 'param' && !/[./\\:]/.test(t))) return v;
    // num campo do card, um texto com espaços continua texto, mesmo quando começa com um endereço
    return uso === 'campo' && !/[\t\n\r]/.test(t.trim()) && / /.test(l) && !(e as URL).username ? v : enderecoDoCampo(t);
  }) as T;
}
/** As planilhas que um gráfico deste pedido vai buscar sozinho. */
export function planilhasEm(v: unknown): string[] {
  if (!v || typeof v !== 'object') return [];
  const o = v as { p?: unknown; conta?: unknown }, minha = !Array.isArray(v) && String(o.p) === 'csv' ? endereco(o.conta)?.href : undefined;
  return [...(minha ? [minha] : []), ...Object.values(v).flatMap(planilhasEm)];
}
const temNome = (e: Endereco) => /[.:\]]|^localhost$/.test(new URL(e.href).host);
/** Todo endereço que vem dentro de uma mudança, em qualquer campo e em qualquer fundo. O que não dá para ler volta como veio. */
export function enderecosEm(v: unknown): string[] {
  const l: string[] = [];
  andar(v, (x, uso) => {
    const t = semQuebra(String(x ?? '')); if (!t) return x;
    const e = t.length < 9000 ? endereco(t) : null;
    if (uso === 'abre') l.push(e?.href ?? t);
    else if (uso === 'param' && t.includes('{{') && !/\s/.test(t.replace(/\{\{.*?\}\}/g, ''))) l.push(t);
    else if ((uso === 'param' || uso === 'parece') && /[./\\:]/.test(t) && !/\s/.test(t)) { if (uso === 'param' || (e ? temNome(e) : t.includes('//'))) l.push(e?.href ?? t); } // o que não dá para ler também pergunta, como veio
    else if (e && /^https?:/i.test(t) && (uso === 'campo' || !/\s/.test(String(x).trim()))) l.push(e.href);
    else l.push(...urlsDoTexto(String(x)));
    return x;
  });
  return l;
}
/** Os que ninguém liberou, cada um uma vez. `ja`: os que já estavam no quadro antes desta mudança. */
export function novosEm(v: unknown, est: Liberados, ja: string[] = []): string[] {
  const conhecidos = new Set(ja.map((u) => endereco(u)?.href ?? u));
  // O que não dá para ler como endereço aparece como veio: a pessoa decide olhando para ele.
  return [...new Set(enderecosEm(v).map((u) => endereco(u)?.href ?? u))].filter((u) => { const e = endereco(u); return !conhecidos.has(u) && !(e && livre(e, est)); });
}

/**
 * Um link escrito pela IA: o texto e, ao lado, o site de verdade. Se o texto parece o endereço de outro lugar, ele sai, e fica
 * só o destino. Nulo: não é endereço da internet, ou esconde um usuário antes do @.
 */
export function linkParaMostrar(texto: string, url: string): { href: string; texto: string; site: string } | null {
  const e = /^https?:\/\//i.test(url) ? endereco(url) : null;
  if (!e) return null;
  const t = texto.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim(), ditos = enderecosDaPessoa(t).map((u) => endereco(u)?.site);
  if (!t || ditos.some((s) => s !== e.site)) return { href: e.href, texto: e.href.length > 80 ? `${e.href.slice(0, 80)}…` : e.href, site: e.href.length > 80 ? e.site : '' };
  return { href: e.href, texto: t, site: ditos.length ? '' : e.site };
}
