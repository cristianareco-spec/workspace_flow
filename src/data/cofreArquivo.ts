/**
 * Senha em arquivo exportado (0.23).
 *
 * O conteúdo é cifrado com AES-GCM de 256 bits. A chave sai da senha por PBKDF2-SHA256 com sal
 * aleatório. Nada disso guarda a senha: sem ela o arquivo não abre, nem no Trama nem no navegador.
 * Usa só a Web Crypto, que existe no app, no navegador e no Node dos testes.
 *
 * O mesmo algoritmo está escrito em JavaScript puro dentro do HTML exportado (ver manualHtml.ts),
 * para o arquivo abrir sozinho no navegador. Se mudar algo aqui, mude lá.
 */

export type Envelope = { v: 1; alg: 'AES-GCM'; kdf: 'PBKDF2-SHA256'; it: number; sal: string; iv: string; dados: string };

/** Voltas do PBKDF2. Alto de propósito: cada tentativa de senha custa caro para quem tenta adivinhar. */
export const VOLTAS = 600_000;
export const SENHA_MIN = 8;

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function chave(senha: string, sal: Uint8Array, it: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal as BufferSource, iterations: it }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** O que falta para a senha servir, em uma frase. Vazio quando serve. */
export function senhaFraca(senha: string): string {
  if (senha.length < SENHA_MIN) return `A senha precisa de pelo menos ${SENHA_MIN} caracteres.`;
  if (/^(.)\1+$/.test(senha) || /^(?:0123456789|123456789|12345678|abcdefgh|qwertyui|senha123|password)/i.test(senha)) return 'Essa senha é fácil de adivinhar. Use uma frase ou misture letras e números.';
  return '';
}

export async function cifrar(texto: string, senha: string, it = VOLTAS): Promise<Envelope> {
  const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await chave(senha, sal, it);
  const out = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, k, new TextEncoder().encode(texto));
  return { v: 1, alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', it, sal: b64(sal), iv: b64(iv), dados: b64(new Uint8Array(out)) };
}

/** Devolve o texto, ou lança "Senha incorreta." (senha errada e arquivo adulterado dão o mesmo erro, de propósito). */
export async function decifrar(env: Envelope, senha: string): Promise<string> {
  if (!ehEnvelope(env)) throw new Error('Este arquivo protegido está incompleto ou em um formato que não conheço.');
  try {
    const k = await chave(senha, deB64(env.sal), env.it);
    const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(env.iv) as BufferSource }, k, deB64(env.dados) as BufferSource);
    return new TextDecoder().decode(out);
  } catch { throw new Error('Senha incorreta.'); }
}

export function ehEnvelope(v: unknown): v is Envelope {
  const e = v as Envelope | null;
  return !!e && e.v === 1 && e.alg === 'AES-GCM' && e.kdf === 'PBKDF2-SHA256' && Number.isInteger(e.it) && e.it >= 100_000 && e.it <= 5_000_000
    && typeof e.sal === 'string' && typeof e.iv === 'string' && typeof e.dados === 'string';
}
