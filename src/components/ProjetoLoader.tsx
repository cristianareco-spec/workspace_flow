import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { create } from 'zustand';
import { desktop, type ProjProgress } from '../platform';
import { DEMO_INDEX, workspaceTemplate } from '../data/projectBoard';
import type { Template } from '../screens/canvas/templates';
import { fraseDoErro } from '../data/voz';
import { Ponto, TextoAnimado } from './MarcaMotion';

/** Tela de carregamento ao trazer uma pasta de projeto: mostra a fase, o arquivo atual e cards se ligando. */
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
  const pct = st && st.p.total ? Math.min(1, st.p.feito / st.p.total) : 0;
  return (
    <AnimatePresence>
      {st && (
        <motion.div className="pl-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status" aria-live="polite">
          <motion.div className="pl" initial={reduce ? false : { opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}>
            <div className="pl-stage" aria-hidden="true">
              <svg viewBox="0 0 360 150">
                <path className="pl-wire" d="M70 42 C120 42 120 96 170 96" /><path className="pl-wire d2" d="M70 42 C130 42 150 32 196 32" /><path className="pl-wire d3" d="M230 96 C262 96 262 60 294 60" /><path className="pl-wire d4" d="M256 32 C276 32 276 60 294 60" />
              </svg>
              <i className="pl-card c1" /><i className="pl-card c2" /><i className="pl-card c3" /><i className="pl-card c4" />
            </div>
            <TextoAnimado as="b" className="pl-t" texto={`Trazendo ${st.nome}`} />
            <span className="pl-f"><TextoAnimado key={st.p.fase} texto={st.p.fase} />{st.p.feito ? ` · ${st.p.feito.toLocaleString('pt-BR')}${st.p.total ? ` de ${st.p.total.toLocaleString('pt-BR')}` : ''} arquivos` : ''}</span>
            {/* A linha de progresso de sempre, com o ponto da marca quicando na ponta. */}
            <div className="pl-bar-w">
              <div className={`pl-bar${st.p.total ? '' : ' wait'}`}><i style={{ width: `${pct * 100}%` }} /></div>
              {st.p.total > 0 && <span className="pl-ponta" style={{ left: `${pct * 100}%` }} aria-hidden><Ponto jeito="pula" tam={8} /></span>}
            </div>
            <code className="pl-cur ell">{st.p.atual || '\u00a0'}</code>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
