/**
 * Uma chave escrita no comando de um serviço conectado (0.47.1). O que vai no comando aparece na lista de programas abertos do
 * computador, e qualquer outro programa lê. É só um aviso no cadastro: quem decide é a pessoa.
 */
const NOME = /^-{0,2}(?:[\w-]*[-_])?(?:api[-_]?key|key|token|secret|senha|password|passwd|pwd|auth|bearer|credential)s?$/i;
const FORMATO = /^(?:sk|pk|rk|ghp|gho|ghs|github_pat|glpat|xox[abpr]|ntn|secret|hf|npm|pat|AIza|ya29|AKIA|eyJ)[-_A-Za-z0-9]{12,}|\bBearer\s+\S{8,}/;
const sorteado = (v: string) => /^[A-Za-z0-9_+/=-]{28,}$/.test(v) && /\d/.test(v) && /[a-z]/i.test(v) && !/[-_/](?:server|mcp|package)|^@/i.test(v);
const valorServe = (v: string) => v.length >= 8 && !v.startsWith('-') && !/^\$|^%.+%$|^\{\{?/.test(v);
export function pareceChave(partes: string[]): boolean {
  return partes.some((p, i) => {
    const [antes, ...resto] = p.split('='), valor = resto.join('=');
    if (FORMATO.test(p) || FORMATO.test(valor) || sorteado(p) || sorteado(valor)) return true;
    return NOME.test(antes) && (valor ? valorServe(valor) : i + 1 < partes.length && valorServe(partes[i + 1]));
  });
}
/** Também no endereço: "?api_key=..." fica no histórico e no registro do serviço. */
export const chaveNoEndereco = (url: string): boolean => { try { return [...new URL(url).searchParams].some(([k, v]) => pareceChave([`${k}=${v}`])); } catch { return false; } };
