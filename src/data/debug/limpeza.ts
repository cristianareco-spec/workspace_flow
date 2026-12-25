/**
 * A limpeza do que sai do Debug (0.44): a IA que lê e o agente que conserta não recebem senha, chave, código de entrada nem
 * dado de pessoa. É a mesma conta do motor (electron/debug-regras.cjs), com a mesma lista (electron/segredos.json), e
 * tests/debug-texto-0.44.mjs confere que as duas dizem o mesmo.
 *
 * Por que duas vezes: o motor limpa o que a página mostrou, mas guarda inteiro o endereço de cada link, porque é com ele que a
 * tela abre. Ali pode estar um convite, o e-mail e o CPF de alguém. Na tela da pessoa ele aparece; para uma IA, não. Por isso
 * a limpeza é feita de novo na saída, e vale para qualquer texto, venha de onde vier.
 */
import L from '../../../electron/segredos.json' with { type: 'json' };

/* ---------- a mesma conta do motor ---------- */
type Troca = { acha: string; vira: string; solto?: boolean; conta?: string };
const MAX_LIDO = 8000, SEGREDO = new RegExp(L.nome, 'i');
const TROCAS = (L.texto as Troca[]).flatMap(({ acha, vira, solto, conta }) => (acha === 'chaves' ? L.chaves.map(([, fonte]) => ({ re: new RegExp(fonte, 'g'), vira, conta: undefined })) : [{ re: new RegExp(acha, solto ? 'gi' : 'g'), vira, conta }]));
const decodifica = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } }, urlDe = (u: string) => { try { return new URL(u); } catch { return null; } };
const digitos = (s: string) => s.replace(/\D/g, '');
const cpf = (s: string) => { const d = digitos(s); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false; const dv = (n: number) => { let t = 0; for (let i = 0; i < n; i++) t += Number(d[i]) * (n + 1 - i); const r = (t * 10) % 11; return r === 10 ? 0 : r; }; return dv(9) === Number(d[9]) && dv(10) === Number(d[10]); };
const cartao = (s: string) => { const d = digitos(s); if (d.length < 13 || d.length > 19 || !/^[3-6]/.test(d)) return false; let t = 0; for (let i = 0; i < d.length; i++) { let x = Number(d[d.length - 1 - i]); if (i % 2) { x *= 2; if (x > 9) x -= 9; } t += x; } return t % 10 === 0; };
const CONTAS: Record<string, (s: string) => boolean> = { cpf, cartao };
function esconde(t: string): string { let s = t; for (const { re, vira, conta } of TROCAS) s = conta ? s.replace(re, (m) => (CONTAS[conta](m) ? vira : m)) : s.replace(re, vira); return s; }
const aleatorio = (s: string) => s.length >= 32 && /\d/.test(s) && /[a-z]/i.test(s) && /^[\w.~+/=-]+$/.test(s);
const pessoal = (v: string) => { const t = decodifica(v.slice(0, 400)); return /eyJ[\w-]{8}/.test(t) || esconde(t) !== t; };
const semDono = (caminho: string) => caminho.split('/').map((s) => ((s.length >= 40 && aleatorio(s) && !/^[0-9a-f-]+$/i.test(s) && !/\.[a-z0-9]{1,5}$/i.test(s)) || pessoal(s) ? '•••' : s)).join('/');
const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/(%[0-9a-f]{0,2}){1,12}$/i, '')}…` : s);
function semValor(busca: string): string {
  const l = busca.replace(/^\?/, '').split('&').filter(Boolean), abre = (s: string) => decodifica(s.replace(/\+/g, ' ')), some = (v: string) => aleatorio(v) || pessoal(v);
  const q = l.slice(0, 20).map((p) => { const i = p.indexOf('='), k = i < 0 ? p : p.slice(0, i), v = i < 0 ? '' : p.slice(i + 1); if (!v) return some(abre(k)) ? '•••' : corta(p, 120); return `${corta(k, 80)}=${SEGREDO.test(abre(k)) || some(abre(v)) ? '•••' : corta(v, 120)}`; });
  return l.length ? `?${q.join('&')}${l.length > 20 ? '&…' : ''}` : '';
}
const jaLimpo = (s: string) => s.replace(/(?:%E2%80%A2)+/gi, '•••').replace(/%E2%80%A6/gi, '…');
/** O endereço sem usuário, senha, token, código de entrada nem dado de pessoa. */
export function limpaUrl(url: string): string {
  const u = urlDe(url.slice(0, MAX_LIDO)); if (!u) return ''; const hash = jaLimpo(u.hash), r = /^#(!?)(\/[^?]*)(\?.*)?$/.exec(hash);
  const h = r ? corta(`#${r[1]}${semDono(r[2])}${semValor(r[3] ?? '')}`, 200) : hash && (/[=&]/.test(hash) || aleatorio(hash.slice(1)) || pessoal(hash) ? '#•••' : corta(hash, 60));
  return corta(`${u.origin === 'null' ? u.protocol : u.origin}${semDono(jaLimpo(u.pathname))}${semValor(jaLimpo(u.search))}${h}`, 400);
}
/** O texto sem dado de pessoa nem credencial. */
export function limpaTexto(t: string, max = 600): string { const s = esconde(t.slice(0, max * 4)); return s.length > max ? `${s.slice(0, max - 1)}…` : s; }

/* ---------- para uma IA ---------- */
/** O nome de um arquivo do sistema, com ou sem a linha ("RelatorioMensal.tsx:120"), diz onde está o problema, e fica. */
const doSistema = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|php|py|rb|cs|css|scss|html?|map|json|wasm|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp[34]|webm)(?::\d+){0,2}$/i;
/** Um código comprido, ou um nome escrito no endereço, aponta para um registro. */
const deAlguem = (s: string) => { const t = decodifica(s.replace(/\+/g, ' ')); return !doSistema.test(t) && ((/\d/.test(t) && t.length > 14) || /\s/.test(t.trim())); };
/** O que vem depois do domínio, já limpo: sem o código comprido nem o nome de quem está no registro. */
function semRegistro(c: string): string {
  const caminho = (p: string) => p.split('/').map((s) => (deAlguem(s) ? ':id' : s)).join('/'), busca = (q: string) => q.replace(/=([^&]+)/g, (x, v: string) => (deAlguem(v) ? '=•••' : x));
  const m = /^([^?#]*)([^#]*)(#!?)?([^?]*)(.*)$/s.exec(c)!; return `${caminho(m[1])}${busca(m[2])}${m[3] ?? ''}${caminho(m[4])}${busca(m[5])}`;
}
/** O endereço para uma IA. O número curto fica: é com ele que se vê o problema de novo. */
export function urlIA(url: string): string { const limpo = limpaUrl(url), m = /^([a-z][\w+.-]*:(?:\/\/[^/?#]*)?)(.*)$/is.exec(limpo); return m ? m[1] + semRegistro(m[2]) : limpo; }
const caminhoIA = (c: string) => { const m = /^([^?#]*)([^#]*)(.*)$/s.exec(c)!; return semRegistro(`${semDono(m[1])}${semValor(m[2])}${m[3]}`); };
/** Um endereço no meio de uma frase, com o domínio ou sem ele ("GET /api/chaves/int-9f…"), e o valor de um segredo em qualquer lugar ("senha=…"). */
const ENDERECO = /\bhttps?:\/\/[^\s"'<>`“”]{1,8000}/gi, CAMINHO = /(^|[\s"'`(“])(\/[^\s"'<>`“”()]{1,4000})/g, PAR = /([\w.-]{1,60})=([^&\s"'<>`“”;,)]{1,2000})/g;
const semSegredo = (t: string) => esconde(t.replace(ENDERECO, (u) => urlIA(u) || '•••').replace(CAMINHO, (_x, a: string, c: string) => a + caminhoIA(c)).replace(PAR, (x, k: string) => (SEGREDO.test(k) ? `${k}=•••` : x)));
/** Um texto para uma IA: numa linha só, limpo, e só então cortado. Cortar antes deixaria meio e-mail passar. */
export const textoIA = (t: string, n = 300): string => semSegredo(t.slice(0, 20_000).replace(/\s+/g, ' ').trim()).slice(0, n);
/** A porta de saída: tudo o que vai para uma IA passa por aqui, esteja em que campo estiver. */
export function tudoLimpo<T>(x: T): T {
  if (typeof x === 'string') return semSegredo(x) as T; if (Array.isArray(x)) return x.map((y) => tudoLimpo(y)) as T;
  return x && typeof x === 'object' ? (Object.fromEntries(Object.entries(x).map(([k, v]) => [k, tudoLimpo(v)])) as T) : x;
}
