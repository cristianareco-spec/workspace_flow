/**
 * As telas abertas no Editor de telas (0.42): uma sessão por janela. Ela mora fora do componente para o código solto
 * em outra janela mostrar a mesma tela, e para sair da Frota e voltar sem perder o que ainda não foi salvo.
 */
import { useSyncExternalStore } from 'react';
import { desktop } from '../../platform';
import { EDITORES } from '../../data/porSalvar';
import type { Io } from '../../data/telas/achar';
import { Sessao, type Vista } from '../../data/telas/sessao';

const ABERTAS = new Map<string, Sessao>();

/** O projeto de verdade, pela mesma ponte dos cards de código: só a pasta que a pessoa abriu. */
const doComputador = (root: string): Io => ({
  root,
  ler: async (a) => { try { const r = await desktop!.proj.read(root, a); return { texto: r.texto, mtime: r.mtime }; } catch { return null; } },
  buscar: async (t) => { try { return await desktop!.proj.search(root, t); } catch { return []; } },
  gravar: (a, t, m) => desktop!.proj.write(root, a, t, m),
  daPasta: async (inteiro) => { try { return await desktop!.proj.onde(root, inteiro); } catch { return null; } },
});

/* ---------- o exemplo da versão web: páginas prontas do próprio trama, e salvar fica só na memória ---------- */
export const PAGINA_EXEMPLO = 'exemplo-interface.html', ESTILO_EXEMPLO = 'exemplo-interface.css';
/** As telas do projeto de exemplo (src/data/porDentroExemplo.json), cada uma numa página pronta. */
const TELAS_EXEMPLO: Record<string, string> = { '/': PAGINA_EXEMPLO, '/entrar': 'exemplo-entrar.html', '/clientes': 'exemplo-clientes.html', '/relatorio': 'exemplo-relatorio.html', '/checkout/:id': 'exemplo-checkout.html' };
const ESTILO_TELAS = 'exemplo-telas.css', PAGINAS_EXEMPLO = Object.values(TELAS_EXEMPLO), ARQUIVOS_EXEMPLO = [...PAGINAS_EXEMPLO, ESTILO_EXEMPLO, ESTILO_TELAS];
export const enderecoExemplo = () => new URL(PAGINA_EXEMPLO, `${window.location.origin}/`).href;
/** A página pronta de uma tela do projeto de exemplo. Vazio quando a tela não tem página. */
export const enderecoTelaExemplo = (rota: string) => (TELAS_EXEMPLO[rota] ? new URL(TELAS_EXEMPLO[rota], `${window.location.origin}/`).href : '');
const memoria = new Map<string, { texto: string; mtime: number }>();
/** A página que está aberta no editor. A busca olha só os arquivos dela: as outras telas repetem o mesmo cabeçalho. */
let aberta = PAGINA_EXEMPLO;
const daPagina = () => (aberta === PAGINA_EXEMPLO ? [PAGINA_EXEMPLO, ESTILO_EXEMPLO] : [aberta, ESTILO_EXEMPLO, ESTILO_TELAS]);
export const doExemplo = (): Io => {
  const ler = async (a: string) => {
    if (!ARQUIVOS_EXEMPLO.includes(a)) return null; const ja = memoria.get(a); if (ja) return ja;
    try { const r = await fetch(new URL(a, `${window.location.origin}/`)); const x = { texto: await r.text(), mtime: 1 }; if (!r.ok) return null; memoria.set(a, x); return x; } catch { return null; }
  };
  return {
    root: 'exemplo', ler,
    buscar: async (t) => (await Promise.all(daPagina().map(async (a) => ((await ler(a))?.texto ?? '').split('\n').flatMap((l, i) => (l.toLowerCase().includes(t.toLowerCase()) ? [{ arquivo: a, linha: i + 1 }] : [])).concat(a.includes(t) ? [{ arquivo: a, linha: 0 }] : [])))).flat(),
    gravar: async (a, texto) => { const x = { texto, mtime: Date.now() }; memoria.set(a, x); return { mtime: x.mtime }; },
  };
};
/** A página de exemplo recarregou: ela volta com o que a pessoa já tinha salvo. */
export function porExemplo(w: Window) {
  const nome = decodeURIComponent(w.location.pathname.split('/').pop() ?? ''); aberta = PAGINAS_EXEMPLO.includes(nome) ? nome : PAGINA_EXEMPLO;
  const html = memoria.get(aberta)?.texto, d = w.document;
  if (html) { const novo = new DOMParser().parseFromString(html, 'text/html'); d.body.replaceWith(d.importNode(novo.body, true)); }
  for (const s of d.styleSheets) {
    const css = memoria.get([ESTILO_EXEMPLO, ESTILO_TELAS].find((a) => s.href?.includes(a)) ?? '')?.texto; if (!css) continue;
    const nova = new CSSStyleSheet(); nova.replaceSync(css);
    while (s.cssRules.length) s.deleteRule(0); for (const [i, r] of [...nova.cssRules].entries()) s.insertRule(r.cssText, i);
  }
}

export function sessaoDe(id: string, root: string): Sessao {
  const ja = ABERTAS.get(id); if (ja) return ja;
  const s = new Sessao(desktop?.proj ? doComputador(root) : doExemplo(), {
    // na versão web a página é o exemplo do próprio trama: os atalhos que ela avisa valem. No app, quem vê o teclado é o trama
    paginaNossa: !desktop?.proj,
    // o mesmo arquivo com texto por salvar em outra janela: aqui não grava por cima
    presos: () => [...EDITORES].filter(([k, e]) => k !== id && e.root === root).flatMap(([, e]) => e.porSalvar()),
    gravou: (file, line) => window.dispatchEvent(new CustomEvent('trama:arquivo-gravado', { detail: { root, file, line } })),
  });
  ABERTAS.set(id, s);
  EDITORES.set(id, { root, porSalvar: s.porSalvar, largar: () => { s.sair(); ABERTAS.delete(id); }, pergunta: () => (s.vista().mudancas ? 'Fechar sem pedir à IA as mudanças que você fez?' : '') });
  return s;
}
export const sessaoAberta = (id: string) => ABERTAS.get(id);
/** Os editores abertos, para as ferramentas da IA: a janela, a pasta e a sessão de cada um. */
export const editoresAbertos = () => [...ABERTAS].map(([id, s]) => ({ id, root: EDITORES.get(id)?.root ?? '', s }));
const nada = () => () => undefined, vazio = () => null;
export const useVista = (s: Sessao) => useSyncExternalStore(s.assinar, s.vista);
export const useVistaDe = (s: Sessao | undefined): Vista | null => useSyncExternalStore(s?.assinar ?? nada, s?.vista ?? vazio);
