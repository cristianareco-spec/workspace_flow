/**
 * As novidades do repositório de cada projeto (0.46). Quem olha a internet é o app (electron/novidades.cjs), sem tocar no projeto. Aqui
 * ficam a última olhada, o que está em curso por causa de um clique, e a hora de olhar de novo. Na versão web, o projeto é o de exemplo.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { useAvisos } from '../components/Avisos';
import { desktop, type Atualizou, type NovidadesRepo } from '../platform';
import { igualar } from './comecar';
import { projetosDaFrota } from './frotaStore';
import { useModoLeve } from './modoLeve';
import { avisoDeNovidades, exemploNovidades, type Indo } from './novidades';
import { temAcesso } from './planos';
import { fraseDoErro } from './voz';

export type Um = { e?: NovidadesRepo; indo?: Indo; /** Como terminou o último clique em atualizar. */ feito?: Atualizou; /** O que não deu certo no último clique. */ falhou?: string };
export const useNovidades = create<{ de: Record<string, Um> }>(() => ({ de: {} }));
const NADA: Um = {}, de = (root: string) => useNovidades.getState().de[igualar(root)] ?? NADA, dorme = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const porNovidades = (root: string, x: Partial<Um>) => useNovidades.setState((s) => { const k = igualar(root); return { de: { ...s.de, [k]: { ...s.de[k], ...x } } }; });
/** O que não deu certo no último clique, para quem fechou a janelinha antes do fim. */
export const comoTerminou = (root: string) => de(root).falhou ?? '';
/** A cópia de um agente ("frota:…") não tem novidades próprias: quem tem é o projeto. */
const vale = (root: string) => !!root && !root.startsWith('frota:') && (desktop ? !!desktop.proj?.novidades : root === 'exemplo');
desktop?.proj?.onNovidades?.((x) => porNovidades(x.root, { e: x }));

/** Olha se chegou algo. Sem `forca` é de graça: o app responde o que já sabe se olhou há pouco, e nunca pede para entrar. */
export async function olharNovidades(root: string, forca = false): Promise<void> {
  if (!vale(root) || (forca && de(root).indo)) return;
  if (forca) porNovidades(root, { indo: 'olhar', falhou: undefined, feito: undefined });
  try {
    if (!desktop) { if (forca) await dorme(700); porNovidades(root, { e: { ...(de(root).e ?? exemploNovidades()), ...(forca && { quando: Date.now() }) } }); return; }
    const e = await desktop.proj.novidades!(root, forca); if (e) porNovidades(root, { e });
  } catch (x) { if (forca) porNovidades(root, { falhou: fraseDoErro(x, 'olhar o repositório') }); } finally { if (forca) porNovidades(root, { indo: undefined }); }
}

/** Traz para o projeto a versão que a pessoa viu. `gravar`: antes, o que ela mudou vira uma versão dela. */
export async function atualizarProjeto(root: string, gravar = false): Promise<Atualizou | null> {
  const { e, indo } = de(root); if (!e?.novo || indo) return null;
  porNovidades(root, { indo: 'atualizar', falhou: undefined, feito: undefined });
  try {
    if (!desktop) { await dorme(1200); porNovidades(root, { feito: { ok: true, arquivos: e.total }, e: { ...e, quantas: 0, commits: [], arquivos: [], total: 0, jeito: 'em-dia', quando: Date.now() } }); return { ok: true, arquivos: e.total }; }
    const r = await desktop.proj.atualizar!(root, e.novo, gravar); if (r.ok) porNovidades(root, { feito: r }); return r;
  } catch (x) { porNovidades(root, { falhou: fraseDoErro(x, 'atualizar o projeto') }); return null; } finally { porNovidades(root, { indo: undefined }); }
}

/** Prepara a versão que o agente vai juntar na cópia dele. Devolve o nome dela, ou nada se não deu. */
export async function versaoParaOAgente(root: string, gravar = false): Promise<string> {
  if (!desktop?.proj.prepararJuncao || de(root).indo) return '';
  porNovidades(root, { indo: 'agente', falhou: undefined, feito: undefined });
  try { return (await desktop.proj.prepararJuncao(root, gravar)).ramo; } catch (x) { porNovidades(root, { falhou: fraseDoErro(x, 'preparar a junção') }); return ''; } finally { porNovidades(root, { indo: undefined }); }
}

/** Os projetos com o selo na tela agora: o sino não repete o que a pessoa está vendo. */
const naTela = new Map<string, number>();
/** A última olhada deste projeto. Olha ao abrir, quando o trama volta para a frente e de 5 em 5 minutos. No modo leve, só ao abrir. */
export function useNovidadesDe(root: string): Um {
  const u = useNovidades((s) => (root ? s.de[igualar(root)] : undefined)) ?? NADA, leve = useModoLeve((s) => s.leve);
  useEffect(() => {
    if (!vale(root)) return; const k = igualar(root); naTela.set(k, (naTela.get(k) ?? 0) + 1); void olharNovidades(root);
    const ve = () => { if (document.visibilityState === 'visible') void olharNovidades(root); }, t = leve ? 0 : window.setInterval(ve, 5 * 60_000); if (!leve) window.addEventListener('focus', ve);
    return () => { const n = (naTela.get(k) ?? 1) - 1; if (n > 0) naTela.set(k, n); else naTela.delete(k); window.clearInterval(t); window.removeEventListener('focus', ve); };
  }, [root, leve]);
  return u;
}

const DISSE = 'trama.novidades.avisei', QUANTOS = 5, CADA = 10 * 60_000;
const jaDisse = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(DISSE) || '{}') ?? {}; } catch { return {}; } };
const guardarDito = (x: Record<string, string>) => { try { localStorage.setItem(DISSE, JSON.stringify(Object.fromEntries(Object.entries({ ...jaDisse(), ...x }).slice(-40)))); } catch { /* sem espaço: no pior caso o sino repete */ } };
/** Olha os projetos recentes e conta no sino o que chegou. Só pastas que a pessoa já abriu, e sem pedir nada a ela. */
export async function rondaDeNovidades(): Promise<void> {
  if (!desktop?.proj?.novidades || !temAcesso('dev')) return;
  const l = projetosDaFrota().slice(0, QUANTOS); for (const [root] of l) await olharNovidades(root);
  const vistos = l.flatMap(([root, nome]) => { const e = de(root).e; return e ? [{ root, nome, e }] : []; }), olhando = (r: string) => document.hasFocus() && naTela.has(igualar(r));
  const calado = avisoDeNovidades(vistos.filter((x) => olhando(x.root)), jaDisse()); if (calado) guardarDito(calado.disse);
  const a = avisoDeNovidades(vistos.filter((x) => !olhando(x.root)), jaDisse()); if (!a) return; guardarDito(a.disse);
  useAvisos.getState().push({ svc: a.github ? 'github' : 'frota', icone: 'git-branch', title: a.title, body: a.body, rota: a.root ? `/frota?dentro=${encodeURIComponent(`p:${a.root}`)}&modo=workspace` : '/frota?modo=workspace' });
}
/** A ronda de 10 em 10 minutos, com o trama aberto. Chamada uma vez, em App. No modo leve, a pessoa olha quando abre o projeto. */
export function useRondaDeNovidades() {
  const leve = useModoLeve((s) => s.leve);
  useEffect(() => { if (leve || !desktop?.proj?.novidades) return; const a = window.setTimeout(() => void rondaDeNovidades(), 25_000), t = window.setInterval(() => void rondaDeNovidades(), CADA); return () => { window.clearTimeout(a); window.clearInterval(t); }; }, [leve]);
}
