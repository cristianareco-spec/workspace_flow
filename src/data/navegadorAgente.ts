/**
 * Navegador dos agentes: regras puras para mostrar a tela que o agente está usando, o cursor dele e os passos.
 * Lê um Trabalho (src/data/novelos.ts) e devolve só os passos de navegação, com o ponto onde o cursor vai.
 * Testado em tests/navegador-agente-dados.mjs.
 */
import type { Passo, Registro, StatusTrabalho } from './novelos';

/** Ferramentas que mexem com páginas e telas (as do navegador). */
export const FERRAMENTAS_NAVEGADOR = ['capturar_pagina', 'abrir_pagina', 'ler_tela', 'explicar_tela', 'ler_pagina', 'clicar', 'digitar', 'rolar'] as const;
export type AcaoNav = 'abrir' | 'capturar' | 'ler' | 'clicar' | 'digitar' | 'rolar';
export type EstadoPassoNav = 'feito' | 'atual' | 'erro' | 'parado';
/** Ponto na tela em fração (0 a 1) da largura e da altura. */
export type PontoTela = { x: number; y: number };
export type PassoNav = { id: string; texto: string; ferramenta: string; acao: AcaoNav; estado: EstadoPassoNav; quando: number; alvo: PontoTela; captura?: Captura };
export type Captura = { imagem: string; url: string; titulo: string };

const ACAO: Record<string, AcaoNav> = {
  capturar_pagina: 'capturar', abrir_pagina: 'abrir', ler_tela: 'ler', explicar_tela: 'ler', ler_pagina: 'ler', clicar: 'clicar', digitar: 'digitar', rolar: 'rolar',
};
export const ROTULO_ACAO: Record<AcaoNav, string> = { abrir: 'Abrindo a página', capturar: 'Fotografando a página', ler: 'Lendo a tela', clicar: 'Clicando', digitar: 'Escrevendo', rolar: 'Rolando a página' };

export const ehNavegacao = (ferramenta?: string) => !!ferramenta && ferramenta in ACAO;
export const acaoDe = (ferramenta?: string): AcaoNav => ACAO[ferramenta ?? ''] ?? 'ler';

/** Número de 0 a 1 que sempre sai igual para o mesmo texto (o cursor não pula a cada desenho). */
function sorteioFixo(t: string, sal = 0): number {
  let h = 2166136261 ^ sal;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Onde o cursor vai em cada ação quando a ferramenta não diz o ponto: abrir mira a barra de endereço,
 * fotografar mira o meio da página, ler e clicar variam dentro do conteúdo (fixo por passo).
 */
export function alvoPadrao(acao: AcaoNav, chave: string): PontoTela {
  const a = sorteioFixo(chave, 1), b = sorteioFixo(chave, 2);
  if (acao === 'abrir') return { x: 0.18 + a * 0.3, y: 0.035 };
  if (acao === 'capturar') return { x: 0.5, y: 0.46 };
  if (acao === 'rolar') return { x: 0.94, y: 0.3 + b * 0.5 };
  return { x: 0.14 + a * 0.72, y: 0.18 + b * 0.66 };
}

/** Prende um ponto dentro da tela (aceita 0–1 ou 0–100). */
export function pontoNaTela(p?: { x?: number; y?: number } | null): PontoTela | null {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const n = (v: number) => (v > 1 ? v / 100 : v);
  return { x: Math.min(1, Math.max(0, n(p.x!))), y: Math.min(1, Math.max(0, n(p.y!))) };
}

/** Capturas que o trabalho colocou no quadro (imagens novas com a página de origem), na ordem do registro. */
export function capturasDoTrabalho(reg: Registro | undefined): Captura[] {
  const out: Captura[] = [];
  for (const quadro of Object.values(reg ?? {})) {
    for (const m of Object.values(quadro?.nos ?? {})) {
      const n = m?.depois;
      if (!n || m.antes || n.type !== 'image') continue;
      const d = (n.data ?? {}) as { url?: string; source?: string; title?: string };
      if (d.url && d.source) out.push({ imagem: String(d.url), url: String(d.source), titulo: String(d.title ?? d.source) });
    }
  }
  return out;
}

/** Passos de navegação do trabalho, com estado, alvo do cursor e a captura de cada fotografia. */
export function passosDoTrabalho(t: { id: string; passos: Passo[]; status: StatusTrabalho; reg?: Registro }): PassoNav[] {
  const caps = capturasDoTrabalho(t.reg);
  let k = 0;
  const nav = t.passos.filter((p) => ehNavegacao(p.ferramenta) && (p.tipo === 'ferramenta' || p.tipo === 'erro' || p.tipo === 'negado' || p.tipo === 'recusado'));
  const vivo = t.status === 'rodando' || t.status === 'esperando';
  return nav.map((p, i) => {
    const acao = acaoDe(p.ferramenta);
    const captura = acao === 'capturar' && p.tipo === 'ferramenta' ? caps[k++] : undefined;
    const ultimo = i === nav.length - 1;
    const estado: EstadoPassoNav = p.tipo !== 'ferramenta' ? (p.tipo === 'erro' ? 'erro' : 'parado') : ultimo && vivo ? 'atual' : 'feito';
    return { id: `${t.id}:${p.at}:${i}`, texto: p.texto, ferramenta: p.ferramenta!, acao, estado, quando: p.at, alvo: alvoPadrao(acao, `${p.at}:${p.texto}`), ...(captura ? { captura } : {}) };
  });
}

/** Passo em foco: o atual, senão o último. -1 sem passos. */
export function passoEmFoco(passos: PassoNav[]): number {
  const i = passos.findIndex((p) => p.estado === 'atual');
  return i >= 0 ? i : passos.length - 1;
}

/** Última tela conhecida até o passo i (a captura mais recente até ali). */
export function telaAte(passos: PassoNav[], i: number): Captura | undefined {
  for (let j = Math.min(i, passos.length - 1); j >= 0; j--) if (passos[j].captura) return passos[j].captura;
  return passos.find((p) => p.captura)?.captura;
}
