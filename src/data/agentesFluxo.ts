/**
 * Sessões dos agentes, parte 2 (0.33): o que a sessão mexeu vira telas, interface ao vivo e pull request.
 * Funções puras (sem React nem Electron) para poder testar.
 */

/** "owner/repo" a partir do endereço do remoto do Git (https ou ssh). Vazio se não for do GitHub. */
export function repoDoRemoto(url: string): string {
  const m = /github\.com[:/]+([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(String(url || '').trim());
  return m ? `${m[1]}/${m[2]}` : '';
}

/** Ramo em que dá para abrir pull request (não o principal). */
export const ramoDeTrabalho = (ramo: string) => !!ramo && !/^(main|master|develop|dev|trunk|HEAD)$/.test(ramo) && /^[\w./-]+$/.test(ramo);

/** Rota com parâmetros vira um endereço que abre: /produtos/[id] → /produtos/1. */
export const rotaAmostra = (rota: string) => ('/' + String(rota || '/').replace(/^\/+/, ''))
  .replace(/\[\[\.\.\.\w+\]\]|\/\*$/g, '')
  .replace(/\[\.\.\.\w+\]|\*/g, '1')
  .replace(/\[(\w+)\]|:(\w+)\??|\{(\w+)\}/g, '1')
  .replace(/\/+$/, '') || '/';

export type TelaProjeto = { route: string; file: string; title: string; links: string[] };
export type TelaFluxo = TelaProjeto & { mexida: '' | 'criou' | 'editou'; url: string };

const norm = (r: string) => ('/' + String(r || '').replace(/^\/+/, '')).replace(/\/+$/, '') || '/';
/** Um link (/produtos/42) chega a uma tela (/produtos/[id])? */
export function linkBate(link: string, rota: string) {
  const a = norm(link.split(/[?#]/)[0]).split('/'), b = norm(rota).split('/');
  const ultimo = b[b.length - 1];
  // [[...x]] e * aceitam zero ou mais partes; [...x] exige pelo menos uma
  if (/^\[\[\.\.\.\w+\]\]$|^\*$/.test(ultimo) || /^\[\.\.\.\w+\]$/.test(ultimo)) {
    const fixo = b.slice(0, -1);
    const minimo = /^\[\.\.\./.test(ultimo) ? fixo.length + 1 : fixo.length;
    return a.length >= minimo && fixo.every((s, i) => s === a[i] || /^\[.+\]$|^:\w+\??$|^\{\w+\}$/.test(s));
  }
  return a.length === b.length && b.every((s, i) => s === a[i] || /^\[.+\]$|^:\w+\??$|^\{\w+\}$/.test(s));
}

/**
 * Telas para o fluxograma: as que a sessão criou ou mudou primeiro, depois as que elas ligam
 * (um passo) e, se sobrar espaço, as outras do projeto. Setas = links encontrados no código.
 */
export function telasDaSessao(telas: TelaProjeto[], mexidos: { arquivo: string; criou: number; editou: number }[], base: string, max = 8) {
  const marca = new Map(mexidos.map((m) => [m.arquivo, m.criou > 0 ? 'criou' as const : 'editou' as const]));
  const vistas = new Set<string>();
  const unicas = telas.filter((t) => { const k = norm(t.route); if (vistas.has(k)) return false; vistas.add(k); return true; });
  const comMarca = unicas.map((t) => ({ ...t, mexida: (marca.get(t.file) ?? '') as TelaFluxo['mexida'] }));
  const tocadas = comMarca.filter((t) => t.mexida);
  const escolhidas: typeof comMarca = [...tocadas];
  const tem = (t: TelaProjeto) => escolhidas.some((x) => x.file === t.file && x.route === t.route);
  for (const t of tocadas) for (const l of t.links) {
    const alvo = comMarca.find((x) => linkBate(l, x.route));
    if (alvo && !tem(alvo)) escolhidas.push(alvo);
  }
  for (const t of comMarca.sort((a, b) => norm(a.route).split('/').length - norm(b.route).split('/').length)) if (!tem(t)) escolhidas.push(t);
  const lista: TelaFluxo[] = escolhidas.slice(0, max).map((t) => ({ ...t, url: `${base.replace(/\/+$/, '')}${rotaAmostra(t.route) === '/' ? '/' : rotaAmostra(t.route)}` }));
  const setas: { de: number; para: number }[] = [];
  lista.forEach((t, i) => {
    for (const l of t.links) {
      const j = lista.findIndex((x, k) => k !== i && linkBate(l, x.route));
      if (j >= 0 && !setas.some((s) => s.de === i && s.para === j)) setas.push({ de: i, para: j });
    }
  });
  return { telas: lista, setas, tocadas: tocadas.length, total: telas.length };
}

/**
 * Última vez que a sessão mudou ou criou um arquivo (para recarregar a interface).
 * Conta só mensagens com edição: o agente só ler um arquivo de novo não recarrega nada.
 */
export const ultimaMudanca = (mensagens: { quando: number; ferramentas?: { tipo: string }[] }[]) =>
  mensagens.reduce((m, msg) => ((msg.ferramentas ?? []).some((f) => f.tipo === 'editou' || f.tipo === 'criou') && msg.quando > m ? msg.quando : m), 0);
