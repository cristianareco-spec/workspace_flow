/**
 * Licença do plano trama (0.41), sem servidor: um texto assinado que o app confere sozinho, offline.
 *
 * Formato: `trama1.<dados em base64url>.<assinatura em base64url>`. A assinatura é Ed25519 sobre
 * `trama1.<dados>`. Só quem tem a chave secreta (guardada fora do repositório, no computador do dono
 * do trama) gera licenças; o app só tem a chave pública, que não abre nada sozinha.
 * Gerar as chaves e emitir licenças: `node scripts/licenca.mjs`.
 */
import type { Assinatura } from './planos';

/** Os planos que uma licença pode liberar. */
export const PLANOS_LICENCA = ['trama', 'dev'] as const;
export type PlanoLicenca = (typeof PLANOS_LICENCA)[number];
const planoValido = (p: unknown): p is PlanoLicenca => (PLANOS_LICENCA as readonly unknown[]).includes(p);

export type DadosLicenca = {
  /** Plano liberado: o trama ou o de desenvolvimento, que traz o trama inteiro. */
  plano: PlanoLicenca;
  /** Para quem (empresa ou pessoa), mostrado em Ajustes. */
  para: string;
  /** Até quando vale (ms). Sem data, não vence. */
  ate?: number;
  /** Id da licença, para suporte. */
  id: string;
};
export type LeituraLicenca = { ok: true; dados: DadosLicenca } | { ok: false; motivo: string };

const PREFIXO = 'trama1';

export function deBase64url(s: string): Uint8Array {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function paraBase64url(u: Uint8Array): string {
  let bin = '';
  for (const x of u) bin += String.fromCharCode(x);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Confere a licença com a chave pública (32 bytes em base64url). Nunca lança erro. */
export async function lerLicenca(texto: string, chavePublica: string, agora = Date.now()): Promise<LeituraLicenca> {
  const t = (texto || '').trim();
  if (!t) return { ok: false, motivo: 'Cole a licença.' };
  if (!chavePublica) return { ok: false, motivo: 'Esta versão do trama ainda não ativa licenças.' };
  const partes = t.split('.');
  if (partes.length !== 3 || partes[0] !== PREFIXO) return { ok: false, motivo: 'Isso não parece uma licença do trama.' };
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return { ok: false, motivo: 'Este computador não confere licenças.' };
    const chave = await subtle.importKey('raw', deBase64url(chavePublica) as BufferSource, { name: 'Ed25519' }, false, ['verify']);
    const assinado = new TextEncoder().encode(`${partes[0]}.${partes[1]}`);
    const valida = await subtle.verify({ name: 'Ed25519' }, chave, deBase64url(partes[2]) as BufferSource, assinado);
    if (!valida) return { ok: false, motivo: 'A licença não confere. Copie de novo, inteira.' };
    const dados = JSON.parse(new TextDecoder().decode(deBase64url(partes[1]))) as DadosLicenca;
    if (!planoValido(dados?.plano) || typeof dados.id !== 'string') return { ok: false, motivo: 'A licença não confere. Copie de novo, inteira.' };
    if (dados.ate && dados.ate < agora) return { ok: false, motivo: `A licença venceu em ${new Date(dados.ate).toLocaleDateString('pt-BR')}.` };
    return { ok: true, dados: { plano: dados.plano, para: String(dados.para || '').slice(0, 80), id: dados.id.slice(0, 40), ...(dados.ate ? { ate: dados.ate } : {}) } };
  } catch {
    return { ok: false, motivo: 'A licença não confere. Copie de novo, inteira.' };
  }
}

/**
 * O que a licença conferida libera. Só entra em jogo com a cobrança ligada (src/data/plano.ts).
 * Sem licença boa: o grátis, se ele for oferecido, ou nenhum plano. Nada do que existe some.
 */
export function assinaturaDaLicenca(leitura: LeituraLicenca | null | undefined, temGratis: boolean, agora = Date.now()): Assinatura {
  if (leitura?.ok && !(leitura.dados.ate && leitura.dados.ate < agora)) {
    const { ate, plano } = leitura.dados;
    if (!ate) return { plano, situacao: 'ativa' };
    const d = new Date(ate);
    return { plano, situacao: 'ativa', ate: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
  }
  return { plano: temGratis ? 'semente' : null, situacao: 'ativa' };
}
