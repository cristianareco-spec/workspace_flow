/**
 * Voz da marca (kit complementar, identidade verbal). O trama escreve como a interface se comporta:
 * direta, leve, pontual (ponto final, não exclamação) e sempre "trama" em minúsculo.
 *
 * Aqui ficam as frases-modelo dos momentos do kit e o tradutor de erros: todo erro técnico que
 * chega à tela passa por `vozDoErro`, que diz o que aconteceu e o próximo passo em uma frase curta.
 * Nunca "Oops", nunca "Erro fatal #500", nunca código de erro cru na cara da pessoa.
 * O detalhe técnico continua disponível (para suporte), só não é a primeira coisa que se lê.
 */

/** Frases-modelo do kit (coluna "como a trama escreve"). */
export const VOZ = {
  boasVindas: 'Boas-vindas ao trama. Crie seu primeiro espaço em 30 segundos.',
  vazio: { titulo: 'Nada por aqui ainda.', texto: 'Que tal começar pelo próximo passo do seu time?' },
  feito: { titulo: 'Tudo em dia.', texto: 'Aproveite o respiro.' },
  pensando: 'Tramando',
  erro: { titulo: 'Algo saiu do lugar.', texto: 'Tente de novo em instantes.', acao: 'Tentar de novo' },
  excluir: (nome: string) => `Excluir “${nome}”? Essa ação não pode ser desfeita.`,
  salvo: 'Salvo.',
} as const;

/** Frases que o kit manda evitar ("como evitamos"). O teste tests/voz-0.38.mjs barra no código. */
export const EVITAR: RegExp[] = [
  /\bOo+ps\b/i, /\bOps!/, /clique aqui/i, /erro fatal/i, /certeza absoluta/i, /Parabéns!/, /processando seus dados/i,
  /seja (muito )?bem-vind[oa]/i, /revolucionári/i, /plataforma incrível/i,
];

export type ErroDito = { titulo: string; texto: string; tecnico: string };

const semPrefixo = (s: string) => s
  .replace(/^Error invoking remote method '[^']+': /, '')
  .replace(/^(Uncaught )?(Type|Range|Syntax|Reference)?Error:\s*/, '')
  .replace(/^Erro:\s*/i, '')
  .trim();

/** Parece texto técnico em inglês (o que nunca deve chegar cru à tela)? */
export const pareceTecnico = (s: string) =>
  /\b(failed|error|cannot|can't|unable|undefined|null|unexpected|invalid|not found|denied|refused|timed? ?out|ECONN|ENOTFOUND|ETIMEDOUT|EACCES|EPERM|ENOENT|EAI_AGAIN|fetch|status code|HTTP \d{3}|is not a function|of undefined|unauthori[sz]ed|forbidden|bad gateway|service unavailable|rate limit|too many requests|server error)\b/i.test(s)
  && !/[áéíóúâêôãõç]/i.test(s);

/**
 * Traduz um erro para a voz do trama.
 * `acao` é o que a pessoa tentava fazer, no infinitivo ("salvar", "abrir a pasta"): vira "Não deu para salvar."
 * Mensagem já escrita em português pelo próprio trama (sem cara de técnica) é mantida.
 */
export function vozDoErro(e: unknown, acao?: string): ErroDito {
  const bruto = semPrefixo(String((e as Error)?.message ?? e ?? ''));
  const titulo = acao ? `Não deu para ${acao}.` : VOZ.erro.titulo;
  const t = bruto.toLowerCase();
  let texto: string;
  if (/econnrefused|enotfound|eai_again|network|failed to fetch|fetch failed|err_internet|offline|socket hang up|econnreset/.test(t)) texto = 'Confira sua conexão e tente de novo.';
  else if (/etimedout|timed? ?out|timeout|demorou/.test(t)) texto = 'Demorou mais que o normal. Tente de novo em instantes.';
  else if (/eacces|eperm|permission denied|operation not permitted/.test(t)) texto = 'O computador não deixou o trama abrir isso. Confira as permissões da pasta.';
  else if (/enoent|no such file|not found|não encontr/.test(t) && pareceTecnico(bruto)) texto = 'Não achei o arquivo ou a pasta. Ela pode ter mudado de lugar.';
  else if (/\b(401|403)\b|unauthori[sz]ed|forbidden|api key|invalid.*key/.test(t) && pareceTecnico(bruto)) texto = 'A conta ou a chave foi recusada. Confira em Ajustes.';
  else if (/\b429\b|rate limit|too many requests/.test(t) && pareceTecnico(bruto)) texto = 'Muitos pedidos seguidos. Espere um pouco e tente de novo.';
  else if (/\b5\d\d\b|server error|bad gateway|service unavailable/.test(t) && pareceTecnico(bruto)) texto = 'O serviço não respondeu agora. Tente de novo em instantes.';
  else if (/quota|no space|enospc|disk full/.test(t)) texto = 'Acabou o espaço para guardar. Libere espaço e tente de novo.';
  else if (!bruto || pareceTecnico(bruto) || bruto.length > 220) texto = VOZ.erro.texto;
  else texto = pontoFinal(bruto); // já é uma frase do trama
  return { titulo, texto, tecnico: bruto };
}

/** Uma linha só ("Não deu para salvar. Confira sua conexão e tente de novo."). */
export const fraseDoErro = (e: unknown, acao?: string) => { const d = vozDoErro(e, acao); return d.titulo === VOZ.erro.titulo && d.texto !== VOZ.erro.texto ? d.texto : `${d.titulo} ${d.texto}`; };

/** Troca exclamação por ponto final (o coral já dá a energia). Mantém "?!" de perguntas. */
export function pontoFinal(s: string): string {
  const t = s.trim().replace(/!+(?=\s|$)/g, '.').replace(/\.{2}(?!\.)/g, '.');
  return /[.?…:]$/.test(t) ? t : `${t}.`;
}
