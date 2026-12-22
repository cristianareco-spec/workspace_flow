import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { create } from 'zustand';
import { desktop, type ProjProgress } from '../platform';
import { DEMO_INDEX, workspaceTemplate } from '../data/projectBoard';
import type { Template } from '../screens/canvas/templates';
import { fraseDoErro } from '../data/voz';
import { CarregandoTrama } from './plano';

/** Tela de carregamento ao trazer uma pasta de projeto: mostra a fase, o arquivo atual e o tecido crescendo com a leitura. */
type St = { nome: string; p: ProjProgress } | null;
export const useProjLoad = create<{ st: St; set: (st: St) => void }>((set) => ({ st: null, set: (st) => set({ st }) }));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Erro na voz do trama (src/data/voz.ts): o que aconteceu e o próximo passo. */
const errText = (e: unknown) => fraseDoErro(e);

/** Escolhe a pasta, lê em pedaços mostrando o progresso e entrega o quadro montado. No navegador, usa um projeto de exemplo. */
export async function importarProjeto(onInsert: (t: Template) => void, say: (m: string) => void) {
  const { set } = useProjLoad.getState();
  if (!desktop?.proj) {
    const fases: [string, string][] = [['Lendo as pastas', 'app/'], ['Lendo os arquivos', 'src/components/Checkout.tsx'], ['Lendo os arquivos', 'server/pedidos.ts'], ['Entendendo o projeto', ''], ['Montando o quadro', '']];
    for (let i = 0; i < fases.length; i++) { set({ nome: DEMO_INDEX.name, p: { fase: fases[i][0], feito: Math.round(((i + 1) / fases.length) * DEMO_INDEX.arquivos), total: DEMO_INDEX.arquivos, atual: fases[i][1] } }); await wait(420); }
    onInsert(workspaceTemplate(DEMO_INDEX)); set(null);
    say('Projeto de exemplo montado. No app de desktop, isto lê a sua pasta de verdade.');
    return;
  }
  const root = await desktop.proj.pick();
  if (!root) return;
  const nome = root.split(/[\\/]/).pop() || 'Projeto';
  set({ nome, p: { fase: 'Lendo as pastas', feito: 0, total: 0, atual: '' } });
  const off = desktop.proj.onProgress((r, p) => { if (r === root) set({ nome, p }); });
  try {
    const idx = await desktop.proj.scan(root);
    set({ nome, p: { fase: 'Montando o quadro', feito: idx.arquivos, total: idx.arquivos, atual: '' } });
    await wait(350);
    onInsert(workspaceTemplate(idx));
    say(`${idx.name}: ${idx.arquivos.toLocaleString('pt-BR')} arquivos lidos em ${(idx.ms / 1000).toFixed(1).replace('.', ',')} s.`);
  } catch (e) { say(errText(e)); } finally { off(); set(null); }
}

export function ProjetoLoader() {
  const st = useProjLoad((s) => s.st);
  const reduce = useReducedMotion();
  const n = (x: number) => x.toLocaleString('pt-BR');
  return (
    <AnimatePresence>
      {st && (
        <motion.div className="pl-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="pl" initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
            {/* O tecido cresce na medida dos arquivos lidos: é o próprio progresso. */}
            <CarregandoTrama texto={`Tramando ${st.nome}`} progresso={st.p.total ? st.p.feito / st.p.total : undefined}
              detalhe={`${st.p.fase}${st.p.feito ? ` · ${n(st.p.feito)}${st.p.total ? ` de ${n(st.p.total)}` : ''} arquivos` : ''}`} />
            <code className="pl-cur ell">{st.p.atual || '\u00a0'}</code>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
