/** Cores próprias de um espaço. O padrão é a paleta do trama; cada espaço pode trocar o destaque,
 *  as setas e a cor de cada tipo de elemento. Nada aqui muda os outros espaços. */
export const CORES_ESPACO = [
  { id: 'acento', nome: 'Destaque', dica: 'Botões, seleção e ligações ativas', v: '--accent' },
  { id: 'seta', nome: 'Setas', dica: 'Ligações sem cor própria', v: '--line' },
  { id: 'step', nome: 'Etapa', dica: '', v: '--k-step' },
  { id: 'decision', nome: 'Decisão', dica: '', v: '--k-decision' },
  { id: 'milestone', nome: 'Marco', dica: '', v: '--k-milestone' },
  { id: 'note', nome: 'Nota', dica: '', v: '--k-note' },
  { id: 'doc', nome: 'Documento', dica: '', v: '--k-doc' },
  { id: 'checklist', nome: 'Checklist', dica: '', v: '--k-checklist' },
  { id: 'image', nome: 'Imagem', dica: '', v: '--k-image' },
  { id: 'media', nome: 'Mídia', dica: '', v: '--k-media' },
  { id: 'link', nome: 'Link', dica: '', v: '--k-link' },
] as const;
export type CorId = (typeof CORES_ESPACO)[number]['id'];
export type CoresEspaco = Partial<Record<CorId, string>>;

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Só aceita cor no formato #RRGGBB: o valor vai direto para o estilo da página. */
export const corValida = (c: unknown): c is string => typeof c === 'string' && HEX.test(c);

/** Cor clara o bastante para pedir texto escuro por cima. */
export function corClara(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150;
}

/** Variáveis CSS que as cores do espaço definem. Cor inválida é ignorada. */
export function varsDoEspaco(cores: CoresEspaco | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cores) return out;
  for (const c of CORES_ESPACO) {
    const cor = cores[c.id];
    if (!corValida(cor)) continue;
    out[c.v] = cor;
    if (c.id === 'acento') {
      out['--accent-fg'] = corClara(cor) ? '#0A0A0A' : '#FFFFFF';
      out['--accent-line'] = cor;
      out['--accent-hover'] = `color-mix(in oklab, ${cor} 86%, ${corClara(cor) ? 'white' : 'black'})`;
      // As etapas seguem o destaque quando não têm cor própria (vale também na miniatura).
      if (!corValida(cores.step)) out['--k-step'] = cor;
    }
  }
  return out;
}

/** Tira do conjunto as cores vazias ou inválidas (ao salvar e ao importar). */
export function limparCores(cores: unknown): CoresEspaco | undefined {
  if (!cores || typeof cores !== 'object') return undefined;
  const out: CoresEspaco = {};
  for (const c of CORES_ESPACO) { const v = (cores as Record<string, unknown>)[c.id]; if (corValida(v)) out[c.id] = v; }
  return Object.keys(out).length ? out : undefined;
}
