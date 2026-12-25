/** O sistema que a pessoa quer olhar: o endereço que ela escreveu, onde ele roda e o que isso muda. */
import type { Ambiente, ConfigDebug, Sistema } from './tipos.ts';

export const NOME_AMBIENTE: Record<Ambiente, string> = { maquina: 'Neste computador', teste: 'De teste', producao: 'De verdade' };
export const DIZ_AMBIENTE: Record<Ambiente, string> = {
  maquina: 'O sistema roda neste computador.',
  teste: 'Uma cópia para testar: staging, homologação, prévia.',
  producao: 'O que os clientes usam. O trama só olha, uma tela por vez, e pede a sua palavra antes de cada passada.',
};

const DE_TESTE = /^(staging|stage|stg|homolog|homologa|homologacao|hml|hmg|hom|dev|develop|development|test|teste|testes|testing|qa|uat|sandbox|preview|previa|demo|canary|local)\d*$/;
/** O mesmo palpite do motor (electron/debug-regras.cjs → ambienteDe; tests/debug-cerebro-0.44.mjs confere que os dois concordam). Na dúvida, é o de verdade. */
export function ambienteDe(url: string): Ambiente | '' {
  let u: URL; try { u = new URL(url); } catch { return ''; } if (!/^https?:$/.test(u.protocol)) return '';
  const h = u.hostname.toLowerCase();
  if (/^(([a-z0-9-]+\.)*localhost|127(\.\d{1,3}){3}|\[::1\])$/.test(h)) return 'maquina';
  if (/^(10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}|169\.254(\.\d{1,3}){2})$/.test(h) || /\.(local|test|internal|lan|corp|home|intranet)$/.test(h) || (!h.includes('.') && !h.startsWith('['))) return 'teste';
  if (/-git-.+\.vercel\.app$/.test(h)) return 'teste';
  return h.split('.').slice(0, -1).join('.').split(/[.-]/).some((p) => DE_TESTE.test(p)) ? 'teste' : 'producao';
}

const casaDe = (u?: string) => { try { return new URL(u ?? '').origin; } catch { return ''; } };
/** Onde roda um endereço que a pessoa colou ou guardou (a mesma conta do motor): o do sistema e o da API são como ela disse. Na dúvida, é o de verdade. */
export function ondeRoda(s: Pick<Sistema, 'url' | 'casa' | 'ambiente' | 'api'>, url: string): Ambiente {
  const o = casaDe(url); if (o && (o === casaDe(s.url) || o === casaDe(s.casa))) return s.ambiente;
  return s.api && o && o === casaDe(s.api.base) ? s.api.ambiente : ambienteDe(url) || 'producao';
}

/**
 * A pasta de um sistema de teste que mora no endereço de verdade ("loja.com.br/homolog/", ao lado de "/producao/"): o Debug não
 * sai dela. Vazio quando o endereço inteiro é do sistema. A mesma conta do motor (electron/debug-regras.cjs → pastaDe).
 */
export function pastaDe(s: Pick<Sistema, 'url' | 'ambiente'>): string {
  let u: URL; try { u = new URL(s.url); } catch { return ''; } if (s.ambiente !== 'teste' || ambienteDe(u.href) !== 'producao') return '';
  const p = u.pathname.split('/'), i = p.findIndex((x) => DE_TESTE.test(x.toLowerCase())); return i < 0 ? '' : p.slice(0, i + 1).join('/');
}
export const dentroDaPasta = (url: string, pasta: string): boolean => { try { return `${new URL(url).pathname}/`.toLowerCase().startsWith(`${pasta}/`.toLowerCase()); } catch { return false; } };

/** O que a pessoa escreveu vira um endereço que abre. Vazio: não serve, e `porque` diz o motivo. */
export function enderecoDigitado(texto: string): { url: string; porque: string } {
  const t = texto.trim(), nao = (porque: string) => ({ url: '', porque }); if (!t) return nao('');
  const com = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : /^(localhost|\d{1,3}(\.\d{1,3}){3}|\[[\da-f:]+\]|[^\s./:]+)(:\d+)?([/?#]|$)/i.test(t) ? `http://${t}` : `https://${t}`;
  let u: URL; try { u = new URL(com); } catch { return nao('Este endereço não abre. Copie da barra do navegador.'); }
  if (!/^https?:$/.test(u.protocol)) return nao('Use um endereço que comece com http:// ou https://.');
  if (u.username || u.password) return nao('Tire o usuário e a senha do endereço. O trama pede na hora de entrar.');
  if (!u.hostname || /\s/.test(t) || (!u.hostname.includes('.') && !u.port && !/^localhost$/i.test(u.hostname) && !/^http/i.test(t))) return nao('Escreva o endereço inteiro, como localhost:3000 ou staging.empresa.com.');
  return { url: u.href, porque: '' };
}
/** Um nome para começar: "staging.loja.com.br" vira "Staging loja", "localhost:3000" vira "Sistema em localhost:3000". */
export function nomeDoEndereco(url: string): string {
  let u: URL; try { u = new URL(url); } catch { return ''; }
  if (ambienteDe(url) === 'maquina' || /^\d/.test(u.hostname) || !u.hostname.includes('.')) return `Sistema em ${u.host}`;
  const fora = new Set(['www', 'com', 'net', 'org', 'br', 'io', 'app', 'dev', 'co', 'gov', 'edu', 'cloud', 'online', 'site']), p = u.hostname.split('.').filter((x, i, l) => !(fora.has(x) && (i || l.length > 2)));
  const n = (p.length ? p : [u.hostname]).join(' ').replace(/[-_]+/g, ' ').trim(); return n.charAt(0).toUpperCase() + n.slice(1);
}
/**
 * O projeto deste computador usa a entrada do Editor de telas, que o navegador do trama guarda: sair num é sair no outro. Em "só
 * até fechar", ou sem um lugar seguro para a chave, ele tem a entrada dele, só na memória (electron/debug.cjs → particaoDe).
 */
export const entradaDoEditor = (s: Pick<Sistema, 'root' | 'ambiente'>, d: { protegido: boolean; config: ConfigDebug }) => !!s.root && s.ambiente === 'maquina' && d.protegido && d.config.guardar === 'cifrado';
/** O mesmo formato que o motor aceita num id. */
export const novoId = () => `s${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
export const LIMITES = [20, 60, 120] as const;
/** O sistema, ou a API dele, é o que os clientes usam: só com a palavra da pessoa, e um pedido por vez. */
export const deVerdade = (s: Pick<Sistema, 'ambiente' | 'api'>) => s.ambiente === 'producao' || s.api?.ambiente === 'producao';
export const novoSistema = (url: string, mais: Partial<Sistema> = {}): Sistema => ({ id: novoId(), nome: nomeDoEndereco(url), url, ambiente: ambienteDe(url) || 'producao', liberados: [], limite: 60, lembrar: false, ...mais });
